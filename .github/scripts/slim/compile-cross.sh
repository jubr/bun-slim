#!/usr/bin/env bash
# Release build of the full Bun on bun-v1.5.0-cross, for one target.
# --trimmable=on: baseline runs `bun compile --trim`, which needs the trim table.
#
#   .github/scripts/slim/compile-cross.sh <target> <srcdir>
#
# Output: <srcdir>/build/release-cross/bun  (copied to out/cross/bun-cross in the slim tree)
set -euo pipefail
source "$(dirname "$0")/lib.sh"

target="$1"
src="$(realpath "$2")"
root="$(cd "$(dirname "$0")/../../.." && pwd)"

cd "$src"
bun install --frozen-lockfile
# shellcheck disable=SC2046
bun scripts/build.ts --profile=release --canary=off --trimmable=on $(target_args "$target") --build-dir=build/release-cross
exe="$src/build/release-cross/bun"
test -x "$exe"
mkdir -p "$root/out/cross"
cp "$exe" "$root/out/cross/bun-cross"
echo "cross $target: $(file_size "$root/out/cross/bun-cross") bytes"
