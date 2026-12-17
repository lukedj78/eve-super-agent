# Template matrix: what the 23 eve templates and five more contain

Version 3, from the source code. Version 2 covered the 23 templates of `docs/analysis.md`, whose numbers are kept. Version 3 adds the
five other templates in `vercel/eve`, numbered T24 to T28.

**How this was read.** Every repo linked from the template pages on vercel.com was cloned and its routes, components, agent
folders, channels, memory, approvals and config were read. Nothing was installed, run or rendered, so behaviour is what the code
says and visual layout is still unseen.

**Two variants exist.** T1, T2, T4, T5, T9, T11 and T21 live only in `vercel/eve` under `apps/templates/`. The other 15 gallery pages
link to a standalone repo, and `vercel/eve` also holds a copy that is maintained in parallel and can differ. This document follows
the repo the gallery links to, and names the copy only where the difference changes our screens. T23 is the eve.dev showcase page,
not a repo.

Paths are relative to the template folder. "Approval" means the call pauses until a person answers.

## Sources

| Source | Commit | Templates |
|---|---|---|
| `vercel/eve` (`apps/templates/*`) | `ca19483` | T1, T2, T4, T5, T9, T11, T21, T24 to T28, plus copies of the others |
| `eve-tanstack-start-template` | `58e6493` | T3 |
| `personal-agent-template` | `c6e9778` | T6 |
| `eve-memory-agent-template` | `88cb375` | T7 |
| `eve-mem0-template` | `dbc29fe` | T8 |
| `eve-vercel-drives-starter` | `31fba9a` | T10 |
| `eve-software-factory-template` | `2e26691` | T12 |
| `kody-eve-template` | `9f3c312` | T13 |
| `eve-sre-agent-template` | `b2ef701` | T14 |
| `eve-data-analyst-template` | `143e56b` | T15 |
| `eve-agent-python-template` | `b1220e0` | T16 |
| `eve-content-agent-template` | `977e5ec` | T17 |
| `marketing-team-eve-template` | `808a765` | T18 |
| `eve-contentful-agent-template` | `0907edc` | T19 |
| `sanity-copilot-eve-template` | `b2c73fd` | T20 |
| `bell-stack` | `b68d317` | T22 |

## Licences and the no-copy rule

Rule (owner, 17 December): **no code is copied from these templates**. Each module is our own implementation, and the templates are
a reference for behaviour and structure only. Licences are listed so that nobody has to guess.

Read from the `LICENSE` files and the `license` field of each root `package.json`, at the commits listed above. This records what the
files say; it is not legal advice.

| Source | Templates | Licence (`LICENSE` file) | `package.json` field |
|---|---|---|---|
| `vercel/eve` (repo root) | T1, T2, T4, T5, T9, T11, T24, T25, T26, T27: no licence file of their own, so the root one is the only one given | Apache-2.0, with a `NOTICE` file | not set (Apache-2.0 in `packages/eve`) |
| `vercel/eve`, `eve-commerce-platform-template` | T21 | MIT, in its own folder | MIT |
| `vercel/eve`, `openinstinct` | T28 | MIT, in its own folder (Merit Systems) | MIT |
| `eve-tanstack-start-template` | T3 | MIT | not set |
| `personal-agent-template` | T6 | MIT (individual author, not Vercel) | MIT |
| `eve-memory-agent-template` | T7 | MIT | not set |
| `eve-mem0-template` | T8 | Apache-2.0 | not set |
| `eve-vercel-drives-starter` | T10 | MIT | not set |
| `eve-software-factory-template` | T12 | MIT | MIT |
| `kody-eve-template` | T13 | MIT | MIT |
| `eve-sre-agent-template` | T14 | MIT | MIT |
| `eve-data-analyst-template` | T15 | MIT | not set |
| `eve-agent-python-template` | T16 | MIT | not set |
| `eve-content-agent-template` | T17 | MIT | **Apache-2.0: does not match the file** |
| `marketing-team-eve-template` | T18 | MIT | MIT |
| `eve-contentful-agent-template` | T19 | MIT | not set |
| `sanity-copilot-eve-template` | T20 | MIT | MIT |
| `bell-stack` | T22 | MIT (Browserbase) | MIT |

- T23 is a web page with no repo, so there is no licence to read.
- The copies of the standalone templates in `vercel/eve` carry the same licence file as their standalone repo. The T17 copy says MIT in both places.
- Third-party parts inside templates: T26 adapts dbt sample files under Apache-2.0 (`dbt/NOTICE.md`); T28 lists MIT code and a font under the
  SIL Open Font License (`THIRD_PARTY_NOTICES.md`).
