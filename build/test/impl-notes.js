// The sheet's ⚠ advisories (window.IMPL): {entry: {s: "open" | "partial" | "narrative", w: applied by the sheet, m: apply by hand}}. Made by
// build.js on every build from what is missing now: the report's open entries, the partial table (report-notes.json), the hand-worded notes
// (manual-notes.json: they win, null = no marker), and for a gap none of them covers the ledger's own reason. m always ends with a full stop.
//   stale: hand-worded notes with nothing left in the ledger or the table; auto: entries worded from the ledger; unknown: notes for no entry
const fs=require("fs"), path=require("path");
const dot=t=>(t=String(t||"").replace(/\s+/g," ").replace(/[\s.;,]+$/,""))?t+".":"";
// what only the project's files need to know, out of the player's text
const tidy=t=>dot(String(t||"").replace(/^(Rule text|Not automated) after Item plan phase \d+: /,"").replace(/^Narrative tool: stays rule text.*$/,"").replace(/^narrative, or too situational.*$/,"")
  .replace(/\s*\((claim check|hand sample|random sample|short-line sample|voice system|Tech system|the partial table|the report's|its code comment|user decision)[^)]*\)/g,"")
  .replace(/^(hand|short-line|random) sample[^:]*: /,""));
function build(r,D,names){
  const G=require("./tools/gap-priorities/gapdump.js")(r).filter(e=>!e.n.startsWith("(")), MN=JSON.parse(fs.readFileSync(path.join(__dirname,"manual-notes.json"),"utf8"));
  const IMPL={}, has=new Set(), auto=[], stale=[], known=n=>!names||names.has(n);
  // an entry the report calls open has no code; NONE = nothing to automate
  D.rows.forEach(x=>{ if(x.blk==="NONE") return; has.add(x.n); IMPL[x.n]={s:x.blk==="GM"||x.blk==="ISEAL"?"narrative":"open",m:tidy(x.p)}; });
  D.partial.forEach(([n,w,m])=>{ if(!m||m==="—") return; has.add(n); if(!IMPL[n]&&known(n)) IMPL[n]={s:"partial",w:dot(w),m:dot(m)}; });
  G.forEach(e=>{ has.add(e.n); const seal="Seal: "+e.n+" ("; if(IMPL[e.n]||e.n in MN||!known(e.n)||Object.keys(IMPL).some(n=>n.startsWith(seal))) return;
    auto.push(e.n); IMPL[e.n]={s:"partial",w:"",m:dot(Object.keys(e.why).map(w=>tidy(w).replace(e.n+": ","")).join(" "))}; });
  for(const [n,v] of Object.entries(MN)){ if(n.startsWith("//")) continue; const own=n.replace(/^Seal: (.*) \(.*$/,"$1");
    if(!has.has(n)&&!has.has(own)&&!(v&&v.keep)) stale.push(n);
    if(v===null) delete IMPL[n]; else IMPL[n]={s:v.s,w:v.w||"",m:dot(v.m)}; }
  return {IMPL,auto,stale,unknown:Object.keys(IMPL).filter(n=>!known(n))}; }
module.exports={build};
