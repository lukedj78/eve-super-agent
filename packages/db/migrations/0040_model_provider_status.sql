CREATE TABLE "model_provider_status" (
	"id" text PRIMARY KEY DEFAULT 'deployment' NOT NULL,
	"provider" text,
	"skipped" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
