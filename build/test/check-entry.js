// Ruleset check helper: everything about one entry on one screen, for comparing the implementation with the rule text.
//   node build/test/check-entry.js "Entry Name" ["Another" …]
// Prints the tier (from check-groups.json), the rule text, the data fields, the entry's registry record, other records
// that name it, shared-code files that name it, and its partial-table note.
const fs=require("fs"), path=require("path");
const B=path.join(__dirname,".."), ROOT=path.join(B,"..");
const V=JSON.parse(fs.readFileSync(path.join(B,"version.json"),"utf8"));
const html=fs.readFileSync(path.join(ROOT,V.name+".html"),"utf8"); const i0=html.indexOf("window.DB=")+10, i1=html.indexOf("</script>",i0); let raw=html.slice(i0,i1).trim(); if(raw.endsWith(";")) raw=raw.slice(0,-1);
const DB=JSON.parse(raw.split("<\\/script").join("</script"));
const G=fs.existsSync(path.join(__dirname,"check-groups.json"))?JSON.parse(fs.readFileSync(path.join(__dirname,"check-groups.json"),"utf8")).entries:[];
const RD=path.join(B,"src","reg"), SRC=path.join(B,"src");
const regFiles=fs.readdirSync(RD).map(f=>[f,fs.readFileSync(path.join(RD,f),"utf8")]);
const core=fs.readdirSync(SRC).filter(f=>f.endsWith(".js")).map(f=>[f,fs.readFileSync(path.join(SRC,f),"utf8")]);
const FX=["m","t","t2","fl","v","f","c","cp","parts","holes","k","kAll","enemy","dw","multi","gate"];
function record(name){ for(const [f,s] of regFiles){ const a=s.indexOf('REG('+JSON.stringify(name)+',{'); if(a<0) continue; const one=s.indexOf("\n",a); const line=s.slice(a,one);
  if(/\}\);\s*$/.test(line)) return {f,text:line}; const b=s.indexOf("\n});",a); return {f,text:s.slice(a,b+4)}; } return null; }
for(const n of process.argv.slice(2)){
  const E=DB.entries.filter(e=>e.n===n); if(!E.length){ console.log("✕ no entry named "+JSON.stringify(n)); continue; }
  const e=E[0], g=G.find(x=>x.n===n)||{}, q=JSON.stringify(n);
  console.log("\n════ "+n+"  ("+e.b+(e.g?" · "+e.g:"")+(e.s?" · "+e.s:"")+")  tier "+(g.tier||"?")+", effort "+(g.effort??"?"));
  if(e.meta) console.log("meta: "+e.meta);
  console.log("── rule text\n"+((e.d?e.d+"\n":"")+(e.x||"")).trim());
  const data=Object.fromEntries(FX.filter(k=>e[k]!==undefined).map(k=>[k,e[k]])); console.log("── data "+(Object.keys(data).length?JSON.stringify(data):"(none)"));
  const R=record(n); console.log("── record "+(R?"("+R.f+")\n"+R.text:"(none)"));
  const by=regFiles.flatMap(([f,s])=>[...s.matchAll(/^REG\("([^"]+)",\s*\{/gm)].filter(m=>m[1]!==n&&(()=>{ const a=m.index, b=s.indexOf("\n});",a); return s.slice(a,b<0?a+400:b).includes(q); })()).map(m=>m[1]+" ("+f+")"));
  if(by.length) console.log("── named in other records: "+by.join(", "));
  const sh=core.filter(([,s])=>s.includes(q)).map(([f])=>f); if(sh.length) console.log("── named in shared code: "+sh.join(", "));
  if(g.partial) console.log("── partial table (by hand): "+g.partial);
  if(g.refs&&g.refs.length) console.log("── refers to: "+g.refs.join(", "));
}
