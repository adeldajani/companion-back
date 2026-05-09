import { eq } from "drizzle-orm";
import { db } from "../config/database";
import { patientNotes } from "../db/schema";
import { openaiClient } from "../config/openai";
import { env } from "../config/env";
import { transcribeAudio, countWords } from "./transcription.service";
import { stripSpeakerLabels } from "./soniox.service";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("note-processor");

const PROCESSING_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

async function updateNoteStatus(
  noteId: string,
  status: string,
  progress: number,
  extra: Record<string, unknown> = {}
): Promise<void> {
  await db
    .update(patientNotes)
    .set({ status, progress, updatedAt: new Date(), ...extra })
    .where(eq(patientNotes.id, noteId));
}

async function generateSummary(transcript: string): Promise<string> {
  const plainText = stripSpeakerLabels(transcript);

  const response = await openaiClient.chat.completions.create({
    model: env.CHAT_DEP,
    messages: [
      {
        role: "system",
        content: `You are a medical assistant that summarizes patient health complaint recordings.
Create a clear, structured summary that includes:
- **Main Complaint**: The primary issue the patient is describing
- **Symptoms**: All symptoms mentioned
- **Duration/Frequency**: How long symptoms have persisted and how often they occur
- **Other Details**: Any other relevant information (triggers, severity, what helps/worsens it)

Be concise and factual. Use the patient's own words where possible. Do not add medical advice or diagnoses.
If the recording is in Arabic, provide the summary in Arabic.`,
      },
      {
        role: "user",
        content: `Summarize the following patient health recording:\n\n${plainText}`,
      },
    ],
    temperature: 0.2,
    max_tokens: 1500,
  });

  return response.choices[0]?.message?.content || "Summary could not be generated.";
}

export async function generateTitle(transcript: string): Promise<string> {
  const plainText = stripSpeakerLabels(transcript).substring(0, 500);

  const response = await openaiClient.chat.completions.create({
    model: env.CHAT_DEP,
    messages: [
      {
        role: "system",
        content: "Generate a very short title (3-6 words) for this patient health complaint recording. Just the title, nothing else. If the recording is in Arabic, provide the title in Arabic.",
      },
      {
        role: "user",
        content: plainText,
      },
    ],
    temperature: 0.3,
    max_tokens: 30,
  });

  return response.choices[0]?.message?.content?.trim() || "Health Note";
}

export async function processPatientNote(
  noteId: string,
  audioBuffer: Buffer,
  filename: string
): Promise<void> {
  const timeout = setTimeout(async () => {
    log.error({ noteId }, "Processing timed out");
    await updateNoteStatus(noteId, "error", 0, {
      errorMessage: "Processing timed out after 10 minutes",
    });
  }, PROCESSING_TIMEOUT_MS);

  try {
    // Step 1: Transcribe
    await updateNoteStatus(noteId, "transcribing", 30);

    const result = await transcribeAudio(audioBuffer, filename);

    if (!result.transcript || result.transcript.trim().length === 0) {
      await updateNoteStatus(noteId, "error", 0, {
        errorMessage: "No speech detected in the recording",
      });
      return;
    }

    const wordCount = countWords(result.transcript);

    await updateNoteStatus(noteId, "summarizing", 70, {
      rawTranscript: result.transcript,
      language: result.language,
      wordCount,
      durationSeconds: result.duration ? Math.round(result.duration) : null,
    });

    // Step 2: Generate summary and title
    const [summary, title] = await Promise.all([
      generateSummary(result.transcript),
      generateTitle(result.transcript),
    ]);

    // Step 3: Complete
    await updateNoteStatus(noteId, "completed", 100, {
      summary,
      title,
    });

    log.info({ noteId, wordCount, language: result.language }, "Patient note processed successfully");
  } catch (error) {
    log.error({ error, noteId }, "Failed to process patient note");
    await updateNoteStatus(noteId, "error", 0, {
      errorMessage: error instanceof Error ? error.message : "Processing failed",
    });
  } finally {
    clearTimeout(timeout);
  }
}
