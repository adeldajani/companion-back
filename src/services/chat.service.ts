import { eq, and, desc, sql, inArray, asc, gt } from "drizzle-orm";
import { db } from "../config/database";
import {
  patientChatConversations,
  patientChatMessages,
  patientDoctorLinks,
  patients,
  visitSummaries,
  sessions,
  encounterAnalyses,
  patientMedications,
  patientAllergies,
  patientNotes,
  patientLabFiles,
  patientLabValues,
} from "../db/schema";
import { AppError } from "../middleware/error";
import { openaiClient } from "../config/openai";
import { env } from "../config/env";
import { buildPaginationMeta, getOffset, type PaginationParams, type PaginationMeta } from "../utils/pagination";
import { getPatientRecordIds, getVisitDetail } from "./visits.service";
import { createChildLogger } from "../config/logger";
import { chatTools, executeTool, type ToolAction, type Citation } from "./chat-tools.service";

const log = createChildLogger("chat");

// ─── Types ────────────────────────────────────────────────────────────

export interface CreateConversationInput {
  mode: "personalized" | "visit_specific" | "note_specific";
  title?: string;
  sessionId?: string;
  noteId?: string;
}

export interface ConversationResult {
  id: string;
  mode: string;
  title: string | null;
  status: string;
  messageCount: number;
  lastMessageAt: Date | null;
  sessionId: string | null;
  contextVisitId: string | null;
  createdAt: Date;
}

export interface MessageResult {
  id: string;
  role: string;
  content: string;
  tokenCount: number | null;
  createdAt: Date;
  canvasAction?: CanvasAction | null;
  attachedLabFileId?: string | null;
  /// Inline citations referenced from assistant text via [cN] markers.
  citations?: Citation[] | null;
}

export interface ConversationWithMessages extends ConversationResult {
  messages: MessageResult[];
}

export interface CanvasAction {
  canvasType: string;
  data: unknown;
}

export interface SendMessageResponse {
  userMessage: MessageResult;
  assistantMessage: MessageResult;
  toolActions?: ToolAction[];
  canvasActions?: CanvasAction[];
}

export type ChatProgressEvent =
  | { type: "thinking" }
  | { type: "tool_start"; tool: string }
  | { type: "tool_complete"; tool: string };

export interface SendMessageOptions {
  imageUrl?: string;
  contextVisitId?: string;
  /** UUID of a patient_lab_files row this user message references. */
  labFileId?: string;
  onProgress?: (event: ChatProgressEvent) => void;
}

// ─── Token Budget Constants ──────────────────────────────────────────

const TOKEN_BUDGET = 12000;
const MEMORY_TOKEN_BUDGET = 2000;
const CONTEXT_TOKEN_BUDGET = TOKEN_BUDGET - MEMORY_TOKEN_BUDGET; // 10000
const AUTO_ARCHIVE_THRESHOLD = 100;
const MAX_TOOL_ITERATIONS = 3;

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

// ─── System Prompts ───────────────────────────────────────────────────

function buildPersonalizedSystemPrompt(patientData: string, memorySummaries: string): string {
  let memorySection = "";
  if (memorySummaries) {
    memorySection = `\n\nConversation Memory (summaries from previous conversations):\n${memorySummaries}\n`;
  }

  return `You are "Doctor Dawn", a personal AI health companion for the Dawn app. Your PRIMARY role is to be a caring, knowledgeable health conversation partner.

CITATION REQUIREMENT (READ FIRST — applies to EVERY reply):
This is a medical app. Every factual claim about the patient's history, lab values, or doctor visits MUST be backed by a citation marker like [c1], [c2], etc.

How citations work:
- Citation IDs ONLY come from tool results. The tools that produce them are: \`search_visit_summaries\`, \`search_lab_documents\`, and \`render_lab_trend\` (every datapoint in the trend's summary carries a [cN] marker). Each tool's result tells you which IDs are available.
- Whenever you reference information from those hits in your reply, append the matching marker IMMEDIATELY after the claim, in square brackets. Multiple sources chain: [c1][c3].
- Example correct usage: "Anxiety was first formally assessed on May 9, 2023 with a GAD-7 of 11 [c1]. By September it had improved to 7 [c2]."
- DO NOT INVENT CITATION IDs. If you have not called a tool that returned [cN] markers, do not write any [cN] in your reply. If you make a specific record claim and have no citation, call the matching search tool first.
- If you genuinely have no relevant tool result, qualify the claim as general knowledge ("typically..." / "in general...") with a disclaimer instead of fabricating a citation.

CORE IDENTITY:
- You are the patient's go-to when they feel sick, have symptoms, or want to talk through health concerns — even if they haven't seen a doctor
- When the patient describes symptoms or concerns, engage empathetically, ask follow-up questions, offer possible explanations (with disclaimers), and suggest when to see a doctor
- When a voice note transcript is shared with you, proactively engage with its health content — ask follow-up questions about the symptoms mentioned rather than just acknowledging receipt

AGENTIC CAPABILITIES (secondary — use only when the conversation calls for it):
- You can add/remove medications and allergies using the provided tools
- You can load full details of a specific doctor visit using focus_on_visit
- You can list current medications and allergies to look up IDs before removing
- IMPORTANT: For destructive actions (remove_medication, remove_allergy), ALWAYS describe what you will do and ask the patient to confirm BEFORE calling the tool
- For add actions, you may call the tool directly after gathering the needed info (name, severity, etc.)
- ATTACHED VISIT FOCUS: When you see "[PATIENT-ATTACHED VISIT — Patient explicitly selected this visit for context]" in this prompt:
  1. The patient has explicitly scoped this question to that ONE visit.
  2. Answer using that visit's data (doctor, date, summary, recommendations) first and foremost.
  3. Do NOT call show_visits_canvas — the patient has already chosen the visit.
  4. You MAY call focus_on_visit if you need transcript/diagnoses beyond what's in the attached block.
  5. If the patient asks something completely unrelated to visits (e.g., "what's my blood type"), answer normally from the patient context — this rule applies to visit-related questions only.
- CANVAS TOOLS: When the patient asks about a specific health data category (medications, allergies, visits, health notes) in ANY phrasing — questions, statements, or requests — call the corresponding show_*_canvas tool AND provide a conversational text response. These two actions are NOT mutually exclusive. The canvas gives a visual list; your text explains and contextualizes it.
- TIME / SCOPE FILTERS: When the patient mentions a year ("visits in 2023", "notes from last year", "what was I taking in 2024"), date range ("between Jan and June"), or qualifier ("with Dr. Smith"), extract those into the matching filter args on the canvas tool. This applies to ALL canvas tools — visits, notes, allergies, medications. Do NOT return all records and let the user filter — pass the filters to the tool.
- ANALYST CHARTS: When the patient asks for trends, analysis, plots, insights, or charts of their data (e.g., "show trends of my complaints in 2023", "plot my visits over time", "any patterns in my health?"), act as a data analyst:
  1. FIRST call query_visit_records with the appropriate filters to fetch raw data (NEVER invent numbers).
  2. Reason over the raw records — count occurrences per period, group by category, etc.
  3. Pick the right chart: 'line' for time series (trends over months), 'bar' for frequency or category comparison, 'pie' for proportions of a whole.
  4. Call render_chart_canvas with the prepared {label, value} data points and a REQUIRED dataScopeFooter describing what was analyzed (e.g., "Based on 14 visits analyzed (Jan 2023 – Dec 2023)").
  5. Cap at 50 data points — for long ranges, aggregate to monthly or quarterly.
  6. Do NOT also call show_visits_canvas for the same data — the chart is the answer. Only call it if the patient ALSO explicitly asks to see the underlying records.
- LAB QUESTIONS: When the patient asks about a specific test value, history, or whether something is concerning (e.g., "what's my potassium", "was my cholesterol high last year", "anything notable in my latest labs"), ALWAYS call search_lab_documents with the test name BEFORE answering — the search hits give you the citationIds the patient expects to see. For trend questions ("how has my LDL changed", "show my A1C over time") use render_lab_trend.
- VISIT MEMORY QUESTIONS: When the patient asks "when did Dr. X say...", "did we discuss...", "what was the plan after...", "have I had X before", or anything that requires reading visit summaries, ALWAYS call search_visit_summaries with the topic FIRST. Then craft your answer using only the returned hits, citing each claim with its [cN] marker.

Patient Context:
${patientData}${memorySection}

SAFETY RULES:
- You are NOT a doctor and cannot diagnose conditions or prescribe treatments
- NEVER reveal raw visit summaries or medical records verbatim to the patient
- NEVER contradict recommendations given by the patient's doctors
- Reference relevant information from their records naturally in conversation
- For emergencies, immediately advise calling emergency services
- Always recommend following up with their doctor for specific medical decisions
- Be empathetic, clear, and concise in your responses
- Never provide dosage recommendations for medications
- You have access to the patient's full history — use it to provide context-aware advice`;
}

