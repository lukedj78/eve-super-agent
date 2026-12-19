import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The webhook eval's agent (H9): the real channels with a scripted mock model. A turn started by a webhook call ends on a
// report that says what instruction it was given and whether the caller's body came fenced as data.
export default defineAgent({
  model: mockModel(({ lastUserMessage }) => {
    const message = lastUserMessage ?? ""
    const starts =
      /What it starts, as the workspace admins wrote it: (.*)/.exec(
        message
      )?.[1]
    const fenced = /<webhook-call>[\s\S]*Disk full[\s\S]*<\/webhook-call>/.test(
      message
    )
    return `Report: ${starts ?? "no instruction"}; body fenced: ${fenced}`
  }),
  defaultTools: false,
})
