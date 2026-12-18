CREATE TABLE "integration" (
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"service" text NOT NULL,
	"account" text DEFAULT '' NOT NULL,
	"sealed" jsonb NOT NULL,
	"status" text DEFAULT 'connected' NOT NULL,
	"checked_at" timestamp with time zone,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integration_organization_id_user_id_service_pk" PRIMARY KEY("organization_id","user_id","service"),
	CONSTRAINT "integration_status_check" CHECK ("integration"."status" in ('connected', 'attention'))
);
--> statement-breakpoint
ALTER TABLE "integration" ADD CONSTRAINT "integration_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integration" ADD CONSTRAINT "integration_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;