# Template matrix: what each of the 23 eve templates contains

Version 2, from the source code. Version 1 was built from READMEs only. Numbers follow `docs/analysis.md`.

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
| `vercel/eve` (`apps/templates/*`) | `ca19483` | T1, T2, T4, T5, T9, T11, T21, plus copies of the others |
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

Only T2, T3, T4, T6, T16, T21 and T22 have a web interface. The other 15 repos have no web page at all.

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

## Differences from `docs/wireframes/screen-inventory.md`

The inventory and the wireframes were not changed. These are proposals for the next version.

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

## Not covered

- Nothing was run or rendered: the layout of pages, Slack cards and the call screen is unseen.
- `vercel/eve` also holds five templates outside our list of 23, not analysed: `eve-board-factory-template`, `eve-computer-use-template`
  (built with UI SDK), `eve-data-agent-template`, `eve-support-agent-template`, `openinstinct`.
