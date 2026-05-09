/**
 * RAG search helpers backed by Postgres full-text search (no pgvector).
 *
 * - `searchVisitSummaries` ranks visit summary text against the query and
 *   returns excerpts around the match plus char positions so the frontend
 *   citation bubble can show "the cited part."
 * - `searchLabDocuments` mixes structured (canonical test name) and text
 *   (raw test name + filename) signals to find lab files relevant to the
 *   query, returning per-value rows that already carry source coordinates.
 *
 * We deliberately keep the queries small and parameterized — `plainto_tsquery`
 * disarms operators, so user input goes in unchanged.
 */

import { sql, eq, and, desc, inArray, or, ilike } from "drizzle-orm";
import { db } from "../config/database";
import {
  patientDoctorLinks,
  patientLabFiles,
  patientLabValues,
  visitSummaries,
} from "../db/schema";
import { CANONICAL_TESTS } from "./lab-extraction/canonical-tests";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("rag");

const VISIT_LIMIT_DEFAULT = 5;
const LAB_LIMIT_DEFAULT = 8;

export interface VisitSummarySearchHit {
  visitSummaryId: string;
  visitDate: string | null;
  doctorName: string | null;
  excerpt: string;
  fullSummary: string;
  charRangeStart: number;
  charRangeEnd: number;
  rank: number;
}

export interface LabDocumentSearchHit {
  fileId: string;
  valueId: string;
  originalFilename: string;
  collectionDate: string | null;
  canonicalTestName: string;
  rawTestName: string;
  value: string;
  unit: string | null;
  abnormalFlag: string;
  sourcePage: number;
  sourceBbox: unknown;
  rank: number;
}

/**
 * Linked-doctor patient_record_ids for the patient_user, used to scope
 * visit-summary search to records the patient is allowed to see.
 */
async function patientRecordIdsFor(userId: string): Promise<string[]> {
  const rows = await db
    .select({ id: patientDoctorLinks.patientRecordId })
    .from(patientDoctorLinks)
    .where(
      and(
        eq(patientDoctorLinks.patientUserId, userId),
        eq(patientDoctorLinks.status, "active"),
      ),
    );
  return rows.map((r) => r.id);
}

/**
 * Full-text search across visit_summaries.summary_text scoped to the
 * patient's linked records. Returns ranked results plus a windowed excerpt
 * with start/end char positions so the citation bubble can show the cited
 * sentence with surrounding context.
 */
export async function searchVisitSummaries(
  userId: string,
  query: string,
  limit: number = VISIT_LIMIT_DEFAULT,
): Promise<VisitSummarySearchHit[]> {
  if (query.trim().length === 0) return [];
  const recordIds = await patientRecordIdsFor(userId);
  if (recordIds.length === 0) return [];

  // Build an OR-tsquery from the user's words so a multi-word query
  // ("anxiety GAD-7 escitalopram") matches docs that contain ANY of the
  // terms, ranked by relevance. plainto_tsquery's default AND semantics
  // makes long agent-emitted queries match nothing.
  const orQuery = buildOrTsQuery(query);
  if (orQuery.length === 0) return [];

  const rankExpr = sql<number>`ts_rank(
    to_tsvector('english', coalesce(${visitSummaries.summaryText}, '')),
    to_tsquery('english', ${orQuery})
  )`;
  const matchExpr = sql`to_tsvector('english', coalesce(${visitSummaries.summaryText}, ''))
       @@ to_tsquery('english', ${orQuery})`;

  const list = await db
    .select({
      id: visitSummaries.id,
      visitDate: visitSummaries.visitDate,
      doctorName: visitSummaries.doctorName,
      summaryText: visitSummaries.summaryText,
      rank: rankExpr,
    })
    .from(visitSummaries)
    .where(
      and(
        inArray(visitSummaries.patientId, recordIds),
        matchExpr,
      ),
    )
    .orderBy(desc(rankExpr), desc(visitSummaries.visitDate))
    .limit(limit);

  log.debug({ query, recordIds, rowCount: list.length }, "searchVisitSummaries hits");

  const hits: VisitSummarySearchHit[] = [];
  for (const row of list) {
    const summary = row.summaryText ?? "";
    const range = bestExcerptRange(summary, query);
    hits.push({
      visitSummaryId: row.id,
      visitDate: row.visitDate,
      doctorName: row.doctorName,
      excerpt: summary.slice(range.start, range.end),
      fullSummary: summary,
      charRangeStart: range.start,
      charRangeEnd: range.end,
      rank: Number(row.rank),
    });
  }
  return hits;
}

/**
 * Lab-document search. Tries to map the query to canonical test names
 * (so "potassium" or "K" both work), falls back to ILIKE on raw_test_name
 * and the source filename. Results are per-extracted-value so each hit
 * already carries the file_id, page, and bbox needed for citation.
 */
