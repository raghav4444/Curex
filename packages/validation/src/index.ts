import { z } from "zod";

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid 6-digit hex color");

export function computeRelativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const lumA = computeRelativeLuminance(hexA);
  const lumB = computeRelativeLuminance(hexB);
  const bright = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

// ----------------------------------------------------------------------------
// Auth & Account Schemas
// ----------------------------------------------------------------------------
export const loginSchema = z.object({
  email: z.string().trim().email("Valid email required").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  totpCode: z.string().trim().regex(/^\d{6}$/, "6-digit MFA code required").optional(),
});

export const registerOwnerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(8).max(20),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .regex(/[A-Z]/, "Must contain an uppercase letter")
    .regex(/[0-9]/, "Must contain a number"),
  storeName: z.string().trim().min(2).max(120),
  legalEntityName: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{2,40}[a-z0-9]$/, "Slug must be 4-42 lowercase alphanumeric/hyphen chars"),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().regex(/^\d{6}$/, "Enter valid 6-digit Indian PIN code"),
  addressLine1: z.string().trim().min(5).max(200),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const passwordResetConfirmSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(10),
});

// ----------------------------------------------------------------------------
// Medicine & Batch Schemas
// ----------------------------------------------------------------------------
export const scheduleClassEnum = z.enum([
  "OTC",
  "SCHEDULE_G",
  "SCHEDULE_H",
  "SCHEDULE_H1",
  "SCHEDULE_X",
]);

export const visibilityEnum = z.enum(["PUBLISHED", "HIDDEN", "ARCHIVED"]);

export const createMedicineSchema = z
  .object({
    sku: z.string().trim().min(2).max(48),
    barcode: z.string().trim().max(48).optional().nullable(),
    name: z.string().trim().min(2, "Medicine name is required").max(160),
    genericName: z.string().trim().max(200).optional().nullable(),
    brandManufacturer: z.string().trim().min(2).max(140),
    categoryId: z.string().uuid().optional().nullable(),
    form: z.string().trim().min(2).max(60),
    strength: z.string().trim().min(1).max(60),
    packSize: z.string().trim().min(1).max(80),
    hsnCode: z.string().trim().max(20).optional().nullable(),
    gstRatePercent: z.number().int().min(0).max(28).default(12),
    scheduleClass: scheduleClassEnum.default("OTC"),
    prescriptionRequired: z.boolean().default(false),
    mrpPaise: z.number().int().positive("MRP must be greater than 0"),
    sellingPricePaise: z.number().int().positive("Selling price must be greater than 0"),
    purchasePricePaise: z.number().int().nonnegative(),
    reorderThreshold: z.number().int().nonnegative().default(20),
    description: z.string().trim().max(2000).optional().nullable(),
    imageUrl: z.string().trim().max(500).optional().nullable(),
    visibility: visibilityEnum.default("PUBLISHED"),
    hidePublicStockCount: z.boolean().default(true),
    initialBatch: z
      .object({
        batchNumber: z.string().trim().min(1).max(60),
        expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD expiry date"),
        quantityOnHand: z.number().int().nonnegative(),
        purchasePricePaise: z.number().int().nonnegative(),
        mrpPaise: z.number().int().positive(),
        rackLocation: z.string().trim().max(40).optional().nullable(),
        supplierId: z.string().uuid().optional().nullable(),
      })
      .optional(),
  })
  .refine((d) => d.sellingPricePaise <= d.mrpPaise, {
    message: "Selling price cannot legally exceed MRP",
    path: ["sellingPricePaise"],
  });

export const updateMedicineSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    genericName: z.string().trim().max(200).optional().nullable(),
    brandManufacturer: z.string().trim().min(2).max(140).optional(),
    categoryId: z.string().uuid().optional().nullable(),
    form: z.string().trim().min(2).max(60).optional(),
    strength: z.string().trim().min(1).max(60).optional(),
    packSize: z.string().trim().min(1).max(80).optional(),
    scheduleClass: scheduleClassEnum.optional(),
    prescriptionRequired: z.boolean().optional(),
    mrpPaise: z.number().int().positive().optional(),
    sellingPricePaise: z.number().int().positive().optional(),
    purchasePricePaise: z.number().int().nonnegative().optional(),
    reorderThreshold: z.number().int().nonnegative().optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    visibility: visibilityEnum.optional(),
    hidePublicStockCount: z.boolean().optional(),
    restore: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.mrpPaise === undefined ||
      d.sellingPricePaise === undefined ||
      d.sellingPricePaise <= d.mrpPaise,
    {
      message: "Selling price cannot exceed MRP",
      path: ["sellingPricePaise"],
    }
  );

