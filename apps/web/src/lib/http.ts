import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  resolveSessionFromToken,
  verifyCsrfToken,
  hasStorePermission,
  type AuthenticatedContext,
  type Permission,
} from "@aetherrx/auth";

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export function getClientIpHash(reqHeaders: Headers): string {
  const forwarded = reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1";
  return crypto.createHash("sha256").update(forwarded).digest("hex").slice(0, 16);
}

export async function getServerAuthContext(): Promise<AuthenticatedContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveSessionFromToken(rawToken);
}

export async function requireStoreAuth(
  req: Request,
  permission: Permission,
  opts?: { verifyCsrf?: boolean }
): Promise<
  | { ok: true; ctx: AuthenticatedContext; storeId: string }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: apiError(401, "UNAUTHORIZED", "Authentication required"),
    };
  }

  // Never trust a storeId supplied in query, body, or headers.
  // Active store is resolved solely from the verified DB session + membership.
  if (!ctx.activeStoreId || !ctx.activeStoreRole) {
    return {
      ok: false,
      response: apiError(403, "NO_ACTIVE_STORE", "No active pharmacy membership found"),
    };
  }

  if (!hasStorePermission(ctx.activeStoreRole, permission)) {
    return {
      ok: false,
      response: apiError(
        403,
        "FORBIDDEN",
        `Role ${ctx.activeStoreRole} lacks permission ${permission}`
      ),
    };
  }

  if (opts?.verifyCsrf) {
    const csrfHeader = req.headers.get("x-csrf-token");
    if (!verifyCsrfToken(ctx.session.csrfSecret, csrfHeader)) {
      return {
        ok: false,
        response: apiError(403, "INVALID_CSRF", "Missing or invalid CSRF token"),
      };
    }
  }

  return { ok: true, ctx, storeId: ctx.activeStoreId };
}

export async function requireSuperAdminAuth(
  req: Request,
  opts?: { verifyCsrf?: boolean }
): Promise<
  | { ok: true; ctx: AuthenticatedContext }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: apiError(401, "UNAUTHORIZED", "Authentication required"),
    };
  }

  if (ctx.user.platformRole !== "SUPER_ADMIN") {
    return {
      ok: false,
      response: apiError(403, "FORBIDDEN_PLATFORM_ONLY", "Super Admin access required"),
    };
  }

  if (ctx.user.mfaEnabled && !ctx.session.mfaVerifiedAt) {
    return {
      ok: false,
      response: apiError(403, "MFA_REQUIRED", "Verified MFA session required"),
    };
  }

  if (opts?.verifyCsrf) {
    const csrfHeader = req.headers.get("x-csrf-token");
    if (!verifyCsrfToken(ctx.session.csrfSecret, csrfHeader)) {
      return {
        ok: false,
        response: apiError(403, "INVALID_CSRF", "Missing or invalid CSRF token"),
      };
    }
  }

  return { ok: true, ctx };
}

export function attachSessionCookies(
  response: NextResponse,
  rawSessionToken: string,
  csrfToken: string,
  expiresAt: Date
): void {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set(SESSION_COOKIE_NAME, rawSessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    expires: expiresAt,
  });
  response.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false, // Read by client fetch wrapper to send in x-csrf-token header
    sameSite: "lax",
    secure: isProd,
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookies(response: NextResponse): void {
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete(CSRF_COOKIE_NAME);
}

export async function getRequestHeadersIpAndAgent(): Promise<{
  ipAddress: string | null;
  userAgent: string | null;
}> {
  const h = await headers();
  return {
    ipAddress: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent"),
  };
}
