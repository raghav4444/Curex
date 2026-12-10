import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { withPlatformTransaction, supportAccessGrants } from "@aetherrx/database";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireSuperAdminAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireSuperAdminAuth(req);
  if (!auth.ok) return auth.response;

  const grants = await withPlatformTransaction(async (db) => {
    return db
      .select()
      .from(supportAccessGrants)
      .orderBy(desc(supportAccessGrants.createdAt))
      .limit(30);
  });

  return NextResponse.json({ grants });
}

export async function POST(req: Request) {
  const auth = await requireSuperAdminAuth(req, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as {
    action?: "grant" | "revoke";
    grantId?: string;
    storeId?: string;
    reason?: string;
    durationMinutes?: number;
    scope?: "READ_ONLY_DIAGNOSTICS" | "ASSISTED_CONFIG";
  };

  if (body.action === "revoke" && body.grantId) {
    const [revoked] = await withPlatformTransaction(async (db) => {
      return db
        .update(supportAccessGrants)
        .set({ revokedAt: new Date() })
        .where(eq(supportAccessGrants.id, body.grantId!))
        .returning();
    });
    if (!revoked) return apiError(404, "NOT_FOUND", "Support access grant not found");

    await appendAuditEvent({
      storeId: revoked.storeId,
      actorUserId: auth.ctx.user.id,
      actorRole: "SUPER_ADMIN",
      action: "SUPPORT_ACCESS_REVOKED",
      entityType: "support_access_grant",
      entityId: revoked.id,
      payload: {},
    });
    return NextResponse.json({ grant: revoked });
  }

  if (!body.storeId || !body.reason || body.reason.trim().length < 6) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "storeId and an explicit compliance reason (min 6 chars) are required for controlled support access."
    );
  }

  const mins = Math.min(240, Math.max(15, Number(body.durationMinutes ?? 60)));
  const expiresAt = new Date(Date.now() + mins * 60_000);

  const [grant] = await withPlatformTransaction(async (db) => {
    return db
      .insert(supportAccessGrants)
      .values({
        storeId: body.storeId!,
        superAdminUserId: auth.ctx.user.id,
        reason: body.reason!.trim(),
        scope: body.scope ?? "READ_ONLY_DIAGNOSTICS",
        expiresAt,
      })
      .returning();
  });

  await appendAuditEvent({
    storeId: body.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: "SUPER_ADMIN",
    action: "SUPPORT_ACCESS_GRANTED",
    entityType: "support_access_grant",
    entityId: grant!.id,
    payload: { reason: body.reason, scope: grant!.scope, durationMinutes: mins },
  });

  return NextResponse.json({ grant }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await requireSuperAdminAuth(req, { verifyCsrf: true });
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return apiError(400, "MISSING_ID", "id required");

  await withPlatformTransaction(async (db) => {
    await db
      .update(supportAccessGrants)
      .set({ revokedAt: new Date() })
      .where(and(eq(supportAccessGrants.id, id)));
  });

  return NextResponse.json({ revoked: true });
}
