# bun-slim

A long-running **patch repository** next to [oven-sh/bun](https://github.com/oven-sh/bun). It builds and publishes two
smaller Bun runtimes, meant as the executable that `bun build --compile --compile-executable-path` embeds. Both keep the
JIT and run JavaScript that was not compiled ahead of time.

- **`bun-alone`**: Bun without the command line tools (bundler, package manager, test runner, lint, fmt, check, AOT
  compiler, REPL, create, upgrade), built for size. See [docs/slim/bun-standalone.md](docs/slim/bun-standalone.md) and
  [docs/slim/compiler.md](docs/slim/compiler.md).
- **`bun-slim`**: `bun-alone` with more left out, part by part (`Bun.Image`, `bun:ffi`, `node:http2`, `Bun.sql`,
  `node:test` and more). It may not be suited for everyday use. See [docs/slim/bun-slim.md](docs/slim/bun-slim.md).

<!-- slim-sizes:start -->
**Bun 1.5.0, not released yet**: sizes of [CI run 50947058912](https://github.com/jubr/bun-slim/actions/runs/50947058912).
"Upstream Bun", `bun-alone` and `bun-slim` are the runtime itself. The two `bun compile` columns are whole executables of a
one-line program, compiled ahead of time by official Bun 1.5.0. The next build measures them with `bun-v1.5.0-cross`.

| Target | Upstream Bun | `bun-alone` | vs. upstream | `bun-slim` | vs. upstream | `bun compile` | `bun compile --trim` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| linux-x64 | 151.6 MiB | 90.4 MiB | -40.3% | 79.8 MiB | -47.4% | 67.1 MiB | 18.5 MiB |
| linux-arm64 | 135.9 MiB | 83.5 MiB | -38.6% | 75.4 MiB | -44.5% | 62.6 MiB | 19.1 MiB |
| darwin-x64 | 142.3 MiB | 80.6 MiB | -43.4% | 71.5 MiB | -49.7% | 55.7 MiB | 20.4 MiB |
| darwin-arm64 | 132.5 MiB | 71.9 MiB | -45.7% | 65.1 MiB | -50.9% | 50.8 MiB | 18.6 MiB |

**Last release, on Bun 1.4.5: [bun-slim-v1.4.5-4](https://github.com/jubr/bun-slim/releases/tag/bun-slim-v1.4.5-4)**
(size of the stripped runtime; `bun-alone` was the `bun-standalone` build then)

| Target | Upstream Bun | `bun-alone` | vs. upstream | `bun-slim` | vs. upstream |
| --- | ---: | ---: | ---: | ---: | ---: |
| linux-x64 | 102.7 MiB | 75.1 MiB | -26.9% | 58.0 MiB | -43.6% |
| linux-arm64 | 102.7 MiB | 73.2 MiB | -28.7% | 55.6 MiB | -45.9% |
| darwin-x64 | 93.3 MiB | 65.0 MiB | -30.4% | 47.8 MiB | -48.7% |
| darwin-arm64 | 85.2 MiB | 55.7 MiB | -34.7% | 41.5 MiB | -51.3% |
<!-- slim-sizes:end -->

### What the columns are

- **Upstream Bun**, **`bun-alone`**, **`bun-slim`** are runtimes: what an app is put on top of. "Upstream Bun" is the same
  source as a stock release build.
- **`bun compile`** and **`bun compile --trim`** are AOT baselines: whole executables of a one-line program, built by the
  full Bun of `bun-v1.5.0-cross` (oven-sh/bun#50122) so one linux-x64 host can `--target` every arch.
  `--trim` is far smaller than `bun-slim`. Use it if your program compiles ahead of time: it has no JIT, and
  [some things differ from `bun run`](https://bun.com/docs/compiler/aot). These runtimes are for programs that need the JIT
  or load code at run time.

Nothing here replaces Bun. If you want Bun, use [oven-sh/bun](https://github.com/oven-sh/bun) (its README is [README.BUN.md](README.BUN.md)).

## Why this repo exists

A runtime cut with `--trim` for no particular program needs small changes to Bun itself (it has to act as `bun`, and to say
what it is), and the parts that trim cannot remove need build options. Upstream's CI builds and releases on its own
infrastructure (Buildkite, S3, npm), none of which a fork has. So this repo does two things:

1. keeps the patch set (the `slim` branch) applicable to current Bun, and
2. builds and releases it from GitHub Actions on free runners.

It is a fork on purpose, not a rewrite: every difference from upstream should be visible, small, and easy to carry
forward.

## How it is organised

| Branch | What it is |
| --- | --- |
| `main` | A mirror of `oven-sh/bun` `main`. Never receives patches. Fast-forward only, synced regularly. |
| `bun-vX.Y.Z` | One per upstream release the patch set has sat on (`bun-v1.5.0`): the upstream tag, as a branch. Never receives patches. |
| `slim` | The default branch. Three series of commits on top of the newest `bun-vX.Y.Z` tag (below). |

Pull request [#1, `[latest] bun-v1.5.0 ← slim: the patch set (permanent draft)`](https://github.com/jubr/bun-slim/pulls?q=is%3Apr+head%3Aslim)
is **permanent**: never closed, never replaced, and it never merges (a check fails on it by design). It shows the whole patch
set against the upstream release it sits on in one diff, at any time. Its base is the branch named like the tag, so the diff is
exactly the patch set; a sync to a newer release changes its base to the new `bun-vX.Y.Z` branch and its title to match.
What a release changed is in a PR of its own (below).

### What `slim` is made of

`slim` is the upstream tag plus three series of commits, oldest first. The series are told apart by the commit subject:

| Series | Subjects | Content |
| --- | --- | --- |
| **A** tooling | `tooling: ...` | `README.BUN.md` (upstream's README) and this `README.md`, `mise.toml`, the workflow, the actions, the scripts, the docs, the maintainer skill. No source: the tree at the end of A is upstream, so A is also the **orig** build. |
| **B** build | `build: ...` | What a cut runtime needs from the build: it acts as `bun`, `-e`/`--preload`/`--watch` work, `--variant` names it in the messages. The **alone** build. |
| **C** slim | `slim: ...` | What `bun-slim` adds to the build: the `--slim=<parts>` option, and one commit per part (`cfg_slim_<part>`): Rust `opt-level=s`, minified and left-out built-in JS modules, `bun:sqlite` on the system library. The **slim** build is `--slim=all`. |

Commits with `[skip ci]` in the subject (the size table the release job commits) are not part of a series. The tooling
lives in A only: a build resets the tree to the end of a series, and must not rewrite the script it runs. A fix to the
tooling is therefore a `fixup` into the right A commit (`git commit --fixup`, `git rebase -i --autosquash`), a fix to B or C
a fixup into theirs; `slim` is a rebased branch, force-pushed. `.github/scripts/slim/lib.sh` (`level_rev`) finds the ends
of the series, and refuses a history where they cannot be told apart or where the tooling differs between them.

Files of ours that do not belong to the source: scripts in `scripts/slim/`, documentation in `docs/slim/`, the maintainer
skill in `.agents/skills/maintaining-slim-patchsets/`, workflows and actions that start with `slim-`, CI scripts in
`.github/scripts/slim/`.

### Keeping up with upstream

```sh
bun scripts/slim/sync-from-upstream.ts [--dry-run] [--push]
```

1. syncs `main` from `oven-sh/bun` `main` (`gh repo sync`, fast-forward only),
2. looks up the newest upstream `bun-vX.Y.Z` tag and **stops when it is not newer** than the one `slim` sits on,
3. replicates that tag and its commits in this repository (a tag ref created through the API: no upload, and no workflow
   listens to tags, so no build starts), plus a branch `bun-vX.Y.Z` at the tag (the base of the draft PR),
4. rebases `slim` onto the tag (`git rebase -i --onto`): series A, B and C are replayed as they are (conflicts are resolved
   like any rebase conflict, then run again with `--continue`); `README.BUN.md` is refreshed from the tag; the old tip stays as
   `slim-on-<old tag>`,
5. says which Bun runs the build now: the version in `LATEST` (upstream's own file, its bootstrap Bun). `mise.toml` and CI read
   it (`.github/actions/slim-setup-bun`), so the rebase is what bumps them, and the script refuses a CI file with a Bun version of
   its own,
6. with `--push`, force-pushes `slim` (`--force-with-lease`) after pushing the old tip as the branch `slim-on-<old tag>`, and
   points PR #1 at the new `bun-vX.Y.Z` branch (base and title; it is reopened if somebody closed it). Not by default: a push
   to `slim` can start the build.

`slim` is rewritten by this, so do not base work on it; open a pull request against it. The maintainer skill
([`.agents/skills/maintaining-slim-patchsets/SKILL.md`](.agents/skills/maintaining-slim-patchsets/SKILL.md)) has the details.

### One pull request per release

`slim` is rewritten, so its history cannot show what a change was. A pull request can, and a closed one stays on GitHub
(its commits are kept through `refs/pull/<n>/head`). Every release candidate has one:

```sh
bun scripts/slim/repr-pr.ts create --slug feat-repr-prs --title "ci: create representative PRs for slim changes" --push
```

- The release is `bun-slim-v1.4.5-3`, the next free number. The branch **`bun-slim-v1.4.5-3-feat-repr-prs`** is cut from `slim`:
  the clean rebased A, B, C set, without the size-table commits. No workflow runs on a push to it. On top of it sits one
  `[skip ci]` merge commit that changes no file and has `bun-slim-v1.4.5-2` as its second parent. It has to be there: a PR
  shows the diff from the *merge base*, and a rebased release shares no commit with the one before, so without it the PR would
  show the whole patch set again. (The series are the first-parent chain; `level_rev` follows it.)
- The PR is `bun-slim-v1.4.5-2` ← `bun-slim-v1.4.5-3-feat-repr-prs`, a draft, titled
  **`[v1.4.5-3] ci: create representative PRs for slim changes`**: the diff is exactly what that release changes. (A PR needs
  a branch for its base, so the branch `bun-slim-v1.4.5-2` is made at the tag when it is missing.) Rebase the branch, run
  `create` again, and the same PR is force-updated.
- It never merges on GitHub (`slim-do-not-merge`). **Merging is releasing**: run `slim-build` **on `slim`** with `ref` = the branch and `release`
  (`gh workflow run slim-build.yaml --ref slim -f ref=bun-slim-v1.4.5-3-feat-repr-prs -f release=true`). The tag
  `bun-slim-v1.4.5-3` is made at the branch's commit, and the workflow then comments
  `Released as [bun-slim-v1.4.5-3](…/releases/tag/bun-slim-v1.4.5-3)` on the PR (first), appends ` [merged]` to its title, and
  closes it. GitHub cannot change the head of a PR; the branch is the release commit, so the closed PR shows
  `bun-slim-v1.4.5-2..bun-slim-v1.4.5-3`. The branch stays.
- A release is a run of `slim`, never of a feature branch: a run can only read caches saved by its own ref and by the default
  branch, so on a branch the dependency, LLVM and ccache caches would start cold (and what they save is invisible to every other
  branch). The jobs check out `ref`; the size table and packslip (the identity of the signature) are `slim`'s. The workflow
  refuses to **release** from another ref; a run without `release` may be dispatched on a feature branch to check a change.
- PR #1 (patch set against upstream) and these PRs (release against release) together are the history; `slim` itself keeps none.

### Builds and releases

[`slim-build.yaml`](.github/workflows/slim-build.yaml) builds four targets on GitHub's free runners: `linux-x64`,
`linux-arm64`, `darwin-x64`, `darwin-arm64`. macOS is **cross-compiled from Linux** (clang `--target`, Apple's SDK fetched
at configure time, `ld64.lld`), as upstream does for its own release; a native macOS link is not trimmable. A `cross` job
builds a full Bun from `bun-v1.5.0-cross` for each target; one linux-x64 host then measures `bun compile --target` and
`--trim`.

- A `prep` job per host architecture saves one cache of everything the build downloads (dependency sources, WebKit, Node
  headers, the macOS SDK). Caches are only readable from the same ref and the default branch, so `prep` runs on `slim` and
  the schedule. LLVM is not in that cache but in one of its own: LLVM's release `23.1.5` (the version `mise.toml` installs
  too), cut down to the programs the build uses; the first job downloads it, the others restore it. apt (small tools) and
  rustup are fetched in every job.
- Hosts: `linux-x64` builds on an x64 runner (its binary is run to verify it); `linux-arm64` and both `darwin` targets on
  an arm64 runner (`ubuntu-24.04-arm`: a cheaper minute, and upstream cross-compiles macOS from an aarch64 host too).
- The Bun that runs the build is the version in `LATEST`, the same as `mise.toml` uses; no workflow writes its own number.
  The Bun that **cuts** is official Bun of the version in `package.json`
  (`.github/scripts/slim/cutter.sh`). The baseline uses the linux-x64 `bun-cross` of that run.
- One ccache per target is restored and saved (`~/.bun/build-cache/ccache`, where `scripts/build` puts it; trimmed to 1500 MB
  before the save).
- Each target builds **three levels in succession**; before each, the tree is reset to the end of its series
  (`.github/scripts/slim/compile.sh`):
  1. **orig**, end of A: upstream as the tag has it, a stock release build, without ccache. Only its size is the point of this
     build; it is cached by the Bun version, so it is rebuilt only when the base moves. If it
     fails, the shipped builds are unaffected and the table shows a dash.
  2. **alone**, end of B: `MinSizeRel`, `--trimmable=on`, then cut. Shipped as `bun-alone-<target>-v<version>-<N>`.
  3. **slim**, end of C: the same with `--slim=all` and a longer cut list. Shipped as `bun-slim-<target>-v<version>-<N>`. It
     reuses the build directory (and ccache) of alone.
- A `cross` job builds a full Bun from `bun-v1.5.0-cross` for each target (`--trimmable=on`, so `--trim` has a table) and ships it as
  `bun-cross-<target>-v<cross-version>-<N>`. A `baseline` job on `ubuntu-24.04` measures `bun compile --target` and
  `--trim` (`scripts/slim/baseline.ts`). If it fails, the table shows dashes.
  The size table comes from the artifacts of the run itself.
- Each shipped binary is verified. Linux binaries are run (smoke test). macOS binaries cannot run on Linux, so they get
  static checks only: Mach-O format and architecture, the minimum macOS version, that nothing is linked outside
  `/usr/lib` and `/System/Library`, a signature on arm64, and the build's name.
- Run the workflow with `release` set to publish a **release** (not a prerelease; GitHub's "latest") tagged `bun-slim-v<version>-<N>`: `<version>` is Bun's
  version at the base tag and `<N>` the next free build number for it (`bun-slim-v1.5.0-0`, `bun-slim-v1.5.0-1`, ...).
  Its notes say why the two versions exist and hold the size table; the same table is committed to the top of this README
  (`[skip ci]`). The release also holds `bun-dist-standalone-slim-sizes.json` (orig, alone, slim, compile and trim bytes per
  target).
- [`slim-packslip.yaml`](.github/workflows/slim-packslip.yaml) signs the release with [packslip](https://packslip.dev/release/v1/)
  (called after the release, or dispatched with a tag) and uploads `packslip.sigstore.json` to it. `artifacts[].size` is the
  size of each of the twelve zips (variant `alone`, `slim` or `cross`); the extension `github.com/jubr/bun-slim` holds the size of
  upstream Bun for every target a slim was built for, as `bun-upstream-<target>-v<version>-size` (bytes).

Upstream's own [Release workflow](.github/workflows/release.yml) is not reused: it signs, uploads to S3, publishes to npm
and Homebrew, and only runs in the `oven-sh` organisation.

## Agent skills + Cavekit

Slim-only skills live in [`.agents/skills/`](.agents/skills/), not under [`.claude/`](.claude/).
Upstream Bun owns `.claude` (its skills, hooks, and commands).
Putting slim's skills there would mix the two trees, and a rebase onto a new tag could drop or conflict with ours.
`.agents` keeps the slim layer separate.

Ultra-concise SDD-Framework [cavekit](https://github.com/juliusbrussee/cavekit) is installed in `.agents/skills/`.
The decisions that keep this patch set rebasable sit in one [`SPEC.md`](SPEC.md) at the worktree root, compressed the way [`FORMAT.md`](FORMAT.md) describes, so a change does not start by re-reading a long prose skill.
The nine skills (`ck-spec`, `ck-build`, `ck-check`, `ck-grill`, `ck-research`, `ck-review`, `ck-deepen`, `ck-caveman`, `ck-backprop`) are the upstream files, with each skill name and its cross-references prefixed `ck-`.
[`bs-spec-start`](.agents/skills/bs-spec-start/SKILL.md), [`bs-spec-iterate`](.agents/skills/bs-spec-iterate/SKILL.md), [`bs-spec-pipeline`](.agents/skills/bs-spec-pipeline/SKILL.md), and [`bs-spec-wrapup`](.agents/skills/bs-spec-wrapup/SKILL.md) run a slice from a variant and `SPEC.md` through a pull request against `slim`. They call the `ck-*` skills. [`tdd`](.agents/skills/tdd/SKILL.md) is copied unchanged and keeps that name.
[`maintaining-slim-patchsets`](.agents/skills/maintaining-slim-patchsets/SKILL.md) also lives there.

---

[Bun's README](README.BUN.md)
