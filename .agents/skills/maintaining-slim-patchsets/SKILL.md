---
name: maintaining-slim-patchsets
description: Maintain the bun-slim patch set - the tooling / build / slim commit series, rebasing them onto a new upstream Bun tag, the three-level CI build (orig, alone, slim), releases and the size table. Use when changing source for bun-alone or bun-slim, syncing with upstream, changing the build workflow or cutting a release.
---

# Maintaining the bun-slim patch set

This repository (`jubr/bun-slim`) is a long-running patch repository next to `oven-sh/bun`. It builds two smaller runtimes:

- **bun-alone** = the runtime without the command line tools. Built `MinSizeRel --trimmable=on` from the tag plus the fork's small `build:` commits, then **cut** after the link by `scripts/slim/cut.ts` with upstream's `--trim` machinery.
- **bun-slim** = the same built with `--slim=all` and cut with a longer feature list. A part is either a **trim feature** in the slim list of `cut.ts` (cut after the link: `Image`, `Ffi`, `ReactCompiler`, `NodeHttp2`, `NodeQuic`, `Sql`, `NodeRepl`) or a **build cfg** `cfg_slim_<part>` from `--slim=<parts>` (`scripts/build/slim.ts`: `js_minify`, `node_test`, `wasi`, `stream_iter`, `sqlite_dlopen`, `rust_size`). Use a trim feature when upstream has one. A new part goes in one of the two, and is documented in `docs/slim/bun-slim.md`; a cfg part is one `slim:` commit: add it to `SLIM_PARTS`, gate the code with `cfg_slim_<part>`.

oven-sh/bun#32262 (`bun-standalone`), which bun-alone was up to Bun 1.4.5, is **not carried any more**: the PR is stale, its class-stub codegen was deleted upstream, and upstream's `--trim` removes the command line itself. Do not bring it back.

Read `README.md` for the why. Docs of the result: `docs/slim/bun-standalone.md`, `docs/slim/bun-slim.md`, `docs/slim/compiler.md`.

## Branches

- `main`: mirror of `oven-sh/bun` `main`. Never patched. Fast-forward only.
- `bun-vX.Y.Z`: the upstream tag as a branch (today `bun-v1.5.0`), one per release the patch set has sat on. Never patched.
- `bun-v1.5.0-cross`: oven-sh/bun#50122 head. Full Buns built from it (`bun-cross`) can `compile --target` with AOT. Slim stays on `bun-v1.5.0`.
- `slim`: default branch. The three series (below) on top of one **upstream tag** (the base). **PR #1**, the permanent draft
  `[latest] bun-vX.Y.Z ← slim: the patch set (permanent draft)` (base = the branch of the tag `slim` sits on, so the diff is exactly
  the patch set), is never closed or replaced; a check (`slim-do-not-merge`) fails on it on purpose. `sync-from-upstream.ts --push`
  (or `--pr-only`) changes its base and title to the new tag (and reopens it if it was closed).
- `slim-on-bun-vX.Y.Z`: the last tip of `slim` on that tag, pushed by `sync-from-upstream.ts --push` before the force-push. Never rewritten.
- `bun-slim-vX.Y.Z-N`: branch (and tag) of release N: the base of the next release PR. `bun-slim-vX.Y.Z-N-<slug>`: the release candidate N,
  the clean rebased A, B, C set (no `[skip ci]` commits), made by `scripts/slim/repr-pr.ts create`; it becomes the tag when released.
- `slim` is a **rebased** branch: history is rewritten and force-pushed (`--force-with-lease`).
- What survives a force-push: the release tags and branches, the `slim-on-*` branches and the **closed release PRs** (commits kept
  through `refs/pull/<n>/head`; the diff stays).

### One PR per release (`scripts/slim/repr-pr.ts`)

```sh
bun scripts/slim/repr-pr.ts create --slug <slug> --title "<what changes>" [--from slim] [--n <N>] --push [--dry-run]
bun scripts/slim/repr-pr.ts release --head <branch> --tag bun-slim-vX.Y.Z-N      # what the release job runs
```

