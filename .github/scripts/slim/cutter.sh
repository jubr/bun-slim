#!/usr/bin/env bash
# Print the path of official Bun of the version in package.json, for this host: the cutter of scripts/slim/cut.ts.
#
#   cutter="$(.github/scripts/slim/cutter.sh)"
#
# Not the Bun that runs the build (LATEST, older than what is built). Downloaded from the upstream release and checked
# against its SHASUMS256.txt. $BUN_CUTTER names one to use instead (cut.ts still checks its version).
set -euo pipefail
[[ -z "${BUN_CUTTER:-}" ]] || { echo "$BUN_CUTTER"; exit 0; }

root="$(cd "$(dirname "$0")/../../.." && pwd)"
version="$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([0-9][0-9.]*\)".*/\1/p' "$root/package.json" | head -1)"
[[ -n "$version" ]] || { echo "cutter.sh: no version in package.json" >&2; exit 1; }
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) asset="bun-linux-x64" ;;
  Linux-aarch64) asset="bun-linux-aarch64" ;;
  Darwin-x86_64) asset="bun-darwin-x64" ;;
  Darwin-arm64) asset="bun-darwin-aarch64" ;;
  *) echo "cutter.sh: no official Bun for $(uname -s) $(uname -m)" >&2; exit 1 ;;
esac

dir="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/slim-cutter/$version"
bun="$dir/$asset/bun"
if [[ ! -x "$bun" ]]; then
  mkdir -p "$dir"
  url="https://github.com/oven-sh/bun/releases/download/bun-v$version"
  curl -fsSL --retry 5 "$url/$asset.zip" -o "$dir/$asset.zip"
  curl -fsSL --retry 5 "$url/SHASUMS256.txt" -o "$dir/SHASUMS256.txt"
  sum=(sha256sum)
  command -v sha256sum > /dev/null || sum=(shasum -a 256)
  (cd "$dir" && grep " $asset.zip\$" SHASUMS256.txt | "${sum[@]}" -c - >&2)
  unzip -qo "$dir/$asset.zip" -d "$dir"
  rm "$dir/$asset.zip"
fi
"$bun" --version >&2
echo "$bun"
