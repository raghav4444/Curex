import { NextResponse } from "next/server";
import { desc, sql } from "drizzle-orm";
import {
  withPlatformTransaction,
  stores,
  licences,
  pharmacists,
  users,
  subscriptions,
  invoices,
  supportTickets,
  securityEvents,
  platformSettings,
  backupSnapshots,
  supportAccessGrants,
  medicines,
} from "@aetherrx/database";
import { requireSuperAdminAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireSuperAdminAuth(req);
  if (!auth.ok) return auth.response;

  const data = await withPlatformTransaction(async (db) => {
    const [
      allStores,
      allLicences,
      allPharmacists,
      allUsers,
      allSubs,
      allInvoices,
      allTickets,
      recentSecurity,
      settingsRows,
      backups,
      supportGrants,
      medCountRows,
    ] = await Promise.all([
      db.select().from(stores).orderBy(desc(stores.createdAt)),
      db.select().from(licences).orderBy(desc(licences.createdAt)),
      db.select().from(pharmacists),
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          platformRole: users.platformRole,
          mfaEnabled: users.mfaEnabled,
          isActive: users.isActive,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(100),
      db.select().from(subscriptions),
      db.select().from(invoices).orderBy(desc(invoices.createdAt)).limit(50),
      db.select().from(supportTickets).orderBy(desc(supportTickets.updatedAt)).limit(50),
      db.select().from(securityEvents).orderBy(desc(securityEvents.createdAt)).limit(40),
      db.select().from(platformSettings),
      db.select().from(backupSnapshots).orderBy(desc(backupSnapshots.createdAt)).limit(10),
      db.select().from(supportAccessGrants).orderBy(desc(supportAccessGrants.createdAt)).limit(20),
      db.select({ count: sql<number>`count(*)::int` }).from(medicines),
    ]);

    const subByStore = new Map(allSubs.map((s) => [s.storeId, s]));
    const enrichedStores = allStores.map((st) => ({
      ...st,
      subscription: subByStore.get(st.id) ?? null,
      licences: allLicences.filter((l) => l.storeId === st.id),
      pharmacists: allPharmacists.filter((p) => p.storeId === st.id),
    }));

    const verifiedStoresCount = allStores.filter((s) => s.verificationStatus === "VERIFIED").length;
    const pendingVerificationCount = allStores.filter(
      (s) => s.verificationStatus === "PENDING_VERIFICATION" || s.verificationStatus === "UNDER_REVIEW"
    ).length;
    const publishedStoresCount = allStores.filter((s) => s.websitePublished).length;
    const paidRevenuePaise = allInvoices
      .filter((i) => i.status === "PAID")
      .reduce((acc, i) => acc + i.totalPaise, 0);

    return {
      kpis: {
        totalStores: allStores.length,
        verifiedStoresCount,
        pendingVerificationCount,
        publishedStoresCount,
        totalMedicinesAcrossPlatform: medCountRows[0]?.count ?? 0,
        paidRevenuePaise,
        openTicketsCount: allTickets.filter((t) => t.status !== "RESOLVED").length,
      },
      stores: enrichedStores,
      users: allUsers,
      invoices: allInvoices,
      supportTickets: allTickets,
      securityEvents: recentSecurity,
      platformSettings: settingsRows[0]?.value ?? {},
      backupSnapshots: backups,
      supportAccessGrants: supportGrants,
    };
  });

  return NextResponse.json(data);
}