- `create` (on `slim`, clean tree): N = next free `bun-slim-vX.Y.Z-N` tag (what the plan job also finds); branch
  `bun-slim-vX.Y.Z-N-<slug>` at the end of series C (refuses `[skip ci]` commits inside the series), plus (N > 0) one `[skip ci]` merge
  commit on top: tree of the clean set, second parent = tag of release N-1. **Why:** a PR diffs against the merge base; a rebased
  release shares no commit with the previous one, so without that parent the PR shows the whole patch set (checked: merge base =
  the previous tag, diff = just the change). `lib.sh level_rev` therefore reads `git log --first-parent`. Without `--push`: only the
  local branch. With `--push`: makes the branch `bun-slim-vX.Y.Z-<N-1>` at the previous release's tag if missing (for N = 0 the
  base is `bun-vX.Y.Z`), force-pushes the branch (no workflow runs on it), opens or updates the draft PR
  **`[vX.Y.Z-N] <what changes>`**: base `bun-slim-vX.Y.Z-<N-1>`, head the branch. Run it again after a rebase: same PR.
- Never merge it on GitHub (`slim-do-not-merge` fails on `bun-slim-v*` heads). **Merging is releasing**: dispatch `slim-build` **on `slim`** with
  `-f ref=<branch> -f release=true` (`gh workflow run slim-build.yaml --ref slim -f ref=bun-slim-vX.Y.Z-N-<slug> -f release=true`).
  `plan` fails if the branch's `X.Y.Z-N` is not the next release, or if the run is not on `slim`. After the release the `release` job runs
  `repr-pr.ts release`: comment `Released as [bun-slim-vX.Y.Z-N](release url)` (first: if closing fails the PR still says what became
  of it), title + ` [merged]`, close. A PR's head cannot be changed on GitHub; it need not be: the branch is at the commit the tag was made
  from (the script warns if not), so the closed PR shows `bun-slim-vX.Y.Z-<N-1>..bun-slim-vX.Y.Z-N`. Failure there is a warning only.
- **Every release is a run of `slim`** (workflow input `ref` = what to build; empty = slim). Reason: GitHub lets a run read only caches
  saved by its own ref and by the default branch, so runs on feature branches start cold (deps, LLVM, ccache) and their caches serve
  nobody. A run without `release` may be dispatched on a feature branch to check a change (about an hour, cold). The
  jobs after `plan` check out `plan`'s `sha` (the resolved `ref`); `prep` checks out `ref` and runs on every dispatch on `slim`; the
  release tag is made at that `sha`; the size table is committed to `slim`; packslip is called as before (it runs on `slim`).
- Do not push to `slim` casually: a push that touches the workflow, `.github/scripts/slim/*`, `.github/actions/slim-*` or
  `scripts/slim/*.ts` starts a full build (hours). Say so before pushing.

## The three series

Oldest first on top of the tag; the subject tells them apart:

| Series | Subject | Content |
| --- | --- | --- |
| A tooling | `tooling: ...` | `README.BUN.md` (upstream README, a copy) + our `README.md`, `mise.toml`, workflow, actions, `.github/scripts/slim/`, `scripts/slim/`, `docs/slim/`, this skill, `SPEC.md`. **No source**: the tree at the end of A is upstream -> the **orig** build. |
| B build | `build: ...` | Small commits for what a cut runtime needs: a runtime cut with `--bun-slim-runtime` acts as `bun` (no `BUN_BE_BUN`); `-e`/`--preload`/`--watch` work on it; `--variant` names the build in removed-feature messages -> the **alone** build. |
| C slim | `slim: ...` | the `--slim=<parts>` option (with `rust_size`), then one commit per part -> the **slim** build (`--slim=all`). |

Commits with `[skip ci]` (the size table, committed by the release job) belong to no series; they sit on top.

Rules:

