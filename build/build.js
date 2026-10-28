// Build: node build/build.js  → writes "<name>.html" (name & version from version.json; large updates: node build/bump.js "notes")
const fs=require("fs"),path=require("path");
const ROOT=__dirname, RAW=path.join(ROOT,"raw"), SRC=path.join(ROOT,"src");
const VER=JSON.parse(fs.readFileSync(path.join(ROOT,"version.json"),"utf8"));
const OUT=path.join(ROOT,"..",VER.name+".html");
const warn=[];

// ---------- raw text ----------
const rawCache={};
function raw(file){ if(!rawCache[file]) rawCache[file]=fs.readFileSync(path.join(RAW,file+".norm.txt"),"utf8").replace(/\r/g,"").split("\n"); return rawCache[file]; }
const norm=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g," ").trim();
const LABELS=new Set(["blessing trait","curse trait","curse counterpart","blessing counterpart","- ","effects","description"]);
// Items text landmarks, found by their text (the line numbers differ between rulebook versions): the clothing preset chapter and its
// three layers, the end of the presets (Armor Piece), the modifications list, the Ars Goetia section
function itemsAt(){ const L=raw("Items").map(l=>l.trim()), nx=i=>{ for(let j=i+1;j<L.length;j++) if(L[j]) return L[j]; return ""; }, f=(t,from)=>{ const i=L.findIndex((l,k)=>k>(from||0)&&t(l,k)); if(i<0) throw new Error("Items text: landmark not found after line "+from); return i; };
  const cloth=f((l,i)=>l==="Underclothes"&&nx(i)==="- Underpants"), outer=f((l,i)=>l==="Outerwear"&&nx(i).startsWith("- "),cloth), over=f((l,i)=>l==="Overwear"&&nx(i).startsWith("- "),outer), armor=f((l,i)=>l==="Armor Piece"&&/^Passive | Equipped To: Varies/.test(nx(i)),over);
  return {cloth,outer,over,armor,mods:f(l=>l==="- Material Means",armor),goetia:f(l=>/^Skip to High Tech$/i.test(l),armor)}; }
function headOf(line){ return norm(line.split(/ \| |\s{2,}/)[0]); }

// ---------- DSL ----------
const entries=[]; let cur={book:"",file:"",g:"",sub:"",max:0,from:null};
const DSL={
  BOOK(book,file){cur={book,file,g:"",sub:"",max:0,from:null};},
  G(g,sub,max){cur.g=g;cur.sub=sub||"";cur.max=max||0;cur.from=null;},
  FROM(anchor){cur.from=anchor;},
  X(name,mods,opts){entries.push(Object.assign({b:cur.book,file:cur.file,g:cur.g,s:cur.sub,max:cur.max,n:name,m:mods||{},_from:cur.from},opts||{}));},
  N(...names){names.forEach(n=>DSL.X(n,{}));},
  GOETIA(){entries.push({b:cur.book,file:cur.file,g:cur.g,s:"Ars Goetia Demons",n:"__GOETIA__",m:{}});}
};
for(const f of ["body1","body2","body3","soul","physical","magic","items","curses"]){
  const code=fs.readFileSync(path.join(SRC,"data",f+".js"),"utf8");
  new Function(...Object.keys(DSL),code)(...Object.values(DSL));
}

