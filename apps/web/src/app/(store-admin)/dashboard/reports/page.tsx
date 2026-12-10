"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@aetherrx/ui";
import { formatInrFromPaise } from "@aetherrx/config";
import { apiFetch } from "@/lib/clientApi";
import { Download } from "lucide-react";

interface ReportData {
  periodDays: number;
  categoryBreakdown: Array<{
    categoryName: string;
    medicineCount: number;
    units: number;
    costPaise: number;
    mrpPaise: number;
  }>;
  rows: Array<{
    sku: string;
    name: string;
    category: string;
    scheduleClass: string;
    activeUnits: number;
    expiredUnits: number;
    costValuationInr: number;
    mrpValuationInr: number;
  }>;
}

export default function ReportsPage() {
  const [report, setReport] = useState<ReportData | null>(null);
  const [days, setDays] = useState(30);

  useEffect(() => {
    apiFetch<ReportData>(`/api/v1/reports/inventory?days=${days}`)
      .then(setReport)
      .catch(() => {});
  }, [days]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight">
            Inventory Valuation &amp; Compliance Reports
          </h1>
          <p className="text-[14px] text-[var(--ink-muted)]">
            Cost valuation, retail MRP potential, expired stock audit, and downloadable CSV ledgers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 text-[13px]"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
          <a href={`/api/v1/reports/inventory?format=csv&days=${days}`}>
            <Button variant="emerald" size="sm">
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </a>
        </div>
      </div>

      {report && (
        <>
          <div className="grid sm:grid-cols-3 gap-4">
            {report.categoryBreakdown.map((cat) => (
              <div
                key={cat.categoryName}
                className="rounded-2xl border border-[var(--border-hairline)] p-4 space-y-1.5"
              >
                <div className="font-semibold text-[14px]">{cat.categoryName}</div>
                <div className="text-[20px] font-semibold tabular-nums text-[#0E7967]">
                  {formatInrFromPaise(cat.costPaise)}
                </div>
                <div className="text-[12px] text-[var(--ink-muted)] tabular-nums">
                  {cat.units.toLocaleString("en-IN")} active units · {cat.medicineCount} SKUs
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-2xl">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-left text-[12px] text-[var(--ink-muted)]">
                  <th className="py-3 px-4 font-medium">SKU</th>
                  <th className="py-3 px-3 font-medium">Medicine</th>
                  <th className="py-3 px-3 font-medium">Category</th>
                  <th className="py-3 px-3 font-medium text-right">Active</th>
                  <th className="py-3 px-3 font-medium text-right">Expired</th>
                  <th className="py-3 px-3 font-medium text-right">Cost Value</th>
                  <th className="py-3 px-4 font-medium text-right">MRP Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {report.rows.map((r) => (
                  <tr key={r.sku}>
                    <td className="py-2.5 px-4 font-mono text-[12px]">{r.sku}</td>
                    <td className="py-2.5 px-3 font-medium">{r.name}</td>
                    <td className="py-2.5 px-3 text-[var(--ink-muted)]">{r.category}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{r.activeUnits}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#B53122]">{r.expiredUnits}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">₹{r.costValuationInr.toFixed(2)}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums">₹{r.mrpValuationInr.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
