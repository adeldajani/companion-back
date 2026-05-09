import { eq, and, inArray, desc, gte } from "drizzle-orm";
import { db } from "../config/database";
import {
  patientDoctorLinks,
  patients,
  patientMedications,
  patientAllergies,
  patientNotes,
  sessions,
  visitSummaries,
} from "../db/schema";
import { openaiClient } from "../config/openai";
import { env } from "../config/env";
import { redis } from "../config/redis";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("home");

interface DoctorRecordedMedication {
  name: string;
  source: "doctor";
}

interface PatientManagedMedication {
  id: string;
  name: string;
  notes: string | null;
  imageUrl: string | null;
  isActive: boolean;
  source: "patient";
  createdAt: Date;
}

interface DoctorRecordedAllergy {
  name: string;
  source: "doctor";
}

interface PatientManagedAllergy {
  id: string;
  name: string;
  severity: string | null;
  reaction: string | null;
  isActive: boolean;
  source: "patient";
  createdAt: Date;
}

interface RecentComplaint {
  noteName: string;
  date: Date;
}

interface RecentNote {
  id: string;
  title: string | null;
  status: string;
  summary: string | null;
  createdAt: Date;
}

export interface DashboardData {
  medications: {
    doctorRecorded: DoctorRecordedMedication[];
    patientManaged: PatientManagedMedication[];
  };
  allergies: {
    doctorRecorded: DoctorRecordedAllergy[];
    patientManaged: PatientManagedAllergy[];
  };
  recentComplaints: RecentComplaint[];
  recentNotes: RecentNote[];
}

