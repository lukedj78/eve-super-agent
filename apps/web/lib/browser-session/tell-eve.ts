import "server-only"

import { Client } from "eve/client"
import { cookies } from "next/headers"

// What the person does on D1 or D2 reaches the chat Eve's browser works for, as the person: their cookie, sent to
// the app's own address from the configuration (never the request's, so it cannot be sent elsewhere). The agent
// takes it as the person's next message and goes on with the task.

function agentOrigin(): string {
  return (
    process.env.EVE_BASE_URL ??
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : `http://localhost:${process.env.PORT ?? 3000}`)
  )
}

/** Sends `text` to the chat; false when the agent did not take it (the step stays recorded on the page). */
export async function tellEve(chatSessionId: string, text: string) {
  const cookie = (await cookies())
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ")
  try {
    const client = new Client({
      baseUrl: agentOrigin(),
      headers: { cookie },
      redirect: "manual",
    })
    await client.sessions.attach(chatSessionId).send(text)
    return true
  } catch (error) {
    console.error(
      "[browser] could not reach the chat:",
      error instanceof Error ? error.message : error
    )
    return false
  }
}
