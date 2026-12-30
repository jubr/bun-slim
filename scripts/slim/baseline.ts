#!/usr/bin/env bun
/**
 * baseline: `bun compile` and `bun compile --trim` of a one-line program, the size-table columns.
 *
 *   bun scripts/slim/baseline.ts --target <target> --out sizes-baseline-<target>.json --bun <linux-x64 cross Bun> --exe <full Bun of target>
 *
 * `--bun` is the linux-x64 Bun built from bun-v1.5.0-cross: it compiles for any `--target`. `--exe` is the full Bun of
 * that target, same build. Output: {"target", "compile", "trim"}, bytes. The host must be linux-x64.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { arg, die, TARGETS } from "./cut.ts";

const target = arg("--target") ?? die("baseline: --target is required");
const out = resolve(arg("--out") ?? die("baseline: --out is required"));
const bun = resolve(arg("--bun") ?? die("baseline: --bun is required"));
const exe = resolve(arg("--exe") ?? die("baseline: --exe is required"));
if (!TARGETS.includes(target)) die(`baseline: unknown target: ${target}`);

const env = { ...process.env };
delete env.BUN_BE_BUN;
delete env.BUN_OPTIONS;
const run = (cmd: string, args: string[], cwd?: string) => execFileSync(cmd, args, { cwd, env, encoding: "utf8" });

const host = run(bun, ["-p", "`${process.platform}-${process.arch}`"]).trim();
if (host !== "linux-x64") die(`baseline: host must be linux-x64, ${bun} is ${host}`);

const work = mkdtempSync(join(tmpdir(), "slim-baseline-"));
try {
  writeFileSync(join(work, "hello.ts"), 'console.log("hello");\n');
  const size = (name: string, flags: string[]) => {
    run(
      bun,
      [
        "compile",
        ...flags,
        `--target=bun-${target}`,
        `--compile-executable-path=${exe}`,
        "hello.ts",
        `--outfile=${name}`,
      ],
      work,
    );
    if (target === "linux-x64") {
      const printed = run(join(work, name), [], work);
      if (printed !== "hello\n") die(`baseline: ${name} printed ${JSON.stringify(printed)}`);
    }
    return statSync(join(work, name)).size;
  };
  const sizes = { target, compile: size("hello-compiled", []), trim: size("hello-trimmed", ["--trim"]) };
  writeFileSync(out, `${JSON.stringify(sizes)}\n`);
  console.log(JSON.stringify(sizes));
} finally {
  rmSync(work, { recursive: true, force: true });
}
