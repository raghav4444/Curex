import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { withPlatformTransaction, storeDomains } from "@aetherrx/database";

export async function GET(req: Request) {
  const domain = new URL(req.url).searchParams.get("domain")?.toLowerCase().trim() ?? "";
  if (!domain) return new NextResponse("Missing domain", { status: 400 });

  if (domain === "aetherrx.in" || domain === "www.aetherrx.in" || domain.endsWith(".aetherrx.in")) {
    return new NextResponse("OK", { status: 200 });
  }

  const verified = await withPlatformTransaction(async (db) => {
    const rows = await db
      .select({ id: storeDomains.id })
      .from(storeDomains)
      .where(and(eq(storeDomains.hostname, domain), eq(storeDomains.verified, true)))
      .limit(1);
    return rows.length > 0;
  });

  return new NextResponse(verified ? "OK" : "Forbidden", { status: verified ? 200 : 403 });
}
