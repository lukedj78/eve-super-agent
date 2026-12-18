CREATE TABLE "eval_result" (
	"id" text PRIMARY KEY NOT NULL,
	"run_id" text NOT NULL,
	"eval_id" text NOT NULL,
	"module" text NOT NULL,
	"attempt" integer DEFAULT 1 NOT NULL,
	"verdict" text NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eval_run" (
	"id" text PRIMARY KEY NOT NULL,
	"target" text NOT NULL,
	"total" integer NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "eval_result" ADD CONSTRAINT "eval_result_run_id_eval_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."eval_run"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "eval_result_run_idx" ON "eval_result" USING btree ("run_id");