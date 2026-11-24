#!/usr/bin/env bun
/**
 * repr-pr: representative pull requests for the changes of `slim`, one per release candidate. `slim` is rebased and
 * force-pushed, so its history cannot show what a change was; a pull request can. Run from the maintaining-slim-patchsets skill
 * (.claude/skills/maintaining-slim-patchsets/SKILL.md).
 *
 *   bun scripts/slim/repr-pr.ts create --slug <slug> --title "<what changes>" [--from slim] [--n <N>] [--push] [--dry-run]
 *   bun scripts/slim/repr-pr.ts release --head <branch> --tag bun-slim-v<version>-<N> [--dry-run]
 *
 * create   The next release is bun-slim-v<version>-<N> (the next free number, as the plan job finds it). The branch
 *          `bun-slim-v<version>-<N>-<slug>` is cut from `slim` at the end of series C: the clean A, B, C set, without the
 *          `[skip ci]` size-table commits (`slim` must be checked out). If the previous release of this version exists, one more
 *          commit goes on top: a merge of that release (second parent) that keeps the tree of the clean set, subject
 *          `... [skip ci]`. Without it the PR would show the whole patch set again: a PR diffs against the merge base, and a
 *          rebased release has none in common with the one before. The series are the first-parent chain (lib.sh level_rev).
 *          With --push the branch is pushed (no workflow runs on it), the branch `bun-slim-v<version>-<N-1>` is made at the
 *          previous release's tag if it is not there yet, and a draft PR is opened (or updated):
 *              base  bun-slim-v<version>-<N-1>   (the previous release; for N = 0, the upstream branch bun-v<version>)
 *              head  bun-slim-v<version>-<N>-<slug>
 *              title [v<version>-<N>] <what changes>
 *          Its diff is what the release changes. The PR never merges on GitHub (the slim-do-not-merge check fails on it): the
 *          release is the merge. Run again after the branch is rebased and it is force-pushed (--force-with-lease).
 * release  After a release of that branch (slim-build run on slim with `ref` = the branch and `release` on): the PR whose head
 *          is the branch gets the comment "Released as [bun-slim-v<version>-<N>](release url)", its title " [merged]" appended, and is closed, in that order.
 *          GitHub cannot change the head of a PR; it does not need to: the branch is at the commit the release tag points at,
 *          so bun-slim-v<version>-<N-1>..bun-slim-v<version>-<N> is what the closed PR shows. Run it by the release job.
 */
import { execFileSync, spawnSync } from "node:child_process";

const [cmd, ...args] = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const opt = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const dry = flag("--dry-run");