- If the no-copy rule ever changes: MIT asks to keep the copyright and licence text; Apache-2.0 also asks to mark changed files and carry the `NOTICE` over.

## At a glance

| # | Template | Web pages | Other surfaces | Memory | Approvals in code |
|---|---|---|---|---|---|
| 1 | Slack Starter | none | Slack | none | none |
| 2 | Web Chat | 3 | Slack | user profile, no viewer | none (generic renderer only) |
| 3 | TanStack Agent | 3 | none | none | demo tool |
| 4 | Voice | 1 | none | none | sample reminder |
| 5 | Discord | none | Discord | none | none |
| 6 | Personal Agent | 5 | Slack, iMessage | user profile, no viewer | GitHub destructive writes |
| 7 | Memory Agent | none | Slack | user and channel | none |
| 8 | Mem0 Agent | none | HTTP | Mem0, per caller | none |
| 9 | Company Brain | none | Slack | personal and channel | skills, schedules |
| 10 | Vercel Drives | none | Slack, CLI script | files in a Drive | none |
| 11 | Coding Agent | none | Slack, GitHub | none | none |
| 12 | Software Factory | none | GitHub, Linear, HTTP intake | user preferences, repo brain | GitHub writes by trust and run type |
| 13 | GitHub Maintainer | none | Email, GitHub, Linear | user preferences | clear preferences |
| 14 | Incident Response | none | Slack, webhook | skills, watched channels, evidence | skill and watch changes |
| 15 | Data Analyst | none | Slack | user and channel preferences | expensive queries |
| 16 | Agent with Python | 6 | Python service | none | delete task |
| 17 | Content Agent | none | Slack | user preferences | Notion page creation, asset delete |
| 18 | Marketing Team | none | Slack | preferences, brand context | Resend, Typefully, Notion, assets |
| 19 | Contentful Agent | none | Slack | user preferences | page publication |
| 20 | Sanity Copilot | none | Slack | user preferences | Sanity and Notion writes, asset delete |
| 21 | Commerce Platform | 5 | iMessage | profile, personal info, workstreams | on the payment provider's page |
| 22 | BELL Stack | 2, plus handoff pages | iMessage | browser contexts, watches | spend, disconnects, sign-ins |
| 23 | eve.dev home | showcase | none | none | showcase only |
| 24 | Board Factory | 2 | GitHub, Slack | none (the board keeps the threads) | none |
| 25 | Computer Use | 1 | none | none | card ready, left to the tool's own policy |
| 26 | Data Agent | none | Slack | none | none (read-only SQL) |
| 27 | Support Agent | 1 | any eve channel, order webhook | none (tickets and orders in a store) | none (tools appear only when policy allows) |
| 28 | OpenInstinct | 10 | iMessage | profile, personal info, workstreams | in the instructions only, not in code |

Of the 23, only T2, T3, T4, T6, T16, T21 and T22 have a web interface; the other 15 repos have no web page at all. Of the five more,
only T26 has none.

## Templates with a web interface

### T2 Web Chat (`eve-chat-template`)
- **Pages**: `apps/web/app/(chat)/page.tsx` (new chat), `apps/web/app/(chat)/chat/[id]/page.tsx`, `apps/web/app/auth/error/page.tsx`
  (a specific message per setup failure).
- **Sign-in** is a modal over the chat, not a page: `apps/web/components/auth/sign-in-modal.tsx`, `password-sign-in-form.tsx`. Vercel
  OAuth or a shared password.
- **Sidebar** (`apps/web/components/chat/sidebar.tsx`): new session, infinite scroll, delete per chat. No rename, search or delete confirmation.
- **Composer** (`apps/web/components/chat/composer.tsx`): disabled with a reason when setup is incomplete. While streaming it shows
  "Response in progress": there is **no stop button**. Uploads are off.
- **Connections menu** (`apps/web/components/chat/integrations-menu.tsx`): turns Notion, Linear and Sentry on or off for a message.
- **In the stream** (`apps/web/app/_components/agent-chat.tsx`, `apps/web/components/chat/message.tsx`): Connect or Skip card, error toast,
  reasoning and tool rows, generic options or text reply.
- **Agent**: `agent/connections/{linear,notion,sentry}.ts`, `agent/channels/slack.ts`, `agent/memory/profile.ts` (no page shows it).

