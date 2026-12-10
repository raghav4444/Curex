import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { withPlatformTransaction, platformSettings } from "@aetherrx/database";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireSuperAdminAuth } from "@/lib/http";

export async function PATCH(req: Request) {
  const auth = await requireSuperAdminAuth(req, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as Record<string, unknown>;
  if (!body || typeof body !== "object") {
    return apiError(400, "INVALID_JSON", "Settings object required");
  }

  const [updated] = await withPlatformTransaction(async (db) => {
    return db
      .insert(platformSettings)
      .values({
        key: "global_config",
        value: body,
        updatedByUserId: auth.ctx.user.id,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: platformSettings.key,
        set: {
          value: body,
          updatedByUserId: auth.ctx.user.id,
          updatedAt: new Date(),
        },
      })
      .returning();
  });

  await appendAuditEvent({
    storeId: null,
    actorUserId: auth.ctx.user.id,
    actorRole: "SUPER_ADMIN",
    action: "PLATFORM_SETTINGS_UPDATED",
    entityType: "platform_settings",
    entityId: "global_config",
    payload: { keys: Object.keys(body) },
  });

  return NextResponse.json({ settings: updated?.value ?? {} });
}
