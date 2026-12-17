"use client"

import { Alert, AlertDescription, AlertTitle } from "@eve-super-agent/ui/components/alert"
import { Badge, BadgeDot } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card, CardContent, CardHeader } from "@eve-super-agent/ui/components/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@eve-super-agent/ui/components/empty"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from "@eve-super-agent/ui/components/meter"
import { NumberRoll } from "@eve-super-agent/ui/components/number-roll"
import { Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue } from "@eve-super-agent/ui/components/progress"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Spinner } from "@eve-super-agent/ui/components/spinner"
import { Stat, StatDelta, StatDescription, StatGroup, StatLabel, StatValue } from "@eve-super-agent/ui/components/stat"
import { toast } from "@eve-super-agent/ui/components/toast"

import { Caption, Demo, Section } from "../demo"

const states = [
  ["active", "success"],
  ["waiting", "warning"],
  ["failed", "destructive"],
  ["running", "info"],
  ["draft", "outline"],
] as const

function Badges() {
  return (
    <div className="flex flex-col gap-4">
      <Caption>States: each has its own colour</Caption>
      <div className="flex flex-wrap gap-2">
        {states.map(([label, variant]) => (
          <Badge key={label} variant={variant} size="sm">
            {label}
          </Badge>
        ))}
      </div>
      <Caption>With a dot and at default size</Caption>
      <div className="flex flex-wrap gap-2">
        <Badge variant="success">
          <BadgeDot />
          Connected
        </Badge>
        <Badge variant="warning">
          <BadgeDot />
          Waiting for approval
        </Badge>
        <Badge variant="secondary">Beta</Badge>
        <Badge variant="violet">Agent</Badge>
      </div>
    </div>
  )
}

function Banners() {
  return (
    <div className="flex flex-col gap-3">
      <Alert variant="warning">
        <Icon name="triangle-alert" />
        <AlertTitle>Heads up: key expires soon.</AlertTitle>
        <AlertDescription>Rotate it before Friday so Eve keeps reaching your inbox.</AlertDescription>
      </Alert>
      <Alert variant="success">
        <Icon name="circle-check" />
        <AlertTitle>Saved.</AlertTitle>
      </Alert>
      <Alert variant="destructive">
        <Icon name="circle-alert" />
        <AlertTitle>The send failed.</AlertTitle>
        <AlertDescription>Nothing was sent. Try again, or reject the draft.</AlertDescription>
      </Alert>
      <Alert>
        <AlertTitle>Status colours are their own, never the yellow.</AlertTitle>
      </Alert>
    </div>
  )
}

function Progresses() {
  return (
    <div className="flex flex-col gap-4">
      <Progress value={62}>
        <ProgressLabel>Importing contacts</ProgressLabel>
        <ProgressValue />
        <ProgressTrack>
          <ProgressIndicator />
        </ProgressTrack>
      </Progress>
      <Meter value={72} tone="warning">
        <MeterLabel>Monthly budget</MeterLabel>
        <MeterValue />
        <MeterTrack>
          <MeterIndicator />
        </MeterTrack>
      </Meter>
      <div className="flex items-center gap-4">
        <Spinner />
        <span className="text-(length:--text-body) text-muted-foreground">Eve is working…</span>
      </div>
      <Button variant="outline" onClick={() => toast("Draft saved", { description: "Eve will not send it until you approve." })}>
        Show a toast
      </Button>
    </div>
  )
}

function Stats() {
  return (
    <StatGroup>
      <Stat>
        <StatLabel>Open approvals</StatLabel>
        <StatValue>
          <NumberRoll value={14} />
        </StatValue>
        <StatDelta trend="down" tone="positive">
          3
        </StatDelta>
        <StatDescription>since Monday</StatDescription>
      </Stat>
      <Stat>
        <StatLabel>Spend</StatLabel>
        <StatValue>€ 4,820</StatValue>
        <StatDelta trend="up" tone="neutral">
          8%
        </StatDelta>
      </Stat>
    </StatGroup>
  )
}

// L1: what is missing, why, and the one next step (yellow, because it is the main action).
function EmptyState() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon name="inbox" />
        </EmptyMedia>
        <EmptyTitle>No approvals waiting</EmptyTitle>
        <EmptyDescription>When Eve needs your go-ahead, the request lands here.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button>Ask Eve to prepare one</Button>
      </EmptyContent>
    </Empty>
  )
}

// L2: skeletons keep the shape of what loads, so nothing jumps when it arrives.
function Skeletons() {
  return (
    <div className="flex flex-col gap-4">
      <Card size="sm">
        <CardHeader>
          <Skeleton shape="line" className="w-1/3" />
          <Skeleton shape="line" className="w-2/3" />
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2">
            <Skeleton shape="field" />
            <Skeleton shape="pill" className="w-32" />
          </div>
        </CardContent>
      </Card>
      <div className="flex items-center gap-3">
        <Skeleton shape="circle" className="size-10" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton shape="line" className="w-1/2" />
          <Skeleton shape="line" />
        </div>
      </div>
      <Skeleton shape="bubble-start" className="h-12 w-3/4" />
      <Skeleton shape="bubble-end" className="ms-auto h-10 w-1/2" />
    </div>
  )
}

export function Feedback() {
  return (
    <Section
      id="feedback"
      title="Status, feedback and loading"
      description="State badges, banners, progress, empty states (L1) and skeletons (L2)."
    >
      <Demo title="State badges" items={["badge"]}>
        <Badges />
      </Demo>
      <Demo title="Banners" items={["alert"]}>
        <Banners />
      </Demo>
      <Demo title="Progress, meter, spinner, toast" items={["progress", "meter", "spinner", "toast"]}>
        <Progresses />
      </Demo>
      <Demo title="Figures" items={["stat", "number-roll"]}>
        <Stats />
      </Demo>
      <Demo title="Empty state (L1)" items={["empty"]}>
        <EmptyState />
      </Demo>
      <Demo title="Loading skeletons (L2)" items={["skeleton"]}>
        <Skeletons />
      </Demo>
    </Section>
  )
}
