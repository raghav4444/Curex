"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark, Button, KpiStrip, StatusBadge } from "@aetherrx/ui";
import { formatInrFromPaise } from "@aetherrx/config";
import { ThemeLocaleBar } from "@/components/ThemeLocaleBar";
import { apiFetch } from "@/lib/clientApi";
import {
  ShieldCheck,
  Building2,
  FileCheck2,
  Users,
  CreditCard,
  LifeBuoy,
  ScrollText,
  Settings,
  Lock,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  LogOut,
} from "lucide-react";

interface SuperAdminOverview {
  kpis: {
    totalStores: number;
    verifiedStoresCount: number;
    pendingVerificationCount: number;
    publishedStoresCount: number;
    totalMedicinesAcrossPlatform: number;
    paidRevenuePaise: number;
    openTicketsCount: number;
  };
  stores: Array<{
    id: string;
    slug: string;
    name: string;
    city: string;
    state: string;
    verificationStatus: string;
    operationalStatus: string;
    websitePublished: boolean;
    subscription: { planCode: string; status: string } | null;
    licences: Array<{
      id: string;
      licenceType: string;
      licenceNumber: string;
      expiresOn: string;
      verificationStatus: string;
    }>;
    pharmacists: Array<{
      id: string;
      fullName: string;
      registrationNumber: string;
      verificationStatus: string;
    }>;
  }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    platformRole: string;
    mfaEnabled: boolean;
    isActive: boolean;
    lastLoginAt: string | null;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    totalPaise: number;
    status: string;
    createdAt: string;
  }>;
  supportTickets: Array<{
    id: string;
    ticketNumber: string;
    subject: string;
    priority: string;
    status: string;
    storeId: string;
  }>;
  securityEvents: Array<{
    id: string;
    severity: string;
    eventType: string;
    summary: string;
    createdAt: string;
  }>;
  platformSettings: Record<string, unknown>;
  backupSnapshots: Array<{
    id: string;
    label: string;
    sha256: string;
    sizeBytes: number;
    verifiedRestoreAt: string | null;
  }>;
  supportAccessGrants: Array<{
    id: string;
    storeId: string;
    reason: string;
    scope: string;
    expiresAt: string;
    revokedAt: string | null;
  }>;
}

type AdminTab =
  | "stores"
  | "verification"
  | "users"
  | "billing"
  | "support"
  | "audit"
  | "security"
  | "settings";

