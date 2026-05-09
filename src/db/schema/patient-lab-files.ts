import { pgTable, uuid, varchar, text, integer, timestamp, date, pgEnum, index, uniqueIndex } from "drizzle-orm/pg-core";
import { patientUsers } from "./patient-users";

export const labFileSourceEnum = pgEnum("lab_file_source", ["patient_upload", "doctor_upload"]);

export const labFileExtractionStatusEnum = pgEnum("lab_file_extraction_status", [
  "pending",
  "processing",
  "complete",
  "needs_clearer_upload",
  "failed",
]);

export const labFileConfidenceEnum = pgEnum("lab_file_confidence", ["low", "medium", "high"]);

export const patientLabFiles = pgTable("patient_lab_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientUserId: uuid("patient_user_id").notNull().references(() => patientUsers.id, { onDelete: "cascade" }),

  source: labFileSourceEnum("source").notNull().default("patient_upload"),

  originalFilename: varchar("original_filename", { length: 500 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  fileSize: integer("file_size").notNull(),
  storagePath: text("storage_path").notNull(),
  fileHash: varchar("file_hash", { length: 64 }).notNull(),
  pageCount: integer("page_count").notNull().default(1),

  collectionDate: date("collection_date"),
  reportDate: date("report_date"),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),

  extractionStatus: labFileExtractionStatusEnum("extraction_status").notNull().default("pending"),
  overallConfidence: labFileConfidenceEnum("overall_confidence"),
  errorMessage: text("error_message"),
}, (table) => ({
  patientIdx: index("idx_patient_lab_files_user_id").on(table.patientUserId),
  statusIdx: index("idx_patient_lab_files_status").on(table.extractionStatus),
  collectionDateIdx: index("idx_patient_lab_files_collection_date").on(table.patientUserId, table.collectionDate),
  hashUnique: uniqueIndex("uq_patient_lab_files_user_hash").on(table.patientUserId, table.fileHash),
}));

export type PatientLabFile = typeof patientLabFiles.$inferSelect;
export type NewPatientLabFile = typeof patientLabFiles.$inferInsert;
