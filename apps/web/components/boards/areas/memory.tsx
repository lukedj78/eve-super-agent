"use client"

import {
  PersonalMemorySkeleton,
  PersonalMemoryView,
} from "@/components/screens/memory/f1-personal-memory"
import {
  TeamMemorySkeleton,
  TeamMemoryView,
} from "@/components/screens/memory/f2-team-memory"
import { ImportMemoryDialog } from "@/components/screens/memory/f3-import-memory"
import {
  SkillsSkeleton,
  SkillsView,
} from "@/components/screens/memory/f4-skills"
import {
  SchedulesSkeleton,
  ScheduleDialog,
  SchedulesView,
} from "@/components/screens/memory/f5-schedules"
import {
  SourcesSkeleton,
  SourcesView,
} from "@/components/screens/memory/f6-sources"
import {
  DataCatalogueSkeleton,
  DataCatalogueView,
} from "@/components/screens/memory/f10-data-catalogue"
import {
  WorkstreamsSkeleton,
  WorkstreamsView,
} from "@/components/screens/memory/f11-workstreams"
import {
  LibrarySkeleton,
  LibraryView,
} from "@/components/screens/memory/f7-library"
import {
  BrandContextSkeleton,
  BrandContextView,
} from "@/components/screens/memory/f8-brand-context"
import {
  RepoMemorySkeleton,
  RepoMemoryView,
} from "@/components/screens/memory/f9-repo-memory"

import {
  REPO_NOTES,
  REPOS,
  BRAND_PROPOSAL,
  BRAND,
  ASSETS,
  WORKSTREAMS,
  FOUND_MEMORIES,
  IMPORT_TEXT,
  LOAD_ERROR,
  MEMORIES,
  MEMORY_SETTINGS,
  MEMORY_SUGGESTIONS,
  SCHEDULE_DRAFT,
  SCHEDULE_RUN,
  SCHEDULE_RUN_WAITING,
  SCHEDULES,
  SKILL_DETAIL,
  SOURCE_PROBLEM,
  SOURCES,
  SOURCES_BROKEN,
  CITATIONS,
  DATA_MODEL_DETAIL,
  DATA_MODELS,
  SKILLS,
  TEAM_MEMORIES,
} from "../fixtures/memory"
import type { BoardArea } from "../registry"

const noop = () => {}
const saved = async () => ({ ok: true as const })
const STATES = ["ready", "loading", "empty", "error"] as const

