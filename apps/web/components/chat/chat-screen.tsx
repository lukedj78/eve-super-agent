"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { useLocale, useTranslations } from "next-intl"
import { activeTurn, usage as usageOf } from "eve/events"
import { useEveAgent } from "eve/react"
import { Marker, MarkerContent } from "@eve-super-agent/ui/components/marker"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemIcon,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@eve-super-agent/ui/components/empty"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { SkeletonGroup } from "@eve-super-agent/ui/components/skeleton"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@eve-super-agent/ui/components/message-scroller"

import { AppTopBar } from "@/components/app/app-top-bar"
import { TurnToast } from "@/components/screens/chat/b13-error-toast"
import { Link } from "@/i18n/navigation"
import {
  saveChat,
  setActiveChat,
  startNewChat,
  useChats,
} from "@/lib/chat-history"
import {
  isSharing,
  noteChat,
  shareCopy,
  stopSharing,
} from "@/lib/chats/actions"
import { inspectTurns } from "@/lib/chat/inspect"
import { stepsOf, subtasksOf } from "@/lib/chat/activity"
import { ActivitySheet } from "@/components/screens/chat/b2-activity"
import { SetupBlockerAlert } from "@/components/screens/chat/b11-setup-blocker"
import {
  ConnectionsMenu,
  type ChatConnection,
} from "@/components/screens/chat/b10-connections-menu"
import { useChatApps } from "@/lib/chat/apps"

import {
  type Device,
  type DeviceChoice,
  DevicePicker,
} from "@/components/screens/chat/b1-device-picker"

import { Composer } from "./composer"
import { ConversationSkeleton } from "./conversation-skeleton"
import { MessageView, type Answer } from "./message-view"

const suggestions = ["summary", "reply", "plan"] as const

export type ChatSetup = {
  manager: boolean
  admin: string
  workspace: string
  /** No AI provider can carry the workspace's chat (B11, the board's case). */
  noProvider?: boolean
}

/**
 * B11: whether eve's agent service fails its health check (not deployed, not running, or failing). Asked once, on a
 * new chat; a browser that is offline is told so by the toast instead.
 */
function useAgentDown(check: boolean) {
  const [down, setDown] = useState(false)
  useEffect(() => {
    if (!check) return
    let live = true
    fetch("/eve/v1/health", { cache: "no-store" })
      .then((response) => response.ok)
      .catch(() => false)
      .then((ok) => {
        if (live && !ok && navigator.onLine) setDown(true)
      })
    return () => {
      live = false
    }
  }, [check])
  return down
}

/** The conversation's column: 768px at most, centred in the panel, with the page gutter (DESIGN.md, Top bar). */
const COLUMN = "mx-auto box-border w-full max-w-[768px] px-6 max-md:px-4"

const subscribeOnline = (change: () => void) => {
  window.addEventListener("online", change)
  window.addEventListener("offline", change)
  return () => {
    window.removeEventListener("online", change)
    window.removeEventListener("offline", change)
  }
}

/** Morning until noon, afternoon until six, then evening: the greeting of a new chat, in the person's own time. */
function partOfDay() {
  const hour = new Date().getHours()
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"
}

/** A file as eve takes it in a message: inline, as a data: URL. */
const filePart = (file: File) =>
  new Promise<{
    type: "file"
    mediaType: string
    filename: string
    data: string
  }>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () =>
      resolve({
        type: "file",
        mediaType: file.type || "application/octet-stream",
        filename: file.name,
        data: String(reader.result),
      })
    reader.readAsDataURL(file)
  })
const TITLE_LENGTH = 80

/**
 * The chat (wireframes B1 and B2): one `useEveAgent` session, streamed, with approvals and questions
 * drawn in the conversation where the turn asked them. The browser talks to /eve/v1 on this origin;
 * `withEve` forwards that to apps/agent.
 *
 * Without `sessionId` it is a new chat. The session is created by the first message, and the address
 * then becomes /chat/{id}. With `sessionId` (T-11) it reopens that session: the hook replays it from the
 * start and follows a reply that is still running, while `status` is "resuming".
 */
