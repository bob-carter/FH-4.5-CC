// Ruleset check plan: groups every entry by how easy its implementation is to check against the rule text.
//   node build/test/check-groups.js        → writes build/test/check-groups.json (and prints a summary)
// Tiers (easiest first):
//   T1 data only     — effects only in the data (modifiers, tiers, toggles, flags), no record: compare numbers with the rule text
//   T2 simple record — a record whose slots are all declarative (rules, immune, mods, caps, dice …): read the record against the text
//   T3 hooks         — event hooks (landed, damaged, turnStart, send, aura …): needs a scenario per hook
//   T4 interactive   — buttons, rolls, Spells, reactions, imbues, Curses, advanced editors, prompts: needs sheet play-through
//   T5 family        — several entries that refer to each other (Specialties, combinations, requirements): check as a family
//   open / narrative / no effect — not implemented (the report's list); no check, only implementation
// Within a tier the rule text length and the number of slots give an effort score.
const fs=require("fs"), path=require("path");
const report=require("./report.js");
const B=path.join(__dirname,".."), ROOT=path.join(B,"..");
const V=JSON.parse(fs.readFileSync(path.join(B,"version.json"),"utf8"));
const html=fs.readFileSync(path.join(ROOT,V.name+".html"),"utf8"); const i0=html.indexOf("window.DB=")+10, i1=html.indexOf("</script>",i0); let raw=html.slice(i0,i1).trim(); if(raw.endsWith(";")) raw=raw.slice(0,-1);
const DB=JSON.parse(raw.split("<\\/script").join("</script"));
const BOOKS=["Body","Soul","Physical","Magic","BCTrait","Blessing","Curse","Item"];
const seen=new Set(); const L=DB.entries.filter(e=>BOOKS.includes(e.b)&&!seen.has(e.b+":"+e.n)&&seen.add(e.b+":"+e.n));
const FX=["m","t","t2","fl","v","f","c","cp","parts","holes","k","kAll","enemy","dw","multi","gate"];
// records and their slots (same parsing as report.js)
const recs={}; const RD=path.join(B,"src","reg");
for(const f of fs.readdirSync(RD)){ const s=fs.readFileSync(path.join(RD,f),"utf8"); const Ls=s.split("\n");
  for(let i=0;i<Ls.length;i++){ const m=Ls[i].match(/^REG\("([^"]+)",\s*\{(.*)$/); if(!m) continue; let slots, body;
    if(/\}\);$/.test(m[2])){ body=Ls[i]; slots=[...m[2].replace(/\}\);$/,"").matchAll(/(?:^|,)\s*(\w+)\s*[:(]/g)].map(x=>x[1]); }
    else { const Bk=[Ls[i]]; while(i+1<Ls.length&&Ls[i]!=="});"){ i++; Bk.push(Ls[i]); } body=Bk.join("\n"); slots=[...Bk.slice(1,-1).join("\n").matchAll(/^  (\w+)\s*[:(]/gm)].map(x=>x[1]); }
    recs[m[1]]={file:f,slots:slots.filter(x=>!["order","orders","boosts","note","item","proficiency"].includes(x)),lines:body.split("\n").length,hooks:[...new Set([...body.matchAll(/^    (\w+)\s*\(/gm)].map(x=>x[1]))]}; } }
const DECL=new Set(["rules","immune","immuneTest","tierImmune","mods","caps","dice","tierGate","boostRules","boostScale","boostTier","extraWeight","barrierDice","senDice","imbueMax","imbueCap","imbueCost","name","book","targetPen","damageX","worn","stack","peStr","apCost","manaCost","castCost","wornImmune","equipBlock","itemOpts"]);
const INTER=new Set(["ability","special","spell","spellFx","reaction","imbue","curse","manual","apOnly","advanced","blessing","prompts","use","itemUI","peUI","peActions","applied","equip","unequip","dropped"]);
const r=report.build(); const open=new Map(r.D.rows.map(x=>[x.n,x])); const partial=new Map((r.D.partial||[]).map(p=>[p[0],p]));
// family links: entries named in another entry's rule text (requirements, Specialties, combinations)
const names=L.map(e=>e.n).filter(n=>n.length>4).sort((a,b)=>b.length-a.length);
const textOf=e=>((e.d||"")+" "+(e.x||"")+" "+(e.meta||""));
const refs=e=>{ const t=textOf(e); return names.filter(n=>n!==e.n&&t.includes(n)); };
const out=L.map(e=>{ const R=recs[e.n], data=FX.filter(k=>e[k]!==undefined), o=open.get(e.n), t=textOf(e), rf=refs(e);
  let tier; const slots=R?R.slots:[];
  if(o) tier=o.blk==="NONE"?"no effect":o.blk==="GM"||o.blk==="ISEAL"?"narrative":"open";
  else if(!R||!slots.length) tier=data.length?"T1":"T2";   // behaviour only in another entry's record or shared code counts as T2
  else if(slots.some(s=>INTER.has(s))) tier="T4";
  else if(slots.every(s=>DECL.has(s))) tier="T2";
  else tier="T3";
  const fam=(tier==="T3"||tier==="T4")&&rf.length>=3;
  if(fam) tier="T5";
  const effort=Math.round(t.length/250)+slots.length+(R?Math.round(R.lines/10):0)+(partial.has(e.n)?2:0);
  return {n:e.n,b:e.b,g:(e.g||"")+(e.s?" · "+e.s:""),tier,effort,data,slots,file:R&&R.file,refs:rf.slice(0,8),partial:partial.has(e.n)?partial.get(e.n)[2]:null,len:t.length}; });
fs.writeFileSync(path.join(__dirname,"check-groups.json"),JSON.stringify({version:V.version,built:new Date().toISOString().slice(0,10),entries:out},null,1));
// summary
const by=(k)=>{ const m={}; out.forEach(x=>{ const key=k(x); m[key]=(m[key]||0)+1; }); return m; };
console.log("tiers",by(x=>x.tier)); console.log("tier × book",JSON.stringify(by(x=>x.tier+" "+x.b)));
const ef={}; out.forEach(x=>{ ef[x.tier]=(ef[x.tier]||0)+x.effort; }); console.log("effort",ef);
// progress from check-log.json: checked entries per tier
const LOG=fs.existsSync(path.join(__dirname,"check-log.json"))?JSON.parse(fs.readFileSync(path.join(__dirname,"check-log.json"),"utf8")).entries:{};
const pr={}; out.forEach(x=>{ const p=pr[x.tier]=pr[x.tier]||{checked:0,of:0}; p.of++; if(LOG[x.n]) p.checked++; }); console.log("checked",JSON.stringify(pr));
const stray=Object.keys(LOG).filter(n=>!out.some(x=>x.n===n)); if(stray.length) console.log("✕ check-log names not found: "+stray.join(", "));
