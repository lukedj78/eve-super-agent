CREATE TABLE "code_run" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"started_by" text,
	"session_id" text,
	"title" text NOT NULL,
	"repo" text NOT NULL,
	"branch" text NOT NULL,
	"model" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"files" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pull_request" jsonb,
	"checks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"failure" text,
	"failure_code" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "code_run_status_check" CHECK ("code_run"."status" in ('running', 'done', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "content_draft" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"created_by" text,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"style" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"body" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"verdict" jsonb,
	"review_failed" boolean DEFAULT false NOT NULL,
	"edited_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "investigation" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"asked_by" text,
	"question" text NOT NULL,
	"place" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"conclusion" jsonb,
	"evidence" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"planned" integer,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "code_run" ADD CONSTRAINT "code_run_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "code_run" ADD CONSTRAINT "code_run_started_by_user_id_fk" FOREIGN KEY ("started_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_draft" ADD CONSTRAINT "content_draft_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_draft" ADD CONSTRAINT "content_draft_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "investigation" ADD CONSTRAINT "investigation_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "investigation" ADD CONSTRAINT "investigation_asked_by_user_id_fk" FOREIGN KEY ("asked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "code_run_org_started_idx" ON "code_run" USING btree ("organization_id","started_at");--> statement-breakpoint
CREATE INDEX "content_draft_org_edited_idx" ON "content_draft" USING btree ("organization_id","edited_at");--> statement-breakpoint
CREATE INDEX "investigation_org_asked_idx" ON "investigation" USING btree ("organization_id","asked_at");