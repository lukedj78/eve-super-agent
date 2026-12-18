ALTER TABLE "agent_number" ADD COLUMN "verified_phone" text;--> statement-breakpoint
ALTER TABLE "agent_number" ADD COLUMN "check_phone" text;--> statement-breakpoint
ALTER TABLE "agent_number" ADD COLUMN "check_code_hash" text;--> statement-breakpoint
ALTER TABLE "agent_number" ADD COLUMN "check_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "agent_number" ADD COLUMN "check_tries" integer DEFAULT 0 NOT NULL;