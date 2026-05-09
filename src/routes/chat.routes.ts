import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import type { Variables } from "../types";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { chatRateLimit } from "../middleware/rate-limit";
import {
  createConversation,
  listConversations,
  getConversationWithMessages,
  sendMessageAndGetResponse,
  archiveConversation,
  getOrCreateSingleConversation,
  startNewConversation,
  clearConversationContextVisit,
  type ChatProgressEvent,
} from "../services/chat.service";
import { parsePagination } from "../utils/pagination";
import { uploadPatientAudio, uploadChatImage } from "../services/blob.service";
import { processPatientNote } from "../services/note-processor.service";
import { patientNotes, patientChatMessages } from "../db/schema";
import { db } from "../config/database";
import { eq, and } from "drizzle-orm";
import { createChildLogger } from "../config/logger";
import { AppError } from "../middleware/error";

const log = createChildLogger("chat-routes");

const chat = new Hono<{ Variables: Variables }>();

// All routes require auth
chat.use("*", authMiddleware);

// ─── GET /capabilities — Advertise chat feature flags ──
chat.get("/capabilities", async (c) => {
  return c.json({ success: true, data: { supportsVision: true } });
});

// ─── GET /conversation — Get or create the current personalized conversation ──
chat.get("/conversation", async (c) => {
  const user = c.get("user");
  const result = await getOrCreateSingleConversation(user.id);

  return c.json({
    success: true,
    data: result,
  });
});

// ─── POST /conversation/new — Archive current conversation and start fresh ──
chat.post("/conversation/new", async (c) => {
  const user = c.get("user");
  const result = await startNewConversation(user.id);

  return c.json({
    success: true,
    data: result,
  });
});

// ─── POST /conversations — Create conversation (legacy, still used for visit_specific) ──
const createConversationSchema = z.object({
  mode: z.enum(["personalized", "visit_specific", "note_specific"]),
  title: z.string().max(255).optional(),
  sessionId: z.string().optional(),
  noteId: z.string().uuid().optional(),
}).refine(
  (data) => {
    if (data.mode === "visit_specific" && !data.sessionId) return false;
    if (data.mode === "note_specific" && !data.noteId) return false;
    return true;
  },
  { message: "sessionId/noteId is required for the selected mode", path: ["sessionId"] }
);

chat.post("/conversations", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const input = createConversationSchema.parse(body);

  const result = await createConversation(user.id, input);

  return c.json({
    success: true,
    data: result,
  });
});

// ─── GET /conversations — List conversations ──
chat.get("/conversations", async (c) => {
  const user = c.get("user");
  const pagination = parsePagination({
    page: c.req.query("page"),
    limit: c.req.query("limit"),
  });

  const result = await listConversations(user.id, pagination, {
    mode: c.req.query("mode"),
    status: c.req.query("status"),
  });

  return c.json({
    success: true,
    data: result.data,
    pagination: result.pagination,
  });
});

// ─── GET /conversations/:id — Get conversation + messages ──
chat.get("/conversations/:id", async (c) => {
  const user = c.get("user");
  const conversationId = c.req.param("id");

  const result = await getConversationWithMessages(user.id, conversationId);

  return c.json({
    success: true,
    data: result,
  });
});

// ─── POST /conversations/:id/messages — Send message → AI response ──
// Lenient UUID regex (any 36-char hex-with-dashes) — Zod v4's strict .uuid()
// rejects legacy/seed UUIDs whose version field isn't in [1-8].
const UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const sendMessageSchema = z.object({
  // Empty content is allowed when a lab file is attached — the backend
  // synthesizes a placeholder so the user-message row stays valid.
  content: z.string().max(4000),
  contextVisitId: z.string().regex(UUID_REGEX, "contextVisitId must be a UUID").optional(),
  labFileId: z.string().regex(UUID_REGEX, "labFileId must be a UUID").optional(),
});

interface ParsedSendMessage {
  content: string;
  imageUrl?: string;
  contextVisitId?: string;
  labFileId?: string;
}

