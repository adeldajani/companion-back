import { pgTable, uuid, varchar, timestamp, index } from "drizzle-orm/pg-core";
import { patientUsers } from "./patient-users";

export const patientInviteCodes = pgTable("patient_invite_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 8 }).unique().notNull(),
  patientRecordId: uuid("patient_record_id").notNull(), // references patients.id conceptually
  doctorId: uuid("doctor_id").notNull(), // references users.id conceptually
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  usedByPatientUserId: uuid("used_by_patient_user_id").references(() => patientUsers.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  codeIdx: index("idx_patient_invite_codes_code").on(table.code),
  recordDoctorIdx: index("idx_patient_invite_codes_record_doctor").on(table.patientRecordId, table.doctorId),
}));

export type PatientInviteCode = typeof patientInviteCodes.$inferSelect;
export type NewPatientInviteCode = typeof patientInviteCodes.$inferInsert;