- The levels are found by `.github/scripts/slim/lib.sh` `level_rev orig|alone|slim`: orig = newest `tooling:` commit, alone = newest
  commit that is neither `slim:` nor `[skip ci]`, slim = newest non-`[skip ci]` commit. It fails when a series is missing or when
  `.github/scripts/slim`, `.github/actions/slim-toolchain`, `.github/actions/slim-setup-bun` or `scripts/slim` differ between the ends of A and C.
- **Tooling lives in A only.** Reason: a build resets the tree to a level (`git checkout --detach`) while its script runs; a tooling
  file that differs between levels would be rewritten under it. Change tooling with a fixup into the right A commit. Checked paths:
  `.github/scripts/slim`, `.github/actions/slim-toolchain`, `.github/actions/slim-setup-bun`, `scripts/slim`.
- B stays small and never touches `src/trim/features/` (the cutter is official Bun: its feature-list hash must match the runtime it cuts). Each commit says why a cut runtime needs it. A change that makes bun-alone smaller or different goes into C (then it is bun-slim) or is a deliberate new decision.
- Source changes for bun-slim: a new `slim: ...` commit (or a fixup into an existing one).
- Not source (workflows, CI scripts, docs, toolchain action) starts with `slim-` or sits in a `slim/` directory.

### Editing

```sh
git commit --fixup <commit>                      # change that belongs to an earlier commit of a series
GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash refs/tags/<base tag>   # there is a branch of the same name
```

`/git-scripted-rebase` does the same for reorders and splits. After rewriting: `bash -c 'source .github/scripts/slim/lib.sh;
level_rev orig; level_rev alone; level_rev slim'` must print three different commits.

## Updating to a new upstream tag: `scripts/slim/sync-from-upstream.ts`

```sh
bun scripts/slim/sync-from-upstream.ts --dry-run   # what it would do
bun scripts/slim/sync-from-upstream.ts             # main sync, tag lookup, tag replication, slim rebase (no push)
bun scripts/slim/sync-from-upstream.ts --continue --tag bun-vX.Y.Z   # after resolving rebase conflicts
bun scripts/slim/sync-from-upstream.ts --push      # also git push --force-with-lease origin slim + retarget the draft PR
```

1. `gh repo sync` fast-forwards `main` from `oven-sh/bun` `main`; fetch; `main` is moved locally.
2. The newest `bun-vX.Y.Z` tag on upstream (`git ls-remote`, semver order). The tag `slim` sits on comes from
   `git describe`. Not newer: stop.
3. The tag is replicated here with a ref created through the GitHub API (forks share objects, nothing is uploaded; fallback:
   fetch + `git push origin <tag>`). No workflow listens to tags, so no build starts. Upstream release tags are not on
   `main` (they sit on a release commit), which is why the tag, not `main`, is the base. A branch `bun-vX.Y.Z` is created at the
   tag too (the base of the draft PR); `--push` retargets the PR after force-pushing `slim`.
