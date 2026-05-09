import { env } from "../config/env";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("soniox");

const SONIOX_API_BASE = "https://api.soniox.com/v1";
const SONIOX_MODEL = "stt-async-v4";

export interface SonioxToken {
  text: string;
  start_ms: number;
  end_ms: number;
  confidence: number;
  speaker?: string;
  language?: string;
  is_audio_event?: boolean;
}

export interface SonioxTranscript {
  id: string;
  text: string;
  tokens: SonioxToken[];
}

export interface SonioxTranscription {
  id: string;
  status: "queued" | "processing" | "completed" | "error";
  created_at: string;
  model?: string;
  filename?: string;
  audio_duration_ms?: number;
  error_message?: string;
}

export interface SonioxFile {
  id: string;
  filename: string;
  size: number;
  created_at: string;
}

export interface SonioxContextKeyValue {
  key: string;
  value: string;
}

export interface SonioxContext {
  general?: SonioxContextKeyValue[];
  text?: string;
  terms?: string[];
}

export interface CreateTranscriptionOptions {
  fileId?: string;
  audioUrl?: string;
  languageHints?: string[];
  context?: SonioxContext;
  clientReferenceId?: string;
}

export const MEDICAL_CONTEXT: SonioxContext = {
  general: [
    { key: "domain", value: "healthcare" },
    { key: "topic", value: "patient health complaint" },
    { key: "setting", value: "patient self-recording" },
  ],
  terms: [
    "hypertension", "diabetes", "asthma", "arthritis", "migraine",
    "cholesterol", "anemia", "thyroid", "pneumonia", "bronchitis",
    "ضغط", "سكري", "حساسية", "صداع", "ألم", "وجع", "دواء", "علاج",
    "Aspirin", "Ibuprofen", "Paracetamol", "Metformin", "Omeprazole",
    "Amoxicillin", "Lisinopril", "Atorvastatin", "Metoprolol", "Losartan",
    "shoulder", "chest", "abdomen", "spine", "knee",
    "MRI", "CT scan", "X-ray", "ultrasound", "ECG", "EKG",
    "blood pressure", "heart rate", "temperature", "oxygen saturation",
  ],
};

function getApiKey(): string {
  if (!env.SONIOX_API_KEY) {
    throw new Error("SONIOX_API_KEY is not configured");
  }
  return env.SONIOX_API_KEY;
}

async function sonioxFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const apiKey = getApiKey();
  const url = `${SONIOX_API_BASE}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    log.error(
      { status: response.status, body: errorBody, endpoint },
      "Soniox API error"
    );
    throw new Error(`Soniox API error: ${response.status} - ${errorBody}`);
  }

  return response.json() as Promise<T>;
}

export async function uploadFile(
  buffer: Buffer,
  filename: string
): Promise<SonioxFile> {
  const apiKey = getApiKey();
  const formData = new FormData();
  const blob = new Blob([buffer]);
  formData.append("file", blob, filename);

  const response = await fetch(`${SONIOX_API_BASE}/files`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorBody = await response.text();
    log.error({ status: response.status, body: errorBody }, "File upload failed");
    throw new Error(`File upload failed: ${response.status} - ${errorBody}`);
  }

  const result = (await response.json()) as SonioxFile;
  log.info({ fileId: result.id, filename }, "File uploaded to Soniox");
  return result;
}

export async function createTranscription(
  options: CreateTranscriptionOptions
): Promise<SonioxTranscription> {
  if (!options.fileId && !options.audioUrl) {
    throw new Error("Either fileId or audioUrl must be provided");
  }

  const context = options.context ?? MEDICAL_CONTEXT;

  const body: Record<string, unknown> = {
    model: SONIOX_MODEL,
    enable_speaker_diarization: true,
    enable_language_identification: true,
    language_hints: options.languageHints || ["ar", "en"],
    context,
  };

  if (options.fileId) {
    body.file_id = options.fileId;
  } else if (options.audioUrl) {
    body.audio_url = options.audioUrl;
  }

  if (options.clientReferenceId) {
    body.client_reference_id = options.clientReferenceId;
  }

  const result = await sonioxFetch<SonioxTranscription>("/transcriptions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  log.info(
    { transcriptionId: result.id, status: result.status },
    "Transcription created"
  );
  return result;
}

export async function getTranscription(
  transcriptionId: string
): Promise<SonioxTranscription> {
  return sonioxFetch<SonioxTranscription>(`/transcriptions/${transcriptionId}`);
}

export async function getTranscript(
  transcriptionId: string
): Promise<SonioxTranscript> {
  return sonioxFetch<SonioxTranscript>(
    `/transcriptions/${transcriptionId}/transcript`
  );
}

export async function deleteTranscription(
  transcriptionId: string
): Promise<void> {
  const apiKey = getApiKey();
  const response = await fetch(
    `${SONIOX_API_BASE}/transcriptions/${transcriptionId}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    }
  );

  if (!response.ok && response.status !== 404) {
    const errorBody = await response.text();
    log.warn(
      { status: response.status, transcriptionId, errorBody },
      "Failed to delete transcription"
    );
  }

  log.info({ transcriptionId }, "Transcription deleted");
}

export async function deleteFile(fileId: string): Promise<void> {
  const apiKey = getApiKey();
  const response = await fetch(`${SONIOX_API_BASE}/files/${fileId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  if (!response.ok && response.status !== 404) {
    log.warn({ status: response.status, fileId }, "Failed to delete file");
  }

  log.info({ fileId }, "File deleted");
}

export function formatTranscriptForLLM(tokens: SonioxToken[]): string {
  if (!tokens.length) return "";

  const lines: string[] = [];
  let currentSpeaker: string | null = null;
  let currentText = "";

  for (const token of tokens) {
    if (token.is_audio_event) continue;

    const speaker = token.speaker || "unknown";

    if (currentSpeaker !== speaker) {
      if (currentSpeaker !== null && currentText.trim()) {
        lines.push(`[Speaker ${currentSpeaker}]: ${currentText.trim()}`);
      }
      currentSpeaker = speaker;
      currentText = token.text;
    } else {
      currentText += token.text;
    }
  }

  if (currentSpeaker !== null && currentText.trim()) {
    lines.push(`[Speaker ${currentSpeaker}]: ${currentText.trim()}`);
  }

  return lines.join("\n");
}

export function stripSpeakerLabels(formattedText: string): string {
  return formattedText
    .replace(/^\[Speaker \w+\]:\s*/gm, '')
    .split('\n')
    .join(' ')
    .trim();
}

export async function pollTranscriptionUntilComplete(
  transcriptionId: string,
  maxAttempts: number = 120,
  intervalMs: number = 5000
): Promise<SonioxTranscription> {
  for (let i = 0; i < maxAttempts; i++) {
    const transcription = await getTranscription(transcriptionId);

    if (transcription.status === "completed") {
      return transcription;
    }

    if (transcription.status === "error") {
      throw new Error(
        `Transcription failed: ${transcription.error_message || "Unknown error"}`
      );
    }

    log.debug(
      { transcriptionId, status: transcription.status, attempt: i + 1 },
      "Polling transcription status"
    );

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  throw new Error("Transcription timed out");
}
