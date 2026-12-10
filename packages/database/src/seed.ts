import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { STOREFRONT_THEME_PRESETS } from "@aetherrx/config";
import { computeAuditEventHash } from "@aetherrx/observability";
import { withPlatformTransaction, closeDb } from "./client";
import {
  users,
  mfaFactors,
  stores,
  storeDomains,
  storeMemberships,
  licences,
  pharmacists,
  verificationReviews,
  categories,
  medicines,
  suppliers,
  stockBatches,
  stockMovements,
  inventoryAlertRules,
  storeThemes,
  websiteVersions,
  enquiries,
  reservations,
  notifications,
  subscriptions,
  invoices,
  auditEvents,
  securityEvents,
  supportTickets,
  platformSettings,
  backupSnapshots,
  type WebsiteSnapshot,
} from "./schema";

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

function addDaysIso(daysOffset: number): string {
  const d = new Date(Date.now() + daysOffset * 86_400_000);
  return d.toISOString().slice(0, 10);
}

// Deterministic Base32 TOTP test secret for Super Admin seed: JBSWY3DPEHPK3PXP
export const SEED_SUPER_ADMIN_TOTP_SECRET = "JBSWY3DPEHPK3PXP";

export async function seedDatabase(): Promise<void> {
  await withPlatformTransaction(async (db) => {
    const existingStore = await db
      .select({ id: stores.id })
      .from(stores)
      .where(eq(stores.slug, "arogya-care"))
      .limit(1);

    if (existingStore.length > 0) {
      console.log("[seed] AetherRx demo tenants already seeded; skipping.");
      return;
    }

    const now = new Date();
    const defaultPass = hashPasswordScrypt("AetherRx#2026");

    // 1. Platform Users
    const [superAdmin, ownerArogya, pharmacistArogya, staffArogya, ownerPrana, ownerNavjeevan] =
      await db
        .insert(users)
        .values([
          {
            email: "superadmin@aetherrx.in",
            name: "Dr. Kavita Rao",
            phone: "+91-98450-00001",
            passwordHash: defaultPass,
            platformRole: "SUPER_ADMIN",
            emailVerifiedAt: now,
            mfaEnabled: true,
            preferredLocale: "en",
          },
          {
            email: "owner@arogyacare.in",
            name: "Vikramaditya Menon",
            phone: "+91-98801-44210",
            passwordHash: defaultPass,
            platformRole: "USER",
            emailVerifiedAt: now,
            mfaEnabled: false,
            preferredLocale: "en",
          },
          {
            email: "pharmacist@arogyacare.in",
            name: "Meenakshi Iyer, B.Pharm",
            phone: "+91-98801-44211",
            passwordHash: defaultPass,
            platformRole: "USER",
            emailVerifiedAt: now,
            mfaEnabled: false,
            preferredLocale: "en",
          },
          {
            email: "staff@arogyacare.in",
            name: "Rohan Deshmukh",
            phone: "+91-98801-44212",
            passwordHash: defaultPass,
            platformRole: "USER",
            emailVerifiedAt: now,
            mfaEnabled: false,
            preferredLocale: "hi",
          },
          {
            email: "owner@pranaapothecary.in",
            name: "Ananya Kapoor",
            phone: "+91-98204-77120",
            passwordHash: defaultPass,
            platformRole: "USER",
            emailVerifiedAt: now,
            mfaEnabled: false,
            preferredLocale: "en",
          },
          {
            email: "owner@navjeevanmeds.in",
            name: "Harshvardhan Sharma",
            phone: "+91-94140-88390",
            passwordHash: defaultPass,
            platformRole: "USER",
            emailVerifiedAt: now,
            mfaEnabled: false,
            preferredLocale: "hi",
          },
        ])
        .returning();

    // Super Admin MFA factor (AES-256-GCM or plain dev envelope with prefix)
    await db.insert(mfaFactors).values({
      userId: superAdmin!.id,
      type: "TOTP",
      secretCiphertext: `plain:${SEED_SUPER_ADMIN_TOTP_SECRET}`,
      verifiedAt: now,
    });

    // 2. Stores
    const [arogyaStore, pranaStore, navjeevanStore] = await db
      .insert(stores)
      .values([
        {
          slug: "arogya-care",
          name: "Arogya Care Dispensary",
          legalEntityName: "Arogya Clinical Care Ventures LLP",
          tagline: "Clinical accuracy & neighborhood pharmacy care in Indiranagar since 2014",
          gstin: "29AABCA4812F1Z9",
          email: "care@arogyacare.in",
          phone: "+91-80-4128-9900",
          whatsappPhone: "+919880144210",
          addressLine1: "418, 100 Feet Road, HAL 2nd Stage",
          addressLine2: "Near CMH Park, Indiranagar",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560038",
          timezone: "Asia/Kolkata",
          latitude: "12.9784",
          longitude: "77.6408",
          operatingHours: {
            mon: "08:00 - 22:30",
            tue: "08:00 - 22:30",
            wed: "08:00 - 22:30",
            thu: "08:00 - 22:30",
            fri: "08:00 - 22:30",
            sat: "08:00 - 22:30",
            sun: "09:00 - 21:00",
          },
          serviceAreas: ["Indiranagar", "Domlur", "Ulsoor", "Koramangala", "Jeevan Bhima Nagar"],
          verificationStatus: "VERIFIED",
          operationalStatus: "ACTIVE",
          websitePublished: true,
          verifiedAt: now,
          publishedAt: now,
        },
        {
          slug: "prana-apothecary",
          name: "Prana Botanical & Clinical",
          legalEntityName: "Prana Therapeutics Pvt. Ltd.",
          tagline: "Modern compounding, chronic care & pediatric formulations in Bandra West",
          gstin: "27AAECP7811M1Z2",
          email: "hello@pranaapothecary.in",
          phone: "+91-22-2640-7711",
          whatsappPhone: "+919820477120",
          addressLine1: "14, Pali Hill Road, Zig Zag Junction",
          addressLine2: "Bandra West",
          city: "Mumbai",
          state: "Maharashtra",
          postalCode: "400050",
          timezone: "Asia/Kolkata",
          latitude: "19.0607",
          longitude: "72.8295",
          operatingHours: {
            mon: "08:30 - 22:00",
            tue: "08:30 - 22:00",
            wed: "08:30 - 22:00",
            thu: "08:30 - 22:00",
            fri: "08:30 - 22:00",
            sat: "09:00 - 22:00",
            sun: "10:00 - 18:00",
          },
          serviceAreas: ["Bandra West", "Pali Hill", "Khar West", "Santacruz West"],
          verificationStatus: "VERIFIED",
          operationalStatus: "ACTIVE",
          websitePublished: true,
          verifiedAt: now,
          publishedAt: now,
        },
        {
          slug: "navjeevan-medicals",
          name: "Navjeevan Medicals",
          legalEntityName: "Navjeevan Chemist & Druggist",
          tagline: "Serving Jaipur families with verified authentic medicines",
          gstin: "08AADFN2209K1Z1",
          email: "contact@navjeevanmeds.in",
          phone: "+91-141-237-4455",
          whatsappPhone: "+919414088390",
          addressLine1: "Shop 19, Panch Batti Crossing, MI Road",
          addressLine2: "Pink City",
          city: "Jaipur",
          state: "Rajasthan",
          postalCode: "302001",
          timezone: "Asia/Kolkata",
          latitude: "26.9154",
          longitude: "75.8147",
          operatingHours: {
            mon: "08:00 - 22:00",
            tue: "08:00 - 22:00",
            wed: "08:00 - 22:00",
            thu: "08:00 - 22:00",
            fri: "08:00 - 22:00",
            sat: "08:00 - 22:00",
            sun: "Closed",
          },
          serviceAreas: ["MI Road", "C-Scheme", "Bapu Nagar"],
          verificationStatus: "UNDER_REVIEW",
          operationalStatus: "ACTIVE",
          websitePublished: false,
        },
      ])
      .returning();

    // 3. Store Domains
    await db.insert(storeDomains).values([
      {
        storeId: arogyaStore!.id,
        hostname: "arogya-care.aetherrx.in",
        type: "SUBDOMAIN",
        verified: true,
        verificationTxtToken: "aetherrx-verify=arogya-sub-01",
        isPrimary: false,
      },
      {
        storeId: arogyaStore!.id,
        hostname: "www.arogyacare.in",
        type: "CUSTOM",
        verified: true,
        verificationTxtToken: "aetherrx-verify=arogya-custom-98a2",
        isPrimary: true,
      },
      {
        storeId: pranaStore!.id,
        hostname: "prana-apothecary.aetherrx.in",
        type: "SUBDOMAIN",
        verified: true,
        verificationTxtToken: "aetherrx-verify=prana-sub-01",
        isPrimary: true,
      },
      {
        storeId: navjeevanStore!.id,
        hostname: "navjeevan-medicals.aetherrx.in",
        type: "SUBDOMAIN",
        verified: true,
        verificationTxtToken: "aetherrx-verify=navjeevan-sub-01",
        isPrimary: true,
      },
    ]);

    // 4. Memberships
    await db.insert(storeMemberships).values([
      { storeId: arogyaStore!.id, userId: ownerArogya!.id, role: "STORE_OWNER", status: "ACTIVE" },
      { storeId: arogyaStore!.id, userId: pharmacistArogya!.id, role: "PHARMACIST", status: "ACTIVE", invitedByUserId: ownerArogya!.id },
      { storeId: arogyaStore!.id, userId: staffArogya!.id, role: "INVENTORY_STAFF", status: "ACTIVE", invitedByUserId: ownerArogya!.id },
      { storeId: pranaStore!.id, userId: ownerPrana!.id, role: "STORE_OWNER", status: "ACTIVE" },
      { storeId: navjeevanStore!.id, userId: ownerNavjeevan!.id, role: "STORE_OWNER", status: "ACTIVE" },
    ]);

    // 5. Licences & Pharmacists
    await db.insert(licences).values([
      {
        storeId: arogyaStore!.id,
        licenceType: "FORM_20",
        licenceNumber: "KA-BNG-20-2024-084921",
        issuingAuthority: "Karnataka Drugs Control Department",
        issuedOn: "2024-03-15",
        expiresOn: "2029-03-14",
        documentStorageKey: "seed/arogya-form20.pdf",
        documentOriginalName: "arogya-form20-retail.pdf",
        documentMimeType: "application/pdf",
        documentSha256: crypto.createHash("sha256").update("arogya-form20").digest("hex"),
        verificationStatus: "VERIFIED",
        publicRedactedDisplay: true,
        reviewerNotes: "Verified against Karnataka State Drug Portal.",
        verifiedByUserId: superAdmin!.id,
        verifiedAt: now,
      },
      {
        storeId: arogyaStore!.id,
        licenceType: "FORM_21",
        licenceNumber: "KA-BNG-21-2024-084922",
        issuingAuthority: "Karnataka Drugs Control Department",
        issuedOn: "2024-03-15",
        expiresOn: "2029-03-14",
        documentStorageKey: "seed/arogya-form21.pdf",
        documentOriginalName: "arogya-form21-schedule-c.pdf",
        documentMimeType: "application/pdf",
        documentSha256: crypto.createHash("sha256").update("arogya-form21").digest("hex"),
        verificationStatus: "VERIFIED",
        publicRedactedDisplay: true,
        reviewerNotes: "Cold-chain refrigerator log verified.",
        verifiedByUserId: superAdmin!.id,
        verifiedAt: now,
      },
      {
        storeId: pranaStore!.id,
        licenceType: "FORM_20",
        licenceNumber: "MH-MZ2-20-2023-411902",
        issuingAuthority: "FDA Maharashtra",
        issuedOn: "2023-08-01",
        expiresOn: "2028-07-31",
        documentStorageKey: "seed/prana-form20.pdf",
        documentOriginalName: "prana-fda-form20.pdf",
        documentMimeType: "application/pdf",
        documentSha256: crypto.createHash("sha256").update("prana-form20").digest("hex"),
        verificationStatus: "VERIFIED",
        publicRedactedDisplay: true,
        verifiedByUserId: superAdmin!.id,
        verifiedAt: now,
      },
      {
        storeId: navjeevanStore!.id,
        licenceType: "FORM_20",
        licenceNumber: "RJ-JPR-20-2025-110293",
        issuingAuthority: "Rajasthan Drug Control Organization",
        issuedOn: "2025-01-10",
        expiresOn: "2030-01-09",
        documentStorageKey: "seed/navjeevan-form20.pdf",
        documentOriginalName: "navjeevan-form20-scan.pdf",
        documentMimeType: "application/pdf",
        documentSha256: crypto.createHash("sha256").update("navjeevan-form20").digest("hex"),
        verificationStatus: "PENDING",
        publicRedactedDisplay: true,
      },
    ]);

    await db.insert(pharmacists).values([
      {
        storeId: arogyaStore!.id,
        fullName: "Meenakshi Iyer",
        registrationNumber: "KSPC-58421",
        stateCouncil: "Karnataka State Pharmacy Council",
        qualification: "B.Pharm, Clinical Dispensing Cert.",
        registrationExpiresOn: "2028-12-31",
        isPharmacistInCharge: true,
        verificationStatus: "VERIFIED",
        showPublicly: true,
      },
      {
        storeId: pranaStore!.id,
        fullName: "Dr. Siddharth Kulkarni",
        registrationNumber: "MSPC-92341",
        stateCouncil: "Maharashtra State Pharmacy Council",
        qualification: "Pharm.D",
        registrationExpiresOn: "2029-06-30",
        isPharmacistInCharge: true,
        verificationStatus: "VERIFIED",
        showPublicly: true,
      },
      {
        storeId: navjeevanStore!.id,
        fullName: "Rameshwar Purohit",
        registrationNumber: "RSPC-34912",
        stateCouncil: "Rajasthan Pharmacy Council",
        qualification: "D.Pharm",
        registrationExpiresOn: "2027-09-30",
        isPharmacistInCharge: true,
        verificationStatus: "PENDING",
        showPublicly: true,
      },
    ]);

    await db.insert(verificationReviews).values([
      {
        storeId: arogyaStore!.id,
        reviewerUserId: superAdmin!.id,
        decision: "APPROVED",
        notes: "Form 20, Form 21, and KSPC Pharmacist-in-Charge credentials verified.",
        checklist: {
          licenceValidityChecked: true,
          pharmacistRegistrationVerified: true,
          premisesAddressMatched: true,
          publicRedactionVerified: true,
        },
      },
      {
        storeId: pranaStore!.id,
        reviewerUserId: superAdmin!.id,
        decision: "APPROVED",
        notes: "FDA Maharashtra licence & Pharm.D registration confirmed.",
        checklist: {
          licenceValidityChecked: true,
          pharmacistRegistrationVerified: true,
          premisesAddressMatched: true,
          publicRedactionVerified: true,
        },
      },
    ]);

    // 6. Categories, Suppliers & Catalog for Store 1 (Arogya Care)
    const arogyaCats = await db
      .insert(categories)
      .values([
        { storeId: arogyaStore!.id, name: "Cardiology & Lipid Care", slug: "cardiology", sortOrder: 1 },
        { storeId: arogyaStore!.id, name: "Diabetes & Endocrine", slug: "diabetes", sortOrder: 2 },
        { storeId: arogyaStore!.id, name: "Respiratory & Asthma", slug: "respiratory", sortOrder: 3 },
        { storeId: arogyaStore!.id, name: "Antibiotics & Acute Care", slug: "antibiotics", sortOrder: 4 },
        { storeId: arogyaStore!.id, name: "Digestive & Hydration", slug: "digestive", sortOrder: 5 },
        { storeId: arogyaStore!.id, name: "Vitamins & Preventive", slug: "vitamins", sortOrder: 6 },
      ])
      .returning();

    const [supMedipoint, supApex] = await db
      .insert(suppliers)
      .values([
        {
          storeId: arogyaStore!.id,
          name: "Medipoint Pharma Distributors",
          gstin: "29AABCM5512D1Z4",
          drugLicenceNo: "KA-BNG-20B-19921",
          contactName: "Suresh Hegde",
          phone: "+91-98451-22300",
          email: "orders@medipointblr.in",
          leadTimeDays: 1,
        },
        {
          storeId: arogyaStore!.id,
          name: "Apex Ethical Formulations",
          gstin: "29AAACA8820P1Z8",
          drugLicenceNo: "KA-BNG-21B-78110",
          contactName: "Priya Nair",
          phone: "+91-99002-77410",
          email: "supply@apexethical.in",
          leadTimeDays: 2,
        },
      ])
      .returning();

    const catBySlug = Object.fromEntries(arogyaCats.map((c) => [c.slug, c.id]));

    const arogyaMedSeed = [
      {
        sku: "ARG-MET-500",
        barcode: "8901148250011",
        name: "Glycomet-SR 500",
        genericName: "Metformin Hydrochloride Sustained Release",
        brandManufacturer: "USV Private Limited",
        categorySlug: "diabetes",
        form: "Tablet",
        strength: "500 mg",
        packSize: "Strip of 20 tablets",
        hsnCode: "30049099",
        scheduleClass: "SCHEDULE_H",
        prescriptionRequired: true,
        mrpPaise: 4850,
        sellingPricePaise: 4400,
        purchasePricePaise: 3250,
        reorderThreshold: 40,
        description: "Sustained-release Metformin formulation for glycemic control.",
        batches: [
          { batchNumber: "GM2409A", expiryDate: addDaysIso(22), qty: 35, reserved: 2, rack: "B2-04" },
          { batchNumber: "GM2501B", expiryDate: addDaysIso(240), qty: 160, reserved: 0, rack: "B2-04" },
        ],
      },
      {
        sku: "ARG-ATO-20",
        barcode: "8901148250028",
        name: "Atorva 20",
        genericName: "Atorvastatin Calcium",
        brandManufacturer: "Zydus Cadila",
        categorySlug: "cardiology",
        form: "Tablet",
        strength: "20 mg",
        packSize: "Strip of 15 tablets",
        hsnCode: "30049099",
        scheduleClass: "SCHEDULE_H",
        prescriptionRequired: true,
        mrpPaise: 21800,
        sellingPricePaise: 19600,
        purchasePricePaise: 14200,
        reorderThreshold: 30,
        description: "HMG-CoA reductase inhibitor for dyslipidemia management.",
        batches: [
          { batchNumber: "AT2411C", expiryDate: addDaysIso(54), qty: 48, reserved: 0, rack: "A1-02" },
          { batchNumber: "AT2503A", expiryDate: addDaysIso(310), qty: 112, reserved: 0, rack: "A1-02" },
        ],
      },
      {
        sku: "ARG-TEL-40",
        barcode: "8901148250035",
        name: "Telma 40",
        genericName: "Telmisartan",
        brandManufacturer: "Glenmark Pharmaceuticals",
        categorySlug: "cardiology",
        form: "Tablet",
        strength: "40 mg",
        packSize: "Strip of 30 tablets",
        hsnCode: "30049099",
        scheduleClass: "SCHEDULE_H",
        prescriptionRequired: true,
        mrpPaise: 36800,
        sellingPricePaise: 33200,
        purchasePricePaise: 24500,
        reorderThreshold: 25,
        description: "Angiotensin II receptor antagonist for hypertension.",
        batches: [
          { batchNumber: "TL2408X", expiryDate: addDaysIso(5), qty: 14, reserved: 0, rack: "A1-05" },
          { batchNumber: "TL2502M", expiryDate: addDaysIso(280), qty: 90, reserved: 0, rack: "A1-05" },
        ],
      },
      {
        sku: "ARG-AZI-500",
        barcode: "8901148250042",
        name: "Azithral 500",
        genericName: "Azithromycin Dihydrate",
        brandManufacturer: "Alembic Pharmaceuticals",
        categorySlug: "antibiotics",
        form: "Tablet",
        strength: "500 mg",
        packSize: "Strip of 5 tablets",
        hsnCode: "30042019",
        scheduleClass: "SCHEDULE_H1",
        prescriptionRequired: true,
        mrpPaise: 13150,
        sellingPricePaise: 12400,
        purchasePricePaise: 9100,
        reorderThreshold: 30,
        description: "Schedule H1 macrolide antibiotic; requires valid original prescription.",
        batches: [
          { batchNumber: "AZ2501K", expiryDate: addDaysIso(195), qty: 18, reserved: 0, rack: "C4-01" },
        ],
      },
      {
        sku: "ARG-AUG-625",
        barcode: "8901148250059",
        name: "Augmentin 625 Duo",
        genericName: "Amoxicillin 500 mg + Clavulanic Acid 125 mg",
        brandManufacturer: "GlaxoSmithKline",
        categorySlug: "antibiotics",
        form: "Tablet",
        strength: "625 mg",
        packSize: "Strip of 10 tablets",
        hsnCode: "30041020",
        scheduleClass: "SCHEDULE_H1",
        prescriptionRequired: true,
        mrpPaise: 22300,
        sellingPricePaise: 20500,
        purchasePricePaise: 15800,
        reorderThreshold: 25,
        description: "Broad-spectrum beta-lactamase inhibitor combination.",
        batches: [
          { batchNumber: "AG2406Z", expiryDate: addDaysIso(-12), qty: 6, reserved: 0, rack: "QUARANTINE" },
          { batchNumber: "AG2504D", expiryDate: addDaysIso(260), qty: 75, reserved: 3, rack: "C4-02" },
        ],
      },
      {
        sku: "ARG-BUD-200",
        barcode: "8901148250066",
        name: "Budecort 200 Inhaler",
        genericName: "Budesonide",
        brandManufacturer: "Cipla Limited",
        categorySlug: "respiratory",
        form: "Inhaler",
        strength: "200 mcg/actuation",
        packSize: "1 Pressurized Canister (200 MD)",
        hsnCode: "30043200",
        scheduleClass: "SCHEDULE_H",
        prescriptionRequired: true,
        mrpPaise: 38900,
        sellingPricePaise: 35800,
        purchasePricePaise: 27400,
        reorderThreshold: 12,
        description: "Inhaled corticosteroid for maintenance asthma therapy.",
        batches: [
          { batchNumber: "BC2501P", expiryDate: addDaysIso(80), qty: 9, reserved: 0, rack: "D1-01" },
        ],
      },
      {
        sku: "ARG-MON-LC",
        barcode: "8901148250073",
        name: "Montair LC",
        genericName: "Montelukast 10 mg + Levocetirizine 5 mg",
        brandManufacturer: "Cipla Limited",
        categorySlug: "respiratory",
        form: "Tablet",
        strength: "10 mg / 5 mg",
        packSize: "Strip of 15 tablets",
        hsnCode: "30049099",
        scheduleClass: "SCHEDULE_H",
        prescriptionRequired: true,
        mrpPaise: 31200,
        sellingPricePaise: 28200,
        purchasePricePaise: 19900,
        reorderThreshold: 30,
        description: "Allergic rhinitis and broncho-spasm management.",
        batches: [
          { batchNumber: "ML2502T", expiryDate: addDaysIso(320), qty: 140, reserved: 0, rack: "D1-04" },
        ],
      },
      {
        sku: "ARG-PAN-D",
        barcode: "8901148250080",
        name: "Pan-D Capsule PR",
        genericName: "Pantoprazole 40 mg + Domperidone 30 mg SR",
        brandManufacturer: "Alkem Laboratories",
        categorySlug: "digestive",
        form: "Capsule",
        strength: "40 mg / 30 mg",
        packSize: "Strip of 15 capsules",
        hsnCode: "30049099",
        scheduleClass: "SCHEDULE_H",
        prescriptionRequired: true,
        mrpPaise: 19900,
        sellingPricePaise: 17800,
        purchasePricePaise: 12600,
        reorderThreshold: 40,
        description: "Prolonged-release gastroprotective capsule.",
        batches: [
          { batchNumber: "PD2410N", expiryDate: addDaysIso(27), qty: 42, reserved: 0, rack: "E2-01" },
          { batchNumber: "PD2505Q", expiryDate: addDaysIso(410), qty: 210, reserved: 0, rack: "E2-01" },
        ],
      },
      {
        sku: "ARG-ORS-WHO",
        barcode: "8901148250097",
        name: "Electral WHO ORS Powder",
        genericName: "Oral Rehydration Salts IP",
        brandManufacturer: "FDC Limited",
        categorySlug: "digestive",
        form: "Powder",
        strength: "21.8 g Sachet",
        packSize: "1 Sachet (1 Litre prep)",
        hsnCode: "30049099",
        scheduleClass: "OTC",
        prescriptionRequired: false,
        mrpPaise: 2250,
        sellingPricePaise: 2200,
        purchasePricePaise: 1580,
        reorderThreshold: 80,
        description: "WHO-formula balanced electrolyte rehydration sachet.",
        batches: [
          { batchNumber: "EL2504W", expiryDate: addDaysIso(420), qty: 320, reserved: 0, rack: "E1-08" },
        ],
      },
      {
        sku: "ARG-DOLO-650",
        barcode: "8901148250103",
        name: "Dolo 650",
        genericName: "Paracetamol IP",
        brandManufacturer: "Micro Labs Limited",
        categorySlug: "digestive",
        form: "Tablet",
        strength: "650 mg",
        packSize: "Strip of 15 tablets",
        hsnCode: "30049099",
        scheduleClass: "OTC",
        prescriptionRequired: false,
        mrpPaise: 3360,
        sellingPricePaise: 3100,
        purchasePricePaise: 2250,
        reorderThreshold: 60,
        description: "Analgesic and antipyretic tablet.",
        batches: [
          { batchNumber: "DL2506A", expiryDate: addDaysIso(520), qty: 285, reserved: 0, rack: "F1-01" },
        ],
      },
      {
        sku: "ARG-VITD-60K",
        barcode: "8901148250110",
        name: "Uprise-D3 60K",
        genericName: "Cholecalciferol (Vitamin D3)",
        brandManufacturer: "Alkem Laboratories",
        categorySlug: "vitamins",
        form: "Capsule",
        strength: "60000 IU",
        packSize: "Strip of 8 softgel capsules",
        hsnCode: "30045039",
        scheduleClass: "OTC",
        prescriptionRequired: false,
        mrpPaise: 28800,
        sellingPricePaise: 25900,
        purchasePricePaise: 17500,
        reorderThreshold: 20,
        description: "Weekly vitamin D3 supplementation softgel.",
        batches: [
          { batchNumber: "UD2501V", expiryDate: addDaysIso(290), qty: 68, reserved: 0, rack: "V1-03" },
        ],
      },
      {
        sku: "ARG-INS-GLAR",
        barcode: "8901148250127",
        name: "Lantus SoloSTAR Pen",
        genericName: "Insulin Glargine",
        brandManufacturer: "Sanofi India",
        categorySlug: "diabetes",
        form: "Injection",
        strength: "100 IU/mL",
        packSize: "1 Pre-filled Pen (3 mL)",
        hsnCode: "30043110",
        scheduleClass: "SCHEDULE_H",
        prescriptionRequired: true,
        mrpPaise: 62500,
        sellingPricePaise: 58900,
        purchasePricePaise: 46800,
        reorderThreshold: 10,
        description: "Cold-chain long-acting basal insulin analog (2°C–8°C stored).",
        batches: [
          { batchNumber: "LN2503C", expiryDate: addDaysIso(160), qty: 0, reserved: 0, rack: "COLD-A" },
        ],
      },
    ];

    const insertedMeds: Record<string, string> = {};
    for (const item of arogyaMedSeed) {
      const [med] = await db
        .insert(medicines)
        .values({
          storeId: arogyaStore!.id,
          categoryId: catBySlug[item.categorySlug] ?? null,
          sku: item.sku,
          barcode: item.barcode,
          name: item.name,
          genericName: item.genericName,
          brandManufacturer: item.brandManufacturer,
          form: item.form,
          strength: item.strength,
          packSize: item.packSize,
          hsnCode: item.hsnCode,
          scheduleClass: item.scheduleClass,
          prescriptionRequired: item.prescriptionRequired,
          mrpPaise: item.mrpPaise,
          sellingPricePaise: item.sellingPricePaise,
          purchasePricePaise: item.purchasePricePaise,
          reorderThreshold: item.reorderThreshold,
          description: item.description,
          visibility: "PUBLISHED",
          hidePublicStockCount: true,
        })
        .returning();

      insertedMeds[item.sku] = med!.id;

      for (const b of item.batches) {
        const [batch] = await db
          .insert(stockBatches)
          .values({
            storeId: arogyaStore!.id,
            medicineId: med!.id,
            supplierId: supMedipoint!.id,
            batchNumber: b.batchNumber,
            expiryDate: b.expiryDate,
            quantityOnHand: b.qty,
            quantityReserved: b.reserved,
            purchasePricePaise: item.purchasePricePaise,
            mrpPaise: item.mrpPaise,
            rackLocation: b.rack,
          })
          .returning();

        await db.insert(stockMovements).values({
          storeId: arogyaStore!.id,
          medicineId: med!.id,
          batchId: batch!.id,
          actorUserId: ownerArogya!.id,
          movementType: "OPENING",
          quantityDelta: b.qty,
          balanceAfter: b.qty,
          unitCostPaise: item.purchasePricePaise,
          reasonCode: "INITIAL_OPENING_STOCK",
          notes: `Seeded opening balance for batch ${b.batchNumber}`,
          idempotencyKey: `seed-${arogyaStore!.id}-${item.sku}-${b.batchNumber}`,
        });
      }
    }

    // Store 2 (Prana Apothecary) independent catalog for cross-tenant isolation testing
    const [pranaCat] = await db
      .insert(categories)
      .values({ storeId: pranaStore!.id, name: "Dermatology & Clinical Care", slug: "dermatology", sortOrder: 1 })
      .returning();

    const [supMumbai] = await db
      .insert(suppliers)
      .values({
        storeId: pranaStore!.id,
        name: "Konkan Pharma Logistics",
        phone: "+91-22-4019-2211",
        leadTimeDays: 1,
      })
      .returning();

    const [pranaMed] = await db
      .insert(medicines)
      .values({
        storeId: pranaStore!.id,
        categoryId: pranaCat!.id,
        sku: "PRN-CLN-100",
        barcode: "8909991100221",
        name: "Tretinoin Microsphere Gel 0.04%",
        genericName: "Tretinoin",
        brandManufacturer: "Janssen India",
        form: "Gel",
        strength: "0.04% w/w",
        packSize: "Tube of 20 g",
        scheduleClass: "SCHEDULE_H",
        prescriptionRequired: true,
        mrpPaise: 49500,
        sellingPricePaise: 46500,
        purchasePricePaise: 34000,
        reorderThreshold: 15,
        description: "Microsphere retinoid formulation for dermatological regimens.",
        visibility: "PUBLISHED",
      })
      .returning();

    const [pranaBatch] = await db
      .insert(stockBatches)
      .values({
        storeId: pranaStore!.id,
        medicineId: pranaMed!.id,
        supplierId: supMumbai!.id,
        batchNumber: "PRN2501",
        expiryDate: addDaysIso(270),
        quantityOnHand: 36,
        quantityReserved: 0,
        purchasePricePaise: 34000,
        mrpPaise: 49500,
        rackLocation: "S1-02",
      })
      .returning();

    await db.insert(stockMovements).values({
      storeId: pranaStore!.id,
      medicineId: pranaMed!.id,
      batchId: pranaBatch!.id,
      actorUserId: ownerPrana!.id,
      movementType: "OPENING",
      quantityDelta: 36,
      balanceAfter: 36,
      unitCostPaise: 34000,
      reasonCode: "INITIAL_OPENING_STOCK",
      idempotencyKey: `seed-${pranaStore!.id}-PRN-CLN-100`,
    });

    // Alert rules
    await db.insert(inventoryAlertRules).values([
      { storeId: arogyaStore!.id, lowStockDefaultThreshold: 20, expiryWarningDays: [90, 60, 30, 7] },
      { storeId: pranaStore!.id, lowStockDefaultThreshold: 15, expiryWarningDays: [90, 60, 30, 7] },
      { storeId: navjeevanStore!.id, lowStockDefaultThreshold: 20, expiryWarningDays: [90, 60, 30, 7] },
    ]);

    // 7. Website Themes & Published Snapshots
    const arogyaSnapshot: WebsiteSnapshot = {
      themePresetId: STOREFRONT_THEME_PRESETS[0]!.id,
      primaryColor: STOREFRONT_THEME_PRESETS[0]!.primaryColor,
      secondaryColor: STOREFRONT_THEME_PRESETS[0]!.secondaryColor,
      accentColor: STOREFRONT_THEME_PRESETS[0]!.accentColor,
      surfaceColor: STOREFRONT_THEME_PRESETS[0]!.surfaceColor,
      inkColor: STOREFRONT_THEME_PRESETS[0]!.inkColor,
      typographyPreset: "geist-editorial",
      logoUrl: null,
      faviconUrl: null,
      heroLayout: "split-stage",
      heroHeadline: "Clinical precision, Indiranagar’s neighborhood dispensary.",
      heroSubheadline:
        "Check live medicine availability, verify Karnataka drug licences, and place advisory pickup holds inspected by our registered pharmacists.",
      heroImageUrl: "/images/hero-apothecary.jpg",
      announcementBar: {
        enabled: true,
        text: "Monsoon Respiratory & Cold-Chain Storage Fully Operational · Open until 10:30 PM",
        tone: "citrus",
      },
      featuredCategories: ["Cardiology & Lipid Care", "Diabetes & Endocrine", "Respiratory & Asthma", "Vitamins & Preventive"],
      aboutSection: {
        headline: "Built on clinical transparency and cold-chain discipline.",
        story:
          "Founded in 2014 on 100 Feet Road, Arogya Care Dispensary pairs temperature-monitored storage with direct pharmacist counselling. Every batch displayed on our digital stock finder reflects real-time FEFO dispensary records.",
        philosophy:
          "We never substitute brands without prescriber confirmation and verify every Schedule H and H1 prescription at pickup.",
        storeImageUrl: "/images/storefront-interior.jpg",
        highlights: [
          "2°C–8°C digital cold-chain monitoring",
          "Full-time B.Pharm Registered Pharmacist on duty",
          "Redacted Karnataka Form 20 & 21 licences publicly verifiable",
        ],
      },
      contactSection: {
        showMapEmbed: true,
        mapEmbedLabel: "418, 100 Feet Road, Indiranagar, Bengaluru 560038",
        emergencyNote: "For urgent post-discharge prescriptions after 10:30 PM, call our duty pharmacist desk.",
      },
      sectionOrder: ["hero", "categories", "trust", "about", "hours"],
      hiddenSections: [],
      socialLinks: {
        website: "https://www.arogyacare.in",
      },
      footerLinks: [
        { label: "Medicine Stock", href: "/medicines" },
        { label: "Licences", href: "/licences" },
        { label: "About Us", href: "/about" },
        { label: "Contact", href: "/contact" },
      ],
      seo: {
        title: "Arogya Care Dispensary — Verified Medicine Stock in Indiranagar, Bengaluru",
        description: "Search live medicine availability, view verified Karnataka Drug Licences, and reserve prescriptions for in-store pharmacist verification.",
        ogImageUrl: "/images/hero-apothecary.jpg",
      },
    };

    const pranaSnapshot: WebsiteSnapshot = {
      ...arogyaSnapshot,
      themePresetId: STOREFRONT_THEME_PRESETS[1]!.id,
      primaryColor: STOREFRONT_THEME_PRESETS[1]!.primaryColor,
      secondaryColor: STOREFRONT_THEME_PRESETS[1]!.secondaryColor,
      accentColor: STOREFRONT_THEME_PRESETS[1]!.accentColor,
      surfaceColor: STOREFRONT_THEME_PRESETS[1]!.surfaceColor,
      inkColor: STOREFRONT_THEME_PRESETS[1]!.inkColor,
      typographyPreset: "modern-apothecary",
      heroHeadline: "Bandra’s clinical apothecary for chronic & dermatological care.",
      heroSubheadline: "Verify availability before visiting Pali Hill. Verified FDA Maharashtra licensed pharmacy.",
      heroImageUrl: "/images/botanical-lab.jpg",
      announcementBar: {
        enabled: true,
        text: "Pharm.D Consultation Desk Open 9:00 AM – 8:00 PM Daily",
        tone: "emerald",
      },
      featuredCategories: ["Dermatology & Clinical Care"],
      seo: {
        title: "Prana Botanical & Clinical — Bandra West, Mumbai",
        description: "Independent verified pharmacy storefront powered by AetherRx.",
        ogImageUrl: "/images/botanical-lab.jpg",
      },
    };

    const navjeevanSnapshot: WebsiteSnapshot = {
      ...arogyaSnapshot,
      heroHeadline: "Navjeevan Medicals — MI Road Jaipur",
      heroSubheadline: "Pending verification review before public launch.",
    };

    await db.insert(storeThemes).values([
      {
        storeId: arogyaStore!.id,
        draftSnapshot: arogyaSnapshot,
        publishedSnapshot: arogyaSnapshot,
        publishedVersionNumber: 1,
      },
      {
        storeId: pranaStore!.id,
        draftSnapshot: pranaSnapshot,
        publishedSnapshot: pranaSnapshot,
        publishedVersionNumber: 1,
      },
      {
        storeId: navjeevanStore!.id,
        draftSnapshot: navjeevanSnapshot,
        publishedSnapshot: null,
        publishedVersionNumber: 0,
      },
    ]);

    await db.insert(websiteVersions).values([
      {
        storeId: arogyaStore!.id,
        versionNumber: 1,
        snapshot: arogyaSnapshot,
        publishedByUserId: ownerArogya!.id,
        note: "Initial verified storefront publication",
      },
      {
        storeId: pranaStore!.id,
        versionNumber: 1,
        snapshot: pranaSnapshot,
        publishedByUserId: ownerPrana!.id,
        note: "Initial verified storefront publication",
      },
    ]);

    // 8. Enquiries, Reservations & Notifications
    await db.insert(enquiries).values([
      {
        storeId: arogyaStore!.id,
        medicineId: insertedMeds["ARG-INS-GLAR"]!,
        customerName: "Siddharth Verma",
        customerPhone: "+91-99012-34561",
        customerEmail: "siddharth.v@example.in",
        subject: "Cold-chain availability for Lantus SoloSTAR Pen",
        message: "Checking when the next cold-chain consignment arrives for 2 pens with valid prescription.",
        status: "NEW",
      },
      {
        storeId: arogyaStore!.id,
        medicineId: insertedMeds["ARG-TEL-40"]!,
        customerName: "Lakshmi Narayanan",
        customerPhone: "+91-98455-12004",
        subject: "Monthly chronic refill inquiry",
        message: "Do you have 2 strips of Telma 40 from the fresh 2027 expiry batch?",
        status: "IN_PROGRESS",
      },
    ]);

    const holdExpires = new Date(Date.now() + 12 * 3600 * 1000);
    await db.insert(reservations).values([
      {
        storeId: arogyaStore!.id,
        medicineId: insertedMeds["ARG-MET-500"]!,
        referenceCode: "RES-ARG-1042",
        customerName: "Arjun Kulkarni",
        customerPhone: "+91-97400-55112",
        requestedQuantity: 2,
        hasPrescriptionDeclared: true,
        status: "PENDING_VERIFICATION",
        notes: "Will bring Dr. Sharma's prescription at 7:30 PM.",
        expiresAt: holdExpires,
      },
      {
        storeId: arogyaStore!.id,
        medicineId: insertedMeds["ARG-AUG-625"]!,
        referenceCode: "RES-ARG-1043",
        customerName: "Neha Bhatia",
        customerPhone: "+91-98860-21908",
        requestedQuantity: 3,
        hasPrescriptionDeclared: true,
        pharmacistVerifiedAt: now,
        pharmacistUserId: pharmacistArogya!.id,
        status: "READY_FOR_PICKUP",
        notes: "Schedule H1 register entry prepared; original Rx verified.",
        expiresAt: holdExpires,
      },
    ]);

    await db.insert(notifications).values([
      {
        storeId: arogyaStore!.id,
        category: "EXPIRY_ALERT",
        title: "Batch TL2408X expires in 5 days",
        body: "Telma 40 batch TL2408X (14 strips) enters critical 7-day FEFO disposal window.",
        dedupeKey: `seed-exp-tl2408x-${arogyaStore!.id}`,
      },
      {
        storeId: arogyaStore!.id,
        category: "LOW_STOCK",
        title: "Out of Stock: Lantus SoloSTAR Pen",
        body: "Available units reached 0 against reorder threshold 10.",
        dedupeKey: `seed-low-lantus-${arogyaStore!.id}`,
      },
    ]);

    // 9. Subscriptions & Invoices
    const periodEnd = new Date(Date.now() + 26 * 86_400_000);
    const [sub1, sub2, sub3] = await db
      .insert(subscriptions)
      .values([
        {
          storeId: arogyaStore!.id,
          planCode: "GROWTH",
          billingCycle: "MONTHLY",
          status: "ACTIVE",
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
        {
          storeId: pranaStore!.id,
          planCode: "ENTERPRISE",
          billingCycle: "ANNUAL",
          status: "ACTIVE",
          currentPeriodStart: now,
          currentPeriodEnd: new Date(Date.now() + 340 * 86_400_000),
        },
        {
          storeId: navjeevanStore!.id,
          planCode: "ESSENTIAL",
          billingCycle: "MONTHLY",
          status: "TRIALING",
          trialEndsAt: new Date(Date.now() + 14 * 86_400_000),
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
      ])
      .returning();

    await db.insert(invoices).values([
      {
        storeId: arogyaStore!.id,
        subscriptionId: sub1!.id,
        invoiceNumber: "INV-2026-00104",
        amountPaise: 299900,
        gstPaise: 53982,
        totalPaise: 353882,
        status: "PAID",
        idempotencyKey: "inv-seed-arogya-2026-12",
        paidAt: now,
        dueDate: now,
      },
      {
        storeId: pranaStore!.id,
        subscriptionId: sub2!.id,
        invoiceNumber: "INV-2026-00089",
        amountPaise: 6499000,
        gstPaise: 1169820,
        totalPaise: 7668820,
        status: "PAID",
        idempotencyKey: "inv-seed-prana-2026-annual",
        paidAt: now,
        dueDate: now,
      },
    ]);

    // 10. Support Tickets, Platform Settings, Backups & Tamper-Evident Audit Chain
    await db.insert(supportTickets).values([
      {
        storeId: navjeevanStore!.id,
        createdByUserId: ownerNavjeevan!.id,
        assignedToUserId: superAdmin!.id,
        ticketNumber: "SUP-2026-041",
        subject: "Expedite Form 20 verification for MI Road store",
        category: "VERIFICATION",
        priority: "HIGH",
        status: "IN_PROGRESS",
        messages: [
          {
            id: crypto.randomUUID(),
            authorName: "Harshvardhan Sharma",
            role: "STORE_OWNER",
            body: "Uploaded our Rajasthan Form 20 renewal PDF. Please review so we can publish our storefront.",
            createdAt: now.toISOString(),
          },
        ],
      },
    ]);

    await db.insert(platformSettings).values([
      {
        key: "global_config",
        value: {
          platformNotice: "Schedule H1 & X electronic dispensing remains locked pending regulatory phase-2 approval.",
          allowNewRegistrations: true,
          requireSuperAdminMfa: true,
          defaultLocale: "en",
          maintenanceMode: false,
        },
        updatedByUserId: superAdmin!.id,
      },
    ]);

    await db.insert(backupSnapshots).values([
      {
        label: "daily-encrypted-pg18-verified",
        storagePath: "backups/aetherrx_20261210_verified.sql.gz.enc",
        sha256: crypto.createHash("sha256").update("verified-backup-manifest").digest("hex"),
        sizeBytes: 1843200,
        verifiedRestoreAt: now,
      },
    ]);

    const t1 = new Date(Date.now() - 120_000);
    const t2 = new Date(Date.now() - 60_000);
    const h1 = computeAuditEventHash({
      prevHash: "GENESIS",
      storeId: arogyaStore!.id,
      actorUserId: superAdmin!.id,
      action: "STORE_VERIFIED",
      entityType: "store",
      entityId: arogyaStore!.id,
      payload: { slug: "arogya-care", decision: "APPROVED" },
      occurredAtIso: t1.toISOString(),
    });
    const h2 = computeAuditEventHash({
      prevHash: h1,
      storeId: arogyaStore!.id,
      actorUserId: ownerArogya!.id,
      action: "WEBSITE_PUBLISHED",
      entityType: "website_version",
      entityId: "1",
      payload: { versionNumber: 1 },
      occurredAtIso: t2.toISOString(),
    });

    await db.insert(auditEvents).values([
      {
        storeId: arogyaStore!.id,
        actorUserId: superAdmin!.id,
        actorRole: "SUPER_ADMIN",
        action: "STORE_VERIFIED",
        entityType: "store",
        entityId: arogyaStore!.id,
        payload: { slug: "arogya-care", decision: "APPROVED" },
        prevHash: "GENESIS",
        eventHash: h1,
        createdAt: t1,
      },
      {
        storeId: arogyaStore!.id,
        actorUserId: ownerArogya!.id,
        actorRole: "STORE_OWNER",
        action: "WEBSITE_PUBLISHED",
        entityType: "website_version",
        entityId: "1",
        payload: { versionNumber: 1 },
        prevHash: h1,
        eventHash: h2,
        createdAt: t2,
      },
    ]);

    await db.insert(securityEvents).values([
      {
        storeId: arogyaStore!.id,
        userId: superAdmin!.id,
        severity: "INFO",
        eventType: "MFA_ENROLLED",
        summary: "Super Admin hardware/TOTP MFA factor verified on account setup.",
        ipAddress: "127.0.0.1",
      },
    ]);

    console.log("[seed] Seeded AetherRx platform data cleanly (3 stores, batches, FEFO alerts, themes, governance).");
  });
}

if (process.argv[1] && process.argv[1].endsWith("seed.ts")) {
  seedDatabase()
    .then(async () => {
      await closeDb();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("[seed] failed:", err);
      await closeDb();
      process.exit(1);
    });
}
