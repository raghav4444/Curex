import crypto from "node:crypto";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import {
  withTenantTransaction,
  withPlatformTransaction,
  medicines,
  stockBatches,
  stockMovements,
  inventoryAlertRules,
  notifications,
  auditEvents,
  enquiries,
  reservations,
} from "@aetherrx/database";
import { computeAuditEventHash } from "@aetherrx/observability";
import { calculateDaysUntilExpiry } from "./fefo";
import type { ValidatedImportRow } from "./importParser";

export class InventoryDomainError extends Error {
  constructor(
    public readonly code:
      | "NEGATIVE_STOCK_PREVENTED"
      | "BATCH_NOT_FOUND"
      | "MEDICINE_NOT_FOUND"
      | "INVALID_EXPIRY_OR_BATCH",
    message: string
  ) {
    super(message);
    this.name = "InventoryDomainError";
  }
}

export interface AtomicStockMovementInput {
  storeId: string;
  actorUserId: string;
  actorRole: string;
  medicineId: string;
  batchId?: string;
  newBatch?: {
    batchNumber: string;
    expiryDate: string;
    mrpPaise: number;
    purchasePricePaise: number;
    rackLocation?: string | null;
    supplierId?: string | null;
  };
  movementType:
    | "PURCHASE_RECEIPT"
    | "ADJUSTMENT_ADD"
    | "ADJUSTMENT_SUB"
    | "DAMAGED"
    | "RETURN_SUPPLIER"
    | "RETURN_CUSTOMER"
    | "EXPIRED_DISPOSAL";
  quantity: number;
  unitCostPaise?: number;
  reasonCode: string;
  notes?: string;
  idempotencyKey?: string;
}

const SUBTRACTING_TYPES = new Set([
  "ADJUSTMENT_SUB",
  "DAMAGED",
  "RETURN_SUPPLIER",
  "EXPIRED_DISPOSAL",
]);

