import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://curex@127.0.0.1:5434/aetherrx_test";

import {
  eq,
  runMigrations,
  seedDatabase,
  withPlatformTransaction,
  closeDb,
  stores,
  users,
} from "@aetherrx/database";
import {
  authenticateAsGuestCustomer,
  createUserSession,
  resolveSessionFromToken,
  hasStorePermission,
  verifyCsrfToken,
  checkSlidingRateLimit,
  resetRateLimitBucketsForTests,
} from "@aetherrx/auth";
import { queryPublicStoreMedicines, resolvePublicStorefrontBySlug } from "@/lib/tenant";

describe("Security negative controls: cross-tenant leakage, unverified stores, public privacy & CSRF", () => {
  let storeAId: string;
  let ownerBToken: string;

  beforeAll(async () => {
    await runMigrations(process.env.DATABASE_URL);
    await seedDatabase();
    resetRateLimitBucketsForTests();

    const data = await withPlatformTransaction(async (db) => {
      const [sa, sb, ob] = await Promise.all([
        db.select().from(stores).where(eq(stores.slug, "arogya-care")).limit(1),
        db.select().from(stores).where(eq(stores.slug, "prana-apothecary")).limit(1),
        db.select().from(users).where(eq(users.email, "owner@pranaapothecary.in")).limit(1),
      ]);
      return { sa: sa[0]!, sb: sb[0]!, ob: ob[0]! };
    });

    storeAId = data.sa.id;
    const session = await createUserSession({
      userId: data.ob.id,
      activeStoreId: data.sb.id,
      mfaVerified: false,
      ipAddress: "127.0.0.1",
      userAgent: "vitest-security",
    });
    ownerBToken = session.rawToken;
  });

  afterAll(async () => {
    await closeDb();
  });

  it("never exposes unverified pharmacies publicly (navjeevan-medicals)", async () => {
    const publicBundle = await resolvePublicStorefrontBySlug("navjeevan-medicals", {
      allowDraftPreview: false,
    });
    expect(publicBundle).toBeNull();
  });

  it("never leaks private purchasePricePaise, internal batch quantities, or expired stock in public catalog", async () => {
    const catalog = await queryPublicStoreMedicines({ storeId: storeAId, limit: 30 });
    expect(catalog.items.length).toBeGreaterThan(0);

    for (const item of catalog.items) {
      const serialized = JSON.stringify(item);
      expect(serialized).not.toContain("purchasePricePaise");
      expect(serialized).not.toContain("quantityOnHand");
      expect(["AVAILABLE", "LIMITED_STOCK", "OUT_OF_STOCK", "CONTACT_STORE"]).toContain(
        item.availability
      );
    }

    // Lantus has 0 stock -> must report OUT_OF_STOCK
    const lantus = catalog.items.find((i) => i.name.includes("Lantus"));
    expect(lantus?.availability).toBe("OUT_OF_STOCK");

    // Augmentin has an expired batch (6 units) + valid batch (72 units) -> valid stock only
    const aug = catalog.items.find((i) => i.name.includes("Augmentin"));
    expect(aug?.availability).toBe("AVAILABLE");
  });

  it("resolves activeStoreId strictly from DB memberships and rejects forged CSRF tokens", async () => {
    const ctx = await resolveSessionFromToken(ownerBToken);
    expect(ctx).not.toBeNull();
    // Owner B cannot resolve Store A even if someone attempted to spoof Store A
    expect(ctx!.activeStoreId).not.toBe(storeAId);
    expect(verifyCsrfToken(ctx!.session.csrfSecret, "forged-csrf-token")).toBe(false);
    expect(verifyCsrfToken(ctx!.session.csrfSecret, ctx!.session.csrfSecret)).toBe(true);
  });

  it("restricts guest sign-in sessions strictly to zero-privilege customer scope", async () => {
    const guest = await authenticateAsGuestCustomer({
      ipAddress: "127.0.0.1",
      userAgent: "vitest-security",
    });
    expect(guest.platformRole).toBe("USER");
    expect(guest.activeStoreId).toBeNull();

    const session = await createUserSession({
      userId: guest.userId,
      activeStoreId: null,
      mfaVerified: false,
      ipAddress: "127.0.0.1",
      userAgent: "vitest-security",
    });
    const ctx = await resolveSessionFromToken(session.rawToken);
    expect(ctx).not.toBeNull();
    expect(ctx!.activeStoreId).toBeNull();
    expect(ctx!.activeStoreRole).toBeNull();
    expect(ctx!.memberships).toHaveLength(0);
    expect(hasStorePermission(ctx!.activeStoreRole, "medicine:read")).toBe(false);
    expect(hasStorePermission(ctx!.activeStoreRole, "inventory:write")).toBe(false);
  });

  it("enforces sliding-window rate limiting on repeated sensitive requests", () => {
    const key = `test-bucket-${Date.now()}`;
    expect(checkSlidingRateLimit(key, 3, 60_000).allowed).toBe(true);
    expect(checkSlidingRateLimit(key, 3, 60_000).allowed).toBe(true);
    expect(checkSlidingRateLimit(key, 3, 60_000).allowed).toBe(true);
    const fourth = checkSlidingRateLimit(key, 3, 60_000);
    expect(fourth.allowed).toBe(false);
    expect(fourth.retryAfterSeconds).toBeGreaterThan(0);
  });
});
