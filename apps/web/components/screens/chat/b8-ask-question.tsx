"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import {
  Card,
  CardAction,
  CardContent,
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
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@eve-super-agent/ui/components/questionnaire"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@eve-super-agent/ui/components/trace"

import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  StepLine,
  UserMessage,
} from "./conversation"

// B8 · Ask-question form (US-3): the turn needs a choice only the person can make, so Eve asks in the conversation
// and waits. Follows T3, T4, T6, T16, T22 and T28 (a question with choices, or a typed answer). Drawn with the kit's
// Questionnaire, as questionnaire-01 and chat-01's question card use it: one question at a time with its progress,
// letters to pick a choice, a typed answer that clears the choice, Skip only where an answer is not required. Ours:
// once answered the card folds into one line of the trace ("Answered 2 questions"), which opens to the answers.

export type Question = {
  name: string
  title: string
  description?: string
  required?: boolean
  choices?: readonly { value: string; label: string; detail?: string }[]
  placeholder?: string
}

export type QuestionSet = {
  request: string
  intro: string
  questions: readonly Question[]
  answers: readonly { question: string; answer: string }[]
  reply: readonly string[]
}

export function AskQuestionView({
  set,
  active,
  answered,
  onSubmit,
}: {
  set: QuestionSet
  /** The question on screen (its name); the first by default. */
  active?: string
  /** The person has answered: the card becomes a line of the trace and Eve goes on. */
  answered?: boolean
  onSubmit?: (answers: Record<string, string>) => void
}) {
  const t = useTranslations("Screens.B8")
  return (
    <ConversationColumn composer={<ComposerShape busy={!answered} />}>
      <UserMessage text={set.request} />
      <AssistantMessage
        text={answered ? set.reply : [set.intro]}
        before={
          <Trace>
            <StepLine>{t("compared")}</StepLine>
            {answered ? (
              <TraceCollapsible defaultOpen>
                <TraceCollapsibleTrigger>
                  <TraceLine>
                    <TraceIcon>
                      <Icon name="circle-check" />
                    </TraceIcon>
                    <TraceTitle>
                      {t("answered", { count: set.answers.length })}
                    </TraceTitle>
                  </TraceLine>
                </TraceCollapsibleTrigger>
                <TraceCollapsibleContent>
                  <dl className="m-0 grid gap-2">
                    {set.answers.map((answer) => (
                      <div key={answer.question}>
                        <dt>{answer.question}</dt>
                        <dd className="m-0 text-foreground">{answer.answer}</dd>
                      </div>
                    ))}
                  </dl>
                </TraceCollapsibleContent>
              </TraceCollapsible>
            ) : (
              <StepLine status="running">{t("waitingStep")}</StepLine>
            )}
          </Trace>
        }
      >
        {!answered && (
          <QuestionCard
            questions={set.questions}
            active={active}
            onSubmit={onSubmit}
          />
        )}
      </AssistantMessage>
    </ConversationColumn>
  )
}

/**
 * The card itself, as the chat draws it while the turn waits: one question at a time with its progress, letters to
 * pick, a typed answer in place of a choice. The answers go back by question name: a choice's value or the words typed.
 */
export function QuestionCard({
  title,
  questions,
  active,
  onSubmit,
}: {
  title?: string
  questions: readonly Question[]
  /** The question on screen (its name); the first by default. */
  active?: string
  onSubmit?: (answers: Record<string, string>) => void
}) {
  const t = useTranslations("Screens.B8")
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>{title ?? t("title")}</CardTitle>
        <CardAction>
          <Badge variant="warning">{t("waiting")}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <Questionnaire
          aria-label={title ?? t("title")}
          shortcuts="letters"
          defaultItem={active}
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            onSubmit?.(
              Object.fromEntries(
                questions.map((question) => [
                  question.name,
                  String(data.get(question.name) ?? ""),
                ])
              )
            )
          }}
        >
          {questions.length > 1 && <QuestionnaireProgress />}
          {questions.map((question) => (
            <QuestionnaireItem
              key={question.name}
              name={question.name}
              required={question.required}
            >
              <QuestionnaireTitle>{question.title}</QuestionnaireTitle>
              {question.description && (
                <QuestionnaireDescription>
                  {question.description}
                </QuestionnaireDescription>
              )}
              {question.choices ? (
                <QuestionnaireChoices>
                  {question.choices.map((choice) => (
                    <QuestionnaireChoice
                      key={choice.value}
                      value={choice.value}
                    >
                      {choice.label}
                      {choice.detail && (
                        <QuestionnaireChoiceDescription>
                          {choice.detail}
                        </QuestionnaireChoiceDescription>
                      )}
                    </QuestionnaireChoice>
                  ))}
                  <QuestionnaireInput
                    aria-label={t("other")}
                    placeholder={t("otherPlaceholder")}
                  />
                </QuestionnaireChoices>
              ) : (
                <QuestionnaireInput
                  aria-label={question.title}
                  placeholder={question.placeholder}
                />
              )}
              <QuestionnaireError>
                {question.required ? t("required") : t("check")}
              </QuestionnaireError>
            </QuestionnaireItem>
          ))}
          <QuestionnaireActions>
            <QuestionnairePrevious>{t("previous")}</QuestionnairePrevious>
            <QuestionnaireSkip>{t("skip")}</QuestionnaireSkip>
            <QuestionnaireNext>{t("next")}</QuestionnaireNext>
            <QuestionnaireSubmit>{t("send")}</QuestionnaireSubmit>
          </QuestionnaireActions>
        </Questionnaire>
      </CardContent>
    </Card>
  )
}
