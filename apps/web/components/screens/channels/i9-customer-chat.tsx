"use client"

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import type { BadgeProps } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Button } from "@eve-super-agent/ui/components/button"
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
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@eve-super-agent/ui/components/input-group"
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@eve-super-agent/ui/components/marker"
import {
  Message,
  MessageContent,
  MessageFooter,
} from "@eve-super-agent/ui/components/message"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Spinner } from "@eve-super-agent/ui/components/spinner"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import { ScreenEmpty, ScreenErrorAlert } from "@/components/screens/parts"

import {
  ChannelMock,
  ThreadMessage,
  ThreadNote,
  ThreadText,
  type Speaker,
} from "./channel-parts"
import { EmailCheckCard, type EmailCheckProblem } from "./email-check"
import { OrderCard } from "./order-card"

// I9 · the customer's chat, for real: the public page of a business (/help/<workspace>), where its customers talk to
// Eve speaking for it, and to a person of its team once one joins. The same card and parts as the board; the
// conversation lives on the agent's channel (/eve/v1/customer, same origin), behind an id and a secret this browser
// keeps. DESIGN.md, "Canali: chat clienti (I9)".

type OrderStatus =
  "processing" | "shipped" | "delivered" | "returned" | "cancelled"

type ChatMessage = {
  id: string
  from: "customer" | "eve" | "specialist"
  author: string
  text: string
  card: {
    order: string
    status: OrderStatus
    items: string
    at: string | null
  } | null
  at: string
}

type ChatView = {
  business: string
  status: "eve" | "escalated" | "specialist" | "resolved"
  /** The email the customer gave, and the proof of it Eve needs before she reads an order (T27). */
  email: {
    address: string
    state: "none" | "asked" | "sent" | "verified"
    expiresAt: string | null
    resendAt: string | null
  }
  joined: { name: string; at: string } | null
  messages: ChatMessage[]
}

type Access = { chat: string; secret: string }

/** How long Eve may take before the page stops saying she is writing. */
const WRITING_FOR = 60_000
const POLL_EVERY = 3_000

const TONES: Record<OrderStatus, BadgeProps["variant"]> = {
  processing: "secondary",
  shipped: "info",
  delivered: "success",
  returned: "secondary",
  cancelled: "secondary",
}

const storageKey = (slug: string) => `eve-customer-chat:${slug}`
/** Told when this page changes what the browser keeps; another tab tells through "storage". */
const KEPT = "eve-customer-chat"

function parseAccess(raw: string): Access | null {
  try {
    const value = JSON.parse(raw || "null") as Partial<Access> | null
    return typeof value?.chat === "string" && typeof value.secret === "string"
      ? { chat: value.chat, secret: value.secret }
      : null
  } catch {
    return null
  }
}

function keepAccess(slug: string, access: Access | null) {
  try {
    if (access)
      window.localStorage.setItem(storageKey(slug), JSON.stringify(access))
    else window.localStorage.removeItem(storageKey(slug))
  } catch {
    // A browser that keeps nothing still chats; the conversation ends with the page.
  }
  window.dispatchEvent(new Event(KEPT))
}

function subscribeKept(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(KEPT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(KEPT, onChange)
  }
}

/** What this browser keeps for the page: undefined on the server, before the browser has been asked. */
function useKeptAccess(slug: string): Access | null | undefined {
  const raw = useSyncExternalStore(
    subscribeKept,
    () => {
      try {
        return window.localStorage.getItem(storageKey(slug)) ?? ""
      } catch {
        return ""
      }
    },
    () => undefined
  )
  return useMemo(
    () => (raw === undefined ? undefined : parseAccess(raw)),
    [raw]
  )
}

const base = (slug: string) => `/eve/v1/customer/${encodeURIComponent(slug)}`

type Read =
  | { chat: string; view: ChatView; readAt: number }
  | { chat: string; failed: true }

