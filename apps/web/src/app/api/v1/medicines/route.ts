import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import {
  withTenantTransaction,
  medicines,
  stockBatches,
  stockMovements,
  categories,
} from "@aetherrx/database";
import { createMedicineSchema } from "@aetherrx/validation";
import { appendAuditEvent } from "@aetherrx/auth";
import { calculateDaysUntilExpiry } from "@aetherrx/inventory";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "medicines:read");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const visibility = url.searchParams.get("visibility") ?? "ACTIVE";
  const categoryId = url.searchParams.get("categoryId") ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 25)));
  const offset = (page - 1) * limit;

  const result = await withTenantTransaction(auth.storeId, async (tx) => {
    const conds = [eq(medicines.storeId, auth.storeId)];

    if (visibility === "ARCHIVED") {
      conds.push(eq(medicines.visibility, "ARCHIVED"));
    } else if (visibility === "PUBLISHED" || visibility === "HIDDEN") {
      conds.push(eq(medicines.visibility, visibility), isNull(medicines.deletedAt));
    } else {
      conds.push(isNull(medicines.deletedAt));
    }

    if (categoryId) {
      conds.push(eq(medicines.categoryId, categoryId));
    }

    if (q) {
      conds.push(
        sql`(
          ${medicines.name} ILIKE ${`%${q}%`}
          OR coalesce(${medicines.genericName}, '') ILIKE ${`%${q}%`}
          OR ${medicines.brandManufacturer} ILIKE ${`%${q}%`}
          OR ${medicines.sku} ILIKE ${`%${q}%`}
          OR coalesce(${medicines.barcode}, '') = ${q}
          OR similarity(${medicines.name}, ${q}) > 0.22
        )`
      );
    }

    const whereClause = and(...conds);

    const [countRows, medRows, catRows] = await Promise.all([
      tx.select({ count: sql<number>`count(*)::int` }).from(medicines).where(whereClause),
      tx
        .select()
        .from(medicines)
        .where(whereClause)
        .orderBy(desc(medicines.updatedAt), asc(medicines.name))
        .limit(limit)
        .offset(offset),
      tx.select().from(categories).where(eq(categories.storeId, auth.storeId)),
    ]);

    const medIds = medRows.map((m) => m.id);
    const batchRows =
      medIds.length > 0
        ? await tx
            .select()
            .from(stockBatches)
            .where(
              and(
                eq(stockBatches.storeId, auth.storeId),
                sql`${stockBatches.medicineId} IN (${sql.join(
                  medIds.map((id) => sql`${id}::uuid`),
                  sql`, `
                )})`
              )
            )
            .orderBy(asc(stockBatches.expiryDate))
        : [];

    const catMap = new Map(catRows.map((c) => [c.id, c.name]));
    const batchMap = new Map<string, typeof batchRows>();
    for (const b of batchRows) {
      const list = batchMap.get(b.medicineId) ?? [];
      list.push(b);
      batchMap.set(b.medicineId, list);
    }

    const now = new Date();
    const items = medRows.map((m) => {
      const batches = batchMap.get(m.id) ?? [];
      let totalOnHand = 0;
      let validAvailable = 0;
      let nearestExpiry: string | null = null;
      for (const b of batches) {
        totalOnHand += b.quantityOnHand;
        if (!b.isDisposed && calculateDaysUntilExpiry(b.expiryDate, now) > 0) {
          validAvailable += Math.max(0, b.quantityOnHand - b.quantityReserved);
          if (!nearestExpiry && b.quantityOnHand > 0) nearestExpiry = b.expiryDate;
        }
      }
      return {
        ...m,
        categoryName: m.categoryId ? catMap.get(m.categoryId) ?? null : null,
        totalOnHand,
        validAvailable,
        nearestExpiry,
        batchCount: batches.length,
        batches,
      };
    });

    const total = countRows[0]?.count ?? 0;
    return {
      items,
      categories: catRows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  });

  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "medicines:write", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid JSON payload");
  }

  const parsed = createMedicineSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Medicine validation failed", parsed.error.flatten());
  }

  const data = parsed.data;

  const created = await withTenantTransaction(auth.storeId, async (tx) => {
    const existingSku = await tx
      .select({ id: medicines.id })
      .from(medicines)
      .where(and(eq(medicines.storeId, auth.storeId), eq(medicines.sku, data.sku)))
      .limit(1);

    if (existingSku.length > 0) {
      return { error: apiError(409, "DUPLICATE_SKU", `Medicine SKU ${data.sku} already exists in this store`) };
    }

    const [med] = await tx
      .insert(medicines)
      .values({
        storeId: auth.storeId,
        categoryId: data.categoryId ?? null,
        sku: data.sku,
        barcode: data.barcode ?? null,
        name: data.name,
        genericName: data.genericName ?? null,
        brandManufacturer: data.brandManufacturer,
        form: data.form,
        strength: data.strength,
        packSize: data.packSize,
        hsnCode: data.hsnCode ?? null,
        gstRatePercent: data.gstRatePercent,
        scheduleClass: data.scheduleClass,
        prescriptionRequired:
          data.prescriptionRequired ||
          data.scheduleClass === "SCHEDULE_H" ||
          data.scheduleClass === "SCHEDULE_H1" ||
          data.scheduleClass === "SCHEDULE_X",
        mrpPaise: data.mrpPaise,
        sellingPricePaise: data.sellingPricePaise,
        purchasePricePaise: data.purchasePricePaise,
        reorderThreshold: data.reorderThreshold,
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        visibility: data.visibility,
        hidePublicStockCount: data.hidePublicStockCount,
      })
      .returning();

    let batch = null;
    if (data.initialBatch) {
      const [b] = await tx
        .insert(stockBatches)
        .values({
          storeId: auth.storeId,
          medicineId: med!.id,
          supplierId: data.initialBatch.supplierId ?? null,
          batchNumber: data.initialBatch.batchNumber,
          expiryDate: data.initialBatch.expiryDate,
          quantityOnHand: data.initialBatch.quantityOnHand,
          quantityReserved: 0,
          purchasePricePaise: data.initialBatch.purchasePricePaise,
          mrpPaise: data.initialBatch.mrpPaise,
          rackLocation: data.initialBatch.rackLocation ?? null,
        })
        .returning();
      batch = b!;

      await tx.insert(stockMovements).values({
        storeId: auth.storeId,
        medicineId: med!.id,
        batchId: batch.id,
        actorUserId: auth.ctx.user.id,
        movementType: "OPENING",
        quantityDelta: data.initialBatch.quantityOnHand,
        balanceAfter: data.initialBatch.quantityOnHand,
        unitCostPaise: data.initialBatch.purchasePricePaise,
        reasonCode: "INITIAL_BATCH_CREATE",
        idempotencyKey: `create-med-${crypto.randomUUID()}`,
      });
    }

    return { medicine: med!, batch };
  });

  if ("error" in created && created.error) return created.error;

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: "MEDICINE_CREATED",
    entityType: "medicine",
    entityId: created.medicine.id,
    payload: {
      sku: created.medicine.sku,
      name: created.medicine.name,
      hasInitialBatch: Boolean(created.batch),
    },
  });

  return NextResponse.json(created, { status: 201 });
}
