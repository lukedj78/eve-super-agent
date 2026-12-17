"use client"

import {
  describeDevice,
  SecurityView,
} from "@/components/screens/settings/a10-security"
import { useClientValue } from "@/hooks/use-client-value"
import { useRouter } from "@/i18n/navigation"
import { authClient, passkeysSupported } from "@/lib/auth-client"
import {
  signOutOtherSessions,
  signOutSession,
  type ActionResult,
} from "@/lib/settings/actions"
import type { Security } from "@/lib/settings/data"

/** Better Auth's answer as the page's: ok, or the message key of what went wrong. */
function result(
  error: { code?: string | undefined; status?: number } | null
): ActionResult {
  if (!error) return { ok: true }
  // The person closed the browser's passkey prompt: nothing to report.
  if (error.code === "ERROR_CEREMONY_ABORTED") return { ok: true }
  return { ok: false, error: "generic" }
}

// A10's actions: passkeys through Better Auth in the browser, sessions through server actions. Each one reads the page
// again from the server when it is done, so what is shown is what is stored.
export function SecurityScreen({ security }: { security: Security }) {
  const router = useRouter()
  const supported = useClientValue(passkeysSupported, true)

  const then = (answer: ActionResult) => {
    if (answer.ok) router.refresh()
    return answer
  }

  return (
    <SecurityView
      security={security}
      passkeysSupported={supported}
      onAddPasskey={async () => {
        // Named after the device it was made on ("Chrome · macOS"), so the list tells them apart from the start.
        const name = describeDevice(navigator.userAgent).label ?? undefined
        const { error } = await authClient.passkey.addPasskey({ name })
        return then(result(error))
      }}
      onRenamePasskey={async (id, name) => {
        const { error } = await authClient.passkey.updatePasskey({ id, name })
        return then(result(error))
      }}
      onRemovePasskey={async (id) => {
        const { error } = await authClient.passkey.deletePasskey({ id })
        return then(result(error))
      }}
      onSignOutSession={async (id) => then(await signOutSession(id))}
      onSignOutOthers={async () => then(await signOutOtherSessions())}
    />
  )
}
