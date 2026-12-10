import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { withPlatformTransaction, stores, notifications, securityEvents } from "@aetherrx/database";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireSuperAdminAuth } from "@/lib/http";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdminAuth(req, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const { id: storeId } = await context.params;
  const body = (await req.json()) as { action?: "suspend" | "restore"; reason?: string };
  const action = body.action === "restore" ? "restore" : "suspend";
  const reason = (body.reason ?? "").trim() || (action === "suspend" ? "Administrative suspension" : "Restored after compliance check");

  const updated = await withPlatformTransaction(async (db) => {
    const existing = await db.select().from(stores).where(eq(stores.id, storeId)).limit(1);
    if (!existing[0]) return null;

    const [row] = await db
      .update(stores)
      .set({
        operationalStatus: action === "suspend" ? "SUSPENDED" : "ACTIVE",
        websitePublished: action === "suspend" ? false : existing[0].websitePublished,
        suspendedReason: action === "suspend" ? reason : null,
        updatedAt: new Date(),
      })
      .where(eq(stores.id, storeId))
      .returning();

    await db.insert(notifications).values({
      storeId,
      category: "VERIFICATION",
      title: action === "suspend" ? "Store account suspended" : "Store account restored",
      body: reason,
    });

    await db.insert(securityEvents).values({
      storeId,
      userId: auth.ctx.user.id,
      severity: action === "suspend" ? "HIGH" : "INFO",
      eventType: action === "suspend" ? "STORE_SUSPENDED" : "STORE_RESTORED",
      summary: `${action.toUpperCase()} store ${existing[0].slug}: ${reason}`,
    });

    return row!;
  });

  if (!updated) return apiError(404, "STORE_NOT_FOUND", "Store not found");

  await appendAuditEvent({
    storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: "SUPER_ADMIN",
    action: action === "suspend" ? "STORE_SUSPENDED" : "STORE_RESTORED",
    entityType: "store",
    entityId: storeId,
    payload: { reason },
  });

  return NextResponse.json({ store: updated });
}
