---
name: eve-super-agent
description: Tema chiaro "Ramp" su bianco puro e tema scuro "Mercury", scelti da Luca su styles.refero.design, mappati sulle variabili CSS dell'item `base` di ui-agent (shadcn + UI SDK). Il giallo evidenziatore e' riservato all'azione principale; gli stati hanno colori propri.
source: https://styles.refero.design (Ramp, Mercury) applicati al registry https://ui-agent-lab.vercel.app/r/base.json (snapshot in docs/ui-agent-registry/)
colors:
  light:
    page: "#ffffff"
    background: "#ffffff"
    card: "#ffffff"
    popover: "#ffffff"
    foreground: "#0c0a08"
    muted-foreground: "#6d6c6b"
    border: "#d3d3d3"
    border-muted: "#e5e7eb"
    ring: "#0c0a08"
    brand: "#e4f222"
    brand-foreground: "#0c0a08"
    primary: "#e4f222"
    primary-foreground: "#0c0a08"
    selected: "#f4f4f5"
    selected-foreground: "#0c0a08"
    destructive: "#c8000a"
    success: "#116a33"
    warning: "#87520a"
    info: "#1d5fb8"
    violet: "#6a3fc0"
  dark:
    page: "#171721"
    background: "#171721"
    card: "#1e1e2a"
    popover: "#272735"
    foreground: "#ededf3"
    muted-foreground: "#c3c3cc"
    border: "#70707d"
    border-muted: "#35354a"
    ring: "#8f9cff"
    brand: "#e4f222"
    brand-foreground: "#0c0a08"
    primary: "#e4f222"
    primary-foreground: "#0c0a08"
    selected: "#272735"
    selected-foreground: "#ededf3"
    destructive: "#ff7375"
    success: "#5fd08a"
    warning: "#fbbf24"
    info: "#8f9cff"
    violet: "#b197fc"
  chart: ["#0c0a08", "#2563eb", "#0f766e", "#b45309", "#7c3aed"]
typography:
  font-sans: "'Inter Variable', 'Geist Variable', ui-sans-serif, system-ui, sans-serif"
  font-mono: "'Geist Mono Variable', ui-monospace, monospace"
  sizes: { caption: 12px, body: 14px, subheading: 18px, heading-sm: 24px, heading: 28px, heading-lg: 40px, display: "clamp(36px, 6vw, 64px)" }
  weights: { regular: 400, control: 500, label: 500, heading: 400 }
  letter-spacing: { label-uppercase: 0.05em, display: -0.02em }
rounded: { check: 4px, sm: 6px, input: 6px, pill: 6px, surface: 12px }
spacing: { base: 4px, page-max-width: 1280px, page-gutter: 24px }
motion: { duration: 160ms, ease: "cubic-bezier(0.2, 0, 0, 1)", ease-out: "cubic-bezier(0.22, 1, 0.36, 1)" }
---

# DESIGN.md — eve-super-agent

Stile scelto da Luca: **Ramp** su bianco puro per il tema chiaro, **Mercury** per il tema scuro (da styles.refero.design). Si implementa solo cambiando le variabili CSS del `base` di **ui-agent**: componenti shadcn con UI SDK dal registry (`https://ui-agent-lab.vercel.app/r/<item>.json`, item `base` e `agent`), nessun componente custom se ne esiste uno equivalente.

## Regole di stile
- **Sfondo chiaro sempre bianco puro** (`#ffffff`). Vietati crema, avorio, pergamena e grigi caldi come fondo (vincolo di Luca).
- **Il giallo `#e4f222` e' solo per l'azione principale in entrambi i temi** (un bottone primario per vista: Approva, Invia, Crea). Mai per avvisi, badge o stati.
- **Barre di avanzamento e misure** (`Progress`, `Meter`): riempimento `foreground` su binario neutro, i colori di stato solo con il loro `tone`. Mai giallo.
- **Stati con colori propri**: ok `success`, attesa `warning`, errore `destructive`, info `info`. Niente giallo per "in attesa".
- Superfici piatte con bordo sottile (1px `border-muted`) al posto delle ombre; carte 12px, controlli 6px.
- Tipografia a un solo peso per i titoli (400), 500 per controlli ed etichette; gerarchia data da dimensione e spaziatura; titoli grandi con interlinea stretta; etichette piccole maiuscole con letter-spacing 0.05em.
- Tema scuro Mercury: tela `#171721`, carte `#1e1e2a`, testo `#ededf3`; l'azione principale resta il giallo neon `#e4f222` con testo `#0c0a08` (scelta di Luca), come nel tema chiaro.
- **Bottoni**: un solo primario giallo per vista; gli altri `outline` con il filo `border` (non `foreground`), che si rovescia al passaggio, o `ghost`. Alti 36px (32px `sm`, 48px `lg` nelle pagine di accesso).
- Focus ring 2px con offset 2px; densita' con `data-density='compact'`; movimento 160ms, ridotto da `--motion-speed`.

## Mappa sulle variabili ui-agent
`--page/--background/--card/--popover/--foreground/--muted-foreground/--border/--border-muted/--ring/--brand/--primary/--selected/--destructive/--success/--warning/--info/--violet` e i loro `-foreground`/`-soft` come da `docs/ui-agent-registry/base.json`. Le varianti `-soft` si ricavano con 12% di opacita' del colore di stato.

## Contrasto
Testo `#0c0a08` su `#e4f222` e su bianco supera 15:1; `#6d6c6b` su bianco ~5:1 (AA). Nel tema scuro `#c3c3cc` su `#171721` ~9:1 e `#0c0a08` su giallo `#e4f222` ~17:1. Il `destructive` scuro è `#ff7375`, non il `#ff6467` della base: quel rosso, sulla sua tinta del 12% sopra un `popover` (`#272735`), si ferma a 4,33:1, e un `Alert inset` di errore in un `Dialog` non passava AA; `#ff7375` ci arriva a 4,6:1 (5,2:1 sulle carte).

## Componenti agente
L'item `agent` fornisce bridge, conferma azioni (confirm-store/confirm) e dipende da alert, alert-dialog, button e `@ui-sdk/react`. La conferma di azioni sensibili usa il bottone primario (giallo in entrambi i temi).

## Icone
- **Solo Hugeicons**, sempre dal componente `Icon` per nome del kit (`<Icon name="message-square" />`), mai importate da una libreria e mai emoji o glifi di testo (☰, ▸, ✓). `IconSetProvider set="hugeicons" stroke={1.5}` avvolge l'app nel layout radice e in `global-error`.
- Tratto 1.5. Misure: 16px nelle righe (sidebar, menu, bottoni), 20px nella barra superiore del telefono, 22px nel riquadro di uno stato vuoto. Colore `muted-foreground`, `foreground` sulla voce attiva.
- Un'icona accompagna un'etichetta; un bottone di sola icona ha `aria-label` e un bersaglio di almeno 32px (44px sul telefono).
- Le tavole usano gli stessi glifi: `docs/wireframes/src/icons.json` è esportato da `icon-names.ts` con `export_icons.mts`.

## Shell dell'app
- **Sidebar** `variant="inset" collapsible="icon"`: binario tinto (`foreground` al 4% sul fondo), la pagina è una carta inset con margine 8px, bordo `halo`, raggio 12px. La shell è alta esattamente quanto la finestra (`SidebarProvider` `h-svh`): scorre solo un pannello interno, mai la pagina (`scrollHeight` uguale a `innerHeight`).
- **Una colonna di icone e una di testi**, dal marchio al menu utente, aperta e compressa: icone a 24px dal bordo della finestra, testi a 48px, etichette dei gruppi a 24px. Le righe `lg` sono più alte, non più larghe: icona sempre 16px. L'avatar del menu utente (24px) sporge di 4px per lato, così il suo centro sta sulla colonna delle icone e il nome sulla colonna dei testi. Si misura con `getBoundingClientRect().left`.
- **Marchio**: icona `sparkles` e "Eve" a 16px, peso 500; compressa resta l'icona.
- **Etichette dei gruppi**: 12px, maiuscole, spaziatura 0.05em, `muted-foreground`.
- **Voce**: alta 32px, testo 14px. **Voce attiva**: una pillola grigia sul binario, fondo `foreground` all'8% (trasparente, quindi un passo più scuro del binario e del passaggio), senza filo né ombra, testo e icona `foreground`, testo peso 500; si distingue in entrambi i temi (scelta di Luca, 18 dicembre, opzione A). **Al passaggio**: fondo `foreground` al 6% sul fondo, un passo più scuro del binario, dove la riga `muted-foreground` sotto un nome resta a 4.5:1. Una voce compare solo quando la sua pagina esiste.
- **Compressa**: binario di 52px, solo icone in quadrati di 36px con il nome in un tooltip.
- **Telefono** (sotto 768px): niente binario. La barra superiore ha un solo bottone di menu (44px) che apre la sidebar in un `Sheet` da sinistra, largo 288px: il gruppo Chat, subito sotto le chat recenti (gruppo «Chats», la chat aperta come voce attiva), poi gli altri gruppi; il menu utente resta fisso in fondo. Nessuna barra di schede in basso.

## Menu utente
- Un solo bottone in fondo alla sidebar: avatar con le iniziali, nome, email sotto in `muted-foreground` 12px, `chevrons-up-down` a destra. Apre un `DropdownMenu` sopra il bottone, largo quanto la sidebar.
- Contenuto: intestazione con nome, email e area di lavoro; Profilo; Tema (chiaro, scuro, sistema, `DropdownMenuRadioGroup`); Lingua (English, Italiano); Cambia area di lavoro solo con più di un'area; separatore; Esci. Profilo (icona `user`, apre `/settings/profile`) subito sotto l'intestazione; le altre impostazioni stanno nel gruppo Settings della sidebar.

## Barra superiore e testata di pagina
- **Barra superiore**, uguale in ogni pagina dell'app: alta 56px, padding 16px; bottone della sidebar (`ghost`, icona `panel-left`), un `Separator` verticale, il percorso (`Breadcrumb`: area, poi pagina), le azioni della pagina a destra (al massimo un primario, le altre `outline` o `ghost`). Sul telefono il bottone della sidebar diventa il bottone di menu e il percorso mostra solo la pagina, troncata.
- **Componenti**: `AppTopBar` (`crumbs`, `actions`) e `AppPage` (`crumbs`, `title` facoltativo, `description`, `actions`, `barActions`) in `apps/web/components/app/`. Senza titolo `AppPage` disegna solo barra, pannello che scorre e contenitore da 1280px, e la vista disegna la sua testata. Le voci della sidebar stanno in `nav.ts`.
- **Testata di pagina** (`PageHeader`) sotto la barra nelle pagine che non sono una conversazione: titolo `heading-lg` 40px (28px sul telefono), peso 400, interlinea stretta, una riga di descrizione in `muted-foreground`, azioni a destra. Contenuto largo al massimo 1280px con 24px di margine (16px sul telefono).
- **Chat** (B1, B2): nessuna testata; il titolo della conversazione è l'ultima voce del percorso. La conversazione e il composer stanno in una colonna di 768px al massimo, centrata nel pannello. **B1**: saluto per l'ora del giorno ("Good morning, Maya") in `heading-lg` (28px sul telefono), sotto "What should Eve work on for <area di lavoro>?" in `muted-foreground`, poi i suggerimenti `outline sm` in riga; tutto in alto nella colonna, non centrato. **Composer** su una riga (`InputGroupTextarea inline`): allega (`ghost`, `plus`), il campo che cresce con il testo fino a 12rem, `Send` primario con l'etichetta; durante la risposta `Stop` `outline`. **Share** (`outline sm`, icona `share`) nella barra superiore copia il link della chat.

