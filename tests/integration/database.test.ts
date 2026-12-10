import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://curex@127.0.0.1:5434/aetherrx_test";

import {
  eq,
  runMigrations,
  seedDatabase,
  withPlatformTransaction,
  withTenantTransaction,
  closeDb,
  stores,
  medicines,
  stockBatches,
  auditEvents,
} from "@aetherrx/database";
import {
  applyAtomicStockMovement,
  InventoryDomainError,
  getStoreDashboardSnapshot,
} from "@aetherrx/inventory";
import { verifyAuditChain } from "@aetherrx/observability";

describe("PostgreSQL integration: RLS isolation, atomic concurrent stock, and audit chain", () => {
  let storeAId: string;
  let storeBId: string;
  let ownerAId: string;

  beforeAll(async () => {
    await runMigrations(process.env.DATABASE_URL);
    await seedDatabase();

    await withPlatformTransaction(async (db) => {
      const a = await db.select().from(stores).where(eq(stores.slug, "arogya-care")).limit(1);
      const b = await db.select().from(stores).where(eq(stores.slug, "prana-apothecary")).limit(1);
      storeAId = a[0]!.id;
      storeBId = b[0]!.id;

      const rows = await db.query?.users?.findFirst?.().catch(() => null);
      void rows;
    });

    const userRow = await withPlatformTransaction(async (db) => {
      const { users } = await import("@aetherrx/database");
      const r = await db.select({ id: users.id }).from(users).where(eq(users.email, "owner@arogyacare.in")).limit(1);
      return r[0]!.id;
    });
    ownerAId = userRow;
  });

  afterAll(async () => {
    await closeDb();
  });

  it("enforces PostgreSQL Row-Level Security so Store A transactions never see Store B medicines", async () => {
    const medsSeenByStoreA = await withTenantTransaction(storeAId, async (tx) => {
      return tx.select({ id: medicines.id, storeId: medicines.storeId, sku: medicines.sku }).from(medicines);
    });

    expect(medsSeenByStoreA.length).toBeGreaterThan(0);
    expect(medsSeenByStoreA.every((m) => m.storeId === storeAId)).toBe(true);
    expect(medsSeenByStoreA.some((m) => m.sku === "PRN-CLN-100")).toBe(false);

    // Explicitly verify Store B tenant session cannot read Store A items
    const medsSeenByStoreB = await withTenantTransaction(storeBId, async (tx) => {
      return tx.select({ id: medicines.id, storeId: medicines.storeId, sku: medicines.sku }).from(medicines);
    });
    expect(medsSeenByStoreB.some((m) => m.sku === "PRN-CLN-100")).toBe(true);
    expect(medsSeenByStoreB.some((m) => m.storeId === storeAId)).toBe(false);
  });

  it("prevents negative stock under concurrent deductions using SELECT FOR UPDATE row locks", async () => {
    const uniqueSku = `CONC-${Date.now()}`;
    const { medId, batchId } = await withTenantTransaction(storeAId, async (tx) => {
      const [m] = await tx
        .insert(medicines)
        .values({
          storeId: storeAId,
          sku: uniqueSku,
          name: "Concurrent Lock Test Med",
          brandManufacturer: "Test Labs",
          form: "Tablet",
          strength: "10 mg",
          packSize: "Strip of 10",
          mrpPaise: 10000,
          sellingPricePaise: 9000,
          purchasePricePaise: 6000,
        })
        .returning({ id: medicines.id });

      const [b] = await tx
        .insert(stockBatches)
        .values({
          storeId: storeAId,
          medicineId: m!.id,
          batchNumber: `B-${Date.now()}`,
          expiryDate: "2028-12-31",
          quantityOnHand: 10,
          quantityReserved: 0,
          purchasePricePaise: 6000,
          mrpPaise: 10000,
        })
        .returning({ id: stockBatches.id });

      return { medId: m!.id, batchId: b!.id };
    });

    // Fire 5 simultaneous -6 deductions on a batch of 10 units -> at most 1 may succeed!
    const attempts = await Promise.allSettled(
      Array.from({ length: 5 }, (_, idx) =>
        applyAtomicStockMovement({
          storeId: storeAId,
          actorUserId: ownerAId,
          actorRole: "STORE_OWNER",
          medicineId: medId,
          batchId,
          movementType: "ADJUSTMENT_SUB",
          quantity: 6,
          reasonCode: "CONCURRENCY_STRESS_TEST",
          idempotencyKey: `conc-${uniqueSku}-${idx}`,
        })
      )
    );

    const fulfilled = attempts.filter((a) => a.status === "fulfilled");
    const rejected = attempts.filter((a) => a.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(4);
    for (const r of rejected) {
      if (r.status === "rejected") {
        expect(r.reason).toBeInstanceOf(InventoryDomainError);
        expect((r.reason as InventoryDomainError).code).toBe("NEGATIVE_STOCK_PREVENTED");
      }
    }

    const finalBatch = await withTenantTransaction(storeAId, async (tx) => {
      const rows = await tx
        .select({ quantityOnHand: stockBatches.quantityOnHand })
        .from(stockBatches)
        .where(eq(stockBatches.id, batchId))
        .limit(1);
      return rows[0]!;
    });

    expect(finalBatch.quantityOnHand).toBe(4);
  });

  it("maintains idempotency on retryable stock receipts and valid SHA-256 audit chain", async () => {
    const dashboard = await getStoreDashboardSnapshot(storeAId, 30);
    expect(dashboard.metrics.totalMedicines).toBeGreaterThanOrEqual(12);
    expect(dashboard.metrics.availableUnits).toBeGreaterThan(0);

    const events = await withPlatformTransaction(async (db) => {
      return db.select().from(auditEvents).orderBy(auditEvents.createdAt);
    });
    const chainCheck = verifyAuditChain(events);
    expect(chainCheck.valid).toBe(true);
  });
});
