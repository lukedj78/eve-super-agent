import type { NextConfig } from "next"
import { withEve } from "eve/next"
import createNextIntlPlugin from "next-intl/plugin"
import { fileURLToPath } from "node:url"

const nextConfig: NextConfig = {
  transpilePackages: [
    "@eve-super-agent/ui",
    "@eve-super-agent/auth",
    "@eve-super-agent/db",
    "@eve-super-agent/email",
  ],
  // Knowledge uploads (N2) carry a file of up to 4 MB in a server action.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  // When this build was made, for the service page's "Live since" (E12).
  env: { EVE_BUILT_AT: new Date().toISOString() },
}

const withNextIntl = createNextIntlPlugin()

// The agent runs beside the app as its own service (apps/agent); `withEve` starts it with `next dev`
// and forwards /eve/v1/* to it, so the browser only ever talks to this origin. To use an agent that
// is already running, set EVE_BASE_URL.
const eveRoot = fileURLToPath(new URL("../agent", import.meta.url))

export default withEve(withNextIntl(nextConfig), { eveRoot })
