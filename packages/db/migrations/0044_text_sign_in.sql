CREATE TABLE "text_sign_in" (
	"id" text PRIMARY KEY NOT NULL,
	"code_hash" text NOT NULL,
	"secret_hash" text NOT NULL,
	"user_id" text,
	"approved_at" timestamp with time zone,
	"used_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_number" ADD COLUMN "sign_in_misses" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_number" ADD COLUMN "sign_in_misses_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "text_sign_in" ADD CONSTRAINT "text_sign_in_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "text_sign_in_code_idx" ON "text_sign_in" USING btree ("code_hash");