export const stockAdjustmentSchema = z.object({
  medicineId: z.string().uuid(),
  batchId: z.string().uuid().optional(),
  newBatch: z
    .object({
      batchNumber: z.string().trim().min(1).max(60),
      expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      mrpPaise: z.number().int().positive(),
      purchasePricePaise: z.number().int().nonnegative(),
      rackLocation: z.string().trim().max(40).optional().nullable(),
      supplierId: z.string().uuid().optional().nullable(),
    })
    .optional(),
  movementType: z.enum([
    "PURCHASE_RECEIPT",
    "ADJUSTMENT_ADD",
    "ADJUSTMENT_SUB",
    "DAMAGED",
    "RETURN_SUPPLIER",
    "RETURN_CUSTOMER",
    "EXPIRED_DISPOSAL",
  ]),
  quantity: z.number().int().positive("Quantity must be at least 1"),
  unitCostPaise: z.number().int().nonnegative().optional(),
  reasonCode: z.string().trim().min(2).max(80),
  notes: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

// ----------------------------------------------------------------------------
// Website Studio Schemas
// ----------------------------------------------------------------------------
export const websiteSnapshotSchema = z
  .object({
    themePresetId: z.string().min(1),
    primaryColor: hexColorSchema,
    secondaryColor: hexColorSchema,
    accentColor: hexColorSchema,
    surfaceColor: hexColorSchema,
    inkColor: hexColorSchema,
    typographyPreset: z.enum(["geist-editorial", "clinical-sans", "modern-apothecary"]),
    logoUrl: z.string().max(500).nullable(),
    faviconUrl: z.string().max(500).nullable(),
    heroLayout: z.enum(["split-stage", "editorial-banner"]),
    heroHeadline: z.string().trim().min(5).max(140),
    heroSubheadline: z.string().trim().min(10).max(320),
    heroImageUrl: z.string().trim().min(1).max(500),
    announcementBar: z.object({
      enabled: z.boolean(),
      text: z.string().trim().max(220),
      tone: z.enum(["emerald", "citrus", "forest"]),
    }),
    featuredCategories: z.array(z.string().trim().min(1)).max(8),
    aboutSection: z.object({
      headline: z.string().trim().min(4).max(160),
      story: z.string().trim().min(10).max(2000),
      philosophy: z.string().trim().min(5).max(1000),
      storeImageUrl: z.string().trim().min(1).max(500),
      highlights: z.array(z.string().trim().min(2)).max(6),
    }),
    contactSection: z.object({
      showMapEmbed: z.boolean(),
      mapEmbedLabel: z.string().trim().max(240),
      emergencyNote: z.string().trim().max(300),
    }),
    sectionOrder: z.array(z.enum(["hero", "categories", "trust", "about", "hours"])).min(3),
    hiddenSections: z.array(z.string()),
    socialLinks: z.object({
      instagram: z.string().max(300).optional(),
      facebook: z.string().max(300).optional(),
      website: z.string().max(300).optional(),
    }),
    footerLinks: z.array(z.object({ label: z.string().min(1), href: z.string().min(1) })).max(8),
    seo: z.object({
      title: z.string().trim().min(5).max(120),
      description: z.string().trim().min(10).max(260),
      ogImageUrl: z.string().trim().min(1).max(500),
    }),
  })
  .refine(
    (s) => computeContrastRatio(s.inkColor, s.surfaceColor) >= 4.5,
    {
      message: "Text ink color against background surface must satisfy WCAG AA (>= 4.5:1 contrast ratio)",
      path: ["inkColor"],
    }
  );

// ----------------------------------------------------------------------------
// Storefront Customer Activity Schemas
// ----------------------------------------------------------------------------
export const createEnquirySchema = z.object({
  storeSlug: z.string().trim().min(2).max(60),
  medicineId: z.string().uuid().optional().nullable(),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().regex(/^[+\d\s-]{8,20}$/, "Valid phone number required"),
  customerEmail: z.string().trim().email().optional().or(z.literal("")),
  subject: z.string().trim().min(3).max(180),
  message: z.string().trim().min(10).max(1500),
  websiteHp: z.string().max(0).optional(), // Spam honeypot must remain empty
});

export const createReservationSchema = z.object({
  storeSlug: z.string().trim().min(2).max(60),
  medicineId: z.string().uuid(),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().regex(/^[+\d\s-]{8,20}$/, "Valid phone number required"),
  requestedQuantity: z.number().int().min(1).max(10),
  hasPrescriptionDeclared: z.boolean(),
  notes: z.string().trim().max(400).optional(),
});

// ----------------------------------------------------------------------------
// Licences, Pharmacists & Governance Schemas
// ----------------------------------------------------------------------------
export const licenceUploadMetadataSchema = z.object({
  licenceType: z.enum(["FORM_20", "FORM_21", "FORM_20B", "FORM_21B", "FORM_20F"]),
  licenceNumber: z.string().trim().min(5).max(60),
  issuingAuthority: z.string().trim().min(3).max(140),
  issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  publicRedactedDisplay: z.boolean().default(true),
});

export const pharmacistCreateSchema = z.object({
  fullName: z.string().trim().min(3).max(120),
  registrationNumber: z.string().trim().min(4).max(60),
  stateCouncil: z.string().trim().min(3).max(120),
  qualification: z.string().trim().min(2).max(100),
  registrationExpiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isPharmacistInCharge: z.boolean().default(true),
  showPublicly: z.boolean().default(true),
});

export const superAdminVerifyStoreSchema = z.object({
  decision: z.enum(["APPROVED", "CORRECTIONS_REQUIRED", "REJECTED"]),
  notes: z.string().trim().min(5).max(1000),
  checklist: z.record(z.string(), z.boolean()).default({}),
  verifyLicenceIds: z.array(z.string().uuid()).default([]),
  verifyPharmacistIds: z.array(z.string().uuid()).default([]),
});

export const storeSettingsUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().min(4).max(200).optional(),
  phone: z.string().trim().min(8).max(20).optional(),
  whatsappPhone: z.string().trim().min(8).max(20).optional().nullable(),
  email: z.string().trim().email().optional(),
  addressLine1: z.string().trim().min(5).max(200).optional(),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().min(2).max(80).optional(),
  postalCode: z.string().trim().regex(/^\d{6}$/).optional(),
  operatingHours: z.record(z.string(), z.string()).optional(),
  serviceAreas: z.array(z.string().trim().min(1)).max(20).optional(),
  customDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, "Enter valid custom hostname like www.mystore.in")
    .optional(),
});