export async function applyAtomicStockMovement(input: AtomicStockMovementInput): Promise<{
  movementId: string;
  batchId: string;
  balanceAfter: number;
  deduplicated: boolean;
}> {
  const signedDelta = SUBTRACTING_TYPES.has(input.movementType)
    ? -Math.abs(input.quantity)
    : Math.abs(input.quantity);

  return withTenantTransaction(input.storeId, async (tx) => {
    if (input.idempotencyKey) {
      const existing = await tx
        .select({
          id: stockMovements.id,
          batchId: stockMovements.batchId,
          balanceAfter: stockMovements.balanceAfter,
        })
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.storeId, input.storeId),
            eq(stockMovements.idempotencyKey, input.idempotencyKey)
          )
        )
        .limit(1);

      if (existing[0]) {
        return {
          movementId: existing[0].id,
          batchId: existing[0].batchId,
          balanceAfter: existing[0].balanceAfter,
          deduplicated: true,
        };
      }
    }

    const medRows = await tx
      .select({
        id: medicines.id,
        name: medicines.name,
        purchasePricePaise: medicines.purchasePricePaise,
        reorderThreshold: medicines.reorderThreshold,
      })
      .from(medicines)
      .where(and(eq(medicines.id, input.medicineId), eq(medicines.storeId, input.storeId)))
      .limit(1);

    const med = medRows[0];
    if (!med) {
      throw new InventoryDomainError("MEDICINE_NOT_FOUND", "Medicine not found in active store");
    }

    let targetBatchId = input.batchId;

    if (!targetBatchId) {
      if (!input.newBatch || signedDelta < 0) {
        throw new InventoryDomainError(
          "BATCH_NOT_FOUND",
          "Target batchId is required for stock deductions or specify newBatch details for receipts."
        );
      }
      const [created] = await tx
        .insert(stockBatches)
        .values({
          storeId: input.storeId,
          medicineId: input.medicineId,
          supplierId: input.newBatch.supplierId ?? null,
          batchNumber: input.newBatch.batchNumber,
          expiryDate: input.newBatch.expiryDate,
          quantityOnHand: 0,
          quantityReserved: 0,
          purchasePricePaise: input.newBatch.purchasePricePaise,
          mrpPaise: input.newBatch.mrpPaise,
          rackLocation: input.newBatch.rackLocation ?? null,
        })
        .returning({ id: stockBatches.id });
      targetBatchId = created!.id;
    }

    // Lock the batch row with FOR UPDATE so concurrent requests cannot race into negative stock!
    const lockedRows = await tx.execute(sql`
      SELECT id, batch_number, quantity_on_hand, quantity_reserved, purchase_price_paise
      FROM stock_batches
      WHERE id = ${targetBatchId}::uuid AND store_id = ${input.storeId}::uuid
      FOR UPDATE
    `);

    const lockedBatch = lockedRows[0] as
      | {
          id: string;
          batch_number: string;
          quantity_on_hand: number;
          quantity_reserved: number;
          purchase_price_paise: number;
        }
      | undefined;

    if (!lockedBatch) {
      throw new InventoryDomainError("BATCH_NOT_FOUND", "Batch not found in store");
    }

    const nextQuantity = Number(lockedBatch.quantity_on_hand) + signedDelta;
    if (nextQuantity < 0) {
      throw new InventoryDomainError(
        "NEGATIVE_STOCK_PREVENTED",
        `Insufficient stock in batch ${lockedBatch.batch_number}: available ${lockedBatch.quantity_on_hand}, attempted deduction ${Math.abs(signedDelta)}.`
      );
    }
    if (nextQuantity < Number(lockedBatch.quantity_reserved)) {
      throw new InventoryDomainError(
        "NEGATIVE_STOCK_PREVENTED",
        `Batch ${lockedBatch.batch_number} has ${lockedBatch.quantity_reserved} units reserved for pickup; cannot reduce on-hand below reserved count.`
      );
    }

    const isDisposal = input.movementType === "EXPIRED_DISPOSAL" && nextQuantity === 0;
    await tx
      .update(stockBatches)
      .set({
        quantityOnHand: nextQuantity,
        isDisposed: isDisposal ? true : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(stockBatches.id, targetBatchId), eq(stockBatches.storeId, input.storeId)));

    const unitCost = input.unitCostPaise ?? Number(lockedBatch.purchase_price_paise);
    const [movement] = await tx
      .insert(stockMovements)
      .values({
        storeId: input.storeId,
        medicineId: input.medicineId,
        batchId: targetBatchId,
        actorUserId: input.actorUserId,
        movementType: input.movementType,
        quantityDelta: signedDelta,
        balanceAfter: nextQuantity,
        unitCostPaise: unitCost,
        reasonCode: input.reasonCode,
        notes: input.notes ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
      })
      .returning({ id: stockMovements.id });

    // Check aggregate medicine stock against reorder threshold for low-stock alert
    const totalRows = await tx.execute(sql`
      SELECT COALESCE(SUM(quantity_on_hand - quantity_reserved), 0)::int AS total_available
      FROM stock_batches
      WHERE store_id = ${input.storeId}::uuid
        AND medicine_id = ${input.medicineId}::uuid
        AND is_disposed = false
        AND expiry_date > CURRENT_DATE
    `);
    const totalAvailable = Number((totalRows[0] as { total_available?: number })?.total_available ?? 0);
    if (totalAvailable <= med.reorderThreshold) {
      const dayKey = new Date().toISOString().slice(0, 10);
      await tx
        .insert(notifications)
        .values({
          storeId: input.storeId,
          category: "LOW_STOCK",
          title: `Low stock: ${med.name}`,
          body: `Available non-expired stock is ${totalAvailable} units (threshold ${med.reorderThreshold}).`,
          dedupeKey: `low-stock:${input.storeId}:${input.medicineId}:${dayKey}`,
        })
        .onConflictDoNothing();
    }

    // Tamper-evident audit chain event inside the same unit of work
    const prevRows = await tx
      .select({ eventHash: auditEvents.eventHash })
      .from(auditEvents)
      .orderBy(desc(auditEvents.createdAt))
      .limit(1);
    const prevHash = prevRows[0]?.eventHash ?? "GENESIS";
    const occurredAt = new Date();
    const payload = {
      medicineId: input.medicineId,
      batchId: targetBatchId,
      batchNumber: lockedBatch.batch_number,
      movementType: input.movementType,
      quantityDelta: signedDelta,
      balanceAfter: nextQuantity,
      reasonCode: input.reasonCode,
    };
    const eventHash = computeAuditEventHash({
      prevHash,
      storeId: input.storeId,
      actorUserId: input.actorUserId,
      action: "INVENTORY_MOVEMENT",
      entityType: "stock_batch",
      entityId: targetBatchId,
      payload,
      occurredAtIso: occurredAt.toISOString(),
    });

    await tx.insert(auditEvents).values({
      storeId: input.storeId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "INVENTORY_MOVEMENT",
      entityType: "stock_batch",
      entityId: targetBatchId,
      payload,
      prevHash,
      eventHash,
      createdAt: occurredAt,
    });

    return {
      movementId: movement!.id,
      batchId: targetBatchId,
      balanceAfter: nextQuantity,
      deduplicated: false,
    };
  });
}

