import { NextResponse } from "next/server";
import {
  authenticateAsGuestCustomer,
  checkSlidingRateLimit,
  createUserSession,
} from "@aetherrx/auth";
import { apiError, attachSessionCookies, getClientIpHash } from "@/lib/http";

export async function POST(req: Request) {
  const ipHash = getClientIpHash(req.headers);
  const rate = checkSlidingRateLimit(`guest-login:${ipHash}`, 25, 60_000);
  if (!rate.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      `Too many guest sign-in attempts. Retry after ${rate.retryAfterSeconds}s.`
    );
  }

  const userAgent = req.headers.get("user-agent");
  const guest = await authenticateAsGuestCustomer({
    ipAddress: ipHash,
    userAgent,
  });

  const session = await createUserSession({
    userId: guest.userId,
    activeStoreId: null,
    mfaVerified: false,
    ipAddress: ipHash,
    userAgent,
  });

  const res = NextResponse.json({
    authenticated: true,
    isGuest: true,
    user: {
      id: guest.userId,
      name: guest.name,
      email: guest.email,
    },
    platformRole: guest.platformRole,
    activeStoreId: null,
    csrfToken: session.csrfToken,
  });
  attachSessionCookies(res, session.rawToken, session.csrfToken, session.expiresAt);
  return res;
}
