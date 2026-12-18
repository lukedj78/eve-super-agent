"use client"

import type { ReactNode } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@eve-super-agent/ui/components/alert-dialog"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
import { Card } from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { confirmText } from "@/components/agent/confirm-text"

// Parts the screens of area F share (components/screens/memory): who wrote something (a person or Eve), the
// confirmation before something is forgotten or rolled back, and the skeleton of a card of rows.

/** Who wrote a memory, a version or a note: a person by name, or Eve. */
export type Author = { name: string; agent?: boolean }

export function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
}

/** A small avatar and the name: Eve's mark is the sparkles. */
export function AuthorLabel({ author }: { author: Author }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar size="sm" aria-hidden="true">
        <AvatarFallback>
          {author.agent ? <Icon name="sparkles" /> : initials(author.name)}
        </AvatarFallback>
      </Avatar>
      <span className="truncate">{author.name}</span>
    </span>
  )
}

/** The question before an action that cannot be taken back without effort: forget, delete, roll back. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive,
  onConfirm,
  onOpenChange,
}: {
  open: boolean
  title: ReactNode
  description: ReactNode
  confirmLabel: ReactNode
  cancelLabel: ReactNode
  destructive?: boolean
  onConfirm?: () => void
  onOpenChange?: (open: boolean) => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => onOpenChange?.(next)}>
      <AlertDialogContent variant={destructive ? "destructive" : "default"}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            // Eve presses this only after the person allows it, in the words of the dialog's own question.
            data-agent-confirm={
              typeof title === "string" ? confirmText(title) : undefined
            }
            variant={destructive ? "destructive" : "default"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** A card of rows while it loads: two lines a row (title and detail) and an optional mark at the end. */
export function RowsCardSkeleton({
  rows = 5,
  trailing = "pill",
  head = false,
}: {
  rows?: number
  trailing?: "pill" | "actions" | "none"
  /** The card's head: a title and its line, or the title alone. */
  head?: boolean | "title"
}) {
  return (
    <Card size="sm">
      {head && (
        <div className="grid gap-1.5">
          <Skeleton shape="line" className="h-3.5 w-32" />
          {head !== "title" && <Skeleton shape="line" className="h-3 w-48" />}
        </div>
      )}
      <ItemGroup bleed>
        {Array.from({ length: rows }, (_, i) => (
          <Item key={i} size="row">
            <ItemContent>
              <Skeleton shape="line" className="h-3.5 w-3/5" />
              <Skeleton shape="line" className="h-3 w-2/5" />
            </ItemContent>
            {trailing === "pill" && (
              <ItemActions>
                <Skeleton shape="pill" className="h-5 w-16" />
              </ItemActions>
            )}
            {trailing === "actions" && (
              <ItemActions>
                <Skeleton shape="box" className="size-8" />
                <Skeleton shape="box" className="size-8" />
              </ItemActions>
            )}
          </Item>
        ))}
      </ItemGroup>
    </Card>
  )
}
