# capabilities

The optional modules (PRD US-5, tasks T-19 and T-20). One folder per module, each with:

- `manifest.ts`: `defineCapability({ id, instructions, needs?, evalTarget, tools })`. Each tool is named
  `<module>_<what it does>` and says which kind of action it is (`send`, `post`, `pr`, `merge`, `spend`, `browser`,
  `delete`, `read`), with the sentence a person approves. The agent puts it under the workspace's approval policy (H4)
  when it mounts it, so a module cannot ship a tool that skips approval.
- `tools/`: the tools' code, imported by the manifest.
- `evals/`: the module's evals (`*.eval.ts`). The eval harness copies them under `apps/agent/evals/<module>/`, so H11
  counts them for the module, and runs them with every module on.

`index.ts` is the product's manifest: the modules it ships. A new module is a folder and one line there; nothing else
changes.

**Every module is off by default.** A module that is off adds no tool and no instruction: the agent offers a module's
tools only when the deployment ships it and an owner or admin turned it on for the workspace (H2). A caller with no
workspace (the local stand-in) gets none, unless `EVE_DEV_MODULES` (`all`, or ids separated by commas) turns some on;
that variable is never read for a signed-in workspace.

Evals call the agent's model, so they never run in CI: `pnpm --filter @eve-super-agent/agent eval`, or one module with
`pnpm --filter @eve-super-agent/agent eval browser`. `eval:list` lists them without running anything.
