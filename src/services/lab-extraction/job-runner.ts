/**
 * Fire-and-forget runner for lab extraction. Mirrors the pattern in
 * `note-processor.service.ts` (no queue, no Redis — just a Promise plus a
 * timeout, with status reflected in the DB row).
 *
 * Recovery on cold start: any `processing` rows older than the timeout are
 * reset to `pending` and re-queued at server boot. Any `pending` rows are
 * also re-queued.
 */

import { eq, and, lt, or, inArray } from "drizzle-orm";
import { db } from "../../config/database";
import { patientLabFiles } from "../../db/schema";
import { createChildLogger } from "../../config/logger";
import { extractLabFile } from "./extraction.service";

const log = createChildLogger("lab-extraction-job");

const TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes per file

/** Run extraction on a file id without making the caller wait. */
export function queueLabExtraction(fileId: string): void {
  void runWithTimeout(fileId).catch((err) => {
    log.error({ err, fileId }, "Background lab extraction failed");
  });
}

async function runWithTimeout(fileId: string): Promise<void> {
  const file = await db.query.patientLabFiles.findFirst({
    where: eq(patientLabFiles.id, fileId),
  });
  if (!file) {
    log.warn({ fileId }, "queueLabExtraction: file not found");
    return;
  }
  if (file.extractionStatus === "complete") {
    return;
  }

  const timeout = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error("Extraction timed out after 5 minutes")),
      TIMEOUT_MS,
    ),
  );

  try {
    await Promise.race([extractLabFile(file), timeout]);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Extraction failed";
    log.error({ err, fileId }, "Lab extraction errored");
    await db
      .update(patientLabFiles)
      .set({
        extractionStatus: "failed",
        errorMessage: message,
      })
      .where(eq(patientLabFiles.id, fileId));
  }
}

/**
 * On boot, any `pending` rows or `processing` rows that have been in flight
 * longer than the timeout get rerun. Mirrors `recoverPendingEmails` in
 * `email-queue.service.ts`.
 */
export async function recoverPendingLabExtractions(): Promise<void> {
  const cutoff = new Date(Date.now() - TIMEOUT_MS);
  const stale = await db
    .select({ id: patientLabFiles.id })
    .from(patientLabFiles)
    .where(
      or(
        eq(patientLabFiles.extractionStatus, "pending"),
        and(
          eq(patientLabFiles.extractionStatus, "processing"),
          lt(patientLabFiles.uploadedAt, cutoff),
        ),
      ),
    );

  if (stale.length === 0) return;
  log.info({ count: stale.length }, "Re-queuing stale lab extractions");

  // Reset zombie 'processing' rows back to pending so the model can run on them.
  await db
    .update(patientLabFiles)
    .set({ extractionStatus: "pending" })
    .where(
      inArray(
        patientLabFiles.id,
        stale.map((s) => s.id),
      ),
    );

  for (const { id } of stale) {
    queueLabExtraction(id);
  }
}
