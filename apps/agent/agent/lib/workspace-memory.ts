import {
  addPersonalMemories,
  addTeamMemory,
  type DataAccessLevel,
  dataAccessFor,
  defaultDataAccess,
  deletePersonalMemory,
  getDb,
  getMemorySettings,
  listPersonalMemories,
  MEMORY_CATEGORIES,
  MEMORY_TEXT_MAX_LENGTH,
  type PersonalMemory,
  recallMemories,
  type TeamMemoryRecord,
} from "@eve-super-agent/db"
import { defineMemoryProvider, type MemoryScopeContext } from "eve/memory"
import { defineTool } from "eve/tools"
import { always, never } from "eve/tools/approval"
import { z } from "zod"

import { createFence } from "./guards"
import {
  mem0UserId,
  personalIndex,
  turnQuery,
  type PersonalIndex,
} from "./mem0"
import { tenantCaller } from "./tenant"

// What Eve remembers (US-4, T-17), on the tables the Memory pages (F1, F2, F3) already read and write. One slot per
// person in a workspace: the scope is the verified workspace and person from route auth, so recall and tools can only
// ever reach that person's facts and that workspace's team facts. Saving follows the person's own switches on F1.

/** The most facts of each kind a turn recalls, newest first, so a long memory cannot crowd out the conversation. */
export const RECALL_LIMIT = 60

const fence = createFence({ label: "memory", maxChars: 16_000 })

type Caller = { tenantId: string; userId: string }

/** [workspace, person] for a signed-in person of a workspace with a database to read; null turns memory off. */
export function memoryScope(ctx: MemoryScopeContext): string[] | null {
  const caller = tenantCaller(ctx)
  if (!caller || !process.env.DATABASE_URL) return null
  return [caller.tenantId, caller.userId]
}

/**
 * A person's own facts are theirs: recalled only where they alone read the reply (the web chat, a direct message),
 * never in a channel other people share.
 */
function isShared(ctx: {
  conversation?: { space?: { type: string } }
}): boolean {
  return ctx.conversation?.space?.type === "shared"
}

/** The caller the slot was resolved for. Fails closed: a slot without a verified caller has nothing to read. */
function callerOf(ctx: Parameters<typeof tenantCaller>[0]): Caller {
  const caller = tenantCaller(ctx)
  if (!caller) throw new Error("Memory needs a signed-in workspace member.")
  return caller
}

export function personalBlock(facts: readonly PersonalMemory[]): string {
  if (facts.length === 0) return "Nothing is remembered about this person yet."
  const lines = facts
    .slice(0, RECALL_LIMIT)
    .map((fact) => `- [${fact.id}] (${fact.category}) ${fact.text}`)
  return `What you remember about the person you are talking to. Each line is a fact they can see and change on their Memory page; the id in brackets is for the forget tool.\n${fence(lines.join("\n"))}`
}

export function teamBlock(facts: readonly TeamMemoryRecord[]): string {
  if (facts.length === 0) return "The workspace keeps no team facts yet."
  const lines = facts
    .slice(0, RECALL_LIMIT)
    .map((fact) => `- ${fact.channel ? `(${fact.channel}) ` : ""}${fact.text}`)
  return `What everyone in this workspace shares, kept by its owners and admins.\n${fence(lines.join("\n"))}`
}

/**
 * The team facts this caller may read (H12): all of them, only the ones they wrote, or none. A person without a data
 * role reads their own; a channel others share reads none until it has a role.
 */
export function readableTeamFacts(
  facts: readonly TeamMemoryRecord[],
  level: DataAccessLevel,
  userId: string
): TeamMemoryRecord[] {
  if (level === "none") return []
  if (level === "read") return [...facts]
  return facts.filter(
    (fact) => fact.author?.kind === "person" && fact.author.id === userId
  )
}

/** A channel's data role (H12), by the name the channel put on the principal; nothing for a channel Eve cannot name. */
function channelAccess(ctx: Parameters<typeof callerOf>[0]) {
  const caller = callerOf(ctx)
  const name = ctx.session.auth.current?.attributes.slack_channel_name
  if (typeof name !== "string" || !name) return defaultDataAccess("channel")
  return dataAccessFor(getDb(), caller.tenantId, "channel", name)
}

/**
 * `index`: Mem0 when the deployment turns it on (T-18), which ranks a person's facts by the turn and is kept in step
 * with the database; without it, facts come newest first. The database stays the record either way.
 */
