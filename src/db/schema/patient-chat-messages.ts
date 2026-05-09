import { pgTable, uuid, text, timestamp, integer, jsonb, pgEnum, index } from "drizzle-orm/pg-core";
import { patientChatConversations } from "./patient-chat-conversations";
import { patientLabFiles } from "./patient-lab-files";

export const patientChatRoleEnum = pgEnum("patient_chat_role", ["user", "assistant", "system"]);

export const patientChatMessages = pgTable("patient_chat_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").notNull().references(() => patientChatConversations.id, { onDelete: "cascade" }),
  role: patientChatRoleEnum("role").notNull(),
  content: text("content").notNull(),
  contextUsed: jsonb("context_used"),
  // Persisted canvas payload — { canvasType, data } shape — so charts and
  // other AI canvases reappear when a conversation is reloaded. Null on user
  // messages and on assistants that didn't emit a canvas this turn.
  canvasAction: jsonb("canvas_action"),
  // Optional lab file the patient attached to this message. Only set on
  // user-role messages. The frontend renders a PDF chip above the bubble.
  attachedLabFileId: uuid("attached_lab_file_id").references(() => patientLabFiles.id, { onDelete: "set null" }),
  // Inline citations for assistant messages. Shape:
  //   [{ id: "c1", type: "visit_summary"|"lab_value"|"lab_doc", ... }, ...]
  // The text content references these by id markers like [c1].
  citations: jsonb("citations"),
  tokenCount: integer("token_count"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  conversationIdIdx: index("idx_patient_chat_msg_conv_id").on(table.conversationId),
  convCreatedIdx: index("idx_patient_chat_msg_conv_created").on(table.conversationId, table.createdAt),
}));

export type PatientChatMessage = typeof patientChatMessages.$inferSelect;
export type NewPatientChatMessage = typeof patientChatMessages.$inferInsert;