## Elenco delle chat
- Colonna di 288px tra sidebar e conversazione su desktop, filo `border-muted` a destra, padding 16px. In alto `New chat` (`outline`, tutta la larghezza), poi l'etichetta CHATS come quelle dei gruppi, poi le righe.
- Riga: `Item size="sm"` a filo del bottone (stesso bordo sinistro), titolo su una riga troncato, data relativa sotto in 12px; la riga attiva (`aria-current="page"`) ha la stessa pillola grigia della voce attiva della sidebar, data dall'`Item` stesso; sulla pillola la data passa a `muted-foreground` con il 15% di `foreground`, per restare a 4.5:1. Menu `more-horizontal` sulla riga al passaggio, con Elimina che chiede conferma in un `AlertDialog` (la chat esce dall'elenco di questo browser; chi ha il link può ancora aprirla). Il menu compare al passaggio (`DropdownMenuTrigger reveal`), sempre visibile dove non c'è passaggio.
- Sul telefono l'elenco sta nella sidebar, gruppo "Chats".

## Stati vuoti
- Quattro parti, sempre la primitiva `Empty`: `EmptyMedia variant="icon"` (riquadro 44px, raggio 6px, fondo `selected`, icona 22px), titolo (`EmptyTitle`, 18px) che dice cosa succede, una frase (`EmptyDescription`) che dice cosa fare, un'azione (`EmptyContent`). L'azione è il bottone primario solo se è l'azione principale della vista.
- Un solo stato vuoto per vista. Una colonna laterale vuota si riduce a una riga in `muted-foreground` sotto la sua etichetta (l'elenco delle chat: "No chats yet").
- Testi: il titolo nomina la cosa che manca ("No documents yet"), la frase il primo passo ("Upload files or connect Drive so Eve can answer from them"). Niente "Oops", niente termini tecnici.

## Caricamento
- Ogni rotta che legge dati ha un `loading.tsx` dentro la shell, che resta ferma: solo il pannello diventa skeleton.
- Lo skeleton ha la forma della pagina vera, blocco per blocco, con la stessa misura e lo stesso ritmo (tavola L2): righe di testo alte 14px, titoli 20px, carte con il loro raggio. Si confronta affiancato alla pagina caricata.
- Compare dopo 300ms (sotto, niente) e il contenitore ha `aria-busy="true"`; con il movimento ridotto non pulsa. È la primitiva `SkeletonGroup`, che porta anche il nome letto dagli screen reader.

## Pagine di sistema
- `not-found` (404), `error` per gruppo di rotte e `global-error`, tradotte e con il tema.
- Impaginazione (tavole J1, J2): colonna di 480px al centro della pagina (nella shell se la persona è entrata, altrimenti su fondo `page`); etichetta piccola maiuscola in `font-mono` (`404`, `Error`), titolo `heading-lg`, una frase che dice cosa è successo e cosa fare, poi le azioni: primaria "Go to chat" o "Try again", secondaria `outline` "Back" o "Report".
- L'errore mostra un riferimento (`digest`) da passare a chi amministra, mai lo stack o un messaggio tecnico.
- Componenti: `SystemPage` (etichetta, titolo, frase, nota facoltativa, azioni) ed `ErrorView` in `apps/web/components/app/`. 404: primaria "Go to chat", secondaria "Back". Errore: primaria "Try again" (`retry`), secondaria "Go to chat" ("Report" quando esisterà dove mandarlo), e un `Alert variant="warning" appearance="outline-tone" size="sm"` (bordo e parole nel tono, 10px × 12px) "If it keeps happening, tell your admin and share the reference". Un indirizzo che non esiste passa da `[locale]/[...rest]` a `not-found`, con tema e lingua; `global-error` porta da sé documento, stili, icone, lingua dall'indirizzo e tema scelto.

## Messaggi di errore
- Dicono cosa è successo e cosa può fare la persona, senza termini da sviluppatore ("the agent is running", codici HTTP). Un errore che si risolve riprovando ha un'azione "Try again".
- Errore di un'azione nella chat: `Toast` (tavola B13); errore che blocca la vista: `Alert` sopra il composer o la pagina di errore.

## Dialog e drawer
- **Sul telefono ogni dialog è un drawer dal basso con la maniglia in alto.** Sotto 768px (`PHONE` in `phone.ts`, con il mouse o con il dito) il `Dialog` del kit si apre come foglio dal basso: largo quanto lo schermo, angoli in alto `--radius-feature`, al massimo l'85% dell'altezza (scorre dentro), margine per la safe area, la maniglia (40 × 4px, `border`, `rounded-pill`) in cima al contenuto, e si chiude trascinandolo in giù, con Esc, con la X o premendo fuori. Da 768px è un dialog al centro (su un piccolo schermo touch resta un foglio, l'`auto` di ui-sdk).
- **Lo fa il primitivo, non la pagina**: `Dialog` sceglie `presentation` da sé (`usePhoneSheet`), e lo stesso fa `CommandDialog`. Chi lo usa non passa `presentation` né classi per il telefono; `presentation="dialog"` su un dialog dell'app non si scrive.
- **Le conferme restano dialog al centro**, su ogni schermo: chiedere "sei sicuro?" (eliminare, revocare, scollegare, uscire senza salvare) è un `AlertDialog`, che non diventa mai un foglio e non ha la maniglia. Un dialog con un modulo, una scelta o un contenuto da leggere è un `Dialog`, anche se ha un bottone `destructive` nel piede.
- **Un pannello di navigazione o di dettaglio** accanto alla pagina è un `Sheet` (la sidebar sul telefono, da sinistra); con `phoneSide="bottom"` scende dal basso sul telefono, con la stessa maniglia.
- **Prova**: `e2e/dialogs.e2e.ts` apre a 390 il dialog della vetrina e ne misura il foglio (`data-presentation="sheet"`, attaccato al fondo, largo quanto lo schermo, maniglia visibile in alto), poi l'`AlertDialog`, che resta al centro senza maniglia; a 1440 lo stesso dialog è al centro.

## Pagine di accesso (A1-A11)
- **Split**: pannello del marchio (Mercury scuro, fondo `card` con filo `border-muted`) a 5/12 della larghezza, form a 7/12; sul telefono il pannello diventa una fascia sopra il form (marchio, hub piccolo, promessa).
- **Hub Eve**: disegno nostro (`components/auth/eve-hub.tsx`), cerchio giallo con "Eve" e i sei strumenti sui raggi; decorativo.
- **Card `size="lg"`** (la carta d'accesso): larga fino a 480px, 40px di padding (32px sotto 640px), titolo a `heading-sm` 24px, descrizione a `body`, parti a 32px; `phone="bare"` toglie la cornice sotto 768px.
- **Controlli `size="lg"`**: bottoni e campi alti 48px; il campo `lg` ha 16px di padding orizzontale.
- **Separatore "oppure"**: `FieldSeparator` (due fili `border-muted`, testo `muted-foreground` 14px al centro), mai `Separator` con il testo dentro.
- **Errori**: quello di un campo sotto il campo (`Field invalid` + `FieldError`, bordo `destructive`); gli altri in `Alert inset` (tinta del tono, senza bordo, dentro la carta). Il bottone primario non si disabilita: un giallo spento sembra rotto, l'errore dice cosa manca.
- **Caricamento**: `Button pending` (spinner al posto dell'etichetta) sull'azione in corso, l'altra azione disabilitata.
- **Codice**: `InputOTP stretch`, le sei caselle occupano tutta la larghezza della carta.
- **Invito (A5)**: sopra il titolo il workspace (`Item variant="bare"`, `Avatar lg` con le iniziali, nome e "chi ti ha invitato come"); l'indirizzo invitato in un campo in sola lettura, il nome solo se l'indirizzo non ha ancora un account, un solo primario "Accept invite". Invito scaduto, usato o sconosciuto: titolo che lo dice, `Alert` (`warning` se usato, `destructive` altrimenti) e un bottone `outline` verso l'accesso. Collegato con un altro account: `Alert warning` e il primario diventa "Sign out and continue".
- **Passkey persa (A11)**: due passi come `Badge` in un elenco ordinato (il corrente `success`, il prossimo `outline`), l'email e un solo primario "Email me a code"; dopo il codice si arriva alla pagina della passkey. Dalla pagina di accesso ci si arriva dal link che compare solo quando una passkey non ha funzionato.
- **Errore di accesso (A6)**: titolo che dice cosa è successo, `Alert destructive` con il motivo nella lingua della pagina, riferimento (il codice) e ora in una `Table appearance="inset"`, un solo primario "Back to sign in".

## Pagine di impostazioni (G1, G4, A10)
- **Colonna di 768px** (`max-w-[768px]`, come la chat: con la radice a 14px `max-w-3xl` vale 672px) sotto la barra superiore, allineata a sinistra nel contenitore della pagina: testata di pagina, poi una `Card` per argomento, 24px tra l'una e l'altra.
- **Card**: titolo (`CardTitle`) e una riga che dice a cosa serve (`CardDescription`); i campi in un `FieldGroup`; il salvataggio nel `CardFooter` (bottone primario "Save changes", sempre attivo, `pending` mentre salva) con "Saved" in `success` accanto, annunciato (`role="status"`). Un errore di un campo sotto il campo; gli altri in un `Alert` dentro la card.
- **Una sola azione primaria per vista**: nella pagina sicurezza è "Add passkey" (nella `CardAction`, o nello stato vuoto quando non ce n'è nessuna); le azioni sulle righe sono `ghost` (menu `more-horizontal`) o `outline` `sm`.
- **Righe** (passkey, sessioni, metodi): `Item variant="outline" size="sm"` con `ItemMedia variant="icon"`, titolo, una riga in `muted-foreground`, azioni a destra. Rimuovere chiede conferma in un `AlertDialog` con il bottone `destructive`; rinominare apre un `Dialog` con un campo.
- **Scelte**: lista corta `Select`, lista lunga da cercare `Combobox` (fuso orario), poche opzioni con una spiegazione `RadioGroup cards` con `Label variant="card"` (tema). Il tema si applica appena scelto, senza Salva.
- **Stato vuoto in una card**: `Empty size="sm"` con le sue quattro parti; l'azione dello stato vuoto prende il posto di quella della `CardAction`.
- **Caricamento**: la stessa colonna, la testata vera e le card con i loro campi o righe come `Skeleton` della stessa misura. **Errore**: la testata vera e un `Alert destructive` con "Try again".

## Integrazioni (G2)
- **Della persona**: ogni collegamento è suo nel workspace; nessun altro lo vede. Due `Card size="sm"` (Google Workspace, poi strumenti di lavoro) di `Item size="sm"` con l'icona del servizio, il nome con lo stato (`Badge success` Connected, `destructive` Needs attention, `secondary` Read only per Contacts), sotto l'account e quando ha risposto l'ultima volta ("Checked today at 9:12", "Last worked Dec 15"), a destra Test connection `outline sm` (o Reconnect con `refresh-cw` se va sistemato) e Disconnect `ghost sm`.
- **Collegare**: Connect `outline sm` porta alla pagina del servizio dove si dà il permesso (OAuth); al ritorno un `Alert soft-tone` sopra le carte dice com'è andata (collegato `success`; permesso negato o errore `destructive`) e l'indirizzo se lo dimentica. Un servizio senza app OAuth sul server dice "Not set up on this server yet" e non ha Connect.
- **Test**: chiede al servizio chi è con i token salvati (gratis, solo lettura; prima li rinnova se scaduti). L'esito va sotto la riga in un `Alert inset`: passato con l'account, rifiutato (la riga passa a Needs attention) o non raggiunto (non cambia niente).
- **Scollegare** chiede in un `AlertDialog destructive` che cosa smette e quante attività pianificate si mettono in pausa (quelle che pubblicano in un canale, con Slack); poi i token si cancellano e si chiede al servizio di revocarli.
- **Vuoto**: "Nothing connected yet" con "Connect Google" giallo sopra le due carte, se Google è attivo sul server.

## Configurazione (G5)
- **Solo proprietari e amministratori**, in Amministrazione (`/admin/setup`, icona `wrench`); per un membro la pagina non esiste.
- **Controlli veri, sul server a ogni apertura**, di nuovo da soli ogni minuto e con "Check again" `outline` in testata: accesso solo su invito (`SIGNUP_MODE=invite`), l'indirizzo dell'app impostato (`BETTER_AUTH_URL` o quello di Vercel), GitHub e Slack collegati in Integrazioni (G2) da chi guarda. Cambiato dalla tavola: niente app GitHub da installare (arriva con il modulo di codice) e niente progetto Vercel da cercare, che chiederebbe una chiave di Vercel.
- **Passo fallito**: l'`Alert inset destructive` sotto la riga dice che cosa cambiare; per accesso e indirizzo il rimedio è una variabile dove gira Eve, quindi la riga non ha bottoni. GitHub e Slack portano a Integrazioni ("Open integrations" se rifiutato, "Show me how" se mancante).
- **Primo compito**: quando i quattro controlli passano, il campo con un primo compito scritto per chi lo legge e "Run first task" giallo aprono una chat nuova con il testo nel campo; parte solo quando la persona lo manda, così niente gira (e niente costa) da solo.
- **Questo workspace**: nome, regione (quella di Vercel, "Not on Vercel" in locale), proprietari e amministratori, ora dell'ultimo controllo nel fuso di chi guarda.

## Contesto dell'agente (G3)
- **Della persona**, in un workspace: nessun altro lo legge, nemmeno proprietari e amministratori. La prima visita parte dal profilo (nome e indirizzo di accesso) con la frase che dice perché compilarlo.
- **Due colonne da 1024px**: a sinistra la `Card size="sm"` con il modulo (nome dell'agente e il tuo, "About you" `Textarea`, email e telefono, indirizzo, data di nascita come GG/MM/AAAA), Salva giallo nel piede con a sinistra "Changes not saved yet" o "Only you and Eve see this."; a destra "What Eve may use" (`SettingsList` con tre switch che valgono subito).
- **Errori** sotto il campo (`FieldError`, il campo `invalid`): un indirizzo email non valido, una data che non esiste o nel futuro, un testo troppo lungo (200 caratteri, 2.000 per "About you"). Salvato: `Alert success` inset in fondo al modulo.
- **Collegamento con l'agente** (leggerlo prima di ogni risposta, proporre dettagli imparati dalle chat): passo a parte.

## Numero dell'agente (G6)
- **Della persona**, in Impostazioni (`/settings/channels/number`, icona `phone`): il numero a cui scrive o telefona per parlare con Eve. Due colonne da 1024px: a sinistra la `Card size="sm"` con il numero (`Stat compact`), `Badge success` Ready e la riga "Messages from … are recognised as you", nel piede "Open Messages" giallo (apre l'app dei messaggi con `sms:`) e "Copy number" `outline` (diventa "Copied" con `check` per due secondi); sotto, "How Eve answers on this number" (`SettingsList` con gli switch messaggi e chiamate, che valgono subito, e il telefono della persona con il link al Contesto dell'agente, dove si cambia). A destra la scheda contatto come apparirà sul telefono, con "Download contact card" (un file `.vcf`).
- **I numeri** sono quelli che il fornitore di messaggi della installazione possiede, scritti in `EVE_MESSAGING_NUMBERS`: uno a persona, nell'ordine in cui le persone l'hanno chiesto. Nessuna chiamata al fornitore (comprare un numero costa: lo fa chi gestisce Eve, dal fornitore). Senza telefono nel Contesto, la riga dice di aggiungerlo, perché Eve riconosca i messaggi della persona.
- **Nessun numero libero**: `Empty` "No number free right now" con "Try again" `outline`; il posto in coda resta. **Non configurato** (`EVE_MESSAGING_NUMBERS` vuota): `Empty` "Messaging is not set up yet"; a un amministratore dice quale variabile impostare con "Check again" `outline`, a un membro "Ask an admin" `outline` apre un'email ai proprietari e amministratori.
- **Collegamento con l'agente** (ricevere messaggi e chiamate sul numero, rispondere): passo a parte.

## Approvazione di un accesso (G7)
- **Fuori dalla shell** (`/approve/[token]`), aperta dal link che Eve manda: il segno di Eve sopra una colonna di 480px centrata, una `Card size="lg"`. Serve l'accesso con la persona a cui la richiesta è rivolta; per chiunque altro, o con un link che non esiste, la pagina non esiste.
- **In attesa**: sito, account, da dove viene il login (il vault di Eve o il gestore di password, con il nome del suo vault), quando e in quale chat; `Alert inset primary` "Eve never sees the password"; "Deny" `outline` e "Approve sign-in" giallo, sotto il tempo che resta al link (`Badge secondary` con `clock`, dieci minuti, si aggiorna da solo).
- **Dopo**: approvato (`Alert inset success`), negato (`primary`) o scaduto (`warning`, anche quando il tempo finisce con la pagina aperta); la risposta vale una volta sola. "Back to the chat" `outline` torna alla chat della richiesta.
- **Collegamento con l'agente** (fare la richiesta, mandare il link, aspettare la risposta e accedere): passo a parte.

## Browser (G8)
- **Della persona**, in Impostazioni (`/settings/browser`, icona `globe`). "Add identity" giallo in testata apre un `Dialog`: un nome, il login (uno del vault, oppure sito e account per il gestore di password). L'identità parte "Signed out" finché Eve non entra la prima volta.
- **Identità**: tabella in una `Card` (nome e sito, login, da dove, ultimo uso, stato con `Badge`), righe `Item` sul telefono; "Sign out" `ghost` (Eve dimentica la sessione e chiede di nuovo). Un accesso fallito apre l'`Alert destructive` in alto con "Open vault".
- **Portafoglio**: è la carta predefinita del vault (marca, ultime quattro cifre, scadenza, limite per acquisto). "Change card" `outline` e "Disconnect" `ghost` (Eve non paga finché non si sceglie una carta); senza carta "Set up wallet" porta alle carte del vault. Nessun fornitore di pagamento esterno.
- **Da dove vengono i login**: il vault ("Open vault") e il gestore di password: "Connect" apre un `Dialog` con il nome del vault e il token di accesso (in un campo password, sigillato, mai più mostrato); "Disconnect" chiede conferma in un `AlertDialog destructive`.
- **Regole** (`SettingsList`, valgono subito): chiedere prima di ogni accesso, ogni acquisto chiede sempre (fisso), limite per acquisto in euro (salvato quando si smette di scrivere), per quanti giorni restare dentro (1, 7, 30).
- **Spegnere il browser** in Capacità (H2) quando il workspace ha identità salvate apre la conferma H6: dice quante se ne cancellano e chiede di scrivere il nome del workspace; poi l'avviso `success` sopra i moduli.
- **Collegamento con l'agente** (il browser di Eve, i suoi accessi e acquisti): passo a parte.

## Vault (G9)
- **Della persona**, in Impostazioni (`/settings/vault`, icona `lock`). Si apre per 15 minuti: dal link privato che Eve manda, oppure entro 15 minuti dall'accesso; poi è chiuso ("The vault is locked", "Unlock with passkey" giallo, che chiede la passkey e riapre). Ogni salvataggio controlla di nuovo che sia aperto.
- **Aperto**: `Alert primary` "Opened from your private link" con il tempo che resta; cinque `Tabs` (logins, cards, addresses, contacts, import); "Add item" giallo in testata apre il `Dialog` del tipo della scheda; "Edit" `ghost` su ogni riga apre lo stesso `Dialog` con i dati, e lì "Delete" chiede conferma nel piede stesso.
- **Login**: sito, nome utente, password (campo password; in modifica vuoto vuol dire "tieni quella salvata"). La password non torna mai alla pagina: la riga dice solo "Saved". **Carte**: marca, ultime quattro cifre (quattro e basta: un numero intero è rifiutato), intestatario, scadenza MM/AA, "Pay with this card" (il portafoglio di G8). **Indirizzi** e **contatti**: un'etichetta e il testo.
- **Import**: un CSV di password esportato dal browser o dal gestore (Chrome, Safari, Firefox, 1Password, Bitwarden) scelto o trascinato nella scheda: il server lo legge, sigilla le password e non tiene il file; un `Alert` dice quanti login sono entrati, quanti aggiornati (un login già presente prende la nuova password) e quante righe sono state saltate, o che il file non è un CSV di password.
- **Vuoto**: "Your vault is empty" con "Import logins" `outline`.

## Pagine di amministrazione (H1, H2, H3, H4, H5)
- **Larghezza piena** del contenitore (1280px): testata di pagina con l'azione primaria ("Invite member", solo per proprietari e amministratori), poi `Tabs` con `TabsList variant="line"` sottolineata (testo sans, non mono).
- **Elenco di record**: da 768px una `Table density="snug" cellAlign="middle"` (righe di 52px, tutto centrato sulla riga), la prima colonna in `foreground`, le altre in `muted-foreground`, lo stato come `Badge` (`success` attivo, `warning` invitato, `destructive` scaduto), il menu della riga `ghost icon-sm` in fondo. Sotto 768px ogni record è una `Card size="sm"`: titolo, menu nella `CardAction`, le altre colonne come etichetta e valore in una `Table appearance="inset"`.
- **Chi non può agire** (un membro) vede gli stessi elenchi senza azioni e un `Alert outline` che dice chi può.
- **Conferme**: rimuovere una persona chiede un `AlertDialog` con il bottone `destructive`; un esito (invito rinviato) o un errore va in un `Alert soft-tone` sopra l'elenco, annunciato.

## Funzioni (H2)
- **Due `SettingsList` `compact`**: "Always on" con Chat e memoria e Base di conoscenza (`fixed` "Always on" con `lock`), poi i sei moduli facoltativi con uno `Switch` che vale subito per tutto il workspace (`data-agent-confirm` con la frase da approvare). Sotto il nome la descrizione e un fatto: cosa serve ancora ("Needs the GitHub channel"), "Off: Eve doesn't use its tools", o l'uso della settimana quando si conta (oggi non si conta: la riga non c'è, mai un numero inventato).
- **Spenti all'inizio**: ogni modulo facoltativo parte spento; lo accendono proprietari e amministratori. Il collegamento con l'agente (strumenti e barra laterale per modulo) è un passo a parte.
- **Membri**: gli stessi elenchi con `fixed` "On" `success` o "Off" al posto dello switch, e la frase "Only owners and admins can turn modules on or off." al posto di quella sulle modifiche.
- **"See eval results"** `outline` in testata arriva con la pagina H11; fino ad allora la testata non ha azioni. Uno switch che non tiene torna indietro e lo dice un `Alert destructive soft-tone` sopra gli elenchi.
- **H6**: la conferma con il nome del workspace serve solo quando spegnere cancella qualcosa (gli accessi salvati dell'agente browser): arriva con G8, che li crea.

## Fornitori di modelli (H3)
- **Solo proprietari e amministratori**: una chiave è l'account dell'azienda, quindi per un membro la pagina non esiste (non trovata), come nella barra laterale.
- **Una chiave non si mostra mai**, nemmeno in parte: la riga dice solo chi l'ha salvata e quando, a cosa serve, l'ultimo controllo e lo stato (`Badge success` Working, `destructive` Key rejected, `solid` Not checked, `info` con `Spinner` mentre si controlla). Da 768px una `Table appearance="card"`; sotto, una `Card` di `Item size="row" nowrap` con stato e menu a destra. Menu della riga: Replace key, Check now, Remove provider (con `AlertDialog destructive`).
- **Aggiungere o sostituire** (manca nella tavola, aggiunto qui): "Add provider" giallo in testata apre un `Dialog` con il fornitore (`Select`, solo quelli senza chiave; fisso quando si sostituisce) e la chiave in un `Input type="password"`; l'errore del campo va sotto il campo. Senza fornitori da aggiungere il bottone non c'è.
- **Controllo subito**: salvata, la chiave si prova chiedendo al fornitore l'elenco dei modelli, che non fa girare nessun modello e non costa niente. L'esito va in un avviso sopra l'elenco: `success` funziona, `destructive` rifiutata con "Replace key" e dove vanno ora i lavori, neutro con `circle-help` se il fornitore non risponde (la chiave resta Not checked finché "Check now" non passa).
- **Chi fa cosa**: `SettingsList compact` con chat, browser, codice e il ripiego; le scelte sono i fornitori che funzionano più "Eve's own models", che è anche il valore di base. Cambiare un lavoro entra nel registro (H5) e si annulla da lì; salvare o togliere una chiave entra nel registro senza annullamento.
- **Vuoto** (cambiato dalla tavola): Eve ha già i suoi modelli, quindi il vuoto dice "No key of your own yet" e che si può usare l'account dell'azienda, con "Add provider" `outline`. Il collegamento con l'agente, che userà queste chiavi, è un passo a parte.

## Regole di approvazione (H4)
- **Due `SettingsList` `compact`**: le impostazioni di base (un nuovo strumento: `SegmentedControl` Ask, Run, Block; quanto aspetta una richiesta e chi può rispondere: `Select`), poi una riga per tipo di azione con la regola come `Select` a toni (`info` Ask first, `success` Automatic, `violet` Owner only, `danger` Blocked). Ogni scelta vale subito; quante volte è stata chiesta la settimana si mostra solo quando si conta.
- **Di base prudenti**: mandare fuori, pubblicare, aprire una pull request e il browser chiedono; unire e spendere solo un proprietario; cancellare mai da una chat; leggere ciò che Eve vede già da solo. Il collegamento con l'agente, che le legge prima di agire, è un passo a parte.
- **Salvato**: un `Alert success` sopra gli elenchi dice la regola nuova e che le richieste già in attesa tengono la loro. "Add rule" (regole per un singolo strumento) arriva con l'elenco degli strumenti; fino ad allora la testata non ha azioni.
- **Membri**: leggono le regole come `fixed` con lo stesso tono, senza controlli, con la frase "Only owners and admins can change the approval policy."
- **Nel registro**: ogni regola e impostazione cambiata entra in H5 e si annulla da lì.

## Registro delle modifiche (H5)
- **Solo proprietari e amministratori**: per un membro la pagina non esiste (non trovata), come nella barra laterale.
- **Cosa entra**: i moduli accesi e spenti, le regole di approvazione, il modello del workspace, le chiavi dei fornitori e chi fa cosa, inviti, ruoli, persone tolte, inviti annullati, gli annullamenti e gli accessi (in ogni workspace della persona). Ogni riga tiene l'azione e i suoi nomi, non la frase: la pagina la scrive nella lingua di chi legge. Le modifiche di Eve ("Eve for Maya Rossi", con `sparkles`) arrivano con il collegamento all'agente.
- **Pagina**: filtro `SegmentedControl` All, Eve's changes, People, Sign-ins, ricerca e periodo (`Select` da 160px: oggi, 7 giorni, 30 giorni, sempre; nell'indirizzo, 7 giorni di base); sotto 768px ciascuno a tutta riga. Da 768px una `Table appearance="card"` Quando, Chi, Modifica, Dove e l'annullamento; sotto, una `Card` di `Item`. Quando: l'ora oggi, "Yesterday", poi il giorno, nel fuso della persona.
- **Annulla** `outline sm` con `rotate-ccw` dove la modifica si può rimettere (un modulo, una regola, il modello, il fornitore di un lavoro, un ruolo): una volta sola, l'annullamento entra nel registro e un `Alert success` lo dice sopra l'elenco. "Undone" `Badge success` sulla riga annullata, "Can't be undone" `solid` dove non si può (un invito, una persona tolta); un accesso non ha niente.
- **Export** `outline` in testata scarica in CSV le righe mostrate (ora in UTC, chi, modifica, dove); senza righe è disabilitato.
- **Vuoto**: il titolo dice il periodo e l'azione allarga il periodo ("Show the last 30 days"); su "sempre" niente azione. Filtro o ricerca senza risultati: "No changes match" con "Show every change" `outline`.

## Canali (H7)
- **Solo proprietari e amministratori**: aggiungere Eve a Slack o a un account GitHub parla per tutti, quindi per un membro la pagina non esiste (non trovata), come nella barra laterale.
- **Mai vuota**: sette carte in ordine fisso (Slack, Discord, Email, Texts and calls, GitHub, Linear, Webhooks), tre per riga da 1280px, due da 768px, una sotto. Ogni carta: icona semplice (niente loghi), nome, stato (`Badge success` Connected, `solid` Not set up, `destructive` Access expired, `info` con `Spinner` mentre si va sulla pagina del servizio), cosa fa, dove è installata (o "Not set up yet") e un solo bottone `outline sm`: Set up, Manage o Reconnect. In testata `Badge outline` "N of 7 connected".
- **Da dove viene lo stato**: Slack, Discord, GitHub e Linear si installano qui per il workspace (Slack e Linear con le stesse app di G2 ma con l'accesso dell'app, Discord come bot in un server, GitHub come GitHub App), e quello con cui agiscono resta sigillato; Email e Texts and calls vengono dalle impostazioni del server (`EVE_AGENT_EMAIL`, `EVE_MESSAGING_NUMBERS`, con quanti numeri sono assegnati); Webhooks conta gli indirizzi di H9 e porta a quella pagina.
- **iMessage diventa Texts and calls** (cambiato dalla tavola): Eve non usa iMessage, usa i numeri del fornitore di messaggi di G6, uno per persona.
- **Set up**: con l'app sul server porta alla pagina del servizio e torna con un avviso `success` "{name} connected" e dove; senza, un `Dialog` elenca per nome (mono, con `key`) le impostazioni che servono. Un servizio che dice no o un errore torna con un `Alert destructive soft-tone` sopra le carte.
- **Manage**: un `Dialog` con dove è installato e il suo stato, chi l'ha aggiunto e quando, l'ultimo controllo (etichetta sopra il valore); Check now fa la chiamata gratuita in sola lettura del servizio (avviso `success` con dove ha risposto, neutro con `circle-help` se non risponde, scaduto se rifiuta), Remove `destructive-outline` chiede un `AlertDialog destructive` e dice al servizio di dimenticare l'accesso. Per email e numeri il dialog mostra il valore e l'impostazione del server; i numeri portano alla pagina del numero.
- **Scaduto**: un avviso `destructive` sopra le carte con Reconnect, e Reconnect sulla carta.
- **Nel registro**: aggiungere e togliere un canale entrano in H5 senza annullamento. Ricevere e rispondere sui canali è il collegamento con l'agente, un passo a parte.

## Chi può usare Eve (H8)
- **Solo proprietari e amministratori**: per un membro la pagina non esiste (non trovata), come nella barra laterale.
- **Tre `SettingsList` `compact`**: per ruolo (Owners `fixed` Can approve con `lock`; Admins, Members e Everyone else con un `Select` a toni: `success` Can approve, `info` Ask only, `neutral` No access), per canale (Slack, Discord, Email, Texts and calls, GitHub, Linear con un `SegmentedControl` Everyone, Members, Nobody; sotto il nome dove è installato, o che la regola vale appena lo è) e le persone per nome (`Select` con anche "Same as their role", che le toglie dall'elenco). Ogni scelta vale subito e un avviso `success` "Access updated" dice cosa è cambiato; una che non tiene torna indietro con un `Alert destructive soft-tone`.
- **Ruoli reali** (cambiato dalla tavola): il workspace ha proprietari, amministratori e membri; Collaborators e Guests diventano "Everyone else", chi Eve incontra in un canale senza account qui. I canali sono quelli di H7, non i singoli canali Slack (arriveranno con il collegamento all'agente), e non mostrano un numero di membri che non contiamo.
- **Di base prudenti**: amministratori e membri chiedono e approvano, gli altri niente, ogni canale risponde solo ai membri.
- **Add person** giallo in testata: un `Dialog` con la persona (membri e amministratori non ancora in elenco; i proprietari no) e cosa può fare. Senza nessuno da aggiungere il dialog lo dice e rimanda a Members. Elenco vuoto: una frase in fondo alla carta.
- **Nel registro**: ogni regola cambiata entra in H5 senza annullamento. L'agente la legge prima di rispondere in un passo a parte.

## Canali sorvegliati (H10)
- **Solo proprietari e amministratori**: decidono dove Eve legge e fin dove risponde per tutto il workspace, quindi per un membro la pagina non esiste (non trovata), come nella barra laterale.
- **Canali**: una `SettingsList` `compact` con il nome Slack (`#nome`, minuscole, cifre, - e _) e cosa arriva lì (o "No purpose given"), a destra un `Select` a toni: `neutral` Not watched, `info` Read only, `violet` Draft replies, `success` Auto reply. La scelta vale subito; un avviso `success` dice cosa è cambiato, una che non tiene torna indietro con un `Alert destructive soft-tone`. In fondo alla carta: le bozze aspettano una persona nel thread.
- **Cambiato dalla tavola**: niente conteggio degli avvisi per canale (lo conterà l'agente quando legge i canali), e le prove da raccogliere sono quattro `Switch` (Logs, Recent deploys, Metrics, Similar incidents) invece di una riga di chip, così ciascuna si legge e si spegne da sola.
- **Runbook di base**: cosa fa Eve quando scatta un avviso (`Select`: riassume, indaga e posta le prove, indaga e chiama chi è di turno), le quattro prove, le ore di quiete (due campi ora, 22:00–07:00 di base) e chiudere il thread quando l'avviso rientra. Ogni cambio vale subito ed entra in H5.
- **Cosa manca prima**: se il modulo Watches and incidents è spento in H6, o Slack non è installato in H7, un avviso per ciascuno sopra l'elenco (il `Notice` della pagina, con il bottone che porta alla pagina giusta) dice cosa fare. La pagina resta usabile: i canali si preparano prima.
- **Watch a channel** giallo in testata (e nello stato vuoto, `outline`): un `Dialog` con il canale (`Input`, il # è facoltativo) e cosa arriva lì (facoltativo, 120 caratteri); l'errore va sotto il campo, un canale già in elenco lo dice. Un canale nuovo parte sempre Read only.
- **Vuoto**: `Empty` con la campana e l'azione, il runbook resta sotto. Lettura dei canali e risposte nel thread sono il collegamento con l'agente, un passo a parte.

## Ruoli dati (H12)
- **Solo proprietari e amministratori**: un ruolo decide cosa Eve legge per qualcuno, quindi per un membro la pagina non esiste (non trovata), come nella barra laterale.
- **Le fonti sono i dati del workspace** (cambiato dalla tavola, che mostrava tabelle di esempio): Documents, Wiki, Library, Tasks e Team memory, ognuna Can read `success`, Own records `info` (quello che chi chiede ha aggiunto o che gli è assegnato) o No access `solid`. Le basi dati esterne arriveranno con il modulo Analyst e il collegamento con l'agente.
- **Persone e canali** con il `SegmentedControl` People, Channels (nell'indirizzo, `?show=channels`) e il conteggio a destra. Da 768px una `Table appearance="card"` con una colonna per fonte e la matita `ghost icon-sm`; sotto, una `Card` di `Item size="row"` con ruolo e cosa legge in una frase. Un filtro senza righe mostra un `Empty` senza azione.
- **Di base prudenti**: senza ruolo Eve legge solo i dati della persona, e niente in un canale, dove tutti vedono la risposta. Lo dice la frase in fondo e lo stato vuoto.
- **Add role** giallo in testata apre un `Dialog`: per chi (`SegmentedControl` Person, Channel; le persone del workspace senza ruolo in un `Select`, il canale come nome Slack in un `Input`), il nome del ruolo (40 caratteri), e un `FieldSet` "What Eve may read" con una riga per fonte (etichetta a sinistra, `Select` `sm` a destra). I livelli partono dal comportamento di base del tipo scelto. Con tutti già in elenco il dialog parte da Channel e lo dice sotto Person.
- **Matita**: lo stesso dialog con il nome e i livelli, e Remove role (`destructive-outline`) a sinistra, che riporta al comportamento di base. Ogni cambio mostra un avviso `success` e entra in H5. L'agente controlla il ruolo prima di ogni ricerca in un passo a parte.

## Valutazioni (H11)
- **Solo proprietari e amministratori**; per un membro la pagina non esiste. Le esecuzioni sono del deployment, non di un workspace: provano l'agente, non i dati di qualcuno, quindi ogni amministratore vede le stesse.
- **Si lanciano da riga di comando** (cambiato dalla tavola, dove Run evals partiva dalla pagina): ogni valutazione manda messaggi veri all'agente e costa. Run evals giallo apre un `Dialog` con il comando in un `CodeBlock` con Copia e una frase sul costo. Il reporter di `eve eval` (apps/agent/evals/record.ts) registra l'esecuzione, ogni verdetto appena arriva e la fine; solo i verdetti, mai prompt, risposte o indirizzi.
- **In corso**: una `Card` con `Progress` (fatte su totali) sopra i risultati dell'ultima finita; la pagina si rilegge ogni 5 secondi finché dura. Un'esecuzione ferma da più di sei ore non conta più come in corso.
- **Ultima esecuzione**: quattro `Stat` (casi superati con la variazione sull'esecuzione prima, `flat` a zero; casi eseguiti; non superati; moduli sotto obiettivo), poi la tabella per modulo con `Meter` a toni, obiettivo, casi, variazione e stato (On target `success`, Below target `warning` entro 10 punti, Failing `destructive`). Il modulo è la prima cartella dell'id della valutazione; il resto conta come chat. Gli obiettivi stanno in `EVAL_TARGETS` finché il manifesto dei moduli (T-19) non li porta.
- **Sotto i moduli** (cambiato dalla tavola, che rimandava a una pagina per modulo): le valutazioni non superate nell'ultima esecuzione, per id, con Failed `destructive` o Below threshold `warning`, e le esecuzioni precedenti (fino a cinque) con percentuale. Vuoto: `Empty` con il grafico e Run evals `outline`.

## Webhook (H9)
- **Solo proprietari e amministratori**: un indirizzo fa partire lavoro per tutto il workspace, quindi per un membro la pagina non esiste (non trovata), come nella barra laterale.
- **Un indirizzo per sistema**: nome, cosa avvia (una frase per Eve), l'indirizzo `/api/hooks/{id}` (id corto e casuale), le ultime quattro lettere del token, l'ultima chiamata e lo stato (`Badge success` Active, `solid` Paused, `destructive` Failing quando le ultime tre chiamate sono state rifiutate). Da 768px una `Table appearance="card"`; sotto, una `Card` di `Item size="row"` con stato e menu. Menu della riga: Make a new token, Pause o Resume, Delete endpoint (`destructive`).
- **Il token si vede una volta**: creato l'indirizzo o fatto un token nuovo, un `Alert warning` sopra l'elenco mostra l'indirizzo intero e il token, ciascuno in un `InputGroup` con Copy (diventa Copied con `check`), e come mandarli (POST con `Authorization: Bearer`). Del token si tiene solo lo SHA-256 e le ultime quattro lettere.
- **Nuovo indirizzo** (manca nella tavola, aggiunto qui): "New endpoint" giallo in testata apre un `Dialog` con nome (`Input`, 80 caratteri) e cosa avvia (`Textarea`, 500); l'errore va sotto il campo. Fare un token nuovo e cancellare chiedono un `AlertDialog` (il secondo `destructive`), perché rompono le chiamate dell'altro sistema; la pausa vale subito sulla riga.
- **Consegne recenti**: le ultime 20 chiamate del workspace, anche quelle rifiutate, con ora (oggi) o giorno, indirizzo e esito: Received `success` (cambiato dalla tavola, che diceva Started: partire è compito dell'agente), Refused `destructive`, Nothing to do `solid` (indirizzo in pausa). La riga usa il riassunto del corpo (summary, title, message, text, event, type) o una frase per l'esito. Senza chiamate una frase al posto dell'elenco.
- **Ricezione**: un indirizzo che non esiste risponde 404 e non registra niente; token sbagliato 401, registrato senza corpo; in pausa 200 senza corpo; altrimenti 202 e il corpo (fino a 64 KB, JSON o testo) resta per l'agente. La risposta non dice mai di quale workspace è l'indirizzo. Il collegamento con l'agente, che parte dal corpo ricevuto, è un passo a parte.
- **Nel registro**: creare, fare un token nuovo, mettere in pausa, riprendere e cancellare entrano in H5 senza annullamento.

## Template Eve (H13)
- **Solo proprietari e amministratori** (`/admin/templates`, icona `layout-template`, ultima voce del gruppo Admin): spiega a chi costruisce il prodotto dove sta ogni template Eve nel nostro sistema. Per un membro la pagina non esiste (non trovata), come nella barra laterale. Nessun template ha una pagina così: è nostra.
- **Testata**: titolo, una riga che dice cosa mostra, `Badge outline` "28 templates"; nessuna azione. Sotto, un `Alert` neutro `outline` (`circle-help`) "How to read this page": ogni template sta nel modulo di H2 che ne ha preso di più; i tre stati delle righe; nessuna riga di codice copiata (regola del 17 dicembre).
- **Filtri**: `SegmentedControl` All, Web pages, Channels only (nell'indirizzo, `?show=`), una ricerca (`Input type="search"`: numero, nome, cosa fa, schermate) e il conteggio a destra. Sotto 768px ciascuno a tutta riga.
- **Gruppi per modulo**, nell'ordine di H2 (Chat e memoria, Base di conoscenza, poi i sei facoltativi): etichetta `eyebrow` con il nome del modulo come `h2`, sotto la sua descrizione in `muted-foreground` e quanti template ci stanno. Un gruppo senza template dopo il filtro non si mostra.
- **Carta del template** (`Card`, due per riga da 1024px, una sotto): titolo con il numero in `font-mono` `muted-foreground` e il nome ("T6 Personal Agent"), una frase su cosa fa il template, il link al template originale (`AgentExternalLink` `ghost icon-sm`, `external-link`, nuova scheda) nella `CardAction`. Poi i `Badge`: il tipo (`info` Web pages, `solid` Channels only, `outline` Showcase) e i canali del template (`outline`). Poi "Where it is here" (`eyebrow`) con un `ItemGroup` di righe `sm`: il codice della schermata in `font-mono`, il nome, sotto la rotta (`/settings/memory`), "Part of /chat/[id]" per un pezzo di una pagina o il canale per un messaggio; a destra lo stato. Infine "What we change" (`eyebrow`) con una o due frasi su cosa facciamo diversamente.
- **Stato di una riga**: `success` In the app (la pagina gira con dati veri; gli strumenti dell'agente dietro possono essere un passo a parte), `solid` Drawn (solo sulle tavole), `outline` Planned (nell'inventario, non ancora disegnata). Una riga In the app con una rotta senza parametri è un link alla pagina; una riga Drawn porta alla sua tavola solo dove le tavole rispondono (sviluppo o `EVE_BOARDS=1`).
- **Vuoto**: la pagina non è mai vuota; una ricerca senza risultati mostra `Empty` "No template matches" con "Clear search" `outline`.
- **Dati**: `apps/web/lib/templates/catalogue.ts` tiene template, schermate, rotte e stati; un test controlla che ogni rotta In the app abbia la sua `page.tsx` e che ogni schermata citata esista. Va aggiornato nella stessa PR che costruisce una schermata.

## Attività (E1)
- **Un solo elenco** per persone ed Eve: testata con "Ask Eve to add" `outline` (porta in chat), filtro `SegmentedControl` Tutte, Aperte, Fatte (nell'indirizzo, `?filter=`, aperte di default) con il conteggio a destra, poi l'elenco, poi la riga per aggiungere (`Input` e il solo bottone giallo della pagina).
- **Elenco**: da 768px una `Table appearance="card" cellAlign="middle"`: titolo in `foreground`, responsabile con `Avatar sm` (iniziali, scintilla per Eve, persona per nessuno), scadenza detta come la legge chi guarda ("Today", "Tomorrow", "Dec 19"; "No date" in `muted-foreground`), stato come `Badge` (`info` aperta, `destructive` in ritardo, `success` fatta), menu della riga `ghost icon-sm` in fondo. Sotto 768px una `Card size="sm"` di `Item` a righe: titolo, responsabile e scadenza sotto, stato e menu a destra.
- **In ritardo** non si salva: è un'attività aperta con il giorno passato nel fuso di chi guarda (quello del profilo, UTC se non scelto).
- **Menu della riga**: Segna come fatta o Riapri, Modifica (un `Dialog` con titolo, responsabile tra le persone del workspace o Eve o nessuno, scadenza, note), Elimina con `AlertDialog` `destructive`. Un errore di salvataggio va in un `Alert soft-tone` sopra l'elenco; quello della riga per aggiungere sotto il campo.
- **Filtro vuoto** (nessuna aperta, niente di fatto): stato vuoto senza azione al posto dell'elenco, filtro e riga per aggiungere restano. **Workspace senza attività**: lo stato vuoto con la riga per aggiungere come azione.

## Documentazione API (E2)
- **Testata** con "Download spec" `outline` (un link che scarica `/api/openapi`, OpenAPI 3.1), poi un `Alert` che dice chi può chiamare e l'indirizzo di base in mono.
- **Due colonne da 1024px**: a sinistra la `Card size="sm"` degli endpoint raggruppati (etichetta di sezione, righe `Item size="xs"` con il metodo come `Badge square`, `destructive` solo per DELETE, il percorso in mono; quella aperta `muted`); a destra l'endpoint aperto: metodo e percorso, cosa fa, la chiamata da terminale, il corpo e la risposta in `CodeBlock` con Copia. Sotto 1024px l'endpoint aperto va sotto l'elenco e la pagina ci scorre quando lo si sceglie.
- Le righe dell'elenco sono bottoni che scelgono, non un elenco da leggere: niente ruoli di lista, ognuna si annuncia come bottone.
- Gli esempi sono gli stessi della spec scaricabile e dei test (`lib/api/spec.ts`).

## Catalogo dei dati (F10)
- **Solo proprietari e amministratori**: un membro riceve la pagina non trovata.
- **Due colonne da 1024px**: a sinistra la `Card size="sm"` delle tabelle documentate (righe-bottone con nome, cosa contiene e l'accesso come `Badge`: `success` consentita, `warning` chiede prima, `destructive` bloccata), a destra quella aperta; sotto 1024px quella aperta va sotto l'elenco. Quella aperta è nell'indirizzo (`?model=`), la prima per nome se non c'è.
- **La tabella aperta**: nome, dove si trova, righe (quando Eve le ha contate) e quando è stata documentata; la matita `outline icon-sm` e il `Select sm` dell'accesso stanno nella testata della carta da 640px, sopra il testo sul telefono. Il `Select` salva subito e va nel registro delle modifiche. Poi cosa contiene, le colonne in una `Table inset` (nome e tipo in monospazio) e le domande a cui risponde; senza colonne o domande una riga `muted` dice cosa scrivere.
- **Documenta una tabella** giallo in testata (nello stato vuoto è l'azione dell'`Empty`): un `Dialog` con il nome come lo scrive il warehouse (con lo schema prima del punto), dove si trova, cosa contiene, le colonne una per riga (`nome tipo cosa contiene`) e fino a 10 domande. Una tabella nuova parte da "Eve chiede prima". La stessa finestra modifica, con "Remove table" `destructive-outline` (a tutta larghezza sul telefono) che chiede conferma in un `AlertDialog destructive`.
- **Cambiato dalla tavola**: le domande le scrivono le persone; quelle a cui Eve ha risposto e il numero di righe arrivano con l'agente, che legge il catalogo prima di scrivere una query (passo a parte).

## Memoria dei repository (F9)
- **Tutti leggono, proprietari e amministratori scrivono**, come la memoria del team: un membro vede repository e note senza bottoni.
- **Repository per nome GitHub** (`owner/name`, anche incollando l'indirizzo): un `Select` con accanto `+` `outline icon` per aggiungerne uno in un `Dialog`; quello scelto è nell'indirizzo (`?repo=`), di base il primo in ordine. Cambiato dalla tavola: "Onboard repository" diventa Add repository, perché l'onboarding fatto dalla fabbrica è il collegamento con l'agente.
- **Note**: una `Card` di `Item size="row"` dalla più recente: il testo, sotto il tipo come `Badge sm` (Build and test `info`, Style `violet`, Release `secondary`, Watch out `warning`) e "Learned {date} from {from} · {name}", o "Written {date} · {name}" quando l'ha scritta una persona senza fonte. Eve firma come Eve. Matita e cestino `ghost icon-sm` a destra.
- **Add note** giallo in testata (nello stato vuoto `outline`): un `Dialog` con cosa sapere (`Textarea`, 280 caratteri), il tipo (`Select`) e da dove viene (`Input` facoltativo, 80). La stessa finestra modifica; togliere una nota chiede un `AlertDialog destructive`.
- **Vuoti**: senza repository un `Empty` con Add repository (per un membro, chi li aggiunge); un repository senza note dice cosa scrivere e che Eve aggiungerà quello che impara.

## Memoria (F1, F2, F3)
- **Memoria personale (F1)**, in Impostazioni: testata con "Import" `outline`, ricerca (`InputGroup`) con il conteggio a destra, poi una `Card size="sm"` per tipo (Preferenze, Persone, Progetti, Abitudini; due colonne da 1024px) con le righe: il fatto, quando e da dove è arrivato (una chat per titolo, importato, aggiunto da te), Modifica e Dimentica `ghost icon-sm`. Modifica apre la riga in un `Textarea` con Annulla e Salva; Dimentica chiede conferma in un `AlertDialog` `destructive`. Sotto, `SettingsList` con i due interruttori (ricordare dalle chat, chiedere prima di salvare), salvati per persona e workspace.
- **Ricerca senza risultati**: stato vuoto con "Clear search" `outline` al posto delle carte. **Nessun ricordo**: stato vuoto con "Import" giallo come azione, senza il bottone in testata.
- **Importa (F3)**: un `Dialog` sopra F1, anche all'indirizzo `/settings/memory/import`; il fuoco va nel campo dove incollare. Il testo si legge sul server senza modelli, una riga per fatto (titoli ed elenchi puntati riconosciuti); le righe che non sono fatti si dicono per numero in un `Alert inset destructive`, i fatti già noti restano non spuntati con il `Badge` "Already known". Nessun fatto: lo stesso `Alert` sopra il campo, il testo resta.
- **Memoria del team (F2)**: chi la cambia sono proprietari e amministratori; i membri la leggono, senza "Add memory", senza menu della riga e senza i fatti da rivedere. In cima la `Card` dei fatti che Eve ha sentito nei canali (Tieni `outline`, Scarta `ghost`), poi il filtro `SegmentedControl` Tutti, Area di lavoro, Canali, poi la tabella (da 768px) o la `Card` di righe. Un filtro vuoto mette uno stato vuoto senza azione al posto della tabella.
- **Aggiungere e modificare** in un `Dialog`: il fatto (`Textarea`, 500 caratteri), dove vale (`SegmentedControl` Tutta l'area di lavoro, Un canale) e il nome del canale con `#` come addon, salvato in minuscolo. Gli errori di un campo sotto il campo, gli altri in un `Alert soft-tone`.
- **Errore di caricamento**: la testata senza azioni e l'`Alert destructive` con "Try again".

## Skill e procedure (F4)
- **Due colonne da 1024px**: a sinistra la `Card size="sm"` di tutte le skill (righe-bottone che scelgono, nome, versione e usi, stato come `Badge`: `success` attiva, `secondary` bozza, `warning` da rivedere), a destra quella aperta; sotto 1024px quella aperta va sotto l'elenco e la pagina ci scorre. Quella aperta è nell'indirizzo (`?skill=`), la prima per nome se non c'è.
- **Skill aperta**: nome e a cosa serve nella testata della carta con "Edit" `outline sm`, poi la proposta di Eve in un `Alert inset warning` con "Review", quando Eve la usa, i passi numerati della versione corrente, la cronologia con "Current" e "Roll back" `outline sm` sulle altre.
- **Una versione non si riscrive mai**: Modifica salva una versione nuova (con "What changed" obbligatorio) che diventa corrente; Roll back chiede conferma e punta a una versione precedente, le successive restano. La proposta di Eve si rivede in un `Dialog` largo con le due versioni affiancate (una sotto l'altra sul telefono), "Decline" `outline` e "Keep version N" giallo; il fuoco parte dal dialogo, nessuna risposta è scelta per chi guarda.
- **Nuova e modifica** nello stesso `Dialog`: nome, a cosa serve, quando Eve la usa, i passi uno per riga, cosa è cambiato (solo in modifica), l'interruttore "Eve follows this skill" (bozza se spento), e in modifica "Delete skill" `ghost` a sinistra con `AlertDialog destructive`.
- **Ruoli**: proprietari e amministratori scrivono; i membri leggono, senza "New skill", "Edit", proposte né "Roll back", e vedono la skill com'è.


## Pianificazioni (F5)
- **Di chi**: una pianificazione è di chi la crea, nel workspace in cui la crea; il risultato va a quella persona (una chat con me, la mia email, il canale #team). Nessun altro la vede né la cambia, nemmeno proprietari e amministratori.
- **Elenco**: da 768px `Table appearance="card"` (attività, ogni quanto, prossima, ultima, interruttore, menu della riga); sotto 768px una `Card size="sm"` di `Item` con interruttore e menu. "Prossima" si legge nel fuso della persona: "Today, 18:00", "Tomorrow, 09:00" o "Dec 21, 08:00"; spenta dice "Paused". L'ultima esecuzione è un `Badge`: `success` fatta, `destructive` non riuscita, `warning` serve te; "Not run yet" in `muted` (solo nella tabella).
- **Ogni quanto**: ogni giorno, nei giorni feriali, ogni settimana (con il giorno), l'ultimo giorno del mese (il mensile è sempre l'ultimo giorno, come nella tavola: l'etichetta lo dice). L'ora resta l'ora della persona anche quando cambia l'ora legale.
- **L'esecuzione sotto l'elenco**: una `Card size="sm"` con quando, quanto è durata, dove è andato il risultato e l'esito. Se Eve si è fermata a chiedere, la domanda in un `Alert inset warning`, le risposte proposte `outline sm` e una risposta libera con "Send answer" giallo, che in questo stato prende il giallo a "New schedule". Dopo la risposta: `Badge info` "Answered" e un `Alert inset success` con la risposta; si mostra prima l'esecuzione che aspetta, altrimenti l'ultima.
- **Nuova e modifica** nello stesso `Dialog` (fuoco sul testo): cosa deve fare Eve, ogni quanto, il giorno (attivo solo per "ogni settimana"), l'ora, dove inviare, "Ask before acting". Un errore di campo sta sotto il campo e sparisce appena il campo cambia. Elimina dal menu della riga chiede conferma con `AlertDialog destructive` e suggerisce di spegnerla invece.
- **Senza agente, per ora**: le esecuzioni le scrive chi esegue le pianificazioni, collegato all'agente in un passo a parte; per questo il menu non ha ancora "Run now" (la tavola lo mostra).

## Browser (D1, D2, D3)
- **Una sessione è di una persona**: la apre l'agente da una chat quando Eve deve lavorare in un browser o su un desktop; chi non è la sua persona riceve la pagina non trovata. Nessuna voce nella sidebar: si arriva dalla chat.
- **D1** riempie il pannello sotto la barra superiore: la conversazione nella colonna di 768px a sinistra, il pannello dello schermo a destra (480px da 768px; sopra la conversazione sul telefono) con dispositivo e stato come `Badge` (`info` al lavoro, `warning` aspetta te, `success` fatto, `secondary` fermo), dove si trova, lo schermo, "Take over" `outline` e gli screenshot fatti finora; uno screenshot si apre con "Back to live", il pannello si può far galleggiare. Una sessione nuova chiede dove lavorare (`SegmentedControl` Auto, Browser, Desktop), salvato prima del primo passo.
- **Scrivere** aggiunge il turno e rimette Eve al lavoro; Stop la ferma finché non si scrive di nuovo.
- **D3**, la domanda di Eve, sta dopo l'ultimo turno: opzioni del `Questionnaire` in una `Card`, una risposta propria se Eve la accetta, "Send answer" giallo, "Skip" quando si può saltare; dopo la risposta la carta si chiude e la mostra.
- **D2**, prendere lo schermo: "Take over" crea un link che vale 15 minuti, una volta, solo per la sua persona (il server tiene solo l'impronta del token). La pagina dice cosa serve e i passi, poi "Take over" giallo, "Hand back to Eve" e "Cancel task" (che ferma Eve e torna alla sessione); un link scaduto lo dice con "Open the chat".
- **Cambiato dalla tavola**: lo schermo dal vivo e le immagini degli screenshot arrivano con il browser dell'agente (passo a parte, servizio a pagamento); fino ad allora lo schermo è il disegno della tavola e gli screenshot hanno ora ed etichetta.

## Chiamata vocale (C1, C2)
- **Una voce del gruppo Chat** ("Voice call", icona `mic`), per tutti. La pagina riempie il pannello sotto la barra superiore, come una conversazione: colonna centrata, testata della chiamata con il tempo sul limite (10 minuti) come barra, trascrizione, `ConversationBar` in fondo con muto, tastiera e fine.
- **Prima di chiamare** un solo passo: "Start call", che chiede il microfono al browser. Microfono negato: uno stato vuoto che dice dove consentirlo, con "Try again". Al limite la chiamata finisce da sola e un `Alert` lo dice; la durata la conta il server, mai oltre il limite.
- **Non configurata**: uno stato vuoto che dice cosa manca. Il modulo Voice spento in Funzioni (H2): al proprietario o all'amministratore "Open Capabilities" `outline`, a un membro di chiederlo e "Open the chat". Il motore vocale del deployment assente: lo dice, con "Open the chat". Nessun bottone di chiamata finché manca qualcosa.
- **Cambiato dalla tavola**: il motore vocale (microfono verso il modello e risposte di Eve, l'approvazione a voce di C2) è il passo dell'agente; fino ad allora ogni deployment mostra lo stato non configurato e gli stati della chiamata si vedono sulle tavole.

## Supporto (K1, K2, K3)
- **Il modulo Customer support** (Funzioni, H2) accende le tre pagine. Spento, K1 e K2 mostrano uno stato vuoto (`inbox`) che dice cosa farebbe: al proprietario o all'amministratore "Open Capabilities" `outline`, a un membro di chiederlo. Nella sidebar "Support" (`inbox`) sta nel gruppo Work e tiene accesa anche la pagina degli ordini; "Support settings" (`ticket`) sta in Admin. K1 e K2 sono per tutti nel workspace, K3 solo per proprietari e amministratori (gli altri ricevono la pagina non trovata).
- **K1, la console**: a sinistra la coda (416px da 1024px) con chi aspetta una persona per primo, poi chi è con una persona, poi chi sta ancora parlando con Eve, ognuno dall'attesa più lunga; lo stato è un `Badge` (`warning` ti serve, `info` con uno specialista, `secondary` Eve risponde, `success` risolta). A destra la conversazione: perché Eve l'ha passata in un `Alert warning`, i messaggi (cliente a sinistra `muted`, Eve `outline` e la persona `secondary` a destra), l'interruttore "Take over". Acceso, Eve tace e il riquadro di risposta si apre: "Send reply" giallo manda le parole così come sono, a nome di chi scrive, e il riquadro si svuota. Una conversazione presa da un'altra persona dice chi la tiene, con l'interruttore spento e nessuna risposta. "Resolve" `outline` la chiude; "Resolved" in testata mostra le risolte, in sola lettura, con "Back to the queue". Un cambio rifiutato (presa da un altro un attimo prima) lo dice in un `Alert destructive` sopra la coda.
- **K2, gli ordini**: la ricerca per email o numero d'ordine sta nell'indirizzo (`?q=`), il numero dell'ordine scelto anche (`&order=`). Per l'ordine scelto la `Card` "What Eve may do" dà ogni risposta (`success` sì, `destructive` no, `warning` serve un'approvazione) con il motivo scritto: annullare solo finché è in magazzino, l'indirizzo dopo la spedizione solo se la policy lo consente, il reso nella finestra dopo la consegna, il rimborso da sola fino al limite e sopra deciso dal team o dal proprietario. Le stesse risposte le darà Eve, da una sola funzione.
- **K3, le regole**: un modulo sola pagina, "Save changes" giallo salva tutto insieme e va nel registro delle modifiche (H5); un campo sbagliato lo dice in un `Alert destructive` in cima. Il sistema dei ticket scelto apre la riga del suo indirizzo, a tutta larghezza: la casella dell'assistenza o l'indirizzo `https` dell'help desk. "Test now" prova il sistema come sta nel modulo: Eve's own queue funziona sempre, la casella si controlla nella forma (una email di prova passerebbe da un servizio a pagamento), l'help desk riceve una POST di prova a un indirizzo pubblico, senza redirect, entro cinque secondi. Il risultato vale per il sistema e l'indirizzo provati.
- **Cambiato dalla tavola**: le conversazioni e gli ordini li scrivono i canali e il negozio, passo dell'agente collegato a parte; fino ad allora la coda è vuota finché non arrivano. Una risposta della persona resta nella conversazione e parte sul canale del cliente con quel passo.

## Fonti (F6)
- **Solo proprietari e amministratori**: la pagina è dell'amministrazione della conoscenza; un membro riceve la pagina non trovata, come per le altre pagine di gestione.
- **Elenco**: da 768px `Table appearance="card"` (fonte con icona del tipo e indirizzo, elementi, chi la vede, ultima lettura, stato); sotto 768px una `Card size="sm"` di righe-bottone. Lo stato è un `Badge`: `success` aggiornata, `info` con la rotella mentre legge, `destructive` da sistemare, `outline` in attesa della prima lettura, `secondary` in pausa. Una riga apre la fonte in un `Dialog`.
- **Una fonte in errore** va in cima in un `Alert destructive` con il motivo scritto da chi legge e "Try again" `outline sm`, che la rimette in attesa.
- **Add source** giallo in testata (nello stato vuoto è l'azione dell'`Empty`): un `Dialog` con il tipo (`Select`), l'indirizzo (solo `https`, senza credenziali; per Notion una pagina di notion.so), il nome e chi la vede (`SegmentedControl` Tutti, Proprietari e amministratori). Notion passa dalla connessione Notion di chi la aggiunge e i canali da Slack: senza, un `Alert soft-tone` manda a Integrazioni e "Add source" resta spento.
- **La fonte aperta**: nome, chi la vede e l'interruttore "Keep syncing" (spento è in pausa); "Remove source" `destructive-outline` a sinistra, a tutta larghezza sul telefono, chiede conferma in un `AlertDialog destructive`. Le citazioni restano finché la fonte c'è e se ne vanno con lei.
- **Sotto l'elenco** la riga verso Documenti per i file caricati dalle persone e la `Card` delle citazioni degli ultimi sette giorni (la frase, la fonte, chi ha chiesto, quando), che senza citazioni dice che arriveranno con le risposte.
- **Cambiato dalla tavola**: Google Drive non si offre ancora (manca la sua connessione); una fonte nuova parte "in attesa", perché leggere le fonti e scrivere le citazioni è il passo dell'agente, collegato a parte.

## Libreria (F7)
- **Di chi**: un file è del workspace (lo vedono tutti) o solo della persona ("Only you" nella riga sotto il nome); si sceglie caricandolo. Elimina chi l'ha caricato (o per cui Eve l'ha fatto) e, per i file del workspace, proprietari e amministratori; agli altri il menu non offre Delete.
- **Pagina**: "Upload" `outline` in testata (il giallo è nel dialogo), filtro `SegmentedControl` Tutti, Immagini, Documenti, Dati (i video solo in Tutti) e ricerca per nome a destra (`InputGroup`, 288px, a tutta larghezza sotto 768px). Una `Card size="sm"` per file, quattro colonne da 1536px, tre da 1024, due da 640: icona del tipo, nome troncato, formato e peso ("PNG · 1.4 MB") e data, menu (Open, Download, Open the chat se viene da una chat, Delete dopo un separatore); nel piede chi l'ha fatto (Eve con `sparkles`) e la chat.
- **Carica** in un `Dialog`: un file con `FileInputDropzone` (formati e tetto di 4 MB detti nel riquadro, il rifiuto sotto il campo prima di caricare), "Who can see it" `SegmentedControl` Workspace / Only me con la frase che lo spiega, "Upload" giallo.
- **Apri** apre nel browser solo i formati che non eseguono nulla (immagini tranne SVG, PDF, testo, video); gli altri si scaricano. Elimina chiede conferma con `AlertDialog destructive`.
- **Vuoto**: "Upload" giallo. Filtro o ricerca senza risultati: stato vuoto con "Clear filters" `outline`.
- **I byte** stanno in Postgres (tabella a parte, tetto di 4 MB): nessun servizio di archiviazione a pagamento; un altro archivio può prenderne il posto dietro le stesse funzioni.

## Contesto del marchio (F8)
- **Due colonne da 1024px**: a sinistra il documento in una `Card size="sm"` (versione, quando e chi nella descrizione; le sezioni Tono di voce, Parole da usare ed evitare, Pubblico, Regole visive con il titolo come `eyebrow` e un `Separator` tra l'una e l'altra; una sezione vuota non compare), a destra le versioni (320px): `Item` per versione con data, autore e cosa è cambiato, "Current" `Badge success`, "Restore" `outline sm` sulle altre.
- **Una versione non si riscrive mai**: Modifica e Restore aggiungono una versione (il ripristino dice "Restored version N"); nessuna conferma serve, perché nulla si perde.
- **La proposta di Eve** sta sopra il documento in una `Card size="sm"` con il motivo, "Waiting for approval" `warning` e, per sezione cambiata, un `CodeBlock` con la riga tolta e quella aggiunta; "Discard" `outline` e "Approve and save" giallo. Approvata, diventa la versione successiva e porta "Approved by {name}" nella cronologia.
- **Scrivere** in un `Dialog` largo (fuoco sul primo campo): le quattro sezioni come `Textarea`, "What changed" (non alla prima versione). Almeno una sezione deve dire qualcosa: l'errore sta sotto l'ultima sezione e sparisce scrivendo.
- **Vuoto**: "Write it" giallo; "Draft it with Eve" `outline` accanto arriva con il collegamento all'agente (la tavola lo mostra). Per i membri: niente azioni e una frase che dice chi può scriverlo.
- **Ruoli**: proprietari e amministratori scrivono, ripristinano e decidono le proposte; i membri leggono il documento, perché scrivono anche loro a nome dell'azienda.

## Lavori in corso (F11)
- **Di chi**: i lavori che attraversano più chat sono della persona, nel workspace in cui ha chattato; li scrive Eve mentre lavora (collegamento all'agente ancora aperto), la persona li legge, apre le chat e fa dimenticare.
- **Pagina**: filtro `SegmentedControl` In corso (tutto tranne i conclusi) / Tutti con il conteggio a destra, poi una `Card size="sm"` per lavoro, tre colonne da 1280px e due da 768px: nome, ultimo tocco e quante chat, stato come `Badge` (`info` in corso, `warning` aspetta te, `secondary` in pausa, `success` concluso), dove si trova, il prossimo passo con la freccia, "Forget" `ghost sm` e "Open chats" `outline sm` (va all'ultima chat; non c'è se non ha chat).
- **Dimentica** chiede conferma con `AlertDialog destructive` e dice che le chat restano.
- **Vuoto**: "Start in a chat" giallo porta alla chat. Filtro "In corso" senza nulla di aperto: stato vuoto con "Show all" `outline`.

## Knowledge (N1-N11)
- **Documenti (N1)**: testata con "Upload" (il solo giallo; nello stato vuoto passa all'azione dello stato vuoto e sparisce dalla testata), "Ask" `outline` e, per proprietari e amministratori, un `DropdownMenu` `outline icon` con Coda di indicizzazione e Impostazioni. Da 1024px una colonna cartelle di 240px a sinistra: etichetta FOLDERS come quelle dei gruppi, "All documents" poi le cartelle come `Item size="xs"` link con il conteggio a destra, quella aperta `muted` con `aria-current`, un lucchetto per le cartelle riservate, "New folder" `ghost sm` in fondo (e "Who can see" per la cartella aperta). Sotto 1024px le cartelle diventano un `Select` sopra i filtri. Filtri: ricerca (`InputGroup` con `search`), etichetta e stato (`Select` da 160px, metà riga ciascuno su telefono), tutti nell'indirizzo. Elenco: `Table appearance="card" cellAlign="middle"` (nome come `Button variant="link"` verso il dettaglio, cartella, stato, aggiornato, visibile a, menu della riga); sotto 768px una `Card size="sm"` di `Item`. Filtri senza risultati: stato vuoto con "Clear filters".
- **Stato di un documento**: `Badge` nel tono: `success` pronto, `info` in lettura, `outline` in coda, `destructive` non riuscito. Mai giallo.
- **Note informative** (come cerca la ricerca, un documento in lettura): `Alert variant="primary"`, mai il tono di default che colora l'icona del giallo del marchio.
- **Carica (N2)**: `Dialog` con `Tabs` `line` File, Link, Incolla testo; per i file un `FileInputDropzone` con "Browse" e l'elenco dei file scelti; sotto, cartella (`Select` a tutta larghezza), visibilità (`SegmentedControl` Workspace / Solo io: la tavola aveva "Team", che non esiste) ed etichette separate da virgole. File troppo grande o di un formato che non sappiamo leggere: `FieldError` sotto il campo, prima di caricare. Primario "Upload N files", "Add link" o "Add text".
- **Dettaglio (N3)**: il ritorno "Documents" `ghost sm` sopra il titolo, sotto il titolo cartella, visibilità ed etichette. Azioni: "Who can see" `outline` (proprietari e amministratori), "New version" (un `FileInputTrigger`, solo per i file) e un menu con Apri la pagina d'origine, Re-index, Elimina. Due colonne da 1024px: a sinistra la `Card` Testo con il testo letto reso da `KnowledgeNoteBody` (i primi 8000 caratteri); a destra tre `Card size="sm"`: Indicizzazione (stato, passaggi, ora; Re-index `outline` a tutta larghezza), Versioni (`Item` per versione, "Current" `Badge success`, Restore `ghost sm`), Pagine della wiki scritte da questo documento (la tavola diceva "Used in answers": le risposte non si registrano). Non riuscito: `Alert destructive` con il motivo e "Try again". L'anteprima della pagina PDF della tavola non c'è: oggi si leggono solo formati di testo.
- **Chi può vedere (N4)**: `Dialog` per proprietari e amministratori, per cartella, documento o pagina; `SegmentedControl` Workspace / Persone scelte con una frase su chi vede, poi le persone del workspace (non proprietari né amministratori, che vedono sempre) con `Checkbox`. Salva primario. La tavola aveva ruoli "Can view / Can edit" e team: oggi l'accesso è solo lettura e non ci sono team.
- **Coda (N5)**: la nota sulla ricerca (parole sole, o anche significato con il modello), il filtro `SegmentedControl` Tutti, In coda, In lettura, Pronti, Non riusciti con i conteggi (la tavola aveva `Tabs` senza pannelli), un `Alert destructive` con il primo motivo e "Retry failed" `outline`, poi la tabella documento, stato, avanzamento (passaggi, In attesa, o Retry `ghost sm`), aggiornato. "Re-index all" `outline` in testata chiede conferma con un `AlertDialog`.
- **Chiedi (N6)**: colonna di 768px. Il campo in alto (`InputGroup` con `text-search`, primario "Ask"), la domanda nell'indirizzo (`?q=`), poi i passaggi trovati: una `Card size="sm"` per passaggio con `[1]` in `font-mono`, il documento, la versione come `Badge outline`, "Open" `ghost sm`, il testo del passaggio e come è stato trovato (parole, significato). Prima della domanda: stato vuoto e la nota sulla ricerca. Niente trovato: stato vuoto "Nothing in your documents answers this" con "Go to documents". Mai "un documento corrisponde ma non puoi aprirlo": chi non può aprire un documento non deve sapere che esiste (difetto della tavola, corretto). La risposta scritta da Eve con le citazioni arriva con il collegamento all'agente.
- **Impostazioni (N9)**: due `Card` affiancate da 1024px. Fonti: Caricamenti "On" `Badge success`; Drive, Contentful, Sanity "Not connected" `Badge outline` (la sincronizzazione arriva con le integrazioni, niente "Connect" che non porta da nessuna parte). Indicizzazione: dimensione dei passaggi (`Select`: piccoli, medi, grandi), versioni conservate (`Select`), il modello di embedding in sola lettura (dalle variabili d'ambiente, mai una chiave sulla pagina) con la nota se è spento o incompleto; Save primario nel piede.
- **Pagine per proprietari e amministratori** (N5, N9) aperte da altri: lo stato vuoto con il lucchetto e "Go to documents".
- **Wiki (N7)**: testata con "Graph" `outline` e "New page" (il solo giallo; nello stato vuoto passa all'azione dello stato vuoto). Sopra, le pagine nuove proposte da Eve in una `Card size="sm"`: un `Item` per proposta con `sparkles`, il motivo, Reject `ghost` e Approve `outline` (l'approvazione non è l'azione principale della pagina). Poi la ricerca per titolo (`InputGroup` con `search`, `max-w-md`) e le pagine raggruppate per prima etichetta, una `Card size="sm"` per gruppo (le senza etichetta in fondo), tre colonne da 1280px, due da 768px. Ogni pagina è un `Item` link con "Updated {when}" o "Updated by Eve {when}" e i `Badge`: Draft `outline` tratteggiato, Needs update `warning`, proposte `violet`. Mai il giallo sugli stati.
- **Pagina (N11)**: il ritorno "Wiki" `ghost sm`, titolo, riga con aggiornamento, visibilità ed etichette, poi i `Badge` di stato. Azioni: Edit `outline`, Publish primario solo per le bozze, menu con Apri nel grafo, Chi può vedere (proprietari e amministratori), Elimina (`AlertDialog`). Due colonne da 1024px, a destra 368px (sotto i 20em un `CardAction` scende sotto il titolo: a 320px "Open graph" e "Find links" andavano a capo). A sinistra: una fonte cambiata è un `Alert warning` con il documento; il testo reso da `KnowledgeNoteBody`, senza il primo titolo se ripete quello della pagina; le Fonti con la versione citata e "Now version N" `warning`. A destra, `Card size="sm"`: Backlinks (con il passaggio che cita, in testo semplice), Menzioni senza collegamento (Link `ghost sm`), Grafo locale (`KnowledgeGraph variant="local"`, 224px, "Open graph"), Eve suggerisce ("Find links", la modifica proposta con Review, i collegamenti proposti come "Link to {page}" con la frase e il motivo, Dismiss icona e Add), Cronologia (Current `success`, Restore `ghost sm`).
- **Editor (N8)**: colonna di 768px. La modifica proposta da Eve sopra il modulo: `Card size="sm"` con "Waiting for review" `violet`, il motivo e il confronto riga per riga in `CodeBlock tone="status"` (righe aggiunte e tolte segnate dal primitivo, senza prefissi a mano), Reject e Approve `outline`. Il modulo: titolo, testo in Markdown (`Textarea` 14 righe), le etichette separate da virgole, la visibilità per le pagine nuove; Save o Create page primario. Scrivendo `[[` compaiono le pagine da collegare in una sezione `bg-muted` sotto il testo (mai una card nella card), Tab o Invio sceglie la prima.
- **Grafo (N10)**: ricerca, `ToggleGroup` Pages, Documents, Tags (le etichette spente all'inizio), Depth 1, 2, 3, All quando un nodo è a fuoco. Il grafo in una `Card` a sinistra, a destra il nodo scelto: tipo e collegamenti, i vicini (un vicino una volta sola anche se il collegamento va nei due sensi), Open, Focus, Show all. Il grafo segue «Grafo della wiki» qui sotto; un clic sullo sfondo toglie la scelta. `?focus=` apre su un nodo. L'indirizzo è /knowledge/wiki/graph: `new` e `graph` sono riservati e una pagina non li prende mai come indirizzo.
- **Il wiki e l'agente**: oggi Eve non scrive ancora. Proposte, modifiche e collegamenti arrivano dagli strumenti dell'agente (attività aperta "collegare l'agente"); la pagina mostra ciò che c'è e chi l'ha scritto.

## Grafo della wiki (`KnowledgeGraph`)
Il componente di N10 (grafo completo, `variant="full"`) e di N11 (grafo locale, `variant="local"`). Riferimento di qualità la vista a grafo di Obsidian: si legge a ogni zoom e il vicinato si accende al passaggio. Disegno, impaginazione e posa delle etichette sono nostri (`knowledge-graph-model.ts`).
- **Superficie**: il grafo sta in una `Card`; ciò che deve coprire una linea prende il colore della carta (`--graph-surface`, di base `--card`), così funziona uguale in chiaro e in scuro.
- **Nodi**: pagine cerchi, documenti quadrati (raggio 2px) `info`, etichette rombi `violet`. Una pagina con 3 collegamenti o più è `foreground`, le altre `muted-foreground`; una pagina senza collegamenti è un cerchio vuoto con filo `muted-foreground`. Raggio 4.5px + √collegamenti × 1.6 (al massimo +6) nel completo, 3.5px + √n (al massimo +3) nel locale, 3.5px di base sopra i 150 nodi. Ogni forma ha un bordo di 1.5px nel colore della carta che la stacca dalle linee.
- **Stati del nodo**: da aggiornare, anello `warning` 1.5px a 2.5px dal bordo; bozza, anello tratteggiato `muted-foreground`; scelto (e la pagina aperta, nel locale): un disco morbido `foreground` al 12% con un filo al 35%, 6px oltre il bordo; focus da tastiera: anello `ring` 2px fuori da tutto, mai confondibile con la scelta (in chiaro `ring` è il colore del testo); al passaggio il nodo cresce del 20% con i suoi anelli. Il nodo scelto e la pagina del grafo locale non si spengono mai.
- **Linee**: diritte, 1px, arrotondate, si fermano 2px prima della forma; [[wikilink]] piene, fonti ed etichette tratteggio 3/3. `muted-foreground` al 50% (38% sopra 60 linee, 28% sopra 200). Due pagine collegate nei due sensi sono una linea sola. Con un nodo acceso le sue linee passano a `foreground` 75% e 1.5px, sopra le altre, che scendono al 12%.
- **Etichette**: 12px, su una pastiglia del colore della carta al 90% (raggio 4px, 5px di margine) che copre le linee sotto. Il posto si sceglie fra otto attorno al nodo, prima sotto e centrata: il primo che non tocca altre etichette, non sta a meno di 7px da un altro nodo (sembrerebbe sua), resta nella cornice e fuori dai controlli, con meno linee attraversate. Senza un posto così l'etichetta non si disegna; solo quella del nodo in mano (passato, scelto, a fuoco, la pagina del locale) si disegna comunque, sopra le altre. Testo `muted-foreground`; `foreground` peso 500 per il nodo in mano, i vicini e i risultati della ricerca. Troncate a 28 caratteri con "…", intere sul nodo in mano. Al passaggio le etichette restano dove erano, se il posto è ancora libero.
- **Quali etichette** (`labels="auto"`): nel locale e nei grafi fino a 24 nodi tutte; nei grafi più grandi i nodi più collegati (il 15% in cima, almeno 3 collegamenti) e tutte da zoom 1.5×; sempre il nodo in mano, i suoi vicini e i risultati della ricerca. Un nodo spento non ha etichetta.
- **Acceso e spento**: passare, scegliere o raggiungere un nodo con la tastiera accende lui e i vicini; gli altri nodi scendono al 25%. La ricerca accende i nodi trovati e spegne gli altri. Transizioni `--duration` con `--ease`; con il movimento ridotto nessuna.
- **Impaginazione**: disposizione a forze, deterministica nello stesso browser, calcolata solo nel browser (un'ultima cifra diversa fra server e browser darebbe un altro disegno). Segue la forma della cornice in tre passi (larga, quadrata, alta: sul telefono il grafo riempie la cornice alta). Le pagine senza collegamenti stanno su un anello arrotondato attorno alle altre. Si adatta alla cornice tenendo conto dello spazio delle etichette ai bordi; due o tre nodi non si stirano (una linea resta sotto i 190px, 120px nel locale).
- **Zoom e spostamento** (solo `full`): trascinare lo sfondo sposta, rotella e pizzico ingrandiscono attorno al puntatore (da 0.3× a 6×), un clic sullo sfondo toglie la scelta. Controlli in basso a destra, `Button secondary`: in colonna `icon-sm` da 32px su desktop, in riga `icon-lg` da 48px sotto i 480px di larghezza, con il grafo sopra la riga. Icone `plus`, `minus`, `maximize` (FullScreen di Hugeicons, quattro angoli). I controlli e la tastiera planano in 200ms.
- **Tastiera**: un solo punto di Tab per tutto il grafo (il nodo scelto, la pagina del locale o il più collegato); le frecce vanno al nodo più vicino in quella direzione, Home torna al punto di partenza, Invio apre, Spazio sceglie, Esc toglie la scelta, + − 0 ingrandiscono, riducono e adattano. Il nodo raggiunto viene portato dentro la cornice. Ogni nodo è un bottone con nome, tipo, numero di collegamenti e stato; la descrizione del grafo spiega i tasti.
