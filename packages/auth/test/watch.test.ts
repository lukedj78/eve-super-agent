import {
  channelName,
  getWatchDefaults,
  listWatchedChannels,
  setWatchDefaults,
  setWatchMode,
  watchChannel,
  schema,
  WatchInputError,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Watched channels (H10): Slack channel names as Slack allows them, one of each per workspace, read only to start;
// runbook defaults per workspace with only the choices the page offers.
// Two workspaces: Alpha (Alice, owner) and Beta (Bob, owner).

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx

async function signIn(email: string, name: string) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const response = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", { email, otp: ctx.codeSentTo(email), name })
  )
  expect(response.status).toBe(200)
  return response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")
}

async function createWorkspace(cookie: string, name: string) {
  const response = await ctx.auth.handler(
    jsonPost(
      "/organization/create",
      { name, slug: name.toLowerCase() },
      { cookie }
    )
  )
  expect(response.status).toBe(200)
  return ((await response.json()) as { id: string }).id
}

const idOf = async (email: string) =>
  (
    await ctx.db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, email))
  )[0]!.id

let alpha: string
let beta: string
let alice: string

beforeAll(async () => {
  ctx = await setup()
  alpha = await createWorkspace(
    await signIn("alice@example.com", "Alice Park"),
    "Alpha"
  )
  beta = await createWorkspace(
    await signIn("bob@example.com", "Bob Stone"),
    "Beta"
  )
  alice = await idOf("alice@example.com")
})

describe("watched channels", () => {
  it("keeps Slack's names, one of each per workspace, read only to start", async () => {
    expect(channelName(" #Acme-Ops ")).toBe("#acme-ops")
    expect(channelName("has space")).toBeNull()
    const made = await watchChannel(ctx.db, alpha, alice, {
      name: "Acme-Ops",
      purpose: "Alerts",
    })
    expect(made).toMatchObject({ name: "#acme-ops", mode: "watch" })
    await expect(
      watchChannel(ctx.db, alpha, alice, { name: "#acme-ops", purpose: "" })
    ).rejects.toBeInstanceOf(WatchInputError)
    await watchChannel(ctx.db, beta, alice, { name: "#acme-ops", purpose: "" })
    expect(await setWatchMode(ctx.db, beta, made.id, "reply")).toBeNull()
    expect(await setWatchMode(ctx.db, alpha, made.id, "draft")).toEqual({
      name: "#acme-ops",
      before: "watch",
    })
    expect(
      (await listWatchedChannels(ctx.db, alpha)).map((c) => [c.name, c.mode])
    ).toEqual([["#acme-ops", "draft"]])
    expect(
      (await listWatchedChannels(ctx.db, beta)).map((c) => c.mode)
    ).toEqual(["watch"])
  })

  it("has careful runbook defaults and keeps only offered choices", async () => {
    expect(await getWatchDefaults(ctx.db, alpha)).toEqual({
      onAlert: "investigate",
      collect: ["logs", "deploys", "metrics", "incidents"],
      quietFrom: "22:00",
      quietTo: "07:00",
      closeOnResolve: true,
    })
    const next = await setWatchDefaults(ctx.db, alpha, alice, {
      onAlert: "page",
      collect: ["metrics", "logs"],
      quietFrom: "23:30",
    })
    expect(next).toMatchObject({
      onAlert: "page",
      collect: ["logs", "metrics"],
      quietFrom: "23:30",
      quietTo: "07:00",
    })
    await expect(
      setWatchDefaults(ctx.db, alpha, alice, { quietTo: "25:00" })
    ).rejects.toBeInstanceOf(WatchInputError)
    expect((await getWatchDefaults(ctx.db, beta)).onAlert).toBe("investigate")
  })
})
