import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, gt, isNull } from "drizzle-orm";
import {
  withPlatformTransaction,
  authTokens,
  users,
  mfaFactors,
} from "@aetherrx/database";
import {
  hashPassword,
  verifyPassword,
  verifyCsrfToken,
  appendAuditEvent,
  GUEST_CUSTOMER_EMAIL,
  hashToken,
  generateBase32Secret,
  verifyTotpCode,
} from "@aetherrx/auth";
import {
  passwordResetRequestSchema,
  passwordResetConfirmSchema,
} from "@aetherrx/validation";
import { apiError, getServerAuthContext } from "@/lib/http";

// Email verification, password reset, and MFA enrollment/verification
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid JSON");
  }

  const action = String(body.action ?? "");

  if (action === "request_password_reset") {
    const parsed = passwordResetRequestSchema.safeParse(body);
    if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "Invalid email");
    await withPlatformTransaction(async (db) => {
      const uRows = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, parsed.data.email))
        .limit(1);
      if (uRows[0]) {
        const raw = crypto.randomBytes(24).toString("hex");
        await db.insert(authTokens).values({
          userId: uRows[0].id,
          purpose: "PASSWORD_RESET",
          tokenHash: hashToken(raw),
          expiresAt: new Date(Date.now() + 3600 * 1000),
        });
      }
    });
    return NextResponse.json({
      requested: true,
      message: "If an account exists for that address, a reset link has been queued.",
    });
  }

  if (action === "confirm_password_reset") {
    const parsed = passwordResetConfirmSchema.safeParse(body);
    if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "Invalid reset payload");
    const tokenHash = hashToken(parsed.data.token);
    const updated = await withPlatformTransaction(async (db) => {
      const rows = await db
        .select()
        .from(authTokens)
        .where(
          and(
            eq(authTokens.tokenHash, tokenHash),
            eq(authTokens.purpose, "PASSWORD_RESET"),
            isNull(authTokens.usedAt),
            gt(authTokens.expiresAt, new Date())
          )
        )
        .limit(1);
      const tok = rows[0];
      if (!tok) return false;
      await db
        .update(users)
        .set({ passwordHash: hashPassword(parsed.data.newPassword) })
        .where(eq(users.id, tok.userId));
      await db.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, tok.id));
      return true;
    });
    if (!updated) return apiError(400, "INVALID_OR_EXPIRED_TOKEN", "Reset token invalid or expired");
    return NextResponse.json({ reset: true });
  }

  // Authenticated MFA actions
  const ctx = await getServerAuthContext();
  if (!ctx) return apiError(401, "UNAUTHORIZED", "Authentication required");

  if (action === "enroll_mfa_init") {
    const secret = generateBase32Secret();
    await withPlatformTransaction(async (db) => {
      await db.delete(mfaFactors).where(eq(mfaFactors.userId, ctx.user.id));
      await db.insert(mfaFactors).values({
        userId: ctx.user.id,
        type: "TOTP",
        secretCiphertext: `plain:${secret}`,
      });
    });
    const otpauthUrl = `otpauth://totp/AetherRx:${encodeURIComponent(ctx.user.email)}?secret=${secret}&issuer=AetherRx`;
    return NextResponse.json({ secret, otpauthUrl });
  }

  if (action === "enroll_mfa_confirm") {
    const code = String(body.code ?? "");
    const verified = await withPlatformTransaction(async (db) => {
      const rows = await db
        .select()
        .from(mfaFactors)
        .where(eq(mfaFactors.userId, ctx.user.id))
        .limit(1);
      const factor = rows[0];
      if (!factor) return false;
      const secret = factor.secretCiphertext.replace(/^plain:/, "");
      if (!verifyTotpCode(secret, code)) return false;
      await db
        .update(mfaFactors)
        .set({ verifiedAt: new Date() })
        .where(eq(mfaFactors.id, factor.id));
      await db.update(users).set({ mfaEnabled: true }).where(eq(users.id, ctx.user.id));
      return true;
    });
    if (!verified) return apiError(400, "INVALID_MFA_CODE", "TOTP verification failed");
    return NextResponse.json({ mfaEnabled: true });
  }

  if (action === "change_password") {
    const csrfHeader = req.headers.get("x-csrf-token");
    if (!verifyCsrfToken(ctx.session.csrfSecret, csrfHeader)) {
      return apiError(403, "INVALID_CSRF", "Missing or invalid CSRF token");
    }
    if (ctx.user.email === GUEST_CUSTOMER_EMAIL) {
      return apiError(403, "FORBIDDEN", "Guest demo accounts cannot change credentials");
    }
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    if (newPassword.length < 10 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return apiError(
        400,
        "WEAK_PASSWORD",
        "New password must be at least 10 characters with an uppercase letter and number."
      );
    }

    const ok = await withPlatformTransaction(async (db) => {
      const rows = await db
        .select({ id: users.id, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, ctx.user.id))
        .limit(1);
      const u = rows[0];
      if (!u || !verifyPassword(currentPassword, u.passwordHash)) return false;
      await db
        .update(users)
        .set({ passwordHash: hashPassword(newPassword) })
        .where(eq(users.id, ctx.user.id));
      return true;
    });

    if (!ok) {
      return apiError(401, "INVALID_CREDENTIALS", "Current password did not match.");
    }

    await appendAuditEvent({
      storeId: ctx.activeStoreId,
      actorUserId: ctx.user.id,
      actorRole: ctx.activeStoreRole ?? ctx.user.platformRole,
      action: "USER_PASSWORD_CHANGED",
      entityType: "users",
      entityId: ctx.user.id,
      payload: { email: ctx.user.email },
    });

    return NextResponse.json({ changed: true });
  }

  if (action === "update_locale") {
    const locale = body.locale === "hi" ? "hi" : "en";
    await withPlatformTransaction(async (db) => {
      await db
        .update(users)
        .set({ preferredLocale: locale })
        .where(eq(users.id, ctx.user.id));
    });
    return NextResponse.json({ preferredLocale: locale });
  }

  return apiError(400, "UNKNOWN_ACTION", "Unsupported security action");
}
