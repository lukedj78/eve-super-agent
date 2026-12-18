import type { Page } from "@playwright/test"

import admin from "../messages/screens/admin.en.json" with { type: "json" }
import memory from "../messages/screens/memory.en.json" with { type: "json" }
import settings from "../messages/screens/settings.en.json" with { type: "json" }
import { en, expect, newEmail, signUp, test } from "./people.ts"

// Memory (F1, F2), skills (F4), schedules (F5), the library (F7) and the brand context (F8) keep to their owner: a
// person's facts, schedules and personal files are theirs alone, in their workspace; team facts, skills, workspace
// files and the brand context reach every member of that workspace, who reads the modules but not the audit trail.
// Another workspace sees none of it.

const { F1, F2, F3, F4, F5, F7, F8 } = memory

async function importFacts(page: Page, facts: string[]) {
  await page.goto("/en/settings/memory/import")
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel(F3.pasteLabel).fill(facts.join("\n"))
  await dialog.getByRole("button", { name: F3.read }).click()
  await dialog.getByRole("button", { name: /^Save \d/ }).click()
  await dialog.getByRole("button", { name: F3.done }).click()
  await expect(page).toHaveURL(/\/settings\/memory$/)
}

async function addTeamFact(page: Page, text: string) {
  await page.goto("/en/settings/team-memory")
  await page.getByRole("button", { name: F2.add }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel(F2.textLabel).fill(text)
  await dialog.getByRole("button", { name: F2.add }).click()
  await expect(dialog).toBeHidden()
}

async function addSkill(page: Page, name: string) {
  await page.goto("/en/knowledge/skills")
  await page.getByRole("button", { name: F4.new }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel(F4.nameLabel).fill(name)
  await dialog.getByLabel(F4.summaryLabel).fill("What to check first.")
  await dialog.getByLabel(F4.trigger).fill("A release is ready.")
  await dialog.getByLabel(F4.stepsLabel).fill("Run the smoke tests")
  await dialog.getByRole("button", { name: F4.create }).click()
  await expect(dialog).toBeHidden()
}

async function writeBrand(page: Page, voice: string) {
  await page.goto("/en/knowledge/brand")
  await page.getByRole("button", { name: F8.write }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel(F8.section.voice).fill(voice)
  await dialog.getByRole("button", { name: F8.saveFirst }).click()
  await expect(dialog).toBeHidden()
}

async function uploadFile(page: Page, name: string, personal: boolean) {
  await page.goto("/en/library")
  await page.getByRole("button", { name: F7.upload }).first().click()
  const dialog = page.getByRole("dialog")
  await dialog.locator('input[type="file"]').setInputFiles({
    name,
    mimeType: "text/plain",
    buffer: Buffer.from(name),
  })
  if (personal) await dialog.getByRole("radio", { name: F7.onlyMe }).click()
  await dialog.getByRole("button", { name: F7.uploadAction }).click()
  await expect(dialog).toBeHidden()
}

async function addSchedule(page: Page, task: string) {
  await page.goto("/en/schedules")
  await page.getByRole("button", { name: F5.new }).first().click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel(F5.taskLabel).fill(task)
  await dialog.getByRole("button", { name: F5.create }).click()
  await expect(dialog).toBeHidden()
}

test("memory, skills, schedules, files and the brand stay with their person and workspace, and members only read the shared ones", async ({
  page,
  browser,
}) => {
  await signUp(page)
  const mine = "Prefers to be called Maya"
  const team = "Our brand voice is friendly and concise"
  await importFacts(page, [mine])
  await expect(page.getByText(mine, { exact: true })).toBeVisible()
  await addTeamFact(page, team)
  const skill = "Release checklist"
  await addSkill(page, skill)
  const schedule = "Send me the weekly metrics"
  await addSchedule(page, schedule)
  const voice = "Friendly, precise, never pushy"
  await writeBrand(page, voice)
  await uploadFile(page, "Team handbook.txt", false)
  await uploadFile(page, "My notes.txt", true)
  // What the owner tells Eve about themselves (G3) is theirs alone.
  const about = "Leads the studio, answers in Italian"
  await page.goto("/en/settings/context")
  await page.getByRole("textbox", { name: settings.G3.about }).fill(about)
  await page.getByRole("button", { name: settings.G3.save }).click()
  await expect(page.getByText(settings.G3.savedTitle)).toBeVisible()

  // A member of the same workspace: none of the owner's own facts, the team's to read only.
  const email = newEmail()
  const sent = await page.request.post("/api/auth/organization/invite-member", {
    data: { email, role: "member" },
  })
  const invitation = (await sent.json()) as {
    id: string
    organizationId: string
  }
  const memberContext = await browser.newContext()
  const member = await memberContext.newPage()
  await signUp(member, { workspace: null, email })
  for (const [path, data] of [
    ["accept-invitation", { invitationId: invitation.id }],
    ["set-active", { organizationId: invitation.organizationId }],
  ] as const) {
    const response = await member.request.post(
      `/api/auth/organization/${path}`,
      { data }
    )
    expect(response.ok(), path).toBe(true)
  }
  await member.goto("/en/settings/memory")
  await expect(
    member.getByRole("heading", { name: F1.emptyTitle })
  ).toBeVisible()
  await member.goto("/en/settings/team-memory")
  await expect(
    member.getByText(team, { exact: true }).filter({ visible: true })
  ).toBeVisible()
  await expect(member.getByRole("button", { name: F2.add })).toHaveCount(0)
  await expect(
    member.getByRole("button", { name: F2.menu.replace("{text}", team) })
  ).toHaveCount(0)
  await member.goto("/en/knowledge/skills")
  await expect(member.getByText("Run the smoke tests")).toBeVisible()
  await expect(member.getByRole("button", { name: F4.new })).toHaveCount(0)
  await expect(
    member.getByRole("button", { name: F4.edit, exact: true })
  ).toHaveCount(0)
  await member.goto("/en/knowledge/brand")
  await expect(member.getByText(voice)).toBeVisible()
  await expect(member.getByRole("button", { name: F8.edit })).toHaveCount(0)
  await member.goto("/en/library")
  await expect(member.getByText("Team handbook.txt")).toBeVisible()
  await expect(member.getByText("My notes.txt")).toHaveCount(0)
  // A workspace file the member did not upload: no Delete.
  await member
    .getByRole("button", {
      name: F7.menu.replace("{name}", "Team handbook.txt"),
    })
    .click()
  await expect(member.getByRole("menuitem", { name: F7.delete })).toHaveCount(0)
  await member.keyboard.press("Escape")
  // Schedules are the owner's own: the member has none, and none of the owner's.
  await member.goto("/en/schedules")
  await expect(
    member.getByRole("heading", { name: F5.emptyTitle })
  ).toBeVisible()
  await expect(member.getByText(schedule)).toHaveCount(0)
  // The modules (H2) to read, with no switch; the audit trail (H5) is not theirs: the page does not exist for them.
  await member.goto("/en/settings/context")
  await expect(
    member.getByRole("textbox", { name: settings.G3.about })
  ).toHaveValue("")
  await expect(member.getByText(settings.G3.firstVisit)).toBeVisible()
  await member.goto("/en/admin/capabilities")
  await expect(
    member.getByRole("heading", { name: admin.H2.title })
  ).toBeVisible()
  await expect(member.getByRole("switch")).toHaveCount(0)
  await member.goto("/en/admin/approvals")
  await expect(
    member.getByRole("heading", { name: admin.H4.title })
  ).toBeVisible()
  await expect(member.getByRole("combobox")).toHaveCount(0)
  await member.goto("/en/admin/setup")
  await expect(
    member.getByRole("heading", { name: en.System.notFound.title })
  ).toBeVisible()
  await member.goto("/en/admin/providers")
  await expect(
    member.getByRole("heading", { name: en.System.notFound.title })
  ).toBeVisible()
  await expect(
    member.getByRole("heading", { name: admin.H3.title })
  ).toHaveCount(0)
  await member.goto("/en/admin/audit")
  await expect(
    member.getByRole("heading", { name: en.System.notFound.title })
  ).toBeVisible()
  await expect(
    member.getByRole("heading", { name: admin.H5.title })
  ).toHaveCount(0)
  await memberContext.close()

  // Another workspace: nothing of either.
  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await signUp(other, { workspace: "Northwind" })
  await other.goto("/en/settings/memory")
  await expect(
    other.getByRole("heading", { name: F1.emptyTitle })
  ).toBeVisible()
  await other.goto("/en/settings/team-memory")
  await expect(
    other.getByRole("heading", { name: F2.emptyTitle })
  ).toBeVisible()
  await expect(other.getByText(team)).toHaveCount(0)
  await other.goto("/en/knowledge/skills")
  await expect(
    other.getByRole("heading", { name: F4.emptyTitle })
  ).toBeVisible()
  await expect(other.getByText(skill)).toHaveCount(0)
  await other.goto("/en/knowledge/brand")
  await expect(
    other.getByRole("heading", { name: F8.emptyTitle })
  ).toBeVisible()
  await expect(other.getByText(voice)).toHaveCount(0)
  await other.goto("/en/library")
  await expect(
    other.getByRole("heading", { name: F7.emptyTitle })
  ).toBeVisible()
  await other.goto("/en/schedules")
  await expect(
    other.getByRole("heading", { name: F5.emptyTitle })
  ).toBeVisible()
  await expect(other.getByText(schedule)).toHaveCount(0)
  await otherContext.close()
})
