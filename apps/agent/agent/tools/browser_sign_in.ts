import {
  createLoginRequest,
  getBrowserSettings,
  getDb,
  readVaultPassword,
  recordBrowserSignIn,
  siteOf,
  useApprovedSignIn,
  vaultLoginsFor,
} from "@eve-super-agent/db"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { askFor } from "../lib/approval-policy"
import { sealingKey } from "../lib/channels/people"
import { asksForPassword, fillLogin, readPage } from "../lib/browser/page"
import {
  openTaskOf,
  pageForModel,
  pageOfTask,
  recordStep,
} from "../lib/browser/task"
import { browserCaller, browserFailure } from "../lib/browser/tools"

// Signing in with the person's saved login (G7, G8): the vault login for the site the browser is on fills the page's
// form; the password goes from the vault to the page and never to the model. With "Ask before signing in" on (the
// default, Browser settings), the person approves each sign-in from a link that works ten minutes; Eve waits, and once
// they approve it signs in. Signed in, the site shows among the browser's identities.
export default defineDynamic(async (ctx) => {
  const caller = await browserCaller(ctx, "browser_sign_in")
  if (!caller || !sealingKey()) return null
  const task = await openTaskOf(caller, ctx.session.id)
  if (!task?.approved || !task.remoteId) return null
  return defineTool({
    // Approved by the person on the sign-in link (G7), when their rules ask for it.
    approval: askFor("read"),
    description:
      "Sign in to the site open in the browser with the person's saved login from their vault. You never see the password. If the person asks to approve each sign-in, this returns a link card for them: tell them in one sentence and wait; when they say they approved, call this again. Give the account when they have more than one for the site.",
    inputSchema: z.object({
      reason: z.string().min(3).max(300),
      account: z.string().max(200).optional(),
    }),
    async execute({ reason, account }) {
      try {
        const db = getDb()
        const { page } = await pageOfTask(caller, ctx.session.id)
        const host = siteOf(page.url())
        const logins = await vaultLoginsFor(
          db,
          caller.tenantId,
          caller.userId,
          host
        )
        const login =
          logins.find((item) => !account || item.username === account) ??
          (account ? undefined : logins[0])
        if (!login)
          return {
            ok: false as const,
            error: `The person has no saved login for ${host}${account ? ` as ${account}` : ""}. Ask them to take the screen over for the sign-in.`,
          }
        const settings = await getBrowserSettings(
          db,
          caller.tenantId,
          caller.userId
        )
        if (
          settings.askSignIn &&
          !(await useApprovedSignIn(
            db,
            caller.tenantId,
            caller.userId,
            login.site,
            login.username
          ))
        ) {
          const request = await createLoginRequest(
            db,
            caller.tenantId,
            caller.userId,
            {
              site: login.site,
              account: login.username,
              source: "vault",
              reason,
              chatId: ctx.session.id,
              chat: task.title,
            }
          )
          await recordStep(caller, task, {
            label: `Waiting for you to approve the sign-in to ${host}`,
            kind: "wait",
          })
          const base = (process.env.BETTER_AUTH_URL ?? "").replace(/\/+$/, "")
          return {
            ok: true as const,
            signedIn: false as const,
            ui: "sign-in",
            id: task.id,
            site: siteOf(login.site),
            account: login.username,
            link: `${base}/approve/${request.token}`,
            expiresAt: request.expiresAt.toISOString(),
          }
        }
        const password = await readVaultPassword(
          db,
          sealingKey(),
          caller.tenantId,
          caller.userId,
          login.id
        )
        if (!password)
          return {
            ok: false as const,
            error:
              "The saved login has no password. Ask the person to take the screen over.",
          }
        const filled = await fillLogin(page, {
          username: login.username,
          password,
        })
        const ok = filled && !(await asksForPassword(page))
        await recordBrowserSignIn(db, caller.tenantId, caller.userId, {
          site: login.site,
          login: login.username,
          loginId: login.id,
          ok,
        })
        await recordStep(caller, task, {
          label: ok
            ? `Signed in to ${host} as ${login.username}`
            : `Could not sign in to ${host}`,
          kind: "type",
          location: page.url(),
          failed: !ok,
        })
        const view = await readPage(page)
        return {
          ok: true as const,
          signedIn: ok,
          page: pageForModel(view),
        }
      } catch (error) {
        return browserFailure(error)
      }
    },
    toModelOutput(output) {
      if (!output.ok) return { type: "text", value: output.error }
      if (output.signedIn === false && "link" in output)
        return {
          type: "text",
          value: `The person has a card to approve signing in to ${output.site} as ${output.account}. Tell them in one sentence and wait for them.`,
        }
      return {
        type: "text",
        value: output.signedIn
          ? `Signed in.\n\n${output.page}`
          : `The sign-in did not go through (the page still asks for a password). Ask the person to take the screen over.\n\n${output.page}`,
      }
    },
  })
})
