import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import {
  withTenantTransaction,
  withPlatformTransaction,
  subscriptions,
  invoices,
} from "@aetherrx/database";
import { PLATFORM_PLANS } from "@aetherrx/config";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "store:read");
  if (!auth.ok) return auth.response;

  const data = await withTenantTransaction(auth.storeId, async (tx) => {
    const [subRows, invoiceRows] = await Promise.all([
      tx.select().from(subscriptions).where(eq(subscriptions.storeId, auth.storeId)).limit(1),
      tx
        .select()
        .from(invoices)
        .where(eq(invoices.storeId, auth.storeId))
        .orderBy(desc(invoices.createdAt))
        .limit(20),
    ]);
    return {
      subscription: subRows[0] ?? null,
      invoices: invoiceRows,
      plans: PLATFORM_PLANS,
    };
  });

  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "billing:manage", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as {
    planCode?: "ESSENTIAL" | "GROWTH" | "ENTERPRISE";
    billingCycle?: "MONTHLY" | "ANNUAL";
  };

  const plan = PLATFORM_PLANS.find((p) => p.code === body.planCode);
  if (!plan) return apiError(400, "INVALID_PLAN", "Unknown subscription plan");

  const billingCycle = body.billingCycle === "ANNUAL" ? "ANNUAL" : "MONTHLY";
  const amountPaise =
    (billingCycle === "ANNUAL" ? plan.annualPriceInr : plan.monthlyPriceInr) * 100;
  const gstPaise = Math.round(amountPaise * 0.18);
  const totalPaise = amountPaise + gstPaise;

  const updated = await withPlatformTransaction(async (db) => {
    const now = new Date();
    const periodEnd = new Date(
      Date.now() + (billingCycle === "ANNUAL" ? 365 : 30) * 86_400_000
    );

    const [sub] = await db
      .update(subscriptions)
      .set({
        planCode: plan.code,
        billingCycle,
        status: "ACTIVE",
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        updatedAt: now,
      })
      .where(eq(subscriptions.storeId, auth.storeId))
      .returning();

    const invoiceNumber = `INV-${now.getUTCFullYear()}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    const [inv] = await db
      .insert(invoices)
      .values({
        storeId: auth.storeId,
        subscriptionId: sub!.id,
        invoiceNumber,
        amountPaise,
        gstPaise,
        totalPaise,
        status: "PAID",
        idempotencyKey: `upgrade-${auth.storeId}-${crypto.randomUUID()}`,
        paidAt: now,
        dueDate: now,
      })
      .returning();

    return { subscription: sub!, invoice: inv! };
  });

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: "SUBSCRIPTION_PLAN_CHANGED",
    entityType: "subscription",
    entityId: updated.subscription.id,
    payload: { planCode: plan.code, billingCycle, invoiceNumber: updated.invoice.invoiceNumber },
  });

  return NextResponse.json(updated);
}
