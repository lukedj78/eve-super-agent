import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { AppTopBar } from "@/components/app/app-top-bar"
import { BrowserSessionScreen } from "@/components/screens/browser/browser-session-screen"
import { getBrowserPage } from "@/lib/browser-session/data"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const page = await getBrowserPage(id).catch(() => null)
  const t = await getTranslations("Screens.D1")
  return { title: page?.session.title ?? t("pageTitle") }
}

// D1: a task Eve does in a browser or on a desktop, for the person it belongs to.
export default async function BrowserSessionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [t, page] = await Promise.all([
    getTranslations("Screens.D1"),
    getBrowserPage(id),
  ])
  if (!page) notFound()
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppTopBar
        crumbs={[{ label: t("crumb") }, { label: page.session.title }]}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <BrowserSessionScreen {...page} />
      </div>
    </div>
  )
}
