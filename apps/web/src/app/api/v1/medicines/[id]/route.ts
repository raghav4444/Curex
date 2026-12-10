import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import {
  withTenantTransaction,
  medicines,
  stockBatches,
  stockMovements,
} from "@aetherrx/database";
import { updateMedicineSchema } from "@aetherrx/validation";
import { calculateFefoAllocations } from "@aetherrx/inventory";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStoreAuth(req, "medicines:read");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const requestedQty = Number(new URL(req.url).searchParams.get("fefoQty") ?? 10);

  const data = await withTenantTransaction(auth.storeId, async (tx) => {
    const medRows = await tx
      .select()
      .from(medicines)
      .where(and(eq(medicines.id, id), eq(medicines.storeId, auth.storeId)))
      .limit(1);

    const medicine = medRows[0];
    if (!medicine) return null;

    const batches = await tx
      .select()
      .from(stockBatches)
      .where(and(eq(stockBatches.medicineId, id), eq(stockBatches.storeId, auth.storeId)))
      .orderBy(asc(stockBatches.expiryDate));

    const movements = await tx
      .select()
      .from(stockMovements)
      .where(and(eq(stockMovements.medicineId, id), eq(stockMovements.storeId, auth.storeId)))
      .orderBy(desc(stockMovements.createdAt))
      .limit(25);

    const fefoRecommendation = calculateFefoAllocations(batches, requestedQty);
    return { medicine, batches, movements, fefoRecommendation };
  });

  if (!data) return apiError(404, "NOT_FOUND", "Medicine not found");
  return NextResponse.json(data);
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStoreAuth(req, "medicines:write", { verifyCsrf: true });
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid JSON");
  }

  const parsed = updateMedicineSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid medicine update", parsed.error.flatten());
  }

  const d = parsed.data;
  const updated = await withTenantTransaction(auth.storeId, async (tx) => {
    const existingRows = await tx
      .select()
      .from(medicines)
      .where(and(eq(medicines.id, id), eq(medicines.storeId, auth.storeId)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return { error: apiError(404, "NOT_FOUND", "Medicine not found") };

    const nextMrp = d.mrpPaise ?? existing.mrpPaise;
    const nextSell = d.sellingPricePaise ?? existing.sellingPricePaise;
    if (nextSell > nextMrp) {
      return {
        error: apiError(400, "MRP_COMPLIANCE_ERROR", "Selling price cannot exceed MRP"),
      };
    }

    const isArchiving = d.visibility === "ARCHIVED";
    const [row] = await tx
      .update(medicines)
      .set({
        ...(d.name ? { name: d.name } : {}),
        ...(d.genericName !== undefined ? { genericName: d.genericName } : {}),
        ...(d.brandManufacturer ? { brandManufacturer: d.brandManufacturer } : {}),
        ...(d.categoryId !== undefined ? { categoryId: d.categoryId } : {}),
        ...(d.form ? { form: d.form } : {}),
        ...(d.strength ? { strength: d.strength } : {}),
        ...(d.packSize ? { packSize: d.packSize } : {}),
        ...(d.scheduleClass ? { scheduleClass: d.scheduleClass } : {}),
        ...(d.prescriptionRequired !== undefined
          ? { prescriptionRequired: d.prescriptionRequired }
          : {}),
        mrpPaise: nextMrp,
        sellingPricePaise: nextSell,
        ...(d.purchasePricePaise !== undefined
          ? { purchasePricePaise: d.purchasePricePaise }
          : {}),
        ...(d.reorderThreshold !== undefined ? { reorderThreshold: d.reorderThreshold } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.visibility ? { visibility: d.visibility } : {}),
        ...(d.hidePublicStockCount !== undefined
          ? { hidePublicStockCount: d.hidePublicStockCount }
          : {}),
        ...(isArchiving ? { deletedAt: new Date() } : {}),
        ...(d.restore ? { deletedAt: null, visibility: "PUBLISHED" } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(medicines.id, id), eq(medicines.storeId, auth.storeId)))
      .returning();

    return { medicine: row! };
  });

  if ("error" in updated && updated.error) return updated.error;

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: d.restore ? "MEDICINE_RESTORED" : "MEDICINE_UPDATED",
    entityType: "medicine",
    entityId: id,
    payload: { updatedKeys: Object.keys(d) },
  });

  return NextResponse.json(updated);
}
