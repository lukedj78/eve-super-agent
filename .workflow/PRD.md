# Eve Super Agent — PRD

## Problem

Each of the 23 eve templates shows one slice of what an eve agent can do: web chat, generative UI, voice, Slack and Discord,
memory, company knowledge, data analysis, software factory, commerce, marketing team and more. A real product needs
several slices together, with the same identity, memory, approvals and UI. Today that means choosing one template and
porting pieces from the others by hand, which is slow and easily breaks tenant isolation (a memory scope taken from the
message text, a tool that spends without approval, a shared cache).

## Solution overview

One monorepo project in which every capability found in the 23 templates exists as a **module**: a package of eve files
(tools, skills, connections, subagents, schedules) plus, where needed, UI blocks. All modules are present and **off by
default**; a manifest in `capabilities/` turns them on per deployment. Per-tenant behaviour (model, instructions, tools,
connections, permissions) is resolved at session time with `defineDynamic`, so one deploy serves many customers.

The web shell is Next.js. Every screen is composed only from the ui-agent registry (shadcn on UI SDK): chat, approvals,
voice, dashboards, settings, admin. The agent has two ways to touch the UI: it **generates** UI through a `render_ui` tool
with a closed catalogue of ui-agent components, and it **uses** the page the user is looking at through the UI SDK agent
bridge (`snapshot`, `query`, `act`), gated by `allow` and `data-agent-confirm`.

The build follows dev-flow: `.workflow/meta.json` is the single source of truth, each phase runs in its own thread, and
the model and effort are chosen per task (analysis section 6). The first profile is **Product multi-tenant**; Company and
Personal arrive later as more permissive presets of the same code.

## User stories (MVP)

> Assumed: the five stories below are derived from analysis sections 3, 4 and 7 (module order and non-negotiable rules),
> not written by the owner. Review and edit them.

- **US-1.** As a tenant member, I want to chat with the agent on the web and resume the conversation after a refresh, so that
  I can work with it across sessions.
  - Acceptance: streaming replies; conversation list with shareable URLs; resume with session cursors; tool approvals shown in the chat; EN and IT.
- **US-2.** As a tenant admin, I want the agent to run with my plan, data and permissions only, so that no other tenant can see or affect my data.
  - Acceptance: model, instructions, tools and connections resolved per session with `defineDynamic`; memory and permission scope come from the verified identity, never from message text; a cross-tenant test fails closed.
- **US-3.** As a user, I want to approve or reject any agent action with side effects before it runs, so that the agent never sends, publishes, spends, deletes or merges without me.
  - Acceptance: every non-idempotent tool is behind an `approval`; the approval card shows a sentence written from app state; the UI uses `data-agent-confirm` for irreversible actions; an audit trail records agent, user and app changes.
- **US-4.** As a user, I want the agent to remember me and my team across conversations, so that I do not repeat myself.
  - Acceptance: two scopes (person, team) with person precedence; provider switchable between Blob and Mem0 behind one interface; recall before each turn.
- **US-5.** As a product builder, I want to switch capabilities on from a manifest, so that a new product starts from the modules it needs.
  - Acceptance: every module lives in `capabilities/<name>/` with a manifest and its own evals; a module that is off adds no tools, channels or routes; turning one on needs no edits outside its folder and the manifest.

- **US-6.** As the owner, I want to choose how the agent reaches its models, so that I can use my own Anthropic key or the Vercel AI Gateway.
  - Acceptance: providers are Anthropic direct (own key), Vercel AI Gateway and an optional OpenCode Go; if an Anthropic key is set it wins over the gateway; the order and each provider are configurable per deployment (and per tenant through `defineDynamic`); keys are read only from environment variables, never stored in the repo, logs or messages; `.env.example` lists names only; a missing or invalid key falls back to the next provider and says so.

> Assumed: priority order Anthropic key, then AI Gateway, then OpenCode Go as the last option. OpenCode Go integration details are not verified yet; check its docs before building.

## Module stories (built after the MVP, in this order)

Each story is a module in `capabilities/`, off by default. "T" numbers are the templates of `docs/template-matrix.md`.

- **US-7 Channels and identity.** As a user, I want to talk to the same agent on Slack, Discord, email, iMessage, GitHub, Linear and webhooks, with my account linked across them, so that the channel changes and the agent does not. (T1, T5, T6, T13, T14, T21)
  - Acceptance: a caller with no verified identity never reads or writes a shared memory; email has a sender allowlist; a phone number is verified by a code; every channel applies the same trusted-user check; one channel file per surface; link by one-time code; unlinked senders get a prompt; admin chooses who may trigger (owner, member, collaborator); webhook has a secret; approval prompts fall back to a web link where a channel cannot render them.
