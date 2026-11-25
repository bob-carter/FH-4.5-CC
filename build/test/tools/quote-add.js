// node build/test/tools/quote-add.js <map.json>: like quote-gen.js, but ADDS the quotes to checks that already have sources (an
// existing check that tests a claim whose line it doesn't quote yet). map.json: {"<existing check id>": [["<section>", [<lines>]], …]}
const fs = require("fs"),
  path = require("path"),
  cp = require("child_process");
const T = path.resolve("build/test"),
  M = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const f = path.join(T, "rule-sources.json");
let s = fs.readFileSync(f, "utf8");
const o = JSON.parse(s);
for (const id of Object.keys(M)) if (!(id in o)) throw "no check " + id;
// temporary keys "<id>~add", filled by quote-gen, then appended to the check's own quotes
const tmp = {};
for (const [id, v] of Object.entries(M)) tmp[id + "~add"] = v;
const i = s.lastIndexOf("}");
s = s.slice(0, i).replace(/\s*$/, "") + ",\n" + Object.keys(tmp).map(k => " " + JSON.stringify(k) + ": []").join(",\n") + "\n}\n";
fs.writeFileSync(f, s);
const tf = path.join(require("os").tmpdir(), "quote-add-map.json");
fs.writeFileSync(tf, JSON.stringify(tmp));
console.log(cp.execFileSync("node", [path.join(__dirname, "quote-gen.js"), T, tf]).toString().trim());
s = fs.readFileSync(f, "utf8");
const o2 = JSON.parse(s);
for (const id of Object.keys(M)) {
  const old = " " + JSON.stringify(id) + ": " + JSON.stringify(o2[id], null, 1).split("\n").join("\n ");
  if (!s.includes(old)) throw "fmt " + id;
  const add = o2[id + "~add"].filter(q => !o2[id].some(x => x.b === q.b && x.q === q.q));
  s = s.replace(old, " " + JSON.stringify(id) + ": " + JSON.stringify(o2[id].concat(add), null, 1).split("\n").join("\n "));
}
// drop the temporary keys
for (const k of Object.keys(tmp)) {
  const a = s.indexOf(",\n " + JSON.stringify(k) + ": ");
  if (a < 0) throw "tmp " + k;
  const lineEnd = s.indexOf("\n", a + 2);
  const e = s.slice(a, lineEnd).endsWith("[]") ? lineEnd : s.indexOf("\n ]", a) + 3;
  s = s.slice(0, a) + s.slice(e);
}
JSON.parse(s);
fs.writeFileSync(f, s);
console.log(Object.keys(M).length + " checks extended");