// ---------- slice text ----------
const cursor={};
// entries whose name was cut where the PDF wrapped it: the name (and so the saved key) stays, the rulebook heading is longer
const HEAD_ALIAS={"C.O.N.D.O.M.S. (Compact Omnidirectional Non-Euclidean Dome Oscillating Molecular":"C.O.N.D.O.M.S. (Compact Omnidirectional Non-Euclidean Dome Oscillating Molecular Shield)"};
function findStart(e){
  const L=raw(e.file), key=norm(HEAD_ALIAS[e.n]||e.n), ck=e.b+"|"+e.file;
  const tryFrom=(from)=>{
    for(let i=from;i<L.length;i++){
      const s=L[i].trim(); if(!s) continue;
      if(headOf(s)!==key && norm(s)!==key) continue;
      // a table row ("Name | value") is a heading only when what follows the bar is a meta line (Toxicology's row naming Shinobi No Jutsu);
      // entries with their own description (d: the Form, Lips, Breast … tables) are table rows in the rulebook, so theirs count
      if(!e.d && norm(s)!==key && / \| /.test(s) && !isMetaLine(s.split(/ \| /).slice(1).join(" | ").trim())) continue;
      // previous non-empty line must not be a link label
      let j=i-1; while(j>=0&&!L[j].trim()) j--;
      const prev=j>=0?norm(L[j]):"";
      if(LABELS.has(prev)) continue;
      if(prev.startsWith("- ")&&false) continue;
      // skip table-of-contents bullets ("- Name")
      return i;
    }
    return -1;
  };
  if(e._from){ const a=L.findIndex(l=>l.trim()===e._from); if(a>=0&&(cursor[ck]||0)<a) cursor[ck]=a; }
  let i=tryFrom(cursor[ck]||0);
  if(i<0) i=tryFrom(0);
  if(i>=0) cursor[ck]=i+1;
  return i;
}
function isMetaLine(s){ return /^(Active|Passive|Corruption Stage|Requires|Cost:|Neutral Action|Villain|Heroine|Enemy Only|Corruption Points Earned|Unique \|)/i.test(s); }

