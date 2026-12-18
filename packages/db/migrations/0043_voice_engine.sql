ALTER TABLE "voice_call" ADD COLUMN "chat_session_id" text;--> statement-breakpoint
ALTER TABLE "voice_call" ADD COLUMN "pending" jsonb;