import "server-only"

import { Client } from "eve/client"
import { cookies } from "next/headers"

// The agent as the signed-in person: their cookie, sent to the app's own address from the configuration (never the
// request's, so it cannot be sent elsewhere). What the person does outside the chat (D1, D2, G7, a voice call) reaches
// their chat through it.

function agentOrigin(): string {
  return (
    process.env.EVE_BASE_URL ??
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : `http://localhost:${process.env.PORT ?? 3000}`)
  )
}

export async function eveClient(): Promise<Client> {
  const cookie = (await cookies())
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ")
  return new Client({
    baseUrl: agentOrigin(),
    headers: { cookie },
    redirect: "manual",
  })
}
