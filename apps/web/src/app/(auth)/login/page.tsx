"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark, Button, StatusBadge } from "@aetherrx/ui";
import { apiFetch } from "@/lib/clientApi";
import { signInAsGuest } from "@/lib/guestAuth";
import { ThemeLocaleBar } from "@/components/ThemeLocaleBar";
import { Lock, ArrowRight, KeyRound, AlertCircle, UserCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [resetMode, setResetMode] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [guestSubmitting, setGuestSubmitting] = useState(false);

  async function handleGuestLogin() {
    setError(null);
    setGuestSubmitting(true);
    try {
      await signInAsGuest();
      const rawNext =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      const safeTarget =
        rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
          ? rawNext
          : "/s/arogya-care";
      window.location.assign(safeTarget);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuestSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const data = await apiFetch<{
        authenticated: boolean;
        platformRole: "SUPER_ADMIN" | "USER";
      }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          ...(totpCode ? { totpCode } : {}),
        }),
      });
      if (data.platformRole === "SUPER_ADMIN") {
        router.push("/super-admin");
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } catch (err) {
      const e2 = err as Error & { code?: string };
      if (e2.code === "MFA_REQUIRED") {
        setMfaRequired(true);
        setError("Multi-factor authentication code required for this privileged account.");
      } else {
        setError(e2.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResetMessage(null);
    try {
      const res = await apiFetch<{ message: string }>("/api/v1/auth/security", {
        method: "POST",
        body: JSON.stringify({ action: "request_password_reset", email }),
      });
      setResetMessage(res.message);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function fillSandboxAccount(addr: string, needsTotp = false) {
    setEmail(addr);
    setPassword("AetherRx#2026");
    setMfaRequired(needsTotp);
    setTotpCode("");
    setError(null);
  }

  async function handleQuickDemoOwner() {
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "owner@arogyacare.in",
          password: "AetherRx#2026",
        }),
      });
      window.location.assign("/dashboard");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--bg-frame)] text-[var(--ink-primary)] grid lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-5 bg-[#071D1A] text-[#EFF8F4] p-5 sm:p-12 flex flex-col justify-between gap-8 sm:gap-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <span className="font-semibold text-[16px]">AetherRx</span>
          </Link>
          <StatusBadge tone="citrus">HTTP-Only + RLS</StatusBadge>
        </div>

        <div className="space-y-4 max-w-md">
          <h1 className="text-[34px] font-semibold tracking-tight leading-tight">
            Sign in to your dispensary console.
          </h1>
          <p className="text-[15px] text-[#9AC0B6] leading-relaxed">
            Every pharmacy workspace enforces server-side RBAC permissions, PostgreSQL Row-Level
            Security isolation, and tamper-evident audit logging.
          </p>
        </div>

        <div className="rounded-2xl border border-[#1B3E37] bg-[#0C2722] p-4 sm:p-5 space-y-3 text-[13px] min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-[#C7F36B]">Seeded Workspace Accounts</span>
            <button
              type="button"
              disabled={submitting}
              onClick={handleQuickDemoOwner}
              data-testid="login-demo-admin-button"
              className="inline-flex items-center gap-1 rounded-lg bg-[#C7F36B] text-[#071D1A] px-2.5 py-1 text-[11.5px] font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
            >
              1-Click Demo Admin Panel
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="grid gap-2">
            <button
              type="button"
              onClick={() => fillSandboxAccount("owner@arogyacare.in")}
              className="min-w-0 text-left rounded-xl border border-[#1D443C] px-3 py-2 hover:bg-[#12332C] transition-colors cursor-pointer"
            >
              <div className="font-medium">Store Owner · Arogya Care (Bengaluru)</div>
              <div className="font-mono text-[12px] text-[#98BDB3] break-words">owner@arogyacare.in</div>
            </button>
            <button
              type="button"
              onClick={() => fillSandboxAccount("pharmacist@arogyacare.in")}
              className="min-w-0 text-left rounded-xl border border-[#1D443C] px-3 py-2 hover:bg-[#12332C] transition-colors cursor-pointer"
            >
              <div className="font-medium">Pharmacist · Arogya Care</div>
              <div className="font-mono text-[12px] text-[#98BDB3] break-words">pharmacist@arogyacare.in</div>
            </button>
            <button
              type="button"
              onClick={() => fillSandboxAccount("owner@pranaapothecary.in")}
              className="min-w-0 text-left rounded-xl border border-[#1D443C] px-3 py-2 hover:bg-[#12332C] transition-colors cursor-pointer"
            >
              <div className="font-medium">Store Owner · Prana Botanical (Mumbai)</div>
              <div className="font-mono text-[12px] text-[#98BDB3] break-words">owner@pranaapothecary.in</div>
            </button>
            <button
              type="button"
              onClick={() => fillSandboxAccount("superadmin@aetherrx.in", true)}
              className="min-w-0 text-left rounded-xl border border-[#1D443C] px-3 py-2 hover:bg-[#12332C] transition-colors cursor-pointer"
            >
              <div className="font-medium">Platform Super Admin (MFA Required)</div>
              <div className="font-mono text-[12px] text-[#98BDB3] break-all">
                superadmin@aetherrx.in · TOTP Secret: JBSWY3DPEHPK3PXP
              </div>
            </button>
          </div>
        </div>
      </div>

      <div className="min-w-0 lg:col-span-7 flex flex-col justify-between p-5 sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]">
            ← Back to platform
          </Link>
          <ThemeLocaleBar />
        </div>

        <div className="mx-auto w-full max-w-[440px] rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-5 sm:p-9 space-y-6 my-8">
          <div className="space-y-1.5">
            <h2 className="text-[24px] font-semibold tracking-tight">
              {resetMode ? "Reset account password" : "Account sign in"}
            </h2>
            <p className="text-[14px] text-[var(--ink-muted)]">
              {resetMode
                ? "Enter your registered email to receive a time-limited recovery link."
                : "Access your store inventory, Website Studio, or platform governance."}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#F2C3BE] bg-[#FDECEB] dark:bg-[#3A1614] dark:border-[#632622] px-4 py-3 text-[13px] text-[#9E261A] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {resetMessage && (
            <div className="rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] px-4 py-3 text-[13px] text-[#0A5D4F]">
              {resetMessage}
            </div>
          )}

          {resetMode ? (
            <form onSubmit={handleResetRequest} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="block text-[13px] font-medium">
                  Registered Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
                />
              </div>
              <Button type="submit" variant="emerald" className="w-full h-10">
                Send reset instructions
              </Button>
              <button
                type="button"
                onClick={() => setResetMode(false)}
                className="w-full text-center text-[13px] text-[var(--ink-muted)] hover:underline cursor-pointer"
              >
                Return to sign in
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-[13px] font-medium">
                  Email address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@yourpharmacy.in"
                  className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-[13px] font-medium">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setResetMode(true)}
                    className="text-[12px] text-[var(--accent-emerald)] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
                />
              </div>

              {mfaRequired && (
                <div className="space-y-1.5 rounded-xl border border-[#BBE5D7] bg-[#E8F6F1] dark:bg-[#0D2E27] dark:border-[#1E4F45] p-3.5">
                  <label
                    htmlFor="login-totp"
                    className="flex items-center gap-1.5 text-[13px] font-medium"
                  >
                    <KeyRound className="h-4 w-4 text-[var(--accent-emerald)]" />
                    6-digit Authenticator Code (MFA)
                  </label>
                  <input
                    id="login-totp"
                    name="totpCode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3.5 font-mono text-[16px] tracking-widest"
                  />
                </div>
              )}

              <Button type="submit" variant="primary" disabled={submitting} className="w-full h-11">
                <Lock className="h-4 w-4" />
                {submitting ? "Verifying session..." : "Sign in securely"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          )}

          {!resetMode && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3 text-[12px] text-[var(--ink-muted)]">
                <div className="h-px flex-1 bg-[var(--border-hairline)]" />
                <span>Or browse as a storefront guest</span>
                <div className="h-px flex-1 bg-[var(--border-hairline)]" />
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={guestSubmitting}
                onClick={handleGuestLogin}
                data-testid="login-guest-button"
                className="w-full h-10"
              >
                <UserCheck className="h-4 w-4 text-[var(--accent-emerald)]" />
                {guestSubmitting ? "Starting guest session..." : "Continue as Guest (No Password)"}
              </Button>
            </div>
          )}

          <div className="pt-4 border-t border-[var(--border-hairline)] text-center text-[13px] text-[var(--ink-muted)]">
            New pharmacy on AetherRx?{" "}
            <Link href="/register" className="font-medium text-[var(--accent-emerald)] hover:underline">
              Create your store workspace
            </Link>
          </div>
        </div>

        <div className="text-center text-[12px] text-[var(--ink-muted)]">
          Session protected with HMAC-SHA256 HTTP-Only cookies &amp; CSRF double-submit tokens.
        </div>
      </div>
    </div>
  );
}
