"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { Card, CardMedia } from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@eve-super-agent/ui/components/input-group"
import { Item, ItemDescription } from "@eve-super-agent/ui/components/item"

// The parts of area D that show what Eve's browser or desktop shows: the address, the screen and the screenshots
// taken so far. Shared by D1 (the capture panel and the floating screen) and D2 (the handoff). With the agent's
// browser the screen is its live view and a screenshot is its picture; without them (the boards, a session from the
// tests) the screen is a neutral page made of plain blocks, never the picture of a real site.

export type CaptureDevice = "browser" | "desktop"

/** `src`: the screenshot's picture, when the browser kept one. */
export type CaptureShot = { id: string; time: string; label: string; src?: string }

/**
 * What the screen shows: the live view of Eve's browser (`interactive` while the person drives it), or a
 * screenshot's picture. Without one, the plain page.
 */
export type CapturePicture =
  | { kind: "live"; src: string; interactive?: boolean }
  | { kind: "image"; src: string }

/** Where the screen is: the page's address for a browser, the open window's name for a desktop. */
export function CaptureAddress({
  device,
  location,
}: {
  device: CaptureDevice
  location: string
}) {
  const t = useTranslations("Screens.capture")
  return (
    <InputGroup>
      <InputGroupAddon>
        <InputGroupText>
          <Icon name={device === "browser" ? "globe" : "monitor"} />
        </InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        readOnly
        aria-label={device === "browser" ? t("address") : t("window")}
        value={location}
      />
    </InputGroup>
  )
}

/** The screen itself, 16:10. `framed`: inside a card, it is the card's media; on its own, a tinted stage. */
export function CaptureScreen({
  device,
  label,
  framed,
  overlay,
  picture,
}: {
  device: CaptureDevice
  /** What the screen shows, for a screen reader. */
  label: string
  framed?: boolean
  /** Drawn over the screen, at its foot: a note while the person has control. */
  overlay?: ReactNode
  picture?: CapturePicture
}) {
  const page =
    device === "browser" ? <PagePlaceholder /> : <DesktopPlaceholder />
  // The live view is a page of its own (its frame has the title); a picture or the plain page is one image.
  const live = picture?.kind === "live"
  const shown = picture ? (
    <ScreenPicture picture={picture} label={label} />
  ) : null
  if (framed)
    return (
      <CardMedia
        role={live ? undefined : "img"}
        aria-label={live ? undefined : label}
        className="relative aspect-16/10 w-full"
      >
        <div className="size-full bg-accent p-3">{shown ?? page}</div>
        {overlay}
      </CardMedia>
    )
  return (
    <Card
      variant="tint"
      role={live ? undefined : "img"}
      aria-label={live ? undefined : label}
      className="relative aspect-16/10 w-full overflow-hidden"
    >
      {shown ?? page}
      {overlay}
    </Card>
  )
}

/**
 * The live view or a screenshot, over the whole screen. The live view only shows while Eve works: the person drives
 * it on the handoff page, where `interactive` lets the pointer and keyboard through.
 */
function ScreenPicture({
  picture,
  label,
}: {
  picture: CapturePicture
  label: string
}) {
  // Inside the screen's tinted frame, where the plain page would sit.
  return (
    <div className="relative size-full overflow-hidden rounded-sm bg-background">
      {picture.kind === "image" ? (
        <Image
          src={picture.src}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 768px) 480px, 100vw"
          className="object-cover object-top"
        />
      ) : (
        <iframe
          src={picture.src}
          title={label}
          sandbox="allow-same-origin allow-scripts"
          allow="clipboard-read; clipboard-write"
          tabIndex={picture.interactive ? undefined : -1}
          className={
            picture.interactive
              ? "absolute inset-0 size-full border-0"
              : "pointer-events-none absolute inset-0 size-full border-0"
          }
        />
      )}
    </div>
  )
}

