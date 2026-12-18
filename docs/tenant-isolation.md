# Tenant isolation (T-14)

A tenant is a workspace (a Better Auth organization). What keeps one workspace's data from another, where it is
enforced, and the tests that fail when it breaks.

## The rules and where they live

| Rule | Enforced in |
|---|---|
| The tenant comes from the verified session only: the session cookie, its active workspace, and a `member` row read again on every request. Never from a prompt, a tool argument or the client. | `packages/auth/src/tenant-caller.ts` (`getTenantCaller`, `tenantOf`), used by the agent (`apps/agent/agent/lib/app-auth.ts`) and the web app (`apps/web/lib/session.ts`, `(app)/layout.tsx`) |
| A chat belongs to the person **in the workspace** where it began. eve gives a session to the identity that created it (authenticator, issuer, type, id, subject), not to its attributes, so the subject is `workspace:<org>:user:<user>`. | `appSession()` in `apps/agent/agent/lib/app-auth.ts` |
| Workspace settings (model, instruction, disabled tools) are read by the verified tenant id, once per turn. | `apps/agent/agent/lib/tenant-settings.ts`, `packages/db/src/tenant-settings.ts` |
| The chat list in the browser is one list per person and workspace. | `apps/web/lib/chat-history.ts` (`setChatScope`), set by `ChatHistoryScope` in the `(app)` layout |
| The task list (E1, and the agent's tools of T16 later) is read and written only through `packages/db/src/tasks.ts`, whose every query is narrowed to the verified tenant; a task can only be assigned to a member of the same workspace, so no other workspace's name can show. | `packages/db/src/tasks.ts`, used by `apps/web/lib/tasks/` and the tasks API (`apps/web/app/api/tasks`, `apps/web/lib/api/tasks.ts`), which also refuses a write whose Origin is another site or whose body is not JSON |
| The knowledge platform (US-22: folders, documents, versions, passages with their embeddings, the wiki, its links, sources and proposals) is read and written only through `packages/db/src/knowledge/`. Every query is narrowed to the verified tenant and then to what the reader may open, in SQL (`knowledge/access.ts`): owners and admins open everything in their workspace; anyone else opens what is visible to the workspace, or restricted with a grant to them, and a document in a restricted folder needs the folder too. Vector and keyword search filter inside the query, before the limit; backlinks, mentions, links, sources and graph edges are dropped when either end is not readable; grants name only members of the same workspace; the agent only proposes wiki changes and a person decides. pgvector is in the same database, so there is no second store to keep in step. | `packages/db/src/knowledge/`, used by `apps/web/lib/knowledge/` |
| Memory (F1-F3, and the agent's recall later) is read and written only through `packages/db/src/memory.ts`, whose every query is narrowed to the verified tenant: a person's facts to that person in that workspace, team facts to the workspace. Only owners and admins change team memory, checked again in each server action; what the agent hears waits as a suggestion until one of them keeps it. | `packages/db/src/memory.ts`, used by `apps/web/lib/memory/` |
| Skills (F4, and the agent that follows them later) are read and written only through `packages/db/src/skills.ts`: every query is narrowed to the verified tenant, versions carry the workspace too, and only owners and admins write, checked again in each server action. | `packages/db/src/skills.ts`, used by `apps/web/lib/skills/` |
| Schedules (F5, and the runner that does them later) are read and written only through `packages/db/src/schedules.ts`: every query is narrowed to the verified tenant and to the person who made the schedule, runs carry the workspace too, and the runner records a run only for a schedule in its own workspace. | `packages/db/src/schedules.ts`, used by `apps/web/lib/schedules/` |
| The brand context (F8, and the agent that reads it and proposes changes later) is read and written only through `packages/db/src/brand.ts`: every query is narrowed to the verified tenant, versions are never rewritten, the agent's change waits as a proposal, and only owners and admins write, checked again in each server action. | `packages/db/src/brand.ts`, used by `apps/web/lib/brand/` |
| Ongoing work (F11, written later by the agent as it works) is read and written only through `packages/db/src/workstreams.ts`: every query is narrowed to the verified tenant and to the person whose chats it spans. | `packages/db/src/workstreams.ts`, used by `apps/web/lib/workstreams/` |
| Library files (F7) are listed, read and deleted only through `packages/db/src/library.ts`: every query is narrowed to the verified tenant, a personal file also to its person, and the bytes are read only by joining the file's workspace; `/api/library/{id}` serves them only to a person who can see the file, never inline for formats that can run code, with `nosniff` and a sandbox policy. | `packages/db/src/library.ts`, `apps/web/app/api/library/[id]/route.ts` |
| Modules (H2), the approval policy (H4) and the audit trail (H5) are read and written only through `packages/db/src/modules.ts`, `packages/db/src/approvals.ts` and `packages/db/src/audit.ts` with the verified tenant: an event is listed, read and undone only in its workspace, once; only owners and admins switch modules, change approval rules, read the trail and undo, and a member's role is put back through Better Auth, which checks the permission again. A sign-in is recorded in every workspace of the person who signed in. | `packages/db/src/modules.ts`, `packages/db/src/approvals.ts`, `packages/db/src/audit.ts`, `apps/web/lib/admin/actions.ts` |
| Workspace endpoints (switch, read, members, invitations, update, delete) check membership and role. | Better Auth's organization plugin, pinned at 1.7.30; checked by the tests below |

## Leaks found and fixed by T-14

1. **A chat followed its author into another workspace.** The agent's principal was the user id alone, so a person in
   two workspaces could open a chat begun in Alpha while working in Beta, and run Beta's turns on Alpha's history.
   Worse, someone removed from Alpha kept reading Alpha's chats as long as they had any other workspace. Fixed by the
   workspace in the principal's subject.
2. **The browser's chat list was shared by everyone on the browser.** Its titles are the start of the first message, so
   a second person, or the same person in another workspace, saw them. Now keyed by person and workspace; the old
   shared list is dropped.
3. **A removed member still got the app shell.** The layout checked that the session named a workspace, not that the
   person still belonged to it. It now reads the membership, as the agent does, and sends them to the workspace page.

## Behaviour to know

- A chat link opened by a teammate of the same workspace shows "not found": a chat is its author's. Sharing inside a
  workspace needs a server-side chat index (session id, workspace, author) and eve's `sessionAccess`; it is not built.
- Better Auth answers a refused workspace switch by clearing the session's active workspace. The person lands on the
  workspace page instead of in Beta: it fails closed.
- `GET /api/workspace-slug` and Better Auth's slug check say whether a workspace address is taken, without signing in.
  Decided in T-12: the address is public anyway.
- Vercel OIDC callers (the CLI, the deployment itself) have no tenant: they get the product defaults, and a tool that
  needs a tenant (`requireTenantCaller`) refuses them.

## Tests

| Where | What | Run |
|---|---|---|
| `apps/agent/test/e2e/isolation.e2e.ts` | The real agent built and started in production mode (`localDev()` admits nobody), a mock model that repeats what reached it, Postgres in-process (PGlite) with the real migrations, people signed in through the app's Better Auth. Two workspaces and a person in both: no cookie, forged or re-signed cookie, no workspace, sign-out, agent info, another workspace's chat on every session route (stream, send, prewarm, cancel, compact, clear, end), the workspace switch, removal with a second workspace to fall back on, each workspace's instruction reaching only its own model. | `pnpm --filter @eve-super-agent/agent test:isolation` (Node 24; no network, no model, about 20 s) |
| `packages/auth/test/isolation.test.ts` | Better Auth's workspace endpoints from Alpha against Beta: switch, read by id or slug, members, invitations, update, delete, invite, remove, change role, cancel, accept or reject someone else's invitation; inside a workspace, a member cannot invite, rename, delete or promote themselves. A refusal must name membership or permission, so a malformed request cannot pass for one. | `pnpm --filter @eve-super-agent/auth test` |
| `apps/web/e2e/tasks-api.e2e.ts` | The tasks API with real sessions: signed out refused; every documented example answered; a write from another site or not in JSON refused; a member of another workspace gets 404 on read, change and delete. | `pnpm --filter @eve-super-agent/web e2e` |
| `packages/auth/test/tasks.test.ts` | The task list from two workspaces and a person in both: another workspace's task is not listed, found, changed or deleted by its id; no assignee from outside the workspace; the list follows the session's active workspace; tasks go with their workspace. | `pnpm --filter @eve-super-agent/auth test` |
| `packages/auth/test/knowledge.test.ts` | The knowledge platform from two workspaces and inside one: another workspace's document, folder, passage, page, proposal or graph node is not listed, opened, searched, indexed, changed or deleted by its id; a restricted document or folder stays out of a member's lists, search (keyword and vector) and pages until granted; grants only to members, and only by owners and admins; passages carry their document and version, a new version replaces them, deleting a document removes its passages and embeddings; "nothing found" is empty; a hidden page leaks nothing through backlinks, mentions, links or the graph; the agent's proposals change nothing until a person approves; a changed source makes a page stale. Embeddings by the free local embedder. | `pnpm --filter @eve-super-agent/auth test` |
| `packages/auth/test/memory.test.ts` | Memory from two workspaces and a person in both: another person's or workspace's fact is not listed, found, changed or deleted by its id; the list and the settings follow the active workspace; the agent's facts wait as suggestions; recall keeps to the person, the workspace and the channel. | `pnpm --filter @eve-super-agent/auth test` |
| `packages/auth/test/skills.test.ts` | Skills from two workspaces: another workspace's skill is not listed, found, edited, reviewed, rolled back or deleted by its id; a person of another workspace cannot write; versions are kept, the agent's wait as proposals. | `pnpm --filter @eve-super-agent/auth test` |
| `packages/auth/test/schedules.test.ts` | Schedules from two workspaces and two people: another person in the same workspace, the same person in another workspace and another workspace's owner do not list, find, change, pause or delete a schedule by its id, nor answer its run; a run is not recorded across workspaces; the next run in the person's zone, across a clock change. | `pnpm --filter @eve-super-agent/auth test` |
| `packages/auth/test/brand.test.ts` | The brand context of one workspace is not read, written or restored from another; a person outside the workspace cannot write it; the agent's proposal counts only once a person of that workspace approves it. | `pnpm --filter @eve-super-agent/auth test` |
| `packages/auth/test/workstreams.test.ts` | A piece of ongoing work is not listed, updated or forgotten by another person of the same workspace, by the same person in another workspace, or by another workspace's owner; a person outside the workspace cannot have one written there. | `pnpm --filter @eve-super-agent/auth test` |
| `packages/auth/test/library.test.ts` | A workspace file is listed and read only in its workspace and a personal one only by its person, whatever the id; a member deletes only their own, an owner the workspace's but not a member's personal file; nobody outside the workspace adds one. | `pnpm --filter @eve-super-agent/auth test` |
| `packages/auth/test/audit.test.ts` | Optional modules start off and each workspace's switches stay apart; the approval policy starts from careful defaults, refuses unknown rules and stays in its workspace; a sign-in shows in every workspace of the person; an event is listed and undone only in its workspace, only once, and never when it cannot be undone. | `pnpm --filter @eve-super-agent/auth test` |
| `apps/web/e2e/memory.e2e.ts` | The memory, skills, schedules, library and brand pages with real sessions: a member of the same workspace sees none of the owner's own facts, schedules or personal files, sees workspace files without Delete, and reads the brand context, team memory and skills without add, edit or delete, reads the modules and the approval policy without controls and cannot open the audit trail; another workspace sees none of them. | `pnpm --filter @eve-super-agent/web e2e` |
| `apps/agent/test/tenant.test.ts` | The principal's subject per workspace; the tenant from route auth only; settings by tenant. | `pnpm --filter @eve-super-agent/agent test` |

A new tool, connection, memory scope or data table that holds tenant data adds its case to the end-to-end eval: the
other workspace's request, refused.
