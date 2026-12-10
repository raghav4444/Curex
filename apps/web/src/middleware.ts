import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const res = NextResponse.next();

  // Security headers across all platform & storefront responses
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");

  // Forward custom/subdomain host header for tenant resolution in Server Components
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const cleanHost = host.split(":")[0]?.toLowerCase() ?? "";

  // Handle wildcard subdomains (*.aetherrx.in or *.localhost) for storefront paths
  const pathname = req.nextUrl.pathname;
  const isReservedPlatformPath =
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/super-admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/s/");

  if (!isReservedPlatformPath && cleanHost) {
    let subSlug: string | null = null;
    if (cleanHost.endsWith(".aetherrx.in") && cleanHost !== "www.aetherrx.in" && cleanHost !== "aetherrx.in") {
      subSlug = cleanHost.replace(/\.aetherrx\.in$/, "");
    } else if (cleanHost.endsWith(".localhost")) {
      subSlug = cleanHost.replace(/\.localhost$/, "");
    }

    if (subSlug) {
      const targetUrl = req.nextUrl.clone();
      targetUrl.pathname = `/s/${subSlug}${pathname === "/" ? "" : pathname}`;
      const rewrite = NextResponse.rewrite(targetUrl);
      rewrite.headers.set("X-Content-Type-Options", "nosniff");
      rewrite.headers.set("X-Frame-Options", "SAMEORIGIN");
      rewrite.headers.set("x-aetherrx-tenant-host", cleanHost);
      return rewrite;
    }

    // For custom domains (not localhost / 127.0.0.1 / aetherrx.in), attach host for server-side resolution
    if (
      cleanHost !== "localhost" &&
      cleanHost !== "127.0.0.1" &&
      cleanHost !== "aetherrx.in" &&
      cleanHost !== "www.aetherrx.in"
    ) {
      const targetUrl = req.nextUrl.clone();
      targetUrl.pathname = `/domain-resolve${pathname === "/" ? "" : pathname}`;
      const rewrite = NextResponse.rewrite(targetUrl);
      rewrite.headers.set("x-aetherrx-tenant-host", cleanHost);
      return rewrite;
    }
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
