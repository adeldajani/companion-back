CREATE TYPE "public"."lab_file_confidence" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."lab_file_extraction_status" AS ENUM('pending', 'processing', 'complete', 'needs_clearer_upload', 'failed');--> statement-breakpoint
CREATE TYPE "public"."lab_file_source" AS ENUM('patient_upload', 'doctor_upload');--> statement-breakpoint
CREATE TYPE "public"."lab_value_abnormal" AS ENUM('low', 'normal', 'high');--> statement-breakpoint
CREATE TYPE "public"."lab_value_status" AS ENUM('extracted', 'corrected_by_patient');--> statement-breakpoint
CREATE TABLE "patient_lab_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_user_id" uuid NOT NULL,
	"source" "lab_file_source" DEFAULT 'patient_upload' NOT NULL,
	"original_filename" varchar(500) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"file_size" integer NOT NULL,
	"storage_path" text NOT NULL,
	"file_hash" varchar(64) NOT NULL,
	"page_count" integer DEFAULT 1 NOT NULL,
	"collection_date" date,
	"report_date" date,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"extraction_status" "lab_file_extraction_status" DEFAULT 'pending' NOT NULL,
	"overall_confidence" "lab_file_confidence",
	"error_message" text
);
--> statement-breakpoint
CREATE TABLE "patient_lab_values" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"file_id" uuid NOT NULL,
	"patient_user_id" uuid NOT NULL,
	"canonical_test_name" varchar(100) NOT NULL,
	"raw_test_name" varchar(200) NOT NULL,
	"value" numeric(14, 4) NOT NULL,
	"unit" varchar(50),
	"reference_range_low" numeric(14, 4),
	"reference_range_high" numeric(14, 4),
	"abnormal_flag" "lab_value_abnormal" DEFAULT 'normal' NOT NULL,
	"collection_date" date NOT NULL,
	"source_page" integer DEFAULT 1 NOT NULL,
	"source_bbox" jsonb,
	"confidence" "lab_file_confidence" DEFAULT 'medium' NOT NULL,
	"status" "lab_value_status" DEFAULT 'extracted' NOT NULL,
	"corrected_value" numeric(14, 4),
	"corrected_at" timestamp with time zone,
	"superseded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- NOTE: context_visit_id and canvas_action already exist in DB (applied via db:push earlier).
-- Drizzle's snapshot is out of sync with reality; those ALTER TABLEs were removed manually.
ALTER TABLE "patient_lab_files" ADD CONSTRAINT "patient_lab_files_patient_user_id_patient_users_id_fk" FOREIGN KEY ("patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_lab_values" ADD CONSTRAINT "patient_lab_values_file_id_patient_lab_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."patient_lab_files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_lab_values" ADD CONSTRAINT "patient_lab_values_patient_user_id_patient_users_id_fk" FOREIGN KEY ("patient_user_id") REFERENCES "public"."patient_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_patient_lab_files_user_id" ON "patient_lab_files" USING btree ("patient_user_id");--> statement-breakpoint
CREATE INDEX "idx_patient_lab_files_status" ON "patient_lab_files" USING btree ("extraction_status");--> statement-breakpoint
CREATE INDEX "idx_patient_lab_files_collection_date" ON "patient_lab_files" USING btree ("patient_user_id","collection_date");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_patient_lab_files_user_hash" ON "patient_lab_files" USING btree ("patient_user_id","file_hash");--> statement-breakpoint
CREATE INDEX "idx_patient_lab_values_file_id" ON "patient_lab_values" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "idx_patient_lab_values_user_id" ON "patient_lab_values" USING btree ("patient_user_id");--> statement-breakpoint
CREATE INDEX "idx_patient_lab_values_trend" ON "patient_lab_values" USING btree ("patient_user_id","canonical_test_name","collection_date");--> statement-breakpoint
CREATE INDEX "idx_patient_lab_values_test" ON "patient_lab_values" USING btree ("canonical_test_name");