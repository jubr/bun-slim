#!/usr/bin/env bash
# Fill the dependency caches (vendor/ and ~/.bun/build-cache) for every target given, without compiling anything.
#
#   .github/scripts/slim/prefetch.sh darwin-arm64 darwin-x64 linux-x64
#
# Per target: build only the targets of the edges that download, which the build names itself: `dep_fetch` (a
# dependency's source, stamp `.ref`) and `dep_fetch_prebuilt` (WebKit and the Node headers, stamp `.identity`). Running
# them configures first, which is also where the macOS SDK is extracted for a darwin target. No --trimmable or
# --build-type: nothing that is downloaded depends on them.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

for target in "$@"; do
  echo "::group::prefetch $target"
  dir="build/prefetch-$target"
  # shellcheck disable=SC2046
  list="$(bun scripts/build.ts --profile=release $(target_args "$target") --build-dir="$dir" -t targets all |
    sed -n 's/^\(.*\): dep_fetch\(_prebuilt\)\{0,1\}$/\1/p' |
    grep -E '/\.(ref|identity)$' | sort -u)"
  fetch=()
  while IFS= read -r path; do fetch+=("--target=$path"); done <<< "$list"
  echo "${#fetch[@]} fetch edges"
  # shellcheck disable=SC2046
  bun scripts/build.ts --profile=release $(target_args "$target") --build-dir="$dir" "${fetch[@]}"
  rm -rf "$dir"
  echo "::endgroup::"
done
du -sh vendor "$HOME/.bun/build-cache" 2>/dev/null || true