### T3 TanStack Agent (`eve-tanstack-start-template`)
- **Routes** (`apps/web/app/routes/`): `index.tsx`, `login.tsx` (password only, with a "not configured" notice), `s.$sessionId.tsx`.
- `/s/[id]` **resumes the same live session**. Anyone with the password and the link can continue it. It is not a read-only share.
- **No history sidebar.** Header with New chat only.
- **Chat** (`apps/web/app/_components/agent-chat.tsx`): stop button, steering while it streams, file attachments, shortcuts (focus, stop, new chat).
- **Generative UI**: `agent/tools/render_ui.ts` with the catalogue in `agent/lib/ui-catalog.ts` (17 components: Accordion, Alert, Avatar,
  Badge, Card, CardRow, Grid, Heading, Image, KeyValue, Link, Metric, Progress, ResultCard, Steps, Table, Text), one card per turn
  (`agent/hooks/reset-render-guard.ts`).
- `agent/tools/ask_question.ts`; `agent/tools/approval_demo.ts` is the only approval and is a demo.

### T4 Voice (`eve-voice-template`)
- **One page** (`apps/web/app/page.tsx`), including a "not configured yet" state that lists what is missing.
- **Call** (`apps/web/components/voice-call.tsx`): start, end, **mute and unmute**, connecting, 10 minute limit.
- **Sign-in** (`apps/web/components/sign-in.tsx`): Vercel or password.
- **Beside the call** (`apps/web/app/_components/agent-message.tsx`): steps, approvals, questions, sign-in prompt with code, attachments.
- A spoken answer must match an option exactly; free text and sign-ins are done on screen.
- `agent/tools/create_reminder.ts` always asks for approval and is a sample.

### T6 Personal Agent (`personal-agent-template`, Nuxt)
- **Pages** (`app/pages/`): `index.vue` (greeting, quick chats), `login.vue` (sign-in and sign-up on one page, email and password),
  `chat/[id].vue` (stop, retry), `settings/profile.vue` (name, email, phone, bio, time zone, language, unsaved-changes bar),
  `settings/integrations.vue`.
- **Integrations** (`app/components/integrations/`): `ConnectorCard.vue` for GitHub and Linear with connect, **test connection**,
  disconnect with confirmation; `SlackLinkCard.vue` with the link code.
- **Chat extras** (`app/components/chat/`): `ThreadList.vue` (grouped, delete with confirmation), `StreamInspector.vue`, `ActivityIndicator.vue`.
- **Linking**: Slack by code. iMessage (`agent/channels/photon.ts`) by the phone number typed on the profile, with no code.
- **Memory** is `agent/memory/profile.ts` only. The linked repo has **no memory page, no import and no save-memory card**.
- **Copy in `vercel/eve` differs**: it has the save-memory approval card (`agent/tools/save_memory.ts`), five categories and an import
  dialog (`MemorySection.vue`, `ImportMemoryModal.vue`), all inside the profile page rather than on pages of their own.

### T16 Agent with Python (`eve-agent-python-template`)
- **Pages** (`apps/web/app/`): `page.tsx` (chat), `tasks/page.tsx` (All, Open, Done; create, edit, delete), **`backend/page.tsx`**
  (service information and a statistics form), `api-docs` (open to any signed-in visitor), `login/page.tsx`, `s/[sessionId]/page.tsx`
  (resumable, as in T3), `error.tsx`. No history sidebar.
- **Result cards** (`apps/web/app/_components/tool-cards.tsx`): task list, task, statistics, text analysis.
- **Agent tools**: list, create, update and delete task (`agent/tools/delete_task.ts` always asks), `compute_stats.ts`, `analyze_text.ts`,
  `render_ui.ts`, `ask_question.ts`. Python routers in `apps/api/routers/`.

### T21 Commerce Platform (`eve-commerce-platform-template`)
- **Built with `@ui-sdk/react`**, the library chosen for this project.
- **Pages** (`app/(authenticated)/`): `page.tsx` is "Your agent's number" (ready, unavailable, setup required, open iMessage);
  `context/page.tsx` is "Personalization" (agent name, contact details, address, date of birth); `settings/page.tsx` (model, theme);
  `deployment/page.tsx` (one tile per service with status and help); `error.tsx`. Sign-in is `app/sign-in/page.tsx`: phone and code, with a
  "text us first" state.
- **No web chat, no watches page and no purchase card.** The conversation is in iMessage (`agent/channels/linq-shopper.ts`).
- **Purchase approval** happens on the payment provider's page through a texted link (`agent/tools/agentcard.ts`, `agent/channels/agentcard.ts`).
- **Watches** are chat tools with a schedule (`agent/tools/watches.ts`, `agent/schedules/shopping-watches.ts`).
- **Memory**: `agent/memory/{profile,personal_info,workstreams}.ts`.

