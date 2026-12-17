# Item ui-agent da installare: proposta per il sì di Luca

Stato: **proposta, niente di questo è ancora installato** (oltre a `base`, `agent`, `button`, `alert`, `alert-dialog`, già presenti).
Regola di dev-flow (registry-intake): un solo sì per l'elenco, poi `approve` e `install` di ogni item con snapshot hashato.
Verificato con `check_ui_registry.py items` sul registry live (`@ui-sdk/*` 0.1.0-beta.25, forma monorepo): **pulito**, 58 item.

## Lotto A: fondamenta (42 primitive, `registry:ui`)

Servono a shell, accesso, chat, impostazioni e admin (schermate A, B, G, H, J, L, M del wireframe).

- Campi: `input`, `textarea`, `label`, `field`, `input-group`, `input-otp` (A8 codice a sei caselle), `password-input`, `checkbox`, `radio-group`, `switch`, `select`, `combobox`, `toggle`, `toggle-group`, `segmented-control`
- Navigazione: **`sidebar`** (ha tre varianti, tra cui `inset`, e tre modi di comprimersi con il pulsante: è la sidebar inset UI SDK che hai chiesto, non serve un blocco a parte), `tabs`, `breadcrumb`, `command`, `page-header`
- Overlay: `dialog`, `drawer`, `sheet`, `popover`, `tooltip`, `dropdown-menu`, `toast`
- Contenuto: `card`, `table`, `data-table`, `badge`, `avatar`, `item`, `kbd`, `typography`, `separator`, `scroll-area`, `collapsible`
- Stati: `empty` (L1), `skeleton` (L2), `spinner`, `progress`

## Lotto B: schermate MVP (16 item, 15 blocchi e componenti)

| Schermata | Item |
|---|---|
| B1, B2 chat e conversazione | `chat-01`, `message`, `message-scroller`, `bubble`, `attachment`, `conversation-bar` |
| B5 parti del messaggio, tracce, codice | `trace`, `code-block` |
| B6 carta di approvazione | `approval-card-01`, `agent-approval-variant-01` |
| B8 domanda con scelte | `questionnaire-01`, `choice-cards-01` |
| A1, A3, A11 accesso (slot immagine neutro, M-22 resta aperto) | `login-01`, `signup-01`, `forgot-password-01` |
| G, H impostazioni e admin | `settings-list-01` |

## Fuori da questo sì

I moduli successivi (voce, browser agent, factory, supporto, grafici `chart-*`, kanban, gantt, mappe) si chiedono quando si arriva a quel modulo.

## Item che il registry elenca ma non pubblica (404)

Non installabili finché chi mantiene ui-agent non li ripubblica (regola U8): `sidebar-08`, `agent-home-01`, `agent-run-01`, `agent-approval-01`, `agent-activity-01`, `agent-connectors-01`, `agent-result-01`, `agent-settings-01`, `agent-work-panel-01`, `login-02` a `login-06`, `signup-02` a `signup-06`, `two-factor-01`, `verify-email-01`, `reset-password-01`, `invite-01`, `error-01`, `page-not-found`, `notifications-01`, `settings-02`.
Quelli che toccano il nostro wireframe: accesso a due colonne con immagine (`login-02`, `signup-02`), codice di verifica (`two-factor-01`, `verify-email-01`), inviti (`invite-01`), pagina 404 (`error-01`), e le schermate agente 01. Per ora si coprono con gli item sopra; se vuoi quelli, vanno ripubblicati nel registry.
