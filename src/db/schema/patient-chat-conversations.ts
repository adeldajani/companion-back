import { pgTable, uuid, varchar, text, timestamp, integer, jsonb, pgEnum, index, unique } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { patientUsers } from "./patient-users";
import { patientNotes } from "./patient-notes";

export const patientChatModeEnum = pgEnum("patient_chat_mode", ["personalized", "general", "visit_specific", "note_specific"]);
export const patientChatStatusEnum = pgEnum("patient_chat_status", ["active", "archived", "deleted"]);

export const patientChatConversations = pgTable("patient_chat_conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientUserId: uuid("patient_user_id").notNull().references(() => patientUsers.id, { onDelete: "cascade" }),
  mode: patientChatModeEnum("mode").notNull(),
  title: varchar("title", { length: 255 }),
  status: patientChatStatusEnum("status").notNull().default("active"),
  messageCount: integer("message_count").notNull().default(0),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  contextSummaryIds: jsonb("context_summary_ids").default([]),
  sessionId: uuid("session_id"),
  noteId: uuid("note_id").references(() => patientNotes.id),
  /// Sticky attachment — when the patient attaches a visit via the chat UI,
  /// it's saved here so the chip persists across sends and across navigation.
  /// No FK because visit_summaries is owned by the doctor app.
  contextVisitId: uuid("context_visit_id"),
  memorySummary: text("memory_summary"),
  previousConversationId: uuid("previous_conversation_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}, (table) => ({
  patientUserIdIdx: index("idx_patient_chat_conv_user_id").on(table.patientUserId),
  userStatusIdx: index("idx_patient_chat_conv_user_status").on(table.patientUserId, table.status),
  userModeIdx: index("idx_patient_chat_conv_user_mode").on(table.patientUserId, table.mode),
  // Partial unique: one active visit-specific conversation per session per patient
  uniqueActiveVisitSession: unique("uq_patient_chat_active_visit_session").on(table.patientUserId, table.sessionId),
}));

export type PatientChatConversation = typeof patientChatConversations.$inferSelect;
export type NewPatientChatConversation = typeof patientChatConversations.$inferInsert;
