"use client"

import { Attachment, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from "@eve-super-agent/ui/components/attachment"
import { AgentExternalLink } from "@eve-super-agent/ui/components/agent-link"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@eve-super-agent/ui/components/card"
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockLine, CodeBlockTitle } from "@eve-super-agent/ui/components/code-block"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { FileInput, FileInputList, FileInputTrigger } from "@eve-super-agent/ui/components/file-input"
import { Marker, MarkerContent } from "@eve-super-agent/ui/components/marker"
import { Message, MessageContent } from "@eve-super-agent/ui/components/message"
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@eve-super-agent/ui/components/message-scroller"
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from "@eve-super-agent/ui/components/trace"
import { Typeset } from "@eve-super-agent/ui/components/typography"

import { ConversationSkeleton } from "@/components/chat/conversation-skeleton"
import { SkeletonGroup } from "@eve-super-agent/ui/components/skeleton"

import { Caption, Demo, Section } from "../demo"

export function Chat() {
  return (
    <Section id="chat" title="Chat and agent" description="The parts of the chat screen: messages, steps, approvals, files and code.">
      <Demo title="Message and steps" items={["message", "bubble", "trace", "typography"]}>
        <Message align="end">
          <MessageContent>
            <Bubble align="end" variant="muted">
              <BubbleContent>Summarise this week</BubbleContent>
            </Bubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageContent>
            <Trace>
              <TraceLine>
                <TraceIcon>
                  <Icon name="circle-check" />
                </TraceIcon>
                <TraceTitle>search_orders · done</TraceTitle>
              </TraceLine>
              <TraceLine status="running">
                <TraceIcon>
                  <Icon name="loader-circle" />
                </TraceIcon>
                <TraceTitle>read_calendar · running</TraceTitle>
              </TraceLine>
              <TraceLine status="error">
                <TraceIcon>
                  <Icon name="circle-alert" />
                </TraceIcon>
                <TraceTitle>send_email · failed</TraceTitle>
              </TraceLine>
              <TraceCollapsible>
                <TraceCollapsibleTrigger>
                  <TraceLine>
                    <TraceIcon>
                      <Icon name="circle-check" />
                    </TraceIcon>
                    <TraceTitle>Thought for 4 seconds</TraceTitle>
                  </TraceLine>
                </TraceCollapsibleTrigger>
                <TraceCollapsibleContent>Two orders are late and one approval is waiting.</TraceCollapsibleContent>
              </TraceCollapsible>
            </Trace>
            <Typeset preset="chat">
              <p>Three tasks finished, two waiting.</p>
            </Typeset>
          </MessageContent>
        </Message>
      </Demo>
      <Demo title="Approval in the chat" items={["card", "badge"]}>
        <Card size="sm">
          <CardHeader>
            <Badge variant="warning" size="sm" className="justify-self-start">
              waiting for approval
            </Badge>
            <CardTitle>Send this message?</CardTitle>
            <CardDescription>Sends the message to client@example.com.</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline">Reject</Button>
            <Button>Approve and send</Button>
          </CardFooter>
        </Card>
        <Card size="sm">
          <CardHeader>
            <Badge variant="success" size="sm" className="justify-self-start">
              approved
            </Badge>
            <CardTitle>Message sent</CardTitle>
          </CardHeader>
        </Card>
      </Demo>
      <Demo title="Attachments and code" items={["attachment", "code-block"]}>
        <Caption>Attachment</Caption>
        <Attachment>
          <AttachmentMedia>
            <Icon name="file-text" />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>Q4-renewals.pdf</AttachmentTitle>
            <AttachmentDescription>PDF · 1.2 MB</AttachmentDescription>
          </AttachmentContent>
        </Attachment>
        <Attachment state="error">
          <AttachmentMedia>
            <Icon name="file-text" />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>notes.docx</AttachmentTitle>
            <AttachmentDescription>Too large</AttachmentDescription>
          </AttachmentContent>
        </Attachment>
        <Caption>Code block</Caption>
        <CodeBlock>
          <CodeBlockHeader>
            <CodeBlockTitle>send-summary.ts</CodeBlockTitle>
            <CodeBlockActions shown="always">
              <CodeBlockCopyButton value="await send(summary)" />
            </CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent lineNumbers>
            <CodeBlockLine>{"const summary = await eve.summarise(week)"}</CodeBlockLine>
            <CodeBlockLine variant="added">{"await approve(summary)"}</CodeBlockLine>
          </CodeBlockContent>
        </CodeBlock>
      </Demo>
      <Demo title="Conversation loading" items={["skeleton"]}>
        <SkeletonGroup label="Opening the chat">
          <ConversationSkeleton />
        </SkeletonGroup>
      </Demo>
      <Demo title="Conversation scroller" items={["message-scroller"]}>
        <MessageScrollerProvider>
          <MessageScroller className="h-56">
            <MessageScrollerViewport aria-label="Sample conversation">
              <MessageScrollerContent>
                {["Plan the launch", "Drafting a checklist…", "Add a week of buffer", "Done. Buffer added."].map((text, at) => (
                  <MessageScrollerItem key={text} messageId={String(at)}>
                    <Message align={at % 2 === 0 ? "end" : undefined}>
                      <MessageContent>
                        <Bubble align={at % 2 === 0 ? "end" : "start"} variant={at % 2 === 0 ? "muted" : "ghost"}>
                          <BubbleContent>{text}</BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                ))}
              </MessageScrollerContent>
            </MessageScrollerViewport>
          </MessageScroller>
        </MessageScrollerProvider>
      </Demo>
      <Demo title="Notes, links and files to send" items={["marker", "agent-link", "file-input"]}>
        <Marker variant="separator">
          <MarkerContent>Yesterday</MarkerContent>
        </Marker>
        <Marker role="status">
          <MarkerContent>
            <span className="c-shimmer">Catching up with the reply</span>
          </MarkerContent>
        </Marker>
        <Typeset preset="chat">
          <p>
            Read the <AgentExternalLink href="https://vercel.com/templates/eve">Eve templates</AgentExternalLink> for ideas.
          </p>
        </Typeset>
        <FileInput multiple defaultValue={[new File(["notes"], "notes.txt", { type: "text/plain" })]}>
          <FileInputTrigger>Attach files</FileInputTrigger>
          <FileInputList aria-label="Files to send" />
        </FileInput>
      </Demo>
    </Section>
  )
}