export function ChatScreen({
  sessionId,
  name,
  workspace,
  draft,
  inspector = false,
  setup,
  connections,
  device: initialDevice,
}: {
  sessionId?: string
  name?: string | undefined
  workspace?: string | undefined
  /** A first message to start from, not sent until the person sends it. */
  draft?: string | undefined
  /** An owner or admin reads each turn's stream under its reply (B16). */
  inspector?: boolean
  /** On a new chat: who can fix a workspace whose agent does not answer (B11). */
  setup?: ChatSetup | undefined
  /** The person's apps for the composer's connections menu (B10). */
  connections?: readonly ChatConnection[] | undefined
  /** Where Eve works in this chat (B1), while the workspace has the browser module on. */
  device?: DeviceChoice | null | undefined
}) {
  const t = useTranslations("Chat")
  const locale = useLocale()
  const known = useRef(sessionId)
  const firstText = useRef<string | null>(null)
  const [device, setDevice] = useState(initialDevice?.value ?? "auto")
  // Read when the session starts, after the first send: the choice of that moment, not of the first render.
  const chosen = useRef<Device | undefined>(
    initialDevice ? initialDevice.value : undefined
  )
  // The apps turned off in this chat go with each message, so Eve offers none of their tools (B10).
  const appsOff = useRef<readonly string[]>([])
  const agent = useEveAgent({
    prepareSend: (turn) =>
      turn.message !== undefined && appsOff.current.length > 0
        ? { ...turn, clientContext: { appsOff: [...appsOff.current] } }
        : turn,
    ...(sessionId
      ? { initialSession: { sessionId, streamIndex: 0 }, resume: true }
      : {}),
    onSessionChange: (session) => {
      if (!session || session.sessionId === known.current) return
      known.current = session.sessionId
      saveChat(session.sessionId, firstText.current ?? "")
      void noteChat(
        session.sessionId,
        firstText.current ?? "",
        true,
        chosen.current
      )
      setActiveChat(session.sessionId)
      // Change the address with the browser's own replaceState, not Next's router: the router would
      // mount the /chat/[id] page anew and cut off the reply that is streaming (eve's Next.js guide).
      History.prototype.replaceState.call(
        window.history,
        window.history.state,
        "",
        `/${locale}/chat/${encodeURIComponent(session.sessionId)}`
      )
    },
  })
  const chats = useChats()
  const noProvider = !sessionId && Boolean(setup?.noProvider)
  const agentDown = useAgentDown(!sessionId && Boolean(setup) && !noProvider)
  const blocked = noProvider || agentDown
  const tBlocker = useTranslations("Screens.B11")
  const none = t("message.none")
  const inspections = useMemo(
    () => (inspector ? inspectTurns(agent.events, locale, none) : null),
    [inspector, agent.events, locale, none]
  )
  // A turn can show as several agent messages; its inspector sits under the last one.
  const lastOfTurn = useMemo(() => {
    const last = new Map<string, string>()
    for (const message of agent.messages) {
      const turnId = message.metadata?.turnId
      if (message.role === "assistant" && turnId) last.set(turnId, message.id)
    }
    return last
  }, [agent.messages])
  const id = agent.session?.sessionId ?? sessionId
  const apps = useChatApps(id)
  useEffect(() => {
    appsOff.current = apps.off
  }, [apps.off])
  const entry = id ? chats?.find((chat) => chat.id === id) : undefined
  const turn = activeTurn(agent.view)
  // What the chat has spent, for the usage-limit card (B2): new input (cache reads are replayed history), output, cost.
  const spent = usageOf(agent.view).total
  const usage = {
    input: spent.inputTokens - spent.cacheReadTokens,
    output: spent.outputTokens,
    ...(spent.costUsd === undefined ? {} : { costUsd: spent.costUsd }),
  }
  const busy = agent.status === "busy"
  const resuming = agent.status === "resuming"
  // A saved chat that, once caught up, has no messages: eve has no session at this address.
  const seenResuming = useRef(false)
  const [caughtUp, setCaughtUp] = useState(false)
  useEffect(() => {
    if (agent.status === "resuming") seenResuming.current = true
    else if (seenResuming.current) setCaughtUp(true)
  }, [agent.status])
  // eve answers 404 for a session it does not have, and the client keeps asking for a while in case the
  // session is only just being created. A chat that opened with no message after this long is not there.
  const [stalled, setStalled] = useState(false)
  const waiting = Boolean(sessionId) && resuming && agent.messages.length === 0
  useEffect(() => {
    if (!waiting) return
    const timer = window.setTimeout(() => setStalled(true), 8000)
    return () => window.clearTimeout(timer)
  }, [waiting])
  const missing =
    Boolean(sessionId) && (caughtUp || stalled) && agent.messages.length === 0
  const empty = agent.messages.length === 0 && !resuming
  const userText = agent.messages
    .find((message) => message.role === "user")
    ?.parts.flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join(" ")
    .slice(0, TITLE_LENGTH)

  // The list marks the chat on screen; leaving clears it.
  useEffect(() => {
    setActiveChat(sessionId ?? null)
    return () => setActiveChat(null)
  }, [sessionId])

  // A chat opened from a link this browser has not seen: add it to the list once its first message is here.
  useEffect(() => {
    if (id && chats !== null && !entry && userText) saveChat(id, userText)
  }, [id, chats, entry, userText])

  const send = async (text: string, files: File[] = []) => {
    firstText.current ??= (text || files[0]?.name || "").slice(0, TITLE_LENGTH)
    if (known.current) {
      saveChat(known.current, firstText.current)
      void noteChat(known.current, firstText.current, true)
    }
    if (files.length === 0) {
      void agent.send(text)
      return
    }
    const parts = await Promise.all(files.map(filePart))
    void agent.send([
      ...(text ? [{ type: "text" as const, text }] : []),
      ...parts,
    ])
  }
  const answer = (value: Answer) => void agent.respond([value])
  // A reply that broke off, or a browser with no network, is a toast (B13): the conversation itself is fine.
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  )
  const lastText = [...agent.messages]
    .reverse()
    .find((message) => message.role === "user")
    ?.parts.flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("\n\n")
  const retry = useCallback(() => {
    if (lastText) void agent.send(lastText)
  }, [agent, lastText])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppTopBar
        crumbs={[
          { label: t("crumb"), href: "/chat" },
          { label: entry?.title || t("title") },
        ]}
        actions={
          id && agent.messages.length > 0 ? (
            <>
              <ActivitySheet
                activity={{
                  usage,
                  steps: stepsOf(agent.view),
                  subtasks: subtasksOf(agent.view),
                }}
              />
              <ShareMenu
                id={id}
                title={entry?.title || userText || ""}
                turns={() => turnsOf(agent.messages)}
              />
            </>
          ) : undefined
        }
      />
      {missing ? (
        <div className="grid flex-1 place-items-center p-6">
          <Empty>
            <EmptyHeader>
              <EmptyTitle render={<h2 />}>{t("error.openTitle")}</EmptyTitle>
              <EmptyDescription>{t("error.openDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                variant="outline"
                render={<Link href="/chat" />}
                onClick={startNewChat}
              >
                {t("list.new")}
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      ) : resuming && agent.messages.length === 0 ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <div className={`${COLUMN} py-6`}>
            <SkeletonGroup label={t("loading")}>
              <ConversationSkeleton />
            </SkeletonGroup>
          </div>
        </div>
      ) : empty ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className={`${COLUMN} grid gap-4 pt-10 max-md:pt-6`}>
            <div className="grid gap-1">
              <h1
                className="m-0 text-(length:--text-heading) leading-(--leading-heading) font-(--font-weight-heading) md:text-(length:--text-heading-lg) md:leading-(--leading-heading-lg)"
                suppressHydrationWarning
              >
                {name ? t(`greetings.${partOfDay()}`, { name }) : t("greeting")}
              </h1>
              <p className="m-0 text-muted-foreground">
                {workspace ? t("workOn", { workspace }) : t("hint")}
              </p>
            </div>
            {blocked && setup ? (
              <SetupBlockerAlert
                blocker={setup}
                role={setup.manager ? "admin" : "member"}
                reason={noProvider ? "provider" : "agent"}
                setupHref={noProvider ? "/admin/providers" : "/admin/setup"}
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((key) => (
                  <Button
                    key={key}
                    variant="outline"
                    size="sm"
                    onClick={() => void send(t(`suggestions.${key}.prompt`))}
                  >
                    {t(`suggestions.${key}.label`)}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <MessageScrollerProvider>
          <MessageScroller className="flex-1">
            <MessageScrollerViewport aria-label={t("conversation")}>
              <div className={`${COLUMN} py-6`}>
                <MessageScrollerContent>
                  {agent.messages.map((message, index) => (
                    <MessageScrollerItem
                      key={message.id}
                      messageId={message.id}
                      scrollAnchor={message.role === "user"}
                    >
                      <MessageView
                        message={message}
                        onAnswer={answer}
                        onSay={(text) => void send(text)}
                        answering={resuming}
                        usage={usage}
                        latest={index === agent.messages.length - 1}
                        inspection={
                          message.metadata?.turnId &&
                          lastOfTurn.get(message.metadata.turnId) === message.id
                            ? inspections?.get(message.metadata.turnId)
                            : undefined
                        }
                      />
                    </MessageScrollerItem>
                  ))}
                  {resuming && (
                    <Marker variant="separator" role="status">
                      <MarkerContent>
                        <span className="c-shimmer">{t("catchingUp")}</span>
                      </MarkerContent>
                    </Marker>
                  )}
                </MessageScrollerContent>
              </div>
            </MessageScrollerViewport>
            <MessageScrollerButton
              variant="outline"
              label={t("scrollToLatest")}
            />
          </MessageScroller>
        </MessageScrollerProvider>
      )}
      <TurnToast
        kind={!online ? "offline" : agent.error ? "failed" : null}
        onRetry={retry}
      />
      <div className={`${COLUMN} grid flex-none gap-3 pb-6 max-md:pb-4`}>
        <Composer
          busy={busy || turn !== undefined}
          disabled={resuming || missing || blocked}
          placeholder={
            noProvider
              ? tBlocker("placeholder")
              : blocked
                ? tBlocker("agentPlaceholder")
                : undefined
          }
          onSend={send}
          onStop={() => void agent.cancel()}
          draft={draft}
          device={
            initialDevice && !blocked ? (
              <DevicePicker
                choice={{
                  value: device,
                  fixed: initialDevice.fixed || Boolean(id) || !empty,
                }}
                onChange={(next) => {
                  setDevice(next)
                  chosen.current = next
                }}
              />
            ) : undefined
          }
          tools={
            connections && !blocked ? (
              <ConnectionsMenu
                compact
                connections={connections.map((connection) =>
                  connection.state === "on" && apps.off.includes(connection.id)
                    ? { ...connection, state: "off" as const }
                    : connection
                )}
                onToggle={apps.toggle}
                manageHref="/settings/integrations"
              />
            ) : undefined
          }
        />
      </div>
    </div>
  )
}

type Turn =
  | {
      role: "user"
      text: string
      files: { name: string; type: string }[]
    }
  | { role: "assistant"; text: string[] }

/** The conversation as it reads now, for a read-only copy: the person's words and files, the answers' text. */
function turnsOf(
  messages: readonly {
    role: string
    parts: readonly {
      type: string
      text?: string
      filename?: string
      mediaType?: string
    }[]
  }[]
): Turn[] {
  return messages.flatMap((message): Turn[] => {
    const text = message.parts.flatMap((part) =>
      part.type === "text" && part.text ? [part.text] : []
    )
    if (message.role === "user")
      return [
        {
          role: "user",
          text: text.join(" "),
          files: message.parts.flatMap((part) =>
            part.type === "file"
              ? [{ name: part.filename ?? "", type: part.mediaType ?? "" }]
              : []
          ),
        },
      ]
    return message.role === "assistant" && text.length > 0
      ? [{ role: "assistant", text }]
      : []
  })
}

type Shared = "copied" | "stopped" | "failed"

/**
 * Share (B14): a read-only copy of the conversation as it is now, for anyone signed in to the workspace, its link
 * copied; sharing again replaces the copy, and Stop sharing takes it down. The chat itself stays the person's own:
 * eve gives a session to whoever started it.
 */
function ShareMenu({
  id,
  title,
  turns,
}: {
  id: string
  title: string
  turns: () => Turn[]
}) {
  const t = useTranslations("Chat.shareMenu")
  const locale = useLocale()
  const [sharing, setSharing] = useState(false)
  const [done, setDone] = useState<Shared | null>(null)
  useEffect(() => {
    if (!done) return
    const timer = window.setTimeout(() => setDone(null), 2500)
    return () => window.clearTimeout(timer)
  }, [done])

  const share = async () => {
    const result = await shareCopy(id, title, turns()).catch(() => null)
    if (!result?.ok) return setDone("failed")
    setSharing(true)
    const link = `${window.location.origin}/${locale}/share/${result.token}`
    await navigator.clipboard
      ?.writeText(link)
      .then(() => setDone("copied"))
      .catch(() => setDone("failed"))
  }
  const stop = async () => {
    const result = await stopSharing(id).catch(() => null)
    if (!result?.ok) return setDone("failed")
    setSharing(false)
    setDone("stopped")
  }

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open)
          void isSharing(id)
            .then(setSharing)
            .catch(() => {})
      }}
    >
      <DropdownMenuTrigger variant="outline" size="sm">
        <Icon
          name={done === "failed" ? "circle-alert" : done ? "check" : "share"}
        />
        <span className="max-sm:sr-only" role={done ? "status" : undefined}>
          {done ? t(done) : t("label")}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuItem onClick={() => void share()}>
          <DropdownMenuItemIcon>
            <Icon name="link" />
          </DropdownMenuItemIcon>
          {sharing ? t("shareAgain") : t("shareCopy")}
        </DropdownMenuItem>
        {sharing && (
          <DropdownMenuItem variant="destructive" onClick={() => void stop()}>
            <DropdownMenuItemIcon>
              <Icon name="unlink" />
            </DropdownMenuItemIcon>
            {t("stop")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
