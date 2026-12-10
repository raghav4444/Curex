import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import {
  withTenantTransaction,
  purchaseOrders,
  purchaseOrderItems,
  suppliers,
  medicines,
} from "@aetherrx/database";
import { applyAtomicStockMovement } from "@aetherrx/inventory";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "procurement:manage");
  if (!auth.ok) return auth.response;

  const data = await withTenantTransaction(auth.storeId, async (tx) => {
    const [poRows, supplierRows, itemRows, medRows] = await Promise.all([
      tx
        .select()
        .from(purchaseOrders)
        .where(eq(purchaseOrders.storeId, auth.storeId))
        .orderBy(desc(purchaseOrders.createdAt))
        .limit(30),
      tx.select().from(suppliers).where(eq(suppliers.storeId, auth.storeId)),
      tx.select().from(purchaseOrderItems),
      tx.select({ id: medicines.id, name: medicines.name, mrpPaise: medicines.mrpPaise }).from(medicines).where(eq(medicines.storeId, auth.storeId)),
    ]);

    const supMap = new Map(supplierRows.map((s) => [s.id, s.name]));
    const medMap = new Map(medRows.map((m) => [m.id, m]));

    return poRows.map((po) => ({
      ...po,
      supplierName: supMap.get(po.supplierId) ?? "Supplier",
      items: itemRows
        .filter((it) => it.purchaseOrderId === po.id)
        .map((it) => ({
          ...it,
          medicineName: medMap.get(it.medicineId)?.name ?? "Medicine",
        })),
    }));
  });

  return NextResponse.json({ purchaseOrders: data });
}

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "procurement:manage", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as {
    action?: "create" | "receive";
    purchaseOrderId?: string;
    supplierId?: string;
    expectedDate?: string;
    notes?: string;
    items?: Array<{
      medicineId: string;
      quantityOrdered: number;
      unitCostPaise: number;
      batchNumber?: string;
      expiryDate?: string;
    }>;
  };

  if (body.action === "receive" && body.purchaseOrderId) {
    const poBundle = await withTenantTransaction(auth.storeId, async (tx) => {
      const poRows = await tx
        .select()
        .from(purchaseOrders)
        .where(
          and(eq(purchaseOrders.id, body.purchaseOrderId!), eq(purchaseOrders.storeId, auth.storeId))
        )
        .limit(1);
      const po = poRows[0];
      if (!po) return null;
      if (po.status === "RECEIVED") return { alreadyReceived: true, po };

      const items = await tx
        .select()
        .from(purchaseOrderItems)
        .where(eq(purchaseOrderItems.purchaseOrderId, po.id));
      const medRows = await tx
        .select({ id: medicines.id, mrpPaise: medicines.mrpPaise })
        .from(medicines)
        .where(eq(medicines.storeId, auth.storeId));
      const medMap = new Map(medRows.map((m) => [m.id, m]));

      await tx
        .update(purchaseOrders)
        .set({ status: "RECEIVED", receivedAt: new Date() })
        .where(eq(purchaseOrders.id, po.id));

      return { alreadyReceived: false, po, items, medMap };
    });

    if (!poBundle) return apiError(404, "PO_NOT_FOUND", "Purchase order not found");
    if (poBundle.alreadyReceived) {
      return NextResponse.json({ deduplicated: true, purchaseOrder: poBundle.po });
    }

    for (const item of poBundle.items ?? []) {
      const medMrp = poBundle.medMap?.get(item.medicineId)?.mrpPaise ?? item.unitCostPaise * 2;
      const defaultExp = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
      await applyAtomicStockMovement({
        storeId: auth.storeId,
        actorUserId: auth.ctx.user.id,
        actorRole: auth.ctx.activeStoreRole ?? "INVENTORY_STAFF",
        medicineId: item.medicineId,
        newBatch: {
          batchNumber: item.batchNumber ?? `PO-${poBundle.po.poNumber}`,
          expiryDate: item.expiryDate ?? defaultExp,
          mrpPaise: medMrp,
          purchasePricePaise: item.unitCostPaise,
          supplierId: poBundle.po.supplierId,
        },
        movementType: "PURCHASE_RECEIPT",
        quantity: item.quantityOrdered,
        unitCostPaise: item.unitCostPaise,
        reasonCode: `PO_RECEIPT_${poBundle.po.poNumber}`,
        idempotencyKey: `po-receive-${poBundle.po.id}-${item.id}`,
      });
    }

    return NextResponse.json({ received: true, purchaseOrderId: poBundle.po.id });
  }

  if (!body.supplierId || !Array.isArray(body.items) || body.items.length === 0) {
    return apiError(400, "VALIDATION_ERROR", "supplierId and at least one item required");
  }

  const totalCostPaise = body.items.reduce(
    (sum, it) => sum + it.quantityOrdered * it.unitCostPaise,
    0
  );
  const poNumber = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  const created = await withTenantTransaction(auth.storeId, async (tx) => {
    const [po] = await tx
      .insert(purchaseOrders)
      .values({
        storeId: auth.storeId,
        supplierId: body.supplierId!,
        poNumber,
        status: "ORDERED",
        expectedDate: body.expectedDate ?? null,
        totalCostPaise,
        notes: body.notes ?? null,
      })
      .returning();

    await tx.insert(purchaseOrderItems).values(
      body.items!.map((it) => ({
        purchaseOrderId: po!.id,
        medicineId: it.medicineId,
        quantityOrdered: it.quantityOrdered,
        unitCostPaise: it.unitCostPaise,
        batchNumber: it.batchNumber ?? null,
        expiryDate: it.expiryDate ?? null,
      }))
    );

    return po!;
  });

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: "PURCHASE_ORDER_CREATED",
    entityType: "purchase_order",
    entityId: created.id,
    payload: { poNumber, totalCostPaise },
  });

  return NextResponse.json({ purchaseOrder: created }, { status: 201 });
}
