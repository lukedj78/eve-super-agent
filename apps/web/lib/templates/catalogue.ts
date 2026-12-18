import type { ModuleId } from "@/components/screens/admin/h2-capabilities"

// H13: where each Eve template lives in this app (docs/template-matrix.md, docs/wireframes/screen-inventory.md). The
// words (what a template does, what we change, the screens' names) are in messages/screens/admin.*.json under
// Screens.H13; this file holds the facts: the module a template belongs to, its channels, and the screens that took
// its ideas, each with its route and how far it is built. A pull request that builds a screen moves it here from
// "drawn" to "live" (lib/templates/catalogue.test.ts checks that every live route has its page).

export type TemplateId = `T${number}`

/** What the template itself has: web pages, only channels (Slack, GitHub…), or a showcase page. */
export type TemplateSurface = "web" | "channels" | "showcase"

export type TemplateChannel =
  | "web"
  | "slack"
  | "discord"
  | "email"
  | "imessage"
  | "github"
  | "linear"
  | "webhook"
  | "http"

export type EveTemplate = {
  id: TemplateId
  /** The template's own name, as the Vercel gallery writes it. */
  name: string
  url: string
  surface: TemplateSurface
  /** The module of H2 that took most of it. */
  module: ModuleId
  channels: readonly TemplateChannel[]
  /** The screens of the inventory that come from it, most important first. */
  screens: readonly ScreenId[]
}

/**
 * `live`: the page runs on real data. `ready`: a channel's messages are built and tested against a stand-in for the
 * service, and wait for the channel's app and keys on the server. `drawn`: on the boards only. `planned`: in the
 * inventory, not drawn yet.
 */
export type ScreenState = "live" | "ready" | "drawn" | "planned"

/** `page`: a route of its own. `part`: a piece of a page (a card in the chat). `channel`: a message in a channel. */
export type ScreenKind = "page" | "part" | "channel"

export type Screen = {
  kind: ScreenKind
  /** The route of the page, or of the page the part sits in; the channel for a channel message. */
  where: string
  state: ScreenState
}

const page = (where: string, state: ScreenState): Screen => ({
  kind: "page",
  where,
  state,
})
const part = (where: string, state: ScreenState): Screen => ({
  kind: "part",
  where,
  state,
})
const channel = (
  where: TemplateChannel | "texts" | "customer",
  state: ScreenState = "drawn"
): Screen => ({
  kind: "channel",
  where,
  state,
})

