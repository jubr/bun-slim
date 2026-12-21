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
