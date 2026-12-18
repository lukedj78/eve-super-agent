# Infrastructure

Where the product's third-party services are, how they were made, and what is still open (skill `project-infra-setup`).
Names and ids only: never a value. The repository is public.

| Service | What | Region | Variables | Status |
|---|---|---|---|---|
| GitHub | `lukedj78/eve-super-agent`, public | — | — | exists |
| Vercel | project `eve-super-agent` (id `prj_hNC18juAl0bcwPLtzu9cAOeo4zXB`) in the personal team `luca-di-gerlandos-projects` (Hobby), root directory `apps/web`, framework Next.js, Node 24 | functions `fra1` (read back from the project API) | — | created; **Git not connected yet** |
| Neon | Postgres through the Vercel integration, resource `eve-super-agent-db`, its own project (not shared with the other apps) | `fra1` (aws-eu-central-1 in Neon); the integration's metadata says `region=fra1`, check `PGHOST` after a pull | `DATABASE_URL` (pooled), `DATABASE_URL_UNPOOLED` (direct, migrations only) and Neon's `PG*` / `POSTGRES_*` | created and connected to the project (Production, Preview, Development) |
| Resend | transactional email (sign-in codes, welcome, workspace invitations) | EU (`eu-west-1`) for the sending domain | `RESEND_API_KEY`, `EMAIL_FROM` | **not created for this project yet** (see below) |
| Better Auth | library, no account | — | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `SIGNUP_MODE`, `ADMIN_EMAILS` | wired in `packages/auth`; the secret is set by `scripts/setup-env.sh` |

Variable names with their meaning are in [`.env.example`](../.env.example).

## What was done, in order

1. `vercel project add eve-super-agent --scope luca-di-gerlandos-projects`, then `vercel link --yes`.
2. Project settings through the project API: root directory `apps/web`, framework `nextjs`, Node `24.x`, function region
   `fra1`; read back from `GET /v9/projects/<id>` (`vercel project inspect` keeps showing `iad1`). Git is **not** connected:
   no deployment starts on push. Connect it when the app is ready to be published
   (`vercel git connect`), then assign the domain.
3. `vercel integration add neon --name eve-super-agent-db -m region=fra1 -m auth=false`: Neon Auth off (Better Auth is
   the auth), region in Frankfurt. A database region cannot be changed afterwards.
4. The integration did not add third-party agent skills to the repository (checked: no `.agents/`, no `skills-lock.json`).
5. Sub-processors written to `.workflow/meta.json#compliance.sub_processors` and rendered to
   [`compliance/subprocessors.md`](compliance/subprocessors.md): Neon, Vercel, Resend.

## What the person running it still does

`bash scripts/setup-env.sh` from the repository root, in the person's own terminal (it needs the secrets, which never go
through chat):

- generates `BETTER_AUTH_SECRET` and sets it on Vercel (sensitive, all three environments);
- sets `EMAIL_FROM` (default: Resend's test sender, which delivers only to the Resend account's own address);
- asks, with no echo, for a Resend key and sets `RESEND_API_KEY`, or skips it (codes are then printed to the server
  console, outside production);
- pulls the variables into `apps/web/.env.local` (git-ignored) and checks that `PGHOST` is in `eu-central-1`;
- applies the migrations to Neon (`pnpm --filter @eve-super-agent/db db:migrate`), then prints `db:status`.

Development with no account at all: `pnpm --filter @eve-super-agent/db db:dev-server` starts a throwaway Postgres
(PGlite, the real migrations applied) on port 5433; put
`DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres` in `apps/web/.env.local`.

## Models: where Eve's answers come from

The agent tries the deployment's providers in order and answers through the first one that works
(`apps/agent/agent/lib/models.ts`, T-21):

