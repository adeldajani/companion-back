/**
 * GPT-5.4 vision extraction for a single lab file.
 *
 * Strategy:
 *  - Read the file from disk
 *  - For PDFs: render every page (capped) to PNG locally via pdfjs-dist +
 *    @napi-rs/canvas, then send each page as an `image_url` data URL
 *  - For images: send the single image as an `image_url` data URL
 *  - Constrain output via `response_format: json_schema` (strict mode)
 *  - Filter out anything whose canonical name isn't in our dictionary
 *  - Compute final extraction status from per-value confidences
 *
 * NOTE: We tried sending PDFs directly via the chat-completions `file`
 * content block — Azure OpenAI's gpt-5.4 deployment returned a generic 500
 * with an empty error body, so we render to PNG instead.
 */

import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { eq } from "drizzle-orm";
import { db } from "../../config/database";
import { openaiClient } from "../../config/openai";
import { env } from "../../config/env";
import {
  patientLabFiles,
  patientLabValues,
  type PatientLabFile,
} from "../../db/schema";
import { createChildLogger } from "../../config/logger";
import { CANONICAL_NAMES_SET } from "./canonical-tests";
import { renderPdfToPngs } from "./pdf-to-image";
import {
  extractionResultSchema,
  extractionSystemPrompt,
  extractionJsonSchema,
  userPromptText,
  type ExtractionResult,
} from "./extraction-prompt";

const log = createChildLogger("lab-extraction");

const PDF_MIME = "application/pdf";

interface ExtractionOutcome {
  status: "complete" | "needs_clearer_upload" | "failed";
  overallConfidence: "low" | "medium" | "high" | null;
  errorMessage: string | null;
  collectionDate: string | null;
  reportDate: string | null;
  pageCount: number;
  valuesInserted: number;
}

async function getPdfPageCount(buf: Buffer): Promise<number> {
  try {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    return doc.getPageCount();
  } catch (err) {
    log.warn({ err }, "Failed to read PDF page count, defaulting to 1");
    return 1;
  }
}

async function buildImagePartsFromFile(
  fileBuf: Buffer,
  mimeType: string,
): Promise<{ pages: Array<{ mime: string; dataUrl: string; pageNum: number }>; renderedPageCount: number }> {
  const lower = mimeType.toLowerCase();
  if (lower === PDF_MIME) {
    const pngs = await renderPdfToPngs(fileBuf);
    return {
      pages: pngs.map((buf, idx) => ({
        mime: "image/png",
        dataUrl: `data:image/png;base64,${buf.toString("base64")}`,
        pageNum: idx + 1,
      })),
      renderedPageCount: pngs.length,
    };
  }
  // Image upload — send as-is, single page.
  return {
    pages: [
      {
        mime: lower,
        dataUrl: `data:${lower};base64,${fileBuf.toString("base64")}`,
        pageNum: 1,
      },
    ],
    renderedPageCount: 1,
  };
}

async function callExtractionModel(
  fileBuf: Buffer,
  mimeType: string,
): Promise<{ result: ExtractionResult; renderedPageCount: number }> {
  const { pages, renderedPageCount } = await buildImagePartsFromFile(fileBuf, mimeType);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const userContent: any[] = [
    {
      type: "text",
      text: `${userPromptText}\n\nThe document has ${pages.length} page(s) attached as images, in order.`,
    },
    ...pages.map((p) => ({
      type: "image_url" as const,
      image_url: { url: p.dataUrl },
    })),
  ];

  // GPT-5 family deprecated `max_tokens` and `temperature` for chat completions —
  // use `max_completion_tokens` and rely on the default sampling.
  const completion = await openaiClient.chat.completions.create({
    model: env.VISION_DEP,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    messages: [
      { role: "system", content: extractionSystemPrompt },
      { role: "user", content: userContent },
    ] as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    response_format: {
      type: "json_schema",
      json_schema: extractionJsonSchema,
    } as any,
    max_completion_tokens: 4000,
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) throw new Error("Model returned empty content");

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    log.error({ err, raw: raw.slice(0, 500) }, "Failed to parse model JSON");
    throw new Error("Model returned invalid JSON");
  }

  return {
    result: extractionResultSchema.parse(parsed),
    renderedPageCount,
  };
}

