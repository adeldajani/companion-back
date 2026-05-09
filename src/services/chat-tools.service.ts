import { createMedication, deleteMedication, listMedications } from "./medications.service";
import { createAllergy, deleteAllergy, listAllergies } from "./allergies.service";
import { generateTitle } from "./note-processor.service";
import { getPatientRecordIds } from "./visits.service";
import { db } from "../config/database";
import {
  patientNotes,
  patientMedications,
  patientAllergies,
  visitSummaries,
  sessions,
  patientLabValues,
  patientLabFiles,
} from "../db/schema";
import { eq, and, desc, asc, inArray, gte, lte, ilike, sql, type SQL } from "drizzle-orm";
import { createChildLogger } from "../config/logger";
import { CANONICAL_NAMES_SET, CANONICAL_TESTS } from "./lab-extraction/canonical-tests";
import { searchVisitSummaries, searchLabDocuments } from "./rag.service";

const log = createChildLogger("chat-tools");

// ─── Tool Definitions for Azure OpenAI Function Calling ──────────────

export const chatTools = [
  {
    type: "function" as const,
    function: {
      name: "add_medication",
      description: "Add a new medication to the patient's medication list. Use this when the patient explicitly asks to add/track a medication they are taking.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Name of the medication" },
          notes: { type: "string", description: "Optional notes such as dosage, frequency, or when to take it" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "remove_medication",
      description: "Remove a medication from the patient's active list. ONLY use this after the patient has explicitly confirmed they want to remove it. Never call this based on inference alone.",
      parameters: {
        type: "object",
        properties: {
          medication_id: { type: "string", description: "The UUID of the medication to remove" },
        },
        required: ["medication_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "add_allergy",
      description: "Add a new allergy to the patient's allergy list. Use this when the patient explicitly says they have an allergy and wants to track it.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Name of the allergen (e.g., peanuts, penicillin)" },
          severity: { type: "string", enum: ["mild", "moderate", "severe"], description: "Severity of the allergic reaction" },
          reaction: { type: "string", description: "Description of the allergic reaction (e.g., skin rash, swelling)" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "remove_allergy",
      description: "Remove an allergy from the patient's active list. ONLY use this after the patient has explicitly confirmed they want to remove it. Never call this based on inference alone.",
      parameters: {
        type: "object",
        properties: {
          allergy_id: { type: "string", description: "The UUID of the allergy to remove" },
        },
        required: ["allergy_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_medications",
      description: "Get the patient's current list of active medications with their IDs. Use this when you need to look up a medication ID before removing it, or when the patient asks what medications they have on file.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_allergies",
      description: "Get the patient's current list of active allergies with their IDs. Use this when you need to look up an allergy ID before removing it, or when the patient asks what allergies they have on file.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "focus_on_visit",
      description: "Load the full details of a specific doctor visit so you can discuss it in depth. Use this when the patient wants to talk about a particular visit.",
      parameters: {
        type: "object",
        properties: {
          session_id: { type: "string", description: "The session UUID of the visit to focus on" },
        },
        required: ["session_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "save_as_note",
      description: "Save a summary of the current conversation as a patient health note. Use this when the patient asks to save, record, or keep a note of what was discussed.",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string", description: "A concise summary of the key health points discussed in the conversation that the patient wants to save." },
        },
        required: ["summary"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "show_visits_canvas",
      description: "Call this tool when the patient asks about their visit history in ANY phrasing — 'show my visits', 'what visits do I have?', 'when was my last appointment?', 'what did the doctor say?', 'tell me about my visits', 'have I seen a doctor recently?', or 'visits in 2023'. Extract any time/scope qualifiers from the question and pass them as filter args (e.g., 'visits in 2023' → yearFilter: 2023; 'visits with Dr. Smith' → doctorFilter: 'Smith'). When called, ALSO provide a conversational text response.",
      parameters: {
        type: "object",
        properties: {
          yearFilter: { type: "number", description: "Optional year filter (e.g., 2023). Returns only visits in that calendar year." },
          dateRangeStart: { type: "string", description: "Optional ISO date (YYYY-MM-DD) for the start of the visit window." },
          dateRangeEnd: { type: "string", description: "Optional ISO date (YYYY-MM-DD) for the end of the visit window." },
          doctorFilter: { type: "string", description: "Optional doctor name or partial name to filter visits by." },
        },
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "show_medications_canvas",
      description: "Call this tool when the patient asks about their medications in ANY phrasing — 'show my medications', 'what medications am I on?', 'do I have any medications?', 'am I taking any blood pressure meds?', 'tell me about my medications', or 'what is my medication list?'. When called, ALSO provide a conversational text response.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "show_allergies_canvas",
      description: "Call this tool when the patient asks about their allergies in ANY phrasing — 'show my allergies', 'what are my allergies?', 'do I have any allergies?', 'am I allergic to anything?', 'what is my allergy list?', or 'tell me about my allergies'. When called, ALSO provide a conversational text response.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "show_notes_canvas",
      description: "Call this tool when the patient asks about their health notes in ANY phrasing — 'show my notes', 'what notes do I have?', 'what did I record?', 'what's in my notes from 2022?', 'notes I recorded last year'. Extract any time qualifiers from the question and pass them as filter args (e.g., 'notes in 2022' → yearFilter: 2022; 'notes from 2023' → yearFilter: 2023; 'notes from last year' → yearFilter for the prior calendar year). Do NOT return all records and let the user filter — pass the filters to the tool. When called, ALSO provide a conversational text response.",
      parameters: {
        type: "object",
        properties: {
          yearFilter: { type: "number", description: "Optional year filter (e.g., 2024). Returns only notes created in that calendar year." },
          dateRangeStart: { type: "string", description: "Optional ISO date (YYYY-MM-DD) for the start of the note window." },
          dateRangeEnd: { type: "string", description: "Optional ISO date (YYYY-MM-DD) for the end of the note window." },
        },
        required: [],
      },
    },
  },
  // ─── Analyst-style charting (raw data fetch + chart rendering) ───────
  {
    type: "function" as const,
    function: {
      name: "query_visit_records",
      description: "Fetch raw visit records for analytical reasoning. Call this BEFORE render_chart_canvas when the patient asks for trends, analysis, plots, or insights about their visits/complaints/recommendations. Returns up to 100 records with date, doctor, summary, and recommendations so you can compute aggregations (counts per month, frequency by category, etc.). Apply filters to narrow the dataset to what the question actually needs.",
      parameters: {
        type: "object",
        properties: {
          yearFilter: { type: "number", description: "Optional year filter (e.g., 2023)." },
          dateRangeStart: { type: "string", description: "Optional ISO date (YYYY-MM-DD) start of window." },
          dateRangeEnd: { type: "string", description: "Optional ISO date (YYYY-MM-DD) end of window." },
          doctorFilter: { type: "string", description: "Optional doctor name fragment to filter by." },
        },
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "render_chart_canvas",
      description: "Render an inline chart in the chat. Call this AFTER query_visit_records (or another data-fetch tool) once you have raw data — DO NOT invent numbers. Pick chartType based on the question: 'line' for trends over time, 'bar' for frequency or comparison, 'pie' for proportions of a whole. Cap data at 50 points (aggregate to monthly/quarterly for long ranges). When you render a chart, do NOT also call show_visits_canvas for the same data — the chart is the answer. Always provide a conversational text response alongside.",
      parameters: {
        type: "object",
        properties: {
          chartType: { type: "string", enum: ["line", "bar", "pie"], description: "Chart shape: line (time series), bar (frequency/comparison), pie (proportions)." },
          title: { type: "string", description: "Short chart title, shown above the plot." },
          xAxisLabel: { type: "string", description: "Optional X-axis label (line/bar only). Omit for pie." },
          yAxisLabel: { type: "string", description: "Optional Y-axis label (line/bar only). Omit for pie." },
          data: {
            type: "array",
            description: "Data points. For line/bar: x is label (e.g., 'Jan'), y is value. For pie: each item is a slice. Max 50 points.",
            items: {
              type: "object",
              properties: {
                label: { type: "string", description: "Point/slice label." },
                value: { type: "number", description: "Numeric value." },
              },
              required: ["label", "value"],
            },
          },
          dataScopeFooter: { type: "string", description: "REQUIRED audit footer: describes the source data scope. e.g., 'Based on 14 visits analyzed (Jan 2023 – Dec 2023)'. Patients can use this to verify accuracy." },
        },
        required: ["chartType", "title", "data", "dataScopeFooter"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "search_visit_summaries",
      description:
        "Search the patient's visit summaries for text relevant to the query. Use 1–3 short keywords, NOT full sentences (e.g. 'anxiety', 'lipids', 'echo MVP'). Long queries with many terms tend to match nothing. Returns ranked excerpts with citation IDs (c1, c2, ...). Use [cN] in your response to cite specific claims. Call before answering questions like 'when did my doctor say X' or 'has Y been mentioned'.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Free-text search terms. Plain English; tsquery operators are stripped." },
          limit: { type: "integer", description: "Max number of hits (default 5).", minimum: 1, maximum: 20 },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "search_lab_documents",
      description:
        "Search the patient's uploaded lab files for values matching a query. Use 1–2 short keywords, ideally the test name or abbreviation (e.g. 'potassium', 'TSH', 'A1C', 'LDL'). Long queries match nothing. Returns ranked per-value rows with citation IDs (c1, c2, ...). Use [cN] in your response to cite specific numbers. Prefer this over render_lab_trend when the patient asks about a single value or range, not a trend.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Test name, abbreviation, or filename fragment. Mapped to canonical test names internally." },
          limit: { type: "integer", description: "Max number of hits (default 8).", minimum: 1, maximum: 20 },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "render_lab_trend",
      description:
        "Single-shot tool: query the patient's extracted lab values and render an inline trend chart. Use this whenever the patient asks about a lab value over time (e.g. 'how has my cholesterol been', 'show my HbA1c trend', 'is my potassium stable'). Each test name becomes its own line/series. Each datapoint links back to the source lab file under the chart so the patient can tap to see the original document.",
      parameters: {
        type: "object",
        properties: {
          canonicalTestNames: {
            type: "array",
            items: { type: "string" },
            description: `One or more canonical test names. Must come from this list: ${CANONICAL_TESTS.map((t) => t.canonical).join(", ")}.`,
          },
          dateFrom: { type: "string", description: "Optional ISO date YYYY-MM-DD. Inclusive lower bound on collection_date." },
          dateTo: { type: "string", description: "Optional ISO date YYYY-MM-DD. Inclusive upper bound on collection_date." },
          title: { type: "string", description: "Short chart title shown above the plot. e.g. 'Cholesterol over time'." },
        },
        required: ["canonicalTestNames", "title"],
      },
    },
  },
];

// ─── Tool Action Result Type ─────────────────────────────────────────

export interface ToolAction {
  tool: string;
  result: unknown;
}

// ─── Citation Type ───────────────────────────────────────────────────
//
// A citation is a structured pointer from the assistant's text back to a
// concrete source (a visit summary, a specific lab value, or a lab
// document page). The agent embeds [cN] markers in its prose; the
// frontend renders those markers as tappable pills routed by the citation
// type (text source → bottom-sheet bubble; document source → fullscreen
// PDF viewer with bbox highlight).
export type Citation =
  | {
      id: string;
      type: "visit_summary";
      label: string;
      visitSummaryId: string;
      visitDate: string | null;
      doctorName: string | null;
      excerpt: string;
      fullSummary: string;
      charRangeStart: number;
      charRangeEnd: number;
    }
  | {
      id: string;
      type: "lab_value";
      label: string;
      fileId: string;
      valueId: string;
      originalFilename: string;
      collectionDate: string | null;
      canonicalTestName: string;
      value: string;
      unit: string | null;
      sourcePage: number;
      sourceBbox: { x: number; y: number; w: number; h: number } | null;
    };

export type CitationMinter = () => string;

/// The AI may pass yearFilter as either a number (per the schema) or a
/// string (some models do this). Accept both, return undefined for anything
/// that doesn't look like a four-digit year.
function parseYear(raw: unknown): number | undefined {
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1900 && raw <= 2100) {
    return raw;
  }
  if (typeof raw === "string" && /^\d{4}$/.test(raw)) {
    const n = parseInt(raw, 10);
    if (n >= 1900 && n <= 2100) return n;
  }
  return undefined;
}

interface ChartSpec {
  chartType: "line" | "bar" | "pie";
  title: string;
  xAxisLabel?: string;
  yAxisLabel?: string;
  data: Array<{ label: string; value: number }>;
  dataScopeFooter: string;
}

const MAX_CHART_POINTS = 50;

/// Validates the AI-provided chart spec. Enforces chartType enum, point cap,
/// and required `dataScopeFooter` for auditability.
function validateChartSpec(
  args: Record<string, unknown>
): { ok: true; spec: ChartSpec } | { ok: false; error: string } {
  const chartType = args.chartType;
  if (chartType !== "line" && chartType !== "bar" && chartType !== "pie") {
    return { ok: false, error: "chartType must be one of 'line', 'bar', 'pie'." };
  }
  if (typeof args.title !== "string" || args.title.trim().length === 0) {
    return { ok: false, error: "title is required." };
  }
  if (typeof args.dataScopeFooter !== "string" || args.dataScopeFooter.trim().length === 0) {
    return { ok: false, error: "dataScopeFooter is required (describes the source data scope for audit)." };
  }
  if (!Array.isArray(args.data) || args.data.length === 0) {
    return { ok: false, error: "data must be a non-empty array." };
  }
  if (args.data.length > MAX_CHART_POINTS) {
    return { ok: false, error: `data exceeds ${MAX_CHART_POINTS}-point cap (got ${args.data.length}). Aggregate to monthly or quarterly.` };
  }

  const points: Array<{ label: string; value: number }> = [];
  for (const raw of args.data) {
    if (typeof raw !== "object" || raw === null) {
      return { ok: false, error: "each data point must be an object with {label, value}." };
    }
    const point = raw as Record<string, unknown>;
    const label = point.label;
    const value = typeof point.value === "string" ? parseFloat(point.value) : point.value;
    if (typeof label !== "string" || label.length === 0) {
      return { ok: false, error: "each point.label must be a non-empty string." };
    }
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return { ok: false, error: "each point.value must be a finite number." };
    }
    points.push({ label, value });
  }

  return {
    ok: true,
    spec: {
      chartType,
      title: args.title.trim(),
      xAxisLabel: typeof args.xAxisLabel === "string" ? args.xAxisLabel : undefined,
      yAxisLabel: typeof args.yAxisLabel === "string" ? args.yAxisLabel : undefined,
      data: points,
      dataScopeFooter: args.dataScopeFooter.trim(),
    },
  };
}

// ─── Tool Executor ───────────────────────────────────────────────────

export async function executeTool(
  userId: string,
  toolName: string,
  args: Record<string, unknown>,
  fetchVisitContext: (sessionId: string) => Promise<string>,
  mintCitationId: CitationMinter,
): Promise<{ toolResult: string; action?: ToolAction; citations?: Citation[] }> {
  log.info({ toolName, args }, "AI tool call");
  try {
    switch (toolName) {
      case "add_medication": {
        const med = await createMedication(userId, {
          name: args.name as string,
          notes: (args.notes as string) || undefined,
        });
        return {
          toolResult: JSON.stringify({ success: true, medication: { id: med.id, name: med.name, notes: med.notes } }),
          action: { tool: "add_medication", result: { id: med.id, name: med.name, notes: med.notes } },
        };
      }

      case "remove_medication": {
        await deleteMedication(userId, args.medication_id as string);
        return {
          toolResult: JSON.stringify({ success: true, message: "Medication removed" }),
          action: { tool: "remove_medication", result: { id: args.medication_id } },
        };
      }

      case "add_allergy": {
        const allergy = await createAllergy(userId, {
          name: args.name as string,
          severity: (args.severity as string) || undefined,
          reaction: (args.reaction as string) || undefined,
        });
        return {
          toolResult: JSON.stringify({ success: true, allergy: { id: allergy.id, name: allergy.name, severity: allergy.severity, reaction: allergy.reaction } }),
          action: { tool: "add_allergy", result: { id: allergy.id, name: allergy.name, severity: allergy.severity, reaction: allergy.reaction } },
        };
      }

      case "remove_allergy": {
        await deleteAllergy(userId, args.allergy_id as string);
        return {
          toolResult: JSON.stringify({ success: true, message: "Allergy removed" }),
          action: { tool: "remove_allergy", result: { id: args.allergy_id } },
        };
      }

      case "list_medications": {
        const meds = await listMedications(userId);
        const activeMeds = meds.filter((m) => m.isActive).map((m) => ({ id: m.id, name: m.name, notes: m.notes }));
        return {
          toolResult: JSON.stringify({ medications: activeMeds }),
        };
      }

      case "list_allergies": {
        const allergies = await listAllergies(userId);
        const activeAllergies = allergies.filter((a) => a.isActive).map((a) => ({ id: a.id, name: a.name, severity: a.severity, reaction: a.reaction }));
        return {
          toolResult: JSON.stringify({ allergies: activeAllergies }),
        };
      }

      case "focus_on_visit": {
        const visitContext = await fetchVisitContext(args.session_id as string);
        return {
          toolResult: visitContext,
        };
      }

      case "save_as_note": {
        const summary = args.summary as string;
        const title = await generateTitle(summary);
        const [note] = await db
          .insert(patientNotes)
          .values({
            patientUserId: userId,
            status: "completed",
            progress: 100,
            title,
            summary,
            rawTranscript: summary,
          })
          .returning({ id: patientNotes.id });
        return {
          toolResult: JSON.stringify({ success: true, noteId: note.id, title }),
          action: { tool: "save_as_note", result: { noteId: note.id, title } },
        };
      }

      case "show_visits_canvas": {
        const recordIds = await getPatientRecordIds(userId);
        if (recordIds.length === 0) {
          return { toolResult: JSON.stringify({ canvasType: "visits", data: [] }) };
        }
        const conditions: SQL[] = [inArray(visitSummaries.patientId, recordIds)];

        // Tolerate the AI passing yearFilter as either number or string
        const yearFilter = parseYear(args.yearFilter);
        if (yearFilter !== undefined) {
          conditions.push(gte(visitSummaries.visitDate, `${yearFilter}-01-01`));
          conditions.push(lte(visitSummaries.visitDate, `${yearFilter}-12-31`));
        }
        const dateRangeStart = args.dateRangeStart as string | undefined;
        if (dateRangeStart) conditions.push(gte(visitSummaries.visitDate, dateRangeStart));
        const dateRangeEnd = args.dateRangeEnd as string | undefined;
        if (dateRangeEnd) conditions.push(lte(visitSummaries.visitDate, dateRangeEnd));
        const doctorFilter = args.doctorFilter as string | undefined;
        if (doctorFilter) conditions.push(ilike(visitSummaries.doctorName, `%${doctorFilter}%`));

        const visits = await db
          .select({
            id: visitSummaries.id,
            doctorName: visitSummaries.doctorName,
            visitDate: visitSummaries.visitDate,
            summaryText: visitSummaries.summaryText,
            recommendations: visitSummaries.recommendations,
            createdAt: visitSummaries.createdAt,
            noteName: sessions.noteName,
          })
          .from(visitSummaries)
          .innerJoin(sessions, eq(visitSummaries.sessionId, sessions.id))
          .where(and(...conditions))
          .orderBy(desc(visitSummaries.visitDate))
          .limit(20);
        return { toolResult: JSON.stringify({ canvasType: "visits", data: visits }) };
      }

      case "show_medications_canvas": {
        const meds = await db
          .select({
            id: patientMedications.id,
            name: patientMedications.name,
            notes: patientMedications.notes,
            imageUrl: patientMedications.imageUrl,
            isActive: patientMedications.isActive,
            createdAt: patientMedications.createdAt,
          })
          .from(patientMedications)
          .where(and(eq(patientMedications.patientUserId, userId), eq(patientMedications.isActive, true)))
          .orderBy(desc(patientMedications.createdAt));
        return { toolResult: JSON.stringify({ canvasType: "medications", data: meds }) };
      }

      case "show_allergies_canvas": {
        const allergies = await db
          .select({
            id: patientAllergies.id,
            name: patientAllergies.name,
            severity: patientAllergies.severity,
            reaction: patientAllergies.reaction,
            isActive: patientAllergies.isActive,
            createdAt: patientAllergies.createdAt,
          })
          .from(patientAllergies)
          .where(and(eq(patientAllergies.patientUserId, userId), eq(patientAllergies.isActive, true)))
          .orderBy(desc(patientAllergies.createdAt));
        return { toolResult: JSON.stringify({ canvasType: "allergies", data: allergies }) };
      }

      case "show_notes_canvas": {
        const conditions: SQL[] = [
          eq(patientNotes.patientUserId, userId),
          eq(patientNotes.status, "completed"),
        ];

        // Tolerate the AI passing yearFilter as either number or string.
        // patientNotes.createdAt is `timestamp({ withTimezone: true })`, so
        // Drizzle's typed gte/lte require Date objects (visits uses strings
        // because visit_date is a `date` column). Drizzle serializes Date →
        // ISO string for the DB driver, so the comparison is timezone-safe.
        const yearFilter = parseYear(args.yearFilter);
        if (yearFilter !== undefined) {
          conditions.push(gte(patientNotes.createdAt, new Date(`${yearFilter}-01-01T00:00:00Z`)));
          conditions.push(lte(patientNotes.createdAt, new Date(`${yearFilter}-12-31T23:59:59Z`)));
        }
        const dateRangeStart = args.dateRangeStart as string | undefined;
        if (dateRangeStart) conditions.push(gte(patientNotes.createdAt, new Date(dateRangeStart)));
        const dateRangeEnd = args.dateRangeEnd as string | undefined;
        if (dateRangeEnd) conditions.push(lte(patientNotes.createdAt, new Date(dateRangeEnd)));

        const notes = await db
          .select({
            id: patientNotes.id,
            title: patientNotes.title,
            summary: patientNotes.summary,
            status: patientNotes.status,
            createdAt: patientNotes.createdAt,
          })
          .from(patientNotes)
          .where(and(...conditions))
          .orderBy(desc(patientNotes.createdAt))
          .limit(20);
        return { toolResult: JSON.stringify({ canvasType: "notes", data: notes }) };
      }

      case "query_visit_records": {
        const recordIds = await getPatientRecordIds(userId);
        if (recordIds.length === 0) {
          return { toolResult: JSON.stringify({ records: [], note: "No linked visit records." }) };
        }
        const conditions: SQL[] = [inArray(visitSummaries.patientId, recordIds)];

        const yearFilter = parseYear(args.yearFilter);
        if (yearFilter !== undefined) {
          conditions.push(gte(visitSummaries.visitDate, `${yearFilter}-01-01`));
          conditions.push(lte(visitSummaries.visitDate, `${yearFilter}-12-31`));
        }
        const dateRangeStart = args.dateRangeStart as string | undefined;
        if (dateRangeStart) conditions.push(gte(visitSummaries.visitDate, dateRangeStart));
        const dateRangeEnd = args.dateRangeEnd as string | undefined;
        if (dateRangeEnd) conditions.push(lte(visitSummaries.visitDate, dateRangeEnd));
        const doctorFilter = args.doctorFilter as string | undefined;
        if (doctorFilter) conditions.push(ilike(visitSummaries.doctorName, `%${doctorFilter}%`));

        const records = await db
          .select({
            id: visitSummaries.id,
            doctorName: visitSummaries.doctorName,
            visitDate: visitSummaries.visitDate,
            summaryText: visitSummaries.summaryText,
            recommendations: visitSummaries.recommendations,
          })
          .from(visitSummaries)
          .innerJoin(sessions, eq(visitSummaries.sessionId, sessions.id))
          .where(and(...conditions))
          .orderBy(desc(visitSummaries.visitDate))
          .limit(100);
        return { toolResult: JSON.stringify({ records, count: records.length }) };
      }

      case "search_visit_summaries": {
        const query = typeof args.query === "string" ? args.query : "";
        const limit = typeof args.limit === "number" ? Math.max(1, Math.min(20, args.limit)) : 5;
        if (query.trim().length === 0) {
          return { toolResult: JSON.stringify({ error: "query is required" }) };
        }
        const hits = await searchVisitSummaries(userId, query, limit);
        if (hits.length === 0) {
          return { toolResult: JSON.stringify({ info: "No visit summaries matched.", query }) };
        }
        const citations: Citation[] = [];
        const enriched = hits.map((h) => {
          const id = mintCitationId();
          const dateLabel = h.visitDate ?? "unknown date";
          const doctorLabel = h.doctorName ?? "doctor";
          citations.push({
            id,
            type: "visit_summary",
            label: `${doctorLabel}, ${dateLabel}`,
            visitSummaryId: h.visitSummaryId,
            visitDate: h.visitDate,
            doctorName: h.doctorName,
            excerpt: h.excerpt,
            fullSummary: h.fullSummary,
            charRangeStart: h.charRangeStart,
            charRangeEnd: h.charRangeEnd,
          });
          return {
            citationId: id,
            visitDate: h.visitDate,
            doctorName: h.doctorName,
            excerpt: h.excerpt,
          };
        });
        return {
          toolResult: JSON.stringify({
            hits: enriched,
            instruction: "REQUIRED: cite each visit you reference using its citationId in square brackets, e.g. [c1]. Do not write a claim about a visit without the matching marker.",
          }),
          citations,
        };
      }

      case "search_lab_documents": {
        const query = typeof args.query === "string" ? args.query : "";
        const limit = typeof args.limit === "number" ? Math.max(1, Math.min(20, args.limit)) : 8;
        if (query.trim().length === 0) {
          return { toolResult: JSON.stringify({ error: "query is required" }) };
        }
        const hits = await searchLabDocuments(userId, query, limit);
        if (hits.length === 0) {
          return { toolResult: JSON.stringify({ info: "No lab values matched.", query }) };
        }
        const citations: Citation[] = [];
        const enriched = hits.map((h) => {
          const id = mintCitationId();
          citations.push({
            id,
            type: "lab_value",
            label: `${h.canonicalTestName} ${h.value}${h.unit ? " " + h.unit : ""} — ${h.collectionDate ?? ""}`,
            fileId: h.fileId,
            valueId: h.valueId,
            originalFilename: h.originalFilename,
            collectionDate: h.collectionDate,
            canonicalTestName: h.canonicalTestName,
            value: h.value,
            unit: h.unit,
            sourcePage: h.sourcePage,
            sourceBbox: (h.sourceBbox as { x: number; y: number; w: number; h: number } | null) ?? null,
          });
          return {
            citationId: id,
            canonicalTestName: h.canonicalTestName,
            value: h.value,
            unit: h.unit,
            abnormalFlag: h.abnormalFlag,
            collectionDate: h.collectionDate,
            sourceFilename: h.originalFilename,
          };
        });
        return {
          toolResult: JSON.stringify({
            hits: enriched,
            instruction: "REQUIRED: cite each value you reference using its citationId in square brackets, e.g. [c2]. Do not write a claim about a lab value without the matching marker.",
          }),
          citations,
        };
      }

      case "render_chart_canvas": {
        const validated = validateChartSpec(args);
        if (!validated.ok) {
          return { toolResult: JSON.stringify({ error: validated.error }) };
        }
        return { toolResult: JSON.stringify({ canvasType: "chart", data: validated.spec }) };
      }

      case "render_lab_trend": {
        const namesRaw = args.canonicalTestNames;
        if (!Array.isArray(namesRaw) || namesRaw.length === 0) {
          return { toolResult: JSON.stringify({ error: "canonicalTestNames must be a non-empty array" }) };
        }
        const names = namesRaw.filter((n): n is string => typeof n === "string" && CANONICAL_NAMES_SET.has(n));
        if (names.length === 0) {
          return {
            toolResult: JSON.stringify({
              error: `None of the requested test names are known. Allowed: ${CANONICAL_TESTS.map((t) => t.canonical).join(", ")}`,
            }),
          };
        }
        const title = typeof args.title === "string" && args.title.trim().length > 0
          ? args.title.trim()
          : `${names.join(", ")} trend`;
        const dateFrom = typeof args.dateFrom === "string" ? args.dateFrom : undefined;
        const dateTo = typeof args.dateTo === "string" ? args.dateTo : undefined;

        const conditions: SQL[] = [
          eq(patientLabValues.patientUserId, userId),
          inArray(patientLabValues.canonicalTestName, names),
        ];
        if (dateFrom) conditions.push(gte(patientLabValues.collectionDate, dateFrom));
        if (dateTo) conditions.push(lte(patientLabValues.collectionDate, dateTo));

        const rows = await db
          .select({
            id: patientLabValues.id,
            fileId: patientLabValues.fileId,
            canonicalTestName: patientLabValues.canonicalTestName,
            value: patientLabValues.value,
            correctedValue: patientLabValues.correctedValue,
            unit: patientLabValues.unit,
            collectionDate: patientLabValues.collectionDate,
            sourcePage: patientLabValues.sourcePage,
            originalFilename: patientLabFiles.originalFilename,
          })
          .from(patientLabValues)
          .innerJoin(patientLabFiles, eq(patientLabFiles.id, patientLabValues.fileId))
          .where(and(...conditions))
          .orderBy(asc(patientLabValues.collectionDate));

        if (rows.length === 0) {
          return {
            toolResult: JSON.stringify({
              info: "No lab values found in the requested range. Tell the patient there's no data to plot yet.",
            }),
          };
        }

        // Build per-series data and a flat sources list. Each datapoint
        // carries fileId/valueId so the frontend can route taps to citations.
        type Datapoint = {
          label: string;
          value: number;
          fileId: string;
          valueId: string;
          sourcePage: number;
          citationId: string;
        };
        const seriesMap = new Map<string, { unit: string | null; data: Datapoint[] }>();
        const sourcesMap = new Map<string, { fileId: string; label: string }>();
        const citations: Citation[] = [];

        for (const r of rows) {
          const effective = r.correctedValue ?? r.value;
          const numeric = parseFloat(effective);
          if (!Number.isFinite(numeric)) continue;
          const citationId = mintCitationId();
          citations.push({
            id: citationId,
            type: "lab_value",
            label: `${r.canonicalTestName} ${effective}${r.unit ? " " + r.unit : ""} — ${r.collectionDate}`,
            fileId: r.fileId,
            valueId: r.id,
            originalFilename: r.originalFilename,
            collectionDate: r.collectionDate,
            canonicalTestName: r.canonicalTestName,
            value: effective,
            unit: r.unit,
            sourcePage: r.sourcePage,
            sourceBbox: null,
          });

          const series = seriesMap.get(r.canonicalTestName) ?? { unit: r.unit, data: [] };
          series.data.push({
            label: r.collectionDate,
            value: numeric,
            fileId: r.fileId,
            valueId: r.id,
            sourcePage: r.sourcePage,
            citationId,
          });
          seriesMap.set(r.canonicalTestName, series);

          if (!sourcesMap.has(r.fileId)) {
            sourcesMap.set(r.fileId, {
              fileId: r.fileId,
              label: `${r.originalFilename} — ${r.collectionDate}`,
            });
          }
        }

        const series = Array.from(seriesMap.entries()).map(([name, s]) => ({
          name,
          unit: s.unit,
          data: s.data,
        }));
        const sources = Array.from(sourcesMap.values());

        const earliest = rows[0].collectionDate;
        const latest = rows[rows.length - 1].collectionDate;
        const dataScopeFooter = `Based on ${rows.length} extracted lab value(s) (${earliest} – ${latest}).`;

        // canvasType is "lab_trend" — frontend dispatcher routes this to a
        // dedicated chart that knows how to render multi-series + sources.
        const canvas = {
          canvasType: "lab_trend",
          data: {
            chartType: "line" as const,
            title,
            xAxisLabel: "Date",
            yAxisLabel: series[0]?.unit ?? "",
            series,
            sources,
            dataScopeFooter,
          },
        };

        const summary = series
          .map(
            (s) =>
              `${s.name} (${s.unit ?? "-"}): ${s.data
                .map((d) => `${d.label} ${d.value} [${d.citationId}]`)
                .join(", ")}`,
          )
          .join("\n");
        const toolResultPayload = {
          ...canvas,
          // Inline summary the agent reads — every datapoint includes its
          // citationId so the agent can [cN]-cite specific values in its prose.
          summary,
          instruction:
            "Cite specific lab values from the chart using their [cN] markers. The chart itself displays the trend; your text should call out notable points.",
        };
        return { toolResult: JSON.stringify(toolResultPayload), citations };
      }

      default:
        return {
          toolResult: JSON.stringify({ error: `Unknown tool: ${toolName}` }),
        };
    }
  } catch (error) {
    log.error({ error, toolName, args }, "Tool execution failed");
    const message = error instanceof Error ? error.message : "Tool execution failed";
    return {
      toolResult: JSON.stringify({ error: message }),
    };
  }
}