| Order | Provider | Needs | Notes |
|---|---|---|---|
| 1 | Anthropic | `ANTHROPIC_API_KEY` | Model ids written as the Gateway does (`anthropic/claude-sonnet-5.5`) are sent as Anthropic's own (`claude-sonnet-5-5`). |
| 2 | Vercel AI Gateway | on Vercel, the project's OIDC token (no key); elsewhere `AI_GATEWAY_API_KEY` | Bills through the Vercel team. |
| 3 | OpenCode Go | `OPENCODE_API_KEY` | OpenAI-compatible API at `https://opencode.ai/inference/go/v1` (checked in OpenCode's docs, December 2026); model `OPENCODE_GO_MODEL` (default `kimi-k3`), context `OPENCODE_GO_CONTEXT_TOKENS`. It is a flat monthly plan meant for coding agents: read its terms before sending a product's traffic through it. |

`EVE_MODEL_PROVIDERS` (for example `gateway,anthropic`) changes the order or leaves a provider out. A provider without
what it needs is skipped. A key is checked with the provider's free list-of-models call, never a model call, at most
every ten minutes; only a 401 or 403 counts as refused, and a refused key is skipped too. The result (provider names
and reasons, never a key) is kept in `model_provider_status`, and the Model providers page (H3) shows a notice when a
key was refused and Eve moved on, or when no provider can answer (T-22). A workspace that saved its own Anthropic key
on H3 and sent the chat to it runs on that key.

The keys are set by the person running the app: `bash scripts/setup-env.sh` asks for each, hidden, and sends it to
Vercel on stdin. `.env.example` lists the names only, and CI runs `node scripts/check-secrets.mjs`, which fails when a
tracked file holds anything shaped like a key (or `.env.example` holds a value).

## Memory: Mem0, off by default

Memory lives in the database (`memory` tables), which the Memory pages (F1 to F3) read and change. With
`EVE_MEMORY_PROVIDER=mem0` and `MEM0_API_KEY`, the agent also keeps each person's own facts in Mem0
(`apps/agent/agent/lib/mem0.ts`, T-18) and recalls the ones the turn is about first; team facts never leave the
database, and nothing about a person is sent from a channel other people read. The database stays the record: a fact
forgotten or changed on the page leaves Mem0 at the next sync (at most ten minutes, at once when Eve forgets it), and
recall only shows facts the database still holds. If Mem0 fails, recall falls back to newest first and saving still
works. Turning it on makes Mem0 a sub-processor of personal data (see [`compliance/subprocessors.md`](compliance/subprocessors.md))
and goes against the EU-only default (T-1) unless Mem0 offers an EU region (`MEM0_BASE_URL`): the owner's call.

## Channels: switching one on

A channel's code is in the agent (`apps/agent/agent/channels/`) and is tested against a stand-in for the service
(`apps/agent/test/e2e/channels.e2e.ts`). It answers nobody until the person running Eve creates the service's app and
puts its keys on the server; nothing is created or paid for here.

- **Slack** (I1, I2, I8): one Slack app for every workspace. In its settings, OAuth redirect
  `https://<app>/api/channels/slack/callback`; Request URL `https://<agent>/eve/v1/slack` under Event Subscriptions
  (`app_mention`, `message.channels`, `message.groups`, `message.im`, `message.mpim`, `agent_session_stopped`),
  Interactivity and each slash command; code channels on. Keys: `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET` on the web
  app, `SLACK_SIGNING_SECRET` on the agent. An admin then adds it from H7, which keeps the workspace's bot token
  sealed and the Slack team id the agent finds the workspace by.
- **GitHub** (I5, I10): one GitHub App. Webhook URL `https://<agent>/eve/v1/github` with `issue_comment`,
  `pull_request_review_comment` and `pull_request`; setup URL `https://<app>/api/channels/github/callback`. Keys:
  `GITHUB_APP_SLUG`, `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` on both, `GITHUB_WEBHOOK_SECRET` on the agent.
- **Linear** (I6): one Linear OAuth app with `actor=app` and the `app:assignable`, `app:mentionable` scopes, Agent
  Session events on, webhook URL `https://<agent>/eve/v1/linear`. Keys: `LINEAR_CLIENT_ID` and `LINEAR_CLIENT_SECRET`
  on the web app, `LINEAR_AGENT_ACCESS_TOKEN` and `LINEAR_WEBHOOK_SECRET` on the agent. eve's channel acts with one
  token, so one Linear organization per deployment for now.
- **Discord** (I7): one Discord application with a bot. Interactions Endpoint URL `https://<agent>/eve/v1/discord`;
  register the `/ask` command (a string option `message`) and `/catchup` (an integer option `hours`); the bot needs Read
  Message History in the channels it catches up on. Keys: `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`,
  `DISCORD_PUBLIC_KEY` on the agent. An admin adds the bot from H7, which keeps the server's id.
- **Text messages** (I4): the Twilio numbers in the deployment's pool (G6), each with Messaging webhook
  `https://<agent>/eve/v1/twilio/messages`. Keys: `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` on the agent. A person is
  answered only from the phone saved in their agent context (G3), and approvals open on the web.
- **Email** (I3): Eve's own address (`EVE_AGENT_EMAIL`) on a domain where Resend receives mail, with a webhook for
  `email.received` to `https://<agent>/eve/v1/email`. Keys on the agent: `EVE_AGENT_EMAIL`, `EMAIL_FROM`,
  `RESEND_API_KEY` (sending and reading received mail), `RESEND_WEBHOOK_SECRET`. The Monday email goes out at 08:00
  Rome time to every member; a reply acts only from the member's own address and with DMARC passing.

## Resend: limits and slots

Checked on 17 December 2026 against Resend's own pages (`resend.com/pricing.md` and the account quotas page).

| | Free (what the account is assumed to be on) | Pro |
|---|---|---|
| Price | $0 | $20/month for 50,000 emails |
| Emails | **100 per day and 3,000 per month**, sent and received, each `To`/`Cc`/`Bcc` recipient counted | no daily limit |
| Verified domains | **3** | 10 (an add-on gives 100 more for $20/month) |
| Data retention | 30 days | — |

The quota belongs to the **account**, not to the app: every app that sends through the same account shares the 100
emails per day. A sign-in code is one email, so a day with a few dozen sign-ins across the apps is already close to
the cap. Over the cap Resend answers `429` (`daily_quota_exceeded`) and does not queue: the code is simply not sent.

The three other apps on the account (PyLab, Fluently, Kairos) send from Resend's test address
(`onboarding@resend.dev`), so they have not verified a sending domain: they use **no domain slot** today. Whether the
account has other domains, how many keys exist and the plan itself cannot be read with their keys, which are
send-only (`restricted_api_key` on `GET /domains`): look at `resend.com/domains`, `resend.com/api-keys` and
`resend.com/settings/usage`. Nothing was created on Resend for this project.

What this project needs from Resend, when the person decides to create it (free): a **separate API key** (sending
access) named for the project, and, to send to anyone but the account owner, **one verified domain in the EU
region** (`eu-west-1`). One more domain slot of the three. The product sends sign-in codes, so a verified domain is a
requirement before real users, not an option.

## Known risks (the person's call, not decided here)

- **Vercel Hobby** is limited to non-commercial personal use. Fine while the product is Luca's own prototype; revisit
  before it is sold or used by a company.
- **Open sign-up** (`SIGNUP_MODE` unset): anyone can ask for a code, each one an email against the shared 100 per day.
  The per-address and per-IP rate limit (stored in the database) slows abuse, but `SIGNUP_MODE=invite` is the safe setting
  before the URL is public.
- Neon's free plan has a small storage cap per project (1 GB when last checked, 3 October 2026: verify) and scales to zero;
  plenty for accounts and workspaces, to watch once conversations and memory are stored.
- The agent's own route auth (`apps/agent/agent/channels/eve.ts`) is still closed except for local development: the
  Better Auth session becomes an `AuthFn` with the workspace on the principal in T-13, before any deployment is shared.
