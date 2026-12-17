"use client"

import { Block as SettingsList } from "@/components/blocks/settings-list-01/block"
import { ForgotPasswordForm } from "@/components/blocks/forgot-password-01/forgot-password-form"
import { LoginForm } from "@/components/blocks/login-01/login-form"
import { SignupForm } from "@/components/blocks/signup-01/signup-form"

import { Demo, Section } from "../demo"

export function Access() {
  return (
    <Section
      id="access"
      title="Access and settings"
      description="Sign-in, sign-up and recovery (A1, A3, A11) and the settings list (G, H)."
    >
      <Demo title="Login" items={["login-01"]}>
        <LoginForm />
      </Demo>
      <Demo title="Sign up" items={["signup-01"]}>
        <SignupForm />
      </Demo>
      <Demo title="Forgot password" items={["forgot-password-01"]}>
        <ForgotPasswordForm />
      </Demo>
      <Demo title="Settings list" items={["settings-list-01"]} wide>
        <SettingsList />
      </Demo>
    </Section>
  )
}
