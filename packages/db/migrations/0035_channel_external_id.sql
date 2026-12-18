ALTER TABLE "workspace_channel" ADD COLUMN "external_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_channel_external_idx" ON "workspace_channel" USING btree ("kind","external_id");