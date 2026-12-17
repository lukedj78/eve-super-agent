# Screen inventory (version 3, checked against the template code)

> Status: approved by the owner on 17 December (79 screens). Pending: rows from the five extra templates (board factory, computer use, data agent, support agent, openinstinct) once their code is read.

Origin uses the numbers of `docs/template-matrix.md`. "ours" means no template has it: it comes from the analysis rules or an owner decision.
States: L loading, E empty, Er error, S success. Routes are under `[locale]` (en, it).

## A — Access

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| A1 | Sign in and sign up (email, phone code, Sign in with Vercel) | /sign-in | visitor | US-2 | Er | T6 (one page for both), T21 (phone code), T2 (modal over the chat) |
| A2 | Password gate (starter mode) | /access | visitor | US-2 | Er | T3, T4, T16 (password only), T2 (shared password) |
| A3 | Sign up and create workspace | /sign-up | visitor | US-2 | Er | T6 (workspace is ours) |
| A4 | Phone and OTP sign-in | /sign-in/phone | visitor | US-2 | Er, "text us first" | T21 |
| A5 | Accept invite | /invite/[token] | visitor | US-2 | Er | ours (multi-tenant) |
| A6 | Auth error | /auth/error | visitor | US-2 | — | T2 |
| A7 | Link Slack by code; link phone with a code (verified) | /settings/channels | member | US-2, US-7 | Er, S | T6 (Slack code), T21 (sign-in code); phone verification is ours because T6 does not verify; Discord has no linking in any template |

## B — Chat

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| B1 | New chat home (composer, suggested prompts, quick actions) | /chat | member | US-1 | L, E | T2, T6 (greeting and quick chats) |
| B2 | Conversation (stream, resume, stop, retry) | /chat/[id] | member | US-1 | L, Er, attachments, steering, usage limit | T2, T3, T6, T16, T22 (stop: T3, T6, T16, T22; retry: T6; attachments and steering: T3) |
| B3 | History sidebar, mobile drawer, delete with confirmation | layout | member | US-1 | E, L | T2, T6 (confirmation: T6); no sidebar in T3 or T16 |
| B4 | Shared link that resumes the session | /s/[id] | member | US-1 | L, Er | T3, T16, T22 |
| B14 | Read-only shared copy of a conversation | /share/[id] | member | US-1 | L, Er | ours (no template shares a copy) |
| B5 | Message parts: reasoning, grouped tool rows, evidence list | component | member | US-1, US-8 | L | T2, T14 (editable evidence list); citations in web are ours (T9 cites in Slack) |
| B6 | Approval card (approve, reject, sentence) | component | member | US-3 | S, Er | T4 (sample), T16 (delete task), T22 (spend), T6 (GitHub writes); T2 has only a generic renderer, T3 a demo |
| B7 | Connection authorization prompt (Connect or Skip) | component | member | US-3 | Er | T2, T3, T4, T6, T14 |
| B8 | Ask-question form (choices or typed) | component | member | US-3 | — | T3, T4, T6, T16, T22 |
| B9 | Generative UI card (render_ui catalogue) | component | member | US-9 | L, Er | T3, T16 |
| B10 | Composer connections menu | popover | member | US-8 | — | T2 |
| B11 | Setup-blocker state (disabled composer with reason) | state | admin | US-5 | — | T2, T3, T4, T21 |
| B12 | Save-memory approve or skip card | component | member | US-4 | S | T6 (copy in vercel/eve only, inside the profile page) |
| B13 | Error toast | component | member | US-1 | Er | T2 |
| B15 | Result cards: task list, task, statistics, text analysis | component | member | US-13 | L | T16 |
| B16 | Stream inspector (developer view) | component | admin | US-5 | — | T6 |

## C — Voice

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| C1 | Call screen (start, microphone permission, live transcript, time cap) | /voice | member | US-10 | L, Er, muted, connecting, not configured | T4 |
| C2 | Call with approval prompt (click or by voice) | /voice | member | US-10, US-3 | S | T4 |

## D — Browser agent

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| D1 | Chat with browser capture panel (URL, status, screenshot) | /browser/[id] | member | US-14 | L, E | T22 |
| D2 | Human handoff and live view | /handoff/[token] | member | US-14 | Er | T22 |
| D3 | Interaction prompt (options or free text) | component | member | US-14 | — | T22 |

## E — Work surfaces

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| E1 | Tasks page (table shared by people and the agent) | /tasks | member | US-13 | L, E | T16 |
| E2 | API docs page for the internal service | /api-docs | member | US-13 | — | T16 (open to any signed-in visitor); admin only would be ours |
| E12 | Service status page with a small try-it form | /backend | member | US-13 | L, Er | T16 |
| E3 | Files workspace: snapshot, save, busy retry | /files | member | US-8 | L, E, Er | T10 (UI is ours) |
| E4 | Code run: context bar, diff view, PR and test status | /code/[id] | member | US-11 | L, Er | ours (T11 is Slack and GitHub only) |
| E5 | Factory run: five stations (classifier, researcher, analyst, implementer, reviewer), status, draft PR, clarification | /factory/[id] | member | US-11 | L, Er | ours (T12 is GitHub, Linear and HTTP intake) |
| E6 | Investigation: conclusion first, evidence footer | /investigate/[id] | member | US-12 | L, Er | ours (T14 is Slack; evidence tools T14) |
| E7 | Analyst answer: chart, table, collapsed SQL, cost approval | component | member | US-12 | L, Er | ours (T15 is Slack cards) |
| E8 | Content draft with reviewer verdict | /content/[id] | member | US-15 | L, Er | ours (T17, T18, T20 are Slack; verdict schema from T17) |
| E9 | Publication approval listing entries and assets | component | member | US-3, US-15 | S | ours (T19, T20 are Slack cards) |
| E10 | Alerts and watches (price, stock, custom) | /watches | member | US-16 | E | ours (T21, T22 use chat tools) |
| E11 | Purchase approval with final total | component | member | US-16, US-3 | S, Er | ours (T21 approves on the payment provider page; T22 in iMessage) |

