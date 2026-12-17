"use client"

import { useState } from "react"

import { AgentAttribution, AgentAttributionAuthor, AgentAttributionConfidence, AgentAttributionVerified } from "@eve-super-agent/ui/components/agent-attribution"
import { Attachment, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from "@eve-super-agent/ui/components/attachment"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent, BubbleGroup } from "@eve-super-agent/ui/components/bubble"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@eve-super-agent/ui/components/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
import { ConversationBar } from "@eve-super-agent/ui/components/conversation-bar"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { LiveWaveform } from "@eve-super-agent/ui/components/live-waveform"
import { Message, MessageContent, MessageGroup } from "@eve-super-agent/ui/components/message"
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@eve-super-agent/ui/components/message-scroller"
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from "@eve-super-agent/ui/components/trace"
import { Typeset } from "@eve-super-agent/ui/components/typography"
import { Block as ApprovalCards } from "@/components/blocks/approval-card-01/block"
import { Block as ChoiceCards } from "@/components/blocks/choice-cards-01/block"
import { Chat } from "@/components/blocks/chat-01/chat"
import AgentApproval01 from "@/components/agent-approval-variant-01"
import Questionnaire01 from "@/components/questionnaire-01"

import { Caption, Demo, Section } from "../demo"

function Conversation() {
  return (
    <div className="flex flex-col gap-4">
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
    </div>
  )
}

function Bubbles() {
  return (
    <div className="flex flex-col gap-3">
      <Caption>Bubble variants</Caption>
      <BubbleGroup>
        <Bubble variant="muted">
          <BubbleContent>muted: the person&apos;s own message</BubbleContent>
        </Bubble>
        <Bubble variant="secondary">
          <BubbleContent>secondary</BubbleContent>
        </Bubble>
        <Bubble variant="tinted">
          <BubbleContent>tinted</BubbleContent>
        </Bubble>
        <Bubble variant="outline">
          <BubbleContent>outline</BubbleContent>
        </Bubble>
        <Bubble variant="destructive">
          <BubbleContent>destructive</BubbleContent>
        </Bubble>
      </BubbleGroup>
      <Caption>Message group</Caption>
      <MessageGroup>
        <Message>
          <MessageContent>
            <Typeset preset="chat">
              <p>An agent&apos;s reply sits on the page, with no bubble.</p>
            </Typeset>
          </MessageContent>
        </Message>
      </MessageGroup>
    </div>
  )
}

function Scroller() {
  return (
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
  )
}

function Files() {
  return (
    <div className="flex flex-col gap-3">
      <Attachment>
        <AttachmentMedia>
          <Icon name="file-text" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>Q4-renewals.pdf</AttachmentTitle>
          <AttachmentDescription>PDF · 1.2 MB</AttachmentDescription>
        </AttachmentContent>
      </Attachment>
      <Attachment state="uploading">
        <AttachmentMedia>
          <Icon name="file-text" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>contacts.csv</AttachmentTitle>
          <AttachmentDescription>Uploading…</AttachmentDescription>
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
        <AttachmentActions>
          <Button variant="ghost" size="icon-xs" aria-label="Remove">
            <Icon name="x" />
          </Button>
        </AttachmentActions>
      </Attachment>
    </div>
  )
}

function Voice() {
  const [muted, setMuted] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <ConversationBar state="listening" muted={muted} onMutedChange={setMuted} onStart={() => {}} onEnd={() => {}} />
      <LiveWaveform processing height={48} />
    </div>
  )
}

function Code() {
  return (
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
        <CodeBlockLine variant="removed">{"await send(summary)"}</CodeBlockLine>
      </CodeBlockContent>
    </CodeBlock>
  )
}

function Approval() {
  return (
    <div className="flex flex-col gap-4">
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
        <CardContent>
          <AgentAttribution>
            <AgentAttributionAuthor initials="EV">Eve</AgentAttributionAuthor>
            <AgentAttributionConfidence value={0.92} label="Eve's confidence" />
            <AgentAttributionVerified verified>Verified</AgentAttributionVerified>
          </AgentAttribution>
        </CardContent>
      </Card>
    </div>
  )
}

export function Agent() {
  return (
    <Section
      id="agent"
      title="Agent and chat components"
      description="The chat parts, the approval card (the yellow is its one primary action), voice, and the blocks they assemble into."
    >
      <Demo title="Message, trace, bubble" items={["message", "trace", "bubble"]}>
        <Conversation />
      </Demo>
      <Demo title="Bubble variants" items={["bubble", "message"]}>
        <Bubbles />
      </Demo>
      <Demo title="Message scroller" items={["message-scroller"]}>
        <Scroller />
      </Demo>
      <Demo title="Attachments" items={["attachment"]}>
        <Files />
      </Demo>
      <Demo title="Code block" items={["code-block"]}>
        <Code />
      </Demo>
      <Demo title="Voice bar and waveform" items={["conversation-bar", "live-waveform"]}>
        <Voice />
      </Demo>
      <Demo title="Approval in the chat" items={["agent-attribution", "card"]}>
        <Approval />
      </Demo>
      <Demo title="Confirm a sensitive step" items={["agent-approval-variant-01"]}>
        <AgentApproval01 />
      </Demo>
      <Demo title="Questionnaire" items={["questionnaire", "questionnaire-01"]}>
        <Questionnaire01 />
      </Demo>
      <Demo title="Approval card" items={["approval-card-01"]} wide>
        <ApprovalCards />
      </Demo>
      <Demo title="Choice cards" items={["choice-cards-01"]} wide>
        <ChoiceCards />
      </Demo>
      <Demo title="Chat" items={["chat-01"]} wide>
        <div className="h-[34rem]">
          <Chat resetKey={0} />
        </div>
      </Demo>
    </Section>
  )
}
