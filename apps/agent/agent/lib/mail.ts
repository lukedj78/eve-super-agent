// Gmail's messages as Eve reads them (G2): headers by name, the plain text of a message, and a message to send in the
// form Gmail takes (RFC 2822, base64url).

type Header = { name?: string; value?: string }
type Part = {
  mimeType?: string
  body?: { data?: string }
  parts?: Part[]
  headers?: Header[]
}
export type GmailMessage = {
  id?: string
  threadId?: string
  snippet?: string
  labelIds?: string[]
  payload?: Part
}

export function header(message: GmailMessage, name: string): string {
  return (
    message.payload?.headers?.find(
      (h) => h.name?.toLowerCase() === name.toLowerCase()
    )?.value ?? ""
  )
}

const decode = (data: string) => Buffer.from(data, "base64url").toString("utf8")

/** The message's plain text: its text/plain part, else its HTML with the tags taken out. */
export function textOf(message: GmailMessage): string {
  const parts: Part[] = []
  const walk = (part: Part | undefined) => {
    if (!part) return
    parts.push(part)
    part.parts?.forEach(walk)
  }
  walk(message.payload)
  const plain = parts.find((p) => p.mimeType === "text/plain" && p.body?.data)
  if (plain?.body?.data) return decode(plain.body.data)
  const html = parts.find((p) => p.mimeType === "text/html" && p.body?.data)
  if (html?.body?.data)
    return decode(html.body.data)
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  return message.snippet ?? ""
}

/** A header value with no line breaks, so nothing can be added to the message's headers. */
const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").trim()

/** An email in the form Gmail's send takes. */
export function rawEmail(input: {
  to: string
  subject: string
  body: string
  cc?: string
  inReplyTo?: string
}): string {
  const subject = oneLine(input.subject)
  const lines = [
    `To: ${oneLine(input.to)}`,
    ...(input.cc ? [`Cc: ${oneLine(input.cc)}`] : []),
    `Subject: =?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`,
    ...(input.inReplyTo
      ? [
          `In-Reply-To: ${oneLine(input.inReplyTo)}`,
          `References: ${oneLine(input.inReplyTo)}`,
        ]
      : []),
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    input.body,
  ]
  return Buffer.from(lines.join("\r\n"), "utf8").toString("base64url")
}
