import { cache } from "react";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import {
  withPlatformTransaction,
  stores,
  storeDomains,
  storeThemes,
  licences,
  pharmacists,
  categories,
  medicines,
  stockBatches,
  type WebsiteSnapshot,
} from "@aetherrx/database";
import { derivePublicAvailability, type PublicAvailabilityStatus } from "@aetherrx/inventory";
import {
  redactLicenceNumberForPublic,
  redactPharmacistRegistrationForPublic,
} from "@aetherrx/auth";

export interface PublicStorefrontBundle {
  store: {
    id: string;
    slug: string;
    name: string;
    legalEntityName: string;
    tagline: string;
    email: string;
    phone: string;
    whatsappPhone: string | null;
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    state: string;
    postalCode: string;
    timezone: string;
    operatingHours: Record<string, string>;
    serviceAreas: string[];
    verificationStatus: string;
    operationalStatus: string;
    websitePublished: boolean;
    primaryDomain: string | null;
  };
  theme: WebsiteSnapshot;
  categories: Array<{ id: string; name: string; slug: string }>;
  licences: Array<{
    id: string;
    licenceType: string;
    redactedLicenceNumber: string;
    issuingAuthority: string;
    issuedOn: string;
    expiresOn: string;
    verificationStatus: string;
    isExpired: boolean;
  }>;
  pharmacists: Array<{
    id: string;
    fullName: string;
    redactedRegistrationNo: string;
    stateCouncil: string;
    qualification: string;
    registrationExpiresOn: string;
    verificationStatus: string;
    isPharmacistInCharge: boolean;
  }>;
}

export const resolvePublicStorefrontBySlug = cache(
  async (
    slug: string,
    opts?: { allowDraftPreview?: boolean }
  ): Promise<PublicStorefrontBundle | null> => {
    const cleanSlug = slug.trim().toLowerCase();
    return withPlatformTransaction(async (db) => {
      const storeRows = await db
        .select()
        .from(stores)
        .where(eq(stores.slug, cleanSlug))
        .limit(1);

      const store = storeRows[0];
      if (!store) return null;
      if (store.operationalStatus === "SUSPENDED" && !opts?.allowDraftPreview) return null;
      if (
        (!store.websitePublished || store.verificationStatus !== "VERIFIED") &&
        !opts?.allowDraftPreview
      ) {
        return null;
      }

      const [themeRows, domainRows, licenceRows, pharmacistRows, categoryRows] = await Promise.all([
        db.select().from(storeThemes).where(eq(storeThemes.storeId, store.id)).limit(1),
        db
          .select()
          .from(storeDomains)
          .where(eq(storeDomains.storeId, store.id))
          .orderBy(asc(storeDomains.isPrimary)),
        db.select().from(licences).where(eq(licences.storeId, store.id)),
        db
          .select()
          .from(pharmacists)
          .where(and(eq(pharmacists.storeId, store.id), eq(pharmacists.showPublicly, true))),
        db
          .select({ id: categories.id, name: categories.name, slug: categories.slug })
          .from(categories)
          .where(eq(categories.storeId, store.id))
          .orderBy(asc(categories.sortOrder)),
      ]);

      const themeRow = themeRows[0];
      const snapshot = opts?.allowDraftPreview
        ? themeRow?.draftSnapshot ?? themeRow?.publishedSnapshot
        : themeRow?.publishedSnapshot ?? themeRow?.draftSnapshot;

      if (!snapshot) return null;

      const todayIso = new Date().toISOString().slice(0, 10);
      const primaryDom =
        domainRows.find((d) => d.isPrimary && d.verified)?.hostname ??
        domainRows[0]?.hostname ??
        `${store.slug}.aetherrx.in`;

      return {
        store: {
          id: store.id,
          slug: store.slug,
          name: store.name,
          legalEntityName: store.legalEntityName,
          tagline: store.tagline,
          email: store.email,
          phone: store.phone,
          whatsappPhone: store.whatsappPhone,
          addressLine1: store.addressLine1,
          addressLine2: store.addressLine2,
          city: store.city,
          state: store.state,
          postalCode: store.postalCode,
          timezone: store.timezone,
          operatingHours: store.operatingHours,
          serviceAreas: store.serviceAreas,
          verificationStatus: store.verificationStatus,
          operationalStatus: store.operationalStatus,
          websitePublished: store.websitePublished,
          primaryDomain: primaryDom,
        },
        theme: snapshot,
        categories: categoryRows,
        licences: licenceRows.map((l) => ({
          id: l.id,
          licenceType: l.licenceType,
          redactedLicenceNumber: l.publicRedactedDisplay
            ? redactLicenceNumberForPublic(l.licenceNumber)
            : l.licenceNumber,
          issuingAuthority: l.issuingAuthority,
          issuedOn: l.issuedOn,
          expiresOn: l.expiresOn,
          verificationStatus: l.verificationStatus,
          isExpired: l.expiresOn <= todayIso,
        })),
        pharmacists: pharmacistRows.map((p) => ({
          id: p.id,
          fullName: p.fullName,
          redactedRegistrationNo: redactPharmacistRegistrationForPublic(p.registrationNumber),
          stateCouncil: p.stateCouncil,
          qualification: p.qualification,
          registrationExpiresOn: p.registrationExpiresOn,
          verificationStatus: p.verificationStatus,
          isPharmacistInCharge: p.isPharmacistInCharge,
        })),
      };
    });
  }
);

