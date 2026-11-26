#!/bin/bash
# bash build/test/tools/probe/pr.sh <block files…>: join a version's main block files (no closing "}"), close them, syntax-check, run them in
# the built sheet (probe.sh) and print the pass count and every FAIL / CRASH. Rebuild first (node build/build.js); a build that stops on
# "checks without a source" leaves the page stale, so probe before inserting, or write the quotes first.
T="$(mktemp -d)"; cat "$@" > "$T/p.js"; echo "  }" >> "$T/p.js"; (echo "function f(){"; cat "$T/p.js"; echo "}") > "$T/c.js"; node --check "$T/c.js" || exit 1
bash "$(dirname "$0")/probe.sh" "$T/p.js" > "$T/out.txt" 2>&1; grep -c "^PASS" "$T/out.txt"; grep -v "^PASS" "$T/out.txt" | grep -A2 "^FAIL\|^CRASH\|rror" | cut -c1-700; rm -rf "$T"
