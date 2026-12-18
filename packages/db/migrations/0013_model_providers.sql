CREATE TABLE "provider_key" (
	"organization_id" text NOT NULL,
	"provider" text NOT NULL,
	"sealed" jsonb NOT NULL,
	"status" text DEFAULT 'unchecked' NOT NULL,
	"checked_at" timestamp with time zone,
	"saved_by_id" text,
	"saved_by_name" text DEFAULT '' NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_key_organization_id_provider_pk" PRIMARY KEY("organization_id","provider"),
	CONSTRAINT "provider_key_status_check" CHECK ("provider_key"."status" in ('working', 'rejected', 'unchecked'))
);
--> statement-breakpoint
ALTER TABLE "tenant_settings" ADD COLUMN "model_routing" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "provider_key" ADD CONSTRAINT "provider_key_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_key" ADD CONSTRAINT "provider_key_saved_by_id_user_id_fk" FOREIGN KEY ("saved_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;