/// Parses the body of /messages and /messages/stream — shared because both
/// endpoints accept the same multipart-or-JSON contract. Throws AppError on
/// validation failures; uploads any attached image and returns its URL.
async function parseSendMessageRequest(c: {
  req: { header: (n: string) => string | undefined; formData: () => Promise<FormData>; json: () => Promise<unknown> };
  get: (k: "user") => { id: string };
}): Promise<ParsedSendMessage> {
  const user = c.get("user");
  const contentType = c.req.header("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await c.req.formData();

    let contextVisitId: string | undefined;
    const contextVisitIdField = formData.get("contextVisitId");
    if (contextVisitIdField && typeof contextVisitIdField === "string") {
      if (!UUID_REGEX.test(contextVisitIdField)) {
        throw new AppError(400, "VALIDATION_ERROR", "contextVisitId must be a valid UUID");
      }
      contextVisitId = contextVisitIdField;
    }

    let labFileId: string | undefined;
    const labFileIdField = formData.get("labFileId");
    if (labFileIdField && typeof labFileIdField === "string") {
      if (!UUID_REGEX.test(labFileIdField)) {
        throw new AppError(400, "VALIDATION_ERROR", "labFileId must be a valid UUID");
      }
      labFileId = labFileIdField;
    }

    const contentField = formData.get("content");
    let content = "";
    if (contentField && typeof contentField === "string") {
      content = contentField.trim();
      if (content.length > 4000) {
        throw new AppError(400, "VALIDATION_ERROR", "content must be at most 4000 characters");
      }
    }
    if (content.length === 0 && !labFileId) {
      throw new AppError(400, "VALIDATION_ERROR", "content is required when no lab file is attached");
    }

    let imageUrl: string | undefined;
    const imageFile = formData.get("image") as File | null;
    if (imageFile && imageFile.size > 0) {
      if (!imageFile.type.startsWith("image/")) {
        throw new AppError(400, "INVALID_IMAGE", "Image must be under 10MB and be an image file");
      }
      if (imageFile.size > 10 * 1024 * 1024) {
        throw new AppError(400, "INVALID_IMAGE", "Image must be under 10MB and be an image file");
      }
      const uploadResult = await uploadChatImage(user.id, imageFile);
      imageUrl = uploadResult.url;
    }

    return { content, imageUrl, contextVisitId, labFileId };
  }

  // JSON path (no image support, but keeps the contract for plain-text sends)
  const body = await c.req.json();
  const parsed = sendMessageSchema.parse(body);
  if (parsed.content.trim().length === 0 && !parsed.labFileId) {
    throw new AppError(400, "VALIDATION_ERROR", "content is required when no lab file is attached");
  }
  return {
    content: parsed.content.trim(),
    contextVisitId: parsed.contextVisitId,
    labFileId: parsed.labFileId,
  };
}

chat.post("/conversations/:id/messages", chatRateLimit, async (c) => {
  const user = c.get("user");
  const conversationId = c.req.param("id");

  const { content, imageUrl, contextVisitId, labFileId } = await parseSendMessageRequest(c);

  const result = await sendMessageAndGetResponse(user.id, conversationId, content, {
    imageUrl,
    contextVisitId,
    labFileId,
  });

  return c.json({
    success: true,
    data: result,
  });
});

// ─── POST /conversations/:id/messages/stream — SSE streaming variant of /messages ──
// Emits events: status (initial "thinking"), tool_start, tool_complete, complete (final payload), error.
chat.post("/conversations/:id/messages/stream", chatRateLimit, async (c) => {
  const user = c.get("user");
  const conversationId = c.req.param("id");

  const { content, imageUrl, contextVisitId, labFileId } = await parseSendMessageRequest(c);

  return streamSSE(c, async (stream) => {
    const events: ChatProgressEvent[] = [];
    const onProgress = (event: ChatProgressEvent) => {
      events.push(event);
    };

    // Drain queued progress events to the SSE stream as soon as they arrive
    const flushQueued = async () => {
      while (events.length > 0) {
        const ev = events.shift()!;
        await stream.writeSSE({ event: ev.type, data: JSON.stringify(ev) });
      }
    };

    // Poll-flush every 50ms while the AI call runs in parallel
    const flushTimer = setInterval(() => { void flushQueued(); }, 50);

    try {
      const result = await sendMessageAndGetResponse(user.id, conversationId, content, {
        imageUrl,
        contextVisitId,
        labFileId,
        onProgress,
      });
      clearInterval(flushTimer);
      await flushQueued();
      await stream.writeSSE({
        event: "complete",
        data: JSON.stringify(result),
      });
    } catch (err) {
      clearInterval(flushTimer);
      await flushQueued();
      const message = err instanceof AppError ? err.message : "AI response failed";
      const code = err instanceof AppError ? err.code : "AI_ERROR";
      await stream.writeSSE({
        event: "error",
        data: JSON.stringify({ code, message }),
      });
    }
  });
});

// ─── POST /conversations/:id/voice-message — Upload voice → transcribe → AI response ──

