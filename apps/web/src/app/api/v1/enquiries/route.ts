import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import {
  withPlatformTransaction,
  withTenantTransaction,
  enquiries,
  notifications,
  stores,
} from "@aetherrx/database";
import { checkSlidingRateLimit, appendAuditEvent } from "@aetherrx/auth";
import { createEnquirySchema } from "@aetherrx/validation";
import { apiError, getClientIpHash, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "enquiries:manage");
  if (!auth.ok) return auth.response;

  const list = await withTenantTransaction(auth.storeId, async (tx) => {
    return tx
      .select()
      .from(enquiries)
      .where(eq(enquiries.storeId, auth.storeId))
      .orderBy(desc(enquiries.createdAt))
      .limit(50);
  });

  return NextResponse.json({ enquiries: list });
}

export async function POST(req: Request) {
  const ipHash = getClientIpHash(req.headers);
  const rate = checkSlidingRateLimit(`enquiry:${ipHash}`, 8, 60_000);
  if (!rate.allowed) {
    return apiError(429, "RATE_LIMITED", "Too many enquiries submitted. Please try again shortly.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid JSON");
  }

  const parsed = createEnquirySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Please fix enquiry form errors", parsed.error.flatten());
  }

  const d = parsed.data;
  const created = await withPlatformTransaction(async (db) => {
    const storeRows = await db
      .select({
        id: stores.id,
        name: stores.name,
        verificationStatus: stores.verificationStatus,
        operationalStatus: stores.operationalStatus,
        websitePublished: stores.websitePublished,
      })
      .from(stores)
      .where(eq(stores.slug, d.storeSlug.toLowerCase()))
      .limit(1);

    const store = storeRows[0];
    if (!store || store.operationalStatus === "SUSPENDED" || !store.websitePublished) {
      return null;
    }

    const [row] = await db
      .insert(enquiries)
      .values({
        storeId: store.id,
        medicineId: d.medicineId ?? null,
        customerName: d.customerName,
        customerPhone: d.customerPhone,
        customerEmail: d.customerEmail || null,
        subject: d.subject,
        message: d.message,
        status: "NEW",
        ipHash,
      })
      .returning();

    await db.insert(notifications).values({
      storeId: store.id,
      category: "ENQUIRY",
      title: `New enquiry from ${d.customerName}`,
      body: d.subject,
    });

    return row!;
  });

  if (!created) {
    return apiError(404, "STORE_NOT_AVAILABLE", "Store is not accepting public enquiries");
  }

  return NextResponse.json({ enquiry: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireStoreAuth(req, "enquiries:manage", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as { id?: string; status?: "NEW" | "IN_PROGRESS" | "RESOLVED" | "SPAM" };
  if (!body.id || !body.status) {
    return apiError(400, "VALIDATION_ERROR", "id and status are required");
  }

  const [updated] = await withTenantTransaction(auth.storeId, async (tx) => {
    return tx
      .update(enquiries)
      .set({ status: body.status!, updatedAt: new Date() })
      .where(and(eq(enquiries.id, body.id!), eq(enquiries.storeId, auth.storeId)))
      .returning();
  });

  if (!updated) return apiError(404, "NOT_FOUND", "Enquiry not found");

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "PHARMACIST",
    action: "ENQUIRY_STATUS_UPDATED",
    entityType: "enquiry",
    entityId: updated.id,
    payload: { status: body.status },
  });

  return NextResponse.json({ enquiry: updated });
}
