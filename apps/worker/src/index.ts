import { eq } from "drizzle-orm";
import { withPlatformTransaction, importJobs, closeDb } from "@aetherrx/database";
import {
  commitValidatedImportRows,
  generateExpiryNotificationsSweep,
  type ValidatedImportRow,
} from "@aetherrx/inventory";
import { logEvent } from "@aetherrx/observability";

export async function runWorkerCycle(): Promise<{
  processedImports: number;
  generatedExpiryAlerts: number;
}> {
  let processedImports = 0;

  const queuedJobs = await withPlatformTransaction(async (db) => {
    return db.select().from(importJobs).where(eq(importJobs.status, "QUEUED")).limit(5);
  });

  for (const job of queuedJobs) {
    try {
      await withPlatformTransaction(async (db) => {
        await db
          .update(importJobs)
          .set({ status: "PROCESSING" })
          .where(eq(importJobs.id, job.id));
      });

      const rows = (job.rawRowsJson ?? []) as unknown as ValidatedImportRow[];
      await commitValidatedImportRows({
        storeId: job.storeId,
        actorUserId: job.createdByUserId,
        actorRole: "WORKER",
        rows,
        idempotencyKey: job.idempotencyKey,
      });

      await withPlatformTransaction(async (db) => {
        await db
          .update(importJobs)
          .set({ status: "COMPLETED", completedAt: new Date() })
          .where(eq(importJobs.id, job.id));
      });

      processedImports += 1;
    } catch (error) {
      logEvent("error", "Worker failed import job", {
        jobId: job.id,
        storeId: job.storeId,
        error: error instanceof Error ? error.message : String(error),
      });
      await withPlatformTransaction(async (db) => {
        await db
          .update(importJobs)
          .set({ status: "FAILED" })
          .where(eq(importJobs.id, job.id));
      });
    }
  }

  const generatedExpiryAlerts = await generateExpiryNotificationsSweep();
  return { processedImports, generatedExpiryAlerts };
}

async function startDaemon(): Promise<void> {
  const runOnce = process.argv.includes("--once");
  logEvent("info", "AetherRx background worker started", { runOnce });

  const result = await runWorkerCycle();
  logEvent("info", "Worker cycle completed", result);

  if (runOnce) {
    await closeDb();
    process.exit(0);
  }

  const interval = setInterval(async () => {
    try {
      const cycle = await runWorkerCycle();
      if (cycle.processedImports > 0 || cycle.generatedExpiryAlerts > 0) {
        logEvent("info", "Worker cycle processed items", cycle);
      }
    } catch (err) {
      logEvent("error", "Worker cycle error", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }, 15_000);

  process.on("SIGINT", async () => {
    clearInterval(interval);
    await closeDb();
    process.exit(0);
  });
}

if (process.argv[1] && process.argv[1].endsWith("index.ts")) {
  startDaemon().catch(async (err) => {
    logEvent("error", "Worker crashed", { error: String(err) });
    await closeDb();
    process.exit(1);
  });
}