export const SCREENS = {
  A1: page("/sign-in", "live"),
  A2: page("/access", "planned"),
  A3: page("/sign-up", "live"),
  A6: page("/auth/error", "live"),
  A7: page("/settings/channels", "planned"),
  A8: page("/sign-in/code", "live"),
  B1: page("/chat", "live"),
  B2: page("/chat/[id]", "live"),
  B4: page("/s/[id]", "live"),
  B5: part("/chat/[id]", "live"),
  B6: part("/chat/[id]", "live"),
  B7: part("/chat/[id]", "live"),
  B8: part("/chat/[id]", "live"),
  B9: part("/chat/[id]", "live"),
  B10: part("/chat", "live"),
  B11: part("/chat", "live"),
  B12: part("/chat/[id]", "live"),
  B15: part("/chat/[id]", "live"),
  B17: page("/chat/history", "live"),
  C1: page("/voice", "live"),
  C2: part("/voice", "drawn"),
  D1: page("/browser/[id]", "live"),
  D2: page("/handoff/[token]", "live"),
  D3: part("/browser/[id]", "live"),
  E1: page("/tasks", "live"),
  E2: page("/api-docs", "live"),
  E3: page("/files", "live"),
  E4: page("/code/[id]", "live"),
  E5: page("/factory/[id]", "live"),
  E6: page("/investigate/[id]", "live"),
  E7: part("/chat/[id]", "live"),
  E8: page("/content/[id]", "live"),
  E9: part("/chat/[id]", "live"),
  E10: page("/watches", "live"),
  E11: part("/chat/[id]", "live"),
  E12: page("/backend", "live"),
  E13: page("/runs", "live"),
  E15: page("/factory", "live"),
  E16: page("/board", "live"),
  F1: page("/settings/memory", "live"),
  F2: page("/settings/team-memory", "live"),
  F3: page("/settings/memory/import", "live"),
  F4: page("/knowledge/skills", "live"),
  F5: page("/schedules", "live"),
  F6: page("/knowledge/sources", "live"),
  F7: page("/library", "live"),
  F8: page("/knowledge/brand", "live"),
  F9: page("/knowledge/repo", "live"),
  F10: page("/knowledge/data", "live"),
  F11: page("/knowledge/work", "live"),
  G1: page("/settings/profile", "live"),
  G2: page("/settings/integrations", "live"),
  G3: page("/settings/context", "live"),
  G4: page("/settings/appearance", "live"),
  G5: page("/admin/setup", "live"),
  G6: page("/settings/channels/number", "live"),
  G7: page("/approve/[token]", "live"),
  G8: page("/settings/browser", "live"),
  G9: page("/settings/vault", "live"),
  H7: page("/admin/channels", "live"),
  H8: page("/admin/access", "live"),
  H9: page("/admin/webhooks", "live"),
  H10: page("/admin/watch", "live"),
  H11: page("/admin/evals", "live"),
  H12: page("/admin/data-roles", "live"),
  I1: channel("slack", "ready"),
  I2: channel("slack", "ready"),
  I3: channel("email", "ready"),
  I4: channel("texts", "ready"),
  I5: channel("github", "ready"),
  I6: channel("linear", "ready"),
  I7: channel("discord", "ready"),
  I8: channel("slack", "ready"),
  I9: channel("customer", "live"),
  I10: channel("github", "ready"),
  K1: page("/support", "live"),
  K2: page("/support/orders", "live"),
  K3: page("/admin/support", "live"),
  N1: page("/knowledge/documents", "live"),
  N6: page("/knowledge/ask", "live"),
  N8: page("/knowledge/wiki/[slug]/edit", "live"),
  N9: page("/knowledge/settings", "live"),
} as const satisfies Record<string, Screen>

export type ScreenId = keyof typeof SCREENS

/** Pages a signed-in person opens from a link: a live route with no parameter, outside the sign-in pages. */
const NOT_LINKED = new Set([
  "/sign-in",
  "/sign-up",
  "/sign-in/code",
  "/auth/error",
])
const LINK_INSTEAD: Partial<Record<ScreenId, string>> = {
  B2: "/chat",
  N8: "/knowledge/wiki",
}

/** Where a live screen's row leads in the app, if anywhere. */
export function screenHref(id: ScreenId): string | undefined {
  const screen: Screen = SCREENS[id]
  if (screen.kind !== "page" || screen.state !== "live") return undefined
  if (LINK_INSTEAD[id]) return LINK_INSTEAD[id]
  if (screen.where.includes("[") || NOT_LINKED.has(screen.where))
    return undefined
  return screen.where
}

const GALLERY = "https://vercel.com/templates/eve"
const IN_EVE = "https://github.com/vercel/eve/tree/main/apps/templates"

