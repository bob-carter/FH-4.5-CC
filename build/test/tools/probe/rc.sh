#!/bin/bash
# rc.sh names…: a REG record's file:line, its slots and comment lines only (a cheap summary)
for n in "$@"; do f=$(grep -ln "REG(\"$n\"" build/src/reg/*.js | head -1); if [ -z "$f" ]; then echo "== $n: no REG"; continue; fi
awk -v N="REG(\"$n\"" 'index($0,N)==1{p=1; print "== " FILENAME ":" NR; next} p&&/^REG\(/{exit} p&&(/\/\//||/^  [a-zA-Z]+[:(]/){print}' "$f" | head -25 | cut -c1-220; done
