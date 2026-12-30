#!/usr/bin/env bun
/**
 * markdownify-sizes: turn the per-target size files of a build into the release notes and the README table.
 *
 *   bun scripts/slim/markdownify-sizes.ts --sizes DIR --version 1.4.5 --n 0 --notes notes.md [--readme README.md]
 *
 * DIR holds per target:
 *   sizes-<target>.json           {"target": "linux-x64", "orig": N, "alone": N, "slim": N} (bytes of the runtime)
 *   sizes-baseline-<target>.json  {"target": "linux-x64", "compile": N, "trim": N} (scripts/slim/baseline.ts)
 * `--readme` rewrites what sits between the two markers near the top of that file.
 * `--json OUT` writes the same numbers as one file, bun-dist-standalone-slim-sizes.json, a release asset that
 * .github/workflows/slim-packslip.yaml reads: {tag, version, n, unit, targets: {<target>: {orig, alone, slim, compile, trim}}}.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const need = (name: string) => arg(name) ?? (console.error(`markdownify-sizes: ${name} is required`), process.exit(1));

const dir = need("--sizes");
const version = need("--version");
const n = need("--n");
const tag = `bun-slim-v${version}-${n}`;
const repo = process.env.GITHUB_REPOSITORY ?? "jubr/bun-slim";
const doc = (name: string) => `https://github.com/${repo}/blob/slim/docs/slim/${name}`;
const ORDER = ["linux-x64", "linux-arm64", "darwin-x64", "darwin-arm64"];

// orig is null when the build of upstream Bun failed, compile and trim when the baseline job did: the table then shows a dash.
type Size = { target: string; orig: number | null; alone: number; slim: number };
type Baseline = { compile: number | null; trim: number | null };
type Row = Size & Baseline;
const read = (file: string) => JSON.parse(readFileSync(join(dir, file), "utf8"));
const baseline = (target: string): Baseline => {
  const file = `sizes-baseline-${target}.json`;
  const found = existsSync(join(dir, file)) ? read(file) : {};
  return { compile: found.compile ?? null, trim: found.trim ?? null };
};
const rows: Row[] = readdirSync(dir)
  .filter(f => /^sizes-(?!baseline-).*\.json$/.test(f))
  .map(f => read(f) as Size)
  .map(size => ({ ...size, ...baseline(size.target) }))
  .sort((a, b) => ORDER.indexOf(a.target) - ORDER.indexOf(b.target));
if (rows.length === 0) {
  console.error(`markdownify-sizes: no sizes-*.json in ${dir}`);
  process.exit(1);
}

const mib = (b: number | null) => (b ? `${(b / 1048576).toFixed(1)} MiB` : "-");
const delta = (b: number, orig: number | null) => (orig ? `${(((b - orig) / orig) * 100).toFixed(1)}%` : "-");
const table = [
  "| Target | Upstream Bun | `bun-alone` | vs. upstream | `bun-slim` | vs. upstream | `bun compile` | `bun compile --trim` |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ...rows.map(
    r =>
      `| ${r.target} | ${mib(r.orig)} | ${mib(r.alone)} | ${delta(r.alone, r.orig)} | ${mib(r.slim)} | ${delta(r.slim, r.orig)} | ${mib(r.compile)} | ${mib(r.trim)} |`,
  ),
].join("\n");

const legend = `"Upstream Bun", \`bun-alone\` and \`bun-slim\` are sizes of the runtime itself; "Upstream Bun" is the same source as a stock release build. The \`bun compile\` columns are whole executables of a one-line program, built ahead of time (AOT) by the full Bun of bun-v1.5.0-cross on linux-x64 with \`--target\`.`;

const notes = `bun-slim ${version}, build ${n}: two smaller Bun runtimes for \`bun build --compile --compile-executable-path\`, built from Bun ${version} on GitHub's free Linux runners.

Each is a build made with upstream's \`--trimmable=on\`, then cut with the same machinery as \`bun compile --trim\`, with a fixed list of features instead of what one program uses.

- **\`bun-alone\`** leaves out the command line tools: the bundler (\`bun build\`, \`Bun.build\`), the package manager, the test runner, lint, fmt, check, the AOT compiler, the REPL, create and upgrade.
- **\`bun-slim\`** also leaves out \`Bun.Image\`, \`bun:ffi\`, the React Compiler, \`node:http2\`, \`node:quic\`, \`node:repl\`, \`Bun.sql\`, \`node:test\` (\`bun:test\` stays), \`node:wasi\` and \`node:stream/iter\`. Its built-in modules are minified, its Rust code is compiled for size (\`opt-level=s\`), and on Linux \`bun:sqlite\` loads the system's libsqlite3. It may not suit everyday use.

Both keep the JIT and run JavaScript that was not compiled ahead of time. An app compiled onto them cannot be \`--trim\`med further.

**\`bun compile --trim\` gives a far smaller executable.** If your program compiles ahead of time, use that: it has no JIT, and [a few things differ from \`bun run\`](https://bun.com/docs/compiler/aot). These runtimes are for programs that need the JIT or load code at run time.

Details: [bun-standalone](${doc("bun-standalone.md")}), [bun-slim](${doc("bun-slim.md")}), [compiler options](${doc("compiler.md")}).

${legend}

${table}

Each zip holds one executable (\`bun-alone\`, \`bun-slim\` or \`bun-cross\`); \`SHA256SUMS\` lists the sums. darwin builds are cross-compiled from Linux and were only checked statically. \`bun-cross\` is a full Bun from bun-v1.5.0-cross (compile --target with AOT).
`;
writeFileSync(need("--notes"), notes);

const json = arg("--json");
if (json) {
  const targets = Object.fromEntries(rows.map(({ target, ...sizes }) => [target, sizes]));
  const body = { tag, version, n: Number(n), unit: "bytes of the executable", targets };
  writeFileSync(json, `${JSON.stringify(body, null, 2)}\n`);
}

const readme = arg("--readme");
if (readme) {
  const start = "<!-- slim-sizes:start -->";
  const end = "<!-- slim-sizes:end -->";
  const text = readFileSync(readme, "utf8");
  const a = text.indexOf(start);
  const b = text.indexOf(end);
  if (a < 0 || b < a) {
    console.error(`markdownify-sizes: ${readme} lacks the ${start} / ${end} markers`);
    process.exit(1);
  }
  const block = `${start}\n**Latest build: [${tag}](https://github.com/${repo}/releases/tag/${tag})**\n\n${legend}\n\n${table}\n${end}`;
  writeFileSync(readme, text.slice(0, a) + block + text.slice(b + end.length));
}
console.log(table);
