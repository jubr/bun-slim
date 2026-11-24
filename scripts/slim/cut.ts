#!/usr/bin/env bun
/**
 * cut: make bun-alone or bun-slim from a runtime built with `--trimmable=on`, with official Bun's `--trim` machinery.
 *
 *   bun scripts/slim/cut.ts --level <alone|slim> --target <target> --runtime <built exe> --out <path> [--bun <cutter>] [--explain]
 *
 * `--bun` (or $BUN_CUTTER) is official Bun of the version in package.json (.github/scripts/slim/cutter.sh), for this host;
 * it cuts every target. The result is read back and the script fails unless every feature of the level is removed.
 * `--explain` prints what the result keeps and what it removed.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { loadFeatures } from "../build/trim/features.ts";

export const root = resolve(import.meta.dirname, "../..");

export const TARGETS = ["linux-x64", "linux-arm64", "darwin-x64", "darwin-arm64"];

// AIDEV-NOTE: names of `feature` lines in src/trim/features/*.def, not the public `trim-feature` names: the public `cli`
// takes `bun run` with it (the runtime runs script files through it) and the public `bundler` takes the React Compiler.
// InternalForTesting is bun:internal-for-testing; while it stays, it keeps about 4 MB of what Bundler and the others drop.
const ALONE = [
  "BuildCommand",
  "Bundler",
  "Install",
  "TestCommand",
  "Lint",
  "Fmt",
  "LintModuleLoading",
  "LintJavaScript",
  "Check",
  "AotCompiler",
  "ImageCompiler",
  "Repl",
  "Create",
  "Upgrade",
  "InternalForTesting",
];
const LEVELS: Record<string, string[]> = {
  alone: ALONE,
  slim: [...ALONE, "Image", "Ffi", "ReactCompiler", "NodeHttp2", "NodeQuic", "Sql", "NodeRepl"],
};

export const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};

export const die = (message: string): never => {
  console.error(message);
  process.exit(1);
};

/** The official Bun to use: it must be the version being built, because its `--trim` reads tables of its own format. */
export function officialBun(): string {
  const bun = arg("--bun") ?? process.env.BUN_CUTTER ?? process.execPath;
  const want = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
  const have = execFileSync(bun, ["--version"], { encoding: "utf8" }).trim();
  if (have !== want) die(`${bun} is Bun ${have}, but package.json is ${want}: pass --bun <official Bun ${want}>`);
  return bun;
}

/** File offset of the section that holds `RemovableFeatureState` (ELF `.bun_features`, Mach-O `__bun_features`). */
function stateOffset(file: Buffer): number {
  const name = (at: number) => file.toString("latin1", at, file.indexOf(0, at));
  if (file.readUInt32BE(0) === 0x7f454c46) {
    const headers = Number(file.readBigUInt64LE(0x28));
    const size = file.readUInt16LE(0x3a);
    const count = file.readUInt16LE(0x3c);
    const names = Number(file.readBigUInt64LE(headers + file.readUInt16LE(0x3e) * size + 24));
    for (let i = 0; i < count; i++) {
      const header = headers + i * size;
      if (name(names + file.readUInt32LE(header)) === ".bun_features")
        return Number(file.readBigUInt64LE(header + 24));
    }
  } else if (file.readUInt32LE(0) === 0xfeedfacf) {
    let command = 32;
    for (let i = 0; i < file.readUInt32LE(16); i++, command += file.readUInt32LE(command + 4)) {
      if (file.readUInt32LE(command) !== 0x19) continue; // LC_SEGMENT_64
      for (let s = 0; s < file.readUInt32LE(command + 64); s++) {
        const section = command + 72 + s * 80;
        if (file.toString("latin1", section, section + 16).replace(/\0+$/, "") === "__bun_features")
          return file.readUInt32LE(section + 48);
      }
    }
  }
  return die("no section with the removable-feature state: not a trimmable Bun");
}

/** One byte per feature index, 0 = present (src/trim/removable_features/state.rs). */
function removalOf(exe: string): Buffer {
  const file = readFileSync(exe);
  const state = stateOffset(file);
  if (file.toString("latin1", state, state + 8) !== "BUNFEAT\0") die(`${exe}: bad removable-feature state`);
  return file.subarray(state + 24, state + 24 + 512);
}

function cut() {
  const need = (name: string) => arg(name) ?? die(`cut: ${name} is required`);
  const level = need("--level");
  const target = need("--target");
  const runtime = resolve(need("--runtime"));
  const out = resolve(need("--out"));
  const without = LEVELS[level] ?? die(`cut: unknown level: ${level}`);
  if (!TARGETS.includes(target)) die(`cut: unknown target: ${target}`);
  const bun = officialBun();

  const { features } = loadFeatures(root);
  const byName = new Map(features.map(f => [f.name as string, f]));
  const unknown = without.filter(name => !byName.has(name));
  if (unknown.length) die(`cut: not in src/trim/features: ${unknown.join(", ")}`);

  // A directory of its own: the cutter must not pick up the repository's bunfig.toml, tsconfig.json or .env.
  const work = mkdtempSync(join(tmpdir(), "slim-cut-"));
  mkdirSync(dirname(out), { recursive: true });
  const env = { ...process.env };
  delete env.BUN_BE_BUN;
  delete env.BUN_OPTIONS;
  let status: number | null;
  try {
    // With `--bun-slim-runtime` in execArgv the patched runtime acts as `bun` and never runs this file.
    writeFileSync(
      join(work, "bun-slim-runtime.js"),
      'console.error("this runtime was cut without the bun-slim source patch");\nprocess.exit(1);\n',
    );
    ({ status } = spawnSync(
      bun,
      [
        "build",
        "--compile",
        `--target=bun-${target}`,
        `--compile-executable-path=${runtime}`,
        `--trim-without=${without.join(",")}`,
        "--compile-exec-argv=--bun-slim-runtime",
        "bun-slim-runtime.js",
        `--outfile=${out}`,
      ],
      { cwd: work, env, stdio: "inherit" },
    ));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  if (status !== 0) die(`cut: ${bun} could not cut ${runtime}`);

  const removal = removalOf(out);
  const kept = features.filter(f => removal[f.index] === 0).map(f => f.name);
  const removed = features.filter(f => removal[f.index] !== 0).map(f => f.name);
  if (process.argv.includes("--explain")) {
    console.log(`kept (${kept.length}): ${kept.join(" ")}`);
    console.log(`removed (${removed.length}): ${removed.join(" ")}`);
  }
  const still = without.filter(name => removal[byName.get(name)!.index] === 0);
  if (still.length) die(`cut: ${out} still has: ${still.join(", ")}`);

  // A cross-linked x64 runtime is unsigned, and stays so: only arm64 has a signature to check.
  if (process.platform === "darwin" && target === "darwin-arm64") {
    execFileSync("codesign", ["--verify", out], { stdio: "inherit" });
  }
  console.log(`cut ${level} ${target}: ${readFileSync(out).length} bytes, without ${without.join(",")}`);
}

if (import.meta.main) cut();
