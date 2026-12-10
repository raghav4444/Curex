"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button, StatusBadge } from "@aetherrx/ui";
import { formatInrFromPaise } from "@aetherrx/config";
import { apiFetch } from "@/lib/clientApi";
import {
  Search,
  Plus,
  ScanBarcode,
  Archive,
  RotateCcw,
  Sparkles,
  X,
  AlertCircle,
  Pencil,
  Package,
  AlertTriangle,
  Ban,
} from "lucide-react";

interface BatchItem {
  id: string;
  batchNumber: string;
  expiryDate: string;
  quantityOnHand: number;
  quantityReserved: number;
  purchasePricePaise: number;
  mrpPaise: number;
  rackLocation: string | null;
  isDisposed: boolean;
}

interface MedicineRow {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  genericName: string | null;
  brandManufacturer: string;
  categoryId: string | null;
  categoryName: string | null;
  form: string;
  strength: string;
  packSize: string;
  scheduleClass: string;
  prescriptionRequired: boolean;
  mrpPaise: number;
  sellingPricePaise: number;
  purchasePricePaise: number;
  reorderThreshold: number;
  visibility: "PUBLISHED" | "HIDDEN" | "ARCHIVED";
  validAvailable: number;
  totalOnHand: number;
  nearestExpiry: string | null;
  batches: BatchItem[];
}

