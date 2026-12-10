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
} from "@aetherrx/database";
import { getStoreDashboardSnapshot } from "@aetherrx/inventory";
import { queryPublicStoreMedicines } from "@/lib/tenant";

describe("Performance targets: search <=300ms and dashboard snapshot <=1000ms at scale", () => {
  let storeId: string;

  beforeAll(async () => {
    await runMigrations(process.env.DATABASE_URL);
    await seedDatabase();

    const store = await withPlatformTransaction(async (db) => {
      const rows = await db.select().from(stores).where(eq(stores.slug, "prana-apothecary")).limit(1);
      return rows[0]!;
    });
    storeId = store.id;

    // Seed 1,000 medicines + batches in Prana Apothecary test tenant to benchmark indexed queries
    const existingCount = await withTenantTransaction(storeId, async (tx) => {
      const rows = await tx.select({ id: medicines.id }).from(medicines).where(eq(medicines.storeId, storeId));
      return rows.length;
    });

    if (existingCount < 1000) {
      await withTenantTransaction(storeId, async (tx) => {
        const batchInsertMeds = Array.from({ length: 1000 }, (_, idx) => ({
          storeId,
          sku: `BENCH-${String(idx).padStart(5, "0")}`,
          name: `Benchmark Formulation ${idx} Plus`,
          genericName: idx % 2 === 0 ? "Paracetamol Compound" : "Atorvastatin Salt",
          brandManufacturer: "Benchmark Labs",
          form: "Tablet",
          strength: `${10 + (idx % 500)} mg`,
          packSize: "Strip of 10",
          mrpPaise: 15000,
          sellingPricePaise: 13500,
          purchasePricePaise: 9500,
          reorderThreshold: 15,
          visibility: "PUBLISHED" as const,
        }));

        const inserted = await tx
          .insert(medicines)
          .values(batchInsertMeds)
          .onConflictDoNothing()
          .returning({ id: medicines.id });

        if (inserted.length > 0) {
          await tx.insert(stockBatches).values(
            inserted.map((m, idx) => ({
              storeId,
              medicineId: m.id,
              batchNumber: `BN-${idx}`,
              expiryDate: "2028-09-01",
              quantityOnHand: 45,
              quantityReserved: 0,
              purchasePricePaise: 9500,
              mrpPaise: 15000,
            }))
          );
        }
      });
    }
  }, 30_000);

  afterAll(async () => {
    await closeDb();
  });

  it("answers indexed trigram medicine search within <= 300ms", async () => {
    const start = performance.now();
    const res = await queryPublicStoreMedicines({
      storeId,
      query: "Benchmark Formulation 420",
      limit: 12,
    });
    const elapsedMs = performance.now() - start;

    expect(res.items.length).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(300);
  });

  it("computes full dashboard operational snapshot within <= 1000ms for 1,000+ SKUs", async () => {
    const start = performance.now();
    const dash = await getStoreDashboardSnapshot(storeId, 30);
    const elapsedMs = performance.now() - start;

    expect(dash.metrics.totalMedicines).toBeGreaterThanOrEqual(1000);
    expect(elapsedMs).toBeLessThan(1000);
  });
});
