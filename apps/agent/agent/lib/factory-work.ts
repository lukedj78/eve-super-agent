import type { SessionAuthContext } from "eve/context"

import { accessHere } from "./access"
import { personAuth } from "./channels/people"
import { codeSandboxKind } from "./code-sandbox"
import { githubAppConfigured } from "./github-app"

// The factory's own work (E15, E5), each in a session of its own on the factory-work channel, as a member of the
// workspace: a repository an admin onboarded gets Eve's setup pull request, and a run a person answered or restarted
// on its page goes on. The pages ask at once (POST /eve/v1/factory-work/…); a schedule picks up what the ask missed.
// Everything is read from the database and taken up once, so asking again starts nothing twice. All of it needs the
// Coding module: a sandbox and Eve's GitHub App on the server, and the module on for the workspace.

export type FactoryStart = {
  address: string
  auth: SessionAuthContext
  title: string
  message: string
  key: string
}

/** Whether Eve can work on this workspace's repositories at all. */
export async function codeReady(organizationId: string): Promise<boolean> {
  if (!process.env.DATABASE_URL || !codeSandboxKind() || !githubAppConfigured())
    return false
  const { getDb, getEnabledModules } = await import("@eve-super-agent/db")
  return (await getEnabledModules(getDb(), organizationId)).includes("code")
}

/** The member's auth on the factory's sessions, or null when they left the workspace or have no access here. */
async function memberHere(
  organizationId: string,
  userId: string | null
): Promise<SessionAuthContext | null> {
  if (!userId) return null
  const { findWorkspaceMember, getDb } = await import("@eve-super-agent/db")
  const person = await findWorkspaceMember(getDb(), organizationId, userId)
  if (!person) return null
  const access = await accessHere(organizationId, "web", person)
  if (!access) return null
  return personAuth("web", organizationId, person, { access })
}

/** The setups waiting to start: a session each, as the admin who onboarded the repository. */
export async function repoSetups(): Promise<FactoryStart[]> {
  if (!process.env.DATABASE_URL) return []
  const { getDb, pendingRepoSetups, takeUpRepoSetup } =
    await import("@eve-super-agent/db")
  const db = getDb()
  const starts: FactoryStart[] = []
  for (const repo of await pendingRepoSetups(db)) {
    if (!(await codeReady(repo.organizationId))) continue
    const auth = await memberHere(repo.organizationId, repo.addedBy)
    if (!auth || !(await takeUpRepoSetup(db, repo.id))) continue
    starts.push({
      address: `factory-setup:${repo.id}`,
      key: `factory-setup:${repo.id}`,
      auth,
      title: `Set up ${repo.name}`,
      message: [
        `An admin asked Eve to work on the repository ${repo.name}. Set it up for the factory:`,
        `call code_start with repo ${repo.name} and the title "Set up Eve on ${repo.name}".`,
        "Read the README, the package or build files and the CI configuration, find how to install, build and test it,",
        "run those checks with code_check, then write an AGENTS.md at the root with what you found: the commands,",
        "the layout, the conventions. Open it as a draft pull request with code_open_pr. Merging it makes the repository",
        "active in the factory.",
      ].join(" "),
    })
  }
  return starts
}

const STATIONS = {
  classifier: "decide what kind of ticket it is and whether Eve can take it",
  researcher: "read the code the ticket touches",
  analyst: "write the plan: what changes, where, and how to check it",
  implementer:
    "make the change in a coding task (code_start, then code_check), and open the draft pull request (code_open_pr)",
  reviewer:
    "review the pull request's diff against the ticket and the plan, and say what to look at",
} as const

/** How a run goes, for the session that works on it. */
export function runBrief(run: {
  id: string
  repo: string | null
  number: number
  title: string
}): string {
  return [
    `This is the factory's run ${run.id} for the ticket #${run.number} "${run.title}" on ${run.repo}.`,
    "It goes through five stations in order:",
    ...Object.entries(STATIONS).map(([key, what]) => `${key}: ${what}.`),
    "At each station, report its steps and then its end with factory_station: done with a one-line result, asking",
    "with a question when only a person can decide (the run waits for the answer on its page), or failed with the",
    "reason. After the implementer, pass the pull request's number. Stop when a station is asking or failed.",
  ].join(" ")
}

/** A run a person answered or restarted on its page, as a session that goes on from its station. */
export async function carryFactoryRun(id: string): Promise<FactoryStart | null> {
  if (!process.env.DATABASE_URL || !/^[\w-]{1,64}$/.test(id)) return null
  const { findFactoryRun, getDb, takeUpFactoryResume } =
    await import("@eve-super-agent/db")
  const db = getDb()
  const run = await findFactoryRun(db, id)
  if (!run?.resumeRequestedAt || run.status !== "running" || !run.repo)
    return null
  if (!(await codeReady(run.organizationId))) return null
  const answered = run.answer && run.answeredBy
  const auth = await memberHere(
    run.organizationId,
    answered ? run.answeredBy : run.startedBy
  )
  if (!auth) return null
  const taken = await takeUpFactoryResume(db, run.id)
  if (!taken) return null
  const station =
    taken.stations.find((item) => item.state === "running")?.key ??
    "classifier"
  const done = taken.stations
    .filter((item) => item.state === "done" && item.result)
    .map((item) => `${item.key}: ${item.result}`)
  return {
    address: `factory-run:${run.id}`,
    key: `factory-run:${run.id}:${taken.resumedAt.toISOString()}`,
    auth,
    title: `#${run.number} ${run.title}`,
    message: [
      runBrief(taken),
      ...(done.length ? [`Done so far: ${done.join("; ")}.`] : []),
      answered && taken.questionStation === station
        ? `The ${station} asked "${taken.question}" and a person answered: "${taken.answer}". Go on from the ${station}.`
        : `A person restarted the ${station} from the run's page. Do it again from the start.`,
    ].join(" "),
  }
}
