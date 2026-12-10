import crypto from "node:crypto";
import { and, eq, gt, isNull, desc } from "drizzle-orm";
import {
  withPlatformTransaction,
  users,
  sessions,
  mfaFactors,
  storeMemberships,
  stores,
  auditEvents,
  securityEvents,
  loginHistories,
} from "@aetherrx/database";
import { computeAuditEventHash } from "@aetherrx/observability";

export type PlatformRole = "SUPER_ADMIN" | "USER";
export type StoreRole = "STORE_OWNER" | "STORE_MANAGER" | "PHARMACIST" | "INVENTORY_STAFF";

export type Permission =
  | "store:read"
  | "store:update_settings"
  | "staff:manage"
  | "medicines:read"
  | "medicines:write"
  | "inventory:adjust"
  | "inventory:import"
  | "procurement:manage"
  | "reservations:verify_rx"
  | "enquiries:manage"
  | "website:edit_draft"
  | "website:publish"
  | "documents:upload"
  | "documents:read_private"
  | "reports:export"
  | "billing:manage"
  | "super_admin:all";

const ROLE_PERMISSIONS: Record<StoreRole, Set<Permission>> = {
  STORE_OWNER: new Set([
    "store:read",
    "store:update_settings",
    "staff:manage",
    "medicines:read",
    "medicines:write",
    "inventory:adjust",
    "inventory:import",
    "procurement:manage",
    "reservations:verify_rx",
    "enquiries:manage",
    "website:edit_draft",
    "website:publish",
    "documents:upload",
    "documents:read_private",
    "reports:export",
    "billing:manage",
  ]),
  STORE_MANAGER: new Set([
    "store:read",
    "store:update_settings",
    "staff:manage",
    "medicines:read",
    "medicines:write",
    "inventory:adjust",
    "inventory:import",
    "procurement:manage",
    "reservations:verify_rx",
    "enquiries:manage",
    "website:edit_draft",
    "website:publish",
    "documents:upload",
    "documents:read_private",
    "reports:export",
  ]),
  PHARMACIST: new Set([
    "store:read",
    "medicines:read",
    "medicines:write",
    "inventory:adjust",
    "reservations:verify_rx",
    "enquiries:manage",
    "documents:read_private",
    "reports:export",
  ]),
  INVENTORY_STAFF: new Set([
    "store:read",
    "medicines:read",
    "medicines:write",
    "inventory:adjust",
    "inventory:import",
    "procurement:manage",
  ]),
};

export function hasStorePermission(role: StoreRole | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

// ============================================================================
// Password Hashing (scrypt + constant-time verify)
// ============================================================================
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexDigest, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// ============================================================================
// TOTP MFA (RFC 6238 HMAC-SHA1)
// ============================================================================
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(base32: string): Buffer {
  const clean = base32.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function computeTotpCode(secretBase32: string, timestampMs = Date.now(), stepSeconds = 30): string {
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);
  const key = decodeBase32(secretBase32);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

export function verifyTotpCode(secretBase32: string, code: string, windowSteps = 1): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const now = Date.now();
  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const candidate = computeTotpCode(secretBase32, now + delta * 30_000);
    if (crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(code))) {
      return true;
    }
  }
  return false;
}

// ============================================================================
// Session Token Signing & Lookup (Never Trust Client storeId!)
// ============================================================================
export const SESSION_COOKIE_NAME = "aetherrx_session";
export const CSRF_COOKIE_NAME = "aetherrx_csrf";

function getSessionSecret(): string {
  return process.env.SESSION_SECRET ?? "aetherrx-dev-session-secret-change-me";
}

function getDocumentSecret(): string {
  return process.env.DOCUMENT_SIGNING_SECRET ?? "aetherrx-dev-doc-secret-change-me";
}

export function hashToken(rawToken: string): string {
  return crypto.createHmac("sha256", getSessionSecret()).update(rawToken).digest("hex");
}

export interface AuthenticatedContext {
  user: {
    id: string;
    email: string;
    name: string;
    platformRole: PlatformRole;
    mfaEnabled: boolean;
    preferredLocale: "en" | "hi";
  };
  session: {
    id: string;
    csrfSecret: string;
    activeStoreId: string | null;
    mfaVerifiedAt: Date | null;
    expiresAt: Date;
  };
  memberships: Array<{
    storeId: string;
    storeSlug: string;
    storeName: string;
    role: StoreRole;
    verificationStatus: string;
    operationalStatus: string;
  }>;
  activeStoreId: string | null;
  activeStoreRole: StoreRole | null;
}