export async function commitValidatedImportRows(params: {
  storeId: string;
  actorUserId: string;
  actorRole: string;
  rows: ValidatedImportRow[];
  idempotencyKey: string;
}): Promise<{ importedMedicines: number; importedBatches: number }> {
  return withTenantTransaction(params.storeId, async (tx) => {
    let importedMedicines = 0;
    let importedBatches = 0;

    for (const row of params.rows) {
      const existingMed = await tx
        .select({ id: medicines.id })
        .from(medicines)
        .where(and(eq(medicines.storeId, params.storeId), eq(medicines.sku, row.sku)))
        .limit(1);

      let medicineId = existingMed[0]?.id;
      if (!medicineId) {
        const [insertedMed] = await tx
          .insert(medicines)
          .values({
            storeId: params.storeId,
            sku: row.sku,
            name: row.name,
            genericName: row.genericName,
            brandManufacturer: row.brandManufacturer,
            form: row.form,
            strength: row.strength,
            packSize: row.packSize,
            scheduleClass: row.scheduleClass,
            prescriptionRequired:
              row.scheduleClass === "SCHEDULE_H" ||
              row.scheduleClass === "SCHEDULE_H1" ||
              row.scheduleClass === "SCHEDULE_X",
            mrpPaise: row.mrpPaise,
            sellingPricePaise: row.sellingPricePaise,
            purchasePricePaise: row.purchasePricePaise,
            reorderThreshold: row.reorderThreshold,
            visibility: "PUBLISHED",
          })
          .returning({ id: medicines.id });
        medicineId = insertedMed!.id;
        importedMedicines += 1;
      }

      const existingBatch = await tx
        .select({ id: stockBatches.id, quantityOnHand: stockBatches.quantityOnHand })
        .from(stockBatches)
        .where(
          and(
            eq(stockBatches.storeId, params.storeId),
            eq(stockBatches.medicineId, medicineId),
            eq(stockBatches.batchNumber, row.batchNumber)
          )
        )
        .limit(1);

      if (!existingBatch[0]) {
        const [insertedBatch] = await tx
          .insert(stockBatches)
          .values({
            storeId: params.storeId,
            medicineId,
            batchNumber: row.batchNumber,
            expiryDate: row.expiryDate,
            quantityOnHand: row.quantity,
            quantityReserved: 0,
            purchasePricePaise: row.purchasePricePaise,
            mrpPaise: row.mrpPaise,
          })
          .returning({ id: stockBatches.id });

        await tx.insert(stockMovements).values({
          storeId: params.storeId,
          medicineId,
          batchId: insertedBatch!.id,
          actorUserId: params.actorUserId,
          movementType: "PURCHASE_RECEIPT",
          quantityDelta: row.quantity,
          balanceAfter: row.quantity,
          unitCostPaise: row.purchasePricePaise,
          reasonCode: "BULK_IMPORT",
          notes: `Bulk spreadsheet import (${params.idempotencyKey})`,
          idempotencyKey: `${params.idempotencyKey}:${row.sku}:${row.batchNumber}`,
        });
        importedBatches += 1;
      }
    }

    const prevRows = await tx
      .select({ eventHash: auditEvents.eventHash })
      .from(auditEvents)
      .orderBy(desc(auditEvents.createdAt))
      .limit(1);
    const prevHash = prevRows[0]?.eventHash ?? "GENESIS";
    const now = new Date();
    const payload = {
      idempotencyKey: params.idempotencyKey,
      importedMedicines,
      importedBatches,
      rowCount: params.rows.length,
    };
    const eventHash = computeAuditEventHash({
      prevHash,
      storeId: params.storeId,
      actorUserId: params.actorUserId,
      action: "BULK_INVENTORY_IMPORT",
      entityType: "import_job",
      entityId: params.idempotencyKey,
      payload,
      occurredAtIso: now.toISOString(),
    });
    await tx.insert(auditEvents).values({
      storeId: params.storeId,
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      action: "BULK_INVENTORY_IMPORT",
      entityType: "import_job",
      entityId: params.idempotencyKey,
      payload,
      prevHash,
      eventHash,
      createdAt: now,
    });

    return { importedMedicines, importedBatches };
  });
}

