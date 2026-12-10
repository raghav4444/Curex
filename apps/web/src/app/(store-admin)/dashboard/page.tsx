import React from "react";
import { redirect } from "next/navigation";
import { asc, eq, isNull, and, ne } from "drizzle-orm";
import {
  withPlatformTransaction,
  withTenantTransaction,
  stores,
  licences,
  categories,
  medicines,
  stockBatches,
} from "@aetherrx/database";
import { getStoreDashboardSnapshot } from "@aetherrx/inventory";
import { getServerAuthContext } from "@/lib/http";
import { DashboardOverviewClient } from "@/components/admin/DashboardOverviewClient";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const ctx = await getServerAuthContext();
  if (!ctx || !ctx.activeStoreId) redirect("/login");

  const todayIso = new Date().toISOString().slice(0, 10);

  const [store, snapshot, storeInsights] = await Promise.all([
    withPlatformTransaction(async (db) => {
      const rows = await db
        .select({ slug: stores.slug, name: stores.name })
        .from(stores)
        .where(eq(stores.id, ctx.activeStoreId!))
        .limit(1);
      return rows[0] ?? null;
    }),
    getStoreDashboardSnapshot(ctx.activeStoreId, 30),
    withTenantTransaction(ctx.activeStoreId, async (tx) => {
      const [licenceRows, catRows, medRows, batchRows] = await Promise.all([
        tx
          .select({
            id: licences.id,
            licenceNumber: licences.licenceNumber,
            licenceType: licences.licenceType,
            expiresOn: licences.expiresOn,
            verificationStatus: licences.verificationStatus,
          })
          .from(licences)
          .where(eq(licences.storeId, ctx.activeStoreId!))
          .orderBy(asc(licences.expiresOn)),
        tx
          .select({
            id: categories.id,
            name: categories.name,
          })
          .from(categories)
          .where(eq(categories.storeId, ctx.activeStoreId!)),
        tx
          .select({
            id: medicines.id,
            categoryId: medicines.categoryId,
            reorderThreshold: medicines.reorderThreshold,
          })
          .from(medicines)
          .where(
            and(
              eq(medicines.storeId, ctx.activeStoreId!),
              isNull(medicines.deletedAt),
              ne(medicines.visibility, "ARCHIVED")
            )
          ),
        tx
          .select({
            medicineId: stockBatches.medicineId,
            expiryDate: stockBatches.expiryDate,
            quantityOnHand: stockBatches.quantityOnHand,
            quantityReserved: stockBatches.quantityReserved,
            isDisposed: stockBatches.isDisposed,
          })
          .from(stockBatches)
          .where(eq(stockBatches.storeId, ctx.activeStoreId!)),
      ]);

      const stockByMed = new Map<string, number>();
      for (const b of batchRows) {
        if (b.isDisposed || b.expiryDate < todayIso) continue;
        const avail = Math.max(0, b.quantityOnHand - b.quantityReserved);
        stockByMed.set(b.medicineId, (stockByMed.get(b.medicineId) ?? 0) + avail);
      }

      let inStockCount = 0;
      let limitedCount = 0;
      let outOfStockCount = 0;
      const countByCat = new Map<string, number>();

      for (const m of medRows) {
        const qty = stockByMed.get(m.id) ?? 0;
        if (qty === 0) outOfStockCount++;
        else if (qty <= m.reorderThreshold) limitedCount++;
        else inStockCount++;

        if (m.categoryId) {
          countByCat.set(m.categoryId, (countByCat.get(m.categoryId) ?? 0) + 1);
        }
      }

      const categoryDistribution = catRows
        .map((c) => ({ name: c.name, count: countByCat.get(c.id) ?? 0 }))
        .filter((c) => c.count > 0);

      return {
        licences: licenceRows,
        categoryDistribution,
        availabilityCounts: {
          inStock: inStockCount,
          limited: limitedCount,
          outOfStock: outOfStockCount,
        },
      };
    }),
  ]);

  if (!store) redirect("/onboarding");

  return (
    <DashboardOverviewClient
      initialData={snapshot}
      storeSlug={store.slug}
      storeName={store.name}
      userName={ctx.user.name}
      licences={storeInsights.licences}
      categoryDistribution={storeInsights.categoryDistribution}
      availabilityCounts={storeInsights.availabilityCounts}
    />
  );
}
