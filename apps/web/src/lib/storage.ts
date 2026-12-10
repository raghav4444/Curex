import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

function getStorageRoot(): string {
  return (
    process.env.STORAGE_LOCAL_ROOT ??
    path.resolve(process.cwd(), "../../storage/private-documents")
  );
}

export async function storePrivateDocument(params: {
  storeId: string;
  originalName: string;
  buffer: Buffer;
}): Promise<{ storageKey: string }> {
  const root = getStorageRoot();
  const safeStoreId = params.storeId.replace(/[^a-zA-Z0-9-]/g, "");
  const ext = path.extname(params.originalName).replace(/[^a-zA-Z0-9.]/g, "") || ".bin";
  const fileKey = `${crypto.randomUUID()}${ext}`;
  const relativeKey = `${safeStoreId}/${fileKey}`;
  const fullDir = path.join(root, safeStoreId);
  fs.mkdirSync(fullDir, { recursive: true });
  fs.writeFileSync(path.join(root, relativeKey), params.buffer);
  return { storageKey: relativeKey };
}

export async function readPrivateDocument(storageKey: string): Promise<Buffer | null> {
  if (storageKey.startsWith("seed/")) {
    // Generate deterministic clean sample PDF for seeded sample licences
    const samplePdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >> endobj
trailer << /Root 1 0 R >>
%%EOF`;
    return Buffer.from(samplePdf, "utf8");
  }

  const root = getStorageRoot();
  const resolved = path.resolve(root, storageKey);
  if (!resolved.startsWith(path.resolve(root))) {
    return null; // Path traversal defense
  }
  if (!fs.existsSync(resolved)) return null;
  return fs.readFileSync(resolved);
}