export const MEMORY: BoardArea = {
  key: "memory",
  label: "F · Memory and knowledge",
  entries: [
    {
      id: "F1",
      title: "Personal memory",
      area: "memory",
      route: "/settings/memory",
      nav: "memory",
      crumbs: ["Settings", "Memory"],
      states: [...STATES, "extra-edit", "extra-delete"],
      render: (state) =>
        state === "loading" ? (
          <PersonalMemorySkeleton />
        ) : (
          <PersonalMemoryView
            memories={state === "empty" ? [] : MEMORIES}
            settings={MEMORY_SETTINGS}
            editingId={state === "extra-edit" ? "m4" : undefined}
            deletingId={state === "extra-delete" ? "m3" : undefined}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "F2",
      title: "Team and channel memory",
      area: "memory",
      route: "/settings/team-memory",
      nav: "memory",
      crumbs: ["Settings", "Team memory"],
      states: [...STATES, "extra-delete", "extra-member"],
      render: (state) =>
        state === "loading" ? (
          <TeamMemorySkeleton />
        ) : (
          <TeamMemoryView
            memories={state === "empty" ? [] : TEAM_MEMORIES}
            suggestions={state === "empty" ? [] : MEMORY_SUGGESTIONS}
            readOnly={state === "extra-member"}
            deletingId={state === "extra-delete" ? "t2" : undefined}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      // A dialog over Personal memory: the page behind it, the dialog open. Loading is Eve reading the text.
      id: "F3",
      title: "Import memory",
      area: "memory",
      route: "/settings/memory/import",
      nav: "memory",
      crumbs: ["Settings", "Memory", "Import"],
      states: ["ready", "empty", "loading", "error", "extra-success"],
      render: (state) => (
        <>
          <PersonalMemoryView memories={MEMORIES} settings={MEMORY_SETTINGS} />
          <ImportMemoryDialog
            step={
              state === "empty"
                ? "paste"
                : state === "loading"
                  ? "reading"
                  : state === "extra-success"
                    ? "saved"
                    : "review"
            }
            text={state === "empty" ? "" : IMPORT_TEXT}
            found={
              state === "error" ? FOUND_MEMORIES.slice(0, 3) : FOUND_MEMORIES
            }
            unreadLines={state === "error" ? [4] : []}
            savedCount={2}
          />
        </>
      ),
    },
    {
      id: "F4",
      title: "Skills and runbooks",
      area: "memory",
      route: "/knowledge/skills",
      nav: "skills",
      crumbs: ["Knowledge", "Skills"],
      states: [...STATES, "extra-rollback", "extra-member"],
      render: (state) =>
        state === "loading" ? (
          <SkillsSkeleton />
        ) : (
          <SkillsView
            skills={state === "empty" ? [] : SKILLS}
            selected={state === "empty" ? undefined : SKILL_DETAIL}
            rollbackTo={state === "extra-rollback" ? 3 : undefined}
            readOnly={state === "extra-member"}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "F5",
      title: "Scheduled tasks",
      area: "memory",
      route: "/schedules",
      nav: "schedules",
      crumbs: ["Knowledge", "Schedules"],
      states: [...STATES, "extra-waiting", "extra-create"],
      render: (state) =>
        state === "loading" ? (
          <SchedulesSkeleton />
        ) : (
          <>
            <SchedulesView
              schedules={state === "empty" ? [] : SCHEDULES}
              run={
                state === "extra-waiting" ? SCHEDULE_RUN_WAITING : SCHEDULE_RUN
              }
              error={state === "error" ? LOAD_ERROR : undefined}
              onRunNow={noop}
              onRetry={noop}
            />
            <ScheduleDialog
              schedule={state === "extra-create" ? SCHEDULE_DRAFT : null}
              mode="new"
              onClose={noop}
              onSave={saved}
            />
          </>
        ),
    },
    {
      id: "F6",
      title: "Company sources and citations",
      area: "memory",
      route: "/knowledge/sources",
      nav: "documents",
      crumbs: ["Knowledge", "Sources"],
      states: [...STATES, "extra-source-error"],
      render: (state) =>
        state === "loading" ? (
          <SourcesSkeleton />
        ) : (
          <SourcesView
            sources={
              state === "empty"
                ? []
                : state === "extra-source-error"
                  ? SOURCES_BROKEN
                  : SOURCES
            }
            citations={CITATIONS}
            problem={
              state === "extra-source-error" ? SOURCE_PROBLEM : undefined
            }
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "F10",
      title: "Data catalogue",
      area: "memory",
      route: "/knowledge/data",
      nav: "documents",
      crumbs: ["Knowledge", "Data catalogue"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <DataCatalogueSkeleton />
        ) : (
          <DataCatalogueView
            models={state === "empty" ? [] : DATA_MODELS}
            selected={DATA_MODEL_DETAIL}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "F11",
      title: "Ongoing work",
      area: "memory",
      route: "/knowledge/work",
      nav: "memory",
      crumbs: ["Knowledge", "Ongoing work"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <WorkstreamsSkeleton />
        ) : (
          <WorkstreamsView
            workstreams={state === "empty" ? [] : WORKSTREAMS}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "F7",
      title: "Generated files and asset library",
      area: "memory",
      route: "/library",
      nav: "library",
      crumbs: ["Knowledge", "Library"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <LibrarySkeleton />
        ) : (
          <LibraryView
            assets={state === "empty" ? [] : ASSETS}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "F8",
      title: "Brand context",
      area: "memory",
      route: "/knowledge/brand",
      nav: "documents",
      crumbs: ["Knowledge", "Brand context"],
      states: [...STATES, "extra-approval"],
      render: (state) =>
        state === "loading" ? (
          <BrandContextSkeleton />
        ) : (
          <BrandContextView
            brand={state === "empty" ? undefined : BRAND}
            proposal={state === "extra-approval" ? BRAND_PROPOSAL : undefined}
            onWrite={noop}
            onDraft={noop}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      // Empty: the chosen repository has not been onboarded, so the factory knows nothing about it yet.
      id: "F9",
      title: "Repository memory",
      area: "memory",
      route: "/knowledge/repo",
      nav: "factory",
      crumbs: ["Work", "Factory", "Repository memory"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <RepoMemorySkeleton />
        ) : (
          <RepoMemoryView
            repos={REPOS}
            repoId={state === "empty" ? "docs" : "web"}
            notes={state === "empty" ? [] : REPO_NOTES}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
  ],
}
