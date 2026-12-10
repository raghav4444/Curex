import { parse as parseCsv } from "csv-parse/sync";
import * as XLSX from "xlsx";

export const CANONICAL_IMPORT_FIELDS = [
  "sku",
  "name",
  "genericName",
  "brandManufacturer",
  "form",
  "strength",
  "packSize",
  "scheduleClass",
  "mrpInr",
  "sellingPriceInr",
  "purchasePriceInr",
  "batchNumber",
  "expiryDate",
  "quantity",
  "reorderThreshold",
] as const;

export type CanonicalImportField = (typeof CANONICAL_IMPORT_FIELDS)[number];

export interface ValidatedImportRow {
  rowNumber: number;
  sku: string;
  name: string;
  genericName: string | null;
  brandManufacturer: string;
  form: string;
  strength: string;
  packSize: string;
  scheduleClass: "OTC" | "SCHEDULE_G" | "SCHEDULE_H" | "SCHEDULE_H1" | "SCHEDULE_X";
  mrpPaise: number;
  sellingPricePaise: number;
  purchasePricePaise: number;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  reorderThreshold: number;
  isExistingSku: boolean;
}

export interface ImportRowError {
  rowNumber: number;
  field: string;
  message: string;
}

export interface ImportValidationPreview {
  detectedHeaders: string[];
  suggestedMapping: Record<string, string>;
  totalRows: number;
  validRows: ValidatedImportRow[];
  errors: ImportRowError[];
  duplicateRowsCount: number;
}

const DEFAULT_HEADER_SYNONYMS: Record<CanonicalImportField, string[]> = {
  sku: ["sku", "item_code", "product_code", "code"],
  name: ["name", "medicine_name", "medicine", "product_name", "item_name"],
  genericName: ["generic_name", "generic", "salt", "composition"],
  brandManufacturer: ["brand", "manufacturer", "brand_manufacturer", "company", "mfg"],
  form: ["form", "dosage_form", "type"],
  strength: ["strength", "dose", "potency"],
  packSize: ["pack_size", "pack", "packaging", "unit_pack"],
  scheduleClass: ["schedule", "schedule_class", "rx_class"],
  mrpInr: ["mrp", "mrp_inr", "max_retail_price"],
  sellingPriceInr: ["selling_price", "selling_price_inr", "price", "sale_price"],
  purchasePriceInr: ["purchase_price", "purchase_price_inr", "cost", "cost_price", "ptr"],
  batchNumber: ["batch", "batch_number", "batch_no", "lot"],
  expiryDate: ["expiry", "expiry_date", "exp_date", "exp"],
  quantity: ["quantity", "qty", "stock", "units", "opening_stock"],
  reorderThreshold: ["reorder_threshold", "min_stock", "threshold"],
};

export function inferColumnMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const normalizedHeaders = headers.map((h) => ({
    original: h,
    norm: h.trim().toLowerCase().replace(/[\s-]+/g, "_"),
  }));

  for (const field of CANONICAL_IMPORT_FIELDS) {
    const synonyms = DEFAULT_HEADER_SYNONYMS[field];
    const match = normalizedHeaders.find(
      (h) => h.norm === field.toLowerCase() || synonyms.includes(h.norm)
    );
    if (match) {
      mapping[field] = match.original;
    }
  }
  return mapping;
}

function normalizeDateString(raw: unknown): string | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const str = String(raw ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  // Support DD/MM/YYYY or DD-MM-YYYY common in Indian distributor sheets
  const dmy = str.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  }
  return null;
}

