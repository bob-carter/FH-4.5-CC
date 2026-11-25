// node boostscan.js <source>: for each Trait boost a source lists, whether code reads boosted(…, "Name") or the record uses boosts
const fs = require("fs"), path = require("path");
const files = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(x => { const p = path.join(d, x.name); x.isDirectory() ? walk(p) : p.endsWith(".js") && files.push(p); });
walk("build/src");
const src = files.map(f => [f, fs.readFileSync(f, "utf8")]);
const srcName = process.argv[2];
let L = [];
for (const [f, t] of src) {
  const i = t.indexOf('REG("' + srcName + '"');
  if (i < 0) continue;
  const b = t.indexOf("traits: {", i);
  const e = t.indexOf("\n    }", b);
  L = [...t.slice(b, e).matchAll(/"([^"]+)":\s*"([^"]*)"/g)].map(m => [m[1], m[2]]);
}
for (const [n, txt] of L) {
  const hits = [];
  for (const [f, s] of src) {
    let k = -1;
    while ((k = s.indexOf('"' + n + '"', k + 1)) >= 0) {
      const w = s.slice(Math.max(0, k - 30), k + n.length + 2);
      if (/boosted\([^)]*$/.test(s.slice(Math.max(0, k - 40), k))) hits.push(path.basename(f) + ":" + (s.slice(0, k).split("\n").length));
    }
    const r = s.indexOf('REG("' + n + '"');
    if (r >= 0) {
      const j = s.indexOf("\n});", r);
      const rec = s.slice(r, j);
      if (/boosted\(|regBoost\(|boostRules|boostTier/.test(rec)) hits.push("rec:" + path.basename(f));
    }
  }
  console.log((hits.length ? "Y " : "- ") + n + " :: " + txt.slice(0, 90) + (hits.length ? "  [" + hits.slice(0, 3).join(",") + "]" : ""));
}