export async function createUserSession(params: {
  userId: string;
  activeStoreId: string | null;
  mfaVerified: boolean;
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<{ rawToken: string; csrfToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const csrfToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000);

  await withPlatformTransaction(async (db) => {
    await db.insert(sessions).values({
      userId: params.userId,
      tokenHash,
      csrfSecret: csrfToken,
      activeStoreId: params.activeStoreId,
      mfaVerifiedAt: params.mfaVerified ? new Date() : null,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      expiresAt,
    });
    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, params.userId));
  });

  return { rawToken, csrfToken, expiresAt };
}

export async function resolveSessionFromToken(
  rawToken: string | undefined | null
): Promise<AuthenticatedContext | null> {
  if (!rawToken || rawToken.length < 16) return null;
  const tokenHash = hashToken(rawToken);

  return withPlatformTransaction(async (db) => {
    const rows = await db
      .select({
        sessionId: sessions.id,
        csrfSecret: sessions.csrfSecret,
        activeStoreId: sessions.activeStoreId,
        mfaVerifiedAt: sessions.mfaVerifiedAt,
        expiresAt: sessions.expiresAt,
        userId: users.id,
        email: users.email,
        name: users.name,
        platformRole: users.platformRole,
        mfaEnabled: users.mfaEnabled,
        preferredLocale: users.preferredLocale,
        isActive: users.isActive,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, new Date())
        )
      )
      .limit(1);

    const row = rows[0];
    if (!row || !row.isActive) return null;

    const membershipRows = await db
      .select({
        storeId: storeMemberships.storeId,
        role: storeMemberships.role,
        storeSlug: stores.slug,
        storeName: stores.name,
        verificationStatus: stores.verificationStatus,
        operationalStatus: stores.operationalStatus,
      })
      .from(storeMemberships)
      .innerJoin(stores, eq(storeMemberships.storeId, stores.id))
      .where(
        and(eq(storeMemberships.userId, row.userId), eq(storeMemberships.status, "ACTIVE"))
      );

    const typedMemberships = membershipRows.map((m) => ({
      storeId: m.storeId,
      storeSlug: m.storeSlug,
      storeName: m.storeName,
      role: m.role as StoreRole,
      verificationStatus: m.verificationStatus,
      operationalStatus: m.operationalStatus,
    }));

    const verifiedActiveMembership =
      typedMemberships.find((m) => m.storeId === row.activeStoreId) ??
      typedMemberships[0] ??
      null;

    return {
      user: {
        id: row.userId,
        email: row.email,
        name: row.name,
        platformRole: row.platformRole as PlatformRole,
        mfaEnabled: row.mfaEnabled,
        preferredLocale: row.preferredLocale === "hi" ? "hi" : "en",
      },
      session: {
        id: row.sessionId,
        csrfSecret: row.csrfSecret,
        activeStoreId: verifiedActiveMembership?.storeId ?? null,
        mfaVerifiedAt: row.mfaVerifiedAt,
        expiresAt: row.expiresAt,
      },
      memberships: typedMemberships,
      activeStoreId: verifiedActiveMembership?.storeId ?? null,
      activeStoreRole: verifiedActiveMembership?.role ?? null,
    };
  });
}

export async function revokeSessionByToken(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  await withPlatformTransaction(async (db) => {
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.tokenHash, tokenHash));
  });
}

