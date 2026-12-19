"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import type { InteractionOption } from "eve/events"
import type { Interaction } from "eve/react"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Trace,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@eve-super-agent/ui/components/trace"

import {
  type ChatUsage,
  UsageLimitCard,
} from "@/components/screens/chat/b2-usage-limit"
import { ApprovalStageCard } from "@/components/screens/chat/b6-approval-card"
import {
  ConnectCard,
  type ConnectStage,
} from "@/components/screens/chat/b7-connect-prompt"
import { QuestionCard } from "@/components/screens/chat/b8-ask-question"
import {
  type MemoryStage,
  SaveMemoryCard,
} from "@/components/screens/chat/b12-save-memory"
import { useRouter } from "@/i18n/navigation"
import { rememberAfterAll, undoRemembered } from "@/lib/memory/actions"

/** What goes back to eve: the option picked, the words written, or both (a rejection with its reason). */
export type Answer = { interactionId: string; optionId?: string; text?: string }

type Props = {
  interaction: Interaction
  /** Sends the answer; the card stays until eve settles the interaction, so a refusal can be retried. */
  onAnswer: (answer: Answer) => void
  disabled?: boolean
  /** What the chat has spent so far, shown on a usage-limit card (B2). */
  usage?: ChatUsage | undefined
}

/** The tool that saves a fact about the person (F1): its approval is the save-memory card (B12). */
const REMEMBER = "memory__remember"

const isPrimary = (option: InteractionOption) => option.style === "primary"
/** The option that says no: eve marks it `danger`; otherwise the first one that is not the primary. */
const refusalOf = (options: readonly InteractionOption[]) =>
  options.find((option) => option.style === "danger") ??
  options.find((option) => !isPrimary(option))