const ALLOWED_AUDIO_TYPES = [
  "audio/wav", "audio/x-wav", "audio/wave",
  "audio/mp4", "audio/m4a", "audio/x-m4a",
  "audio/aac", "audio/mpeg", "audio/webm",
  "application/octet-stream",
];

chat.post("/conversations/:id/voice-message", chatRateLimit, async (c) => {
  const user = c.get("user");
  const conversationId = c.req.param("id");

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

  // Phase A: Upload + create records + return immediately
  const uploadResult = await uploadPatientAudio(user.id, audioFile);

  // Create patient note record
  const [note] = await db
    .insert(patientNotes)
    .values({
      patientUserId: user.id,
      blobUrl: uploadResult.url,
      blobName: uploadResult.blobName,
      status: "uploaded",
      progress: 10,
    })
    .returning({ id: patientNotes.id });

  // Insert placeholder user message
  const [placeholderMessage] = await db
    .insert(patientChatMessages)
    .values({
      conversationId,
      role: "user",
      content: "[Voice note — transcribing...]",
    })
    .returning({ id: patientChatMessages.id });

  // Phase B: Background processing
  const audioBuffer = Buffer.from(await audioFile.arrayBuffer());

  // Fire-and-forget: process note, then generate AI response
  (async () => {
    try {
      // Process the note (transcribe + summarize)
      await processPatientNote(note.id, audioBuffer, audioFile.name);

      // Fetch the completed note
      const completedNote = await db.query.patientNotes.findFirst({
        where: eq(patientNotes.id, note.id),
        columns: { rawTranscript: true, summary: true, title: true, status: true },
      });

      if (!completedNote || completedNote.status !== "completed" || !completedNote.rawTranscript) {
        await db
          .update(patientChatMessages)
          .set({ content: "[Voice note — transcription failed]" })
          .where(eq(patientChatMessages.id, placeholderMessage.id));
        return;
      }

      const transcriptContent = completedNote.summary
        ? `[Voice Note: ${completedNote.title || "Recording"}]\n\n${completedNote.rawTranscript}\n\nSummary: ${completedNote.summary}`
        : `[Voice Note: ${completedNote.title || "Recording"}]\n\n${completedNote.rawTranscript}`;

      // Delete the placeholder — sendMessageAndGetResponse will insert the real user message + AI response
      await db.delete(patientChatMessages).where(eq(patientChatMessages.id, placeholderMessage.id));

      // Generate AI response (inserts user message + assistant response, increments count by 2)
      await sendMessageAndGetResponse(user.id, conversationId, transcriptContent);

    } catch (err) {
      log.error({ err, noteId: note.id, conversationId }, "Voice message background processing failed");
      try {
        await db
          .update(patientChatMessages)
          .set({ content: "[Voice note — processing failed]" })
          .where(eq(patientChatMessages.id, placeholderMessage.id));
      } catch (_) { /* ignore cleanup errors */ }
    }
  })();

  return c.json({
    success: true,
    data: {
      noteId: note.id,
      placeholderMessageId: placeholderMessage.id,
    },
  });
});

// ─── GET /conversations/:id/voice-status/:noteId — Poll voice note processing status ──
chat.get("/conversations/:id/voice-status/:noteId", async (c) => {
  const user = c.get("user");
  const noteId = c.req.param("noteId");

  const note = await db.query.patientNotes.findFirst({
    where: and(
      eq(patientNotes.id, noteId),
      eq(patientNotes.patientUserId, user.id)
    ),
    columns: { status: true, progress: true, errorMessage: true, title: true },
  });

  if (!note) {
    return c.json(
      { success: false, error: { code: "NOT_FOUND", message: "Note not found" } },
      404
    );
  }

  return c.json({
    success: true,
    data: {
      status: note.status,
      progress: note.progress,
      errorMessage: note.errorMessage,
      title: note.title,
    },
  });
});

// ─── DELETE /conversations/:id/context-visit — Clear sticky visit attachment ──
chat.delete("/conversations/:id/context-visit", async (c) => {
  const user = c.get("user");
  const conversationId = c.req.param("id");
  await clearConversationContextVisit(user.id, conversationId);
  return c.json({ success: true });
});

// ─── DELETE /conversations/:id — Archive conversation ──
chat.delete("/conversations/:id", async (c) => {
  const user = c.get("user");
  const conversationId = c.req.param("id");

  await archiveConversation(user.id, conversationId);

  return c.json({
    success: true,
    message: "Conversation archived",
  });
});

export default chat;