export function SuperAdminConsoleClient({ adminName }: { adminName: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("stores");
  const [data, setData] = useState<SuperAdminOverview | null>(null);
  const [auditData, setAuditData] = useState<{
    chainIntegrity: { valid: boolean; brokenAtIndex: number | null };
    events: Array<{
      id: string;
      actorRole: string;
      action: string;
      entityType: string;
      entityId: string;
      eventHash: string;
      createdAt: string;
    }>;
  } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [supportReason, setSupportReason] = useState("");
  const [supportStoreId, setSupportStoreId] = useState("");
  const [noticeText, setNoticeText] = useState("");

  async function loadAll() {
    const [ov, au] = await Promise.all([
      apiFetch<SuperAdminOverview>("/api/v1/admin/overview"),
      apiFetch<NonNullable<typeof auditData>>("/api/v1/admin/audit"),
    ]);
    setData(ov);
    setAuditData(au);
    setNoticeText(String(ov.platformSettings?.platformNotice ?? ""));
    if (!supportStoreId && ov.stores[0]) setSupportStoreId(ov.stores[0].id);
  }

  useEffect(() => {
    loadAll().catch((e) => setErr((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function verifyStore(storeId: string, decision: "APPROVED" | "CORRECTIONS_REQUIRED") {
    setErr(null);
    setMsg(null);
    try {
      await apiFetch(`/api/v1/admin/stores/${storeId}/verify`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          notes:
            decision === "APPROVED"
              ? "Verified licence & pharmacist registration by Super Admin"
              : "Upload clearer copy of Drug Licence and council registration",
          checklist: { licenceValidityChecked: decision === "APPROVED" },
        }),
      });
      setMsg(`Store verification decision (${decision}) recorded and audited.`);
      loadAll();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function toggleStoreSuspension(storeId: string, currentlySuspended: boolean) {
    setErr(null);
    setMsg(null);
    await apiFetch(`/api/v1/admin/stores/${storeId}/suspend`, {
      method: "POST",
      body: JSON.stringify({
        action: currentlySuspended ? "restore" : "suspend",
        reason: currentlySuspended
          ? "Compliance restored by Super Admin"
          : "Suspended pending regulatory compliance audit",
      }),
    });
    setMsg(currentlySuspended ? "Store restored." : "Store suspended and storefront unpublished.");
    loadAll();
  }

  async function inspectSignedLicence(licenceId: string) {
    const res = await apiFetch<{ signedUrl: string }>(
      `/api/v1/documents/upload?licenceId=${licenceId}`
    );
    window.open(res.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function grantSupportAccess(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/admin/support-access", {
      method: "POST",
      body: JSON.stringify({
        action: "grant",
        storeId: supportStoreId,
        reason: supportReason,
        scope: "READ_ONLY_DIAGNOSTICS",
        durationMinutes: 60,
      }),
    });
    setSupportReason("");
    setMsg("Time-boxed read-only support access grant issued and recorded.");
    loadAll();
  }

  async function resolveTicket(id: string) {
    await apiFetch("/api/v1/support/tickets", {
      method: "PATCH",
      body: JSON.stringify({ id, status: "RESOLVED", replyBody: "Resolved by Platform Governance." }),
    });
    setMsg("Ticket marked resolved.");
    loadAll();
  }

  async function savePlatformSettings(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/admin/settings", {
      method: "PATCH",
      body: JSON.stringify({
        ...(data?.platformSettings ?? {}),
        platformNotice: noticeText,
      }),
    });
    setMsg("Platform settings saved and audited.");
    loadAll();
  }

  async function handleLogout() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "stores", label: "Stores & Domains", icon: Building2 },
    { id: "verification", label: "Verification Queue", icon: FileCheck2 },
    { id: "users", label: "Users & MFA", icon: Users },
    { id: "billing", label: "Subscriptions", icon: CreditCard },
    { id: "support", label: "Support & Access", icon: LifeBuoy },
    { id: "audit", label: "Audit Chain", icon: ScrollText },
    { id: "security", label: "Security Events", icon: Lock },
    { id: "settings", label: "Platform & DR", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-frame)] text-[var(--ink-primary)] p-3 sm:p-5">
      <div className="mx-auto max-w-[1400px] space-y-5">
        {/* Top Matte Architectural Governance Header */}
        <header className="matte-surface rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandMark className="h-8 w-8" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[16px]">AetherRx Platform Governance</span>
                <StatusBadge tone="citrus">MFA Verified Super Admin</StatusBadge>
              </div>
              <div className="text-[12px] text-[var(--ink-muted)]">Signed in as {adminName}</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeLocaleBar />
            <Button size="sm" variant="secondary" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </header>

        <main className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-5 sm:p-7 space-y-6">
          {data && (
            <KpiStrip
              items={[
                {
                  label: "Total Pharmacies",
                  value: data.kpis.totalStores,
                  caption: `${data.kpis.publishedStoresCount} live storefronts`,
                },
                {
                  label: "Verified Stores",
                  value: data.kpis.verifiedStoresCount,
                  caption: `${data.kpis.pendingVerificationCount} awaiting verification`,
                  tone: "positive",
                },
                {
                  label: "Platform Catalog",
                  value: data.kpis.totalMedicinesAcrossPlatform.toLocaleString("en-IN"),
                  caption: "Batch-tracked SKUs across tenants",
                },
                {
                  label: "Paid Revenue",
                  value: formatInrFromPaise(data.kpis.paidRevenuePaise),
                  caption: "Verified INR subscription billing",
                },
                {
                  label: "Audit Chain Status",
                  value: auditData?.chainIntegrity.valid ? "Intact" : "Checking",
                  caption: `${auditData?.events.length ?? 0} SHA-256 linked events`,
                  tone: auditData?.chainIntegrity.valid ? "positive" : "warning",
                },
              ]}
            />
          )}

          {msg && (
            <div className="rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] px-4 py-2.5 text-[13px] text-[#071D1A] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#0E7967]" />
              {msg}
            </div>
          )}
          {err && (
            <div className="rounded-xl border border-[#F6C5C0] bg-[#FDECEB] px-4 py-2.5 text-[13px] text-[#9E261A] flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {err}
            </div>
          )}

          {/* Module Tabs */}
          <div className="border-b border-[var(--border-hairline)] flex flex-wrap gap-2 pb-2">
            {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[13px] font-medium cursor-pointer transition-colors ${
                    tab === t.id
                      ? "bg-[#071D1A] text-[#EFF8F4] dark:bg-[#C7F36B] dark:text-[#071D1A]"
                      : "text-[var(--ink-muted)] hover:bg-[var(--bg-frame)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panels */}
          {data && tab === "stores" && (
            <div className="overflow-x-auto">
              <table className="w-full text-[13.5px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-left text-[12px] text-[var(--ink-muted)]">
                    <th className="py-2.5 pr-4 font-medium">Pharmacy</th>
                    <th className="py-2.5 px-3 font-medium">Plan</th>
                    <th className="py-2.5 px-3 font-medium">Verification</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Governance Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {data.stores.map((st) => (
                    <tr key={st.id} className="h-14">
                      <td className="pr-4">
                        <div className="font-semibold">{st.name}</div>
                        <div className="text-[12px] text-[var(--ink-muted)]">
                          {st.city}, {st.state} · <span className="font-mono">{st.slug}.aetherrx.in</span>
                        </div>
                      </td>
                      <td className="px-3">
                        <StatusBadge tone="neutral">{st.subscription?.planCode ?? "ESSENTIAL"}</StatusBadge>
                      </td>
                      <td className="px-3">
                        <StatusBadge tone={st.verificationStatus === "VERIFIED" ? "emerald" : "amber"}>
                          {st.verificationStatus}
                        </StatusBadge>
                      </td>
                      <td className="px-3">
                        <StatusBadge tone={st.operationalStatus === "SUSPENDED" ? "danger" : "emerald"}>
                          {st.operationalStatus}
                        </StatusBadge>
                      </td>
                      <td className="pl-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {st.websitePublished && (
                            <Link href={`/s/${st.slug}`} target="_blank">
                              <Button size="sm" variant="ghost">
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                          )}
                          {st.verificationStatus !== "VERIFIED" && (
                            <Button
                              size="sm"
                              variant="emerald"
                              onClick={() => verifyStore(st.id, "APPROVED")}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Approve Store
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant={st.operationalStatus === "SUSPENDED" ? "secondary" : "danger"}
                            onClick={() =>
                              toggleStoreSuspension(st.id, st.operationalStatus === "SUSPENDED")
                            }
                          >
                            {st.operationalStatus === "SUSPENDED" ? "Restore" : "Suspend"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data && tab === "verification" && (
            <div className="space-y-4">
              {data.stores.map((st) => (
                <div
                  key={st.id}
                  className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-[16px]">{st.name}</div>
                      <div className="text-[13px] text-[var(--ink-muted)]">
                        {st.licences.length} licences · {st.pharmacists.length} pharmacists
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => verifyStore(st.id, "CORRECTIONS_REQUIRED")}
                      >
                        Request Corrections
                      </Button>
                      <Button
                        size="sm"
                        variant="emerald"
                        onClick={() => verifyStore(st.id, "APPROVED")}
                      >
                        Approve &amp; Verify All
                      </Button>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-3 text-[13px]">
                    {st.licences.map((l) => (
                      <div
                        key={l.id}
                        className="rounded-xl bg-[var(--bg-frame)] p-3 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-mono font-semibold">{l.licenceType} · {l.licenceNumber}</div>
                          <div className="text-[12px] text-[var(--ink-muted)]">Exp {l.expiresOn}</div>
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => inspectSignedLicence(l.id)}>
                          Inspect Doc
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {data && tab === "users" && (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-left text-[12px] text-[var(--ink-muted)]">
                    <th className="py-2.5 pr-4 font-medium">Name</th>
                    <th className="py-2.5 px-3 font-medium">Email</th>
                    <th className="py-2.5 px-3 font-medium">Platform Role</th>
                    <th className="py-2.5 px-3 font-medium">MFA</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Last Login</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {data.users.map((u) => (
                    <tr key={u.id} className="h-11">
                      <td className="pr-4 font-medium">{u.name}</td>
                      <td className="px-3 font-mono text-[12px]">{u.email}</td>
                      <td className="px-3">
                        <StatusBadge tone={u.platformRole === "SUPER_ADMIN" ? "citrus" : "neutral"}>
                          {u.platformRole}
                        </StatusBadge>
                      </td>
                      <td className="px-3">
                        <StatusBadge tone={u.mfaEnabled ? "emerald" : "amber"}>
                          {u.mfaEnabled ? "Enforced" : "Off"}
                        </StatusBadge>
                      </td>
                      <td className="pl-3 text-right text-[var(--ink-muted)]">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString("en-IN") : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data && tab === "billing" && (
            <div className="space-y-3">
              {data.invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-xl border border-[var(--border-hairline)] p-4 flex items-center justify-between text-[13.5px]"
                >
                  <span className="font-mono font-semibold">{inv.invoiceNumber}</span>
                  <span className="tabular-nums font-semibold">
                    {formatInrFromPaise(inv.totalPaise)}
                  </span>
                  <StatusBadge tone={inv.status === "PAID" ? "emerald" : "danger"}>
                    {inv.status}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}

          {data && tab === "support" && (
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                <h2 className="text-[16px] font-semibold">Support Escalation Queue</h2>
                {data.supportTickets.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-[var(--border-hairline)] p-4 flex items-center justify-between gap-3 text-[13px]"
                  >
                    <div>
                      <div className="font-mono text-[12px] text-[var(--ink-muted)]">
                        {t.ticketNumber} · {t.priority}
                      </div>
                      <div className="font-semibold text-[15px]">{t.subject}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge tone={t.status === "RESOLVED" ? "emerald" : "amber"}>
                        {t.status}
                      </StatusBadge>
                      {t.status !== "RESOLVED" && (
                        <Button size="sm" variant="emerald" onClick={() => resolveTicket(t.id)}>
                          Resolve
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={grantSupportAccess}
                className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3 text-[13px] h-fit"
              >
                <h2 className="text-[16px] font-semibold">Controlled Support-Access Workflow</h2>
                <p className="text-[12px] text-[var(--ink-muted)]">
                  Issue a 60-minute audited diagnostic grant instead of unrestricted impersonation.
                </p>
                <select
                  value={supportStoreId}
                  onChange={(e) => setSupportStoreId(e.target.value)}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                >
                  {data.stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={supportReason}
                  onChange={(e) => setSupportReason(e.target.value)}
                  placeholder="Ticket # & diagnostic justification..."
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
                <Button type="submit" variant="primary" size="sm" className="w-full">
                  Grant Scoped Diagnostic Access (60m)
                </Button>
                <div className="pt-2 space-y-1.5">
                  {data.supportAccessGrants.slice(0, 4).map((g) => (
                    <div key={g.id} className="text-[12px] rounded-lg bg-[var(--bg-frame)] p-2">
                      <div className="font-medium">{g.reason}</div>
                      <div className="text-[var(--ink-muted)]">Scope: {g.scope}</div>
                    </div>
                  ))}
                </div>
              </form>
            </div>
          )}

          {auditData && tab === "audit" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl bg-[var(--bg-frame)] p-3.5 text-[13px]">
                <span>SHA-256 Tamper-Evident Hash Chain Verification</span>
                <StatusBadge tone={auditData.chainIntegrity.valid ? "emerald" : "danger"}>
                  {auditData.chainIntegrity.valid
                    ? "Verified Unbroken Chain"
                    : `Tamper Detected at Index ${auditData.chainIntegrity.brokenAtIndex}`}
                </StatusBadge>
              </div>
              <div className="divide-y divide-[var(--border-hairline)] text-[12.5px]">
                {auditData.events.slice(0, 25).map((ev) => (
                  <div key={ev.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold">{ev.action}</span> ·{" "}
                      <span className="text-[var(--ink-muted)]">
                        {ev.actorRole} on {ev.entityType} ({ev.entityId})
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                      {ev.eventHash.slice(0, 16)}…
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {data && tab === "security" && (
            <div className="space-y-3 text-[13px]">
              {data.securityEvents.map((se) => (
                <div
                  key={se.id}
                  className="rounded-xl border border-[var(--border-hairline)] p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold">{se.eventType}</div>
                    <div className="text-[var(--ink-muted)]">{se.summary}</div>
                  </div>
                  <StatusBadge
                    tone={se.severity === "HIGH" || se.severity === "CRITICAL" ? "danger" : "neutral"}
                  >
                    {se.severity}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}

          {data && tab === "settings" && (
            <div className="grid md:grid-cols-2 gap-6 text-[13px]">
              <form onSubmit={savePlatformSettings} className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
                <h2 className="text-[16px] font-semibold">Global Platform Policy Notice</h2>
                <textarea
                  rows={3}
                  value={noticeText}
                  onChange={(e) => setNoticeText(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] p-3"
                />
                <Button type="submit" variant="emerald" size="sm">
                  Save Platform Settings
                </Button>
              </form>

              <div className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
                <h2 className="text-[16px] font-semibold">Encrypted Backup &amp; DR Verification</h2>
                {data.backupSnapshots.map((b) => (
                  <div key={b.id} className="rounded-xl bg-[var(--bg-frame)] p-3 space-y-1">
                    <div className="font-semibold">{b.label}</div>
                    <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                      SHA-256: {b.sha256.slice(0, 24)}…
                    </div>
                    <div className="text-[12px] text-[#0E7967]">
                      Restore verified:{" "}
                      {b.verifiedRestoreAt
                        ? new Date(b.verifiedRestoreAt).toLocaleString("en-IN")
                        : "Pending"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