/** A field name as words: `due_date` and `dueDate` read "Due date". */
const words = (key: string) => {
  const spaced = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .trim()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

/** The fields of a call worth showing in its approval: the short ones, as they are; the long text is the preview. */
function detailsOf(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { details: [], preview: undefined }
  const entries = Object.entries(input as Record<string, unknown>)
  const preview = entries.find(
    ([, value]) => typeof value === "string" && value.length > 80
  )
  const details = entries
    .filter(
      ([key, value]) =>
        key !== preview?.[0] &&
        (typeof value === "string" ||
          typeof value === "number" ||
          typeof value === "boolean") &&
        String(value).length > 0
    )
    .slice(0, 5)
    .map(([key, value]) => ({ label: words(key), value: String(value) }))
  return { details, preview: preview?.[1] as string | undefined }
}

/**
 * What the turn waits on (US-3), drawn with the boards' cards: an approval (B6), a fact to remember (B12), a sign-in
 * to an app (B7), a question (B8) or going on past the usage limit (B2). Each keeps its outcome in the conversation once eve settles it.
 */
export function InteractionCard({
  interaction,
  onAnswer,
  disabled,
  usage,
}: Props) {
  const { request } = interaction
  if (request.kind === "budget")
    return (
      <BudgetCard
        interaction={interaction}
        onAnswer={onAnswer}
        disabled={disabled}
        usage={usage}
      />
    )
  if (request.kind === "sign-in")
    return (
      <SignInCard
        interaction={interaction}
        onAnswer={onAnswer}
        disabled={disabled}
      />
    )
  if (request.kind === "question")
    return (
      <AskCard
        interaction={interaction}
        onAnswer={onAnswer}
        disabled={disabled}
      />
    )
  if (interaction.call?.name === REMEMBER)
    return (
      <RememberCard
        interaction={interaction}
        onAnswer={onAnswer}
        disabled={disabled}
      />
    )
  return (
    <ApproveCard
      interaction={interaction}
      onAnswer={onAnswer}
      disabled={disabled}
    />
  )
}

function ApproveCard({ interaction, onAnswer, disabled }: Props) {
  const t = useTranslations("Chat.interaction")
  const { request, interactionId } = interaction
  const options = request.options ?? []
  const approve = options.find(isPrimary) ?? options[0]
  const refuse = refusalOf(options)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState("")
  const open = interaction.status === "open"
  const answered = interaction.answer?.optionId
  const { details, preview } = detailsOf(interaction.call?.input)
  const accepted = interaction.outcome === "accepted"
  // The reason eve keeps with the answer, once settled; the one just written until then.
  const said = interaction.answer?.text ?? reason
  const stage = open
    ? rejecting
      ? "rejecting"
      : "waiting"
    : accepted && answered !== refuse?.id
      ? "approved"
      : "rejected"
  return (
    <ApprovalStageCard
      title={request.title ?? t("approval.title")}
      summary={request.prompt}
      details={details}
      preview={preview}
      stage={stage}
      reason={stage === "rejected" ? said || undefined : reason}
      approve={{ label: approve?.label ?? t("approval.title"), icon: "check" }}
      confirm={request.prompt}
      decided={t(`outcome.${interaction.outcome ?? "declined"}`)}
      onApprove={
        approve && !disabled
          ? () => onAnswer({ interactionId, optionId: approve.id })
          : undefined
      }
      onReject={(text) => {
        if (!refuse || disabled) return
        if (!rejecting) return setRejecting(true)
        setReason(text)
        onAnswer({
          interactionId,
          optionId: refuse.id,
          ...(text ? { text } : {}),
        })
      }}
      onBack={() => setRejecting(false)}
    />
  )
}

/** eve's budget prompt: Continue starts a new usage window and resumes the turn, Stop cancels it. */
function BudgetCard({ interaction, onAnswer, disabled, usage }: Props) {
  const { request, interactionId } = interaction
  const options = request.options ?? []
  const go = options.find(isPrimary) ?? options[0]
  const stop = refusalOf(options)
  // Stop cancels the turn, and eve settles the prompt as withdrawn or interrupted rather than declined (the answer is
  // not kept): a budget prompt ends that way only when the person stopped the turn, here or with the composer's Stop.
  const stopped =
    interaction.outcome === "declined" ||
    interaction.outcome === "withdrawn" ||
    interaction.outcome === "interrupted" ||
    (stop !== undefined && interaction.answer?.optionId === stop.id)
  const stage =
    interaction.status === "open"
      ? "waiting"
      : stopped
        ? "stopped"
        : interaction.outcome === "accepted"
          ? "continued"
          : "ended"
  return (
    <UsageLimitCard
      // The figures are the chat's as it is now: they belong to the open prompt, not to one decided long ago.
      usage={stage === "waiting" ? usage : undefined}
      stage={stage}
      onContinue={
        go && !disabled
          ? () => onAnswer({ interactionId, optionId: go.id })
          : undefined
      }
      onStop={
        stop && !disabled
          ? () => onAnswer({ interactionId, optionId: stop.id })
          : undefined
      }
    />
  )
}

function RememberCard({ interaction, onAnswer, disabled }: Props) {
  const router = useRouter()
  const { request, interactionId } = interaction
  const options = request.options ?? []
  const save = options.find(isPrimary) ?? options[0]
  const skip = refusalOf(options)
  const input = interaction.call?.input
  const fields =
    input && typeof input === "object" && !Array.isArray(input)
      ? (input as { text?: unknown; category?: unknown })
      : null
  const memory = fields ? String(fields.text ?? request.prompt) : request.prompt
  const settled: MemoryStage =
    interaction.status === "open"
      ? "waiting"
      : interaction.outcome === "accepted" &&
          interaction.answer?.optionId !== skip?.id
        ? "saved"
        : "skipped"
  // Once eve settled it, the person can still change their mind here (B12): Undo forgets the fact, and "Save after
  // all" keeps a skipped one. Both act on the Memory page's data, not on the settled interaction.
  const [changed, setChanged] = useState<MemoryStage | null>(null)
  const [failed, setFailed] = useState(false)
  const [working, setWorking] = useState(false)
  const stage = changed ?? settled
  const change =
    (next: MemoryStage, act: () => Promise<{ ok: boolean }>) => async () => {
      if (working) return
      setWorking(true)
      setFailed(false)
      const result = await act().catch(() => ({ ok: false }))
      setWorking(false)
      if (result.ok) setChanged(next)
      else setFailed(true)
    }
  return (
    <SaveMemoryCard
      memory={memory}
      stage={stage}
      error={failed ? {} : undefined}
      onSave={
        disabled
          ? undefined
          : stage === "waiting" && save
            ? () => onAnswer({ interactionId, optionId: save.id })
            : stage === "skipped"
              ? change("saved", () =>
                  rememberAfterAll(memory, String(fields?.category ?? ""))
                )
              : undefined
      }
      onSkip={
        stage === "waiting" && skip && !disabled
          ? () => onAnswer({ interactionId, optionId: skip.id })
          : undefined
      }
      onUndo={
        stage === "saved" && !disabled
          ? change("skipped", () => undoRemembered(memory))
          : undefined
      }
      onOpenMemory={() => router.push("/settings/memory")}
    />
  )
}

function SignInCard({ interaction, onAnswer, disabled }: Props) {
  const t = useTranslations("Chat.interaction")
  const { request, interactionId } = interaction
  const [started, setStarted] = useState(false)
  const app = request.signIn?.displayName ?? request.signIn?.name ?? ""
  const url = request.signIn?.url ?? request.link?.url
  const skip = refusalOf(request.options ?? [])
  const stage: ConnectStage =
    interaction.status === "settled"
      ? "connected"
      : started
        ? "connecting"
        : "waiting"
  if (interaction.status === "settled" && interaction.outcome !== "accepted")
    return (
      <Trace>
        <TraceLine status="error">
          <TraceIcon>
            <Icon name="circle-alert" />
          </TraceIcon>
          <TraceTitle>
            {t("signIn.ended", {
              app,
              outcome: t(`outcome.${interaction.outcome ?? "failed"}`),
            })}
          </TraceTitle>
        </TraceLine>
      </Trace>
    )
  return (
    <ConnectCard
      prompt={{ app, reason: request.prompt, can: [], cannot: [] }}
      stage={stage}
      onConnect={() => {
        if (!url) return
        // The app's own sign-in, in its own tab: the chat stays, and the card turns to connected when eve hears back.
        window.open(url, "_blank", "noopener,noreferrer")
        setStarted(true)
      }}
      onSkip={
        skip && !disabled
          ? () => onAnswer({ interactionId, optionId: skip.id })
          : undefined
      }
    />
  )
}

const QUESTION = "answer"

function AskCard({ interaction, onAnswer, disabled }: Props) {
  const t = useTranslations("Chat.interaction")
  const { request, interactionId } = interaction
  const options = request.options ?? []
  if (interaction.status === "settled") {
    const chosen = options.find(
      (option) => option.id === interaction.answer?.optionId
    )
    const answer = chosen?.label ?? interaction.answer?.text
    return (
      <Trace>
        <TraceLine status={answer ? undefined : "error"}>
          <TraceIcon>
            <Icon name={answer ? "circle-check" : "circle-alert"} />
          </TraceIcon>
          <TraceTitle>
            {answer
              ? t("question.answeredWith", { answer })
              : t(`outcome.${interaction.outcome ?? "withdrawn"}`)}
          </TraceTitle>
        </TraceLine>
      </Trace>
    )
  }
  return (
    <QuestionCard
      title={request.title}
      questions={[
        {
          name: QUESTION,
          title: request.prompt,
          required: true,
          choices:
            options.length > 0
              ? options.map((option) => ({
                  value: option.id,
                  label: option.label,
                  detail: option.description,
                }))
              : undefined,
        },
      ]}
      onSubmit={(answers) => {
        if (disabled) return
        const value = (answers[QUESTION] ?? "").trim()
        if (!value) return
        const picked = options.find((option) => option.id === value)
        onAnswer(
          picked
            ? { interactionId, optionId: picked.id }
            : { interactionId, text: value }
        )
      }}
    />
  )
}
