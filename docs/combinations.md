# Combinations: where each one is tested (M-12)

The PRD lists sixteen combinations that must work (C-1 to C-16), each on a channel that is not Slack. This page says
which integration test proves each one, and what is still missing where a combination needs a module that is not
built yet. The tests run the real agent (channels, auth, memory, tools) with a scripted model, so nothing is spent.
Texts stand in for Telegram, iMessage and WhatsApp: they are the non-Slack chat channel the agent has.

| # | Combination | Status | Test |
|---|---|---|---|
| C-1 | Web chat with voice | Tested: a call's turns are the person's own web chat, so what is remembered on a call is recalled in the chat and the other way round, for that person only; approvals are answered by word or tap | `combinations.e2e.ts` C-1, `apps/web/e2e/screens.e2e.ts` «the voice call page» |
| C-2 | One memory for web and texts | Tested | `combinations.e2e.ts` C-2 and C-9 |
| C-3 | Drive snapshot and cited answers | Tested: drive by text, Eve writes only its copy, one save at a time; citations by text in C-13 | `combinations.e2e.ts` C-3, C-13 |
| C-4 | Incident, coding run, factory PR | Tested: by text Eve concludes the investigation, starts the coding task from it after a yes on the web (its cause and evidence go with the task; one still running, or another workspace's, starts nothing), checks the fix in the sandbox and opens a draft factory pull request from its own branch after a yes; a merge or a push to main is refused before it runs and no call reaches a merge endpoint. The alert that starts an investigation is H9 | `combinations.e2e.ts` C-4; `webhooks.e2e.ts` (H9), `code.e2e.ts` (E4) |
| C-5 | Answers as catalogue cards | Tested | `combinations.e2e.ts` C-5 |
| C-6 | Marketing team, CMS and email, approvals on every send | Tested: a marketing lead routes to five specialists (product, content, social, SEO, email), which read the brand and hand drafts on by id; the lead writes nothing and each specialist has only its tools; the email specialist's send and the content writer's CMS publication each wait for the person's yes on the web, which no one else can give; a no sends or publishes nothing; the send lands in the audit trail and the draft records the version published | `combinations.e2e.ts` C-6 by text and web; `context.e2e.ts` (F8) |
| C-7 | Commerce watches, browser handoff, spend approval | Tested: a watch set by text, its alert texted once from the person's agent number to their proved phone; the handoff and the purchase checked against the approved total on the web | `combinations.e2e.ts` C-7, `browser.e2e.ts` (D1, D2, E13) |
| C-8 | Tasks page and render_ui on the same data | Tested | `combinations.e2e.ts` C-8 |
| C-9 | One memory behind one interface, every channel | Tested | `combinations.e2e.ts` C-2 and C-9 |
| C-10 | Per-workspace tools on every channel | Tested | `combinations.e2e.ts` C-10 |
| C-11 | Support with memory, approvals and a handoff to a person | Tested: rules in code, email proof, handoff and takeover; the customer remembered from an earlier conversation, only once both emails are proved | `channels.e2e.ts` Customer chat (I9, T27, C-11) |
| C-12 | Browser with vault and handoff | Tested on the web: the saved login fills the form after a yes and the password never reaches the conversation | `browser.e2e.ts` (D1, D2, E13) |
| C-13 | Citations in every channel, filtered by who asks | Tested | `combinations.e2e.ts` C-13 |
| C-14 | Support answers from the knowledge base and cites it | Tested: answers only from the help articles chosen on K3 and names them; nothing found, or none chosen, goes to a person | `channels.e2e.ts` Customer chat (C-14) |
| C-15 | Marketing draws on wiki pages, publishing needs approval | Tested | `combinations.e2e.ts` C-15 and C-16 |
| C-16 | Incident reads runbooks from the wiki | Tested | `combinations.e2e.ts` C-15 and C-16 |

Paths are under `apps/agent/test/e2e/` unless they say otherwise. C-1 runs the call's real turn (`apps/web/lib/voice/turn.ts`, the code the voice route uses) against the agent; only hearing the voice is left to the browser test.