function deriveStatus(result: ExtractionResult): {
  status: ExtractionOutcome["status"];
  errorMessage: string | null;
} {
  if (!result.isLabReport) {
    return {
      status: "needs_clearer_upload",
      errorMessage: "We couldn't recognize this as a lab report. Please upload a clearer photo or PDF.",
    };
  }

  if (result.values.length === 0) {
    return {
      status: "needs_clearer_upload",
      errorMessage: "No lab values could be read from this image. Please upload a clearer photo or PDF.",
    };
  }

  if (result.overallConfidence === "low") {
    return {
      status: "needs_clearer_upload",
      errorMessage:
        result.reasonForLowConfidence
          ? `${result.reasonForLowConfidence}. Please upload a clearer photo or PDF.`
          : "We couldn't read this clearly. Please upload a clearer photo or PDF.",
    };
  }

  // Half-or-more low-confidence values is treated as a fail-safe even if the
  // model self-rated its overall confidence as medium/high.
  const lowCount = result.values.filter((v) => v.confidence === "low").length;
  if (lowCount > result.values.length / 2) {
    return {
      status: "needs_clearer_upload",
      errorMessage:
        "Many values were too unclear to read. Please upload a clearer photo or PDF.",
    };
  }

  return { status: "complete", errorMessage: null };
}

function inferAbnormalFromRange(
  value: string,
  low: string | null,
  high: string | null,
): "low" | "normal" | "high" {
  const v = parseFloat(value);
  if (isNaN(v)) return "normal";
  const lo = low != null ? parseFloat(low) : NaN;
  const hi = high != null ? parseFloat(high) : NaN;
  if (!isNaN(lo) && v < lo) return "low";
  if (!isNaN(hi) && v > hi) return "high";
  return "normal";
}

/**
 * Lab reports often write inequalities like ">90" or "<5". The model
 * faithfully copies them. The DB stores `value` as numeric(14,4), which
 * rejects those strings — strip the operator and parse the numeric portion.
 * Returns null if there's no parseable number at all (caller drops the row).
 */
function normalizeValueForDb(raw: string): string | null {
  const trimmed = raw.trim();
  // Already a clean number?
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed;
  // Comparison operator prefix — drop it, keep the number behind it.
  const stripped = trimmed.replace(/^[<>=≤≥]+\s*/, "");
  if (/^-?\d+(\.\d+)?$/.test(stripped)) return stripped;
  // Range like "60-120" — take the midpoint to keep the row plottable.
  const range = stripped.match(/^(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)$/);
  if (range) {
    const lo = parseFloat(range[1]);
    const hi = parseFloat(range[2]);
    if (!isNaN(lo) && !isNaN(hi)) return ((lo + hi) / 2).toString();
  }
  return null;
}

function normalizeRangeForDb(raw: string | null): string | null {
  if (raw == null) return null;
  return normalizeValueForDb(raw);
}

/**
 * Run extraction on a single uploaded lab file. Updates the row directly.
 * Caller is responsible for status transitions before/after (this writes
 * the final status).
 */
