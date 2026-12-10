import crypto from "node:crypto";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "secret",
  "sessiontoken",
  "csrf",
  "apikey",
  "authorization",
  "cookie",
  "totpsecret",
  "aadhaar",
  "pan",
  "prescriptionimage",
  "medicalnotes",
  "patientdiagnosis",
]);

export function sanitizeLogContext(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    if (value.length > 500) return `${value.slice(0, 200)}...[REDACTED_LEN_${value.length}]`;
    return value;
  }
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeLogContext(item, depth + 1));
  }
  const output: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (SENSITIVE_KEYS.has(normalized)) {
      output[key] = "[REDACTED]";
    } else {
      output[key] = sanitizeLogContext(val, depth + 1);
    }
  }
  return output;
}

export type LogLevel = "debug" | "info" | "warn" | "error";

export function logEvent(
  level: LogLevel,
  message: string,
  context: Record<string, unknown> = {}
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    message,
    context: sanitizeLogContext(context),
  };
  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else if (process.env.NODE_ENV !== "test" || process.env.LOG_LEVEL === "debug") {
    console.log(line);
  }
}

export interface AuditHashInput {
  prevHash: string;
  storeId: string | null;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  payload: Record<string, unknown>;
  occurredAtIso: string;
}

export function canonicalizeJson(value: unknown): unknown {
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(canonicalizeJson);
  }
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>).sort()) {
    sorted[key] = canonicalizeJson((value as Record<string, unknown>)[key]);
  }
  return sorted;
}

export function computeAuditEventHash(input: AuditHashInput): string {
  const canonical = JSON.stringify({
    prevHash: input.prevHash,
    storeId: input.storeId,
    actorUserId: input.actorUserId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    payload: canonicalizeJson(sanitizeLogContext(input.payload)),
    occurredAtIso: new Date(input.occurredAtIso).toISOString(),
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export function verifyAuditChain(
  events: Array<{
    prevHash: string;
    eventHash: string;
    storeId: string | null;
    actorUserId: string | null;
    action: string;
    entityType: string;
    entityId: string;
    payload: Record<string, unknown>;
    createdAt: Date | string;
  }>
): { valid: boolean; brokenAtIndex: number | null } {
  for (let i = 0; i < events.length; i += 1) {
    const evt = events[i]!;
    if (i > 0 && evt.prevHash !== events[i - 1]!.eventHash) {
      return { valid: false, brokenAtIndex: i };
    }
    const occurredAtIso =
      evt.createdAt instanceof Date ? evt.createdAt.toISOString() : new Date(evt.createdAt).toISOString();
    const expected = computeAuditEventHash({
      prevHash: evt.prevHash,
      storeId: evt.storeId,
      actorUserId: evt.actorUserId,
      action: evt.action,
      entityType: evt.entityType,
      entityId: evt.entityId,
      payload: evt.payload,
      occurredAtIso,
    });
    if (expected !== evt.eventHash) {
      return { valid: false, brokenAtIndex: i };
    }
  }
  return { valid: true, brokenAtIndex: null };
}
