import { eq, and, desc, count, asc, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "../config/database";
import {
  patientLabFiles,
  patientLabValues,
  type PatientLabFile,
  type PatientLabValue,
} from "../db/schema";
import { AppError } from "../middleware/error";
import { saveLabFile, deleteLabFile } from "./local-file.service";
import { queueLabExtraction } from "./lab-extraction/job-runner";
import { buildPaginationMeta, getOffset, type PaginationParams, type PaginationMeta } from "../utils/pagination";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("lab-results");

export interface LabFileSummary {
  id: string;
  source: PatientLabFile["source"];
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  pageCount: number;
  collectionDate: string | null;
  reportDate: string | null;
  uploadedAt: Date;
  extractionStatus: PatientLabFile["extractionStatus"];
  overallConfidence: PatientLabFile["overallConfidence"];
  errorMessage: string | null;
}

export interface LabValueDto {
  id: string;
  fileId: string;
  canonicalTestName: string;
  rawTestName: string;
  value: string;
  unit: string | null;
  referenceRangeLow: string | null;
  referenceRangeHigh: string | null;
  abnormalFlag: PatientLabValue["abnormalFlag"];
  collectionDate: string;
  sourcePage: number;
  sourceBbox: unknown;
  confidence: PatientLabValue["confidence"];
  status: PatientLabValue["status"];
  correctedValue: string | null;
  correctedAt: Date | null;
}

export interface LabFileDetail extends LabFileSummary {
  values: LabValueDto[];
}

export interface UploadResult {
  file: LabFileSummary;
  deduplicated: boolean;
}

function summarize(row: PatientLabFile): LabFileSummary {
  return {
    id: row.id,
    source: row.source,
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    fileSize: row.fileSize,
    pageCount: row.pageCount,
    collectionDate: row.collectionDate,
    reportDate: row.reportDate,
    uploadedAt: row.uploadedAt,
    extractionStatus: row.extractionStatus,
    overallConfidence: row.overallConfidence,
    errorMessage: row.errorMessage,
  };
}

function valueToDto(row: PatientLabValue): LabValueDto {
  return {
    id: row.id,
    fileId: row.fileId,
    canonicalTestName: row.canonicalTestName,
    rawTestName: row.rawTestName,
    value: row.value,
    unit: row.unit,
    referenceRangeLow: row.referenceRangeLow,
    referenceRangeHigh: row.referenceRangeHigh,
    abnormalFlag: row.abnormalFlag,
    collectionDate: row.collectionDate,
    sourcePage: row.sourcePage,
    sourceBbox: row.sourceBbox,
    confidence: row.confidence,
    status: row.status,
    correctedValue: row.correctedValue,
    correctedAt: row.correctedAt,
  };
}

export async function uploadPatientLabFile(
  patientUserId: string,
  file: File,
): Promise<UploadResult> {
  const fileId = randomUUID();
  const saved = await saveLabFile(patientUserId, fileId, file);

  // Dedup against any existing row with the same hash for this patient.
  const existing = await db.query.patientLabFiles.findFirst({
    where: and(
      eq(patientLabFiles.patientUserId, patientUserId),
      eq(patientLabFiles.fileHash, saved.fileHash),
    ),
  });

  if (existing) {
    // We just wrote a duplicate file to disk — clean it up so we don't leak storage.
    await deleteLabFile(saved.storagePath);
    log.info(
      { patientUserId, existingFileId: existing.id, hash: saved.fileHash },
      "Lab file already exists for patient (dedup hit)",
    );
    return { file: summarize(existing), deduplicated: true };
  }

  const [row] = await db
    .insert(patientLabFiles)
    .values({
      id: fileId,
      patientUserId,
      source: "patient_upload",
      originalFilename: file.name,
      mimeType: saved.mimeType,
      fileSize: saved.fileSize,
      storagePath: saved.storagePath,
      fileHash: saved.fileHash,
      pageCount: 1, // Updated by extraction job once it inspects the PDF.
      extractionStatus: "pending",
    })
    .returning();

  log.info(
    { patientUserId, fileId: row.id, mime: saved.mimeType },
    "Created patient_lab_files row (status=pending)",
  );

  // Fire-and-forget extraction. Failures only affect this row's status —
  // the upload response has already been returned to the client.
  queueLabExtraction(row.id);

  return { file: summarize(row), deduplicated: false };
}

export async function listPatientLabFiles(
  patientUserId: string,
  pagination: PaginationParams,
): Promise<{ files: LabFileSummary[]; meta: PaginationMeta }> {
  const { page, limit } = pagination;
  const offset = getOffset(page, limit);

  const [totals, rows] = await Promise.all([
    db
      .select({ total: count() })
      .from(patientLabFiles)
      .where(eq(patientLabFiles.patientUserId, patientUserId)),
    db
      .select()
      .from(patientLabFiles)
      .where(eq(patientLabFiles.patientUserId, patientUserId))
      .orderBy(desc(patientLabFiles.uploadedAt))
      .limit(limit)
      .offset(offset),
  ]);

  const total = totals[0]?.total ?? 0;
  return {
    files: rows.map(summarize),
    meta: buildPaginationMeta(page, limit, total),
  };
}

async function findOwnedFile(patientUserId: string, fileId: string): Promise<PatientLabFile> {
  const file = await db.query.patientLabFiles.findFirst({
    where: and(
      eq(patientLabFiles.id, fileId),
      eq(patientLabFiles.patientUserId, patientUserId),
    ),
  });
  if (!file) throw new AppError(404, "NOT_FOUND", "Lab file not found");
  return file;
}

export async function getPatientLabFile(
  patientUserId: string,
  fileId: string,
): Promise<LabFileDetail> {
  const file = await findOwnedFile(patientUserId, fileId);
  const values = await db
    .select()
    .from(patientLabValues)
    .where(eq(patientLabValues.fileId, fileId))
    .orderBy(asc(patientLabValues.canonicalTestName));

  return {
    ...summarize(file),
    values: values.map(valueToDto),
  };
}

export async function getPatientLabFileForStream(
  patientUserId: string,
  fileId: string,
): Promise<{ storagePath: string; mimeType: string; originalFilename: string }> {
  const file = await findOwnedFile(patientUserId, fileId);
  return {
    storagePath: file.storagePath,
    mimeType: file.mimeType,
    originalFilename: file.originalFilename,
  };
}

export async function correctLabValue(
  patientUserId: string,
  fileId: string,
  valueId: string,
  newValue: string,
): Promise<LabValueDto> {
  // Authorize via patient-owned file.
  await findOwnedFile(patientUserId, fileId);

  const [updated] = await db
    .update(patientLabValues)
    .set({
      correctedValue: newValue,
      correctedAt: sql`now()`,
      status: "corrected_by_patient",
    })
    .where(
      and(
        eq(patientLabValues.id, valueId),
        eq(patientLabValues.fileId, fileId),
      ),
    )
    .returning();

  if (!updated) throw new AppError(404, "NOT_FOUND", "Lab value not found");
  return valueToDto(updated);
}

export async function deletePatientLabFile(
  patientUserId: string,
  fileId: string,
): Promise<void> {
  const file = await findOwnedFile(patientUserId, fileId);
  await deleteLabFile(file.storagePath);
  await db.delete(patientLabFiles).where(eq(patientLabFiles.id, fileId));
}
