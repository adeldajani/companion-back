import { createChildLogger } from "../config/logger";
import {
  uploadFile,
  createTranscription,
  pollTranscriptionUntilComplete,
  getTranscript,
  formatTranscriptForLLM,
  deleteTranscription,
  deleteFile,
  type SonioxToken,
} from "./soniox.service";

const log = createChildLogger("transcription");

export function detectPrimaryLanguage(tokens: SonioxToken[]): string {
  if (!tokens.length) return "en";

  const languageCounts: Record<string, number> = {};

  for (const token of tokens) {
    if (token.is_audio_event) continue;
    const lang = token.language || "en";
    languageCounts[lang] = (languageCounts[lang] || 0) + 1;
  }

  let maxCount = 0;
  let primaryLanguage = "en";

  for (const [lang, count] of Object.entries(languageCounts)) {
    if (count > maxCount) {
      maxCount = count;
      primaryLanguage = lang;
    }
  }

  return primaryLanguage;
}

export async function transcribeAudio(
  audioBuffer: Buffer,
  filename: string = "audio.wav"
): Promise<{
  transcript: string;
  language: string;
  duration?: number;
}> {
  let fileId: string | undefined;
  let transcriptionId: string | undefined;

  try {
    const uploadedFile = await uploadFile(audioBuffer, filename);
    fileId = uploadedFile.id;

    const transcription = await createTranscription({
      fileId: uploadedFile.id,
      languageHints: ["ar", "en"],
    });
    transcriptionId = transcription.id;

    const completedTranscription = await pollTranscriptionUntilComplete(transcriptionId);

    const transcript = await getTranscript(transcriptionId);

    const formattedText = formatTranscriptForLLM(transcript.tokens);
    const language = detectPrimaryLanguage(transcript.tokens);
    const duration = completedTranscription.audio_duration_ms
      ? completedTranscription.audio_duration_ms / 1000
      : undefined;

    return {
      transcript: formattedText,
      language,
      duration,
    };
  } catch (error) {
    log.error({ error }, "Transcription failed");
    throw error;
  } finally {
    if (transcriptionId) {
      try {
        await deleteTranscription(transcriptionId);
      } catch (cleanupError) {
        log.warn({ error: cleanupError, transcriptionId }, "Failed to delete transcription");
      }
    }
    if (fileId) {
      try {
        await deleteFile(fileId);
      } catch (cleanupError) {
        log.warn({ error: cleanupError, fileId }, "Failed to delete file");
      }
    }
  }
}

export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
}