export const TEMPLATES: readonly EveTemplate[] = [
  {
    id: "T1",
    name: "Slack Starter",
    url: `${GALLERY}/eve-slack-agent`,
    surface: "channels",
    module: "chat",
    channels: ["slack"],
    screens: ["H7", "I1"],
  },
  {
    id: "T2",
    name: "Web Chat",
    url: `${GALLERY}/eve-chat-template`,
    surface: "web",
    module: "chat",
    channels: ["web", "slack"],
    screens: ["B1", "B2", "B5", "B7", "B10", "B11", "G2", "A6"],
  },
  {
    id: "T3",
    name: "TanStack Agent",
    url: `${GALLERY}/eve-tanstack-agent`,
    surface: "web",
    module: "chat",
    channels: ["web"],
    screens: ["B2", "B4", "B9", "B8", "B6", "A2"],
  },
  {
    id: "T4",
    name: "Voice",
    url: `${GALLERY}/eve-voice-template`,
    surface: "web",
    module: "voice",
    channels: ["web"],
    screens: ["C1", "C2", "B8", "B11"],
  },
  {
    id: "T5",
    name: "Discord",
    url: `${GALLERY}/eve-discord-agent`,
    surface: "channels",
    module: "chat",
    channels: ["discord"],
    screens: ["H7", "I7"],
  },
  {
    id: "T6",
    name: "Personal Agent",
    url: "https://vercel.com/templates/nuxt/eve-personal-agent",
    surface: "web",
    module: "chat",
    channels: ["web", "slack", "imessage"],
    screens: ["B1", "B2", "G1", "G2", "F1", "F3", "B12", "A1", "A7"],
  },
  {
    id: "T7",
    name: "Memory Agent",
    url: `${GALLERY}/eve-memory-agent`,
    surface: "channels",
    module: "chat",
    channels: ["slack"],
    screens: ["F1", "F2"],
  },
  {
    id: "T8",
    name: "Mem0 Agent",
    url: `${GALLERY}/eve-mem0-agent`,
    surface: "channels",
    module: "chat",
    channels: ["http"],
    screens: ["F1"],
  },
  {
    id: "T9",
    name: "Company Brain",
    url: `${GALLERY}/eve-company-brain-template`,
    surface: "channels",
    module: "knowledge",
    channels: ["slack"],
    screens: ["N6", "F6", "F4", "F5", "F2", "N8", "I1"],
  },
  {
    id: "T10",
    name: "Vercel Drives",
    url: `${GALLERY}/eve-vercel-drives-starter`,
    surface: "channels",
    module: "knowledge",
    channels: ["slack"],
    screens: ["N1", "N9", "E3"],
  },
  {
    id: "T11",
    name: "Coding Agent",
    url: `${GALLERY}/eve-coding-agent-template`,
    surface: "channels",
    module: "code",
    channels: ["slack", "github"],
    screens: ["E4", "H8", "I5", "I8"],
  },
  {
    id: "T12",
    name: "Software Factory",
    url: `${GALLERY}/eve-software-factory`,
    surface: "channels",
    module: "code",
    channels: ["github", "linear", "webhook"],
    screens: ["E5", "F9", "F7", "H9", "I5", "I6"],
  },
  {
    id: "T13",
    name: "GitHub Maintainer",
    url: `${GALLERY}/eve-github-maintainer`,
    surface: "channels",
    module: "code",
    channels: ["email", "github", "linear"],
    screens: ["H7", "H8", "F5", "I3", "I5", "I6"],
  },
  {
    id: "T14",
    name: "Incident Response",
    url: `${GALLERY}/eve-incident-response-agent`,
    surface: "channels",
    module: "watches",
    channels: ["slack", "webhook"],
    screens: ["H10", "E6", "H9", "F4", "B5"],
  },
  {
    id: "T15",
    name: "Data Analyst",
    url: `${GALLERY}/eve-data-analyst`,
    surface: "channels",
    module: "analyst",
    channels: ["slack"],
    screens: ["H12", "E7"],
  },
  {
    id: "T16",
    name: "Agent with Python",
    url: `${GALLERY}/eve-agent-with-python`,
    surface: "web",
    module: "chat",
    channels: ["web", "http"],
    screens: ["E1", "E2", "E12", "B15", "B9", "B4"],
  },
  {
    id: "T17",
    name: "Content Agent",
    url: `${GALLERY}/eve-content-agent`,
    surface: "channels",
    module: "knowledge",
    channels: ["slack"],
    screens: ["F7", "E8", "I2"],
  },
  {
    id: "T18",
    name: "Marketing Team",
    url: `${GALLERY}/eve-marketing-team`,
    surface: "channels",
    module: "knowledge",
    channels: ["slack"],
    screens: ["F8", "F7", "E8", "I2", "I3"],
  },
  {
    id: "T19",
    name: "Contentful Agent",
    url: `${GALLERY}/eve-contentful-agent`,
    surface: "channels",
    module: "knowledge",
    channels: ["slack"],
    screens: ["F6", "N9", "N6", "E9", "I2"],
  },
  {
    id: "T20",
    name: "Sanity Copilot",
    url: `${GALLERY}/eve-sanity-copilot`,
    surface: "channels",
    module: "knowledge",
    channels: ["slack"],
    screens: ["N9", "F7", "E8", "E9", "I2"],
  },
  {
    id: "T21",
    name: "Commerce Platform",
    url: `${GALLERY}/eve-commerce-platform`,
    surface: "web",
    module: "chat",
    channels: ["imessage"],
    screens: ["G6", "G3", "G4", "G5", "A8", "F11", "E10", "E11", "I4"],
  },
  {
    id: "T22",
    name: "BELL Stack",
    url: `${GALLERY}/bell-stack`,
    surface: "web",
    module: "browser",
    channels: ["web", "imessage"],
    screens: ["D1", "D2", "D3", "G7", "G8", "E10", "E11", "I4"],
  },
  {
    id: "T23",
    name: "eve.dev home",
    url: "https://eve.dev/",
    surface: "showcase",
    module: "chat",
    channels: [],
    screens: [],
  },
  {
    id: "T24",
    name: "Board Factory",
    url: `${IN_EVE}/eve-board-factory-template`,
    surface: "web",
    module: "code",
    channels: ["github", "slack"],
    screens: ["E15", "E16", "E5", "G5", "I10"],
  },
  {
    id: "T25",
    name: "Computer Use",
    url: `${IN_EVE}/eve-computer-use-template`,
    surface: "web",
    module: "browser",
    channels: ["web"],
    screens: ["D1", "D2", "B1", "A2"],
  },
  {
    id: "T26",
    name: "Data Agent",
    url: `${IN_EVE}/eve-data-agent-template`,
    surface: "channels",
    module: "analyst",
    channels: ["slack"],
    screens: ["F10", "H8", "E7"],
  },
  {
    id: "T27",
    name: "Support Agent",
    url: `${IN_EVE}/eve-support-agent-template`,
    surface: "web",
    module: "support",
    channels: ["web", "webhook"],
    screens: ["K1", "K2", "K3", "I9"],
  },
  {
    id: "T28",
    name: "OpenInstinct",
    url: `${IN_EVE}/openinstinct`,
    surface: "web",
    module: "browser",
    channels: ["imessage"],
    screens: ["G9", "E13", "B17", "F11", "F5", "G2", "G3", "H11"],
  },
]

