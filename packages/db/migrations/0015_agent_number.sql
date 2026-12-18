CREATE TABLE "agent_number" (
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"number" text,
	"texts" boolean DEFAULT true NOT NULL,
	"calls" boolean DEFAULT false NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"assigned_at" timestamp with time zone,
	CONSTRAINT "agent_number_organization_id_user_id_pk" PRIMARY KEY("organization_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "agent_number" ADD CONSTRAINT "agent_number_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_number" ADD CONSTRAINT "agent_number_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agent_number_number_idx" ON "agent_number" USING btree ("number");