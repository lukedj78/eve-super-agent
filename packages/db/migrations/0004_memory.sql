CREATE TABLE "memory" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"scope" text NOT NULL,
	"user_id" text,
	"channel" text,
	"category" text,
	"text" text NOT NULL,
	"source" text NOT NULL,
	"source_label" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memory_scope_check" CHECK ("memory"."scope" in ('person', 'team')),
	CONSTRAINT "memory_owner_check" CHECK (("memory"."scope" = 'person' and "memory"."user_id" is not null and "memory"."category" is not null and "memory"."channel" is null) or ("memory"."scope" = 'team' and "memory"."user_id" is null and "memory"."category" is null)),
	CONSTRAINT "memory_category_check" CHECK ("memory"."category" is null or "memory"."category" in ('preferences', 'people', 'projects', 'work')),
	CONSTRAINT "memory_source_check" CHECK ("memory"."source" in ('chat', 'import', 'you', 'agent')),
	CONSTRAINT "memory_status_check" CHECK ("memory"."status" in ('active', 'suggested'))
);
--> statement-breakpoint
CREATE TABLE "memory_settings" (
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"save" boolean DEFAULT true NOT NULL,
	"ask_first" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memory_settings_organization_id_user_id_pk" PRIMARY KEY("organization_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "memory" ADD CONSTRAINT "memory_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory" ADD CONSTRAINT "memory_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory" ADD CONSTRAINT "memory_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory_settings" ADD CONSTRAINT "memory_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory_settings" ADD CONSTRAINT "memory_settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "memory_person_idx" ON "memory" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "memory_team_idx" ON "memory" USING btree ("organization_id","scope","status");