import { pgTable, uuid, varchar, text, integer, timestamp, date, jsonb, numeric, pgEnum, index } from "drizzle-orm/pg-core";
import { patientUsers } from "./patient-users";
import { patientLabFiles, labFileConfidenceEnum } from "./patient-lab-files";

export const labValueAbnormalEnum = pgEnum("lab_value_abnormal", ["low", "normal", "high"]);
export const labValueStatusEnum = pgEnum("lab_value_status", ["extracted", "corrected_by_patient"]);

export const patientLabValues = pgTable("patient_lab_values", {
  id: uuid("id").primaryKey().defaultRandom(),
  fileId: uuid("file_id").notNull().references(() => patientLabFiles.id, { onDelete: "cascade" }),
  patientUserId: uuid("patient_user_id").notNull().references(() => patientUsers.id, { onDelete: "cascade" }),

  // Test identity
  canonicalTestName: varchar("canonical_test_name", { length: 100 }).notNull(),
  rawTestName: varchar("raw_test_name", { length: 200 }).notNull(),

  // Measurement
  value: numeric("value", { precision: 14, scale: 4 }).notNull(),
  unit: varchar("unit", { length: 50 }),
  referenceRangeLow: numeric("reference_range_low", { precision: 14, scale: 4 }),
  referenceRangeHigh: numeric("reference_range_high", { precision: 14, scale: 4 }),
  abnormalFlag: labValueAbnormalEnum("abnormal_flag").notNull().default("normal"),

  // Time axis (denormalized from file for fast plot queries)
  collectionDate: date("collection_date").notNull(),

  // Source location for citations
  sourcePage: integer("source_page").notNull().default(1),
  sourceBbox: jsonb("source_bbox"),

  // Quality + lifecycle
  confidence: labFileConfidenceEnum("confidence").notNull().default("medium"),
  status: labValueStatusEnum("status").notNull().default("extracted"),
  correctedValue: numeric("corrected_value", { precision: 14, scale: 4 }),
  correctedAt: timestamp("corrected_at", { withTimezone: true }),

  // Doctor-source preference: when both a doctor- and patient-uploaded row exist
  // for the same (test, date, value), the patient row points here.
  supersededBy: uuid("superseded_by"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  fileIdx: index("idx_patient_lab_values_file_id").on(table.fileId),
  patientIdx: index("idx_patient_lab_values_user_id").on(table.patientUserId),
  trendIdx: index("idx_patient_lab_values_trend").on(table.patientUserId, table.canonicalTestName, table.collectionDate),
  testIdx: index("idx_patient_lab_values_test").on(table.canonicalTestName),
}));

export type PatientLabValue = typeof patientLabValues.$inferSelect;
export type NewPatientLabValue = typeof patientLabValues.$inferInsert;
