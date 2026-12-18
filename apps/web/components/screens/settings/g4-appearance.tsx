"use client"

import { useTranslations } from "next-intl"
import { useRef, useState, useTransition } from "react"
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
  FieldContent,
  FieldDescription,
} from "@eve-super-agent/ui/components/field"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { Label } from "@eve-super-agent/ui/components/label"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import {
  RadioGroup,
  RadioGroupItem,
} from "@eve-super-agent/ui/components/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import { useThemeChoice } from "@/components/theme-provider"
import { useClientValue } from "@/hooks/use-client-value"
import { useRouter } from "@/i18n/navigation"
import type { ActionResult } from "@/lib/settings/actions"
import type { Appearance } from "@/lib/settings/data"

import { Loading, ScreenError } from "../screen-parts"
import { SavedNote, SettingsColumn } from "./settings-parts"

const THEMES: { value: "light" | "dark" | "system"; icon: IconName }[] = [
  { value: "light", icon: "sun" },
  { value: "dark", icon: "moon" },
  { value: "system", icon: "monitor" },
]

/** The models a workspace may choose (packages/db TENANT_MODELS), named for people. */
const MODELS = [
  "anthropic/claude-sonnet-5.5",
  "anthropic/claude-opus-5.5",
  "anthropic/claude-haiku-5.5",
] as const

export type AppearanceViewProps = {
  appearance?: Appearance | undefined
  error?: boolean
  onRetry?: () => void
  onSaveModel?: (model: string) => Promise<ActionResult>
}

/**
 * G4 /settings/appearance: the theme of this device (light Ramp, dark Mercury, or the system's), applied as it is
 * chosen, and the workspace's model: owners and admins choose it, members see which one answers them.
 */
export function AppearanceView({
  appearance,
  error,
  onRetry,
  onSaveModel,
}: AppearanceViewProps) {
  const t = useTranslations("Settings")
  return (
    <SettingsColumn>
      <PageHeader
        title={t("appearance.title")}
        description={t("appearance.description")}
      />
      <ThemeCard />
      {error || !appearance ? (
        <ScreenError onRetry={onRetry} />
      ) : (
        <ModelCard appearance={appearance} onSave={onSaveModel} />
      )}
    </SettingsColumn>
  )
}

function ThemeCard() {
  const t = useTranslations("Settings")
  // The ring slides to the card picked, then the theme follows (useThemeChoice).
  const [theme, chooseTheme] = useThemeChoice()
  const group = useRef<HTMLDivElement>(null)
  // The stored theme is known only in the browser: until then nothing is shown as chosen.
  const mounted = useClientValue(() => true, false)
  return (
    <Card>
      <CardHeader>
        <CardTitle id="theme-title">{t("appearance.theme")}</CardTitle>
        <CardDescription>{t("appearance.themeDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <RadioGroup
          ref={group}
          aria-labelledby="theme-title"
          cards
          value={mounted ? (theme ?? "system") : null}
          onValueChange={(next) =>
            next && chooseTheme(String(next), group.current)
          }
          className="sm:grid sm:grid-cols-3"
        >
          {THEMES.map(({ value, icon }) => (
            <Label key={value} variant="card" className="h-full">
              <RadioGroupItem
                value={value}
                aria-labelledby={`theme-${value}`}
                aria-describedby={`theme-${value}-note`}
              />
              <FieldContent className="flex-1">
                <span id={`theme-${value}`} className="flex items-center gap-2">
                  <Icon name={icon} />
                  {t(`appearance.themes.${value}`)}
                </span>
                <FieldDescription id={`theme-${value}-note`}>
                  {t(`appearance.themes.${value}Note`)}
                </FieldDescription>
              </FieldContent>
            </Label>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  )
}

function ModelCard({
  appearance,
  onSave,
}: {
  appearance: Appearance
  onSave: AppearanceViewProps["onSaveModel"]
}) {
  const t = useTranslations("Settings")
  const router = useRouter()
  const [model, setModel] = useState(appearance.model)
  const [saved, setSaved] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const items = MODELS.map((value) => ({
    value,
    label: t(`appearance.models.${value.split("/")[1]?.replace(".", "")}`),
  }))

  function save() {
    setSaved(false)
    setFailure(null)
    startTransition(async () => {
      const result = onSave ? await onSave(model) : ({ ok: true } as const)
      if (!result.ok) return setFailure(result.error)
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle id="model-title">{t("appearance.model")}</CardTitle>
        <CardDescription>
          {appearance.canChooseModel
            ? t("appearance.modelDescription")
            : t("appearance.modelMember")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Select
          items={items}
          value={model}
          disabled={!appearance.canChooseModel}
          onValueChange={(next) => {
            if (typeof next === "string") {
              setModel(next)
              setSaved(false)
            }
          }}
        >
          <SelectTrigger aria-labelledby="model-title" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {failure && (
          <div className="mt-6">
            <ScreenError
              title={t("errors.saveTitle")}
              description={t(`errors.${failure}`)}
            />
          </div>
        )}
      </CardContent>
      {appearance.canChooseModel && (
        <CardFooter>
          <Button pending={pending} onClick={save}>
            {t("save")}
          </Button>
          <SavedNote shown={saved}>{t("saved")}</SavedNote>
        </CardFooter>
      )}
    </Card>
  )
}

/** The appearance page while it loads: the theme card is the device's own and shows at once; the model card waits. */
export function AppearanceSkeleton() {
  const t = useTranslations("Settings")
  return (
    <SettingsColumn>
      <PageHeader
        title={t("appearance.title")}
        description={t("appearance.description")}
      />
      <ThemeCard />
      <Loading>
        <Card>
          <CardHeader>
            <Skeleton shape="line" className="h-5 w-40" />
            <Skeleton shape="line" className="h-3.5 w-72" />
          </CardHeader>
          <CardContent>
            <Skeleton shape="field" />
          </CardContent>
          <CardFooter>
            <Skeleton shape="pill" className="w-20" />
          </CardFooter>
        </Card>
      </Loading>
    </SettingsColumn>
  )
}
