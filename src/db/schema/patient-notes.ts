import { pgTable, uuid, varchar, text, integer, timestamp, index } from "drizzle-orm/pg-core";
import { patientUsers } from "./patient-users";

export const patientNotes = pgTable("patient_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientUserId: uuid("patient_user_id").notNull().references(() => patientUsers.id, { onDelete: "cascade" }),

  // Recording metadata
  blobUrl: text("blob_url"),
  blobName: varchar("blob_name", { length: 500 }),
  durationSeconds: integer("duration_seconds"),

  // Processing status
  status: varchar("status", { length: 20 }).notNull().default("uploading"),
  progress: integer("progress").notNull().default(0),
  errorMessage: text("error_message"),

  // Content (populated after processing)
  title: varchar("title", { length: 500 }),
  rawTranscript: text("raw_transcript"),
  summary: text("summary"),
  language: varchar("language", { length: 10 }),
  wordCount: integer("word_count"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  patientUserIdIdx: index("idx_patient_notes_user_id").on(table.patientUserId),
  statusIdx: index("idx_patient_notes_status").on(table.status),
  userCreatedIdx: index("idx_patient_notes_user_created").on(table.patientUserId, table.createdAt),
}));

export type PatientNote = typeof patientNotes.$inferSelect;
export type NewPatientNote = typeof patientNotes.$inferInsert;
