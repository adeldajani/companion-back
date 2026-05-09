import { eq, and, isNull, lt } from "drizzle-orm";
import { db } from "../config/database";
import { patientUsers, patientOtpCodes, patientRefreshTokens } from "../db/schema";
import { AppError } from "../middleware/error";
import { generateAccessToken, generateRefreshToken, verifyToken } from "../middleware/auth";
import { hashPassword, verifyPassword } from "../utils/password";
import { generateOtp, getOtpExpiryTime, isOtpExpired } from "../utils/otp";
import { queueOtpEmail } from "./email-queue.service";
import { fireAndForget } from "../utils/async";
import { autoMatchDoctors } from "../utils/auto-match";
import { env } from "../config/env";

// Type definitions
export interface SignupInput {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface VerifyOtpInput {
  email: string;
  code: string;
  purpose: "login" | "signup" | "reset_password" | "delete_account";
}

export interface ResendOtpInput {
  email: string;
  purpose: "login" | "signup" | "reset_password" | "delete_account";
}

export interface PatientUserResult {
  id: string;
  email: string | null;
  fullName: string;
  phoneNumber: string | null;
  isVerified: boolean;
  avatarUrl: string | null;
  createdAt: Date;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/**
 * Sign up a new patient user
 */
export async function signupUser(input: SignupInput): Promise<{ email: string }> {
  const { email, password, fullName } = input;

  const existingUser = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.email, email.toLowerCase()),
  });

  if (existingUser) {
    throw new AppError(409, "CONFLICT", "An account with this email already exists");
  }

  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(patientUsers)
    .values({
      email: email.toLowerCase(),
      passwordHash,
      fullName,
      isVerified: false,
      signupMethod: "email",
      status: "active",
    })
    .returning();

  // Generate and send OTP
  const otp = generateOtp();
  const [otpRecord] = await db.insert(patientOtpCodes).values({
    patientUserId: user.id,
    email: email.toLowerCase(),
    code: otp,
    purpose: "signup",
    expiresAt: getOtpExpiryTime(10),
  }).returning({ id: patientOtpCodes.id });

  queueOtpEmail(otpRecord.id, email, otp, "signup");

  // Auto-match doctors (fire-and-forget)
  fireAndForget(autoMatchDoctors(user.id, email.toLowerCase(), null), "auto-match-signup");

  return { email: user.email! };
}

/**
 * Login a patient user
 */
export async function loginUser(input: LoginInput): Promise<{ email: string }> {
  const { email, password } = input;

  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.email, email.toLowerCase()),
  });

  if (!user || !user.passwordHash) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  if (user.status !== "active") {
    throw new AppError(403, "ACCOUNT_DISABLED", "This account has been disabled");
  }

  // Generate and send OTP
  const otp = generateOtp();
  const [otpRecord] = await db.insert(patientOtpCodes).values({
    patientUserId: user.id,
    email: email.toLowerCase(),
    code: otp,
    purpose: "login",
    expiresAt: getOtpExpiryTime(10),
  }).returning({ id: patientOtpCodes.id });

  queueOtpEmail(otpRecord.id, email, otp, "login");

  return { email: user.email! };
}

/**
 * Verify OTP and generate authentication tokens
 */
