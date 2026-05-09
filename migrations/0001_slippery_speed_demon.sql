ALTER TYPE "public"."patient_chat_mode" ADD VALUE 'note_specific';--> statement-breakpoint
ALTER TABLE "patient_chat_conversations" ADD COLUMN "note_id" uuid;--> statement-breakpoint
ALTER TABLE "patient_chat_conversations" ADD COLUMN "memory_summary" text;--> statement-breakpoint
ALTER TABLE "patient_chat_conversations" ADD COLUMN "previous_conversation_id" uuid;--> statement-breakpoint
ALTER TABLE "patient_chat_conversations" ADD CONSTRAINT "patient_chat_conversations_note_id_patient_notes_id_fk" FOREIGN KEY ("note_id") REFERENCES "public"."patient_notes"("id") ON DELETE no action ON UPDATE no action;