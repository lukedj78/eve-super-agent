"use client"

import { TasksSkeleton, TasksView } from "@/components/screens/work/e1-tasks"
import {
  ApiDocsSkeleton,
  ApiDocsView,
} from "@/components/screens/work/e2-api-docs"
import { FilesSkeleton, FilesView } from "@/components/screens/work/e3-files"
import {
  WatchesSkeleton,
  WatchesView,
} from "@/components/screens/work/e10-watches"
import {
  ServiceStatusSkeleton,
  ServiceStatusView,
} from "@/components/screens/work/e12-service-status"
import {
  RunDetailSkeleton,
  RunDetailView,
  RunsSkeleton,
  RunsView,
} from "@/components/screens/work/e13-runs"
import {
  FactorySkeleton,
  FactoryView,
} from "@/components/screens/work/e15-factory"
import { BoardSkeleton, BoardView } from "@/components/screens/work/e16-board"

import {
  API_BASE,
  API_ENDPOINTS,
  BOARD_MESSAGES,
  BOARD_THREADS,
  DRIVE_FILES,
  DRIVE_FILES_SAVING,
  DRIVE_SNAPSHOT,
  FACTORY_COUNTS,
  FACTORY_PRS,
  FACTORY_REPOS,
  FACTORY_REPOS_ONBOARDING,
  FACTORY_WEEK,
  LOAD_ERROR,
  RUN_EVENTS,
  RUN_STATS,
  RUNS,
  SERVICE_CHECKS,
  SERVICE_STATUS,
  STATS_RESULT,
  STATS_VALUES,
  TASKS,
  WATCH_ALERTS,
  WATCHES,
} from "../fixtures/work"
import type { BoardArea } from "../registry"

const noop = () => {}
const STATES = ["ready", "loading", "empty", "error"] as const

export const WORK: BoardArea = {
  key: "work",
  label: "E · Work surfaces",
  entries: [
    {
      id: "E1",
      title: "Tasks",
      area: "work",
      route: "/tasks",
      nav: "tasks",
      crumbs: ["Work", "Tasks"],
      states: [...STATES, "extra-none-open"],
      render: (state) =>
        state === "loading" ? (
          <TasksSkeleton />
        ) : state === "extra-none-open" ? (
          // Every task is done: the Open filter shows its own empty state, the list and the add line stay.
          <TasksView tasks={[]} total={TASKS.length} filter="open" />
        ) : (
          <TasksView
            tasks={state === "empty" ? [] : TASKS}
            filter="all"
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E2",
      title: "API docs",
      area: "work",
      route: "/api-docs",
      nav: "tasks",
      crumbs: ["Work", "API docs"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <ApiDocsSkeleton />
        ) : (
          <ApiDocsView
            endpoints={state === "empty" ? [] : API_ENDPOINTS}
            selectedId="create"
            baseUrl={API_BASE}
            workspace="Acme Studio"
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E12",
      title: "Service status",
      area: "work",
      route: "/backend",
      nav: "tasks",
      crumbs: ["Work", "Service status"],
      states: [...STATES, "extra-waking", "extra-try-failed"],
      render: (state) =>
        state === "loading" ? (
          <ServiceStatusSkeleton />
        ) : (
          <ServiceStatusView
            status={state === "empty" ? undefined : SERVICE_STATUS}
            checks={SERVICE_CHECKS}
            values={STATS_VALUES}
            result={state === "ready" ? STATS_RESULT : undefined}
            waking={state === "extra-waking"}
            tryFailed={state === "extra-try-failed"}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E3",
      title: "Files",
      area: "work",
      route: "/files",
      nav: "files",
      crumbs: ["Work", "Files"],
      states: [...STATES, "extra-busy", "extra-save-failed"],
      render: (state) =>
        state === "loading" ? (
          <FilesSkeleton />
        ) : (
          <FilesView
            files={
              state === "empty"
                ? []
                : state === "extra-busy"
                  ? DRIVE_FILES_SAVING
                  : DRIVE_FILES
            }
            snapshot={DRIVE_SNAPSHOT}
            save={
              state === "extra-busy"
                ? { state: "busy", attempt: 2, of: 3, retryIn: 5 }
                : state === "extra-save-failed"
                  ? { state: "failed" }
                  : { state: "idle" }
            }
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E13",
      title: "Agent runs",
      area: "work",
      route: "/runs",
      nav: "runs",
      crumbs: ["Work", "Runs"],
      states: [...STATES, "extra-detail", "extra-detail-loading"],
      render: (state) =>
        state === "loading" ? (
          <RunsSkeleton />
        ) : state === "extra-detail-loading" ? (
          <RunDetailSkeleton />
        ) : state === "extra-detail" ? (
          <RunDetailView run={RUNS[0]!} events={RUN_EVENTS} onBack={noop} />
        ) : (
          <RunsView
            runs={state === "empty" ? [] : RUNS}
            stats={RUN_STATS}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E10",
      title: "Watches",
      area: "work",
      route: "/watches",
      nav: "watches",
      crumbs: ["Work", "Watches"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <WatchesSkeleton />
        ) : (
          <WatchesView
            watches={state === "empty" ? [] : WATCHES}
            alerts={WATCH_ALERTS}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E15",
      title: "Factory",
      area: "work",
      route: "/factory",
      nav: "factory",
      crumbs: ["Work", "Factory"],
      states: [...STATES, "extra-onboarding"],
      render: (state) =>
        state === "loading" ? (
          <FactorySkeleton />
        ) : (
          <FactoryView
            week={FACTORY_WEEK}
            pullRequests={FACTORY_PRS}
            counts={FACTORY_COUNTS}
            repos={
              state === "empty"
                ? []
                : state === "extra-onboarding"
                  ? FACTORY_REPOS_ONBOARDING
                  : FACTORY_REPOS
            }
            onboarding={
              state === "extra-onboarding" ? "acme/billing" : undefined
            }
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E16",
      title: "Board",
      area: "work",
      route: "/board",
      nav: "board",
      crumbs: ["Work", "Board"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <BoardSkeleton />
        ) : (
          <BoardView
            threads={state === "empty" ? [] : BOARD_THREADS}
            selectedId="b1"
            messages={BOARD_MESSAGES}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
  ],
}
