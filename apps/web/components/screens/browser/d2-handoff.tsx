"use client"

import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { CaptureAddress, CaptureScreen, type CaptureDevice } from "./capture"

// D2 · Human handoff and live view (/handoff/[token]): Eve stopped at a step only a person should do (a sign-in, a
// captcha, a payment page) and sent a link. The page shows the live screen; the person takes over, drives it with mouse
// and keyboard on the same page, then hands back, and Eve looks at the page again before carrying on.
// Template: T22 BELL Stack (app/handoff/[token]/route.ts: live view, expired and not-found answers) and T25 Computer
// Use (Take Over and Hand Back on the same page). Ours: what Eve needs is said in steps beside the screen, and the
// expired link has its own page with the way back to the chat.

export type HandoffStage = "waiting" | "in-control" | "handed-back"

export type Handoff = {
  task: string
  /** What Eve needs the person to do, in one sentence. */
  need: string
  device: CaptureDevice
  location: string
  steps: readonly string[]
  /** The live view of Eve's browser, to drive once taken over; else its last screenshot. */
  live?: string
  shot?: string
}

export function HandoffView({
  handoff,
  stage = "waiting",
  expired,
  error,
  onTakeOver,
  onHandBack,
  onCancel,
  onOpenChat,
  onRetry,
}: {
  handoff: Handoff
  stage?: HandoffStage
  /** The link is too old, or was already used. */
  expired?: boolean
  error?: ScreenError
  onTakeOver?: () => void
  onHandBack?: () => void
  onCancel?: () => void
  onOpenChat?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.D2")

  if (expired)
    return (
      <ScreenPage title={t("title")} description={t("description")}>
        <ScreenEmpty
          icon="clock"
          title={t("expiredTitle")}
          description={t("expiredDescription")}
          action={
            <Button onClick={onOpenChat}>
              <Icon name="message-square" />
              {t("openChat")}
            </Button>
          }
        />
      </ScreenPage>
    )

  const badge =
    stage === "in-control"
      ? { variant: "info" as const, label: t("status.inControl") }
      : stage === "handed-back"
        ? { variant: "success" as const, label: t("status.handedBack") }
        : { variant: "warning" as const, label: t("status.waiting") }

  return (
    <ScreenPage
      title={handoff.task}
      description={t("description")}
      badges={!error && <Badge variant={badge.variant}>{badge.label}</Badge>}
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          title={t("errorTitle")}
          onRetry={onRetry}
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid gap-3">
            <CaptureAddress
              device={handoff.device}
              location={handoff.location}
            />
            <CaptureScreen
              device={handoff.device}
              label={t("screen", { location: handoff.location })}
              picture={
                handoff.live && stage !== "handed-back"
                  ? {
                      kind: "live",
                      src: handoff.live,
                      interactive: stage === "in-control",
                    }
                  : handoff.shot
                    ? { kind: "image", src: handoff.shot }
                    : undefined
              }
            />
            {stage === "in-control" && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Icon name="mouse-pointer" />
                {t("driveHint")}
              </p>
            )}
          </div>
          <div className="grid gap-4">
            {stage === "handed-back" && (
              <Alert variant="success" appearance="soft">
                <Icon name="circle-check" />
                <AlertTitle>{t("handedBackTitle")}</AlertTitle>
                <AlertDescription>
                  {t("handedBackDescription")}
                </AlertDescription>
              </Alert>
            )}
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("needTitle")}</CardTitle>
                <CardDescription>{handoff.need}</CardDescription>
              </CardHeader>
              <CardContent>
                <ItemGroup>
                  {handoff.steps.map((step, i) => {
                    const done =
                      stage === "handed-back" ||
                      (stage === "in-control" && i === 0)
                    return (
                      <Item key={step} size="xs" variant="bare">
                        <ItemMedia
                          variant="icon"
                          tone={done ? "success" : undefined}
                        >
                          <Icon
                            name={done ? "circle-check" : "circle-dashed"}
                          />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle>{step}</ItemTitle>
                        </ItemContent>
                      </Item>
                    )
                  })}
                </ItemGroup>
                <p className="pt-4 text-sm text-muted-foreground">
                  {stage === "in-control" ? t("pausedNote") : t("privacyNote")}
                </p>
              </CardContent>
              <CardFooter>
                {stage === "waiting" && (
                  <>
                    <Button variant="outline" onClick={onCancel}>
                      {t("cancel")}
                    </Button>
                    <Button onClick={onTakeOver}>
                      <Icon name="hand" />
                      {t("takeOver")}
                    </Button>
                  </>
                )}
                {stage === "in-control" && (
                  <>
                    <Button variant="outline" onClick={onCancel}>
                      {t("cancel")}
                    </Button>
                    <Button onClick={onHandBack}>
                      <Icon name="sparkles" />
                      {t("handBack")}
                    </Button>
                  </>
                )}
                {stage === "handed-back" && (
                  <Button variant="outline" onClick={onOpenChat}>
                    <Icon name="message-square" />
                    {t("openChat")}
                  </Button>
                )}
              </CardFooter>
            </Card>
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the handoff: the head, the address and the screen, the card of steps beside them. */
export function HandoffSkeleton() {
  return (
    <ScreenPageSkeleton actions={0} badges>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid gap-3">
          <Skeleton shape="field" className="w-full" />
          <Skeleton shape="block" className="aspect-16/10 w-full" />
        </div>
        <Skeleton shape="block" className="h-72 w-full" />
      </div>
    </ScreenPageSkeleton>
  )
}
