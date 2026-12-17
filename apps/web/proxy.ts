import createMiddleware from "next-intl/middleware"

import { routing } from "./i18n/routing"

// Next 16 renamed the middleware file to proxy.ts; the next-intl subpath did not change.
export default createMiddleware(routing)

export const config = {
  // Everything except api, static files and files with an extension.
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
}
