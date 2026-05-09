import { eq, and, desc } from "drizzle-orm";
import { db } from "../config/database";
import { patientAllergies } from "../db/schema";
import { AppError } from "../middleware/error";

export interface CreateAllergyInput {
  name: string;
  severity?: string;
  reaction?: string;
}

export interface UpdateAllergyInput {
  name?: string;
  severity?: string;
  reaction?: string;
  isActive?: boolean;
}

export async function listAllergies(userId: string) {
  return db
    .select()
    .from(patientAllergies)
    .where(
      and(
        eq(patientAllergies.patientUserId, userId),
        eq(patientAllergies.isActive, true)
      )
    )
    .orderBy(desc(patientAllergies.createdAt));
}

export async function createAllergy(userId: string, input: CreateAllergyInput) {
  const [allergy] = await db
    .insert(patientAllergies)
    .values({
      patientUserId: userId,
      name: input.name,
      severity: input.severity || null,
      reaction: input.reaction || null,
    })
    .returning();

  return allergy;
}

export async function updateAllergy(userId: string, allergyId: string, input: UpdateAllergyInput) {
  const [existing] = await db
    .select()
    .from(patientAllergies)
    .where(
      and(
        eq(patientAllergies.id, allergyId),
        eq(patientAllergies.patientUserId, userId)
      )
    );

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Allergy not found");
  }

  const [updated] = await db
    .update(patientAllergies)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(patientAllergies.id, allergyId))
    .returning();

  return updated;
}

export async function deleteAllergy(userId: string, allergyId: string) {
  const [existing] = await db
    .select()
    .from(patientAllergies)
    .where(
      and(
        eq(patientAllergies.id, allergyId),
        eq(patientAllergies.patientUserId, userId)
      )
    );

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Allergy not found");
  }

  // Soft-delete: set isActive = false (recoverable, safe for AI agent actions)
  await db
    .update(patientAllergies)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(patientAllergies.id, allergyId));
}
