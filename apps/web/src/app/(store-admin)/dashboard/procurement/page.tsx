"use client";

import React, { useEffect, useState } from "react";
import { Button, StatusBadge } from "@aetherrx/ui";
import { formatInrFromPaise } from "@aetherrx/config";
import { apiFetch } from "@/lib/clientApi";
import { Truck, Plus, PackageCheck } from "lucide-react";

export default function ProcurementPage() {
  const [suppliers, setSuppliers] = useState<Array<{ id: string; name: string; phone: string; gstin: string | null; leadTimeDays: number }>>([]);
  const [pos, setPos] = useState<Array<{ id: string; poNumber: string; supplierName: string; status: string; totalCostPaise: number; items: Array<{ medicineName: string; quantityOrdered: number }> }>>([]);
  const [meds, setMeds] = useState<Array<{ id: string; name: string; purchasePricePaise: number }>>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const [supForm, setSupForm] = useState({ name: "", phone: "+91-", gstin: "", leadTimeDays: 2 });
  const [poForm, setPoForm] = useState({ supplierId: "", medicineId: "", quantityOrdered: 30, batchNumber: "" });

  async function loadAll() {
    const [s, p, m] = await Promise.all([
      apiFetch<{ suppliers: typeof suppliers }>("/api/v1/suppliers"),
      apiFetch<{ purchaseOrders: typeof pos }>("/api/v1/purchase-orders"),
      apiFetch<{ items: typeof meds }>("/api/v1/medicines?limit=50"),
    ]);
    setSuppliers(s.suppliers);
    setPos(p.purchaseOrders);
    setMeds(m.items);
    if (!poForm.supplierId && s.suppliers[0]) setPoForm((f) => ({ ...f, supplierId: s.suppliers[0]!.id }));
    if (!poForm.medicineId && m.items[0]) setPoForm((f) => ({ ...f, medicineId: m.items[0]!.id }));
  }

  useEffect(() => {
    loadAll().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createSupplier(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/suppliers", { method: "POST", body: JSON.stringify(supForm) });
    setSupForm({ name: "", phone: "+91-", gstin: "", leadTimeDays: 2 });
    setMsg("Supplier added to directory.");
    loadAll();
  }

  async function createPo(e: React.FormEvent) {
    e.preventDefault();
    const med = meds.find((m) => m.id === poForm.medicineId);
    await apiFetch("/api/v1/purchase-orders", {
      method: "POST",
      body: JSON.stringify({
        action: "create",
        supplierId: poForm.supplierId,
        items: [
          {
            medicineId: poForm.medicineId,
            quantityOrdered: Number(poForm.quantityOrdered),
            unitCostPaise: med?.purchasePricePaise ?? 5000,
            batchNumber: poForm.batchNumber || undefined,
          },
        ],
      }),
    });
    setMsg("Purchase Order created.");
    loadAll();
  }

  async function receivePo(purchaseOrderId: string) {
    await apiFetch("/api/v1/purchase-orders", {
      method: "POST",
      body: JSON.stringify({ action: "receive", purchaseOrderId }),
    });
    setMsg("Purchase order received atomically into stock batches.");
    loadAll();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] font-semibold tracking-tight">Suppliers &amp; Procurement</h1>
        <p className="text-[14px] text-[var(--ink-muted)]">
          Authorize wholesale purchase orders and receive stock directly into batch inventory.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] px-4 py-2.5 text-[13px] text-[#071D1A]">
          {msg}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={createPo} className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3 text-[13px]">
          <div className="font-semibold text-[15px] flex items-center gap-2">
            <Plus className="h-4 w-4 text-[var(--accent-emerald)]" />
            Draft Purchase Order
          </div>
          <select
            value={poForm.supplierId}
            onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
            className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
          >
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.leadTimeDays}d lead)
              </option>
            ))}
          </select>
          <select
            value={poForm.medicineId}
            onChange={(e) => setPoForm({ ...poForm, medicineId: e.target.value })}
            className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
          >
            {meds.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              value={poForm.quantityOrdered}
              onChange={(e) => setPoForm({ ...poForm, quantityOrdered: Number(e.target.value) })}
              placeholder="Quantity"
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
            />
            <input
              value={poForm.batchNumber}
              onChange={(e) => setPoForm({ ...poForm, batchNumber: e.target.value })}
              placeholder="Expected Batch (optional)"
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono"
            />
          </div>
          <Button type="submit" variant="emerald" size="sm">
            Create Purchase Order
          </Button>
        </form>

        <form onSubmit={createSupplier} className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3 text-[13px]">
          <div className="font-semibold text-[15px] flex items-center gap-2">
            <Truck className="h-4 w-4 text-[var(--accent-emerald)]" />
            Add Licensed Distributor
          </div>
          <input
            required
            value={supForm.name}
            onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
            placeholder="Distributor Company Name"
            className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              value={supForm.phone}
              onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
              placeholder="Phone"
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
            />
            <input
              value={supForm.gstin}
              onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value })}
              placeholder="GSTIN"
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Save Supplier
          </Button>
        </form>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
        <h2 className="text-[16px] font-semibold">Purchase Orders</h2>
        {pos.length === 0 ? (
          <p className="text-[13px] text-[var(--ink-muted)]">No purchase orders recorded yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] text-[13px]">
            {pos.map((po) => (
              <div key={po.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold font-mono">{po.poNumber}</div>
                  <div className="text-[12px] text-[var(--ink-muted)]">
                    {po.supplierName} · {po.items.map((i) => `${i.medicineName} (${i.quantityOrdered})`).join(", ")}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="tabular-nums font-medium">{formatInrFromPaise(po.totalCostPaise)}</span>
                  <StatusBadge tone={po.status === "RECEIVED" ? "emerald" : "amber"}>{po.status}</StatusBadge>
                  {po.status !== "RECEIVED" && (
                    <Button size="sm" variant="emerald" onClick={() => receivePo(po.id)}>
                      <PackageCheck className="h-3.5 w-3.5" />
                      Receive Stock
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
