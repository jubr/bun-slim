# SPEC

## §G GOAL
patch set on oven-sh/bun stay small + rebasable, build + release `bun-alone` and `bun-slim` for `bun build --compile --compile-executable-path`, cut with upstream `--trim` machinery, decisions in one `SPEC.md`. also cross-build full Buns from oven-sh/bun#50122 for the 4 archs, ship them as 1.5.1, measure `bun compile` / `--trim` AOT on one linux-x64 host.

## §C CONSTRAINTS
- fork, ⊥ rewrite. ∀ diff from upstream visible, small, easy to carry forward.
- nothing here replaces Bun. want Bun → [oven-sh/bun](https://github.com/oven-sh/bun). its README = `README.BUN.md`.
- `main` = mirror of oven-sh/bun `main`. ⊥ patches. fast-forward only.
- `bun-vX.Y.Z` = upstream tag as a branch, one per release the patch set has sat on. ⊥ patches.
- `bun-v1.5.0-cross` = oven-sh/bun#50122 head as-is. reports 1.5.1. preview WebKit `autobuild-preview-pr-1130-…` accepted until WebKit#1130 lands on main and 50122 re-pins. slim, orig, alone, slim runtime, official cutter stay on `bun-v1.5.0`. ⊥ rebase slim onto `bun-v1.5.0-cross`.
- 1.5.1 names only for cross branch artifacts, zip names, baseline. release tag stays `bun-slim-v1.5.0-N`. cutter stays official Bun 1.5.0. cross Buns ⊥ cut alone/slim.
- baseline host = linux-x64 Bun built from `bun-v1.5.0-cross`. `--target` + `--trim` for all 4 archs. ⊥ native baseline runners. Windows ⊥.
- `slim` = default branch. three series on one upstream tag. history rewritten. push = `--force-with-lease`.
- ⊥ base other work on `slim`. open a PR against it.
- series A subject `tooling:` = no source. tree at end of A = upstream tag `slim` sits on = orig build. `bun-v1.5.0-cross` ∉ series A.
- series B = own `build:` commits, small: what a cut runtime needs to act as `bun` and name itself. = alone build. oven-sh/bun#32262 dropped at bun-v1.5.0: PR stale, its class-stub codegen deleted upstream, upstream `--trim` removes the command line itself.
- change that makes bun-alone smaller or different beyond series B → series C (then it is bun-slim) or a new explicit decision.
- series C subject `slim:` = `--slim=<parts>`, then one commit per part. slim build = `--slim=all`.
- `[skip ci]` commits ∉ any series. they sit on top. the size-table commit is one.
- tooling ∈ A only. a build checks out a level while its script runs. a tooling file that differs between levels is rewritten under the script.
- same blob at end of A and end of C: `.github/scripts/slim`, `.github/actions/slim-toolchain`, `.github/actions/slim-setup-bun`, `scripts/slim`.
- tooling fix = `git commit --fixup` into the right A commit, then `git rebase -i --autosquash`. bun-slim source fix = new `slim:` commit or fixup into one.
- not-source files start with `slim-` or sit in a `slim/` dir: `scripts/slim/`, `docs/slim/`, `.github/scripts/slim/`, `.github/actions/slim-*`, `.github/workflows/slim-*.yaml`.
- slim agent skills ∈ `.agents/skills/`. ⊥ under `.claude/` — upstream owns that tree (skills, hooks, commands). rebase onto a new tag must not mix or drop the slim layer.
- [cavekit](https://github.com/juliusbrussee/cavekit) in `.agents/skills/` = trial for brevity. one `SPEC.md`, encoding in `FORMAT.md`. skill bodies = upstream `skills/*/SKILL.md`, directory and cross-refs prefixed `ck-`.
- `bs-spec-start` calls `ck-grill` when scope unclear, and calls `ck-spec`. `bs-spec-iterate` calls `ck-build`; scope change or wrong invariant → `ck-spec`. `bs-spec-wrapup` calls `ck-check`; spec fix → `ck-spec`; code fix → `bs-spec-iterate`. `bs-spec-pipeline` ⊥ restate `ck-spec`, `ck-build`, `ck-check`. `name` + skill cross-refs use prefix `bs-spec-`.
- `tdd` name stays `tdd`. `references/test-quality.md` + `references/mocking.md` present.
- `bs-spec-start` = workspace + spec only. `variant -s $slug create --pull-ff --mise-install=bg`, then `ck-spec`. one commit of `SPEC.md` (+ `FORMAT.md` if touched). ⊥ product code in that commit. next = `bs-spec-iterate`. hard gate reads `SPEC.md`, `maintaining-slim-patchsets`. `FORMAT.md` ⊥ required read. unclear scope → `ck-grill` first. Bun source slice also reads `AGENTS.md`.
- `bs-spec-iterate` implements §T rows whose task text starts `$slug:`. verify = cited §V. ⊥ `task check:*` (no Taskfile). Bun source slice → `bun bd test` per `AGENTS.md`. size-check = `SPEC.md`.
- `bs-spec-pipeline` PR base = `slim`. ⊥ `gh pr merge`. ⊥ dispatch `slim-build` (hours, runs on `slim` only, push only when asked).
- `bs-spec-wrapup` = `ck-check`, leftover §T status commit if dirty, push, replay the slice onto `slim` per `maintaining-slim-patchsets` so series A, B, C stay in order, unless the user opts out. ⊥ `gh pr merge`. update the primary checkout. `variant -s $slug implode` only after that checkout is the landed tip.
- commit that only touches `.agents/skills/**`, `SPEC.md`, `FORMAT.md`, or the Agent skills section of `README.md` → subject prefix `tooling:`. ⊥ ck-build default subject `T<n>:` (`level_rev` keys off the subject). body cites `§T.n`.
- PR #1, head `slim` = permanent draft. ⊥ closed, ⊥ replaced, ⊥ merged. check `slim-do-not-merge` fails on it on purpose. base = branch named like the tag `slim` sits on, so the diff is the patch set. title `[latest] bun-vX.Y.Z ← slim: the patch set (permanent draft)`.
- one representative PR per release candidate. ⊥ merge on GitHub. merging = releasing.
- ∀ release = a run of `slim`. a GitHub run reads caches only from its own ref and the default branch. run w/o `release` may be on a feature branch: cold, its caches serve nobody.
- a push to `slim` that touches the workflow, `.github/scripts/slim/*`, `.github/actions/slim-*`, or `scripts/slim/*.ts` starts a full build (hours). say so before that push. ⊥ push unless asked.
- Bun that runs the build = file `LATEST`. `mise.toml` and `.github/actions/slim-setup-bun` read it. `sync-from-upstream.ts` refuses a CI file that writes a Bun version of its own.
- on rebase, merge driver keeps our `README.md`. upstream `README.md` → `README.BUN.md`.
- upstream `.github/workflows/release.yml` ⊥ reused. it signs, uploads to S3, publishes to npm and Homebrew, and runs only in the `oven-sh` org.
- `bun-slim` ⊥ everyday default. it is the executable `bun build --compile --compile-executable-path` embeds, for programs that use none of the dropped parts. a program that needs a dropped part uses `bun-alone` or stock Bun.
- size level = `MinSizeRel` (C++ upstream `-Os`) + Rust `opt-level=s` ∈ series C only (`rust_size`). `-Oz`, `opt-level=z` ⊥: trim link refuses on 1.5.0. trim link check ⊥ silenced, ⊥ weakened; flag | part that fails it is dropped.
- removal of a part = upstream trim feature (`src/trim/features/*.def`) when one exists, cut after link. ⊥ new per-site cfg for such a part. cfg only for `rust_size`, `js_minify`, `sqlite_dlopen`, `node_test`, `wasi`, `stream_iter`.
- ⊥ edit `src/trim/features/` feature list: the cutter is official Bun, its feature-list hash must match the runtime it cuts.
- cutter = official Bun whose version = `package.json` version. ≠ `LATEST` (bootstrap Bun that runs the build).
- runtime build = `--trimmable=on --canary=off --build-type=MinSizeRel`. trimmable needs lld ∴ a native macOS link is never trimmable. darwin stays cross-linked from Linux.
- bun-alone + bun-slim keep the JIT and run uncompiled JS. ⊥ AOT base: `bun compile` wants a template of the same revision. AOT programs → stock `bun compile --trim`, shown as baseline.
- `--tinycc=off` alone ⊥ link (bun-v1.4.5). trim feature `Ffi` cuts it now.
- tried, not kept: `--web-assembly=off` (byte-identical, code is in prebuilt JavaScriptCore), `lshpack` (0.86 MB in a linker map but `.bss`, not file size), Rust behind `node:http2` / `node:quic` / `Bun.sql` (tens of KB, stubs cost more), HTTP/2 + HTTP/3 fetch client (~0.2 MB, ~70 call sites in `bun_http`), shell / Redis / `HTMLRewriter` / markdown / archive (~0.1 MB each), `bun_css` + bundler (reachable from transpiler + parser), crash-report upload off (no size change).

## §I INTERFACES
- cmd `I.sync`: `bun scripts/slim/sync-from-upstream.ts` with `--dry-run`, `--push`, `--continue --tag bun-vX.Y.Z`, `--no-sync`, `--pr-only` → fast-forward `main` from oven-sh/bun, stop when newest upstream `bun-vX.Y.Z` is not newer, replicate that tag (API ref, fallback `git push origin <tag>`), branch `bun-vX.Y.Z` at the tag, `git rebase -i --onto <tag> <old tag> slim` dropping `[skip ci]`, old tip kept as `slim-on-<old tag>`, refresh `README.BUN.md`. `--push` also pushes `slim-on-<old tag>`, `--force-with-lease` `slim`, retargets PR #1 (reopen if closed). `--pr-only` does only that retarget.
- cmd `I.repr-create`: `bun scripts/slim/repr-pr.ts create --slug <slug> --title "<what>"` with `--from slim`, `--n <N>`, `--push`, `--dry-run` → must be on `--from` with a clean tree. branch `bun-slim-vX.Y.Z-N-<slug>` at end of C, no `[skip ci]` inside the series. N > 0 adds one `[skip ci]` merge commit: tree = clean set, second parent = tag of release N-1 (else the PR diffs the whole patch set). `--push` force-pushes the branch (no workflow on it), makes base branch `bun-slim-vX.Y.Z-<N-1>` at the previous tag if missing (N = 0 base = `bun-vX.Y.Z`), opens or updates draft PR title `[vX.Y.Z-N] <what>`. `--slug` = lowercase, digits, dashes.
- cmd `I.repr-release`: `bun scripts/slim/repr-pr.ts release --head <branch> --tag bun-slim-vX.Y.Z-N` → comment `Released as [tag](release url)` first, append ` [merged]` to the title, close. a failed close still leaves the comment. failure is a warning only. release job runs this.
- cmd `I.sizes`: `bun scripts/slim/markdownify-sizes.ts --sizes DIR --version X.Y.Z --n N --notes notes.md` with `--readme README.md`, `--json OUT` → notes + rewrite between `<!-- slim-sizes:start -->` and `<!-- slim-sizes:end -->`. reads `sizes-<target>.json` + `sizes-baseline-<target>.json`. json `{tag, version, n, targets: {<target>: {orig, alone, slim, compile, trim}}}`. `orig`, `compile`, `trim` null → table cell `-`.
- cmd `I.compile`: `.github/scripts/slim/compile.sh <level> <target>`, level ∈ `orig`, `alone`, `slim` → `out/orig/bun-orig`, `out/alone/bun-alone`, `out/slim/bun-slim` (alone + slim = cut by `I.cut`). refuses tracked changes. detaches at the level, puts the tree back after.
- cmd `I.build`: `bun scripts/build.ts --build-type=MinSizeRel --trimmable=on --canary=off --variant=<text> --slim=<parts>`. `<parts>` = comma list of `all`, `none`, a part name, or `-part`, left to right (`all,-wasi`, `rust_oz,js_minify`). order = `SLIM_PARTS` in `scripts/build/slim.ts`. each part = rustc cfg `cfg_slim_<part>`. every part on → `cfg_slim_all`. no `--variant` → build does not name itself. plain `--version` does not carry the name.
- cmd `I.cut`: `bun scripts/slim/cut.ts --level <alone|slim> --target <target> --runtime <built exe> --out <path>` with `--bun <cutter>`, `--explain` → `<cutter> build --compile --target=bun-<target> --compile-executable-path=<exe> --trim-without=<list of level> --compile-exec-argv=--bun-slim-runtime bun-slim-runtime.js`. lists = §I `I.parts`, names = `feature` lines of `src/trim/features/*.def` (⊥ public `trim-feature` names). cutter version ≠ `package.json` → fail. result read back, a listed feature still present → fail. result acts as `bun` without `BUN_BE_BUN`. `--explain` prints kept + removed.
- cmd `I.baseline`: `bun scripts/slim/baseline.ts --target <target> --out sizes-baseline-<target>.json` with `--bun <linux-x64 Bun from bun-v1.5.0-cross>` `--exe <full 50122 Bun of target>` → linux-x64 host. `{target, compile: N, trim: N}` = bytes of `bun compile --target=bun-<target> --compile-executable-path=<exe> hello.ts` and the same with `--trim`.
- branch `I.cross`: `bun-v1.5.0-cross` at oven-sh/bun#50122 head. full Bun per target `linux-x64`, `linux-arm64`, `darwin-x64`, `darwin-arm64`, `--profile=release --canary=off --trimmable=on`. linux-x64 of those = baseline host. `--trim` needs the trim table.
- cmd `I.level`: `bash -c 'source .github/scripts/slim/lib.sh; level_rev orig; level_rev alone; level_rev slim'` → three different commits. orig = newest `tooling:` commit. alone = newest commit that is neither `slim:` nor `[skip ci]`. slim = newest non-`[skip ci]` commit. fails when a series is missing or when the four tooling paths differ between end of A and end of C. walks first-parent (`git log --first-parent`).
- ci `I.ci`: `.github/workflows/slim-build.yaml`: dispatch, push to `slim` on build paths, schedule (`prep` only). input `ref` = what to build (empty = ref of the run). input `release=true` publishes. jobs `prep` → `plan` → `build` + `cross` + `baseline` → `release` → `packslip`. `build` matrix `linux-x64`, `linux-arm64`, `darwin-x64`, `darwin-arm64`. `cross` same matrix, checkout `bun-v1.5.0-cross`, full Bun `--profile=release --canary=off --trimmable=on`. `baseline` one job on `ubuntu-24.04`. dispatch `gh workflow run slim-build.yaml --ref slim -f ref=<branch> -f release=true`. `plan` fails if `release` and the run is not on `slim`, or if the branch `X.Y.Z-N` is not the next release. run without `release` may use a feature branch (cold caches). orig = `--profile=release --canary=off`, `continue-on-error`, `CCACHE_DISABLE=1`, cache key by Bun version. alone = `--profile=release --canary=off --build-type=MinSizeRel --trimmable=on --variant=<text>` → `I.cut`. slim = same + `--slim=all`, same build dir as alone → `I.cut`. cutter = `.github/scripts/slim/cutter.sh`. `baseline` = `I.baseline` on linux-x64 with the `cross` artifacts; `release` waits, ⊥ requires baseline. darwin cross-compiled from Linux. linux-* verified by running the binary. build hosts: `linux-x64` on `ubuntu-24.04`, the other three on `ubuntu-24.04-arm`.
- ci `I.packslip`: `.github/workflows/slim-packslip.yaml` after `release`, or dispatch with `tag` → signs twelve zips with packslip, uploads `packslip.sigstore.json`. `artifacts[].size` = zip size. extension `github.com/jubr/bun-slim`, key `bun-upstream-<target>-v<version>-size` = orig bytes. only on `slim`.
- file `I.docs`: `docs/slim/bun-standalone.md`, `docs/slim/bun-slim.md`, `docs/slim/compiler.md`. `README.md` size table at the top, between the slim-sizes markers.
- file `I.spec`: `SPEC.md` + `FORMAT.md` at the worktree root. skills at `.agents/skills/ck-{spec,build,check,grill,research,review,deepen,caveman,backprop}`, `bs-spec-{start,iterate,pipeline,wrapup}`, `tdd`, `maintaining-slim-patchsets`.
- cmd `I.bs-spec`: `/bs-spec-start $slug` → branch `feat/$slug`, spec commit. `/bs-spec-iterate` → §T rows prefixed `$slug:`. `/bs-spec-pipeline` → PR base `slim`. `/bs-spec-wrapup` → `ck-check`, land the slice on `slim` in series order unless the user opts out, implode after the primary checkout is that tip.
- release `I.rel`: tag `bun-slim-v<version>-<N>`. normal release, not a prerelease, `--latest`. twelve zips `bun-alone-<target>-v<version>-<N>.zip`, `bun-slim-<target>-v<version>-<N>.zip`, `bun-cross-<target>-v<cross-version>-<N>.zip`. `<cross-version>` = `package.json` of `bun-v1.5.0-cross` (1.5.1 at PR head), plus `SHA256SUMS`, plus `bun-dist-standalone-slim-sizes.json`. `<version>` = `package.json` version of slim (1.5.0). `<N>` = next free `bun-slim-v<version>-*` tag. branch of a candidate = `bun-slim-vX.Y.Z-N-<slug>`. branch `bun-slim-vX.Y.Z-N` = the tag, base of the next release PR. branch `slim-on-bun-vX.Y.Z` = last tip of `slim` on that tag, never rewritten.
- parts `I.parts`: cut after link, both levels (`ALONE` in `cut.ts`): `BuildCommand`, `Bundler`, `Install`, `TestCommand`, `Lint`, `Fmt`, `LintModuleLoading`, `LintJavaScript`, `Check`, `AotCompiler`, `ImageCompiler`, `Repl` (= `bun repl`), `Create`, `Upgrade`, `InternalForTesting`. cut in slim only: `Image`, `Ffi`, `ReactCompiler`, `NodeHttp2`, `NodeQuic`, `Sql`, `NodeRepl` (= `node:repl`). cfg in slim only: `js_minify`, `node_test`, `wasi`, `stream_iter`, `sqlite_dlopen`, `rust_size`. what a program sees is in `docs/slim/bun-slim.md`.

## §R RESEARCH
id|topic|finding|src
R1|50122|`bun compile --target` + `--aot` any platform. PR head `ad79f852213c68ea156561810199d2f8cf11ed98`. package.json 1.5.1. preview WebKit|https://github.com/oven-sh/bun/pull/50122
R2|tag vs PR|`bun-v1.5.0` ancestor of PR. tag..PR = 137 commits, 1604 files. trim `src/trim/features` unchanged vs tag|git fetch pull/50122
R3|AOT identity|template of another build → `TemplateDiffers`, note `use a Bun built from the same sources with the same configuration`|src/runtime/cli/compile_command/failure.rs
R4|preview pin|GitHub deletes preview tarball when WebKit PR merges/closes. 50122 text: re-pin before merge|PR 50122 review on webkit.ts

## §V INVARIANTS
V1: `level_rev orig`, `level_rev alone`, `level_rev slim` print 3 different commits, oldest to newest in that order.
V2: ∀ path ∈ `.github/scripts/slim`, `.github/actions/slim-toolchain`, `.github/actions/slim-setup-bun`, `scripts/slim` → tree at end of A = tree at end of C.
V3: ∀ commit that `I.repr-create` keeps inside the series → subject ∌ `[skip ci]`.
V4: `main` and every `bun-vX.Y.Z` branch ⊥ contain a patch commit. `bun-v1.5.0-cross` = oven-sh/bun#50122 head, may contain that PR.
V5: the PR with head `slim` stays open. base = `bun-vX.Y.Z` of the tag `slim` sits on. title = `[latest] bun-vX.Y.Z ← slim: the patch set (permanent draft)`. ⊥ merge.
V6: ∀ PR whose head matches `bun-slim-v*` → check `slim-do-not-merge` fails. ⊥ merge on GitHub.
V7: ∀ `slim-build` run with `release` → workflow ref = `slim`. run without `release` may be on another ref. `build` checkout the `sha` `plan` resolved from input `ref`. `cross` checkout `bun-v1.5.0-cross`. `baseline` uses `cross` artifacts, ⊥ checkout of slim source for the compile.
V8: linux `verify.sh`, no `BUN_BE_BUN` set: both levels → `--version` = plain version, `-e`, script file, `Bun.serve` + fetch, node:crypto, `bun:sqlite` `select 1` work. `bun build`, `install`, `test`, `--check`, `lint`, `fmt`, `check`, `repl`, `create`, `upgrade`, `compile` refused, exit 70. `Bun.build` throws. app built with `--compile-executable-path` runs, `execArgv` empty. alone: `new Bun.Image`, `bun:ffi`, `node:http2`, `Bun.sql` work; `node:quic`, `node:repl`, `node:test`, `node:wasi` load. slim: use of `Bun.Image`, `bun:ffi`, `node:http2`, `node:quic`, `node:repl`, `node:test`, `node:wasi`, `node:stream/iter`, `Bun.sql` throws. ∀ such message ∋ notice `This is <variant>, a smaller build of Bun: https://github.com/jubr/bun-slim`: `ERR_FEATURE_REMOVED` & removed module = upstream text + notice; removed command = `error: This executable doesn't include <X>. Run bun instead.` + notice, exit 70; refused option (`--eval` & co, only when it needs a removed feature) = `error: <option> can't be used ... because --trim removed the feature it needs. <notice>`, exit 1; cfg stub = `<module> is not available in this build (bun-slim). <notice>`.
V9: darwin verify ⊥ run the binary. Mach-O of the target arch. load commands only from `/usr/lib` and `/System/Library`. strings contain the `--variant` name.
V10: README size numbers exist only between `<!-- slim-sizes:start -->` and `<!-- slim-sizes:end -->`. orig failure → cell `-` and alone + slim still ship.
V11: bootstrap Bun of `mise.toml` and workflows = contents of `LATEST`. cutter + alone/slim version = slim `package.json`. cross zip + baseline version = `package.json` of `bun-v1.5.0-cross`. ⊥ a hardcoded Bun version in CI.
V12: after sync, `README.BUN.md` = `README.md` of the upstream tag `slim` sits on.
V13: series B ⊥ touches `src/trim/features/`. each B commit states why a cut runtime needs it.
V14: a new slim part = either a trim feature added to the slim list in `scripts/slim/cut.ts`, or one `slim:` commit that adds the name to `SLIM_PARTS` and gates code with `cfg_slim_<part>`. both document it in `docs/slim/bun-slim.md`.
V15: `I.sync` ⊥ push unless `--push`. newest upstream tag not newer than the tag `slim` sits on → stop, no rebase.
V16: slim-only skills resolve under `.agents/skills/`. `maintaining-slim-patchsets` ∉ `.claude/`.
V17: files `.agents/skills/ck-{spec,build,check,grill,research,review,deepen,caveman,backprop}/SKILL.md` start from https://github.com/juliusbrussee/cavekit `skills/*/SKILL.md`, with `name` and skill cross-refs prefixed `ck-`.
V18: a removed-feature message of bun-alone or bun-slim names the build, its release, and `https://github.com/jubr/bun-slim`. `bun --version` ⊥ include that sentence.
V19: files `.agents/skills/bs-spec-{start,iterate,pipeline,wrapup}/SKILL.md` exist. frontmatter `name` = directory name.
V20: `bs-spec-start` calls `ck-grill` when scope unclear, and calls `ck-spec`. `bs-spec-iterate` calls `ck-build`; scope change or wrong invariant → `ck-spec`. `bs-spec-wrapup` calls `ck-check`; spec fix → `ck-spec`; code fix → `bs-spec-iterate`. `bs-spec-pipeline` ⊥ restate `ck-spec`, `ck-build`, `ck-check`.
V21: `.agents/skills/tdd/SKILL.md` `name` = `tdd`. `references/test-quality.md` + `references/mocking.md` present. skill ⊥ renamed.
V22: `bs-spec-start` commit for a slice contains only `SPEC.md` and, if edited, `FORMAT.md`.
V23: `bs-spec-pipeline` opens the PR with base `slim`. that skill ⊥ `gh pr merge` and ⊥ `workflow run slim-build`.
V24: `bs-spec-wrapup` close-out runs `ck-check` before push.
V25: ∀ commit that only touches `.agents/skills/**`, `SPEC.md`, `FORMAT.md`, or the Agent skills section of `README.md` → subject starts `tooling:`. ⊥ subject `T<n>:`.
V27: size table has `bun compile` and `bun compile --trim` columns per target, measured on linux-x64 with the Bun built from `bun-v1.5.0-cross`, `--target` of that column, template = full 50122 Bun of that target.
V28: cutter version = slim `package.json` `version`. baseline Bun version = `package.json` of `bun-v1.5.0-cross`. ⊥ hardcoded.
V29: ∀ cut runtime → `--explain` shows every feature of its level list under `removed`.
V30: ∀ size flag | slim part → trim link passes on 4 targets. fatal = `GuardWithoutReference`, `UndeclaredUse`, `EntryPointReferencedByRetainedCode`; "not in the link" lines = info.
V31: branch `bun-v1.5.0-cross` points at oven-sh/bun#50122 head `ad79f852213c68ea156561810199d2f8cf11ed98`.
V32: ∀ release → four zips `bun-cross-<target>-v<cross-version>-<N>.zip`. `<cross-version>` = `package.json` of `bun-v1.5.0-cross`. each zip's Bun `--version` = that version on a host that can run it. darwin checked as Mach-O of that arch.
V33: `baseline` job runs on `ubuntu-24.04` only. ⊥ `macos-*` baseline runners. four `sizes-baseline-<target>.json` from one host.
V34: shipped `bun-cross` zip names carry `package.json` version of `bun-v1.5.0-cross`. slim runtime `--version` stays `package.json` of slim.
V35: ∀ bun-cross → `--trimmable=on`. linux verify: `build --compile --trim` with itself as template. darwin: section `.bun_trim` | `__bun_trim`.

## §T TASKS
id|status|task|cites
T1|x|decision: workflow skills = `bs-spec-*` on cavekit. `tdd` name stays `tdd`|V16,V19,V21
T2|.|measure `sqlite_dlopen` file-size drop on linux + windows ? `docs/slim/bun-slim.md` says not measured|I.parts
T3|x|bootstrap-vw-skills: write `bs-spec-start`. calls `ck-grill` + `ck-spec`|V19,V20,V22,I.bs-spec
T4|x|bootstrap-vw-skills: write `bs-spec-iterate`. implement = `ck-build` + `tdd`. §T filter = task text prefix `$slug:`|V19,V20,V25
T5|x|bootstrap-vw-skills: write `bs-spec-pipeline`. PR base `slim`|V19,V23
T6|x|bootstrap-vw-skills: write `bs-spec-wrapup`. close-out = `ck-check`|V19,V20,V24
T7|x|bootstrap-vw-skills: `tdd/` name stays `tdd`. `references/` present|V21
T8|x|bootstrap-vw-skills: README Agent skills section names `bs-spec-*` + `tdd`. `I.spec` list matches the directories|V19,V21,I.spec
T11|x|bump-bun-1-5: branch `bun-v1.5.0` at tag. replay series A on it. drop oven-sh/bun#32262 and cfg parts trim covers|V1,V4,V12
T12|x|bump-bun-1-5: series B on 1.5.0: cut runtime acts as `bun` (`-e`, script file, no `BUN_BE_BUN`), `--variant` in removed-feature messages|V8,V13,V18
T13|x|bump-bun-1-5: series C on 1.5.0: `--slim=<parts>` with `rust_size`, `js_minify`, `sqlite_dlopen`, `node_test`, `wasi`, `stream_iter`|V14,I.build,I.parts
T14|x|bump-bun-1-5: `cut.ts`, `compile.sh`, `verify.sh`, workflow, toolchain for 1.5.0 trimmable cross build|V2,V7,V8,V9,V28,V29,I.cut,I.compile
T15|x|bump-bun-1-5: `baseline.ts` + native baseline job + table columns `bun compile`, `bun compile --trim`|V10,V27,V28,I.baseline,I.sizes
T16|x|bump-bun-1-5: docs/slim, README, `maintaining-slim-patchsets`, sync script describe the 1.5.0 shape|V14,V16,I.docs
T17|x|bump-bun-1-5: build all 4 targets green, `verify.sh` passes, `--explain` checked|V1,V8,V9,V29
T18|x|bump-bun-1-5: README size table from real numbers, baselines included|V10,V27
T19|x|bump-bun-1-5: branch `bun-v1.5.0-cross` at oven-sh/bun#50122 head|V4,V31
T20|x|bump-bun-1-5: cross-build full 50122 Buns for 4 archs|V32,V35,I.ci,I.cross
T21|x|bump-bun-1-5: baseline on linux-x64 host with `--target`, drop native runners|V27,V33,I.baseline
T22|x|bump-bun-1-5: ship `bun-cross` zips in bun-slim release + packslip + size table|V10,V27,V32,V34,I.rel,I.packslip,I.sizes
T23|x|bump-bun-1-5: docs, README, `maintaining-slim-patchsets` describe cross Buns|I.docs
T24|x|bump-bun-1-5: verify 4 cross builds + baseline `--target`|V32,V33,V34,V35

## §B BUGS
id|date|cause|fix
B1|2026-12-22|`prefetch.sh` read ninja graph; bun-v1.5.0 build has own executor|list `dep_fetch*` edges via `build.ts -t targets all`
B2|2026-12-22|`-Oz` (B) & Rust `opt-level=z` (C) inline past what trim tables expect|drop `-Oz`, part `rust_size` = `s`. V30
B3|2026-12-30|cross Bun stock `--profile=release` has `.bun_features` but no `.bun_trim` ∴ baseline `--trim` fails `NoTrimTable`|V35
