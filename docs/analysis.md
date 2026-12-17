# Super template eve: analisi dei 23 template e proposta

_Analisi del 17 dicembre 2026. Fonti: eve.dev (v1.18.0), le 23 pagine dei template su vercel.com, il repo dev-flow (skill eve-agent, eve-registry-porting, contratto `.workflow/`) e ui-agent-lab._

## 1. La filosofia di eve, in sei idee

1. **L'agente è una cartella di file.** `instructions.md` da solo è già un agente. Poi si aggiungono `agent.ts` (modello), `tools/` (il nome del file è il nome del tool), `skills/` (playbook Markdown caricati solo quando servono), `channels/`, `connections/`, `subagents/`, `schedules/`, `hooks/`, `memory/`, `extensions/`, `sandbox/`. Niente registrazione: il percorso decide il ruolo.
2. **Qualsiasi file può diventare dinamico.** Con `defineDynamic(ctx => …)` istruzioni, modello, tool, subagenti e connessioni si risolvono per sessione: un deploy serve tutti i clienti, ognuno con piano, dati e permessi suoi (multi-tenant nativo).
3. **Durabilità prima di tutto.** Ogni turno è un workflow con checkpoint: sopravvive a crash, attese di giorni, approvazioni umane. Conseguenza: ogni tool con effetti collaterali deve essere idempotente o dietro approvazione.
4. **Canali come primitiva.** Lo stesso agente parla su web, Slack, Discord, Teams, iMessage, WhatsApp, email, GitHub, Linear, voce. Cambia il canale, non l'agente.
5. **"Own your…"**: harness (defaults disattivabili), UI (Next, Nuxt, SvelteKit, TanStack nello stesso deploy), dati (self-host con storage, sandbox e routing modelli propri).
6. **Determinismo dove serve.** Loop agentico, workflow deterministico o un mix nello stesso run; modelli intercambiabili con una riga, fallback del provider, modelli diversi per compiti diversi.

## 2. Analisi template per template

Per ognuno: il contesto e cosa ne prendiamo per il super template.

### Starter e superfici di conversazione

