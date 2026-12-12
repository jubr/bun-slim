---
name: bs-spec-pipeline
description: >
  Push the feature branch, open or update a GitHub PR against slim, and loop
  on the Actions runs GitHub starts. Use after /bs-spec-iterate, /bs-spec-pipeline.
---

# bs-spec-pipeline

Ship `$slug` through the Actions runs GitHub starts for the feature branch. Assume `/bs-spec-iterate` already made the cited invariants hold. Assume `gh auth status` succeeded in `bs-spec-start`. Work only in the initially mentioned worktree, ask before doing work somewhere else.

## Required reads (MUST)

- MUST read `.agents/skills/maintaining-slim-patchsets/SKILL.md` when CI fails on a gate you did not run locally (skip if already in chat history).
- MUST read skill `bs-spec-iterate` when a pipeline failure needs a code or test fix, then return here.
- Do not restate `ck-spec`, `ck-build`, or `ck-check`. This skill is push + PR + CI only.
- Do not restate `gh` auth. If `gh` fails auth, follow the GitHub CLI step in skill `bs-spec-start`, then continue.

## Tools

- If not in `mise hook-env`: Always `mise x -- …` for `variant`, `bun`, `gh`, and other project tools.
  This applies to all command invocations in this file. Also note `mise` manages env vars for child processes.
- `variant -s $slug watch` may be required for a live stack. `variant -s $slug down` stops the watches and leaves schemas. `variant -s $slug deprovision` also drops that slug's schemas. Do not deprovision or implode in this skill.
- Git: commit only when the user asked or when fixing CI requires a new commit; never `--no-verify` unless explicitly requested. Stop and ask when non-trivial uncommitted work is present. Product-code pushes must not use `[skip ci]`.
- Do not run `gh pr merge`. Do not run `gh workflow run slim-build.yaml`. Do not push to `slim`.

## Caffeinate

Start `caffeinate -disu` in the background for the whole pipeline loop so the host does not sleep mid-wait.
One short note in chat (opt-out): running under `caffeinate -disu` — say **stop caffeinate** to kill it.
Stop caffeinate when the pipeline is SUCCESS (or the user aborts). If wrapup follows immediately, leave caffeinate running until wrapup finishes.

## Loop

1. Report `variant -s $slug chat phase pipeline` fire-n-forget, no chat output.
2. Ensure branch `feat/$slug` (or the current feature branch) is pushed: `git push -u origin HEAD` as needed.
3. Open a PR if missing: `gh pr create --base slim --title '…' --body '…'` with a summary and a test plan. If a PR already exists for the branch, reuse it (`gh pr view --json url`). Note the PR URL in chat as soon as it exists.
4. Find the Actions runs for the tip commit (`gh run list --branch <branch>`). Prefer `gh run watch <id>`. A run that GitHub did not start is not a failure. `slim-build` does not run on a feature-branch push.
5. On **failure** caused by this branch: pull job logs (`gh run view <id> --log-failed`), fix the root cause (follow `bs-spec-iterate` / `tdd`), commit, push, wait again. Do not put `[skip ci]` on a product-code push. If the failure is outside the diff, stop and report it. Do not edit unrelated Bun source and do not rewrite the patch series to satisfy it.
6. While a run is in progress, if the pull request is not mergeable because `slim` moved, stop and ask. `slim` is rewritten with `--force-with-lease`. Do not merge `origin/slim` or `origin/main` into the feature branch unless the user asks. Bringing the base in is not `gh pr merge`.
7. Repeat until every run GitHub started for this tip is **success**, or you stopped on an out-of-diff failure.
8. Report the pull request URL and the run numbers. Do not `gh pr merge` here and do not `variant implode` here. Hand off to `bs-spec-wrapup`.

## Done when

- The runs GitHub started are **success**, or the chat records an out-of-diff failure and has stopped.
- Lastly `variant -s $slug chat phase pipeline-done` fire-n-forget, no chat output.

## Notes

- `slim-build` runs on `slim` only, and a push to `slim` that touches the workflow or `scripts/slim` starts a full build (hours). This skill does not dispatch it and does not push `slim`.
- Keep the pull request description updated if scope shifted during CI fixes.
- Landing the slice on `slim` (series A, B, C, per `maintaining-slim-patchsets`) and `variant implode` belong to `bs-spec-wrapup`, not this skill. Do not `gh pr merge`.
