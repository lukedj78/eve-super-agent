import "server-only"

// A page asks the agent to carry a change at once (E4, E5, E15, E16): a POST with ids only, to the agent's routes on the
// app's own address. The agent reads the rest from the database, and its schedules pick up whatever this ask misses,
// so a failed ask is not an error for the person.

/** The app's own address, from the configuration only, where the agent's routes answer too. */
const appOrigin = () =>
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : `http://localhost:${process.env.PORT ?? 3000}`)

/** Asks the agent at `path` (under /eve/v1/), each segment already safe for a URL. */
export async function askAgent(path: string): Promise<void> {
  await fetch(new URL(`/eve/v1/${path}`, appOrigin()), {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined)
}
