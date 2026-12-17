import type { CaptureShot } from "@/components/screens/browser/capture"
import type { BrowserSession } from "@/components/screens/browser/d1-browser-session"
import type { Handoff } from "@/components/screens/browser/d2-handoff"
import type { InteractionPrompt } from "@/components/screens/browser/d3-interaction-prompt"

// Sample data for the boards of area D (browser agent). Sites, names and companies are invented.

export const SHOTS: readonly CaptureShot[] = [
  { id: "s1", time: "10:38", label: "portal.brightwater.example" },
  { id: "s2", time: "10:39", label: "portal.brightwater.example/sign-in" },
  { id: "s3", time: "10:40", label: "portal.brightwater.example/orders" },
  {
    id: "s4",
    time: "10:41",
    label: "portal.brightwater.example/orders?q=4471",
  },
  { id: "s5", time: "10:41", label: "portal.brightwater.example/orders/4471" },
  {
    id: "s6",
    time: "10:42",
    label: "portal.brightwater.example/orders/4471/tracking",
  },
]

export const BROWSER_SESSION: BrowserSession = {
  title: "Order 4471 on the Brightwater portal",
  device: "browser",
  status: "working",
  location:
    "https://portal.brightwater.example/orders/4471/tracking?carrier=northline&from=account-orders-overview",
  shots: SHOTS,
  turns: [
    {
      id: "t1",
      role: "user",
      text: "Check the status of order 4471 on the Brightwater supplier portal and tell me when it arrives.",
    },
    {
      id: "t2",
      role: "eve",
      steps: [
        { id: "a", label: "Open portal.brightwater.example", status: "done" },
        {
          id: "b",
          label: "Sign in with the saved company login",
          status: "done",
        },
        { id: "c", label: "Search the orders for 4471", status: "done" },
      ],
      text: "I found order 4471. It shows two boxes: one shipped on 15 December, one still being packed.",
    },
    {
      id: "t3",
      role: "user",
      text: "Open the tracking page for the box that shipped.",
    },
    {
      id: "t4",
      role: "eve",
      steps: [
        { id: "d", label: "Open the tracking page", status: "done" },
        { id: "e", label: "Read the delivery window", status: "running" },
      ],
    },
  ],
}

export const DESKTOP_SESSION: BrowserSession = {
  ...BROWSER_SESSION,
  title: "Monthly stock report",
  device: "desktop",
  location: "Text editor · stock-report-december.csv",
  turns: [
    {
      id: "t1",
      role: "user",
      text: "Open the stock export on the desktop, total the units per warehouse and save it as a new sheet.",
    },
    {
      id: "t2",
      role: "eve",
      steps: [
        { id: "a", label: "Open the file manager", status: "done" },
        { id: "b", label: "Open stock-report-december.csv", status: "done" },
        { id: "c", label: "Total the units per warehouse", status: "running" },
      ],
      text: "The export has 412 rows across three warehouses. Totalling them now.",
    },
  ],
}

export const NEW_SESSION: BrowserSession = {
  title: "New browser task",
  device: "browser",
  status: "stopped",
  turns: [],
  shots: [],
}

export const HANDOFF: Handoff = {
  task: "Order 4471 on the Brightwater portal",
  need: "The portal asks for a code sent to the account owner's phone. Eve can't receive it, so it needs you to sign in.",
  device: "browser",
  location: "https://portal.brightwater.example/sign-in/verify",
  steps: [
    "Take over the screen",
    "Type the code sent to your phone",
    "Hand back to Eve",
  ],
}

export const PROMPT_OPTIONS: InteractionPrompt = {
  kind: "options",
  question: "Which delivery option should I choose for the replacement box?",
  context: "The portal offers three options for the second box of order 4471.",
  options: [
    {
      value: "standard",
      label: "Standard",
      detail: "3 to 5 working days · free",
    },
    { value: "express", label: "Express", detail: "Next working day · €12.00" },
    {
      value: "pickup",
      label: "Pick up at the Brightwater depot in Lindenfeld",
      detail: "Ready tomorrow from 9:00 · free",
    },
  ],
  other: true,
}

export const PROMPT_TEXT: InteractionPrompt = {
  kind: "text",
  question: "What is the promo code printed on the invoice?",
  context:
    "The checkout has a field for it. If you don't have it, skip and I'll pay the full price.",
  placeholder: "For example SPRING10",
  optional: true,
}

export const LOAD_ERROR = { digest: "d1a77c02" }
