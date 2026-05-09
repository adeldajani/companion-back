/**
 * Read-only references to doctor backend tables.
 * These schemas match the doctor DB structure exactly and are used for JOINs/queries.
 * NOT included in migrations (tablesFilter: ["patient_*"] excludes them).
 */
import { pgTable, uuid, varchar, text, date, timestamp, integer, jsonb, pgEnum, index, boolean, json } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Doctor users table (read-only reference)
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }),
  fullName: varchar("full_name", { length: 200 }),
  isVerified: boolean("is_verified").notNull().default(false),
  role: varchar("role", { length: 20 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Doctor profiles table (read-only reference)
export const doctorProfiles = pgTable("doctor_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }).unique(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  specialty: varchar("specialty", { length: 100 }),
  phone: varchar("phone", { length: 20 }),
  practiceName: varchar("practice_name", { length: 255 }),
});

// Patients table (read-only reference)
export const patients = pgTable("patients", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  doctorId: uuid("doctor_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  dateOfBirth: date("date_of_birth"),
  gender: varchar("gender", { length: 10 }),
  phoneNumber: varchar("phone_number", { length: 20 }),
  email: varchar("email", { length: 255 }),
  bloodType: varchar("blood_type", { length: 10 }),
  allergies: jsonb("allergies"),
  conditions: jsonb("conditions"),
  medications: jsonb("medications"),
  medicalHistory: text("medical_history"),
  patientSummary: text("patient_summary"),
  totalNotes: integer("total_notes"),
  lastVisitAt: timestamp("last_visit_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

// Sessions table (read-only reference)
export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  patientId: uuid("patient_id").references(() => patients.id, { onDelete: "set null" }),
  noteName: varchar("note_name", { length: 500 }),
  status: varchar("status", { length: 20 }),
  rawTranscript: text("raw_transcript"),
  finalNote: json("final_note"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Encounter analyses table (read-only reference)
export const encounterAnalyses = pgTable("encounter_analyses", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id").notNull().references(() => sessions.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 20 }),
  differentialDiagnoses: jsonb("differential_diagnoses").default([]),
  extractedAllergies: jsonb("extracted_allergies").default([]),
  extractedMedications: jsonb("extracted_medications").default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Visit summaries table (read-only reference)
export const visitSummaries = pgTable("visit_summaries", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id").notNull().references(() => sessions.id, { onDelete: "cascade" }),
  patientId: uuid("patient_id").references(() => patients.id, { onDelete: "cascade" }),
  doctorName: varchar("doctor_name", { length: 255 }),
  visitDate: date("visit_date"),
  summaryText: text("summary_text"),
  recommendations: jsonb("recommendations").default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});
