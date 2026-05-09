import { pgTable, uuid, timestamp, pgEnum, index, unique } from "drizzle-orm/pg-core";
import { patientUsers } from "./patient-users";

export const patientLinkStatusEnum = pgEnum("patient_link_status", ["pending", "active", "revoked"]);
export const patientLinkMethodEnum = pgEnum("patient_link_method", ["auto_match", "invite_code", "manual"]);

export const patientDoctorLinks = pgTable("patient_doctor_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientUserId: uuid("patient_user_id").notNull().references(() => patientUsers.id, { onDelete: "cascade" }),
  patientRecordId: uuid("patient_record_id").notNull(), // references patients.id conceptually, no FK constraint
  doctorId: uuid("doctor_id").notNull(), // references users.id conceptually, no FK constraint
  status: patientLinkStatusEnum("status").notNull().default("pending"),
  linkedVia: patientLinkMethodEnum("linked_via").notNull(),
  linkedAt: timestamp("linked_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueUserRecord: unique("uq_patient_doctor_links_user_record").on(table.patientUserId, table.patientRecordId),
  patientUserIdIdx: index("idx_patient_doctor_links_user_id").on(table.patientUserId),
  patientRecordIdIdx: index("idx_patient_doctor_links_record_id").on(table.patientRecordId),
  doctorIdIdx: index("idx_patient_doctor_links_doctor_id").on(table.doctorId),
  statusIdx: index("idx_patient_doctor_links_status").on(table.status),
}));

export type PatientDoctorLink = typeof patientDoctorLinks.$inferSelect;
export type NewPatientDoctorLink = typeof patientDoctorLinks.$inferInsert;
