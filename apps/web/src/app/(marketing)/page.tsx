import React from "react";
import Link from "next/link";
import Image from "next/image";
import { eq, sql } from "drizzle-orm";
import { withPlatformTransaction, stores, medicines, licences } from "@aetherrx/database";
import { PLATFORM_PLANS, COMPLIANCE_NOTICES, formatInrFromPaise } from "@aetherrx/config";
import { BrandMark, StatusBadge } from "@aetherrx/ui";
import { getServerAuthContext } from "@/lib/http";
import { GUEST_CUSTOMER_EMAIL } from "@aetherrx/auth";
import { GuestHeaderControls } from "@/components/GuestAuthControls";
import { ThemeLocaleBar } from "@/components/ThemeLocaleBar";
import { MarketingLiveSandbox } from "@/components/MarketingLiveSandbox";
import { ApothecaryScrollStage, type StageSpecimenItem } from "@/components/three/ApothecaryScrollStage";
import {
  ArrowUpRight,
  ShieldCheck,
  Building2,
  Stethoscope,
  Layers3,
  CheckCircle2,
  Lock,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function MarketingHomePage() {
  const [platformStats, authCtx] = await Promise.all([
    withPlatformTransaction(async (db) => {
      const [verifiedStores, medCount, verifiedLicences] = await Promise.all([
        db
          .select({
            id: stores.id,
            slug: stores.slug,
            name: stores.name,
            city: stores.city,
            state: stores.state,
            tagline: stores.tagline,
          })
          .from(stores)
          .where(eq(stores.websitePublished, true)),
        db.select({ count: sql<number>`count(*)::int` }).from(medicines),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(licences)
          .where(eq(licences.verificationStatus, "VERIFIED")),
      ]);

      return {
        verifiedStores,
        totalMedicines: medCount[0]?.count ?? 0,
        verifiedLicencesCount: verifiedLicences[0]?.count ?? 0,
      };
    }),
    getServerAuthContext(),
  ]);

  const initialUser = authCtx
    ? {
        name: authCtx.user.name,
        email: authCtx.user.email,
        isGuest: authCtx.user.email === GUEST_CUSTOMER_EMAIL,
      }
    : null;

  const showcaseSlug = platformStats.verifiedStores[0]?.slug ?? "arogya-care";
  const marketingSpecimens: StageSpecimenItem[] = [
    {
      id: "spec-amber",
      label: "#01 Amber Syrup",
      title: "Batch-Tracked Oral Formulations",
      subtitle: "FEFO Engine · Auto-Expiry Gate",
      detail: "Every bottle tracks procurement batches and removes expired units from storefront visibility automatically.",
      badge: "FEFO Active",
      href: `/s/${showcaseSlug}/medicines`,
    },
    {
      id: "spec-vial",
      label: "#02 Cold-Chain Vial",
      title: "Sterile 2°–8°C Preparations",
      subtitle: "Schedule H · Pharmacist Review",
      detail: "Cold storage batches report public availability without leaking cost pricing or wholesale ledgers.",
      badge: "Cold Chain",
      href: `/s/${showcaseSlug}/medicines`,
    },
    {
      id: "spec-jar",
      label: "#03 Formulation Jar",
      title: "Multi-Tenant Storefront Brand",
      subtitle: "store-name.aetherrx.in · Custom Domain",
      detail: "Each independent medical store renders its own verified theme, licence badges, and local catalog.",
      badge: "Tenant Isolated",
      href: `/s/${showcaseSlug}`,
    },
    {
      id: "spec-blister",
      label: "#04 Tablet Blister",
      title: "Schedule H & OTC Strip Control",
      subtitle: "PostgreSQL RLS · Hash-Chained Audit",
      detail: "Transactional batch locking prevents negative stock and separates inquiry from unlawful dispensing.",
      badge: "Audit Verified",
      href: "/register",
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-frame)] text-[var(--ink-primary)]">
      {/* Crisp Matte Architectural Header (Zero Blurry Floating Pill) */}
      <header className="sticky top-0 z-40 h-16 border-b border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-4 sm:px-8">
        <div className="mx-auto max-w-[1280px] h-full flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <BrandMark className="h-7 w-7" />
            <span className="font-semibold tracking-tight text-[15px]">AetherRx</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-[14px] text-[var(--ink-muted)] whitespace-nowrap">
            <a href="#architecture" className="hover:text-[var(--ink-primary)] transition-colors">
              Architecture
            </a>
            <a href="#storefronts" className="hover:text-[var(--ink-primary)] transition-colors">
              Storefronts
            </a>
            <a href="#compliance" className="hover:text-[var(--ink-primary)] transition-colors">
              Compliance
            </a>
            <a href="#plans" className="hover:text-[var(--ink-primary)] transition-colors">
              Plans
            </a>
            <Link href="/dashboard" className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-emerald)] transition-colors">
              Admin Panel
            </Link>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <ThemeLocaleBar />
            </div>
            <GuestHeaderControls initialUser={initialUser} />
            <Link
              href="/register"
              className="inline-flex h-9 items-center gap-1.5 px-3.5 sm:px-4 rounded-full text-[12.5px] sm:text-[13px] font-medium whitespace-nowrap bg-[#071D1A] text-[#EFF8F4] dark:bg-[#C7F36B] dark:text-[#071D1A] hover:opacity-90 transition-opacity"
            >
              <span>Launch</span>
              <span className="hidden sm:inline">pharmacy</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Interactive 3D Specimen Scroll Stage */}
        <ApothecaryScrollStage
          eyebrowLocation="Multi-Tenant Pharmacy Operating System"
          headline="Your pharmacy. Your identity."
          subheadline="Every independent medical store receives its own verified digital storefront, batch-level FEFO inventory engine, and controlled dispensary workspace on one PostgreSQL platform."
          primaryCta={{ label: "Register your pharmacy", href: "/register" }}
          secondaryCta={{ label: "Explore Arogya Care Demo", href: `/s/${showcaseSlug}` }}
          specimens={marketingSpecimens}
          telemetryStrip={
            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/20 text-white">
              <div>
                <div className="text-[20px] sm:text-[22px] font-semibold tabular-nums text-white">
                  {platformStats.verifiedStores.length}
                </div>
                <div className="text-[12px] text-white/75">Published storefronts</div>
              </div>
              <div>
                <div className="text-[20px] sm:text-[22px] font-semibold tabular-nums text-white">
                  {platformStats.totalMedicines}
                </div>
                <div className="text-[12px] text-white/75">Batch-tracked SKUs</div>
              </div>
              <div>
                <div className="text-[20px] sm:text-[22px] font-semibold tabular-nums text-white">
                  {platformStats.verifiedLicencesCount}
                </div>
                <div className="text-[12px] text-white/75">Verified licences</div>
              </div>
            </div>
          }
        />

        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-16 pb-24 space-y-24">
          {/* Interactive Live Thing: FEFO & Public Redaction Boundary Explorer */}
          <section className="space-y-6">
            <div className="grid lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-2">
                <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-tight">
                  Interactive FEFO &amp; privacy boundary simulator
                </h2>
                <p className="text-[16px] text-[var(--ink-muted)]">
                  Inspect how AetherRx separates private batch cost &amp; expiry intelligence from
                  what patients safely view on your public storefront.
                </p>
              </div>
              <div className="lg:col-span-6">
                <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-2">
                  <div className="relative aspect-[16/9] rounded-[18px] overflow-hidden">
                    <Image
                      src="/images/hero-apothecary.jpg"
                      alt="Modern architectural pharmacy counter with deep emerald cabinetry and apothecary glassware"
                      fill
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
            <MarketingLiveSandbox />
          </section>

          {/* Verified Storefronts Directory from Live DB */}
        <section id="storefronts" className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-tight">
                Live verified pharmacy storefronts
              </h2>
              <p className="text-[16px] text-[var(--ink-muted)]">
                Each independent website resolves from PostgreSQL via subdomain or custom domain and
                becomes publishable only after licence verification.
              </p>
            </div>
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--accent-emerald)] hover:underline"
            >
              Start pharmacy verification
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {platformStats.verifiedStores.map((st, idx) => (
              <Link
                key={st.id}
                href={`/s/${st.slug}`}
                className="group rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-2 hover:border-[#0E7967] transition-colors"
              >
                <div className="grid sm:grid-cols-5 gap-4 items-center p-4">
                  <div className="sm:col-span-2 relative aspect-[4/3] rounded-2xl overflow-hidden">
                    <Image
                      src={idx % 2 === 0 ? "/images/storefront-interior.jpg" : "/images/botanical-lab.jpg"}
                      alt={st.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge tone="emerald">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verified Storefront
                      </StatusBadge>
                      <ArrowUpRight className="h-4 w-4 text-[var(--ink-muted)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </div>
                    <h3 className="text-[20px] font-semibold">{st.name}</h3>
                    <p className="text-[14px] text-[var(--ink-muted)] line-clamp-2">{st.tagline}</p>
                    <div className="text-[13px] font-medium text-[var(--ink-primary)] pt-1">
                      {st.city}, {st.state} ·{" "}
                      <span className="font-mono text-[12px] text-[var(--ink-muted)]">
                        /s/{st.slug}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Three-Sided Architecture */}
        <section id="architecture" className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-tight">
              Three experiences on one unified core
            </h2>
            <p className="text-[16px] text-[var(--ink-muted)]">
              Strict tenant isolation separates public medicine discovery, store business
              operations, and platform compliance oversight.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 space-y-4">
              <Building2 className="h-6 w-6 text-[var(--accent-emerald)]" />
              <h3 className="text-[19px] font-semibold">Independent Storefront</h3>
              <p className="text-[14px] leading-relaxed text-[var(--ink-muted)]">
                Five structured public routes (Home, Medicine Stock, Licence &amp; Certificates,
                About Us, Contact) customized live via Website Studio without touching code.
              </p>
            </div>
            <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 space-y-4">
              <Layers3 className="h-6 w-6 text-[var(--accent-emerald)]" />
              <h3 className="text-[19px] font-semibold">Pharmacy Admin OS</h3>
              <p className="text-[14px] leading-relaxed text-[var(--ink-muted)]">
                Transactional batch inventory, FEFO allocation advisories, 90/60/30/7-day expiry
                radar, CSV/XLSX bulk import mapping, cycle counts, and procurement orders.
              </p>
            </div>
            <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 space-y-4">
              <Lock className="h-6 w-6 text-[var(--accent-emerald)]" />
              <h3 className="text-[19px] font-semibold">Super Admin Governance</h3>
              <p className="text-[14px] leading-relaxed text-[var(--ink-muted)]">
                Mandatory MFA platform control center for reviewing Form 20/21 licences,
                pharmacist council credentials, hash-chained audit logs, and scoped support grants.
              </p>
            </div>
          </div>
        </section>

        {/* Indian Regulatory Compliance Section */}
        <section
          id="compliance"
          className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 sm:p-10 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="text-[26px] font-semibold tracking-tight">
                Engineered for Indian pharmacy compliance
              </h2>
              <p className="text-[15px] text-[var(--ink-muted)]">
                Clear legal separation between discovery, enquiries, advisory holds, and in-store
                dispensing.
              </p>
            </div>
            <StatusBadge tone="emerald">
              <Stethoscope className="h-3.5 w-3.5" />
              Pharmacist-in-Charge Enforced
            </StatusBadge>
          </div>

          <div className="grid md:grid-cols-2 gap-4 text-[14px]">
            <div className="rounded-xl bg-[var(--bg-subtle)] p-4 border border-[var(--border-hairline)] space-y-1.5">
              <div className="font-semibold">Availability Discovery vs Dispensing</div>
              <p className="text-[var(--ink-muted)]">{COMPLIANCE_NOTICES.en.discoveryDisclaimer}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] p-4 border border-[var(--border-hairline)] space-y-1.5">
              <div className="font-semibold">Advisory Pickup Reservation Policy</div>
              <p className="text-[var(--ink-muted)]">{COMPLIANCE_NOTICES.en.reservationDisclaimer}</p>
            </div>
          </div>
        </section>

        {/* Transparent INR Plans */}
        <section id="plans" className="space-y-8">
          <div className="max-w-xl space-y-2">
            <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-tight">
              Commercial plans for single stores &amp; chains
            </h2>
            <p className="text-[16px] text-[var(--ink-muted)]">
              Transparent INR pricing with 14-day onboarding trial while licence verification
              completes.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {PLATFORM_PLANS.map((plan) => (
              <div
                key={plan.code}
                className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[18px] font-semibold">{plan.name}</h3>
                    {plan.code === "GROWTH" && <StatusBadge tone="citrus">Popular</StatusBadge>}
                  </div>
                  <div className="text-[30px] font-semibold tabular-nums">
                    {formatInrFromPaise(plan.monthlyPriceInr * 100)}
                    <span className="text-[14px] font-normal text-[var(--ink-muted)]"> / month</span>
                  </div>
                  <p className="text-[14px] text-[var(--ink-muted)]">{plan.description}</p>
                  <ul className="space-y-2 pt-3 text-[13px]">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)] shrink-0" />
                      Up to {plan.maxMedicines.toLocaleString("en-IN")} medicine records
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)] shrink-0" />
                      Up to {plan.maxStaff} RBAC staff accounts
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)] shrink-0" />
                      {plan.customDomainEnabled
                        ? "Custom domain + SSL routing included"
                        : "Verified .aetherrx.in subdomain"}
                    </li>
                  </ul>
                </div>

                <Link
                  href="/register"
                  className="inline-flex h-10 items-center justify-center rounded-xl text-[14px] font-medium bg-[#071D1A] text-[#EFF8F4] dark:bg-[#199982] dark:text-[#061311] hover:opacity-90 transition-opacity"
                >
                  Start with {plan.name.split(" ")[0]}
                </Link>
              </div>
            ))}
          </div>
        </section>
        </div>
      </main>

      {/* Architectural Close Footer */}
      <footer className="bg-[#071D1A] text-[#EFF8F4] px-4 sm:px-8 py-14">
        <div className="mx-auto max-w-[1280px] flex flex-col md:flex-row items-start md:items-end justify-between gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-8 w-8" />
              <span className="text-[20px] font-semibold tracking-tight">AetherRx</span>
            </div>
            <p className="text-[14px] text-[#9BC0B6] max-w-md">
              Multi-tenant pharmacy operations, FEFO inventory intelligence, and verified digital
              storefronts engineered with PostgreSQL RLS and Next.js App Router.
            </p>
          </div>

          <div className="flex flex-wrap gap-6 text-[14px] text-[#B7D5CD]">
            <Link href="/login" className="hover:text-[#C7F36B]">
              Store &amp; Super Admin Login
            </Link>
            <Link href="/register" className="hover:text-[#C7F36B]">
              Register Pharmacy
            </Link>
            <Link href="/s/arogya-care" className="hover:text-[#C7F36B]">
              Arogya Care Demo
            </Link>
            <Link href="/s/prana-apothecary" className="hover:text-[#C7F36B]">
              Prana Apothecary Demo
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
