import {
  channelName,
  getAccessPolicy,
  getDb,
  getEnabledModules,
  getWatchDefaults,
  listWatchedChannels,
  type WatchDefaults,
  type WatchModeId,
} from "@eve-super-agent/db"

// Watched channels (H10): Slack channels where alerts arrive. Eve reads them only with the Watches module on (H2), and
// acts as far as each channel lets it: read only posts nothing, draft replies wait for a person in the thread, auto reply
// answers in the alert's thread. What it does follows the workspace's runbook defaults.

/** Quiet hours are read on the workspace's clock: Rome, like the Monday email, until workspaces keep their own zone. */
export const WATCH_ZONE = "Europe/Rome"

const EVIDENCE_WORDS: Record<string, string> = {
  logs: "logs",
  deploys: "recent deploys",
  metrics: "metrics",
  incidents: "similar past incidents",
}

/** The clock time in the zone, as HH:MM. */
function clock(now: Date, zone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now)
}

/** Whether `now` falls in the quiet hours, which may cross midnight (22:00 to 07:00). */
export function inQuietHours(
  defaults: Pick<WatchDefaults, "quietFrom" | "quietTo">,
  now: Date,
  zone = WATCH_ZONE
) {
  const at = clock(now, zone)
  const { quietFrom: from, quietTo: to } = defaults
  if (from === to) return false
  return from < to ? at >= from && at < to : at >= from || at < to
}

/** What Eve is told for one alert: the channel's purpose, the runbook, and how far it may go. */
export function runbookGuidance(input: {
  channel: string
  purpose: string
  mode: Exclude<WatchModeId, "off" | "watch">
  defaults: WatchDefaults
  quiet: boolean
}) {
  const { defaults } = input
  const evidence = defaults.collect.map((e) => EVIDENCE_WORDS[e] ?? e)
  const lines = [
    `This message arrived in ${input.channel}, a channel you watch for alerts${input.purpose ? ` (${input.purpose})` : ""}. It does not mention you. If it is not an alert or an update on one, call no_reply.`,
    defaults.onAlert === "summarise"
      ? "Runbook: summarise the alert in a few lines."
      : "Runbook: investigate the alert and post the evidence.",
    evidence.length
      ? `Collect and list, each with its source, what you can reach of: ${evidence.join(", ")}. Say plainly what you could not reach.`
      : "",
    defaults.onAlert === "page"
      ? input.quiet
        ? "It is quiet hours: page nobody, and say that the person on call will see it in the morning."
        : "Ask the person on call to look, in the thread."
      : "",
    defaults.closeOnResolve
      ? "When the alert resolves, close the thread with a short summary of what happened."
      : "",
    input.mode === "draft"
      ? "Draft replies only: put your whole reply through draft_alert_reply and post it only once a person approves it; post nothing else."
      : "",
  ]
  return lines.filter(Boolean).join(" ")
}

export type WatchPlan = {
  mode: "draft" | "reply"
  guidance: string
}

/**
 * Whether Eve acts on a message in this channel, and how: null when the Watches module is off, Slack answers nobody in
 * this workspace (H8), the channel is not watched, or it is read only.
 */
export async function watchPlan(
  organizationId: string,
  rawName: string,
  now: Date = new Date()
): Promise<WatchPlan | null> {
  const name = channelName(rawName)
  if (!name || !process.env.DATABASE_URL) return null
  const db = getDb()
  const [modules, channels, policy] = await Promise.all([
    getEnabledModules(db, organizationId),
    listWatchedChannels(db, organizationId),
    getAccessPolicy(db, organizationId),
  ])
  if (!modules.includes("watches") || policy.channels.slack === "nobody")
    return null
  const channel = channels.find((c) => c.name === name)
  if (!channel || (channel.mode !== "draft" && channel.mode !== "reply"))
    return null
  const defaults = await getWatchDefaults(db, organizationId)
  return {
    mode: channel.mode,
    guidance: runbookGuidance({
      channel: name,
      purpose: channel.purpose,
      mode: channel.mode,
      defaults,
      quiet: inQuietHours(defaults, now),
    }),
  }
}