### T22 BELL Stack (`bell-stack`)
- **Pages**: `app/page.tsx` and `app/s/[sessionId]/page.tsx`, both using `app/chat.tsx` (starter, status, browser capture panel, approval and question form).
- **Handoff**: `app/handoff/[token]/route.ts` (live view, plus expired and not-found answers) and `app/handoff/[token]/live/route.ts`.
- **External sign-ins**: 1Password approval page (`server/onepassword/approval-http.ts`), Link and Notion callbacks (`app/api/link/oauth/callback/route.ts`,
  `app/api/notion/oauth/callback/route.ts`).
- **Tools** (`agent/tools/`): saved browser identities (`context_*.ts`), logins (`vault_*.ts`, `onepassword_*.ts`), watches including price
  (`watch_*.ts`), `human_handoff.ts`, `screenshot.ts`. Disconnecting an account asks for approval (`link_disconnect.ts`, `notion_disconnect.ts`).
- **Purchases** (`agent/extensions/link/tools/`): spend request with approval, then checkout. Only in iMessage, not in the web demo.

## Templates without a web interface

| # | What the code has | Main files |
|---|---|---|
| T1 Slack Starter | One sample tool, one sample skill. | `agent/channels/slack.ts`, `agent/tools/get_weather.ts`, `agent/skills/plan_a_trip.md` |
| T5 Discord | Reads recent messages, catch-up skill, can stay silent, separate relay process for Discord events. | `agent/channels/discord.ts`, `agent/tools/read_recent_messages.ts`, `agent/tools/no_reply.ts`, `agent/skills/catch_up.md`, `daemon/main.ts` |
| T7 Memory Agent | Two memory scopes: the person and the Slack channel. No viewer. | `agent/memory/user-preferences.ts`, `agent/memory/channel-preferences.ts` |
| T8 Mem0 Agent | Two tools over Mem0. Callers without sign-in share one memory. | `agent/tools/remember.ts`, `agent/tools/recall_memories.ts`, `agent/lib/mem0.ts` |
| T9 Company Brain | Linear, Notion, PagerDuty; Slack search; posts files; personal and channel memory; custom skills with **versions, drafts, publish and rollback**; schedules created in chat that run as their creator. | `agent/connections/*.ts`, `agent/tools/search_slack.ts`, `agent/tools/post_slack_file.ts`, `agent/extensions/skills.ts`, `agent/schedules/tasks.ts`; skills engine in `vercel/eve` `packages/eve-custom-skills/extension/lib/{lifecycle,approval}.ts` |
| T10 Vercel Drives | Reads a snapshot, saves back, reports `drive_busy`. No approval before saving. | `agent/tools/save_to_drive.ts`, `agent/sandbox.ts`, `scripts/upload-to-drive.ts` |
| T11 Coding Agent | Slack code channel with context bar and diff. On GitHub it answers only mentions in comments by owners, members and collaborators; Slack has no equivalent check. | `agent/lib/code-channel.ts`, `agent/tools/open_code_channel.ts`, `agent/tools/update_code_channel_status.ts`, `agent/channels/github.ts` |
| T12 Software Factory | **Five** stations: classifier, researcher, analyst, implementer, reviewer. Ticket intake with status and signed callbacks. CI diagnosis. Approval depends on trust and on whether the run is autonomous. | `agent/subagents/*/agent.ts`, `agent/tools/run_*.ts`, `agent/channels/intake.ts`, `agent/lib/github/approval.ts`, `agent/tools/diagnose_ci_failure.ts`, `agent/memory/brain.ts` |
| T13 GitHub Maintainer | Monday digest, email thread, PR summary, comment mentions, Linear. Issue comments, labels and closing need no approval. | `agent/schedules/weekly-digest.ts`, `agent/channels/{resend,github,linear}.ts`, `agent/tools/clear_user_preferences.ts` |
| T14 Incident Response | Investigation with evidence list and footer, webhook that opens a Slack thread, watched channels, custom skills (overwritten, **no versions**). | `agent/channels/webhook.ts`, `agent/lib/slack/investigation-rendering.ts`, `agent/tools/evidence_*.ts`, `agent/tools/watch_slack_channel.ts`, `agent/tools/create_skill.ts` |
| T15 Data Analyst | Approval card by estimated cost, with rows and SQL; only the person who asked can answer. Data roles per person and per channel. Charts and tables. | `agent/lib/analyst/approval.ts`, `agent/lib/analyst/approval-card.ts`, `agent/lib/analyst/config.ts`, `agent/hooks/thread-role-guard.ts`, `agent/tools/post_slack_chart.ts` |
| T17 Content Agent | Five writing styles, style check, reviewer verdict (ready or revise) with quote, rule, severity and fix. Asset library. | `agent/tools/check_style.ts`, `agent/tools/review.ts`, `agent/lib/review-schema.ts`, `agent/connections/notion.ts`, `agent/tools/list_assets.ts` |
| T18 Marketing Team | Five specialists, four starter prompts, shared brand context (saved with no approval and no undo), saved artifacts, send-readiness check. No schedules. | `agent/channels/slack.ts`, `agent/subagents/social-media-coordinator/connections/typefully.ts`, `agent/lib/notion/connection.ts`, `agent/lib/brand-context/tools.ts`, `agent/subagents/email/tools/check_send_readiness.ts` |
| T19 Contentful Agent | Card titled "Content Preview" with main entries and linked references with status. The approved versions are frozen; publishing stops at the first failure, with no rollback. Drafts need no approval. Nightly content mirror. | `agent/tools/publish_contentful_entry.ts`, `agent/lib/contentful/publication-message.ts`, `agent/lib/contentful/publication.ts`, `agent/schedules/contentful-mirror-nightly.ts` |
| T20 Sanity Copilot | Each person signs in to Sanity and Notion. Approval for patch, publish, unpublish, discard, dataset and schema changes. Researcher and reviewer. Optional read-only knowledge source. | `agent/connections/{sanity,notion,sanity-context}.ts`, `agent/lib/review-schema.ts`, `agent/tools/review_draft.ts`, `agent/tools/delete_asset.ts` |

