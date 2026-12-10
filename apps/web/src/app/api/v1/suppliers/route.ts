import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { withTenantTransaction, suppliers } from "@aetherrx/database";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "procurement:manage");
  if (!auth.ok) return auth.response;

  const list = await withTenantTransaction(auth.storeId, async (tx) => {
    return tx
      .select()
      .from(suppliers)
      .where(eq(suppliers.storeId, auth.storeId))
      .orderBy(asc(suppliers.name));
  });

  return NextResponse.json({ suppliers: list });
}

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "procurement:manage", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as {
    name?: string;
    phone?: string;
    email?: string;
    gstin?: string;
    drugLicenceNo?: string;
    contactName?: string;
    leadTimeDays?: number;
  };
  if (!body.name || !body.phone) {
    return apiError(400, "VALIDATION_ERROR", "Supplier name and phone are required");
  }

  const [created] = await withTenantTransaction(auth.storeId, async (tx) => {
    return tx
      .insert(suppliers)
      .values({
        storeId: auth.storeId,
        name: body.name!.trim(),
        phone: body.phone!.trim(),
        email: body.email?.trim() || null,
        gstin: body.gstin?.trim() || null,
        drugLicenceNo: body.drugLicenceNo?.trim() || null,
        contactName: body.contactName?.trim() || null,
        leadTimeDays: Math.max(0, Number(body.leadTimeDays ?? 2)),
      })
      .returning();
  });

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: "SUPPLIER_CREATED",
    entityType: "supplier",
    entityId: created!.id,
    payload: { name: created!.name },
  });

  return NextResponse.json({ supplier: created }, { status: 201 });
}
