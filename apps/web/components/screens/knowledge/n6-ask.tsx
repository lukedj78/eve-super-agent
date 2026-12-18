"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Field } from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@eve-super-agent/ui/components/input-group"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import { Link } from "@/i18n/navigation"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { DOCUMENTS_PATH } from "./n1-documents"
import { SearchMode, type EmbeddingsInfo } from "./n5-indexing"

// N6 · Ask (/knowledge/ask): a question, and the passages of the reader's documents that answer it, each with its
// document and version. The search filters by what the reader may open inside the query, so a document they cannot
// open never shows, not even as "one matched" (the board's line, a leak, left out). Eve's written answer citing these
// passages arrives with the agent's retrieval tool.

export type AskPassage = {
  id: string
  documentId: string
  documentTitle: string
  version: number
  content: string
  matchedBy: readonly ("keyword" | "meaning")[]
}

/** A passage is cut to this many characters on the page; the document holds the rest. */
const QUOTE_CHARS = 420

export function AskView({
  question = "",
  passages = [],
  embeddings = { mode: "off" },
  error,
  onRetry,
  onAsk,
}: {
  /** The question asked; empty before the first. */
  question?: string
  passages?: readonly AskPassage[]
  embeddings?: EmbeddingsInfo
  error?: ScreenError
  onRetry?: () => void
  onAsk?: (question: string) => void
}) {
  const t = useTranslations("Screens.N6")
  return (
    <ScreenPage title={t("title")} description={t("description")}>
      <div className="grid w-full max-w-3xl gap-6">
        <AskField key={question} question={question} onAsk={onAsk} />
        {error ? (
          <ScreenErrorAlert
            error={error}
            onRetry={onRetry}
            title={t("errorTitle")}
          />
        ) : !question ? (
          <div className="grid gap-4">
            <ScreenEmpty
              icon="text-search"
              title={t("startTitle")}
              description={t("startDescription")}
            />
            <SearchMode embeddings={embeddings} />
          </div>
        ) : passages.length === 0 ? (
          <ScreenEmpty
            icon="search"
            title={t("nothingTitle")}
            description={t("nothingDescription")}
            action={
              <Button variant="outline" render={<Link href={DOCUMENTS_PATH} />}>
                {t("toDocuments")}
              </Button>
            }
          />
        ) : (
          <section aria-labelledby="ask-results" className="grid gap-3">
            <h2 id="ask-results" className="text-sm text-muted-foreground">
              {t("found", { count: passages.length, question })}
            </h2>
            {passages.map((passage, i) => (
              <Card key={passage.id} size="sm">
                <CardHeader>
                  <CardTitle>
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="font-mono text-caption text-muted-foreground">
                        [{i + 1}]
                      </span>
                      <span className="min-w-0 truncate">
                        {passage.documentTitle}
                      </span>
                      <Badge variant="outline">
                        {t("version", { version: passage.version })}
                      </Badge>
                    </span>
                  </CardTitle>
                  <CardAction>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("openDocument", {
                        title: passage.documentTitle,
                      })}
                      render={
                        <Link
                          href={`${DOCUMENTS_PATH}/${passage.documentId}`}
                        />
                      }
                    >
                      {t("open")}
                    </Button>
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-2">
                    <p className="text-sm text-pretty">
                      {passage.content.length > QUOTE_CHARS
                        ? `${passage.content.slice(0, QUOTE_CHARS).trimEnd()}…`
                        : passage.content}
                    </p>
                    <span className="text-caption text-muted-foreground">
                      {passage.matchedBy
                        .map((m) => t(`matched.${m}`))
                        .join(" · ")}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </section>
        )}
      </div>
    </ScreenPage>
  )
}

function AskField({
  question,
  onAsk,
}: {
  question: string
  onAsk?: (question: string) => void
}) {
  const t = useTranslations("Screens.N6")
  const [draft, setDraft] = useState(question)
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        const clean = draft.trim()
        if (clean) onAsk?.(clean)
      }}
    >
      <Field>
        <div className="flex w-full gap-2">
          <InputGroup className="min-w-0 flex-1">
            <InputGroupAddon>
              <InputGroupText>
                <Icon name="text-search" />
              </InputGroupText>
            </InputGroupAddon>
            <InputGroupInput
              name="q"
              aria-label={t("question")}
              placeholder={t("placeholder")}
              autoComplete="off"
              maxLength={500}
              value={draft}
              onValueChange={setDraft}
            />
          </InputGroup>
          <Button type="submit">{t("ask")}</Button>
        </div>
      </Field>
    </form>
  )
}

/** The shape of the loaded page: the field and three passages. */
export function AskSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid w-full max-w-3xl gap-6">
        <Skeleton shape="field" className="w-full" />
        <div className="grid gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Card key={i} size="sm">
              <CardContent>
                <div className="grid gap-3">
                  <Skeleton shape="line" className="h-4 w-56" />
                  <Skeleton shape="line" className="h-3.5 w-full" />
                  <Skeleton shape="line" className="h-3.5 w-4/5" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
