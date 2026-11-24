# `bun-slim`: `bun-alone` with more left out

`bun-slim` is [`bun-alone`](bun-standalone.md) (the command line tools cut out) with more of the runtime left out. It is
meant as the executable that `bun build --compile --compile-executable-path` embeds, for programs known to use none of the
parts below.

**It may not be suited for everyday use.** A program that needs one of these parts uses `bun-alone` or stock Bun.

Both keep the JIT and run JavaScript that was not compiled ahead of time.

## Two ways a part is left out

| | Trim cut | Build cfg |
| --- | --- | --- |
| When | after the link | while compiling |
| What | upstream's trim features (`src/trim/features/*.def`), removed with the machinery behind `bun compile --trim` | a `--slim=<part>` of the build, each a rustc cfg `cfg_slim_<part>` |
| Who | [`scripts/slim/cut.ts`](../../scripts/slim/cut.ts), run by official Bun of the same version | [`scripts/build/slim.ts`](../../scripts/build/slim.ts) |
| Levels | `bun-alone` and `bun-slim` | `bun-slim` (`--slim=all`) |

A part that upstream already has a trim feature for is cut after the link. A cfg is only for what trim cannot remove.

The cut uses the internal feature names of the `.def` files, not the public `compile.trim` names: the public `cli` would
take `bun run` with it (the runtime runs script files through it), and the public `bundler` takes the React Compiler.

## Trim cuts, both `bun-alone` and `bun-slim`

| Part | Trim features | What a program sees |
| --- | --- | --- |
| bundler | `Bundler`, `BuildCommand` | `bun build` is refused. `Bun.build`, HTML imports and the development server throw `ERR_FEATURE_REMOVED` |
| package manager | `Install` | `bun install`, `add`, `remove`, `update`, `pm`, `bunx`, ... are refused |
| test runner | `TestCommand` | `bun test` is refused. Importing `bun:test` still works |
| lint, fmt | `Lint`, `Fmt`, `LintModuleLoading`, `LintJavaScript` | `bun lint` and `bun fmt` are refused |
| type checker | `Check` | `bun check` and `bun --check` are refused |
| AOT compiler | `AotCompiler`, `ImageCompiler` | nothing can be compiled ahead of time with it |
| REPL | `Repl` | `bun repl` is refused (`node:repl` stays in `bun-alone`) |
| create, upgrade | `Create`, `Upgrade` | `bun create`, `bun init` and `bun upgrade` are refused |
| test internals | `InternalForTesting` | no `bun:internal-for-testing`. While it stays, it keeps about 4 MB of what the cuts above drop |

`bun <file>`, `bun run`, `bun exec`, `-e`, `--print`, `--preload` and `--watch` stay.

## Trim cuts, `bun-slim` only

| Part | Trim feature | What a program sees |
| --- | --- | --- |
| `Bun.Image` | `Image` | `typeof Bun.Image` is still `"function"`; `new Bun.Image(...)` and `Blob.image()` throw |
| `bun:ffi` | `Ffi` | `require("bun:ffi")` and `import` of it fail, the pointer helpers included. TinyCC is gone |
| React Compiler | `ReactCompiler` | nothing to see: its users are the bundler and the test runner, which are cut already |
| `node:http2` | `NodeHttp2` | loading it fails. `fetch` and `Bun.serve` keep their HTTP/2 |
| `node:quic` | `NodeQuic` | loading it fails |
| `node:repl` | `NodeRepl` | loading it fails |
| `Bun.sql`, `Bun.SQL` | `Sql` | reading them works, using them throws, for SQLite URLs too. `bun:sqlite` and `node:sqlite` stay |

## Build cfgs, `bun-slim` only

| `--slim` part | What a program sees | What drops out |
| --- | --- | --- |
| `js_minify` | nothing, except that `fn.toString()` of a built-in function is minified source | whitespace of the embedded JS modules |
| `node_test` | loading `node:test` throws. `bun:test` stays | its JS |
| `wasi` | loading `node:wasi` throws | its JS |
| `stream_iter` | loading `node:stream/iter` or `node:zlib/iter` throws | their JS |
| `sqlite_dlopen` | `bun:sqlite` and `node:sqlite` load the system `libsqlite3` when first used, and fail when there is none. macOS does this already | the bundled sqlite on Linux (file size not measured) |
| `rust_size` | nothing | Rust is compiled with `opt-level=s` ([compiler options](compiler.md)) |

`--slim=<parts>` is a comma list of `all`, `none`, a part name, or `-part` to take one off again, read left to right
(`all,-wasi`, `rust_size,js_minify`). The parts and their order are `SLIM_PARTS` in `scripts/build/slim.ts`. When every part is
on, `cfg_slim_all` is set too. The modules a part replaces are `SLIM_JS_STUBS` in the same file.

