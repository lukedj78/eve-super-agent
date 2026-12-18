"use client"

import {
  DocumentsSkeleton,
  DocumentsView,
} from "@/components/screens/knowledge/n1-documents"
import {
  DocumentSkeleton,
  DocumentView,
} from "@/components/screens/knowledge/n3-document"
import {
  IndexingSkeleton,
  IndexingView,
} from "@/components/screens/knowledge/n5-indexing"
import { AskSkeleton, AskView } from "@/components/screens/knowledge/n6-ask"
import {
  WikiIndexSkeleton,
  WikiIndexView,
} from "@/components/screens/knowledge/n7-wiki"
import {
  WikiEditorSkeleton,
  WikiEditorView,
} from "@/components/screens/knowledge/n8-editor"
import {
  GraphSkeleton,
  GraphView,
} from "@/components/screens/knowledge/n10-graph"
import {
  WikiPageSkeleton,
  WikiPageView,
} from "@/components/screens/knowledge/n11-page"
import {
  KnowledgeSettingsSkeleton,
  KnowledgeSettingsView,
} from "@/components/screens/knowledge/n9-settings"

import {
  ACCESS,
  DOCUMENT_PAGES,
  DOCUMENT_TAGS,
  DOCUMENT_TEXT,
  DOCUMENTS,
  FOLDERS,
  LOAD_ERROR,
  PASSAGES,
  QUESTION,
  SETTINGS,
  VERSIONS,
  WIKI_EDIT,
  WIKI_GRAPH,
  WIKI_LOCAL_GRAPH,
  WIKI_NEW_PAGES,
  WIKI_PAGE,
  WIKI_PAGES,
} from "../fixtures/knowledge"
import type { BoardArea } from "../registry"

const noop = () => {}
const STATES = ["ready", "loading", "empty", "error"] as const
const EMBEDDINGS = {
  mode: "openai-compatible",
  model: "text-embedding-3-small",
} as const