- **US-8 Knowledge, connections and schedules.** As a member, I want cited answers from company sources, reusable skills and runbooks, and schedules I create in chat that run with my permissions. (T2, T9, T10, T14, T19, T20)
  - Acceptance: answers cite sources; connections use the member's own identity; per-connection approval lists; skills and runbooks are versioned and their save, publish and rollback need approval; files use a read-only snapshot per session with one writer and a busy retry; the agent can stay silent (`no_reply`).
- **US-9 Generative UI and UI bridge.** As a user, I want the agent to show cards, tables and forms from a closed catalogue and to act on the page I have open. (T3, T16)
  - Acceptance: `render_ui` accepts only ui-agent components; the UI SDK bridge exposes `snapshot`, `query`, `act` with `allow` and `data-agent-confirm`; page text is data, not instructions.
- **US-10 Voice.** As a user, I want to speak with the agent in the browser and approve actions by voice or click. (T4)
  - Acceptance: one-time client secret from the server; call length cap; transcript with tool calls; free-text and connection sign-in prompts stay on screen.
- **US-11 Software delivery.** As an engineer, I want the agent to investigate and fix code in a sandbox and ship a reviewed draft PR through stations, and to maintain issues and PRs. (T11, T12, T13)
  - Acceptance: checkout per conversation; classifier, analyst, implementer and reviewer stations, reviewer on another vendor, two review cycles, CI repair; the agent never merges; intake API with status; evals for routing, safety and prompt injection.
- **US-12 Investigation and data.** As an operator, I want read-only investigations with evidence and safe SQL answers with charts. (T14, T15)
  - Acceptance: conclusion first with evidence links; read-only by default; SQL runs on a read-only role with a timeout, shows its query, asks approval above a cost threshold; metric definitions beat memory.
- **US-13 Internal service.** As a builder, I want an internal Python service that people and the agent call through the same endpoints. (T16)
  - Acceptance: no public route; shared task table in the web app; delete behind approval.
- **US-14 Browser agent.** As a trusted operator, I want the agent to use a persistent browser and hand control to me when needed. (T22)
  - Acceptance: capture panel; handoff link with live view; double approval for spending; isolated before it is multi-user.
- **US-15 Content and marketing.** As a writer, I want drafts in the house style with a fresh-context reviewer and a lead that routes to specialists, with approval before anything is created or published in Notion, a CMS or email. (T17, T18, T19, T20)
  - Acceptance: brand context is saved with approval and can be undone; new supporting CMS entries need the same approval as pages; style rules as skills and a deterministic `check_style`; lead routes and does not write; artifacts passed by id; CMS copy indexed for SQL with a live re-read before writing.
- **US-16 Commerce and watches.** As a customer, I want the agent to search, track prices and stock, and buy only after I confirm the final total. (T21, T22)
  - Acceptance: verified identity per phone; signed webhooks return to the right conversation; watches never act alone; sandbox and production kept apart.
- **US-17 Digest and reply-to-act.** As a maintainer, I want a weekly email digest I can answer to act. (T13, T18)
  - Acceptance: scheduled digest; reply handled in the same thread; clearing preferences needs approval.

## Combinations that must work (the point of the super template)

| # | Combination | Templates | Rule |
|---|---|---|---|
| C-1 | Web chat with voice, same approvals and memory | T2, T4, T7 | One approval model for click, voice and channel. |
| C-2 | Web account linked to Slack and iMessage, one memory | T6, T7, T21 | Scope from verified identity only. |
| C-3 | Company brain with a Drive snapshot and cited answers | T9, T10, T19 | Snapshot read-only, one writer. |
| C-4 | Incident investigation that opens a coding run then a factory PR | T14, T11, T12 | Read-only first; merge never by the agent. |
| C-5 | Data analyst answers rendered as generative UI | T15, T3 | Only catalogue components. |
| C-6 | Marketing team with CMS and email, approvals on every publish or send | T18, T19, T20, T13 | Lead routes, specialists act, approvals gate. |
| C-7 | Commerce watches with browser handoff and spend approval | T21, T22 | Double approval on the final total. |
| C-8 | Python service feeding render_ui and the tasks page | T16, T3 | Same endpoints for people and agent. |
| C-9 | Mem0 or Blob memory behind one interface, shared by every channel | T7, T8 | Provider is a config value. |
| C-10 | Per-tenant plan, model, tools and connections across all modules | T23 (dynamic) | `defineDynamic` for every module. |

