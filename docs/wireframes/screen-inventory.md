# Screen inventory (version 4: 23 templates plus the five extra ones)

> Status: version 6 adds the knowledge platform area N (N1 to N11, US-22, 109 screens, drawn by the canvas thread). Version 5 adds the owner's request of 17 December (passkey and one-time code pages A8 to A11, empty-state board L1, skeleton board L2, design system sheet M1: 98 screens). Version 3 approved by the owner on 17 December. Version 4 adds the five extra templates (T24 to T28, see `docs/template-matrix.md`) and is shown for approval together with the wireframes.

Origin uses the numbers of `docs/template-matrix.md`. "ours" means no template has it: it comes from the analysis rules or an owner decision.
States: L loading, E empty, Er error, S success. Routes are under `[locale]` (en, it).

## A — Access

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| A1 | Sign in and sign up: passkey first, email one-time code, phone code, Sign in with Vercel | /sign-in | visitor | US-2, US-21 | L, Er | T6 (one page for both), T21 (phone code), T2 (modal over the chat); passkey and email code are owner additions |
| A2 | Password gate (starter mode) | /access | visitor | US-2 | Er | T3, T4, T16 (password only), T2 (shared password), T25 |
| A3 | Sign up and create workspace | /sign-up | visitor | US-2 | Er | T6 (workspace is ours) |
| A4 | Phone and OTP sign-in | /sign-in/phone | visitor | US-2 | Er, "text us first" | T21, T28 |
| A5 | Accept invite | /invite/[token] | visitor | US-2 | Er | ours (multi-tenant) |
| A6 | Auth error | /auth/error | visitor | US-2 | — | T2 |
| A7 | Link Slack by code; link phone with a code (verified) | /settings/channels | member | US-2, US-7 | Er, S | T6 (Slack code), T21 (sign-in code); phone verification is ours because T6 does not verify; Discord has no linking in any template |
| A8 | One-time code entry (email or phone): six boxes, resend timer, wrong or expired code | /sign-in/code | visitor | US-21 | L, Er, S | owner request; phone side T21, T28 |
| A9 | Create a passkey (offered after first sign-in, can be skipped) | /sign-in/passkey | member | US-21 | L, Er, S, device not supported | owner request |
| A10 | Passkeys and sign-in methods: list, add, rename, remove, last-method guard | /settings/security | member | US-21 | L, E, Er | owner request |
| A11 | Lost passkey: recover with a one-time code, then add a new passkey | /sign-in/recover | visitor | US-21 | Er, S | owner request |

## B — Chat

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| B1 | New chat home (composer, suggested prompts, quick actions) | /chat | member | US-1 | L, E, device picker (Auto, Browser, Desktop) | T2, T6 (greeting and quick chats), T25 |
| B2 | Conversation (stream, resume, stop, retry) | /chat/[id] | member | US-1 | L, Er, attachments, steering, usage limit, activity panel (subtasks, trace, usage) | T2, T3, T6, T16, T22 (stop: T3, T6, T16, T22; retry: T6; attachments and steering: T3), T28 (activity panel) |
| B3 | History sidebar, mobile drawer, delete with confirmation | layout | member | US-1 | E, L | T2, T6 (confirmation: T6); no sidebar in T3 or T16, T28 (as a page) |
| B4 | Shared link that resumes the session | /s/[id] | member | US-1 | L, Er | T3, T16, T22 |
| B14 | Read-only shared copy of a conversation | /share/[id] | member | US-1 | L, Er | ours (no template shares a copy) |
| B5 | Message parts: reasoning, grouped tool rows, evidence list | component | member | US-1, US-8 | L | T2, T14 (editable evidence list); citations in web are ours (T9 cites in Slack) |
| B6 | Approval card (approve, reject, sentence) | component | member | US-3 | S, Er | T4 (sample), T16 (delete task), T22 (spend), T6 (GitHub writes); T2 has only a generic renderer, T3 a demo |
| B7 | Connection authorization prompt (Connect or Skip) | component | member | US-3 | Er | T2, T3, T4, T6, T14 |
| B8 | Ask-question form (choices or typed) | component | member | US-3 | — | T3, T4, T6, T16, T22, T28 |
| B9 | Generative UI card (render_ui catalogue) | component | member | US-9 | L, Er | T3, T16 |
| B10 | Composer connections menu | popover | member | US-8 | — | T2 |
| B11 | Setup-blocker state (disabled composer with reason) | state | admin | US-5 | — | T2, T3, T4, T21, T25 |
| B12 | Save-memory approve or skip card | component | member | US-4 | S | T6 (copy in vercel/eve only, inside the profile page) |
| B13 | Error toast | component | member | US-1 | Er | T2 |
| B17 | All conversations across channels, with usage | /chat/history | member | US-1, US-7 | L, E | T28 |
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
| D1 | Chat with browser capture panel (URL, status, screenshot) | /browser/[id] | member | US-14, US-19 | L, E, live floating screen with past screenshots, desktop and browser | T22, T25 |
| D2 | Human handoff and live view (take over and hand back on the same page) | /handoff/[token] | member | US-14, US-19 | Er | T22, T25 |
| D3 | Interaction prompt (options or free text) | component | member | US-14 | — | T22 |