export interface StoreDashboardData {
  metrics: {
    totalMedicines: number;
    addedThisMonth: number;
    availableUnits: number;
    lowStockCount: number;
    outOfStockCount: number;
    expiring30DaysCount: number;
    expiredBatchCount: number;
    inventoryCostValuationPaise: number;
    inventoryMrpValuationPaise: number;
    pendingEnquiriesCount: number;
    pendingReservationsCount: number;
  };
  expiryBuckets: {
    expired: number;
    within7Days: number;
    days8to30: number;
    days31to60: number;
    days61to90: number;
    beyond90Days: number;
  };
  movementSeries: Array<{
    date: string;
    inboundUnits: number;
    outboundUnits: number;
    netUnits: number;
  }>;
  alerts: {
    lowStockItems: Array<{
      medicineId: string;
      name: string;
      sku: string;
      availableUnits: number;
      reorderThreshold: number;
      suggestedOrderQty: number;
    }>;
    expiringBatches: Array<{
      batchId: string;
      medicineId: string;
      medicineName: string;
      batchNumber: string;
      expiryDate: string;
      daysLeft: number;
      quantityOnHand: number;
      windowTag: "EXPIRED" | "7D" | "30D" | "60D" | "90D";
    }>;
    slowMovingItems: Array<{
      medicineId: string;
      name: string;
      sku: string;
      quantityOnHand: number;
      costValuationPaise: number;
    }>;
  };
  recentMedicines: Array<{
    id: string;
    name: string;
    sku: string;
    strength: string;
    form: string;
    sellingPricePaise: number;
    availableUnits: number;
    updatedAt: string;
  }>;
  recentMovements: Array<{
    id: string;
    medicineName: string;
    batchNumber: string;
    movementType: string;
    quantityDelta: number;
    balanceAfter: number;
    reasonCode: string;
    createdAt: string;
  }>;
  pendingQueues: {
    enquiries: Array<{
      id: string;
      customerName: string;
      subject: string;
      status: string;
      createdAt: string;
    }>;
    reservations: Array<{
      id: string;
      referenceCode: string;
      customerName: string;
      medicineName: string;
      requestedQuantity: number;
      status: string;
      createdAt: string;
    }>;
  };
}

