import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { withTenantTransaction, notifications } from "@aetherrx/database";
import { requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "store:read");
  if (!auth.ok) return auth.response;

  const list = await withTenantTransaction(auth.storeId, async (tx) => {
    return tx
      .select()
      .from(notifications)
      .where(eq(notifications.storeId, auth.storeId))
      .orderBy(desc(notifications.createdAt))
      .limit(25);
  });

  return NextResponse.json({ notifications: list });
}

export async function PATCH(req: Request) {
  const auth = await requireStoreAuth(req, "store:read", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as { id?: string; markAll?: boolean };
  await withTenantTransaction(auth.storeId, async (tx) => {
    if (body.markAll) {
      await tx
        .update(notifications)
        .set({ readAt: new Date() })
        .where(eq(notifications.storeId, auth.storeId));
    } else if (body.id) {
      await tx
        .update(notifications)
        .set({ readAt: new Date() })
        .where(and(eq(notifications.id, body.id), eq(notifications.storeId, auth.storeId)));
    }
  });

  return NextResponse.json({ updated: true });
}
