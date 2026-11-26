#!/bin/bash
# regof.sh "Name" [n]: print the first n lines of REG("Name") (default 30)
f=$(grep -ln "REG(\"$1\"" build/src/reg/*.js | head -1); [ -z "$f" ] && { echo "== $1: no REG"; exit; }
l=$(grep -n "REG(\"$1\"" $f | head -1 | cut -d: -f1); echo "== $1 ($f:$l)"; sed -n "${l},$((l+${2:-30}))p" $f | cut -c1-160
