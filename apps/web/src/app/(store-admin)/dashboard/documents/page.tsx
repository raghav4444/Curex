"use client";

import React, { useEffect, useState } from "react";
import { Button, StatusBadge } from "@aetherrx/ui";
import { LICENCE_TYPES } from "@aetherrx/config";
import { apiFetch, readCsrfCookie } from "@/lib/clientApi";
import { FileBadge2, ExternalLink, UserCheck } from "lucide-react";

interface LicenceRow {
  id: string;
  licenceType: string;
  licenceNumber: string;
  issuingAuthority: string;
  issuedOn: string;
  expiresOn: string;
  verificationStatus: string;
  documentOriginalName: string;
}

interface PharmacistRow {
  id: string;
  fullName: string;
  registrationNumber: string;
  stateCouncil: string;
  qualification: string;
  registrationExpiresOn: string;
  verificationStatus: string;
}

export default function DocumentsPage() {
  const [licences, setLicences] = useState<LicenceRow[]>([]);
  const [pharmacists, setPharmacists] = useState<PharmacistRow[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [licForm, setLicForm] = useState({
    licenceType: "FORM_20",
    licenceNumber: "",
    issuingAuthority: "",
    issuedOn: "2025-01-01",
    expiresOn: "2030-01-01",
  });

  async function loadDocs() {
    const res = await apiFetch<{ licences: LicenceRow[]; pharmacists: PharmacistRow[] }>(
      "/api/v1/stores/current"
    );
    setLicences(res.licences);
    setPharmacists(res.pharmacists);
  }

  useEffect(() => {
    loadDocs().catch(() => {});
  }, []);

  async function openSignedDoc(licenceId: string) {
    const res = await apiFetch<{ signedUrl: string }>(
      `/api/v1/documents/upload?licenceId=${licenceId}`
    );
    window.open(res.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function uploadLicence(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    if (!file) {
      setErr("Choose a valid PDF, PNG, JPEG, or WEBP file.");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("licenceType", licForm.licenceType);
    fd.append("licenceNumber", licForm.licenceNumber);
    fd.append("issuingAuthority", licForm.issuingAuthority);
    fd.append("issuedOn", licForm.issuedOn);
    fd.append("expiresOn", licForm.expiresOn);

    const res = await fetch("/api/v1/documents/upload", {
      method: "POST",
      headers: { "x-csrf-token": readCsrfCookie() },
      body: fd,
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json?.error?.message ?? "Upload failed");
      return;
    }
    setMsg("Document scanned cleanly and submitted for verification (never auto-verified).");
    loadDocs();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[24px] font-semibold tracking-tight">
          Drug Licences &amp; Pharmacist Credentials
        </h1>
        <p className="text-[14px] text-[var(--ink-muted)]">
          Files undergo magic-byte inspection and remain private behind signed time-limited URLs.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] px-4 py-2.5 text-[13px] text-[#071D1A]">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-[#F6C5C0] bg-[#FDECEB] px-4 py-2.5 text-[13px] text-[#9E261A]">
          {err}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-[16px] font-semibold">Uploaded Statutory Licences</h2>
          {licences.map((lic) => (
            <div
              key={lic.id}
              className="rounded-2xl border border-[var(--border-hairline)] p-4 flex flex-wrap items-center justify-between gap-3 text-[13px]"
            >
              <div>
                <div className="font-semibold flex items-center gap-2">
                  <FileBadge2 className="h-4 w-4 text-[var(--accent-emerald)]" />
                  {lic.licenceType} · <span className="font-mono">{lic.licenceNumber}</span>
                </div>
                <div className="text-[12px] text-[var(--ink-muted)]">
                  {lic.issuingAuthority} · Expires {lic.expiresOn}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge tone={lic.verificationStatus === "VERIFIED" ? "emerald" : "amber"}>
                  {lic.verificationStatus}
                </StatusBadge>
                <Button size="sm" variant="secondary" onClick={() => openSignedDoc(lic.id)}>
                  <ExternalLink className="h-3.5 w-3.5" />
                  Signed Copy
                </Button>
              </div>
            </div>
          ))}

          <h2 className="text-[16px] font-semibold pt-2">Registered Pharmacists</h2>
          {pharmacists.map((ph) => (
            <div
              key={ph.id}
              className="rounded-2xl border border-[var(--border-hairline)] p-4 flex items-center justify-between text-[13px]"
            >
              <div className="flex items-center gap-2.5">
                <UserCheck className="h-4 w-4 text-[var(--accent-emerald)]" />
                <div>
                  <div className="font-semibold">{ph.fullName}</div>
                  <div className="text-[12px] text-[var(--ink-muted)]">
                    {ph.stateCouncil} · <span className="font-mono">{ph.registrationNumber}</span>
                  </div>
                </div>
              </div>
              <StatusBadge tone={ph.verificationStatus === "VERIFIED" ? "emerald" : "amber"}>
                {ph.verificationStatus}
              </StatusBadge>
            </div>
          ))}
        </div>

        <form
          onSubmit={uploadLicence}
          className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3 text-[13px] h-fit"
        >
          <h2 className="text-[16px] font-semibold">Upload New / Renewal Licence</h2>
          <select
            value={licForm.licenceType}
            onChange={(e) => setLicForm({ ...licForm, licenceType: e.target.value })}
            className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
          >
            {LICENCE_TYPES.map((lt) => (
              <option key={lt.code} value={lt.code}>
                {lt.label}
              </option>
            ))}
          </select>
          <input
            required
            value={licForm.licenceNumber}
            onChange={(e) => setLicForm({ ...licForm, licenceNumber: e.target.value })}
            placeholder="Licence Number"
            className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3 font-mono"
          />
          <input
            required
            value={licForm.issuingAuthority}
            onChange={(e) => setLicForm({ ...licForm, issuingAuthority: e.target.value })}
            placeholder="Issuing State Drug Authority"
            className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-3"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              required
              value={licForm.issuedOn}
              onChange={(e) => setLicForm({ ...licForm, issuedOn: e.target.value })}
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
            />
            <input
              type="date"
              required
              value={licForm.expiresOn}
              onChange={(e) => setLicForm({ ...licForm, expiresOn: e.target.value })}
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2"
            />
          </div>
          <input
            type="file"
            accept=".pdf,image/png,image/jpeg,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full"
          />
          <Button type="submit" variant="emerald" className="w-full">
            Submit Secure Document
          </Button>
        </form>
      </div>
    </div>
  );
}
