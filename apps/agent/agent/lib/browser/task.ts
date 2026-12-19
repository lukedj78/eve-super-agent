import {
  addBrowserShot,
  addRunEvent,
  browserSessionOfChat,
  chatDevice,
  createBrowserSession,
  getDb,
  hostOf,
  recordRun,
  runOfBrowserSession,
  updateBrowserTask,
} from "@eve-super-agent/db"
import type { Page } from "playwright-core"

import { createFence } from "../guards"
import type { TenantCaller } from "../tenant"
import { BrowserUnavailable, closeBrowser, openBrowser, pageOf } from "./engine"
import { type PageView, readPage, screenshot } from "./page"

// A browser task (D1) and its run (E13), as Eve works: one per chat at a time, for the person of the chat. Each step Eve
// takes is a step of its turn on the task's page and an event of the run; the page's address is where Eve is. What a
// page says is data from outside, fenced.

export const fencePage = createFence({ label: "web-page", maxChars: 9000 })

export type BrowserTask = Awaited<ReturnType<typeof browserSessionOfChat>> &
  object

/** The chat's task, while it is not over. */
export async function openTaskOf(
  caller: TenantCaller,
  chatSessionId: string
): Promise<BrowserTask | null> {
  const task = await browserSessionOfChat(
    getDb(),
    caller.tenantId,
    caller.userId,
    chatSessionId
  )
  return task && task.status !== "done" ? task : null
}

/** The chat's task, or a new one for this title, with a browser that runs; its page. */
export async function startTask(
  caller: TenantCaller,
  chatSessionId: string,
  input: { title: string; channel: string }
): Promise<{ task: BrowserTask; page: Page }> {
  const db = getDb()
  let task = await openTaskOf(caller, chatSessionId)
  if (!task) {
    // Where the person's chat asked Eve to work (B1): the session keeps it. Desktop has no engine yet, so the work
    // itself runs in the browser either way.
    const devicePreference = await chatDevice(
      db,
      caller.tenantId,
      caller.userId,
      chatSessionId
    )
    const id = await createBrowserSession(db, caller.tenantId, caller.userId, {
      title: input.title,
      chatSessionId,
      status: "working",
      devicePreference,
    })
    await recordRun(db, caller.tenantId, {
      title: input.title,
      askedBy: caller.userId,
      channel: input.channel,
      sessionId: id,
    })
    task = (await openTaskOf(caller, chatSessionId))!
  }
  if (task.remoteId) {
    try {
      return { task, page: await pageOf(task.remoteId) }
    } catch {
      // The browser ended (its time ran out): a new one carries on the task.
    }
  }
  const remote = await openBrowser()
  await updateBrowserTask(db, caller.tenantId, caller.userId, task.id, {
    remote,
    status: "working",
  })
  return {
    task: { ...task, ...remote },
    page: await pageOf(remote.remoteId),
  }
}

/** The page of the chat's task; it fails when there is no task or its browser ended. */
export async function pageOfTask(
  caller: TenantCaller,
  chatSessionId: string
): Promise<{ task: BrowserTask; page: Page }> {
  const task = await openTaskOf(caller, chatSessionId)
  if (!task?.remoteId)
    throw new BrowserUnavailable(
      "There is no browser open in this chat. Open a page first."
    )
  return { task, page: await pageOf(task.remoteId) }
}

/** One step: shown on the task's page, added to the run, and where Eve is now. */
export async function recordStep(
  caller: TenantCaller,
  task: BrowserTask,
  step: {
    label: string
    kind: "open" | "click" | "type" | "read" | "download" | "wait" | "error"
    detail?: string
    location?: string
    failed?: boolean
  }
): Promise<void> {
  const db = getDb()
  const now = new Date()
  await updateBrowserTask(db, caller.tenantId, caller.userId, task.id, {
    // A wait runs until the next step: the person's part is still to do.
    step: {
      label: step.label,
      status: step.failed ? "error" : step.kind === "wait" ? "running" : "done",
    },
    ...(step.location ? { location: step.location } : {}),
  })
  const run = await runOfBrowserSession(db, caller.tenantId, task.id)
  if (run)
    await addRunEvent(
      db,
      caller.tenantId,
      run.id,
      {
        at: now.toISOString(),
        kind: step.kind,
        title: step.label,
        ...(step.detail ? { detail: step.detail.slice(0, 300) } : {}),
        ...(step.failed
          ? { state: "failed" as const }
          : step.kind === "wait"
            ? { state: "waiting" as const }
            : {}),
      },
      // Waiting for the person, then working again once Eve takes a step.
      step.kind === "wait" ? "needs-you" : "running"
    )
}

/** A screenshot of the task's page, kept with the task. */
export async function keepShot(
  caller: TenantCaller,
  task: BrowserTask,
  page: Page,
  label: string
): Promise<string> {
  return addBrowserShot(
    getDb(),
    caller.tenantId,
    task.id,
    label,
    await screenshot(page)
  )
}

/** Ends the task: the browser closes, the run ends as it went, and Eve's last words stay on the task's page. */
export async function endTask(
  caller: TenantCaller,
  task: BrowserTask,
  outcome: { done: boolean; summary: string }
): Promise<void> {
  const db = getDb()
  if (task.remoteId) await closeBrowser(task.remoteId)
  await updateBrowserTask(db, caller.tenantId, caller.userId, task.id, {
    text: outcome.summary,
    status: "done",
    remote: { remoteId: null, liveUrl: null },
  })
  const run = await runOfBrowserSession(db, caller.tenantId, task.id)
  if (run)
    await addRunEvent(
      db,
      caller.tenantId,
      run.id,
      {
        at: new Date().toISOString(),
        kind: outcome.done ? "read" : "error",
        title: outcome.summary.slice(0, 200),
        ...(outcome.done ? {} : { state: "failed" as const }),
      },
      outcome.done ? "succeeded" : "failed"
    )
}

/** What the model reads of a page: its address and title, its words fenced, and its numbered controls. */
export function pageForModel(view: PageView): string {
  const controls = view.controls
    .map(
      (c) =>
        `[${c.n}] ${c.kind}: ${c.label}${c.value ? ` (now "${c.value}")` : ""}`
    )
    .join("\n")
  return [
    `Address: ${view.url}`,
    `Title: ${view.title}`,
    fencePage(view.text),
    controls
      ? `Controls (name one by its number):\n${fencePage(controls)}`
      : "No controls on this page.",
  ].join("\n\n")
}

export { hostOf, readPage }
