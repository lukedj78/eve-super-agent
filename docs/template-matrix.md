# Template matrix: what each of the 23 eve templates contains

Numbers follow `docs/analysis.md`. "Seen" means read from the template's public README or docs in the `vercel/eve` repo
(`apps/templates/<folder>`), its vercel.com page, or eve.dev. No demo was signed into and no UI was rendered, so layouts are
unverified. A source-level pass over a clone of the repos (routes, components, tools) is still to do: see "Gaps" at the end.

| # | Template (repo folder) | Surfaces | Screens and UI it has (evidence) |
|---|---|---|---|
| 1 | Slack Starter (`eve-slack-agent-template`) | Slack, TUI | Slack DM and mention thread; one sample tool message (`agent/channels/slack.ts`, `tools/get_weather.ts`). No web UI. |
| 2 | Web Chat (`eve-chat-template`) | Web | New-chat home with centered composer; `/chat/[id]` with stream and pinned composer; history sidebar (paginated, new, delete, mobile drawer); sign-in modal opened by the first message; password entry (starter); `/auth/error`; message rendering (Streamdown, collapsible reasoning, grouped tool rows); connection authorization prompt (Connect or Skip); composer connections menu (Notion, Linear, Sentry); setup-blocker state; error toast; Slack route (`docs/how-the-chatbot-works.md`). |
| 3 | TanStack Agent (`eve-tanstack-start-template`) | Web | Home with header, footer, hotkeys; chat with resume and shareable link; `/login`; "set password" notice; generative UI through `render_ui` (CardRow, Metric, sortable Table, Steps, KeyValue, Alert, Accordion, Progress, Grid, Image, Link, Badge, Avatar); `ask_question` form; approval card (`CUSTOMIZATION.md`, `agent/lib/ui-catalog.ts`). |
| 4 | Voice (`eve-voice-template`) | Web | Password gate; call screen (start call, microphone permission, live transcript, 10 minute cap); tool calls beside the transcript; approval by click or by voice; on-screen only free-text and connection prompts; production sign-in (README). |
| 5 | Discord (`eve-discord-agent-template`) | Discord | Mention reply in a thread; catch-up recap; silent `no_reply`; Gateway relay daemon. No web UI. |
| 6 | Personal Agent (`personal-agent-template`, Nuxt) | Web, Slack, iMessage | Sign-up and sign-in; home with quick actions and daily summary; `/chat/[id]` with thread list; save-memory approve or skip card; connection sign-in cards; stream retry; Profile (name, timezone, phone, Slack link code); Import Memory; Memory (five categories, edit, delete); Integrations (Linear); Slack link-code flow; iMessage unlinked-number prompt (`docs/ARCHITECTURE.md`). |
| 7 | Memory Agent (`eve-memory-agent-template`) | Slack, TUI | Thread reply with recalled user and channel memory; save and remove memory as tool messages. No memory viewer. |
| 8 | Mem0 Agent (`eve-mem0-template`) | HTTP, TUI | `remember` and `recall_memories` tool messages; placeholder auth. No UI. |
| 9 | Company Brain (`slack-company-brain-template`) | Slack | Cited answers; setup-guidance replies per connector; personal and channel notes; custom-skill approval card (save, publish, roll back); scheduled-task approval card and run output; files posted to the thread; `no_reply`. |
| 10 | Vercel Drives (`eve-vercel-drives-starter`) | Slack, CLI | Thread conversation; `save_to_drive` result and `drive_busy` retry; optional approval before save. |
| 11 | Coding Agent (`eve-coding-agent-template`) | Slack, GitHub | Slack code channel with context bar (repo, branch, changed files), diff view, PR and test status; GitHub issue or PR comment trigger; dev UI session. |
| 12 | Software Factory (`eve-software-factory-template`) | GitHub, Linear, HTTP | Issue labelled `factory` with progress comments and a draft PR; mention on issues and PRs; Linear Agent Session; `POST /intake/v1/tickets` and status; TUI approval; CI auto-fix; clarification questions. |
| 13 | GitHub Maintainer (`kody-eve-template`) | Email, GitHub, Linear | Weekly digest email; reply-to-act email thread; PR summary comment; mention reply; Linear Agent Session; preferences with approval to clear. |
| 14 | Incident Response (`eve-sre-agent-template`) | Slack, webhook | Conclusion-first investigation with evidence footer; watched-channel auto-investigation; `POST /v1/investigate`; runbook create, list, delete; Connect authorization prompt; delivery-failure notice. |
| 15 | Data Analyst (`eve-data-analyst-template`) | Slack | Answer with number, period and time zone plus chart or table; collapsed SQL section; expensive-query approval card; metric and role config. |
| 16 | Agent with Python (`eve-agent-python-template`) | Web | Login; chat; shared conversation `/s/[id]`; Tasks page (TanStack Table); API docs page; task cards; delete confirmation; stats and text-analysis cards; `render_ui` card; question form; error page. |
| 17 | Content Agent (`eve-content-agent-template`) | Slack | Thread draft and revision; Notion page-creation approval; per-writer Notion authorization; style-check and reviewer output; Drafts database page. |
| 18 | Marketing Team (`marketing-team-eve-template`) | Slack | Lead conversation; four pinned starter prompts; approval buttons (Resend, Typefully, Notion); Notion draft; Typefully queue; Resend campaign; brand context document; artifacts in Blob. |
| 19 | Contentful Agent (`eve-contentful-agent-template`) | Slack | Thread with table and chart posts; publication approval card listing entries and assets (preview first); asset-upload recovery ID. |
| 20 | Sanity Copilot (`sanity-copilot-eve-template`) | Slack | Thread; approval buttons for Sanity patch, publish, schema deploy, Notion update and move, delete asset; per-user OAuth consent; reviewer verdict with cited findings. |
| 21 | Commerce Platform (`eve-commerce-platform-template`) | Web, iMessage | Sign-in by phone and OTP; Home; Context (agent name, personal info); Settings (model, theme, personal info); Deployment setup help; contact card route; iMessage shopping conversation; texted approval link with final total; price and stock alert text; browser preview image. |
| 22 | BELL Stack (`bell-stack`) | Web, iMessage | Chat page with starter, status and composer; `/s/[sessionId]`; browser capture panel (URL, status, screenshot); interaction prompt with options or free text; human handoff `/handoff/[token]` and live view; Linq iMessage channel; Link wallet authorization and spend approval. |
| 23 | eve.dev home | Web | Hero; Software Factory, Operations and Customer Support showcases with alert card, rollback approval card, replacement or refund card; Company brain, Dynamic (per-customer tab) and Own-your-intelligence sections. |

## Gaps in this pass
- Memory, Mem0, Drives, Coding Agent and Factory: the repo file listings were not readable, so only READMEs were seen.
- Nothing was rendered. Layouts of Slack cards, the call screen and the handoff page are unseen.
- The vercel.com pages did not load for most templates in the shared browser; the READMEs were read instead.
- A clone of `vercel/eve` and `vercel-labs/kody-eve-template` on the Mac (routes, components, tools, evals) would close these.
