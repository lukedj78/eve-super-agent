import {
  addDataModel,
  dataModelName,
  DataModelInputError,
  listDataModels,
  modelColumnsText,
  parseModelColumns,
  removeDataModel,
  schema,
  setDataModelAccess,
  updateDataModel,
} from "@eve-super-agent/db"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"

import { jsonPost, setup } from "./helpers.ts"

// Company knowledge sources (F6): https addresses and Slack channel names only, a new source waits for its first sync,
// pause, resume and retry, and another workspace neither sees nor changes them, nor their citations.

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
  alice = (
    await ctx.db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, "alice@example.com"))
  )[0]!.id
})

const draft = {
  name: "orders",
  description: "One row per paid order",
  location: "Warehouse › analytics",
  columns: "order_id uuid The order, unique\namount_cents integer - Total paid",
  examples: "- How much did we sell in November?",
}

describe("data catalogue", () => {
  it("reads model names and columns as a warehouse writes them", () => {
    expect(dataModelName(" analytics.orders ")).toBe("analytics.orders")
    expect(dataModelName("drop table;")).toBeNull()
    expect(parseModelColumns(draft.columns)).toEqual([
      { name: "order_id", type: "uuid", description: "The order, unique" },
      { name: "amount_cents", type: "integer", description: "Total paid" },
    ])
    expect(parseModelColumns("order_id")).toBeNull()
    expect(parseModelColumns("a int\nA text")).toBeNull()
    expect(modelColumnsText(parseModelColumns(draft.columns)!)).toBe(
      "order_id uuid The order, unique\namount_cents integer Total paid"
    )
  })

  it("documents a model at ask, once per name, for its workspace only", async () => {
    const id = await addDataModel(ctx.db, alpha, alice, draft)
    await expect(
      addDataModel(ctx.db, alpha, alice, { ...draft, name: "Orders" })
    ).rejects.toBeInstanceOf(DataModelInputError)
    const [model] = await listDataModels(ctx.db, alpha)
    expect(model).toMatchObject({
      name: "orders",
      access: "ask",
      columns: 2,
      examples: ["How much did we sell in November?"],
      rowCount: null,
    })
    expect(await listDataModels(ctx.db, beta)).toEqual([])
    expect(await updateDataModel(ctx.db, beta, id, draft)).toBe(false)
    expect(await setDataModelAccess(ctx.db, beta, id, "allowed")).toBeNull()
    expect(await removeDataModel(ctx.db, beta, id)).toBeNull()
    expect(await setDataModelAccess(ctx.db, alpha, id, "anything")).toBeNull()
    expect(await setDataModelAccess(ctx.db, alpha, id, "blocked")).toBe(
      "orders"
    )
    expect(
      await updateDataModel(ctx.db, alpha, id, {
        ...draft,
        description: "Paid orders",
      })
    ).toBe(true)
    expect((await listDataModels(ctx.db, alpha))[0]).toMatchObject({
      description: "Paid orders",
      access: "blocked",
    })
    expect(await removeDataModel(ctx.db, alpha, id)).toBe("orders")
    expect(await listDataModels(ctx.db, alpha)).toEqual([])
  })
})
