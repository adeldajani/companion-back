import { eq, and, desc } from "drizzle-orm";
import { db } from "../config/database";
import { patientMedications } from "../db/schema";
import { AppError } from "../middleware/error";

export interface CreateMedicationInput {
  name: string;
  notes?: string;
  imageUrl?: string;
  imageBlobName?: string;
}

export interface UpdateMedicationInput {
  name?: string;
  notes?: string;
  imageUrl?: string;
  imageBlobName?: string;
  isActive?: boolean;
}

export async function listMedications(userId: string) {
  return db
    .select()
    .from(patientMedications)
    .where(
      and(
        eq(patientMedications.patientUserId, userId),
        eq(patientMedications.isActive, true)
      )
    )
    .orderBy(desc(patientMedications.createdAt));
}

export async function createMedication(userId: string, input: CreateMedicationInput) {
  const [medication] = await db
    .insert(patientMedications)
    .values({
      patientUserId: userId,
      name: input.name,
      notes: input.notes || null,
      imageUrl: input.imageUrl || null,
      imageBlobName: input.imageBlobName || null,
    })
    .returning();

  return medication;
}

export async function updateMedication(userId: string, medicationId: string, input: UpdateMedicationInput) {
  const [existing] = await db
    .select()
    .from(patientMedications)
    .where(
      and(
        eq(patientMedications.id, medicationId),
        eq(patientMedications.patientUserId, userId)
      )
    );

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Medication not found");
  }

  const [updated] = await db
    .update(patientMedications)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(patientMedications.id, medicationId))
    .returning();

  return updated;
}

export async function deleteMedication(userId: string, medicationId: string) {
  const [existing] = await db
    .select()
    .from(patientMedications)
    .where(
      and(
        eq(patientMedications.id, medicationId),
        eq(patientMedications.patientUserId, userId)
      )
    );

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Medication not found");
  }

  // Soft-delete: set isActive = false (recoverable, safe for AI agent actions)
  await db
    .update(patientMedications)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(patientMedications.id, medicationId));
}

export async function getMedicationCount(userId: string): Promise<number> {
  const meds = await db
    .select({ id: patientMedications.id })
    .from(patientMedications)
    .where(eq(patientMedications.patientUserId, userId));
  return meds.length;
}
