import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  date,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// ============================================================================
// 1. IDENTITY & SECURITY
// ============================================================================

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    passwordHash: text("password_hash").notNull(),
    platformRole: text("platform_role").notNull().default("USER"), // SUPER_ADMIN | USER
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    mfaEnabled: boolean("mfa_enabled").notNull().default(false),
    preferredLocale: text("preferred_locale").notNull().default("en"),
    isActive: boolean("is_active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    csrfSecret: text("csrf_secret").notNull(),
    activeStoreId: uuid("active_store_id"),
    mfaVerifiedAt: timestamp("mfa_verified_at", { withTimezone: true }),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_idx").on(t.tokenHash),
    index("sessions_user_idx").on(t.userId),
  ]
);

export const mfaFactors = pgTable(
  "mfa_factors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("TOTP"), // TOTP
    secretCiphertext: text("secret_ciphertext").notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("mfa_factors_user_idx").on(t.userId)]
);

export const passkeyCredentials = pgTable(
  "passkey_credentials",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    credentialId: text("credential_id").notNull(),
    publicKey: text("public_key").notNull(),
    label: text("label").notNull(),
    counter: integer("counter").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("passkey_cred_idx").on(t.credentialId)]
);

export const authTokens = pgTable(
  "auth_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(), // EMAIL_VERIFY | PASSWORD_RESET
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("auth_tokens_hash_idx").on(t.tokenHash)]
);

export const loginHistories = pgTable(
  "login_histories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    emailAttempted: text("email_attempted").notNull(),
    success: boolean("success").notNull(),
    suspicious: boolean("suspicious").notNull().default(false),
    reason: text("reason"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("login_histories_user_idx").on(t.userId, t.createdAt)]
);

// ============================================================================
// 2. TENANCY & STORES
// ============================================================================

export const stores = pgTable(
  "stores",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    legalEntityName: text("legal_entity_name").notNull(),
    tagline: text("tagline").notNull().default("Trusted neighborhood pharmacy & verified stock discovery"),
    gstin: text("gstin"),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    whatsappPhone: text("whatsapp_phone"),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2"),
    city: text("city").notNull(),
    state: text("state").notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull().default("IN"),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    latitude: text("latitude"),
    longitude: text("longitude"),
    operatingHours: jsonb("operating_hours").$type<Record<string, string>>().notNull(),
    serviceAreas: jsonb("service_areas").$type<string[]>().notNull().default([]),
    verificationStatus: text("verification_status").notNull().default("PENDING_VERIFICATION"),
    // PENDING_VERIFICATION | UNDER_REVIEW | VERIFIED | CORRECTIONS_REQUIRED | SUSPENDED
    operationalStatus: text("operational_status").notNull().default("ACTIVE"), // ACTIVE | SUSPENDED
    websitePublished: boolean("website_published").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    suspendedReason: text("suspended_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("stores_slug_idx").on(t.slug)]
);

export const storeDomains = pgTable(
  "store_domains",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    hostname: text("hostname").notNull(),
    type: text("type").notNull().default("SUBDOMAIN"), // SUBDOMAIN | CUSTOM
    verified: boolean("verified").notNull().default(false),
    verificationTxtToken: text("verification_txt_token").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("store_domains_host_idx").on(t.hostname),
    index("store_domains_store_idx").on(t.storeId),
  ]
);

export const storeMemberships = pgTable(
  "store_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // STORE_OWNER | STORE_MANAGER | PHARMACIST | INVENTORY_STAFF
    status: text("status").notNull().default("ACTIVE"), // ACTIVE | INVITED | DISABLED
    invitedByUserId: uuid("invited_by_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("store_memberships_unique_idx").on(t.storeId, t.userId),
    index("store_memberships_user_idx").on(t.userId),
  ]
);

// ============================================================================
// 3. VERIFICATION, LICENCES & PHARMACISTS
// ============================================================================