const books={}; let goetia=[];
const GROUPS=new Set(); entries.forEach(e=>{GROUPS.add(e.g);if(e.s)GROUPS.add(e.s);}); ["Pure","Corrupted","Combination","Defense","Power & Control","Spell Manipulation","Mana Manipulation","Bless General","Curse General","Righteous","Tainted","Main","Secondary","Unique","Lewd Focused","Grapple Focused","Violate Focused","Fantastical","Bestial","Non-Human Attributes","Lower Body Attributes","Upper Body Attributes","Koinos Kosmos"].forEach(x=>GROUPS.add(x));
for(const e of entries){
  if(e.n==="__GOETIA__") continue;
  const start=findStart(e);
  e._start=start;
  if(start<0){ if(!e.d) warn.push(`no text: [${e.b}] ${e.n}`); }
}
// end of each entry = next "~~~~" or next entry start in same file, whichever first
const byFile={};
for(const e of entries) if(e._start>=0){(byFile[e.file]=byFile[e.file]||[]).push(e._start);}
for(const f in byFile) byFile[f].sort((a,b)=>a-b);
for(const e of entries){
  if(e.n==="__GOETIA__"||e._start<0) continue;
  const L=raw(e.file), starts=byFile[e.file];
  let end=L.length;
  for(const s of starts) if(s>e._start){end=s;break;}
  for(let i=e._start+1;i<end;i++) if(L[i].trim()==="~~~~"){end=i;break;}
  if(end-e._start>1000) end=e._start+1000;   // a safety cap (the rulebook's longest tables, Scavenger's roll table, run past 400 lines)
  if(e.b==="Item"){ const H=new Set(["Apparel","Clothing","Accessories","Utility","Ordinary","Supernatural","High Tech","Pacification Equipment","Narrative","Modification","The 72 Ars Goetia Demons","Headwear","Collars","Gags","Vibrators","Dildos","Onaholes","Anal Toys","Ointments","Restraints","Impact","Expendable"]); for(let i=e._start+1;i<end;i++) if(H.has(L[i].trim())){end=i;break;} }
  const first=L[e._start];
  let lines=L.slice(e._start+1,end);
  // inline meta on the heading line (e.g. "Professional Dom  Corruption Stage: ...")
  const rest=first.split(/ \| |\s{2,}/).slice(1).join(" | ").trim();
  if(rest && !/^一/.test(rest)) lines.unshift(rest);
  // meta lines at the top
  const meta=[]; let k=0;
  while(k<lines.length && (lines[k].trim()==="" || isMetaLine(lines[k].trim()) || (meta.length && /^\S.*\|/.test(lines[k].trim()) && meta[meta.length-1].endsWith("|")) || (meta.length && /^(or |Penetrated|Turns?(?:\s*\||[.,]|$)|Once|Removed|Ally|To |Shield\))/.test(lines[k].trim()) && !/[.!?]$/.test(meta[meta.length-1])))){
    const s=lines[k].trim(); if(s) meta.push(s); k++; if(meta.length>4) break;
  }
  // stat fragments that wrapped onto the next line (e.g. "| OD 3/3", "4 | OD 3/3", "Strength: 70 OD 20/20")
  while(meta.length && k<lines.length && lines[k].trim().length<60 && /^(\|\s*)?(\d+\s*\|\s*)?(Roll Strength:|Strength:|OD:? \d+\/\d+)/.test(lines[k].trim())){ meta.push(lines[k].trim()); k++; }
  e.meta=meta.join(" ").replace(/\s+/g," ").replace(/\|\s*\|/g,"|").replace(/Roll \| Strength/,"| Roll Strength").replace(/(Strength: \d+) (OD)/,"$1 | $2").replace(/([a-z]) (Roll Strength:)/,"$1 | $2");
  let txt=lines.slice(k).join("\n").replace(/\n{3,}/g,"\n\n").trim();
  txt=txt.replace(/一一一/g,"").replace(/\n~~~~\n/g,"\n");
  { let gl=txt.split("\n");
    if(e.b==="Body"||e.b==="Soul"){ const cut=gl.findIndex(l=>/^(Main|Secondary)$/.test(l.trim())||/^(Size )?Tier \|/.test(l.trim())||/^\(Choose (No More|Up To|Only)/.test(l.trim())); if(cut>0) gl=gl.slice(0,cut); }
    const prevLabel=()=>{ for(let q=gl.length-2;q>=0;q--){ if(gl[q].trim()) return LABELS.has(norm(gl[q])); } return false; };
    while(gl.length&&(!gl[gl.length-1].trim()||(GROUPS.has(gl[gl.length-1].trim())&&!prevLabel()))) gl.pop(); txt=gl.join("\n").trim(); }
  if(!e.d) e._txt=txt;
}
// ---------- Goetia demons ----------
{
  const L=raw("Items"); let s=itemsAt().goetia; const end=L.findIndex((l,i)=>i>s&&l.trim()==="High Tech");
  const idx=[]; for(let i=s;i<end;i++) if(L[i].trim()==="Most Common Appearance"){ let j=i-1; while(!L[j].trim()) j--; idx.push(j); }
  idx.forEach((st,n)=>{ const en=n+1<idx.length?idx[n+1]:end; const block=L.slice(st+1,en).join("\n").trim(); const auth=(block.match(/Authority: (.+)/)||[])[1]||"";
    goetia.push({b:"Item",file:"Items",g:"Utility",s:"Ars Goetia Demons",n:"Seal: "+L[st].trim()+(auth?" ("+auth.trim()+")":""),m:{},_txt:block,meta:"Passive | Weight: Light | Held | OD: 10/10 | Requires Otherworldly Entity"}); });
  if(goetia.length!==72) warn.push("goetia count "+goetia.length);
}
// ---------- Blessing/Curse links ----------
for(const e of entries){
  if(!e._txt) continue;
  // "Blessing Trait\n\nX" (the PDF) or "… Blessing Trait X Curse Counterpart Y" on one line (the Google Doc): up to the next label
  const lk=(lab)=>{ const m=e._txt.match(new RegExp(lab+"\\s+(.+?)(?=\\s+(?:Blessing Trait|Curse Trait|Curse Counterpart|Blessing Counterpart|Description|Activation|Effects)\\b|\\s*\\n|$)")); return m?m[1].trim():undefined; };
  if(e.b==="Blessing"){e.trait=lk("Blessing Trait");e.counter=lk("Curse Counterpart");}
  if(e.b==="Curse"){e.trait=lk("Curse Trait");e.counter=lk("Blessing Counterpart");}
  if(e.b==="Blessing"||e.b==="Curse"){ const a=e._txt.match(/Activation\s*\n+([\s\S]*?)\n\s*\n/); if(a) e.act=a[1].replace(/\s+/g," ").trim(); }
}
// ---------- Clothing presets ----------
const clothing=[], customCloth=[], seenAt=new Set();
{
  const L=raw("Items"), A=itemsAt();
  const layerAt=i=> i<A.outer?"Underwear":i<A.over?"Outerwear":"Overwear";
  let groupW="Feathery", group="";
  const PARTMAP={"Head":["Head"],"Shoulders":["Shoulders"],"Upper Arm":["R Upper Arm","L Upper Arm"],"Lower Arm":["R Lower Arm","L Lower Arm"],"Chest":["Chest"],"Stomach":["Stomach"],"Hips":["Hips"],"Ass":["Ass"],"Genitalia":["Genitalia"],"Upper Leg":["R Upper Leg","L Upper Leg"],"Lower Leg":["R Lower Leg","L Lower Leg"]};
  for(let i=A.cloth+1;i<A.armor;i++){
    const s=L[i].trim();
    const gm=s.match(/^Passive \| Equipped To: .*\| Weight: (\w+)/); if(gm){ groupW=gm[1]; let j=i-1; while(!L[j].trim()) j--; group=L[j].trim(); }
    const wm=s.match(/^Equipped To: .*\| Weight: (\w+)/);
    if(!/^Total Max CD:/.test(s)) continue;
    let j=i-1; while(j>0&&(!L[j].trim()||/^Equipped To:/.test(L[j].trim()))) j--;
    let w=groupW; for(let q=j;q<i;q++){const m=L[q].match(/Weight: (\w+)/); if(m) w=m[1];}
    const name=L[j].trim(); const parts={};
    let k=i+1; while(k<L.length && !/^Protects:/.test(L[k].trim()) && k<i+4) k++;
    k++;
    // a Custom template (user, 2026-10-28): not a preset; its cap and parts go to the Custom Clothing picker
    if(/^Custom /.test(name)){ const req=[], opt=[]; for(;k<L.length;k++){ const m=L[k].trim().match(/^- (.+?) \| (Required|Optional)/); if(!m){ if(!L[k].trim()&&!req.length&&!opt.length) continue; break; } (m[2]==="Required"?req:opt).push(m[1]); }
      customCloth.push({n:name,layer:layerAt(i),group,w,max:+((s.match(/Total Max CD: (\d+)/)||[])[1]||0),req,opt}); seenAt.add(j); continue; }
    for(;k<L.length;k++){ let m=L[k].trim().match(/^- (.+?) \| CD: (\d+)\/(\d+)/); if(!m){const q=L[k].trim().match(/^- (.+?) \| CD: (\d+)$/); if(q){const d=q[2],h=d.length/2; m=[0,q[1],0,(d.length%2===0&&d.slice(0,h)===d.slice(h))?d.slice(0,h):d];}} if(!m){ if(L[k].trim()==="") { if(Object.keys(parts).length) break; else continue;} break;} (PARTMAP[m[1]]||[m[1]]).forEach(p=>parts[p]=+m[3]); }
    let d=[]; for(let q=k;q<L.length&&q<k+8;q++){ const t=L[q].trim(); if(!t){ if(d.length) break; continue;} if(/^Total Max CD:/.test((L[q+1]||"").trim())) break; d.push(t);}
    clothing.push({n:name,layer:layerAt(i),group,w,parts,d:d.join(" ").slice(0,400)}); seenAt.add(j);
  }
  // pieces written "Name / Equipped To: … / [ variant ] | Total Max CD" (Corset, Detachable Sleeve) or with no Total line (Gas Mask,
  // Fire Proximity Helmet): optional parts make variants (required parts alone, each optional part, everything)
  groupW="Feathery"; group="";
  for(let i=A.cloth+1;i<A.armor;i++){ const s=L[i].trim();
    const gm=s.match(/^Passive \| Equipped To: .*\| Weight: (\w+)/); if(gm){ groupW=gm[1]; let j=i-1; while(!L[j].trim()) j--; group=L[j].trim(); }
    if(s!=="Protects:") continue; let j=i-1; while(j>0&&(!L[j].trim()||/^Equipped To:/.test(L[j].trim())||/^\[.*\] \| Total Max CD:/.test(L[j].trim())||/^Total Max CD:/.test(L[j].trim()))) j--;
    if(seenAt.has(j)) continue; const name=L[j].trim(); if(/^Custom /.test(name)) continue;
    let w=groupW; for(let q=j;q<i;q++){ const m=L[q].match(/Weight: (\w+)/); if(m) w=m[1]; }
    const req={}, opt=[]; let k=i+1; for(;k<L.length;k++){ const m=L[k].trim().match(/^- (.+?) \| CD: (\d+)\/(\d+)( \(Optional\))?/); if(!m){ if(!L[k].trim()&&!Object.keys(req).length&&!opt.length) continue; break; } if(m[4]) opt.push([m[1],+m[3]]); else req[m[1]]=+m[3]; }
    let d=[]; for(let q=k;q<L.length&&q<k+8;q++){ const t=L[q].trim(); if(!t){ if(d.length) break; continue; } if(/^(Equipped To:|Total Max CD:)/.test((L[q+1]||"").trim())||t==="~~~~") break; d.push(t); }
    const mk=(sets,label)=>{ const parts={}; for(const [p,v] of sets) (PARTMAP[p]||[p]).forEach(x=>parts[x]=v); clothing.push({n:name+(label?" ("+label+")":""),layer:layerAt(i),group,w,parts,d:d.join(" ").slice(0,400)}); };
    const R=Object.entries(req); if(!opt.length) mk(R,""); else { if(R.length) mk(R,""); else opt.forEach(o=>mk([o],o[0])); mk(R.concat(opt),R.length?"With "+opt.map(o=>o[0]).join(", "):opt.map(o=>o[0]).join(" And ")); }
    seenAt.add(j); }
  // every "Protects:" in the chapter belongs to a preset or a Custom template
  const missed=[]; for(let i=A.cloth+1;i<A.armor;i++) if(L[i].trim()==="Protects:"){ let j=i-1; while(j>0&&(!L[j].trim()||/^(Equipped To:|Total Max CD:|\[.*\] \| Total Max CD:)/.test(L[j].trim()))) j--; if(!seenAt.has(j)) missed.push(L[j].trim()); }
  if(missed.length) warn.push("clothing presets not read: "+missed.join(", "));
}
// ---------- Item modifications (text only) ----------
const MODCOST={"Material Means":10,"Stunning Style":2,"Size Matters":2,"Gemstone Accessory":20,"Enhanced Armory":40,"Malice Infused":2,"Profane":2,"Miracle Infused":40,"Sanctified":40,"Tsukumogami":10,"Reload":10,"Sentimental Memento":2,"Magick Foci":20,"Power Armor Upgrade":2,"Artifact of Power":20};
const itemMods=[];
{
  const L=raw("Items"); const names=Object.keys(MODCOST); const starts=[];
  for(const n of names){ for(let i=itemsAt().mods+1;i<L.length;i++){ if(L[i].trim()===n){starts.push([n,i]);break;} } }
  starts.sort((a,b)=>a[1]-b[1]);
  starts.forEach(([n,s],q)=>{ const e=q+1<starts.length?starts[q+1][1]:L.length; let t=L.slice(s+1,e).join("\n").replace(/~~~~/g,"").replace(/\n{3,}/g,"\n\n").trim(); itemMods.push({n,cost:MODCOST[n],t:t.slice(0,6000)}); });
}

