import React from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { withPlatformTransaction, stores } from "@aetherrx/database";
import { getStoreDashboardSnapshot } from "@aetherrx/inventory";
import { getServerAuthContext } from "@/lib/http";
import { DashboardOverviewClient } from "@/components/admin/DashboardOverviewClient";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const ctx = await getServerAuthContext();
  if (!ctx || !ctx.activeStoreId) redirect("/login");

  const [store, snapshot] = await Promise.all([
    withPlatformTransaction(async (db) => {
      const rows = await db
        .select({ slug: stores.slug, name: stores.name })
        .from(stores)
        .where(eq(stores.id, ctx.activeStoreId!))
        .limit(1);
      return rows[0] ?? null;
    }),
    getStoreDashboardSnapshot(ctx.activeStoreId, 30),
  ]);

  if (!store) redirect("/onboarding");

  return (
    <DashboardOverviewClient
      initialData={snapshot}
      storeSlug={store.slug}
      storeName={store.name}
      userName={ctx.user.name}
    />
  );
}
