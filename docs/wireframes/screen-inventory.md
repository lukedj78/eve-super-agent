# Screen inventory

States: L loading, E empty, Er error, S success. Routes are under `[locale]` (en, it).

## A — Access

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| A1 | Sign in | `/sign-in` | visitor | US-2 | Er |
| A2 | Sign up and create workspace | `/sign-up` | visitor | US-2 | Er |
| A3 | Accept invite | `/invite/[token]` | visitor | US-2 | Er |

## B — Chat

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| B1 | Chat with conversation list | `/chat` | member | US-1 | L, E, Er |
| B2 | Conversation (streaming, resume) | `/chat/[id]` | member | US-1 | L, Er |
| B3 | Approval card in the chat | `overlay` | member | US-3 | S, Er |
| B4 | Shared conversation (read only) | `/share/[id]` | member | US-1 | L, Er |

## C — Memory and settings

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| C1 | Personal memory | `/settings/memory` | member | US-4 | E |
| C2 | Team memory | `/settings/team-memory` | admin | US-4 | E |
| C3 | Profile and language | `/settings/profile` | member | US-1 | S |

## D — Admin

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| D1 | Members and invites | `/admin/members` | admin | US-2 | E |
| D2 | Capabilities (modules on and off) | `/admin/capabilities` | admin | US-5 | L |
| D3 | Model providers and keys status | `/admin/providers` | admin | US-6 | Er, S |
| D4 | Approval policy | `/admin/approvals` | admin | US-3 | S |
| D5 | Audit trail | `/admin/audit` | admin | US-3 | L, E |
| D6 | Confirm irreversible change | `dialog` | admin | US-3 | S |

## E — Edges

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| E1 | Not found | `/404` | visitor | US-1 | — |
| E2 | Error page | `/error` | visitor | US-1 | — |