/** A web page in plain blocks: the site's bar, a heading, a few lines and a table of rows. */
function PagePlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="flex size-full flex-col gap-3 overflow-hidden rounded-sm bg-background p-3 text-start"
    >
      <div className="flex items-center gap-3">
        <div className="h-3 w-14 rounded-sm bg-foreground/25" />
        <div className="h-2 w-8 rounded-sm bg-foreground/10 max-sm:hidden" />
        <div className="h-2 w-8 rounded-sm bg-foreground/10 max-sm:hidden" />
        <div className="h-2 w-8 rounded-sm bg-foreground/10" />
        <div className="ms-auto h-4 w-12 rounded-sm bg-foreground/15" />
      </div>
      <div className="h-3.5 w-2/5 rounded-sm bg-foreground/20" />
      <div className="grid gap-1.5">
        <div className="h-2 w-4/5 rounded-sm bg-foreground/10" />
        <div className="h-2 w-3/5 rounded-sm bg-foreground/10" />
      </div>
      <div className="grid flex-1 content-start gap-2">
        <div className="h-2.5 w-full rounded-sm bg-foreground/15" />
        <div className="h-2.5 w-full rounded-sm bg-foreground/8" />
        <div className="h-2.5 w-full rounded-sm bg-foreground/8" />
        <div className="h-2.5 w-full rounded-sm bg-foreground/8 max-sm:hidden" />
        <div className="h-2.5 w-11/12 rounded-sm bg-foreground/8 max-sm:hidden" />
      </div>
    </div>
  )
}

/** A desktop in plain blocks: one window with its title bar and lines, the task bar at the foot. */
function DesktopPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="flex size-full flex-col overflow-hidden rounded-sm bg-foreground/10"
    >
      <div className="flex flex-1 items-center justify-center p-4">
        <div className="flex h-full w-4/5 flex-col overflow-hidden rounded-sm bg-background">
          <div className="flex h-5 flex-none items-center gap-1.5 bg-foreground/10 px-2">
            <div className="size-1.5 rounded-full bg-foreground/30" />
            <div className="size-1.5 rounded-full bg-foreground/30" />
            <div className="size-1.5 rounded-full bg-foreground/30" />
          </div>
          <div className="grid content-start gap-1.5 p-3">
            <div className="h-2 w-3/5 rounded-sm bg-foreground/20" />
            <div className="h-2 w-4/5 rounded-sm bg-foreground/10" />
            <div className="h-2 w-2/3 rounded-sm bg-foreground/10" />
            <div className="h-2 w-1/2 rounded-sm bg-foreground/10" />
          </div>
        </div>
      </div>
      <div className="flex h-6 flex-none items-center gap-2 bg-foreground/15 px-3">
        <div className="size-3 rounded-sm bg-foreground/30" />
        <div className="size-3 rounded-sm bg-foreground/20" />
        <div className="size-3 rounded-sm bg-foreground/20" />
        <div className="ms-auto h-2 w-8 rounded-sm bg-foreground/20" />
      </div>
    </div>
  )
}

/** The screenshots taken so far, oldest first; the one on screen is marked. Scrolls sideways when they don't fit. */
export function CaptureHistory({
  shots,
  viewing,
  onSelect,
}: {
  shots: readonly CaptureShot[]
  /** The screenshot on screen; none while the screen is live. */
  viewing?: string
  onSelect?: (id: string) => void
}) {
  const t = useTranslations("Screens.capture")
  return (
    <div
      className="flex items-start gap-2 overflow-x-auto pb-1"
      aria-label={t("history")}
    >
      {shots.map((shot) => (
        <Item
          key={shot.id}
          size="2xs"
          variant={shot.id === viewing ? "muted" : "outline"}
          aria-pressed={shot.id === viewing}
          aria-label={t("shot", { time: shot.time, label: shot.label })}
          render={<button type="button" onClick={() => onSelect?.(shot.id)} />}
          className="flex-none flex-col"
        >
          {shot.src ? (
            <div
              aria-hidden="true"
              className="relative h-8 w-12 overflow-hidden rounded-sm bg-foreground/10"
            >
              <Image
                src={shot.src}
                alt=""
                fill
                unoptimized
                sizes="48px"
                className="object-cover object-top"
              />
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="grid h-8 w-12 content-start gap-1 rounded-sm bg-foreground/10 p-1"
            >
              <div className="h-1 w-3/5 rounded-sm bg-foreground/25" />
              <div className="h-1 w-full rounded-sm bg-foreground/15" />
              <div className="h-1 w-4/5 rounded-sm bg-foreground/15" />
            </div>
          )}
          <ItemDescription>{shot.time}</ItemDescription>
        </Item>
      ))}
    </div>
  )
}