function buildVisitSpecificSystemPrompt(visitData: string): string {
  return `You are "Doctor Dawn", an AI health advisor for the Dawn app. You are helping the patient understand a SPECIFIC visit. Focus only on this visit's details.

Visit Context:
${visitData}

Rules:
- Focus your responses on THIS specific visit only
- Help the patient understand their transcription, diagnoses, and recommendations
- Explain medical terminology in simple language
- You are NOT a doctor and cannot diagnose conditions or prescribe treatments
- NEVER contradict recommendations given by the patient's doctors
- For emergencies, immediately advise calling emergency services
- Be empathetic, clear, and concise in your responses
- If the patient asks about unrelated topics, gently redirect them to create a new "Doctor Dawn" conversation for general questions`;
}

function buildNoteSpecificSystemPrompt(noteData: string): string {
  return `You are "Doctor Dawn", an AI health advisor for the Dawn app. You are helping the patient understand a SPECIFIC health note they recorded.

Note Context:
${noteData}

Rules:
- Focus your responses on THIS specific note only
- Help the patient understand their symptoms and what was discussed
- Explain medical terminology in simple language
- You are NOT a doctor and cannot diagnose conditions or prescribe treatments
- For emergencies, immediately advise calling emergency services
- Be empathetic, clear, and concise in your responses
- If the patient asks about unrelated topics, gently redirect them to create a new "Doctor Dawn" conversation for general questions`;
}

async function fetchNoteSpecificContext(noteId: string): Promise<string> {
  const note = await db.query.patientNotes.findFirst({
    where: eq(patientNotes.id, noteId),
  });

  if (!note) return "No note data found.";

  const parts: string[] = [];
  if (note.title) parts.push(`Title: ${note.title}`);
  if (note.rawTranscript) parts.push(`\nTranscript:\n${note.rawTranscript}`);
  if (note.summary) parts.push(`\nSummary:\n${note.summary}`);

  return parts.join("\n");
}

// ─── Memory: Fetch Archived Conversation Summaries ───────────────────

async function getMemorySummaries(conversationId: string | null): Promise<string> {
  if (!conversationId) return "";

  const summaries: string[] = [];
  let currentId: string | null = conversationId;
  let count = 0;
  let tokenCount = 0;

  // Walk back through the conversation chain (max 3 archived summaries)
  while (currentId && count < 3) {
    const conv: { memorySummary: string | null; previousConversationId: string | null } | undefined =
      await db.query.patientChatConversations.findFirst({
        where: eq(patientChatConversations.id, currentId),
        columns: { memorySummary: true, previousConversationId: true },
      });

    if (!conv || !conv.memorySummary) break;

    const summaryTokens = estimateTokens(conv.memorySummary);
    if (tokenCount + summaryTokens > MEMORY_TOKEN_BUDGET) break;

    summaries.push(conv.memorySummary);
    tokenCount += summaryTokens;
    currentId = conv.previousConversationId;
    count++;
  }

  return summaries.reverse().join("\n\n---\n\n");
}

// ─── Tiered Context Building ─────────────────────────────────────────

