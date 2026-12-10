import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { withPlatformTransaction, loginHistories } from "@aetherrx/database";
import { getServerAuthContext } from "@/lib/http";

export async function GET() {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }

  const recentLogins = await withPlatformTransaction(async (db) => {
    return db
      .select({
        id: loginHistories.id,
        success: loginHistories.success,
        suspicious: loginHistories.suspicious,
        ipAddress: loginHistories.ipAddress,
        createdAt: loginHistories.createdAt,
      })
      .from(loginHistories)
      .where(eq(loginHistories.userId, ctx.user.id))
      .orderBy(desc(loginHistories.createdAt))
      .limit(8);
  });

  return NextResponse.json({
    authenticated: true,
    user: ctx.user,
    activeStoreId: ctx.activeStoreId,
    activeStoreRole: ctx.activeStoreRole,
    memberships: ctx.memberships,
    csrfToken: ctx.session.csrfSecret,
    mfaVerified: Boolean(ctx.session.mfaVerifiedAt),
    recentLogins,
  });
}
