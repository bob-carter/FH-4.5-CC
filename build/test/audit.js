// Name-check counter (registry plan, phase 0): counts code that looks an entry up by its name, e.g. hasName(st,"Immortal"),
// outside build/src/reg/. The count may go down but never up: build.js calls check() and stops if it rose.
//   node build/test/audit.js           → print the count and the files it's in
//   node build/test/audit.js --list    → also list every check
// When the count drops, the baseline (audit-baseline.json) is lowered to match automatically.
const fs=require("fs"), path=require("path");
const SRC=path.join(__dirname,"..","src"), BASE=path.join(__dirname,"audit-baseline.json");
// any first argument: hasName(st,"X"), hasName(T[0],"X"), boosted(tabOf(p.fromId),"X") …
const CALL=/\b(hasName|boosted|bOn|cOn|charNamed|recOf|recsOf|blessingOn|condOn|bcRec|curseAct|fxNamed)\((?:[^()"]|\([^()]*\))*?,\s*"([^"]+)"/g;
// only names of Characteristics, Traits, Blessings and Curses count (effect names like "Anima cost" don't)
function entryNames(){ try{ const V=JSON.parse(fs.readFileSync(path.join(__dirname,"..","version.json"),"utf8")); const h=fs.readFileSync(path.join(__dirname,"..","..",V.name+".html"),"utf8"); const i0=h.indexOf("window.DB=")+10, i1=h.indexOf("</script>",i0); let r=h.slice(i0,i1).trim(); if(r.endsWith(";")) r=r.slice(0,-1); const DB=JSON.parse(r.split("<\/script").join("</script")); return new Set(DB.entries.filter(e=>e.b!=="Item").map(e=>e.n)); }catch(e){ return null; } }
function scan(names){ const N=names||entryNames(); const files=fs.readdirSync(SRC).filter(f=>f.endsWith(".js")); const out=[];
  for(const f of files){ fs.readFileSync(path.join(SRC,f),"utf8").split("\n").forEach((line,i)=>{ for(const m of line.matchAll(CALL)) if(!N||N.has(m[2])) out.push({file:f,line:i+1,fn:m[1],name:m[2]}); }); }
  return out; }
// Item names (Item registry plan, phase 0): any line outside reg/ (and outside examples.js, the sample characters) that
// spells out an Item's name in quotes, e.g. BYKEY[o.key].n==="Weapon User". Its own count and baseline ("items").
function itemNames(){ try{ const V=JSON.parse(fs.readFileSync(path.join(__dirname,"..","version.json"),"utf8")); const h=fs.readFileSync(path.join(__dirname,"..","..",V.name+".html"),"utf8"); const i0=h.indexOf("window.DB=")+10, i1=h.indexOf("</script>",i0); let r=h.slice(i0,i1).trim(); if(r.endsWith(";")) r=r.slice(0,-1); const DB=JSON.parse(r.split("<\/script").join("</script")); return new Set(DB.entries.filter(e=>e.b==="Item").map(e=>e.n)); }catch(e){ return null; } }
function itemScan(names){ const N=names||itemNames(); if(!N) return []; const Q=[...N].map(n=>[n,JSON.stringify(n)]); const out=[];
  for(const f of fs.readdirSync(SRC).filter(f=>f.endsWith(".js")&&f!=="examples.js")) fs.readFileSync(path.join(SRC,f),"utf8").split("\n").forEach((line,i)=>{ for(const [n,q] of Q) if(line.includes(q)) out.push({file:f,line:i+1,fn:"item",name:n}); });
  return out; }
// Modification and clothing-style names (Item registry plan, phase 7): DB.itemMods and the STYLE records in reg/styles.js;
// any line outside reg/ that spells one out in quotes. Its own count and baseline ("mods").
function modNames(){ try{ const V=JSON.parse(fs.readFileSync(path.join(__dirname,"..","version.json"),"utf8")); const h=fs.readFileSync(path.join(__dirname,"..","..",V.name+".html"),"utf8"); const i0=h.indexOf("window.DB=")+10, i1=h.indexOf("</script>",i0); let r=h.slice(i0,i1).trim(); if(r.endsWith(";")) r=r.slice(0,-1); const DB=JSON.parse(r.split("<"+String.fromCharCode(92)+"/script").join("</script"));
  const st=fs.readFileSync(path.join(SRC,"reg","styles.js"),"utf8"); return new Set(DB.itemMods.map(m=>m.n).concat([...st.matchAll(/^STYLE\("([^"]+)"/gm)].map(m=>m[1]))); }catch(e){ return null; } }
function check(names,inames){ const L=scan(names), n=L.length, IL=itemScan(inames), ni=IL.length, ML=itemScan(modNames()), nm=ML.length; let B={}; try{ B=JSON.parse(fs.readFileSync(BASE,"utf8")); }catch(e){}
  const base=B.count??null, ibase=B.items??null, mbase=B.mods??null;
  if(base==null||n<base||ibase==null||ni<ibase||mbase==null||nm<mbase) fs.writeFileSync(BASE,JSON.stringify({count:base==null?n:Math.min(n,base),items:ibase==null?ni:Math.min(ni,ibase),mods:mbase==null?nm:Math.min(nm,mbase),updated:new Date().toISOString().slice(0,10)},null,1)+"\n");
  return {count:n,baseline:base==null?n:base,items:ni,itemBaseline:ibase==null?ni:ibase,mods:nm,modBaseline:mbase==null?nm:mbase,rose:(base!=null&&n>base)||(ibase!=null&&ni>ibase)||(mbase!=null&&nm>mbase),list:L,itemList:IL,modList:ML}; }
module.exports={scan,itemScan,check};
if(require.main===module){ const r=check(); const by={}; r.list.forEach(x=>by[x.file]=(by[x.file]||0)+1);
  console.log("name checks outside reg/: "+r.count+" (baseline "+r.baseline+") · Item names: "+r.items+" (baseline "+r.itemBaseline+") · modification / style names: "+r.mods+" (baseline "+r.modBaseline+")"+(r.rose?"  ✕ ROSE":""));
  Object.entries(by).sort((a,b)=>b[1]-a[1]).forEach(([f,c])=>console.log("  "+f.padEnd(16)+c));
  if(process.argv.includes("--list")) r.list.concat(r.itemList,r.modList).forEach(x=>console.log(x.file+":"+x.line+"  "+x.fn+'("'+x.name+'")'));
  if(r.rose) process.exitCode=1; }
