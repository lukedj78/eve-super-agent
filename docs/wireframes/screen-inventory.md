# Screen inventory (version 2, from the 23 templates)

Origin uses the numbers of `docs/template-matrix.md`. "ours" means no template has it: it comes from the analysis rules or an owner decision.
States: L loading, E empty, Er error, S success. Routes are under `[locale]` (en, it).

## A — Access

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| A1 | Sign in (email, Sign in with Vercel) | /sign-in | visitor | US-2 | Er | T2, T6, T3 |
| A2 | Password gate (starter mode) | /access | visitor | US-2 | Er | T2, T3, T4, T16 |
| A3 | Sign up and create workspace | /sign-up | visitor | US-2 | Er | T6 (workspace is ours) |
| A4 | Phone and OTP sign-in | /sign-in/phone | visitor | US-2 | Er | T21 |
| A5 | Accept invite | /invite/[token] | visitor | US-2 | Er | ours (multi-tenant) |
| A6 | Auth error | /auth/error | visitor | US-2 | — | T2 |
| A7 | Link Slack, iMessage or Discord account with a code | /settings/channels | member | US-2, US-7 | Er, S | T6, T21 |

## B — Chat

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| B1 | New chat home (composer, suggested prompts, quick actions) | /chat | member | US-1 | L, E | T2, T6, T16, T18 |
| B2 | Conversation (stream, resume, stop, retry) | /chat/[id] | member | US-1 | L, Er | T2, T3, T6, T16, T22 |
| B3 | History sidebar and mobile drawer | layout | member | US-1 | E, L | T2, T3, T6 |
| B4 | Shared conversation | /s/[id] | member | US-1 | L, Er | T3, T16, T22 |
| B5 | Message parts: reasoning, grouped tool rows, citations | component | member | US-1, US-8 | L | T2, T9, T14 |
| B6 | Approval card (approve, reject, sentence) | component | member | US-3 | S, Er | T2, T3, T4, T6, T16 |
| B7 | Connection authorization prompt (Connect or Skip) | component | member | US-3 | Er | T2, T6, T14 |
| B8 | Ask-question form (choices or typed) | component | member | US-3 | — | T3, T16, T22 |
| B9 | Generative UI card (render_ui catalogue) | component | member | US-9 | L, Er | T3, T16 |
| B10 | Composer connections menu | popover | member | US-8 | — | T2 |
| B11 | Setup-blocker state (disabled composer with reason) | state | admin | US-5 | — | T2, T3 |
| B12 | Save-memory approve or skip card | component | member | US-4 | S | T6 |
| B13 | Error toast | component | member | US-1 | Er | T2 |

## C — Voice

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| C1 | Call screen (start, microphone permission, live transcript, time cap) | /voice | member | US-10 | L, Er | T4 |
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
| E2 | API docs page for the internal service | /api-docs | admin | US-13 | — | T16 |
| E3 | Files workspace: snapshot, save, busy retry | /files | member | US-8 | L, E, Er | T10 (UI is ours) |
| E4 | Code run: context bar, diff view, PR and test status | /code/[id] | member | US-11 | L, Er | T11 (Slack panels) |
| E5 | Factory run: stations, status, draft PR, clarification | /factory/[id] | member | US-11 | L, Er | T12 |
| E6 | Investigation: conclusion first, evidence footer | /investigate/[id] | member | US-12 | L, Er | T14 |
| E7 | Analyst answer: chart, table, collapsed SQL, cost approval | component | member | US-12 | L, Er | T15 |
| E8 | Content draft with reviewer verdict | /content/[id] | member | US-15 | L, Er | T17, T18, T20 |
| E9 | Publication approval listing entries and assets | component | member | US-3, US-15 | S | T19, T20, T17 |
| E10 | Alerts and watches (price, stock, custom) | /watches | member | US-16 | E | T21 |
| E11 | Purchase approval with final total | component | member | US-16, US-3 | S, Er | T21, T22 |

## F — Memory and knowledge

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| F1 | Personal memory by category (edit, delete) | /settings/memory | member | US-4 | E | T6, T7, T8 |
| F2 | Team and channel memory | /settings/team-memory | admin | US-4 | E | T7, T9 |
| F3 | Import memory | /settings/memory/import | member | US-4 | Er, S | T6 |
| F4 | Skills and runbooks with versions | /knowledge/skills | member | US-8 | E | T9, T14 |
| F5 | Scheduled tasks (create, pause, run output) | /schedules | member | US-8 | E | T9, T13, T21 |
| F6 | Company context sources and citations | /knowledge/sources | admin | US-8 | E, Er | T9, T19 |

## G — Settings

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| G1 | Profile: name, language, time zone, phone | /settings/profile | member | US-1 | S | T6, T21 |
| G2 | Integrations (Notion, Linear, Sentry, GitHub, more) | /settings/integrations | member | US-8 | Er, S | T2, T6, T20 |
| G3 | Agent context: name and personal info | /settings/context | member | US-1 | S | T21 |
| G4 | Model and theme | /settings/appearance | member | US-6 | S | T21 |
| G5 | Deployment and setup help | /admin/setup | admin | US-5 | Er | T21, T2 |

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
| H8 | Who can trigger the agent (owner, member, collaborator) | /admin/access | admin | US-7 | S | T11, T13 |
| H9 | Webhook intake and tokens | /admin/webhooks | admin | US-7 | E | T12, T14 |
| H10 | Watched channels and runbook defaults | /admin/watch | admin | US-12 | E | T14 |
| H11 | Evals results per module | /admin/evals | admin | US-5 | L, E | T12, T15 |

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
| J2 | Error page | /error | visitor | US-1 | — | T16 |
