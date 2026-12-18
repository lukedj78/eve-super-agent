import "server-only"

import { eveClient } from "@/lib/eve/client"

// What the person does on D1 or D2 reaches the chat Eve's browser works for, as the person. The agent takes it as the
// person's next message and goes on with the task.

/** Sends `text` to the chat; false when the agent did not take it (the step stays recorded on the page). */
export async function tellEve(chatSessionId: string, text: string) {
  try {
    const client = await eveClient()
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
