"use client"

import { useTranslations } from "next-intl"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@eve-super-agent/ui/components/input-otp"

// T27 in a customer's chat (I9): the email typed in the form proves nothing, so before Eve reads an order the customer
// confirms it with a code sent to it. The card sits under the messages, in line with Eve's, until it is confirmed.
// Shared by the board and the customer's page, so both draw the same card. DESIGN.md, "Confermare l'email (T27)".

export type EmailCheckProblem =
  "wrong" | "expired" | "locked" | "incomplete" | "limit" | "notSent"

const CODE_PROBLEMS: readonly EmailCheckProblem[] = [
  "wrong",
  "expired",
  "locked",
  "incomplete",
]

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

export function EmailCheckCard({
  business,
  email,
  sent,
  code,
  problem,
  busy,
  resendIn,
  onCodeChange,
  onSend,
  onConfirm,
}: {
  business: string
  email: string
  /** A code went to the email and still works: the card asks for it. */
  sent: boolean
  code: string
  problem: EmailCheckProblem | null
  busy: "send" | "confirm" | null
  /** Seconds before another code may be asked for; null when no more codes can be sent. */
  resendIn: number | null
  onCodeChange: (code: string) => void
  onSend: () => void
  onConfirm: () => void
}) {
  const t = useTranslations("Screens.I9.emailCheck")
  const codeProblem = problem !== null && CODE_PROBLEMS.includes(problem)
  const sendProblem = problem !== null && !codeProblem
  return (
    <div className="ps-10">
      <Bubble variant="outline" className="max-w-full">
        <BubbleContent>
          <form
            noValidate
            className="grid gap-3 py-1"
            onSubmit={(event) => {
              event.preventDefault()
              if (busy) return
              if (sent) onConfirm()
              else onSend()
            }}
          >
            <span className="font-label">{t("title")}</span>
            {sent ? (
              <>
                <Field invalid={codeProblem}>
                  <FieldLabel>{t("code")}</FieldLabel>
                  <InputOTP
                    stretch
                    maxLength={6}
                    value={code}
                    onValueChange={onCodeChange}
                    aria-invalid={codeProblem}
                  >
                    <InputOTPGroup>
                      {[0, 1, 2, 3, 4, 5].map((index) => (
                        <InputOTPSlot key={index} index={index} />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                  <FieldDescription>{t("sent", { email })}</FieldDescription>
                  {codeProblem && <FieldError>{t(problem)}</FieldError>}
                </Field>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    pending={busy === "confirm"}
                  >
                    {t("confirm")}
                  </Button>
                  {resendIn === null ? null : resendIn > 0 ? (
                    <FieldDescription>
                      {t("resendIn", { time: clock(resendIn) })}
                    </FieldDescription>
                  ) : (
                    <Button
                      type="button"
                      variant="link"
                      size="inline"
                      pending={busy === "send"}
                      onClick={onSend}
                    >
                      {t("resend")}
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <>
                <FieldDescription>
                  {t("asked", { business, email })}
                </FieldDescription>
                {resendIn !== null && (
                  <div>
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      pending={busy === "send"}
                      disabled={resendIn > 0}
                    >
                      <Icon name="mail" />
                      {resendIn > 0
                        ? t("resendIn", { time: clock(resendIn) })
                        : t("send")}
                    </Button>
                  </div>
                )}
              </>
            )}
            {/* Under the button: a code that could not go, the last code worn out, or no codes left. */}
            {(sendProblem || (!sent && (problem || resendIn === null))) && (
              <Field invalid>
                <FieldError>{t(problem ?? "limit", { business })}</FieldError>
              </Field>
            )}
          </form>
        </BubbleContent>
      </Bubble>
    </div>
  )
}
