# Standard di qualità dell'interfaccia

Da leggere prima di disegnare, scrivere o rivedere una schermata. Nasce dal confronto (17 dicembre 2026) con tre app precedenti dello stesso autore, Fluently, PyLab e Kairos, costruite con lo stesso kit ui-agent, lo stesso stack e dev-flow. Gli esempi con link vengono da PyLab, che è pubblica; delle altre due, private, si descrive solo il metodo.

Colori, misure e aspetto dei componenti restano in [DESIGN.md](../DESIGN.md), l'uso delle primitive in [AGENTS.md](../AGENTS.md). Qui c'è ciò che serve per dire finita una schermata.

## Perché la qualità è calata

Il kit non è la causa: `Empty` è identico a quello di PyLab, `Sidebar` è quasi uguale a quella di Kairos. Cambia il lavoro attorno al kit.

| | Fluently | PyLab | Kairos | Qui |
|---|---|---|---|---|
| DESIGN.md, righe | 289 | 370 | 477 | 90 |
| Descrive layout e componenti uno per uno | sì | sì | sì | solo accesso |
| Schermate nell'inventario | 40 | 34 | 42 | 98, approvate con un solo sì |
| PNG di tavole dedicati a uno stato (vuoto, caricamento, errore) | 101 | 30 | 0 | 0 |
| `loading.tsx` | 30 | 19 | 43 | 0 |
| `error.tsx`, `not-found.tsx`, `global-error.tsx` | 9 | 9 | 5 | 0 |
| Test nel browser (Playwright) | sì | sì, con axe in chiaro e scuro | no, giri manuali scritti | no |
| CI su ogni PR di codice | sì | sì | sì | no |

1. **Tavole deboli, approvate in blocco.** 196 PNG generati da uno script e approvati insieme. La tavola B1 ha già i difetti che poi si vedono nell'app: voci della sidebar senza icone e non in colonna con le etichette, suggerimenti senza padding, una nota di lavoro («Also: loading shows…») al posto dello stato disegnato.
2. **DESIGN.md dice i colori, non le schermate.** Mancano shell, sidebar, stati vuoti, skeleton, testata di pagina, menu utente, icone. Dove la regola manca, ogni thread ha usato i default del kit.
3. **Stati rimandati.** Vuoti e skeleton erano un'attività a parte (T-25) invece che parte di ogni schermata. T-10 e T-11 sono state chiuse senza.
4. **«Finito» voleva dire typecheck e lint verdi.** Nessuna CI, nessun test nel browser. Le PR della chat dichiaravano prove nel browser ma non mostravano schermate; la prima con prima e dopo è quella delle pagine di accesso.
5. **UI affidata a un modello medio.** T-4, T-10, T-11 e T-25 erano assegnate a effort medio. La UI va al modello più forte, ad alto effort.

Le tre app non hanno un CLAUDE.md o AGENTS.md più ricco del nostro: il loro AGENTS.md contiene solo le note di Next.js. La differenza la fanno un DESIGN.md completo, gli stati disegnati e i controlli eseguiti. Nessuna delle tre ha test automatici di confronto tra immagini: il confronto visivo è sempre stato fatto a mano.

## Difetti misurati

App aperta in locale su `main` (0fb3a25) con un utente di prova, 1440x900 e 390x844, chiaro e scuro.

![Chat, desktop](screens/standards/before-chat-desktop-light.png)

| Difetto | Misura | Dove |
|---|---|---|
| Testi della sidebar non in colonna | marchio e utente a x=52, voci a x=48: icona da 20px nelle righe `lg`, da 16px nelle altre | `components/app/app-sidebar.tsx` |
| Voce attiva invisibile in chiaro | fondo `#f4f4f5` su una sidebar `#f5f5f5` | token `selected` |
| Pannello tagliato in basso | pagina alta 918px in una finestra di 900: `h-svh` dentro un inset con 8px di margine | `(app)/chat/layout.tsx` |
| Icone Lucide invece di Hugeicons | manca `IconSetProvider set="hugeicons"`, il kit usa Lucide di default | `app/[locale]/layout.tsx` |
| Menu utente assente | la riga con il nome è un pulsante che non fa nulla, «Sign out» è una voce sciolta | `components/app/app-sidebar.tsx` |
| Stati vuoti spogli | tre `Empty`, nessuno con `EmptyMedia`; due affiancati nella stessa vista; suggerimenti a capo 2+1 | `components/chat/chat-list.tsx`, `chat-screen.tsx` |
| Bordi troppo pesanti | ogni `outline` ha il bordo in `foreground`, quindi tutto pesa quanto l'azione principale | `packages/ui/src/components/button.tsx` |
| Telefono con due icone di menu vicine | una apre la sidebar, l'altra le chat | `components/chat/chat-screen.tsx` |
| 404 di Next.js, in inglese e senza marchio | nessun `not-found.tsx` | `app/` |
| Testo da sviluppatore | «check that the agent is running» mostrato a chi usa l'app | `messages/*.json` |

## Lo standard

### Shell e sidebar

