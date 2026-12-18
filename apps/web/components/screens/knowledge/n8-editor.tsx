"use client"

import { useTranslations } from "next-intl"
import { useEffect, useRef, useState, useTransition } from "react"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockLine,
} from "@eve-super-agent/ui/components/code-block"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  completeWikilink,
  openWikilinkAt,
} from "@eve-super-agent/ui/components/knowledge-graph-model"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import { Link } from "@/i18n/navigation"
import type { ActionResult } from "@/lib/settings/actions"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import {
  KnowledgeFailure,
  ok,
  VisibilityControl,
  type Act,
  type KnowledgeVisibility,
} from "./knowledge-parts"
import { WIKI_PATH, wikiHref, type WikiProposalItem } from "./wiki-parts"

// N8 · Edit a page (/knowledge/wiki/[slug]/edit, and /knowledge/wiki/new): the title, the tags and the Markdown, with
// [[ completing to the titles of other pages. Eve's proposed edits show as a diff against the page, to approve (a new
// version by Eve) or reject; Eve never changes a page by itself.

export type EditablePage = {
  id: string
  slug: string
  title: string
  body: string
  tags: readonly string[]
}

export type PageDraft = {
  title: string
  body: string
  tags: string[]
  visibility?: KnowledgeVisibility
}

type Completion = {
  id: string
  slug: string
  title: string
  tags: readonly string[]
}

const FIELD_ERRORS = new Set(["pageTitle", "titleTaken", "pageBody", "tags"])