T23 (eve.dev home) has not been read again: there is no template repo behind it. Its showcase cards are as listed in `docs/analysis.md`.

## Five more templates in `vercel/eve`

### T24 Board Factory (`eve-board-factory-template`)
A factory that works from a shared board: GitHub issues and pull requests and Slack threads arrive as threads on one board, and the agent
decides whether to answer, reproduce, open a pull request, review or stay silent. It differs from T12, which runs fixed stations.
- **Page `/`** (`app/page.tsx`, `components/launcher.tsx`) has three states: not protected yet, **setup in four checked steps** (Vercel,
  GitHub, Slack, first task; `components/stepper.tsx`, `lib/setup.ts`), and running.
- **Running state** (`components/overview.tsx`): the week (threads, messages, answered, first reply time), pull requests (open, merged, closed),
  repos, and a field that **onboards a repo** by asking the agent for a pull request (`components/onboard.tsx`).
- **Page `/board`** (`app/board/[[...path]]/route.ts`): all threads, read and reply. Its interface comes from the `@vercel/board` package, so
  its layout is not in this code.
- **Skills** (`agent/skills/`): reproduce a bug, review a pull request, follow it until it closes, come back on a schedule (`check-ins/SKILL.md`),
  record a narrated video of the change (`ui-demo/SKILL.md`), add a service, give feedback on itself.
- **Credentials**: a GitHub token per thread, added by the sandbox network rules and never placed in the sandbox (`agent/lib/credentials.ts`, `agent/lib/policy.ts`).

### T25 Computer Use (`eve-computer-use-template`)
Built with **`@ui-sdk/react`**, like T21.
- **One page** (`apps/web/app/page.tsx`): password sign-in, "Not configured" with the reason, or the chat (`apps/web/app/app.tsx`).
- **Device picker** in the composer: Auto, Browser or Desktop, fixed after the first message (`apps/web/app/chat.tsx`, `agent/lib/devices.ts`). Auto
  asks a decision model (`apps/web/app/api/device/route.ts`).
- **Live screen** (`apps/web/app/live-view.tsx`): a floating window that can be dragged or expanded, with address bar, past screenshots and Back to Live.
- **Take Over and Hand Back**: the person drives with mouse and keyboard on the same page; the agent stops, then resumes and is told to look again.
- **Approval card** over the screen and above the composer (`apps/web/app/approval.tsx`); stop and steer while it works.
- **Desktop**: a Linux desktop with Firefox, terminal, calculator and text editor (`agent/extensions/computer/`, `agent/sandbox.ts`).

