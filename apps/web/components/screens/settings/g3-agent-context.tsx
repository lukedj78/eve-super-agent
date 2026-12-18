"use client"

import { useId } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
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
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Textarea } from "@eve-super-agent/ui/components/textarea"
import { SettingsList } from "@/components/blocks/settings-list-01/settings-list"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { SkeletonCardHead, SkeletonRows } from "./skeleton-rows"

// G3 · Agent context (/settings/context): what Eve calls itself and what it knows about the person, so answers,
// bookings and deliveries need no questions. Follows T21's Personalization page (agent name, contact details, address,
// date of birth) and T28's personal information form. Ours: what Eve may use is a separate list of switches
// (settings-list-01) that hold at once, the form waits for Save, and a first visit shows the empty form with a line
// that says why to fill it, rather than a blank page.

export type AgentContext = {
  agentName: string
  yourName: string
  about: string
  email: string
  phone: string
  address: string
  birthday: string
}

export type ContextUses = {
  address: boolean
  birthday: boolean
  learn: boolean
}

/** What a save refused: the field to fix and the message key (Screens.G3.errors), or a key for the whole form. */
export type AgentContextFailure = {
  field?: keyof AgentContext
  error: string
}

export function AgentContextView({
  context,
  uses,
  firstVisit,
  saved,
  dirty,
  saving,
  failure,
  error,
  onSave,
  onEdit,
  onUsesChange,
  onRetry,
}: {
  context: AgentContext
  uses: ContextUses
  /** Nothing filled in yet. */
  firstVisit?: boolean
  /** The last save went through. */
  saved?: boolean
  dirty?: boolean
  /** The save is on its way. */
  saving?: boolean
  failure?: AgentContextFailure | null
  error?: ScreenError
  onSave?: (context: AgentContext) => void
  /** The person typed in the form. */
  onEdit?: () => void
  onUsesChange?: (uses: ContextUses) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.G3")
  const formId = useId()
  const invalid = (field: keyof AgentContext) => failure?.field === field
  const fieldError = (field: keyof AgentContext) =>
    invalid(field) && <FieldError>{t(`errors.${failure!.error}`)}</FieldError>
  return (
    <ScreenPage title={t("title")} description={t("description")}>
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("formTitle")}</CardTitle>
              <CardDescription>
                {firstVisit ? t("firstVisit") : t("formDescription")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                id={formId}
                onChange={() => onEdit?.()}
                onSubmit={(event) => {
                  event.preventDefault()
                  const data = new FormData(event.currentTarget)
                  const read = (key: keyof AgentContext) =>
                    String(data.get(key) ?? "")
                  onSave?.({
                    agentName: read("agentName"),
                    yourName: read("yourName"),
                    about: read("about"),
                    email: read("email"),
                    phone: read("phone"),
                    address: read("address"),
                    birthday: read("birthday"),
                  })
                }}
              >
                <FieldGroup>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field invalid={invalid("agentName")}>
                      <FieldLabel>{t("agentName")}</FieldLabel>
                      <Input
                        name="agentName"
                        defaultValue={context.agentName}
                        placeholder="Eve"
                      />
                      <FieldDescription>{t("agentNameHint")}</FieldDescription>
                      {fieldError("agentName")}
                    </Field>
                    <Field invalid={invalid("yourName")}>
                      <FieldLabel>{t("yourName")}</FieldLabel>
                      <Input
                        name="yourName"
                        defaultValue={context.yourName}
                        autoComplete="name"
                      />
                      {fieldError("yourName")}
                    </Field>
                  </div>
                  <Field invalid={invalid("about")}>
                    <FieldLabel>{t("about")}</FieldLabel>
                    <Textarea
                      name="about"
                      defaultValue={context.about}
                      placeholder={t("aboutPlaceholder")}
                    />
                    <FieldDescription>{t("aboutHint")}</FieldDescription>
                    {fieldError("about")}
                  </Field>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field invalid={invalid("email")}>
                      <FieldLabel>{t("email")}</FieldLabel>
                      <Input
                        name="email"
                        type="email"
                        defaultValue={context.email}
                        autoComplete="email"
                      />
                      {fieldError("email")}
                    </Field>
                    <Field invalid={invalid("phone")}>
                      <FieldLabel>{t("phone")}</FieldLabel>
                      <Input
                        name="phone"
                        type="tel"
                        defaultValue={context.phone}
                        autoComplete="tel"
                      />
                      {fieldError("phone")}
                    </Field>
                  </div>
                  <Field invalid={invalid("address")}>
                    <FieldLabel>{t("address")}</FieldLabel>
                    <Input
                      name="address"
                      defaultValue={context.address}
                      autoComplete="street-address"
                    />
                    <FieldDescription>{t("addressHint")}</FieldDescription>
                    {fieldError("address")}
                  </Field>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field invalid={invalid("birthday")}>
                      <FieldLabel>{t("birthday")}</FieldLabel>
                      <Input
                        name="birthday"
                        defaultValue={context.birthday}
                        placeholder={t("birthdayPlaceholder")}
                        autoComplete="bday"
                      />
                      <FieldDescription>{t("optional")}</FieldDescription>
                      {fieldError("birthday")}
                    </Field>
                  </div>
                  {failure && !failure.field && (
                    <Alert inset variant="destructive" live>
                      <Icon name="circle-alert" />
                      <AlertDescription>
                        {t(`errors.${failure.error}`)}
                      </AlertDescription>
                    </Alert>
                  )}
                  {saved && (
                    <Alert inset variant="success" live>
                      <Icon name="circle-check" />
                      <AlertTitle>{t("savedTitle")}</AlertTitle>
                      <AlertDescription>
                        {t("savedDescription")}
                      </AlertDescription>
                    </Alert>
                  )}
                </FieldGroup>
              </form>
            </CardContent>
            <CardFooter>
              <span className="flex-1 text-caption text-muted-foreground">
                {dirty ? t("unsaved") : t("private")}
              </span>
              <Button type="submit" form={formId} pending={saving}>
                {t("save")}
              </Button>
            </CardFooter>
          </Card>
          <SettingsList
            title={t("usesTitle")}
            description={t("usesDescription")}
            density="compact"
            rows={[
              {
                id: "address",
                label: t("useAddress"),
                description: t("useAddressHint"),
                control: {
                  type: "switch",
                  checked: uses.address,
                  onChange: (address) => onUsesChange?.({ ...uses, address }),
                },
              },
              {
                id: "birthday",
                label: t("useBirthday"),
                description: t("useBirthdayHint"),
                control: {
                  type: "switch",
                  checked: uses.birthday,
                  onChange: (birthday) => onUsesChange?.({ ...uses, birthday }),
                },
              },
              {
                id: "learn",
                label: t("useLearn"),
                description: t("useLearnHint"),
                control: {
                  type: "switch",
                  checked: uses.learn,
                  onChange: (learn) => onUsesChange?.({ ...uses, learn }),
                },
              },
            ]}
            footer={t("usesFooter")}
          />
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the form's card (two pairs of fields, the text box, two fields, Save) and the list. */
export function AgentContextSkeleton() {
  // A field: its label (20px), the control and, when the page gives one, its hint (21px) under it.
  const field = (key: string, hint = false, tall = false) => (
    <div key={key} className="grid gap-2">
      <div className="flex h-5 items-center">
        <Skeleton shape="line" className="h-3.5 w-24" />
      </div>
      {tall ? (
        <Skeleton shape="field" className="h-17 w-full" />
      ) : (
        <Skeleton shape="field" className="w-full" />
      )}
      {hint && (
        <div className="flex h-5 items-center">
          <Skeleton shape="line" className="h-3 w-64 max-w-full" />
        </div>
      )}
    </div>
  )
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card size="sm">
          <SkeletonCardHead />
          <FieldGroup>
            <div className="grid gap-4 md:grid-cols-2">
              {field("agent", true)}
              {field("name")}
            </div>
            {field("about", true, true)}
            <div className="grid gap-4 md:grid-cols-2">
              {field("email")}
              {field("phone")}
            </div>
            {field("address", true)}
            <div className="grid gap-4 md:grid-cols-2">
              {field("birthday", true)}
            </div>
          </FieldGroup>
          <div className="flex items-center justify-between gap-4 border-t border-border-muted pt-3">
            <Skeleton shape="line" className="h-3 w-48" />
            <Skeleton shape="field" className="w-20" />
          </div>
        </Card>
        <Card size="sm">
          <SkeletonCardHead />
          <SkeletonRows rows={3} media={false} control="switch" />
          <div className="border-t border-border-muted pt-3">
            <Skeleton shape="line" className="h-3 w-4/5" />
          </div>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
