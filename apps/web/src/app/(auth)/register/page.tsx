"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark, Button } from "@aetherrx/ui";
import { apiFetch } from "@/lib/clientApi";
import { ThemeLocaleBar } from "@/components/ThemeLocaleBar";
import { AlertCircle, ArrowRight } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "+91-",
    password: "",
    storeName: "",
    legalEntityName: "",
    slug: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const updateSlugFromName = (storeName: string) => {
    const autoSlug = storeName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    setForm((prev) => ({
      ...prev,
      storeName,
      slug: prev.slug || autoSlug,
    }));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify(form),
      });
      router.push("/onboarding");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-frame)] text-[var(--ink-primary)] px-4 sm:px-8 py-8">
      <div className="mx-auto max-w-[920px] space-y-8">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark className="h-7 w-7" />
            <span className="font-semibold">AetherRx</span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeLocaleBar />
            <Link href="/login" className="text-[13px] font-medium hover:underline">
              Already registered? Sign in
            </Link>
          </div>
        </div>

        <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 sm:p-10 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-[28px] font-semibold tracking-tight">
              Register your medical store
            </h1>
            <p className="text-[15px] text-[var(--ink-muted)]">
              Step 1 of 2: Create your owner credentials and reserve your pharmacy subdomain.
              Public storefront publishing activates after drug licence verification.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#F2C3BE] bg-[#FDECEB] px-4 py-3 text-[13px] text-[#9E261A]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="owner-name" className="text-[13px] font-medium">
                Owner Full Name
              </label>
              <input
                id="owner-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="owner-email" className="text-[13px] font-medium">
                Work Email
              </label>
              <input
                id="owner-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="owner-phone" className="text-[13px] font-medium">
                Phone Number
              </label>
              <input
                id="owner-phone"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="owner-pass" className="text-[13px] font-medium">
                Password (min 10 chars, 1 uppercase, 1 digit)
              </label>
              <input
                id="owner-pass"
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
              />
            </div>

            <div className="sm:col-span-2 pt-2 border-t border-[var(--border-hairline)]" />

            <div className="space-y-1.5">
              <label htmlFor="store-name" className="text-[13px] font-medium">
                Pharmacy Display Name
              </label>
              <input
                id="store-name"
                required
                value={form.storeName}
                onChange={(e) => updateSlugFromName(e.target.value)}
                placeholder="e.g. Sahyadri Wellness Pharmacy"
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="legal-name" className="text-[13px] font-medium">
                Registered Legal Entity Name
              </label>
              <input
                id="legal-name"
                required
                value={form.legalEntityName}
                onChange={(e) => setForm({ ...form, legalEntityName: e.target.value })}
                placeholder="e.g. Sahyadri Chemists LLP"
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="store-slug" className="text-[13px] font-medium">
                Store Subdomain
              </label>
              <div className="flex items-center">
                <input
                  id="store-slug"
                  required
                  value={form.slug}
                  onChange={(e) =>
                    setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })
                  }
                  className="flex-1 h-10 rounded-l-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 font-mono text-[14px]"
                />
                <span className="h-10 px-4 inline-flex items-center rounded-r-xl border border-l-0 border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-mono text-[13px] text-[var(--ink-muted)]">
                  .aetherrx.in
                </span>
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="store-addr" className="text-[13px] font-medium">
                Licensed Premises Street Address
              </label>
              <input
                id="store-addr"
                required
                value={form.addressLine1}
                onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="store-city" className="text-[13px] font-medium">
                City
              </label>
              <input
                id="store-city"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="store-state" className="text-[13px] font-medium">
                  State
                </label>
                <input
                  id="store-state"
                  required
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 text-[14px]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="store-pin" className="text-[13px] font-medium">
                  PIN Code
                </label>
                <input
                  id="store-pin"
                  required
                  maxLength={6}
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value.replace(/\D/g, "") })}
                  className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3.5 font-mono text-[14px]"
                />
              </div>
            </div>

            <div className="sm:col-span-2 pt-3 flex items-center justify-end">
              <Button type="submit" variant="emerald" size="lg" disabled={submitting}>
                {submitting ? "Provisioning tenant..." : "Create store & continue to verification"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
