import type { IconName } from "@eve-super-agent/ui/components/icon"

// The sidebar's groups, in the order of the wireframes (Chat, Work, Knowledge, Settings, Admin). Labels live in
// messages/: a group's under App.groups.<id>, an item's under App.nav.<id>. An entry is added in the same pull request
// as its page: an entry that goes nowhere is not shown (DESIGN.md, Shell).
export type NavItem = {
  id: string
  href: string
  icon: IconName
  /** Shown only to workspace owners and admins. */
  admin?: boolean
}

export type NavGroup = {
  id: string
  items: NavItem[]
  /** The whole group is shown only to workspace owners and admins. */
  admin?: boolean
}

export const NAV: NavGroup[] = [
  {
    id: "chat",
    items: [
      { id: "chat", href: "/chat", icon: "message-square" },
      { id: "chatHistory", href: "/chat/history", icon: "clock" },
      { id: "voice", href: "/voice", icon: "mic" },
    ],
  },
  {
    id: "work",
    items: [
      { id: "tasks", href: "/tasks", icon: "square-check" },
      { id: "files", href: "/files", icon: "folder" },
      { id: "runs", href: "/runs", icon: "timeline" },
      { id: "watches", href: "/watches", icon: "bell" },
      { id: "support", href: "/support", icon: "inbox" },
      { id: "factory", href: "/factory", icon: "layers" },
      { id: "board", href: "/board", icon: "layout-grid" },
      { id: "apiDocs", href: "/api-docs", icon: "code-xml" },
      { id: "backend", href: "/backend", icon: "chart-line" },
    ],
  },
  {
    id: "knowledge",
    items: [
      { id: "documents", href: "/knowledge", icon: "file-text" },
      { id: "wiki", href: "/knowledge/wiki", icon: "book-open" },
      {
        id: "sources",
        href: "/knowledge/sources",
        icon: "plug-zap",
        admin: true,
      },
      {
        id: "dataCatalogue",
        href: "/knowledge/data",
        icon: "database",
        admin: true,
      },
      { id: "skills", href: "/knowledge/skills", icon: "file-check" },
      { id: "library", href: "/library", icon: "library" },
      { id: "brand", href: "/knowledge/brand", icon: "megaphone" },
      { id: "schedules", href: "/schedules", icon: "calendar" },
      { id: "ongoingWork", href: "/knowledge/work", icon: "layers" },
      { id: "repoMemory", href: "/knowledge/repo", icon: "code-xml" },
    ],
  },
  {
    id: "settings",
    items: [
      { id: "profile", href: "/settings/profile", icon: "user" },
      { id: "context", href: "/settings/context", icon: "sparkle" },
      { id: "integrations", href: "/settings/integrations", icon: "plug-zap" },
      {
        id: "agentNumber",
        href: "/settings/channels/number",
        icon: "phone",
      },
      { id: "browser", href: "/settings/browser", icon: "globe" },
      { id: "vault", href: "/settings/vault", icon: "lock" },
      { id: "appearance", href: "/settings/appearance", icon: "palette" },
      { id: "security", href: "/settings/security", icon: "shield-check" },
      { id: "memory", href: "/settings/memory", icon: "bookmark" },
      { id: "teamMemory", href: "/settings/team-memory", icon: "book-marked" },
    ],
  },
  {
    id: "admin",
    admin: true,
    items: [
      { id: "setup", href: "/admin/setup", icon: "wrench" },
      { id: "members", href: "/admin/members", icon: "users" },
      { id: "capabilities", href: "/admin/capabilities", icon: "shapes" },
      { id: "providers", href: "/admin/providers", icon: "key" },
      { id: "channels", href: "/admin/channels", icon: "message-square" },
      { id: "access", href: "/admin/access", icon: "user-check" },
      { id: "dataRoles", href: "/admin/data-roles", icon: "database" },
      { id: "approvals", href: "/admin/approvals", icon: "shield-check" },
      { id: "watch", href: "/admin/watch", icon: "bell" },
      { id: "webhooks", href: "/admin/webhooks", icon: "link" },
      { id: "supportSettings", href: "/admin/support", icon: "ticket" },
      { id: "evals", href: "/admin/evals", icon: "chart-column" },
      { id: "audit", href: "/admin/audit", icon: "timeline" },
      { id: "templates", href: "/admin/templates", icon: "layout-template" },
    ],
  },
]

/** The item that owns a path: the longest href that is the path or a parent of it. */
export function activeNavItem(pathname: string, groups: NavGroup[] = NAV) {
  let best: NavItem | undefined
  for (const group of groups)
    for (const item of group.items)
      if (
        (pathname === item.href || pathname.startsWith(`${item.href}/`)) &&
        item.href.length > (best?.href.length ?? -1)
      )
        best = item
  return best
}
