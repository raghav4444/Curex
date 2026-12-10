import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import {
  withTenantTransaction,
  withPlatformTransaction,
  storeThemes,
  websiteVersions,
  stores,
  licences,
} from "@aetherrx/database";
import { websiteSnapshotSchema } from "@aetherrx/validation";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "website:publish", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  let note = "Published storefront update";
  let rollbackToVersionId: string | undefined;
  try {
    const body = (await req.json()) as { note?: string; rollbackToVersionId?: string };
    if (body.note) note = body.note;
    if (body.rollbackToVersionId) rollbackToVersionId = body.rollbackToVersionId;
  } catch {
    // Allow empty body for standard publish
  }

  // Mandatory compliance check: unverified or suspended pharmacies CANNOT publish publicly!
  const complianceCheck = await withPlatformTransaction(async (db) => {
    const [storeRows, licenceRows] = await Promise.all([
      db.select().from(stores).where(eq(stores.id, auth.storeId)).limit(1),
      db
        .select()
        .from(licences)
        .where(
          and(eq(licences.storeId, auth.storeId), eq(licences.verificationStatus, "VERIFIED"))
        ),
    ]);
    return { store: storeRows[0] ?? null, verifiedLicences: licenceRows };
  });

  const store = complianceCheck.store;
  if (!store) return apiError(404, "STORE_NOT_FOUND", "Store not found");
  if (store.operationalStatus === "SUSPENDED") {
    return apiError(
      403,
      "STORE_SUSPENDED",
      "Suspended pharmacies cannot publish storefront changes."
    );
  }
  if (store.verificationStatus !== "VERIFIED" || complianceCheck.verifiedLicences.length === 0) {
    return apiError(
      403,
      "STORE_UNVERIFIED",
      "Store drug licences must be verified by AetherRx Governance before public storefront publication."
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const hasActiveNonExpiredLicence = complianceCheck.verifiedLicences.some(
    (l) => l.expiresOn > todayIso
  );
  if (!hasActiveNonExpiredLicence) {
    return apiError(
      403,
      "LICENCE_EXPIRED",
      "All verified drug licences have expired. Upload a renewed licence before publishing."
    );
  }

  const published = await withTenantTransaction(auth.storeId, async (tx) => {
    const themeRows = await tx
      .select()
      .from(storeThemes)
      .where(eq(storeThemes.storeId, auth.storeId))
      .limit(1);
    const theme = themeRows[0];
    if (!theme) return { error: apiError(404, "THEME_NOT_FOUND", "Website theme missing") };

    let targetSnapshot = theme.draftSnapshot;
    if (rollbackToVersionId) {
      const targetVer = await tx
        .select()
        .from(websiteVersions)
        .where(
          and(
            eq(websiteVersions.id, rollbackToVersionId),
            eq(websiteVersions.storeId, auth.storeId)
          )
        )
        .limit(1);
      if (!targetVer[0]) {
        return { error: apiError(404, "VERSION_NOT_FOUND", "Target rollback version not found") };
      }
      targetSnapshot = targetVer[0].snapshot;
      note = `Rollback to version v${targetVer[0].versionNumber}`;
    }

    const validSnapshot = websiteSnapshotSchema.safeParse(targetSnapshot);
    if (!validSnapshot.success) {
      return {
        error: apiError(
          400,
          "INVALID_SNAPSHOT",
          validSnapshot.error.issues[0]?.message ?? "Snapshot failed pre-publish validation"
        ),
      };
    }

    const nextVersion = theme.publishedVersionNumber + 1;
    const now = new Date();

    const [versionRow] = await tx
      .insert(websiteVersions)
      .values({
        storeId: auth.storeId,
        versionNumber: nextVersion,
        snapshot: validSnapshot.data,
        publishedByUserId: auth.ctx.user.id,
        note,
        rollbackFromVersionId: rollbackToVersionId ?? null,
      })
      .returning();

    await tx
      .update(storeThemes)
      .set({
        draftSnapshot: validSnapshot.data,
        publishedSnapshot: validSnapshot.data,
        publishedVersionNumber: nextVersion,
        updatedAt: now,
      })
      .where(eq(storeThemes.storeId, auth.storeId));

    await tx
      .update(stores)
      .set({ websitePublished: true, publishedAt: now, updatedAt: now })
      .where(eq(stores.id, auth.storeId));

    return { version: versionRow! };
  });

  if ("error" in published && published.error) return published.error;

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: rollbackToVersionId ? "WEBSITE_ROLLED_BACK" : "WEBSITE_PUBLISHED",
    entityType: "website_version",
    entityId: String(published.version.versionNumber),
    payload: { versionNumber: published.version.versionNumber, note },
  });

  return NextResponse.json(published, { status: 201 });
}