export async function getStoreDashboardSnapshot(
  storeId: string,
  rangeDays: 7 | 30 | 90 = 30
): Promise<StoreDashboardData> {
  return withTenantTransaction(storeId, async (tx) => {
    const medRows = await tx
      .select()
      .from(medicines)
      .where(and(eq(medicines.storeId, storeId), isNull(medicines.deletedAt)));

    const batchRows = await tx
      .select()
      .from(stockBatches)
      .where(and(eq(stockBatches.storeId, storeId), eq(stockBatches.isDisposed, false)));

    const ruleRows = await tx
      .select()
      .from(inventoryAlertRules)
      .where(eq(inventoryAlertRules.storeId, storeId))
      .limit(1);
    const slowMovingDays = ruleRows[0]?.slowMovingDays ?? 45;

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const medMap = new Map(medRows.map((m) => [m.id, m]));
    const stockPerMedicine = new Map<string, number>();

    let availableUnits = 0;
    let inventoryCostValuationPaise = 0;
    let inventoryMrpValuationPaise = 0;
    let expiredBatchCount = 0;
    let expiring30DaysCount = 0;

    const expiryBuckets = {
      expired: 0,
      within7Days: 0,
      days8to30: 0,
      days31to60: 0,
      days61to90: 0,
      beyond90Days: 0,
    };

    const expiringBatches: StoreDashboardData["alerts"]["expiringBatches"] = [];

    for (const batch of batchRows) {
      const daysLeft = calculateDaysUntilExpiry(batch.expiryDate, now);
      const med = medMap.get(batch.medicineId);
      if (!med) continue;

      const netAvailable = Math.max(0, batch.quantityOnHand - batch.quantityReserved);

      if (daysLeft <= 0) {
        if (batch.quantityOnHand > 0) {
          expiredBatchCount += 1;
          expiryBuckets.expired += batch.quantityOnHand;
          expiringBatches.push({
            batchId: batch.id,
            medicineId: med.id,
            medicineName: med.name,
            batchNumber: batch.batchNumber,
            expiryDate: batch.expiryDate,
            daysLeft,
            quantityOnHand: batch.quantityOnHand,
            windowTag: "EXPIRED",
          });
        }
        continue;
      }

      availableUnits += netAvailable;
      inventoryCostValuationPaise += batch.quantityOnHand * batch.purchasePricePaise;
      inventoryMrpValuationPaise += batch.quantityOnHand * batch.mrpPaise;
      stockPerMedicine.set(med.id, (stockPerMedicine.get(med.id) ?? 0) + netAvailable);

      if (daysLeft <= 7) {
        expiryBuckets.within7Days += batch.quantityOnHand;
        expiring30DaysCount += 1;
        expiringBatches.push({
          batchId: batch.id,
          medicineId: med.id,
          medicineName: med.name,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          daysLeft,
          quantityOnHand: batch.quantityOnHand,
          windowTag: "7D",
        });
      } else if (daysLeft <= 30) {
        expiryBuckets.days8to30 += batch.quantityOnHand;
        expiring30DaysCount += 1;
        expiringBatches.push({
          batchId: batch.id,
          medicineId: med.id,
          medicineName: med.name,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          daysLeft,
          quantityOnHand: batch.quantityOnHand,
          windowTag: "30D",
        });
      } else if (daysLeft <= 60) {
        expiryBuckets.days31to60 += batch.quantityOnHand;
        expiringBatches.push({
          batchId: batch.id,
          medicineId: med.id,
          medicineName: med.name,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          daysLeft,
          quantityOnHand: batch.quantityOnHand,
          windowTag: "60D",
        });
      } else if (daysLeft <= 90) {
        expiryBuckets.days61to90 += batch.quantityOnHand;
        expiringBatches.push({
          batchId: batch.id,
          medicineId: med.id,
          medicineName: med.name,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          daysLeft,
          quantityOnHand: batch.quantityOnHand,
          windowTag: "90D",
        });
      } else {
        expiryBuckets.beyond90Days += batch.quantityOnHand;
      }
    }

    expiringBatches.sort((a, b) => a.daysLeft - b.daysLeft);

    const lowStockItems: StoreDashboardData["alerts"]["lowStockItems"] = [];
    let outOfStockCount = 0;
    let addedThisMonth = 0;

    for (const med of medRows) {
      if (med.createdAt >= monthStart) addedThisMonth += 1;
      const qty = stockPerMedicine.get(med.id) ?? 0;
      if (qty === 0) outOfStockCount += 1;
      if (qty <= med.reorderThreshold) {
        lowStockItems.push({
          medicineId: med.id,
          name: med.name,
          sku: med.sku,
          availableUnits: qty,
          reorderThreshold: med.reorderThreshold,
          suggestedOrderQty: Math.max(med.reorderThreshold * 2 - qty, 10),
        });
      }
    }

    lowStockItems.sort((a, b) => a.availableUnits - b.availableUnits);

    const cutoffDate = new Date(Date.now() - rangeDays * 86_400_000);
    const movements = await tx
      .select()
      .from(stockMovements)
      .where(and(eq(stockMovements.storeId, storeId), gte(stockMovements.createdAt, cutoffDate)))
      .orderBy(desc(stockMovements.createdAt));

    const recentMovementMedicineIds = new Set(
      movements
        .filter((mv) => mv.createdAt >= new Date(Date.now() - slowMovingDays * 86_400_000) && mv.quantityDelta < 0)
        .map((mv) => mv.medicineId)
    );

    const slowMovingItems: StoreDashboardData["alerts"]["slowMovingItems"] = medRows
      .filter((m) => (stockPerMedicine.get(m.id) ?? 0) > 0 && !recentMovementMedicineIds.has(m.id))
      .slice(0, 8)
      .map((m) => ({
        medicineId: m.id,
        name: m.name,
        sku: m.sku,
        quantityOnHand: stockPerMedicine.get(m.id) ?? 0,
        costValuationPaise: (stockPerMedicine.get(m.id) ?? 0) * m.purchasePricePaise,
      }));

    // Build daily movement series across last 7 days (or aggregated buckets)
    const seriesDays = Math.min(rangeDays, 14);
    const seriesMap = new Map<string, { inboundUnits: number; outboundUnits: number }>();
    for (let i = seriesDays - 1; i >= 0; i -= 1) {
      const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
      seriesMap.set(d, { inboundUnits: 0, outboundUnits: 0 });
    }
    for (const mv of movements) {
      const day = mv.createdAt.toISOString().slice(0, 10);
      const entry = seriesMap.get(day);
      if (entry) {
        if (mv.quantityDelta >= 0) entry.inboundUnits += mv.quantityDelta;
        else entry.outboundUnits += Math.abs(mv.quantityDelta);
      }
    }

    const movementSeries = Array.from(seriesMap.entries()).map(([date, val]) => ({
      date,
      inboundUnits: val.inboundUnits,
      outboundUnits: val.outboundUnits,
      netUnits: val.inboundUnits - val.outboundUnits,
    }));

    const enquiryRows = await tx
      .select()
      .from(enquiries)
      .where(eq(enquiries.storeId, storeId))
      .orderBy(desc(enquiries.createdAt))
      .limit(10);

    const reservationRows = await tx
      .select()
      .from(reservations)
      .where(eq(reservations.storeId, storeId))
      .orderBy(desc(reservations.createdAt))
      .limit(10);

    const pendingEnquiries = enquiryRows.filter((e) => e.status === "NEW" || e.status === "IN_PROGRESS");
    const pendingReservations = reservationRows.filter(
      (r) => r.status === "PENDING_VERIFICATION" || r.status === "READY_FOR_PICKUP"
    );

    const batchLookup = new Map(batchRows.map((b) => [b.id, b.batchNumber]));

    const recentMedicines = [...medRows]
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, 6)
      .map((m) => ({
        id: m.id,
        name: m.name,
        sku: m.sku,
        strength: m.strength,
        form: m.form,
        sellingPricePaise: m.sellingPricePaise,
        availableUnits: stockPerMedicine.get(m.id) ?? 0,
        updatedAt: m.updatedAt.toISOString(),
      }));

    const recentMovements = movements.slice(0, 8).map((mv) => ({
      id: mv.id,
      medicineName: medMap.get(mv.medicineId)?.name ?? "Unknown Medicine",
      batchNumber: batchLookup.get(mv.batchId) ?? "Batch",
      movementType: mv.movementType,
      quantityDelta: mv.quantityDelta,
      balanceAfter: mv.balanceAfter,
      reasonCode: mv.reasonCode,
      createdAt: mv.createdAt.toISOString(),
    }));

    return {
      metrics: {
        totalMedicines: medRows.length,
        addedThisMonth,
        availableUnits,
        lowStockCount: lowStockItems.length,
        outOfStockCount,
        expiring30DaysCount,
        expiredBatchCount,
        inventoryCostValuationPaise,
        inventoryMrpValuationPaise,
        pendingEnquiriesCount: pendingEnquiries.length,
        pendingReservationsCount: pendingReservations.length,
      },
      expiryBuckets,
      movementSeries,
      alerts: {
        lowStockItems: lowStockItems.slice(0, 12),
        expiringBatches: expiringBatches.slice(0, 20),
        slowMovingItems,
      },
      recentMedicines,
      recentMovements,
      pendingQueues: {
        enquiries: pendingEnquiries.slice(0, 5).map((e) => ({
          id: e.id,
          customerName: e.customerName,
          subject: e.subject,
          status: e.status,
          createdAt: e.createdAt.toISOString(),
        })),
        reservations: pendingReservations.slice(0, 5).map((r) => ({
          id: r.id,
          referenceCode: r.referenceCode,
          customerName: r.customerName,
          medicineName: medMap.get(r.medicineId)?.name ?? "Medicine",
          requestedQuantity: r.requestedQuantity,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
        })),
      },
    };
  });
}

