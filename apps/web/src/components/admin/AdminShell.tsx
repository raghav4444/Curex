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
  CheckCircle2,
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
  pendingEnquiriesCount?: number;
}

const NAV_ITEMS = [
  { href: "/dashboard", labelEn: "Dashboard", key: "nav.overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/medicines", labelEn: "Medicines & Stock", key: "nav.medicines", icon: Pill },
  { href: "/dashboard/inventory", labelEn: "Batch & Bulk Import", key: "nav.inventory", icon: Boxes },
  { href: "/dashboard/studio", labelEn: "Website Settings & CMS", key: "nav.studio", icon: Palette },
  { href: "/dashboard/documents", labelEn: "Licences & Documents", key: "nav.documents", icon: FileBadge2 },
  { href: "/dashboard/enquiries", labelEn: "Contact & Enquiries", key: "nav.enquiries", icon: MessageSquareText, badge: true },
  { href: "/dashboard/procurement", labelEn: "Suppliers & Orders", key: "nav.procurement", icon: Truck },
  { href: "/dashboard/reports", labelEn: "Reports & Analytics", key: "nav.reports", icon: BarChart3 },
  { href: "/dashboard/settings", labelEn: "Settings & Security", key: "nav.settings", icon: Settings },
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

  const liveSiteUrl = `/s/${meta.slug}${meta.websitePublished ? "" : "?preview=draft"}`;
  const pendingCount = meta.pendingEnquiriesCount ?? 0;

  return (
    <div className="min-h-screen bg-[var(--bg-frame)] text-[var(--ink-primary)] flex">
      {/* Desktop Deep Forest Portal Sidebar */}
      <aside className="hidden lg:flex w-[252px] shrink-0 flex-col justify-between bg-[#071D1A] text-[#EFF8F4] p-4 select-none border-r border-[#12342D]">
        <div className="space-y-6">
          <div className="px-2 pt-1 flex items-center gap-2.5">
            <BrandMark className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <div className="text-[14.5px] font-semibold tracking-tight truncate text-white">
                {meta.name}
              </div>
              <div className="text-[11px] text-[#8EB7AC] truncate">
                Store Admin Portal
              </div>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Pharmacy Admin Sidebar">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                "exact" in item && item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
              const label = locale === "hi" ? translate(locale, item.key) : item.labelEn;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between gap-2 h-9.5 px-3 rounded-xl text-[13px] transition-colors ${
                    active
                      ? "bg-[#C7F36B] font-semibold text-[#071D1A]"
                      : "text-[#B7D5CD] hover:text-white hover:bg-[#10302A]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-[#071D1A]" : "text-[#79AA9D]"
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </span>
                  {"badge" in item && item.badge && pendingCount > 0 && (
                    <span
                      className={`shrink-0 inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums ${
                        active
                          ? "bg-[#071D1A] text-[#C7F36B]"
                          : "bg-[#C7F36B] text-[#071D1A]"
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {meta.isSuperAdmin && (
            <div className="pt-2 border-t border-[#163A32]">
              <Link
                href="/super-admin"
                className="flex items-center gap-2 h-9 px-3 rounded-xl text-[13px] font-medium bg-[#11332C] text-[#C7F36B] border border-[#224F44] hover:bg-[#17433A]"
              >
                <ShieldCheck className="h-4 w-4" />
                Super Admin Console
              </Link>
            </div>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-[#163A32]">
          <Link
            href={liveSiteUrl}
            target="_blank"
            className="w-full flex items-center justify-center gap-2 h-9 px-3 rounded-xl border border-[#29574D] bg-[#0D2A24] text-[12.5px] font-medium text-[#EFF8F4] hover:bg-[#133A32] transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#C7F36B]" />
            {meta.websitePublished ? "View Live Website" : "Preview Draft Site"}
          </Link>

          <div className="px-2 space-y-1">
            <div className="text-[13px] font-medium truncate text-white">{meta.userName}</div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#8EB7AC] uppercase">
                {meta.userRole.replace("_", " ")}
              </span>
              <span className="text-[11px] text-[#79AA9D] truncate">{meta.slug}.aetherrx.in</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 h-8.5 px-3 rounded-xl text-[12.5px] text-[#FCA5A5] hover:bg-[#3B1816] cursor-pointer transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content Frame */}
      <div className="flex-1 flex flex-col min-w-0 lg:p-2">
        {/* Crisp Architectural Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-4 flex items-center justify-between gap-3 bg-[var(--bg-frame)] border-b border-[var(--border-hairline)] lg:border-b-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu(!mobileMenu)}
              className="lg:hidden p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-sheet)] cursor-pointer shrink-0"
              aria-label="Open admin menu"
            >
              {mobileMenu ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="h-9 w-48 sm:w-80 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] flex items-center justify-between text-[13px] text-[var(--ink-muted)] hover:border-[#0E7967] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Quick search medicines or views...</span>
              </span>
              <kbd className="hidden sm:inline-block font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-frame)] border border-[var(--border-hairline)]">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#BBE5D7] bg-[#E3F5EF] px-2.5 py-1 text-[11.5px] font-medium text-[#0A5D4F]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Authenticated Admin
            </span>

            {meta.verificationStatus !== "VERIFIED" && (
              <StatusBadge tone="amber" className="hidden sm:inline-flex">
                {meta.verificationStatus}
              </StatusBadge>
            )}

            <Link
              href={liveSiteUrl}
              target="_blank"
              className="inline-flex items-center gap-1.5 h-8.5 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] text-[12.5px] font-medium hover:bg-[var(--bg-subtle)] whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
              <span className="hidden sm:inline">
                {meta.websitePublished ? "View Live Site" : "Preview Draft"}
              </span>
            </Link>

            <ThemeLocaleBar />
          </div>
        </header>

        {/* Mobile Dark-Forest Drawer */}
        {mobileMenu && (
          <div className="lg:hidden bg-[#071D1A] text-[#EFF8F4] border-b border-[#163A32] p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                "exact" in item && item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
              const label = locale === "hi" ? translate(locale, item.key) : item.labelEn;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenu(false)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[14px] font-medium ${
                    active ? "bg-[#C7F36B] text-[#071D1A]" : "text-[#CBE3DC] hover:bg-[#10302A]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </span>
                  {"badge" in item && item.badge && pendingCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#C7F36B] text-[#071D1A] tabular-nums">
                      {pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[14px] text-[#FCA5A5] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        )}

        {/* Inset Crisp Surface */}
        <main className="flex-1 bg-[var(--bg-sheet)] lg:rounded-2xl border border-[var(--border-hairline)] p-4 sm:p-6 lg:p-7 min-w-0">
          {children}
        </main>
      </div>

      {/* Zero-Animation Instant Command Palette */}
      {commandOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-start justify-center pt-20 px-4"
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
                const label = locale === "hi" ? translate(locale, item.key) : item.labelEn;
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
                    {label}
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
