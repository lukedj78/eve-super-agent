CREATE TABLE "agent_context" (
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"agent_name" text DEFAULT '' NOT NULL,
	"your_name" text DEFAULT '' NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"birthday" text DEFAULT '' NOT NULL,
	"use_address" boolean DEFAULT false NOT NULL,
	"use_birthday" boolean DEFAULT false NOT NULL,
	"learn" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_context_organization_id_user_id_pk" PRIMARY KEY("organization_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "agent_context" ADD CONSTRAINT "agent_context_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_context" ADD CONSTRAINT "agent_context_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;