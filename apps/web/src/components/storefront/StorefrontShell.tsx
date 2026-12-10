"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandMark, StatusBadge } from "@aetherrx/ui";
import { COMPLIANCE_NOTICES, translate } from "@aetherrx/config";
import { useAppPreferences } from "@/components/AppProviders";
import type { PublicStorefrontBundle } from "@/lib/tenant";
import { isStoreOpenNowIst } from "@/lib/storeHours";
import { signInAsGuest, signOutSession, type SessionSummaryUser } from "@/lib/guestAuth";
import {
  ShieldCheck,
  Phone,
  Menu,
  X,
  Globe,
  MapPin,
  Clock,
  UserCheck,
  LogOut,
} from "lucide-react";

export function StorefrontShell({
  bundle,
  basePath,
  previewDraft = false,
  initialSessionUser = null,
  children,
}: {
  bundle: PublicStorefrontBundle;
  basePath: string;
  previewDraft?: boolean;
  initialSessionUser?: SessionSummaryUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale } = useAppPreferences();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sessionUser, setSessionUser] = useState<SessionSummaryUser | null>(initialSessionUser);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    setSessionUser(initialSessionUser);
  }, [initialSessionUser]);

  async function handleGuestSignIn() {
    setAuthBusy(true);
    try {
      const guest = await signInAsGuest();
      setSessionUser(guest);
      router.refresh();
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    setAuthBusy(true);
    try {
      await signOutSession();
      setSessionUser(null);
      router.refresh();
    } finally {
      setAuthBusy(false);
    }
  }

  const { store, theme } = bundle;
  const { open, todayHours } = isStoreOpenNowIst(store.operatingHours);

  const navItems = [
    { href: basePath || "/", label: translate(locale, "storefront.home"), exact: true },
    { href: `${basePath}/medicines`, label: translate(locale, "storefront.medicines") },
    { href: `${basePath}/licences`, label: translate(locale, "storefront.licences") },
    { href: `${basePath}/about`, label: translate(locale, "storefront.about") },
    { href: `${basePath}/contact`, label: translate(locale, "storefront.contact") },
  ];

  const isDarkTheme = theme.surfaceColor.toLowerCase() === "#071d1a";

  return (
    <div
      style={
        {
          "--sf-primary": theme.primaryColor,
          "--sf-secondary": theme.secondaryColor,
          "--sf-accent": theme.accentColor,
          "--sf-surface": theme.surfaceColor,
          "--sf-ink": theme.inkColor,
          backgroundColor: theme.surfaceColor,
          color: theme.inkColor,
        } as React.CSSProperties
      }
      className="min-h-screen flex flex-col"
    >
      {previewDraft && (
        <div className="bg-[#C7F36B] text-[#071D1A] text-center py-2 px-4 text-[13px] font-medium">
          Draft Preview Mode — Changes shown here are unpublished.{" "}
          <Link href="/dashboard/studio" className="underline font-semibold">
            Return to Website Studio
          </Link>
        </div>
      )}

      {theme.announcementBar.enabled && theme.announcementBar.text && (
        <div
          style={{
            backgroundColor:
              theme.announcementBar.tone === "citrus"
                ? theme.accentColor
                : theme.announcementBar.tone === "emerald"
                ? theme.primaryColor
                : theme.secondaryColor,
            color:
              theme.announcementBar.tone === "citrus" ? "#071D1A" : "#FFFFFF",
          }}
          className="px-4 py-2 text-center text-[13px] font-medium"
        >
          {theme.announcementBar.text}
        </div>
      )}

      {/* Crisp Matte Architectural Header */}
      <header
        className="sticky top-0 z-40 border-b"
        style={{
          backgroundColor: isDarkTheme ? "#071D1A" : "#FFFFFF",
          borderColor: isDarkTheme ? "#1E3F38" : "#D8E7DF",
        }}
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href={basePath || "/"} className="flex items-center gap-2.5 min-w-0">
            <BrandMark
              className="h-8 w-8 shrink-0"
              primary={theme.primaryColor}
              accent={theme.accentColor}
            />
            <div className="min-w-0">
              <div className="font-semibold text-[15px] tracking-tight truncate">
                {store.name}
              </div>
              <div className="text-[11px] opacity-70 truncate">
                {store.city}, {store.state}
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 whitespace-nowrap" aria-label="Storefront Navigation">
            {navItems.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="px-3.5 py-2 rounded-full text-[14px] font-medium whitespace-nowrap transition-colors"
                  style={
                    active
                      ? { backgroundColor: theme.primaryColor, color: "#FFFFFF" }
                      : undefined
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {sessionUser ? (
              <div className="hidden sm:flex items-center gap-1.5">
                <span
                  data-testid="storefront-guest-badge"
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border text-[12px] font-medium whitespace-nowrap"
                  style={{
                    borderColor: isDarkTheme ? "rgba(199,243,107,0.35)" : "rgba(14,121,103,0.28)",
                  }}
                >
                  <UserCheck className="h-3.5 w-3.5" style={{ color: theme.primaryColor }} />
                  {sessionUser.name}
                </span>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 h-9 px-2.5 rounded-full border text-[12px] font-medium whitespace-nowrap cursor-pointer disabled:opacity-60"
                  style={{
                    borderColor: isDarkTheme ? "rgba(239,248,244,0.2)" : "rgba(7,29,26,0.15)",
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGuestSignIn}
                data-testid="storefront-guest-signin"
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full border text-[12.5px] font-medium whitespace-nowrap cursor-pointer disabled:opacity-60 hover:bg-black/5"
                style={{
                  borderColor: isDarkTheme ? "rgba(239,248,244,0.22)" : "rgba(7,29,26,0.18)",
                }}
              >
                <UserCheck className="h-3.5 w-3.5" />
                {authBusy ? "Signing in..." : "Guest Sign in"}
              </button>
            )}

            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "hi" : "en")}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[12px] font-medium whitespace-nowrap cursor-pointer"
              style={{
                borderColor: isDarkTheme ? "rgba(239,248,244,0.2)" : "rgba(7,29,26,0.15)",
              }}
              aria-label="Toggle storefront language"
            >
              <Globe className="h-3.5 w-3.5" />
              {locale === "en" ? "EN" : "हिं"}
            </button>

            <a
              href={`tel:${store.phone}`}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-medium text-white whitespace-nowrap"
              style={{ backgroundColor: theme.primaryColor }}
            >
              <Phone className="h-3.5 w-3.5" />
              Call Store
            </a>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg border cursor-pointer"
              style={{
                borderColor: isDarkTheme ? "rgba(239,248,244,0.2)" : "rgba(7,29,26,0.15)",
              }}
              aria-label="Toggle mobile menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div
            className="lg:hidden border-t px-4 py-3 space-y-1"
            style={{
              backgroundColor: theme.surfaceColor,
              borderColor: isDarkTheme ? "rgba(239,248,244,0.12)" : "rgba(7,29,26,0.1)",
            }}
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-[15px] font-medium"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-2">
              <a
                href={`tel:${store.phone}`}
                onClick={() => setMobileOpen(false)}
                className="w-full flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-[14px] font-medium text-white"
                style={{ backgroundColor: theme.primaryColor }}
              >
                <Phone className="h-4 w-4" />
                Call Store · {store.phone}
              </a>
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="w-full flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-[13.5px] font-medium border border-current/20"
              >
                Admin Panel
              </Link>
              {sessionUser ? (
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-[13px] font-medium inline-flex items-center gap-1.5">
                    <UserCheck className="h-4 w-4" style={{ color: theme.primaryColor }} />
                    Signed in as {sessionUser.name}
                  </span>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      setMobileOpen(false);
                      void handleSignOut();
                    }}
                    className="text-[13px] font-medium underline cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    setMobileOpen(false);
                    void handleGuestSignIn();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-[14px] font-medium inline-flex items-center gap-2 cursor-pointer border border-current/15"
                >
                  <UserCheck className="h-4 w-4" />
                  {authBusy ? "Signing in..." : "Guest Sign in (No Password)"}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Regulatory & Branded Storefront Footer */}
      <footer className="bg-[#071D1A] text-[#EFF8F4] px-4 sm:px-8 py-14 mt-20">
        <div className="mx-auto max-w-[1280px] space-y-10">
          <div className="grid md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <BrandMark className="h-7 w-7" primary={theme.primaryColor} accent={theme.accentColor} />
                <span className="text-[18px] font-semibold">{store.name}</span>
              </div>
              <p className="text-[14px] text-[#A2C6BD]">{store.legalEntityName}</p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {store.verificationStatus === "VERIFIED" ? (
                  <StatusBadge tone="citrus">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Platform Verified Dispensary
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="amber">Verification Pending</StatusBadge>
                )}
                <StatusBadge tone={open ? "emerald" : "neutral"}>
                  <Clock className="h-3.5 w-3.5" />
                  {open ? `Open now (${todayHours} IST)` : `Closed (${todayHours} IST)`}
                </StatusBadge>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2 text-[14px] text-[#B7D5CD]">
              <div className="font-semibold text-white">Storefront Address &amp; Desk</div>
              <p className="flex items-start gap-2">
                <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-[#C7F36B]" />
                <span>
                  {store.addressLine1}
                  {store.addressLine2 ? `, ${store.addressLine2}` : ""}, {store.city},{" "}
                  {store.state} {store.postalCode}
                </span>
              </p>
              <p>Phone: {store.phone} · Email: {store.email}</p>
            </div>

            <div className="md:col-span-3 space-y-2 text-[14px] text-[#B7D5CD]">
              <div className="font-semibold text-white">Pages</div>
              <div className="grid gap-1.5">
                {navItems.map((item) => (
                  <Link key={item.href} href={item.href} className="hover:text-[#C7F36B]">
                    {item.label}
                  </Link>
                ))}
                <Link href="/dashboard" className="text-[#C7F36B] font-medium hover:underline">
                  Store Admin Panel →
                </Link>
              </div>
            </div>
          </div>

          <div className="border-t border-[#1B3F38] pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px] text-[#8FB4AA]">
            <p className="max-w-3xl leading-relaxed">
              {COMPLIANCE_NOTICES[locale].discoveryDisclaimer}{" "}
              {COMPLIANCE_NOTICES[locale].reservationDisclaimer}
            </p>
            <div className="shrink-0">
              Powered by{" "}
              <Link href="/" className="text-[#C7F36B] font-medium hover:underline">
                AetherRx
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
