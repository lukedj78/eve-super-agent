CREATE TABLE "api_request_day" (
	"organization_id" text NOT NULL,
	"day" date NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "api_request_day_organization_id_day_pk" PRIMARY KEY("organization_id","day")
);
--> statement-breakpoint
CREATE TABLE "service_check" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"latency_ms" integer,
	"result" text NOT NULL,
	CONSTRAINT "service_check_result_check" CHECK ("service_check"."result" in ('ok', 'slow', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "api_request_day" ADD CONSTRAINT "api_request_day_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_check" ADD CONSTRAINT "service_check_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "service_check_org_at_idx" ON "service_check" USING btree ("organization_id","at");