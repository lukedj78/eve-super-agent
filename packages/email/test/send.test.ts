import { beforeEach, describe, expect, it, vi } from "vitest"

const send = vi.fn(async (_message: Record<string, string>) => ({
  error: null,
}))
vi.mock("resend", () => ({
  Resend: class {
    emails = { send }
  },
}))

const { createEmailSender } = await import("../src/send.ts")

const email = {
  to: "someone@example.com",
  subject: "Your code",
  text: "123456",
  html: "<p>123456</p>",
} as never

describe("createEmailSender", () => {
  beforeEach(() => send.mockClear())

  it("sends to the real recipient in production", async () => {
    await createEmailSender({
      RESEND_API_KEY: "k",
      EMAIL_FROM: "Eve <a@b.c>",
      NODE_ENV: "production",
    })(email)
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      to: "someone@example.com",
      subject: "Your code",
    })
  })

  it("redirects everything to EMAIL_REDIRECT_TO and names the real recipient", async () => {
    await createEmailSender({
      RESEND_API_KEY: "k",
      EMAIL_FROM: "Eve <a@b.c>",
      EMAIL_REDIRECT_TO: "owner@example.com",
      NODE_ENV: "production",
    })(email)
    const sent = send.mock.calls[0]?.[0] ?? {}
    expect(sent).toMatchObject({
      to: "owner@example.com",
      subject: "[to someone@example.com] Your code",
    })
    expect(sent.text).toContain("To: someone@example.com")
  })
})
