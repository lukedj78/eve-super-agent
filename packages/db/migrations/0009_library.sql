CREATE TABLE "library_asset" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"owner_id" text,
	"scope" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"by_agent" boolean DEFAULT false NOT NULL,
	"chat_id" text,
	"chat_title" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "library_asset_scope_check" CHECK ("library_asset"."scope" in ('personal', 'workspace')),
	CONSTRAINT "library_asset_kind_check" CHECK ("library_asset"."kind" in ('image', 'document', 'data', 'video'))
);
--> statement-breakpoint
CREATE TABLE "library_blob" (
	"asset_id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"bytes" "bytea" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "library_asset" ADD CONSTRAINT "library_asset_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_asset" ADD CONSTRAINT "library_asset_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_blob" ADD CONSTRAINT "library_blob_asset_id_library_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."library_asset"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_blob" ADD CONSTRAINT "library_blob_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "library_asset_org_idx" ON "library_asset" USING btree ("organization_id","created_at");