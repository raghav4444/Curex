import React from "react";
import Link from "next/link";
import Image from "next/image";
import { StatusBadge } from "@aetherrx/ui";
import { COMPLIANCE_NOTICES, LICENCE_TYPES, formatInrFromPaise } from "@aetherrx/config";
import type { PublicStorefrontBundle, PublicMedicineItem } from "@/lib/tenant";
import { LiveMedicineFinder } from "./LiveMedicineFinder";
import { ContactEnquiryForm } from "./ContactEnquiryForm";
import { ApothecaryScrollStage, type StageSpecimenItem } from "@/components/three/ApothecaryScrollStage";
import { isStoreOpenNowIst } from "@/lib/storeHours";
import {
  ShieldCheck,
  Phone,
  MessageCircle,
  Mail,
  MapPin,
  Clock,
  ArrowUpRight,
  CheckCircle2,
  UserCheck,
  AlertTriangle,
} from "lucide-react";

const DAY_NAMES: Record<string, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export function StorefrontHomeView({
  bundle,
  basePath,
  featuredItems,
}: {
  bundle: PublicStorefrontBundle;
  basePath: string;
  featuredItems: PublicMedicineItem[];
}) {
  const { store, theme, categories, licences, pharmacists } = bundle;
  const { open, todayHours } = isStoreOpenNowIst(store.operatingHours);
  const verifiedLicenceCount = licences.filter((l) => l.verificationStatus === "VERIFIED").length;
  const pic = pharmacists.find((p) => p.isPharmacistInCharge) ?? pharmacists[0];

  const specimens: StageSpecimenItem[] =
    featuredItems.length > 0
      ? featuredItems.slice(0, 4).map((item, idx) => ({
          id: item.id,
          label: `#0${idx + 1} ${item.form}`,
          title: `${item.name} · ${item.strength}`,
          subtitle: `${item.brandManufacturer} · ${item.packSize}`,
          detail: `${formatInrFromPaise(item.sellingPricePaise)} MRP · ${
            item.prescriptionRequired ? "Prescription check required" : "OTC counter ready"
          }`,
          badge:
            item.availability === "AVAILABLE"
              ? "Available"
              : item.availability === "LIMITED_STOCK"
              ? "Limited Stock"
              : item.availability === "OUT_OF_STOCK"
              ? "Out of Stock"
              : "Contact Store",
          href: `${basePath}/medicines?q=${encodeURIComponent(item.name)}`,
        }))
      : [
          {
            id: "default-syrup",
            label: "#01 Syrup",
            title: `${store.name} Syrup Batch`,
            subtitle: "FEFO Tracked · Verified",
            detail: "Every bottle tracks batch number and expiry horizon cleanly.",
            badge: "Verified",
            href: `${basePath}/medicines`,
          },
          {
            id: "default-vial",
            label: "#02 Drops",
            title: "Cold-Chain Vial",
            subtitle: "2°–8°C Temperature Checked",
            detail: "Protected sterile preparations ready for inquiry.",
            badge: "Cold Chain",
            href: `${basePath}/medicines`,
          },
        ];

  return (
    <>
      <ApothecaryScrollStage
        eyebrowLocation={`${store.name} · ${store.city}, ${store.state}`}
        headline={theme.heroHeadline}
        subheadline={theme.heroSubheadline}
        primaryCta={{ label: "Explore Medicine Stock", href: `${basePath}/medicines` }}
        secondaryCta={{ label: "Contact Pharmacist", href: `${basePath}/contact` }}
        primaryColor={theme.primaryColor}
        accentColor={theme.accentColor}
        surfaceColor={theme.surfaceColor}
        inkColor={theme.inkColor}
        specimens={specimens}
        headerBadges={
          <>
            {store.verificationStatus === "VERIFIED" ? (
              <StatusBadge tone="emerald">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Drug Licence ({verifiedLicenceCount})
              </StatusBadge>
            ) : (
              <StatusBadge tone="amber">Verification Pending</StatusBadge>
            )}
            <StatusBadge tone={open ? "citrus" : "neutral"}>
              <Clock className="h-3.5 w-3.5" />
              {open ? `Open · ${todayHours} IST` : `Closed · ${todayHours} IST`}
            </StatusBadge>
          </>
        }
      />

      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-12 sm:py-16 space-y-20">
        {/* Instant Live Discovery (Never loads full catalog on initial render) */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[26px] font-semibold tracking-tight">
                Check live medicine availability
              </h2>
              <p className="text-[14px] opacity-75">
                Search active non-expired inventory. Exact warehouse quantities and cost data remain
                private.
              </p>
            </div>
            <Link
              href={`${basePath}/medicines`}
              className="inline-flex items-center gap-1.5 text-[14px] font-medium hover:underline"
              style={{ color: theme.primaryColor }}
            >
              Open full medicine catalog
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <LiveMedicineFinder
            storeSlug={store.slug}
            categories={categories}
            initialItems={featuredItems}
            compactMode
          />
        </section>

        {/* Featured Categories + Trust Snapshot */}
        {!theme.hiddenSections.includes("categories") && categories.length > 0 && (
          <section className="space-y-5">
            <h2 className="text-[24px] font-semibold tracking-tight">Therapeutic Departments</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`${basePath}/medicines?category=${encodeURIComponent(cat.slug)}`}
                  className="rounded-2xl border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-4 hover:border-[#0E7967] transition-colors text-[#071D1A] dark:text-[#EFF8F4]"
                >
                  <div className="font-medium text-[14px] leading-snug">{cat.name}</div>
                  <div className="text-[12px] opacity-65 mt-1">Browse stock →</div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Storefront Architectural Showcase & Trust Summary */}
        <section className="grid md:grid-cols-12 gap-6">
          <div className="md:col-span-7 rounded-[24px] border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 sm:p-8 space-y-5 text-[#071D1A] dark:text-[#EFF8F4]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[22px] font-semibold">Statutory Trust &amp; Pharmacist Care</h2>
              <Link
                href={`${basePath}/licences`}
                className="text-[13px] font-medium hover:underline"
                style={{ color: theme.primaryColor }}
              >
                View Licences →
              </Link>
            </div>
            <p className="text-[15px] opacity-80 leading-relaxed">{theme.aboutSection.philosophy}</p>
            <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-[#D8E7DF] dark:border-[#1E3F38]">
              <Image
                src={theme.heroImageUrl || "/images/hero-apothecary.jpg"}
                alt={store.name}
                fill
                className="object-cover"
              />
            </div>
            {pic && (
              <div className="rounded-xl bg-[#F4FAF7] dark:bg-[#112924] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[12px] opacity-70">Pharmacist-in-Charge</div>
                  <div className="font-semibold text-[15px]">
                    {pic.fullName} · {pic.qualification}
                  </div>
                  <div className="text-[13px] opacity-75">
                    {pic.stateCouncil} · Reg.{" "}
                    <span className="font-mono">{pic.redactedRegistrationNo}</span>
                  </div>
                </div>
                <StatusBadge tone={pic.verificationStatus === "VERIFIED" ? "emerald" : "amber"}>
                  {pic.verificationStatus}
                </StatusBadge>
              </div>
            )}
          </div>

          <div className="md:col-span-5 rounded-[24px] border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 sm:p-8 space-y-4 text-[#071D1A] dark:text-[#EFF8F4]">
            <h2 className="text-[22px] font-semibold">Hours &amp; Location</h2>
            <p className="text-[14px] opacity-80">
              {store.addressLine1}
              {store.addressLine2 ? `, ${store.addressLine2}` : ""}
              <br />
              {store.city}, {store.state} {store.postalCode}
            </p>
            <div className="space-y-1.5 text-[13px] pt-1">
              {Object.entries(store.operatingHours).map(([day, hours]) => (
                <div key={day} className="flex justify-between py-1 border-b border-black/5 dark:border-white/5">
                  <span className="opacity-70">{DAY_NAMES[day] ?? day}</span>
                  <span className="font-medium tabular-nums">{hours}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

export function StorefrontMedicinesView({
  bundle,
  initialItems,
}: {
  bundle: PublicStorefrontBundle;
  initialItems: PublicMedicineItem[];
}) {
  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-10 sm:py-12 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-[32px] sm:text-[38px] font-semibold tracking-tight">
          Medicine Stock Discovery
        </h1>
        <p className="text-[15px] opacity-80">
          Live batch-checked availability at {bundle.store.name}. Expired batches are excluded
          automatically; Schedule H, H1 &amp; X medications require original prescription inspection
          in person.
        </p>
      </div>

      <LiveMedicineFinder
        storeSlug={bundle.store.slug}
        categories={bundle.categories}
        initialItems={initialItems}
      />
    </div>
  );
}

export function StorefrontLicencesView({ bundle }: { bundle: PublicStorefrontBundle }) {
  const { store, licences, pharmacists } = bundle;
  return (
    <div className="mx-auto max-w-[1140px] px-4 sm:px-8 py-10 sm:py-12 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-[32px] sm:text-[38px] font-semibold tracking-tight">
          Licence &amp; Certificates
        </h1>
        <p className="text-[15px] opacity-80">
          Statutory drug-sale credentials and pharmacist council registrations for{" "}
          <strong>{store.legalEntityName}</strong>.
        </p>
      </div>

      <div className="rounded-2xl border border-[#D4E4DC] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-4 flex items-start gap-3 text-[13px] text-[#071D1A] dark:text-[#EFF8F4]">
        <AlertTriangle className="h-4.5 w-4.5 text-[#0E7967] shrink-0 mt-0.5" />
        <span>{COMPLIANCE_NOTICES.en.redactionNotice}</span>
      </div>

      <section className="space-y-4">
        <h2 className="text-[22px] font-semibold">Verified Drug Licences</h2>
        <div className="grid md:grid-cols-2 gap-5">
          {licences.map((lic) => {
            const typeMeta = LICENCE_TYPES.find((t) => t.code === lic.licenceType);
            return (
              <div
                key={lic.id}
                className="rounded-[22px] border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 space-y-4 text-[#071D1A] dark:text-[#EFF8F4]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[16px]">
                      {typeMeta?.label ?? lic.licenceType}
                    </div>
                    <div className="text-[13px] opacity-75">{lic.issuingAuthority}</div>
                  </div>
                  <StatusBadge
                    tone={
                      lic.isExpired
                        ? "danger"
                        : lic.verificationStatus === "VERIFIED"
                        ? "emerald"
                        : "amber"
                    }
                  >
                    {lic.isExpired ? "Expired" : lic.verificationStatus}
                  </StatusBadge>
                </div>

                <div className="grid grid-cols-2 gap-3 text-[13px] rounded-xl bg-[#F4FAF7] dark:bg-[#112924] p-3.5">
                  <div>
                    <div className="opacity-70 text-[12px]">Redacted Licence ID</div>
                    <div className="font-mono font-semibold">{lic.redactedLicenceNumber}</div>
                  </div>
                  <div>
                    <div className="opacity-70 text-[12px]">Validity Window</div>
                    <div className="tabular-nums font-medium">
                      {lic.issuedOn} → {lic.expiresOn}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-[22px] font-semibold">Registered Pharmacists</h2>
        <div className="grid md:grid-cols-2 gap-5">
          {pharmacists.map((ph) => (
            <div
              key={ph.id}
              className="rounded-[22px] border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 space-y-3 text-[#071D1A] dark:text-[#EFF8F4]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <UserCheck className="h-5 w-5 text-[#0E7967]" />
                  <div>
                    <div className="font-semibold text-[16px]">{ph.fullName}</div>
                    <div className="text-[13px] opacity-75">{ph.qualification}</div>
                  </div>
                </div>
                <StatusBadge tone={ph.verificationStatus === "VERIFIED" ? "emerald" : "amber"}>
                  {ph.verificationStatus}
                </StatusBadge>
              </div>
              <div className="text-[13px] opacity-80 space-y-1">
                <div>Council: {ph.stateCouncil}</div>
                <div>
                  Reg. No. (Redacted):{" "}
                  <span className="font-mono font-medium">{ph.redactedRegistrationNo}</span> · Valid
                  through {ph.registrationExpiresOn}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function StorefrontAboutView({ bundle }: { bundle: PublicStorefrontBundle }) {
  const { store, theme } = bundle;
  return (
    <div className="mx-auto max-w-[1140px] px-4 sm:px-8 py-10 sm:py-12 space-y-12">
      <div className="grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <h1 className="text-[32px] sm:text-[40px] font-semibold tracking-tight leading-tight">
            {theme.aboutSection.headline}
          </h1>
          <p className="text-[16px] leading-[1.6] opacity-85">{theme.aboutSection.story}</p>
          <p className="text-[15px] leading-[1.6] opacity-75">{theme.aboutSection.philosophy}</p>
          <ul className="space-y-2 pt-2">
            {theme.aboutSection.highlights.map((h) => (
              <li key={h} className="flex items-center gap-2 text-[14px] font-medium">
                <CheckCircle2 className="h-4 w-4 text-[#0E7967] shrink-0" />
                {h}
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-6">
          <div className="rounded-[26px] border border-black/10 p-2 bg-white/70">
            <div className="relative aspect-[16/10] rounded-[20px] overflow-hidden">
              <Image
                src={theme.aboutSection.storeImageUrl || "/images/storefront-interior.jpg"}
                alt={`${store.name} interior`}
                fill
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-[22px] border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 space-y-3 text-[#071D1A] dark:text-[#EFF8F4]">
          <h2 className="text-[20px] font-semibold">Service Neighborhoods</h2>
          <div className="flex flex-wrap gap-2">
            {store.serviceAreas.map((area) => (
              <StatusBadge key={area} tone="emerald">
                {area}
              </StatusBadge>
            ))}
          </div>
        </div>

        <div className="rounded-[22px] border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 space-y-2 text-[#071D1A] dark:text-[#EFF8F4]">
          <h2 className="text-[20px] font-semibold">Weekly Operating Hours (IST)</h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[13px]">
            {Object.entries(store.operatingHours).map(([day, hours]) => (
              <div key={day} className="flex justify-between py-1 border-b border-black/5">
                <span className="opacity-70">{DAY_NAMES[day] ?? day}</span>
                <span className="font-medium tabular-nums">{hours}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StorefrontContactView({ bundle }: { bundle: PublicStorefrontBundle }) {
  const { store, theme } = bundle;
  const whatsappClean = store.whatsappPhone?.replace(/\D/g, "") ?? "";

  return (
    <div className="mx-auto max-w-[1140px] px-4 sm:px-8 py-10 sm:py-12 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-[32px] sm:text-[38px] font-semibold tracking-tight">
          Contact {store.name}
        </h1>
        <p className="text-[15px] opacity-80">{theme.contactSection.emergencyNote}</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-[22px] border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 space-y-4 text-[#071D1A] dark:text-[#EFF8F4]">
            <h2 className="text-[18px] font-semibold">Direct Pharmacy Channels</h2>

            <div className="space-y-3 text-[14px]">
              <a
                href={`tel:${store.phone}`}
                className="flex items-center gap-3 rounded-xl border border-[#D8E7DF] dark:border-[#1E3F38] p-3.5 hover:bg-[#F4FAF7] dark:hover:bg-[#112924]"
              >
                <Phone className="h-4.5 w-4.5 text-[#0E7967]" />
                <div>
                  <div className="font-medium">Tap to Call Dispensary</div>
                  <div className="text-[13px] opacity-75">{store.phone}</div>
                </div>
              </a>

              {whatsappClean && (
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-[#D8E7DF] dark:border-[#1E3F38] p-3.5 hover:bg-[#F4FAF7] dark:hover:bg-[#112924]"
                >
                  <MessageCircle className="h-4.5 w-4.5 text-[#0E7967]" />
                  <div>
                    <div className="font-medium">WhatsApp Pharmacist Desk</div>
                    <div className="text-[13px] opacity-75">{store.whatsappPhone}</div>
                  </div>
                </a>
              )}

              <a
                href={`mailto:${store.email}`}
                className="flex items-center gap-3 rounded-xl border border-[#D8E7DF] dark:border-[#1E3F38] p-3.5 hover:bg-[#F4FAF7] dark:hover:bg-[#112924]"
              >
                <Mail className="h-4.5 w-4.5 text-[#0E7967]" />
                <div>
                  <div className="font-medium">Email Desk</div>
                  <div className="text-[13px] opacity-75">{store.email}</div>
                </div>
              </a>
            </div>
          </div>

          <div className="rounded-[22px] border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 space-y-2 text-[#071D1A] dark:text-[#EFF8F4]">
            <div className="flex items-center gap-2 font-semibold">
              <MapPin className="h-4.5 w-4.5 text-[#0E7967]" />
              Store Location
            </div>
            <p className="text-[14px] opacity-80">
              {store.addressLine1}
              {store.addressLine2 ? `, ${store.addressLine2}` : ""}, {store.city}, {store.state}{" "}
              {store.postalCode}
            </p>
            <div className="text-[12px] opacity-65 pt-1">
              {theme.contactSection.mapEmbedLabel}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <ContactEnquiryForm storeSlug={store.slug} />
        </div>
      </div>
    </div>
  );
}
