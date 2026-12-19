ALTER TABLE "login_request" ADD COLUMN "used_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "voice_call" ADD COLUMN "chat_session_id" text;--> statement-breakpoint
ALTER TABLE "voice_call" ADD COLUMN "pending" jsonb;--> statement-breakpoint
ALTER TABLE "browser_session" ADD COLUMN "chat_session_id" text;--> statement-breakpoint
ALTER TABLE "browser_session" ADD COLUMN "remote_id" text;--> statement-breakpoint
ALTER TABLE "browser_session" ADD COLUMN "live_url" text;--> statement-breakpoint
ALTER TABLE "browser_session" ADD COLUMN "approved" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "browser_shot" ADD COLUMN "image" "bytea";--> statement-breakpoint
ALTER TABLE "page_watch" ADD COLUMN "fingerprint" text;