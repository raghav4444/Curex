import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { withPlatformTransaction, invoices, subscriptions } from "@aetherrx/database";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError } from "@/lib/http";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-aetherrx-webhook-signature") ?? "";
  const secret = process.env.WEBHOOK_SIGNING_SECRET ?? "aetherrx-dev-webhook-secret-928374928374";
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return apiError(401, "INVALID_WEBHOOK_SIGNATURE", "Webhook signature verification failed");
  }

  let payload: {
    eventId?: string;
    type?: "invoice.paid" | "invoice.payment_failed";
    storeId?: string;
    amountPaise?: number;
  };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    return apiError(400, "INVALID_JSON", "Malformed webhook JSON");
  }

  if (!payload.eventId || !payload.storeId || !payload.type) {
    return apiError(400, "VALIDATION_ERROR", "Missing eventId, storeId, or type");
  }

  const outcome = await withPlatformTransaction(async (db) => {
    const existing = await db
      .select({ id: invoices.id })
      .from(invoices)
      .where(eq(invoices.idempotencyKey, payload.eventId!))
      .limit(1);
    if (existing.length > 0) return { deduplicated: true };

    const subRows = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.storeId, payload.storeId!))
      .limit(1);
    const sub = subRows[0];
    if (!sub) return { notFound: true };

    const amount = payload.amountPaise ?? 299900;
    const gst = Math.round(amount * 0.18);
    const now = new Date();

    if (payload.type === "invoice.payment_failed") {
      await db
        .update(subscriptions)
        .set({
          status: "GRACE_PERIOD",
          graceEndsAt: new Date(Date.now() + 7 * 86_400_000),
          updatedAt: now,
        })
        .where(eq(subscriptions.id, sub.id));
    } else {
      await db
        .update(subscriptions)
        .set({ status: "ACTIVE", graceEndsAt: null, updatedAt: now })
        .where(eq(subscriptions.id, sub.id));
    }

    await db.insert(invoices).values({
      storeId: payload.storeId!,
      subscriptionId: sub.id,
      invoiceNumber: `INV-WH-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      amountPaise: amount,
      gstPaise: gst,
      totalPaise: amount + gst,
      status: payload.type === "invoice.paid" ? "PAID" : "FAILED",
      idempotencyKey: payload.eventId!,
      paidAt: payload.type === "invoice.paid" ? now : null,
      dueDate: now,
    });

    return { deduplicated: false };
  });

  if ("notFound" in outcome && outcome.notFound) {
    return apiError(404, "SUBSCRIPTION_NOT_FOUND", "Store subscription not found");
  }

  await appendAuditEvent({
    storeId: payload.storeId,
    actorUserId: null,
    actorRole: "BILLING_WEBHOOK",
    action: payload.type,
    entityType: "invoice",
    entityId: payload.eventId,
    payload: { deduplicated: Boolean(outcome.deduplicated) },
  });

  return NextResponse.json({ received: true, deduplicated: Boolean(outcome.deduplicated) });
}
