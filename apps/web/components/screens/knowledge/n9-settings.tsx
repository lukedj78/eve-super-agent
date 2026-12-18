"use client"

import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { KnowledgeFailure, ok, type Act } from "./knowledge-parts"
import { SearchMode, type EmbeddingsInfo } from "./n5-indexing"

// N9 · Knowledge settings (/knowledge/settings, owners and admins): where documents come from, how they are cut into
// passages, how many versions are kept, and the embedding model the environment names (read only: no key is typed
// here, and none is shown).

export type KnowledgeSettingsValues = {
  chunkSize: number
  chunkOverlap: number
  keepVersions: number
  sources: readonly string[]
}

const SIZES = [
  { id: "small", size: 600, overlap: 75 },
  { id: "medium", size: 1200, overlap: 150 },
  { id: "large", size: 2400, overlap: 300 },
] as const
const KEEP = [5, 10, 20, 50, 100] as const
const SOURCES: readonly { id: string; icon: IconName }[] = [
  { id: "drive", icon: "folder" },
  { id: "contentful", icon: "layers" },
  { id: "sanity", icon: "database" },
]

export function KnowledgeSettingsView({
  settings,
  uploads = 0,
  embeddings = { mode: "off" },
  error,
  onRetry,
  onSave = ok,
}: {
  settings: KnowledgeSettingsValues | null
  /** Documents added by hand (files, links, text). */
  uploads?: number
  embeddings?: EmbeddingsInfo
  error?: ScreenError
  onRetry?: () => void
  onSave?: Act<[settings: KnowledgeSettingsValues]>
}) {
  const t = useTranslations("Screens.N9")
  return (
    <ScreenPage title={t("title")} description={t("description")}>
      {error || !settings ? (
        <ScreenErrorAlert
          error={error ?? {}}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("sources")}</CardTitle>
              <CardDescription>{t("sourcesDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ItemGroup bleed>
                <Item size="row">
                  <ItemMedia variant="icon">
                    <Icon name="upload" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{t("uploads")}</ItemTitle>
                    <ItemDescription>
                      {t("uploadsCount", { count: uploads })}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Badge variant="success">{t("on")}</Badge>
                  </ItemActions>
                </Item>
                {SOURCES.map((source) => (
                  <Item key={source.id} size="row">
                    <ItemMedia variant="icon">
                      <Icon name={source.icon} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{t(`source.${source.id}`)}</ItemTitle>
                      <ItemDescription>{t("sourceLater")}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Badge variant="outline">{t("notConnected")}</Badge>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </CardContent>
          </Card>
          <IndexingCard
            key={`${settings.chunkSize}-${settings.keepVersions}`}
            settings={settings}
            embeddings={embeddings}
            onSave={onSave}
          />
        </div>
      )}
    </ScreenPage>
  )
}

function IndexingCard({
  settings,
  embeddings,
  onSave,
}: {
  settings: KnowledgeSettingsValues
  embeddings: EmbeddingsInfo
  onSave: Act<[settings: KnowledgeSettingsValues]>
}) {
  const t = useTranslations("Screens.N9")
  const known = SIZES.find((s) => s.size === settings.chunkSize)
  const [size, setSize] = useState<string>(known?.id ?? "custom")
  const [keep, setKeep] = useState(String(settings.keepVersions))
  const [failure, setFailure] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()
  const sizeItems = [
    ...SIZES.map((s) => ({ value: s.id, label: t(`size.${s.id}`) })),
    ...(known
      ? []
      : [
          {
            value: "custom",
            label: t("size.custom", { size: settings.chunkSize }),
          },
        ]),
  ]
  const keepItems = [...new Set([...KEEP, settings.keepVersions])]
    .sort((a, b) => a - b)
    .map((n) => ({ value: String(n), label: t("keepCount", { count: n }) }))
  const model =
    embeddings.mode === "local" || embeddings.mode === "openai-compatible"
      ? embeddings.model
      : t(`model.${embeddings.mode}`)

  return (
    <Card>
      <form
        noValidate
        className="contents"
        onSubmit={(event) => {
          event.preventDefault()
          if (pending) return
          setFailure(null)
          setSaved(false)
          const chosen = SIZES.find((s) => s.id === size)
          startTransition(async () => {
            const result = await onSave({
              chunkSize: chosen?.size ?? settings.chunkSize,
              chunkOverlap: chosen?.overlap ?? settings.chunkOverlap,
              keepVersions: Number(keep),
              sources: settings.sources,
            })
            if (!result.ok) return setFailure(result.error)
            setSaved(true)
          })
        }}
      >
        <CardHeader>
          <CardTitle>{t("indexing")}</CardTitle>
          <CardDescription>{t("indexingDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <KnowledgeFailure failure={failure} />
            <Field>
              <FieldLabel>{t("passageSize")}</FieldLabel>
              <Select
                items={sizeItems}
                value={size}
                onValueChange={(next) =>
                  typeof next === "string" && setSize(next)
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sizeItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>{t("passageSizeHint")}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel>{t("keepVersions")}</FieldLabel>
              <Select
                items={keepItems}
                value={keep}
                onValueChange={(next) =>
                  typeof next === "string" && setKeep(next)
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {keepItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>{t("embeddingModel")}</FieldLabel>
              <Input readOnly value={model} />
              <FieldDescription>{t("embeddingModelHint")}</FieldDescription>
            </Field>
            {(embeddings.mode === "off" || embeddings.mode === "incomplete") && (
              <SearchMode embeddings={embeddings} />
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end">
          <div className="flex items-center gap-3">
            <span role="status" className="text-sm text-muted-foreground">
              {saved ? t("saved") : null}
            </span>
            <Button type="submit" pending={pending}>
              {t("save")}
            </Button>
          </div>
        </CardFooter>
      </form>
    </Card>
  )
}

/** The shape of the loaded page: the two cards side by side. */
export function KnowledgeSettingsSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
        {[4, 3].map((rows, i) => (
          <Card key={i}>
            <CardContent>
              <div className="grid gap-4">
                <Skeleton shape="line" className="h-5 w-32" />
                {Array.from({ length: rows }, (_, j) => (
                  <Skeleton key={j} shape="field" className="w-full" />
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </ScreenPageSkeleton>
  )
}