| # | Template | Contesto | Cosa prendiamo |
|---|---|---|---|
| 1 | **Slack Starter** | Il minimo: agent.ts, instructions.md, un canale Slack, un tool (meteo finto) e una skill. | Lo scheletro "diffabile": la versione più piccola del super template, da cui ogni modulo si aggiunge come file. Test locale con la TUI di eve. |
| 2 | **Web Chat** | Chat Next.js con `useEveAgent`, storico nel browser, ripresa dopo refresh, approvazioni in UI. Modalità password poi Better Auth + Neon + Upstash. | Il **guscio web**: sidebar delle conversazioni, ripresa con cursori di sessione, rendering streaming (Streamdown), percorso "starter → produzione" a due modalità di accesso. Rate limit su Redis. |
| 3 | **TanStack Agent** | Chat TanStack Start con `render_ui` + json-render: card, tabelle ordinabili, form di follow-up, URL condivisibili. | **Generative UI a catalogo chiuso**: l'agente sceglie da un catalogo di componenti validati. Da mappare sui componenti ui-agent. Conversazioni con URL. |
| 4 | **Voice Agent** | Voce nel browser (GPT-Live-1 via AI Gateway), trascrizione live, tool visibili, approvazioni a voce. | **Modulo voce**: il modello vocale parla, eve esegue. Client secret monouso dal server, tetto di durata chiamata. Si sposa con i 6 componenti Voce di ui-agent (Orb, Waveform, Conversation Bar). |
| 5 | **Discord Community** | Recap di canali/thread, risposte, web search, tool "no-reply". | Lo **strumento del silenzio** (`no_reply`: l'agente sa quando non parlare), la skill di catch-up, relay Gateway come Vercel Daemon. |
| 6 | **Personal Agent** (Nuxt) | Assistente personale: web chat persistente, identità Slack collegata, iMessage via Photon, memoria per utente, GitHub/Linear, daily summary. | **Identità unificata tra canali** (account linking web ↔ Slack ↔ telefono), memoria richiamata prima di ogni turno, Drive per utente opzionale. Prendiamo il lato agente, non lo shell Nuxt. |

### Memoria e conoscenza

| # | Template | Contesto | Cosa prendiamo |
|---|---|---|---|
| 7 | **Memory Agent** | Memoria utente e di canale separate, su Blob privato, recall automatico. | **Due scope di memoria** (persona e canale/team) con precedenza della persona; scope derivato dall'identità verificata, mai dal testo. |
| 8 | **Mem0 Agent** | Tool `remember` / `recall_memories` su Mem0, scope dal `principalId`. | **Provider di memoria intercambiabile** (Blob di default, Mem0 come alternativa) dietro la stessa interfaccia. |
| 9 | **Company Brain** | Assistente Slack aziendale: risposte citate da Notion/Linear/PagerDuty/GitHub, note personali e di canale, task programmati dagli utenti. | **Risposte con evidenza e citazioni**, skill `company-context`, **schedule creati a runtime dall'utente** che girano con i suoi permessi, thread seguiti senza menzione. |
| 10 | **Vercel Drives** | File di team: snapshot in sola lettura per sessione, tool separato di scrittura con lock. | **Pattern snapshot + writer unico** (`drive_busy`), sandbox senza rete quando serve. Base per il "file workspace" del super template. |

### Sviluppo software

| # | Template | Contesto | Cosa prendiamo |
|---|---|---|---|
| 11 | **Coding Agent** | Da Slack/GitHub: investiga bug, modifica codice in Sandbox, apre PR. Worker read-only per indagini parallele. | **Estensione code** (patch, ricerca), checkout per conversazione, policy su chi può attivare l'agente (owner/member/collaborator). |
| 12 | **Software Factory** | Foreman orchestra 4 stazioni (classifier → analyst → implementer → reviewer) fino a una PR in bozza. Reviewer di un altro vendor, 2 cicli di revisione, riparazione CI. | **Pipeline a stazioni** con sandbox e modello per stazione, reviewer cieco al ragionamento, merge mai in mano all'agente, eval su routing/sicurezza/prompt-injection. È il modulo che più incarna la tua regola modello/effort per task. |
| 13 | **GitHub Maintainer** (Kody) | Agente senza UI: digest email settimanale, azioni via risposta email, riassunti PR, Linear. | **Topologia agent-only** (layout C di dev-flow), **email come canale** (Resend + Chat SDK), schedule settimanale, preferenze persistenti. |
| 14 | **Incident Response** (sre) | Indagini su Datadog/GitHub/Vercel, ipotesi verificate, evidenze con link, sola lettura. Webhook autenticato, canali osservati, runbook salvati. | **Modalità investigazione**: evidenze per turno, conclusione prima, read-only di default. **Webhook d'ingresso** (`POST /v1/investigate`) e **runbook globali/personali** salvati dalla chat. |

### Dati e backend

| # | Template | Contesto | Cosa prendiamo |
|---|---|---|---|
| 15 | **Data Analyst** | Domande in Slack su Postgres, grafici, SQL visibile, ruoli e approvazione delle query costose. | **SQL sicuro**: ruolo read-only, transazione con timeout, stima del costo e approvazione sopra soglia, file di definizione metriche che batte la memoria. |
| 16 | **Agent with Python** | Next.js + eve + FastAPI in un progetto, task condivisi tra UI e agente, card di analisi. | **Servizio Python interno** (senza route pubblica, via service binding), stessi endpoint per persone e agente. Corrisponde a `monorepo-add-python-service` di dev-flow. |

### Contenuti e marketing

| # | Template | Contesto | Cosa prendiamo |
|---|---|---|---|
| 17 | **Content Agent** | Bozze da fonti Notion con skill di stile per formato, check deterministico + reviewer, approvazione prima di creare la pagina. | **Stile della casa come skill**, `check_style` (regole deterministiche + giudizio del modello), researcher e reviewer a contesto fresco. Esportabile come subagente remoto. |
| 18 | **Marketing Team** | Un lead in Slack + 5 specialisti (product, content, social, SEO, email), Notion/Typefully/Resend. | **Team multi-agente a profondità 1**: il lead instrada, non scrive; `description` come contratto di routing; documento di brand condiviso; artefatti passati per id (Blob); subagenti remoti via OIDC. |
| 19 | **Contentful Agent** | CMS da Slack: copia sincronizzata su Drive interrogabile in DuckDB SQL, bozze, approvazione alla pubblicazione. | **Indice locale interrogabile** di una sorgente esterna con sync programmato, rilettura live prima di scrivere. |
| 20 | **Sanity Copilot** | GROQ, bozze, schema, release, Notion; approvazioni per patch/publish/deploy schema. | **Connessioni con identità dell'utente** e liste di tool soggetti ad approvazione per connessione. Skill di toolkit esterni importate. |

### Commercio e azioni nel mondo reale

| # | Template | Contesto | Cosa prendiamo |
|---|---|---|---|
| 21 | **Commerce Platform** | Multi-tenant su iMessage: account verificati per telefono, acquisti Agentcard con approvazione, alert prezzo/restock. | **Multi-tenancy vera** (un deploy, tanti utenti, una linea condivisa), webhook firmati che tornano alla conversazione giusta, **watch** programmati che non agiscono mai da soli, sandbox vs produzione separati. |
| 22 | **BELL Stack** | Browserbase + eve + Link by Stripe + Linq: browser, messaggi, acquisti per un operatore fidato. | **Browser agent con handoff umano** (Live View), contesti browser salvati, doppia approvazione per spese. Va isolato prima di renderlo multi-utente. |
| 23 | **eve.dev (home)** | Showcase: Software Factory, Operations, Customer Support. | Lo schema mentale del super template: **company (opera), product (dentro il prodotto), personal**. |

## 3. Mappa delle capacità

Le capacità che compaiono nei template, raggruppate. Ognuna diventa un modulo attivabile del super template.

| Area | Capacità | Template di riferimento |
|---|---|---|
| Superfici | Web chat, generative UI, voce, Slack, Discord, email, iMessage/SMS, GitHub, Linear, webhook | 1, 2, 3, 4, 5, 13, 14, 21 |
| Identità | Password starter, Better Auth, account linking cross-canale, identità verificata per telefono | 2, 6, 21 |
| Memoria | Utente, canale/team, provider intercambiabile, preferenze, runbook | 7, 8, 9, 14 |
| Conoscenza | Risposte citate, contesto aziendale, Drive snapshot, indici SQL di sorgenti esterne | 9, 10, 19 |
| Esecuzione | Sandbox, estensione code, browser, servizio Python | 11, 16, 22 |
| Orchestrazione | Subagenti, team con lead, pipeline a stazioni, subagenti remoti | 12, 17, 18 |
| Tempo | Schedule statici, schedule creati a runtime, watch, digest | 9, 13, 21 |
| Governance | Approvazioni per tool e per connessione, read-only di default, SQL protetto, policy su chi attiva l'agente | 11, 14, 15, 20 |
| Qualità | Eval, reviewer indipendente, check di stile deterministici | 12, 17 |

## 4. Architettura proposta del super template

### Principio
Un solo progetto, **tutti i moduli presenti ma spenti di default**, accesi da un manifest. Ogni modulo è un pacchetto di file eve (tool, skill, connessioni, subagenti) più, se serve, blocchi UI. È la stessa idea del "capability package" che dev-flow già descrive.

### Struttura (layout B di dev-flow: monorepo, perché i consumatori sono più di uno)

```
eve-super-template/
├─ .workflow/meta.json            # contratto dev-flow
├─ apps/
│  ├─ web/                        # Next.js + ui-agent: chat, voce, generative UI, settings, admin
│  ├─ agent/                      # eve
│  │  ├─ agent/
│  │  │  ├─ agent.ts              # modello dinamico per piano/task
│  │  │  ├─ instructions.md
│  │  │  ├─ instructions/         # istruzioni dinamiche per tenant (SLA, tono)
│  │  │  ├─ channels/             # web, slack, discord, email, imessage, github, linear, webhook
│  │  │  ├─ connections/          # notion, linear, github, sentry, datadog, stripe… (MCP/OpenAPI)
│  │  │  ├─ tools/                # render_ui, no_reply, remember/recall, save_to_drive…
│  │  │  ├─ skills/               # company-context, catch-up, metric-definitions, house-style…
│  │  │  ├─ subagents/            # researcher, reviewer, analyst, stations/*, specialists/*
│  │  │  ├─ memory/               # user, team, provider blob|mem0
│  │  │  ├─ schedules/            # digest, sync, watches
│  │  │  ├─ hooks/                # audit trail idempotente
│  │  │  └─ extensions/           # code, git, browser
│  │  └─ evals/
│  └─ py/                         # FastAPI interno (opzionale)
├─ packages/
│  ├─ types/                      # contratto eve condiviso web ↔ agent (↔ mobile)
│  └─ ui/                         # registry ui-agent installato
└─ capabilities/                  # moduli attivabili: un manifest per modulo
```

### Tre "profili" sopra lo stesso codice
- **Company** (Slack-first): Company Brain + Incident + Data Analyst + Marketing/Content.
- **Product** (dentro un'app, multi-tenant): Web Chat + TanStack generative UI + Voice + Commerce.
- **Personal**: Personal Agent + Memory + BELL (un operatore fidato, regole di approvazione diverse).

La distinzione personal/product è la lezione più importante del catalogo (dev-flow lo dice già): un'azione senza approvazione può andare bene per un agente personale ed è vietata in un prodotto multi-tenant.

### Regole non negoziabili (dai template e da dev-flow)
1. Lo scope di memoria e permessi viene dall'identità verificata, mai da un id scritto nel messaggio.
2. Ogni effetto collaterale non idempotente è dietro `approval` (invio email, pubblicazione, spesa, delete, merge).
3. L'agente non fa mai merge e non spende mai senza conferma sul totale finale.
4. Contenuti esterni trattati come dati: recintati, mai istruzioni.
5. Read-only di default per indagini e dati; scrittura solo con tool separati.
6. Ogni modulo nasce con le sue eval.

## 5. Come si agganciano dev-flow e ui-agent

**dev-flow** è già pronto a fare da metodo di costruzione:
- `eve-agent` copre scaffold e aggiunta di ogni capacità, con le tre topologie (A embedded, B monorepo, C agent-only) e la regola "mai indovinare l'API: leggi `node_modules/eve/docs`".
- `eve-registry-porting` copre l'adozione di pezzi dai registry di terzi in modo tenant-safe.
- Il contratto `.workflow/meta.json` dà riprendibilità e tracciabilità tra thread e agenti.
- Le golden rule valgono anche qui: codice in inglese, i18n EN+IT dal primo giorno, UI solo da primitive della libreria scelta.
- **Da aggiornare**: `eve-templates.md` è stato rilevato su eve 1.4.0 (24 nov), mentre eve.dev è a 1.18.0, e lascia "non coperti" 11 template (Coding Agent, Web Chat, BELL, Discord, Slack Starter, Voice, Drives, TanStack, Contentful, Content Agent, Python). Questa analisi può chiudere quel buco.

**ui-agent** è la libreria UI giusta per un prodotto guidato da un agente (è proprio il caso che dev-flow indica per scegliere `ui: "ui-sdk"`):
- 107 componenti con API shadcn, 151 blocchi, tra cui **23 blocchi Agenti, 8 componenti Chat, 6 Voce**: coprono chat, approvazioni, voce.
- **Provenienza delle modifiche** (agente, utente, app) con "annulla solo le modifiche dell'agente": è il complemento UI dell'audit trail eve.
- **`data-agent-confirm`**: approvazione lato UI per azioni irreversibili, coerente con le `approval` di eve.
- **Temi via DESIGN.md** e installazione via registry shadcn (`/r/agent.json` porta approvazioni, cronologia, WebMCP).
- Il catalogo di `render_ui` (pattern TanStack/Python) va costruito **sui componenti ui-agent**, così la generative UI resta dentro il design system.

**Cosa aggiunge UI SDK (docs ufficiali ui-sdk.dev e vercel.com/docs/mcp/webmcp).** ui-agent ha le API di shadcn ma sotto gira `@ui-sdk/core` + `@ui-sdk/react` (in beta, versioni esatte, mai range). Il punto chiave per il super template è il **bridge agente**: `createAgent()` da `@ui-sdk/react/agent` espone tre tool, `snapshot` (stato dei componenti), `query` (trova componenti e opzioni) e `act` (chiama azioni come `setValue`, `press`). Le definizioni stanno in `agentTools` da `@ui-sdk/core/agent` e si possono dare a un modello server-side o registrare nel browser via WebMCP. Ogni cambio arriva con `source: "agent"`, la callback `allow` approva o rifiuta, e i passi marcati `confirm` chiedono una persona.

Quindi l'agente eve del super template ha **due modi di toccare la UI**:
1. **Generare** UI: `render_ui` con un catalogo chiuso di componenti ui-agent (pattern TanStack/Python).
2. **Usare** la UI che l'utente ha davanti: tool eve che inoltrano `snapshot`/`query`/`act` alla pagina aperta, con `allow` e `data-agent-confirm` come gate lato client e autorizzazione sempre ripetuta sul server per ciò che viene salvato.

Regole che ne seguono: ogni link che l'agente deve seguire è un `Button` (un `<a>` semplice non è visibile al bridge); ogni componente ha un nome accessibile univoco; il testo letto dalla pagina è dato, non istruzione; i controlli sensibili si nascondono o si oscurano con i permessi di UI SDK.

### Regola UI vincolante (decisa dal proprietario, 17 dicembre)
Tutta la UI viene da **shadcn su UI SDK, usando i componenti e i blocchi già fatti di ui-agent**. Niente componenti scritti a mano.
- Registry: `https://ui-agent-lab.vercel.app/r/{name}.json` (formato shadcn, verificato: `registry.json` con `utils`, lo stile `base` col design Paper, i temi `theme-*`, i componenti e i blocchi).
- Installazione solo con la CLI: `npx shadcn@latest add https://ui-agent-lab.vercel.app/r/<item>.json`; `agent.json` porta approvazioni, cronologia e WebMCP.
- Nel contratto dev-flow: `stack.ui = "ui-sdk"`, `stack.ui_registry = { namespace: "@ui-agent", url: "https://ui-agent-lab.vercel.app/r/{name}.json", ui_sdk_version: <esatta> }`, con `registry-intake` che si fida di quel namespace.
- **Prima il catalogo**: per ogni schermata si cercano in `registry.json` i componenti e i blocchi che la coprono (Chat, Agenti, Voce, Cruscotto, Impostazioni, Accesso…), si approvano in blocco e si installano. Un pezzo che il catalogo non copre si dichiara in una riga prima di costruirlo (è l'errore registrato da dev-flow su Agentic Factory).
- Lint `design/no-handmade-ui` e guard di scrittura attivi dallo scaffold.
- Anche il catalogo di `render_ui` usa solo componenti ui-agent.

## 6. Modelli ed effort

Due piani distinti, come dice la tua regola.

**Dentro il prodotto** (scelta di prodotto, basata sui costi): `agent.ts` dinamico per piano del tenant e per task. Esempi presi dai template: reviewer su vendor diverso dall'implementer (Factory), modello più grande per enterprise (eve.dev), modelli piccoli per classificazione e routing, modello vocale dedicato.

**Per chi costruisce** (la tua tabella):

| Fase di costruzione | Modello | Effort |
|---|---|---|
| Architettura, contratto dei moduli, identità/approvazioni/sandbox | Opus 5.5 | high |
| Scaffold monorepo + web chat + canale web | Sonnet 5.5 | medium |
| Integrazioni esterne (Slack, Neon, Resend, Stripe/Agentcard, Browserbase) | Sonnet 5.5 | high |
| Singoli tool, skill, blocchi UI da catalogo | Sonnet 5.5 | low |
| Eval di sicurezza, audit, review delle approvazioni | Opus 5.5 | xhigh |
| Aggiornare roadmap, doc di stato, chiudere issue | Haiku 5.5 | low |

## 7. Roadmap: il flusso dev-flow (vincolante)

Lo sviluppo segue **dev-flow come struttura dati**: `.workflow/meta.json` è l'unica fonte di verità (fase, stack, history, artefatti), ogni skill legge e scrive lì, e ogni thread riprende da lì. Le fasi sono quelle del contratto e i gate di `update_meta.py set-phase` restano attivi.

| Fase (`phase`) | Skill dev-flow | Cosa produce qui | Modello / effort |
|---|---|---|---|
| `empty` → `idea_captured` | `dev-flow` | `.workflow/`, `PROJECT.md` da questa analisi | Haiku 5.5 low |
| `prd_drafted` | `prd-from-idea` | PRD: profilo product multi-tenant, moduli, user story `US-N` | Opus 5.5 high |
| `tasks_split` | `prd-to-tasks` (+ `scrum`) | `tasks.md` e issue per modulo/fase | Sonnet 5.5 medium |
| `design_extracted` | `url-to-design-md` sul tema ui-agent (Paper) | `DESIGN.md` coerente coi token del registry | Sonnet 5.5 medium |
| gate wireframe | `wireframe-canvas` | tutte le schermate (1440 + 390) approvate da te, costruite coi blocchi ui-agent | Sonnet 5.5 medium |
| `monorepo_initialized` | `monorepo-bootstrap` | turborepo `apps/web`, `apps/agent`, `packages/types`, `packages/ui`; decisione `data_residency` | Sonnet 5.5 high |
| `scaffolded` | `registry-intake` + `design-md-to-app` (ui-sdk registry) + `eve-agent` (layout B) | ui-agent installato via shadcn, lint e guard attivi, agente eve minimo con canale web | Sonnet 5.5 high |
| `page_generated` | `screenshot-to-page` | chat, voce, impostazioni, admin dai blocchi ui-agent | Sonnet 5.5 low/medium |
| `module_added` (iterativo) | `eve-agent` (capacità), `module-add` (auth, db, email, pagamenti), `monorepo-add-python-service`, `eve-registry-porting` | i moduli delle sezioni 3–4, uno alla volta, ognuno con le sue eval; `spec-review` su ogni diff | Sonnet 5.5 medium/high; identità, approvazioni e sandbox Opus 5.5 high |
| `feature_complete` | `compliance-audit`, `app-security`, `vercel-doctor`, `shadscan`, `launch-audit`, `app-verification` | gate pre-deploy | Opus 5.5 xhigh |
| `deployed` | `vercel-deploy` + `eve deploy` | produzione | Sonnet 5.5 medium |

Ordine dei moduli dentro `module_added`: memoria e identità → conoscenza e connessioni → generative UI e voce → orchestrazione (researcher, reviewer, team, stazioni) → domini (dati, incident, contenuti/CMS, commerce, browser) → preset company/personal.

Ogni fase va in un thread dedicato, con modello ed effort presi da questa tabella.

## 8. Decisioni prese (17 dicembre)
- Profilo di riferimento: **product multi-tenant**. Company e personal saranno preset più permissivi.
- Shell web: **Next.js**.
- UI: **ui-agent su UI SDK** (`ui: "ui-sdk"` con `ui_registry` nel contratto dev-flow).
- Metodo di sviluppo: **dev-flow** come struttura dati e flusso (sezione 7).
- Repo: `eve-super-agent`, privato (lo crea il proprietario, poi va aggiunto al progetto).
