"use client"

import {
  ChartCard,
  ChartCardFallback,
  ChartCardSkeleton,
} from "@/components/screens/chat/b9-generative-card"
import {
  AnalysisCard,
  ResultSkeleton,
  StatisticsCard,
  TaskCard,
  TaskListCard,
} from "@/components/screens/chat/b15-result-cards"
import type { ChatResult } from "@/lib/chat/results"

/** A tool's result drawn as the card it asked for (B9, B15), with the boards' own cards. */
export function ResultCard({ result }: { result: ChatResult }) {
  switch (result.ui) {
    case "chart":
      return <ChartCard card={result} />
    case "task-list":
      return (
        <TaskListCard
          title={result.title}
          tasks={result.tasks}
          openHref="/tasks"
        />
      )
    case "task":
      return (
        <TaskCard
          task={{ ...result, request: "", reply: "" }}
          openHref="/tasks"
          stoppable={false}
        />
      )
    case "statistics":
      return (
        <StatisticsCard
          title={result.title}
          statistics={{ ...result, request: "", reply: "" }}
        />
      )
    case "text-analysis":
      return (
        <AnalysisCard
          title={result.title}
          analysis={{ ...result, request: "", reply: "" }}
        />
      )
  }
}

/** While a tool that draws a card runs: the chart's shape for render_ui, the rows' shape for the rest. */
export function ResultCardSkeleton({ chart }: { chart: boolean }) {
  return chart ? <ChartCardSkeleton /> : <ResultSkeleton />
}

/** A render_ui call whose card could not be drawn (B9's error state). */
export const ResultCardFallback = ChartCardFallback
