# Build options of `bun-alone` and `bun-slim`

```sh
# bun-alone, before the cut
bun scripts/build.ts --profile=release --canary=off --build-type=MinSizeRel --trimmable=on --variant="bun-alone v1.5.0-0" \
  --os=linux --arch=x64 --abi=gnu --build-dir=build/release-trimmable

# bun-slim, before the cut: the same, plus
  --variant="bun-slim v1.5.0-0" --slim=all
```

Then [`scripts/slim/cut.ts`](../../scripts/slim/cut.ts) cuts the features out ([how](bun-slim.md#cut-one-locally)).

| Option | Where | Effect |
| --- | --- | --- |
| `--profile=release` | `scripts/build/profiles.ts` | a release build |
| `--canary=off` | `scripts/build/config.ts` | not a canary build |
| `--build-type=MinSizeRel` | `scripts/build/config.ts` (`smol`) | optimise for size instead of speed |
| `--trimmable=on` | `scripts/build/config.ts` | the binary can be cut by `--trim`. Needs an `lld` link, so not a native macOS build |
| `--variant=<text>` | `scripts/build/config.ts` (series B) | the name the "not there" messages end with |
| `--slim=<parts>` | `scripts/build/slim.ts` (series C) | leave out [parts](bun-slim.md#build-cfgs-bun-slim-only) |
| Rust `opt-level=s` | `scripts/build/rust.ts` (series C, `rust_size`) | `CARGO_PROFILE_RELEASE_OPT_LEVEL=s` when `smol` is on |

`MinSizeRel` compiles C and C++ with upstream's `-Os`. So `bun-alone` has that only, and `bun-slim` also compiles its Rust
for size. The stock release build of Bun uses neither, and that build is "Upstream Bun" in the size tables.

## The trim link decides which levels can be used

A trimmable link checks that every part `--trim` can remove is still separable: its entry points are real functions, and
nothing that stays reaches them past their guard. The tables of those checks (`src/trim/features/*.def`) are written for the
configuration upstream ships, and what the compiler inlines depends on the size level. A build that fails one of them
(`GuardWithoutReference`, `UndeclaredUse`, `EntryPointReferencedByRetainedCode`) is not used: **no check is silenced or
weakened**, because a cut runtime is only correct if they hold.

The `trim: these c-function names are not in the ... link` and `... cxx-function patterns match nothing` lines are not
failures: upstream's own configuration prints them too.

Tried on Bun 1.5.0 with every `bun-slim` part on (size of the cut runtime in bytes, linux-arm64):

| C++ | Rust | Trim link | Size |
| --- | --- | --- | ---: |
| `Release` (`-O3`) | `opt-level=3` | passes | 85,578,528 |
| `-Os` | `opt-level=3` | passes | 83,743,648 |
| `Release` (`-O3`) | `opt-level=s` | passes | 80,990,944 |
| `MinSizeRel` (`-Os`) | `opt-level=s` | passes, **used** | 79,090,400 |
| `-Oz` | `opt-level=3` | fails | - |
| `Release` (`-O3`) or `-Os` | `opt-level=z` | fails | - |

So the `-Oz` commit and the `opt-level=z` part that the patch set had up to Bun 1.4.5 are gone. Try the levels again after a
new upstream tag: which ones pass depends on the code of that release.

JavaScriptCore is a prebuilt library and sets the size floor; nothing here changes it.

Each release measures the real numbers for its four targets: see its notes, or the table at the top of the
[README](../../README.md).
