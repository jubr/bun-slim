#!/usr/bin/env bash
# Check a finished (cut) bun-alone or bun-slim binary.
#
#   .github/scripts/slim/verify.sh <target> <path-to-binary> <alone|slim>
#
# linux-*: the binary is native on this runner, so it is run (the smoke test). It has to act as `bun` on its own: no
# BUN_BE_BUN. $BUN_SLIM_RELEASE, as compile.sh had it, is the release the messages must name.
# darwin-*: it cannot run here, so only what can be read from the file is checked: format, arch, minimum macOS, that
# it links nothing but system libraries, that an arm64 one is signed and that it carries its name.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

target="$1"
exe="$(realpath "$2")"
level="${3:?alone or slim}"
[[ "$level" == alone || "$level" == slim ]] || { echo "unknown level: $level" >&2; exit 1; }
root="$(cd "$(dirname "$0")/../../.." && pwd)"
variant="bun-$level${BUN_SLIM_RELEASE:+ $BUN_SLIM_RELEASE}"
# What every "not there" message ends with (variantNotice() in scripts/build/config.ts).
notice="This is $variant, a smaller build of Bun: https://github.com/jubr/bun-slim"
test -f "$exe"
ls -l "$exe"

case "$target" in
  darwin-*)
    want="x86_64"
    [[ "$target" == darwin-arm64 ]] && want="arm64"
    tmp="$(mktemp -d)"
    echo "--- file"
    file "$exe" | tee "$tmp/file.txt"
    # file(1) words it two ways: "Mach-O 64-bit x86_64 executable, flags:..." (Linux) and "Mach-O 64-bit executable x86_64" (macOS).
    grep -Eq "Mach-O 64-bit ($want executable|executable $want)" "$tmp/file.txt"
    echo "--- load commands"
    llvm-objdump --macho --private-headers "$exe" > "$tmp/headers.txt"
    grep -E "minos|sdk" "$tmp/headers.txt" | sort -u
    # The cut rewrites the file and signs it again; an arm64 Mac kills an unsigned one. A cross-linked x64 one has no
    # signature (scripts/build/flags.ts, `-adhoc_codesign`).
    if [[ "$target" == darwin-arm64 ]]; then grep -q LC_CODE_SIGNATURE "$tmp/headers.txt"; fi
    echo "--- linked libraries"
    llvm-objdump --macho --dylibs-used "$exe" | tail -n +2 | sed 's/^[[:space:]]*//; s/ (.*//' | sort -u | tee "$tmp/dylibs.txt"
    if grep -v -E '^(/usr/lib/|/System/Library/)' "$tmp/dylibs.txt"; then
      echo "bun-$level links a library outside /usr/lib and /System/Library" >&2
      exit 1
    fi
    echo "--- $notice"
    # The whole sentence: the name alone is also in the cut's entry file and output file names.
    grep -qaF -- "$notice" "$exe"
    ;;

  linux-*)
    unset BUN_BE_BUN BUN_OPTIONS
    version="$(jq -r .version "$root/package.json")"
    # Official Bun of the built version, to compile an app with the new runtime.
    cutter="$("$root/.github/scripts/slim/cutter.sh")"
    tmp="$(mktemp -d)"
    cd "$tmp"

    # A part that is not there throws when it is used, and says which build says so.
    removed() {
      echo "try { $1; console.log('still there') } catch (e) { console.log('threw:', String(e.message)) }" > removed.mjs
      "$exe" "${@:2}" removed.mjs > removed.txt 2>&1
      cat removed.txt
      grep -q '^threw:' removed.txt
      grep -qF -- "$notice" removed.txt
    }
    # A module left out by a `--slim` part at build time rather than by the cut: its stub words the message.
    stubbed() {
      echo "try { $1; console.log('still there') } catch (e) { console.log('threw:', String(e.message)) }" > removed.mjs
      "$exe" "${@:2}" removed.mjs > removed.txt 2>&1
      cat removed.txt
      grep -q '^threw:' removed.txt
      grep -qF 'is not available in this build (bun-slim)' removed.txt
      grep -qF -- "$notice" removed.txt
    }

    echo "--- --version is the plain version"
    test "$("$exe" --version)" = "$version"

    echo "--- eval"
    test "$("$exe" -e 'console.log(Bun.version)')" = "$version"

    echo "--- running a script file"
    echo 'console.log("script", [1, 2, 3].map(n => n * 2).join(","))' > script.ts
    test "$("$exe" script.ts)" = "script 2,4,6"

    echo "--- node:crypto"
    echo 'console.log(require("node:crypto").createHash("sha256").update("bun").digest("hex"))' > crypto.js
    test "$("$exe" crypto.js)" = "$(printf bun | sha256sum | cut -d' ' -f1)"

    echo "--- Bun.serve + fetch on loopback"
    cat > serve.ts <<'TS'
