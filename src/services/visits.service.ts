import { eq, and, inArray, desc, sql } from "drizzle-orm";
import { db } from "../config/database";
import { patientDoctorLinks, visitSummaries, sessions, encounterAnalyses } from "../db/schema";
import { AppError } from "../middleware/error";
import { buildPaginationMeta, getOffset, type PaginationParams, type PaginationMeta } from "../utils/pagination";

export interface VisitSummaryResult {
  id: string;
  doctorName: string | null;
  visitDate: string | null;
  summaryText: string | null;
  recommendations: unknown;
  createdAt: Date | null;
  noteName: string | null;
}

export interface VisitDetailResult {
  id: string;
  doctorName: string | null;
  visitDate: string | null;
  summaryText: string | null;
  recommendations: unknown;
  createdAt: Date | null;
  sessionId: string | null;
  noteName: string | null;
  rawTranscript: string | null;
  finalNote: unknown;
  differentialDiagnoses: unknown[];
}

interface RawDiagnosis {
  condition?: string;
  likelihood?: string;
  reasoning?: string;
  supportingFindings?: unknown;
  againstFindings?: unknown;
  recommendedTests?: unknown;
  icdCode?: string;
  [key: string]: unknown;
}

/**
 * Filter differential diagnoses to strip icdCode
 */
function filterDiagnoses(diagnoses: unknown): unknown[] {
  if (!diagnoses || !Array.isArray(diagnoses)) return [];
  return diagnoses.map((d: RawDiagnosis) => ({
    condition: d.condition,
    likelihood: d.likelihood,
    reasoning: d.reasoning,
    supportingFindings: d.supportingFindings,
    againstFindings: d.againstFindings,
    recommendedTests: d.recommendedTests,
  }));
}

/**
 * Get all patientRecordIds linked to a patient user (active links only)
 */
export async function getPatientRecordIds(userId: string): Promise<string[]> {
  const links = await db
    .select({ patientRecordId: patientDoctorLinks.patientRecordId })
    .from(patientDoctorLinks)
    .where(
      and(
        eq(patientDoctorLinks.patientUserId, userId),
        eq(patientDoctorLinks.status, "active")
      )
    );

  return links.map((l) => l.patientRecordId);
}

/**
 * List paginated visits for a patient user
 */
export async function listVisits(
  userId: string,
  pagination: PaginationParams
): Promise<{ data: VisitSummaryResult[]; pagination: PaginationMeta }> {
  const recordIds = await getPatientRecordIds(userId);

  if (recordIds.length === 0) {
    return {
      data: [],
      pagination: buildPaginationMeta(pagination.page, pagination.limit, 0),
    };
  }

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(visitSummaries)
    .where(inArray(visitSummaries.patientId, recordIds));

  const total = countResult.count;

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
    .where(inArray(visitSummaries.patientId, recordIds))
    .orderBy(desc(visitSummaries.visitDate))
    .limit(pagination.limit)
    .offset(getOffset(pagination.page, pagination.limit));

  return {
    data: visits,
    pagination: buildPaginationMeta(pagination.page, pagination.limit, total),
  };
}

/**
 * Get single visit detail with ownership check — expanded with transcription + diagnoses
 */
export async function getVisitDetail(
  userId: string,
  visitId: string
): Promise<VisitDetailResult> {
  const recordIds = await getPatientRecordIds(userId);

  if (recordIds.length === 0) {
    throw new AppError(404, "NOT_FOUND", "Visit not found");
  }

  // JOIN visit_summaries → sessions → encounter_analyses (LEFT JOIN)
  const rows = await db
    .select({
      id: visitSummaries.id,
      doctorName: visitSummaries.doctorName,
      visitDate: visitSummaries.visitDate,
      summaryText: visitSummaries.summaryText,
      recommendations: visitSummaries.recommendations,
      createdAt: visitSummaries.createdAt,
      sessionId: sessions.id,
      noteName: sessions.noteName,
      rawTranscript: sessions.rawTranscript,
      finalNote: sessions.finalNote,
      differentialDiagnoses: encounterAnalyses.differentialDiagnoses,
    })
    .from(visitSummaries)
    .innerJoin(sessions, eq(visitSummaries.sessionId, sessions.id))
    .leftJoin(encounterAnalyses, eq(sessions.id, encounterAnalyses.sessionId))
    .where(
      and(
        eq(visitSummaries.id, visitId),
        inArray(visitSummaries.patientId, recordIds)
      )
    );

  if (rows.length === 0) {
    throw new AppError(404, "NOT_FOUND", "Visit not found");
  }

  const row = rows[0];

  return {
    id: row.id,
    doctorName: row.doctorName,
    visitDate: row.visitDate,
    summaryText: row.summaryText,
    recommendations: row.recommendations,
    createdAt: row.createdAt,
    sessionId: row.sessionId,
    noteName: row.noteName,
    rawTranscript: row.rawTranscript,
    finalNote: row.finalNote,
    differentialDiagnoses: filterDiagnoses(row.differentialDiagnoses),
  };
}
