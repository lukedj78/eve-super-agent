"use client"

import { useTranslations } from "next-intl"
import type { InteractionOption } from "eve/events"
import type { Interaction } from "eve/react"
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

type Props = {
  interaction: Interaction
  /** Sends the answer; the card stays until eve settles the interaction, so a refusal can be retried. */
  onAnswer: (answer: { interactionId: string; optionId: string }) => void
  disabled?: boolean
}

// The yellow is for the one primary action (DESIGN.md): eve marks it with `style: "primary"`, and the
// approve option of a tool call is that one. Every other option is outline, as in the wireframe's Reject;
// the primary one goes last, nearest the end of the line.
const variantOf = {
  primary: "default",
  danger: "outline",
  default: "outline",
} as const
const byPrimaryLast = (a: InteractionOption, b: InteractionOption) =>
  Number(a.style === "primary") - Number(b.style === "primary")

/** An approval or a question the turn is waiting on (US-1, US-3). Sign-ins are not drawn here. */
export function InteractionCard({ interaction, onAnswer, disabled }: Props) {
  const t = useTranslations("Chat.interaction")
  const { request, interactionId } = interaction
  const open = interaction.status === "open"
  const kind = request.kind === "approval" ? "approval" : "question"
  return (
    <Card size="sm" data-interaction={kind}>
      <CardHeader>
        <Badge
          variant={
            open
              ? "warning"
              : interaction.outcome === "accepted"
                ? "success"
                : "secondary"
          }
          size="sm"
          className="justify-self-start"
        >
          {open ? t(`${kind}.waiting`) : t(`${kind}.settled`)}
        </Badge>
        <CardTitle render={<h3 />}>
          {request.title ?? t(`${kind}.title`)}
        </CardTitle>
        <CardDescription>{request.prompt}</CardDescription>
      </CardHeader>
      {open && request.options && request.options.length > 0 && (
        <CardFooter>
          {[...request.options].sort(byPrimaryLast).map((option) => (
            <Button
              key={option.id}
              variant={variantOf[option.style ?? "default"]}
              disabled={disabled}
              onClick={() => onAnswer({ interactionId, optionId: option.id })}
            >
              {option.label}
            </Button>
          ))}
        </CardFooter>
      )}
      {!open && interaction.outcome && (
        <CardContent>
          <CardDescription>
            {t(`outcome.${interaction.outcome}`)}
          </CardDescription>
        </CardContent>
      )}
    </Card>
  )
}
