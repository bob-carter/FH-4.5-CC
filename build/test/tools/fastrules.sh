# bash build/test/tools/fastrules.sh: the fast loop (about 1 min): build, run only the rules check, list the failures.
# The build stops (leaving the page stale) when checks lack a rule-sources quote: write the quote map first (rowdone.js, quote-gen.js).
cd "$(dirname "$0")/../../.." && node build/build.js 2>&1 | grep -i "error\|without a source\|✕" | head
rm -f build/test/last-rules.json; timeout ${LIMIT:-300} env MAX=1 node build/test/tools/pw.js runner rulesCheck >/dev/null 2>&1
node -e 'const L=require("./build/test/last-rules.json");console.log(L.length, L.filter(x=>!x.pass).length+" fail");L.filter(x=>!x.pass).forEach(x=>console.log(x.id,String(x.expect).slice(0,500),"\n  got",String(x.got).slice(0,500)))'
