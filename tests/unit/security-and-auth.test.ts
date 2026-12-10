import { describe, expect, it } from "vitest";
import {
  hashPassword,
  verifyPassword,
  generateBase32Secret,
  computeTotpCode,
  verifyTotpCode,
  hasStorePermission,
  inspectUploadedFileSecurity,
  redactLicenceNumberForPublic,
  redactPharmacistRegistrationForPublic,
} from "@aetherrx/auth";
import {
  computeAuditEventHash,
  verifyAuditChain,
  sanitizeLogContext,
} from "@aetherrx/observability";
import { computeContrastRatio } from "@aetherrx/validation";

describe("Security, RBAC, MFA, upload scanner & audit integrity", () => {
  it("hashes and verifies passwords with scrypt timing-safe equality", () => {
    const hash = hashPassword("StrongPass#2026");
    expect(verifyPassword("StrongPass#2026", hash)).toBe(true);
    expect(verifyPassword("WrongPass#2026", hash)).toBe(false);
  });

  it("generates and validates RFC 6238 TOTP MFA codes", () => {
    const secret = generateBase32Secret();
    const code = computeTotpCode(secret);
    expect(verifyTotpCode(secret, code)).toBe(true);
    expect(verifyTotpCode(secret, "000000")).toBe(false);
  });

  it("enforces role permissions strictly", () => {
    expect(hasStorePermission("STORE_OWNER", "website:publish")).toBe(true);
    expect(hasStorePermission("INVENTORY_STAFF", "inventory:adjust")).toBe(true);
    expect(hasStorePermission("INVENTORY_STAFF", "website:publish")).toBe(false);
    expect(hasStorePermission("INVENTORY_STAFF", "staff:manage")).toBe(false);
    expect(hasStorePermission("PHARMACIST", "reservations:verify_rx")).toBe(true);
  });

  it("blocks malicious payloads disguised as images and accepts verified magic bytes", () => {
    const fakePngHtml = Buffer.from("<script>alert('xss')</script>", "utf8");
    const htmlScan = inspectUploadedFileSecurity(fakePngHtml, "image/png", "licence.png");
    expect(htmlScan.valid).toBe(false);

    const elfBinary = Buffer.from("\x7fELF\x02\x01\x01\x00", "latin1");
    expect(inspectUploadedFileSecurity(elfBinary, "application/pdf", "bad.pdf").valid).toBe(false);

    const validPdf = Buffer.from("%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF", "utf8");
    const pdfScan = inspectUploadedFileSecurity(validPdf, "application/pdf", "form20.pdf");
    expect(pdfScan.valid).toBe(true);
    expect(pdfScan.detectedMime).toBe("application/pdf");

    // Spoofed MIME header mismatch rejected
    expect(inspectUploadedFileSecurity(validPdf, "image/png", "form20.png").valid).toBe(false);
  });

  it("detects tampering anywhere in the SHA-256 audit hash chain", () => {
    const t1 = new Date("2026-12-10T10:00:00Z");
    const t2 = new Date("2026-12-10T10:05:00Z");
    const h1 = computeAuditEventHash({
      prevHash: "GENESIS",
      storeId: "s1",
      actorUserId: "u1",
      action: "MEDICINE_CREATED",
      entityType: "medicine",
      entityId: "m1",
      payload: { sku: "S1" },
      occurredAtIso: t1.toISOString(),
    });
    const h2 = computeAuditEventHash({
      prevHash: h1,
      storeId: "s1",
      actorUserId: "u1",
      action: "INVENTORY_MOVEMENT",
      entityType: "stock_batch",
      entityId: "b1",
      payload: { delta: -2 },
      occurredAtIso: t2.toISOString(),
    });

    const validChain = [
      {
        prevHash: "GENESIS",
        eventHash: h1,
        storeId: "s1",
        actorUserId: "u1",
        action: "MEDICINE_CREATED",
        entityType: "medicine",
        entityId: "m1",
        payload: { sku: "S1" },
        createdAt: t1,
      },
      {
        prevHash: h1,
        eventHash: h2,
        storeId: "s1",
        actorUserId: "u1",
        action: "INVENTORY_MOVEMENT",
        entityType: "stock_batch",
        entityId: "b1",
        payload: { delta: -2 },
        createdAt: t2,
      },
    ];
    expect(verifyAuditChain(validChain)).toEqual({ valid: true, brokenAtIndex: null });

    // Tamper historical payload
    const tampered = [...validChain];
    tampered[0] = { ...tampered[0]!, payload: { sku: "TAMPERED" } };
    expect(verifyAuditChain(tampered)).toEqual({ valid: false, brokenAtIndex: 0 });
  });

  it("redacts sensitive licence identifiers, logs, and checks WCAG AA contrast", () => {
    expect(redactLicenceNumberForPublic("KA-BNG-20-2024-084921")).toBe("KA-BNG••••921");
    expect(redactPharmacistRegistrationForPublic("KSPC-58421")).toBe("KSPC•••21");

    const sanitized = sanitizeLogContext({
      email: "owner@store.in",
      password: "secret",
      token: "jwt-123",
      prescriptionImage: "secret-data",
    }) as Record<string, unknown>;
    expect(sanitized.password).toBe("[REDACTED]");
    expect(sanitized.token).toBe("[REDACTED]");
    expect(sanitized.prescriptionImage).toBe("[REDACTED]");

    expect(computeContrastRatio("#071D1A", "#EFF8F4")).toBeGreaterThanOrEqual(4.5);
    expect(computeContrastRatio("#AAAAAA", "#FFFFFF")).toBeLessThan(4.5);
  });
});
