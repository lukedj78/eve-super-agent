ALTER TABLE "support_case" ADD COLUMN "takeover_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "support_case" ADD COLUMN "access_hash" text;--> statement-breakpoint
ALTER TABLE "support_message" ADD COLUMN "card" jsonb;