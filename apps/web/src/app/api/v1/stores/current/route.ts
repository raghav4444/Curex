import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import {
  withTenantTransaction,
  withPlatformTransaction,
  stores,
  storeDomains,
  licences,
  pharmacists,
} from "@aetherrx/database";
import { appendAuditEvent } from "@aetherrx/auth";
import { storeSettingsUpdateSchema } from "@aetherrx/validation";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "store:read");
  if (!auth.ok) return auth.response;

  const bundle = await withPlatformTransaction(async (db) => {
    const [storeRows, domainRows, licenceRows, pharmacistRows] = await Promise.all([
      db.select().from(stores).where(eq(stores.id, auth.storeId)).limit(1),
      db.select().from(storeDomains).where(eq(storeDomains.storeId, auth.storeId)),
      db.select().from(licences).where(eq(licences.storeId, auth.storeId)),
      db.select().from(pharmacists).where(eq(pharmacists.storeId, auth.storeId)),
    ]);

    return {
      store: storeRows[0] ?? null,
      domains: domainRows,
      licences: licenceRows,
      pharmacists: pharmacistRows,
    };
  });

  if (!bundle.store) return apiError(404, "STORE_NOT_FOUND", "Active store not found");
  return NextResponse.json(bundle);
}

export async function PATCH(req: Request) {
  const auth = await requireStoreAuth(req, "store:update_settings", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid JSON payload");
  }

  const parsed = storeSettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid store settings", parsed.error.flatten());
  }

  const d = parsed.data;
  const updated = await withTenantTransaction(auth.storeId, async (tx) => {
    const [row] = await tx
      .update(stores)
      .set({
        ...(d.name ? { name: d.name } : {}),
        ...(d.tagline ? { tagline: d.tagline } : {}),
        ...(d.phone ? { phone: d.phone } : {}),
        ...(d.whatsappPhone !== undefined ? { whatsappPhone: d.whatsappPhone } : {}),
        ...(d.email ? { email: d.email } : {}),
        ...(d.addressLine1 ? { addressLine1: d.addressLine1 } : {}),
        ...(d.addressLine2 !== undefined ? { addressLine2: d.addressLine2 } : {}),
        ...(d.city ? { city: d.city } : {}),
        ...(d.state ? { state: d.state } : {}),
        ...(d.postalCode ? { postalCode: d.postalCode } : {}),
        ...(d.operatingHours ? { operatingHours: d.operatingHours } : {}),
        ...(d.serviceAreas ? { serviceAreas: d.serviceAreas } : {}),
        updatedAt: new Date(),
      })
      .where(eq(stores.id, auth.storeId))
      .returning();

    if (d.customDomain) {
      const existing = await tx
        .select({ id: storeDomains.id })
        .from(storeDomains)
        .where(
          and(eq(storeDomains.storeId, auth.storeId), eq(storeDomains.hostname, d.customDomain))
        )
        .limit(1);
      if (existing.length === 0) {
        await tx.insert(storeDomains).values({
          storeId: auth.storeId,
          hostname: d.customDomain,
          type: "CUSTOM",
          verified: false,
          verificationTxtToken: `aetherrx-verify=${crypto.randomBytes(6).toString("hex")}`,
          isPrimary: false,
        });
      }
    }

    return row;
  });

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: "STORE_SETTINGS_UPDATED",
    entityType: "store",
    entityId: auth.storeId,
    payload: { updatedFields: Object.keys(d) },
  });

  return NextResponse.json({ store: updated });
}
