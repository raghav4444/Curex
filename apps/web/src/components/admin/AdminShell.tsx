"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandMark, StatusBadge } from "@aetherrx/ui";
import { translate } from "@aetherrx/config";
import { useAppPreferences } from "@/components/AppProviders";
import { ThemeLocaleBar } from "@/components/ThemeLocaleBar";
import { apiFetch } from "@/lib/clientApi";
import {
  LayoutDashboard,
  Pill,
  Boxes,
  Palette,
  Truck,
  MessageSquareText,
  BarChart3,
  FileBadge2,
  Settings,
  LogOut,
  ExternalLink,
  Search,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";

export interface AdminShellStoreMeta {
  id: string;
  slug: string;
  name: string;
  verificationStatus: string;
  websitePublished: boolean;
  userName: string;
  userRole: string;
  isSuperAdmin: boolean;
}

const NAV_ITEMS = [
  { href: "/dashboard", key: "nav.overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/medicines", key: "nav.medicines", icon: Pill },
  { href: "/dashboard/inventory", key: "nav.inventory", icon: Boxes },
  { href: "/dashboard/studio", key: "nav.studio", icon: Palette },
  { href: "/dashboard/procurement", key: "nav.procurement", icon: Truck },
  { href: "/dashboard/enquiries", key: "nav.enquiries", icon: MessageSquareText },
  { href: "/dashboard/reports", key: "nav.reports", icon: BarChart3 },
  { href: "/dashboard/documents", key: "nav.documents", icon: FileBadge2 },
  { href: "/dashboard/settings", key: "nav.settings", icon: Settings },
] as const;

export function AdminShell({
  meta,
  children,
}: {
  meta: AdminShellStoreMeta;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale } = useAppPreferences();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [cmdResults, setCmdResults] = useState<Array<{ id: string; name: string; sku: string; strength: string }>>([]);

  // Zero-animation Command Palette (⌘K / Ctrl+K) per Emil design engineering principles
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCommandOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!commandOpen || !cmdQuery.trim()) {
      setCmdResults([]);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<{ items: Array<{ id: string; name: string; sku: string; strength: string }> }>(
        `/api/v1/medicines?q=${encodeURIComponent(cmdQuery)}&limit=6`
      )
        .then((res) => setCmdResults(res.items))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [commandOpen, cmdQuery]);

  async function handleLogout() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[var(--bg-frame)] text-[var(--ink-primary)] flex">
      {/* Desktop Left L-Frame Sidebar */}
      <aside className="hidden lg:flex w-[240px] shrink-0 flex-col justify-between p-4 select-none">
        <div className="space-y-6">
          <div className="px-2 pt-1 flex items-center gap-2.5">
            <BrandMark className="h-7 w-7 shrink-0" />
            <div className="min-w-0">
              <div className="text-[14px] font-semibold tracking-tight truncate">{meta.name}</div>
              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                {meta.slug}.aetherrx.in
              </div>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Pharmacy Admin Sidebar">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = "exact" in item && item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 h-9 px-3 rounded-xl text-[13.5px] transition-colors ${
                    active
                      ? "bg-white dark:bg-[#112924] font-medium text-[var(--ink-primary)] border border-[var(--border-hairline)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-[var(--accent-emerald)]" : ""
                    }`}
                  />
                  <span>{translate(locale, item.key)}</span>
                </Link>
              );
            })}
          </nav>

          {meta.isSuperAdmin && (
            <div className="pt-2 border-t border-[var(--border-hairline)]">
              <Link
                href="/super-admin"
                className="flex items-center gap-2 h-9 px-3 rounded-xl text-[13px] font-medium bg-[#071D1A] text-[#C7F36B]"
              >
                <ShieldCheck className="h-4 w-4" />
                Super Admin Console
              </Link>
            </div>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
          <div className="px-2 space-y-1">
            <div className="text-[13px] font-medium truncate">{meta.userName}</div>
            <div className="flex items-center gap-1.5">
              <StatusBadge tone="neutral">{meta.userRole.replace("_", " ")}</StatusBadge>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 h-8.5 px-3 rounded-xl text-[13px] text-[var(--ink-muted)] hover:text-[#B53122] hover:bg-black/5 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Framed Content Sheet */}
      <div className="flex-1 flex flex-col min-w-0 lg:pr-2 lg:pb-2">
        {/* Crisp Architectural Top Bar */}
        <header className="sticky top-0 z-30 h-13 px-4 lg:px-3 flex items-center justify-between gap-3 bg-[var(--bg-frame)] border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenu(!mobileMenu)}
              className="lg:hidden p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-sheet)] cursor-pointer"
              aria-label="Open admin menu"
            >
              {mobileMenu ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="h-8.5 w-52 sm:w-80 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] flex items-center justify-between text-[13px] text-[var(--ink-muted)] hover:border-[#0E7967] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5" />
                Quick search medicines or views...
              </span>
              <kbd className="hidden sm:inline-block font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-frame)] border border-[var(--border-hairline)]">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge
              tone={meta.verificationStatus === "VERIFIED" ? "emerald" : "amber"}
              className="hidden sm:inline-flex"
            >
              {meta.verificationStatus === "VERIFIED" ? "Verified" : meta.verificationStatus}
            </StatusBadge>

            <Link
              href={`/s/${meta.slug}${meta.websitePublished ? "" : "?preview=draft"}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 h-8.5 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] text-[12.5px] font-medium hover:bg-[var(--bg-subtle)]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
              <span className="hidden sm:inline">
                {meta.websitePublished ? "View Live Site" : "Preview Draft"}
              </span>
            </Link>

            <ThemeLocaleBar />
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenu && (
          <div className="lg:hidden border-b border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenu(false)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[14px] font-medium"
                >
                  <Icon className="h-4 w-4 text-[var(--accent-emerald)]" />
                  {translate(locale, item.key)}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[14px] text-[#B53122]"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        )}

        {/* Inset White / Obsidian Sheet Container */}
        <main className="flex-1 bg-[var(--bg-sheet)] lg:rounded-2xl border border-[var(--border-hairline)] p-4 sm:p-6 lg:p-7 min-w-0">
          {children}
        </main>
      </div>

      {/* Zero-Animation Instant Command Palette */}
      {commandOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center pt-20 px-4"
          onClick={() => setCommandOpen(false)}
        >
          <div
            className="w-full max-w-[540px] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-b border-[var(--border-hairline)] flex items-center gap-2">
              <Search className="h-4 w-4 text-[var(--ink-muted)]" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Type medicine name, SKU, or jump to module..."
                className="flex-1 bg-transparent text-[14px] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="text-[12px] text-[var(--ink-muted)] px-2 py-1 rounded border border-[var(--border-hairline)]"
              >
                ESC
              </button>
            </div>

            <div className="p-2 max-h-80 overflow-y-auto space-y-1">
              {cmdResults.length > 0 && (
                <div className="px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)]">
                  Matching Medicines
                </div>
              )}
              {cmdResults.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    router.push(`/dashboard/medicines?q=${encodeURIComponent(m.sku)}`);
                  }}
                  className="w-full text-left flex items-center justify-between px-3 py-2 rounded-xl text-[13px] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <span>
                    <strong>{m.name}</strong> · {m.strength}
                  </span>
                  <span className="font-mono text-[12px] text-[var(--ink-muted)]">{m.sku}</span>
                </button>
              ))}

              <div className="px-2 pt-2 pb-1 text-[11px] font-medium text-[var(--ink-muted)]">
                Workspace Views
              </div>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      setCommandOpen(false);
                      router.push(item.href);
                    }}
                    className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Icon className="h-4 w-4 text-[var(--accent-emerald)]" />
                    {translate(locale, item.key)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