export const licences = pgTable(
  "licences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    licenceType: text("licence_type").notNull(), // FORM_20 | FORM_21 | FORM_20B | FORM_21B | FORM_20F
    licenceNumber: text("licence_number").notNull(),
    issuingAuthority: text("issuing_authority").notNull(),
    issuedOn: date("issued_on").notNull(),
    expiresOn: date("expires_on").notNull(),
    documentStorageKey: text("document_storage_key").notNull(),
    documentOriginalName: text("document_original_name").notNull(),
    documentMimeType: text("document_mime_type").notNull(),
    documentSha256: text("document_sha256").notNull(),
    verificationStatus: text("verification_status").notNull().default("PENDING"), // PENDING | VERIFIED | REJECTED | EXPIRED
    publicRedactedDisplay: boolean("public_redacted_display").notNull().default(true),
    reviewerNotes: text("reviewer_notes"),
    verifiedByUserId: uuid("verified_by_user_id").references(() => users.id, { onDelete: "set null" }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("licences_store_idx").on(t.storeId)]
);

export const pharmacists = pgTable(
  "pharmacists",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    registrationNumber: text("registration_number").notNull(),
    stateCouncil: text("state_council").notNull(),
    qualification: text("qualification").notNull(),
    registrationExpiresOn: date("registration_expires_on").notNull(),
    certificateStorageKey: text("certificate_storage_key"),
    isPharmacistInCharge: boolean("is_pharmacist_in_charge").notNull().default(true),
    verificationStatus: text("verification_status").notNull().default("PENDING"), // PENDING | VERIFIED | REJECTED
    showPublicly: boolean("show_publicly").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("pharmacists_store_idx").on(t.storeId)]
);

export const verificationReviews = pgTable(
  "verification_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    reviewerUserId: uuid("reviewer_user_id")
      .notNull()
      .references(() => users.id),
    decision: text("decision").notNull(), // APPROVED | CORRECTIONS_REQUIRED | REJECTED | SUSPENDED | RESTORED
    notes: text("notes").notNull(),
    checklist: jsonb("checklist").$type<Record<string, boolean>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("verification_reviews_store_idx").on(t.storeId)]
);

// ============================================================================
// 4. CATALOG & MEDICINES
// ============================================================================

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("categories_store_slug_idx").on(t.storeId, t.slug)]
);

export const medicines = pgTable(
  "medicines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    sku: text("sku").notNull(),
    barcode: text("barcode"),
    name: text("name").notNull(),
    genericName: text("generic_name"),
    brandManufacturer: text("brand_manufacturer").notNull(),
    form: text("form").notNull(), // Tablet | Capsule | Syrup | Injection | Cream | Inhaler | Drops | Device
    strength: text("strength").notNull(),
    packSize: text("pack_size").notNull(),
    hsnCode: text("hsn_code"),
    gstRatePercent: integer("gst_rate_percent").notNull().default(12),
    scheduleClass: text("schedule_class").notNull().default("OTC"), // OTC | SCHEDULE_G | SCHEDULE_H | SCHEDULE_H1 | SCHEDULE_X
    prescriptionRequired: boolean("prescription_required").notNull().default(false),
    mrpPaise: integer("mrp_paise").notNull(),
    sellingPricePaise: integer("selling_price_paise").notNull(),
    purchasePricePaise: integer("purchase_price_paise").notNull(), // PRIVATE ADMIN ONLY
    reorderThreshold: integer("reorder_threshold").notNull().default(20),
    description: text("description"),
    imageUrl: text("image_url"),
    visibility: text("visibility").notNull().default("PUBLISHED"), // PUBLISHED | HIDDEN | ARCHIVED
    hidePublicStockCount: boolean("hide_public_stock_count").notNull().default(true),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("medicines_store_sku_idx").on(t.storeId, t.sku),
    index("medicines_store_visibility_idx").on(t.storeId, t.visibility),
    index("medicines_store_name_idx").on(t.storeId, t.name),
  ]
);

// ============================================================================
// 5. BATCH-LEVEL INVENTORY, FEFO & IMPORTS
// ============================================================================

export const suppliers = pgTable(
  "suppliers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    gstin: text("gstin"),
    drugLicenceNo: text("drug_licence_no"),
    contactName: text("contact_name"),
    phone: text("phone").notNull(),
    email: text("email"),
    leadTimeDays: integer("lead_time_days").notNull().default(2),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("suppliers_store_idx").on(t.storeId)]
);

