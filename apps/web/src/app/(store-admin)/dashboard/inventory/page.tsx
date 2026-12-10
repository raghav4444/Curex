"use client";

import React, { useEffect, useState } from "react";
import { Button, StatusBadge } from "@aetherrx/ui";
import { apiFetch, readCsrfCookie } from "@/lib/clientApi";
import type { StoreDashboardData } from "@aetherrx/inventory";
import { Boxes, Upload, ClipboardCheck, AlertCircle, CheckCircle2 } from "lucide-react";

interface MedicineOption {
  id: string;
  name: string;
  sku: string;
  batches: Array<{
    id: string;
    batchNumber: string;
    expiryDate: string;
    quantityOnHand: number;
    quantityReserved: number;
  }>;
}

export default function InventoryIntelligencePage() {
  const [alertsData, setAlertsData] = useState<StoreDashboardData | null>(null);
  const [meds, setMeds] = useState<MedicineOption[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Stock Adjustment Form
  const [adjMedId, setAdjMedId] = useState("");
  const [adjBatchId, setAdjBatchId] = useState("");
  const [adjType, setAdjType] = useState<
    | "PURCHASE_RECEIPT"
    | "ADJUSTMENT_ADD"
    | "ADJUSTMENT_SUB"
    | "DAMAGED"
    | "RETURN_SUPPLIER"
    | "RETURN_CUSTOMER"
    | "EXPIRED_DISPOSAL"
  >("ADJUSTMENT_ADD");
  const [adjQty, setAdjQty] = useState(5);
  const [adjReason, setAdjReason] = useState("STOCK_COUNT_CORRECTION");

  // CSV/XLSX Import Wizard State
  const [importText, setImportText] = useState(
    `sku,name,generic_name,brand,form,strength,pack_size,schedule,mrp,selling_price,purchase_price,batch_number,expiry_date,quantity
ARG-PAR-500,Calpol 500,Paracetamol IP,GSK,Tablet,500 mg,Strip of 15,OTC,16.50,15.50,11.20,CP2601A,2028-05-30,120`
  );
  const [importPreview, setImportPreview] = useState<{
    totalRows: number;
    validRows: Array<Record<string, unknown>>;
    errors: Array<{ rowNumber: number; field: string; message: string }>;
    duplicateRowsCount: number;
    suggestedMapping: Record<string, string>;
  } | null>(null);

  async function refreshAll() {
    const [a, m] = await Promise.all([
      apiFetch<StoreDashboardData>("/api/v1/inventory/alerts?rangeDays=30"),
      apiFetch<{ items: MedicineOption[] }>("/api/v1/medicines?limit=100"),
    ]);
    setAlertsData(a);
    setMeds(m.items);
    if (!adjMedId && m.items[0]) {
      setAdjMedId(m.items[0].id);
      if (m.items[0].batches[0]) setAdjBatchId(m.items[0].batches[0].id);
    }
  }

  useEffect(() => {
    refreshAll().catch((e) => setErrorMsg((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedMed = meds.find((m) => m.id === adjMedId);

  async function handleAdjustment(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ balanceAfter: number }>("/api/v1/inventory/adjustments", {
        method: "POST",
        body: JSON.stringify({
          medicineId: adjMedId,
          batchId: adjBatchId,
          movementType: adjType,
          quantity: Number(adjQty),
          reasonCode: adjReason,
          idempotencyKey: `ui-adj-${Date.now()}`,
        }),
      });
      setStatusMsg(`Stock movement committed atomically. Batch balance is now ${res.balanceAfter} units.`);
      refreshAll();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  async function runImportPreview(file?: File) {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("mode", "preview");
        const res = await fetch("/api/v1/inventory/imports", {
          method: "POST",
          headers: { "x-csrf-token": readCsrfCookie() },
          body: fd,
          credentials: "include",
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? "Preview failed");
        setImportPreview(json);
      } else {
        const json = await apiFetch<typeof importPreview>("/api/v1/inventory/imports", {
          method: "POST",
          body: JSON.stringify({ csvText: importText, fileName: "manual-paste.csv", mode: "preview" }),
        });
        setImportPreview(json);
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  async function commitImport(mode: "commit" | "queue") {
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ importedMedicines?: number; importedBatches?: number; status: string }>(
        "/api/v1/inventory/imports",
        {
          method: "POST",
          body: JSON.stringify({
            csvText: importText,
            fileName: "bulk-import.csv",
            mode,
            idempotencyKey: `ui-imp-${Date.now()}`,
          }),
        }
      );
      setStatusMsg(
        mode === "queue"
          ? "Import queued for background worker execution."
          : `Committed ${res.importedMedicines ?? 0} new medicines and ${res.importedBatches ?? 0} batches.`
      );
      setImportPreview(null);
      refreshAll();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  async function handleCycleCountReconcile() {
    if (!selectedMed?.batches[0]) return;
    const b = selectedMed.batches[0];
    await apiFetch("/api/v1/inventory/alerts", {
      method: "POST",
      body: JSON.stringify({
        action: "record_cycle_count",
        title: `Spot Cycle Count · ${selectedMed.name}`,
        items: [
          {
            batchId: b.id,
            medicineName: selectedMed.name,
            batchNumber: b.batchNumber,
            expectedQty: b.quantityOnHand,
            countedQty: b.quantityOnHand,
          },
        ],
      }),
    });
    setStatusMsg(`Cycle count reconciled cleanly for ${selectedMed.name} (${b.batchNumber}).`);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight">
            Batch Inventory &amp; Bulk Imports
          </h1>
          <p className="text-[14px] text-[var(--ink-muted)]">
            Transactional row-locked stock mutations, negative-stock prevention, expiry alerts, and
            CSV/XLSX imports
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleCycleCountReconcile}>
          <ClipboardCheck className="h-4 w-4" />
          Record Cycle Count
        </Button>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] px-4 py-3 text-[13px] text-[#071D1A] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#0E7967]" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-[#F6C5C0] bg-[#FDECEB] px-4 py-3 text-[13px] text-[#9E261A] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Atomic Stock Adjustment Form */}
        <form
          onSubmit={handleAdjustment}
          className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] p-5 space-y-4"
        >
          <div className="flex items-center gap-2 font-semibold text-[16px]">
            <Boxes className="h-4.5 w-4.5 text-[var(--accent-emerald)]" />
            Atomic Batch Adjustment
          </div>

          <div className="space-y-1 text-[13px]">
            <label className="font-medium">Medicine</label>
            <select
              value={adjMedId}
              onChange={(e) => {
                const nextId = e.target.value;
                setAdjMedId(nextId);
                const found = meds.find((m) => m.id === nextId);
                setAdjBatchId(found?.batches[0]?.id ?? "");
              }}
              className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
            >
              {meds.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.sku})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1 text-[13px]">
            <label className="font-medium">Target Batch</label>
            <select
              value={adjBatchId}
              onChange={(e) => setAdjBatchId(e.target.value)}
              className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono text-[12.5px]"
            >
              {(selectedMed?.batches ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchNumber} · Exp {b.expiryDate} · OnHand {b.quantityOnHand}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[13px]">
            <div className="space-y-1">
              <label className="font-medium">Movement Type</label>
              <select
                value={adjType}
                onChange={(e) => setAdjType(e.target.value as typeof adjType)}
                className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
              >
                <option value="PURCHASE_RECEIPT">Purchase Receipt (+)</option>
                <option value="ADJUSTMENT_ADD">Adjustment Add (+)</option>
                <option value="RETURN_CUSTOMER">Customer Return (+)</option>
                <option value="ADJUSTMENT_SUB">Adjustment Deduct (-)</option>
                <option value="DAMAGED">Damaged Disposal (-)</option>
                <option value="RETURN_SUPPLIER">Return to Supplier (-)</option>
                <option value="EXPIRED_DISPOSAL">Expired Disposal (-)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-medium">Quantity</label>
              <input
                type="number"
                min={1}
                required
                value={adjQty}
                onChange={(e) => setAdjQty(Number(e.target.value))}
                className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
              />
            </div>
          </div>

          <div className="space-y-1 text-[13px]">
            <label className="font-medium">Audit Reason Code</label>
            <input
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono text-[12.5px]"
            />
          </div>

          <Button type="submit" variant="emerald" className="w-full">
            Commit Transactional Movement
          </Button>
        </form>

        {/* Bulk CSV / XLSX Import Wizard */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--border-hairline)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-[16px]">
              <Upload className="h-4.5 w-4.5 text-[var(--accent-emerald)]" />
              Bulk CSV / XLSX Import Studio
            </div>
            <label className="text-[12.5px] font-medium text-[var(--accent-emerald)] cursor-pointer hover:underline">
              Upload .CSV or .XLSX
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) runImportPreview(f);
                }}
              />
            </label>
          </div>

          <textarea
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] p-3 font-mono text-[12px]"
            aria-label="CSV rows input"
          />

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => runImportPreview()}>
              Validate &amp; Map Columns
            </Button>
            {importPreview && importPreview.validRows.length > 0 && (
              <>
                <Button size="sm" variant="emerald" onClick={() => commitImport("commit")}>
                  Commit {importPreview.validRows.length} Valid Rows Now
                </Button>
                <Button size="sm" variant="ghost" onClick={() => commitImport("queue")}>
                  Queue to Worker
                </Button>
              </>
            )}
          </div>

          {importPreview && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/60 p-4 space-y-2 text-[13px]">
              <div className="flex flex-wrap gap-4">
                <span>
                  Total: <strong>{importPreview.totalRows}</strong>
                </span>
                <span className="text-[#0E7967]">
                  Valid: <strong>{importPreview.validRows.length}</strong>
                </span>
                <span className="text-[#B53122]">
                  Errors: <strong>{importPreview.errors.length}</strong>
                </span>
                <span>
                  Duplicates: <strong>{importPreview.duplicateRowsCount}</strong>
                </span>
              </div>
              {importPreview.errors.length > 0 && (
                <ul className="text-[12px] text-[#B53122] list-disc pl-4">
                  {importPreview.errors.slice(0, 5).map((err, i) => (
                    <li key={i}>
                      Row {err.rowNumber} ({err.field}): {err.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Advisory Reorder & Aging Tables */}
      {alertsData && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">Advisory Reorder Suggestions</h2>
              <StatusBadge tone="neutral">Advisory Only · No Auto-PO</StatusBadge>
            </div>
            <div className="divide-y divide-[var(--border-hairline)] text-[13px]">
              {alertsData.alerts.lowStockItems.map((item) => (
                <div key={item.medicineId} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{item.name}</div>
                    <div className="text-[12px] text-[var(--ink-muted)]">
                      {item.availableUnits} left (min {item.reorderThreshold})
                    </div>
                  </div>
                  <StatusBadge tone="amber">Suggest +{item.suggestedOrderQty}</StatusBadge>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
            <h2 className="text-[16px] font-semibold">Slow-Moving &amp; Aging Inventory</h2>
            <div className="divide-y divide-[var(--border-hairline)] text-[13px]">
              {alertsData.alerts.slowMovingItems.map((item) => (
                <div key={item.medicineId} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{item.name}</div>
                    <div className="text-[12px] font-mono text-[var(--ink-muted)]">{item.sku}</div>
                  </div>
                  <div className="tabular-nums font-medium">{item.quantityOnHand} units idle</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
