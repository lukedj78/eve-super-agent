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
  ],
}
