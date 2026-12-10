import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import {
  withPlatformTransaction,
  stores,
  licences,
  pharmacists,
  verificationReviews,
  notifications,
} from "@aetherrx/database";
import { superAdminVerifyStoreSchema } from "@aetherrx/validation";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireSuperAdminAuth } from "@/lib/http";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdminAuth(req, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const { id: storeId } = await context.params;
  const body = await req.json();
  const parsed = superAdminVerifyStoreSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid verification payload", parsed.error.flatten());
  }

  const d = parsed.data;
  const result = await withPlatformTransaction(async (db) => {
    const storeRows = await db.select().from(stores).where(eq(stores.id, storeId)).limit(1);
    const store = storeRows[0];
    if (!store) return null;

    const nextVerificationStatus =
      d.decision === "APPROVED"
        ? "VERIFIED"
        : d.decision === "CORRECTIONS_REQUIRED"
        ? "CORRECTIONS_REQUIRED"
        : "PENDING_VERIFICATION";

    const now = new Date();
    const [updatedStore] = await db
      .update(stores)
      .set({
        verificationStatus: nextVerificationStatus,
        verifiedAt: d.decision === "APPROVED" ? now : store.verifiedAt,
        websitePublished: d.decision === "APPROVED" ? store.websitePublished : false,
        updatedAt: now,
      })
      .where(eq(stores.id, storeId))
      .returning();

    if (d.decision === "APPROVED") {
      if (d.verifyLicenceIds.length > 0) {
        await db
          .update(licences)
          .set({
            verificationStatus: "VERIFIED",
            verifiedByUserId: auth.ctx.user.id,
            verifiedAt: now,
            reviewerNotes: d.notes,
          })
          .where(
            and(
              eq(licences.storeId, storeId),
              sql`${licences.id} IN (${sql.join(
                d.verifyLicenceIds.map((lid) => sql`${lid}::uuid`),
                sql`, `
              )})`
            )
          );
      } else {
        await db
          .update(licences)
          .set({
            verificationStatus: "VERIFIED",
            verifiedByUserId: auth.ctx.user.id,
            verifiedAt: now,
            reviewerNotes: d.notes,
          })
          .where(eq(licences.storeId, storeId));
      }

      if (d.verifyPharmacistIds.length > 0) {
        await db
          .update(pharmacists)
          .set({ verificationStatus: "VERIFIED" })
          .where(
            and(
              eq(pharmacists.storeId, storeId),
              sql`${pharmacists.id} IN (${sql.join(
                d.verifyPharmacistIds.map((pid) => sql`${pid}::uuid`),
                sql`, `
              )})`
            )
          );
      } else {
        await db
          .update(pharmacists)
          .set({ verificationStatus: "VERIFIED" })
          .where(eq(pharmacists.storeId, storeId));
      }
    }

    await db.insert(verificationReviews).values({
      storeId,
      reviewerUserId: auth.ctx.user.id,
      decision: d.decision,
      notes: d.notes,
      checklist: d.checklist,
    });

    await db.insert(notifications).values({
      storeId,
      category: "VERIFICATION",
      title:
        d.decision === "APPROVED"
          ? "Pharmacy Verification Approved"
          : "Store Verification Requires Attention",
      body: d.notes,
    });

    return updatedStore!;
  });

  if (!result) return apiError(404, "STORE_NOT_FOUND", "Store not found");

  await appendAuditEvent({
    storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: "SUPER_ADMIN",
    action: "STORE_VERIFICATION_DECISION",
    entityType: "store",
    entityId: storeId,
    payload: { decision: d.decision, notes: d.notes },
  });

  return NextResponse.json({ store: result });
}
