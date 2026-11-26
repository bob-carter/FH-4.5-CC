#!/bin/bash
# rg.sh "Name"…: the whole REG("Name"…) record, up to the next REG( line
for n in "$@"; do f=$(grep -ln "REG(\"$n\"" build/src/reg/*.js | head -1); if [ -z "$f" ]; then echo "== $n: no REG"; continue; fi
awk -v N="REG(\"$n\"" 'index($0,N)==1{p=1; print "== " FILENAME ":" NR; print; next} p&&/^REG\(/{exit} p{print}' "$f" | head -60 | cut -c1-180; done