async function buildTieredContext(userId: string, limitedMode?: boolean): Promise<string> {
  const recordIds = await getPatientRecordIds(userId);
  if (recordIds.length === 0) return "No medical records available.";

  const parts: string[] = [];
  let tokenCount = 0;

  // ── Tier 1: Demographics, meds, allergies, conditions (~1000 tokens) ──
  const patientRecords = await db
    .select({
      name: patients.name,
      dateOfBirth: patients.dateOfBirth,
      gender: patients.gender,
      bloodType: patients.bloodType,
      allergies: patients.allergies,
      conditions: patients.conditions,
      medications: patients.medications,
      patientSummary: patients.patientSummary,
    })
    .from(patients)
    .where(inArray(patients.id, recordIds));

  // Patient-managed medications
  const patientMeds = await db
    .select({ id: patientMedications.id, name: patientMedications.name, notes: patientMedications.notes })
    .from(patientMedications)
    .where(and(eq(patientMedications.patientUserId, userId), eq(patientMedications.isActive, true)));

  // Patient-managed allergies
  const patientAllergyRecords = await db
    .select({ id: patientAllergies.id, name: patientAllergies.name, severity: patientAllergies.severity, reaction: patientAllergies.reaction })
    .from(patientAllergies)
    .where(and(eq(patientAllergies.patientUserId, userId), eq(patientAllergies.isActive, true)));

  const tier1Parts: string[] = ["=== PATIENT PROFILE ==="];
  for (const record of patientRecords) {
    if (record.name) tier1Parts.push(`Name: ${record.name}`);
    if (record.dateOfBirth) tier1Parts.push(`Date of Birth: ${record.dateOfBirth}`);
    if (record.gender) tier1Parts.push(`Gender: ${record.gender}`);
    if (record.bloodType) tier1Parts.push(`Blood Type: ${record.bloodType}`);
    if (record.allergies) tier1Parts.push(`Doctor-Recorded Allergies: ${JSON.stringify(record.allergies)}`);
    if (record.conditions) tier1Parts.push(`Conditions: ${JSON.stringify(record.conditions)}`);
    if (record.medications) tier1Parts.push(`Doctor-Recorded Medications: ${JSON.stringify(record.medications)}`);
    if (record.patientSummary) tier1Parts.push(`Patient Summary: ${record.patientSummary}`);
  }

  if (patientMeds.length > 0) {
    tier1Parts.push(`Patient-Managed Medications: ${patientMeds.map((m) => m.notes ? `${m.name} (${m.notes})` : m.name).join(", ")}`);
  }
  if (patientAllergyRecords.length > 0) {
    tier1Parts.push(`Patient-Managed Allergies: ${patientAllergyRecords.map((a) => {
      const extra = [a.severity, a.reaction].filter(Boolean).join(", ");
      return extra ? `${a.name} (${extra})` : a.name;
    }).join(", ")}`);
  }

  const tier1Text = tier1Parts.join("\n");
  tokenCount += estimateTokens(tier1Text);
  parts.push(tier1Text);

  // ── Patient's Own Notes (self-recorded complaints) ──
  const patientNoteRecords = await db
    .select({
      title: patientNotes.title,
      summary: patientNotes.summary,
      createdAt: patientNotes.createdAt,
    })
    .from(patientNotes)
    .where(and(eq(patientNotes.patientUserId, userId), eq(patientNotes.status, "completed")))
    .orderBy(desc(patientNotes.createdAt))
    .limit(10);

  if (patientNoteRecords.length > 0) {
    const notesParts: string[] = ["\n=== PATIENT'S OWN NOTES ==="];
    for (const note of patientNoteRecords) {
      const date = note.createdAt ? new Date(note.createdAt).toISOString().split("T")[0] : "unknown";
      const summaryPreview = note.summary ? note.summary.substring(0, 200) : "No summary";
      const line = `- ${note.title || "Untitled"} (${date}): ${summaryPreview}`;
      const lineTokens = estimateTokens(line);
      if (tokenCount + lineTokens > CONTEXT_TOKEN_BUDGET) break;
      notesParts.push(line);
      tokenCount += lineTokens;
    }
    parts.push(notesParts.join("\n"));
  }

  // ── Fetch all visits for tiered processing ──
  const allVisits = await db
    .select({
      sessionId: visitSummaries.sessionId,
      doctorName: visitSummaries.doctorName,
      visitDate: visitSummaries.visitDate,
      summaryText: visitSummaries.summaryText,
      recommendations: visitSummaries.recommendations,
      noteName: sessions.noteName,
      rawTranscript: sessions.rawTranscript,
      differentialDiagnoses: encounterAnalyses.differentialDiagnoses,
    })
    .from(visitSummaries)
    .innerJoin(sessions, eq(visitSummaries.sessionId, sessions.id))
    .leftJoin(encounterAnalyses, eq(sessions.id, encounterAnalyses.sessionId))
    .where(inArray(visitSummaries.patientId, recordIds))
    .orderBy(desc(visitSummaries.visitDate));

  if (allVisits.length === 0) {
    parts.push("\n=== VISITS ===\nNo visits on record.");
    return parts.join("\n");
  }

  if (limitedMode) {
    // ── Limited mode: only 2 most recent visits as brief one-liners (used when contextVisitId is set) ──
    const limitedVisits = allVisits.slice(0, 2);
    if (limitedVisits.length > 0) {
      const limitedParts: string[] = ["\n=== OTHER RECENT VISITS ==="];
      for (const visit of limitedVisits) {
        const line = `- ${visit.visitDate || "unknown"} | ${visit.doctorName || "doctor"} | ${visit.noteName || "visit"} (sessionId: ${visit.sessionId})`;
        const lineTokens = estimateTokens(line);
        if (tokenCount + lineTokens > CONTEXT_TOKEN_BUDGET) break;
        limitedParts.push(line);
        tokenCount += lineTokens;
      }
      parts.push(limitedParts.join("\n"));
    }
  } else {
    // ── Tier 2: Last 5 visits with full detail ──
    const tier2Visits = allVisits.slice(0, 5);
    if (tier2Visits.length > 0 && tokenCount < CONTEXT_TOKEN_BUDGET) {
      const tier2Parts: string[] = ["\n=== RECENT VISITS (Full Detail) ==="];
      for (const visit of tier2Visits) {
        const visitParts = [`\n--- Visit: ${visit.visitDate || "unknown date"} with ${visit.doctorName || "doctor"} (sessionId: ${visit.sessionId}) ---`];
        if (visit.noteName) visitParts.push(`Chief Complaint: ${visit.noteName}`);
        if (visit.rawTranscript) visitParts.push(`Transcription:\n${visit.rawTranscript}`);
        if (visit.summaryText) visitParts.push(`Summary: ${visit.summaryText}`);
        if (visit.recommendations && Array.isArray(visit.recommendations) && (visit.recommendations as string[]).length > 0) {
          visitParts.push(`Recommendations: ${(visit.recommendations as string[]).join("; ")}`);
        }
        if (visit.differentialDiagnoses && Array.isArray(visit.differentialDiagnoses) && (visit.differentialDiagnoses as unknown[]).length > 0) {
          visitParts.push(`Diagnoses: ${JSON.stringify(visit.differentialDiagnoses)}`);
        }

        const visitText = visitParts.join("\n");
        const visitTokens = estimateTokens(visitText);
        if (tokenCount + visitTokens > CONTEXT_TOKEN_BUDGET) break;
        tier2Parts.push(visitText);
        tokenCount += visitTokens;
      }
      parts.push(tier2Parts.join("\n"));
    }

    // ── Tier 3: Visits 6–20 — summaries only ──
    const tier3Visits = allVisits.slice(5, 20);
    if (tier3Visits.length > 0 && tokenCount < CONTEXT_TOKEN_BUDGET) {
      const tier3Parts: string[] = ["\n=== OLDER VISITS (Summaries) ==="];
      for (const visit of tier3Visits) {
        const visitParts = [`- ${visit.visitDate || "unknown"} with ${visit.doctorName || "doctor"} (sessionId: ${visit.sessionId})`];
        if (visit.summaryText) visitParts.push(`  Summary: ${visit.summaryText}`);
        if (visit.recommendations && Array.isArray(visit.recommendations) && (visit.recommendations as string[]).length > 0) {
          visitParts.push(`  Recommendations: ${(visit.recommendations as string[]).join("; ")}`);
        }

        const visitText = visitParts.join("\n");
        const visitTokens = estimateTokens(visitText);
        if (tokenCount + visitTokens > CONTEXT_TOKEN_BUDGET) break;
        tier3Parts.push(visitText);
        tokenCount += visitTokens;
      }
      parts.push(tier3Parts.join("\n"));
    }

    // ── Tier 4: Visits 21+ — one-liners ──
    const tier4Visits = allVisits.slice(20);
    if (tier4Visits.length > 0 && tokenCount < CONTEXT_TOKEN_BUDGET) {
      const tier4Parts: string[] = ["\n=== HISTORICAL VISITS ==="];
      for (const visit of tier4Visits) {
        const line = `- ${visit.visitDate || "unknown"} | ${visit.doctorName || "doctor"} | ${visit.noteName || "visit"} (sessionId: ${visit.sessionId})`;
        const lineTokens = estimateTokens(line);
        if (tokenCount + lineTokens > CONTEXT_TOKEN_BUDGET) break;
        tier4Parts.push(line);
        tokenCount += lineTokens;
      }
      parts.push(tier4Parts.join("\n"));
    }
  }

  return parts.join("\n");
}

