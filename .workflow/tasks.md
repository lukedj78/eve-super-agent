# Eve Super Agent — tasks

Source: `.workflow/PRD.md`. Each task is 2-8 hours. Model and effort follow `docs/analysis.md` section 6.

## Setup (gates before any code)
- [ ] T-1. Decide data residency with the four questions in dev-flow `eu-data-sovereignty.md`; record `stack.data_residency` (Opus 5.5 high)
- [ ] T-2. Confirm topology (monorepo vs one app) and the tracker (Linear, Jira, GitHub) (Haiku 5.5 low)
- [ ] T-3. Extract `DESIGN.md` from the ui-agent Paper theme with `url-to-design-md`; needs `ui-agent-lab.vercel.app` reachable (Sonnet 5.5 medium)
- [ ] T-4. Screen inventory and wireframes (desktop 1440 + phone 390) with `wireframe-canvas`, approved by the owner (Sonnet 5.5 medium)
- [ ] T-5. Pin the exact `@ui-sdk/*` beta version in `stack.ui_registry.ui_sdk_version` (Haiku 5.5 low)

## Scaffold
- [ ] T-6. `monorepo-bootstrap`: turborepo with `apps/web`, `apps/agent`, `packages/types`, `packages/ui`, `capabilities/` (Sonnet 5.5 high)
- [ ] T-7. `registry-intake` for `@ui-agent`, install the catalogue items per screen, design lint and write guard on (Sonnet 5.5 high)
- [ ] T-8. next-intl with `en` and `it` from the first screen (Sonnet 5.5 medium)
- [ ] T-9. Minimal eve agent with the web channel (`eve-agent`, layout B) (Sonnet 5.5 high)

## US-1 Web chat
- [ ] T-10. Chat screen from ui-agent Chat blocks with `useEveAgent`, streaming, approvals in the chat (Sonnet 5.5 medium)
- [ ] T-11. Conversation list, shareable URLs, resume with session cursors (Sonnet 5.5 medium)

## US-2 Multi-tenancy
- [ ] T-12. Auth (Better Auth) and database (Neon, Drizzle) through `module-add` (Sonnet 5.5 high)
- [ ] T-13. Tenant model and `defineDynamic` for model, instructions, tools, connections (Opus 5.5 high)
- [ ] T-14. Cross-tenant isolation evals that fail closed (Opus 5.5 xhigh)

## US-3 Approvals
- [ ] T-15. Approval policy for non-idempotent tools and the sentence shown to the person (Opus 5.5 high)
- [ ] T-16. `data-agent-confirm` on irreversible UI actions and an audit-trail hook (Sonnet 5.5 high)

## US-4 Memory
- [ ] T-17. Person and team memory scopes from verified identity, Blob provider (Sonnet 5.5 high)
- [ ] T-18. Mem0 provider behind the same interface (Sonnet 5.5 medium)

## US-5 Capability manifest
- [ ] T-19. Manifest format and loader for `capabilities/<name>/`, off by default (Opus 5.5 high)
- [ ] T-20. Per-module eval harness (Sonnet 5.5 medium)

## US-6 Model providers
- [ ] T-21. Provider config: Anthropic key if present, else AI Gateway, optional OpenCode Go; resolved in `agent.ts` with `defineDynamic` (Sonnet 5.5 high)
- [ ] T-22. `.env.example` with names only, key-leak check in CI, fallback with a visible notice (Sonnet 5.5 medium)
- [ ] T-23. Verify OpenCode Go's API in its official docs before wiring it (Sonnet 5.5 low)

## Negative tasks
- Do NOT hand-write UI components the ui-agent catalogue covers.
- Do NOT let the agent merge code or spend without confirmation.
