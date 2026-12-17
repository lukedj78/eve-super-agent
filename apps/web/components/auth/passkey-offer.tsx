"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { Button } from "@eve-super-agent/ui/components/button"
import { FieldGroup } from "@eve-super-agent/ui/components/field"

import { useRouter } from "@/i18n/navigation"
import { authClient, passkeysSupported } from "@/lib/auth-client"

import { AuthCard, AuthNotice } from "./auth-parts"
import { PASSKEY_SKIPPED } from "./code-form"

// A9: offered once after the first sign-in, and skippable: a passkey is never the only way in (the email code stays).
export function PasskeyOffer() {
  const t = useTranslations("Auth")
  const router = useRouter()
  const [result, setResult] = useState<
    "success" | "cancelled" | "unsupported" | null
  >(() =>
    typeof window !== "undefined" && !passkeysSupported() ? "unsupported" : null
  )
  const [busy, setBusy] = useState(false)

  async function create() {
    setResult(null)
    if (!passkeysSupported()) return setResult("unsupported")
    setBusy(true)
    const { error } = await authClient.passkey.addPasskey()
    if (error) {
      setBusy(false)
      return setResult("cancelled")
    }
    setResult("success")
    router.replace("/chat")
  }

  function skip() {
    localStorage.setItem(PASSKEY_SKIPPED, "1")
    router.replace("/chat")
  }

  return (
    <AuthCard
      title={t("passkey.title")}
      description={t("passkey.description")}
      icon="key"
    >
      <FieldGroup>
        {result && (
          <AuthNotice
            tone={
              result === "success"
                ? "success"
                : result === "cancelled"
                  ? "error"
                  : "warning"
            }
          >
            {t(`passkey.${result}`)}
          </AuthNotice>
        )}
        <Button
          type="button"
          size="lg"
          pending={busy}
          disabled={result === "unsupported"}
          onClick={() => void create()}
        >
          {t("passkey.create")}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="ghost"
          disabled={busy}
          onClick={skip}
        >
          {t("passkey.skip")}
        </Button>
      </FieldGroup>
    </AuthCard>
  )
}
