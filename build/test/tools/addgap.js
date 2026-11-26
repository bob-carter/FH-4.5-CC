// node build/test/tools/addgap.js <gaps.json>: record claims as gaps in claims.json. gaps.json: [[book, line, why], …]
// A claim that already has an entry there gets it replaced; the rest are added before the closing brace (line by line, as
// claims.json is edited).
const fs = require("fs");
const all = require(process.cwd() + "/build/test/claims.js").check().all;
const G = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
let c = fs.readFileSync("build/test/claims.json", "utf8");
const add = [];
for (const [book, line, why] of G) {
  const cl = all.find(x => x.book === book && x.line === line && x.s !== "skip");
  if (!cl) throw "no claim " + book + " " + line;
  const ent = "  " + JSON.stringify(cl.key) + ": {\n   \"s\": \"gap\",\n   \"why\": " + JSON.stringify(why) + "\n  }";
  const a = c.indexOf("  " + JSON.stringify(cl.key) + ": {");
  if (a >= 0) {
    const b = c.indexOf("\n  }", a) + 4;
    c = c.slice(0, a) + ent + c.slice(b);
  } else add.push(ent);
}
if (add.length) {
  // inside "claims" (the last object, closed by "\n }"), not at the root (fixed in v0.7.132.0)
  const i = c.lastIndexOf("\n }");
  c = c.slice(0, i) + ",\n" + add.join(",\n") + c.slice(i);
}
JSON.parse(c);
fs.writeFileSync("build/test/claims.json", c);
console.log(G.length + " gaps recorded (" + add.length + " new entries)");
