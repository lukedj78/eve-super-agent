ALTER TABLE "code_run" ADD COLUMN "investigation_id" text;--> statement-breakpoint
ALTER TABLE "code_run" ADD CONSTRAINT "code_run_investigation_id_investigation_id_fk" FOREIGN KEY ("investigation_id") REFERENCES "public"."investigation"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "code_run_investigation_idx" ON "code_run" USING btree ("investigation_id");