/** One read of the conversation: its view, "lost" when it no longer opens (closed for good, or another secret). */
async function readChat(slug: string, access: Access): Promise<Read | "lost"> {
  try {
    const response = await fetch(
      `${base(slug)}/chats/${encodeURIComponent(access.chat)}`,
      { headers: { "x-chat-secret": access.secret }, cache: "no-store" }
    )
    if (response.status === 404) return "lost"
    if (!response.ok) throw new Error(String(response.status))
    return {
      chat: access.chat,
      view: (await response.json()) as ChatView,
      readAt: Date.now(),
    }
  } catch {
    return { chat: access.chat, failed: true }
  }
}

/** The page: the start form, the conversation, or why there is none. */
export function CustomerChatScreen({
  slug,
  business,
  open,
}: {
  slug: string
  business: string
  open: boolean
}) {
  const t = useTranslations("Screens.I9")
  const access = useKeptAccess(slug)
  const [read, setRead] = useState<Read | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (!access) return
    let alive = true
    const apply = (result: Read | "lost") => {
      if (!alive) return
      if (result === "lost") return keepAccess(slug, null)
      // A read that failed keeps the last conversation on screen: only one never read shows the error.
      setRead((last) =>
        "failed" in result &&
        last &&
        "view" in last &&
        last.chat === result.chat
          ? last
          : result
      )
    }
    void readChat(slug, access).then(apply)
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible")
        void readChat(slug, access).then(apply)
    }, POLL_EVERY)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [slug, access, round])

  const reread = () => setRound((n) => n + 1)
  const forget = () => keepAccess(slug, null)
  const current = access && read?.chat === access.chat ? read : null

  const place = t("place", { business })
  const assistant: Speaker = { name: business, kind: "eve" }

  if (!open)
    return (
      <ChannelMock
        icon="shopping-bag"
        channel={t("channel")}
        place={place}
        narrow
      >
        <ScreenEmpty
          icon="ban"
          title={t("unavailableTitle")}
          description={t("unavailableDescription", { business })}
        />
      </ChannelMock>
    )

  if (access === undefined || (access && !current))
    return <CustomerChatSkeleton business={business} />

  if (current && "failed" in current)
    return (
      <ChannelMock
        icon="shopping-bag"
        channel={t("channel")}
        place={place}
        narrow
      >
        <ScreenErrorAlert
          error={{ message: t("errorDescription") }}
          title={t("errorTitle")}
          onRetry={() => {
            setRead(null)
            reread()
          }}
        />
      </ChannelMock>
    )

  return (
    <ChannelMock
      icon="shopping-bag"
      channel={t("channel")}
      place={place}
      narrow
    >
      {access && current && "view" in current ? (
        <Conversation
          slug={slug}
          access={access}
          view={current.view}
          readAt={current.readAt}
          assistant={assistant}
          onChange={reread}
          onLost={forget}
        />
      ) : (
        <StartChat
          slug={slug}
          business={business}
          assistant={assistant}
          onStarted={(started) => keepAccess(slug, started)}
        />
      )}
    </ChannelMock>
  )
}

type StartField = "name" | "email" | "text"