### T26 Data Agent (`eve-data-agent-template`)
- **Slack only**, limited to listed people and channels (`agent/lib/access.ts`, `agent/channels/slack.ts`).
- Reads the **dbt documentation of the models before querying** (`agent/tools/list_models.ts`, `agent/tools/get_model.ts`, `agent/lib/catalog.ts`).
- `agent/tools/query_sql.ts`: one read-only SELECT, with an allowlist of functions and tables, 200 rows and 15 seconds
  (`agent/lib/sql-policy.ts`, `agent/lib/query.ts`). DuckDB or MotherDuck. No charts, no cost approval, unlike T15.

### T27 Support Agent (`eve-support-agent-template`)
Customer support, which none of the first 22 repos has; T23 only shows it.
- **Page `/dashboard`** (`agent/lib/dashboard.ts`, served by `agent/channels/home.ts`, protected by one secret): orders table with cancel and return
  eligibility, **escalation queue**, and a side panel with the conversation, a reply box, a takeover switch and resolve.
- **Human takeover**: while it is on, the agent's turn is cancelled and the specialist's reply goes to the customer word for word (`agent/hooks/human-takeover.ts`).
- **Policy instead of approval**: cancel and return tools exist only for a verified order that qualifies, and are checked again when they run
  (`agent/tools/cancel_order.ts`, `agent/tools/request_return.ts`, `agent/lib/policy.ts`).
- **Proactive updates**: an order webhook messages the customer (`agent/channels/orders.ts`). Escalation opens one ticket per case (`agent/tools/escalate_to_human.ts`).
- Orders and tickets are demo data, behind files meant to be replaced (`agent/lib/orders.ts`, `agent/lib/helpdesk.ts`).

### T28 OpenInstinct (`openinstinct`)
A personal assistant in iMessage with a full web app, the widest interface of all the templates. Base UI components, not UI SDK.
- **Pages** (`app/`): `sign-in/page.tsx` (phone and code, "text first" help) and, under `(authenticated)/`, the ones below.

| Page | What it has |
|---|---|
| `(workspace)/page.tsx` | Channel, connections and infrastructure with their status, model picker |
| `vault/page.tsx` | Encrypted **logins, cards, addresses, contacts**; import of Chrome passwords |
| `link/page.tsx` | Payment wallet: set up, connect, sign in again, disconnect |
| `personal-info/page.tsx` | Personal information form |
| `chat/(new)/page.tsx`, `chat/[sessionId]/page.tsx` | Chat with an **activity panel**: subtasks, trace, usage |
| `chat/history/page.tsx` | All chats, the iMessage one included, with total usage |
| `tasks/(overview)/page.tsx`, `tasks/[sessionId]/page.tsx` | **Browser runs**: outcome, duration, sites visited, then every event |

- **Vault by link**: the agent never asks for a secret in chat, it sends a link to the right form (`agent/tools/vault.ts`), and a browser subagent
  fills the page without showing the password to the model (`agent/subagents/browser-agent/tools/fill_from_vault.ts`).
- **Google Workspace**: Gmail, Calendar and read-only Contacts (`agent/tools/gmail.ts`, `agent/tools/calendar.ts`, `agent/tools/contacts.ts`).
- **Schedules**: created, paused, resumed and deleted in chat; a run can wait for an answer (`agent/tools/schedules.ts`, `agent/schedules/dynamic.ts`). No page.
- **Workstreams**: memory of ongoing work, searchable and forgettable (`agent/memory/workstreams.ts`). No page.
- **Evals**: a separate local dashboard compares browser runs (`evals/browser/dashboard/app/(overview)/page.tsx`).

### New compared with inventory version 3

| Proposed | What | Origin |
|---|---|---|
| Page | **Support console**: escalation queue, conversation, takeover, reply, resolve | T27 |
| Page | Orders, or any customer record, with what policy allows and why | T27 |
| Page | **Vault**: logins, cards, addresses, contacts, import. Could be split out of G8 | T28 |
| Page | **Agent runs**: list and detail with events, duration and outcome | T28 (browser runs only) |
| Page | All conversations across channels, with usage | T28 |
| Page | Factory overview: week, pull requests, repos, onboard a repo | T24 |
| Page | Shared board of threads from GitHub and Slack | T24 (interface from a package) |
| Page | Data catalogue: documented models the agent may query | ours (T26 has only the tools) |
| Page | Ongoing work the agent remembers | ours (T21 and T28 have only the memory) |
| State of B1 | Device picker: Auto, Browser, Desktop | T25 |
| State of B2 | Activity panel: subtasks, trace, usage | T28 |
| State of D1 | Live floating screen, expandable, with past screenshots; desktop as well as browser | T25 |
| State of D2 | Take over and hand back on the same page, without a separate link | T25 |
| State of F5 | Run waiting for an answer | T28 |
| State of G5 | Setup as steps that check themselves, ending in a first task | T24 |
| Connection in G2 | Gmail, Calendar, Contacts | T28 |
| Surface in I | Order update and specialist reply in the customer's channel | T27 |
| Surface in I | Pull request with a screenshot or narrated video | T24 |

