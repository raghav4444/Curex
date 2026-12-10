"use client";

import React, { useState } from "react";
import { Button } from "@aetherrx/ui";
import { CheckCircle2, AlertCircle } from "lucide-react";

export function ContactEnquiryForm({ storeSlug }: { storeSlug: string }) {
  const [form, setForm] = useState({
    customerName: "",
    customerPhone: "+91-",
    customerEmail: "",
    subject: "",
    message: "",
    websiteHp: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeSlug, ...form }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to send enquiry");
      setSuccess(true);
      setForm({
        customerName: "",
        customerPhone: "+91-",
        customerEmail: "",
        subject: "",
        message: "",
        websiteHp: "",
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[24px] border border-[#D8E7DF] dark:border-[#1E3F38] bg-white dark:bg-[#0B1F1B] p-6 sm:p-8 space-y-4 text-[#071D1A] dark:text-[#EFF8F4]"
    >
      <div className="space-y-1">
        <h2 className="text-[20px] font-semibold">Send a pharmacist enquiry</h2>
        <p className="text-[13px] opacity-75">
          Messages are delivered securely to the store’s duty pharmacist inbox. Rate-limited for
          patient safety.
        </p>
      </div>

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-[#BBE5D7] bg-[#E3F5EF] p-3.5 text-[13px] text-[#071D1A]">
          <CheckCircle2 className="h-4 w-4 text-[#0E7967]" />
          Enquiry received. Our pharmacy desk will contact you shortly.
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-[#F6C5C0] bg-[#FDECEB] p-3.5 text-[13px] text-[#9E261A]">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {/* Hidden spam honeypot */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="websiteHp">Leave blank</label>
        <input
          id="websiteHp"
          tabIndex={-1}
          autoComplete="off"
          value={form.websiteHp}
          onChange={(e) => setForm({ ...form, websiteHp: e.target.value })}
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-3.5">
        <div className="space-y-1">
          <label htmlFor="enq-name" className="text-[13px] font-medium">
            Your Name
          </label>
          <input
            id="enq-name"
            required
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
            className="w-full h-10 rounded-xl border border-[#D4E4DC] dark:border-[#1F4139] bg-transparent px-3 text-[14px]"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="enq-phone" className="text-[13px] font-medium">
            Phone Number
          </label>
          <input
            id="enq-phone"
            required
            value={form.customerPhone}
            onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
            className="w-full h-10 rounded-xl border border-[#D4E4DC] dark:border-[#1F4139] bg-transparent px-3 text-[14px]"
          />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3.5">
        <div className="space-y-1">
          <label htmlFor="enq-email" className="text-[13px] font-medium">
            Email (optional)
          </label>
          <input
            id="enq-email"
            type="email"
            value={form.customerEmail}
            onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
            className="w-full h-10 rounded-xl border border-[#D4E4DC] dark:border-[#1F4139] bg-transparent px-3 text-[14px]"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="enq-subject" className="text-[13px] font-medium">
            Subject
          </label>
          <input
            id="enq-subject"
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="e.g. Stock availability check"
            className="w-full h-10 rounded-xl border border-[#D4E4DC] dark:border-[#1F4139] bg-transparent px-3 text-[14px]"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="enq-msg" className="text-[13px] font-medium">
          Message
        </label>
        <textarea
          id="enq-msg"
          required
          rows={4}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Specify medicine strength, pack query, or store pickup timing..."
          className="w-full rounded-xl border border-[#D4E4DC] dark:border-[#1F4139] bg-transparent p-3 text-[14px]"
        />
      </div>

      <Button type="submit" variant="emerald" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? "Sending enquiry..." : "Send Enquiry to Pharmacy"}
      </Button>
    </form>
  );
}