export default function MedicinesPage() {
  const [items, setItems] = useState<MedicineRow[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [tab, setTab] = useState<"ACTIVE" | "PUBLISHED" | "HIDDEN" | "ARCHIVED">("ACTIVE");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Edit Medicine Modal
  const [editingMed, setEditingMed] = useState<MedicineRow | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    genericName: "",
    brandManufacturer: "",
    categoryId: "",
    form: "Tablet",
    strength: "",
    packSize: "",
    scheduleClass: "OTC",
    mrpInr: "",
    sellingInr: "",
    purchaseInr: "",
    reorderThreshold: "20",
    visibility: "PUBLISHED" as "PUBLISHED" | "HIDDEN" | "ARCHIVED",
  });

  // Add Medicine Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newMed, setNewMed] = useState({
    sku: "",
    barcode: "",
    name: "",
    genericName: "",
    brandManufacturer: "",
    form: "Tablet",
    strength: "",
    packSize: "Strip of 10 tablets",
    scheduleClass: "OTC",
    mrpInr: "120",
    sellingInr: "108",
    purchaseInr: "82",
    reorderThreshold: "20",
    batchNumber: "",
    expiryDate: "2028-06-30",
    initialQuantity: "50",
  });

  // FEFO Advisory Modal
  const [fefoMed, setFefoMed] = useState<MedicineRow | null>(null);
  const [fefoQty, setFefoQty] = useState(12);
  const [fefoResult, setFefoResult] = useState<{
    allocatedQuantity: number;
    unfulfilledQuantity: number;
    note: string;
    allocations: Array<{
      batchNumber: string;
      expiryDate: string;
      suggestedQuantity: number;
      daysUntilExpiry: number;
    }>;
  } | null>(null);

  // Camera Barcode Scanner Modal
  const [scannerOpen, setScannerOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [scannerStatus, setScannerStatus] = useState("Point camera at GS1/EAN medicine barcode or enter manually.");

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        items: MedicineRow[];
        categories: Array<{ id: string; name: string }>;
      }>(`/api/v1/medicines?q=${encodeURIComponent(search)}&visibility=${tab}&limit=100`);
      setItems(res.items);
      setCategories(res.categories);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search, tab]);

  useEffect(() => {
    const t = setTimeout(loadMedicines, 180);
    return () => clearTimeout(t);
  }, [loadMedicines]);

  useEffect(() => {
    if (!scannerOpen) return;
    let stream: MediaStream | null = null;
    let active = true;
    async function startCam() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerStatus("Camera not available in this browser; enter barcode below.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (videoRef.current && active) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          if ("BarcodeDetector" in window) {
            // @ts-expect-error Browser BarcodeDetector API
            const detector = new window.BarcodeDetector({ formats: ["ean_13", "code_128", "qr_code"] });
            const tick = async () => {
              if (!active || !videoRef.current) return;
              try {
                const codes = await detector.detect(videoRef.current);
                if (codes[0]?.rawValue) {
                  setSearch(codes[0].rawValue);
                  setScannerOpen(false);
                  setToast(`Scanned barcode: ${codes[0].rawValue}`);
                  return;
                }
              } catch {}
              requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          } else {
            setScannerStatus("Live preview active; type barcode if BarcodeDetector API is unsupported.");
          }
        }
      } catch {
        setScannerStatus("Camera permission unavailable; enter barcode manually below.");
      }
    }
    startCam();
    return () => {
      active = false;
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [scannerOpen]);

  async function handleCreateMedicine(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const mrpPaise = Math.round(Number(newMed.mrpInr) * 100);
      const sellingPricePaise = Math.round(Number(newMed.sellingInr) * 100);
      const purchasePricePaise = Math.round(Number(newMed.purchaseInr) * 100);

      await apiFetch("/api/v1/medicines", {
        method: "POST",
        body: JSON.stringify({
          sku: newMed.sku.trim().toUpperCase(),
          barcode: newMed.barcode.trim() || null,
          name: newMed.name.trim(),
          genericName: newMed.genericName.trim() || null,
          brandManufacturer: newMed.brandManufacturer.trim(),
          form: newMed.form,
          strength: newMed.strength.trim(),
          packSize: newMed.packSize.trim(),
          scheduleClass: newMed.scheduleClass,
          prescriptionRequired: newMed.scheduleClass.startsWith("SCHEDULE_H") || newMed.scheduleClass === "SCHEDULE_X",
          mrpPaise,
          sellingPricePaise,
          purchasePricePaise,
          reorderThreshold: Number(newMed.reorderThreshold),
          initialBatch: newMed.batchNumber.trim()
            ? {
                batchNumber: newMed.batchNumber.trim().toUpperCase(),
                expiryDate: newMed.expiryDate,
                quantityOnHand: Number(newMed.initialQuantity),
                purchasePricePaise,
                mrpPaise,
              }
            : undefined,
        }),
      });
      setCreateOpen(false);
      setToast(`Created medicine ${newMed.name} cleanly.`);
      loadMedicines();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function toggleArchive(med: MedicineRow) {
    const isArchived = med.visibility === "ARCHIVED";
    await apiFetch(`/api/v1/medicines/${med.id}`, {
      method: "PATCH",
      body: JSON.stringify(isArchived ? { restore: true } : { visibility: "ARCHIVED" }),
    });
    setToast(isArchived ? `Restored ${med.name}` : `Archived ${med.name}`);
    loadMedicines();
  }

  function openEditModal(med: MedicineRow) {
    setEditingMed(med);
    setError(null);
    setEditForm({
      name: med.name,
      genericName: med.genericName ?? "",
      brandManufacturer: med.brandManufacturer,
      categoryId: med.categoryId ?? "",
      form: med.form,
      strength: med.strength,
      packSize: med.packSize,
      scheduleClass: med.scheduleClass,
      mrpInr: String(Number((med.mrpPaise / 100).toFixed(2))),
      sellingInr: String(Number((med.sellingPricePaise / 100).toFixed(2))),
      purchaseInr: String(Number((med.purchasePricePaise / 100).toFixed(2))),
      reorderThreshold: String(med.reorderThreshold),
      visibility: med.visibility,
    });
  }

  async function handleEditMedicine(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMed) return;
    setError(null);
    try {
      const mrpPaise = Math.round(Number(editForm.mrpInr) * 100);
      const sellingPricePaise = Math.round(Number(editForm.sellingInr) * 100);
      const purchasePricePaise = Math.round(Number(editForm.purchaseInr) * 100);

      await apiFetch(`/api/v1/medicines/${editingMed.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editForm.name.trim(),
          genericName: editForm.genericName.trim() || null,
          brandManufacturer: editForm.brandManufacturer.trim(),
          categoryId: editForm.categoryId || null,
          form: editForm.form,
          strength: editForm.strength.trim(),
          packSize: editForm.packSize.trim(),
          scheduleClass: editForm.scheduleClass,
          prescriptionRequired:
            editForm.scheduleClass.startsWith("SCHEDULE_H") ||
            editForm.scheduleClass === "SCHEDULE_X",
          mrpPaise,
          sellingPricePaise,
          purchasePricePaise,
          reorderThreshold: Number(editForm.reorderThreshold),
          visibility: editForm.visibility,
        }),
      });
      setToast(`Updated ${editForm.name} cleanly.`);
      setEditingMed(null);
      loadMedicines();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function openFefoAdvisor(med: MedicineRow, qty = fefoQty) {
    setFefoMed(med);
    setFefoQty(qty);
    const res = await apiFetch<typeof fefoResult>(
      `/api/v1/inventory/fefo?medicineId=${med.id}&qty=${qty}`
    );
    setFefoResult(res);
  }

  const displayedItems =
    selectedCategory === "ALL"
      ? items
      : items.filter((m) => m.categoryId === selectedCategory);
  const lowStockItemsCount = items.filter(
    (m) => m.validAvailable > 0 && m.validAvailable <= m.reorderThreshold
  ).length;
  const outOfStockItemsCount = items.filter((m) => m.validAvailable === 0).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight">Medicine Catalog</h1>
          <p className="text-[14px] text-[var(--ink-muted)]">
            {items.length} loaded · {categories.length} therapeutic categories · Purchase cost is
            admin-only
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setScannerOpen(true)}>
            <ScanBarcode className="h-4 w-4" />
            Scan Barcode
          </Button>
          <Button variant="emerald" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Medicine
          </Button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] px-4 py-2.5 text-[13px] text-[#071D1A] flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#F6C5C0] bg-[#FDECEB] px-4 py-3 text-[13px] text-[#9E261A] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Strip matching Product List Design */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-[12px] text-[var(--ink-muted)]">Total Products</div>
            <div className="text-[22px] sm:text-[26px] font-semibold tabular-nums">
              {items.length}
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-[#E3F5EF] text-[#0E7967] flex items-center justify-center shrink-0">
            <Package className="h-4.5 w-4.5" />
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-[12px] text-[var(--ink-muted)]">Low Stock Items</div>
            <div className="text-[22px] sm:text-[26px] font-semibold tabular-nums text-[#A05B06]">
              {lowStockItemsCount}
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-[#FDF2D8] text-[#A05B06] flex items-center justify-center shrink-0">
            <AlertTriangle className="h-4.5 w-4.5" />
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-[12px] text-[var(--ink-muted)]">Out of Stock</div>
            <div className="text-[22px] sm:text-[26px] font-semibold tabular-nums text-[#B53122]">
              {outOfStockItemsCount}
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-[#FDECEB] text-[#B53122] flex items-center justify-center shrink-0">
            <Ban className="h-4.5 w-4.5" />
          </div>
        </div>
      </div>

      {/* Category Bento Filter Grid */}
      {categories.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <button
            type="button"
            data-testid="category-bento-all"
            onClick={() => setSelectedCategory("ALL")}
            className={`text-left rounded-2xl border p-4 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
              selectedCategory === "ALL"
                ? "bg-[#071D1A] border-[#071D1A] text-[#EFF8F4]"
                : "bg-[var(--bg-sheet)] border-[var(--border-hairline)] hover:border-[#0E7967]"
            }`}
          >
            <div className="min-w-0">
              <div className="text-[12px] opacity-75 truncate">All Categories</div>
              <div className="text-[20px] font-semibold tabular-nums">{items.length}</div>
            </div>
            <span
              className={`h-8 w-8 rounded-xl flex items-center justify-center text-[12px] font-semibold ${
                selectedCategory === "ALL"
                  ? "bg-[#C7F36B] text-[#071D1A]"
                  : "bg-[var(--bg-frame)] text-[var(--ink-primary)]"
              }`}
            >
              All
            </span>
          </button>

          {categories.map((cat) => {
            const catCount = items.filter((m) => m.categoryId === cat.id).length;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`category-bento-${cat.id}`}
                onClick={() => setSelectedCategory(cat.id)}
                className={`text-left rounded-2xl border p-4 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? "bg-[#071D1A] border-[#071D1A] text-[#EFF8F4]"
                    : "bg-[var(--bg-sheet)] border-[var(--border-hairline)] hover:border-[#0E7967]"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[12.5px] font-medium truncate">{cat.name}</div>
                  <div className="text-[20px] font-semibold tabular-nums mt-0.5">{catCount}</div>
                </div>
                <span
                  className={`shrink-0 h-8 w-8 rounded-xl flex items-center justify-center text-[12px] font-semibold tabular-nums ${
                    active
                      ? "bg-[#C7F36B] text-[#071D1A]"
                      : "bg-[#E3F5EF] text-[#0E7967]"
                  }`}
                >
                  {catCount}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Tabs + Search Toolbar */}
      <div className="space-y-4">
        <div className="border-b border-[var(--border-hairline)] flex gap-6 text-[14px]">
          {(["ACTIVE", "PUBLISHED", "HIDDEN", "ARCHIVED"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`pb-2.5 font-medium border-b-2 transition-colors cursor-pointer ${
                tab === t
                  ? "border-[#0E7967] text-[var(--ink-primary)]"
                  : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {t === "ACTIVE" ? "All Active" : t.charAt(0) + t.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="h-4 w-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, salt, SKU, or barcode..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] text-[13.5px]"
            />
          </div>
          <div className="text-[13px] text-[var(--ink-muted)] tabular-nums">
            {displayedItems.length} products shown
          </div>
        </div>
      </div>

      {/* Opaque High-Readability Inventory Table (No Blur) */}
      <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-2xl bg-[var(--bg-sheet)]">
        <table className="w-full text-[13.5px] border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] text-left text-[12px] text-[var(--ink-muted)]">
              <th className="py-3 px-4 font-medium">Medicine &amp; Salt</th>
              <th className="py-3 px-3 font-medium">SKU / Form</th>
              <th className="py-3 px-3 font-medium">Schedule</th>
              <th className="py-3 px-3 font-medium text-right">Cost (Private)</th>
              <th className="py-3 px-3 font-medium text-right">Selling / MRP</th>
              <th className="py-3 px-3 font-medium text-right">Available</th>
              <th className="py-3 px-3 font-medium">FEFO Expiry</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {loading && displayedItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-[var(--ink-muted)]">
                  Loading catalog from PostgreSQL...
                </td>
              </tr>
            ) : displayedItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-[var(--ink-muted)]">
                  No medicines match this filter.
                </td>
              </tr>
            ) : (
              displayedItems.map((med) => {
                const isLow = med.validAvailable <= med.reorderThreshold;
                return (
                  <tr key={med.id} className="hover:bg-[var(--bg-frame)]/50">
                    <td className="py-3 px-4">
                      <div className="font-medium">{med.name}</div>
                      <div className="text-[12px] text-[var(--ink-muted)]">
                        {med.genericName || med.brandManufacturer} · {med.strength}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-mono text-[12px]">{med.sku}</div>
                      <div className="text-[12px] text-[var(--ink-muted)]">
                        {med.form} · {med.packSize}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        tone={
                          med.scheduleClass === "SCHEDULE_H1" || med.scheduleClass === "SCHEDULE_X"
                            ? "danger"
                            : med.prescriptionRequired
                            ? "amber"
                            : "neutral"
                        }
                      >
                        {med.scheduleClass.replace("_", " ")}
                      </StatusBadge>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[var(--ink-muted)]">
                      {formatInrFromPaise(med.purchasePricePaise)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      <div className="font-medium">{formatInrFromPaise(med.sellingPricePaise)}</div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        MRP {formatInrFromPaise(med.mrpPaise)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      <span
                        className={`font-semibold ${
                          med.validAvailable === 0
                            ? "text-[#B53122]"
                            : isLow
                            ? "text-[#A05B06]"
                            : "text-[#0E7967]"
                        }`}
                      >
                        {med.validAvailable}
                      </span>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        min {med.reorderThreshold}
                      </div>
                    </td>
                    <td className="py-3 px-3 tabular-nums text-[12.5px]">
                      {med.nearestExpiry ?? "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(med)}
                          title="Edit Medicine"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openFefoAdvisor(med, 10)}
                          title="FEFO Pick Recommendation"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#0E7967]" />
                          FEFO
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleArchive(med)}
                          title={med.visibility === "ARCHIVED" ? "Restore" : "Archive"}
                        >
                          {med.visibility === "ARCHIVED" ? (
                            <RotateCcw className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add Medicine Drawer / Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateMedicine}
            className="w-full max-w-[680px] max-h-[90vh] overflow-y-auto rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[19px] font-semibold">Add Medicine &amp; Initial Batch</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5 text-[13px]">
              <div className="space-y-1">
                <label className="font-medium">SKU Code *</label>
                <input
                  required
                  value={newMed.sku}
                  onChange={(e) => setNewMed({ ...newMed, sku: e.target.value })}
                  placeholder="ARG-MET-850"
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Medicine Name *</label>
                <input
                  required
                  value={newMed.name}
                  onChange={(e) => setNewMed({ ...newMed, name: e.target.value })}
                  placeholder="Glycomet 850"
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Generic / Salt</label>
                <input
                  value={newMed.genericName}
                  onChange={(e) => setNewMed({ ...newMed, genericName: e.target.value })}
                  placeholder="Metformin Hydrochloride"
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Manufacturer *</label>
                <input
                  required
                  value={newMed.brandManufacturer}
                  onChange={(e) => setNewMed({ ...newMed, brandManufacturer: e.target.value })}
                  placeholder="USV Private Limited"
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Strength *</label>
                <input
                  required
                  value={newMed.strength}
                  onChange={(e) => setNewMed({ ...newMed, strength: e.target.value })}
                  placeholder="850 mg"
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Dosage Form &amp; Schedule</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newMed.form}
                    onChange={(e) => setNewMed({ ...newMed, form: e.target.value })}
                    className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
                  >
                    <option>Tablet</option>
                    <option>Capsule</option>
                    <option>Syrup</option>
                    <option>Injection</option>
                    <option>Inhaler</option>
                    <option>Cream</option>
                  </select>
                  <select
                    value={newMed.scheduleClass}
                    onChange={(e) => setNewMed({ ...newMed, scheduleClass: e.target.value })}
                    className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
                  >
                    <option value="OTC">OTC</option>
                    <option value="SCHEDULE_G">Schedule G</option>
                    <option value="SCHEDULE_H">Schedule H</option>
                    <option value="SCHEDULE_H1">Schedule H1</option>
                    <option value="SCHEDULE_X">Schedule X</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div className="space-y-1">
                  <label className="font-medium">MRP (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newMed.mrpInr}
                    onChange={(e) => setNewMed({ ...newMed, mrpInr: e.target.value })}
                    className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium">Selling Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newMed.sellingInr}
                    onChange={(e) => setNewMed({ ...newMed, sellingInr: e.target.value })}
                    className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium">Purchase Cost (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newMed.purchaseInr}
                    onChange={(e) => setNewMed({ ...newMed, purchaseInr: e.target.value })}
                    className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-[var(--border-hairline)] font-semibold">
                Initial Stock Batch
              </div>
              <div className="space-y-1">
                <label className="font-medium">Batch Number</label>
                <input
                  value={newMed.batchNumber}
                  onChange={(e) => setNewMed({ ...newMed, batchNumber: e.target.value })}
                  placeholder="BATCH-2026A"
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-medium">Expiry Date</label>
                  <input
                    type="date"
                    value={newMed.expiryDate}
                    onChange={(e) => setNewMed({ ...newMed, expiryDate: e.target.value })}
                    className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium">Units</label>
                  <input
                    type="number"
                    min={0}
                    value={newMed.initialQuantity}
                    onChange={(e) => setNewMed({ ...newMed, initialQuantity: e.target.value })}
                    className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="emerald">
                Save Medicine &amp; Batch
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Medicine Modal */}
      {editingMed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-medicine-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleEditMedicine}
            className="w-full max-w-[660px] max-h-[90vh] overflow-y-auto rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 id="edit-medicine-title" className="text-[19px] font-semibold">
                  Edit Medicine Details
                </h2>
                <p className="text-[12.5px] font-mono text-[var(--ink-muted)]">
                  SKU: {editingMed.sku}
                </p>
              </div>
              <button type="button" onClick={() => setEditingMed(null)} className="cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5 text-[13px]">
              <div className="space-y-1">
                <label className="font-medium">Medicine Name *</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Generic / Salt</label>
                <input
                  value={editForm.genericName}
                  onChange={(e) => setEditForm({ ...editForm, genericName: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Manufacturer *</label>
                <input
                  required
                  value={editForm.brandManufacturer}
                  onChange={(e) => setEditForm({ ...editForm, brandManufacturer: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Category</label>
                <select
                  value={editForm.categoryId}
                  onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-medium">Strength *</label>
                <input
                  required
                  value={editForm.strength}
                  onChange={(e) => setEditForm({ ...editForm, strength: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Pack Size *</label>
                <input
                  required
                  value={editForm.packSize}
                  onChange={(e) => setEditForm({ ...editForm, packSize: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Form &amp; Schedule</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={editForm.form}
                    onChange={(e) => setEditForm({ ...editForm, form: e.target.value })}
                    className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
                  >
                    <option>Tablet</option>
                    <option>Capsule</option>
                    <option>Syrup</option>
                    <option>Injection</option>
                    <option>Inhaler</option>
                    <option>Cream</option>
                    <option>Drops</option>
                    <option>Powder</option>
                  </select>
                  <select
                    value={editForm.scheduleClass}
                    onChange={(e) => setEditForm({ ...editForm, scheduleClass: e.target.value })}
                    className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
                  >
                    <option value="OTC">OTC</option>
                    <option value="SCHEDULE_G">Schedule G</option>
                    <option value="SCHEDULE_H">Schedule H</option>
                    <option value="SCHEDULE_H1">Schedule H1</option>
                    <option value="SCHEDULE_X">Schedule X</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-medium">Storefront Visibility</label>
                <select
                  value={editForm.visibility}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      visibility: e.target.value as "PUBLISHED" | "HIDDEN" | "ARCHIVED",
                    })
                  }
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
                >
                  <option value="PUBLISHED">Published (Public Storefront)</option>
                  <option value="HIDDEN">Hidden (Admin Only)</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-medium">MRP (₹) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={editForm.mrpInr}
                  onChange={(e) => setEditForm({ ...editForm, mrpInr: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Selling Price (₹) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={editForm.sellingInr}
                  onChange={(e) => setEditForm({ ...editForm, sellingInr: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Purchase Cost (₹ Private) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={editForm.purchaseInr}
                  onChange={(e) => setEditForm({ ...editForm, purchaseInr: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Low Stock Alert Threshold</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={editForm.reorderThreshold}
                  onChange={(e) => setEditForm({ ...editForm, reorderThreshold: e.target.value })}
                  className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" type="button" onClick={() => setEditingMed(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="emerald">
                Save Medicine Changes
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* FEFO Pick Advisor Modal */}
      {fefoMed && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-[520px] rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-[18px] font-semibold">FEFO Advisory Breakdown</h2>
                <p className="text-[13px] text-[var(--ink-muted)]">{fefoMed.name}</p>
              </div>
              <button type="button" onClick={() => setFefoMed(null)} className="cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-3 text-[13px]">
              <label className="font-medium">Units needed:</label>
              <input
                type="number"
                min={1}
                value={fefoQty}
                onChange={(e) => openFefoAdvisor(fefoMed, Math.max(1, Number(e.target.value)))}
                className="w-24 h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
              />
            </div>

            {fefoResult && (
              <div className="space-y-3 text-[13px]">
                <div className="rounded-xl bg-[var(--bg-frame)] p-3 text-[12px] text-[var(--ink-muted)]">
                  {fefoResult.note}
                </div>
                {fefoResult.allocations.length === 0 ? (
                  <div className="text-[#B53122]">No non-expired stock batches available.</div>
                ) : (
                  <div className="space-y-2">
                    {fefoResult.allocations.map((a, idx) => (
                      <div
                        key={a.batchNumber}
                        className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] px-3.5 py-2.5"
                      >
                        <div>
                          <span className="font-mono font-semibold">
                            #{idx + 1} · {a.batchNumber}
                          </span>
                          <div className="text-[12px] text-[var(--ink-muted)]">
                            Exp {a.expiryDate} ({a.daysUntilExpiry}d remaining)
                          </div>
                        </div>
                        <StatusBadge tone="emerald">Pick {a.suggestedQuantity} units</StatusBadge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Device Camera Barcode Scanner Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-[440px] rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold">Barcode Scanner</h2>
              <button type="button" onClick={() => setScannerOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <video
              ref={videoRef}
              muted
              playsInline
              className="w-full aspect-video rounded-xl bg-black object-cover"
            />
            <p className="text-[12.5px] text-[var(--ink-muted)]">{scannerStatus}</p>
            <div className="flex gap-2">
              <input
                placeholder="Or paste barcode (e.g. 8901148250011)"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setSearch((e.target as HTMLInputElement).value);
                    setScannerOpen(false);
                  }
                }}
                className="flex-1 h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono text-[13px]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
