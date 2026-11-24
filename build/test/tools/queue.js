// node queue.js → build/test/entry-queue.json: the order entries get tested in (CLAIM-CHECK-PLAN.md). Each entry with "built"
// (untested) claims, in priority tiers:
//   1  its log falls back to the rule text although its claims say built (last-inert.json markers)
//   2  casting / using it only writes a log line in the generic script (last-inert.json "log only")
//   3  it did nothing in the generic script and its built claims have no check (situational code)
//   4  the areas where samples failed most: Magic, Dedicated Warrior upgrades, requirement texts
//   5  everything else, most untested claims first
// Entries already marked done in the existing queue keep their status (done: version).
const fs = require("fs"), path = require("path");
const T = path.join(__dirname, ".."), Q = path.join(T, "entry-queue.json");
const all = require("../claims.js").check().all;
const inert = fs.existsSync(path.join(T, "last-inert.json")) ? JSON.parse(fs.readFileSync(path.join(T, "last-inert.json"), "utf8")).rows : [];
const old = fs.existsSync(Q) ? JSON.parse(fs.readFileSync(Q, "utf8")) : { entries: [] };
const doneOf = new Map((old.entries || []).filter(x => x.done).map(x => [x.b + ":" + x.e, x.done]));
const bySec = {};
all.forEach(c => { if (c.s === "built") (bySec[c.sec] = bySec[c.sec] || []).push(c); });
const tierOf = r => {
  const n = (bySec[r.e] || []).length;
  if (!n) return 0;
  if ((r.markers || []).some(m => /rule text/.test(m)) && !r.impl) return 1;
  if (r.acts.length && r.acts.every(a => / \(log only\)$/.test(a))) return 2;
  if (!r.acts.length && !all.some(c => c.sec === r.e && c.s === "checked")) return 3;
  if (r.b === "Magic" || /Requires|Dedicated Warrior/.test((bySec[r.e] || []).map(c => c.text).join(" "))) return 4;
  return 5;
};
const entries = inert
  .map(r => ({ e: r.e, b: r.b, tier: tierOf(r), built: (bySec[r.e] || []).length }))
  .filter(x => x.tier)
  .sort((a, b) => a.tier - b.tier || b.built - a.built)
  .map(x => Object.assign(x, doneOf.has(x.b + ":" + x.e) ? { done: doneOf.get(x.b + ":" + x.e) } : {}));
fs.writeFileSync(Q, JSON.stringify({ "//": "CLAIM-CHECK-PLAN.md: the entry test order (tools/queue.js); done = the version that tested it", entries }, null, 1) + "\n");
const t = {}; entries.forEach(x => (t[x.tier] = (t[x.tier] || 0) + 1));
console.log(entries.length + " entries queued, by tier: " + JSON.stringify(t) + "; next: " + entries.filter(x => !x.done).slice(0, 20).map(x => x.e).join(", "));
