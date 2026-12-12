---
name: bs-spec-wrapup
description: >
  After a green feature PR: stop the watch, run ck-check, commit leftover
  §T status, push, and land the slice on slim per
  maintaining-slim-patchsets so series A, B, and C stay in order. Then
  update the primary slim checkout and implode the worktree.
  Use for /bs-spec-wrapup.
---

# bs-spec-wrapup

Close out `$slug` after the feature PR's Actions runs are green.
`SPEC.md` is already the spec. Work only in the initially mentioned worktree, ask before doing work somewhere else.

## Required reads (MUST)

- MUST read skill `ck-check` and follow it. Do not duplicate its drift rules. `ck-check` writes nothing. Spec edits go through `ck-spec`. Code fixes go through `bs-spec-iterate`.
- MUST read `SPEC.md` as needed for commit and PR hygiene.

## Tools

- If not in `mise hook-env`: Always `mise x -- …` for `variant`, `bun`, `gh`, and other project tools.
  This applies to all command invocations in this file. Also note `mise` manages env vars for child processes.
- GitHub CLI should already be authenticated from `bs-spec-start`. If not, follow that skill's `gh` step.
- `variant -s $slug down` stops the watches and leaves schemas and the worktree. `variant -s $slug deprovision` also drops that slug's schemas. `variant -s $slug implode` deprovisions and then removes the worktree. Stop the watch before the close-out commit so the tree is quiet.
- After `slim` in the primary checkout is the landed tip, implode from that checkout. `--branch-rm=no` is optional and keeps the local branch. Omitted, implode removes that branch. `--force` only when the user explicitly allows it. Do not `git worktree remove` by hand.
- Do not run `gh workflow run slim-build.yaml`. Do not run `gh pr merge`. Do not push to `slim` except inside step 8. Step 9 updates the primary checkout after that landing.

## Steps

1. **Report** `variant -s $slug chat phase wrapup` fire-n-forget, no chat output.
2. **Stop watch.** `variant -s $slug down` (or Ctrl+C on the watch terminal). That leaves schemas in place. Do not `variant deprovision` or implode yet.
3. **Drift check.** Follow skill `ck-check` for `$slug`'s cited §V and §T rows. If it reports a violation, fix it before pushing. A spec fix goes through `ck-spec`. A code fix goes through `bs-spec-iterate`. Push only after the check is clean.
4. **Status commit (if needed).** If §T status cells for this slice are dirty and not yet committed: commit them **now**, subject prefix `tooling:`, body cites the rows. Do not mix product code into that commit. Skip this step when there is nothing to commit.
5. **Stay on the feature branch.** Close out in the current feature worktree on `feat/$slug` or current. Reuse the existing feature pull request. Do not open a second branch or a second pull request.
6. **Push** to the existing feature branch and pull request (`git push`). Update the pull request body with a close-out note (`gh pr edit`).
7. Do not add `[skip ci]` unless the user asks. A push that contains product code must still run CI.
8. **Land on `slim`.** Read `.agents/skills/maintaining-slim-patchsets/SKILL.md` in full and follow it. Never run `gh pr merge`.
   Only when **all** of these are true:
   - the user does not **explicitly** opt out of landing the slice on `slim`, and
   - the Actions run for the product commits is **success** (not a skipped tip).
   Default is to land. Never land a failed or still-running run.
9. **Update the primary checkout** — only after step 8 has landed. The primary checkout is the worktree on `slim`, not this feature worktree. Inspect `git status` and `git log` there first. Then `git fetch` and `git pull --ff-only` when the update is a fast-forward. A series rewrite is not a fast-forward. Stop and ask before any reset. Do not reset, checkout, or clean in a way that drops local commits or uncommitted work. If step 8 did not run, skip this step and skip implode.
10. **Report** `variant -s $slug chat phase wrapup-done` fire-n-forget, no chat output.
11. **Implode the worktree** — only after `slim` in the primary checkout is the landed tip. From that checkout run `variant -s $slug implode [--branch-rm=no]`. That deprovisions (drops schemas), removes the worktree, and removes the local branch. Refuse and report if implode aborts on a dirty or unmerged tree. Use `variant -s $slug implode --force` only when the user explicitly allows it.
12. **Stop caffeinate.** Stop any leftover `caffeinate` from `bs-spec-pipeline`.

## Done when

- `ck-check` was clean before the push.
- A status commit exists when §T cells were dirty, and it does not contain product code.
- The close-out push is on the existing pull request.
- The watch is stopped with `variant down`. The worktree is removed with `variant -s $slug implode` only when that implode is safe.
