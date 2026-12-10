"use client";

import React, { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Button, KpiStrip, FefoHorizonRadar, StatusBadge } from "@aetherrx/ui";
import { formatInrFromPaise, LICENCE_TYPES } from "@aetherrx/config";
import type { StoreDashboardData } from "@aetherrx/inventory";
import { apiFetch } from "@/lib/clientApi";
import {
  Plus,
  Boxes,
  ExternalLink,
  FileUp,
  Download,
  Bell,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

const MovementChart = dynamic(
  () => import("@/components/admin/MovementChart").then((m) => m.MovementChart),
  { ssr: false, loading: () => <div className="h-[220px] rounded-xl bg-[var(--bg-frame)] animate-pulse" /> }
);

const StockAvailabilityDonut = dynamic(
  () => import("@/components/admin/AdminAnalyticsCharts").then((m) => m.StockAvailabilityDonut),
  { ssr: false, loading: () => <div className="h-[260px] rounded-xl bg-[var(--bg-frame)] animate-pulse" /> }
);

const CategoryDistributionBar = dynamic(
  () => import("@/components/admin/AdminAnalyticsCharts").then((m) => m.CategoryDistributionBar),
  { ssr: false, loading: () => <div className="h-[250px] rounded-xl bg-[var(--bg-frame)] animate-pulse" /> }
);

export interface DashboardLicenceItem {
  id: string;
  licenceNumber: string;
  licenceType: string;
  expiresOn: string;
  verificationStatus: string;
}

export function DashboardOverviewClient({
  initialData,
  storeSlug,
  storeName,
  userName,
  licences = [],
  categoryDistribution = [],
  availabilityCounts,
}: {
  initialData: StoreDashboardData;
  storeSlug: string;
  storeName: string;
  userName: string;
  licences?: DashboardLicenceItem[];
  categoryDistribution?: Array<{ name: string; count: number }>;
  availabilityCounts?: { inStock: number; limited: number; outOfStock: number };
}) {
  const [data, setData] = useState<StoreDashboardData>(initialData);
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [refreshing, setRefreshing] = useState(false);

  async function switchRange(days: 7 | 30 | 90) {
    setRangeDays(days);
    setRefreshing(true);
    try {
      const next = await apiFetch<StoreDashboardData>(
        `/api/v1/inventory/alerts?rangeDays=${days}`
      );
      setData(next);
    } finally {
      setRefreshing(false);
    }
  }

  const todayDisplay = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  })
    .format(new Date())
    .toUpperCase();

  const todayMs = Date.now();
  const licencesWithDays = licences.map((lic) => {
    const expMs = new Date(lic.expiresOn).getTime();
    const daysLeft = Math.ceil((expMs - todayMs) / (1000 * 60 * 60 * 24));
    return { ...lic, daysLeft };
  });
  const expiringLicences = licencesWithDays.filter(
    (l) => l.daysLeft <= 90 || l.verificationStatus !== "VERIFIED"
  );
  const avail = availabilityCounts ?? {
    inStock: Math.max(
      0,
      data.metrics.totalMedicines -
        Math.max(data.metrics.lowStockCount, data.metrics.outOfStockCount)
    ),
    limited: Math.max(0, data.metrics.lowStockCount - data.metrics.outOfStockCount),
    outOfStock: data.metrics.outOfStockCount,
  };

  return (
    <div className="space-y-6">
      {/* Title Row & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[12px] font-medium text-[var(--ink-muted)] tracking-wide">
            {todayDisplay}
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
            {storeName} · Operations
          </h1>
          <p className="text-[14px] text-[var(--ink-muted)]">
            Live database telemetry for {userName} ·{" "}
            <strong className="text-[var(--ink-primary)] font-medium">
              {data.metrics.expiring30DaysCount} batch
              {data.metrics.expiring30DaysCount === 1 ? "" : "es"} expiring within 30 days
            </strong>{" "}
            and{" "}
            <strong className="text-[var(--ink-primary)] font-medium">
              {data.metrics.lowStockCount} low-stock SKUs
            </strong>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/dashboard/medicines?new=1">
            <Button variant="emerald" size="sm">
              <Plus className="h-3.5 w-3.5" />
              Add Medicine
            </Button>
          </Link>
          <Link href="/dashboard/inventory">
            <Button variant="secondary" size="sm">
              <Boxes className="h-3.5 w-3.5" />
              Update Stock
            </Button>
          </Link>
          <Link href="/dashboard/documents">
            <Button variant="secondary" size="sm">
              <FileUp className="h-3.5 w-3.5" />
              Upload Documents
            </Button>
          </Link>
          <Link href={`/s/${storeSlug}`} target="_blank">
            <Button variant="secondary" size="sm">
              <ExternalLink className="h-3.5 w-3.5" />
              View Website
            </Button>
          </Link>
          <a href={`/api/v1/reports/inventory?format=csv&days=${rangeDays}`}>
            <Button variant="ghost" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </a>
        </div>
      </div>

      {/* Live PostgreSQL KPI Strip */}
      <KpiStrip
        items={[
          {
            label: "Total Medicines",
            value: data.metrics.totalMedicines.toLocaleString("en-IN"),
            caption: `+${data.metrics.addedThisMonth} added this month`,
          },
          {
            label: "Available Units",
            value: data.metrics.availableUnits.toLocaleString("en-IN"),
            caption: `Across ${data.metrics.totalMedicines} non-expired SKUs`,
            tone: "positive",
          },
          {
            label: "Low Stock Alerts",
            value: data.metrics.lowStockCount,
            caption: `${data.metrics.outOfStockCount} currently out of stock`,
            tone: data.metrics.lowStockCount > 0 ? "warning" : "default",
          },
          {
            label: "Expiring Soon",
            value: data.metrics.expiring30DaysCount,
            caption: `Next 30 days (${data.metrics.expiredBatchCount} expired excluded)`,
            tone: data.metrics.expiring30DaysCount > 0 ? "danger" : "default",
          },
          {
            label: "Inventory Cost Value",
            value: formatInrFromPaise(data.metrics.inventoryCostValuationPaise),
            caption: `MRP value ${formatInrFromPaise(data.metrics.inventoryMrpValuationPaise)}`,
          },
        ]}
      />

      {/* Actionable KPI Drill-Down Row */}
      <div className="grid sm:grid-cols-3 gap-3 text-[12.5px]">
        <Link
          href="/dashboard/medicines"
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 px-4 py-2.5 flex items-center justify-between hover:border-[#0E7967] transition-colors"
        >
          <span className="font-medium">Manage medicine catalog &amp; pricing</span>
          <span className="inline-flex items-center gap-1 text-[var(--accent-emerald)] font-medium">
            Manage inventory <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
        <Link
          href="/dashboard/inventory"
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 px-4 py-2.5 flex items-center justify-between hover:border-[#0E7967] transition-colors"
        >
          <span className="font-medium">Low stock: {data.metrics.lowStockCount} SKUs</span>
          <span className="inline-flex items-center gap-1 text-[#A05B06] font-medium">
            Review low stock <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
        <Link
          href="/dashboard/procurement"
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 px-4 py-2.5 flex items-center justify-between hover:border-[#0E7967] transition-colors"
        >
          <span className="font-medium">Out of stock: {data.metrics.outOfStockCount} SKUs</span>
          <span className="inline-flex items-center gap-1 text-[#B53122] font-medium">
            View restock list <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </div>

      {/* Statutory Licence & Registration Expiry Reminders */}
      <section
        className={`rounded-2xl border p-5 space-y-3 ${
          expiringLicences.length > 0
            ? "border-[#E9C98E] bg-[#FFF8EB] dark:bg-[#2A2112] dark:border-[#6B5125]"
            : "border-[#BBE5D7] bg-[#F2FAF6] dark:bg-[#0D2721] dark:border-[#1E473E]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {expiringLicences.length > 0 ? (
              <Bell className="h-4 w-4 text-[#A05B06]" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-[#0E7967]" />
            )}
            <h2 className="text-[15.5px] font-semibold">
              Statutory Licence &amp; Registration Expiry Reminders
            </h2>
          </div>
          <Link href="/dashboard/documents">
            <Button variant={expiringLicences.length > 0 ? "primary" : "secondary"} size="sm">
              Manage Licences
            </Button>
          </Link>
        </div>

        {licencesWithDays.length === 0 ? (
          <p className="text-[13px] text-[var(--ink-muted)]">
            No Form 20/21 drug licences uploaded yet. Upload your regulatory licences to unlock storefront publishing.
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {licencesWithDays.slice(0, 4).map((lic) => (
              <div
                key={lic.id}
                className="rounded-xl border border-black/10 dark:border-white/10 bg-[var(--bg-sheet)] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[13px] truncate">
                    <span className="font-mono">{lic.licenceNumber}</span> ·{" "}
                    {LICENCE_TYPES.find((t) => t.code === lic.licenceType)?.label ?? lic.licenceType}
                  </div>
                  <div className="text-[12px] text-[var(--ink-muted)]">
                    Expires: {lic.expiresOn} · {lic.verificationStatus}
                  </div>
                </div>
                <StatusBadge
                  tone={lic.daysLeft <= 0 ? "danger" : lic.daysLeft <= 90 ? "amber" : "emerald"}
                >
                  {lic.daysLeft <= 0 ? "Expired" : `In ${lic.daysLeft} days`}
                </StatusBadge>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Stock Availability Donut + Medicines by Category Bar Chart */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
          <div>
            <h2 className="text-[16px] font-semibold">Stock Availability Distribution</h2>
            <p className="text-[12.5px] text-[var(--ink-muted)]">
              Live ratio of counter-ready, low-threshold, and zero-stock medicines
            </p>
          </div>
          <StockAvailabilityDonut
            inStock={avail.inStock}
            limited={avail.limited}
            outOfStock={avail.outOfStock}
          />
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold">Medicines by Category</h2>
              <p className="text-[12.5px] text-[var(--ink-muted)]">
                Active product count across therapeutic departments
              </p>
            </div>
            <Link
              href="/dashboard/medicines"
              className="text-[12.5px] font-medium text-[var(--accent-emerald)] hover:underline"
            >
              Filter by category →
            </Link>
          </div>
          <CategoryDistributionBar categories={categoryDistribution} />
        </div>
      </div>

      {/* Signature Pharmacy Element: FEFO Batch Horizon Radar */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold">FEFO Batch Expiry Horizon</h2>
            <p className="text-[13px] text-[var(--ink-muted)]">
              Distribution of physical batch units by remaining shelf life (expired batches
              excluded from storefront stock)
            </p>
          </div>
          <Link
            href="/dashboard/inventory"
            className="text-[13px] font-medium text-[var(--accent-emerald)] hover:underline"
          >
            Inspect batch ledger →
          </Link>
        </div>
        <FefoHorizonRadar buckets={data.expiryBuckets} />
      </section>

      {/* Main Grid: Movement Chart + Pending Operational Rail */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold">Inventory Movement Velocity</h2>
                <p className="text-[13px] text-[var(--ink-muted)]">
                  Daily inbound receipts vs outbound stock adjustments ({rangeDays}d window)
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-[var(--border-hairline)] p-0.5 bg-[var(--bg-frame)] text-[12px]">
                {([7, 30, 90] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={refreshing}
                    onClick={() => switchRange(d)}
                    className={`px-3 py-1 rounded-lg font-medium cursor-pointer ${
                      rangeDays === d
                        ? "bg-[var(--bg-sheet)] text-[var(--ink-primary)]"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>
            <MovementChart data={data.movementSeries} />
          </div>

          {/* Alerts Drill-Down Table */}
          <div className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">Priority Expiry &amp; Reorder Queue</h2>
              <Link
                href="/dashboard/inventory"
                className="text-[13px] font-medium text-[var(--accent-emerald)] hover:underline"
              >
                Reconcile or adjust →
              </Link>
            </div>
            {data.alerts.expiringBatches.length === 0 && data.alerts.lowStockItems.length === 0 ? (
              <div className="text-[14px] text-[var(--ink-muted)] py-4">
                Zero urgent expiry or low-stock alerts right now.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-left text-[12px] text-[var(--ink-muted)]">
                      <th className="py-2 pr-4 font-medium">Medicine</th>
                      <th className="py-2 pr-4 font-medium">Batch / SKU</th>
                      <th className="py-2 pr-4 font-medium">Alert Window</th>
                      <th className="py-2 font-medium text-right">Units</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {data.alerts.expiringBatches.slice(0, 5).map((b) => (
                      <tr key={b.batchId} className="h-11">
                        <td className="pr-4 font-medium">{b.medicineName}</td>
                        <td className="pr-4 font-mono text-[12px] text-[var(--ink-muted)]">
                          {b.batchNumber}
                        </td>
                        <td className="pr-4">
                          <StatusBadge
                            tone={
                              b.windowTag === "EXPIRED"
                                ? "danger"
                                : b.windowTag === "7D"
                                ? "amber"
                                : "neutral"
                            }
                          >
                            {b.windowTag === "EXPIRED"
                              ? `Expired (${b.expiryDate})`
                              : `${b.daysLeft}d left (${b.expiryDate})`}
                          </StatusBadge>
                        </td>
                        <td className="text-right tabular-nums font-medium">{b.quantityOnHand}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Operational Rail */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Pending Holds &amp; Enquiries</h2>
              <Link
                href="/dashboard/enquiries"
                className="text-[12px] font-medium text-[var(--accent-emerald)] hover:underline"
              >
                Open inbox
              </Link>
            </div>
            <div className="space-y-2.5 text-[13px]">
              {data.pendingQueues.reservations.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl bg-[var(--bg-frame)]/70 p-3 flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-medium">
                      {r.referenceCode} · {r.medicineName}
                    </div>
                    <div className="text-[12px] text-[var(--ink-muted)]">
                      {r.customerName} · {r.requestedQuantity} pack(s)
                    </div>
                  </div>
                  <StatusBadge tone="amber">{r.status.replace("_", " ")}</StatusBadge>
                </div>
              ))}
              {data.pendingQueues.enquiries.map((eqItem) => (
                <div
                  key={eqItem.id}
                  className="rounded-xl border border-[var(--border-hairline)] p-3 space-y-1"
                >
                  <div className="font-medium">{eqItem.subject}</div>
                  <div className="text-[12px] text-[var(--ink-muted)]">{eqItem.customerName}</div>
                </div>
              ))}
              {data.pendingQueues.reservations.length === 0 &&
                data.pendingQueues.enquiries.length === 0 && (
                  <p className="text-[13px] text-[var(--ink-muted)]">No pending customer queues.</p>
                )}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
            <h2 className="text-[15px] font-semibold">Recent Stock Movements</h2>
            <div className="divide-y divide-[var(--border-hairline)] text-[13px]">
              {data.recentMovements.slice(0, 6).map((mv) => (
                <div key={mv.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{mv.medicineName}</div>
                    <div className="text-[12px] text-[var(--ink-muted)] font-mono">
                      {mv.batchNumber} · {mv.movementType}
                    </div>
                  </div>
                  <div
                    className={`tabular-nums font-semibold shrink-0 ${
                      mv.quantityDelta >= 0 ? "text-[#0E7967]" : "text-[#B53122]"
                    }`}
                  >
                    {mv.quantityDelta >= 0 ? `+${mv.quantityDelta}` : mv.quantityDelta}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
