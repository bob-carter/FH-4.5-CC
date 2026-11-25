// node build/test/tools/claimgen.js lists <version> [out-block.js] [out-map.json]
// Generated checks for untested ("built") list claims (CLAIM-CHECK-PLAN.md, "Every untested claim", phase 1).
// A list is a run of "- Name" claims in one book section (two lines apart at most). It is matched to the string array in build/src
// that holds most of its names (60% at least): a global const array, a record field (REG("X", { key: [...] })) or an entry's
// inc / req string. One check per list: each listed name is in that array. A name the array lacks fails the check: read the code
// (another spelling, a rule handled elsewhere, or a real omission) and fix the code or narrow the list by hand.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", "..", "..");
const all = require(path.join(ROOT, "build/test/claims.js")).check().all;
const [mode, ver] = [process.argv[2], process.argv[3]];
if (mode !== "lists" || !ver) throw "usage: claimgen.js lists <version> [block] [map]";
const outBlock = process.argv[4] || path.join(__dirname, "v" + ver + "-block.js"),
  outMap = process.argv[5] || path.join(__dirname, "quote-map-v" + ver + ".json");

const items = all.filter(c => /^[-•] /.test(c.text));
const bySec = {};
items.forEach(c => (bySec[c.book + "|" + c.sec] = bySec[c.book + "|" + c.sec] || []).push(c));
const groups = [];
for (const L of Object.values(bySec)) {
  L.sort((a, b) => a.line - b.line);
  let g = [L[0]];
  for (let i = 1; i < L.length; i++) {
    if (L[i].line - L[i - 1].line <= 2) g.push(L[i]);
    else (groups.push(g), (g = [L[i]]));
  }
  groups.push(g);
}
const JACCARD = 0.7;
// per list (by "<book>|<section>|<first line>"): EXCLUDE = matched to another rule's array (left for behaviour tests);
// EXCEPT = names the code covers another way (left out of the check, with the reason); ALIAS = a rulebook spelling and the
// code's name for it
const EXCLUDE = {
  "Items|Earplugs|3844": "matched SILENCE_LIST; Earplugs use their own immuneTest pattern (item-apparel.js)",
  "Items|Authority: Truth Seeker|5178": "matched Observant's immune; the Seal's Truth Seeker has its own list",
  "Curses|Animal Whisper (≥50 PP)|1793": "its items repeat elsewhere and its intro is prose: no quote anchor (by hand)",
  "Magic|Incorporeal|771": "its list is the effect's (spellFx().immune), not a record field: checked by hand (h26.incorporeal)",
  "Body|Headless|3544": "matched Headless's inc; the list is what Headless can't use",
  "Magic|Height Interaction|4281": "matched the Mech Suit's MECH_SMALL, not Embiggen's",
  "Magic|Height Interaction|4290": "matched the Mech Suit's MECH_BIG, not Embiggen's"
};
const EXCEPT = {
  "Base|Endure|2082": { "Armor Piece": "holds.js adds Armor Piece to ENDURE_SRC where Endure is checked" },
  "Items|Authority: Submerged|5725": { "Unrefined Gemstone: Charged Aquamarine": "read as a Nympha-charged item (item-seals.js)" },
  "Magic|Silence|3114": { "All Custom Acoustikinesis Spells": "the sheet has no Custom Spells" }
};
const ALIAS = { "Baal: True Invisibility": "Bael", Invisible: "Invisibility" };
const nm = t => t.replace(/^[-•]\s*/, "").replace(/\s*\(.*?\)\s*/g, " ").replace(/[.:;]+$/, "").trim();

