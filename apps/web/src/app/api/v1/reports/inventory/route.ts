import { NextResponse } from "next/server";
import { and, desc, eq, gte, isNull } from "drizzle-orm";
import {
  withTenantTransaction,
  medicines,
  stockBatches,
  stockMovements,
  categories,
} from "@aetherrx/database";
import { calculateDaysUntilExpiry } from "@aetherrx/inventory";
import { requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "reports:export");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const format = url.searchParams.get("format") ?? "json";
  const categoryId = url.searchParams.get("categoryId") ?? "";
  const days = Math.min(365, Math.max(1, Number(url.searchParams.get("days") ?? 30)));
  const since = new Date(Date.now() - days * 86_400_000);

  const report = await withTenantTransaction(auth.storeId, async (tx) => {
    const medConds = [eq(medicines.storeId, auth.storeId), isNull(medicines.deletedAt)];
    if (categoryId) medConds.push(eq(medicines.categoryId, categoryId));

    const [medRows, batchRows, catRows, moveRows] = await Promise.all([
      tx.select().from(medicines).where(and(...medConds)),
      tx.select().from(stockBatches).where(eq(stockBatches.storeId, auth.storeId)),
      tx.select().from(categories).where(eq(categories.storeId, auth.storeId)),
      tx
        .select()
        .from(stockMovements)
        .where(and(eq(stockMovements.storeId, auth.storeId), gte(stockMovements.createdAt, since)))
        .orderBy(desc(stockMovements.createdAt))
        .limit(200),
    ]);

    const catMap = new Map(catRows.map((c) => [c.id, c.name]));
    const medMap = new Map(medRows.map((m) => [m.id, m]));
    const now = new Date();

    const categoryValuation = new Map<
      string,
      { categoryName: string; medicineCount: number; units: number; costPaise: number; mrpPaise: number }
    >();

    const rows = medRows.map((m) => {
      const mBatches = batchRows.filter((b) => b.medicineId === m.id && !b.isDisposed);
      let activeUnits = 0;
      let expiredUnits = 0;
      let costPaise = 0;
      let mrpPaise = 0;

      for (const b of mBatches) {
        if (calculateDaysUntilExpiry(b.expiryDate, now) <= 0) {
          expiredUnits += b.quantityOnHand;
        } else {
          activeUnits += b.quantityOnHand;
          costPaise += b.quantityOnHand * b.purchasePricePaise;
          mrpPaise += b.quantityOnHand * b.mrpPaise;
        }
      }

      const catName = (m.categoryId ? catMap.get(m.categoryId) : null) ?? "Uncategorized";
      const bucket = categoryValuation.get(catName) ?? {
        categoryName: catName,
        medicineCount: 0,
        units: 0,
        costPaise: 0,
        mrpPaise: 0,
      };
      bucket.medicineCount += 1;
      bucket.units += activeUnits;
      bucket.costPaise += costPaise;
      bucket.mrpPaise += mrpPaise;
      categoryValuation.set(catName, bucket);

      return {
        sku: m.sku,
        name: m.name,
        category: catName,
        scheduleClass: m.scheduleClass,
        activeUnits,
        expiredUnits,
        costValuationInr: Number((costPaise / 100).toFixed(2)),
        mrpValuationInr: Number((mrpPaise / 100).toFixed(2)),
      };
    });

    const movements = moveRows.map((mv) => ({
      id: mv.id,
      medicineName: medMap.get(mv.medicineId)?.name ?? "Medicine",
      movementType: mv.movementType,
      quantityDelta: mv.quantityDelta,
      balanceAfter: mv.balanceAfter,
      reasonCode: mv.reasonCode,
      createdAt: mv.createdAt.toISOString(),
    }));

    return {
      generatedAt: now.toISOString(),
      periodDays: days,
      rows,
      categoryBreakdown: Array.from(categoryValuation.values()),
      movements,
    };
  });

  if (format === "csv") {
    const header = "SKU,Medicine,Category,Schedule,ActiveUnits,ExpiredUnits,CostValuationINR,MrpValuationINR";
    const lines = report.rows.map((r) =>
      [
        r.sku,
        `"${r.name.replace(/"/g, '""')}"`,
        `"${r.category.replace(/"/g, '""')}"`,
        r.scheduleClass,
        r.activeUnits,
        r.expiredUnits,
        r.costValuationInr,
        r.mrpValuationInr,
      ].join(",")
    );
    const csv = [header, ...lines].join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="aetherrx-inventory-report-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
      },
    });
  }

  return NextResponse.json(report);
}
