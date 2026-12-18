import { getTranslations } from "next-intl/server"
import { headers } from "next/headers"

import { AppPage } from "@/components/app/app-page"
import type { ApiEndpoint } from "@/components/screens/work/e2-api-docs"
import { ApiDocsScreen } from "@/components/screens/work/api-docs-screen"
import { TASKS_API } from "@/lib/api/spec"
import { pageTitle } from "@/lib/page-title"
import { getSessionWorkspace } from "@/lib/session"

export const generateMetadata = pageTitle("Screens.E2", "title")

// E2: the workspace's API, which today is the task list of E1. The examples are the ones /api/openapi describes and the
// e2e test sends; the base address is the one this page was opened on.
export default async function ApiDocsPage() {
  const [t, workspace, requestHeaders] = await Promise.all([
    getTranslations("Screens.E2"),
    getSessionWorkspace(),
    headers(),
  ])
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3000"
  const scheme =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https")
  const endpoints: ApiEndpoint[] = TASKS_API.map((endpoint) => ({
    id: endpoint.id,
    method: endpoint.method,
    path: endpoint.path,
    group: t("groups.tasks"),
    summary: t(`operations.${endpoint.id}.summary`),
    request: endpoint.request,
    status: endpoint.status,
    response: endpoint.response ?? t("noContent"),
  }))
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <ApiDocsScreen
        endpoints={endpoints}
        baseUrl={`${scheme}://${host}/api`}
        workspace={workspace?.name ?? ""}
      />
    </AppPage>
  )
}