export const stockBatches = pgTable(
  "stock_batches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    medicineId: uuid("medicine_id")
      .notNull()
      .references(() => medicines.id, { onDelete: "cascade" }),
    supplierId: uuid("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
    batchNumber: text("batch_number").notNull(),
    expiryDate: date("expiry_date").notNull(),
    quantityOnHand: integer("quantity_on_hand").notNull().default(0),
    quantityReserved: integer("quantity_reserved").notNull().default(0),
    purchasePricePaise: integer("purchase_price_paise").notNull(),
    mrpPaise: integer("mrp_paise").notNull(),
    rackLocation: text("rack_location"),
    isDisposed: boolean("is_disposed").notNull().default(false),
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("stock_batches_unique_idx").on(t.storeId, t.medicineId, t.batchNumber),
    index("stock_batches_fefo_idx").on(t.storeId, t.medicineId, t.expiryDate),
  ]
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    medicineId: uuid("medicine_id")
      .notNull()
      .references(() => medicines.id, { onDelete: "cascade" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => stockBatches.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    movementType: text("movement_type").notNull(),
    // OPENING | PURCHASE_RECEIPT | ADJUSTMENT_ADD | ADJUSTMENT_SUB | DAMAGED | RETURN_SUPPLIER | RETURN_CUSTOMER | EXPIRED_DISPOSAL | RESERVATION_HOLD | RESERVATION_RELEASE
    quantityDelta: integer("quantity_delta").notNull(),
    balanceAfter: integer("balance_after").notNull(),
    unitCostPaise: integer("unit_cost_paise").notNull(),
    reasonCode: text("reason_code").notNull(),
    notes: text("notes"),
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("stock_movements_idemp_idx").on(t.storeId, t.idempotencyKey),
    index("stock_movements_store_created_idx").on(t.storeId, t.createdAt),
  ]
);

export const inventoryAlertRules = pgTable("inventory_alert_rules", {
  storeId: uuid("store_id")
    .primaryKey()
    .references(() => stores.id, { onDelete: "cascade" }),
  lowStockDefaultThreshold: integer("low_stock_default_threshold").notNull().default(20),
  expiryWarningDays: jsonb("expiry_warning_days").$type<number[]>().notNull().default([90, 60, 30, 7]),
  slowMovingDays: integer("slow_moving_days").notNull().default(45),
  emailAlertsEnabled: boolean("email_alerts_enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const cycleCounts = pgTable(
  "cycle_counts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    status: text("status").notNull().default("IN_PROGRESS"), // IN_PROGRESS | RECONCILED
    items: jsonb("items")
      .$type<
        Array<{
          batchId: string;
          medicineName: string;
          batchNumber: string;
          expectedQty: number;
          countedQty: number;
          variance: number;
        }>
      >()
      .notNull(),
    reconciledAt: timestamp("reconciled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("cycle_counts_store_idx").on(t.storeId)]
);

export const importJobs = pgTable(
  "import_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    fileName: text("file_name").notNull(),
    status: text("status").notNull().default("VALIDATED"), // VALIDATED | QUEUED | PROCESSING | COMPLETED | FAILED
    idempotencyKey: text("idempotency_key").notNull(),
    totalRows: integer("total_rows").notNull().default(0),
    validRows: integer("valid_rows").notNull().default(0),
    errorRows: integer("error_rows").notNull().default(0),
    duplicateRows: integer("duplicate_rows").notNull().default(0),
    columnMapping: jsonb("column_mapping").$type<Record<string, string>>().notNull(),
    errorsPreview: jsonb("errors_preview")
      .$type<Array<{ rowNumber: number; field: string; message: string }>>()
      .notNull()
      .default([]),
    rawRowsJson: jsonb("raw_rows_json").$type<Array<Record<string, unknown>>>().notNull().default([]),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("import_jobs_idemp_idx").on(t.storeId, t.idempotencyKey),
    index("import_jobs_store_idx").on(t.storeId),
  ]
);

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    poNumber: text("po_number").notNull(),
    status: text("status").notNull().default("DRAFT"), // DRAFT | ORDERED | RECEIVED | CANCELLED
    expectedDate: date("expected_date"),
    totalCostPaise: integer("total_cost_paise").notNull().default(0),
    notes: text("notes"),
    receivedAt: timestamp("received_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("purchase_orders_number_idx").on(t.storeId, t.poNumber)]
);

export const purchaseOrderItems = pgTable(
  "purchase_order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    purchaseOrderId: uuid("purchase_order_id")
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: "cascade" }),
    medicineId: uuid("medicine_id")
      .notNull()
      .references(() => medicines.id),
    quantityOrdered: integer("quantity_ordered").notNull(),
    unitCostPaise: integer("unit_cost_paise").notNull(),
    batchNumber: text("batch_number"),
    expiryDate: date("expiry_date"),
  },
  (t) => [index("po_items_po_idx").on(t.purchaseOrderId)]
);

