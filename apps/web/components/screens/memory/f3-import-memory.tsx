"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Checkbox } from "@eve-super-agent/ui/components/checkbox"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import { Field, FieldLabel } from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import type { MemoryCategory } from "./f1-personal-memory"

// F3 · Import memory (/settings/memory/import): a dialog over Personal memory (F1). The person pastes what another
// assistant remembers about them; Eve reads it and lists the facts it found, and nothing is saved until the person
// picks which to keep. Follows T6 (the vercel/eve copy imports inside the profile page and saves at once). Ours: the
// prompt to copy, the review with a checkbox a fact, facts Eve already knows left unticked, the lines it could not
// read said plainly, and the count on the Save button.

export type FoundMemory = {
  id: string
  text: string
  category: MemoryCategory
  checked: boolean
  /** Eve already knows it: shown, left unticked. */
  known?: boolean
}

/** paste: the empty box; reading: Eve reads the text; review: the facts to pick; saved: the import went through. */
export type ImportStep = "paste" | "reading" | "review" | "saved"

export function ImportMemoryDialog({
  open = true,
  step,
  text = "",
  found = [],
  unreadLines = [],
  savedCount = 0,
  failure,
  onOpenChange,
  onTextChange,
  onRead,
  onToggle,
  onSave,
  onDone,
}: {
  open?: boolean
  step: ImportStep
  text?: string
  found?: readonly FoundMemory[]
  /** Lines of the pasted text Eve could not read (the error of this dialog): the rest is still offered. */
  unreadLines?: readonly number[]
  savedCount?: number
  /** A read or a save that failed, by its key in Screens.F3.errors: the text and the choices stay as they were. */
  failure?: string | null
  onOpenChange?: (open: boolean) => void
  onTextChange?: (text: string) => void
  onRead?: () => void
  onToggle?: (id: string, checked: boolean) => void
  onSave?: () => void
  onDone?: () => void
}) {
  const t = useTranslations("Screens.F3")
  const chosen = found.filter((item) => item.checked).length
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange?.(next)}>
      <DialogContent
        closeLabel={t("close")}
        className="w-[min(600px,calc(100%-2rem))]"
        // The box to paste in, not the Copy button: what the person does first.
        initialFocus="textarea"
      >
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        {failure && (
          <Alert variant="destructive" inset live>
            <Icon name="circle-alert" />
            <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
          </Alert>
        )}
        {step === "saved" ? (
          <Alert variant="success" inset>
            <Icon name="circle-check" />
            <AlertTitle>{t("savedTitle", { count: savedCount })}</AlertTitle>
            <AlertDescription>{t("savedDescription")}</AlertDescription>
          </Alert>
        ) : step === "paste" ? (
          <div className="grid gap-4">
            <div className="grid gap-2">
              <span className="text-sm text-muted-foreground">
                {t("promptHint")}
              </span>
              <CodeBlock size="sm">
                <CodeBlockHeader>
                  <CodeBlockTitle>{t("promptTitle")}</CodeBlockTitle>
                  <CodeBlockActions>
                    <CodeBlockCopyButton
                      value={t("prompt")}
                      showLabel
                      size="xs"
                      labels={{ copy: t("copy"), copied: t("copied") }}
                    />
                  </CodeBlockActions>
                </CodeBlockHeader>
                <CodeBlockContent wrap>{t("prompt")}</CodeBlockContent>
              </CodeBlock>
            </div>
            <Field>
              <FieldLabel>{t("pasteLabel")}</FieldLabel>
              <Textarea
                rows={6}
                placeholder={t("pastePlaceholder")}
                value={text}
                onValueChange={(next) => onTextChange?.(next)}
              />
            </Field>
          </div>
        ) : (
          <div className="grid gap-4">
            {unreadLines.length > 0 && (
              <Alert variant="destructive" inset live>
                <Icon name="circle-alert" />
                <AlertTitle>
                  {t("unreadTitle", {
                    count: unreadLines.length,
                    lines: unreadLines.join(", "),
                  })}
                </AlertTitle>
                <AlertDescription>
                  {t("unreadDescription", { count: unreadLines.length })}
                </AlertDescription>
              </Alert>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-label">
                {step === "reading"
                  ? t("reading")
                  : t("found", { count: found.length })}
              </span>
              {step === "review" && (
                <span className="text-sm text-muted-foreground">
                  {t("chosen", { count: chosen })}
                </span>
              )}
            </div>
            {step === "reading" ? (
              <ImportMemorySkeleton />
            ) : (
              <ItemGroup>
                {found.map((item, index) => (
                  <Fragment key={item.id}>
                    {index > 0 && <ItemSeparator />}
                    <Item size="xs" nowrap>
                      <Checkbox
                        checked={item.checked}
                        aria-label={item.text}
                        onCheckedChange={(checked) =>
                          onToggle?.(item.id, checked === true)
                        }
                      />
                      <ItemContent>
                        <ItemTitle>{item.text}</ItemTitle>
                        <ItemDescription>
                          {t(`category.${item.category}`)}
                        </ItemDescription>
                      </ItemContent>
                      {item.known && (
                        <ItemActions>
                          <Badge variant="secondary">{t("known")}</Badge>
                        </ItemActions>
                      )}
                    </Item>
                  </Fragment>
                ))}
              </ItemGroup>
            )}
          </div>
        )}

        <DialogFooter>
          {step === "saved" ? (
            <Button onClick={onDone}>{t("done")}</Button>
          ) : (
            <>
              <Button variant="cancel" onClick={() => onOpenChange?.(false)}>
                {t("cancel")}
              </Button>
              {step === "paste" ? (
                <Button onClick={onRead}>
                  <Icon name="sparkles" />
                  {t("read")}
                </Button>
              ) : (
                <Button
                  pending={step === "reading"}
                  disabled={step === "review" && chosen === 0}
                  onClick={onSave}
                >
                  {t("save", { count: chosen })}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** While Eve reads the pasted text: the rows of facts it will offer, a box and two lines each. */
export function ImportMemorySkeleton() {
  return (
    <div aria-busy="true" className="grid gap-1">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-2">
          <Skeleton shape="box" className="size-[18px]" />
          <div className="grid flex-1 gap-1.5">
            <Skeleton shape="line" className="h-3.5 w-3/4" />
            <Skeleton shape="line" className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  )
}
