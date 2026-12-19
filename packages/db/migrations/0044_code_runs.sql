ALTER TABLE "code_run" ADD COLUMN "task" text;--> statement-breakpoint
ALTER TABLE "code_run" ADD COLUMN "restart_requested_at" timestamp with time zone;