#!/usr/bin/env bun
/**
 * baseline: what upstream makes of a one-line program, the columns `bun compile` and `bun compile --trim` of the size table.
 *
 *   bun scripts/slim/baseline.ts --target <target> --out sizes-baseline-<target>.json [--bun <official>]
 *
 * `bun compile` compiles ahead of time, which only works for the host: run it on a host of the target. `--bun` (or
 * $BUN_CUTTER) is official Bun of the version in package.json. Output: {"target", "compile", "trim"}, bytes.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { arg, die, officialBun, TARGETS } from "./cut.ts";

const target = arg("--target") ?? die("baseline: --target is required");
const out = resolve(arg("--out") ?? die("baseline: --out is required"));
if (!TARGETS.includes(target)) die(`baseline: unknown target: ${target}`);
const bun = officialBun();

const env = { ...process.env };
delete env.BUN_BE_BUN;
delete env.BUN_OPTIONS;
const run = (cmd: string, args: string[], cwd?: string) => execFileSync(cmd, args, { cwd, env, encoding: "utf8" });

// The Bun's platform, not this script's: under Rosetta an x64 Bun measures darwin-x64.
const host = run(bun, ["-p", "`${process.platform}-${process.arch}`"]).trim();
if (host !== target) die(`baseline: ${target} can only be measured by a ${target} Bun, ${bun} is ${host}`);

const work = mkdtempSync(join(tmpdir(), "slim-baseline-"));
try {
  writeFileSync(join(work, "hello.ts"), 'console.log("hello");\n');
  // Not named `compile`: `bun compile` runs a file of that name in the current directory instead.
  const size = (name: string, flags: string[]) => {
    run(bun, ["compile", ...flags, "hello.ts", `--outfile=${name}`], work);
    const printed = run(join(work, name), [], work);
    if (printed !== "hello\n") die(`baseline: ${name} printed ${JSON.stringify(printed)}`);
    return statSync(join(work, name)).size;
  };
  const sizes = { target, compile: size("hello-compiled", []), trim: size("hello-trimmed", ["--trim"]) };
  writeFileSync(out, `${JSON.stringify(sizes)}\n`);
  console.log(JSON.stringify(sizes));
} finally {
  rmSync(work, { recursive: true, force: true });
}