Functions with no screen: hide a tool until policy allows it (T27), read the model documentation before querying (T26), check-ins on open
work (T24), tokens that never enter the sandbox (T24).

Origins to add to existing rows: A2 (T25), A4 (T28), B3 (T28, as a page), B8 (T28), B11 (T25), D1 and D2 (T25), E5 (T24 has a web page, with different
content), E7 (T26, Slack), F5 (T28), G3 and G4 (T28), G5 (T24, T28), G8 (T28 has the web pages that T22 lacks), H8 (T26), H11 (T28, local dashboard), J2 (T28).

The PRD has **no user story for customer support**, for the desktop, or for email and calendar. The first is the largest gap.

## Differences from `docs/wireframes/screen-inventory.md`

Written against inventory version 2, for the 23 templates. Inventory version 3 was then aligned with it.

### Missing from the inventory

| Proposed | What | Origin |
|---|---|---|
| Page | Service status page with a small form to try it | T16 `apps/web/app/backend/page.tsx` |
| Page | Agent's number and contact card (ready, unavailable, setup required) | T21 `app/(authenticated)/page.tsx` |
| Page | External login approval (password manager) | T22 `server/onepassword/approval-http.ts` |
| Page or section | Saved browser identities, logins and wallet: list, connect, disconnect | T22 `agent/tools/{context,vault,onepassword}_*.ts` |
| Page or section | Generated files and asset library | T12, T17, T18, T20 asset and artifact tools |
| Page or section | Brand context document | T18 `agent/lib/brand-context/tools.ts` |
| Page or section | Repository memory of the factory | T12 `agent/memory/brain.ts` |
| Page or section | Data roles per person and per channel | T15 `agent/lib/analyst/config.ts` |
| State of A4 | "Text us first" sign-in | T21 `app/sign-in/page.tsx` |
| State of B2 | File attachments in composer and messages; steering while it streams; shortcuts | T3 `apps/web/app/_components/agent-chat.tsx` |
| State of B2 | "Usage limit reached, continue?" | `sessionUsage` limit in `agent/agent.ts` of T3, T7, T10, T12, T13, T15, T16, T19, T20 |
| State of B3 | Delete-chat confirmation | T6 `app/components/chat/ThreadList.vue` |
| State of C1 | Mute, connecting, not configured | T4 `apps/web/components/voice-call.tsx` |
| State of G2 | Test connection, disconnect with confirmation | T6 `app/components/integrations/ConnectorCard.vue` |
| Component | Result cards for tasks, statistics and text analysis | T16 `apps/web/app/_components/tool-cards.tsx` |
| Component | Evidence list that can be edited, not only a footer | T14 `agent/tools/evidence_*.ts` |
| Component | Stream inspector (developer view) | T6 `app/components/chat/StreamInspector.vue` |

### Not in any template as a web screen

The function exists in the templates, but the page is our addition. Keep them if wanted, and mark the interface as ours, as E3 already does.

| Rows | What the templates really have |
|---|---|
| E4, E5, E6, E8 | Slack, GitHub and Linear messages; no web page (T11, T12, T14, T17, T18, T20) |
| E7, E9 | Slack cards (T15, T19, T20) |
| E10 | Chat tools, no page (T21, T22) |
| E11 | Approval link on the payment provider's page, or iMessage (T21, T22) |
| F2 | Channel memory with no viewer (T7, T9) |
| F4 | Chat tools with approval cards (T9, T14) |
| F5 | Created in chat (T9); fixed in code in T13; run behind the watches in T21 |
| H8 | Rule written in code (T11, T13) |
| H9 | Endpoints protected by a secret from the environment, no token management (T12, T14) |
| H10 | Chat tools with approval (T14) |
| H11 | Evals run from the command line |

Nothing needs to be removed. The closest to superfluous is **F3** as a page of its own: where it exists, it is a dialog inside the profile.

### Wrong origin or shape

