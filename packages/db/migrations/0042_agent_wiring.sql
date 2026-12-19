ALTER TABLE "knowledge_document" ADD COLUMN "source_id" text;--> statement-breakpoint
ALTER TABLE "webhook_delivery" ADD COLUMN "started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "webhook_delivery" ADD COLUMN "session_id" text;--> statement-breakpoint
ALTER TABLE "webhook_delivery" ADD COLUMN "reply" text;--> statement-breakpoint
ALTER TABLE "webhook_delivery" ADD COLUMN "finished_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "knowledge_document" ADD CONSTRAINT "knowledge_document_source_id_knowledge_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."knowledge_source"("id") ON DELETE cascade ON UPDATE no action;