/** No conversation yet: what the assistant does, and the three fields that start one. */
function StartChat({
  slug,
  business,
  assistant,
  onStarted,
}: {
  slug: string
  business: string
  assistant: Speaker
  onStarted: (access: Access) => void
}) {
  const t = useTranslations("Screens.I9")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [text, setText] = useState("")
  const [invalid, setInvalid] = useState<StartField | null>(null)
  const [problem, setProblem] = useState<"busy" | "failed" | null>(null)
  const [busy, setBusy] = useState(false)

  const start = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const missing: StartField | null = !name.trim()
      ? "name"
      : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
        ? "email"
        : !text.trim()
          ? "text"
          : null
    setInvalid(missing)
    if (missing) return
    setBusy(true)
    setProblem(null)
    try {
      const response = await fetch(`${base(slug)}/chats`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, text }),
      })
      if (response.status === 201) {
        onStarted((await response.json()) as Access)
        return
      }
      setProblem(response.status === 429 ? "busy" : "failed")
    } catch {
      setProblem("failed")
    }
    setBusy(false)
  }

  return (
    <>
      <ThreadMessage from={assistant} time={t("now")}>
        <ThreadText text={t("intro", { business })} />
      </ThreadMessage>
      <form noValidate onSubmit={(event) => void start(event)}>
        <FieldGroup>
          {problem && (
            <Alert
              variant={problem === "busy" ? "warning" : "destructive"}
              live
            >
              <Icon name="circle-alert" />
              <AlertTitle>
                {t(problem === "busy" ? "startBusyTitle" : "startFailedTitle")}
              </AlertTitle>
              <AlertDescription>
                {problem === "busy"
                  ? t("startBusy", { business })
                  : t("startFailed")}
              </AlertDescription>
            </Alert>
          )}
          <Field invalid={invalid === "name"}>
            <FieldLabel>{t("name")}</FieldLabel>
            <Input
              name="name"
              autoComplete="name"
              maxLength={80}
              value={name}
              onValueChange={setName}
            />
            {invalid === "name" && <FieldError>{t("nameRequired")}</FieldError>}
          </Field>
          <Field invalid={invalid === "email"}>
            <FieldLabel>{t("email")}</FieldLabel>
            <Input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              onValueChange={setEmail}
            />
            {invalid === "email" ? (
              <FieldError>{t("emailInvalid")}</FieldError>
            ) : (
              <FieldDescription>{t("emailDetail")}</FieldDescription>
            )}
          </Field>
          <Field invalid={invalid === "text"}>
            <FieldLabel>{t("message")}</FieldLabel>
            <Textarea
              name="message"
              maxLength={2000}
              placeholder={t("messagePlaceholder")}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            {invalid === "text" && (
              <FieldError>{t("messageRequired")}</FieldError>
            )}
          </Field>
          <Button type="submit" pending={busy}>
            {t("start")}
          </Button>
        </FieldGroup>
      </form>
    </>
  )
}