## F — Memory and knowledge

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| F1 | Personal memory by category (edit, delete) | /settings/memory | member | US-4 | E | T6 copy in vercel/eve (inside profile); T7 and T8 have no viewer |
| F2 | Team and channel memory | /settings/team-memory | admin | US-4 | E | ours (T7, T9 have no viewer) |
| F3 | Import memory (dialog inside the profile) | /settings/memory/import | member | US-4 | Er, S | T6 copy in vercel/eve |
| F4 | Skills and runbooks; versions and rollback | /knowledge/skills | member | US-8 | E | ours (chat tools in T9 with versions, T14 overwrites without versions) |
| F5 | Scheduled tasks (create, pause, run output) | /schedules | member | US-8 | E | ours (T9 creates in chat, T13 fixed in code, T21 watches) |
| F6 | Company context sources and citations | /knowledge/sources | admin | US-8 | E, Er | ours (T9, T19 cite in Slack) |
| F7 | Generated files and asset library | /library | member | US-8, US-15 | E | T12, T17, T18, T20 (asset and artifact tools) |
| F8 | Brand context document (versioned, approval to save) | /knowledge/brand | admin | US-15 | E | T18 (T18 saves with no approval and no undo, we add both) |
| F9 | Repository memory of the factory | /knowledge/repo | member | US-11 | E | T12 |

## G — Settings

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| G1 | Profile: name, language, time zone, phone | /settings/profile | member | US-1 | S | T6, T21 |
| G2 | Integrations: connect, test connection, disconnect with confirmation | /settings/integrations | member | US-8 | Er, S | T6, T2 |
| G3 | Agent context: name and personal info | /settings/context | member | US-1 | S | T21 |
| G4 | Model and theme | /settings/appearance | member | US-6 | S | T21 |
| G5 | Deployment and setup help | /admin/setup | admin | US-5 | Er | T21 (one tile per service), T2 |
| G6 | Agent number and contact card (ready, unavailable, setup required) | /settings/channels/number | member | US-7 | L, Er | T21 |
| G7 | External login approval (password manager) | /approve/[token] | member | US-14 | Er | T22 |
| G8 | Saved browser identities, logins and wallet | /settings/browser | member | US-14 | E, Er | T22 |

## H — Admin

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| H1 | Members and invites | /admin/members | admin | US-2 | E | ours |
| H2 | Capabilities (modules on and off) | /admin/capabilities | admin | US-5 | L | ours (analysis section 4) |
| H3 | Model providers and key status | /admin/providers | admin | US-6 | Er, S | ours (owner request) |
| H4 | Approval policy | /admin/approvals | admin | US-3 | S | ours (analysis rule 2) |
| H5 | Audit trail with undo of agent changes | /admin/audit | admin | US-3 | L, E | ours (ui-agent provenance) |
| H6 | Confirm irreversible change | dialog | admin | US-3 | S | ours (data-agent-confirm) |
| H7 | Channels: Slack, Discord, email, iMessage, GitHub, Linear, webhook | /admin/channels | admin | US-7 | Er, S | T1, T5, T13, T14, T21 |
| H8 | Who can trigger the agent (owner, member, collaborator) | /admin/access | admin | US-7 | S | ours (rule in code in T11, T13) |
| H9 | Webhook intake and tokens | /admin/webhooks | admin | US-7 | E | ours (T12, T14 use a secret from the environment, no token screen) |
| H10 | Watched channels and runbook defaults | /admin/watch | admin | US-12 | E | ours (T14 chat tools with approval) |
| H11 | Evals results per module | /admin/evals | admin | US-5 | L, E | ours (evals run from the command line) |
| H12 | Data roles per person and per channel | /admin/data-roles | admin | US-12 | E | T15 |

## I — Channel surfaces (agent output, drawn as message mocks)

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| I1 | Slack thread with citations and no-reply | slack | member | US-7, US-8 | — | T1, T9 |
| I2 | Slack approval buttons | slack | member | US-3, US-7 | S | T17, T18, T19, T20 |
| I3 | Email weekly digest and reply-to-act thread | email | member | US-7, US-17 | — | T13, T18 |
| I4 | iMessage or SMS thread with approval link | imessage | member | US-7, US-16 | — | T6, T21, T22 |
| I5 | GitHub PR summary and mention reply | github | member | US-11 | — | T11, T12, T13 |
| I6 | Linear agent session | linear | member | US-11 | — | T12, T13 |
| I7 | Discord catch-up thread | discord | member | US-7 | — | T5 |
| I8 | Slack code channel: context bar and diff | slack | member | US-11 | — | T11 |

## J — Edges

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| J1 | Not found | /404 | visitor | US-1 | — | ours |
| J2 | Error page | /error | visitor | US-1 | — | T16, T21 |
