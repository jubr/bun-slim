#!/usr/bin/env bash
# Build one level of Bun for one target.
#
#   .github/scripts/slim/compile.sh <orig|alone|slim> <target>
#
# The levels are commits of the `slim` branch (see lib.sh `level_rev`): the tree is reset to the level first.
# orig   the end of the tooling series: upstream Bun as the tag has it, stock release build.
# alone  the end of the fork's build series: MinSizeRel, --trimmable=on, then the command line tools are cut out.
# slim   the end of the slim series: --slim=all, and more features are cut out (scripts/slim/cut.ts has both lists).
#
# Output (relative to the repository root): out/<level>/bun-<level>
# alone and slim share build/release-trimmable, so the second one only recompiles what the slim series changed.
# --trimmable needs an lld link: a native macOS build is not trimmable, so darwin is built from Linux (lib.sh).
# The working tree is put back where it was when the script ends.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

level="$1"
target="$2"

start="$(git symbolic-ref -q --short HEAD || git rev-parse HEAD)"
trap 'git checkout -q "$start"' EXIT

echo "::group::reset to $level"
checkout_level "$level"
echo "::endgroup::"

bun install --frozen-lockfile

case "$level" in
  orig)
    # No ccache: no object of this build is shared with alone/slim (other flags).
    export CCACHE_DISABLE=1
    dir=build/release-orig
    flags=(--canary=off)
    ;;
  alone | slim)
    dir=build/release-trimmable
    # Before the compile: a cutter that cannot be had should not cost a build.
    cutter="$(.github/scripts/slim/cutter.sh)"
    # The build names itself in the messages that say something is not available: "bun-slim v1.5.0-2" (BUN_SLIM_RELEASE is
    # set by the workflow; a local build is just "bun-slim"). Not in --version.
    flags=(--canary=off --build-type=MinSizeRel --trimmable=on "--variant=bun-$level${BUN_SLIM_RELEASE:+ $BUN_SLIM_RELEASE}")
    # bun-slim leaves out every part (scripts/build/slim.ts); bun-alone none.
    if [[ "$level" == slim ]]; then flags+=(--slim=all); fi
    ;;
  *) echo "unknown level: $level" >&2; exit 1 ;;
esac

# shellcheck disable=SC2046  # target_args is several flags
bun scripts/build.ts --profile=release "${flags[@]}" $(target_args "$target") --build-dir="$dir"
ccache --show-stats || true

exe="$dir/bun"
out="out/$level/bun-$level"
test -x "$exe"
mkdir -p "out/$level"
if [[ "$level" == orig ]]; then
  cp "$exe" "$out"
else
  echo "uncut: $(file_size "$exe") bytes"
  bun scripts/slim/cut.ts --level "$level" --target "$target" --runtime "$exe" --out "$out" --bun "$cutter" --explain
fi
echo "$level $target: $(file_size "$out") bytes"
