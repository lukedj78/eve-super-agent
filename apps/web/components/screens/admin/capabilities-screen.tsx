"use client"

import { useOptimistic, useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { toggleModule } from "@/lib/admin/actions"

import { Notice } from "./admin-parts"
import { CapabilitiesView, type Module } from "./h2-capabilities"
import { ConfirmChangeDialog } from "./h6-confirm-change"

/**
 * Capabilities (H2) with its writes: the switch moves at once, and the page settles on what the server saved. Turning
 * off the browser while it keeps saved sign-ins asks first, with the workspace's name typed (H6).
 */
export function CapabilitiesScreen({
  modules,
  workspace,
  readOnly,
  browserIdentities,
}: {
  modules: Module[]
  workspace: string
  readOnly: boolean
  browserIdentities: number
}) {
  const h6 = useTranslations("Screens.H6")
  const names = useTranslations("Screens.H2.modules")
  const [failure, setFailure] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [typed, setTyped] = useState("")
  const [confirmFailed, setConfirmFailed] = useState(false)
  const [done, setDone] = useState(false)
  const [, startTransition] = useTransition()
  const [shown, flip] = useOptimistic(
    modules,
    (current, change: { id: Module["id"]; on: boolean }) =>
      current.map((module) =>
        module.id === change.id
          ? { ...module, state: change.on ? ("on" as const) : ("off" as const) }
          : module
      )
  )
  const browser = names("browser.name")
  return (
    <>
      <CapabilitiesView
        modules={shown}
        workspace={workspace}
        readOnly={readOnly}
        failure={failure}
        notice={
          done ? (
            <Notice
              tone="success"
              icon="circle-check"
              title={h6("doneTitle", { name: browser })}
            >
              {h6("doneDescription")}
            </Notice>
          ) : undefined
        }
        onToggle={(id, on) => {
          setFailure(null)
          setDone(false)
          if (id === "browser" && !on && browserIdentities > 0) {
            setTyped("")
            setConfirmFailed(false)
            setConfirming(true)
            return
          }
          startTransition(async () => {
            flip({ id, on })
            const result = await toggleModule(id, on)
            if (!result.ok) setFailure(result.error)
          })
        }}
      />
      <ConfirmChangeDialog
        open={confirming}
        change={{
          name: browser,
          loses: h6("loses.browser", { count: browserIdentities }),
          workspace,
        }}
        typed={typed}
        error={confirmFailed ? {} : undefined}
        onTypedChange={setTyped}
        onOpenChange={setConfirming}
        onConfirm={async () => {
          setConfirmFailed(false)
          const result = await toggleModule("browser", false, typed).catch(
            () => ({ ok: false as const, error: "generic" })
          )
          if (!result.ok) return setConfirmFailed(true)
          setConfirming(false)
          setDone(true)
        }}
      />
    </>
  )
}
