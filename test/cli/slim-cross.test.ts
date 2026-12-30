import { expect, test } from "bun:test";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { bunEnv, tempDir } from "harness";
import { join } from "node:path";

const repo = join(import.meta.dir, "../..");
const compileCross = readFileSync(join(repo, ".github/scripts/slim/compile-cross.sh"), "utf8");
const verifyCross = readFileSync(join(repo, ".github/scripts/slim/verify-cross.sh"), "utf8");
const libSh = readFileSync(join(repo, ".github/scripts/slim/lib.sh"), "utf8");

test("compile-cross builds a trimmable Bun so --trim has a table", async () => {
  using dir = tempDir("slim-cross-compile", {
    ".github/scripts/slim/compile-cross.sh": compileCross,
    ".github/scripts/slim/lib.sh": libSh,
    "src/package.json": JSON.stringify({ name: "bun", version: "1.5.1" }),
  });
  const root = String(dir);
  const bin = join(root, "bin");
  mkdirSync(bin);
  const fakeBun = join(bin, "bun");
  writeFileSync(
    fakeBun,
    `#!/usr/bin/env bash
set -euo pipefail
if [[ "\${1:-}" == install ]]; then exit 0; fi
if [[ "\${1:-}" == scripts/build.ts ]]; then
  printf '%s\\n' "$*" > build-args.txt
  mkdir -p build/release-cross
  printf '#!/bin/sh\\necho fake\\n' > build/release-cross/bun
  chmod +x build/release-cross/bun
  exit 0
fi
echo "unexpected bun $*" >&2
exit 1
`,
  );
  chmodSync(fakeBun, 0o755);

  await using proc = Bun.spawn({
    cmd: ["bash", join(root, ".github/scripts/slim/compile-cross.sh"), "linux-x64", join(root, "src")],
    env: { ...bunEnv, PATH: `${bin}:${bunEnv.PATH ?? process.env.PATH}` },
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([proc.stdout.text(), proc.stderr.text(), proc.exited]);
  expect(stderr).toBe("");
  expect(stdout).toContain("cross linux-x64:");
  expect(exitCode).toBe(0);

  const args = readFileSync(join(root, "src/build-args.txt"), "utf8");
  expect(args).toContain("--trimmable=on");
  expect(args).toContain("--profile=release");
  expect(args).toContain("--canary=off");
});

test("verify-cross linux fails when the Bun has no trim table", async () => {
  using dir = tempDir("slim-cross-verify", {
    ".github/scripts/slim/verify-cross.sh": verifyCross,
    "src/package.json": JSON.stringify({ name: "bun", version: "1.5.1" }),
  });
  const root = String(dir);
  const exe = join(root, "bun-cross");
  writeFileSync(
    exe,
    `#!/usr/bin/env bash
set -euo pipefail
if [[ "\${1:-}" == --version ]]; then echo 1.5.1; exit 0; fi
if [[ "\${1:-}" == -e ]]; then echo ok; exit 0; fi
echo "error: this build of Bun doesn't support --trim (NoTrimTable)" >&2
exit 1
`,
  );
  chmodSync(exe, 0o755);

  await using proc = Bun.spawn({
    cmd: ["bash", join(root, ".github/scripts/slim/verify-cross.sh"), "linux-x64", exe, join(root, "src")],
    env: bunEnv,
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([proc.stdout.text(), proc.stderr.text(), proc.exited]);
  expect(stdout).not.toContain("verify-cross linux-x64: ok");
  expect(exitCode).not.toBe(0);
  expect(stderr + stdout).toContain("NoTrimTable");
});

test("verify-cross linux passes when the Bun can compile --trim", async () => {
  using dir = tempDir("slim-cross-verify-ok", {
    ".github/scripts/slim/verify-cross.sh": verifyCross,
    "src/package.json": JSON.stringify({ name: "bun", version: "1.5.1" }),
  });
  const root = String(dir);
  const exe = join(root, "bun-cross");
  writeFileSync(
    exe,
    `#!/usr/bin/env bash
set -euo pipefail
if [[ "\${1:-}" == --version ]]; then echo 1.5.1; exit 0; fi
if [[ "\${1:-}" == -e ]]; then echo ok; exit 0; fi
if [[ "\${1:-}" == build ]]; then
  outfile=""
  for arg in "$@"; do
    [[ "$arg" == --outfile=* ]] && outfile="\${arg#--outfile=}"
  done
  [[ " $* " == *" --trim "* ]] || { echo "missing --trim" >&2; exit 1; }
  [[ -n "$outfile" ]] || { echo "missing --outfile" >&2; exit 1; }
  printf 'trimmed\\n' > "$outfile"
  exit 0
fi
echo "unexpected $*" >&2
exit 1
`,
  );
  chmodSync(exe, 0o755);

  await using proc = Bun.spawn({
    cmd: ["bash", join(root, ".github/scripts/slim/verify-cross.sh"), "linux-x64", exe, join(root, "src")],
    env: bunEnv,
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([proc.stdout.text(), proc.stderr.text(), proc.exited]);
  expect(stderr).toBe("");
  expect(stdout).toContain("verify-cross linux-x64: ok");
  expect(exitCode).toBe(0);
});


