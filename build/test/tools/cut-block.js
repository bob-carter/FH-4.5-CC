// node build/test/tools/cut-block.js "<tag>": remove one check block from build/test/rules.js, from the line
// "  // ---- claim check <tag>" (e.g. "v49 (" or "v49 sample") to the next line that starts with exactly two spaces and
// "// ---- " (an inner "    // ---- " comment doesn't end it). Re-insert the block with ins-block.js before building.
const fs = require("fs"), f = "build/test/rules.js";
let r = fs.readFileSync(f, "utf8");
const tag = process.argv[2];
if (!tag) throw "usage: cut-block.js <tag>";
const a = r.indexOf("  // ---- claim check " + tag);
if (a < 0) { console.log("no block " + tag); process.exit(0); }
const n = r.indexOf("\n  // ---- ", a + 10);
if (n < 0) throw "no end after " + tag;
r = r.slice(0, a) + r.slice(n + 1);
if (r.indexOf("  // ---- claim check " + tag) >= 0) throw "block found twice: " + tag;
fs.writeFileSync(f, r);
console.log("cut " + tag);
