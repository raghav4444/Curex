"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BrandMark, Button, StatusBadge } from "@aetherrx/ui";
import { LICENCE_TYPES } from "@aetherrx/config";
import { apiFetch, readCsrfCookie } from "@/lib/clientApi";
import { ShieldCheck, FileUp, UserCheck, ArrowRight } from "lucide-react";

export default function OnboardingPage() {
  const [storeInfo, setStoreInfo] = useState<{
    name: string;
    slug: string;
    verificationStatus: string;
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [licenceForm, setLicenceForm] = useState({
    licenceType: "FORM_20",
    licenceNumber: "",
    issuingAuthority: "",
    issuedOn: "2025-01-01",
    expiresOn: "2030-01-01",
  });
  const [file, setFile] = useState<File | null>(null);

  const [pharmacistForm, setPharmacistForm] = useState({
    fullName: "",
    registrationNumber: "",
    stateCouncil: "",
    qualification: "B.Pharm",
    registrationExpiresOn: "2029-12-31",
  });

  useEffect(() => {
    apiFetch<{ store: { name: string; slug: string; verificationStatus: string } }>("/api/v1/stores/current")
      .then((res) => setStoreInfo(res.store))
      .catch(() => {});
  }, []);

  async function submitLicence(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!file) {
      setError("Attach a PDF, PNG, JPEG, or WEBP copy of your Drug Licence.");
      return;
    }

    const fd = new FormData();
    fd.append("file", file);
    fd.append("licenceType", licenceForm.licenceType);
    fd.append("licenceNumber", licenceForm.licenceNumber);
    fd.append("issuingAuthority", licenceForm.issuingAuthority);
    fd.append("issuedOn", licenceForm.issuedOn);
    fd.append("expiresOn", licenceForm.expiresOn);

    try {
      const res = await fetch("/api/v1/documents/upload", {
        method: "POST",
        headers: { "x-csrf-token": readCsrfCookie() },
        body: fd,
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Upload failed");
      setMessage("Drug licence uploaded and queued for Super Admin verification.");
      setStoreInfo((prev) => (prev ? { ...prev, verificationStatus: "UNDER_REVIEW" } : prev));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function submitPharmacist(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiFetch("/api/v1/documents/upload", {
        method: "POST",
        body: JSON.stringify(pharmacistForm),
      });
      setMessage("Pharmacist-in-Charge registration recorded for verification.");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-frame)] text-[var(--ink-primary)] px-4 sm:px-8 py-8">
      <div className="mx-auto max-w-[1040px] space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark className="h-7 w-7" />
            <div>
              <h1 className="text-[22px] font-semibold">
                {storeInfo ? `${storeInfo.name} · Compliance Onboarding` : "Pharmacy Verification Onboarding"}
              </h1>
              <p className="text-[13px] text-[var(--ink-muted)]">
                Step 2 of 2: Upload statutory drug licences &amp; pharmacist details. Publishing
                unlocks once reviewed.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {storeInfo && (
              <StatusBadge tone={storeInfo.verificationStatus === "VERIFIED" ? "emerald" : "amber"}>
                <ShieldCheck className="h-3.5 w-3.5" />
                {storeInfo.verificationStatus}
              </StatusBadge>
            )}
            <Link href="/dashboard">
              <Button variant="primary">
                Enter Dashboard
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        {message && (
          <div className="rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] px-4 py-3 text-[13px] text-[#0A5D4F]">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-[#F2C3BE] bg-[#FDECEB] px-4 py-3 text-[13px] text-[#9E261A]">
            {error}
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-6">
          <form
            onSubmit={submitLicence}
            className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 space-y-4"
          >
            <div className="flex items-center gap-2 font-semibold text-[17px]">
              <FileUp className="h-5 w-5 text-[var(--accent-emerald)]" />
              Upload Drug Licence (Form 20 / 21)
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium">Licence Type</label>
              <select
                value={licenceForm.licenceType}
                onChange={(e) => setLicenceForm({ ...licenceForm, licenceType: e.target.value })}
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 text-[14px]"
              >
                {LICENCE_TYPES.map((lt) => (
                  <option key={lt.code} value={lt.code}>
                    {lt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium">Licence Number</label>
              <input
                required
                value={licenceForm.licenceNumber}
                onChange={(e) => setLicenceForm({ ...licenceForm, licenceNumber: e.target.value })}
                placeholder="e.g. KA-BNG-20-2025-001122"
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono text-[14px]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium">State Issuing Authority</label>
              <input
                required
                value={licenceForm.issuingAuthority}
                onChange={(e) =>
                  setLicenceForm({ ...licenceForm, issuingAuthority: e.target.value })
                }
                placeholder="e.g. Karnataka Drugs Control Department"
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 text-[14px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium">Issued On</label>
                <input
                  type="date"
                  required
                  value={licenceForm.issuedOn}
                  onChange={(e) => setLicenceForm({ ...licenceForm, issuedOn: e.target.value })}
                  className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 text-[14px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium">Expires On</label>
                <input
                  type="date"
                  required
                  value={licenceForm.expiresOn}
                  onChange={(e) => setLicenceForm({ ...licenceForm, expiresOn: e.target.value })}
                  className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 text-[14px]"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium">Signed Document (PDF / PNG / JPG)</label>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="w-full text-[13px]"
              />
            </div>
            <Button type="submit" variant="emerald" className="w-full">
              Upload Licence Securely
            </Button>
          </form>

          <form
            onSubmit={submitPharmacist}
            className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-6 space-y-4"
          >
            <div className="flex items-center gap-2 font-semibold text-[17px]">
              <UserCheck className="h-5 w-5 text-[var(--accent-emerald)]" />
              Registered Pharmacist in Charge
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium">Full Name</label>
              <input
                required
                value={pharmacistForm.fullName}
                onChange={(e) => setPharmacistForm({ ...pharmacistForm, fullName: e.target.value })}
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 text-[14px]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium">Pharmacy Council Reg. Number</label>
              <input
                required
                value={pharmacistForm.registrationNumber}
                onChange={(e) =>
                  setPharmacistForm({ ...pharmacistForm, registrationNumber: e.target.value })
                }
                placeholder="e.g. KSPC-58421"
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono text-[14px]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium">State Pharmacy Council</label>
              <input
                required
                value={pharmacistForm.stateCouncil}
                onChange={(e) =>
                  setPharmacistForm({ ...pharmacistForm, stateCouncil: e.target.value })
                }
                placeholder="e.g. Karnataka State Pharmacy Council"
                className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 text-[14px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium">Qualification</label>
                <input
                  required
                  value={pharmacistForm.qualification}
                  onChange={(e) =>
                    setPharmacistForm({ ...pharmacistForm, qualification: e.target.value })
                  }
                  className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 text-[14px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium">Reg. Valid Until</label>
                <input
                  type="date"
                  required
                  value={pharmacistForm.registrationExpiresOn}
                  onChange={(e) =>
                    setPharmacistForm({
                      ...pharmacistForm,
                      registrationExpiresOn: e.target.value,
                    })
                  }
                  className="w-full h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 text-[14px]"
                />
              </div>
            </div>
            <Button type="submit" variant="primary" className="w-full">
              Save Pharmacist Credentials
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