export function createXlsxTestBuffer(rows: Array<Record<string, unknown>>): Buffer {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Stock");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

export function parseImportSpreadsheetBuffer(
  fileBuffer: Buffer,
  fileName: string
): { headers: string[]; rows: Array<Record<string, unknown>> } {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const workbook = XLSX.read(fileBuffer, { type: "buffer", cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) return { headers: [], rows: [] };
    const sheet = workbook.Sheets[firstSheetName]!;
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    const headers = rows[0] ? Object.keys(rows[0]) : [];
    return { headers, rows };
  }

  const text = fileBuffer.toString("utf8");
  const records = parseCsv(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Array<Record<string, unknown>>;
  const headers = records[0] ? Object.keys(records[0]) : [];
  return { headers, rows: records };
}

export function validateImportRows(params: {
  headers: string[];
  rows: Array<Record<string, unknown>>;
  columnMapping?: Record<string, string>;
  existingSkus: Set<string>;
}): ImportValidationPreview {
  const suggestedMapping =
    params.columnMapping && Object.keys(params.columnMapping).length > 0
      ? params.columnMapping
      : inferColumnMapping(params.headers);

  const validRows: ValidatedImportRow[] = [];
  const errors: ImportRowError[] = [];
  const seenSkuBatchPairs = new Set<string>();
  let duplicateRowsCount = 0;

  params.rows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // Header is row 1
    const getVal = (field: CanonicalImportField): string => {
      const col = suggestedMapping[field];
      if (!col) return "";
      const v = rawRow[col];
      return v === undefined || v === null ? "" : String(v).trim();
    };

    const sku = getVal("sku").toUpperCase();
    const name = getVal("name");
    const brandManufacturer = getVal("brandManufacturer") || "Generic Formulations";
    const form = getVal("form") || "Tablet";
    const strength = getVal("strength") || "Standard";
    const packSize = getVal("packSize") || "1 Pack";
    const genericName = getVal("genericName") || null;
    const batchNumber = getVal("batchNumber").toUpperCase();
    const expiryDate = normalizeDateString(
      suggestedMapping.expiryDate ? rawRow[suggestedMapping.expiryDate] : ""
    );

    const mrpInr = Number(getVal("mrpInr"));
    const sellingInr = Number(getVal("sellingPriceInr") || mrpInr);
    const purchaseInr = Number(getVal("purchasePriceInr") || (sellingInr * 0.72).toFixed(2));
    const quantity = Number(getVal("quantity"));
    const reorderThreshold = Number(getVal("reorderThreshold") || 20);

    const rawSchedule = getVal("scheduleClass").toUpperCase().replace(/\s+/g, "_");
    const validSchedules = new Set(["OTC", "SCHEDULE_G", "SCHEDULE_H", "SCHEDULE_H1", "SCHEDULE_X"]);
    const scheduleClass = (
      validSchedules.has(rawSchedule) ? rawSchedule : "OTC"
    ) as ValidatedImportRow["scheduleClass"];

    let rowHasError = false;
    const pushErr = (field: string, message: string) => {
      rowHasError = true;
      errors.push({ rowNumber, field, message });
    };

    if (!sku || sku.length < 2) pushErr("sku", "SKU code is required");
    if (!name || name.length < 2) pushErr("name", "Medicine name is required");
    if (!batchNumber) pushErr("batchNumber", "Batch number is required");
    if (!expiryDate) pushErr("expiryDate", "Valid YYYY-MM-DD or DD/MM/YYYY expiry date required");
    if (!Number.isFinite(mrpInr) || mrpInr <= 0) pushErr("mrpInr", "MRP must be a positive number");
    if (!Number.isFinite(sellingInr) || sellingInr <= 0) {
      pushErr("sellingPriceInr", "Selling price must be positive");
    } else if (Number.isFinite(mrpInr) && sellingInr > mrpInr) {
      pushErr("sellingPriceInr", "Selling price cannot legally exceed MRP");
    }
    if (!Number.isFinite(purchaseInr) || purchaseInr < 0) {
      pushErr("purchasePriceInr", "Purchase price must be >= 0");
    }
    if (!Number.isInteger(quantity) || quantity < 0) {
      pushErr("quantity", "Quantity must be a non-negative integer");
    }

    if (sku && batchNumber) {
      const pairKey = `${sku}::${batchNumber}`;
      if (seenSkuBatchPairs.has(pairKey)) {
        duplicateRowsCount += 1;
        pushErr("batchNumber", `Duplicate SKU + Batch (${sku} / ${batchNumber}) inside uploaded file`);
      } else {
        seenSkuBatchPairs.add(pairKey);
      }
    }

    if (!rowHasError && expiryDate) {
      validRows.push({
        rowNumber,
        sku,
        name,
        genericName,
        brandManufacturer,
        form,
        strength,
        packSize,
        scheduleClass,
        mrpPaise: Math.round(mrpInr * 100),
        sellingPricePaise: Math.round(sellingInr * 100),
        purchasePricePaise: Math.round(purchaseInr * 100),
        batchNumber,
        expiryDate,
        quantity,
        reorderThreshold: Number.isInteger(reorderThreshold) && reorderThreshold >= 0 ? reorderThreshold : 20,
        isExistingSku: params.existingSkus.has(sku),
      });
    }
  });

  return {
    detectedHeaders: params.headers,
    suggestedMapping,
    totalRows: params.rows.length,
    validRows,
    errors,
    duplicateRowsCount,
  };
}
