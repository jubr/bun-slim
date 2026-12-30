#!/usr/bin/env bash
# Check out bun-v1.5.0-cross (oven-sh/bun#50122) into $1, default ./cross.
#
#   src="$(.github/scripts/slim/fetch-cross.sh)"
#
# The commit is the PR head named in SPEC.md V31. origin's branch is used when it is that commit;
# otherwise the objects come from oven-sh/bun pull/50122.
set -euo pipefail

want="ad79f852213c68ea156561810199d2f8cf11ed98"
dest="${1:-cross}"
root="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$root"

got=""
if git fetch -q origin bun-v1.5.0-cross 2>/dev/null; then
  got="$(git rev-parse FETCH_HEAD)"
fi
if [[ "$got" != "$want" ]]; then
  git fetch -q https://github.com/oven-sh/bun.git pull/50122/head
  got="$(git rev-parse FETCH_HEAD)"
fi
[[ "$got" == "$want" ]] || {
  echo "fetch-cross: bun-v1.5.0-cross is $got, want $want" >&2
  exit 1
}

rm -rf "$dest"
git worktree prune
git worktree add -f --detach "$dest" "$want" >&2
if [[ "$dest" == /* ]]; then echo "$dest"; else echo "$root/$dest"; fi
