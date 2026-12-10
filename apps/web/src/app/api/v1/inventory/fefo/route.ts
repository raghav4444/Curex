import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { withTenantTransaction, stockBatches } from "@aetherrx/database";
import { calculateFefoAllocations } from "@aetherrx/inventory";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "medicines:read");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const medicineId = url.searchParams.get("medicineId");
  const qty = Math.max(1, Number(url.searchParams.get("qty") ?? 10));

  if (!medicineId) return apiError(400, "MISSING_MEDICINE_ID", "medicineId query param required");

  const batches = await withTenantTransaction(auth.storeId, async (tx) => {
    return tx
      .select()
      .from(stockBatches)
      .where(and(eq(stockBatches.storeId, auth.storeId), eq(stockBatches.medicineId, medicineId)))
      .orderBy(asc(stockBatches.expiryDate));
  });

  const recommendation = calculateFefoAllocations(batches, qty);
  return NextResponse.json(recommendation);
}