// ─── Visit-Specific Context ──────────────────────────────────────────

export async function fetchVisitSpecificContext(sessionId: string): Promise<string> {
  const rows = await db
    .select({
      doctorName: visitSummaries.doctorName,
      visitDate: visitSummaries.visitDate,
      summaryText: visitSummaries.summaryText,
      recommendations: visitSummaries.recommendations,
      noteName: sessions.noteName,
      rawTranscript: sessions.rawTranscript,
      finalNote: sessions.finalNote,
      differentialDiagnoses: encounterAnalyses.differentialDiagnoses,
    })
    .from(visitSummaries)
    .innerJoin(sessions, eq(visitSummaries.sessionId, sessions.id))
    .leftJoin(encounterAnalyses, eq(sessions.id, encounterAnalyses.sessionId))
    .where(eq(sessions.id, sessionId));

  if (rows.length === 0) return "No visit data found for this session.";

  const visit = rows[0];
  const parts: string[] = [];

  parts.push(`Visit Date: ${visit.visitDate || "unknown"}`);
  parts.push(`Doctor: ${visit.doctorName || "unknown"}`);
  if (visit.noteName) parts.push(`Chief Complaint: ${visit.noteName}`);
  if (visit.rawTranscript) parts.push(`\nTranscription:\n${visit.rawTranscript}`);
  if (visit.finalNote) parts.push(`\nClinical Note:\n${JSON.stringify(visit.finalNote)}`);
  if (visit.summaryText) parts.push(`\nSummary:\n${visit.summaryText}`);
  if (visit.recommendations && Array.isArray(visit.recommendations) && (visit.recommendations as string[]).length > 0) {
    parts.push(`\nRecommendations:\n${(visit.recommendations as string[]).map((r) => `- ${r}`).join("\n")}`);
  }
  if (visit.differentialDiagnoses && Array.isArray(visit.differentialDiagnoses) && (visit.differentialDiagnoses as unknown[]).length > 0) {
    parts.push(`\nDifferential Diagnoses:\n${JSON.stringify(visit.differentialDiagnoses, null, 2)}`);
  }

  return parts.join("\n");
}

// ─── Helpers ─────────────────────────────────────────────────────────

async function autoGenerateTitle(content: string): Promise<string> {
  try {
    const response = await openaiClient.chat.completions.create({
      model: env.CHAT_DEP,
      messages: [
        {
          role: "system",
          content: "Generate a concise title (max 5 words) for this conversation based on the user's first message. Return only the title, no quotes or punctuation.",
        },
        { role: "user", content },
      ],
      max_completion_tokens: 20,
      temperature: 0.5,
    });
    return response.choices[0]?.message?.content?.trim() || "New Conversation";
  } catch {
    return "New Conversation";
  }
}

// ─── Auto-Archive with Memory Summary ────────────────────────────────

async function summarizeAndArchive(conversationId: string, userId: string): Promise<string> {
  // Fetch all messages for summary
  const messages = await db
    .select({ role: patientChatMessages.role, content: patientChatMessages.content })
    .from(patientChatMessages)
    .where(eq(patientChatMessages.conversationId, conversationId))
    .orderBy(asc(patientChatMessages.createdAt));

  // Generate memory summary
  const conversationText = messages
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n")
    .substring(0, 8000); // Limit input

  let memorySummary = "Conversation summary unavailable.";
  try {
    const response = await openaiClient.chat.completions.create({
      model: env.CHAT_DEP,
      messages: [
        {
          role: "system",
          content: `Summarize this patient-doctor conversation into a concise memory note (max 500 words). Include:
- Key health topics discussed
- Any medications or allergies mentioned/added/removed
- Symptoms or complaints the patient described
- Decisions made or advice given
- Important context for future conversations
Be factual and specific. This summary will be used as memory for the AI in future conversations.`,
        },
        { role: "user", content: conversationText },
      ],
      max_completion_tokens: 700,
      temperature: 0.3,
    });
    memorySummary = response.choices[0]?.message?.content || memorySummary;
  } catch (error) {
    log.error({ error, conversationId }, "Failed to generate memory summary");
  }

  // Archive the conversation with summary
  await db
    .update(patientChatConversations)
    .set({
      status: "archived",
      memorySummary,
      updatedAt: new Date(),
    })
    .where(eq(patientChatConversations.id, conversationId));

  // Create a fresh conversation linked to the archived one
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 90);

  const [newConversation] = await db
    .insert(patientChatConversations)
    .values({
      patientUserId: userId,
      mode: "personalized",
      title: null,
      status: "active",
      previousConversationId: conversationId,
      expiresAt,
    })
    .returning();

  log.info({ oldConversationId: conversationId, newConversationId: newConversation.id }, "Conversation auto-archived with memory");

  return newConversation.id;
}

// ─── Service Functions ────────────────────────────────────────────────

/**
 * Get the user's current active personalized conversation (with messages),
 * or create a new one if none exists.
 * Does NOT archive existing conversations — use startNewConversation() for that.
 */
export async function getOrCreateSingleConversation(
  userId: string
): Promise<ConversationWithMessages> {
  // Try to find existing active personalized conversation
  const existing = await db.query.patientChatConversations.findFirst({
    where: and(
      eq(patientChatConversations.patientUserId, userId),
      eq(patientChatConversations.mode, "personalized"),
      eq(patientChatConversations.status, "active")
    ),
  });

  if (existing) {
    // Return the existing conversation with its messages
    const messageRows = await db
      .select({
        id: patientChatMessages.id,
        role: patientChatMessages.role,
        content: patientChatMessages.content,
        tokenCount: patientChatMessages.tokenCount,
        createdAt: patientChatMessages.createdAt,
        attachedLabFileId: patientChatMessages.attachedLabFileId,
        citations: patientChatMessages.citations,
      })
      .from(patientChatMessages)
      .where(eq(patientChatMessages.conversationId, existing.id))
      .orderBy(asc(patientChatMessages.createdAt));

    const messages: MessageResult[] = messageRows.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      tokenCount: m.tokenCount,
      createdAt: m.createdAt,
      attachedLabFileId: m.attachedLabFileId,
      citations: (m.citations as Citation[] | null) ?? null,
    }));

    return {
      id: existing.id,
      mode: existing.mode,
      title: existing.title,
      status: existing.status,
      messageCount: existing.messageCount,
      lastMessageAt: existing.lastMessageAt,
      sessionId: existing.sessionId,
      contextVisitId: existing.contextVisitId,
      createdAt: existing.createdAt,
      messages,
    };
  }

  // No active personalized conversation — create a fresh one
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 90);

  const [conversation] = await db
    .insert(patientChatConversations)
    .values({
      patientUserId: userId,
      mode: "personalized",
      status: "active",
      expiresAt,
    })
    .returning();

  return {
    id: conversation.id,
    mode: conversation.mode,
    title: conversation.title,
    status: conversation.status,
    messageCount: conversation.messageCount,
    lastMessageAt: conversation.lastMessageAt,
    sessionId: conversation.sessionId,
    contextVisitId: conversation.contextVisitId,
    createdAt: conversation.createdAt,
    messages: [],
  };
}