export async function extractLabFile(file: PatientLabFile): Promise<ExtractionOutcome> {
  const start = Date.now();
  log.info({ fileId: file.id, mime: file.mimeType }, "Lab extraction starting");

  await db
    .update(patientLabFiles)
    .set({ extractionStatus: "processing" })
    .where(eq(patientLabFiles.id, file.id));

  let buf: Buffer;
  try {
    buf = await readFile(file.storagePath);
  } catch (err) {
    log.error({ err, fileId: file.id }, "File missing on disk");
    await db
      .update(patientLabFiles)
      .set({
        extractionStatus: "failed",
        errorMessage: "Stored file is missing on disk.",
      })
      .where(eq(patientLabFiles.id, file.id));
    return {
      status: "failed",
      overallConfidence: null,
      errorMessage: "Stored file is missing on disk.",
      collectionDate: null,
      reportDate: null,
      pageCount: file.pageCount,
      valuesInserted: 0,
    };
  }

  const pageCount =
    file.mimeType.toLowerCase() === PDF_MIME ? await getPdfPageCount(buf) : 1;

  let result: ExtractionResult;
  let renderedPageCount = pageCount;
  try {
    const r = await callExtractionModel(buf, file.mimeType);
    result = r.result;
    renderedPageCount = r.renderedPageCount;
  } catch (err) {
    log.error({ err, fileId: file.id }, "Extraction model call failed");
    const message = err instanceof Error ? err.message : "Extraction call failed";
    await db
      .update(patientLabFiles)
      .set({
        extractionStatus: "failed",
        errorMessage: message,
        pageCount,
      })
      .where(eq(patientLabFiles.id, file.id));
    return {
      status: "failed",
      overallConfidence: null,
      errorMessage: message,
      collectionDate: null,
      reportDate: null,
      pageCount,
      valuesInserted: 0,
    };
  }

  // Filter to canonical names only — anything else is invented vocabulary.
  const filteredValues = result.values.filter((v) =>
    CANONICAL_NAMES_SET.has(v.canonicalTestName),
  );
  if (filteredValues.length !== result.values.length) {
    log.warn(
      {
        fileId: file.id,
        dropped: result.values.length - filteredValues.length,
        names: result.values
          .filter((v) => !CANONICAL_NAMES_SET.has(v.canonicalTestName))
          .map((v) => v.canonicalTestName),
      },
      "Dropped values with non-canonical test names",
    );
    result.values = filteredValues;
  }

  const { status, errorMessage } = deriveStatus(result);

  // Persist values when we have something usable, regardless of whether
  // the *file* status is `complete` or `needs_clearer_upload` — the
  // patient may want to see and correct partial extractions either way.
  let valuesInserted = 0;
  const collectionDate = result.collectionDate;
  if (filteredValues.length > 0) {
    const valueRows: typeof patientLabValues.$inferInsert[] = [];
    for (const v of filteredValues) {
      const numericValue = normalizeValueForDb(v.value);
      if (numericValue == null) {
        log.warn(
          { fileId: file.id, raw: v.value, test: v.canonicalTestName },
          "Dropping value with unparseable numeric content",
        );
        continue;
      }
      valueRows.push({
        fileId: file.id,
        patientUserId: file.patientUserId,
        canonicalTestName: v.canonicalTestName,
        // Preserve the operator/range in raw_test_name so the patient
        // sees the original printed value when reviewing the file.
        rawTestName: v.value !== numericValue
          ? `${v.rawTestName} (printed as ${v.value})`
          : v.rawTestName,
        value: numericValue,
        unit: v.unit,
        referenceRangeLow: normalizeRangeForDb(v.referenceRangeLow),
        referenceRangeHigh: normalizeRangeForDb(v.referenceRangeHigh),
        abnormalFlag:
          v.abnormalFlag ??
          inferAbnormalFromRange(numericValue, v.referenceRangeLow, v.referenceRangeHigh),
        collectionDate: collectionDate ?? new Date().toISOString().slice(0, 10),
        sourcePage: v.sourcePage,
        sourceBbox: v.sourceBbox,
        confidence: v.confidence,
        status: "extracted" as const,
      });
    }

    if (valueRows.length > 0) {
      await db.insert(patientLabValues).values(valueRows);
      valuesInserted = valueRows.length;
    }
  }

  await db
    .update(patientLabFiles)
    .set({
      extractionStatus: status,
      overallConfidence: result.overallConfidence,
      errorMessage,
      collectionDate: collectionDate,
      reportDate: result.reportDate,
      pageCount: renderedPageCount,
    })
    .where(eq(patientLabFiles.id, file.id));

  log.info(
    {
      fileId: file.id,
      status,
      values: valuesInserted,
      ms: Date.now() - start,
      overallConfidence: result.overallConfidence,
    },
    "Lab extraction finished",
  );

  return {
    status,
    overallConfidence: result.overallConfidence,
    errorMessage,
    collectionDate,
    reportDate: result.reportDate,
    pageCount,
    valuesInserted,
  };
}