export function WikiEditorView({
  page,
  proposals = [],
  error,
  completions: initialCompletions,
  onRetry,
  onSave = ok,
  onDecide = ok,
  onComplete,
  onSaved,
}: {
  /** The page to edit; null: a new page. */
  page: EditablePage | null
  proposals?: readonly WikiProposalItem[]
  error?: ScreenError
  /** Completions shown at once (a board). */
  completions?: readonly Completion[]
  onRetry?: () => void
  onSave?: (draft: PageDraft) => Promise<ActionResult & { slug?: string }>
  onDecide?: Act<[id: string, approve: boolean]>
  onComplete?: (typed: string) => Promise<readonly Completion[]>
  onSaved?: (slug: string) => void
}) {
  const t = useTranslations("Screens.N8")
  const w = useTranslations("Screens.wiki")
  const k = useTranslations("Screens.knowledge")
  const [title, setTitle] = useState(page?.title ?? "")
  const [body, setBody] = useState(page?.body ?? "")
  const [tags, setTags] = useState(page?.tags.join(", ") ?? "")
  const [visibility, setVisibility] = useState<KnowledgeVisibility>("workspace")
  const [caret, setCaret] = useState(0)
  const [completions, setCompletions] = useState<readonly Completion[]>(
    initialCompletions ?? []
  )
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const field = useRef<HTMLTextAreaElement>(null)
  const open = openWikilinkAt(body, caret)
  const query = open?.query
  const showCompletions = initialCompletions
    ? true
    : open !== null && completions.length > 0

  useEffect(() => {
    if (query === undefined || !onComplete) return
    let live = true
    const timer = setTimeout(() => {
      onComplete(query).then((found) => {
        if (live) setCompletions(found.filter((c) => c.id !== page?.id))
      })
    }, 120)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [query, onComplete, page?.id])

  const complete = (choice: string) => {
    const next = completeWikilink(body, caret, choice)
    if (!next) return
    setBody(next.text)
    setCaret(next.caret)
    requestAnimationFrame(() => {
      field.current?.focus()
      field.current?.setSelectionRange(next.caret, next.caret)
    })
  }

  const trackCaret = (event: { currentTarget: HTMLTextAreaElement }) =>
    setCaret(event.currentTarget.selectionStart ?? 0)

  const back = (
    <Button
      variant="ghost"
      size="sm"
      render={<Link href={page ? wikiHref(page.slug) : WIKI_PATH} />}
    >
      <Icon name="arrow-left" />
      {page ? page.title : t("back")}
    </Button>
  )

  if (error)
    return (
      <ScreenPage title={t("errorPageTitle")} back={back}>
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      </ScreenPage>
    )

  const fieldError = (key: string) =>
    failure === key ? <FieldError>{k(`errors.${key}`)}</FieldError> : null

  return (
    <ScreenPage
      title={page ? t("title", { title: page.title }) : t("newTitle")}
      back={back}
      description={t("description")}
    >
      <div className="grid w-full max-w-4xl gap-6">
        {proposals.map((proposal) => (
          <ProposalCard
            key={proposal.id}
            proposal={proposal}
            current={{ title: page?.title ?? "", body: page?.body ?? "" }}
            onDecide={onDecide}
          />
        ))}
        <Card>
          <form
            noValidate
            className="contents"
            onSubmit={(event) => {
              event.preventDefault()
              if (pending) return
              setFailure(null)
              if (!title.trim()) return setFailure("pageTitle")
              startTransition(async () => {
                const result = await onSave({
                  title: title.trim(),
                  body,
                  tags: tags
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter(Boolean),
                  ...(page ? {} : { visibility }),
                })
                if (!result.ok) return setFailure(result.error)
                if (result.slug) onSaved?.(result.slug)
              })
            }}
          >
            <CardContent>
              <FieldGroup>
                {failure && !FIELD_ERRORS.has(failure) && (
                  <KnowledgeFailure failure={failure} />
                )}
                <Field
                  invalid={failure === "pageTitle" || failure === "titleTaken"}
                >
                  <FieldLabel>{t("pageTitle")}</FieldLabel>
                  <Input
                    name="title"
                    maxLength={120}
                    autoComplete="off"
                    autoFocus={!page}
                    value={title}
                    onValueChange={(value) => {
                      setTitle(value)
                      if (failure) setFailure(null)
                    }}
                  />
                  <FieldDescription>{t("titleHint")}</FieldDescription>
                  {fieldError("pageTitle")}
                  {fieldError("titleTaken")}
                </Field>
                <Field invalid={failure === "pageBody"}>
                  <FieldLabel>{t("body")}</FieldLabel>
                  <Textarea
                    ref={field}
                    name="body"
                    rows={14}
                    value={body}
                    onValueChange={(value) => {
                      setBody(value)
                      if (failure) setFailure(null)
                    }}
                    onSelect={trackCaret}
                    onKeyUp={trackCaret}
                    onClick={trackCaret}
                    onKeyDown={(event) => {
                      if (
                        showCompletions &&
                        (event.key === "Tab" || event.key === "Enter") &&
                        completions[0]
                      ) {
                        event.preventDefault()
                        complete(completions[0].title)
                      }
                    }}
                    aria-describedby="wiki-body-hint"
                  />
                  <FieldDescription id="wiki-body-hint">
                    {t("bodyHint")}
                  </FieldDescription>
                  {fieldError("pageBody")}
                </Field>
                {showCompletions && (
                  // Inside the form's card: a soft section, not a card in a card.
                  <div className="grid gap-1 rounded-md bg-muted p-2">
                    <p className="px-2 pt-1 text-xs text-muted-foreground">
                      {t("linkTo")}
                    </p>
                    <ItemGroup>
                      {completions.map((choice) => (
                        <Item
                          key={choice.id}
                          size="row"
                          render={
                            <button
                              type="button"
                              onClick={() => complete(choice.title)}
                            />
                          }
                        >
                          <Icon name="file-text" />
                          <ItemContent>
                            <ItemTitle>{choice.title}</ItemTitle>
                            {choice.tags[0] && (
                              <ItemDescription>
                                {choice.tags[0]}
                              </ItemDescription>
                            )}
                          </ItemContent>
                        </Item>
                      ))}
                    </ItemGroup>
                  </div>
                )}
                <Field invalid={failure === "tags"}>
                  <FieldLabel>{t("tags")}</FieldLabel>
                  <Input
                    name="tags"
                    autoComplete="off"
                    placeholder={t("tagsPlaceholder")}
                    value={tags}
                    onValueChange={setTags}
                  />
                  <FieldDescription>{t("tagsHint")}</FieldDescription>
                  {fieldError("tags")}
                </Field>
                {!page && (
                  <Field>
                    <FieldLabel id="page-visibility">
                      {k("visibleTo")}
                    </FieldLabel>
                    <VisibilityControl
                      labelledBy="page-visibility"
                      value={visibility}
                      onChange={setVisibility}
                    />
                  </Field>
                )}
              </FieldGroup>
            </CardContent>
            <CardFooter className="justify-end">
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  render={
                    <Link href={page ? wikiHref(page.slug) : WIKI_PATH} />
                  }
                >
                  {w("cancel")}
                </Button>
                <Button type="submit" pending={pending}>
                  {page ? t("save") : t("create")}
                </Button>
              </div>
            </CardFooter>
          </form>
        </Card>
      </div>
    </ScreenPage>
  )
}

type DiffLine = { kind: "same" | "added" | "removed"; text: string }

/** Lines removed and added from one text to the next (longest common subsequence). */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split("\n")
  const b = after.split("\n")
  const table = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0)
  )
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i]![j] =
        a[i] === b[j]
          ? table[i + 1]![j + 1]! + 1
          : Math.max(table[i + 1]![j]!, table[i]![j + 1]!)
  const out: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ kind: "same", text: a[i]! })
      i++
      j++
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!)
      out.push({ kind: "removed", text: a[i++]! })
    else out.push({ kind: "added", text: b[j++]! })
  }
  while (i < a.length) out.push({ kind: "removed", text: a[i++]! })
  while (j < b.length) out.push({ kind: "added", text: b[j++]! })
  return out
}

