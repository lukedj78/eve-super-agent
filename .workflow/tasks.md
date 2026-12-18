# Eve Super Agent — tasks

Source: `.workflow/PRD.md`. Each task is 2-8 hours. Model and effort follow `docs/analysis.md` section 6.

## Setup (gates before any code)
- [x] T-1. Decide data residency with the four questions in dev-flow `eu-data-sovereignty.md`; record `stack.data_residency` (Opus 5.5 high)
- [x] T-2. Confirm topology (monorepo vs one app) and the tracker (Linear, Jira, GitHub) (Haiku 5.5 low)
- [x] T-3. Extract `DESIGN.md` from the ui-agent Paper theme with `url-to-design-md`; needs `ui-agent-lab.vercel.app` reachable (Sonnet 5.5 medium)
- [ ] T-4. Screen inventory and wireframes (desktop 1440 + phone 390) with `wireframe-canvas`, approved by the owner (Sonnet 5.5 medium)
- [x] T-5. Pin the exact `@ui-sdk/*` beta version in `stack.ui_registry.ui_sdk_version` (Haiku 5.5 low)

## Scaffold
- [x] T-6. `monorepo-bootstrap`: turborepo with `apps/web`, `apps/agent`, `packages/types`, `packages/ui`, `capabilities/` (Sonnet 5.5 high) (root, `packages/types`, `packages/ui` slot and `capabilities/` done; `apps/web` and `apps/agent` are filled by design-md-to-app and eve-agent)
- [x] T-7. `registry-intake` for `@ui-agent`, install the catalogue items per screen, design lint and write guard on (Sonnet 5.5 high) (setup done: lock, hook, design lint, write guard; `@ui-agent/base` and `agent` installed; lots A and B of docs/ui-agent-install-plan.md installed after Luca's yes: 42 primitives and 16 MVP items)
- [x] T-8. next-intl with `en` and `it` from the first screen (Sonnet 5.5 medium) (routing with `[locale]` and the `(marketing)` group, root-params form for Next 16.5, `proxy.ts`, `messages/en.json` and `messages/it.json`; `(auth)` and `(app)` groups are created with their first screens)
- [x] T-9. Minimal eve agent with the web channel (`eve-agent`, layout B) (Sonnet 5.5 high) (agent scaffolded with eve 1.18.0, default tools off, fail-closed channel auth, `packages/types` re-exports eve's types; session ownership and tenant auth land with T-12 to T-14; the baseline eval was run against a mock model because the sandbox cannot reach the AI Gateway)

## US-1 Web chat
- [x] T-10. Chat screen from ui-agent Chat blocks with `useEveAgent`, streaming, approvals in the chat (Sonnet 5.5 medium) (`/[locale]/chat` in the `(app)` group: inset collapsible sidebar, greeting with suggested prompts, streamed text, reasoning and tool lines as Trace, approvals and questions as a card whose primary option is the yellow button, Send turning into Stop, error alert; en and it; `withEve` forwards /eve/v1 to apps/agent. Not yet: conversation list and URLs (T-11), greeting by name (T-12), device picker and attachments (T-25). Checked in a browser against a mock model, not yet against the real one)
- [x] T-11. Conversation list, shareable URLs, resume with session cursors (Sonnet 5.5 medium) (`/chat/[id]` replays the session with `initialSession` and `resume`, the address becomes /chat/{id} after the first message via the browser's own replaceState; the list is the chats this browser opened, kept in localStorage until sign-in and a database (T-12) can list them per person; a chat opened from a link joins the list; a chat eve does not have shows a not-found state after 8 s; a phone gets the list as a sheet. Also in this task: markdown replies with code blocks and copy, attachments in the composer and in messages (files travel inline, 3 MB in all). Luca approved marker, agent-link and file-input in registry intake and they are in the chat now: the markdown links are AgentExternalLink, the composer is a FileInput (choose, paste, or drop anywhere on the page; type, count and size checks with a message) and a Marker says the chat is catching up with a reply)

## US-2 Multi-tenancy
- [x] T-12. Auth (Better Auth) and database (Neon, Drizzle) through `module-add` (Sonnet 5.5 high) (`packages/db` Drizzle schema and migration `0000` for Better Auth, passkey, rate limit and the tenant tables organization, member, invitation; `packages/email` React Email + Tailwind templates in en and it (code, welcome, workspace invite) and the Resend sender; `packages/auth` Better Auth with passkey, six-digit email code and the organization plugin, sign-up open or by invitation (`SIGNUP_MODE`); `/api/auth`, A1 sign in, A3 sign up with workspace, A8 code, A9 passkey offer, a workspace fallback, the `(app)` layout refuses anyone without a session and a workspace, greeting by name, sign out. Vercel project and Neon database created, see `docs/infrastructure.md`. Not yet: A4 phone, A5 accept invite, A6 auth error, A7 and A10 settings, A11 as its own page (a lost passkey signs in with the code), Sign in with Vercel. The migration reaches Neon with `scripts/setup-env.sh`)
- [x] T-13. Tenant model and `defineDynamic` for model, instructions, tools, connections (Opus 5.5 high) (done by a Sonnet 5.5 thread, review the isolation parts with Opus at T-14. The agent's channel authenticates the app's own people from the Better Auth session cookie (`apps/agent/agent/lib/app-auth.ts`, same secret and database as the app, `createTenantReader` in `packages/auth`) and puts the workspace on the principal (`attributes.tenantId`, `role`); membership is read again on every request, so removing someone cuts them off at once. `tenant_settings` (migration `0001`, in `packages/db`) holds per-workspace model (allow-list), extra instruction and disabled tools; `defineDynamic` reads it once per turn for the model (`agent.ts`) and the instructions (`agent/instructions/tenant.ts`). Tools and connections: none exist yet; the helper `toolEnabled` and `requireTenantCaller` are what the first dynamic tool or connection uses (T-15, T-20). Not yet: the settings screen (A7), the proxy path from the browser to the agent checked end to end with a real model (it would spend the AI Gateway), accept-invite page A5. The agent bundle pulls the email renderer through `createAuth` (about 1 MB of react-dom), to slim later)
- [x] T-14. Cross-tenant isolation evals that fail closed (Opus 5.5 xhigh) (`docs/tenant-isolation.md`. An end-to-end eval builds the real agent and starts it in production mode with a mock model, on PGlite with the real migrations and people signed in through the app's Better Auth (`apps/agent/test/e2e`, `pnpm --filter @eve-super-agent/agent test:isolation`, Node 24, no network); Better Auth's workspace endpoints are tried from one workspace against another (`packages/auth/test/isolation.test.ts`). Three leaks found and fixed: a chat followed its author into their other workspace, and stayed readable after removal from its own (the principal's subject now carries the workspace); the browser's chat list was shared by everyone on the browser (now one per person and workspace); a removed member still got the app shell (the layout reads the membership). Not built: sharing a chat link with a teammate, which needs a server-side chat index and eve's `sessionAccess`)

## US-3 Approvals
- [ ] T-15. Approval policy for non-idempotent tools and the sentence shown to the person (Opus 5.5 high)
- [ ] T-16. `data-agent-confirm` on irreversible UI actions and an audit-trail hook (Sonnet 5.5 high)

## US-4 Memory
- [x] T-17. Person and team memory scopes from verified identity, Blob provider (Sonnet 5.5 high) (Postgres in place of Blob: the memory tables and pages of PR 44. The agent recalls the person's facts and the workspace's team facts before each turn through an eve memory slot scoped to the verified workspace and person (`apps/agent/agent/memory.ts`), fenced as data; tools `memory__remember` (only while the person lets Eve save, asking first when they chose to), `memory__forget` and `memory__suggest_team_fact` (both after the person's yes). A person's facts are neither recalled nor changed in a channel other people share. End-to-end on the real agent with a scripted mock model: `apps/agent/test/e2e/tools.e2e.ts`, isolation cases in `isolation.e2e.ts`. Channel-scoped team facts wait for the workspace channels, H7)
- [ ] T-18. Mem0 provider behind the same interface (Sonnet 5.5 medium)

## US-5 Capability manifest
- [ ] T-19. Manifest format and loader for `capabilities/<name>/`, off by default (Opus 5.5 high)
- [ ] T-20. Per-module eval harness (Sonnet 5.5 medium)

## US-6 Model providers
- [ ] T-21. Provider config: Anthropic key if present, else AI Gateway, optional OpenCode Go; resolved in `agent.ts` with `defineDynamic` (Sonnet 5.5 high)
- [ ] T-22. `.env.example` with names only, key-leak check in CI, fallback with a visible notice (Sonnet 5.5 medium)
- [ ] T-24. Sign-in pages A1, A8 to A11: passkey (WebAuthn) first, email and phone one-time codes, recovery, passkey management in settings; rate limits and last-method guard (Sonnet 5.5 high)
- [ ] T-25. Empty-state and skeleton components for every data view (boards L1, L2), taken from ui-agent items, with one shape check per skeleton (Sonnet 5.5 medium)
- [x] T-26. Design system sheet at `/showcase` (board M1): both themes, tokens, states, agent components (Sonnet 5.5 low) (the route stays `/showcase`, not `/design`; light, dark or both side by side; colour roles, type, radii, buttons, fields, state badges, banners, progress, empty L1, skeletons L2, tables, overlays, inset sidebar open and collapsed, chat and agent parts, approval card, access blocks and settings list; every component the app uses has a panel, checked by `apps/web/scripts/check-showcase.mjs` inside `lint`)
- [x] T-27. Read the licence of every template source repo and fill the licence column of `docs/template-matrix.md` (needs the clones on the Mac) (Haiku 5.5 low)
- [ ] T-23. Verify OpenCode Go's API in its official docs before wiring it (Sonnet 5.5 low)

## Module epics (after the MVP; one thread per module, each with evals)
- [ ] M-1. US-7 Channels: one channel interface, enabled per tenant. Web and email (Resend) first, then Telegram, WhatsApp, Discord, iMessage, with Slack as the reference channel; GitHub, Linear, webhook; account linking by one-time code; trigger policy (T1, T5, T6, T13, T14, T21)
- [ ] M-23. Channel parity: every module and every combination C-1 to C-12 runs on a non-Slack channel with Slack off; approvals fall back to a web link where a channel cannot render a card (US-7)
- [ ] M-2. US-8 Knowledge: cited answers, connections per member, skills and runbooks, runtime schedules, Drive snapshot and writer, `no_reply` (T9, T10, T14, T19)
- [ ] M-3. US-9 `render_ui` catalogue on ui-agent and the UI SDK bridge as eve tools (T3, T16)
- [ ] M-4. US-10 Voice module (T4)
- [ ] M-5. US-11 Coding run, factory stations, maintainer (T11, T12, T13)
- [ ] M-6. US-12 Investigation mode and safe SQL analyst (T14, T15)
- [ ] M-7. US-13 Python service (T16)
- [ ] M-8. US-14 Browser agent with handoff, isolated (T22)
- [ ] M-9. US-15 Content, marketing team, CMS connections (T17, T18, T19, T20)
- [ ] M-10. US-16 Commerce and watches (T21)
- [ ] M-11. US-17 Email digest and reply-to-act (T13, T18)
- [ ] M-12. One integration test per combination C-1 to C-10
- [x] M-13. (done on the Mac, `docs/template-matrix.md` v2) Source-level pass over the template repos (routes, components, tools, evals) to confirm this inventory (owner asked); needs a clone of `vercel/eve` and `vercel-labs/kody-eve-template`
- [ ] M-14. Fix the template defects in our versions of T6, T8, T11, T13, T18, T19, T25, T27, T28 (listed in the PRD constraints; T28 needs approvals on email, calendar and purchases) (listed in the PRD technical constraints) (register in `docs/template-defects.md`; T6 done: texts answered only from a phone proved with a code texted to the agent number, G6)
- [x] M-15. Read the five extra `vercel/eve` templates (board factory, computer use, data agent, support agent, openinstinct) if the owner wants them in scope
- [ ] M-16. Screens added by the code check: service status page (T16), agent number (T21), external login approval and saved browser identities (T22), asset library, brand context, repository memory, data roles
- [ ] M-17. US-18 Customer support: queue console, takeover hook, policy-gated tools, order webhook, ticket per case, verification before order access (T27)
- [ ] M-18. US-19 Computer use: device picker, live view with takeover, per-user isolation (T25)
- [ ] M-19. US-20 Personal assistant: Gmail, Calendar, Contacts with approvals, vault by link with a wallet, browser runs list, schedules (T28)
- [ ] M-20. Factory overview and shared board pages (T24)
- [ ] M-21. Data catalogue and read-only SQL policy for the data agent (T26)
- [ ] M-22. Sign-in splash image: OPEN. Placeholder is a neutral, configurable image slot (no photo chosen; five Unsplash candidates in docs/splash-candidates were all rejected)

## Standing rules
- R-1. Every design-system component the app uses (imported from `@eve-super-agent/ui/components/<name>` by app code, not by the showcase, the catalogue blocks or `*-NN` samples) has a panel on `/showcase` in the same pull request: a `<Demo items={["<name>"]}>` in `apps/web/components/showcase/sections/`, with its states (error, disabled, empty, loading where they exist), light and dark. The showcase shows components only: no screens, no work data. `pnpm lint` runs `apps/web/scripts/check-showcase.mjs`, which fails when a used component has no panel.
- [ ] M-24. US-22 Documents: upload, folders, versions with restore, tags, permissions per workspace and folder (Sonnet 5.5 high)
- [ ] M-25. US-22 Ingestion: parse, chunk, embed into pgvector on Neon, per-document state with retry, tenant filter on every query (Opus 5.5 high)
- [x] M-26. US-22 RAG: hybrid search filtered by reader, cited answers, "I don't know", one retrieval tool for web and every channel (Opus 5.5 high) (search in PR 42 and 46; the agent's `search_knowledge` tool numbers passages with document, version and link, fenced as data, and says it does not know when nothing comes back; in a channel other people share it reads as a member with no grants, so nothing restricted to the asker reaches the others)
- [x] M-27. US-22 LLM wiki: agent-drafted pages from documents, human edits, versions, approval to publish, stale-page flag (Sonnet 5.5 high) (pages in PR 47; the agent reads pages with `read_wiki_page` and drafts with `propose_wiki_page`, a new page or a new text, after the person's yes; only a person approves and publishes)
- [ ] M-30. Component `knowledge-graph` for ui-agent: markdown notes with [[wikilinks]], backlinks, local and full graph view, filters and search; clean props API, shadcn and UI SDK, DESIGN.md tokens, Hugeicons; own design; packaged as a ui-agent registry item with docs and a demo (Opus 5.5 high for the API, Sonnet 5.5 high for the build)
- [x] M-31. Wiki link layer: parse [[wikilinks]], store links and backlinks per tenant, agent suggests links and notes, access filter on graph and backlinks (Sonnet 5.5 high) (the agent's `suggest_wiki_links` files the model-free link suggestions as proposals)
- [ ] M-28. US-22 Isolation and retrieval evals: no document read by a member without access or across tenants; deleting removes embeddings (Opus 5.5 xhigh)
- [ ] M-29. Screens N1 to N11 for the knowledge platform, drawn by the canvas thread (Sonnet 5.5 medium)

## Negative tasks
- Do NOT copy code from the Eve templates: write our own implementation and use the templates as reference only (owner, 17 Dec). Check the licence column of `docs/template-matrix.md` before even porting an idea closely.
- Do NOT hand-write UI components the ui-agent catalogue covers.
- Do NOT let the agent merge code or spend without confirmation.
