---
name: bs-spec-iterate
description: >
  Implement a cavekit slice with TDD until the cited invariants hold.
  Create logical commits while implementing. Use during feature development,
  /bs-spec-iterate, or after /bs-spec-start.
---

# bs-spec-iterate

Implement `$slug` in the feature worktree until the cited invariants hold. No push/PR here. Work only in the initially mentioned worktree, ask before doing work somewhere else.

## Hard gate — read IN FULL before implementation

Before writing tests or editing production code, **Read** each file below **in full** (entire file via the Read tool — no skim, no summary-only). Skip nothing. Re-read if session context lost the content.

| Doc                   | Relative path                                        | Why read                                              |
| --------------------- | ---------------------------------------------------- | ----------------------------------------------------- |
| Spec                  | `SPEC.md`                                            | Requirements, constraints, the slice's §T rows       |
| Spec encoding         | `FORMAT.md`                                          | Section order, caveman, pipe tables                   |
| Patch-set workflow    | `.agents/skills/maintaining-slim-patchsets/SKILL.md` | Series subjects, commits, branch, PR                  |
| Build skill           | `.agents/skills/ck-build/SKILL.md`                   | Task loop — do not restate                            |
| TDD skill             | `.agents/skills/tdd/SKILL.md`                        | Red-green-refactor for every testable behavior change |
| Bun source map        | `AGENTS.md`                                          | Only when the slice touches Bun source                |

**Violation**: starting implementation without those Reads complete.

### Size check — run before the Reads, again before `Done`

The hard gate reads `SPEC.md` in full, so its size is a token cost paid every session. Measure it first:

```bash
wc -c SPEC.md
```

Estimate tokens ≈ bytes / 4. Thresholds:

| Bytes    | ≈ Tokens | Action                                                                                          |
| -------- | -------- | ----------------------------------------------------------------------------------------------- |
| < 60 000 | < 15k    | OK. Silent.                                                                                     |
| 60 000+  | 15k+     | **WARN** in chat: `⚠ SPEC.md is ~Nk tokens (X KB). Expensive to read in full.`                 |
| 120 000+ | 30k+     | **STRONG WARN**: same message, and propose to split the slice or compact `SPEC.md` first.      |

On warn: still do the full Reads (the gate is not waived), but tell the user and suggest the cheapest fix (split the slice, compact old §B rows per `FORMAT.md`). Never silently trim the spec. Scope changes go through `ck-spec`.

**Conflict resolution:** When behavioral evidence conflicts, resolve by: observable runtime/deployed contracts → automated tests → application code → historical prose.

**Scope changes:** Expand scope only via `ck-spec` (amend the named sections). Do not silently widen the slice.

## Tools

- If not in `mise hook-env`: Always `mise x -- …` for `variant`, `bun`, `gh`, and other project tools.
  This applies to all command invocations in this file. Also note `mise` manages env vars for child processes.
- Do not run the OpenSpec CLI. This repo has no Taskfile. Do not run `task check:*` or `task format:write`.
- `variant -s $slug watch` may be required for UI or tests. `variant -s $slug down` stops the watches and leaves schemas and the worktree. `variant -s $slug deprovision` also drops that slug's schemas.

## Loop

Phases: **Orient** (`SPEC.md`) → **Implement** (skills `tdd` / `ck-build`) → **Verify** (cited §V; `bun bd test` when the slice touches Bun source) → **Finish** (status `x`, commits)

1. Announce `Using change: $slug` (infer from the branch `feat/$slug`, or from a §T task-text prefix, if omitted).
2. Report `variant -s $slug chat phase iterate` fire-n-forget, no chat output.
3. If the slice's spec rows are not committed: commit them now. Subject prefix `tooling:`. Stage only `SPEC.md` and, if edited, `FORMAT.md`.
4. Follow `ck-build` for §T rows whose task text starts with `$slug:`. Leave every other row alone. Invoking this skill is the go-ahead for those rows. Do not wait for a second plan confirmation.
   - Pick the next row with status `.` or `~`.
   - Announce in chat with a dense oneliner `Picking up task **T3 write bs-spec-start**`, in list form if multiple.
   - Flip that status cell `.` → `~`.
   - Implement. Testable behavior follows `tdd`. Documentation, skills, formatting, and configuration with no testable behavior follow `tdd`'s skip.
   - On a test or build failure, follow `ck-build`: code bug fixes the code; a wrong or missing invariant goes through `ck-spec` with `bug:` before retrying.
   - Flip `~` → `x` only when the cited §V hold.
   - Commit that logical unit (see below). The status flip rides in this commit.
5. Verify the §V rows the finished tasks cite. A Bun source slice uses `bun bd test <file>` per `AGENTS.md`. Never `bun test` for a change that needs the debug build.
6. Before handoff, report, or push: re-check those §V rows. Fix failures in-tree and re-run until they hold.
7. **Commit while implementing.** Do not wait for the user to ask, and do not leave the slice uncommitted for `bs-spec-pipeline`.
   - One commit per coherent unit (typically one finished §T row, or a tightly related group that cannot stand alone).
   - Subject prefix comes from the patch series. A commit that only touches `.agents/skills/**`, `SPEC.md`, `FORMAT.md`, or the Agent skills section of `README.md` uses `tooling:`. Bun-slim source uses `slim:`. An alone-build change uses `build:`. Never a subject `T<n>:`. The body cites `§T.n`.
   - `ck-build` may flip only the §T status cell. Any other `SPEC.md` edit goes through `ck-spec`.
   - Stage explicit paths. Never `git add -A` / `git add .`. No secrets. Never `--no-verify`.

## Done when

- §T rows for `$slug` are `x` (or the user accepts the remaining rows).
- The work is committed on the feature branch.
- Every §V those rows cite holds.
- Re-run the **Size check**. Report the final byte count and the growth since the start of this session in the hand-off.
- Lastly `variant -s $slug chat phase iterate-done` fire-n-forget, no chat output.

## Hand-off

Next: skill `bs-spec-pipeline`. Close-out: skill `bs-spec-wrapup`.
