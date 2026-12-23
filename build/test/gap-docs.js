// The two gap documents in the project root, from the current ledger and partial table: CLAIMS-GAPS.md (by rulebook line and reason)
// and gap-priorities.html (by system and effort). build.js runs it after every build, so they can't fall behind.
//   node build/test/gap-docs.js        → writes them without a build
const fs=require("fs"), path=require("path"), ROOT=path.join(__dirname,"..","..");
function write(r){ r=r||require("./claims.js").check();
  const V=JSON.parse(fs.readFileSync(path.join(ROOT,"build","version.json"),"utf8")), asOf="v"+V.version+" ("+V.changelog[0].date+")";
  const out={"CLAIMS-GAPS.md":require("./claims.js").summary(r,asOf),"gap-priorities.html":require("./tools/gap-priorities/make.js")(r,asOf)};
  for(const [f,s] of Object.entries(out)) fs.writeFileSync(path.join(ROOT,f),s);
  return {gaps:r.count.gap||0,files:Object.keys(out)}; }
module.exports={write};
if(require.main===module){ const x=write(); console.log("wrote "+x.files.join(", ")+": "+x.gaps+" gaps"); }