export function workspaceMemory(index: PersonalIndex | null = personalIndex()) {
  return defineMemoryProvider({
    recall: {
      async "turn.started"(ctx) {
        const caller = callerOf(ctx)
        const shared = isShared(ctx)
        const db = getDb()
        const [recalled, access] = await Promise.all([
          recallMemories(db, caller.tenantId, caller.userId, null),
          shared
            ? channelAccess(ctx)
            : dataAccessFor(db, caller.tenantId, "person", caller.userId),
        ])
        const { team } = recalled
        const teamLevel = access["team-memory"]
        // A shared space shows no personal facts, so nothing about the person goes to Mem0 for it either.
        const person =
          index && !shared
            ? await index.rank(
                mem0UserId(caller.tenantId, caller.userId),
                recalled.person,
                turnQuery(ctx.turn.input)
              )
            : recalled.person
        return {
          messages: [
            ...(shared
              ? []
              : [{ id: "memory:person", content: personalBlock(person) }]),
            ...(teamLevel === "none"
              ? []
              : [
                  {
                    id: "memory:team",
                    content: teamBlock(
                      readableTeamFacts(
                        team,
                        teamLevel,
                        // In a channel, nothing counts as the asker's own: everyone there reads the reply.
                        shared ? "channel" : caller.userId
                      )
                    ),
                  },
                ]),
          ],
        }
      },
    },
    async tools(ctx) {
      const caller = callerOf(ctx)
      // Where others read the reply, a person's memory is neither shown nor changed.
      if (isShared(ctx)) return null
      const settings = await getMemorySettings(
        getDb(),
        caller.tenantId,
        caller.userId
      )
      return {
        // Offered only while the person lets Eve remember things from chats (F1).
        ...(settings.save
          ? {
              remember: defineTool({
                description:
                  "Save one lasting fact about the person you are talking to, such as their time zone, a preference, who leads a project or a routine. Not for one-off details of this chat, and never for passwords, keys, codes, card numbers or health details. Tell the person what you saved.",
                inputSchema: z.object({
                  text: z
                    .string()
                    .min(1)
                    .max(MEMORY_TEXT_MAX_LENGTH)
                    .describe("The fact, as one short sentence."),
                  category: z
                    .enum(MEMORY_CATEGORIES)
                    .describe(
                      "preferences, people, projects, or work for routines."
                    ),
                }),
                // "Ask before saving" (F1): each new fact waits for the person's yes in the chat.
                approval: settings.askFirst
                  ? {
                      request: always(),
                      prompt: ({ input }) => `Remember “${input.text}”?`,
                    }
                  : never(),
                async execute({ text, category }) {
                  const [saved] = await addPersonalMemories(
                    getDb(),
                    caller.tenantId,
                    caller.userId,
                    [{ text, category, source: "chat" }]
                  )
                  await index?.saved(
                    mem0UserId(caller.tenantId, caller.userId),
                    saved!
                  )
                  return { saved: true, id: saved!.id, text: saved!.text }
                },
              }),
            }
          : {}),
        forget: defineTool({
          description:
            "Forget one fact you remember about the person, by the id shown in brackets in your memory. Use it when they ask you to forget something or say a fact is wrong.",
          inputSchema: z.object({ id: z.string().min(1).max(64) }),
          approval: {
            request: always(),
            prompt: () => "Forget this fact for good?",
          },
          async execute({ id }) {
            const deleted = await deletePersonalMemory(
              getDb(),
              caller.tenantId,
              caller.userId,
              id
            )
            if (deleted && index)
              await index.forgot(
                mem0UserId(caller.tenantId, caller.userId),
                await listPersonalMemories(
                  getDb(),
                  caller.tenantId,
                  caller.userId
                )
              )
            return deleted
              ? { forgotten: true }
              : {
                  forgotten: false,
                  reason: "No fact of this person has that id.",
                }
          },
        }),
        suggest_team_fact: defineTool({
          description:
            "Suggest a fact the whole workspace should share, such as a team convention or who owns an area. It waits on the Team memory page until an owner or admin keeps it. Never suggest anything private about a person.",
          inputSchema: z.object({
            text: z.string().min(1).max(MEMORY_TEXT_MAX_LENGTH),
          }),
          // The person sees what would leave their chat for the admins' review.
          approval: {
            request: always(),
            prompt: ({ input }) =>
              `Suggest to your workspace admins: “${input.text}”?`,
          },
          async execute({ text }) {
            await addTeamMemory(
              getDb(),
              caller.tenantId,
              { agent: true },
              { text }
            )
            return { suggested: true }
          },
        }),
      }
    },
  })
}
