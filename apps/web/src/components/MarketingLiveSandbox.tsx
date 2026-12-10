"use client";

import React, { useState } from "react";
import { StatusBadge } from "@aetherrx/ui";
import { ShieldAlert, Eye, EyeOff } from "lucide-react";

const SAMPLE_PROFILES = [
  {
    id: "telma",
    name: "Telma 40 (Telmisartan)",
    schedule: "SCHEDULE_H",
    rxRequired: true,
    mrp: "₹368",
    selling: "₹332",
    adminPurchaseCost: "₹245 (Private)",
    batches: [
      { batch: "TL2408X", expDays: 5, qty: 14, status: "FEFO Pick #1 · Critical 7d" },
      { batch: "TL2502M", expDays: 280, qty: 90, status: "Reserve Batch" },
    ],
    publicLabel: "Available",
  },
  {
    id: "augmentin",
    name: "Augmentin 625 Duo",
    schedule: "SCHEDULE_H1",
    rxRequired: true,
    mrp: "₹223",
    selling: "₹205",
    adminPurchaseCost: "₹158 (Private)",
    batches: [
      { batch: "AG2406Z", expDays: -12, qty: 6, status: "EXPIRED · Excluded from Public Stock" },
      { batch: "AG2504D", expDays: 260, qty: 72, status: "FEFO Pick #1 · Active" },
    ],
    publicLabel: "Available",
  },
  {
    id: "lantus",
    name: "Lantus SoloSTAR Pen",
    schedule: "SCHEDULE_H",
    rxRequired: true,
    mrp: "₹625",
    selling: "₹589",
    adminPurchaseCost: "₹468 (Private)",
    batches: [
      { batch: "LN2503C", expDays: 160, qty: 0, status: "Zero Balance · Reorder Suggested" },
    ],
    publicLabel: "Out of Stock",
  },
] as const;

export function MarketingLiveSandbox() {
  const [selectedId, setSelectedId] = useState<string>("augmentin");
  const [viewMode, setViewMode] = useState<"public" | "admin">("public");

  const active = SAMPLE_PROFILES.find((p) => p.id === selectedId) ?? SAMPLE_PROFILES[0]!;

  return (
    <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--border-hairline)]">
        <div className="flex flex-wrap gap-2">
          {SAMPLE_PROFILES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`px-3.5 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                item.id === selectedId
                  ? "bg-[#071D1A] text-[#EFF8F4] dark:bg-[#C7F36B] dark:text-[#071D1A]"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border-hairline)] p-1 bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={() => setViewMode("public")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium cursor-pointer ${
              viewMode === "public"
                ? "bg-[var(--bg-sheet)] text-[var(--ink-primary)]"
                : "text-[var(--ink-muted)]"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Customer Storefront View
          </button>
          <button
            type="button"
            onClick={() => setViewMode("admin")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium cursor-pointer ${
              viewMode === "admin"
                ? "bg-[var(--bg-sheet)] text-[var(--ink-primary)]"
                : "text-[var(--ink-muted)]"
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            Store Admin Batch View
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-5 space-y-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[20px] font-semibold">{active.name}</h3>
            <StatusBadge tone={active.schedule === "SCHEDULE_H1" ? "danger" : "emerald"}>
              {active.schedule.replace("_", " ")}
            </StatusBadge>
          </div>
          <div className="flex items-baseline gap-4 text-[15px] tabular-nums">
            <span>
              Selling: <strong>{active.selling}</strong>
            </span>
            <span className="text-[var(--ink-muted)]">MRP: {active.mrp}</span>
          </div>
          {viewMode === "public" ? (
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] p-4 space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Public Availability</span>
                <StatusBadge
                  tone={active.publicLabel === "Out of Stock" ? "danger" : "emerald"}
                >
                  {active.publicLabel}
                </StatusBadge>
              </div>
              <p className="text-[var(--ink-muted)] leading-relaxed">
                Exact unit counts, supplier purchase prices, and expired batches are stripped from
                public API responses automatically.
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] p-4 space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Purchase Cost (Admin Only)</span>
                <span className="font-mono font-semibold">{active.adminPurchaseCost}</span>
              </div>
              <p className="text-[var(--ink-muted)]">
                Advisory FEFO sorts earliest valid non-expired batches first without auto-dispensing.
              </p>
            </div>
          )}
        </div>

        <div className="md:col-span-7 space-y-2.5">
          {viewMode === "public" ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
              <div className="text-[14px] font-semibold">Public Regulatory Guardrail</div>
              <div className="flex items-start gap-2.5 text-[13px] text-[var(--ink-muted)]">
                <ShieldAlert className="h-4 w-4 text-[#0E7967] shrink-0 mt-0.5" />
                <span>
                  Patients see availability only and can submit an advisory pickup hold. Schedule H
                  &amp; H1 items enforce prescription declaration and require in-person pharmacist
                  inspection before fulfillment.
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {active.batches.map((b) => (
                <div
                  key={b.batch}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] px-4 py-3 text-[13px]"
                >
                  <div>
                    <span className="font-mono font-semibold">{b.batch}</span>
                    <span className="ml-3 text-[var(--ink-muted)]">
                      {b.expDays < 0
                        ? `Expired ${Math.abs(b.expDays)}d ago`
                        : `Expires in ${b.expDays}d`}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums font-medium">{b.qty} units</span>
                    <StatusBadge
                      tone={b.expDays < 0 ? "danger" : b.expDays <= 7 ? "amber" : "emerald"}
                    >
                      {b.status}
                    </StatusBadge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