| Row | Inventory says | Code says |
|---|---|---|
| A1 | T2, T6, T3 | T3 is password only, so it belongs to A2. T2 is a modal. T6 is email and password on the same page as sign-up, so A1 and A3 can be one page. |
| A7 | One code flow for Slack, iMessage and Discord (T6, T21) | Code only for Slack (T6). iMessage uses the profile phone number (T6) or the sign-in code (T21). Discord has no linking. |
| B2 | T2 has stop | T2 has no stop button. Stop is in T3, T6, T16 and T22; retry in T6. |
| B3 | T2, T3, T6 | T2 and T6 only. |
| B4 | Shared conversation | In T3, T16 and T22 the link resumes the session; it does not share a copy. A read-only share would be ours. |
| B6 | T2, T3, T4, T6, T16 | T2 has only the generic renderer and T3 a demo. Real uses with a web card: T6 (GitHub writes), T16, T22, and the sample in T4. |
| B7 | T2, T6, T14 | Add T3 and T4. |
| B8 | T3, T16, T22 | Add T4 and T6. |
| B11 | T2, T3 | Add T4 and T21. |
| B12, F1, F3 | T6 | Only in the `vercel/eve` copy of T6, inside the profile page. T7 and T8 have no interface. |
| E2 | Admin | Any signed-in visitor in T16. Admin only would be our choice. |
| E5 | Stations not listed | Five: classifier, researcher, analyst, implementer, reviewer. |
| E10 | T21 | T21 and T22. |
| F4 | T9, T14 with versions | Versions and rollback only in T9. T14 overwrites. |
| J2 | T16 | T16 and T21. |

## Points to handle before reusing code

- T8: callers without sign-in share one memory (`agent/lib/mem0.ts`). Not acceptable with several customers.
- T13: preferences are saved to Blob with public access (`agent/tools/save_user_preferences.ts`), and the email channel file sets no sender allowlist (`agent/channels/resend.ts`).
- T18: the brand context is overwritten with no approval and no undo (`agent/lib/brand-context/tools.ts`).
- T19: new supporting entries are published at once, without the approval that pages need (`agent/tools/create_contentful_entry.ts`).
- T6: the phone number that identifies a person on iMessage is not verified with a code.
- T11: the Slack channel has no trusted-user check, while GitHub has one.
- T28: sending email, changing the calendar and buying rely on the model following its instructions; no tool has an approval in code
  (`agent/tools/gmail.ts`, `agent/instructions/content/execution-safety.md`). We would add approvals.
- T28: the vault stores full card numbers with the security code, encrypted (`shared/vault/schema.ts`). Prefer a wallet that keeps the card, as T22 does.
- T25: everyone with the password sees all chats and can drive all screens. Fine for a demo, not for several customers.
- T27: an order number and an email address are enough to see and cancel an order (`agent/tools/lookup_order.ts`).

## Not covered

- Nothing was run or rendered: the layout of pages, Slack cards and the call screen is unseen.
- The board at `/board` in T24 comes from a package that was not read.

## Channels beyond Slack

Nine of the templates use Slack as their only chat channel (T1, T2, T7, T9, T10, T15, T17 to T20, T26). Our version must not. Slack stays as the reference implementation, one channel file among others, and a tenant chooses its channels in settings.

| Channel | Role | Source or note |
|---|---|---|
| Web | Always on; the default for every flow and for approvals | T2, T3 |
| Email | Sender allowlist, reply to act | T5 |
| Telegram | Chat with buttons for approvals | New channel file, same interface |
| WhatsApp | Chat with a verified number; approvals fall back to a link | New channel file |
| Discord | Chat; no account linking in the template, ours adds it | T6 |
| iMessage | Linked by verified phone number | T6 (photon) |
| Slack | Reference channel | T1, T7, T9 and others |
| GitHub, Linear, webhook | Work-item channels, not chat | T11, T14, T24 |

Rule: a flow may use Slack, never only Slack. Each combination in the PRD names a channel that works without it.

## Knowledge platform (US-22)

What the templates give: T9 Company Brain cites sources and keeps versioned skills with approval; T10 Drives gives a read-only snapshot with one writer; T19 and T20 read Contentful and Sanity. What no template has, and is ours: document upload and folders, permissions per workspace, chunking and embeddings in pgvector on Neon, hybrid retrieval filtered by reader, and an agent-maintained wiki. The wiki reuses the T9 pattern of versions and approval before publishing. Screens N1 to N11 in `docs/wireframes/screen-inventory.md`. The wiki is a linked notebook (markdown, [[wikilinks]], backlinks, graph view) built as the reusable `knowledge-graph` component for the ui-agent registry.