export async function authenticateWithCredentials(params: {
  email: string;
  password: string;
  totpCode?: string;
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<
  | { ok: true; userId: string; platformRole: PlatformRole; activeStoreId: string | null; mfaVerified: boolean }
  | { ok: false; code: "INVALID_CREDENTIALS" | "MFA_REQUIRED" | "INVALID_MFA" | "ACCOUNT_DISABLED"; message: string }
> {
  return withPlatformTransaction(async (db) => {
    const emailNorm = params.email.trim().toLowerCase();
    const userRows = await db.select().from(users).where(eq(users.email, emailNorm)).limit(1);
    const user = userRows[0];

    if (!user || !verifyPassword(params.password, user.passwordHash)) {
      await db.insert(loginHistories).values({
        userId: user?.id ?? null,
        emailAttempted: emailNorm,
        success: false,
        suspicious: false,
        reason: "BAD_PASSWORD_OR_EMAIL",
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      });
      return {
        ok: false,
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
      };
    }

    if (!user.isActive) {
      return {
        ok: false,
        code: "ACCOUNT_DISABLED",
        message: "This account has been deactivated by an administrator.",
      };
    }

    let mfaVerified = false;
    if (user.platformRole === "SUPER_ADMIN" || user.mfaEnabled) {
      const factorRows = await db
        .select()
        .from(mfaFactors)
        .where(eq(mfaFactors.userId, user.id))
        .limit(1);
      const factor = factorRows[0];
      if (factor) {
        if (!params.totpCode) {
          return {
            ok: false,
            code: "MFA_REQUIRED",
            message: "Multi-factor verification code required for privileged account.",
          };
        }
        const rawSecret = factor.secretCiphertext.replace(/^plain:/, "");
        if (!verifyTotpCode(rawSecret, params.totpCode)) {
          await db.insert(securityEvents).values({
            userId: user.id,
            severity: "WARN",
            eventType: "MFA_FAILED",
            summary: `Invalid MFA TOTP attempt for ${emailNorm}`,
            ipAddress: params.ipAddress,
          });
          return {
            ok: false,
            code: "INVALID_MFA",
            message: "Invalid 6-digit MFA verification code.",
          };
        }
        mfaVerified = true;
      }
    }

    const membershipRows = await db
      .select({ storeId: storeMemberships.storeId })
      .from(storeMemberships)
      .where(and(eq(storeMemberships.userId, user.id), eq(storeMemberships.status, "ACTIVE")))
      .limit(1);

    await db.insert(loginHistories).values({
      userId: user.id,
      emailAttempted: emailNorm,
      success: true,
      suspicious: false,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return {
      ok: true,
      userId: user.id,
      platformRole: user.platformRole as PlatformRole,
      activeStoreId: membershipRows[0]?.storeId ?? null,
      mfaVerified,
    };
  });
}

export const GUEST_CUSTOMER_EMAIL = "guest.customer@aetherrx.in";

/**
 * Authenticates a visitor under a strictly customer-scoped, zero-store-membership
 * database account so they can sign in without credentials while server-side RBAC
 * prevents access to store admin or super-admin surfaces.
 */
export async function authenticateAsGuestCustomer(params: {
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<{
  userId: string;
  email: string;
  name: string;
  platformRole: "USER";
  activeStoreId: null;
}> {
  return withPlatformTransaction(async (db) => {
    let existing = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.email, GUEST_CUSTOMER_EMAIL))
      .limit(1);

    if (!existing[0]) {
      await db
        .insert(users)
        .values({
          email: GUEST_CUSTOMER_EMAIL,
          name: "Guest Visitor",
          passwordHash: hashPassword(crypto.randomBytes(24).toString("hex")),
          platformRole: "USER",
          emailVerifiedAt: new Date(),
          mfaEnabled: false,
          preferredLocale: "en",
          isActive: true,
        })
        .onConflictDoNothing();

      existing = await db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          isActive: users.isActive,
        })
        .from(users)
        .where(eq(users.email, GUEST_CUSTOMER_EMAIL))
        .limit(1);
    }

    const guestUser = existing[0];
    if (!guestUser || !guestUser.isActive) {
      throw new Error("Guest customer identity unavailable");
    }

    await db.insert(loginHistories).values({
      userId: guestUser.id,
      emailAttempted: GUEST_CUSTOMER_EMAIL,
      success: true,
      suspicious: false,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return {
      userId: guestUser.id,
      email: guestUser.email,
      name: guestUser.name,
      platformRole: "USER",
      activeStoreId: null,
    };
  });
}

// ============================================================================
// CSRF, Rate Limiting, Signed Private Documents & Malware Magic-Byte Inspection
// ============================================================================
export function verifyCsrfToken(sessionCsrfSecret: string, headerToken: string | null): boolean {
  if (!headerToken || !sessionCsrfSecret) return false;
  const a = Buffer.from(sessionCsrfSecret);
  const b = Buffer.from(headerToken);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkSlidingRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const current = rateBuckets.get(bucketKey);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, retryAfterSeconds: 0 };
  }
  if (current.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - current.count),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitBucketsForTests(): void {
  rateBuckets.clear();
}

export function createSignedDocumentToken(params: {
  storageKey: string;
  storeId: string;
  expiresInSeconds?: number;
}): string {
  const exp = Math.floor(Date.now() / 1000) + (params.expiresInSeconds ?? 300);
  const payload = Buffer.from(
    JSON.stringify({ k: params.storageKey, s: params.storeId, exp })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getDocumentSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySignedDocumentToken(
  token: string
): { storageKey: string; storeId: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getDocumentSecret())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      k?: string;
      s?: string;
      exp?: number;
    };
    if (!parsed.k || !parsed.s || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { storageKey: parsed.k, storeId: parsed.s };
  } catch {
    return null;
  }
}

export interface FileSecurityResult {
  valid: boolean;
  detectedMime: string | null;
  sha256: string;
  reason?: string;
}

export function inspectUploadedFileSecurity(
  buffer: Buffer,
  declaredMime: string,
  fileName: string
): FileSecurityResult {
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  if (buffer.length === 0) {
    return { valid: false, detectedMime: null, sha256, reason: "Empty file rejected" };
  }
  if (buffer.length > 10 * 1024 * 1024) {
    return { valid: false, detectedMime: null, sha256, reason: "File exceeds 10 MB limit" };
  }

  // Reject executable or script payloads embedded inside files
  const headAscii = buffer.subarray(0, Math.min(4096, buffer.length)).toString("latin1");
  const lowerName = fileName.toLowerCase();
  if (
    headAscii.startsWith("\x7fELF") ||
    headAscii.startsWith("MZ") ||
    /<script[\s>]/i.test(headAscii) ||
    /<\?php/i.test(headAscii) ||
    lowerName.endsWith(".exe") ||
    lowerName.endsWith(".sh") ||
    lowerName.endsWith(".js") ||
    lowerName.endsWith(".html") ||
    lowerName.endsWith(".svg")
  ) {
    return {
      valid: false,
      detectedMime: null,
      sha256,
      reason: "Executable, HTML, SVG, or script payload rejected by security scanner",
    };
  }

  // Magic-byte verification for PDF, PNG, JPEG, WEBP
  let detectedMime: string | null = null;
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    detectedMime = "application/pdf";
  } else if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    detectedMime = "image/png";
  } else if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    detectedMime = "image/jpeg";
  } else if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    detectedMime = "image/webp";
  }

  if (!detectedMime) {
    return {
      valid: false,
      detectedMime: null,
      sha256,
      reason: "Unsupported file signature; only verified PDF, PNG, JPEG, and WEBP documents allowed",
    };
  }

  if (declaredMime && declaredMime !== detectedMime) {
    // Prevent spoofed content-type e.g. HTML/PDF pretending to be image/png
    return {
      valid: false,
      detectedMime,
      sha256,
      reason: `Declared MIME (${declaredMime}) does not match actual file signature (${detectedMime})`,
    };
  }

  return { valid: true, detectedMime, sha256 };
}