export async function generateExpiryNotificationsSweep(): Promise<number> {
  return withPlatformTransaction(async (db) => {
    const batches = await db
      .select({
        id: stockBatches.id,
        storeId: stockBatches.storeId,
        medicineId: stockBatches.medicineId,
        batchNumber: stockBatches.batchNumber,
        expiryDate: stockBatches.expiryDate,
        quantityOnHand: stockBatches.quantityOnHand,
      })
      .from(stockBatches)
      .where(and(eq(stockBatches.isDisposed, false), sql`quantity_on_hand > 0`));

    let created = 0;
    const now = new Date();
    for (const b of batches) {
      const days = calculateDaysUntilExpiry(b.expiryDate, now);
      let windowLabel: string | null = null;
      if (days <= 0) windowLabel = "EXPIRED";
      else if (days <= 7) windowLabel = "7D";
      else if (days <= 30) windowLabel = "30D";
      else if (days <= 60) windowLabel = "60D";
      else if (days <= 90) windowLabel = "90D";

      if (!windowLabel) continue;
      const dedupeKey = `expiry:${b.storeId}:${b.id}:${windowLabel}`;
      const inserted = await db
        .insert(notifications)
        .values({
          storeId: b.storeId,
          category: "EXPIRY_ALERT",
          title:
            windowLabel === "EXPIRED"
              ? `Expired batch ${b.batchNumber} excluded from storefront`
              : `Batch ${b.batchNumber} expiring within ${windowLabel}`,
          body: `${b.quantityOnHand} units expire on ${b.expiryDate}. Review FEFO priority or disposal.`,
          dedupeKey,
        })
        .onConflictDoNothing()
        .returning({ id: notifications.id });
      if (inserted.length > 0) created += 1;
    }
    return created;
  });
}
