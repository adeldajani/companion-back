import { Hono } from "hono";
import type { Variables } from "../types";
import { authMiddleware } from "../middleware/auth";
import { uploadPatientAudio } from "../services/blob.service";
import { processPatientNote } from "../services/note-processor.service";
import {
  listPatientNotes,
  getPatientNote,
  getPatientNoteStatus,
  deletePatientNote,
} from "../services/patient-notes.service";
import { patientNotes } from "../db/schema";
import { db } from "../config/database";
import { parsePagination } from "../utils/pagination";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("patient-notes-routes");

const patientNotesRouter = new Hono<{ Variables: Variables }>();

patientNotesRouter.use("*", authMiddleware);

const ALLOWED_AUDIO_TYPES = [
  "audio/wav", "audio/x-wav", "audio/wave",
  "audio/mp4", "audio/m4a", "audio/x-m4a",
  "audio/aac", "audio/mpeg", "audio/webm",
  "application/octet-stream",
];

// POST /upload — Upload audio recording and start processing
patientNotesRouter.post("/upload", async (c) => {
  const user = c.get("user");

  const formData = await c.req.formData();
  const audioFile = formData.get("audio") as File | null;

  if (!audioFile || audioFile.size === 0) {
    return c.json(
      { success: false, error: { code: "VALIDATION_ERROR", message: "Audio file is required" } },
      400
    );
  }

  if (!ALLOWED_AUDIO_TYPES.includes(audioFile.type)) {
    return c.json(
      { success: false, error: { code: "INVALID_FILE_TYPE", message: "Unsupported audio format" } },
      400
    );
  }

  const MAX_SIZE = 50 * 1024 * 1024; // 50MB
  if (audioFile.size > MAX_SIZE) {
    return c.json(
      { success: false, error: { code: "FILE_TOO_LARGE", message: "Audio file must be less than 50MB" } },
      400
    );
  }

  // Upload to blob storage
  const uploadResult = await uploadPatientAudio(user.id, audioFile);

  // Create DB record
  const [note] = await db
    .insert(patientNotes)
    .values({
      patientUserId: user.id,
      blobUrl: uploadResult.url,
      blobName: uploadResult.blobName,
      status: "uploaded",
      progress: 10,
    })
    .returning({
      id: patientNotes.id,
      status: patientNotes.status,
      progress: patientNotes.progress,
      createdAt: patientNotes.createdAt,
    });

  // Start async processing
  const audioBuffer = Buffer.from(await audioFile.arrayBuffer());
  processPatientNote(note.id, audioBuffer, audioFile.name).catch((err) => {
    log.error({ err, noteId: note.id }, "Background processing failed");
  });

  return c.json({
    success: true,
    data: {
      id: note.id,
      status: note.status,
      progress: note.progress,
      createdAt: note.createdAt,
    },
  });
});

// GET / — List patient notes
patientNotesRouter.get("/", async (c) => {
  const user = c.get("user");
  const pagination = parsePagination(c.req.query());
  const result = await listPatientNotes(user.id, pagination);

  return c.json({
    success: true,
    data: result.notes,
    pagination: result.meta,
  });
});

// GET /:id — Get single note detail
patientNotesRouter.get("/:id", async (c) => {
  const user = c.get("user");
  const noteId = c.req.param("id");
  const note = await getPatientNote(user.id, noteId);

  return c.json({ success: true, data: note });
});

// GET /:id/status — Get processing status (for polling)
patientNotesRouter.get("/:id/status", async (c) => {
  const user = c.get("user");
  const noteId = c.req.param("id");
  const status = await getPatientNoteStatus(user.id, noteId);

  return c.json({ success: true, data: status });
});

// DELETE /:id — Delete note
patientNotesRouter.delete("/:id", async (c) => {
  const user = c.get("user");
  const noteId = c.req.param("id");
  await deletePatientNote(user.id, noteId);

  return c.json({ success: true, message: "Note deleted" });
});

export default patientNotesRouter;
