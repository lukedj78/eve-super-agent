import { en, expect, send, signUp, test } from "./people.ts"

const { Chat } = en

test("a message gets its reply, and the chat is still there after a reload", async ({
  page,
}) => {
  await signUp(page)
  await page.goto("/en/chat")
  await send(page, "Plan the spring launch")

  const conversation = page.getByLabel(Chat.conversation)
  await expect(
    conversation.getByText("You asked: Plan the spring launch")
  ).toBeVisible()
  await expect(
    conversation.getByRole("listitem").filter({ hasText: "Second point" })
  ).toBeVisible()
  await page.waitForURL(/\/en\/chat\/[^/]+$/)

  await page.reload()
  await expect(
    conversation.getByText("You asked: Plan the spring launch")
  ).toBeVisible()
  await send(page, "And the budget?")
  await expect(
    conversation.getByText("You asked: And the budget?")
  ).toBeVisible()
})

test("a chat does not open for a person of another workspace", async ({
  page,
  browser,
}) => {
  await signUp(page)
  await page.goto("/en/chat")
  await send(page, "Our confidential numbers")
  await expect(
    page.getByText("You asked: Our confidential numbers")
  ).toBeVisible()
  await page.waitForURL(/\/en\/chat\/[^/]+$/)

  const other = await browser.newPage()
  await signUp(other, { workspace: "Another Studio" })
  await other.goto(page.url())
  await expect(
    other.getByRole("heading", { name: Chat.error.openTitle })
  ).toBeVisible({ timeout: 20_000 })
  await expect(other.getByText("Our confidential numbers")).toHaveCount(0)
  await other.close()
})
