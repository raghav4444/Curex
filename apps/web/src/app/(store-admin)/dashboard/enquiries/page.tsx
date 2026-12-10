"use client";

import React, { useEffect, useState } from "react";
import { Button, StatusBadge } from "@aetherrx/ui";
import { apiFetch } from "@/lib/clientApi";
import { CheckCircle2, AlertCircle } from "lucide-react";

interface EnquiryRow {
  id: string;
  customerName: string;
  customerPhone: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

interface ReservationRow {
  id: string;
  referenceCode: string;
  customerName: string;
  customerPhone: string;
  medicineName: string;
  prescriptionRequired: boolean;
  scheduleClass: string;
  requestedQuantity: number;
  hasPrescriptionDeclared: boolean;
  pharmacistVerifiedAt: string | null;
  status: string;
  notes: string | null;
}

export default function EnquiriesAndHoldsPage() {
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function loadAll() {
    const [e, r] = await Promise.all([
      apiFetch<{ enquiries: EnquiryRow[] }>("/api/v1/enquiries"),
      apiFetch<{ reservations: ReservationRow[] }>("/api/v1/reservations"),
    ]);
    setEnquiries(e.enquiries);
    setReservations(r.reservations);
  }

  useEffect(() => {
    loadAll().catch((e) => setErr((e as Error).message));
  }, []);

  async function updateReservation(
    id: string,
    status: "READY_FOR_PICKUP" | "FULFILLED" | "CANCELLED",
    confirmPrescription = false
  ) {
    setErr(null);
    setMsg(null);
    try {
      await apiFetch("/api/v1/reservations", {
        method: "PATCH",
        body: JSON.stringify({ id, status, confirmPrescription }),
      });
      setMsg(`Updated reservation status to ${status}.`);
      loadAll();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function updateEnquiry(id: string, status: "IN_PROGRESS" | "RESOLVED" | "SPAM") {
    await apiFetch("/api/v1/enquiries", {
      method: "PATCH",
      body: JSON.stringify({ id, status }),
    });
    loadAll();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[24px] font-semibold tracking-tight">
          Customer Enquiries &amp; Pickup Holds
        </h1>
        <p className="text-[14px] text-[var(--ink-muted)]">
          Rx holds require explicit pharmacist verification before pickup readiness or dispensing.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] px-4 py-2.5 text-[13px] text-[#071D1A] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#0E7967]" />
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-[#F6C5C0] bg-[#FDECEB] px-4 py-2.5 text-[13px] text-[#9E261A] flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {err}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-[17px] font-semibold">Advisory Pickup Reservations</h2>
        <div className="grid gap-3">
          {reservations.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-[var(--border-hairline)] p-4 flex flex-wrap items-center justify-between gap-4 text-[13px]"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold">{r.referenceCode}</span>
                  <span className="font-semibold text-[15px]">{r.medicineName}</span>
                  <StatusBadge tone={r.status === "READY_FOR_PICKUP" ? "emerald" : "amber"}>
                    {r.status}
                  </StatusBadge>
                </div>
                <div className="text-[var(--ink-muted)]">
                  Patient: {r.customerName} ({r.customerPhone}) · Qty {r.requestedQuantity} ·{" "}
                  {r.prescriptionRequired ? "Rx Verification Required" : "OTC"}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {r.status === "PENDING_VERIFICATION" && (
                  <Button
                    size="sm"
                    variant="emerald"
                    onClick={() => updateReservation(r.id, "READY_FOR_PICKUP", true)}
                  >
                    Confirm Rx &amp; Mark Ready
                  </Button>
                )}
                {r.status === "READY_FOR_PICKUP" && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => updateReservation(r.id, "FULFILLED", true)}
                  >
                    Mark Fulfilled
                  </Button>
                )}
                {r.status !== "CANCELLED" && r.status !== "FULFILLED" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateReservation(r.id, "CANCELLED")}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-[17px] font-semibold">Storefront Enquiries</h2>
        <div className="grid gap-3">
          {enquiries.map((eq) => (
            <div
              key={eq.id}
              className="rounded-2xl border border-[var(--border-hairline)] p-4 flex flex-wrap items-start justify-between gap-4 text-[13px]"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[15px]">{eq.subject}</span>
                  <StatusBadge tone={eq.status === "RESOLVED" ? "emerald" : "neutral"}>
                    {eq.status}
                  </StatusBadge>
                </div>
                <p className="text-[var(--ink-muted)]">{eq.message}</p>
                <div className="text-[12px] text-[var(--ink-muted)]">
                  From {eq.customerName} · {eq.customerPhone}
                </div>
              </div>
              <div className="flex gap-2">
                {eq.status !== "RESOLVED" && (
                  <Button size="sm" variant="secondary" onClick={() => updateEnquiry(eq.id, "RESOLVED")}>
                    Mark Resolved
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
