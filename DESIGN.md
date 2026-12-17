---
name: eve-super-agent
description: Tema "Paper" di ui-agent (UI Agent Lab), derivato dall'item registry `base`. Monocromatico, neutro, con colori semantici per stato.
source: https://ui-agent-lab.vercel.app/r/base.json (snapshot in docs/ui-agent-registry/)
colors:
  light:
    page: "#f5f5f5"
    card: "#ffffff"
    foreground: "#0a0a0a"
    muted-foreground: "#636363"
    border: "#8a8a8a"
    border-muted: "#e5e5e5"
    ring: "#707070"
    brand: "#171717"
    primary: "#0a0a0a"
    destructive: "#c8000a"
    success: "#116a33"
    warning: "#87520a"
    info: "#1d5fb8"
    violet: "#6a3fc0"
  dark:
    page: "#0a0a0a"
    card: "#171717"
    popover: "#1f1f1f"
    foreground: "#fafafa"
    muted-foreground: "#a1a1a1"
    border: "#7a7a7a"
    border-muted: "#2b2b2b"
    ring: "#8f8f8f"
    brand: "#e5e5e5"
    primary: "#fafafa"
    destructive: "#ff6467"
    success: "#4ade80"
    warning: "#fbbf24"
    info: "#60a5fa"
    violet: "#b197fc"
  chart: ["#171717", "#2563eb", "#0f766e", "#b45309", "#7c3aed"]
typography:
  font-sans: "'Geist Variable', 'Inter Variable', ui-sans-serif, system-ui, sans-serif"
  font-mono: "'Geist Mono Variable', ui-monospace, monospace"
  sizes: { caption: 12px, body: 14px, subheading: 18px, heading-sm: 24px, heading: 30px, heading-lg: 36px, display: "clamp(36px, 6vw, 48px)" }
  weights: { regular: 400, control: 500, label: 500, heading: 600 }
rounded: { check: 4px, sm: 6px, input: 8px, pill: 8px, surface: 14px }
spacing: { base: 4px, page-max-width: 1280px, page-gutter: 24px }
motion: { duration: 160ms, ease: "cubic-bezier(0.2, 0, 0, 1)", ease-out: "cubic-bezier(0.22, 1, 0.36, 1)" }
---

# DESIGN.md — eve-super-agent

Fonte unica: item `base` del registry shadcn **ui-agent** (UI Agent Lab). Usare sempre i componenti shadcn del registry (`https://ui-agent-lab.vercel.app/r/<item>.json`), con gli item `base` e `agent`; nessun componente custom se ne esiste uno equivalente.

## Principi
- Interfaccia monocromatica neutra (Paper); il colore compare solo per stato (success, warning, info, destructive) e per i grafici.
- Light e dark entrambi supportati tramite le variabili CSS del `base`; non definire token propri.
- Superfici arrotondate (14px), controlli 8px, focus ring 2px con offset 2px.
- Densità regolabile con `data-density='compact'`.
- Movimento breve (160ms), da ridurre con `--motion-speed`.

## Token
I valori completi (light/dark, tipografia, raggi, ombre) sono nello snapshot `docs/ui-agent-registry/base.json`; in caso di divergenza vale lo snapshot.

## Componenti agente
L'item `agent` fornisce bridge, conferma azioni (confirm-store/confirm) e dipende da alert, alert-dialog, button e `@ui-sdk/react`.
