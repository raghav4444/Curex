import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { withPlatformTransaction, auditEvents } from "@aetherrx/database";
import { verifyAuditChain } from "@aetherrx/observability";
import { requireSuperAdminAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireSuperAdminAuth(req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const storeId = url.searchParams.get("storeId");

  const data = await withPlatformTransaction(async (db) => {
    const chainRows = await db
      .select()
      .from(auditEvents)
      .orderBy(asc(auditEvents.createdAt));

    const chainStatus = verifyAuditChain(chainRows);

    const filtered = await db
      .select()
      .from(auditEvents)
      .where(storeId ? eq(auditEvents.storeId, storeId) : undefined)
      .orderBy(desc(auditEvents.createdAt))
      .limit(100);

    return { chainIntegrity: chainStatus, events: filtered };
  });

  return NextResponse.json(data);
}