/** The conversation: what was said, who joined, and the box for the next message. */
function Conversation({
  slug,
  access,
  view,
  readAt,
  assistant,
  onChange,
  onLost,
}: {
  slug: string
  access: Access
  view: ChatView
  /** When the view was read: Eve is "writing" only for a while after the customer's last message. */
  readAt: number
  assistant: Speaker
  onChange: () => void
  onLost: () => void
}) {
  const t = useTranslations("Screens.I9")
  const format = useFormatter()
  const end = useRef<HTMLDivElement>(null)
  const seen = useRef(view.messages.length)
  const [sending, setSending] = useState(false)
  const [tooMany, setTooMany] = useState(false)

  const count = view.messages.length
  useEffect(() => {
    if (count > seen.current)
      end.current?.scrollIntoView({ block: "end", behavior: "smooth" })
    seen.current = count
  }, [count])

  // The customer's own clock: this page has no profile to read a time zone from.
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const time = (at: string) =>
    format.dateTime(new Date(at), {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone,
    })
  const day = (at: string) =>
    format.dateTime(new Date(at), {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone,
    })

  const last = view.messages.at(-1)
  const writing =
    view.status === "eve" &&
    last?.from === "customer" &&
    readAt - new Date(last.at).getTime() < WRITING_FOR
  const waiting = view.status === "escalated"
  const closed = view.status === "resolved"
  const firstSpecialist = view.messages.find((m) => m.from === "specialist")

  const send = async (text: string) => {
    setSending(true)
    setTooMany(false)
    try {
      const response = await fetch(
        `${base(slug)}/chats/${encodeURIComponent(access.chat)}/messages`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-chat-secret": access.secret,
          },
          body: JSON.stringify({ text }),
        }
      )
      if (response.status === 404) return onLost()
      if (response.status === 429) setTooMany(true)
      return response.ok
    } catch {
      return false
    } finally {
      setSending(false)
      onChange()
    }
  }

  return (
    <>
      {view.messages.map((message) => (
        <Fragment key={message.id}>
          {message === firstSpecialist && view.joined && (
            <ThreadNote icon="user-check" indent={false}>
              {t("joined", {
                name: view.joined.name,
                business: view.business,
                time: time(view.joined.at),
              })}
            </ThreadNote>
          )}
          {message.from === "customer" ? (
            <Message align="end">
              <MessageContent>
                <Bubble align="end" variant="muted">
                  <BubbleContent>{message.text}</BubbleContent>
                </Bubble>
                <MessageFooter>{time(message.at)}</MessageFooter>
              </MessageContent>
            </Message>
          ) : (
            <ThreadMessage
              from={
                message.from === "eve"
                  ? assistant
                  : { name: message.author, kind: "person" }
              }
              time={time(message.at)}
            >
              <ThreadText text={message.text} />
              {message.card && (
                <OrderCard
                  title={t("order", { number: message.card.order })}
                  status={t(`status.${message.card.status}`)}
                  tone={TONES[message.card.status]}
                  details={[
                    { label: t("items"), value: message.card.items },
                    ...(message.card.at &&
                    (message.card.status === "shipped" ||
                      message.card.status === "delivered")
                      ? [
                          {
                            label: t(`status.${message.card.status}`),
                            value: day(message.card.at),
                          },
                        ]
                      : []),
                  ]}
                />
              )}
            </ThreadMessage>
          )}
        </Fragment>
      ))}
      {!closed &&
        (view.email.state === "asked" || view.email.state === "sent") && (
          <EmailCheck
            slug={slug}
            access={access}
            business={view.business}
            email={view.email}
            onChange={onChange}
            onLost={onLost}
          />
        )}
      {writing && (
        <Marker role="status">
          <MarkerIcon>
            <Spinner />
          </MarkerIcon>
          <MarkerContent>
            <span className="c-shimmer">
              {t("writing", { business: view.business })}
            </span>
          </MarkerContent>
        </Marker>
      )}
      {waiting && (
        <ThreadNote icon="clock" indent={false}>
          {t("waiting", { business: view.business })}
        </ThreadNote>
      )}
      <div ref={end} className="grid gap-3">
        {closed ? (
          <ScreenEmpty
            icon="circle-check"
            title={t("closedTitle")}
            description={t("closedDescription", { business: view.business })}
            action={
              <Button variant="outline" onClick={onLost}>
                {t("newChat")}
              </Button>
            }
          />
        ) : (
          <>
            {tooMany && (
              <Alert variant="warning" live>
                <Icon name="triangle-alert" />
                <AlertTitle>{t("busyTitle")}</AlertTitle>
                <AlertDescription>{t("busy")}</AlertDescription>
              </Alert>
            )}
            <Composer busy={sending} onSend={send} />
          </>
        )}
      </div>
    </>
  )
}

