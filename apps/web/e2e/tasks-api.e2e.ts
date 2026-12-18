import { TASKS_API } from "../lib/api/spec.ts"
import { expect, signUp, test } from "./people.ts"

// The tasks API that the API docs page (E2) documents: every example on the page is sent as it is shown, and the API
// keeps to the workspace of the session, refuses a write from another site and one that is not JSON.

const example = (id: string) =>
  TASKS_API.find((endpoint) => endpoint.id === id)!

test("the tasks API answers the documented examples, for the session's workspace only", async ({
  page,
  browser,
}) => {
  expect((await page.request.get("/api/tasks")).status()).toBe(401)

  await signUp(page)
  const created = await page.request.post("/api/tasks", {
    data: JSON.parse(example("create").request!),
  })
  expect(created.status()).toBe(example("create").status)
  const task = await created.json()
  expect(task).toMatchObject({
    title: "Review the pricing page copy",
    status: "open",
    due: "2026-12-19",
    owner: { type: "agent" },
  })
  expect(Object.keys(task).sort()).toEqual(
    Object.keys(JSON.parse(example("create").response!)).sort()
  )

  const listed = await (await page.request.get("/api/tasks?status=open")).json()
  expect(listed.tasks.map((t: { id: string }) => t.id)).toEqual([task.id])
  expect((await page.request.get(`/api/tasks/${task.id}`)).status()).toBe(200)

  const updated = await page.request.patch(`/api/tasks/${task.id}`, {
    data: JSON.parse(example("update").request!),
  })
  expect(updated.status()).toBe(200)
  expect(await updated.json()).toMatchObject({
    status: "done",
    completed_at: expect.any(String),
  })

  // Refused: a day that does not exist, a body that is not JSON, a write from another site.
  const badDay = await page.request.post("/api/tasks", {
    data: { title: "Pay rent", due: "2026-02-30" },
  })
  expect(badDay.status()).toBe(400)
  expect(await badDay.json()).toEqual({ error: "invalid", field: "due" })
  const form = await page.request.post("/api/tasks", {
    form: { title: "From a form" },
  })
  expect(form.status()).toBe(415)
  const crossSite = await page.request.post("/api/tasks", {
    data: { title: "From elsewhere" },
    headers: { origin: "https://elsewhere.example" },
  })
  expect(crossSite.status()).toBe(403)

  // Someone in another workspace does not find it, by any route.
  const other = await browser.newContext()
  const stranger = await other.newPage()
  await signUp(stranger, { workspace: "Northwind" })
  expect(
    (await (await stranger.request.get("/api/tasks")).json()).tasks
  ).toEqual([])
  expect((await stranger.request.get(`/api/tasks/${task.id}`)).status()).toBe(
    404
  )
  expect(
    (
      await stranger.request.patch(`/api/tasks/${task.id}`, {
        data: { title: "Taken" },
      })
    ).status()
  ).toBe(404)
  expect(
    (await stranger.request.delete(`/api/tasks/${task.id}`)).status()
  ).toBe(404)
  await other.close()

  expect((await page.request.delete(`/api/tasks/${task.id}`)).status()).toBe(
    example("delete").status
  )
  expect((await page.request.get(`/api/tasks/${task.id}`)).status()).toBe(404)
})

test("the spec the API docs page downloads describes every endpoint", async ({
  page,
}) => {
  const response = await page.request.get("/api/openapi")
  expect(response.headers()["content-disposition"]).toContain(
    "eve-tasks-api.json"
  )
  const spec = await response.json()
  expect(spec.openapi).toBe("3.1.0")
  for (const endpoint of TASKS_API)
    expect(
      spec.paths[endpoint.path][endpoint.method.toLowerCase()].operationId
    ).toBe(endpoint.id)
})
