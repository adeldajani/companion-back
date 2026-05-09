CREATE TYPE "public"."patient_chat_mode" AS ENUM('personalized', 'general', 'visit_specific');--> statement-breakpoint
CREATE TYPE "public"."patient_chat_status" AS ENUM('active', 'archived', 'deleted');--> statement-breakpoint
CREATE TYPE "public"."patient_chat_role" AS ENUM('user', 'assistant', 'system');--> statement-breakpoint
CREATE TYPE "public"."patient_link_method" AS ENUM('auto_match', 'invite_code', 'manual');--> statement-breakpoint
CREATE TYPE "public"."patient_link_status" AS ENUM('pending', 'active', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."patient_email_status" AS ENUM('pending', 'sent', 'failed');--> statement-breakpoint
CREATE TYPE "public"."patient_otp_purpose" AS ENUM('login', 'signup', 'reset_password', 'delete_account');--> statement-breakpoint
CREATE TYPE "public"."patient_signup_method" AS ENUM('email', 'google', 'apple');--> statement-breakpoint
CREATE TYPE "public"."patient_user_status" AS ENUM('active', 'inactive', 'deleted');--> statement-breakpoint
CREATE TABLE "patient_allergies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_user_id" uuid NOT NULL,
	"name" varchar(500) NOT NULL,
	"severity" varchar(50),
	"reaction" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_chat_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_user_id" uuid NOT NULL,
	"mode" "patient_chat_mode" NOT NULL,
	"title" varchar(255),
	"status" "patient_chat_status" DEFAULT 'active' NOT NULL,
	"message_count" integer DEFAULT 0 NOT NULL,
	"last_message_at" timestamp with time zone,
	"context_summary_ids" jsonb DEFAULT '[]'::jsonb,
	"session_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	CONSTRAINT "uq_patient_chat_active_visit_session" UNIQUE("patient_user_id","session_id")
);
--> statement-breakpoint
CREATE TABLE "patient_chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" "patient_chat_role" NOT NULL,
	"content" text NOT NULL,
	"context_used" jsonb,
	"token_count" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_doctor_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_user_id" uuid NOT NULL,
	"patient_record_id" uuid NOT NULL,
	"doctor_id" uuid NOT NULL,
	"status" "patient_link_status" DEFAULT 'pending' NOT NULL,
	"linked_via" "patient_link_method" NOT NULL,
	"linked_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_patient_doctor_links_user_record" UNIQUE("patient_user_id","patient_record_id")
);
--> statement-breakpoint
CREATE TABLE "patient_invite_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(8) NOT NULL,
	"patient_record_id" uuid NOT NULL,
	"doctor_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"used_by_patient_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_invite_codes_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "patient_medications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_user_id" uuid NOT NULL,
	"name" varchar(500) NOT NULL,
	"notes" text,
	"image_url" text,
	"image_blob_name" varchar(500),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_user_id" uuid NOT NULL,
	"blob_url" text,
	"blob_name" varchar(500),
	"duration_seconds" integer,
	"status" varchar(20) DEFAULT 'uploading' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"error_message" text,
	"title" varchar(500),
	"raw_transcript" text,
	"summary" text,
	"language" varchar(10),
	"word_count" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_otp_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_user_id" uuid,
	"email" varchar(255),
	"phone_number" varchar(20),
	"code" varchar(6) NOT NULL,
	"purpose" "patient_otp_purpose" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now(),
	"email_status" "patient_email_status" DEFAULT 'pending' NOT NULL,
	"email_attempts" integer DEFAULT 0 NOT NULL,
	"email_error" text
);
--> statement-breakpoint
CREATE TABLE "patient_refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_user_id" uuid NOT NULL,
	"token_hash" varchar(255) NOT NULL,
	"token_prefix" varchar(32),
	"device_info" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "patient_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255),
	"phone_number" varchar(20),
	"password_hash" varchar(255),
	"full_name" varchar(200) NOT NULL,
	"signup_method" "patient_signup_method" DEFAULT 'email' NOT NULL,
	"status" "patient_user_status" DEFAULT 'active' NOT NULL,
	"is_verified" boolean DEFAULT false NOT NULL,
	"google_id" varchar(255),
	"apple_id" varchar(255),
	"avatar_url" text,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "patient_users_email_unique" UNIQUE("email"),
	CONSTRAINT "patient_users_phone_number_unique" UNIQUE("phone_number")
);
--> statement-breakpoint
ALTER TABLE "patient_allergies" ADD CONSTRAINT "patient_allergies_patient_user_id_patient_users_id_fk" FOREIGN KEY ("patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_chat_conversations" ADD CONSTRAINT "patient_chat_conversations_patient_user_id_patient_users_id_fk" FOREIGN KEY ("patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_chat_messages" ADD CONSTRAINT "patient_chat_messages_conversation_id_patient_chat_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."patient_chat_conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_doctor_links" ADD CONSTRAINT "patient_doctor_links_patient_user_id_patient_users_id_fk" FOREIGN KEY ("patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_invite_codes" ADD CONSTRAINT "patient_invite_codes_used_by_patient_user_id_patient_users_id_fk" FOREIGN KEY ("used_by_patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_medications" ADD CONSTRAINT "patient_medications_patient_user_id_patient_users_id_fk" FOREIGN KEY ("patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_notes" ADD CONSTRAINT "patient_notes_patient_user_id_patient_users_id_fk" FOREIGN KEY ("patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_otp_codes" ADD CONSTRAINT "patient_otp_codes_patient_user_id_patient_users_id_fk" FOREIGN KEY ("patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_refresh_tokens" ADD CONSTRAINT "patient_refresh_tokens_patient_user_id_patient_users_id_fk" FOREIGN KEY ("patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_patient_allergies_user_id" ON "patient_allergies" USING btree ("patient_user_id");--> statement-breakpoint
CREATE INDEX "idx_patient_allergies_user_active" ON "patient_allergies" USING btree ("patient_user_id","is_active");--> statement-breakpoint
CREATE INDEX "idx_patient_chat_conv_user_id" ON "patient_chat_conversations" USING btree ("patient_user_id");--> statement-breakpoint
CREATE INDEX "idx_patient_chat_conv_user_status" ON "patient_chat_conversations" USING btree ("patient_user_id","status");--> statement-breakpoint
CREATE INDEX "idx_patient_chat_conv_user_mode" ON "patient_chat_conversations" USING btree ("patient_user_id","mode");--> statement-breakpoint
CREATE INDEX "idx_patient_chat_msg_conv_id" ON "patient_chat_messages" USING btree ("conversation_id");--> statement-breakpoint
CREATE INDEX "idx_patient_chat_msg_conv_created" ON "patient_chat_messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_patient_doctor_links_user_id" ON "patient_doctor_links" USING btree ("patient_user_id");--> statement-breakpoint
CREATE INDEX "idx_patient_doctor_links_record_id" ON "patient_doctor_links" USING btree ("patient_record_id");--> statement-breakpoint
CREATE INDEX "idx_patient_doctor_links_doctor_id" ON "patient_doctor_links" USING btree ("doctor_id");--> statement-breakpoint
CREATE INDEX "idx_patient_doctor_links_status" ON "patient_doctor_links" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_patient_invite_codes_code" ON "patient_invite_codes" USING btree ("code");--> statement-breakpoint
CREATE INDEX "idx_patient_invite_codes_record_doctor" ON "patient_invite_codes" USING btree ("patient_record_id","doctor_id");--> statement-breakpoint
CREATE INDEX "idx_patient_medications_user_id" ON "patient_medications" USING btree ("patient_user_id");--> statement-breakpoint
CREATE INDEX "idx_patient_medications_user_active" ON "patient_medications" USING btree ("patient_user_id","is_active");--> statement-breakpoint
CREATE INDEX "idx_patient_notes_user_id" ON "patient_notes" USING btree ("patient_user_id");--> statement-breakpoint
CREATE INDEX "idx_patient_notes_status" ON "patient_notes" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_patient_notes_user_created" ON "patient_notes" USING btree ("patient_user_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_patient_otp_email_code_purpose" ON "patient_otp_codes" USING btree ("email","code","purpose");--> statement-breakpoint
CREATE INDEX "idx_patient_otp_user_id" ON "patient_otp_codes" USING btree ("patient_user_id");--> statement-breakpoint
CREATE INDEX "idx_patient_refresh_tokens_user_id" ON "patient_refresh_tokens" USING btree ("patient_user_id");--> statement-breakpoint
CREATE INDEX "idx_patient_refresh_tokens_prefix" ON "patient_refresh_tokens" USING btree ("token_prefix");--> statement-breakpoint
CREATE INDEX "idx_patient_refresh_tokens_user_revoked" ON "patient_refresh_tokens" USING btree ("patient_user_id","revoked_at");--> statement-breakpoint
CREATE INDEX "idx_patient_users_email" ON "patient_users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "idx_patient_users_phone" ON "patient_users" USING btree ("phone_number");--> statement-breakpoint
CREATE INDEX "idx_patient_users_google_id" ON "patient_users" USING btree ("google_id");--> statement-breakpoint
CREATE INDEX "idx_patient_users_apple_id" ON "patient_users" USING btree ("apple_id");--> statement-breakpoint
CREATE INDEX "idx_patient_users_status" ON "patient_users" USING btree ("status");