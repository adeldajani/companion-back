import { eq, and, isNull, lt, gt } from "drizzle-orm";
import { db } from "../config/database";
import { patientOtpCodes } from "../db/schema";
import { sendOtpEmail } from "./email.service";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("email-queue");

const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 30000;

export function calculateBackoff(attempt: number): number {
  const exponentialDelay = BASE_DELAY_MS * Math.pow(2, attempt);
  const jitter = Math.random() * 500;
  return Math.min(exponentialDelay + jitter, MAX_DELAY_MS);
}

export async function processEmailRetry(otpId: string): Promise<void> {
  try {
    const otpRecord = await db.query.patientOtpCodes.findFirst({
      where: eq(patientOtpCodes.id, otpId),
    });

    if (!otpRecord) {
      log.warn({ otpId }, "OTP record not found for email retry");
      return;
    }

    const now = new Date();
    if (otpRecord.usedAt) {
      log.info({ otpId }, "OTP already used, skipping email retry");
      return;
    }
    if (otpRecord.expiresAt < now) {
      log.info({ otpId }, "OTP expired, skipping email retry");
      await db
        .update(patientOtpCodes)
        .set({ emailStatus: "failed", emailError: "OTP expired before email could be sent" })
        .where(eq(patientOtpCodes.id, otpId));
      return;
    }
    if (otpRecord.emailAttempts >= MAX_ATTEMPTS) {
      log.warn({ otpId, attempts: otpRecord.emailAttempts }, "Max attempts reached, not retrying");
      return;
    }
    if (otpRecord.emailStatus === "sent") {
      log.info({ otpId }, "Email already sent, skipping retry");
      return;
    }

    const newAttemptCount = otpRecord.emailAttempts + 1;
    log.info({ otpId, attempt: newAttemptCount, email: otpRecord.email }, "Attempting to send OTP email");

    const success = await sendOtpEmail(otpRecord.email!, otpRecord.code, otpRecord.purpose);

    if (success) {
      await db
        .update(patientOtpCodes)
        .set({
          emailStatus: "sent",
          emailAttempts: newAttemptCount,
          emailError: null,
        })
        .where(eq(patientOtpCodes.id, otpId));
      log.info({ otpId, attempt: newAttemptCount }, "OTP email sent successfully");
    } else {
      const errorMessage = "Email send failed";
      if (newAttemptCount < MAX_ATTEMPTS) {
        await db
          .update(patientOtpCodes)
          .set({
            emailAttempts: newAttemptCount,
            emailError: errorMessage,
          })
          .where(eq(patientOtpCodes.id, otpId));

        const delay = calculateBackoff(newAttemptCount);
        log.warn({ otpId, attempt: newAttemptCount, nextRetryMs: delay }, "OTP email failed, scheduling retry");
        setTimeout(() => {
          processEmailRetry(otpId).catch((err) => {
            log.error({ err, otpId }, "Error in scheduled email retry");
          });
        }, delay);
      } else {
        await db
          .update(patientOtpCodes)
          .set({
            emailStatus: "failed",
            emailAttempts: newAttemptCount,
            emailError: `Failed after ${MAX_ATTEMPTS} attempts: ${errorMessage}`,
          })
          .where(eq(patientOtpCodes.id, otpId));
        log.error({ otpId, attempts: newAttemptCount }, "OTP email failed after max attempts");
      }
    }
  } catch (error) {
    log.error({ err: error, otpId }, "Unexpected error in processEmailRetry");
    try {
      await db
        .update(patientOtpCodes)
        .set({
          emailError: error instanceof Error ? error.message : "Unknown error",
        })
        .where(eq(patientOtpCodes.id, otpId));
    } catch {
      // Ignore DB update errors in error handler
    }
  }
}

export function queueOtpEmail(otpId: string, email: string, otp: string, purpose: string): void {
  log.info({ otpId, email, purpose }, "Queueing OTP email");

  sendOtpEmail(email, otp, purpose)
    .then(async (success) => {
      if (success) {
        await db
          .update(patientOtpCodes)
          .set({
            emailStatus: "sent",
            emailAttempts: 1,
            emailError: null,
          })
          .where(eq(patientOtpCodes.id, otpId));
        log.info({ otpId }, "OTP email sent successfully on first attempt");
      } else {
        await db
          .update(patientOtpCodes)
          .set({
            emailAttempts: 1,
            emailError: "First send attempt failed",
          })
          .where(eq(patientOtpCodes.id, otpId));

        const delay = calculateBackoff(1);
        log.warn({ otpId, nextRetryMs: delay }, "First OTP email attempt failed, scheduling retry");
        setTimeout(() => {
          processEmailRetry(otpId).catch((err) => {
            log.error({ err, otpId }, "Error in scheduled email retry");
          });
        }, delay);
      }
    })
    .catch(async (error) => {
      log.error({ err: error, otpId }, "Error in initial OTP email send");
      try {
        await db
          .update(patientOtpCodes)
          .set({
            emailAttempts: 1,
            emailError: error instanceof Error ? error.message : "Unknown error",
          })
          .where(eq(patientOtpCodes.id, otpId));

        const delay = calculateBackoff(1);
        setTimeout(() => {
          processEmailRetry(otpId).catch((err) => {
            log.error({ err, otpId }, "Error in scheduled email retry");
          });
        }, delay);
      } catch {
        // Ignore DB update errors
      }
    });
}

export async function recoverPendingEmails(): Promise<void> {
  try {
    const now = new Date();

    const pendingOtps = await db
      .select()
      .from(patientOtpCodes)
      .where(
        and(
          eq(patientOtpCodes.emailStatus, "pending"),
          lt(patientOtpCodes.emailAttempts, MAX_ATTEMPTS),
          gt(patientOtpCodes.expiresAt, now),
          isNull(patientOtpCodes.usedAt)
        )
      );

    if (pendingOtps.length === 0) {
      log.info("No pending OTP emails to recover");
      return;
    }

    log.info({ count: pendingOtps.length }, "Recovering pending OTP emails");

    for (const otp of pendingOtps) {
      const delay = Math.random() * 1000;
      setTimeout(() => {
        processEmailRetry(otp.id).catch((err) => {
          log.error({ err, otpId: otp.id }, "Error recovering pending email");
        });
      }, delay);
    }
  } catch (error) {
    log.error({ err: error }, "Failed to recover pending OTP emails");
  }
}
