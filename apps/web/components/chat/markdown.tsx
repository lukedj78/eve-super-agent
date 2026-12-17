"use client"

import { isValidElement, type ReactElement, type ReactNode } from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
import { Typeset } from "@eve-super-agent/ui/components/typography"

const plain = (node: ReactNode): string =>
  typeof node === "string"
    ? node
    : Array.isArray(node)
      ? node.map(plain).join("")
      : isValidElement(node)
        ? plain((node.props as { children?: ReactNode }).children)
        : ""

/**
 * A reply is markdown (GFM: tables, lists, task lists, strikethrough), typeset by the design's `chat` preset.
 * Fenced code becomes a CodeBlock with a copy button. Raw HTML is not rendered, and an image is shown as
 * its alt text only: a model can be made to write an image address that leaks what was said.
 */
export function Markdown({ text }: { text: string }) {
  const t = useTranslations("Chat.markdown")
  const components: Components = {
    pre: ({ children }) => {
      const code = children as ReactElement<{
        className?: string
        children?: ReactNode
      }>
      const value = plain(code?.props?.children).replace(/\n$/, "")
      const language = /language-([\w-]+)/.exec(
        code?.props?.className ?? ""
      )?.[1]
      return (
        // The CodeBlock has its own frame; Typeset must not style the <pre> inside it a second time.
        <div data-not-typeset>
          <CodeBlock>
            <CodeBlockHeader>
              <CodeBlockTitle>{language ?? t("code")}</CodeBlockTitle>
              <CodeBlockActions>
                <CodeBlockCopyButton
                  value={value}
                  aria-label={t("copy")}
                  labels={{ copy: t("copy"), copied: t("copied") }}
                />
              </CodeBlockActions>
            </CodeBlockHeader>
            <CodeBlockContent>{value}</CodeBlockContent>
          </CodeBlock>
        </div>
      )
    },
    // Typeset leaves the list markers to the browser, and the reset removes them: put them back, but not on a task list.
    ul: ({ className, children }) => (
      <ul
        className={
          className?.includes("contains-task-list")
            ? "list-none ps-0"
            : "list-disc"
        }
      >
        {children}
      </ul>
    ),
    ol: ({ children }) => <ol className="list-decimal">{children}</ol>,
    a: ({ href, children }) => (
      <Button
        variant="link"
        render={<a href={href} target="_blank" rel="noopener noreferrer" />}
      >
        {children}
      </Button>
    ),
    img: ({ alt }) => <span>{alt}</span>,
  }
  return (
    <Typeset preset="chat">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {text}
      </ReactMarkdown>
    </Typeset>
  )
}
