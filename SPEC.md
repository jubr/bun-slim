# SPEC

## §G GOAL
patch set on oven-sh/bun stay small + rebasable, build + release `bun-alone` and `bun-slim` for `bun build --compile --compile-executable-path`, decisions in one `SPEC.md`.

## §C CONSTRAINTS
- fork, ⊥ rewrite. ∀ diff from upstream visible, small, easy to carry forward.
- nothing here replaces Bun. want Bun → [oven-sh/bun](https://github.com/oven-sh/bun). its README = `README.BUN.md`.
- `main` = mirror of oven-sh/bun `main`. ⊥ patches. fast-forward only.
- `bun-vX.Y.Z` = upstream tag as a branch, one per release the patch set has sat on. ⊥ patches.
- `slim` = default branch. three series on one upstream tag. history rewritten. push = `--force-with-lease`.
- ⊥ base other work on `slim`. open a PR against it.
- series A subject `tooling:` = no source. tree at end of A = upstream = orig build.
- series B = [oven-sh/bun#32262](https://github.com/oven-sh/bun/pull/32262) as upstream wrote it, plus `build: smol uses -Oz instead of -Os`, plus `build: --variant`. = alone build. ⊥ other edits inside B. a rebase onto a new tag only replays B.
- change to bun-alone beyond that PR → series C (then it is bun-slim) or a new explicit decision.
- series C subject `slim:` = `--slim=<parts>`, then one commit per part. slim build = `--slim=all`.
- `[skip ci]` commits ∉ any series. they sit on top. the size-table commit is one.
- tooling ∈ A only. a build checks out a level while its script runs. a tooling file that differs between levels is rewritten under the script.
- same blob at end of A and end of C: `.github/scripts/slim`, `.github/actions/slim-toolchain`, `.github/actions/slim-setup-bun`, `scripts/slim`.
- tooling fix = `git commit --fixup` into the right A commit, then `git rebase -i --autosquash`. bun-slim source fix = new `slim:` commit or fixup into one.
- not-source files start with `slim-` or sit in a `slim/` dir: `scripts/slim/`, `docs/slim/`, `.github/scripts/slim/`, `.github/actions/slim-*`, `.github/workflows/slim-*.yaml`.
- slim agent skills ∈ `.agents/skills/`. ⊥ under `.claude/` — upstream owns that tree (skills, hooks, commands). rebase onto a new tag must not mix or drop the slim layer.
- [cavekit](https://github.com/juliusbrussee/cavekit) in `.agents/skills/` = trial for brevity. one `SPEC.md`, encoding in `FORMAT.md`. skill bodies = upstream `skills/*/SKILL.md`, directory and cross-refs prefixed `ck-`.
- `bs-spec-{start,iterate,pipeline,wrapup}` = `vw-spec-*` from [jubr/variant-worktrees](https://github.com/jubr/variant-worktrees) `f9bbc1bb`, copied into `.agents/skills/`, adapted to cavekit. `name` + skill cross-refs use prefix `bs-spec-`. that repo's `vw-spec-*` ⊥ edited from here.
- inside `bs-spec-*`: `openspec-explore` → `ck-grill`, `openspec-propose` → `ck-spec`, `openspec-apply-change` → `ck-build`, `openspec-archive-change` → `ck-check`. `openspec-sync-specs` ∉ (one `SPEC.md`, ⊥ delta tree, ⊥ `openspec/changes/`). ⊥ `openspec` CLI.
- `tdd` copied from that same tree + commit into `.agents/skills/tdd/`. name stays `tdd`. body + `references/` unchanged.
- `bs-spec-start` = workspace + spec only. `variant -s $slug create --pull-ff --mise-install=bg`, then `ck-spec`. one commit of `SPEC.md` (+ `FORMAT.md` if touched). ⊥ product code in that commit. next = `bs-spec-iterate`. hard gate reads `SPEC.md`, `maintaining-slim-patchsets`. `FORMAT.md` ⊥ required read. unclear scope → `ck-grill` first. Bun source slice also reads `AGENTS.md`.
- `bs-spec-iterate` implements §T rows whose task text starts `$slug:`. verify = cited §V. ⊥ `task check:*` (no Taskfile). Bun source slice → `bun bd test` per `AGENTS.md`. size-check = `SPEC.md`, not an OpenSpec change dir.
- `bs-spec-pipeline` PR base = `slim`. ⊥ `gh pr merge`. ⊥ dispatch `slim-build` (hours, runs on `slim` only, push only when asked).
- `bs-spec-wrapup` = `ck-check`, leftover §T status commit if dirty, push, replay the slice onto `slim` per `maintaining-slim-patchsets` so series A, B, C stay in order, unless the user opts out. ⊥ `gh pr merge`. update the primary checkout. `variant -s $slug implode` only after that checkout is the landed tip. ⊥ `openspec/changes/archive/`.
- commit that only touches `.agents/skills/**`, `SPEC.md`, `FORMAT.md`, or the Agent skills section of `README.md` → subject prefix `tooling:`. ⊥ ck-build default subject `T<n>:` (`level_rev` keys off the subject). body cites `§T.n`.
- PR #1, head `slim` = permanent draft. ⊥ closed, ⊥ replaced, ⊥ merged. check `slim-do-not-merge` fails on it on purpose. base = branch named like the tag `slim` sits on, so the diff is the patch set. title `[latest] bun-vX.Y.Z ← slim: the patch set (permanent draft)`.
- one representative PR per release candidate. ⊥ merge on GitHub. merging = releasing.
- ∀ build is a run of `slim`. a GitHub run reads caches only from its own ref and the default branch. a run on a feature branch starts cold and its caches serve nobody.
- a push to `slim` that touches the workflow, `.github/scripts/slim/*`, `.github/actions/slim-*`, or `scripts/slim/*.ts` starts a full build (hours). say so before that push. ⊥ push unless asked.
- Bun that runs the build = file `LATEST`. `mise.toml` and `.github/actions/slim-setup-bun` read it. `sync-from-upstream.ts` refuses a CI file that writes a Bun version of its own.
- on rebase, merge driver keeps our `README.md`. upstream `README.md` → `README.BUN.md`.
- upstream `.github/workflows/release.yml` ⊥ reused. it signs, uploads to S3, publishes to npm and Homebrew, and runs only in the `oven-sh` org.
- `bun-slim` ⊥ everyday default. it is the executable `bun build --compile --compile-executable-path` embeds, for programs that use none of the dropped parts. a program that needs a dropped part uses `bun-alone` or stock Bun.
- C++ `-Os` for `smol` ⊥ link on LLVM 23.1.5 (undefined `Zig::generateNativeModule_UTF8Validate`, thin LTO). `-Oz` does. only the first `-Os` entry, the one for `smol`, changes. the LTO entry stays. Rust `opt-level=z` ∈ series C only → `bun-alone` has `-Oz` only, `bun-slim` has both.
- `--tinycc=off` alone ⊥ link. Rust `ffi` still references TinyCC. replacing `ffi_body` is what lets it drop out.
- tried, not kept: `--web-assembly=off` (byte-identical, code is in prebuilt JavaScriptCore), `lshpack` (0.86 MB in a linker map but `.bss`, not file size), Rust behind `node:http2` / `node:quic` / `Bun.sql` (tens of KB, stubs cost more), HTTP/2 + HTTP/3 fetch client (~0.2 MB, ~70 call sites in `bun_http`), shell / Redis / `HTMLRewriter` / markdown / archive (~0.1 MB each), `bun_css` + bundler (reachable from transpiler + parser), crash-report upload off (no size change).

## §I INTERFACES
- cmd `I.sync`: `bun scripts/slim/sync-from-upstream.ts` with `--dry-run`, `--push`, `--continue --tag bun-vX.Y.Z`, `--no-sync`, `--pr-only` → fast-forward `main` from oven-sh/bun, stop when newest upstream `bun-vX.Y.Z` is not newer, replicate that tag (API ref, fallback `git push origin <tag>`), branch `bun-vX.Y.Z` at the tag, `git rebase -i --onto <tag> <old tag> slim` dropping `[skip ci]`, old tip kept as `slim-on-<old tag>`, refresh `README.BUN.md`. `--push` also pushes `slim-on-<old tag>`, `--force-with-lease` `slim`, retargets PR #1 (reopen if closed). `--pr-only` does only that retarget.
- cmd `I.repr-create`: `bun scripts/slim/repr-pr.ts create --slug <slug> --title "<what>"` with `--from slim`, `--n <N>`, `--push`, `--dry-run` → must be on `--from` with a clean tree. branch `bun-slim-vX.Y.Z-N-<slug>` at end of C, no `[skip ci]` inside the series. N > 0 adds one `[skip ci]` merge commit: tree = clean set, second parent = tag of release N-1 (else the PR diffs the whole patch set). `--push` force-pushes the branch (no workflow on it), makes base branch `bun-slim-vX.Y.Z-<N-1>` at the previous tag if missing (N = 0 base = `bun-vX.Y.Z`), opens or updates draft PR title `[vX.Y.Z-N] <what>`. `--slug` = lowercase, digits, dashes.
- cmd `I.repr-release`: `bun scripts/slim/repr-pr.ts release --head <branch> --tag bun-slim-vX.Y.Z-N` → comment `Released as [tag](release url)` first, append ` [merged]` to the title, close. a failed close still leaves the comment. failure is a warning only. release job runs this.
- cmd `I.sizes`: `bun scripts/slim/markdownify-sizes.ts --sizes DIR --version X.Y.Z --n N --notes notes.md` with `--readme README.md`, `--json OUT` → notes + rewrite between `<!-- slim-sizes:start -->` and `<!-- slim-sizes:end -->`. json `{tag, version, n, targets: {<target>: {orig, alone, slim}}}`. `orig` null → table cell `-`.
- cmd `I.compile`: `.github/scripts/slim/compile.sh <level> <target>`, level ∈ `orig`, `alone`, `slim` → `out/orig/bun-orig`, `out/alone/bun-alone`, `out/slim/bun-slim`. refuses tracked changes. detaches at the level, puts the tree back after.
- cmd `I.build`: `bun scripts/build.ts --standalone=on --build-type=MinSizeRel --slim=<parts>`. `<parts>` = comma list of `all`, `none`, a part name, or `-part`, left to right (`all,-ffi`, `image,check`). order = `SLIM_PARTS` in `scripts/build/slim.ts`. each part = rustc cfg `cfg_slim_<part>`. every part on → `cfg_slim_all`. `--slim=none` = bun-alone. `--variant=<text>` is the name in refusal messages, read by `option_env!` in `bun_runtime` (`compile.sh` passes `bun-<level> v<version>-<N>`). no `--variant` → the binary calls itself `bun-alone`. a local build name is only `bun-slim`. plain `--version` does not carry the name.
- cmd `I.level`: `bash -c 'source .github/scripts/slim/lib.sh; level_rev orig; level_rev alone; level_rev slim'` → three different commits. orig = newest `tooling:` commit. alone = newest commit that is neither `slim:` nor `[skip ci]`. slim = newest non-`[skip ci]` commit. fails when a series is missing or when the four tooling paths differ between end of A and end of C. walks first-parent (`git log --first-parent`).
- ci `I.ci`: `.github/workflows/slim-build.yaml` runs on `slim` only. input `ref` = what to build (empty = `slim`). input `release=true` publishes. jobs `prep` → `plan` → `build` matrix `linux-x64`, `linux-arm64`, `darwin-x64`, `darwin-arm64` → `release`. dispatch `gh workflow run slim-build.yaml --ref slim -f ref=<branch> -f release=true`. `plan` fails if the branch `X.Y.Z-N` is not the next release, or if the run is not on `slim`. orig = `--profile=release`, `continue-on-error`, `CCACHE_DISABLE=1`, cache key by Bun version. alone = `--standalone=on --build-type=MinSizeRel`. slim = same flags, same build dir as alone. darwin cross-compiled from Linux. linux-x64 verified by running the binary. hosts: `linux-x64` on `ubuntu-24.04`, the other three on `ubuntu-24.04-arm`.
- ci `I.packslip`: `.github/workflows/slim-packslip.yaml` after `release`, or dispatch with `tag` → signs eight zips with packslip, uploads `packslip.sigstore.json`. `artifacts[].size` = zip size. extension `github.com/jubr/bun-slim`, key `bun-upstream-<target>-v<version>-size` = orig bytes. only on `slim`.
- file `I.docs`: `docs/slim/bun-standalone.md`, `docs/slim/bun-slim.md`, `docs/slim/compiler.md`. `README.md` size table at the top, between the slim-sizes markers.
- file `I.spec`: `SPEC.md` + `FORMAT.md` at the worktree root. skills at `.agents/skills/ck-{spec,build,check,grill,research,review,deepen,caveman,backprop}`, `bs-spec-{start,iterate,pipeline,wrapup}`, `tdd`, `maintaining-slim-patchsets`.
- cmd `I.bs-spec`: `/bs-spec-start $slug` → branch `feat/$slug`, spec commit. `/bs-spec-iterate` → §T rows prefixed `$slug:`. `/bs-spec-pipeline` → PR base `slim`. `/bs-spec-wrapup` → `ck-check`, land the slice on `slim` in series order unless the user opts out, implode after the primary checkout is that tip.
- release `I.rel`: tag `bun-slim-v<version>-<N>`. normal release, not a prerelease, `--latest`. eight zips `bun-alone-<target>-v<version>-<N>.zip` and `bun-slim-<target>-v<version>-<N>.zip`, plus `SHA256SUMS`, plus `bun-dist-standalone-slim-sizes.json`. `<version>` = `package.json` version. `<N>` = next free `bun-slim-v<version>-*` tag. branch of a candidate = `bun-slim-vX.Y.Z-N-<slug>`. branch `bun-slim-vX.Y.Z-N` = the tag, base of the next release PR. branch `slim-on-bun-vX.Y.Z` = last tip of `slim` on that tag, never rewritten.
- parts `I.parts`: `image`, `ffi`, `check`, `react_compiler`, `js_minify`, `http2`, `quic`, `repl`, `node_test`, `sql`, `wasi`, `stream_iter`, `sqlite_dlopen`, `rust_oz`. what a program sees is the table in `docs/slim/bun-slim.md`.

## §V INVARIANTS
V1: `level_rev orig`, `level_rev alone`, `level_rev slim` print 3 different commits, oldest to newest in that order.
V2: ∀ path ∈ `.github/scripts/slim`, `.github/actions/slim-toolchain`, `.github/actions/slim-setup-bun`, `scripts/slim` → tree at end of A = tree at end of C.
V3: ∀ commit that `I.repr-create` keeps inside the series → subject ∌ `[skip ci]`.
V4: `main` and every `bun-vX.Y.Z` branch ⊥ contain a patch commit.
V5: the PR with head `slim` stays open. base = `bun-vX.Y.Z` of the tag `slim` sits on. title = `[latest] bun-vX.Y.Z ← slim: the patch set (permanent draft)`. ⊥ merge.
V6: ∀ PR whose head matches `bun-slim-v*` → check `slim-do-not-merge` fails. ⊥ merge on GitHub.
V7: ∀ `slim-build` run → workflow ref = `slim`. jobs after `plan` checkout the `sha` `plan` resolved from input `ref`.
V8: linux `verify.sh` alone → `typeof Bun.Image === "function"`, `require("bun:ffi")` loads, `require("node:http2")` and `Bun.sql` load, `bun:sqlite` runs `select 1`. slim → `Bun.Image` is `undefined`, `require("bun:ffi").dlopen` throws a message matching `not available`, `require` of `node:http2` `node:quic` `node:repl` `node:test` `node:wasi` throws the same, `Bun.sql` throws the same, `bun:sqlite` still runs `select 1`, `bun --check` exits non-zero and stderr matches `not available`. both levels → `bun build`, `bun install`, `bun test` are refused.
V9: darwin verify ⊥ run the binary. Mach-O of the target arch. load commands only from `/usr/lib` and `/System/Library`. strings contain `-standalone`.
V10: README size numbers exist only between `<!-- slim-sizes:start -->` and `<!-- slim-sizes:end -->`. orig failure → cell `-` and alone + slim still ship.
V11: ∀ Bun version read by `mise.toml` or a workflow = contents of `LATEST`. ⊥ a second hardcoded Bun version in CI.
V12: after sync, `README.BUN.md` = `README.md` of the upstream tag `slim` sits on.
V13: series B = the #32262 commits as upstream wrote them, plus the `-Oz` commit and the `--variant` commit. ⊥ any other edit inside those commits.
V14: a new slim part = one `slim:` commit that adds the name to `SLIM_PARTS`, gates code with `cfg_slim_<part>`, and documents the part in `docs/slim/bun-slim.md`.
V15: `I.sync` ⊥ push unless `--push`. newest upstream tag not newer than the tag `slim` sits on → stop, no rebase.
V16: slim-only skills resolve under `.agents/skills/`. `maintaining-slim-patchsets` ∉ `.claude/`.
V17: files `.agents/skills/ck-{spec,build,check,grill,research,review,deepen,caveman,backprop}/SKILL.md` start from https://github.com/juliusbrussee/cavekit `skills/*/SKILL.md`, with `name` and skill cross-refs prefixed `ck-`.
V18: a "not available" command message ends with the build name, its release, and `https://github.com/jubr/bun-slim`. `bun --version` ⊥ include that sentence.
V19: files `.agents/skills/bs-spec-{start,iterate,pipeline,wrapup}/SKILL.md` exist. frontmatter `name` = directory name.
V20: ∀ `bs-spec-*` body → skill refs `openspec-explore` `openspec-propose` `openspec-apply-change` `openspec-sync-specs` `openspec-archive-change` ∉. map = `ck-grill` `ck-spec` `ck-build` `ck-check`. `openspec-sync-specs` has no successor.
V21: `.agents/skills/tdd/SKILL.md` `name` = `tdd`. `references/test-quality.md` + `references/mocking.md` present. skill ⊥ renamed.
V22: `bs-spec-start` commit for a slice contains only `SPEC.md` and, if edited, `FORMAT.md`.
V23: `bs-spec-pipeline` opens the PR with base `slim`. that skill ⊥ `gh pr merge` and ⊥ `workflow run slim-build`.
V24: `bs-spec-wrapup` ⊥ create `openspec/changes/archive/`. close-out runs `ck-check` before push.
V25: ∀ commit that only touches `.agents/skills/**`, `SPEC.md`, `FORMAT.md`, or the Agent skills section of `README.md` → subject starts `tooling:`. ⊥ subject `T<n>:`.

## §T TASKS
id|status|task|cites
T1|x|decision: ⊥ vendor `vw-spec-*` unchanged. workflow skills = `bs-spec-*` adapted to cavekit. `tdd` copied, name unchanged. source `vw-spec-*` ⊥ edited|V16,V19,V21
T2|.|measure `sqlite_dlopen` file-size drop on linux + windows ? `docs/slim/bun-slim.md` says not measured|I.parts
T3|x|bootstrap-vw-skills: write `bs-spec-start` from `vw-spec-start` @ `f9bbc1bb` per §C skill map|V19,V20,V22,I.bs-spec
T4|x|bootstrap-vw-skills: write `bs-spec-iterate` from `vw-spec-iterate` @ `f9bbc1bb`. implement = `ck-build` + `tdd`. §T filter = task text prefix `$slug:`|V19,V20,V25
T5|x|bootstrap-vw-skills: write `bs-spec-pipeline` from `vw-spec-pipeline` @ `f9bbc1bb`. PR base `slim`|V19,V23
T6|x|bootstrap-vw-skills: write `bs-spec-wrapup` from `vw-spec-wrapup` @ `f9bbc1bb`. close-out = `ck-check`|V19,V20,V24
T7|x|bootstrap-vw-skills: copy `tdd/` verbatim from `/Users/1000060011/jb/priv/vw/_v-mcp-variant-chat/.agents/skills/tdd` @ `f9bbc1bb`. name stays `tdd`|V21
T8|x|bootstrap-vw-skills: README Agent skills section names `bs-spec-*` + `tdd`. `I.spec` list matches the directories|V19,V21,I.spec

## §B BUGS
id|date|cause|fix
