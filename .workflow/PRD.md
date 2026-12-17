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

## Post-MVP (module order, from analysis section 7)

1. Knowledge and connections: cited answers, company context, Drive snapshot with a single writer, external-source SQL index.
2. Generative UI (`render_ui`) and the UI SDK bridge as agent tool; voice module.
3. Orchestration: researcher, reviewer, marketing-style team with a lead, software-factory stations.
4. Domains: data analyst with safe SQL, incident response, content and CMS, commerce, browser agent.
5. Other channels: Slack, Discord, email, iMessage, GitHub, Linear, webhooks; cross-channel identity linking.
6. Presets: Company and Personal.
7. Internal Python service (FastAPI), when a module needs it.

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
- Non-negotiable rules from the analysis: identity-derived scopes; approvals on side effects; external content is data; read-only by default for investigation and data; every module ships its evals.
- eve changes quickly (eve.dev is at 1.18.0): read `node_modules/eve/docs` before writing eve code; never guess the API.
- Multi-tenancy needs verified identity: auth module (Better Auth is the template's path) and a database before the first tenant-scoped module.

> Assumed: topology is the monorepo of analysis section 4 (`apps/web`, `apps/agent`, `packages/types`, `packages/ui`,
> `capabilities/`). dev-flow's house default is a single app, and asks for a second consumer. The analysis names the
> agent's own channels (Slack, voice, email, webhooks) and a future mobile client, which I read as that second consumer.
> To be confirmed by the owner.

## Open questions

- **Data residency** (blocks `scaffolded`): are there EU data subjects, sensitive categories, sector residency obligations or a wish to avoid CLOUD Act exposure? Needs the owner's four answers.
- **Wireframes** (blocks the scaffold): the screen inventory and its approval by the owner.
- **Topology**: monorepo confirmed, or one app with the agent inside it?
- **Tracker**: Linear, Jira or GitHub for `scrum`? Not chosen yet.
- **Real first audience and 6-month success criteria**: left as TBD in PROJECT.md.
- **Auth and database defaults**: Better Auth with Neon and Drizzle is the dev-flow bundle for B2B SaaS; not confirmed.
- **UI SDK beta**: exact version to pin and whether ui-agent-lab's registry stays reachable from the build environment.
- Assumed: `stack.agent = "eve"` — because the whole project is an eve template.
- Assumed: `stack.forms = "tanstack-form"` — contract default.
- Assumed: route groups `(marketing)`, `(auth)`, `(app)` — a product with login and a dashboard; the marketing group can be dropped.