// ============================================================================
// 6. WEBSITE CUSTOMIZATION STUDIO (DRAFT / PUBLISH / ROLLBACK)
// ============================================================================

export interface WebsiteSnapshot {
  themePresetId: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  surfaceColor: string;
  inkColor: string;
  typographyPreset: "geist-editorial" | "clinical-sans" | "modern-apothecary";
  logoUrl: string | null;
  faviconUrl: string | null;
  heroLayout: "split-stage" | "editorial-banner";
  heroHeadline: string;
  heroSubheadline: string;
  heroImageUrl: string;
  announcementBar: {
    enabled: boolean;
    text: string;
    tone: "emerald" | "citrus" | "forest";
  };
  featuredCategories: string[];
  aboutSection: {
    headline: string;
    story: string;
    philosophy: string;
    storeImageUrl: string;
    highlights: string[];
  };
  contactSection: {
    showMapEmbed: boolean;
    mapEmbedLabel: string;
    emergencyNote: string;
  };
  sectionOrder: Array<"hero" | "categories" | "trust" | "about" | "hours">;
  hiddenSections: string[];
  socialLinks: {
    instagram?: string;
    facebook?: string;
    website?: string;
  };
  footerLinks: Array<{ label: string; href: string }>;
  seo: {
    title: string;
    description: string;
    ogImageUrl: string;
  };
}

export const storeThemes = pgTable("store_themes", {
  storeId: uuid("store_id")
    .primaryKey()
    .references(() => stores.id, { onDelete: "cascade" }),
  draftSnapshot: jsonb("draft_snapshot").$type<WebsiteSnapshot>().notNull(),
  publishedSnapshot: jsonb("published_snapshot").$type<WebsiteSnapshot>(),
  publishedVersionNumber: integer("published_version_number").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const websiteVersions = pgTable(
  "website_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    snapshot: jsonb("snapshot").$type<WebsiteSnapshot>().notNull(),
    publishedByUserId: uuid("published_by_user_id")
      .notNull()
      .references(() => users.id),
    note: text("note").notNull().default("Published storefront update"),
    rollbackFromVersionId: uuid("rollback_from_version_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("website_versions_store_num_idx").on(t.storeId, t.versionNumber)]
);

// ============================================================================
// 7. CUSTOMER ACTIVITY & NOTIFICATIONS
// ============================================================================

export const enquiries = pgTable(
  "enquiries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    medicineId: uuid("medicine_id").references(() => medicines.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    customerEmail: text("customer_email"),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: text("status").notNull().default("NEW"), // NEW | IN_PROGRESS | RESOLVED | SPAM
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("enquiries_store_created_idx").on(t.storeId, t.createdAt)]
);

export const reservations = pgTable(
  "reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    medicineId: uuid("medicine_id")
      .notNull()
      .references(() => medicines.id, { onDelete: "cascade" }),
    referenceCode: text("reference_code").notNull(),
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    requestedQuantity: integer("requested_quantity").notNull(),
    hasPrescriptionDeclared: boolean("has_prescription_declared").notNull().default(false),
    pharmacistVerifiedAt: timestamp("pharmacist_verified_at", { withTimezone: true }),
    pharmacistUserId: uuid("pharmacist_user_id").references(() => users.id, { onDelete: "set null" }),
    status: text("status").notNull().default("PENDING_VERIFICATION"),
    // PENDING_VERIFICATION | READY_FOR_PICKUP | FULFILLED | CANCELLED | EXPIRED
    notes: text("notes"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("reservations_ref_idx").on(t.storeId, t.referenceCode),
    index("reservations_store_status_idx").on(t.storeId, t.status),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id").references(() => stores.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    channel: text("channel").notNull().default("IN_APP"), // IN_APP | EMAIL | WHATSAPP_TEMPLATE
    category: text("category").notNull(), // LOW_STOCK | EXPIRY_ALERT | VERIFICATION | BILLING | ENQUIRY
    title: text("title").notNull(),
    body: text("body").notNull(),
    dedupeKey: text("dedupe_key"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("notifications_dedupe_idx").on(t.dedupeKey),
    index("notifications_store_idx").on(t.storeId, t.createdAt),
  ]
);

// ============================================================================
// 8. BILLING & SUBSCRIPTIONS
// ============================================================================

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    planCode: text("plan_code").notNull().default("GROWTH"), // ESSENTIAL | GROWTH | ENTERPRISE
    billingCycle: text("billing_cycle").notNull().default("MONTHLY"), // MONTHLY | ANNUAL
    status: text("status").notNull().default("ACTIVE"), // TRIALING | ACTIVE | GRACE_PERIOD | PAST_DUE | CANCELLED
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }).notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    graceEndsAt: timestamp("grace_ends_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("subscriptions_store_idx").on(t.storeId)]
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => subscriptions.id, { onDelete: "cascade" }),
    invoiceNumber: text("invoice_number").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    gstPaise: integer("gst_paise").notNull(),
    totalPaise: integer("total_paise").notNull(),
    status: text("status").notNull().default("PAID"), // ISSUED | PAID | FAILED | VOID
    idempotencyKey: text("idempotency_key").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("invoices_number_idx").on(t.invoiceNumber),
    uniqueIndex("invoices_idemp_idx").on(t.idempotencyKey),
  ]
);