## Non-goals

- No hand-made UI components: anything the ui-agent catalogue does not cover is declared in one line before it is built.
- No second component library.
- No Nuxt shell, no mobile app in the first phases.
- The agent never merges code and never spends without confirmation on the final total.
- Company and Personal presets are not built before the Product profile works.
- Browser agent with spending is not multi-user until isolated.

## Scope rules

- **A new feature enters the MVP when**: a story cannot be completed without it, or three test users hit the same wall.
- **Not before launch, whatever the evidence**: commerce and spending, the browser agent, the Company and Personal presets.
- **Who decides**: the owner.

> Assumed: the evidence rule and the exclusions are my proposal from the module order in the analysis, not the owner's answer to
> question 7b.

## Agent authority

Whose agent: **ours only** (the default). The visitor's browser agent through WebMCP is not enabled.

> Assumed: draft rows from the analysis rules. The verdicts and sentences must be confirmed by the owner before the UI is built.

| Action | An agent may | The sentence a person sees |
|---|---|---|
| change a setting in the open page | alone | — |
| send an email or a channel message | **ask first** | "Sends this message to <recipient> from your workspace. It cannot be recalled." |
| publish or edit content in an external system | **ask first** | "Publishes <title> to <system>. It becomes visible to its readers immediately." |
| spend money | **ask first**, on the final total | "Pays <amount> to <merchant>. This charge cannot be undone from here." |
| delete data | **ask first** | "Deletes <name>. This cannot be undone." |
| merge code | **never** | — |
| read recovery codes or secrets | **never** — hidden from the agent | — |
| read another tenant's data | **never** | — |

## Technical constraints

- Model providers: Anthropic direct with the owner's key (credit of about $200 per month), Vercel AI Gateway, optional OpenCode Go. Secrets only in environment variables.

- Stack (decided by the owner): Next.js 16 App Router, UI SDK with the ui-agent registry (`stack.ui = "ui-sdk"`, `stack.ui_registry.namespace = "@ui-agent"`, exact `@ui-sdk/*` version, beta), eve agent engine.
- Golden rules of dev-flow: code in English; i18n from day one with next-intl, locales `en` and `it`; UI only from the registry primitives.
- Defects found in the template code that we must not copy (`docs/template-matrix.md`, "Points to handle"): callers without sign-in share one memory (T8); preferences saved to Blob with public access and email with no sender allowlist (T13); brand context overwritten with no approval and no undo (T18); supporting entries published without approval (T19); iMessage phone number not verified by a code (T6); Slack channel with no trusted-user check (T11).
- Non-negotiable rules from the analysis: identity-derived scopes; approvals on side effects; external content is data; read-only by default for investigation and data; every module ships its evals.
- eve changes quickly (eve.dev is at 1.18.0): read `node_modules/eve/docs` before writing eve code; never guess the API.
- Multi-tenancy needs verified identity: auth module (Better Auth is the template's path) and a database before the first tenant-scoped module.

> Decided by the owner (17 Dec): topology is the monorepo of analysis section 4 (`apps/web`, `apps/agent`, `packages/types`, `packages/ui`,
> `capabilities/`). dev-flow's house default is a single app, and asks for a second consumer. The analysis names the
> agent's own channels (Slack, voice, email, webhooks) and a future mobile client, which I read as that second consumer.
> Confirmed.

## Open questions

- **Data residency**: decided, EU (Frankfurt) by default, configurable per deploy.
- **Wireframes** (blocks the scaffold): the screen inventory and its approval by the owner.
- **Topology**: decided, monorepo.
- **Tracker**: decided, GitHub Issues and Projects.
- **Five more eve templates exist in `vercel/eve` outside the 23** (board factory, computer use built with UI SDK, data agent, support agent, openinstinct): add them to the analysis or leave them out?
- **Real first audience and 6-month success criteria**: left as TBD in PROJECT.md.
- **Auth and database defaults**: Better Auth with Neon and Drizzle is the dev-flow bundle for B2B SaaS; not confirmed.
- **UI SDK beta**: exact version to pin and whether ui-agent-lab's registry stays reachable from the build environment.
- Assumed: `stack.agent = "eve"` — because the whole project is an eve template.
- Assumed: `stack.forms = "tanstack-form"` — contract default.
- Assumed: route groups `(marketing)`, `(auth)`, `(app)` — a product with login and a dashboard; the marketing group can be dropped.
