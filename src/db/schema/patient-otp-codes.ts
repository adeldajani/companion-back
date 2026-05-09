import { pgTable, uuid, varchar, timestamp, index, integer, text, pgEnum } from "drizzle-orm/pg-core";
import { patientUsers } from "./patient-users";

export const patientOtpPurposeEnum = pgEnum("patient_otp_purpose", ["login", "signup", "reset_password", "delete_account"]);
export const patientEmailStatusEnum = pgEnum("patient_email_status", ["pending", "sent", "failed"]);

export const patientOtpCodes = pgTable("patient_otp_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientUserId: uuid("patient_user_id").references(() => patientUsers.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 255 }),
  phoneNumber: varchar("phone_number", { length: 20 }),
  code: varchar("code", { length: 6 }).notNull(),
  purpose: patientOtpPurposeEnum("purpose").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  emailStatus: patientEmailStatusEnum("email_status").default("pending").notNull(),
  emailAttempts: integer("email_attempts").default(0).notNull(),
  emailError: text("email_error"),
}, (table) => ({
  emailCodePurposeIdx: index("idx_patient_otp_email_code_purpose").on(table.email, table.code, table.purpose),
  patientUserIdIdx: index("idx_patient_otp_user_id").on(table.patientUserId),
}));

export type PatientOtpCode = typeof patientOtpCodes.$inferSelect;
export type NewPatientOtpCode = typeof patientOtpCodes.$inferInsert;