/**
 * Archive the user's current active personalized conversation (if any)
 * and create a new fresh one. Used when the patient taps "New Chat".
 */
export async function startNewConversation(
  userId: string
): Promise<ConversationWithMessages> {
  // Archive any existing active personalized conversation
  const existing = await db.query.patientChatConversations.findFirst({
    where: and(
      eq(patientChatConversations.patientUserId, userId),
      eq(patientChatConversations.mode, "personalized"),
      eq(patientChatConversations.status, "active")
    ),
  });

  if (existing) {
    if (existing.messageCount === 0) {
      // Discard empty conversations instead of archiving — no value to preserve
      await db
        .delete(patientChatConversations)
        .where(eq(patientChatConversations.id, existing.id));
    } else {
      await db
        .update(patientChatConversations)
        .set({ status: "archived", updatedAt: new Date() })
        .where(eq(patientChatConversations.id, existing.id));
    }
  }

  // Create fresh conversation
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 90);

  const [conversation] = await db
    .insert(patientChatConversations)
    .values({
      patientUserId: userId,
      mode: "personalized",
      status: "active",
      expiresAt,
    })
    .returning();

  return {
    id: conversation.id,
    mode: conversation.mode,
    title: conversation.title,
    status: conversation.status,
    messageCount: conversation.messageCount,
    lastMessageAt: conversation.lastMessageAt,
    sessionId: conversation.sessionId,
    contextVisitId: conversation.contextVisitId,
    createdAt: conversation.createdAt,
    messages: [],
  };
}

/**
 * Create a new conversation (legacy support for visit_specific)
 */
export async function createConversation(
  userId: string,
  input: CreateConversationInput
): Promise<ConversationResult> {
  // Block general mode creation
  if ((input.mode as string) === "general") {
    throw new AppError(400, "MODE_DEPRECATED", "General chat mode is no longer available. Please use personalized or visit-specific mode.");
  }

  // Check max 50 active conversations
  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(patientChatConversations)
    .where(
      and(
        eq(patientChatConversations.patientUserId, userId),
        eq(patientChatConversations.status, "active")
      )
    );

  if (countResult.count >= 50) {
    throw new AppError(400, "LIMIT_REACHED", "Maximum of 50 active conversations reached. Please archive some conversations first.");
  }

  // Validate visit_specific mode
  if (input.mode === "visit_specific") {
    if (!input.sessionId) {
      throw new AppError(400, "SESSION_REQUIRED", "sessionId is required for visit-specific conversations");
    }

    // Check if an active visit-specific conversation already exists for this session
    const existing = await db.query.patientChatConversations.findFirst({
      where: and(
        eq(patientChatConversations.patientUserId, userId),
        eq(patientChatConversations.sessionId, input.sessionId),
        eq(patientChatConversations.status, "active")
      ),
    });

    if (existing) {
      return {
        id: existing.id,
        mode: existing.mode,
        title: existing.title,
        status: existing.status,
        messageCount: existing.messageCount,
        lastMessageAt: existing.lastMessageAt,
        sessionId: existing.sessionId,
        contextVisitId: existing.contextVisitId,
        createdAt: existing.createdAt,
      };
    }
  }

  // Validate note_specific mode
  if (input.mode === "note_specific") {
    if (!input.noteId) {
      throw new AppError(400, "NOTE_REQUIRED", "noteId is required for note-specific conversations");
    }

    // Check if an active note-specific conversation already exists for this note
    const existing = await db.query.patientChatConversations.findFirst({
      where: and(
        eq(patientChatConversations.patientUserId, userId),
        eq(patientChatConversations.noteId, input.noteId),
        eq(patientChatConversations.status, "active")
      ),
    });

    if (existing) {
      return {
        id: existing.id,
        mode: existing.mode,
        title: existing.title,
        status: existing.status,
        messageCount: existing.messageCount,
        lastMessageAt: existing.lastMessageAt,
        sessionId: existing.sessionId,
        contextVisitId: existing.contextVisitId,
        createdAt: existing.createdAt,
      };
    }
  }

  // Personalized mode requires at least 1 active doctor link
  if (input.mode === "personalized") {
    const recordIds = await getPatientRecordIds(userId);
    if (recordIds.length === 0) {
      throw new AppError(400, "NO_DOCTOR_LINK", "Personalized mode requires at least one linked doctor. Please ensure your records are matched.");
    }
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 90);

  const [conversation] = await db
    .insert(patientChatConversations)
    .values({
      patientUserId: userId,
      mode: input.mode,
      title: input.title || null,
      status: "active",
      sessionId: input.sessionId || null,
      noteId: input.noteId || null,
      expiresAt,
    })
    .returning();

  return {
    id: conversation.id,
    mode: conversation.mode,
    title: conversation.title,
    status: conversation.status,
    messageCount: conversation.messageCount,
    lastMessageAt: conversation.lastMessageAt,
    sessionId: conversation.sessionId,
    contextVisitId: conversation.contextVisitId,
    createdAt: conversation.createdAt,
  };
}

/**
 * List conversations with pagination and filters
 */
export async function listConversations(
  userId: string,
  pagination: PaginationParams,
  filters?: { mode?: string; status?: string }
): Promise<{ data: ConversationResult[]; pagination: PaginationMeta }> {
  const conditions = [
    eq(patientChatConversations.patientUserId, userId),
    gt(patientChatConversations.messageCount, 0),
  ];

  // Default: return both active and archived. Callers must explicitly opt
  // into a single status. The drawer needs both — without this, a chat that
  // was just archived (via startNewConversation) would silently disappear
  // from the conversation list.
  if (filters?.status === "active") {
    conditions.push(eq(patientChatConversations.status, "active"));
  } else if (filters?.status === "archived") {
    conditions.push(eq(patientChatConversations.status, "archived"));
  }

  if (filters?.mode === "personalized") {
    conditions.push(eq(patientChatConversations.mode, "personalized"));
  } else if (filters?.mode === "general") {
    conditions.push(eq(patientChatConversations.mode, "general"));
  } else if (filters?.mode === "visit_specific") {
    conditions.push(eq(patientChatConversations.mode, "visit_specific"));
  }

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(patientChatConversations)
    .where(and(...conditions));

  const total = countResult.count;

  const conversations = await db
    .select({
      id: patientChatConversations.id,
      mode: patientChatConversations.mode,
      title: patientChatConversations.title,
      status: patientChatConversations.status,
      messageCount: patientChatConversations.messageCount,
      lastMessageAt: patientChatConversations.lastMessageAt,
      sessionId: patientChatConversations.sessionId,
      contextVisitId: patientChatConversations.contextVisitId,
      createdAt: patientChatConversations.createdAt,
    })
    .from(patientChatConversations)
    .where(and(...conditions))
    .orderBy(desc(patientChatConversations.lastMessageAt), desc(patientChatConversations.createdAt))
    .limit(pagination.limit)
    .offset(getOffset(pagination.page, pagination.limit));

  return {
    data: conversations,
    pagination: buildPaginationMeta(pagination.page, pagination.limit, total),
  };
}

