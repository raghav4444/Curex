import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import {
  withPlatformTransaction,
  withTenantTransaction,
  reservations,
  medicines,
  stores,
  notifications,
} from "@aetherrx/database";
import { checkSlidingRateLimit, appendAuditEvent } from "@aetherrx/auth";
import { COMPLIANCE_NOTICES } from "@aetherrx/config";
import { createReservationSchema } from "@aetherrx/validation";
import { apiError, getClientIpHash, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "enquiries:manage");
  if (!auth.ok) return auth.response;

  const list = await withTenantTransaction(auth.storeId, async (tx) => {
    const rows = await tx
      .select({
        id: reservations.id,
        referenceCode: reservations.referenceCode,
        customerName: reservations.customerName,
        customerPhone: reservations.customerPhone,
        medicineId: reservations.medicineId,
        medicineName: medicines.name,
        prescriptionRequired: medicines.prescriptionRequired,
        scheduleClass: medicines.scheduleClass,
        requestedQuantity: reservations.requestedQuantity,
        hasPrescriptionDeclared: reservations.hasPrescriptionDeclared,
        pharmacistVerifiedAt: reservations.pharmacistVerifiedAt,
        status: reservations.status,
        notes: reservations.notes,
        expiresAt: reservations.expiresAt,
        createdAt: reservations.createdAt,
      })
      .from(reservations)
      .innerJoin(medicines, eq(reservations.medicineId, medicines.id))
      .where(eq(reservations.storeId, auth.storeId))
      .orderBy(desc(reservations.createdAt))
      .limit(50);
    return rows;
  });

  return NextResponse.json({ reservations: list });
}

export async function POST(req: Request) {
  const ipHash = getClientIpHash(req.headers);
  const rate = checkSlidingRateLimit(`reserve:${ipHash}`, 8, 60_000);
  if (!rate.allowed) {
    return apiError(429, "RATE_LIMITED", "Too many reservation requests. Please wait.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid JSON");
  }

  const parsed = createReservationSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid reservation fields", parsed.error.flatten());
  }

  const d = parsed.data;
  const created = await withPlatformTransaction(async (db) => {
    const storeRows = await db
      .select()
      .from(stores)
      .where(eq(stores.slug, d.storeSlug.toLowerCase()))
      .limit(1);
    const store = storeRows[0];
    if (!store || store.operationalStatus === "SUSPENDED" || !store.websitePublished) {
      return { error: apiError(404, "STORE_NOT_AVAILABLE", "Store not accepting reservations") };
    }

    const medRows = await db
      .select()
      .from(medicines)
      .where(
        and(
          eq(medicines.id, d.medicineId),
          eq(medicines.storeId, store.id),
          eq(medicines.visibility, "PUBLISHED")
        )
      )
      .limit(1);
    const med = medRows[0];
    if (!med) {
      return { error: apiError(404, "MEDICINE_NOT_FOUND", "Medicine not found in this storefront") };
    }

    if (med.prescriptionRequired && !d.hasPrescriptionDeclared) {
      return {
        error: apiError(
          422,
          "PRESCRIPTION_CONFIRMATION_REQUIRED",
          "This Schedule H/H1 medication requires confirming you hold a valid original prescription for in-store pharmacist verification."
        ),
      };
    }

    const refCode = `RES-${store.slug.slice(0, 3).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const [row] = await db
      .insert(reservations)
      .values({
        storeId: store.id,
        medicineId: med.id,
        referenceCode: refCode,
        customerName: d.customerName,
        customerPhone: d.customerPhone,
        requestedQuantity: d.requestedQuantity,
        hasPrescriptionDeclared: d.hasPrescriptionDeclared,
        status: "PENDING_VERIFICATION",
        notes: d.notes ?? null,
        expiresAt: new Date(Date.now() + 12 * 3600 * 1000),
      })
      .returning();

    await db.insert(notifications).values({
      storeId: store.id,
      category: "ENQUIRY",
      title: `Pickup hold ${refCode}: ${med.name}`,
      body: `${d.customerName} requested ${d.requestedQuantity} unit(s). Pharmacist verification required.`,
    });

    return { reservation: row! };
  });

  if ("error" in created && created.error) return created.error;

  return NextResponse.json(
    {
      reservation: created.reservation,
      advisoryNotice: COMPLIANCE_NOTICES.en.reservationDisclaimer,
    },
    { status: 201 }
  );
}

export async function PATCH(req: Request) {
  const auth = await requireStoreAuth(req, "reservations:verify_rx", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as {
    id?: string;
    status?: "PENDING_VERIFICATION" | "READY_FOR_PICKUP" | "FULFILLED" | "CANCELLED";
    confirmPrescription?: boolean;
  };

  if (!body.id || !body.status) {
    return apiError(400, "VALIDATION_ERROR", "id and status are required");
  }

  const updated = await withTenantTransaction(auth.storeId, async (tx) => {
    const existingRows = await tx
      .select({
        id: reservations.id,
        medicineId: reservations.medicineId,
        pharmacistVerifiedAt: reservations.pharmacistVerifiedAt,
      })
      .from(reservations)
      .where(and(eq(reservations.id, body.id!), eq(reservations.storeId, auth.storeId)))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) return { error: apiError(404, "NOT_FOUND", "Reservation not found") };

    const medRows = await tx
      .select({ prescriptionRequired: medicines.prescriptionRequired })
      .from(medicines)
      .where(eq(medicines.id, existing.medicineId))
      .limit(1);

    const rxRequired = medRows[0]?.prescriptionRequired ?? false;
    const willBeVerified = Boolean(body.confirmPrescription || existing.pharmacistVerifiedAt);

    if (
      rxRequired &&
      (body.status === "READY_FOR_PICKUP" || body.status === "FULFILLED") &&
      !willBeVerified
    ) {
      return {
        error: apiError(
          422,
          "RX_VERIFICATION_REQUIRED",
          "Pharmacist must explicitly confirm valid prescription inspection before approving pickup or fulfillment."
        ),
      };
    }

    const [row] = await tx
      .update(reservations)
      .set({
        status: body.status!,
        ...(body.confirmPrescription
          ? { pharmacistVerifiedAt: new Date(), pharmacistUserId: auth.ctx.user.id }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(reservations.id, existing.id))
      .returning();

    return { reservation: row! };
  });

  if ("error" in updated && updated.error) return updated.error;

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "PHARMACIST",
    action: "RESERVATION_UPDATED",
    entityType: "reservation",
    entityId: updated.reservation.id,
    payload: { status: body.status, confirmPrescription: Boolean(body.confirmPrescription) },
  });

  return NextResponse.json(updated);
}
