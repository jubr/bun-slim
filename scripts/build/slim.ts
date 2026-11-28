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
