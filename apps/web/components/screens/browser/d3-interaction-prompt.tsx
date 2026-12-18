"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@eve-super-agent/ui/components/questionnaire"

// D3 · Interaction prompt (component in the chat): while working in the browser, Eve needs a choice it should not
// make alone (which shipping option, which of two accounts) or a value only the person has (a promo code printed on
// an invoice). The card asks with options, or with a free-text field; once answered it stays in the conversation,
// closed, with the answer. Template: T22 BELL Stack (app/chat.tsx: the approval and question form). Ours: the
// options carry a line of detail each, an optional question can be skipped, and the answered card says what was sent.

export type InteractionOption = {
  value: string
  label: string
  detail?: string
}

export type InteractionPrompt =
  | {
      kind: "options"
      question: string
      context?: string
      options: readonly InteractionOption[]
      /** The person may also write an answer of their own. */
      other?: boolean
    }
  | {
      kind: "text"
      question: string
      context?: string
      placeholder?: string
      /** The person may skip: Eve carries on without it. */
      optional?: boolean
    }

export function InteractionPromptView({
  prompt,
  answer,
  disabled,
  onAnswer,
  onSkip,
}: {
  prompt: InteractionPrompt
  /** The answer sent, once there is one: the card closes and shows it. */
  answer?: string
  disabled?: boolean
  onAnswer?: (value: string) => void
  onSkip?: () => void
}) {
  const t = useTranslations("Screens.D3")
  if (answer !== undefined)
    return (
      <Card size="sm">
        <CardHeader>
          <Badge variant="success" size="sm" className="justify-self-start">
            {t("answered")}
          </Badge>
          <CardTitle>{prompt.question}</CardTitle>
          <CardDescription>
            {answer ? t("youAnswered", { answer }) : t("youSkipped")}
          </CardDescription>
        </CardHeader>
      </Card>
    )
  return (
    <Card size="sm">
      <CardHeader>
        <Badge variant="warning" size="sm" className="justify-self-start">
          <Icon name="circle-help" />
          {t("asks")}
        </Badge>
      </CardHeader>
      <CardContent>
        <Questionnaire
          aria-label={t("label")}
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            onAnswer?.(String(data.get("answer") ?? ""))
          }}
        >
          <QuestionnaireItem
            name="answer"
            required={prompt.kind === "options" || !prompt.optional}
            disabled={disabled}
          >
            <QuestionnaireTitle>{prompt.question}</QuestionnaireTitle>
            {prompt.context && (
              <QuestionnaireDescription>
                {prompt.context}
              </QuestionnaireDescription>
            )}
            {prompt.kind === "options" ? (
              <QuestionnaireChoices>
                {prompt.options.map((option) => (
                  <QuestionnaireChoice key={option.value} value={option.value}>
                    {option.label}
                    {option.detail && (
                      <QuestionnaireChoiceDescription>
                        {option.detail}
                      </QuestionnaireChoiceDescription>
                    )}
                  </QuestionnaireChoice>
                ))}
                {prompt.other && (
                  <QuestionnaireInput
                    aria-label={t("other")}
                    placeholder={t("otherPlaceholder")}
                  />
                )}
              </QuestionnaireChoices>
            ) : (
              <QuestionnaireInput
                aria-label={prompt.question}
                placeholder={prompt.placeholder}
              />
            )}
            <QuestionnaireError />
          </QuestionnaireItem>
          <QuestionnaireActions>
            <QuestionnaireSkip onClick={onSkip}>{t("skip")}</QuestionnaireSkip>
            <QuestionnaireSubmit disabled={disabled}>
              {t("send")}
            </QuestionnaireSubmit>
          </QuestionnaireActions>
        </Questionnaire>
      </CardContent>
    </Card>
  )
}
