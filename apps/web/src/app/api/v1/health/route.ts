import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { withPlatformTransaction } from "@aetherrx/database";

export async function GET() {
  try {
    const dbCheck = await withPlatformTransaction(async (db) => {
      const rows = await db.execute(sql`SELECT 1 AS ok, NOW() AS server_time`);
      return rows[0] as { ok: number; server_time: string } | undefined;
    });
    return NextResponse.json({
      status: "ok",
      service: "aetherrx-web",
      database: dbCheck?.ok === 1 ? "connected" : "degraded",
      serverTime: dbCheck?.server_time ?? new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        database: "unreachable",
        message: error instanceof Error ? error.message : "Database error",
      },
      { status: 503 }
    );
  }
}