async function getActiveRecordIds(userId: string): Promise<string[]> {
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

export async function getDashboard(userId: string): Promise<DashboardData> {
  const recordIds = await getActiveRecordIds(userId);

  // Fetch doctor-recorded data from patients table
  let doctorMeds: DoctorRecordedMedication[] = [];
  let doctorAllergies: DoctorRecordedAllergy[] = [];
  let recentComplaints: RecentComplaint[] = [];

  if (recordIds.length > 0) {
    // Doctor-recorded medications and allergies from patient records
    const patientRecords = await db
      .select({
        medications: patients.medications,
        allergies: patients.allergies,
      })
      .from(patients)
      .where(inArray(patients.id, recordIds));

    for (const record of patientRecords) {
      if (record.medications && Array.isArray(record.medications)) {
        for (const med of record.medications as string[]) {
          if (typeof med === "string" && med.trim()) {
            doctorMeds.push({ name: med.trim(), source: "doctor" });
          } else if (typeof med === "object" && med !== null && (med as Record<string, unknown>).name) {
            doctorMeds.push({ name: String((med as Record<string, unknown>).name), source: "doctor" });
          }
        }
      }
      if (record.allergies && Array.isArray(record.allergies)) {
        for (const allergy of record.allergies as string[]) {
          if (typeof allergy === "string" && allergy.trim()) {
            doctorAllergies.push({ name: allergy.trim(), source: "doctor" });
          } else if (typeof allergy === "object" && allergy !== null && (allergy as Record<string, unknown>).name) {
            doctorAllergies.push({ name: String((allergy as Record<string, unknown>).name), source: "doctor" });
          }
        }
      }
    }

    // Deduplicate doctor meds/allergies
    doctorMeds = [...new Map(doctorMeds.map((m) => [m.name.toLowerCase(), m])).values()];
    doctorAllergies = [...new Map(doctorAllergies.map((a) => [a.name.toLowerCase(), a])).values()];

    // Recent complaints: session noteNames from last 3 months
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    // Get patientIds from sessions that match our record IDs
    const recentSessions = await db
      .select({
        noteName: sessions.noteName,
        createdAt: sessions.createdAt,
      })
      .from(sessions)
      .where(
        and(
          inArray(sessions.patientId, recordIds),
          gte(sessions.createdAt, threeMonthsAgo),
          eq(sessions.status, "completed")
        )
      )
      .orderBy(desc(sessions.createdAt))
      .limit(20);

    recentComplaints = recentSessions
      .filter((s) => s.noteName)
      .map((s) => ({
        noteName: s.noteName!,
        date: s.createdAt,
      }));
  }

  // Patient-managed medications
  const patientMeds = await db
    .select()
    .from(patientMedications)
    .where(and(eq(patientMedications.patientUserId, userId), eq(patientMedications.isActive, true)))
    .orderBy(desc(patientMedications.createdAt));

  const patientManagedMeds: PatientManagedMedication[] = patientMeds.map((m) => ({
    id: m.id,
    name: m.name,
    notes: m.notes,
    imageUrl: m.imageUrl,
    isActive: m.isActive,
    source: "patient" as const,
    createdAt: m.createdAt,
  }));

  // Patient-managed allergies
  const patientAllergyRecords = await db
    .select()
    .from(patientAllergies)
    .where(and(eq(patientAllergies.patientUserId, userId), eq(patientAllergies.isActive, true)))
    .orderBy(desc(patientAllergies.createdAt));

  const patientManagedAllergies: PatientManagedAllergy[] = patientAllergyRecords.map((a) => ({
    id: a.id,
    name: a.name,
    severity: a.severity,
    reaction: a.reaction,
    isActive: a.isActive,
    source: "patient" as const,
    createdAt: a.createdAt,
  }));

  // Recent patient notes (last 5)
  const recentNoteRecords = await db
    .select({
      id: patientNotes.id,
      title: patientNotes.title,
      status: patientNotes.status,
      summary: patientNotes.summary,
      createdAt: patientNotes.createdAt,
    })
    .from(patientNotes)
    .where(eq(patientNotes.patientUserId, userId))
    .orderBy(desc(patientNotes.createdAt))
    .limit(5);

  const recentNotes: RecentNote[] = recentNoteRecords.map((n) => ({
    id: n.id,
    title: n.title,
    status: n.status,
    summary: n.summary,
    createdAt: n.createdAt,
  }));

  return {
    medications: {
      doctorRecorded: doctorMeds,
      patientManaged: patientManagedMeds,
    },
    allergies: {
      doctorRecorded: doctorAllergies,
      patientManaged: patientManagedAllergies,
    },
    recentComplaints,
    recentNotes,
  };
}

export type LastVisitActionItemsResult =
  | { status: "no_linked_doctors" }
  | { status: "no_visits" }
  | { status: "summary_only"; visitSummary: string; visitDate: string; doctorName: string | null }
  | { status: "has_action_items"; actionItems: string[]; visitDate: string; doctorName: string | null };

export async function getLastVisitActionItems(patientId: string): Promise<LastVisitActionItemsResult> {
  try {
    // Step 1: get active linked record IDs
    const links = await db
      .select({ patientRecordId: patientDoctorLinks.patientRecordId })
      .from(patientDoctorLinks)
      .where(
        and(
          eq(patientDoctorLinks.patientUserId, patientId),
          eq(patientDoctorLinks.status, "active")
        )
      );

    const recordIds = links.map((l) => l.patientRecordId);
    if (recordIds.length === 0) {
      return { status: "no_linked_doctors" };
    }

    // Step 2: fetch most recent visit summary
    const rows = await db
      .select({
        id: visitSummaries.id,
        visitDate: visitSummaries.visitDate,
        doctorName: visitSummaries.doctorName,
        summaryText: visitSummaries.summaryText,
        recommendations: visitSummaries.recommendations,
      })
      .from(visitSummaries)
      .where(inArray(visitSummaries.patientId, recordIds))
      .orderBy(desc(visitSummaries.visitDate))
      .limit(1);

    if (rows.length === 0) {
      return { status: "no_visits" };
    }

    const visitSummary = rows[0];
    const { id: visitId, visitDate, doctorName, summaryText, recommendations } = visitSummary;

    // Step 3: check Redis cache
    const cacheKey = `patient-action-items:${patientId}:${visitId}`;
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached) as LastVisitActionItemsResult;
      }
    } catch (redisErr) {
      log.warn({ err: redisErr }, "Redis cache read failed for action items, proceeding without cache");
    }

    // Step 4: check if there's any content to work with
    const hasRecommendations = Array.isArray(recommendations) && (recommendations as unknown[]).length > 0;
    if (!summaryText && !hasRecommendations) {
      return { status: "no_visits" };
    }

    // Step 5: call OpenAI to extract action items
    const visitDateStr = visitDate ?? "unknown";
    const doctorNameStr = doctorName ?? "your doctor";

    const response = await openaiClient.chat.completions.create({
      model: env.CHAT_DEP,
      temperature: 0.2,
      max_completion_tokens: 400,
      messages: [
        {
          role: "system",
          content: `You are a medical assistant. Extract 2-4 concrete, actionable items that the patient needs to do based on the visit data. Return ONLY valid JSON: {"actionItems": string[], "hasActionItems": boolean}. If there are no clear action items, return {"actionItems": [], "hasActionItems": false}.`,
        },
        {
          role: "user",
          content: `Visit date: ${visitDateStr}\nDoctor: ${doctorNameStr}\nRecommendations: ${JSON.stringify(recommendations)}\nSummary: ${summaryText ?? "N/A"}`,
        },
      ],
      response_format: { type: "json_object" },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as Parameters<typeof openaiClient.chat.completions.create>[0]) as any;

    // Step 6: parse JSON response
    let actionItems: string[] = [];
    let hasActionItems = false;
    try {
      const raw = response.choices[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(raw) as { actionItems?: string[]; hasActionItems?: boolean };
      actionItems = Array.isArray(parsed.actionItems) ? parsed.actionItems : [];
      hasActionItems = parsed.hasActionItems === true && actionItems.length > 0;
    } catch {
      // parse failed → fall through to summary_only
    }

    const visitDateIso = visitDate ?? "unknown";

    const result: LastVisitActionItemsResult = hasActionItems
      ? {
          status: "has_action_items",
          actionItems,
          visitDate: visitDateIso,
          doctorName,
        }
      : {
          status: "summary_only",
          visitSummary: (summaryText ?? "").slice(0, 300),
          visitDate: visitDateIso,
          doctorName,
        };

    // Step 7: cache result in Redis with 24h TTL (cache both action_items and summary_only)
    try {
      await redis.set(cacheKey, JSON.stringify(result), "EX", 86400);
    } catch (redisErr) {
      log.warn({ err: redisErr }, "Redis cache write failed for action items");
    }

    return result;
  } catch (error) {
    log.error({ err: error, patientId }, "getLastVisitActionItems failed, returning no_visits");
    return { status: "no_visits" };
  }
}
