CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE "knowledge_chunk" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"document_id" text NOT NULL,
	"version" integer NOT NULL,
	"ordinal" integer NOT NULL,
	"content" text NOT NULL,
	"embedding" vector(1024),
	"embedding_model" text,
	"search" "tsvector" GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED
);
--> statement-breakpoint
CREATE TABLE "knowledge_document" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"folder_id" text,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"source_url" text,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"visibility" text DEFAULT 'workspace' NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"failure" text,
	"current_version" integer DEFAULT 1 NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"indexed_at" timestamp with time zone,
	CONSTRAINT "knowledge_document_kind_check" CHECK ("knowledge_document"."kind" in ('file', 'link', 'text')),
	CONSTRAINT "knowledge_document_visibility_check" CHECK ("knowledge_document"."visibility" in ('workspace', 'restricted')),
	CONSTRAINT "knowledge_document_status_check" CHECK ("knowledge_document"."status" in ('queued', 'indexing', 'ready', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "knowledge_document_version" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"document_id" text NOT NULL,
	"version" integer NOT NULL,
	"file_name" text,
	"mime_type" text,
	"byte_size" integer NOT NULL,
	"content" text NOT NULL,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "knowledge_folder" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"visibility" text DEFAULT 'workspace' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_folder_visibility_check" CHECK ("knowledge_folder"."visibility" in ('workspace', 'restricted'))
);
--> statement-breakpoint
CREATE TABLE "knowledge_grant" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"folder_id" text,
	"document_id" text,
	"page_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_grant_target_check" CHECK (num_nonnulls("knowledge_grant"."folder_id", "knowledge_grant"."document_id", "knowledge_grant"."page_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "knowledge_settings" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"chunk_size" integer DEFAULT 1200 NOT NULL,
	"chunk_overlap" integer DEFAULT 150 NOT NULL,
	"keep_versions" integer DEFAULT 20 NOT NULL,
	"sources" text[] DEFAULT '{}'::text[] NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wiki_link" (
	"organization_id" text NOT NULL,
	"from_page_id" text NOT NULL,
	"target" text NOT NULL,
	"to_page_id" text,
	"context" text NOT NULL,
	CONSTRAINT "wiki_link_from_page_id_target_pk" PRIMARY KEY("from_page_id","target")
);
--> statement-breakpoint
CREATE TABLE "wiki_page" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"visibility" text DEFAULT 'workspace' NOT NULL,
	"current_version" integer DEFAULT 1 NOT NULL,
	"created_by" text,
	"created_by_agent" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wiki_page_status_check" CHECK ("wiki_page"."status" in ('draft', 'published')),
	CONSTRAINT "wiki_page_visibility_check" CHECK ("wiki_page"."visibility" in ('workspace', 'restricted'))
);
--> statement-breakpoint
CREATE TABLE "wiki_page_source" (
	"organization_id" text NOT NULL,
	"page_id" text NOT NULL,
	"document_id" text NOT NULL,
	"document_version" integer NOT NULL,
	CONSTRAINT "wiki_page_source_page_id_document_id_pk" PRIMARY KEY("page_id","document_id")
);
--> statement-breakpoint
CREATE TABLE "wiki_page_version" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"page_id" text NOT NULL,
	"version" integer NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"note" text,
	"author_id" text,
	"by_agent" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wiki_proposal" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"kind" text NOT NULL,
	"page_id" text,
	"title" text NOT NULL,
	"body" text,
	"phrase" text,
	"reason" text,
	"base_version" integer,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wiki_proposal_kind_check" CHECK ("wiki_proposal"."kind" in ('edit', 'new_page', 'link')),
	CONSTRAINT "wiki_proposal_status_check" CHECK ("wiki_proposal"."status" in ('pending', 'approved', 'rejected'))
);
--> statement-breakpoint
ALTER TABLE "knowledge_chunk" ADD CONSTRAINT "knowledge_chunk_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_chunk" ADD CONSTRAINT "knowledge_chunk_document_id_knowledge_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."knowledge_document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_document" ADD CONSTRAINT "knowledge_document_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_document" ADD CONSTRAINT "knowledge_document_folder_id_knowledge_folder_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."knowledge_folder"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_document" ADD CONSTRAINT "knowledge_document_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_document_version" ADD CONSTRAINT "knowledge_document_version_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_document_version" ADD CONSTRAINT "knowledge_document_version_document_id_knowledge_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."knowledge_document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_document_version" ADD CONSTRAINT "knowledge_document_version_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_folder" ADD CONSTRAINT "knowledge_folder_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_folder" ADD CONSTRAINT "knowledge_folder_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_grant" ADD CONSTRAINT "knowledge_grant_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_grant" ADD CONSTRAINT "knowledge_grant_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_grant" ADD CONSTRAINT "knowledge_grant_folder_id_knowledge_folder_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."knowledge_folder"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_grant" ADD CONSTRAINT "knowledge_grant_document_id_knowledge_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."knowledge_document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_grant" ADD CONSTRAINT "knowledge_grant_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_settings" ADD CONSTRAINT "knowledge_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_settings" ADD CONSTRAINT "knowledge_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_link" ADD CONSTRAINT "wiki_link_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_link" ADD CONSTRAINT "wiki_link_from_page_id_wiki_page_id_fk" FOREIGN KEY ("from_page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_link" ADD CONSTRAINT "wiki_link_to_page_id_wiki_page_id_fk" FOREIGN KEY ("to_page_id") REFERENCES "public"."wiki_page"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_page" ADD CONSTRAINT "wiki_page_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_page" ADD CONSTRAINT "wiki_page_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_page_source" ADD CONSTRAINT "wiki_page_source_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_page_source" ADD CONSTRAINT "wiki_page_source_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_page_source" ADD CONSTRAINT "wiki_page_source_document_id_knowledge_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."knowledge_document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_page_version" ADD CONSTRAINT "wiki_page_version_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_page_version" ADD CONSTRAINT "wiki_page_version_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_page_version" ADD CONSTRAINT "wiki_page_version_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_proposal" ADD CONSTRAINT "wiki_proposal_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_proposal" ADD CONSTRAINT "wiki_proposal_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_proposal" ADD CONSTRAINT "wiki_proposal_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "knowledge_chunk_document_idx" ON "knowledge_chunk" USING btree ("organization_id","document_id");--> statement-breakpoint
CREATE INDEX "knowledge_chunk_search_idx" ON "knowledge_chunk" USING gin ("search");--> statement-breakpoint
CREATE INDEX "knowledge_chunk_embedding_idx" ON "knowledge_chunk" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "knowledge_document_org_idx" ON "knowledge_document" USING btree ("organization_id","folder_id","updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_document_version_idx" ON "knowledge_document_version" USING btree ("document_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_folder_name_idx" ON "knowledge_folder" USING btree ("organization_id",lower("name"));--> statement-breakpoint
CREATE INDEX "knowledge_grant_user_idx" ON "knowledge_grant" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "wiki_link_to_idx" ON "wiki_link" USING btree ("organization_id","to_page_id");--> statement-breakpoint
CREATE UNIQUE INDEX "wiki_page_slug_idx" ON "wiki_page" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "wiki_page_title_idx" ON "wiki_page" USING btree ("organization_id",lower("title"));--> statement-breakpoint
CREATE UNIQUE INDEX "wiki_page_version_idx" ON "wiki_page_version" USING btree ("page_id","version");--> statement-breakpoint
CREATE INDEX "wiki_proposal_page_idx" ON "wiki_proposal" USING btree ("organization_id","status","page_id");