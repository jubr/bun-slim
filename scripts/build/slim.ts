/**
 * bun-slim: what the build leaves out, part by part. `--slim=<parts>`. Features that `bun build --trim-without` can
 * remove from a finished binary are not parts: scripts/slim/cut.ts takes those out after the link.
 *
 * Every part is a rustc cfg, `cfg_slim_<part>`, so `#[cfg(cfg_slim_wasi)]` / `cfg!(cfg_slim_wasi)` in the source says
 * "this build has no node:wasi". `all` is every part; a part with a leading `-` is taken off again:
 *
 *   --slim=all              every part
 *   --slim=all,-wasi        every part but wasi
 *   --slim=wasi,rust_size   those two
 *   --slim=none (default)   none
 *
 * `cfg_slim_all` is set as well when every part is on. Parts that nothing in the Rust source tests are read from
 * `cfg.slim` by the build scripts.
 */
import { BuildError } from "./error.ts";

export const SLIM_PARTS = [
  /** The built-in JS modules (`src/js`) are bundled with whitespace minified. */
  "js_minify",
  /** `node:test` (`bun:test` stays). */
  "node_test",
  /** `node:wasi`. */
  "wasi",
  /** `node:stream/iter` and `node:zlib/iter`. */
  "stream_iter",
  /** `bun:sqlite` and `node:sqlite` load the system libsqlite3 at run time (macOS does already), not the bundled one. */
  "sqlite_dlopen",
  /** Rust is compiled with `opt-level=s` (MinSizeRel only). `z` inlines differently and fails the trim link. */
  "rust_size",
] as const;

export type SlimPart = (typeof SLIM_PARTS)[number];

/** `all,-wasi` → the parts that are on, in the order of SLIM_PARTS. */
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
 * The built-in JS modules a part leaves out, as paths in `src/js` without the extension, by the name their error gives.
 * `bundle-modules.ts` swaps each for a module that throws `<name> is not available in this build (bun-slim)` when it is
 * first loaded.
 */
const SLIM_JS_STUBS: Partial<Record<SlimPart, Record<string, string[]>>> = {
  node_test: { "node:test": ["node/test", "internal/test_runner/mock_timers"] },
  wasi: { "node:wasi": ["node/wasi"] },
  stream_iter: {
    "node:zlib/iter": ["node/zlib.iter"],
    // `from`, `types` and `utils` of internal/streams/iter stay: node:quic loads them.
    "node:stream/iter": [
      "node/stream.iter",
      "internal/streams/iter/broadcast",
      "internal/streams/iter/classic",
      "internal/streams/iter/consumers",
      "internal/streams/iter/duplex",
      "internal/streams/iter/pull",
      "internal/streams/iter/push",
      "internal/streams/iter/ringbuffer",
      "internal/streams/iter/share",
      "internal/streams/iter/transform",
    ],
  },
};

/** `<module>=<name>` for every module that a part which is on leaves out. */
export function slimJsStubs(slim: readonly SlimPart[]): string[] {
  return slim.flatMap(part =>
    Object.entries(SLIM_JS_STUBS[part] ?? {}).flatMap(([name, modules]) => modules.map(module => `${module}=${name}`)),
  );
}
