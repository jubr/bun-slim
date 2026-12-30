#!/usr/bin/env bash
# Check a full Bun built from bun-v1.5.0-cross.
#
#   .github/scripts/slim/verify-cross.sh <target> <exe> <srcdir>
#
# linux-*: run --version, expect package.json of srcdir, then `build --compile --trim`.
# darwin-*: Mach-O of that arch, system dylibs only, arm64 signed, trim table section.
set -euo pipefail

target="$1"
exe="$(realpath "$2")"
src="$(realpath "$3")"
test -f "$exe"
ls -l "$exe"
want_version="$(jq -r .version "$src/package.json")"

case "$target" in
  darwin-*)
    want="x86_64"
    [[ "$target" == darwin-arm64 ]] && want="arm64"
    tmp="$(mktemp -d)"
    file "$exe" | tee "$tmp/file.txt"
    grep -Eq "Mach-O 64-bit ($want executable|executable $want)" "$tmp/file.txt"
    llvm-objdump --macho --private-headers "$exe" > "$tmp/headers.txt"
    grep -E "minos|sdk" "$tmp/headers.txt" | sort -u
    if [[ "$target" == darwin-arm64 ]]; then grep -q LC_CODE_SIGNATURE "$tmp/headers.txt"; fi
    llvm-objdump --macho --dylibs-used "$exe" | tail -n +2 | sed 's/^[[:space:]]*//; s/ (.*//' | sort -u | tee "$tmp/dylibs.txt"
    if grep -v -E '^(/usr/lib/|/System/Library/)' "$tmp/dylibs.txt"; then
      echo "bun-cross links a library outside /usr/lib and /System/Library" >&2
      exit 1
    fi
    llvm-objdump --macho --section-headers "$exe" > "$tmp/sections.txt"
    grep -q __bun_trim "$tmp/sections.txt" || {
      echo "bun-cross has no __bun_trim section: --trim needs --trimmable=on" >&2
      exit 1
    }
    ;;
  linux-*)
    unset BUN_BE_BUN BUN_OPTIONS
    have="$("$exe" --version)"
    [[ "$have" == "$want_version" ]] || {
      echo "bun-cross --version is $have, package.json is $want_version" >&2
      exit 1
    }
    "$exe" -e 'console.log("ok")' | grep -qx ok
    tmp="$(mktemp -d)"
    printf 'console.log("hello");\n' > "$tmp/hello.ts"
    "$exe" build --compile --trim --compile-executable-path="$exe" "$tmp/hello.ts" --outfile="$tmp/hello"
    ;;
  *) echo "unknown target: $target" >&2; exit 1 ;;
esac
echo "verify-cross $target: ok"
