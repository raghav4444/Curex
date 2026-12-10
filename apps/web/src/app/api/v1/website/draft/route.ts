import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import {
  withTenantTransaction,
  storeThemes,
  websiteVersions,
  stores,
} from "@aetherrx/database";
import { websiteSnapshotSchema } from "@aetherrx/validation";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "store:read");
  if (!auth.ok) return auth.response;

  const data = await withTenantTransaction(auth.storeId, async (tx) => {
    const [themeRows, versionRows, storeRows] = await Promise.all([
      tx.select().from(storeThemes).where(eq(storeThemes.storeId, auth.storeId)).limit(1),
      tx
        .select()
        .from(websiteVersions)
        .where(eq(websiteVersions.storeId, auth.storeId))
        .orderBy(desc(websiteVersions.versionNumber))
        .limit(15),
      tx
        .select({
          slug: stores.slug,
          name: stores.name,
          verificationStatus: stores.verificationStatus,
          websitePublished: stores.websitePublished,
          publishedAt: stores.publishedAt,
        })
        .from(stores)
        .where(eq(stores.id, auth.storeId))
        .limit(1),
    ]);

    return {
      store: storeRows[0] ?? null,
      theme: themeRows[0] ?? null,
      versions: versionRows,
    };
  });

  return NextResponse.json(data);
}

export async function PATCH(req: Request) {
  const auth = await requireStoreAuth(req, "website:edit_draft", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid JSON payload");
  }

  const parsed = websiteSnapshotSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "WEBSITE_VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Website customization failed validation",
      parsed.error.flatten()
    );
  }

  const updated = await withTenantTransaction(auth.storeId, async (tx) => {
    const [row] = await tx
      .update(storeThemes)
      .set({
        draftSnapshot: parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(storeThemes.storeId, auth.storeId))
      .returning();
    return row;
  });

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: "WEBSITE_DRAFT_SAVED",
    entityType: "store_theme",
    entityId: auth.storeId,
    payload: { themePresetId: parsed.data.themePresetId },
  });

  return NextResponse.json({ theme: updated });
}
