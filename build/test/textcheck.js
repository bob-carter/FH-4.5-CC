// Rule text vs data: finds roll modifiers an entry's rule text states ("+10 to Evasion Rolls", "−5 Struggle") that its data
// doesn't contain, for entries whose behaviour is all data (no registry record). A hit is a lead to read, not a verdict:
// the text may describe a condition, an opponent's roll or a choice the sheet leaves to the user.
//   node build/test/textcheck.js [--all]   (--all also lists entries that have a record)
const fs=require("fs"), path=require("path"); const B=path.join(__dirname,"..");
const V=JSON.parse(fs.readFileSync(path.join(B,"version.json"),"utf8")); const html=fs.readFileSync(path.join(B,"..",V.name+".html"),"utf8");
const i0=html.indexOf("window.DB=")+10, i1=html.indexOf("</script>",i0); let raw=html.slice(i0,i1).trim(); if(raw.endsWith(";")) raw=raw.slice(0,-1);
const DB=JSON.parse(raw.split("<\\/script").join("</script"));
const recs=new Set(); for(const f of fs.readdirSync(path.join(B,"src","reg"))) for(const m of fs.readFileSync(path.join(B,"src","reg",f),"utf8").matchAll(/^REG\("([^"]+)",\s*\{$/gm)) recs.add(m[1]);
const KEY={Attack:"ATT",Grapple:"GRA",Lewd:"LEW",Curse:"CUR",Violate:"VIO",Evasion:"EVA",Escape:"ESC",Struggle:"STR",Resistance:"RES",Barrier:"BAR",Sensitivity:"SEN",Offensive:"OFF",Reactionary:"REACT"};
const RE=/([+\-−])\s?(\d+)\s+(?:to\s+)?(?:All\s+|their\s+|the\s+)?(?:Physical\s+)?(Attack|Grapple|Lewd|Curse|Violate|Evasion|Escape|Struggle|Resistance|Barrier|Sensitivity|Offensive|Reactionary)\b/g;
// every modifier value in the entry's data, by key root (ATT, SEN …), from mods, tiers, conditionals, counters
function values(e){ const out={}; const put=(m)=>{ for(const [k,v] of Object.entries(m||{})){ const root=String(k).replace(/[*\/].*$/,"").split("@")[0].split("_")[0]; (out[root]=out[root]||new Set()).add(Math.abs(+v)); } };
  put(e.m); (e.t||[]).concat(e.t2||[]).forEach(t=>put(t&&t[1])); (e.c||[]).forEach(c=>put(c&&c[1])); (e.k||[]).forEach(k=>put(k&&k[1])); put(e.kAll); if(e.dw&&e.dw.m) put(e.dw.m); return out; }
const all=process.argv.includes("--all"); const hits=[];
for(const e of DB.entries){ if(!["Body","Soul","Physical","Magic","BCTrait","Blessing","Curse"].includes(e.b)||!e.x) continue; if(recs.has(e.n)&&!all) continue;
  const have=values(e); const miss=[];
  for(const m of e.x.matchAll(RE)){ const n=+m[2], k=KEY[m[3]]; const ok=(have[k]&&have[k].has(n))||(k==="OFF"&&["ATT","GRA","LEW","CUR","VIO"].some(r=>have[r]&&have[r].has(n)))||(k==="REACT"&&["EVA","ESC","STR","RES","BAR"].some(r=>have[r]&&have[r].has(n)))||(have.OFF&&have.OFF.has(n)&&["ATT","GRA","LEW","CUR","VIO"].includes(k))||(have.REACT&&have.REACT.has(n)&&["EVA","ESC","STR","RES","BAR"].includes(k));
    if(!ok) miss.push(m[0].replace(/\s+/g," ")); }
  if(miss.length) hits.push([e.b,e.n,[...new Set(miss)].join("; "),recs.has(e.n)?"record":""]); }
module.exports={hits};
if(require.main===module){ console.log(hits.length+" entries state roll modifiers their data doesn't have"+(all?"":" (entries without a record)")+":"); hits.forEach(h=>console.log("  "+h[0].padEnd(9)+h[1].padEnd(34)+h[2]+(h[3]?"  ["+h[3]+"]":""))); }
