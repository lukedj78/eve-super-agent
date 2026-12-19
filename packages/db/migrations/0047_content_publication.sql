ALTER TABLE "content_draft" ADD COLUMN "published_ref" text;--> statement-breakpoint
ALTER TABLE "content_draft" ADD COLUMN "published_version" integer;--> statement-breakpoint
ALTER TABLE "content_draft" ADD COLUMN "published_at" timestamp with time zone;