"use client";

import React, { useEffect, useState } from "react";
import { Button, StatusBadge } from "@aetherrx/ui";
import { formatInrFromPaise, PLATFORM_PLANS } from "@aetherrx/config";
import { apiFetch } from "@/lib/clientApi";
import { ShieldCheck, KeyRound, Download, Clock } from "lucide-react";

export default function SettingsAndBillingPage() {
  const [store, setStore] = useState<{
    name: string;
    tagline: string;
    phone: string;
    whatsappPhone: string | null;
    email: string;
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
  } | null>(null);
  const [domains, setDomains] = useState<Array<{ id: string; hostname: string; type: string; verified: boolean; verificationTxtToken: string }>>([]);
  const [customDomain, setCustomDomain] = useState("");
  const [staff, setStaff] = useState<Array<{ membershipId: string; name: string; email: string; role: string; status: string }>>([]);
  const [sub, setSub] = useState<{ planCode: string; status: string; billingCycle: string } | null>(null);
  const [invoices, setInvoices] = useState<Array<{ id: string; invoiceNumber: string; totalPaise: number; status: string; createdAt: string }>>([]);
  const [staffInvite, setStaffInvite] = useState({ name: "", email: "", role: "PHARMACIST" });
  const [ticketForm, setTicketForm] = useState({ subject: "", message: "" });
  const [recentLogins, setRecentLogins] = useState<
    Array<{
      id: string;
      success: boolean;
      suspicious: boolean;
      ipAddress: string | null;
      createdAt: string;
    }>
  >([]);
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwError, setPwError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadSettings() {
    const [cur, stf, bil, sess] = await Promise.all([
      apiFetch<{ store: typeof store; domains: typeof domains }>("/api/v1/stores/current"),
      apiFetch<{ staff: typeof staff }>("/api/v1/staff"),
      apiFetch<{ subscription: typeof sub; invoices: typeof invoices }>("/api/v1/billing/subscriptions"),
      apiFetch<{ recentLogins?: typeof recentLogins }>("/api/v1/auth/session"),
    ]);
    setStore(cur.store);
    setDomains(cur.domains);
    setStaff(stf.staff);
    setSub(bil.subscription);
    setInvoices(bil.invoices);
    setRecentLogins(sess.recentLogins ?? []);
  }

  useEffect(() => {
    loadSettings().catch(() => {});
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    await apiFetch("/api/v1/stores/current", {
      method: "PATCH",
      body: JSON.stringify({
        ...store,
        ...(customDomain.trim() ? { customDomain: customDomain.trim() } : {}),
      }),
    });
    setCustomDomain("");
    setMsg("Store settings and domain configuration saved.");
    loadSettings();
  }

  async function inviteStaff(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/staff", { method: "POST", body: JSON.stringify(staffInvite) });
    setStaffInvite({ name: "", email: "", role: "PHARMACIST" });
    setMsg("Staff account added cleanly.");
    loadSettings();
  }

  async function switchPlan(planCode: "ESSENTIAL" | "GROWTH" | "ENTERPRISE") {
    await apiFetch("/api/v1/billing/subscriptions", {
      method: "POST",
      body: JSON.stringify({ planCode, billingCycle: "MONTHLY" }),
    });
    setMsg(`Subscription switched to ${planCode}. GST invoice generated.`);
    loadSettings();
  }

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/support/tickets", {
      method: "POST",
      body: JSON.stringify(ticketForm),
    });
    setTicketForm({ subject: "", message: "" });
    setMsg("Support ticket dispatched to AetherRx Platform Operations.");
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    setMsg(null);
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError("New password and confirmation do not match.");
      return;
    }
    try {
      await apiFetch("/api/v1/auth/security", {
        method: "POST",
        body: JSON.stringify({
          action: "change_password",
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword,
        }),
      });
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setMsg("Account password updated cleanly and logged in the audit chain.");
    } catch (err) {
      setPwError((err as Error).message);
    }
  }

  return (
    <div className="space-y-10 max-w-[1100px]">
      <div>
        <h1 className="text-[24px] font-semibold tracking-tight">
          Store Settings, Domains, Staff &amp; Billing
        </h1>
        <p className="text-[14px] text-[var(--ink-muted)]">
          Manage tenancy domains, RBAC team permissions, subscription plans, and support requests.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] px-4 py-2.5 text-[13px] text-[#071D1A]">
          {msg}
        </div>
      )}

      {store && (
        <form onSubmit={saveProfile} className="grid md:grid-cols-12 gap-6 pb-8 border-b border-[var(--border-hairline)]">
          <div className="md:col-span-4 space-y-1">
            <h2 className="text-[16px] font-semibold">Business Profile &amp; Domains</h2>
            <p className="text-[13px] text-[var(--ink-muted)]">
              Connect a custom domain (`www.yourstore.in`) alongside your `.aetherrx.in` subdomain.
            </p>
          </div>
          <div className="md:col-span-8 rounded-2xl bg-[var(--bg-frame)]/60 border border-[var(--border-hairline)] p-5 space-y-3 text-[13px]">
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                value={store.name}
                onChange={(e) => setStore({ ...store, name: e.target.value })}
                className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3"
                placeholder="Store Name"
              />
              <input
                value={store.phone}
                onChange={(e) => setStore({ ...store, phone: e.target.value })}
                className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3"
                placeholder="Phone"
              />
            </div>
            <input
              value={customDomain}
              onChange={(e) => setCustomDomain(e.target.value)}
              placeholder="Add custom domain (e.g. www.arogyamedicals.in)"
              className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3 font-mono"
            />
            <div className="space-y-1.5">
              {domains.map((d) => (
                <div key={d.id} className="flex items-center justify-between text-[12px] px-3 py-2 rounded-lg bg-[var(--bg-sheet)] border border-[var(--border-hairline)]">
                  <span className="font-mono">{d.hostname}</span>
                  <StatusBadge tone={d.verified ? "emerald" : "amber"}>
                    {d.verified ? "Active" : `TXT: ${d.verificationTxtToken}`}
                  </StatusBadge>
                </div>
              ))}
            </div>
            <Button type="submit" variant="emerald" size="sm">
              Save Business &amp; Domain Settings
            </Button>
          </div>
        </form>
      )}

      {/* Staff RBAC Section */}
      <div className="grid md:grid-cols-12 gap-6 pb-8 border-b border-[var(--border-hairline)]">
        <div className="md:col-span-4 space-y-1">
          <h2 className="text-[16px] font-semibold">Team &amp; Role Access (RBAC)</h2>
          <p className="text-[13px] text-[var(--ink-muted)]">
            Every role is enforced server-side across API endpoints.
          </p>
        </div>
        <div className="md:col-span-8 space-y-4">
          <div className="rounded-2xl border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] text-[13px]">
            {staff.map((m) => (
              <div key={m.membershipId} className="p-3.5 flex items-center justify-between">
                <div>
                  <div className="font-medium">{m.name}</div>
                  <div className="text-[12px] text-[var(--ink-muted)]">{m.email}</div>
                </div>
                <StatusBadge tone="neutral">{m.role}</StatusBadge>
              </div>
            ))}
          </div>

          <form onSubmit={inviteStaff} className="flex flex-wrap gap-2 text-[13px]">
            <input
              required
              value={staffInvite.name}
              onChange={(e) => setStaffInvite({ ...staffInvite, name: e.target.value })}
              placeholder="Staff name"
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
            />
            <input
              required
              type="email"
              value={staffInvite.email}
              onChange={(e) => setStaffInvite({ ...staffInvite, email: e.target.value })}
              placeholder="Staff email"
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
            />
            <select
              value={staffInvite.role}
              onChange={(e) => setStaffInvite({ ...staffInvite, role: e.target.value })}
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
            >
              <option value="STORE_MANAGER">Store Manager</option>
              <option value="PHARMACIST">Pharmacist</option>
              <option value="INVENTORY_STAFF">Inventory Staff</option>
            </select>
            <Button type="submit" variant="secondary" size="sm">
              Add Staff
            </Button>
          </form>
        </div>
      </div>

      {/* Subscription & Invoices */}
      <div className="grid md:grid-cols-12 gap-6 pb-8 border-b border-[var(--border-hairline)]">
        <div className="md:col-span-4 space-y-1">
          <h2 className="text-[16px] font-semibold">Subscription &amp; GST Invoices</h2>
          <p className="text-[13px] text-[var(--ink-muted)]">
            Active plan: <strong>{sub?.planCode ?? "ESSENTIAL"}</strong> ({sub?.status})
          </p>
        </div>
        <div className="md:col-span-8 space-y-4 text-[13px]">
          <div className="grid sm:grid-cols-3 gap-3">
            {PLATFORM_PLANS.map((p) => (
              <div key={p.code} className="rounded-xl border border-[var(--border-hairline)] p-3.5 space-y-2">
                <div className="font-semibold">{p.name}</div>
                <div className="tabular-nums font-medium">₹{p.monthlyPriceInr}/mo</div>
                <Button
                  size="sm"
                  variant={sub?.planCode === p.code ? "primary" : "secondary"}
                  disabled={sub?.planCode === p.code}
                  onClick={() => switchPlan(p.code)}
                  className="w-full"
                >
                  {sub?.planCode === p.code ? "Current Plan" : "Select"}
                </Button>
              </div>
            ))}
          </div>
          {invoices.length > 0 && (
            <div className="rounded-xl border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
              {invoices.map((inv) => (
                <div key={inv.id} className="p-3 flex items-center justify-between">
                  <span className="font-mono">{inv.invoiceNumber}</span>
                  <span className="tabular-nums font-medium">{formatInrFromPaise(inv.totalPaise)}</span>
                  <StatusBadge tone={inv.status === "PAID" ? "emerald" : "danger"}>{inv.status}</StatusBadge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Support Escalation */}
      <form onSubmit={createTicket} className="grid md:grid-cols-12 gap-6 pb-8 border-b border-[var(--border-hairline)]">
        <div className="md:col-span-4 space-y-1">
          <h2 className="text-[16px] font-semibold">Platform Support Desk</h2>
          <p className="text-[13px] text-[var(--ink-muted)]">
            Escalate verification questions, billing, or technical issues.
          </p>
        </div>
        <div className="md:col-span-8 space-y-3 text-[13px]">
          <input
            required
            value={ticketForm.subject}
            onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
            placeholder="Ticket subject"
            className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
          />
          <textarea
            required
            rows={2}
            value={ticketForm.message}
            onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
            placeholder="Describe your request..."
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] p-3"
          />
          <Button type="submit" variant="primary" size="sm">
            Submit Support Ticket
          </Button>
        </div>
      </form>

      {/* Account Password, Login History & Backups */}
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4 space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--accent-emerald)]">
            <ShieldCheck className="h-4 w-4" />
            Security &amp; Backups
          </div>
          <h2 className="text-[16px] font-semibold">Password, Login History &amp; Exports</h2>
          <p className="text-[13px] text-[var(--ink-muted)]">
            Rotate credentials, audit recent sign-ins, and download verifiable inventory backups.
          </p>
          <div className="pt-2 flex flex-wrap gap-2">
            <a href="/api/v1/reports/inventory?format=csv&days=90">
              <Button variant="secondary" size="sm" type="button">
                <Download className="h-3.5 w-3.5" />
                Export CSV Backup
              </Button>
            </a>
            <a href="/api/v1/reports/inventory?format=json&days=90">
              <Button variant="secondary" size="sm" type="button">
                <Download className="h-3.5 w-3.5" />
                JSON Snapshot
              </Button>
            </a>
          </div>
        </div>

        <div className="md:col-span-8 space-y-6 text-[13px]">
          <form
            onSubmit={handlePasswordChange}
            className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/60 p-5 space-y-3"
          >
            <div className="flex items-center gap-2 font-semibold text-[14px]">
              <KeyRound className="h-4 w-4 text-[var(--accent-emerald)]" />
              Change Account Password
            </div>
            {pwError && (
              <div className="rounded-xl border border-[#F6C5C0] bg-[#FDECEB] px-3 py-2 text-[12.5px] text-[#9E261A]">
                {pwError}
              </div>
            )}
            <div className="grid sm:grid-cols-3 gap-2.5">
              <input
                type="password"
                required
                placeholder="Current password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3"
              />
              <input
                type="password"
                required
                placeholder="New password (10+ chars)"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3"
              />
              <input
                type="password"
                required
                placeholder="Confirm new password"
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3"
              />
            </div>
            <Button type="submit" variant="emerald" size="sm">
              Update Password
            </Button>
          </form>

          <div className="rounded-2xl border border-[var(--border-hairline)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 flex items-center gap-2 font-semibold">
              <Clock className="h-4 w-4 text-[var(--accent-emerald)]" />
              Recent Login History
            </div>
            {recentLogins.length === 0 ? (
              <div className="p-4 text-[var(--ink-muted)]">No recent login history records.</div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {recentLogins.map((entry) => (
                  <div key={entry.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-mono text-[12px]">
                        IP {entry.ipAddress ?? "127.0.0.1"}
                      </div>
                      <div className="text-[11.5px] text-[var(--ink-muted)]">
                        {new Date(entry.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
                      </div>
                    </div>
                    <StatusBadge
                      tone={entry.suspicious ? "danger" : entry.success ? "emerald" : "amber"}
                    >
                      {entry.suspicious ? "Flagged" : entry.success ? "Verified" : "Failed"}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
