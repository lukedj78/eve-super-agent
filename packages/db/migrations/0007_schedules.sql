CREATE TABLE "schedule" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"task" text NOT NULL,
	"repeat" text NOT NULL,
	"day" text,
	"time" text NOT NULL,
	"time_zone" text NOT NULL,
	"deliver" text NOT NULL,
	"ask_first" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schedule_repeat_check" CHECK ("schedule"."repeat" in ('daily', 'weekdays', 'weekly', 'monthly')),
	CONSTRAINT "schedule_deliver_check" CHECK ("schedule"."deliver" in ('chat', 'email', 'channel'))
);
--> statement-breakpoint
CREATE TABLE "schedule_run" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"schedule_id" text NOT NULL,
	"status" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone NOT NULL,
	"sent_to" text,
	"output" jsonb NOT NULL,
	"question" jsonb,
	"answer" text,
	"answered_at" timestamp with time zone,
	CONSTRAINT "schedule_run_status_check" CHECK ("schedule_run"."status" in ('done', 'failed', 'waiting'))
);
--> statement-breakpoint
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_run" ADD CONSTRAINT "schedule_run_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_run" ADD CONSTRAINT "schedule_run_schedule_id_schedule_id_fk" FOREIGN KEY ("schedule_id") REFERENCES "public"."schedule"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "schedule_owner_idx" ON "schedule" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "schedule_run_schedule_idx" ON "schedule_run" USING btree ("schedule_id","started_at");