"use client"

import { useLocale, useTranslations } from "next-intl"
import { useMemo, useState, useTransition } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@eve-super-agent/ui/components/combobox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Input } from "@eve-super-agent/ui/components/input"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import { useClientValue } from "@/hooks/use-client-value"
import { usePathname, useRouter } from "@/i18n/navigation"
import { routing } from "@/i18n/routing"
import type { ActionResult } from "@/lib/settings/actions"
import type { Profile } from "@/lib/settings/data"

import { Loading, ScreenError } from "../screen-parts"
import { SavedNote, SettingsColumn } from "./settings-parts"
import {
  AUTO_ZONE,
  deviceZone,
  zoneLabel,
  zoneOptions,
  type ZoneOption,
} from "./time-zones"

const LANGUAGES: Record<(typeof routing.locales)[number], string> = {
  en: "English",
  it: "Italiano",
}

/** The fields whose errors show under the name. */
const NAME_ERRORS = new Set(["nameRequired", "invalidName"])

export type ProfileViewProps = {
  profile?: Profile | undefined
  error?: boolean
  onRetry?: () => void
  onSave?: (values: {
    name: string
    timezone: string | null
  }) => Promise<ActionResult>
}

/**
 * G1 /settings/profile: the name others see, the address used to sign in (read only), the language of the app and the
 * time zone dates are shown in. One Save for the whole card; a new language takes effect as the page reloads in it.
 */
export function ProfileView({
  profile,
  error,
  onRetry,
  onSave,
}: ProfileViewProps) {
  const t = useTranslations("Settings")
  return (
    <SettingsColumn>
      <PageHeader
        title={t("profile.title")}
        description={t("profile.description")}
      />
      {error || !profile ? (
        <ScreenError onRetry={onRetry} />
      ) : (
        <ProfileForm profile={profile} onSave={onSave} />
      )}
    </SettingsColumn>
  )
}

function ProfileForm({
  profile,
  onSave,
}: {
  profile: Profile
  onSave: ProfileViewProps["onSave"]
}) {
  const t = useTranslations("Settings")
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const [name, setName] = useState(profile.name)
  const [language, setLanguage] = useState(locale)
  const [zone, setZone] = useState(profile.timezone ?? AUTO_ZONE)
  const [failure, setFailure] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  // The device's zone is known only in the browser: the "automatic" choice names it once the page is there.
  const device = useClientValue(deviceZone, null)
  const zones = useMemo<ZoneOption[]>(
    () => [
      {
        value: AUTO_ZONE,
        label: device
          ? t("profile.zoneAutoNamed", { zone: zoneLabel(device) })
          : t("profile.zoneAuto"),
      },
      ...zoneOptions(),
    ],
    [device, t]
  )

  const nameError = failure !== null && NAME_ERRORS.has(failure)

  function save() {
    setFailure(null)
    setSaved(false)
    startTransition(async () => {
      const result = onSave
        ? await onSave({
            name,
            timezone: zone === AUTO_ZONE ? null : zone,
          })
        : ({ ok: true } as const)
      if (!result.ok) return setFailure(result.error)
      if (language !== locale) {
        router.replace(pathname, { locale: language })
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <Card>
      <form
        noValidate
        className="contents"
        onSubmit={(event) => {
          event.preventDefault()
          if (!pending) save()
        }}
      >
        <CardHeader>
          <CardTitle>{t("profile.card")}</CardTitle>
          <CardDescription>
            {t("profile.cardDescription", { workspace: profile.workspace })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field invalid={nameError}>
              <FieldLabel>{t("profile.name")}</FieldLabel>
              <Input
                name="name"
                autoComplete="name"
                value={name}
                onValueChange={(value) => {
                  setName(value)
                  setSaved(false)
                  if (nameError) setFailure(null)
                }}
              />
              {nameError ? (
                <FieldError>{t(`errors.${failure}`)}</FieldError>
              ) : (
                <FieldDescription>{t("profile.nameHint")}</FieldDescription>
              )}
            </Field>
            <Field>
              <FieldLabel>{t("profile.email")}</FieldLabel>
              <Input name="email" value={profile.email} readOnly />
              <FieldDescription>{t("profile.emailHint")}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel>{t("profile.language")}</FieldLabel>
              <Select
                items={routing.locales.map((value) => ({
                  value,
                  label: LANGUAGES[value],
                }))}
                value={language}
                onValueChange={(next) => {
                  if (typeof next === "string") {
                    setLanguage(next)
                    setSaved(false)
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {routing.locales.map((value) => (
                    <SelectItem key={value} value={value}>
                      {LANGUAGES[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>{t("profile.timezone")}</FieldLabel>
              <Combobox
                items={zones}
                value={zone}
                autoHighlight
                onValueChange={(next) => {
                  if (next) {
                    setZone(next)
                    setSaved(false)
                  }
                }}
              >
                <ComboboxInput
                  className="w-full"
                  placeholder={t("profile.zoneSearch")}
                />
                <ComboboxContent>
                  <ComboboxEmpty>{t("profile.zoneNone")}</ComboboxEmpty>
                  <ComboboxList>
                    {(item: ZoneOption) => (
                      <ComboboxItem key={item.value} value={item.value}>
                        {item.label}
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
              <FieldDescription>{t("profile.timezoneHint")}</FieldDescription>
            </Field>
          </FieldGroup>
          {failure && !nameError && (
            <div className="mt-6">
              <ScreenError
                title={t("errors.saveTitle")}
                description={t(`errors.${failure}`)}
              />
            </div>
          )}
        </CardContent>
        <CardFooter>
          <Button type="submit" pending={pending}>
            {t("save")}
          </Button>
          <SavedNote shown={saved}>{t("saved")}</SavedNote>
        </CardFooter>
      </form>
    </Card>
  )
}

/** The profile page while it loads: the head, then the card with its four fields. */
export function ProfileSkeleton() {
  const t = useTranslations("Settings")
  return (
    <SettingsColumn>
      <PageHeader
        title={t("profile.title")}
        description={t("profile.description")}
      />
      <Loading>
        <Card>
          <CardHeader>
            <Skeleton shape="line" className="h-5 w-32" />
            <Skeleton shape="line" className="h-3.5 w-64" />
          </CardHeader>
          <CardContent>
            <FieldGroup>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="grid gap-2">
                  <Skeleton shape="line" className="h-3.5 w-24" />
                  <Skeleton shape="field" />
                  <Skeleton shape="line" className="h-3.5 w-64 max-w-full" />
                </div>
              ))}
            </FieldGroup>
          </CardContent>
          <CardFooter>
            <Skeleton shape="pill" className="w-32" />
          </CardFooter>
        </Card>
      </Loading>
    </SettingsColumn>
  )
}
