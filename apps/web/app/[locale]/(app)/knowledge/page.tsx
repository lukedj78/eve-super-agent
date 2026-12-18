import { redirect } from "@/i18n/navigation"
import { getLocale } from "next-intl/server"

// The knowledge area opens on its documents.
export default async function KnowledgePage() {
  redirect({ href: "/knowledge/documents", locale: await getLocale() })
}
