// gap-priorities.html, written by every build (test/gap-docs.js). gapdump.js groups the gap claims by their owner entry; classify.js maps
// entries to shared systems and effort; report-template.html draws it
const fs=require("fs"), path=require("path");
module.exports=(r,asOf)=>{ const D=require("./classify.js")(require("./gapdump.js")(r)); D.text=r.count.text||0; D.checked=r.count.checked||0;
  return fs.readFileSync(path.join(__dirname,"report-template.html"),"utf8").replace("__DATA__",()=>JSON.stringify(D).replace(/</g,"\\u003c")).replace("__ASOF__",()=>asOf); };