4. `git rebase -i --onto <tag> <old tag> slim` with the `[skip ci]` commits dropped. The old tip is the branch `slim-on-<old tag>`.
   `README.md` never conflicts (a merge driver for the rebase takes our version; upstream's goes to `README.BUN.md`). Any other
   conflict: resolve like any rebase conflict, `git add`, `git rebase --continue`, then `--continue --tag ...` of the script.
5. `README.BUN.md` is made equal to the tag's `README.md` (a fixup into the `tooling: README...` commit, autosquashed), and
   `level_rev` is run as a check.
6. Prints the Bun that runs the build, `LATEST` (upstream's file, moved by the rebase; `mise.toml` and the workflow read it, no workflow
   has a number of its own: the script refuses one).
7. With `--push`: `git push origin slim-on-<old tag>`, force-push `slim`, then PR #1 gets the new base `bun-vX.Y.Z` and the title
   `[latest] bun-vX.Y.Z ← slim: the patch set (permanent draft)` (`gh pr edit`; reopened if closed). `--pr-only` does just that last step.
8. Update the base tag mentioned in README/this file. Check the feature lists of `scripts/slim/cut.ts` against the new
   `src/trim/features/*.def` (`cut.ts` fails on a name that is gone; a **new** tool or feature upstream added is kept until
   listed). Build all four targets (`slim-build`), release. If the trim link fails (`GuardWithoutReference`, `UndeclaredUse`,
   `EntryPointReferencedByRetainedCode`), change the size level or drop the part that causes it, **never** the check
   (`docs/slim/compiler.md`).

Do not push without being asked.

## CI: `.github/workflows/slim-build.yaml`

Jobs: `prep` -> `plan` -> `build` + `cross` (matrix of 4) + `baseline` -> `release` (on request).

- **prep** (per host arch; the x64 host covers `linux-x64`, the arm64 host `linux-arm64` and both darwin cross targets): installs the
  toolchain, runs `slim/prefetch.sh` (only the build's `dep_fetch*` edges), saves one deps cache.
  Toolchain (`.github/actions/slim-toolchain`): apt for the small tools, rustup for the pinned nightly, and **LLVM from LLVM's own release**
  (`LLVM_VERSION` in the action, with GitHub's sha256 per arch; the same version as `mise.toml`), not apt.llvm.org. The release is 1 GiB
  and 12 GiB unpacked, so only the programs of `llvmPrograms` in `scripts/build/ci-images/spec.ts` and `lib/clang/<major>` are extracted from the
  stream (1.3 GiB, 340 MiB cached, own cache `slim-llvm-<ARCH>-v<version>-<hash of the action>`; a program the build needs goes in the list there).
  `llvm-only: true` (a darwin run that compiles nothing and only needs `llvm-objdump`) skips apt and rustup. Measured in docker on arm64:
  mise installing the whole release 132 s and 12 GiB (not cacheable); the cut-down extract 8 s; cache save 1.1 s, restore 1.2 s. Runs on `slim`, the schedule (`17 4 */5 * *`, keeps the cache alive) and on request.
  Caches are readable only from their ref and the default branch, hence "prep on the default branch" and why every release is a run of `slim`.
- **plan**: `version` = `package.json` version, `n` = next free build number from existing `bun-slim-v<version>-*` tags, `sha` = the
  resolved `ref`. It refuses a `release` run that is not on `slim` (a run without `release` may be on a feature branch), and a
  release branch whose `X.Y.Z-N` is not the next release.
  Artifact names are `bun-alone-<target>-v<version>-<n>`, `bun-slim-<target>-v<version>-<n>` (`target` = `linux-x64`, `linux-arm64`,
  `darwin-x64`, `darwin-arm64`).
- **build** (per target; checkout `fetch-depth: 400` so `level_rev` sees the series), three levels in succession through
  `.github/scripts/slim/compile.sh <level> <target>`, which first runs `checkout_level` (`git checkout --detach` of the level's
  commit; refuses tracked changes) and puts the tree back at the end:
  1. `orig` (`continue-on-error`: a failure loses nothing shipped, the table shows `-`): stock `--profile=release --canary=off`, `build/release-orig`, `CCACHE_DISABLE=1`.
  2. `alone`: `--profile=release --canary=off --build-type=MinSizeRel --trimmable=on --variant="bun-alone v<version>-<n>"`, `build/release-trimmable`, then `scripts/slim/cut.ts --level alone` -> `out/alone/bun-alone`.
  3. `slim`: the same plus `--slim=all` (and `bun-slim` in `--variant`), **same build dir** (C and C++ objects that did not change are reused, the Rust crates recompile with the cfgs), then `cut.ts --level slim` -> `out/slim/bun-slim`.
  Each has a restore step and a save step right after its compile (a later failure keeps finished builds), cache of the finished
  binary. Keys are all made in `Levels and cache keys`, printed, and
  passed on as outputs (`build_deps`, `runtime_orig|alone|slim`, `ccache`, `ccache_prefix`); a hash is cut to 10 characters behind
  a name of capitals (`DEP`, `GIT` = the run's commit, `END` = end of a series). orig = `slim-runtime-orig-<target>-v<version>` (only a
  new Bun version rebuilds it); alone = `slim-runtime-alone-<target>-GIT<sha>-END<B end>-CUT<hash of cut.ts, compile.sh, cutter.sh>-REL<n>`;
  slim likewise with the C end (the commit forces a rebuild; the shared ccache makes that cheap).
  ccache: one per target, **shared by alone and slim**, in `~/.bun/build-cache/ccache` (`scripts/build` overrides any `CCACHE_DIR` and, outside
  the `ci-build` profile, uses the shared cache dir; the workflow's env points at the same place), restored by prefix, trimmed with
  `ccache --cleanup` to `CCACHE_MAXSIZE=1500M` (the build runs with 100G), saved with `if: always()`
  (failed, cancelled and timed-out builds still seed the next run; each build step has its own `timeout-minutes`). Then verify
  (`slim/verify.sh <target> <exe> alone|slim`), package `bun-<level>-<target>-v<version>-<n>.zip` + `.sha256`, write
  `sizes-<target>.json` (`orig`, `alone`, `slim` bytes; orig `null` when absent), upload three artifacts. Job `timeout-minutes: 360`.
  The size table is made from the artifacts of the run only (nothing is persisted in git).
- **cutter**: official Bun whose version is `package.json`'s (`.github/scripts/slim/cutter.sh` downloads it from the upstream
  release and checks it against `SHASUMS256.txt`; `$BUN_CUTTER` overrides). It is not the Bun in `LATEST`, which runs the build.
  `cut.ts` runs `bun build --compile --target=bun-<target> --compile-executable-path=<runtime> --trim-without=<list>
  --compile-exec-argv=--bun-slim-runtime`, then reads the result back and fails unless every listed feature is removed.
- **cross** (same four targets and hosts as `build`): checkout `bun-v1.5.0-cross`, `--profile=release --canary=off --trimmable=on`,
  `scripts` `.github/scripts/slim/compile-cross.sh`. Ships `bun-cross-<target>-v<cross-version>-<n>`. linux: run `--version` and
  `build --compile --trim`. darwin: static Mach-O checks, including the `__bun_trim` section.
- **baseline** (one job, `ubuntu-24.04`): linux-x64 `bun-cross` runs `scripts/slim/baseline.ts --target` for all four
  archs with `--compile-executable-path` of that target's `bun-cross` -> `sizes-baseline-<target>.json`. Waited for by
  `release`, not required.
- **release** (`workflow_dispatch` input `release`): downloads the artifacts, `scripts/slim/markdownify-sizes.ts` writes the release notes (why +
  size table) and rewrites the table between `<!-- slim-sizes:start -->` / `<!-- slim-sizes:end -->` at the top of `README.md`,
  `gh release create bun-slim-v<version>-<n> --latest` (a normal release, not a prerelease), commits the README table to `slim` with `[skip ci]` (the release job runs on `slim`), and when
  `ref` was given closes its release PR (`repr-pr.ts release`).
  The release also has `bun-dist-standalone-slim-sizes.json` (`markdownify-sizes.ts --json`: `{tag, version, n, targets: {<target>: {orig, alone, slim, compile, trim}}}`).
- **packslip** (`.github/workflows/slim-packslip.yaml`, reusable + dispatchable with `tag`; slim-build calls it after `release`): downloads the
  twelve zips and the sizes json from the release, writes a `release.toml` (platform, variant `alone`|`slim`|`cross` and `bin` per zip; extension
  `github.com/jubr/bun-slim` with `"bun-upstream-<target>-v<version>-size" = <orig bytes>` for every target with an orig size), signs with
  `jdx/packslip` (job without `contents: write`), and the next job uploads `packslip.sigstore.json`. `artifacts[].size` is the zip size.
  Only on `slim`, which is where every release runs. Check a manifest locally with a release binary of packslip: `packslip keygen --out k`, then `packslip create ... --manifest
  release.toml --key k --no-log -- dist/*.zip` and `packslip show`.
- Runners: `linux-x64` on `ubuntu-24.04` (verify runs the binary), `linux-arm64`, `darwin-x64`, `darwin-arm64` on `ubuntu-24.04-arm`.
- The Bun that runs the build comes from `.github/actions/slim-setup-bun` (reads `LATEST`, then `oven-sh/setup-bun`); `setup-bun`'s own
  `bun-version-file` cannot read a file named `LATEST`.
- darwin is cross-compiled from Linux (`darwinCross` in `scripts/build/config.ts`: clang `--target`, Apple SDK fetched by
  `scripts/build/macos-sdk.ts`, `ld64.lld`): a native macOS link uses Apple's `ld` and is not trimmable. The binary cannot run
  on the runner, so verify is static. A cross-linked x64 binary is unsigned; arm64 is signed (and signed again by the cut).
- Upstream's `release.yml` is not used (signs, S3, npm, only in the `oven-sh` org).
- Concurrency: `slim-build-<ref>-<input ref>` (no cancel) and `slim-release`.

### Verify (`slim/verify.sh`)

Run with `$BUN_SLIM_RELEASE` as `compile.sh` had it: every "not there" message has to end with
`This is bun-<level> v<version>-<n>, a smaller build of Bun: https://github.com/jubr/bun-slim`.

linux (run natively, no `BUN_BE_BUN`): `--version` is the plain version, `-e`, script file, node:crypto, Bun.serve + fetch,
`bun:sqlite`; `build`/`install`/`test`/`--check`/`lint`/`fmt`/`check`/`repl`/`create`/`upgrade`/`compile` refused with exit 70,
`Bun.build` throws; an app compiled with `--compile-executable-path` (by the official
Bun) runs with an empty `execArgv`. alone: `Bun.Image`, `bun:ffi`, `node:http2`, `Bun.sql` work and the modules slim drops
load. slim: `Bun.Image`, `bun:ffi`, `node:http2`/`quic`/`repl` and `Bun.SQL` throw (trim cuts), `node:test`/`wasi`/
`stream/iter` throw `... is not available in this build (bun-slim)` (cfg stubs).
darwin (static): Mach-O of the right arch, only `/usr/lib` and `/System/Library` dylibs, a signature on arm64, the whole
notice sentence in the file.

## Local build and test

All commands through mise: `cd <repo> && eval "$(mise hook-env -s bash; set -x)"`. `mise.toml` (committed in A) takes the bootstrap
`bun` from `LATEST` and has the macOS toolchain.

Try a change in a **throwaway clone** (`git clone <repo> /tmp/x && cd /tmp/x`), where the level resets cannot touch your work:

```sh
.github/scripts/slim/compile.sh orig linux-x64     # out/orig/bun-orig
.github/scripts/slim/compile.sh alone linux-x64    # out/alone/bun-alone (built, then cut)
.github/scripts/slim/compile.sh slim linux-x64     # out/slim/bun-slim
.github/scripts/slim/verify.sh linux-x64 out/slim/bun-slim slim
```

(use the Linux target of the host; `ccache` and `~/.bun/build-cache` are shared with other clones.) `compile.sh` refuses a
tree with tracked changes. Compare sizes with `wc -c`. On macOS a native build is not trimmable, so it cannot be cut:
`mise run build:alone` / `build:slim` make uncut builds to try the cfg parts and messages. `cut.ts` runs on any host:
`bun scripts/slim/cut.ts --level slim --target <target> --runtime <trimmable build> --out <path> --bun <official> --explain`.

## Release checklist

1. `level_rev` prints three different commits; the history has the three series.
2. `repr-pr.ts create ... --push` (the release PR), then `gh workflow run slim-build.yaml --ref slim -f ref=<that branch> -f release=true`,
   wait for green. (A push to `slim` starts a build too, unless its last commit says `[skip ci]`; a release of `slim` itself, `ref` empty,
   has no release PR.)
3. The release is a normal (non-prerelease, `--latest`) release `bun-slim-v<version>-<n>` with twelve zips + `SHA256SUMS`; notes carry the explanation and the table.
4. Never merge PR #1 or a release PR on GitHub; a human owns every other merge.
