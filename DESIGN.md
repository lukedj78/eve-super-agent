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
    destructive: "#ff6467"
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
- **Stati con colori propri**: ok `success`, attesa `warning`, errore `destructive`, info `info`. Niente giallo per "in attesa".
- Superfici piatte con bordo sottile (1px `border-muted`) al posto delle ombre; carte 12px, controlli 6px.
- Tipografia a un solo peso (400) con gerarchia data da dimensione e spaziatura; titoli grandi con interlinea stretta; etichette piccole maiuscole con letter-spacing 0.05em.
- Tema scuro Mercury: tela `#171721`, carte `#1e1e2a`, testo `#ededf3`; l'azione principale resta il giallo neon `#e4f222` con testo `#0c0a08` (scelta di Luca), come nel tema chiaro.
- Focus ring 2px con offset 2px; densita' con `data-density='compact'`; movimento 160ms, ridotto da `--motion-speed`.

## Mappa sulle variabili ui-agent
`--page/--background/--card/--popover/--foreground/--muted-foreground/--border/--border-muted/--ring/--brand/--primary/--selected/--destructive/--success/--warning/--info/--violet` e i loro `-foreground`/`-soft` come da `docs/ui-agent-registry/base.json`. Le varianti `-soft` si ricavano con 12% di opacita' del colore di stato.

## Contrasto
Testo `#0c0a08` su `#e4f222` e su bianco supera 15:1; `#6d6c6b` su bianco ~5:1 (AA). Nel tema scuro `#c3c3cc` su `#171721` ~9:1 e `#0c0a08` su giallo `#e4f222` ~17:1.

## Componenti agente
L'item `agent` fornisce bridge, conferma azioni (confirm-store/confirm) e dipende da alert, alert-dialog, button e `@ui-sdk/react`. La conferma di azioni sensibili usa il bottone primario (giallo in entrambi i temi).

## Pagine di accesso (A1-A11)
- **Split**: pannello del marchio (Mercury scuro, fondo `card` con filo `border-muted`) a 5/12 della larghezza, form a 7/12; sul telefono il pannello diventa una fascia sopra il form (marchio, hub piccolo, promessa).
- **Hub Eve**: disegno nostro (`components/auth/eve-hub.tsx`), cerchio giallo con "Eve" e i sei strumenti sui raggi; decorativo.
- **Card `size="lg"`** (la carta d'accesso): larga fino a 480px, 40px di padding (32px sotto 640px), titolo a `heading-sm` 24px, descrizione a `body`, parti a 32px; `phone="bare"` toglie la cornice sotto 768px.
- **Controlli `size="lg"`**: bottoni e campi alti 48px; il campo `lg` ha 16px di padding orizzontale.
- **Separatore "oppure"**: `FieldSeparator` (due fili `border-muted`, testo `muted-foreground` 14px al centro), mai `Separator` con il testo dentro.
- **Errori**: quello di un campo sotto il campo (`Field invalid` + `FieldError`, bordo `destructive`); gli altri in `Alert inset` (tinta del tono, senza bordo, dentro la carta). Il bottone primario non si disabilita: un giallo spento sembra rotto, l'errore dice cosa manca.
- **Caricamento**: `Button pending` (spinner al posto dell'etichetta) sull'azione in corso, l'altra azione disabilitata.
- **Codice**: `InputOTP stretch`, le sei caselle occupano tutta la larghezza della carta.
