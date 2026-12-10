import { NextResponse } from "next/server";
import {
  authenticateWithCredentials,
  checkSlidingRateLimit,
  createUserSession,
} from "@aetherrx/auth";
import { loginSchema } from "@aetherrx/validation";
import { apiError, attachSessionCookies, getClientIpHash } from "@/lib/http";

export async function POST(req: Request) {
  const ipHash = getClientIpHash(req.headers);
  const rate = checkSlidingRateLimit(`login:${ipHash}`, 15, 60_000);
  if (!rate.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      `Too many login attempts. Retry after ${rate.retryAfterSeconds}s.`
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON");
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid login payload", parsed.error.flatten());
  }

  const result = await authenticateWithCredentials({
    email: parsed.data.email,
    password: parsed.data.password,
    totpCode: parsed.data.totpCode,
    ipAddress: ipHash,
    userAgent: req.headers.get("user-agent"),
  });

  if (!result.ok) {
    const status = result.code === "MFA_REQUIRED" ? 401 : result.code === "INVALID_MFA" ? 401 : 401;
    return apiError(status, result.code, result.message);
  }

  const session = await createUserSession({
    userId: result.userId,
    activeStoreId: result.activeStoreId,
    mfaVerified: result.mfaVerified,
    ipAddress: ipHash,
    userAgent: req.headers.get("user-agent"),
  });

  const res = NextResponse.json({
    authenticated: true,
    platformRole: result.platformRole,
    activeStoreId: result.activeStoreId,
    mfaVerified: result.mfaVerified,
    csrfToken: session.csrfToken,
  });
  attachSessionCookies(res, session.rawToken, session.csrfToken, session.expiresAt);
  return res;
}
