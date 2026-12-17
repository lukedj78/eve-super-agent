# Eve Super Agent

## Overview

A single multi-tenant product template built on [eve](https://eve.dev) (Vercel's filesystem-first agent framework) that
collects every capability shown by the 23 official eve templates as modules that are present but switched off, enabled
through a manifest. It is the starting point from which new eve products are created. The reference profile is a
multi-tenant product: one deploy serves many customers, each with their own plan, data and permissions.

Source of the brief: `docs/analysis.md` (analysis of the 23 templates, 17 December 2026), plus the owner's decisions in the
project chat.

## Audience

- **Primary: the owner**, building eve-based products and wanting to start each one from a complete, safe base instead of from
  a blank folder. <!-- Assumed: derived from the brief, not stated as an audience answer -->
- **Secondary: the end users of those products** (tenant admins and members) who talk to the agent on web, voice and
  other channels. `<TBD — needs user input: who the first real product built from this template is for>`

## Problem & current alternatives

The 23 eve templates each show one slice (web chat, voice, memory, Slack, software factory, commerce, data analyst, ...).
A real product needs several of them together, with multi-tenancy, approvals and a coherent UI, and no template combines
them. Today the options are to pick one template and bolt features on by hand, or to start from an empty `instructions.md`.
`<TBD — needs user input: the problem in the owner's own words>`

## Value proposition

One template with every eve capability behind a manifest switch, built tenant-safe by default and styled only from the
ui-agent registry (shadcn on UI SDK), so a new product starts by turning modules on, not by porting code.

## Success criteria (6 months)

- `<TBD — needs user input>` Proposed for discussion: a new product reaches a deployed first version by enabling modules
  and writing only domain files; at least three presets (Product, Company, Personal) run from the same code.

## Decisions already taken (17 December 2026, by the owner)

- Reference profile: **product, multi-tenant**. Company and Personal become more permissive presets later.
- Web shell: **Next.js**.
- UI: **shadcn with UI SDK, only components and blocks from ui-agent-lab** (`https://ui-agent-lab.vercel.app`). No hand-made components.
- Method: **dev-flow** as the data structure and flow (`.workflow/meta.json`), with the owner's skills.
- Models and effort chosen per task type, one thread per goal.

## Out of scope

- The Nuxt shell of the Personal Agent template (only its agent side is taken).
- Making Company and Personal presets first-class before the Product profile works.
- Mobile (Expo) in the first phases; `packages/types` keeps the door open.