const server = Bun.serve({ port: 0, fetch: () => new Response("pong") });
const res = await fetch(`http://127.0.0.1:${server.port}/`);
const body = await res.text();
server.stop(true);
if (body !== "pong") throw new Error(`unexpected body: ${body}`);
console.log("serve ok");
TS
    "$exe" serve.ts

    echo "--- bun:sqlite (the system libsqlite3 on this runner for bun-slim)"
    cat > sqlite.ts <<'TS'
import { Database } from "bun:sqlite";
if (new Database(":memory:").query("select 1 as x").get().x !== 1) throw new Error("select 1");
console.log("sqlite ok");
TS
    "$exe" sqlite.ts

    echo "--- the bundler was cut out"
    removed 'await Bun.build({ entrypoints: ["./script.ts"] })'

    case "$level" in
      alone)
        echo "--- Bun.Image, bun:ffi, node:http2 and Bun.sql work, the modules bun-slim drops load"
        cat > parts.mjs <<'JS'
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const { width } = await new Bun.Image(png).metadata();
if (width !== 1) throw new Error(`Bun.Image width: ${width}`);

const { dlopen } = require("bun:ffi");
const libc = dlopen("libc.so.6", { abs: { args: ["i32"], returns: "i32" } });
if (libc.symbols.abs(-3) !== 3) throw new Error("bun:ffi abs");

const http2 = require("node:http2");
const server = http2.createServer((req, res) => res.end("h2"));
await new Promise(done => server.listen(0, "127.0.0.1", done));
const client = http2.connect(`http://127.0.0.1:${server.address().port}`);
const body = await new Promise((done, fail) => {
  let text = "";
  const request = client.request({ ":path": "/" });
  request.setEncoding("utf8").on("data", chunk => (text += chunk)).on("end", () => done(text)).on("error", fail);
  client.on("error", fail);
  request.end();
});
client.close();
server.close();
if (body !== "h2") throw new Error(`node:http2 body: ${body}`);

if (typeof Bun.sql !== "function") throw new Error("Bun.sql");
const sql = new Bun.SQL("sqlite://:memory:");
const [row] = await sql`select 1 as x`;
if (row.x !== 1) throw new Error("Bun.SQL select 1");

for (const name of ["node:quic", "node:repl", "node:test", "node:wasi"]) require(name);
console.log("parts ok");
JS
        "$exe" parts.mjs 2>&1 | tee parts.txt
        grep -q '^parts ok$' parts.txt
        ;;
      slim)
        echo "--- the parts left out throw on use"
        removed 'new Bun.Image(new Uint8Array(8))'
        removed 'require("bun:ffi").dlopen("libc.so.6", {})'
        removed 'require("node:http2")'
        removed 'require("node:quic")'
        removed 'require("node:repl")'
        removed 'new Bun.SQL("sqlite://:memory:")'
        stubbed 'require("node:test")'
        stubbed 'require("node:wasi")'
        stubbed 'require("node:stream/iter")' --experimental-stream-iter
        ;;
    esac

    echo "--- toolkit commands and --check are refused, naming the build"
    echo 'console.log("nothing")' > nothing.ts
    for cmd in build install test --check lint fmt check repl create upgrade compile; do
      status=0
      "$exe" "$cmd" ./nothing.ts > refused.txt 2>&1 < /dev/null || status=$?
      cat refused.txt
      # 70 is the refusal's own status: a crash is non-zero too.
      if [[ "$status" != 70 ]]; then
        echo "bun-$level $cmd: exit $status, expected a refusal (70)" >&2
        exit 1
      fi
      grep -qF -- "$notice" refused.txt
    done

    echo "--- --compile with the new runtime"
    cat > app.ts <<'TS'
import { createHash } from "node:crypto";
console.log("compiled", process.argv.slice(2).join(" "), createHash("md5").update("x").digest("hex"), process.execArgv.length);
TS
    "$cutter" build --compile --compile-executable-path "$exe" ./app.ts --outfile ./app
    ./app one two | tee out.txt
    # execArgv 0: the runtime's own --bun-slim-runtime must not stay in the app, which would then act as `bun`.
    grep -q "^compiled one two 9dd4e461268c8034f5c8564e155c67a6 0$" out.txt
    ls -l ./app
    ;;

  *) echo "unknown target: $target" >&2; exit 1 ;;
esac
echo "verified $level $target"