export async function searchLabDocuments(
  userId: string,
  query: string,
  limit: number = LAB_LIMIT_DEFAULT,
): Promise<LabDocumentSearchHit[]> {
  if (query.trim().length === 0) return [];
  const lower = query.trim().toLowerCase();
  // Match a canonical name when (a) the full query mentions the name or any
  // alias as a substring, or (b) the query contains the name as a token.
  // Example: "LDL cholesterol 2026" → matches "LDL Cholesterol" because the
  // canonical's lowercase form is contained in the query.
  const canonicalMatches = new Set<string>();
  for (const t of CANONICAL_TESTS) {
    const candidates = [t.canonical, ...t.aliases].map((s) => s.toLowerCase());
    for (const c of candidates) {
      if (c.length < 2) continue;
      if (lower.includes(c) || c.includes(lower)) {
        canonicalMatches.add(t.canonical);
        break;
      }
    }
  }

  const canonicalArray = Array.from(canonicalMatches);

  const wildcard = `%${query}%`;
  // Match rank: canonical match > raw-name match > filename match. Built as
  // a CASE expression and reused for the WHERE filter.
  const rankExpr = sql<number>`CASE
    WHEN ${canonicalArray.length > 0
      ? sql`${patientLabValues.canonicalTestName} IN ${canonicalArray}`
      : sql`false`} THEN 1.0
    WHEN ${patientLabValues.rawTestName} ILIKE ${wildcard} THEN 0.7
    WHEN ${patientLabFiles.originalFilename} ILIKE ${wildcard} THEN 0.4
    ELSE 0.0
  END`;

  const matchOr =
    canonicalArray.length > 0
      ? or(
          inArray(patientLabValues.canonicalTestName, canonicalArray),
          ilike(patientLabValues.rawTestName, wildcard),
          ilike(patientLabFiles.originalFilename, wildcard),
        )
      : or(
          ilike(patientLabValues.rawTestName, wildcard),
          ilike(patientLabFiles.originalFilename, wildcard),
        );

  const list = await db
    .select({
      id: patientLabValues.id,
      fileId: patientLabValues.fileId,
      canonicalTestName: patientLabValues.canonicalTestName,
      rawTestName: patientLabValues.rawTestName,
      value: patientLabValues.value,
      unit: patientLabValues.unit,
      abnormalFlag: patientLabValues.abnormalFlag,
      sourcePage: patientLabValues.sourcePage,
      sourceBbox: patientLabValues.sourceBbox,
      collectionDate: patientLabValues.collectionDate,
      originalFilename: patientLabFiles.originalFilename,
      rank: rankExpr,
    })
    .from(patientLabValues)
    .innerJoin(patientLabFiles, eq(patientLabFiles.id, patientLabValues.fileId))
    .where(
      and(
        eq(patientLabValues.patientUserId, userId),
        matchOr,
      ),
    )
    .orderBy(desc(rankExpr), desc(patientLabValues.collectionDate))
    .limit(limit);

  log.debug({ query, canonicalMatches: canonicalArray, rowCount: list.length }, "searchLabDocuments hits");

  return list.map((r) => ({
    fileId: r.fileId,
    valueId: r.id,
    originalFilename: r.originalFilename,
    collectionDate: r.collectionDate,
    canonicalTestName: r.canonicalTestName,
    rawTestName: r.rawTestName,
    value: r.value,
    unit: r.unit,
    abnormalFlag: r.abnormalFlag,
    sourcePage: r.sourcePage,
    sourceBbox: r.sourceBbox,
    rank: Number(r.rank),
  }));
}

/**
 * Convert a free-text query into a Postgres tsquery with OR semantics so
 * any-word-matches works. Strips operators (`|`, `&`, `!`, `:`, parens)
 * the user couldn't have meant, splits on whitespace + non-word chars,
 * drops short tokens (`<3` chars) and English stop-ish words, and joins
 * with ` | `. Empty result → caller short-circuits with no hits.
 */
function buildOrTsQuery(raw: string): string {
  const stopwords = new Set([
    "a","an","and","or","the","is","are","was","were","be","been","being","of","to","in","on","at","for","with","by","from","as","my","me","i","you","your","what","when","where","why","how","did","do","does","done","this","that","these","those","there","here","also","just","not","but","yet","said","say","says","told","tell","ask","asked","about","over","under","into","onto","up","down","out","off","then","than","so","very","much","more","less","one","two","three","first","last","next","prev","previous","ever","never","always","sometimes","may","might","could","would","should","will","can","yes","no","ok","okay","please","thanks","thank","dr","mr","mrs","ms",
  ]);
  const tokens = raw
    .toLowerCase()
    .replace(/[|&!():*'"`]/g, " ")
    .split(/[^a-z0-9-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !stopwords.has(t));
  if (tokens.length === 0) return "";
  return Array.from(new Set(tokens)).join(" | ");
}

/**
 * Find the best ~240-char window around the strongest term overlap with
 * the query. We search case-insensitively; if no overlap is found (the
 * tsquery matched stems but not literal substrings), we fall back to the
 * head of the summary.
 */
function bestExcerptRange(text: string, query: string): { start: number; end: number } {
  const WINDOW = 240;
  if (text.length <= WINDOW) return { start: 0, end: text.length };

  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  let bestPos = -1;
  for (const token of tokens) {
    const pos = text.toLowerCase().indexOf(token);
    if (pos >= 0 && (bestPos === -1 || pos < bestPos)) bestPos = pos;
  }
  if (bestPos === -1) return { start: 0, end: WINDOW };

  const start = Math.max(0, bestPos - 80);
  const end = Math.min(text.length, start + WINDOW);
  return { start, end };
}
