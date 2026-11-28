/**
 * bun-slim: what the build leaves out, part by part. `--slim=<parts>` on top of `--standalone=on`.
 *
 * Every part is a rustc cfg, `cfg_slim_<part>`, so `#[cfg(cfg_slim_image)]` / `cfg!(cfg_slim_image)` in the source says
 * "this build has no Bun.Image". `all` is every part; a part with a leading `-` is taken off again:
 *
 *   --slim=all              every part
 *   --slim=all,-ffi         every part but ffi
 *   --slim=image,check      those two
 *   --slim=none (default)   none: the build is bun-standalone as it is
 *
 * `cfg_slim_all` is set as well when every part is on. Parts that nothing in the Rust source tests (`rust_oz`,
 * `js_minify`, `sqlite_dlopen`, the JS modules) are read from `cfg.slim` by the build scripts.
 */
import { BuildError } from "./error.ts";

export const SLIM_PARTS = [
  /** `Bun.Image`: libjpeg-turbo, libspng, libwebp. */
  "image",
  /** `bun:ffi`: TinyCC. */
  "ffi",
  /** `--check` (the TypeScript checker, `bun_sema*`, the bundled lib.d.ts files). */
  "check",
  /** The React Compiler pass of the transpiler. */
  "react_compiler",
  /** The built-in JS modules (`src/js`) are bundled with `--minify-whitespace`. */
  "js_minify",
  /** `node:http2` (the JS side; `fetch` keeps its HTTP/2 client). */
  "http2",
  /** `node:quic`. */
  "quic",
  /** `node:repl` and its acorn parser. */
  "repl",
  /** `node:test` (`bun:test` stays). */
  "node_test",
  /** `Bun.sql` (the JS side; the Rust drivers stay). */
  "sql",
  /** `node:wasi`. */
  "wasi",
  /** `node:stream/iter` and `node:zlib/iter`. */
  "stream_iter",
  /** `bun:sqlite` and `node:sqlite` load the system libsqlite3 at run time (macOS does already), not the bundled one. */
  "sqlite_dlopen",
  /** Rust is compiled with `opt-level=z` (MinSizeRel only). */
  "rust_oz",
] as const;

export type SlimPart = (typeof SLIM_PARTS)[number];

/** `all,-ffi` → the parts that are on, in the order of SLIM_PARTS. */
export function resolveSlim(spec: string | undefined): readonly SlimPart[] {
  const on = new Set<string>();
  for (const raw of (spec ?? "").split(",")) {
    const token = raw.trim();
    if (token === "" || token === "none") continue;
    const off = token.startsWith("-");
    const name = off ? token.slice(1) : token;
    if (name === "all") {
      for (const part of SLIM_PARTS) off ? on.delete(part) : on.add(part);
    } else if ((SLIM_PARTS as readonly string[]).includes(name)) {
      off ? on.delete(name) : on.add(name);
    } else {
      throw new BuildError(`Unknown slim part: ${name}`, { hint: `Parts: all, none, ${SLIM_PARTS.join(", ")}` });
    }
  }
  return SLIM_PARTS.filter(part => on.has(part));
}

/**
 * Built-in JS modules a part leaves out, as paths in `src/js` without the extension. The bundler (`bundle-modules.ts`)
 * swaps each for a module that throws `<label> is not available in this build (bun-slim)` when it is first loaded.
 */
export const SLIM_JS_STUBS: Partial<Record<SlimPart, { label: string; modules: string[] }>> = {
  http2: { label: "node:http2", modules: ["node/http2"] },
  quic: {
    label: "node:quic",
    modules: [
      "node/quic",
      "internal/quic/binding",
      "internal/quic/diagnostics",
      "internal/quic/http2util",
      "internal/quic/quic",
      "internal/quic/state",
      "internal/quic/stats",
      "internal/quic/symbols",
    ],
  },
  repl: {
    label: "node:repl",
    modules: ["node/repl", "internal/repl/acorn", "internal/repl/acorn-walk", "internal/repl/await"],
  },
  node_test: { label: "node:test", modules: ["node/test", "internal/test_runner/mock_timers"] },
  wasi: { label: "node:wasi", modules: ["node/wasi"] },
  sql: {
    label: "Bun.sql",
    modules: [
      "bun/sql",
      "internal/sql/errors",
      "internal/sql/mysql",
      "internal/sql/options",
      "internal/sql/pool",
      "internal/sql/postgres",
      "internal/sql/query",
      "internal/sql/shared",
      "internal/sql/sqlite",
    ],
  },
  stream_iter: {
    label: "node:stream/iter",
    modules: [
      "node/stream.iter",
      "node/zlib.iter",
      "internal/streams/iter/broadcast",
      "internal/streams/iter/classic",
      "internal/streams/iter/consumers",
      "internal/streams/iter/duplex",
      "internal/streams/iter/from",
      "internal/streams/iter/pull",
      "internal/streams/iter/push",
      "internal/streams/iter/ringbuffer",
      "internal/streams/iter/share",
      "internal/streams/iter/transform",
      "internal/streams/iter/types",
      "internal/streams/iter/utils",
    ],
  },
};

/** `--slim-stub=<label>=<module>,<module>` for every part that is on and leaves modules out. */
export function slimJsStubArgs(slim: readonly SlimPart[]): string[] {
  return slim.flatMap(part => {
    const stub = SLIM_JS_STUBS[part];
    return stub ? [`--slim-stub=${stub.label}=${stub.modules.join(",")}`] : [];
  });
}
