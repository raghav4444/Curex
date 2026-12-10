import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, revokeSessionByToken } from "@aetherrx/auth";
import { clearSessionCookies } from "@/lib/http";

export async function POST() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    await revokeSessionByToken(rawToken);
  }
  const res = NextResponse.json({ loggedOut: true });
  clearSessionCookies(res);
  return res;
}
