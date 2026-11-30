# bun-slim

A long-running **patch repository** next to [oven-sh/bun](https://github.com/oven-sh/bun). It builds and publishes two
smaller Bun runtimes, meant as the executable that `bun build --compile --compile-executable-path` embeds:

- **`bun-alone`**: Bun's `bun-standalone`, the runtime with the toolkit compiled out (no bundler, package manager or
  test runner), built for size. See [docs/slim/bun-standalone.md](docs/slim/bun-standalone.md) and
  [docs/slim/compiler.md](docs/slim/compiler.md).
- **`bun-slim`**: `bun-alone` with more left out, part by part (`--slim=<parts>`: `Bun.Image`, `bun:ffi`, the `--check` type
  checker, the React Compiler, `node:http2`, `Bun.sql` and more). It may not be suited for everyday use.
  See [docs/slim/bun-slim.md](docs/slim/bun-slim.md).

<!-- slim-sizes:start -->
**Latest build: [bun-slim-v1.4.5-3](https://github.com/jubr/bun-slim/releases/tag/bun-slim-v1.4.5-3)** (size of the stripped executable)

| Target | Upstream Bun | `bun-alone` | vs. upstream | `bun-slim` | vs. upstream |
| --- | ---: | ---: | ---: | ---: | ---: |
| linux-x64 | 102.7 MiB | 75.1 MiB | -26.9% | 58.0 MiB | -43.6% |
| linux-arm64 | 102.7 MiB | 73.2 MiB | -28.7% | 55.6 MiB | -45.8% |
| darwin-x64 | 93.3 MiB | 65.0 MiB | -30.4% | 47.8 MiB | -48.7% |
| darwin-arm64 | 85.2 MiB | 55.7 MiB | -34.7% | 41.5 MiB | -51.3% |
<!-- slim-sizes:end -->

Nothing here replaces Bun. If you want Bun, use [oven-sh/bun](https://github.com/oven-sh/bun) (its README is [README.BUN.md](README.BUN.md)).

## Why this repo exists

The standalone binary is a change to Bun itself, not an add-on: it touches the build system, the CLI dispatch and the
runtime's feature gates. Upstream's CI builds and releases on its own infrastructure (Buildkite, S3, npm), none of which
a fork has. So this repo does two things:

1. keeps the patch set (the `slim` branch) applicable to current Bun, and
2. builds and releases it from GitHub Actions on free Linux runners.

It is a fork on purpose, not a rewrite: every difference from upstream should be visible, small, and easy to carry
forward.

## How it is organised

| Branch | What it is |
| --- | --- |
| `main` | A mirror of `oven-sh/bun` `main`. Never receives patches. Fast-forward only, synced regularly. |
| `bun-vX.Y.Z` | One per upstream release the patch set has sat on (`bun-v1.4.5`): the upstream tag, as a branch. Never receives patches. |
| `slim` | The default branch. Three series of commits on top of the newest `bun-vX.Y.Z` tag (below). |

Pull request [#1, `[latest] bun-v1.4.5 ← slim: the patch set (permanent draft)`](https://github.com/jubr/bun-slim/pulls?q=is%3Apr+head%3Aslim)
is **permanent**: never closed, never replaced, and it never merges (a check fails on it by design). It shows the whole patch
set against the upstream release it sits on in one diff, at any time. Its base is the branch named like the tag, so the diff is
exactly the patch set; a sync to a newer release changes its base to the new `bun-vX.Y.Z` branch and its title to match.
What a release changed is in a PR of its own (below).

### What `slim` is made of

`slim` is the upstream tag plus three series of commits, oldest first. The series are told apart by the commit subject:

| Series | Subjects | Content |
| --- | --- | --- |
| **A** tooling | `tooling: ...` | `README.BUN.md` (upstream's README) and this `README.md`, `mise.toml`, the workflow, the actions, the scripts, the docs, the maintainer skill. No source: the tree at the end of A is upstream, so A is also the **orig** build. |
| **B** bun-standalone | as upstream wrote them, and one `build: ...` | [oven-sh/bun#32262](https://github.com/oven-sh/bun/pull/32262) as it is, cherry-picked, plus two: `-Oz` instead of `-Os` for `MinSizeRel`, because the `-Os` build does not link on LLVM 23.1.5, and `--variant`, the name the refusal messages end with. The **alone** build. |
| **C** slim | `slim: ...` | What `bun-slim` adds: the `--slim=<parts>` build option, and one commit per part (`cfg_slim_<part>`): Rust `opt-level=z`, `Bun.Image`, `bun:ffi`, the type checker, the React Compiler, minified and left-out built-in JS modules, `bun:sqlite` on the system library. The **slim** build is `--slim=all`. |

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
- Every build is a run of `slim`, never of a feature branch: a run can only read caches saved by its own ref and by the default
  branch, so on a branch the dependency, LLVM and ccache caches would start cold (and what they save is invisible to every other
  branch). The jobs check out `ref`; prep, the size table and packslip (the identity of the signature) are `slim`'s. The
  workflow refuses to run on another ref.
- PR #1 (patch set against upstream) and these PRs (release against release) together are the history; `slim` itself keeps none.

### Builds and releases

[`slim-build.yaml`](.github/workflows/slim-build.yaml) builds four targets on GitHub's free Linux runners:
`linux-x64`, `linux-arm64`, `darwin-x64`, `darwin-arm64`. macOS is **cross-compiled from Linux** (clang `--target`, Apple's
SDK fetched at configure time, `ld64.lld`), as upstream does for its own release, so no macOS runner is needed.

- A `prep` job per host architecture saves one cache of everything the build downloads (dependency sources, WebKit, Node
  headers, the macOS SDK). Caches are only readable from the same ref and the default branch, so `prep` runs on `slim` and
  the schedule. LLVM is not in that cache but in one of its own: LLVM's release `23.1.5` (the version `mise.toml` installs
  too), cut down to the programs the build uses (1.3 GiB, 340 MiB cached); the first job downloads it, the others restore
  it. apt (small tools) and rustup are fetched in every job.
- Hosts: `linux-x64` builds on an x64 runner (its binary is run to verify it); `linux-arm64` and both `darwin` targets on
  an arm64 runner (`ubuntu-24.04-arm`: a cheaper minute, and upstream cross-compiles macOS from an aarch64 host too).
- The Bun that runs the build is the version in `LATEST`, the same as `mise.toml` uses; no workflow writes its own number.
- One ccache per target is restored and saved (`~/.bun/build-cache/ccache`, where `scripts/build` puts it; trimmed to 1500 MB
  before the save).
- Each target builds **three levels in succession**; before each, the tree is reset to the end of its series
  (`.github/scripts/slim/compile.sh`):
  1. **orig**, end of A: upstream as the tag has it, a stock release build, without ccache. Only its size is the point of this
     build; it is cached by the Bun version, so it is rebuilt only when the base moves. If it
     fails, the shipped builds are unaffected and the table shows a dash.
  2. **alone**, end of B: shipped as `bun-alone-<target>-v<version>-<N>`.
  3. **slim**, end of C: shipped as `bun-slim-<target>-v<version>-<N>`. It reuses the build directory (and ccache) of alone,
     so only what C changes recompiles.
  The size table comes from the artifacts of the run itself.
- Each shipped binary is verified. Linux binaries are run (smoke test). macOS binaries cannot run on Linux, so they get
  static checks only: Mach-O format and architecture, the minimum macOS version, and that nothing is linked outside
  `/usr/lib` and `/System/Library`.
- Run the workflow with `release` set to publish a **release** (not a prerelease; GitHub's "latest") tagged `bun-slim-v<version>-<N>`: `<version>` is Bun's
  version at the base tag and `<N>` the next free build number for it (`bun-slim-v1.4.5-0`, `bun-slim-v1.4.5-1`, ...).
  Its notes say why the two versions exist and hold the size table; the same table is committed to the top of this README
  (`[skip ci]`). The release also holds `bun-dist-standalone-slim-sizes.json` (orig, alone and slim bytes per target).
- [`slim-packslip.yaml`](.github/workflows/slim-packslip.yaml) signs the release with [packslip](https://packslip.dev/release/v1/)
  (called after the release, or dispatched with a tag) and uploads `packslip.sigstore.json` to it. `artifacts[].size` is the
  size of each of the eight zips (variant `alone` or `slim`); the extension `github.com/jubr/bun-slim` holds the size of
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
