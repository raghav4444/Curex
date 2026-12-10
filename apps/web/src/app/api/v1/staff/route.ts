import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import {
  withPlatformTransaction,
  storeMemberships,
  users,
} from "@aetherrx/database";
import { hashPassword, appendAuditEvent, type StoreRole } from "@aetherrx/auth";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "store:read");
  if (!auth.ok) return auth.response;

  const staff = await withPlatformTransaction(async (db) => {
    return db
      .select({
        membershipId: storeMemberships.id,
        userId: users.id,
        name: users.name,
        email: users.email,
        role: storeMemberships.role,
        status: storeMemberships.status,
        lastLoginAt: users.lastLoginAt,
        createdAt: storeMemberships.createdAt,
      })
      .from(storeMemberships)
      .innerJoin(users, eq(storeMemberships.userId, users.id))
      .where(eq(storeMemberships.storeId, auth.storeId));
  });

  return NextResponse.json({ staff });
}

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "staff:manage", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as {
    name?: string;
    email?: string;
    role?: StoreRole;
    tempPassword?: string;
  };

  if (!body.name || !body.email || !body.role) {
    return apiError(400, "VALIDATION_ERROR", "name, email, and role are required");
  }

  const emailNorm = body.email.trim().toLowerCase();
  const created = await withPlatformTransaction(async (db) => {
    let userRow = (
      await db.select().from(users).where(eq(users.email, emailNorm)).limit(1)
    )[0];

    if (!userRow) {
      const pass = body.tempPassword ?? crypto.randomBytes(10).toString("hex");
      const [insertedUser] = await db
        .insert(users)
        .values({
          name: body.name!.trim(),
          email: emailNorm,
          passwordHash: hashPassword(pass),
          platformRole: "USER",
        })
        .returning();
      userRow = insertedUser!;
    }

    const existingMember = await db
      .select({ id: storeMemberships.id })
      .from(storeMemberships)
      .where(
        and(eq(storeMemberships.storeId, auth.storeId), eq(storeMemberships.userId, userRow.id))
      )
      .limit(1);

    if (existingMember.length > 0) {
      return { error: apiError(409, "ALREADY_MEMBER", "User is already a member of this store") };
    }

    const [membership] = await db
      .insert(storeMemberships)
      .values({
        storeId: auth.storeId,
        userId: userRow.id,
        role: body.role!,
        status: "ACTIVE",
        invitedByUserId: auth.ctx.user.id,
      })
      .returning();

    return { membership: membership!, user: { id: userRow.id, name: userRow.name, email: userRow.email } };
  });

  if ("error" in created && created.error) return created.error;

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: "STAFF_MEMBER_ADDED",
    entityType: "store_membership",
    entityId: created.membership.id,
    payload: { email: emailNorm, role: body.role },
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireStoreAuth(req, "staff:manage", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = (await req.json()) as {
    membershipId?: string;
    role?: StoreRole;
    status?: "ACTIVE" | "DISABLED";
  };

  if (!body.membershipId) return apiError(400, "MISSING_ID", "membershipId is required");

  const [updated] = await withPlatformTransaction(async (db) => {
    return db
      .update(storeMemberships)
      .set({
        ...(body.role ? { role: body.role } : {}),
        ...(body.status ? { status: body.status } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(storeMemberships.id, body.membershipId!),
          eq(storeMemberships.storeId, auth.storeId)
        )
      )
      .returning();
  });

  if (!updated) return apiError(404, "NOT_FOUND", "Staff member not found");
  return NextResponse.json({ membership: updated });
}
