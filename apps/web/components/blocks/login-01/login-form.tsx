'use client'

import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@eve-super-agent/ui/components/card'
import { Button } from '@eve-super-agent/ui/components/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@eve-super-agent/ui/components/field'
import { Input } from '@eve-super-agent/ui/components/input'

function LoginForm() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Log in to Lanterna</CardTitle>
        <CardDescription>Enter your email below to log in to your account.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(event) => event.preventDefault()}>
          <FieldGroup>
            <Field>
              <FieldLabel>Email</FieldLabel>
              <Input type="email" placeholder="mara@lanterna.press" required />
            </Field>
            <Field>
              <div className="flex flex-wrap items-center gap-2">
                <FieldLabel>Password</FieldLabel>
                <Link href="#forgot" className="ms-auto whitespace-nowrap text-sm text-muted-foreground no-underline hover:text-foreground hover:underline hover:underline-offset-4">
                  Forgot your password?
                </Link>
              </div>
              <Input type="password" required />
            </Field>
            <div className="flex flex-col gap-2">
              <Button type="submit">Log in</Button>
              <Button variant="outline">Log in with single sign-on</Button>
              <FieldDescription className="text-center">
                No account yet? <Link href="#signup" className="underline">Sign up</Link>
              </FieldDescription>
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}

export { LoginForm }
