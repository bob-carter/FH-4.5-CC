// node build/test/tools/ins-block.js <V> <block files…>: (re)insert claim check vV's block (files joined, then a closing "}") into rules.js,
// just before the vV sample block, or before the v(V-1) sample block when vV's sample isn't in yet. The block's first line must be
// "  // ---- claim check vV (…" and open its own "{".
// node build/test/tools/ins-block.js <V> --sample <file>: (re)insert the vV sample block ("  // ---- claim check vV sample …", closed in the file).
const fs = require("fs"), f = "build/test/rules.js";
const V = +process.argv[2], samp = process.argv[3] === "--sample";
let r = fs.readFileSync(f, "utf8");
const mark = n => r.indexOf("  // ---- claim check v" + n + " sample");
if (samp) {
  const e = mark(V - 1); if (e < 0) throw "no v" + (V - 1) + " sample marker";
  const s0 = mark(V), s = s0 >= 0 && s0 < e ? s0 : e;
  fs.writeFileSync(f, r.slice(0, s) + fs.readFileSync(process.argv[4], "utf8") + r.slice(e));
} else {
  let e = mark(V); if (e < 0) e = mark(V - 1); if (e < 0) throw "no sample marker";
  const blk = process.argv.slice(3).map(p => fs.readFileSync(p, "utf8")).join("") + "  }\n";
  const s0 = r.indexOf("  // ---- claim check v" + V + " ("), s = s0 >= 0 && s0 < e ? s0 : e;
  fs.writeFileSync(f, r.slice(0, s) + blk + r.slice(e));
}
console.log("inserted");