export const KNOWLEDGE: BoardArea = {
  key: "knowledge",
  label: "N · Knowledge",
  entries: [
    {
      id: "N1",
      title: "Documents",
      area: "knowledge",
      route: "/knowledge/documents",
      nav: "documents",
      crumbs: ["Knowledge", "Documents"],
      states: [...STATES, "extra-no-match"],
      render: (state) =>
        state === "loading" ? (
          <DocumentsSkeleton />
        ) : state === "extra-no-match" ? (
          // Filters that match nothing: the list gives way to an empty state with Clear filters; folders stay.
          <DocumentsView
            folders={FOLDERS}
            documents={[]}
            tags={DOCUMENT_TAGS}
            total={DOCUMENTS.length}
            filter={{ q: "invoice", state: "failed" }}
            manager
          />
        ) : (
          <DocumentsView
            folders={state === "empty" ? [] : FOLDERS}
            documents={state === "empty" ? [] : DOCUMENTS}
            tags={DOCUMENT_TAGS}
            manager
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "N2",
      title: "Upload",
      area: "knowledge",
      route: "/knowledge/documents",
      nav: "documents",
      crumbs: ["Knowledge", "Documents"],
      states: ["ready"],
      render: () => (
        <DocumentsView
          folders={FOLDERS}
          documents={DOCUMENTS}
          tags={DOCUMENT_TAGS}
          filter={{ folder: "f1" }}
          manager
          upload
        />
      ),
    },
    {
      id: "N3",
      title: "Document",
      area: "knowledge",
      route: "/knowledge/documents/[id]",
      nav: "documents",
      crumbs: ["Knowledge", "Documents", "Refund policy v4"],
      states: ["ready", "loading", "error", "extra-failed"],
      render: (state) =>
        state === "loading" ? (
          <DocumentSkeleton />
        ) : (
          <DocumentView
            document={
              state === "error"
                ? null
                : state === "extra-failed"
                  ? DOCUMENTS[3]!
                  : DOCUMENTS[0]!
            }
            content={state === "extra-failed" ? "" : DOCUMENT_TEXT}
            versions={state === "extra-failed" ? [VERSIONS[0]!] : VERSIONS}
            pages={state === "extra-failed" ? [] : DOCUMENT_PAGES}
            manager
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "N4",
      title: "Who can see",
      area: "knowledge",
      route: "/knowledge/documents",
      nav: "documents",
      crumbs: ["Knowledge", "Documents"],
      states: ["ready"],
      render: () => (
        <DocumentsView
          folders={FOLDERS}
          documents={DOCUMENTS}
          tags={DOCUMENT_TAGS}
          manager
          access={{
            subject: { kind: "folder", id: "f3", name: "Sales" },
            view: ACCESS,
          }}
        />
      ),
    },
    {
      id: "N5",
      title: "Indexing",
      area: "knowledge",
      route: "/knowledge/indexing",
      nav: "documents",
      crumbs: ["Knowledge", "Documents", "Indexing"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <IndexingSkeleton />
        ) : (
          <IndexingView
            documents={state === "empty" ? [] : DOCUMENTS}
            embeddings={EMBEDDINGS}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "N6",
      title: "Ask",
      area: "knowledge",
      route: "/knowledge/ask",
      nav: "documents",
      crumbs: ["Knowledge", "Documents", "Ask"],
      states: [...STATES, "extra-start"],
      render: (state) =>
        state === "loading" ? (
          <AskSkeleton />
        ) : (
          <AskView
            question={state === "extra-start" ? "" : QUESTION}
            passages={state === "empty" ? [] : PASSAGES}
            embeddings={EMBEDDINGS}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "N7",
      title: "Wiki",
      area: "knowledge",
      route: "/knowledge/wiki",
      nav: "wiki",
      crumbs: ["Knowledge", "Wiki"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <WikiIndexSkeleton />
        ) : (
          <WikiIndexView
            pages={state === "empty" || state === "error" ? [] : WIKI_PAGES}
            proposals={state === "ready" ? WIKI_NEW_PAGES : []}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "N8",
      title: "Page editor",
      area: "knowledge",
      route: "/knowledge/wiki/refunds/edit",
      nav: "wiki",
      crumbs: ["Knowledge", "Wiki", "Refunds", "Edit"],
      states: ["ready", "loading", "error", "extra-new", "extra-proposal"],
      render: (state) =>
        state === "loading" ? (
          <WikiEditorSkeleton />
        ) : state === "extra-new" ? (
          // A new page while [[ is typed: the pages it can link to, the first one picked by Tab or Enter.
          <WikiEditorView page={null} completions={WIKI_PAGES.slice(0, 4)} />
        ) : (
          <WikiEditorView
            page={
              state === "error"
                ? null
                : {
                    id: WIKI_PAGE.id,
                    slug: WIKI_PAGE.slug,
                    title: WIKI_PAGE.title,
                    body: WIKI_PAGE.body,
                    tags: WIKI_PAGE.tags,
                  }
            }
            proposals={state === "extra-proposal" ? [WIKI_EDIT] : []}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "N9",
      title: "Knowledge settings",
      area: "knowledge",
      route: "/knowledge/settings",
      nav: "documents",
      crumbs: ["Knowledge", "Documents", "Knowledge settings"],
      states: ["ready", "loading", "error"],
      render: (state) =>
        state === "loading" ? (
          <KnowledgeSettingsSkeleton />
        ) : (
          <KnowledgeSettingsView
            settings={state === "error" ? null : SETTINGS}
            uploads={92}
            embeddings={EMBEDDINGS}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "N10",
      title: "Graph",
      area: "knowledge",
      route: "/knowledge/wiki/graph",
      nav: "wiki",
      crumbs: ["Knowledge", "Wiki", "Graph"],
      states: [...STATES, "extra-focus", "extra-selected", "extra-search"],
      render: (state) =>
        state === "loading" ? (
          <GraphSkeleton />
        ) : (
          <GraphView
            graph={
              state === "empty" || state === "error"
                ? { nodes: [], edges: [] }
                : WIKI_GRAPH
            }
            focus={state === "extra-focus" ? "p2" : null}
            selected={state === "extra-selected" ? "p4" : undefined}
            query={state === "extra-search" ? "ship" : undefined}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "N11",
      title: "Wiki page",
      area: "knowledge",
      route: "/knowledge/wiki/refunds",
      nav: "wiki",
      crumbs: ["Knowledge", "Wiki", "Refunds"],
      states: ["ready", "loading", "error", "extra-draft"],
      render: (state) =>
        state === "loading" ? (
          <WikiPageSkeleton />
        ) : state === "extra-draft" ? (
          // A draft no one has linked yet: Publish beside Edit, empty rails say so.
          <WikiPageView
            page={{
              ...WIKI_PAGE,
              id: "p6",
              slug: "onboarding-checklist",
              title: "Onboarding checklist",
              status: "draft",
              tags: [],
              stale: false,
              pending: 0,
              body: "Read [[Customer care]] and [[Pricing]] in the first week.",
              links: [
                { title: "Customer care", slug: "customer-care" },
                { title: "Pricing", slug: "pricing" },
              ],
              backlinks: [],
              mentions: [],
              sources: [],
              versions: [
                {
                  version: 1,
                  byline: "Today, 08:02, Maya Rossi",
                  byAgent: false,
                },
              ],
              proposals: [],
            }}
            manager
          />
        ) : (
          <WikiPageView
            page={state === "error" ? null : WIKI_PAGE}
            graph={WIKI_LOCAL_GRAPH}
            manager
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
  ],
}