## E — Work surfaces

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| E1 | Tasks page (table shared by people and the agent) | /tasks | member | US-13 | L, E | T16 |
| E2 | API docs page for the internal service | /api-docs | member | US-13 | — | T16 (open to any signed-in visitor); admin only would be ours |
| E12 | Service status page with a small try-it form | /backend | member | US-13 | L, Er | T16 |
| E3 | Files workspace: snapshot, save, busy retry | /files | member | US-8 | L, E, Er | T10 (UI is ours) |
| E4 | Code run: context bar, diff view, PR and test status | /code/[id] | member | US-11 | L, Er | ours (T11 is Slack and GitHub only) |
| E5 | Factory run: five stations (classifier, researcher, analyst, implementer, reviewer), status, draft PR, clarification | /factory/[id] | member | US-11 | L, Er | ours (T12 is GitHub, Linear and HTTP intake) (T24 has a web page with different content: see E15) |
| E15 | Factory overview: week, pull requests, repos, onboard a repo | /factory | member | US-11 | L, E | T24 |
| E16 | Shared board of threads from GitHub and Slack | /board | member | US-11 | L, E | T24 (interface comes from a package) |
| E13 | Agent runs: list and detail with events, duration, outcome, sites | /runs | member | US-14, US-20 | L, E | T28 (browser runs only) |
| E6 | Investigation: conclusion first, evidence footer | /investigate/[id] | member | US-12 | L, Er | ours (T14 is Slack; evidence tools T14) |
| E7 | Analyst answer: chart, table, collapsed SQL, cost approval | component | member | US-12 | L, Er | ours (T15 is Slack cards), T26 (Slack, no charts) |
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
| F5 | Scheduled tasks (create, pause, run output) | /schedules | member | US-8 | E, run waiting for an answer | ours (T9 creates in chat, T13 fixed in code, T21 watches), T28 |
| F6 | Company context sources and citations | /knowledge/sources | admin | US-8 | E, Er | ours (T9, T19 cite in Slack) |
| F10 | Data catalogue: documented models the agent may query | /knowledge/data | admin | US-12 | E | ours (T26 has the tools, no page) |
| F11 | Ongoing work the agent remembers (workstreams) | /knowledge/work | member | US-4 | E | ours (T21, T28 have the memory only) |
| F7 | Generated files and asset library | /library | member | US-8, US-15 | E | T12, T17, T18, T20 (asset and artifact tools) |
| F8 | Brand context document (versioned, approval to save) | /knowledge/brand | admin | US-15 | E | T18 (T18 saves with no approval and no undo, we add both) |
| F9 | Repository memory of the factory | /knowledge/repo | member | US-11 | E | T12 |

## G — Settings

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| G1 | Profile: name, language, time zone, phone | /settings/profile | member | US-1 | S | T6, T21 |
| G2 | Integrations: connect, test connection, disconnect with confirmation (adds Gmail, Calendar, Contacts) | /settings/integrations | member | US-8 | Er, S | T6, T2, T28 |
| G3 | Agent context: name and personal info | /settings/context | member | US-1 | S | T21, T28 |
| G4 | Model and theme | /settings/appearance | member | US-6 | S | T21, T28 |
| G5 | Deployment and setup as steps that check themselves, ending in a first task | /admin/setup | admin | US-5 | Er | T21, T2, T24, T28 |
| G6 | Agent number and contact card (ready, unavailable, setup required) | /settings/channels/number | member | US-7 | L, Er | T21 |
| G7 | External login approval (password manager) | /approve/[token] | member | US-14 | Er | T22 |
| G8 | Saved browser identities, logins and wallet | /settings/browser | member | US-14 | E, Er | T22 |
| G9 | Vault: logins, cards, addresses, contacts, import (opens by link, never in chat) | /settings/vault | member | US-20 | E, Er | T28 (we keep a wallet instead of full card numbers, as T22) |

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
| H8 | Who can trigger the agent (owner, member, collaborator) | /admin/access | admin | US-7 | S | ours (rule in code in T11, T13), T26 (listed people and channels) |
| H9 | Webhook intake and tokens | /admin/webhooks | admin | US-7 | E | ours (T12, T14 use a secret from the environment, no token screen) |
| H10 | Watched channels and runbook defaults | /admin/watch | admin | US-12 | E | ours (T14 chat tools with approval) |
| H11 | Evals results per module | /admin/evals | admin | US-5 | L, E | ours (evals run from the command line), T28 (local dashboard) |
| H12 | Data roles per person and per channel | /admin/data-roles | admin | US-12 | E | T15 |
| H13 | Eve templates: where each template lives here (pages, chat parts, channels, state) | /admin/templates | admin | US-5 | Er, no match | ours (owner request, 18 December) |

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
| J2 | Error page | /error | visitor | US-1 | — | T16, T21, T28 |