/** The modules in the order of H2: the core, then the optional ones. */
export const MODULE_ORDER: readonly ModuleId[] = [
  "chat",
  "knowledge",
  "browser",
  "code",
  "watches",
  "analyst",
  "support",
  "voice",
]

/** The ids of the map (H13, Map): a template by its number, a module and a screen by a prefix. */
export const moduleNode = (id: ModuleId) => `m:${id}`
export const screenNode = (id: ScreenId) => `s:${id}`

export type TemplateMapNode =
  | { id: string; kind: "template"; template: EveTemplate }
  | { id: string; kind: "module"; module: ModuleId }
  | { id: string; kind: "screen"; screen: ScreenId }

/**
 * The map as a graph: each template joined to its module and to the screens of ours that come from it. A screen that
 * several templates feed sits between them, which is what the map shows: where the templates meet in this app.
 */
export function templateMap() {
  const nodes: TemplateMapNode[] = []
  const edges: { source: string; target: string; kind: "tag" | "link" }[] = []
  for (const id of MODULE_ORDER)
    nodes.push({ id: moduleNode(id), kind: "module", module: id })
  const screens = new Set<ScreenId>()
  for (const template of TEMPLATES) {
    nodes.push({ id: template.id, kind: "template", template })
    edges.push({
      source: template.id,
      target: moduleNode(template.module),
      kind: "tag",
    })
    for (const screen of template.screens) {
      if (!screens.has(screen)) {
        screens.add(screen)
        nodes.push({ id: screenNode(screen), kind: "screen", screen })
      }
      edges.push({
        source: template.id,
        target: screenNode(screen),
        kind: "link",
      })
    }
  }
  return { nodes, edges }
}

/** The templates a screen of ours comes from. */
export function templatesOf(screen: ScreenId) {
  return TEMPLATES.filter((t) => t.screens.includes(screen))
}
