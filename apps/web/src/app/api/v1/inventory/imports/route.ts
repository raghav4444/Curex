import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { withTenantTransaction, importJobs, medicines } from "@aetherrx/database";
import {
  parseImportSpreadsheetBuffer,
  validateImportRows,
  commitValidatedImportRows,
} from "@aetherrx/inventory";
import { apiError, requireStoreAuth } from "@/lib/http";

export async function GET(req: Request) {
  const auth = await requireStoreAuth(req, "inventory:import");
  if (!auth.ok) return auth.response;

  const jobs = await withTenantTransaction(auth.storeId, async (tx) => {
    return tx
      .select({
        id: importJobs.id,
        fileName: importJobs.fileName,
        status: importJobs.status,
        totalRows: importJobs.totalRows,
        validRows: importJobs.validRows,
        errorRows: importJobs.errorRows,
        duplicateRows: importJobs.duplicateRows,
        errorsPreview: importJobs.errorsPreview,
        completedAt: importJobs.completedAt,
        createdAt: importJobs.createdAt,
      })
      .from(importJobs)
      .where(eq(importJobs.storeId, auth.storeId))
      .orderBy(desc(importJobs.createdAt))
      .limit(15);
  });

  return NextResponse.json({ jobs });
}

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "inventory:import", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const contentType = req.headers.get("content-type") ?? "";
  let fileBuffer: Buffer;
  let fileName = "import.csv";
  let columnMapping: Record<string, string> | undefined;
  let mode: "preview" | "commit" | "queue" = "preview";
  let idempotencyKey = `imp-${crypto.randomUUID()}`;

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return apiError(400, "MISSING_FILE", "Upload a CSV or XLSX file under field 'file'");
    }
    fileName = file.name;
    fileBuffer = Buffer.from(await file.arrayBuffer());
    const mappingStr = formData.get("columnMapping");
    if (typeof mappingStr === "string" && mappingStr.trim()) {
      columnMapping = JSON.parse(mappingStr) as Record<string, string>;
    }
    const modeField = formData.get("mode");
    if (modeField === "commit" || modeField === "queue") mode = modeField;
    const idempField = formData.get("idempotencyKey");
    if (typeof idempField === "string" && idempField.trim()) idempotencyKey = idempField.trim();
  } else {
    const body = (await req.json()) as {
      csvText?: string;
      fileName?: string;
      columnMapping?: Record<string, string>;
      mode?: "preview" | "commit" | "queue";
      idempotencyKey?: string;
    };
    if (!body.csvText) return apiError(400, "MISSING_DATA", "Provide csvText or multipart file");
    fileName = body.fileName ?? "import.csv";
    fileBuffer = Buffer.from(body.csvText, "utf8");
    columnMapping = body.columnMapping;
    mode = body.mode ?? "preview";
    if (body.idempotencyKey) idempotencyKey = body.idempotencyKey;
  }

  const parsedSheet = parseImportSpreadsheetBuffer(fileBuffer, fileName);
  const existingSkus = await withTenantTransaction(auth.storeId, async (tx) => {
    const rows = await tx
      .select({ sku: medicines.sku })
      .from(medicines)
      .where(eq(medicines.storeId, auth.storeId));
    return new Set(rows.map((r) => r.sku.toUpperCase()));
  });

  const preview = validateImportRows({
    headers: parsedSheet.headers,
    rows: parsedSheet.rows,
    columnMapping,
    existingSkus,
  });

  if (mode === "preview") {
    return NextResponse.json({
      mode: "preview",
      fileName,
      ...preview,
    });
  }

  if (preview.validRows.length === 0) {
    return apiError(
      400,
      "NO_VALID_IMPORT_ROWS",
      "No valid rows available to import; inspect row validation errors.",
      { errors: preview.errors }
    );
  }

  // Record import job with idempotency protection
  const jobRecord = await withTenantTransaction(auth.storeId, async (tx) => {
    const [job] = await tx
      .insert(importJobs)
      .values({
        storeId: auth.storeId,
        createdByUserId: auth.ctx.user.id,
        fileName,
        status: mode === "queue" ? "QUEUED" : "PROCESSING",
        idempotencyKey,
        totalRows: preview.totalRows,
        validRows: preview.validRows.length,
        errorRows: preview.errors.length,
        duplicateRows: preview.duplicateRowsCount,
        columnMapping: preview.suggestedMapping,
        errorsPreview: preview.errors.slice(0, 50),
        rawRowsJson: preview.validRows as unknown as Array<Record<string, unknown>>,
      })
      .onConflictDoNothing()
      .returning();
    return job ?? null;
  });

  if (!jobRecord) {
    return NextResponse.json({
      mode,
      deduplicated: true,
      message: "Import job with this idempotencyKey was already recorded.",
    });
  }

  if (mode === "queue") {
    return NextResponse.json(
      { mode: "queue", jobId: jobRecord.id, status: "QUEUED", preview },
      { status: 202 }
    );
  }

  const commitSummary = await commitValidatedImportRows({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "INVENTORY_STAFF",
    rows: preview.validRows,
    idempotencyKey,
  });

  await withTenantTransaction(auth.storeId, async (tx) => {
    await tx
      .update(importJobs)
      .set({ status: "COMPLETED", completedAt: new Date() })
      .where(eq(importJobs.id, jobRecord.id));
  });

  return NextResponse.json(
    {
      mode: "commit",
      jobId: jobRecord.id,
      status: "COMPLETED",
      ...commitSummary,
      errorRows: preview.errors.length,
      errors: preview.errors,
    },
    { status: 201 }
  );
}
