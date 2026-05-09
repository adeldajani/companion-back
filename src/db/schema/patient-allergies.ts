import { pgTable, uuid, varchar, text, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { patientUsers } from "./patient-users";

export const patientAllergies = pgTable("patient_allergies", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientUserId: uuid("patient_user_id").notNull().references(() => patientUsers.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 500 }).notNull(),
  severity: varchar("severity", { length: 50 }),
  reaction: text("reaction"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  patientUserIdIdx: index("idx_patient_allergies_user_id").on(table.patientUserId),
  userActiveIdx: index("idx_patient_allergies_user_active").on(table.patientUserId, table.isActive),
}));

export type PatientAllergy = typeof patientAllergies.$inferSelect;
export type NewPatientAllergy = typeof patientAllergies.$inferInsert;