## K — Customer support

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| K1 | Support console: escalation queue, conversation, takeover switch, reply, resolve | /support | agent | US-18 | L, E, Er | T27 |
| K2 | Customer record (orders or similar) with what policy allows and why | /support/orders | agent | US-18 | L, E | T27 |
| K3 | Support settings: policy, channels, ticket system | /admin/support | admin | US-18 | S | ours (T27 keeps policy in code) |

## I (continued) — channel surfaces from the extra templates

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| I9 | Customer channel: order update and specialist reply | channel | member | US-18 | — | T27 |
| I10 | Pull request with screenshot or narrated video | github | member | US-11 | — | T24 |


## L — System states (owner request, drawn as boards with both themes)

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| L1 | Empty-state catalogue: one empty state for every data view (no chats, no memory, no knowledge, no tasks, no connections, no schedules, no approvals, no results, no access, offline), each with a reason and one action | component board | all | US-1 | E | owner request; empty states seen in T2, T3, T6, T16 |
| L2 | Skeleton catalogue: loading placeholders for chat stream, history list, table, card grid, detail page, form, sidebar, chart; same size as the real content | component board | all | US-1 | L | owner request |

## M — Design system showcase (owner request)

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| M1 | Design system sheet: both themes, colour roles, type scale, radii, buttons (yellow main action), forms, badges for states, cards, tables, dialogs, approval card, agent components from ui-agent, density, motion | /design (internal, admin only) | admin | US-5 | — | owner request; DESIGN.md |

## N — Knowledge platform (owner request, US-22)

| ID | Screen | Route | Roles | Stories | States | Origin |
|---|---|---|---|---|---|---|
| N1 | Documents: folders and files, upload, search, filters by tag and state | /knowledge/documents | member | US-22 | L, E, Er | ours (T9 and T10 have the sources, no document page); extends F6 |
| N2 | Upload documents: drop files, link or paste text, choose folder and visibility | dialog on N1 | member | US-22 | L, Er, file too large | ours |
| N3 | Document detail: preview, versions with restore, indexing state, sources used in answers | /knowledge/documents/[id] | member | US-22 | L, Er, indexing, failed with retry | ours |
| N4 | Folder and document permissions per workspace, team and member | dialog on N1 | admin | US-22 | Er | ours (T10 has one writer per Drive; permissions are ours) |
| N5 | Indexing queue: documents queued, indexing, ready, failed; retry and re-index | /knowledge/indexing | admin | US-22 | E, Er | ours |
| N6 | Ask the knowledge base: answer with citations, passages, open source, "I don't know" | /knowledge/ask | member | US-22 | L, E, Er, no access to a source | T9, T19 (cited answers in Slack), ours as a page |
| N7 | Wiki: page tree and page view with sources and version history | /knowledge/wiki | member | US-22 | L, E, stale page | ours |
| N8 | Wiki editor: edit, agent suggestions as a diff, approve or reject, publish | /knowledge/wiki/[page] | member | US-22 | Er, waiting for approval | ours (T9 skills have versions and approval; same pattern) |
| N10 | Knowledge graph: full-screen graph of notes and documents, filters by tag, type and source, search, local graph depth, open a node in the side panel | /knowledge/graph | member | US-22 | L, E, Er, large graph, no access to a node | ours (Obsidian-style idea, our own design; component `knowledge-graph`) |
| N11 | Note with backlinks: markdown note, [[wikilink]] completion, backlinks and unlinked mentions, local graph, agent link suggestions | /knowledge/wiki/[page] (right panel) | member | US-22 | L, E, Er, waiting for approval | ours |
| N9 | Knowledge settings: sources (Drive, Contentful, Sanity, uploads), chunking and retention, embedding model | /knowledge/settings | admin | US-22 | Er | T10, T19, T20 (sources); settings are ours |
