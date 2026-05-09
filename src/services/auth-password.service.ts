import { eq, and, isNull } from "drizzle-orm";
import { db } from "../config/database";
import { patientUsers, patientOtpCodes, patientRefreshTokens } from "../db/schema";
import { AppError } from "../middleware/error";
import { hashPassword } from "../utils/password";
import { generateOtp, getOtpExpiryTime, isOtpExpired } from "../utils/otp";
import { queueOtpEmail } from "./email-queue.service";

export interface ResetPasswordInput {
  email: string;
  code: string;
  newPassword: string;
}

export interface CurrentPatientUser {
  id: string;
  email: string | null;
  fullName: string;
  phoneNumber: string | null;
  isVerified: boolean;
  avatarUrl: string | null;
  createdAt: Date;
  lastLoginAt: Date | null;
}

/**
 * Request password reset (silent if user not found)
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.email, email.toLowerCase()),
  });

  if (!user) {
    return;
  }

  const otp = generateOtp();
  const [otpRecord] = await db.insert(patientOtpCodes).values({
    patientUserId: user.id,
    email: email.toLowerCase(),
    code: otp,
    purpose: "reset_password",
    expiresAt: getOtpExpiryTime(10),
  }).returning({ id: patientOtpCodes.id });

  queueOtpEmail(otpRecord.id, email, otp, "reset_password");
}

/**
 * Reset password with OTP
 */
export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  const { email, code, newPassword } = input;

  const otpRecord = await db.query.patientOtpCodes.findFirst({
    where: and(
      eq(patientOtpCodes.email, email.toLowerCase()),
      eq(patientOtpCodes.code, code),
      eq(patientOtpCodes.purpose, "reset_password"),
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

  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.email, email.toLowerCase()),
  });

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "User not found");
  }

  // Update password and mark OTP as used
  const passwordHash = await hashPassword(newPassword);
  await db.update(patientUsers).set({ passwordHash }).where(eq(patientUsers.id, user.id));

  await db
    .update(patientOtpCodes)
    .set({ usedAt: new Date() })
    .where(eq(patientOtpCodes.id, otpRecord.id));

  // Revoke all refresh tokens
  await db
    .update(patientRefreshTokens)
    .set({ revokedAt: new Date() })
    .where(eq(patientRefreshTokens.patientUserId, user.id));
}

/**
 * Get current authenticated patient user
 */
export async function getCurrentUser(userId: string): Promise<CurrentPatientUser> {
  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.id, userId),
  });

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "User not found");
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phoneNumber: user.phoneNumber,
    isVerified: user.isVerified,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

/**
 * Request account deletion OTP
 */
export async function requestAccountDeletion(userId: string): Promise<void> {
  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.id, userId),
  });

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "User not found");
  }

  const otp = generateOtp();
  const [otpRecord] = await db.insert(patientOtpCodes).values({
    patientUserId: userId,
    email: user.email,
    code: otp,
    purpose: "delete_account",
    expiresAt: getOtpExpiryTime(10),
  }).returning({ id: patientOtpCodes.id });

  queueOtpEmail(otpRecord.id, user.email!, otp, "delete_account");
}