export async function resolveSlugFromHostname(hostname: string): Promise<string | null> {
  const cleanHost = hostname.split(":")[0]?.toLowerCase().trim() ?? "";
  if (!cleanHost || cleanHost === "localhost" || cleanHost === "127.0.0.1" || cleanHost === "aetherrx.in" || cleanHost === "www.aetherrx.in") {
    return null;
  }

  return withPlatformTransaction(async (db) => {
    const domRows = await db
      .select({ slug: stores.slug, verified: storeDomains.verified })
      .from(storeDomains)
      .innerJoin(stores, eq(storeDomains.storeId, stores.id))
      .where(eq(storeDomains.hostname, cleanHost))
      .limit(1);

    if (domRows[0] && domRows[0].verified) {
      return domRows[0].slug;
    }

    // Support local wildcard testing e.g. arogya-care.localhost
    if (cleanHost.endsWith(".localhost") || cleanHost.endsWith(".aetherrx.in")) {
      const sub = cleanHost.split(".")[0];
      if (sub && sub !== "www") {
        const s = await db
          .select({ slug: stores.slug })
          .from(stores)
          .where(eq(stores.slug, sub))
          .limit(1);
        return s[0]?.slug ?? null;
      }
    }
    return null;
  });
}

export interface PublicMedicineItem {
  id: string;
  name: string;
  genericName: string | null;
  brandManufacturer: string;
  categoryName: string | null;
  form: string;
  strength: string;
  packSize: string;
  scheduleClass: string;
  prescriptionRequired: boolean;
  mrpPaise: number;
  sellingPricePaise: number;
  description: string | null;
  availability: PublicAvailabilityStatus;
}

