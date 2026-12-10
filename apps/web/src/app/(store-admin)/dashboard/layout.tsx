import React from "react";
import { redirect } from "next/navigation";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  withPlatformTransaction,
  withTenantTransaction,
  stores,
  enquiries,
  reservations,
} from "@aetherrx/database";
import { getServerAuthContext } from "@/lib/http";
import { GUEST_CUSTOMER_EMAIL } from "@aetherrx/auth";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function StoreAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    redirect("/login");
  }
  if (!ctx.activeStoreId || !ctx.activeStoreRole) {
    if (ctx.user.platformRole === "SUPER_ADMIN") {
      redirect("/super-admin");
    }
    if (ctx.user.email === GUEST_CUSTOMER_EMAIL) {
      redirect("/login");
    }
    redirect("/onboarding");
  }

  const store = await withPlatformTransaction(async (db) => {
    const rows = await db
      .select({
        id: stores.id,
        slug: stores.slug,
        name: stores.name,
        verificationStatus: stores.verificationStatus,
        websitePublished: stores.websitePublished,
      })
      .from(stores)
      .where(eq(stores.id, ctx.activeStoreId!))
      .limit(1);
    return rows[0] ?? null;
  });

  if (!store) redirect("/onboarding");

  const pendingEnquiriesCount = await withTenantTransaction(ctx.activeStoreId!, async (tx) => {
    const [enqCount, resCount] = await Promise.all([
      tx
        .select({ count: sql<number>`count(*)::int` })
        .from(enquiries)
        .where(and(eq(enquiries.storeId, store.id), inArray(enquiries.status, ["NEW", "IN_PROGRESS"]))),
      tx
        .select({ count: sql<number>`count(*)::int` })
        .from(reservations)
        .where(
          and(
            eq(reservations.storeId, store.id),
            inArray(reservations.status, ["PENDING_VERIFICATION", "READY_FOR_PICKUP"])
          )
        ),
    ]);
    return (enqCount[0]?.count ?? 0) + (resCount[0]?.count ?? 0);
  });

  return (
    <AdminShell
      meta={{
        id: store.id,
        slug: store.slug,
        name: store.name,
        verificationStatus: store.verificationStatus,
        websitePublished: store.websitePublished,
        userName: ctx.user.name,
        userRole: ctx.activeStoreRole,
        isSuperAdmin: ctx.user.platformRole === "SUPER_ADMIN",
        pendingEnquiriesCount,
      }}
    >
      {children}
    </AdminShell>
  );
}
