#!/bin/bash
# bash build/test/tools/probe/probe.sh <block.js>: run a check block (or any script pushing to OUT49) in the built sheet before its
# quotes exist (lib.js + shim.js define h, pair, fresh, rule as the rules runner does). Rebuild first: node build/build.js
D="$(cd "$(dirname "$0")" && pwd)"; cd "$D/../../../.."
T="$(mktemp)"; cat build/test/tools/lib.js "$D/shim.js" "$1" > "$T"; echo 'return OUT49.join(String.fromCharCode(10));' >> "$T"
timeout 120 node build/test/tools/pw.js sheet "$T" 2>&1 | tail -400; rm -f "$T"