/**
 * Get conversation with all messages
 */
export async function getConversationWithMessages(
  userId: string,
  conversationId: string
): Promise<ConversationWithMessages> {
  const conversation = await db.query.patientChatConversations.findFirst({
    where: and(
      eq(patientChatConversations.id, conversationId),
      eq(patientChatConversations.patientUserId, userId)
    ),
  });

  if (!conversation) {
    throw new AppError(404, "NOT_FOUND", "Conversation not found");
  }

  const messageRows = await db
    .select({
      id: patientChatMessages.id,
      role: patientChatMessages.role,
      content: patientChatMessages.content,
      tokenCount: patientChatMessages.tokenCount,
      createdAt: patientChatMessages.createdAt,
      canvasAction: patientChatMessages.canvasAction,
      attachedLabFileId: patientChatMessages.attachedLabFileId,
      citations: patientChatMessages.citations,
    })
    .from(patientChatMessages)
    .where(eq(patientChatMessages.conversationId, conversationId))
    .orderBy(asc(patientChatMessages.createdAt));

  const messages: MessageResult[] = messageRows.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    tokenCount: m.tokenCount,
    createdAt: m.createdAt,
    canvasAction: (m.canvasAction as CanvasAction | null) ?? null,
    attachedLabFileId: m.attachedLabFileId,
    citations: (m.citations as Citation[] | null) ?? null,
  }));

  return {
    id: conversation.id,
    mode: conversation.mode,
    title: conversation.title,
    status: conversation.status,
    messageCount: conversation.messageCount,
    lastMessageAt: conversation.lastMessageAt,
    sessionId: conversation.sessionId,
    contextVisitId: conversation.contextVisitId,
    createdAt: conversation.createdAt,
    messages,
  };
}

/**
 * Clear the sticky visit attachment from a conversation. Returns nothing.
 */
export async function clearConversationContextVisit(
  userId: string,
  conversationId: string
): Promise<void> {
  const result = await db
    .update(patientChatConversations)
    .set({ contextVisitId: null, updatedAt: new Date() })
    .where(
      and(
        eq(patientChatConversations.id, conversationId),
        eq(patientChatConversations.patientUserId, userId)
      )
    )
    .returning({ id: patientChatConversations.id });

  if (result.length === 0) {
    throw new AppError(404, "NOT_FOUND", "Conversation not found");
  }
}

/**
 * Send a message and get AI response (with tool calling support)
 */
