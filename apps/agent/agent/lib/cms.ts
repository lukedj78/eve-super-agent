// The company's CMS (E9), where a draft Eve wrote (E8) goes live once a person approves it on the publication card.
// Three kinds, chosen by EVE_CMS: "contentful" (an entry of EVE_CMS_CONTENT_TYPE, created or updated and then
// published, through the Content Management API with EVE_CMS_TOKEN in EVE_CMS_SPACE), "sanity" (a published document of
// that type, through the mutations API with EVE_CMS_TOKEN in EVE_CMS_PROJECT and EVE_CMS_DATASET) and "webhook" (a POST
// of the piece to EVE_CMS_URL, for any other CMS and for the tests). EVE_CMS_NAME is how the card names it ("the Acme
// website"). Nothing publishes without one of them.

export type CmsKind = "contentful" | "sanity" | "webhook"

export class CmsError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CmsError"
  }
}

export type CmsPiece = {
  /** The draft's id in Eve: the CMS keeps one entry per draft. */
  id: string
  title: string
  kind: string
  version: number
  body: { kind: "heading" | "paragraph"; text: string }[]
  /** Its id in the CMS, when it went out before. */
  ref: string | null
}

const env = (name: string) => process.env[name]?.trim() || ""

export function cmsKind(): CmsKind | null {
  const kind = env("EVE_CMS")
  if (kind === "contentful")
    return env("EVE_CMS_TOKEN") && env("EVE_CMS_SPACE") ? kind : null
  if (kind === "sanity")
    return env("EVE_CMS_TOKEN") && env("EVE_CMS_PROJECT") ? kind : null
  if (kind === "webhook") return env("EVE_CMS_URL") ? kind : null
  return null
}

/** How the card names where it publishes. */
export const cmsName = () => env("EVE_CMS_NAME") || "the website"

const contentType = () => env("EVE_CMS_CONTENT_TYPE") || "post"

const markdown = (piece: CmsPiece) =>
  piece.body
    .map((block) => (block.kind === "heading" ? `## ${block.text}` : block.text))
    .join("\n\n")

async function call(
  url: string,
  init: RequestInit & { what: string }
): Promise<Record<string, unknown>> {
  let response: Response
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) })
  } catch {
    throw new CmsError(`The CMS did not answer while ${init.what}.`)
  }
  const body = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >
  if (!response.ok) {
    const message =
      typeof body.message === "string"
        ? body.message
        : typeof (body.error as { description?: unknown })?.description ===
            "string"
          ? String((body.error as { description: string }).description)
          : `HTTP ${response.status}`
    throw new CmsError(`The CMS refused ${init.what}: ${message}`)
  }
  return body
}

async function contentful(piece: CmsPiece): Promise<string> {
  const base = `${env("EVE_CMS_API_URL") || "https://api.contentful.com"}/spaces/${encodeURIComponent(env("EVE_CMS_SPACE"))}/environments/${encodeURIComponent(env("EVE_CMS_ENVIRONMENT") || "master")}`
  const locale = env("EVE_CMS_LOCALE") || "en-US"
  const headers = {
    authorization: `Bearer ${env("EVE_CMS_TOKEN")}`,
    "content-type": "application/vnd.contentful.management.v1+json",
  }
  const id = piece.ref ?? `eve-${piece.id}`.slice(0, 64)
  const entryUrl = `${base}/entries/${encodeURIComponent(id)}`
  let version: number | undefined
  if (piece.ref) {
    const current = await call(entryUrl, {
      method: "GET",
      headers,
      what: "reading the entry",
    })
    version = Number((current.sys as { version?: number })?.version)
  }
  const saved = await call(entryUrl, {
    method: "PUT",
    headers: {
      ...headers,
      "x-contentful-content-type": contentType(),
      ...(version ? { "x-contentful-version": String(version) } : {}),
    },
    body: JSON.stringify({
      fields: {
        title: { [locale]: piece.title },
        body: { [locale]: markdown(piece) },
      },
    }),
    what: "saving the entry",
  })
  await call(`${entryUrl}/published`, {
    method: "PUT",
    headers: {
      ...headers,
      "x-contentful-version": String(
        (saved.sys as { version?: number })?.version ?? 1
      ),
    },
    what: "publishing the entry",
  })
  return id
}

async function sanity(piece: CmsPiece): Promise<string> {
  const id = piece.ref ?? `eve-${piece.id}`
  const base =
    env("EVE_CMS_API_URL") ||
    `https://${encodeURIComponent(env("EVE_CMS_PROJECT"))}.api.sanity.io`
  await call(
    `${base}/v2024-01-01/data/mutate/${encodeURIComponent(env("EVE_CMS_DATASET") || "production")}`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${env("EVE_CMS_TOKEN")}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        mutations: [
          {
            createOrReplace: {
              _id: id,
              _type: contentType(),
              title: piece.title,
              body: piece.body.map((block, index) => ({
                _type: "block",
                _key: `b${index}`,
                style: block.kind === "heading" ? "h2" : "normal",
                children: [
                  { _type: "span", _key: `s${index}`, text: block.text },
                ],
              })),
            },
          },
          { delete: { id: `drafts.${id}` } },
        ],
      }),
      what: "publishing the document",
    }
  )
  return id
}

async function webhook(piece: CmsPiece): Promise<string> {
  const body = await call(env("EVE_CMS_URL"), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(env("EVE_CMS_TOKEN")
        ? { authorization: `Bearer ${env("EVE_CMS_TOKEN")}` }
        : {}),
    },
    body: JSON.stringify({
      id: piece.ref ?? piece.id,
      title: piece.title,
      kind: piece.kind,
      version: piece.version,
      body: piece.body,
      markdown: markdown(piece),
    }),
    what: "publishing it",
  })
  return typeof body.id === "string" && body.id ? body.id : piece.id
}

/** Publishes one piece and returns its id in the CMS. */
export async function publishPiece(piece: CmsPiece): Promise<string> {
  const kind = cmsKind()
  if (kind === "contentful") return contentful(piece)
  if (kind === "sanity") return sanity(piece)
  if (kind === "webhook") return webhook(piece)
  throw new CmsError("No CMS is connected.")
}