// ---------- Rules reference text ----------

// ---------- assemble ----------
const out=[];
for(const e of entries.concat(goetia)){
  if(e.n==="__GOETIA__") continue;
  const o={b:e.b,g:e.g,s:e.s,n:e.n};
  for(const k of ["m","t2","t","c","f","fl","v","k","kAll","req","inc","cp","d","note","parts","dw","max","meta","trait","counter","act","enemy","gate","multi","holes","cat"]) if(e[k]!==undefined && !(k==="m"&&!Object.keys(e.m).length) && !(k==="max"&&!e.max)) o[k]=e[k];
  if(e._txt) o.x=e._txt;
  out.push(o);
}
const DATA={entries:out,clothing,itemMods,customCloth};
const json=JSON.stringify(DATA);
const css=fs.readFileSync(path.join(SRC,"style.css"),"utf8");
const app=["engine.js","itemmods.js","ui.js","ui_items.js","clothaccess.js","advanced.js","advanced2.js","boosts.js","encounter.js","positions.js","holds.js","forms.js","locks.js","reactions.js","effects.js","specials.js","abilities.js","trackers.js","hooks.js","extras.js","bc.js","more.js","reg/core.js","reg/shared.js","reg/body.js","reg/soul.js","reg/physical.js","reg/magic.js","reg/bctrait.js","reg/blessing.js","reg/curse.js","reg/item.js","reg/styles.js","reg/mods.js","reg/views.js","layout.js","compact.js","examples.js","actions.js","rollio.js"].map(f=>fs.readFileSync(path.join(SRC,f),"utf8")).join("\n");
const shell=fs.readFileSync(path.join(SRC,"shell.html"),"utf8");
const html=shell.replace("/*CSS*/",()=>css).replace("<title>Character Sheet</title>",()=>"<title>"+VER.name+" v"+VER.version+"</title>").replace("/*DATA*/",()=>"window.APP="+JSON.stringify(VER)+";window.DB="+json.replace(/<\/script/gi,"<\\/script")+";").replace("/*APP*/",()=>app);
// registry plan, phase 0: the number of entry-name checks outside build/src/reg/ may only go down
{ const A=require("./test/audit.js").check(new Set(out.filter(e=>e.b!=="Item").map(e=>e.n)),new Set(out.filter(e=>e.b==="Item").map(e=>e.n))); if(A.rose){ console.error("✕ Build stopped: "+A.count+" entry-name checks (baseline "+A.baseline+") and "+A.items+" Item-name lines (baseline "+A.itemBaseline+") and "+A.mods+" modification / style lines (baseline "+A.modBaseline+") outside build/src/reg/. Move the new behaviour into a registry record, or run node build/test/audit.js --list to find it."); process.exit(1); } console.log("name checks "+A.count+" (baseline "+A.baseline+") · Item names "+A.items+" (baseline "+A.itemBaseline+") · modification / style names "+A.mods+" (baseline "+A.modBaseline+")"); }
fs.writeFileSync(OUT,html);
// numbered backup of every version: "old versions/<name> v<version>.html" (a rebuild of the same version replaces its copy)
const OLD=path.join(ROOT,"..","old versions"); fs.mkdirSync(OLD,{recursive:true});
fs.writeFileSync(path.join(OLD,VER.name+" v"+VER.version+".html"),html);
const counts={}; out.forEach(e=>counts[e.b]=(counts[e.b]||0)+1);
console.log("entries",out.length,counts,"clothing",clothing.length,"mods",itemMods.length,"size",(html.length/1024|0)+"KB");
if(warn.length) console.log("WARN\n"+warn.join("\n"));
// the unimplemented-entries report, from the registry and the data just built
{ const r=require("./test/report.js").write(); console.log("report: "+r.D.built+" / "+r.D.total+" entries have behaviour, "+r.D.rows.length+" left");
  // the sheet's advisories for entries that aren't fully implemented: open entries (not the "no effect" ones), narrative ones, and
  // partly automated ones from the ruleset check (check-log.json: gap verdicts and the "Left:" part of a note, as in REMAINING-GAPS.md).
  // The hand-written partial table (report-notes.json) only covers entries the check log doesn't have
  const IMPL={}; r.D.rows.forEach(x=>{ if(x.blk==="NONE") return; IMPL[x.n]=x.blk==="GM"||x.blk==="ISEAL"?{s:"narrative",m:x.p||""}:{s:"open",m:x.p||""}; });
  const CL=JSON.parse(fs.readFileSync(path.join(__dirname,"test","check-log.json"),"utf8")).entries, tidy=t=>t.replace(/\bv0\.\d+\.\d+: /g,"").replace(/[\s.;,]+$/,"").trim();
  for(const [n,v] of Object.entries(CL)){ if(IMPL[n]) continue; const m=/(?:Left|Still rule text|still rule text)\s*:?\s*(.*)$/.exec(v.note||"");
    if(m&&m[1].trim()) { const w=tidy(v.note.slice(0,m.index)); IMPL[n]={s:"partial",w:w.length>400?w.slice(0,w.lastIndexOf(" ",400))+" …":w+".",m:tidy(m[1])+"."}; } else if(v.verdict==="gap") IMPL[n]={s:"partial",w:"",m:tidy(v.note)+"."}; }
  r.D.partial.forEach(([n,w,m])=>{ if(!IMPL[n]&&!CL[n]&&m&&m!=="—") IMPL[n]={s:"partial",w:w||"",m}; });
  const inj=h=>h.replace("window.APP=",()=>"window.IMPL="+JSON.stringify(IMPL).split("</script").join("<"+String.fromCharCode(92)+"/script")+";window.APP=");
  fs.writeFileSync(OUT,inj(html)); fs.writeFileSync(path.join(OLD,VER.name+" v"+VER.version+".html"),inj(html)); console.log("advisories: "+Object.keys(IMPL).length); }