/** The customer proves their email (T27): a code to it, typed here; then Eve carries on with what they asked. */
function EmailCheck({
  slug,
  access,
  business,
  email,
  onChange,
  onLost,
}: {
  slug: string
  access: Access
  business: string
  email: ChatView["email"]
  onChange: () => void
  onLost: () => void
}) {
  const locale = useLocale()
  const [code, setCode] = useState("")
  const [problem, setProblem] = useState<EmailCheckProblem | null>(null)
  const [busy, setBusy] = useState<"send" | "confirm" | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const resendAt = email.resendAt ? new Date(email.resendAt).getTime() : null
  const resendIn =
    resendAt === null ? null : Math.max(0, Math.ceil((resendAt - now) / 1000))

  useEffect(() => {
    if (!resendIn) return
    const timer = window.setTimeout(() => setNow(Date.now()), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn, now])

  const post = (path: string, body: object) =>
    fetch(`${base(slug)}/chats/${encodeURIComponent(access.chat)}/${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-chat-secret": access.secret,
      },
      body: JSON.stringify(body),
    })

  const send = async () => {
    setBusy("send")
    setProblem(null)
    try {
      const response = await post("email-code", { locale })
      if (response.status === 404) return onLost()
      if (!response.ok) {
        const { error } = (await response.json()) as { error?: string }
        setProblem(error === "limit" ? "limit" : "notSent")
      } else setCode("")
    } catch {
      setProblem("notSent")
    } finally {
      setBusy(null)
      setNow(Date.now())
      onChange()
    }
  }

  const confirm = async () => {
    if (code.length !== 6) return setProblem("incomplete")
    setBusy("confirm")
    setProblem(null)
    try {
      const response = await post("email-code/check", { code })
      if (response.status === 404) return onLost()
      if (!response.ok) {
        const { error } = (await response.json()) as { error?: string }
        setCode("")
        setProblem(error === "expired" || error === "locked" ? error : "wrong")
      }
    } catch {
      setProblem("notSent")
    } finally {
      setBusy(null)
      onChange()
    }
  }

  return (
    <EmailCheckCard
      business={business}
      email={email.address}
      sent={email.state === "sent"}
      code={code}
      problem={problem}
      busy={busy}
      resendIn={resendIn}
      onCodeChange={(value) => {
        setCode(value)
        if (problem) setProblem(null)
      }}
      onSend={() => void send()}
      onConfirm={() => void confirm()}
    />
  )
}

/** The box for the next message: Enter sends, Shift and Enter starts a new line. */
function Composer({
  busy,
  onSend,
}: {
  busy: boolean
  onSend: (text: string) => Promise<boolean | void>
}) {
  const t = useTranslations("Screens.I9")
  const [text, setText] = useState("")
  const send = async (event?: FormEvent) => {
    event?.preventDefault()
    const value = text.trim()
    if (!value || busy) return
    setText("")
    if ((await onSend(value)) === false) setText(value)
  }
  return (
    <form onSubmit={(event) => void send(event)}>
      <InputGroup>
        <InputGroupTextarea
          aria-label={t("composer")}
          placeholder={t("composerPlaceholder")}
          rows={2}
          maxLength={2000}
          value={text}
          onValueChange={setText}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()
              void send()
            }
          }}
        />
        <InputGroupAddon align="block-end">
          <InputGroupButton
            type="submit"
            size="icon-sm"
            variant="default"
            aria-label={t("send")}
            className="ms-auto"
            disabled={!text.trim() || busy}
          >
            <Icon name="arrow-up" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}

/** While the page or the conversation loads: the same card, with lines where the messages go. */
export function CustomerChatSkeleton({ business }: { business?: string }) {
  const t = useTranslations("Screens.I9")
  return (
    <ChannelMock
      icon="shopping-bag"
      channel={t("channel")}
      place={
        business ? (
          t("place", { business })
        ) : (
          <Skeleton shape="line" className="h-3 w-32" />
        )
      }
      narrow
    >
      <div className="grid gap-5" aria-busy="true">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex gap-3">
            <Skeleton className="size-7 flex-none" />
            <div className="grid flex-1 gap-2">
              <Skeleton shape="line" className="h-3 w-28" />
              <Skeleton shape="line" className="h-3.5 w-full" />
              <Skeleton shape="line" className="h-3.5 w-2/3" />
            </div>
          </div>
        ))}
        <Skeleton className="h-20 w-full" />
      </div>
    </ChannelMock>
  )
}

/** The page failed: the same card, what happened, and Try again. */
export function CustomerChatError({
  digest,
  onRetry,
}: {
  digest?: string
  onRetry: () => void
}) {
  const t = useTranslations("Screens.I9")
  return (
    <ChannelMock
      icon="shopping-bag"
      channel={t("channel")}
      place={t("placeUnknown")}
      narrow
    >
      <ScreenErrorAlert
        error={{ message: t("errorDescription"), digest }}
        title={t("errorTitle")}
        onRetry={onRetry}
      />
    </ChannelMock>
  )
}
