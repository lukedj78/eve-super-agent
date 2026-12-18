"use client"

import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { SectionLabel } from "./work-parts"

// E2 · API docs (/api-docs): the endpoints of the workspace's own service, each with what it does, an example request
// and the answer it gives. Follows T16 (`api-docs`, open to any signed-in visitor of the deployment); ours: endpoints
// grouped by what they act on, one endpoint open beside the list, examples with a copy button, the base address and
// the sign-in rule stated once at the top instead of on every endpoint.

export type ApiMethod = "GET" | "POST" | "PATCH" | "DELETE"

export type ApiEndpoint = {
  id: string
  method: ApiMethod
  path: string
  summary: string
  group: string
  /** An example body to send, as JSON text. */
  request?: string
  /** The answer's status code and an example of it, as JSON text. */
  status: number
  response: string
}

export function ApiDocsView({
  endpoints,
  selectedId,
  baseUrl,
  workspace,
  error,
  onSelect,
  onDownload,
  downloadHref,
  onOpenStatus,
  onRetry,
}: {
  endpoints: readonly ApiEndpoint[]
  selectedId?: string
  baseUrl: string
  workspace: string
  error?: ScreenError
  onSelect?: (id: string) => void
  onDownload?: () => void
  /** Where Download spec saves the spec from: a link, so it downloads as a file. */
  downloadHref?: string
  onOpenStatus?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E2")
  const empty = endpoints.length === 0 && !error
  const selected =
    endpoints.find((endpoint) => endpoint.id === selectedId) ?? endpoints[0]
  const groups = [...new Set(endpoints.map((endpoint) => endpoint.group))]
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        !empty && !error ? (
          <Button
            variant="outline"
            onClick={onDownload}
            render={
              downloadHref ? <a href={downloadHref} download /> : undefined
            }
          >
            <Icon name="download" />
            {t("download")}
          </Button>
        ) : undefined
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <ScreenEmpty
          icon="code-xml"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button variant="outline" onClick={onOpenStatus}>
              <Icon name="layout-dashboard" />
              {t("openStatus")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6">
          <Alert>
            <Icon name="shield-check" />
            <AlertTitle>{t("accessTitle", { workspace })}</AlertTitle>
            <AlertDescription>
              {t("accessDescription")}{" "}
              <span className="font-mono text-foreground">{baseUrl}</span>
            </AlertDescription>
          </Alert>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("endpoints")}</CardTitle>
                <CardDescription>
                  {t("count", { count: endpoints.length })}
                </CardDescription>
              </CardHeader>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
                {groups.map((group) => (
                  <div
                    key={group}
                    className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1"
                  >
                    <SectionLabel>{group}</SectionLabel>
                    {/* Buttons that pick the open endpoint, not a list to read: no list roles, so each one is
                        announced as the button it is (a listitem role on a button hides it). */}
                    <ItemGroup bleed role={undefined}>
                      {endpoints
                        .filter((endpoint) => endpoint.group === group)
                        .map((endpoint) => (
                          <Item
                            key={endpoint.id}
                            size="xs"
                            nowrap
                            variant={
                              endpoint.id === selected?.id ? "muted" : "default"
                            }
                            aria-current={
                              endpoint.id === selected?.id ? "true" : undefined
                            }
                            role={undefined}
                            render={
                              <button
                                type="button"
                                className="text-start"
                                onClick={() => onSelect?.(endpoint.id)}
                              />
                            }
                          >
                            <Method method={endpoint.method} />
                            <ItemContent>
                              <ItemTitle>
                                <span className="min-w-0 truncate font-mono">
                                  {endpoint.path}
                                </span>
                              </ItemTitle>
                            </ItemContent>
                          </Item>
                        ))}
                    </ItemGroup>
                  </div>
                ))}
              </div>
            </Card>
            {selected && (
              <EndpointDetail endpoint={selected} baseUrl={baseUrl} />
            )}
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

function EndpointDetail({
  endpoint,
  baseUrl,
}: {
  endpoint: ApiEndpoint
  baseUrl: string
}) {
  const t = useTranslations("Screens.E2")
  const url = `${baseUrl}${endpoint.path.replace("/api", "")}`
  // A body goes as JSON on one line, quoted for the shell; the session is the browser's, hence the cookie.
  const call = [
    `curl -X ${endpoint.method} ${url}`,
    `  -b "better-auth.session_token=…"`,
    ...(endpoint.request
      ? [
          `  -H "content-type: application/json"`,
          `  -d '${oneLine(endpoint.request)}'`,
        ]
      : []),
  ].join(" \\\n")
  return (
    <Card size="sm" id="endpoint-detail" className="scroll-mt-4">
      <CardHeader>
        <CardTitle>
          <span className="flex min-w-0 items-center gap-2">
            <Method method={endpoint.method} />
            <span className="min-w-0 truncate font-mono">{endpoint.path}</span>
          </span>
        </CardTitle>
        <CardDescription>{endpoint.summary}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-5">
          <div className="grid gap-2">
            <SectionLabel>{t("call")}</SectionLabel>
            <Example title={t("terminal")} code={call} />
          </div>
          {endpoint.request && (
            <div className="grid gap-2">
              <SectionLabel>{t("request")}</SectionLabel>
              <Example title="JSON" code={endpoint.request} />
            </div>
          )}
          <div className="grid gap-2">
            <SectionLabel>
              {t("response", { status: endpoint.status })}
            </SectionLabel>
            <Example title="JSON" code={endpoint.response} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/** JSON on one line, for a terminal. */
function oneLine(text: string) {
  try {
    return JSON.stringify(JSON.parse(text))
  } catch {
    return text.replace(/\s+/g, " ")
  }
}

function Example({ title, code }: { title: string; code: string }) {
  return (
    <CodeBlock>
      <CodeBlockHeader>
        <CodeBlockTitle>{title}</CodeBlockTitle>
        <CodeBlockActions shown="always">
          <CodeBlockCopyButton value={code} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent>{code}</CodeBlockContent>
    </CodeBlock>
  )
}

function Method({ method }: { method: ApiMethod }) {
  return (
    <Badge
      shape="square"
      variant={method === "DELETE" ? "destructive" : "outline"}
    >
      <span className="inline-block w-11 text-center font-mono">{method}</span>
    </Badge>
  )
}

/** The shape of the loaded page: the note at the top, the list of endpoints beside the open one. */
export function ApiDocsSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <Skeleton shape="block" className="h-24 w-full" />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <Card size="sm">
            <div className="grid gap-2">
              <Skeleton shape="line" className="h-5 w-28" />
              <Skeleton shape="line" className="h-3.5 w-20" />
            </div>
            <div className="grid gap-4">
              {[5].map((rows, g) => (
                <div key={g} className="grid gap-3">
                  <Skeleton shape="line" className="h-3 w-16" />
                  {Array.from({ length: rows }, (_, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Skeleton shape="pill" className="h-5 w-14" />
                      <Skeleton shape="line" className="h-3.5 flex-1" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Card>
          <Card size="sm" className="max-lg:hidden">
            <div className="grid gap-2">
              <Skeleton shape="line" className="h-5 w-48" />
              <Skeleton shape="line" className="h-3.5 w-72" />
            </div>
            <div className="grid gap-5">
              <div className="grid gap-2">
                <Skeleton shape="line" className="h-3 w-24" />
                <Skeleton shape="block" className="h-16 w-full" />
              </div>
              <div className="grid gap-2">
                <Skeleton shape="line" className="h-3 w-24" />
                <Skeleton shape="block" className="h-30 w-full" />
              </div>
              <div className="grid gap-2">
                <Skeleton shape="line" className="h-3 w-24" />
                <Skeleton shape="block" className="h-24 w-full" />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
