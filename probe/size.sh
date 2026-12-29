#!/usr/bin/env bash
one() { npm run build > "probe-out/build-$1.txt" 2>&1 || tail -20 "probe-out/build-$1.txt"; node probe/size.mjs "$1"; }
mkdir -p probe-out
rm -r src/probe src/components/app-bar-main src/components/app-bar-last src/components/app-bar-prev src/hooks/*Last.ts src/hooks/*Prev.ts src/hooks/*Main.ts
one now
npm run package:check > probe-out/check.txt 2>&1; echo "package:check exit $?"; tail -15 probe-out/check.txt
true
git checkout -q "$BASE" -- src
one 0.74.0