// ============================================================================
// 9. GOVERNANCE, TAMPER-EVIDENT AUDIT, SUPPORT & PLATFORM SETTINGS
// ============================================================================

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id").references(() => stores.id, { onDelete: "set null" }),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorRole: text("actor_role").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    prevHash: text("prev_hash").notNull(),
    eventHash: text("event_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("audit_events_store_created_idx").on(t.storeId, t.createdAt),
    uniqueIndex("audit_events_hash_idx").on(t.eventHash),
  ]
);

export const securityEvents = pgTable(
  "security_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id").references(() => stores.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    severity: text("severity").notNull().default("INFO"), // INFO | WARN | HIGH | CRITICAL
    eventType: text("event_type").notNull(),
    summary: text("summary").notNull(),
    ipAddress: text("ip_address"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("security_events_created_idx").on(t.createdAt)]
);

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    assignedToUserId: uuid("assigned_to_user_id").references(() => users.id, { onDelete: "set null" }),
    ticketNumber: text("ticket_number").notNull(),
    subject: text("subject").notNull(),
    category: text("category").notNull().default("OPERATIONS"), // VERIFICATION | BILLING | TECHNICAL | COMPLIANCE | OPERATIONS
    priority: text("priority").notNull().default("NORMAL"), // LOW | NORMAL | HIGH | URGENT
    status: text("status").notNull().default("OPEN"), // OPEN | IN_PROGRESS | ESCALATED | RESOLVED
    messages: jsonb("messages")
      .$type<Array<{ id: string; authorName: string; role: string; body: string; createdAt: string }>>()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("support_tickets_number_idx").on(t.ticketNumber)]
);

export const supportAccessGrants = pgTable(
  "support_access_grants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    superAdminUserId: uuid("super_admin_user_id")
      .notNull()
      .references(() => users.id),
    approvedByOwnerUserId: uuid("approved_by_owner_user_id").references(() => users.id, { onDelete: "set null" }),
    ticketId: uuid("ticket_id").references(() => supportTickets.id, { onDelete: "set null" }),
    reason: text("reason").notNull(),
    scope: text("scope").notNull().default("READ_ONLY_DIAGNOSTICS"), // READ_ONLY_DIAGNOSTICS | ASSISTED_CONFIG
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("support_access_store_idx").on(t.storeId)]
);

export const platformSettings = pgTable("platform_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedByUserId: uuid("updated_by_user_id").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const backupSnapshots = pgTable("backup_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  label: text("label").notNull(),
  storagePath: text("storage_path").notNull(),
  sha256: text("sha256").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  verifiedRestoreAt: timestamp("verified_restore_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
