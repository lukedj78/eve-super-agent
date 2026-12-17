'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button } from '@eve-super-agent/ui/components/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@eve-super-agent/ui/components/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@eve-super-agent/ui/components/field'
import { Icon } from '@eve-super-agent/ui/components/icon'
import { Input } from '@eve-super-agent/ui/components/input'

// How long the person waits before asking for the link again, in seconds.
const RESEND_AFTER = 42

// Counts down from `from` seconds each time `key` changes; a null key stops it.
function useCountdown(from: number, key: string | null) {
  const [left, setLeft] = useState(from)
  useEffect(() => {
    if (key === null) return
    setLeft(from)
    const timer = setInterval(() => setLeft((value) => Math.max(0, value - 1)), 1000)
    return () => clearInterval(timer)
  }, [from, key])
  return left
}

function ForgotPasswordForm() {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [round, setRound] = useState(0)
  const left = useCountdown(RESEND_AFTER, sentTo === null ? null : `${sentTo}:${round}`)
  const clock = `0:${String(left).padStart(2, '0')}`

  if (sentTo) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-4 text-center">
          <span className="grid aspect-square w-12 flex-none place-items-center self-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
            <Icon name="mail" className="size-6" />
          </span>
          <CardHeader className="flex flex-col items-center gap-[6px] text-center">
            <CardTitle>Check your inbox</CardTitle>
            <CardDescription className="text-balance">We sent a link to {sentTo}. It works for 30 minutes.</CardDescription>
          </CardHeader>
          <div className="flex flex-col gap-2">
            <Button variant="outline" disabled={left > 0} onClick={() => setRound((value) => value + 1)}>
              {left > 0 ? `Send it again in ${clock}` : 'Send it again'}
            </Button>
            <Button variant="link" onClick={() => setSentTo(null)}>
              Use another email
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Forgot your password?</CardTitle>
        <CardDescription>Enter the email of your Lanterna account and we’ll send you a link to choose a new one.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            setSentTo(email)
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel>Email</FieldLabel>
              <Input
                type="email"
                placeholder="mara@lanterna.press"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <div className="flex flex-col gap-2">
              <Button type="submit">Send the link</Button>
              <FieldDescription className="text-center">
                Remembered it? <Link href="#login" className="underline">Log in</Link>
              </FieldDescription>
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}

export { ForgotPasswordForm }
