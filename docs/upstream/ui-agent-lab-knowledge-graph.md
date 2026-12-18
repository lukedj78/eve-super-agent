# Nota per UI Agent Lab: un item `knowledge-graph` da aggiungere al registry

_18 dicembre 2026. Item pronto: `apps/web/public/r/knowledge-graph.json` di questo repo (M-30)._

## Cosa è

Il grafo di un quaderno collegato e la nota con i suoi `[[wikilink]]`, costruiti per stare da soli: dati in ingresso come
props, eventi in uscita, nessun fetch, router o store. Usa solo i token del kit e i suoi `button`, `icon`, `typography`;
le icone seguono `IconSetProvider`. Documentazione e props: `docs/registry/knowledge-graph.md`.

## Come si aggiunge

L'item è già nella forma degli item di UI Agent Lab: file in `registry/eve/ui/`, import `@/lib/cn` e
`@/components/ui/<nome>`, dipendenze come URL di `https://ui-agent-lab.vercel.app/r/<nome>.json`. Per pubblicarlo sotto
`@ui-agent`:

1. copiare `knowledge-graph.tsx` e `knowledge-graph-model.ts` in `registry/ui-agent/ui/`;
2. aggiungere a `registry.json` la voce dell'item (titolo, descrizione e `registryDependencies` come nel nostro
   `registry.json`), più l'esempio `knowledge-graph-demo` come `registry:example`;
3. `shadcn build`.

Fino ad allora si installa dal nostro indirizzo (il repo è pubblico), con lo stesso risultato.

## Verificato

In un progetto vuoto (Vite, Tailwind 4, `components.json` standard) `shadcn add` installa l'item e gli item del kit che
nomina, `tsc` passa sui file installati e la demo si disegna senza errori in chiaro e scuro con il design Paper.

Una sola cosa vista nel kit, non nell'item: `icon.tsx` legge `process.env` e senza `@types/node` `tsc` lo segnala in un
progetto che non è Next.
