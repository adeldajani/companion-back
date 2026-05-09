import { eq, and, desc, count } from "drizzle-orm";
import { db } from "../config/database";
import { patientNotes } from "../db/schema";
import { AppError } from "../middleware/error";
import { deleteBlobIfExists } from "./blob.service";
import { buildPaginationMeta, getOffset, type PaginationParams, type PaginationMeta } from "../utils/pagination";

export interface PatientNoteResult {
  id: string;
  title: string | null;
  status: string;
  progress: number;
  rawTranscript: string | null;
  summary: string | null;
  durationSeconds: number | null;
  language: string | null;
  wordCount: number | null;
  errorMessage: string | null;
  createdAt: Date;
}

export async function listPatientNotes(
  userId: string,
  pagination: PaginationParams
): Promise<{ notes: PatientNoteResult[]; meta: PaginationMeta }> {
  const { page, limit } = pagination;
  const offset = getOffset(page, limit);

  const [totalResult, notes] = await Promise.all([
    db.select({ count: count() }).from(patientNotes).where(eq(patientNotes.patientUserId, userId)),
    db
      .select({
        id: patientNotes.id,
        title: patientNotes.title,
        status: patientNotes.status,
        progress: patientNotes.progress,
        rawTranscript: patientNotes.rawTranscript,
        summary: patientNotes.summary,
        durationSeconds: patientNotes.durationSeconds,
        language: patientNotes.language,
        wordCount: patientNotes.wordCount,
        errorMessage: patientNotes.errorMessage,
        createdAt: patientNotes.createdAt,
      })
      .from(patientNotes)
      .where(eq(patientNotes.patientUserId, userId))
      .orderBy(desc(patientNotes.createdAt))
      .limit(limit)
      .offset(offset),
  ]);

  const total = totalResult[0]?.count ?? 0;
  return { notes, meta: buildPaginationMeta(page, limit, total) };
}

export async function getPatientNote(
  userId: string,
  noteId: string
): Promise<PatientNoteResult> {
  const note = await db.query.patientNotes.findFirst({
    where: and(
      eq(patientNotes.id, noteId),
      eq(patientNotes.patientUserId, userId)
    ),
  });

  if (!note) {
    throw new AppError(404, "NOT_FOUND", "Note not found");
  }

  return {
    id: note.id,
    title: note.title,
    status: note.status,
    progress: note.progress,
    rawTranscript: note.rawTranscript,
    summary: note.summary,
    durationSeconds: note.durationSeconds,
    language: note.language,
    wordCount: note.wordCount,
    errorMessage: note.errorMessage,
    createdAt: note.createdAt,
  };
}

export async function getPatientNoteStatus(
  userId: string,
  noteId: string
): Promise<{ status: string; progress: number; errorMessage: string | null }> {
  const note = await db.query.patientNotes.findFirst({
    where: and(
      eq(patientNotes.id, noteId),
      eq(patientNotes.patientUserId, userId)
    ),
    columns: { status: true, progress: true, errorMessage: true },
  });

  if (!note) {
    throw new AppError(404, "NOT_FOUND", "Note not found");
  }

  return { status: note.status, progress: note.progress, errorMessage: note.errorMessage };
}

export async function deletePatientNote(
  userId: string,
  noteId: string
): Promise<void> {
  const note = await db.query.patientNotes.findFirst({
    where: and(
      eq(patientNotes.id, noteId),
      eq(patientNotes.patientUserId, userId)
    ),
    columns: { id: true, blobName: true },
  });

  if (!note) {
    throw new AppError(404, "NOT_FOUND", "Note not found");
  }

  if (note.blobName) {
    await deleteBlobIfExists(note.blobName);
  }

  await db.delete(patientNotes).where(eq(patientNotes.id, note.id));
}
