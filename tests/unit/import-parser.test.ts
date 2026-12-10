import { describe, expect, it } from "vitest";
import {
  parseImportSpreadsheetBuffer,
  validateImportRows,
  createXlsxTestBuffer,
} from "@aetherrx/inventory";

describe("Bulk CSV & XLSX import mapper & row validation", () => {
  it("auto-maps synonym columns, detects duplicates, and catches selling > MRP violations", () => {
    const csv = [
      "item_code,medicine_name,brand,form,strength,pack_size,schedule,mrp,selling_price,purchase_price,batch_no,exp_date,qty",
      "MED-001,Dolo 650,Micro Labs,Tablet,650 mg,Strip of 15,OTC,33.60,31.00,22.00,DL01,2028-04-01,100",
      "MED-001,Dolo 650,Micro Labs,Tablet,650 mg,Strip of 15,OTC,33.60,31.00,22.00,DL01,2028-04-01,50",
      "MED-002,Invalid Price Med,Cipla,Tablet,10 mg,Strip of 10,SCHEDULE_H,100.00,125.00,70.00,CP01,2028-05-01,20",
      "MED-003,Good Indian Date,USV,Tablet,500 mg,Strip of 20,SCHEDULE_H,50.00,45.00,32.00,US01,15/08/2028,40",
    ].join("\n");

    const parsed = parseImportSpreadsheetBuffer(Buffer.from(csv, "utf8"), "stock.csv");
    const preview = validateImportRows({
      headers: parsed.headers,
      rows: parsed.rows,
      existingSkus: new Set(["MED-001"]),
    });

    expect(preview.totalRows).toBe(4);
    expect(preview.validRows).toHaveLength(2);
    expect(preview.validRows[0]?.isExistingSku).toBe(true);
    expect(preview.validRows[1]?.expiryDate).toBe("2028-08-15");
    expect(preview.duplicateRowsCount).toBe(1);
    expect(preview.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rowNumber: 3, field: "batchNumber" }),
        expect.objectContaining({ rowNumber: 4, field: "sellingPriceInr" }),
      ])
    );
  });

  it("parses genuine XLSX spreadsheet buffers accurately", () => {
    const buf = createXlsxTestBuffer([
      {
        sku: "XLS-101",
        name: "Montair LC",
        brand: "Cipla",
        form: "Tablet",
        strength: "10 mg",
        pack_size: "Strip of 15",
        mrp: 312,
        selling_price: 280,
        purchase_price: 199,
        batch_number: "MX90",
        expiry_date: "2028-11-30",
        quantity: 60,
      },
    ]);

    const parsed = parseImportSpreadsheetBuffer(buf, "inventory.xlsx");
    const preview = validateImportRows({
      headers: parsed.headers,
      rows: parsed.rows,
      existingSkus: new Set(),
    });

    expect(preview.errors).toHaveLength(0);
    expect(preview.validRows).toHaveLength(1);
    expect(preview.validRows[0]?.sku).toBe("XLS-101");
    expect(preview.validRows[0]?.mrpPaise).toBe(31200);
  });
});
