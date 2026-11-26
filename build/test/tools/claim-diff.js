// node build/test/tools/claim-diff.js <owners-snapshot.json>: every claim that was untested ("built") in the snapshot (made with
// owners.js at the start of a version) and has another status now, grouped by its new status. Compare it with what the version
// meant to check, gap and mark as text: a line that changed but wasn't meant to (a quote or its anchor spanning it) must be fixed.
const all = require(process.cwd() + "/build/test/claims.js").check().all;
const own = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
const by = {};
own.forEach(([o, L]) => L.forEach(c => {
  const cl = all.find(x => x.book === c[0] && x.line === c[2]);
  const s = cl ? cl.s : "missing";
  if (s !== "built") (by[s] = by[s] || []).push(c[0] + " " + c[2] + " [" + o + "] " + c[3].slice(0, 70));
}));
for (const [s, L] of Object.entries(by)) { console.log("## " + s + " (" + L.length + ")"); L.forEach(x => console.log("  " + x)); }
console.log("built (untested) now: " + all.filter(x => x.s === "built").length);