export async function verifyOtpAndGenerateTokens(
  input: VerifyOtpInput
): Promise<{ user: PatientUserResult } & AuthTokens> {
  const { email, code, purpose } = input;

  // Dev-only bypass: set DEV_OTP_CODE in .env to skip email delivery locally
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.DEV_OTP_CODE &&
    code === process.env.DEV_OTP_CODE
  ) {
    const devUser = await db.query.patientUsers.findFirst({
      where: eq(patientUsers.email, email.toLowerCase()),
    });

    if (!devUser) {
      throw new AppError(404, "NOT_FOUND", "User not found");
    }

    if (purpose === "signup" && !devUser.isVerified) {
      await db
        .update(patientUsers)
        .set({ isVerified: true })
        .where(eq(patientUsers.id, devUser.id));
    }

    const devAccessToken = await generateAccessToken(devUser.id, devUser.email!);
    const devRefreshToken = await generateRefreshToken(devUser.id, devUser.email!);

    const devTokenHash = await hashPassword(devRefreshToken);
    await db.insert(patientRefreshTokens).values({
      patientUserId: devUser.id,
      tokenHash: devTokenHash,
      tokenPrefix: devRefreshToken.substring(0, 32),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60 * 1000),
    });

    await db
      .update(patientUsers)
      .set({ lastLoginAt: new Date() })
      .where(eq(patientUsers.id, devUser.id));

    return {
      user: {
        id: devUser.id,
        email: devUser.email,
        fullName: devUser.fullName,
        phoneNumber: devUser.phoneNumber,
        isVerified: true,
        avatarUrl: devUser.avatarUrl,
        createdAt: devUser.createdAt,
      },
      accessToken: devAccessToken,
      refreshToken: devRefreshToken,
      expiresIn: env.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    };
  }

  const otpRecord = await db.query.patientOtpCodes.findFirst({
    where: and(
      eq(patientOtpCodes.email, email.toLowerCase()),
      eq(patientOtpCodes.code, code),
      eq(patientOtpCodes.purpose, purpose),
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

  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.email, email.toLowerCase()),
  });

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "User not found");
  }

  // For signup, mark user as verified
  if (purpose === "signup" && !user.isVerified) {
    await db
      .update(patientUsers)
      .set({ isVerified: true })
      .where(eq(patientUsers.id, user.id));
  }

  // Generate tokens
  const accessToken = await generateAccessToken(user.id, user.email!);
  const refreshToken = await generateRefreshToken(user.id, user.email!);

  // Store refresh token with prefix for indexed lookup
  const tokenHash = await hashPassword(refreshToken);
  await db.insert(patientRefreshTokens).values({
    patientUserId: user.id,
    tokenHash,
    tokenPrefix: refreshToken.substring(0, 32),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60 * 1000),
  });

  // Update last login
  await db
    .update(patientUsers)
    .set({ lastLoginAt: new Date() })
    .where(eq(patientUsers.id, user.id));

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phoneNumber: user.phoneNumber,
      isVerified: true,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
    accessToken,
    refreshToken,
    expiresIn: env.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
  };
}

/**
 * Refresh authentication tokens
 */
export async function refreshAuthTokens(token: string): Promise<AuthTokens> {
  const payload = await verifyToken(token);

  if (payload.type !== "refresh") {
    throw new AppError(401, "TOKEN_INVALID", "Invalid token type");
  }

  const user = await db.query.patientUsers.findFirst({
    where: eq(patientUsers.id, payload.sub),
  });

  if (!user || user.status !== "active") {
    throw new AppError(401, "UNAUTHORIZED", "User not found or inactive");
  }

  // Find and invalidate old refresh token using indexed prefix lookup
  const tokenPrefix = token.substring(0, 32);
  const storedToken = await db.query.patientRefreshTokens.findFirst({
    where: and(
      eq(patientRefreshTokens.patientUserId, user.id),
      eq(patientRefreshTokens.tokenPrefix, tokenPrefix),
      isNull(patientRefreshTokens.revokedAt)
    ),
  });

  if (!storedToken) {
    throw new AppError(401, "TOKEN_INVALID", "Invalid refresh token");
  }

  // Verify the token hash matches
  const isValidToken = await verifyPassword(token, storedToken.tokenHash);
  if (!isValidToken) {
    throw new AppError(401, "TOKEN_INVALID", "Invalid refresh token");
  }

  // Revoke the old token
  await db
    .update(patientRefreshTokens)
    .set({ revokedAt: new Date() })
    .where(eq(patientRefreshTokens.id, storedToken.id));

  // Cleanup: Revoke tokens older than 30 days
  await db
    .update(patientRefreshTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(patientRefreshTokens.patientUserId, user.id),
        isNull(patientRefreshTokens.revokedAt),
        lt(patientRefreshTokens.createdAt, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))
      )
    );

  // Generate new tokens
  const accessToken = await generateAccessToken(user.id, user.email!);
  const newRefreshToken = await generateRefreshToken(user.id, user.email!);

  // Store new refresh token
  const tokenHash = await hashPassword(newRefreshToken);
  await db.insert(patientRefreshTokens).values({
    patientUserId: user.id,
    tokenHash,
    tokenPrefix: newRefreshToken.substring(0, 32),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60 * 1000),
  });

  return {
    accessToken,
    refreshToken: newRefreshToken,
    expiresIn: env.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
  };
}

/**
 * Logout a user — revokes all refresh tokens
 */
export async function logoutUser(userId: string): Promise<void> {
  await db
    .update(patientRefreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(patientRefreshTokens.patientUserId, userId), isNull(patientRefreshTokens.revokedAt)));
}

/**
 * Resend OTP (silent if user not found to prevent enumeration)
 */
export async function resendOtp(input: ResendOtpInput): Promise<void> {
  const { email, purpose } = input;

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
    purpose,
    expiresAt: getOtpExpiryTime(10),
  }).returning({ id: patientOtpCodes.id });

  queueOtpEmail(otpRecord.id, email, otp, purpose);
}
