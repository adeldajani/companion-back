import { eq, and, isNull } from "drizzle-orm";
import { db } from "../config/database";
import {
  patientUsers,
  patientDoctorLinks,
  patientRefreshTokens,
  patientChatConversations,
  doctorProfiles,
} from "../db/schema";
import { AppError } from "../middleware/error";
import { autoMatchDoctors } from "../utils/auto-match";
import { isOtpExpired } from "../utils/otp";
import { patientOtpCodes } from "../db/schema";

export interface LinkedDoctor {
  doctorName: string;
  specialty: string | null;
  practiceName: string | null;
  linkedAt: Date | null;
  linkedVia: string;
}

export interface ProfileWithDoctors {
  id: string;
  email: string | null;
  fullName: string;
  phoneNumber: string | null;
  isVerified: boolean;
  avatarUrl: string | null;
  createdAt: Date;
  linkedDoctors: LinkedDoctor[];
}

export interface UpdateProfileInput {
  fullName?: string;
  phoneNumber?: string;
}

/**
 * Get user profile with linked doctors
 */
export async function getProfileWithLinkedDoctors(userId: string): Promise<ProfileWithDoctors> {
  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.id, userId),
  });

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "User not found");
  }

  const links = await db
    .select({
      doctorName: doctorProfiles.fullName,
      specialty: doctorProfiles.specialty,
      practiceName: doctorProfiles.practiceName,
      linkedAt: patientDoctorLinks.linkedAt,
      linkedVia: patientDoctorLinks.linkedVia,
    })
    .from(patientDoctorLinks)
    .innerJoin(doctorProfiles, eq(patientDoctorLinks.doctorId, doctorProfiles.userId))
    .where(
      and(
        eq(patientDoctorLinks.patientUserId, userId),
        eq(patientDoctorLinks.status, "active")
      )
    );

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phoneNumber: user.phoneNumber,
    isVerified: user.isVerified,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
    linkedDoctors: links,
  };
}

/**
 * Update user profile (fullName and/or phoneNumber)
 */
export async function updateProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<ProfileWithDoctors> {
  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.id, userId),
  });

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "User not found");
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (input.fullName !== undefined) updates.fullName = input.fullName;
  if (input.phoneNumber !== undefined) updates.phoneNumber = input.phoneNumber;

  await db.update(patientUsers).set(updates).where(eq(patientUsers.id, userId));

  // Re-run auto-match if phone changed
  if (input.phoneNumber && input.phoneNumber !== user.phoneNumber) {
    await autoMatchDoctors(userId, user.email, input.phoneNumber);
  }

  return getProfileWithLinkedDoctors(userId);
}

/**
 * Re-run auto-match and return count of new links
 */
export async function rerunAutoMatch(userId: string): Promise<{ newLinks: number }> {
  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.id, userId),
  });

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "User not found");
  }

  const newLinks = await autoMatchDoctors(userId, user.email, user.phoneNumber);
  return { newLinks };
}

/**
 * Confirm account deletion with OTP verification
 */
export async function confirmAccountDeletion(
  userId: string,
  email: string,
  code: string
): Promise<void> {
  // Verify OTP
  const otpRecord = await db.query.patientOtpCodes.findFirst({
    where: and(
      eq(patientOtpCodes.email, email.toLowerCase()),
      eq(patientOtpCodes.code, code),
      eq(patientOtpCodes.purpose, "delete_account"),
      isNull(patientOtpCodes.usedAt)
    ),
    orderBy: (otp, { desc }) => [desc(otp.createdAt)],
  });

  if (!otpRecord) {
    throw new AppError(401, "INVALID_OTP", "Invalid or expired OTP");
  }

  if (isOtpExpired(otpRecord.expiresAt)) {
    throw new AppError(401, "OTP_EXPIRED", "OTP has expired");
  }

  // Mark OTP as used
  await db
    .update(patientOtpCodes)
    .set({ usedAt: new Date() })
    .where(eq(patientOtpCodes.id, otpRecord.id));

  // Soft-delete user
  await db
    .update(patientUsers)
    .set({ status: "deleted", deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(patientUsers.id, userId));

  // Revoke all refresh tokens
  await db
    .update(patientRefreshTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(patientRefreshTokens.patientUserId, userId),
        isNull(patientRefreshTokens.revokedAt)
      )
    );

  // Revoke all doctor links
  await db
    .update(patientDoctorLinks)
    .set({ status: "revoked", revokedAt: new Date() })
    .where(
      and(
        eq(patientDoctorLinks.patientUserId, userId),
        eq(patientDoctorLinks.status, "active")
      )
    );

  // Archive all chat conversations
  await db
    .update(patientChatConversations)
    .set({ status: "archived", updatedAt: new Date() })
    .where(
      and(
        eq(patientChatConversations.patientUserId, userId),
        eq(patientChatConversations.status, "active")
      )
    );
}
