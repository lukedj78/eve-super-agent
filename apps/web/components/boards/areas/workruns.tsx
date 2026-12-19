"use client"

import {
  CodeRunSkeleton,
  CodeRunView,
} from "@/components/screens/workruns/e4-code-run"
import {
  FactoryRunSkeleton,
  FactoryRunView,
} from "@/components/screens/workruns/e5-factory-run"
import {
  InvestigationSkeleton,
  InvestigationView,
} from "@/components/screens/workruns/e6-investigation"
import { AnalystAnswerView } from "@/components/screens/workruns/e7-analyst-answer"
import {
  ContentDraftSkeleton,
  ContentDraftView,
} from "@/components/screens/workruns/e8-content-draft"
import { PublicationApprovalView } from "@/components/screens/workruns/e9-publication-approval"
import { PurchaseApprovalView } from "@/components/screens/workruns/e11-purchase-approval"

import {
  ANALYST_ANSWER,
  CODE_RUN,
  CODE_RUN_EMPTY,
  CODE_RUN_FAILED,
  CODE_RUN_FROM_INVESTIGATION,
  CONTENT_DRAFT,
  CONTENT_DRAFT_READY,
  FACTORY_RUN,
  FACTORY_RUN_ASKING,
  FACTORY_RUN_FAILED,
  INVESTIGATION,
  INVESTIGATION_FIXED,
  INVESTIGATION_PARTIAL,
  INVESTIGATION_RUNNING,
  PUBLICATION,
  PUBLICATION_STOPPED,
  PURCHASE,
  RUN_LOAD_ERROR,
} from "../fixtures/workruns"
import type { BoardArea } from "../registry"

const noop = () => {}

export const WORKRUNS: BoardArea = {
  key: "workruns",
  label: "E · Work surfaces: agent runs and approvals",
  entries: [
    {
      id: "E4",
      title: "Code run",
      area: "workruns",
      route: "/code/[id]",
      nav: "runs",
      crumbs: ["Work", "Runs", "Fix price rounding"],
      states: [
        "ready",
        "loading",
        "empty",
        "error",
        "extra-failed",
        "extra-from-investigation",
      ],
      render: (state) =>
        state === "loading" ? (
          <CodeRunSkeleton />
        ) : (
          <CodeRunView
            run={
              state === "empty"
                ? CODE_RUN_EMPTY
                : state === "extra-failed"
                  ? CODE_RUN_FAILED
                  : state === "extra-from-investigation"
                    ? CODE_RUN_FROM_INVESTIGATION
                    : CODE_RUN
            }
            investigationHref={
              state === "extra-from-investigation"
                ? "/investigate/c4"
                : undefined
            }
            error={state === "error" ? RUN_LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E5",
      title: "Factory run",
      area: "workruns",
      route: "/factory/[id]",
      nav: "factory",
      crumbs: ["Work", "Factory", "Run 2041"],
      states: [
        "ready",
        "loading",
        "error",
        "extra-clarification",
        "extra-failed",
      ],
      render: (state) =>
        state === "loading" ? (
          <FactoryRunSkeleton />
        ) : (
          <FactoryRunView
            run={
              state === "extra-clarification"
                ? FACTORY_RUN_ASKING
                : state === "extra-failed"
                  ? FACTORY_RUN_FAILED
                  : FACTORY_RUN
            }
            error={state === "error" ? RUN_LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E6",
      title: "Investigation",
      area: "workruns",
      route: "/investigate/[id]",
      nav: "chat",
      crumbs: ["Chat", "Investigation"],
      states: [
        "ready",
        "loading",
        "error",
        "extra-running",
        "extra-partial",
        "extra-fixed",
      ],
      render: (state) =>
        state === "loading" ? (
          <InvestigationSkeleton />
        ) : (
          <InvestigationView
            investigation={
              state === "extra-running"
                ? INVESTIGATION_RUNNING
                : state === "extra-partial"
                  ? INVESTIGATION_PARTIAL
                  : state === "extra-fixed"
                    ? INVESTIGATION_FIXED
                    : INVESTIGATION
            }
            error={state === "error" ? RUN_LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E7",
      panel: true,
      title: "Analyst answer",
      area: "workruns",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Revenue by month"],
      states: ["ready", "loading", "error", "extra-approval"],
      render: (state) => (
        <AnalystAnswerView
          answer={ANALYST_ANSWER}
          state={
            state === "loading"
              ? "loading"
              : state === "error"
                ? "failed"
                : state === "extra-approval"
                  ? "approval"
                  : "answered"
          }
          onRetry={noop}
        />
      ),
    },
    {
      id: "E8",
      title: "Content draft",
      area: "workruns",
      route: "/content/[id]",
      nav: "library",
      crumbs: ["Knowledge", "Library", "Introducing Acme Studio 2.0"],
      states: [
        "ready",
        "loading",
        "error",
        "extra-passed",
        "extra-reviewer-failed",
      ],
      render: (state) =>
        state === "loading" ? (
          <ContentDraftSkeleton />
        ) : (
          <ContentDraftView
            draft={
              state === "extra-passed" ? CONTENT_DRAFT_READY : CONTENT_DRAFT
            }
            error={state === "error" ? RUN_LOAD_ERROR : undefined}
            reviewerFailed={state === "extra-reviewer-failed"}
            onRetry={noop}
          />
        ),
    },
    {
      id: "E9",
      panel: true,
      title: "Publication approval",
      area: "workruns",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Publish the launch post"],
      states: ["ready", "loading", "extra-published", "extra-stopped"],
      render: (state) => (
        <PublicationApprovalView
          publication={
            state === "extra-stopped" ? PUBLICATION_STOPPED : PUBLICATION
          }
          state={
            state === "loading"
              ? "loading"
              : state === "extra-published"
                ? "published"
                : state === "extra-stopped"
                  ? "stopped"
                  : "waiting"
          }
        />
      ),
    },
    {
      id: "E11",
      panel: true,
      title: "Purchase approval",
      area: "workruns",
      route: "component",
      nav: "chat",
      crumbs: ["Chat", "Standing desk"],
      states: ["ready", "loading", "error", "extra-bought"],
      render: (state) => (
        <PurchaseApprovalView
          purchase={PURCHASE}
          state={
            state === "loading"
              ? "loading"
              : state === "error"
                ? "changed"
                : state === "extra-bought"
                  ? "bought"
                  : "waiting"
          }
        />
      ),
    },
  ],
}
