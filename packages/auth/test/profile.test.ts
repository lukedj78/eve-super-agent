import { describe, expect, it } from "vitest"

import { isTimeZone } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

async function signedIn() {
  const ctx = await setup()
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", {
      email: "maya@example.com",
      type: "sign-in",
    })
  )
  const res = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", {
      email: "maya@example.com",
      otp: ctx.codeSentTo("maya@example.com"),
      name: "Maya Rossi",
    })
  )
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")
  return { ...ctx, cookie }
}

describe("profile (G1)", () => {
  it("saves a name and a time zone, and reads them back", async () => {
    const { auth, cookie } = await signedIn()
    const saved = await auth.handler(
      jsonPost(
        "/update-user",
        { name: "Maya R.", timezone: "Europe/Rome" },
        { cookie }
      )
    )
    expect(saved.status).toBe(200)
    const session = await auth.api.getSession({
      headers: new Headers({ cookie }),
      query: { disableCookieCache: true },
    })
    expect(session?.user).toMatchObject({
      name: "Maya R.",
      timezone: "Europe/Rome",
    })
  })

  it("refuses a time zone that is not an IANA name", async () => {
    const { auth, cookie } = await signedIn()
    const res = await auth.handler(
      jsonPost("/update-user", { timezone: "Mars/Olympus" }, { cookie })
    )
    expect(res.status).toBe(400)
  })

  it("knows real zones and nothing else", () => {
    expect(isTimeZone("Europe/Rome")).toBe(true)
    expect(isTimeZone("UTC")).toBe(true)
    expect(isTimeZone("Mars/Olympus")).toBe(false)
    expect(isTimeZone("")).toBe(false)
    expect(isTimeZone(42)).toBe(false)
  })
})