/** Unchanged lines more than two away from a change fold away. */
function around(lines: DiffLine[]) {
  return lines.filter((line, i) =>
    line.kind !== "same"
      ? true
      : lines.slice(Math.max(0, i - 2), i + 3).some((l) => l.kind !== "same")
  )
}

function ProposalCard({
  proposal,
  current,
  onDecide,
}: {
  proposal: WikiProposalItem
  current: { title: string; body: string }
  onDecide: Act<[id: string, approve: boolean]>
}) {
  const t = useTranslations("Screens.N8")
  const w = useTranslations("Screens.wiki")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const lines = around(diffLines(current.body, proposal.body ?? ""))
  const decide = (approve: boolean) => {
    setFailure(null)
    startTransition(async () => {
      const result = await onDecide(proposal.id, approve)
      if (!result.ok) setFailure(result.error)
    })
  }
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t("proposal")}</CardTitle>
        <CardAction>
          <Badge variant="violet">{t("waiting")}</Badge>
        </CardAction>
        <CardDescription>
          {proposal.reason ?? t("proposedAt", { when: proposal.created })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3">
          <KnowledgeFailure failure={failure} />
          {proposal.title !== current.title && (
            <p className="text-sm">
              {t("renames", { from: current.title, to: proposal.title })}
            </p>
          )}
          <CodeBlock tone="status">
            <CodeBlockContent wrap aria-label={t("changes")}>
              {lines.length === 0 ? (
                <CodeBlockLine>{t("noChange")}</CodeBlockLine>
              ) : (
                lines.map((line, i) => (
                  <CodeBlockLine
                    key={i}
                    variant={line.kind === "same" ? "default" : line.kind}
                  >
                    {line.text}
                  </CodeBlockLine>
                ))
              )}
            </CodeBlockContent>
          </CodeBlock>
        </div>
      </CardContent>
      <CardFooter>
        <div className="flex gap-3">
          <Button
            variant="outline"
            pending={pending}
            onClick={() => decide(false)}
          >
            {w("reject")}
          </Button>
          <Button
            variant="outline"
            pending={pending}
            onClick={() => decide(true)}
          >
            <Icon name="check" />
            {t("approve")}
          </Button>
        </div>
      </CardFooter>
    </Card>
  )
}

/** The shape of the loaded page: the form. */
export function WikiEditorSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid w-full max-w-4xl gap-6">
        <Card>
          <CardContent>
            <div className="grid gap-4">
              <Skeleton shape="line" className="h-3.5 w-16" />
              <Skeleton shape="field" className="w-full" />
              <Skeleton shape="line" className="h-3.5 w-16" />
              <Skeleton shape="field" className="h-72 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
