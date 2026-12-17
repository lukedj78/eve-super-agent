import { schema } from "@eve-super-agent/db"
import {
  DEFAULT_MODEL,
  getTenantSettings,
  saveTenantSettings,
} from "@eve-super-agent/db"
import { and, eq } from "drizzle-orm"
import { describe, expect, it } from "vitest"

import { getTenantCaller } from "../src/index.ts"

import { jsonPost, setup } from "./helpers.ts"

/** A person who signs up and opens a workspace; returns their cookie. */
async function personWithWorkspace(
  ctx: Awaited<ReturnType<typeof setup>>,
  email: string,
  workspace: string
) {
  await ctx.auth.handler(
    jsonPost("/email-otp/send-verification-otp", { email, type: "sign-in" })
  )
  const signedIn = await ctx.auth.handler(
    jsonPost("/sign-in/email-otp", {
      email,
      otp: ctx.codeSentTo(email),
      name: "Person",
    })
  )
  const cookie = signedIn.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ")
  const created = await ctx.auth.handler(
    jsonPost(
      "/organization/create",
      { name: workspace, slug: workspace.toLowerCase().replace(/\W+/g, "-") },
      { cookie }
    )
  )
  expect(created.status).toBe(200)
  return { cookie, headers: new Headers({ cookie }) }
}

describe("tenant caller", () => {
  it("carries the tenant and the role, and is null without a session or a workspace", async () => {
    const ctx = await setup()
    const maya = await personWithWorkspace(ctx, "maya@example.com", "Acme")
    const caller = await getTenantCaller(ctx.auth, ctx.db, maya.headers)
    expect(caller).toMatchObject({
      email: "maya@example.com",
      role: "owner",
    })
    expect(caller?.organizationId).toBeTruthy()
    expect(await getTenantCaller(ctx.auth, ctx.db, new Headers())).toBeNull()
  })

  it("stops being a tenant caller the moment the membership is removed", async () => {
    const ctx = await setup()
    const maya = await personWithWorkspace(ctx, "maya@example.com", "Acme")
    const caller = await getTenantCaller(ctx.auth, ctx.db, maya.headers)
    await ctx.db
      .delete(schema.member)
      .where(
        and(
          eq(schema.member.userId, caller!.userId),
          eq(schema.member.organizationId, caller!.organizationId)
        )
      )
    expect(await getTenantCaller(ctx.auth, ctx.db, maya.headers)).toBeNull()
  })

  it("keeps two tenants apart", async () => {
    const ctx = await setup()
    const a = await personWithWorkspace(ctx, "a@example.com", "Alpha")
    const b = await personWithWorkspace(ctx, "b@example.com", "Beta")
    const callerA = await getTenantCaller(ctx.auth, ctx.db, a.headers)
    const callerB = await getTenantCaller(ctx.auth, ctx.db, b.headers)
    expect(callerA!.organizationId).not.toBe(callerB!.organizationId)

    await saveTenantSettings(ctx.db, callerA!.organizationId, callerA!.userId, {
      model: "anthropic/claude-opus-5.5",
      instructions: "Answer in Italian.",
    })
    expect(
      await getTenantSettings(ctx.db, callerA!.organizationId)
    ).toMatchObject({
      model: "anthropic/claude-opus-5.5",
      instructions: "Answer in Italian.",
    })
    expect(
      await getTenantSettings(ctx.db, callerB!.organizationId)
    ).toMatchObject({ model: DEFAULT_MODEL, instructions: null })
  })
})

describe("tenant settings", () => {
  it("refuses a model outside the allow-list and falls back when a stored one is retired", async () => {
    const ctx = await setup()
    const maya = await personWithWorkspace(ctx, "maya@example.com", "Acme")
    const caller = await getTenantCaller(ctx.auth, ctx.db, maya.headers)
    await expect(
      saveTenantSettings(ctx.db, caller!.organizationId, caller!.userId, {
        model: "openai/gpt-nope" as never,
      })
    ).rejects.toThrow(/Unknown model/)
    await ctx.db
      .insert(schema.tenantSettings)
      .values({
        organizationId: caller!.organizationId,
        model: "retired/model",
      })
    expect(
      (await getTenantSettings(ctx.db, caller!.organizationId)).model
    ).toBe(DEFAULT_MODEL)
  })
})