export async function queryPublicStoreMedicines(params: {
  storeId: string;
  query?: string;
  categorySlug?: string;
  form?: string;
  rxOnly?: boolean;
  page?: number;
  limit?: number;
}): Promise<{ items: PublicMedicineItem[]; total: number; page: number; totalPages: number }> {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(48, Math.max(1, params.limit ?? 12));
  const offset = (page - 1) * limit;

  return withPlatformTransaction(async (db) => {
    const q = params.query?.trim() ?? "";

    const baseConditions = [
      eq(medicines.storeId, params.storeId),
      eq(medicines.visibility, "PUBLISHED"),
      isNull(medicines.deletedAt),
    ];

    if (params.form && params.form !== "ALL") {
      baseConditions.push(eq(medicines.form, params.form));
    }
    if (params.rxOnly) {
      baseConditions.push(eq(medicines.prescriptionRequired, true));
    }
    if (params.categorySlug && params.categorySlug !== "ALL") {
      const catRow = await db
        .select({ id: categories.id })
        .from(categories)
        .where(
          and(eq(categories.storeId, params.storeId), eq(categories.slug, params.categorySlug))
        )
        .limit(1);
      if (catRow[0]) {
        baseConditions.push(eq(medicines.categoryId, catRow[0].id));
      } else {
        return { items: [], total: 0, page, totalPages: 1 };
      }
    }

    if (q.length > 0) {
      baseConditions.push(
        sql`(
          ${medicines.name} ILIKE ${`%${q}%`}
          OR coalesce(${medicines.genericName}, '') ILIKE ${`%${q}%`}
          OR ${medicines.brandManufacturer} ILIKE ${`%${q}%`}
          OR ${medicines.strength} ILIKE ${`%${q}%`}
          OR similarity(${medicines.name}, ${q}) > 0.22
          OR similarity(coalesce(${medicines.genericName}, ''), ${q}) > 0.22
        )`
      );
    }

    const whereExpr = and(...baseConditions);

    const [countRows, medRows, catRows] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(medicines)
        .where(whereExpr),
      db
        .select({
          id: medicines.id,
          name: medicines.name,
          genericName: medicines.genericName,
          brandManufacturer: medicines.brandManufacturer,
          categoryId: medicines.categoryId,
          form: medicines.form,
          strength: medicines.strength,
          packSize: medicines.packSize,
          scheduleClass: medicines.scheduleClass,
          prescriptionRequired: medicines.prescriptionRequired,
          mrpPaise: medicines.mrpPaise,
          sellingPricePaise: medicines.sellingPricePaise,
          reorderThreshold: medicines.reorderThreshold,
          description: medicines.description,
        })
        .from(medicines)
        .where(whereExpr)
        .orderBy(
          q.length > 0
            ? sql`GREATEST(similarity(${medicines.name}, ${q}), similarity(coalesce(${medicines.genericName}, ''), ${q})) DESC`
            : asc(medicines.name)
        )
        .limit(limit)
        .offset(offset),
      db
        .select({ id: categories.id, name: categories.name })
        .from(categories)
        .where(eq(categories.storeId, params.storeId)),
    ]);

    const total = countRows[0]?.count ?? 0;
    const catNameMap = new Map(catRows.map((c) => [c.id, c.name]));

    const medIds = medRows.map((m) => m.id);
    const batchRows =
      medIds.length > 0
        ? await db
            .select({
              id: stockBatches.id,
              medicineId: stockBatches.medicineId,
              batchNumber: stockBatches.batchNumber,
              expiryDate: stockBatches.expiryDate,
              quantityOnHand: stockBatches.quantityOnHand,
              quantityReserved: stockBatches.quantityReserved,
              isDisposed: stockBatches.isDisposed,
            })
            .from(stockBatches)
            .where(
              and(
                eq(stockBatches.storeId, params.storeId),
                sql`${stockBatches.medicineId} IN (${sql.join(
                  medIds.map((id) => sql`${id}::uuid`),
                  sql`, `
                )})`
              )
            )
        : [];

    const batchesByMed = new Map<string, typeof batchRows>();
    for (const b of batchRows) {
      const arr = batchesByMed.get(b.medicineId) ?? [];
      arr.push(b);
      batchesByMed.set(b.medicineId, arr);
    }

    const items: PublicMedicineItem[] = medRows.map((m) => ({
      id: m.id,
      name: m.name,
      genericName: m.genericName,
      brandManufacturer: m.brandManufacturer,
      categoryName: m.categoryId ? catNameMap.get(m.categoryId) ?? null : null,
      form: m.form,
      strength: m.strength,
      packSize: m.packSize,
      scheduleClass: m.scheduleClass,
      prescriptionRequired: m.prescriptionRequired,
      mrpPaise: m.mrpPaise,
      sellingPricePaise: m.sellingPricePaise,
      description: m.description,
      // Explicitly derives availability label ONLY — never leaks internal stock counts or purchase prices!
      availability: derivePublicAvailability(
        batchesByMed.get(m.id) ?? [],
        m.reorderThreshold
      ),
    }));

    return {
      items,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  });
}
