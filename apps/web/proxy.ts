import createMiddleware from "next-intl/middleware"

import { routing } from "./i18n/routing"

// Next 16 renamed the middleware file to proxy.ts; the next-intl subpath did not change.
export default createMiddleware(routing)

export const config = {
  // Everything except api, the agent's own routes (/eve/v1/*, forwarded by withEve), static files and
  // files with an extension.
  matcher: "/((?!api|trpc|eve|_next|_vercel|.*\\..*).*)",
}
