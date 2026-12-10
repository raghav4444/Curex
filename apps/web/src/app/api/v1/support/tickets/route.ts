import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { withPlatformTransaction, supportTickets } from "@aetherrx/database";
import { apiError, getServerAuthContext } from "@/lib/http";

export async function GET() {
  const ctx = await getServerAuthContext();
  if (!ctx) return apiError(401, "UNAUTHORIZED", "Authentication required");

  const rows = await withPlatformTransaction(async (db) => {
    if (ctx.user.platformRole === "SUPER_ADMIN") {
      return db.select().from(supportTickets).orderBy(desc(supportTickets.updatedAt)).limit(50);
    }
    if (!ctx.activeStoreId) return [];
    return db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.storeId, ctx.activeStoreId))
      .orderBy(desc(supportTickets.updatedAt))
      .limit(30);
  });

  return NextResponse.json({ tickets: rows });
}

export async function POST(req: Request) {
  const ctx = await getServerAuthContext();
  if (!ctx || !ctx.activeStoreId) return apiError(401, "UNAUTHORIZED", "Store login required");

  const body = (await req.json()) as {
    subject?: string;
    category?: string;
    priority?: string;
    message?: string;
  };
  if (!body.subject || !body.message) {
    return apiError(400, "VALIDATION_ERROR", "Subject and message are required");
  }

  const now = new Date();
  const ticketNumber = `SUP-${now.getUTCFullYear()}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  const [created] = await withPlatformTransaction(async (db) => {
    return db
      .insert(supportTickets)
      .values({
        storeId: ctx.activeStoreId!,
        createdByUserId: ctx.user.id,
        ticketNumber,
        subject: body.subject!.trim(),
        category: body.category ?? "OPERATIONS",
        priority: body.priority ?? "NORMAL",
        status: "OPEN",
        messages: [
          {
            id: crypto.randomUUID(),
            authorName: ctx.user.name,
            role: ctx.activeStoreRole ?? "STORE_OWNER",
            body: body.message!.trim(),
            createdAt: now.toISOString(),
          },
        ],
      })
      .returning();
  });

  return NextResponse.json({ ticket: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const ctx = await getServerAuthContext();
  if (!ctx) return apiError(401, "UNAUTHORIZED", "Authentication required");

  const body = (await req.json()) as {
    id?: string;
    status?: "OPEN" | "IN_PROGRESS" | "ESCALATED" | "RESOLVED";
    replyBody?: string;
  };
  if (!body.id) return apiError(400, "MISSING_ID", "Ticket id required");

  const updated = await withPlatformTransaction(async (db) => {
    const existingRows = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.id, body.id!))
      .limit(1);
    const ticket = existingRows[0];
    if (!ticket) return null;
    if (ctx.user.platformRole !== "SUPER_ADMIN" && ticket.storeId !== ctx.activeStoreId) {
      return "FORBIDDEN" as const;
    }

    const nextMessages = [...ticket.messages];
    if (body.replyBody?.trim()) {
      nextMessages.push({
        id: crypto.randomUUID(),
        authorName: ctx.user.name,
        role: ctx.user.platformRole === "SUPER_ADMIN" ? "SUPER_ADMIN" : ctx.activeStoreRole ?? "USER",
        body: body.replyBody.trim(),
        createdAt: new Date().toISOString(),
      });
    }

    const [row] = await db
      .update(supportTickets)
      .set({
        ...(body.status ? { status: body.status } : {}),
        messages: nextMessages,
        updatedAt: new Date(),
      })
      .where(eq(supportTickets.id, ticket.id))
      .returning();
    return row!;
  });

  if (updated === "FORBIDDEN") return apiError(403, "FORBIDDEN", "Cross-tenant ticket denied");
  if (!updated) return apiError(404, "NOT_FOUND", "Ticket not found");
  return NextResponse.json({ ticket: updated });
}