## What it says about itself

Every message about something that is not there ends with the name of the build and where it comes from:

```
This is bun-slim v1.5.0-0, a smaller build of Bun: https://github.com/jubr/bun-slim
```

| What was used | Message before that sentence | Effect |
| --- | --- | --- |
| a removed API | upstream's `--trim` text | `Error` with `code: "ERR_FEATURE_REMOVED"` |
| a removed module | upstream's `Cannot load '<module>': ...` text | the load throws |
| a removed command | `error: This executable doesn't include <X>. Run bun instead.` | exit code 70 |
| an option that needs a removed feature | `error: <option> can't be used with this executable because --trim removed the feature it needs.` | exit code 1 |
| a `--slim` module | `<module> is not available in this build (bun-slim).` | the load throws |

Upstream's texts advise adding the feature to `compile.trim.allow` or importing the module by name. **That advice does not
work here**: the code is not in the runtime. Use `bun-alone` or stock Bun.

The name is `--variant=<text>` of the build (`compile.sh` passes `bun-<level> v<version>-<N>`, N being the build number of
the release; a local build is `bun-<level>`). A build without `--variant` has upstream's messages. Only `bun_runtime` and
the built-in modules read it. Plain `--version` does not carry it.

## Cut one locally

The runtime has to be built with `--trimmable=on`, which needs an `lld` link. A native macOS build links with Apple's `ld`
and is **not** trimmable, so there is nothing to cut: build on Linux (a darwin target cross-compiles from there).

```sh
# Everything at once, as CI does it (resets the tree to the level, so use a clean tree or a throwaway clone):
.github/scripts/slim/compile.sh slim linux-x64            # -> out/slim/bun-slim

# By hand:
bun scripts/build.ts --profile=release --canary=off --build-type=MinSizeRel --trimmable=on \
  --variant=bun-slim --slim=all --build-dir=build/release-trimmable
bun scripts/slim/cut.ts --level slim --target linux-x64 --runtime build/release-trimmable/bun --out out/slim/bun-slim \
  --bun "$(.github/scripts/slim/cutter.sh)" --explain
```

The cutter is official Bun whose version equals `package.json`'s (not the older one in `LATEST`); `cutter.sh` downloads it
and checks its sum. It cuts any target from any host. `--explain` prints what the result keeps and removes, and the script
fails unless every feature of the level is removed. The result acts as `bun`; no `BUN_BE_BUN` is needed.

On macOS, `mise run build:slim` makes a native, uncut build: enough to try the cfg parts and the messages.

To add a part: either add a trim feature to the slim list in `cut.ts`, or add a name to `SLIM_PARTS` and gate code with
`cfg_slim_<part>` in one `slim:` commit. Document it here either way.

## `bun-slim` or `bun compile --trim`

`bun compile --trim` makes an executable **much smaller** than `bun-slim`: it compiles the program ahead of time and keeps
only what that one program uses. Use it if your program allows it. It has no JIT, and
[some things differ from `bun run`](https://bun.com/docs/compiler/aot). The size table at the top of the
[README](../../README.md) has both.

`bun-slim` is not a way to make that smaller still:

- stock `bun compile` refuses it as a template for code compiled ahead of time, because it is not the same build of Bun;
- an app compiled onto it cannot be `--trim`med, because it is already trimmed.

## Checks

`.github/scripts/slim/verify.sh` runs the Linux binaries: what `bun-slim` leaves out and `Bun.build` throw and name the
build, the tools are refused (exit 70), `bun:sqlite` works with the runner's `libsqlite3`, and in `bun-alone` the parts
`bun-slim` drops all work. The darwin binaries are cross-compiled and checked statically only.

## Tried, not kept

- `--web-assembly=off` (JSC's `useWasm` is false at run time): the binary is byte-identical, the code is in the prebuilt
  JavaScriptCore either way.
- `lshpack` is 0.86 MB in a linker map, but it is `.bss` (the Huffman tables are filled at start), not file size.
- The Rust behind `node:http2`, `node:quic` and `Bun.sql` is tens of KB each.
- The HTTP/2 and HTTP/3 fetch client (lsquic, lsqpack) is about 0.2 MB and has roughly 70 call sites in `bun_http`.
- Shell, Redis, `HTMLRewriter`, markdown and archive are about 0.1 MB each. `bun_css` and the bundler are reachable from the
  transpiler and the parser.
- Turning off crash-report upload did not change the size.

The list above was measured on Bun 1.4.5. C++ `-Oz` and Rust `opt-level=z` fail the trim link on 1.5.0
([compiler options](compiler.md#the-trim-link-decides-which-levels-can-be-used)). Sizes of every release are in its notes and in the table at the top of the
[README](../../README.md).