export function redactLicenceNumberForPublic(licenceNumber: string): string {
  if (licenceNumber.length <= 6) return "••••••";
  return `${licenceNumber.slice(0, 6)}••••${licenceNumber.slice(-3)}`;
}

export function redactPharmacistRegistrationForPublic(regNo: string): string {
  if (regNo.length <= 5) return "•••••";
  return `${regNo.slice(0, 4)}•••${regNo.slice(-2)}`;
}

export async function appendAuditEvent(params: {
  storeId: string | null;
  actorUserId: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  payload: Record<string, unknown>;
}): Promise<void> {
  await withPlatformTransaction(async (db) => {
    const latest = await db
      .select({ eventHash: auditEvents.eventHash })
      .from(auditEvents)
      .orderBy(desc(auditEvents.createdAt))
      .limit(1);
    const prevHash = latest[0]?.eventHash ?? "GENESIS";
    const occurredAt = new Date();
    const eventHash = computeAuditEventHash({
      prevHash,
      storeId: params.storeId,
      actorUserId: params.actorUserId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      payload: params.payload,
      occurredAtIso: occurredAt.toISOString(),
    });
    await db.insert(auditEvents).values({
      storeId: params.storeId,
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      payload: params.payload,
      prevHash,
      eventHash,
      createdAt: occurredAt,
    });
  });
}
