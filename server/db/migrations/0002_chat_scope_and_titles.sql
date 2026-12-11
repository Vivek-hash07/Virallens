CREATE TYPE "public"."title_source" AS ENUM('default', 'auto', 'user');--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "title_source" "title_source" DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "document_ids" jsonb;