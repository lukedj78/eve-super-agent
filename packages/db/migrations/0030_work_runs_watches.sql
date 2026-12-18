CREATE TABLE "agent_run" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"asked_by" text,
	"channel" text DEFAULT 'web' NOT NULL,
	"title" text NOT NULL,
	"outcome" text DEFAULT 'running' NOT NULL,
	"sites" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"events" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"session_id" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "agent_run_outcome_check" CHECK ("agent_run"."outcome" in ('running', 'needs-you', 'succeeded', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "page_watch" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"what" text NOT NULL,
	"site" text,
	"kind" text NOT NULL,
	"condition" text DEFAULT '' NOT NULL,
	"every" text NOT NULL,
	"state" text DEFAULT 'active' NOT NULL,
	"last" text,
	"checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "page_watch_kind_check" CHECK ("page_watch"."kind" in ('price', 'stock', 'custom')),
	CONSTRAINT "page_watch_every_check" CHECK ("page_watch"."every" in ('hour', '6h', 'day')),
	CONSTRAINT "page_watch_state_check" CHECK ("page_watch"."state" in ('active', 'triggered', 'paused', 'failing'))
);
--> statement-breakpoint
CREATE TABLE "page_watch_alert" (
	"id" text PRIMARY KEY NOT NULL,
	"watch_id" text NOT NULL,
	"detail" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_asked_by_user_id_fk" FOREIGN KEY ("asked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_session_id_browser_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."browser_session"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_watch" ADD CONSTRAINT "page_watch_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_watch" ADD CONSTRAINT "page_watch_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_watch_alert" ADD CONSTRAINT "page_watch_alert_watch_id_page_watch_id_fk" FOREIGN KEY ("watch_id") REFERENCES "public"."page_watch"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_run_organization_started_idx" ON "agent_run" USING btree ("organization_id","started_at");--> statement-breakpoint
CREATE INDEX "page_watch_person_idx" ON "page_watch" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "page_watch_alert_watch_idx" ON "page_watch_alert" USING btree ("watch_id","at");