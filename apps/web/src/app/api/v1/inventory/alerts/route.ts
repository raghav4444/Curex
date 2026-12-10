import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import {
  withTenantTransaction,
  cycleCounts,
  inventoryAlertRules,
} from "@aetherrx/database";
import { getStoreDashboardSnapshot } from "@aetherrx/inventory";
import { appendAuditEvent } from "@aetherrx/auth";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "medicines:read");
  if (!auth.ok) return auth.response;

  const rangeParam = Number(new URL(req.url).searchParams.get("rangeDays") ?? 30);
  const rangeDays = rangeParam === 7 || rangeParam === 90 ? rangeParam : 30;

  const [snapshot, rules, recentCounts] = await Promise.all([
    getStoreDashboardSnapshot(auth.storeId, rangeDays),
    withTenantTransaction(auth.storeId, async (tx) => {
      const r = await tx
        .select()
        .from(inventoryAlertRules)
        .where(eq(inventoryAlertRules.storeId, auth.storeId))
        .limit(1);
      return r[0] ?? null;
    }),
    withTenantTransaction(auth.storeId, async (tx) => {
      return tx
        .select()
        .from(cycleCounts)
        .where(eq(cycleCounts.storeId, auth.storeId))
        .orderBy(desc(cycleCounts.createdAt))
        .limit(10);
    }),
  ]);

  return NextResponse.json({
    ...snapshot,
    alertRules: rules,
    cycleCounts: recentCounts,
  });
}

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "inventory:adjust", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as {
    action?: "update_rules" | "record_cycle_count";
    lowStockDefaultThreshold?: number;
    slowMovingDays?: number;
    emailAlertsEnabled?: boolean;
    title?: string;
    items?: Array<{
      batchId: string;
      medicineName: string;
      batchNumber: string;
      expectedQty: number;
      countedQty: number;
    }>;
  };

  if (body.action === "update_rules") {
    const updated = await withTenantTransaction(auth.storeId, async (tx) => {
      const [row] = await tx
        .update(inventoryAlertRules)
        .set({
          ...(body.lowStockDefaultThreshold !== undefined
            ? { lowStockDefaultThreshold: Math.max(0, body.lowStockDefaultThreshold) }
            : {}),
          ...(body.slowMovingDays !== undefined
            ? { slowMovingDays: Math.max(1, body.slowMovingDays) }
            : {}),
          ...(body.emailAlertsEnabled !== undefined
            ? { emailAlertsEnabled: body.emailAlertsEnabled }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(inventoryAlertRules.storeId, auth.storeId))
        .returning();
      return row;
    });

    return NextResponse.json({ alertRules: updated });
  }

  if (body.action === "record_cycle_count" && body.title && Array.isArray(body.items)) {
    const itemsWithVariance = body.items.map((it) => ({
      ...it,
      variance: it.countedQty - it.expectedQty,
    }));

    const [created] = await withTenantTransaction(auth.storeId, async (tx) => {
      return tx
        .insert(cycleCounts)
        .values({
          storeId: auth.storeId,
          createdByUserId: auth.ctx.user.id,
          title: body.title!,
          status: "RECONCILED",
          items: itemsWithVariance,
          reconciledAt: new Date(),
        })
        .returning();
    });

    await appendAuditEvent({
      storeId: auth.storeId,
      actorUserId: auth.ctx.user.id,
      actorRole: auth.ctx.activeStoreRole ?? "INVENTORY_STAFF",
      action: "CYCLE_COUNT_RECONCILED",
      entityType: "cycle_count",
      entityId: created!.id,
      payload: { title: body.title, itemCount: itemsWithVariance.length },
    });

    return NextResponse.json({ cycleCount: created }, { status: 201 });
  }

  return apiError(400, "INVALID_ACTION", "Specify action: update_rules or record_cycle_count");
}