// string arrays and inc / req strings in the source
const files = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(x => { const p = path.join(d, x.name); x.isDirectory() ? walk(p) : p.endsWith(".js") && files.push(p); });
walk(path.join(ROOT, "build/src"));
const arrs = [];
for (const f of files) {
  const t = fs.readFileSync(f, "utf8");
  for (const m of t.matchAll(/\[([^\[\]]{0,4000})\]/g)) {
    const s = [...m[1].matchAll(/"([^"]{2,80})"/g)].map(x => x[1]);
    if (s.length >= 2) arrs.push({ f, t, at: m.index, s: new Set(s) });
  }
  for (const m of t.matchAll(/(inc|req):\s*"([^"]+)"/g)) arrs.push({ f, t, at: m.index, s: new Set(m[2].split(/[,|&]/).map(x => x.trim())), kind: m[1] });
}
// how a check in the page reaches it
function ref(a) {
  const before = a.t.slice(0, a.at), line = before.slice(before.lastIndexOf("\n") + 1).trim();
  let m = /^(?:const|let|var)\s+([A-Za-z_]\w*)\s*=$/.exec(line); // the array itself, not an expression containing one
  if (m) return { js: m[1], label: m[1] };
  if (a.kind) {
    const x = before.lastIndexOf('X("'), n = x >= 0 && /X\("([^"]+)"/.exec(before.slice(x));
    return n ? { js: `String((E.find(e=>e.n===${JSON.stringify(n[1])}&&e.b!=="Item")||E.find(e=>e.n===${JSON.stringify(n[1])})||{}).${a.kind}||"").split(/[,|&]/).map(x=>x.trim())`, label: n[1] + "'s " + a.kind } : null;
  }
  const r = before.lastIndexOf('REG("'), n = r >= 0 && /REG\("([^"]+)"/.exec(before.slice(r)), k = /(\w+):\s*$/.exec(line);
  return n && k ? { js: `REGS[${JSON.stringify(n[1])}].${k[1]}`, label: n[1] + "'s " + k[1] } : null;
}
const block = [], map = {};
let nItems = 0;
groups.forEach((g, gi) => {
  const built = g.filter(c => c.s === "built");
  if (!built.length) return;
  const gk = g[0].book + "|" + g[0].sec + "|" + g[0].line;
  if (EXCLUDE[gk]) return;
  const ex = EXCEPT[gk] || {};
  const names = g.map(c => ALIAS[nm(c.text)] || nm(c.text));
  // the array that matches the list best both ways (Jaccard: shared names ÷ all names of both): a big array sharing some names
  // with a list is another rule's list
  let best = null, bj = 0, bs = 0;
  for (const a of arrs) {
    const hit = names.filter(x => a.s.has(x)).length, j = hit / (names.length + a.s.size - hit);
    if (j > bj) (bj = j), (bs = hit), (best = a);
  }
  if (bs < 2 || bj < JACCARD) return;
  const r = ref(best);
  if (!r) return;
  const id = "gl" + ver + "." + (g[0].book + g[0].sec + g[0].line).replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
  const B = built.map(c => ALIAS[nm(c.text)] || nm(c.text)).filter(n => !ex[n]);
  block.push(`    rule(${JSON.stringify(id)},${JSON.stringify(g[0].sec + ": the listed names (" + r.label + ")")},()=>{ const L=new Set(${r.js}); const N=${JSON.stringify(B)}; return [N.map(()=>true),N.map(n=>L.has(n))]; });`);
  const quoted = built.filter(c => !ex[ALIAS[nm(c.text)] || nm(c.text)]);
  // repeated item lines need an anchor: the list's own intro line when it only introduces it ("… the following:")
  const intro = all.filter(c => c.book === g[0].book && c.sec === g[0].sec && c.line < g[0].line && c.line >= g[0].line - 3 && !/^[-•] /.test(c.text)).pop();
  const lines = quoted.map(c => c.line);
  if (intro && /:\s*$/.test(intro.text) && intro.text.length < 200 && ["built", "checked"].includes(intro.s)) lines.unshift(intro.line);
  map[id] = [[g[0].sec, lines]];
  nItems += quoted.length;
});
fs.writeFileSync(outBlock, `  // ---- claim check v${ver} (CLAIM-CHECK-PLAN.md): generated list checks (tools/claimgen.js lists)\n  {\n${block.join("\n")}\n  }\n`);
fs.writeFileSync(outMap, JSON.stringify(map, null, 1));
console.log(block.length + " list checks, " + nItems + " built claims → " + path.relative(ROOT, outBlock) + ", " + path.relative(ROOT, outMap));
