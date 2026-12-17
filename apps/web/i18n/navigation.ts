import { createNavigation } from "next-intl/navigation"

import { routing } from "./routing"

// Locale-aware navigation: use these, not next/link or next/navigation, in localized routes.
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing)
