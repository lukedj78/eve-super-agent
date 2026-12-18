"use client"

import { Badge, type BadgeProps } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"

// The order an update is about, under Eve's words in a customer's chat (I9): the number, its state, and the facts the
// order has as label and value pairs. Shared by the board and the customer's page, so both draw the same card.

export function OrderCard({
  title,
  status,
  tone = "info",
  details,
}: {
  title: string
  status: string
  tone?: BadgeProps["variant"]
  details: readonly { label: string; value: string }[]
}) {
  return (
    <Bubble variant="outline" className="max-md:max-w-full">
      <BubbleContent>
        <div className="grid gap-2 py-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label">{title}</span>
            <Badge variant={tone}>{status}</Badge>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 md:gap-x-6">
            {details.map((detail) => (
              <div key={detail.label} className="contents">
                <dt className="text-muted-foreground">{detail.label}</dt>
                <dd>{detail.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </BubbleContent>
    </Bubble>
  )
}
