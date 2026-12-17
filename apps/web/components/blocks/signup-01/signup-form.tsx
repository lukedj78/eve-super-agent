'use client'

import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@eve-super-agent/ui/components/card'
import { Button } from '@eve-super-agent/ui/components/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@eve-super-agent/ui/components/field'
import { Input } from '@eve-super-agent/ui/components/input'

function SignupForm() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
        <CardDescription>Enter your details below to create your Lanterna account.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(event) => event.preventDefault()}>
          <FieldGroup>
            <Field>
              <FieldLabel>Full name</FieldLabel>
              <Input placeholder="Mara Rinaldi" required />
            </Field>
            <Field>
              <FieldLabel>Email</FieldLabel>
              <Input type="email" placeholder="mara@lanterna.press" required />
              <FieldDescription>We use it to reach you. We never share it.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel>Password</FieldLabel>
              <Input type="password" required />
              <FieldDescription>At least 8 characters.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel>Confirm password</FieldLabel>
              <Input type="password" required />
            </Field>
            <div className="flex flex-col gap-2">
              <Button type="submit">Create account</Button>
              <Button variant="outline">Sign up with single sign-on</Button>
              <FieldDescription className="text-center">
                Already have an account? <Link href="#login" className="underline">Log in</Link>
              </FieldDescription>
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}

export { SignupForm }
