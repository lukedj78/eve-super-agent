import type { CallLine } from "@/components/screens/voice/c1-call"
import type { CallApproval } from "@/components/screens/voice/c2-call-approval"

// Sample data for the boards of area C (voice). Names and companies are invented.

export const CALL_LINES: readonly CallLine[] = [
  {
    id: "l1",
    speaker: "you",
    text: "Where is order 4471 from Brightwater Supplies?",
  },
  {
    id: "l2",
    speaker: "eve",
    text: "It shipped on 15 December with Northline Couriers and should arrive tomorrow before noon.",
  },
  {
    id: "l3",
    speaker: "you",
    text: "Can you let Nadia at Halvorsen Studio know it's on its way?",
  },
  {
    id: "l4",
    speaker: "eve",
    text: "Sure. I'll write to nadia@halvorsen.example with the tracking link and the delivery window, and read it to you before it goes.",
  },
  {
    id: "l5",
    speaker: "you",
    text: "Also add that the second box, the one with the sample fabrics and the printed colour cards for the spring catalogue, comes separately next week.",
  },
  {
    id: "l6",
    speaker: "eve",
    text: "Got it. I've added a line about the second box arriving next week.",
  },
]

export const CALL_TIME = { elapsed: "02:41", limit: "10:00", used: 27 }
export const CALL_TIME_CAP = { elapsed: "10:00", limit: "10:00", used: 100 }

export const CALL_APPROVAL: CallApproval = {
  title: "Send the delivery update to Nadia?",
  detail:
    "Email to nadia@halvorsen.example: order 4471 arrives tomorrow before noon; the second box follows next week.",
  status: "waiting",
}

export const CALL_ERROR = {
  message:
    "The connection to Eve was lost. Your transcript is kept; start the call again to carry on.",
  digest: "c41f09ab",
}
