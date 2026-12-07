# `bun-slim` — `bun-alone` with more left out

`bun-slim` is [`bun-alone`](bun-standalone.md) (Bun's `bun-standalone`: bundler, package manager and test runner
compiled out) built with `--slim=all`: every part below is left out. A part is a build option, so a build can keep any
of them (`--slim=all,-ffi` is slim with `bun:ffi`), and `bun-alone` is the same build with `--slim=none`.

**It may not be suited for everyday use**: it is meant as the executable that `bun build --compile
--compile-executable-path` embeds, for programs known to use none of these. A program that does needs
[`bun-alone`](bun-standalone.md) (or stock Bun).

## `--slim=<parts>`

`bun scripts/build.ts --standalone=on --build-type=MinSizeRel --slim=<parts>`. `<parts>` is a comma list of `all`,
`none`, a part name, or `-part` to take a part off again, read left to right (`all,-ffi`, `image,check`). The parts and
their order are `SLIM_PARTS` in `scripts/build/slim.ts`.

Every part is a rustc cfg, `cfg_slim_<part>` (`cfg_slim_all` when every part is on), so the source says what a build has:
`#[cfg(cfg_slim_image)]` for an item, `cfg!(cfg_slim_react_compiler)` where the branch should be gone before the link
and the code shape should stay.

| Part | What a program sees | What drops out |
| --- | --- | --- |
| `image` | `typeof Bun.Image === "undefined"`; `Blob.image()` throws `Bun.Image is not available in this build (bun-slim)`; a `Bun.Image` is not accepted as a `Response`/`Blob` body | libjpeg-turbo, libspng, libwebp |
| `ffi` | `require("bun:ffi")` loads, but `dlopen`, `cc`, `linkSymbols`, `callback` and `viewSource` throw `bun:ffi is not available in this build (bun-slim)`. The pointer and read helpers (`ptr`, `read`, `CString`) still work | TinyCC |
| `check` | `bun --check` and the `--check` of `bun build` and `bun run` are refused with `bun --check is not available in this executable` and exit code 1 | the TypeScript checker (`bun_sema*`, the bundled `lib.*.d.ts` files): about 3.6 MB |
| `react_compiler` | a JSX/TSX module is transpiled as before; the React Compiler pass is never run, whatever the options say | `bun_react_compiler`: about 1.1 MB |
| `js_minify` | nothing: the built-in JS modules are bundled with `--minify-whitespace`, so `fn.toString()` of a built-in function is the minified source | about 0.5 MB of embedded JS |
| `http2`, `quic`, `repl`, `node_test`, `sql`, `wasi`, `stream_iter` | `require("node:http2")` (`node:quic`, `node:repl`, `node:test`, `node:wasi`, `node:stream/iter`) and `Bun.sql` throw `<name> is not available in this build (bun-slim)` when first used. `fetch` keeps its HTTP/2 client, `bun:test` stays | the JS of those modules: about 0.8 MB. The Rust behind them stays |
| `sqlite_dlopen` | `bun:sqlite` and `node:sqlite` load the system `libsqlite3` when first used, and fail when there is none. macOS does this already, so nothing changes there | the bundled sqlite amalgamation on Linux and Windows (not measured yet) |
| `rust_oz` | nothing: Rust is compiled with `opt-level=z` ([compiler options](compiler.md)) | see [compiler options](compiler.md) |

Measured natively on macOS arm64 (Apple ld, so a little bigger than the CI cross build): none 64.1 MB, all 47.5 MB.

## How a part is left out

- **A class** (`Bun.Image`, `bun:ffi`): the codegen flag `standaloneStub` (`src/codegen/class-definitions.ts`,
  `generate-classes.ts`) emits a zero-sized backing type and throwing thunks, so the C++ `extern` symbols still link while
  the real Rust module is gated out. `stubCfg` names the cfg the stub follows (`bun_standalone` when it is not given).
  `src/runtime/image_slim_stub.rs` and `src/runtime/ffi/ffi_slim_stub.rs` hold the few names other modules use.
- **A command** (`--check`): `src/runtime/cli/check_command.rs` has stubs that refuse through
  `standalone_build::unavailable_command` under `cfg_slim_check`.
- **A pass** (React Compiler): the three places in `src/js_parser` that create and finish its state test
  `cfg!(not(cfg_slim_react_compiler))` first.
- **A built-in JS module**: `SLIM_JS_STUBS` in `slim.ts` lists the modules of a part. `src/codegen/bundle-modules.ts` swaps
  each for a module that throws on first load (`--slim-stub=<label>=<module>,...`). The Rust the module called through
  js2native has `allow(dead_code)` under the part's cfg.
- **A build option** (`rust_oz`, `js_minify`, `sqlite_dlopen`): read from `cfg.slim` in `scripts/build/`.

`--tinycc=off` alone does not link, because the Rust `ffi` code still references TinyCC; replacing `ffi_body` is what
lets it drop out.

## What it says about itself

The messages that say a command is not available (`bun install`, `bun build`, `bun test`, `--check`, ...) end with the
name of the build, its release and where it comes from, for `bun-alone` and `bun-slim` alike:

```
error: bun install is not available in this executable
...
This is bun-slim v1.4.5-2, a smaller build of Bun: https://github.com/jubr/bun-slim
```

The name is `--variant=<text>` of the build (`compile.sh` passes `bun-<level> v<version>-<N>`, N being the build number of
the release; a local build is only `bun-slim`, and a build without `--variant` calls itself `bun-alone`). It is read by
`option_env!` in `bun_runtime`, so changing it recompiles that crate and the link, not the workspace. Plain `--version`
does not carry it. The cache key of a built runtime has `REL<N>` for the same reason.

## Checks

`.github/scripts/slim/verify.sh` runs for every Linux binary: in `bun-slim` the parts above are gone (`Bun.Image`
`undefined`, `bun:ffi`, `node:http2`, `node:quic`, `node:repl`, `node:test`, `node:wasi`, `Bun.sql` throw "not available",
`--check` is refused) and `bun:sqlite` works with the runner's `libsqlite3`; in `bun-alone` they are all there. The
darwin binaries are cross-compiled and checked statically only.

## Tried, not kept

- `--web-assembly=off` (JSC's `useWasm` is false at run time): the binary is byte-identical, the code is in the prebuilt
  JavaScriptCore either way.
- `lshpack` is 0.86 MB in a linker map, but it is `.bss` (the Huffman tables are filled at start), not file size.
- The Rust behind `node:http2`, `node:quic` and `Bun.sql` is tens of KB each; leaving it out would need stubs for its
  classes, for little.
- The HTTP/2 and HTTP/3 fetch client (lsquic, lsqpack) is about 0.2 MB and has roughly 70 call sites in `bun_http`.
- Shell, Redis, `HTMLRewriter`, markdown and archive are about 0.1 MB each. `bun_css` and the bundler are reachable from the
  transpiler and the parser.
- Turning off crash-report upload did not change the size.

Sizes of every release are in its notes and in the table at the top of the [README](../../README.md).
