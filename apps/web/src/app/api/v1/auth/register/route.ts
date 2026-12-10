import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  withPlatformTransaction,
  users,
  stores,
  storeDomains,
  storeMemberships,
  storeThemes,
  subscriptions,
  inventoryAlertRules,
  authTokens,
} from "@aetherrx/database";
import { STOREFRONT_THEME_PRESETS } from "@aetherrx/config";
import {
  hashPassword,
  hashToken,
  createUserSession,
  checkSlidingRateLimit,
  appendAuditEvent,
} from "@aetherrx/auth";
import { registerOwnerSchema } from "@aetherrx/validation";
import { apiError, attachSessionCookies, getClientIpHash } from "@/lib/http";

export async function POST(req: Request) {
  const ipHash = getClientIpHash(req.headers);
  const rate = checkSlidingRateLimit(`register:${ipHash}`, 8, 60_000);
  if (!rate.allowed) {
    return apiError(429, "RATE_LIMITED", "Too many registration requests. Please wait.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid JSON payload");
  }

  const parsed = registerOwnerSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Please fix registration fields", parsed.error.flatten());
  }

  const data = parsed.data;
  const created = await withPlatformTransaction(async (db) => {
    const existingEmail = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, data.email))
      .limit(1);
    if (existingEmail.length > 0) {
      return { error: apiError(409, "EMAIL_EXISTS", "An account with this email already exists") };
    }

    const existingSlug = await db
      .select({ id: stores.id })
      .from(stores)
      .where(eq(stores.slug, data.slug))
      .limit(1);
    if (existingSlug.length > 0) {
      return { error: apiError(409, "SLUG_TAKEN", "This pharmacy subdomain is already taken") };
    }

    const [user] = await db
      .insert(users)
      .values({
        name: data.name,
        email: data.email,
        phone: data.phone,
        passwordHash: hashPassword(data.password),
        platformRole: "USER",
        mfaEnabled: false,
      })
      .returning();

    const [store] = await db
      .insert(stores)
      .values({
        slug: data.slug,
        name: data.storeName,
        legalEntityName: data.legalEntityName,
        email: data.email,
        phone: data.phone,
        addressLine1: data.addressLine1,
        city: data.city,
        state: data.state,
        postalCode: data.postalCode,
        operatingHours: {
          mon: "08:30 - 21:30",
          tue: "08:30 - 21:30",
          wed: "08:30 - 21:30",
          thu: "08:30 - 21:30",
          fri: "08:30 - 21:30",
          sat: "08:30 - 21:30",
          sun: "10:00 - 14:00",
        },
        serviceAreas: [data.city],
        verificationStatus: "PENDING_VERIFICATION",
        operationalStatus: "ACTIVE",
        websitePublished: false,
      })
      .returning();

    await db.insert(storeDomains).values({
      storeId: store!.id,
      hostname: `${data.slug}.aetherrx.in`,
      type: "SUBDOMAIN",
      verified: true,
      verificationTxtToken: `aetherrx-verify=${crypto.randomBytes(6).toString("hex")}`,
      isPrimary: true,
    });

    await db.insert(storeMemberships).values({
      storeId: store!.id,
      userId: user!.id,
      role: "STORE_OWNER",
      status: "ACTIVE",
    });

    await db.insert(inventoryAlertRules).values({
      storeId: store!.id,
    });

    const preset = STOREFRONT_THEME_PRESETS[0]!;
    await db.insert(storeThemes).values({
      storeId: store!.id,
      draftSnapshot: {
        themePresetId: preset.id,
        primaryColor: preset.primaryColor,
        secondaryColor: preset.secondaryColor,
        accentColor: preset.accentColor,
        surfaceColor: preset.surfaceColor,
        inkColor: preset.inkColor,
        typographyPreset: preset.typographyPreset,
        logoUrl: null,
        faviconUrl: null,
        heroLayout: "split-stage",
        heroHeadline: `${data.storeName} — Verified Dispensary`,
        heroSubheadline: `Check real-time medicine availability and contact our licensed pharmacists in ${data.city}.`,
        heroImageUrl: "/images/hero-apothecary.jpg",
        announcementBar: {
          enabled: true,
          text: `Serving ${data.city} with verified medicines and pharmacist guidance`,
          tone: "citrus",
        },
        featuredCategories: ["Chronic Care", "Acute Care", "Vitamins"],
        aboutSection: {
          headline: `About ${data.storeName}`,
          story: `${data.legalEntityName} serves patients in ${data.city}, ${data.state} with authentic batch-tracked formulations.`,
          philosophy: "Strict FEFO rotation, cold-chain hygiene, and mandatory prescription verification.",
          storeImageUrl: "/images/storefront-interior.jpg",
          highlights: ["Licensed Retail Pharmacy", "Registered Pharmacist Supervision", "Live Availability Discovery"],
        },
        contactSection: {
          showMapEmbed: true,
          mapEmbedLabel: `${data.addressLine1}, ${data.city} ${data.postalCode}`,
          emergencyNote: "Contact our duty pharmacist during listed operating hours.",
        },
        sectionOrder: ["hero", "categories", "trust", "about", "hours"],
        hiddenSections: [],
        socialLinks: {},
        footerLinks: [
          { label: "Medicine Stock", href: "/medicines" },
          { label: "Licences", href: "/licences" },
          { label: "About Us", href: "/about" },
          { label: "Contact", href: "/contact" },
        ],
        seo: {
          title: `${data.storeName} — Verified Pharmacy in ${data.city}`,
          description: `Check medicine stock availability and drug licences for ${data.storeName}.`,
          ogImageUrl: "/images/hero-apothecary.jpg",
        },
      },
    });

    const now = new Date();
    await db.insert(subscriptions).values({
      storeId: store!.id,
      planCode: "ESSENTIAL",
      billingCycle: "MONTHLY",
      status: "TRIALING",
      trialEndsAt: new Date(Date.now() + 14 * 86_400_000),
      currentPeriodStart: now,
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    });

    const rawVerifyToken = crypto.randomBytes(24).toString("hex");
    await db.insert(authTokens).values({
      userId: user!.id,
      purpose: "EMAIL_VERIFY",
      tokenHash: hashToken(rawVerifyToken),
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    });

    return { user: user!, store: store!, rawVerifyToken };
  });

  if ("error" in created && created.error) return created.error;

  await appendAuditEvent({
    storeId: created.store.id,
    actorUserId: created.user.id,
    actorRole: "STORE_OWNER",
    action: "STORE_REGISTERED",
    entityType: "store",
    entityId: created.store.id,
    payload: { slug: created.store.slug, city: created.store.city },
  });

  const session = await createUserSession({
    userId: created.user.id,
    activeStoreId: created.store.id,
    mfaVerified: false,
    ipAddress: ipHash,
    userAgent: req.headers.get("user-agent"),
  });

  const res = NextResponse.json(
    {
      registered: true,
      store: {
        id: created.store.id,
        slug: created.store.slug,
        name: created.store.name,
        verificationStatus: created.store.verificationStatus,
      },
      csrfToken: session.csrfToken,
    },
    { status: 201 }
  );
  attachSessionCookies(res, session.rawToken, session.csrfToken, session.expiresAt);
  return res;
}
