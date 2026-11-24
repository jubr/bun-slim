# `bun-alone`: Bun without the command line tools

`bun-alone` is Bun with its command line tools cut out: a runtime that runs programs, for
`bun build --compile --compile-executable-path` to embed. The smaller [`bun-slim`](bun-slim.md) leaves out more.

> This page keeps its old file name. Up to Bun 1.4.5 `bun-alone` was the `bun-standalone` build of
> [oven-sh/bun#32262](https://github.com/oven-sh/bun/pull/32262). That is no longer what it is, see below.

## What it is

1. Upstream Bun at the tag the `slim` branch sits on, plus the small `build:` commits of
   [series B](../../README.md#what-slim-is-made-of).
2. Built as `MinSizeRel` with `--trimmable=on` ([compiler options](compiler.md)).
3. Cut after the link by [`scripts/slim/cut.ts`](../../scripts/slim/cut.ts), with the machinery of `bun compile --trim` and
   a fixed list of features instead of what one program uses.

Left out: the bundler (`bun build`, `Bun.build`, HTML imports, the development server), the package manager, the test
runner, lint, fmt, check, the AOT compiler, the REPL, create and upgrade. The exact feature names and what a program sees
are in [bun-slim](bun-slim.md#trim-cuts-both-bun-alone-and-bun-slim).

Everything else is there, with the JIT: `bun <file>`, `bun run`, `bun exec`, `-e`, `--preload`, `--watch`, `bun:ffi`,
`Bun.Image`, `bun:sqlite`, `Bun.sql`, `node:http2`, and importing `bun:test`.

## What the `build:` commits are for

A cut runtime is made by `bun build --compile`, so on its own it would be a compiled program with parts missing.

- A runtime cut with `--bun-slim-runtime` acts as `bun`: no `BUN_BE_BUN`. An app compiled onto it runs as that app.
- `-e`, `--preload` and `--watch` work, because they only need what runs uncompiled code.
- `--variant=<text>`: messages about what is not there name the build and link to this repository.

## Why the `bun-standalone` pull request was dropped

At `bun-v1.5.0`, oven-sh/bun#32262 is not carried any more:

- the pull request is stale;
- the class-stub code generation it relied on was deleted upstream;
- upstream's `--trim` removes the command line tools itself, from a finished binary.

So the patch set no longer adds a second build of Bun with its own `cfg`. It uses what upstream maintains, and what is left
to carry is a few small commits.

## Releases

`bun-alone-<target>-v<version>-<N>.zip` holds one executable, `bun-alone`. See the size table at the top of the
[README](../../README.md).
