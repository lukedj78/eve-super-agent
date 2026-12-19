# Template defects and where ours stands (M-14)

The defects found reading the template sources (`docs/template-matrix.md`, «Points to handle before reusing code»), and how
our version answers each one, with the test that proves it. A row with no test yet waits for the tool it guards.

| Template | Defect in the template | Ours | Proof |
|---|---|---|---|
| T6 | A person is recognised on iMessage by the phone typed on the profile, with no code. | Texts are answered only from a phone the person proved by texting a code from it to their own agent number (G6); Eve sends nothing to the phone before. Code: SHA-256 only, 10 minutes, 5 tries. | `apps/agent/test/e2e/channels.e2e.ts` «answers nothing from a saved phone until it is proved»; `apps/web/e2e/screens.e2e.ts` «the agent number page» |
| T8 | Callers without sign-in share one Mem0 memory. | Memory is scoped to the verified workspace and person, and a person's facts are not recalled in a shared channel (T-17). The Mem0 provider (T-18) sits behind the same interface. | `apps/agent/test/e2e/isolation.e2e.ts`; Mem0 provider test with T-18 |
| T11 | The Slack channel has no trusted-user check (GitHub has one). | Every channel answers only members of the workspace that installed it, as them (`memberAuth`). | `apps/agent/test/e2e/channels.e2e.ts` (a guest of the channel gets nothing) |
| T13 | Preferences saved to a public Blob; the email channel has no sender allowlist. | Preferences and memory live in Postgres per workspace. Email replies act only from the address the email went to, after DMARC. | `apps/agent/test/e2e/channels.e2e.ts` (email replies) |
| T18 | The brand context is overwritten with no approval and no undo. | Brand versions are never rewritten; Eve's changes are proposals that owners and admins approve, restore adds a version (P-14). | `packages/db` brand tests; agent proposal test with P-8 |
| T19 | New supporting entries are published at once, without the approval pages need. | Publishing is gated by the approval policy (H4) on every publish, pages and supporting entries alike. | with the publish tool of P-8 |
| T25 | Everyone with the password sees all chats and drives all screens. | Browser sessions and handoffs belong to one person; a handoff link works for its person only (P-34). | `apps/web/e2e/screens.e2e.ts` «a handoff link that is not the person's» |
| T27 | An order number and an email are enough to see and cancel an order. | Customer chat: `customer_order` reads nothing until the customer proves their email with a 6-digit code the chat asks for (never in the conversation). Code: SHA-256 only, 10 minutes, 5 tries, a new one every 45 seconds, 5 per case. | `apps/agent/test/e2e/channels.e2e.ts` «guesses nothing…» and the customer chat tests; `apps/web/e2e/screens.e2e.ts` «the customer chat» |
| T28 | Email, calendar and purchases rely on the model following instructions; the vault keeps full card numbers. | Those tools ask through the approval policy (`askFor("send")`, `askFor("spend")`); cards keep only the last four digits (P-22). | with the tools of P-8; vault tests |
