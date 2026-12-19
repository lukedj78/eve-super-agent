ALTER TABLE "support_case" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "support_case" ADD COLUMN "email_check_asked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "support_case" ADD COLUMN "email_code_hash" text;--> statement-breakpoint
ALTER TABLE "support_case" ADD COLUMN "email_code_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "support_case" ADD COLUMN "email_code_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "support_case" ADD COLUMN "email_code_sends" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "support_case" ADD COLUMN "email_code_tries" integer DEFAULT 0 NOT NULL;