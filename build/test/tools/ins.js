// node ins.js <N> <blockfile>: put the block before "// ---- claim check v<N-1> sample", replacing an earlier copy of it
const fs=require("fs");const N=+process.argv[2];const blk=fs.readFileSync(process.argv[3],"utf8");
const f="build/test/rules.js";let r=fs.readFileSync(f,"utf8");const end="  // ---- claim check v"+(N-1)+" sample";
const e=r.indexOf(end);if(e<0)throw "no end";const s0=r.indexOf("  // ---- claim check v"+N+" ");const s=(s0>=0&&s0<e)?s0:e;
fs.writeFileSync(f,r.slice(0,s)+blk+r.slice(e));console.log("inserted",blk.length);
