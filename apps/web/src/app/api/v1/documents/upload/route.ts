import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { withTenantTransaction, licences, pharmacists, stores } from "@aetherrx/database";
import {
  inspectUploadedFileSecurity,
  createSignedDocumentToken,
  verifySignedDocumentToken,
  appendAuditEvent,
} from "@aetherrx/auth";
import { licenceUploadMetadataSchema, pharmacistCreateSchema } from "@aetherrx/validation";
import { apiError, requireStoreAuth, getServerAuthContext } from "@/lib/http";
import { storePrivateDocument, readPrivateDocument } from "@/lib/storage";

export async function POST(req: Request) {
  const auth = await requireStoreAuth(req, "documents:upload", { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    // Pharmacist registration submission
    const body = await req.json();
    const parsed = pharmacistCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(400, "VALIDATION_ERROR", "Invalid pharmacist details", parsed.error.flatten());
    }
    const [created] = await withTenantTransaction(auth.storeId, async (tx) => {
      return tx
        .insert(pharmacists)
        .values({
          storeId: auth.storeId,
          ...parsed.data,
          verificationStatus: "PENDING", // NEVER auto-verified on upload!
        })
        .returning();
    });
    await appendAuditEvent({
      storeId: auth.storeId,
      actorUserId: auth.ctx.user.id,
      actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
      action: "PHARMACIST_SUBMITTED",
      entityType: "pharmacist",
      entityId: created!.id,
      payload: { registrationNumber: parsed.data.registrationNumber },
    });
    return NextResponse.json({ pharmacist: created }, { status: 201 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return apiError(400, "MISSING_FILE", "Upload a licence PDF or image file under field 'file'");
  }

  const metaParsed = licenceUploadMetadataSchema.safeParse({
    licenceType: formData.get("licenceType"),
    licenceNumber: formData.get("licenceNumber"),
    issuingAuthority: formData.get("issuingAuthority"),
    issuedOn: formData.get("issuedOn"),
    expiresOn: formData.get("expiresOn"),
    publicRedactedDisplay: formData.get("publicRedactedDisplay") !== "false",
  });

  if (!metaParsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Invalid licence metadata fields",
      metaParsed.error.flatten()
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const securityScan = inspectUploadedFileSecurity(buffer, file.type, file.name);
  if (!securityScan.valid || !securityScan.detectedMime) {
    return apiError(
      400,
      "MALICIOUS_OR_INVALID_FILE",
      securityScan.reason ?? "Uploaded document failed security & signature validation"
    );
  }

  const { storageKey } = await storePrivateDocument({
    storeId: auth.storeId,
    originalName: file.name,
    buffer,
  });

  const [createdLicence] = await withTenantTransaction(auth.storeId, async (tx) => {
    const [inserted] = await tx
      .insert(licences)
      .values({
        storeId: auth.storeId,
        ...metaParsed.data,
        documentStorageKey: storageKey,
        documentOriginalName: file.name,
        documentMimeType: securityScan.detectedMime!,
        documentSha256: securityScan.sha256,
        verificationStatus: "PENDING", // Distinct verification process required!
      })
      .returning();

    await tx
      .update(stores)
      .set({ verificationStatus: "UNDER_REVIEW", updatedAt: new Date() })
      .where(and(eq(stores.id, auth.storeId), eq(stores.verificationStatus, "PENDING_VERIFICATION")));

    return [inserted];
  });

  await appendAuditEvent({
    storeId: auth.storeId,
    actorUserId: auth.ctx.user.id,
    actorRole: auth.ctx.activeStoreRole ?? "STORE_OWNER",
    action: "LICENCE_DOCUMENT_UPLOADED",
    entityType: "licence",
    entityId: createdLicence!.id,
    payload: {
      licenceType: metaParsed.data.licenceType,
      sha256: securityScan.sha256,
    },
  });

  return NextResponse.json({ licence: createdLicence }, { status: 201 });
}

// Signed short-lived private document download
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const licenceId = url.searchParams.get("licenceId");

  if (token) {
    const verified = verifySignedDocumentToken(token);
    if (!verified) {
      return apiError(403, "INVALID_OR_EXPIRED_SIGNED_URL", "Document signature invalid or expired");
    }
    const buffer = await readPrivateDocument(verified.storageKey);
    if (!buffer) return apiError(404, "FILE_NOT_FOUND", "Document object missing");

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": verified.storageKey.endsWith(".pdf")
          ? "application/pdf"
          : "application/octet-stream",
        "Cache-Control": "private, no-store",
        "Content-Disposition": "inline",
      },
    });
  }

  // Generate a signed short-lived URL only for authorized store staff or Super Admin
  if (!licenceId) return apiError(400, "MISSING_PARAM", "Provide licenceId or signed token");
  const ctx = await getServerAuthContext();
  if (!ctx) return apiError(401, "UNAUTHORIZED", "Authentication required");

  const authStoreId = ctx.activeStoreId;
  const isSuperAdmin = ctx.user.platformRole === "SUPER_ADMIN";

  const target = await withTenantTransaction(authStoreId ?? "00000000-0000-0000-0000-000000000000", async () => null).catch(
    () => null
  );
  void target;

  // Query securely depending on platformRole vs store membership
  const { withPlatformTransaction } = await import("@aetherrx/database");
  const docRow = await withPlatformTransaction(async (db) => {
    const rows = await db.select().from(licences).where(eq(licences.id, licenceId)).limit(1);
    return rows[0] ?? null;
  });

  if (!docRow) return apiError(404, "NOT_FOUND", "Licence document not found");
  if (!isSuperAdmin && docRow.storeId !== authStoreId) {
    return apiError(403, "FORBIDDEN", "Cross-tenant document access denied");
  }

  const signedToken = createSignedDocumentToken({
    storageKey: docRow.documentStorageKey,
    storeId: docRow.storeId,
    expiresInSeconds: 180,
  });

  return NextResponse.json({
    signedUrl: `/api/v1/documents/upload?token=${encodeURIComponent(signedToken)}`,
    expiresInSeconds: 180,
  });
}
