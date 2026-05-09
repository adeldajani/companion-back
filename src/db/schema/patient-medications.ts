import { pgTable, uuid, varchar, text, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { patientUsers } from "./patient-users";

export const patientMedications = pgTable("patient_medications", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientUserId: uuid("patient_user_id").notNull().references(() => patientUsers.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 500 }).notNull(),
  notes: text("notes"),
  imageUrl: text("image_url"),
  imageBlobName: varchar("image_blob_name", { length: 500 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  patientUserIdIdx: index("idx_patient_medications_user_id").on(table.patientUserId),
  userActiveIdx: index("idx_patient_medications_user_active").on(table.patientUserId, table.isActive),
}));

export type PatientMedication = typeof patientMedications.$inferSelect;
export type NewPatientMedication = typeof patientMedications.$inferInsert;