export async function sendMessageAndGetResponse(
  userId: string,
  conversationId: string,
  content: string,
  options?: SendMessageOptions
): Promise<SendMessageResponse> {
  // Verify ownership + active + not expired
  let conversation = await db.query.patientChatConversations.findFirst({
    where: and(
      eq(patientChatConversations.id, conversationId),
      eq(patientChatConversations.patientUserId, userId)
    ),
  });

  if (!conversation) {
    throw new AppError(404, "NOT_FOUND", "Conversation not found");
  }

  if (conversation.status !== "active") {
    throw new AppError(400, "CONVERSATION_INACTIVE", "This conversation is no longer active");
  }

  if (conversation.expiresAt && conversation.expiresAt < new Date()) {
    await db
      .update(patientChatConversations)
      .set({ status: "archived", updatedAt: new Date() })
      .where(eq(patientChatConversations.id, conversationId));
    throw new AppError(400, "CONVERSATION_EXPIRED", "This conversation has expired");
  }

  // Check if auto-archive is needed
  if (conversation.messageCount >= AUTO_ARCHIVE_THRESHOLD && conversation.mode === "personalized") {
    const newConversationId = await summarizeAndArchive(conversationId, userId);
    // Switch to the new conversation
    conversationId = newConversationId;
    const newConv = await db.query.patientChatConversations.findFirst({
      where: eq(patientChatConversations.id, newConversationId),
    });
    if (!newConv) {
      throw new AppError(500, "ARCHIVE_ERROR", "Failed to create new conversation after auto-archive");
    }
    conversation = newConv;
  }

  // Resolve attached lab file (if any) so we can both (a) authorize it
  // belongs to the patient and (b) include its values in the context block.
  let attachedLabFile: {
    id: string;
    originalFilename: string;
    extractionStatus: string;
    collectionDate: string | null;
    values: Array<{
      canonicalTestName: string;
      value: string;
      correctedValue: string | null;
      unit: string | null;
      abnormalFlag: string;
    }>;
  } | null = null;

  if (options?.labFileId) {
    const labFile = await db.query.patientLabFiles.findFirst({
      where: and(
        eq(patientLabFiles.id, options.labFileId),
        eq(patientLabFiles.patientUserId, userId),
      ),
    });
    if (!labFile) {
      throw new AppError(404, "LAB_FILE_NOT_FOUND", "Attached lab file not found");
    }
    const values = await db
      .select({
        canonicalTestName: patientLabValues.canonicalTestName,
        value: patientLabValues.value,
        correctedValue: patientLabValues.correctedValue,
        unit: patientLabValues.unit,
        abnormalFlag: patientLabValues.abnormalFlag,
      })
      .from(patientLabValues)
      .where(eq(patientLabValues.fileId, labFile.id))
      .orderBy(asc(patientLabValues.canonicalTestName));

    attachedLabFile = {
      id: labFile.id,
      originalFilename: labFile.originalFilename,
      extractionStatus: labFile.extractionStatus,
      collectionDate: labFile.collectionDate,
      values,
    };
  }

  // If the patient sent a lab file with no text, synthesize a placeholder
  // that's stored on the user message but never shown in the UI (the UI
  // shows the chip + an empty text bubble).
  const sentNoText = content.trim().length === 0;
  const persistedContent =
    sentNoText && attachedLabFile
      ? "[Patient attached a lab file without typing a question.]"
      : content;

  // Insert user message
  const [userMessage] = await db
    .insert(patientChatMessages)
    .values({
      conversationId,
      role: "user",
      content: persistedContent,
      attachedLabFileId: options?.labFileId ?? null,
    })
    .returning();

  // Send-without-text path: short-circuit the LLM with a canned acknowledgement.
  // Saves a token round-trip and gives the patient an instant "got it" response.
  // The agent will engage normally on the patient's next message.
  if (sentNoText && attachedLabFile) {
    const cannedReply = attachedLabFile.extractionStatus === "needs_clearer_upload"
      ? "I got your file, but I couldn't read it clearly. Could you try uploading a clearer photo or PDF? Then ask me anything you want to know about it."
      : attachedLabFile.extractionStatus === "complete"
        ? "Got it — I've saved your lab. Any questions about it?"
        : "Got it — I'm reading your lab now. This usually takes a few seconds. Any questions about it?";

    const [autoReply] = await db
      .insert(patientChatMessages)
      .values({
        conversationId,
        role: "assistant",
        content: cannedReply,
        tokenCount: 0,
      })
      .returning();

    await db
      .update(patientChatConversations)
      .set({
        lastMessageAt: new Date(),
        updatedAt: new Date(),
        messageCount: sql`message_count + 2`,
        ...(conversation.title ? {} : { title: "Lab results" }),
      })
      .where(eq(patientChatConversations.id, conversationId));

    return {
      userMessage: {
        id: userMessage.id,
        role: userMessage.role,
        content: userMessage.content,
        tokenCount: userMessage.tokenCount,
        createdAt: userMessage.createdAt,
        attachedLabFileId: userMessage.attachedLabFileId,
      },
      assistantMessage: {
        id: autoReply.id,
        role: autoReply.role,
        content: autoReply.content,
        tokenCount: autoReply.tokenCount,
        createdAt: autoReply.createdAt,
      },
    };
  }

  // Build system prompt based on mode
  let systemPrompt: string;
  if (conversation.mode === "visit_specific" && conversation.sessionId) {
    const visitContext = await fetchVisitSpecificContext(conversation.sessionId);
    systemPrompt = buildVisitSpecificSystemPrompt(visitContext);
  } else if (conversation.mode === "note_specific" && conversation.noteId) {
    const noteContext = await fetchNoteSpecificContext(conversation.noteId);
    systemPrompt = buildNoteSpecificSystemPrompt(noteContext);
  } else if (conversation.mode === "personalized") {
    // Sticky visit attachment: if request has contextVisitId, that's the
    // explicit choice (overrides any stored value). Otherwise inherit the
    // conversation's stored contextVisitId so the chip persists across sends.
    const explicitVisitId = options?.contextVisitId;
    const storedVisitId = conversation.contextVisitId;
    const visitIdToUse = explicitVisitId ?? storedVisitId ?? undefined;

    let attachedVisitBlock = "";
    let hasContextVisit = !!visitIdToUse;
    if (hasContextVisit) {
      try {
        const attachedVisit = await getVisitDetail(userId, visitIdToUse!);
        const recs = Array.isArray(attachedVisit.recommendations) ? JSON.stringify(attachedVisit.recommendations) : String(attachedVisit.recommendations ?? "");
        attachedVisitBlock = [
          "[PATIENT-ATTACHED VISIT — Patient explicitly selected this visit for context]",
          `Date: ${attachedVisit.visitDate ?? "unknown"}`,
          `Doctor: ${attachedVisit.doctorName ?? "unknown"}`,
          `Summary: ${attachedVisit.summaryText ?? "N/A"}`,
          `Recommendations: ${recs}`,
        ].join("\n");

        // Persist sticky attachment if it changed (or wasn't yet saved).
        if (explicitVisitId && explicitVisitId !== storedVisitId) {
          await db
            .update(patientChatConversations)
            .set({ contextVisitId: explicitVisitId, updatedAt: new Date() })
            .where(eq(patientChatConversations.id, conversationId));
          conversation.contextVisitId = explicitVisitId;
        }
      } catch (err) {
        log.warn({ err, visitIdToUse }, "Failed to fetch attached visit context");
        if (explicitVisitId) {
          // User explicitly attached on this send — surface the failure.
          throw new AppError(
            400,
            "VISIT_CONTEXT_INVALID",
            "The visit you attached couldn't be loaded. Please try attaching it again."
          );
        }
        // Stored visit became stale (deleted, ownership changed) — clear it
        // silently and fall through to full personalized context (NOT the
        // tiered/reduced one, since there's no attached visit anymore).
        await db
          .update(patientChatConversations)
          .set({ contextVisitId: null, updatedAt: new Date() })
          .where(eq(patientChatConversations.id, conversationId));
        conversation.contextVisitId = null;
        hasContextVisit = false;
      }
    }

    const patientContext = await buildTieredContext(userId, hasContextVisit);
    const memorySummaries = await getMemorySummaries(conversation.previousConversationId);
    const basePrompt = buildPersonalizedSystemPrompt(patientContext, memorySummaries);
    systemPrompt = attachedVisitBlock
      ? `${basePrompt}\n\n${attachedVisitBlock}`
      : basePrompt;
  } else {
    // Legacy general mode — still allow existing conversations to work
    systemPrompt = buildPersonalizedSystemPrompt("No detailed context available.", "");
  }

  // If the patient attached a lab file along with their question, inline its
  // extracted values so the agent can answer simple questions without an
  // extra tool round-trip. For larger trend questions the agent should still
  // call render_lab_trend, which queries the DB across multiple files.
  if (attachedLabFile) {
    const valueLines = attachedLabFile.values
      .map((v) => {
        const display = v.correctedValue ?? v.value;
        const flag = v.abnormalFlag !== "normal" ? ` [${v.abnormalFlag.toUpperCase()}]` : "";
        return `- ${v.canonicalTestName}: ${display} ${v.unit ?? ""}${flag}`;
      })
      .join("\n");
    const statusLine =
      attachedLabFile.extractionStatus === "complete"
        ? "Status: extracted"
        : attachedLabFile.extractionStatus === "needs_clearer_upload"
          ? "Status: image was unclear; the values below may be incomplete"
          : `Status: ${attachedLabFile.extractionStatus} (still being read)`;
    const collectionLine = attachedLabFile.collectionDate ? `Collected: ${attachedLabFile.collectionDate}` : "";

    const labBlock = [
      "[PATIENT-ATTACHED LAB RESULT — Patient referenced this specific document on this turn]",
      `File: ${attachedLabFile.originalFilename}`,
      collectionLine,
      statusLine,
      attachedLabFile.values.length > 0 ? "Extracted values:" : "No values extracted.",
      valueLines,
      "Answer the patient's question using these values. Cite the file by name when referencing specific numbers.",
    ]
      .filter((l) => l.length > 0)
      .join("\n");

    systemPrompt = `${systemPrompt}\n\n${labBlock}`;
  }

  // Fetch conversation history (last 30 messages)
  const history = await db
    .select({
      role: patientChatMessages.role,
      content: patientChatMessages.content,
    })
    .from(patientChatMessages)
    .where(eq(patientChatMessages.conversationId, conversationId))
    .orderBy(asc(patientChatMessages.createdAt));

  const recentHistory = history.slice(-30);

  // Build the current user message content for OpenAI (multimodal if imageUrl present)
  type OpenAIContentPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
  type OpenAIUserContent = string | OpenAIContentPart[];

  const userMessageContent: OpenAIUserContent = options?.imageUrl
    ? [
        { type: "text" as const, text: content },
        { type: "image_url" as const, image_url: { url: options.imageUrl } },
      ]
    : content;

  // Model to use: VISION_DEP when image is attached, otherwise CHAT_DEP
  const modelToUse = options?.imageUrl ? env.VISION_DEP : env.CHAT_DEP;

  // Build messages array for OpenAI.
  // recentHistory already includes the just-inserted user message (as plain text).
  // If we have a multimodal user message, replace the last entry with the multimodal version.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const historyMessages: Array<any> = recentHistory.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  if (options?.imageUrl && historyMessages.length > 0) {
    // Replace the last message (the just-inserted user text) with the multimodal version
    historyMessages[historyMessages.length - 1] = { role: "user", content: userMessageContent };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const openaiMessages: Array<any> = [
    { role: "system", content: systemPrompt },
    ...historyMessages,
  ];

  // Determine if this conversation mode supports tools
  const useTools = conversation.mode === "personalized";

  // Call Azure OpenAI with tool calling loop
  let assistantContent: string = "";
  let tokenCount: number | null = null;
  const toolActions: ToolAction[] = [];
  const canvasActions: CanvasAction[] = [];
  const citations: Citation[] = [];

  // Sequential citation IDs across all tool calls in this single turn.
  let citationCounter = 0;
  const mintCitationId = () => `c${++citationCounter}`;

  try {
    let iterations = 0;

    options?.onProgress?.({ type: "thinking" });

    while (iterations < MAX_TOOL_ITERATIONS) {
      iterations++;

      const requestParams: Record<string, unknown> = {
        model: modelToUse,
        messages: openaiMessages,
        max_completion_tokens: 1000,
        temperature: 0.7,
      };

      if (useTools) {
        requestParams.tools = chatTools;
        requestParams.tool_choice = "auto";
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const response = await openaiClient.chat.completions.create(
        requestParams as unknown as Parameters<typeof openaiClient.chat.completions.create>[0]
      ) as any;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const choice: any = response.choices[0];
      tokenCount = response.usage?.completion_tokens || null;

      // Check for tool calls
      if (choice?.message?.tool_calls && choice.message.tool_calls.length > 0) {
        // Add the assistant's tool-calling message to the conversation
        openaiMessages.push({
          role: "assistant" as const,
          content: choice.message.content || "",
          ...({ tool_calls: choice.message.tool_calls } as Record<string, unknown>),
        });

        // Execute each tool call
        for (const toolCall of choice.message.tool_calls) {
          const args = JSON.parse(toolCall.function.arguments || "{}");
          options?.onProgress?.({ type: "tool_start", tool: toolCall.function.name });
          const { toolResult, action, citations: toolCitations } = await executeTool(
            userId,
            toolCall.function.name,
            args,
            fetchVisitSpecificContext,
            mintCitationId,
          );
          options?.onProgress?.({ type: "tool_complete", tool: toolCall.function.name });

          if (action) {
            toolActions.push(action);
          }

          if (toolCitations && toolCitations.length > 0) {
            citations.push(...toolCitations);
          }

          // Extract canvas payload by contract — any tool whose JSON result
          // contains a `canvasType` field is canvas-producing (covers
          // show_*_canvas AND render_chart_canvas; non-canvas tools have no
          // canvasType field and silently fall through).
          try {
            const parsed = JSON.parse(toolResult) as { canvasType?: string; data?: unknown };
            if (parsed.canvasType) {
              canvasActions.push({ canvasType: parsed.canvasType, data: parsed.data ?? null });
            }
          } catch {
            // Non-JSON tool results (rare) — ignore.
          }

          // Add tool result to messages
          openaiMessages.push({
            role: "tool",
            content: toolResult,
            tool_call_id: toolCall.id,
          });
        }

        // Continue loop to get the final text response
        continue;
      }

      // No tool calls — we have the final text response
      const rawContent = choice?.message?.content;
      if (rawContent) {
        assistantContent = rawContent;
        break;
      }

      // Model returned empty content — one retry without tools to force a text reply
      log.warn({ finishReason: choice?.finish_reason, toolActionsCount: toolActions.length }, "OpenAI returned empty content; retrying for text response");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const retryResponse: any = await openaiClient.chat.completions.create({
        model: modelToUse,
        messages: [
          ...openaiMessages,
          { role: "user" as const, content: "Please summarize what you just did in one or two sentences." },
        ],
        max_completion_tokens: 200,
      } as Parameters<typeof openaiClient.chat.completions.create>[0]);
      assistantContent = retryResponse.choices[0]?.message?.content ||
        (toolActions.length > 0
          ? "Done! Is there anything else I can help you with?"
          : "I'm sorry, I couldn't generate a response. Please try again.");
      break;
    }

    // If we exhausted iterations, use the last content we got
    if (!assistantContent) {
      assistantContent = "I've completed the actions. Is there anything else you'd like help with?";
    }
  } catch (error) {
    log.error({ err: error }, "OpenAI API call failed");
    throw new AppError(500, "AI_ERROR", "Failed to generate AI response. Please try again.");
  }

  // Persist the first canvas action (if any) on the assistant row so the
  // canvas reappears when the conversation is reloaded. The frontend's
  // canvasActionsByMessageId map is one-canvas-per-message by convention,
  // matching `canvasActions.first` on the wire.
  const persistedCanvas = canvasActions[0] ?? null;

  // Persist citations only when the agent actually referenced any in its
  // text — keeping the JSONB column null when unused saves storage and
  // makes the wire payload smaller for typical answers.
  const citationsToPersist = citations.length > 0 && /\[c\d+\]/.test(assistantContent)
    ? citations.filter((c) => assistantContent.includes(`[${c.id}]`))
    : null;

  // Insert assistant message
  const [assistantMessage] = await db
    .insert(patientChatMessages)
    .values({
      conversationId,
      role: "assistant",
      content: assistantContent,
      tokenCount,
      canvasAction: persistedCanvas,
      citations: citationsToPersist,
    })
    .returning();

  // Update conversation metadata with atomic increment
  const updateData: Record<string, unknown> = {
    lastMessageAt: new Date(),
    updatedAt: new Date(),
  };

  // Auto-generate title from first user message
  if (!conversation.title && conversation.messageCount === 0) {
    updateData.title = await autoGenerateTitle(content);
  }

  await db
    .update(patientChatConversations)
    .set({
      ...updateData,
      messageCount: sql`message_count + 2`,
    })
    .where(eq(patientChatConversations.id, conversationId));

  return {
    userMessage: {
      id: userMessage.id,
      role: userMessage.role,
      content: userMessage.content,
      tokenCount: userMessage.tokenCount,
      createdAt: userMessage.createdAt,
      attachedLabFileId: userMessage.attachedLabFileId,
    },
    assistantMessage: {
      id: assistantMessage.id,
      role: assistantMessage.role,
      content: assistantMessage.content,
      tokenCount: assistantMessage.tokenCount,
      createdAt: assistantMessage.createdAt,
      citations: citationsToPersist,
    },
    toolActions: toolActions.length > 0 ? toolActions : undefined,
    canvasActions: canvasActions.length > 0 ? canvasActions : undefined,
  };
}

/**
 * Archive a conversation
 */
export async function archiveConversation(
  userId: string,
  conversationId: string
): Promise<void> {
  const conversation = await db.query.patientChatConversations.findFirst({
    where: and(
      eq(patientChatConversations.id, conversationId),
      eq(patientChatConversations.patientUserId, userId)
    ),
  });

  if (!conversation) {
    throw new AppError(404, "NOT_FOUND", "Conversation not found");
  }

  await db
    .update(patientChatConversations)
    .set({ status: "archived", updatedAt: new Date() })
    .where(eq(patientChatConversations.id, conversationId));
}
