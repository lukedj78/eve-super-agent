ALTER TABLE "factory_repo" ADD COLUMN "added_by" text;--> statement-breakpoint
ALTER TABLE "factory_repo" ADD COLUMN "setup_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "factory_run" ADD COLUMN "repo" text;--> statement-breakpoint
ALTER TABLE "factory_run" ADD COLUMN "started_by" text;--> statement-breakpoint
ALTER TABLE "factory_run" ADD COLUMN "resume_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "factory_thread" ADD COLUMN "ref" text;--> statement-breakpoint
ALTER TABLE "factory_thread" ADD COLUMN "target" jsonb;--> statement-breakpoint
ALTER TABLE "code_run" ADD COLUMN "task" text;--> statement-breakpoint
ALTER TABLE "code_run" ADD COLUMN "restart_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "content_draft" ADD COLUMN "published_ref" text;--> statement-breakpoint
ALTER TABLE "content_draft" ADD COLUMN "published_version" integer;--> statement-breakpoint
ALTER TABLE "content_draft" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "factory_repo" ADD CONSTRAINT "factory_repo_added_by_user_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "factory_run" ADD CONSTRAINT "factory_run_started_by_user_id_fk" FOREIGN KEY ("started_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "factory_run_ticket_idx" ON "factory_run" USING btree ("organization_id","repo","number");--> statement-breakpoint
CREATE UNIQUE INDEX "factory_thread_ref_idx" ON "factory_thread" USING btree ("organization_id","ref");