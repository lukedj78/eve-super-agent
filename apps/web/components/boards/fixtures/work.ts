import type { Task } from "@/components/screens/work/e1-tasks"

// Sample data for the boards of area E (work surfaces). Names and companies are invented.

export const TASKS: readonly Task[] = [
  { id: "t1", title: "Draft the Q4 launch announcement", owner: { name: "Eve", agent: true }, due: "Dec 18", status: "open" },
  { id: "t2", title: "Review the pricing page copy", owner: { name: "Maya Rossi" }, due: "Dec 19", status: "open" },
  { id: "t3", title: "Reconcile November invoices", owner: { name: "Eve", agent: true }, due: "Dec 12", status: "done" },
  { id: "t4", title: "Book a venue for the team offsite", owner: { name: "Maya Rossi" }, due: "Dec 15", status: "overdue" },
  { id: "t5", title: "Update brand colours in the design file", owner: { name: "Noah Bianchi" }, due: "Dec 22", status: "open" },
  { id: "t6", title: "Send the weekly digest to the sales channel", owner: { name: "Eve", agent: true }, due: "Dec 20", status: "open" },
]

export const LOAD_ERROR = { digest: "e7f2a91c" }