- **Una sola colonna di icone e una sola di testi**, dal marchio al menu utente, aperta e compressa. Si verifica misurando `getBoundingClientRect().left`, non a occhio.
- La voce attiva si distingue in entrambi i temi. In Kairos ha il fondo della carta e un segno da 3px nel colore del marchio.
- In fondo un solo pulsante con avatar, nome ed email che apre un `DropdownMenu`: profilo, tema, lingua, cambio area di lavoro, esci.
- Barra superiore comune a tutte le pagine: pulsante della sidebar, percorso, azioni della pagina. Su telefono un solo pulsante di menu e bersagli da almeno 44px.
- La pagina non supera la finestra: `scrollHeight` uguale a `innerHeight` dove scorre solo un pannello interno.

### Stati vuoti

- Quattro parti: `EmptyMedia variant="icon"`, titolo che dice cosa succede, una frase che dice cosa fare, un'azione. Esempio: [ripasso di PyLab](https://github.com/lukedj78/pylab/blob/main/apps/web/app/%5Blocale%5D/app/(shell)/review/page.tsx), che distingue «mai usato» da «finito per oggi» e propone il passo successivo.
- Un solo stato vuoto per vista. Una colonna laterale vuota si riduce a una riga o non si mostra.
- Il primo accesso è una schermata progettata, con la sua tavola ([esempio](https://github.com/lukedj78/pylab/blob/main/docs/wireframes/png/C1-empty-desktop.png)).

### Caricamento

- Ogni rotta che legge dati ha un `loading.tsx` con la forma della pagina vera, blocco per blocco, dentro la shell che resta ferma. Esempio: [Oggi di PyLab](https://github.com/lukedj78/pylab/blob/main/apps/web/app/%5Blocale%5D/app/(shell)/loading.tsx).
- Lo skeleton compare dopo 300 ms ([`Delayed`](https://github.com/lukedj78/pylab/blob/main/apps/web/components/app/delayed.tsx)) e il contenitore ha `aria-busy`.
- Si confronta con la pagina caricata: Kairos ha riscritto gli skeleton generici dopo averli messi accanto a 38 pagine reali.

### Errori e pagine di sistema

- `not-found`, `error` per gruppo di rotte e `global-error`, tradotte e con il tema. Esempio: [pagina di errore di PyLab](https://github.com/lukedj78/pylab/blob/main/apps/web/components/system/server-error-page.tsx).
- Il messaggio dice cosa è successo e cosa può fare la persona, senza termini tecnici.

### Accesso

- Parti condivise da tutte le pagine dell'area (titolo, carta, avviso, colonna) invece di una copia per pagina: [`auth-parts.tsx`](https://github.com/lukedj78/pylab/blob/main/apps/web/components/pylab/auth/auth-parts.tsx).
- Errore sotto il campo, `pending` sul pulsante premuto. Le misure sono in DESIGN.md, «Pagine di accesso».

### Icone

- Solo Hugeicons, dal componente `Icon`, con `IconSetProvider set="hugeicons"` nel layout radice e in `global-error`.

### Tavole

- Una tavola per ogni stato dichiarato nell'inventario (L, E, Er, S), desktop e telefono. Una nota dentro la tavola non vale come stato.
- Approvazione area per area, sulle schermate che si stanno per costruire.
- Una tavola con difetti si corregge prima del codice: copiarla fedelmente li porta nell'app.

## Quando una schermata è finita

Ogni riga ha la sua prova nella PR.

1. La sezione di DESIGN.md che la descrive esiste ed è stata seguita.
2. Vuoto, caricamento ed errore sono costruiti insieme allo stato pieno.
3. Schermate dell'app vera, con una persona entrata: 1440 e 390, chiaro e scuro, in `docs/screens/<area>/`, per ogni stato. Se la schermata esisteva già, anche il prima.
4. Ogni schermata è stata aperta e confrontata con la tavola; le differenze sono corrette o elencate con il motivo.
5. Allineamenti e altezza della pagina sono misurati nel browser.
6. Testi lunghi, italiano e inglese provati; tastiera e focus provati.
7. Typecheck, lint e test verdi.

Per entrare senza account né costi: `pnpm --filter @eve-super-agent/db db:dev-server`, poi l'app con `DATABASE_URL` verso quel database e senza `RESEND_API_KEY`. Il codice di accesso esce nel log del server.

## Piano di recupero

In ordine; ogni passo è una PR.

1. **Fondamenta**: `IconSetProvider`, voce attiva, colonna della sidebar, altezza del pannello, bordo di `outline`.
2. **DESIGN.md**: sezioni shell e sidebar, testata, stati vuoti, skeleton, pagine di sistema, menu utente, icone.
3. **Tavole dell'MVP**: ridisegnare shell e chat (B1, B2, B3) con tutti gli stati. Le altre si rivedono quando tocca a loro.
4. **Shell e chat**: menu utente, barra superiore, stati vuoti, skeleton, telefono.
5. **Pagine di sistema**: 404, errore, errore globale.
6. **CI e test nel browser**: lint, typecheck e test su ogni PR; Playwright con database in memoria e axe nei due temi. Modelli: [ci.yml](https://github.com/lukedj78/pylab/blob/main/.github/workflows/ci.yml), [playwright.config.ts](https://github.com/lukedj78/pylab/blob/main/apps/web/playwright.config.ts), [a11y.e2e.ts](https://github.com/lukedj78/pylab/blob/main/apps/web/e2e/a11y.e2e.ts).
7. **Poi** le schermate nuove. T-25 si scioglie: gli stati fanno parte di ogni schermata.

Il passo 6 non dipende dagli altri e può partire subito.
