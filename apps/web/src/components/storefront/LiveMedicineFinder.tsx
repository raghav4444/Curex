"use client";

import React, { useEffect, useState } from "react";
import { Button, StatusBadge } from "@aetherrx/ui";
import { COMPLIANCE_NOTICES, formatInrFromPaise } from "@aetherrx/config";
import { useAppPreferences } from "@/components/AppProviders";
import type { PublicMedicineItem } from "@/lib/tenant";
import { Search, ShieldAlert, CheckCircle2, X } from "lucide-react";

const AVAILABILITY_DISPLAY: Record<
  PublicMedicineItem["availability"],
  { label: string; tone: "emerald" | "amber" | "danger" | "neutral" }
> = {
  AVAILABLE: { label: "Available", tone: "emerald" },
  LIMITED_STOCK: { label: "Limited Stock", tone: "amber" },
  OUT_OF_STOCK: { label: "Out of Stock", tone: "danger" },
  CONTACT_STORE: { label: "Contact Store", tone: "neutral" },
};

export function LiveMedicineFinder({
  storeSlug,
  categories,
  initialItems,
  compactMode = false,
}: {
  storeSlug: string;
  categories: Array<{ id: string; name: string; slug: string }>;
  initialItems: PublicMedicineItem[];
  compactMode?: boolean;
}) {
  const { locale } = useAppPreferences();
  const [query, setQuery] = useState("");
  const [categorySlug, setCategorySlug] = useState("ALL");
  const [formFilter, setFormFilter] = useState("ALL");
  const [rxOnly, setRxOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PublicMedicineItem[]>(initialItems);
  const [total, setTotal] = useState(initialItems.length);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Reservation Drawer State
  const [reserveTarget, setReserveTarget] = useState<PublicMedicineItem | null>(null);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("+91-");
  const [qty, setQty] = useState(1);
  const [hasRx, setHasRx] = useState(false);
  const [notes, setNotes] = useState("");
  const [reserveBusy, setReserveBusy] = useState(false);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [reserveSuccess, setReserveSuccess] = useState<{
    referenceCode: string;
    advisoryNotice: string;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          q: query,
          category: categorySlug,
          form: formFilter,
          rxOnly: String(rxOnly),
          page: String(page),
          limit: compactMode ? "6" : "12",
        });
        const res = await fetch(
          `/api/v1/storefront/${encodeURIComponent(storeSlug)}/medicines?${params.toString()}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const json = (await res.json()) as {
            items: PublicMedicineItem[];
            total: number;
            totalPages: number;
          };
          setItems(json.items);
          setTotal(json.total);
          setTotalPages(json.totalPages);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error(err);
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, categorySlug, formFilter, rxOnly, page, storeSlug, compactMode]);

  async function handleReserveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reserveTarget) return;
    setReserveBusy(true);
    setReserveError(null);
    try {
      const res = await fetch("/api/v1/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug,
          medicineId: reserveTarget.id,
          customerName: custName,
          customerPhone: custPhone,
          requestedQuantity: qty,
          hasPrescriptionDeclared: hasRx,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not create pickup hold");
      setReserveSuccess({
        referenceCode: json.reservation.referenceCode,
        advisoryNotice: json.advisoryNotice,
      });
    } catch (err) {
      setReserveError((err as Error).message);
    } finally {
      setReserveBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <div className="rounded-2xl border border-[#D4E4DC] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-4 space-y-3 text-[#071D1A] dark:text-[#EFF8F4]">
        <div className="relative">
          <Search className="h-4.5 w-4.5 text-[#547069] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by medicine name, generic salt, brand, or strength (typo-tolerant)..."
            aria-label="Search medicines in store stock"
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#DCE8E2] dark:border-[#1F4139] bg-[#F6FBF8] dark:bg-[#071D1A] text-[14px] focus:outline-2 focus:outline-[#0E7967]"
          />
        </div>

        {!compactMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCategorySlug("ALL");
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-full text-[13px] font-medium cursor-pointer ${
                  categorySlug === "ALL"
                    ? "bg-[#071D1A] text-[#EFF8F4] dark:bg-[#C7F36B] dark:text-[#071D1A]"
                    : "bg-[#EFF6F2] text-[#415C55] dark:bg-[#122D27] dark:text-[#9AB9B0]"
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategorySlug(cat.slug);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-full text-[13px] font-medium cursor-pointer ${
                    categorySlug === cat.slug
                      ? "bg-[#071D1A] text-[#EFF8F4] dark:bg-[#C7F36B] dark:text-[#071D1A]"
                      : "bg-[#EFF6F2] text-[#415C55] dark:bg-[#122D27] dark:text-[#9AB9B0]"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <select
                value={formFilter}
                onChange={(e) => {
                  setFormFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by dosage form"
                className="h-9 rounded-xl border border-[#D7E6DF] dark:border-[#1F4139] bg-[#F7FBF9] dark:bg-[#071D1A] px-3 text-[13px]"
              >
                <option value="ALL">All Forms</option>
                <option value="Tablet">Tablets</option>
                <option value="Capsule">Capsules</option>
                <option value="Inhaler">Inhalers</option>
                <option value="Injection">Injections</option>
                <option value="Powder">Powders</option>
              </select>

              <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rxOnly}
                  onChange={(e) => {
                    setRxOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="accent-[#0E7967]"
                />
                Rx Only
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Results List */}
      {loading && items.length === 0 ? (
        <div className="rounded-2xl border border-[#D4E4DC] bg-white p-8 text-center text-[14px] text-[#526D66]">
          Searching verified pharmacy catalog...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#D4E4DC] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-8 text-center space-y-2 text-[#071D1A] dark:text-[#EFF8F4]">
          <div className="text-[16px] font-semibold">No matching formulations found</div>
          <p className="text-[14px] opacity-75">
            Try searching by generic molecule name (e.g., Metformin, Azithromycin) or submit an
            availability enquiry directly to the pharmacist.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((med) => {
            const avail = AVAILABILITY_DISPLAY[med.availability];
            return (
              <article
                key={med.id}
                className="rounded-2xl border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-5 flex flex-col justify-between gap-4 text-[#071D1A] dark:text-[#EFF8F4]"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[16px] font-semibold leading-snug">{med.name}</h3>
                      <div className="text-[13px] opacity-75">
                        {med.genericName || med.brandManufacturer}
                      </div>
                    </div>
                    <StatusBadge tone={avail.tone}>{avail.label}</StatusBadge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[12px] opacity-80">
                    <span>{med.form}</span>
                    <span>·</span>
                    <span>{med.strength}</span>
                    <span>·</span>
                    <span>{med.packSize}</span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {med.prescriptionRequired ? (
                      <StatusBadge tone="amber">Rx Required ({med.scheduleClass.replace("_", " ")})</StatusBadge>
                    ) : (
                      <StatusBadge tone="neutral">OTC</StatusBadge>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E6F0EB] dark:border-[#1A3831] flex items-center justify-between gap-2">
                  <div className="tabular-nums">
                    <span className="text-[17px] font-semibold">
                      {formatInrFromPaise(med.sellingPricePaise, locale)}
                    </span>
                    {med.mrpPaise > med.sellingPricePaise && (
                      <span className="ml-2 text-[12px] line-through opacity-60">
                        MRP {formatInrFromPaise(med.mrpPaise, locale)}
                      </span>
                    )}
                  </div>

                  <Button
                    size="sm"
                    variant={med.availability === "OUT_OF_STOCK" ? "secondary" : "emerald"}
                    onClick={() => {
                      setReserveTarget(med);
                      setReserveError(null);
                      setReserveSuccess(null);
                      setHasRx(!med.prescriptionRequired);
                      setQty(1);
                    }}
                  >
                    {med.availability === "OUT_OF_STOCK" ? "Request Restock" : "Reserve Hold"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!compactMode && totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-[13px]">
          <span>
            Showing page {page} of {totalPages} ({total} medicines)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Advisory Pickup Reservation Modal */}
      {reserveTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reserve-dialog-title"
        >
          <div className="w-full max-w-[480px] rounded-[24px] border border-[#D4E4DC] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 space-y-5 text-[#071D1A] dark:text-[#EFF8F4]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="reserve-dialog-title" className="text-[19px] font-semibold">
                  Advisory Pickup Hold Request
                </h2>
                <p className="text-[13px] opacity-75">
                  {reserveTarget.name} · {reserveTarget.strength} ({reserveTarget.packSize})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReserveTarget(null)}
                className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                aria-label="Close reservation dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {reserveSuccess ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#BBE5D7] bg-[#E3F5EF] p-4 text-[#071D1A] space-y-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-5 w-5 text-[#0E7967]" />
                    Hold Request Recorded: {reserveSuccess.referenceCode}
                  </div>
                  <p className="text-[13px]">{reserveSuccess.advisoryNotice}</p>
                </div>
                <Button variant="primary" className="w-full" onClick={() => setReserveTarget(null)}>
                  Done
                </Button>
              </div>
            ) : (
              <form onSubmit={handleReserveSubmit} className="space-y-4">
                <div className="rounded-xl bg-[#F4FAF7] dark:bg-[#112924] border border-[#DCE9E2] dark:border-[#1D3C35] p-3 text-[12px] flex items-start gap-2">
                  <ShieldAlert className="h-4 w-4 text-[#0E7967] shrink-0 mt-0.5" />
                  <span>{COMPLIANCE_NOTICES[locale].reservationDisclaimer}</span>
                </div>

                {reserveError && (
                  <div className="rounded-xl bg-[#FDECEB] border border-[#F6C5C0] p-3 text-[13px] text-[#9E261A]">
                    {reserveError}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[13px] font-medium">Your Name</label>
                    <input
                      required
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#D4E4DC] dark:border-[#1F4139] bg-transparent px-3 text-[14px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[13px] font-medium">Mobile Number</label>
                    <input
                      required
                      value={custPhone}
                      onChange={(e) => setCustPhone(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#D4E4DC] dark:border-[#1F4139] bg-transparent px-3 text-[14px]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[13px] font-medium">Packs Requested (1–10)</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    required
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full h-10 rounded-xl border border-[#D4E4DC] dark:border-[#1F4139] bg-transparent px-3 text-[14px]"
                  />
                </div>

                {reserveTarget.prescriptionRequired && (
                  <label className="flex items-start gap-2.5 text-[13px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasRx}
                      onChange={(e) => setHasRx(e.target.checked)}
                      className="mt-1 accent-[#0E7967]"
                    />
                    <span>
                      I confirm I hold a valid registered medical practitioner’s prescription and
                      will present the original copy to the store pharmacist at pickup.
                    </span>
                  </label>
                )}

                <div className="space-y-1">
                  <label className="text-[13px] font-medium">Optional Pickup Note</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Expected pickup time..."
                    className="w-full rounded-xl border border-[#D4E4DC] dark:border-[#1F4139] bg-transparent p-3 text-[13px]"
                  />
                </div>

                <Button type="submit" variant="emerald" disabled={reserveBusy} className="w-full">
                  {reserveBusy ? "Submitting hold request..." : "Submit Advisory Hold"}
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
