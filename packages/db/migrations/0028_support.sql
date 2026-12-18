CREATE TABLE "support_case" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"topic" text NOT NULL,
	"channel" text NOT NULL,
	"order_number" text,
	"status" text DEFAULT 'eve' NOT NULL,
	"escalation" text,
	"takeover_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"escalated_at" timestamp with time zone,
	"resolved_at" timestamp with time zone,
	"resolved_by" text
);
--> statement-breakpoint
CREATE TABLE "support_message" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"case_id" text NOT NULL,
	"from" text NOT NULL,
	"author" text NOT NULL,
	"user_id" text,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_order" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"number" text NOT NULL,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"items" text NOT NULL,
	"total_cents" integer NOT NULL,
	"status" text NOT NULL,
	"placed_at" timestamp with time zone NOT NULL,
	"shipped_at" timestamp with time zone,
	"delivered_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "support_settings" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"refund_days" integer DEFAULT 30 NOT NULL,
	"refund_limit_cents" integer DEFAULT 10000 NOT NULL,
	"currency" text DEFAULT '€' NOT NULL,
	"cancel_before_shipping" boolean DEFAULT true NOT NULL,
	"returns" boolean DEFAULT true NOT NULL,
	"address_after_shipping" boolean DEFAULT false NOT NULL,
	"over_limit" text DEFAULT 'escalate' NOT NULL,
	"channels" jsonb DEFAULT '{"web":true,"email":true,"sms":false,"updates":false}'::jsonb NOT NULL,
	"ticket_system" text DEFAULT 'built-in' NOT NULL,
	"ticket_target" text DEFAULT '' NOT NULL,
	"ticket_test" text,
	"ticket_tested_at" timestamp with time zone,
	"ticket_tested_for" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "support_case" ADD CONSTRAINT "support_case_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_case" ADD CONSTRAINT "support_case_takeover_by_user_id_fk" FOREIGN KEY ("takeover_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_case" ADD CONSTRAINT "support_case_resolved_by_user_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_message" ADD CONSTRAINT "support_message_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_message" ADD CONSTRAINT "support_message_case_id_support_case_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."support_case"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_message" ADD CONSTRAINT "support_message_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_order" ADD CONSTRAINT "support_order_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_settings" ADD CONSTRAINT "support_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "support_case_queue" ON "support_case" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "support_case_customer" ON "support_case" USING btree ("organization_id","customer_email");--> statement-breakpoint
CREATE INDEX "support_message_case" ON "support_message" USING btree ("case_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "support_order_number" ON "support_order" USING btree ("organization_id","number");--> statement-breakpoint
CREATE INDEX "support_order_customer" ON "support_order" USING btree ("organization_id","customer_email");