const die = (m: string): never => {
  console.error(`repr-pr: ${m}`);
  process.exit(1);
};
const out = (c: string, a: string[], allowFail = false): string => {
  try {
    return execFileSync(c, a, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (e) {
    if (allowFail) return "";
    throw e;
  }
};
const run = (c: string, a: string[], mutates = true): void => {
  console.log(`$ ${c} ${a.map(x => (/[\s"'<>]/.test(x) ? JSON.stringify(x) : x)).join(" ")}`);
  if (dry && mutates) return;
  const r = spawnSync(c, a, { stdio: "inherit" });
  if (r.status !== 0) die(`${c} ${a[0]} failed`);
};

const repo =
  process.env.GITHUB_REPOSITORY ??
  out("git", ["remote", "get-url", "origin"]).replace(/^(git@github\.com:|https:\/\/github\.com\/)/, "").replace(/\.git$/, "");
const releaseUrl = (tag: string) => `https://github.com/${repo}/releases/tag/${tag}`;
const refSha = (kind: "heads" | "tags", name: string) => out("gh", ["api", `repos/${repo}/git/ref/${kind}/${name}`, "--jq", ".object.sha"], true);

// ── create ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function create() {
  const slug = opt("--slug") ?? die("--slug is needed (kebab-case, in the branch name)");
  const what = opt("--title") ?? die("--title is needed (what the change is, after the [v<version>-<N>] prefix)");
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) die(`--slug ${slug}: lower case letters, digits and dashes`);
  const from = opt("--from") ?? "slim";
  if (out("git", ["branch", "--show-current"]) !== from) die(`check out ${from} first (the levels are found from HEAD)`);
  if (out("git", ["status", "--porcelain", "--untracked-files=no"])) die("the working tree has changes");

  // The end of series C, and the proof that the three series are all there.
  const tip = out("bash", ["-c", "source .github/scripts/slim/lib.sh && level_rev orig >/dev/null && level_rev alone >/dev/null && level_rev slim"]);
  const baseTag = out("git", ["describe", "--tags", "--abbrev=0", "--match", "bun-v[0-9]*", tip]) || die("cannot tell which upstream tag slim sits on");
  const skipped = out("git", ["log", "--format=%h %s", "--fixed-strings", "--grep", "[skip ci]", `${baseTag}..${tip}`]);
  if (skipped) die(`a [skip ci] commit sits inside the series; drop it (git rebase -i) first:\n${skipped}`);

  const version = (JSON.parse(out("git", ["show", `${tip}:package.json`])) as { version: string }).version;
  const prefix = `bun-slim-v${version}-`;
  let n = Number(opt("--n") ?? NaN);
  if (Number.isNaN(n)) {
    const taken = out("gh", ["api", "--paginate", `repos/${repo}/git/matching-refs/tags/${prefix}`, "--jq", ".[].ref"], true)
      .split("\n")
      .map(r => r.slice(`refs/tags/${prefix}`.length))
      .filter(x => /^\d+$/.test(x))
      .map(Number);
    n = taken.length ? Math.max(...taken) + 1 : 0;
  }
  const next = `${prefix}${n}`;
  const branch = `${next}-${slug}`;
  const title = `[v${version}-${n}] ${what}`;
  const prev = n > 0 ? `${prefix}${n - 1}` : baseTag;
  console.log(`release ${next} (bun ${version}); branch ${branch} at ${tip.slice(0, 10)}; PR ${prev}..${branch}\n  "${title}"`);

  // On top of the clean set: a merge of the previous release of this version (same base tag), tree unchanged, so that the previous
  // release is the merge base and the PR shows exactly what this release changed.
  let head = tip;
  const prevCommit = n > 0 ? out("git", ["rev-parse", "-q", "--verify", `refs/tags/${prev}^{commit}`], true) : "";
  if (prevCommit && spawnSync("git", ["merge-base", "--is-ancestor", prevCommit, tip]).status !== 0) {
    const same = out("git", ["rev-parse", `${tip}^{tree}`]) === out("git", ["rev-parse", `${prevCommit}^{tree}`]);
    if (same) console.log(`warning: ${branch} has the tree of ${prev}: the PR will be empty`);
    const msg = `ci: ${next} over ${prev}, the tree of ${tip.slice(0, 10)} [skip ci]\n\nThe first parent is the clean series; the second makes ${prev} the merge base of the release PR.`;
    console.log(`$ git commit-tree ${tip.slice(0, 10)}^{tree} -p ${tip.slice(0, 10)} -p ${prev}`);
    head = dry ? tip : out("git", ["commit-tree", `${tip}^{tree}`, "-p", tip, "-p", prevCommit, "-m", msg]);
  } else if (n > 0 && !prevCommit) console.log(`warning: no tag ${prev} here (git fetch --tags): the PR will show the whole patch set`);
  run("git", ["branch", "-f", branch, head]);
  if (!flag("--push")) {
    console.log(`not pushed. With --push: the branch is pushed, ${prev} is made as a branch if it is not one, the draft PR is opened.`);
    return;
  }

  // The base of a PR is a branch; a release is a tag. Make the branch of the previous release at its tag.
  if (n > 0 && !refSha("heads", prev)) {
    const sha = refSha("tags", prev) || die(`there is no tag ${prev}: --n ${n} skips a release`);
    const commit = out("gh", ["api", `repos/${repo}/git/tags/${sha}`, "--jq", ".object.sha"], true) || sha; // an annotated tag points at a tag object
    run("gh", ["api", "-X", "POST", `repos/${repo}/git/refs`, "-f", `ref=refs/heads/${prev}`, "-f", `sha=${commit}`]);
  }
  // No workflow listens to this branch: slim-build's push trigger is `slim` only. It is built by a run on slim (`ref` input), which
  // is where the caches are.
  // The lease compares with the remote-tracking ref: have it, so that running this again after a rebase may overwrite the branch.
  spawnSync("git", ["fetch", "-q", "origin", `+refs/heads/${branch}:refs/remotes/origin/${branch}`], { stdio: "ignore" });
  run("git", ["push", "--force-with-lease", "origin", `refs/heads/${branch}:refs/heads/${branch}`]);

  const body = [
    `What release **v${version}-${n}** of bun-slim changes against v${version}${n > 0 ? `-${n - 1}` : ""}: \`${prev}\` ← \`${branch}\`.`,
    "",
    `\`${branch}\` is the clean rebased tooling, bun-standalone and slim series (its first-parent chain), with a merge of \`${prev}\` on top that changes no file and makes this diff the difference between the two releases. Merging is releasing: run **slim-build** on \`slim\` with \`ref\` = this branch and \`release\`; the workflow then comments, appends " [merged]" to the title and closes this PR. Do not merge it on GitHub (the \`slim-do-not-merge\` check fails on it).`,
    "",
    `The whole patch set against upstream is the permanent draft PR from \`slim\`.`,
  ].join("\n");
  const open = out("gh", ["pr", "list", "--repo", repo, "--head", branch, "--state", "open", "--json", "number", "--jq", ".[0].number"], true);
  if (open) run("gh", ["pr", "edit", open, "--repo", repo, "--base", prev, "--title", title, "--body", body]);
  else run("gh", ["pr", "create", "--repo", repo, "--draft", "--head", branch, "--base", prev, "--title", title, "--body", body]);
  console.log(`release it: gh workflow run slim-build.yaml --repo ${repo} --ref slim -f ref=${branch} -f release=true`);
}

// ── release ────────────────────────────────────────────────────────────────────────────────────────────────────────
function release() {
  const head = opt("--head") ?? die("--head <branch> is needed");
  const tag = opt("--tag") ?? die("--tag bun-slim-v<version>-<N> is needed");
  const found = out("gh", ["pr", "list", "--repo", repo, "--head", head, "--state", "open", "--json", "number,title,headRefOid", "--jq", ".[0] | select(.) | [.number, .headRefOid, .title] | @tsv"], true);
  if (!found) return console.log(`no open pull request from ${head}: nothing to close`);
  const [num, oid, title] = found.split("\t");

  const released = out("gh", ["api", `repos/${repo}/commits/${tag}`, "--jq", ".sha"], true);
  if (released && released !== oid) console.log(`::warning::${head} (${oid.slice(0, 10)}) is not the commit ${tag} was made from (${released.slice(0, 10)})`);

  // The comment comes first: if closing then fails, the PR still says what became of it.
  run("gh", ["pr", "comment", num, "--repo", repo, "--body", `Released as [${tag}](${releaseUrl(tag)})`]);
  if (!title.endsWith(" [merged]")) run("gh", ["pr", "edit", num, "--repo", repo, "--title", `${title} [merged]`]);
  run("gh", ["pr", "close", num, "--repo", repo]);
}

if (cmd === "create") create();
else if (cmd === "release") release();
else die("usage: repr-pr.ts create --slug <slug> --title <text> [--push] | release --head <branch> --tag <tag>");
