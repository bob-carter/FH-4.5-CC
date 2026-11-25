// node build/test/tools/owners.js [out.json]: untested built claims grouped by owner entry (last-owners.json), biggest first.
// Picks each claim-check version's owner batch (~250 claims). Misfilings exist (e.g. Base curse-removal lines under Yoni Worship).
const all = require(process.cwd() + "/build/test/claims.js").check().all;
const o = require(process.cwd() + "/build/test/last-owners.json");
const F = { BodyCharacteristics: "Body", SoulCharacteristics: "Soul", PhysicalTraits: "Physical", MagicTraits: "Magic", Items: "Items", CursesandBlessings: "Curses" };
const own = {};
for (const c of all.filter(c => c.s === "built")) {
  const w = o.find(x => F[x.f] === c.book && c.line >= x.a && c.line <= x.b);
  const k = w ? w.kind + "|" + w.n : "(none) " + c.book;
  (own[k] = own[k] || []).push(c);
}
const L = Object.entries(own).sort((a, b) => b[1].length - a[1].length);
console.log(L.slice(0, 60).map(([k, v]) => v.length + " " + k).join("\n"));
if (process.argv[2]) require("fs").writeFileSync(process.argv[2], JSON.stringify(L.map(([k, v]) => [k, v.map(c => [c.book, c.sec, c.line, c.text])])));
