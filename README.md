# eve-super-agent

Agente basato su eve (Vercel). Repository pubblico: nessuna chiave, segreto o dato personale va committato.

## Struttura (monorepo turborepo + pnpm)

- `apps/web/`: l'app Next.js (shell, UI solo shadcn su UI SDK con componenti ui-agent)
- `apps/agent/`: l'agente eve, indipendente dal web
- `packages/types/`: contratto condiviso tra web e agente (ri-esporta i tipi di eve)
- `packages/ui/`: componenti shadcn condivisi
- `packages/typescript-config/`, `packages/eslint-config/`: preset condivisi
- `capabilities/`: un modulo per cartella, tutti spenti di default, attivati da un manifest

Il flusso di sviluppo segue dev-flow: stato in `.workflow/meta.json`, task in `.workflow/tasks.md`.

## Comandi

```bash
pnpm install     # installa tutti i workspace
pnpm dev         # avvia web e agente (serve Node 24 o superiore)
pnpm typecheck   # tsc su ogni pacchetto
pnpm lint        # lint su ogni pacchetto
pnpm test        # test su ogni pacchetto
pnpm build       # build di produzione, senza chiavi né database
```

Dopo il build, i test nel browser (accesso, chat, accessibilità di ogni schermata nei due temi, desktop e telefono):

```bash
pnpm --filter @eve-super-agent/web exec playwright install chromium   # solo la prima volta
pnpm --filter @eve-super-agent/web e2e
```

Gli stessi controlli, più l'isolamento tra aree di lavoro (`pnpm --filter @eve-super-agent/agent test:isolation`),
girano su ogni PR con GitHub Actions (`.github/workflows/ci.yml`) e devono essere verdi per mergiare. Una schermata nuova
si aggiunge a `apps/web/e2e/screens.e2e.ts`.

Le chiavi dei provider dei modelli si impostano solo con variabili d'ambiente (mai nel repo).
