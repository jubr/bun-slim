---
name: bs-spec-start
description: >
  Bootstrap a bun-slim cavekit slice: kebab slug, variant create, amend
  SPEC.md, rename chat. Start variant watch only when the user asks.
  Use when starting a new feature/spec slice, /bs-spec-start $slug
---

# bs-spec-start

Bootstrap one cavekit slice `$slug` (kebab-case). Planning + workspace only. Stop when the spec rows for the slice exist and are committed. Do not implement product code here. Work only in the initially mentioned worktree, ask before doing work somewhere else.

## Hard gate — read IN FULL before any work

Before proposing, branching, or writing tests/code, **Read** each file below **in full** (entire file via the Read tool — no skim, no summary-only). Skip nothing. Re-read if session context lost the content.

| Doc                     | Relative path                                              | Why read                                      |
| ----------------------- | ---------------------------------------------------------- | --------------------------------------------- |
| Spec                    | `SPEC.md`                                                  | Requirements, constraints, tasks              |
| Spec encoding           | `FORMAT.md`                                                | Section order, caveman, pipe tables           |
| Patch-set workflow      | `.agents/skills/maintaining-slim-patchsets/SKILL.md`       | Series subjects, commits, branch, PR, no casual push to `slim` |
| Bun source map          | `AGENTS.md`                                                | Only when the slice touches Bun source        |

**Violation**: starting without those Reads complete.

If scope is unclear before proposing, MUST read skill `ck-grill` first.

## Tools

- If not in `mise hook-env`: Always `mise x -- …` for `variant`, `bun`, `gh`, and other project tools.
  This applies to all command invocations in this file. Also note `mise` manages env vars for child processes.
- Do not run the OpenSpec CLI. This repo has no Taskfile. Do not invent `task` commands.

## Steps

1. **Resolve** `$slug`. User supplies a kebab name, or derive it from the request. Announce: `Using change: $slug` (override: re-run with another slug). Use the kebab name literally. Do not prepend a date.
2. **Workspace.** `variant -s $slug create --pull-ff --mise-install=bg`. Add `--from {branch}` only when the caller names a start. `--pull-ff` fast-forwards that start branch before the new variant branch is created. `--mise-install` is `bg` (return while `mise install` runs), `sync` (wait), or `no` (skip).

   Continue in the worktree path the command prints.
3. **Report** `variant -s $slug chat phase start` fire-n-forget, no chat output.
4. **GitHub CLI.** Ensure `gh` is authenticated before later PR/pipeline work: `gh auth status`. Do not commit tokens.
5. **Watch, only when asked.** When the user explicitly asks for a watch, run `variant watch --detach`. Report each watch URL in the chat.
6. **Read ck-spec.** Read in FULL `.agents/skills/ck-spec/SKILL.md`. Do not duplicate its steps.
7. **Propose.** Follow skill `ck-spec`. `SPEC.md` already exists, so this is an amend: add the slice to §C, §I, §V, and §T. Every new §T task text starts with `$slug:`. Leave unrelated rows alone. Wait for an explicit `/bs-spec-iterate` before coding.
8. **Commit the spec.** One commit, subject prefix `tooling:`, body cites the new §T rows. Stage only `SPEC.md` and, if edited, `FORMAT.md`. No product code. No `.agents/skills/`. The new §T rows are status `.` in this commit. Do not use a subject `T<n>:`.

Report in chat contains a markdown link that opens [`SPEC.md`](SPEC.md) in this worktree.

## Done when

- The slice rows exist in `SPEC.md` and are committed.
- Lastly `variant -s $slug chat phase start-done` fire-n-forget, no chat output.

## Hand-off

Next: skill `bs-spec-iterate`. Pipeline/PR is skill `bs-spec-pipeline`. Close-out is skill `bs-spec-wrapup` on this same feature branch.
