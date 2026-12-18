import type { IconName } from "@eve-super-agent/ui/components/icon"

import type { IntegrationService } from "@/components/screens/settings/g2-integrations"

// The icon of each service, in Integrations (G2) and in the composer's connections menu (B10). A plain module, so the
// server can read it too.
export const ICONS: Record<IntegrationService, IconName> = {
  gmail: "mail",
  calendar: "calendar",
  contacts: "users",
  github: "code-xml",
  slack: "message-square-text",
  linear: "square-check",
  notion: "file-text",
}
