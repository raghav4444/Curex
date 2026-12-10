import { NextResponse } from "next/server";
import { stockAdjustmentSchema } from "@aetherrx/validation";
import {
  applyAtomicStockMovement,
  InventoryDomainError,
} from "@aetherrx/inventory";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "inventory:adjust", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid JSON");
  }

  const parsed = stockAdjustmentSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid stock adjustment", parsed.error.flatten());
  }

  try {
    const result = await applyAtomicStockMovement({
      storeId: auth.storeId,
      actorUserId: auth.ctx.user.id,
      actorRole: auth.ctx.activeStoreRole ?? "INVENTORY_STAFF",
      ...parsed.data,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof InventoryDomainError) {
      const status = err.code === "NEGATIVE_STOCK_PREVENTED" ? 409 : 404;
      return apiError(status, err.code, err.message);
    }
    throw err;
  }
}
