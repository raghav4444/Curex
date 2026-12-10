import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { withPlatformTransaction, stores, storeDomains, licences } from "@aetherrx/database";
import { apiError, getServerAuthContext } from "@/lib/http";

export async function GET() {
  const ctx = await getServerAuthContext();

  // Public directory returns only verified & published storefronts (never private operational stores)
  const list = await withPlatformTransaction(async (db) => {
    const rows = await db
      .select({
        id: stores.id,
        slug: stores.slug,
        name: stores.name,
        tagline: stores.tagline,
        city: stores.city,
        state: stores.state,
        verificationStatus: stores.verificationStatus,
        websitePublished: stores.websitePublished,
      })
      .from(stores)
      .where(
        ctx?.user.platformRole === "SUPER_ADMIN"
          ? undefined
          : eq(stores.websitePublished, true)
      )
      .orderBy(asc(stores.name));

    const domains = await db.select().from(storeDomains);
    const allLicences = await db.select().from(licences);

    return rows.map((s) => ({
      ...s,
      primaryDomain:
        domains.find((d) => d.storeId === s.id && d.isPrimary)?.hostname ??
        `${s.slug}.aetherrx.in`,
      verifiedLicencesCount: allLicences.filter(
        (l) => l.storeId === s.id && l.verificationStatus === "VERIFIED"
      ).length,
    }));
  });

  return NextResponse.json({ stores: list });
}

export async function POST() {
  return apiError(
    405,
    "USE_AUTH_REGISTER",
    "New stores must be created via POST /api/v1/auth/register to initialize owner identity and compliance state."
  );
}
