// The sidebar of the boards: every group of the screen inventory, one entry per page with a route. The app's own
// sidebar shows an entry only once its page exists (DESIGN.md); the boards show them all, so each board has its
// place in the finished app.
export const BOARD_NAV = [
  {
    label: "Chat",
    items: [
      { key: "chat", label: "Chat", icon: "message-square" },
      { key: "voice", label: "Voice", icon: "mic" },
      { key: "browser", label: "Browser", icon: "globe" },
    ],
  },
  {
    label: "Work",
    items: [
      { key: "tasks", label: "Tasks", icon: "square-check" },
      { key: "files", label: "Files", icon: "folder" },
      { key: "factory", label: "Factory", icon: "layers" },
      { key: "board", label: "Board", icon: "layout-grid" },
      { key: "runs", label: "Runs", icon: "timeline" },
      { key: "watches", label: "Watches", icon: "bell" },
      { key: "support", label: "Support", icon: "inbox" },
    ],
  },
  {
    label: "Knowledge",
    items: [
      { key: "memory", label: "Memory", icon: "bookmark" },
      { key: "documents", label: "Documents", icon: "file-text" },
      { key: "wiki", label: "Wiki", icon: "book-open" },
      { key: "skills", label: "Skills", icon: "book-marked" },
      { key: "library", label: "Library", icon: "library" },
      { key: "schedules", label: "Schedules", icon: "calendar" },
    ],
  },
  {
    label: "Settings",
    items: [
      { key: "settings", label: "Settings", icon: "settings" },
      { key: "integrations", label: "Integrations", icon: "plug-zap" },
    ],
  },
  {
    label: "Admin",
    items: [
      { key: "members", label: "Members", icon: "users" },
      { key: "admin", label: "Workspace", icon: "shield-check" },
      { key: "channels", label: "Channels", icon: "message-square-text" },
      { key: "audit", label: "Audit", icon: "rows-3" },
    ],
  },
] as const

export type BoardNavKey =
  (typeof BOARD_NAV)[number]["items"][number]["key"] | "none"
