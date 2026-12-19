"use client"

import { useId } from "react"
import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"

// B5 · The evidence under a reply: what the answer rests on, numbered as the reply cites it. One card for the board
// and the live chat. A source with a link opens it; removing one asks Eve to check the answer again without it.

export type EvidenceItem = {
  id: string
  /** The number the reply cites it by; the list order when absent. */
  n?: number
  title: string
  detail: string
  icon: IconName
  href?: string
}

export function EvidenceCard({
  items,
  onRemove,
}: {
  items: readonly EvidenceItem[]
  /** Without it the sources cannot be removed (an older reply, or while Eve answers). */
  onRemove?: ((item: EvidenceItem) => void) | undefined
}) {
  const t = useTranslations("Screens.B5")
  const titleId = useId()
  return (
    <Card size="sm" aria-labelledby={titleId}>
      <CardHeader>
        <CardTitle id={titleId} render={<h3 />}>
          {t("evidence")}
        </CardTitle>
        <CardDescription>
          {onRemove ? t("evidenceDescription") : t("evidenceRead")}
        </CardDescription>
        <CardAction>
          <Badge variant="secondary">
            {t("sources", { count: items.length })}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ItemGroup bleed aria-label={t("evidence")}>
          {items.map((item, index) => (
            <Item key={item.id} size="xs">
              <ItemMedia variant="icon">
                <Icon name={item.icon} />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>
                  <span className="text-muted-foreground tabular-nums">
                    {item.n ?? index + 1}
                  </span>
                  <span className="min-w-0 truncate">{item.title}</span>
                </ItemTitle>
                <ItemDescription>{item.detail}</ItemDescription>
              </ItemContent>
              {(item.href || onRemove) && (
                <ItemActions>
                  {item.href && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("open", { title: item.title })}
                      render={
                        <a
                          href={item.href}
                          {...(item.href.startsWith("/")
                            ? {}
                            : { target: "_blank", rel: "noopener noreferrer" })}
                        />
                      }
                    >
                      <Icon name="arrow-up-right" />
                    </Button>
                  )}
                  {onRemove && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("remove", { title: item.title })}
                      onClick={() => onRemove(item)}
                    >
                      <Icon name="x" />
                    </Button>
                  )}
                </ItemActions>
              )}
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  )
}
