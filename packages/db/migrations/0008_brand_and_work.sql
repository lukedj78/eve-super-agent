CREATE TABLE "brand_version" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"version" integer,
	"sections" jsonb NOT NULL,
	"note" text NOT NULL,
	"state" text NOT NULL,
	"restored_from" integer,
	"reason" text,
	"author_id" text,
	"by_agent" boolean DEFAULT false NOT NULL,
	"approved_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brand_version_state_check" CHECK ("brand_version"."state" in ('published', 'proposed', 'declined'))
);
--> statement-breakpoint
CREATE TABLE "workstream" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"status" text NOT NULL,
	"summary" text NOT NULL,
	"next_step" text,
	"chat_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"touched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workstream_status_check" CHECK ("workstream"."status" in ('active', 'waiting', 'paused', 'done'))
);
--> statement-breakpoint
ALTER TABLE "brand_version" ADD CONSTRAINT "brand_version_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_version" ADD CONSTRAINT "brand_version_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_version" ADD CONSTRAINT "brand_version_approved_by_id_user_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workstream" ADD CONSTRAINT "workstream_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workstream" ADD CONSTRAINT "workstream_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "brand_version_number_idx" ON "brand_version" USING btree ("organization_id","version");--> statement-breakpoint
CREATE INDEX "brand_version_state_idx" ON "brand_version" USING btree ("organization_id","state");--> statement-breakpoint
CREATE INDEX "workstream_owner_idx" ON "workstream" USING btree ("organization_id","user_id","touched_at");