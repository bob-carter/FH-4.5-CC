#!/usr/bin/env bash
# bash build/test/tools/zip-itch.sh : the built sheet as index.html in "itch/… v<version> (itch.io).zip" (itch/ is git-ignored)
set -e; cd "$(dirname "$0")/../../.."
V=$(node -p "require('./build/version.json').version"); T=$(mktemp -d); cp "Fallen Heroine 4.5 Simulator.html" "$T/index.html"
powershell -NoProfile -Command "Compress-Archive -Path '$(cygpath -w "$T/index.html")' -DestinationPath 'itch\\Fallen Heroine 4.5 Simulator v$V (itch.io).zip' -Force"
rm "$T/index.html"; rmdir "$T"; ls "itch/Fallen Heroine 4.5 Simulator v$V (itch.io).zip"
