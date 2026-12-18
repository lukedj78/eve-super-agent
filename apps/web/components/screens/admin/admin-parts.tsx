"use client"

import type { ReactNode } from "react"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  type AlertVariant,
} from "@eve-super-agent/ui/components/alert"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
import {
  Card,
  CardContent,
  CardHeader,
} from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Fragment } from "react"

// Parts shared by the admin screens (area H): who did something (a person or Eve on someone's behalf), and the
// loading shapes of the two blocks the area is made of, a settings card (settings-list-01) and a list card.

/** "Maya Rossi" → "MR". */
export function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

/** A person, or Eve (the sparkles), or a place (a channel's icon), before its name. */
export function Who({
  name,
  agent,
  icon,
}: {
  name: string
  agent?: boolean
  icon?: IconName
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar size="sm" aria-hidden="true">
        <AvatarFallback>
          {agent ? (
            <Icon name="sparkles" />
          ) : icon ? (
            <Icon name={icon} />
          ) : (
            initials(name)
          )}
        </AvatarFallback>
      </Avatar>
      <span className="truncate">{name}</span>
    </span>
  )
}

/** A settings card while it loads: its title, then rows of words and a control at the end. */
export function SettingsCardSkeleton({
  rows = 4,
  lines = 2,
  control = "switch",
}: {
  rows?: number
  /** Lines of words in a row: its title, its description, a fact under it. */
  lines?: 2 | 3
  control?: "switch" | "select"
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <Skeleton shape="line" className="h-3.5 w-40" />
        <Skeleton shape="line" className="h-3 w-64 max-w-full" />
      </CardHeader>
      <CardContent>
        {/* The rows reach the card's edges, as settings-list-01 draws them. */}
        <div className="-mx-4">
          <ItemGroup>
            {Array.from({ length: rows }, (_, i) => (
              <Fragment key={i}>
                {i > 0 && <ItemSeparator />}
                <Item size="sm">
                  <ItemContent>
                    <div className="grid gap-1.5">
                      <Skeleton shape="line" className="h-3.5 w-2/5" />
                      <Skeleton shape="line" className="h-3 w-3/5" />
                      {lines === 3 && (
                        <Skeleton shape="line" className="h-3 w-1/4" />
                      )}
                    </div>
                  </ItemContent>
                  <ItemActions>
                    {control === "switch" ? (
                      <Skeleton shape="pill" className="h-6 w-11" />
                    ) : (
                      <Skeleton shape="field" className="w-40 max-md:w-24" />
                    )}
                  </ItemActions>
                </Item>
              </Fragment>
            ))}
          </ItemGroup>
        </div>
      </CardContent>
    </Card>
  )
}

/** A table (a list on a phone) while it loads: rows of a few cells and a badge at the end. */
export function ListCardSkeleton({
  rows = 6,
  cells = 3,
}: {
  rows?: number
  cells?: number
}) {
  return (
    <Card size="sm">
      <ItemGroup bleed>
        {Array.from({ length: rows }, (_, i) => (
          <Item key={i} size="row">
            <ItemContent>
              <div className="flex items-center gap-4">
                <Skeleton shape="line" className="h-3.5 flex-[2]" />
                {Array.from({ length: cells - 1 }, (_, c) => (
                  <Skeleton
                    key={c}
                    shape="line"
                    className="h-3.5 flex-1 max-md:hidden"
                  />
                ))}
              </div>
            </ItemContent>
            <ItemActions>
              <Skeleton shape="pill" className="h-5 w-16" />
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </Card>
  )
}

/** A notice above a page's content: what just happened (saved, connected) or what needs the person (a key rejected). */
export function Notice({
  tone = "default",
  icon,
  title,
  children,
  action,
}: {
  tone?: AlertVariant
  icon: IconName
  title: ReactNode
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <Alert variant={tone} live>
      <Icon name={icon} />
      <AlertTitle>{title}</AlertTitle>
      {children && <AlertDescription>{children}</AlertDescription>}
      {action && <AlertAction>{action}</AlertAction>}
    </Alert>
  )
}
