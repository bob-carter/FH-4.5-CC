// Encyclopedia.html: a personal reference built from the rulebook text and the sheet's data (user, 2026-10-28).
//   node build/encyclopedia.js      → writes Encyclopedia.html next to the sheet (run it by hand; build.js does not)
// Every entry gets a page with its meta line, the facts the data holds (modifiers, options, limits), its FULL rule text and the
// entries it relates to (requires / incompatible / mentions / boosts / same section); the sheet's own handling sits behind "Sheet
// notes". Base Mechanics chapters, each book's section texts, clothing presets, item modifications and the rulings are topic pages.
// Reads the built sheet (its DB), build/raw/*.norm.txt, src/reg/*.js, RULES-FOR-CLARIFICATION.md. Checks at the end: every entry
// has text, every link resolves, and every line of the rulebook text is on some page.
const fs=require("fs"), path=require("path");
const B=__dirname, ROOT=path.join(B,".."), RAW=path.join(B,"raw");
const V=JSON.parse(fs.readFileSync(path.join(B,"version.json"),"utf8"));
const html=fs.readFileSync(path.join(ROOT,V.name+".html"),"utf8");
const DB=(()=>{ const i0=html.indexOf("window.DB=")+10, i1=html.indexOf("</script>",i0); let r=html.slice(i0,i1).trim(); if(r.endsWith(";")) r=r.slice(0,-1); return JSON.parse(r.split("<\\/script").join("</script")); })();
const BOOK={Body:["Body Characteristics","BodyCharacteristics"],Soul:["Soul Characteristics","SoulCharacteristics"],Physical:["Physical Traits","PhysicalTraits"],Magic:["Magic Traits","MagicTraits"],
  BCTrait:["Curse & Blessing Traits","CursesandBlessings"],Blessing:["Blessings","CursesandBlessings"],Curse:["Curses","CursesandBlessings"],Item:["Items","Items"]};
const BOOK_ORDER=["Body","Soul","Physical","Magic","Item","BCTrait","Blessing","Curse"];
const FILES=["BodyCharacteristics","SoulCharacteristics","PhysicalTraits","MagicTraits","Items","CursesandBlessings"];
const FILE_TITLE={BodyCharacteristics:"Body Characteristics",SoulCharacteristics:"Soul Characteristics",PhysicalTraits:"Physical Traits",MagicTraits:"Magic Traits",Items:"Items",CursesandBlessings:"Curses & Associated Traits"};
const raw={}; const lines=f=>raw[f]||(raw[f]=fs.readFileSync(path.join(RAW,f+".norm.txt"),"utf8").replace(/\r/g,"").split("\n").map(l=>l.trim()));
const norm=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g," ").trim();
const headOf=l=>norm(l.split(/ \| |\s{2,}/)[0]);
const slug=s=>s.toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const warn=[];

// ---------- entries: ids, where their text sits in the rulebook ----------
const E=DB.entries.map(e=>Object.assign({},e));
{ const seen={}; E.forEach(e=>{ let id=slug(e.n); if(seen[id]) id+="-"+slug(e.b); seen[id]=1; e.id=id; }); }
const byName=new Map(); E.forEach(e=>{ if(!byName.has(e.n)) byName.set(e.n,e); });
// the sheet's text can have line breaks the rulebook line doesn't (build/breaks.js): one rulebook line = one or more of its lines
const flat=s=>s.replace(/^- /,""), takes=(l,xl,n)=>{ let a=""; for(let k=n;k<xl.length;k++){ a+=(k>n?" ":"")+(l.includes(a+(k>n?" ":"")+xl[k])?xl[k]:flat(xl[k])); if(a===l||a===flat(l)) return k+1-n; if(!l.startsWith(a)&&!flat(l).startsWith(a)) return 0; } return 0; };
const cursor={};
for(const e of E){ const f=BOOK[e.b][1], L=lines(f); e.file=f; let c=cursor[f]||0;
  const near=(i,k)=>{ for(let j=i;j>=Math.max(0,i-k);j--) if(L[j]&&(headOf(L[j])===norm(e.n)||norm(L[j])===norm(e.n))) return j; return -1; };
  if(e.x){ const xl=e.x.split("\n").map(s=>s.trim()).filter(Boolean), first=xl[0], last=xl[xl.length-1];
    const C=[]; L.forEach((l,i)=>{ if(l===first||takes(l,xl,0)) C.push(i); });
    let pick=C.find(i=>i>=c&&near(i,14)>=0); if(pick==null) pick=C.find(i=>near(i,14)>=0); if(pick==null) pick=C.find(i=>i>=c); if(pick==null) pick=C[0];
    if(pick==null){ warn.push("text not located: "+e.n); continue; }
    const h=near(pick,14); e.start=h>=0?h:pick;
    // the end: walk the text line by line (blank lines and separators in between); if it stops matching, the first line equal to the last
    let ok=true, q=pick; for(let n=0;n<xl.length;n++){ while(q<L.length&&(!L[q]||L[q]==="~~~~"||/^一+$/.test(L[q]))) q++; const m=q<L.length?(L[q]===xl[n]?1:takes(L[q],xl,n)):0; if(m){ q++; n+=m-1; } else { ok=false; break; } }
    let end=pick; if(ok) end=q-1; else for(let j2=pick;j2<L.length&&j2<pick+1200;j2++) if(L[j2]===last||(last.length>25&&L[j2].endsWith(last))){ end=j2; break; } e.end=end; cursor[f]=end+1; }
  else { // a table row ("Name | description | bonuses"); or no text of its own (the section text holds its rules)
    let i=L.findIndex((l,j)=>j>=c&&/ \| /.test(l)&&headOf(l)===norm(e.n)); if(i<0) i=L.findIndex(l=>/ \| /.test(l)&&headOf(l)===norm(e.n));
    if(i>=0){ e.start=e.end=i; e.row=L[i]; cursor[f]=i+1; }
    else { // its own heading (Weapon User, Shield Bearer: the sheet keeps a short description, the rulebook has the full text)
      let h=L.findIndex((l,j)=>j>=c&&norm(l)===norm(e.n)); if(h<0) h=L.findIndex(l=>norm(l)===norm(e.n)); if(h>=0){ e.start=h; e.own=1; cursor[f]=h+1; } } }
}
// an entry read from its own heading: its text runs to the next "~~~~" or the next entry, without the meta line
for(const e of E) if(e.own){ const L=lines(e.file), next=Math.min(...E.filter(o=>o.file===e.file&&o.start>e.start).map(o=>o.start),L.length); let end=e.start;
  for(let j=e.start+1;j<next;j++){ if(L[j]==="~~~~") break; end=j; } const body=L.slice(e.start+1,end+1); if(body.length&&e.meta&&norm(body[0])===norm(e.meta)) body.shift(); else if(body.length&&/^(Active|Passive) \|/.test(body[0])){ e.meta=e.meta||body[0]; body.shift(); }
  e.x=trimBlockLines(body).join("\n").replace(/\n{3,}/g,"\n\n"); e.end=end; }
function trimBlockLines(a){ a=a.slice(); while(a.length&&!a[0]) a.shift(); while(a.length&&!a[a.length-1]) a.pop(); return a; }
// table rows: the table's header row above them ("| Tier | Description | …")
for(const e of E) if(e.row){ const L=lines(e.file); for(let j=e.start-1;j>=0&&j>e.start-40;j--){ if(/^\|/.test(L[j])||/^(Size )?Tier \|/.test(L[j])){ e.rowHead=L[j]; break; } } }

// ---------- the text between entries: section texts (attached to the section's first entry), anything else flagged ----------
const GROUPS=new Set(E.flatMap(e=>[e.g,e.s]).filter(Boolean).concat(["Pure","Corrupted","Combination","Defense","Power & Control","Spell Manipulation","Mana Manipulation","Bless General","Curse General","Righteous","Tainted","Main","Secondary","Unique","Lewd Focused","Grapple Focused","Violate Focused","Fantastical","Bestial","Non-Human Attributes","Lower Body Attributes","Upper Body Attributes","Humanoid Attributes","General Attributes","Koinos Kosmos","Body","Soul","Physical","Magic"]));
const STRUCT=new Set(["Main","Secondary","Unique","Pure","Corrupted","Combination","Defense","Power & Control","Spell Manipulation","Mana Manipulation","Bless General","Curse General","Righteous","Tainted","Lewd Focused","Grapple Focused","Violate Focused","Fantastical","Bestial","Non-Human Attributes","Lower Body Attributes","Upper Body Attributes","Humanoid Attributes","General Attributes","Koinos Kosmos"]);
const contLog=[], extra=[];   // extra: entries in the rulebook that the sheet's data doesn't have
const sections=[]; const covered={}; FILES.forEach(f=>covered[f]=new Uint8Array(lines(f).length));
const mark=(f,a,b)=>{ for(let i=Math.max(0,a);i<=b&&i<covered[f].length;i++) covered[f][i]=1; };
const trimBlock=a=>{ while(a.length&&(!a[0]||a[0]==="~~~~")) a.shift(); while(a.length&&(!a[a.length-1]||a[a.length-1]==="~~~~")) a.pop(); return a; };
for(const f of FILES){ const L=lines(f), es=E.filter(e=>e.file===f&&e.start!=null).sort((a,b)=>a.start-b.start); let prevEnd=-1, prev=null;
  es.forEach((e,k)=>{ mark(f,e.start,e.end); if(e.start<=prevEnd){ prev=e; prevEnd=Math.max(prevEnd,e.end); return; }
    let raw0=L.slice(prevEnd+1,e.start); const first=raw0.findIndex(l=>l);
    // text that carries straight on from the previous entry (no "~~~~", no section heading first) is the rest of that entry:
    // the sheet's copy stops at a table or a sub-heading; the encyclopedia shows all of it
    // it stops at a "~~~~", at the next entry's section or sub-section heading (or a structural one: Main, Secondary …), or at a
    // line naming the next entry (a Goetia demon's name above its seal)
    const stop=l=>l==="~~~~"||l===e.g||l===e.s||STRUCT.has(l)||(l.length>2&&e.n.includes(l));
    if(prev&&first>=0&&!stop(raw0[first])){ let k=raw0.findIndex((l,i)=>i>first&&stop(l)); if(k<0) k=raw0.length;
      const cont=trimBlock(raw0.slice(0,k)); prev.more=(prev.more?prev.more+"\n\n":"")+cont.join("\n"); contLog.push(prev.n+" ← “"+cont[0].slice(0,40)+"” ("+cont.join("").length+" chars, up to “"+(raw0[k]||"the next entry").slice(0,30)+"”)"); mark(f,prevEnd+1,prevEnd+k); prevEnd+=k; raw0=raw0.slice(k); }
    let gap=trimBlock(raw0.slice()); if(gap.length===1&&e.n.includes(gap[0])) mark(f,prevEnd+1,e.start-1);   // a Goetia demon's name above its seal
    // whole blocks between "~~~~"s that read as an entry (a heading, then a meta line) but aren't in the sheet's data get pages of
    // their own (Eyes: The Look, Unnerving Stare); the last block, which runs into the next entry, stays its section text
    if(gap.length>1){ const lastSep=[...raw0].reverse().find(l=>l)==="~~~~"; const blocks=[[]]; gap.forEach(l=>{ if(l==="~~~~") blocks.push([]); else blocks[blocks.length-1].push(l); }); const keep=[]; let made=0;
      blocks.forEach((bk,j)=>{ const b2=trimBlock(bk.slice()), m=b2.findIndex((l,i)=>i>0&&l); const isEnt=(j<blocks.length-1||lastSep)&&e.g!=="Apparel"&&b2.length>2&&b2[0].length<70&&!/[.!?:]$/.test(b2[0])&&!byName.has(b2[0])&&m>0&&/^(Active|Passive|Neutral Action|Heroine|Villain|Enemy|Corruption Stage|Requires)\b/.test(b2[m]);
        if(!isEnt){ if(b2.length) keep.push(b2.join("\n")); return; }
        let k2=m; const meta=[]; while(k2<b2.length&&(!b2[k2]||/^(Active|Passive|Neutral Action|Heroine|Villain|Enemy|Corruption Stage|Requires)\b/.test(b2[k2]))){ if(b2[k2]) meta.push(b2[k2]); k2++; }
        const u={id:"u-"+slug(b2[0]),n:b2[0],b:e.b,g:e.g,s:e.s,meta:meta.join(" | "),x:trimBlock(b2.slice(k2)).join("\n"),unlisted:1,file:f,before:e.id}; extra.push(u); made++; });
      gap=keep.join("\n~~~~\n").split("\n"); if(made) mark(f,prevEnd+1,e.start-1); }
    if(gap.join("").replace(/~/g,"").trim()&&!(gap.length===1&&e.n.includes(gap[0]))){
      // the book's own opening (its contents list …) is a page of its own; the entry's section text starts at its section heading
      if(!prev){ const i=gap.lastIndexOf(e.g); if(i>0){ sections.push({id:"intro-"+slug(FILE_TITLE[f]),file:f,title:FILE_TITLE[f]+": introduction",text:trimBlock(gap.slice(0,i)).join("\n")}); gap=gap.slice(i); } }
      const id="sec-"+slug(FILE_TITLE[f]+" "+e.g+(e.s?" "+e.s:"")+" "+e.n);
      sections.push({id,file:f,title:e.g+(e.s&&e.s!==e.g?" · "+e.s:""),text:gap.join("\n"),before:e.id,a:prevEnd+1,b:e.start-1}); mark(f,prevEnd+1,e.start-1); e.secBefore=id; }
    prev=e; prevEnd=Math.max(prevEnd,e.end); });
  const tail=trimBlock(L.slice(prevEnd+1)); if(tail.join("").trim()){ const id="tail-"+slug(FILE_TITLE[f]); sections.push({id,file:f,title:FILE_TITLE[f]+": after the last entry",text:tail.join("\n"),a:prevEnd+1,b:L.length-1}); mark(f,prevEnd+1,L.length-1); } }
// each entry's section texts: the ones before the first entry of its group (and sub-group) in the file
const secOf=new Map(sections.map(s=>[s.id,s]));
const groupKey=e=>e.b+"|"+e.g+"|"+e.s;
{ const firstOf={}; E.filter(e=>e.start!=null).sort((a,b)=>a.file===b.file?a.start-b.start:FILES.indexOf(a.file)-FILES.indexOf(b.file)).forEach(e=>{ const k=groupKey(e); (firstOf[k]=firstOf[k]||[]).push(e); });
  for(const e of E){ const L=firstOf[groupKey(e)]||[]; e.secs=[]; for(const x of L){ if(x.secBefore&&!e.secs.includes(x.secBefore)) e.secs.push(x.secBefore); if(x===e) break; }
    if(e.secs.length>2) e.secs=e.secs.slice(0,1).concat(e.secs.slice(-1));
    e.secs=e.secs.filter(id=>{ const t=secOf.get(id); return t&&t.text.split("\n").some(l=>l&&l!=="~~~~"&&!GROUPS.has(l)&&!STRUCT.has(l)&&!/^- /.test(l)); }); } }   // a section text that is only headings adds nothing on an entry's page
{ const by=new Map(E.map(e=>[e.id,e])); const seen=new Set(E.map(e=>e.id)); extra.forEach(u=>{ if(seen.has(u.id)) u.id+="-"+slug(u.g); seen.add(u.id); u.secs=(by.get(u.before)||{}).secs||[]; E.push(u); if(!byName.has(u.n)) byName.set(u.n,u); }); }

// ---------- relations ----------
// names not linked or counted as mentions: rule terms that are also entry names ("Sensitivity Roll", "Determined by", a Command or Task …)
const SKIP=new Set(["Attack","Grapple","Lewd","Curse","Violate","Evasion","Escape","Struggle","Resistance","Barrier","Shield","Block","Main","Secondary","Unique","Tape","Rope","Healthy","Sensitivity","Determined","Special","Triggered","Task","Command","Full"]);
const names=[...byName.keys()].filter(n=>n.length>=4&&!SKIP.has(n)).sort((a,b)=>b.length-a.length);
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const NRE=new RegExp("(?<![A-Za-z])("+names.map(esc).join("|")+")(?![A-Za-z])","g");
const textOf=e=>[e.x||"",e.more||"",e.row||""].join("\n");
for(const e of E){ e.mentions=[...new Set([...textOf(e).matchAll(NRE)].map(m=>m[1]).filter(n=>n!==e.n))].map(n=>byName.get(n).id); }
const idOf=n=>{ const e=byName.get(n.trim()); return e?e.id:null; };
const list=s=>(s||"").split(/[|,]/).map(x=>x.trim()).filter(Boolean);
for(const e of E){ e.reqIds=list(e.req).map(n=>idOf(n)||"?"+n); e.incIds=list(e.inc).map(n=>idOf(n)||"?"+n);
  // without req in the data, the entries named in the meta line's "Requires …" (Sonic Boom: Requires Polemokinesis)
  if(!e.reqIds.length){ const m=(e.meta||"").match(/Requires ([^|]+)/); if(m) e.reqIds=[...new Set([...m[1].matchAll(NRE)].map(x=>byName.get(x[1]).id).filter(i=>i!==e.id))]; } }
const byId=new Map(E.map(e=>[e.id,e]));
for(const e of E){ e.mentionedBy=[]; e.requiredBy=[]; e.incBy=[]; }
for(const e of E){ e.mentions.forEach(i=>byId.get(i).mentionedBy.push(e.id)); e.reqIds.forEach(i=>byId.has(i)&&byId.get(i).requiredBy.push(e.id)); e.incIds.forEach(i=>{ const o=byId.get(i); if(o&&!o.incIds.includes(e.id)) o.incBy.push(e.id); }); }

// ---------- the sheet: records (slots, entries their code names), boost texts, the report, rulings ----------
const recs={}; const RD=path.join(B,"src","reg");
for(const f of fs.readdirSync(RD)){ const s=fs.readFileSync(path.join(RD,f),"utf8"), L=s.split("\n");
  for(let i=0;i<L.length;i++){ const m=L[i].match(/^REG\("([^"]+)",\s*\{(.*)$/); if(!m) continue; let body, slots;
    if(/\}\);$/.test(m[2])){ body=L[i]; slots=[...m[2].replace(/\}\);$/,"").matchAll(/(?:^|,)\s*(\w+)\s*[:(]/g)].map(x=>x[1]); }
    else { const Bk=[L[i]]; while(i+1<L.length&&L[i]!=="});"){ i++; Bk.push(L[i]); } body=Bk.join("\n"); slots=[...Bk.slice(1,-1).join("\n").matchAll(/^  (\w+)\s*[:(]/gm)].map(x=>x[1]); }
    recs[m[1]]={file:f,body,slots:slots.filter(x=>x!=="order"&&x!=="orders")}; } }
const boosts={};   // trait name → [{by, text}]
for(const [n,r] of Object.entries(recs)){ const tm=r.body.match(/traits:\s*\{/); if(!tm) continue; const i=tm.index, o=i+tm[0].length-1; let d=0, j=o; for(;j<r.body.length;j++){ const ch=r.body[j]; if(ch==="{") d++; else if(ch==="}"){ d--; if(!d) break; } }
  const blk=r.body.slice(o+1,j); for(const m of blk.matchAll(/"([^"]+)"\s*:\s*(?:"((?:[^"\\]|\\.)*)"|\{\s*t\s*:\s*"((?:[^"\\]|\\.)*)")/g)){ (boosts[m[1]]=boosts[m[1]]||[]).push({by:n,text:JSON.parse('"'+(m[2]??m[3])+'"')}); } }
for(const e of E){ const r=recs[e.n]; e.codeNames=r?[...new Set([...r.body.matchAll(/"([^"]*)"/g)].map(m=>m[1]).filter(n=>n.length>=4&&n!==e.n&&byName.has(n)))].map(idOf):[]; }
for(const e of E){ e.codeBy=E.filter(o=>o.codeNames.includes(e.id)).map(o=>o.id); }
let report=null; try{ report=require(path.join(B,"test","report.js")).build().D; }catch(err){ warn.push("report.js: "+err.message); }
const notDone=new Map(((report&&report.rows)||[]).map(r=>[r.n,r]));
const FX=["m","t","t2","fl","v","f","c","cp","parts","holes","k","kAll","enemy","dw","multi","gate"];
const rulings=[]; { const T=fs.readFileSync(path.join(ROOT,"RULES-FOR-CLARIFICATION.md"),"utf8").replace(/\r/g,"").split("\n"); let sec="";
  for(const l of T){ if(/^## /.test(l)){ sec=/settled/i.test(l)?"Settled":"Open"; continue; } if(!/^\| /.test(l)||/^\|\s*Entry\s*\|/.test(l)||/^\|[-| ]+\|$/.test(l)) continue;
    const cells=l.slice(1,-1).split(/ \| /).map(s=>s.trim()); rulings.push({sec,cells,ids:[...new Set([...cells[0].matchAll(NRE)].map(m=>byName.get(m[1]).id).concat(byName.has(cells[0])?[idOf(cells[0])]:[]))]}); } }
for(const e of E){ e.rul=rulings.map((r,i)=>r.ids.includes(e.id)?i:-1).filter(i=>i>=0); }

// ---------- At a glance: the data's facts in words ----------
const KN={TPM:"Magic Trait Points",TPP:"Physical Trait Points",TP:"Trait Points",RES:"Resistance",ESC:"Escape",STR:"Struggle",GRA:"Grapple",ATT:"Attack",EVA:"Evasion",CUR:"Curse",LEW:"Lewd",VIO:"Violate",
  BAR:"Barrier",CHA:"Chastity Barrier",SHD:"Shield",OFF:"Offensive Rolls",REACT:"Reactionary Rolls",BPD:"Base Physical Damage",EPD:"Extra Physical Damage",PD:"Physical Damage",SD:"Spell Damage",
  MM:"Max Mana",MR:"Mana Recovery",HP:"HP",HPbase:"Base HP",MMbase:"Base Mana",AP:"Action Points",SEN:"Sensitivity",PP:"Pleasure Points",SP:"Style Points",WC:"Weight Capacity",CORR:"Corruption",
  IMPR:"Impregnation",DNEG:"Damage Negation",ACCMM:"Mana (accessories)",HAIRMM:"Max Mana (hair)",HAIRMR:"Mana Recovery (hair)"};
const ZN={O:"Oral",B:"Breasts",N:"Nipples",P:"Pussy",A:"Ass",CK:"Cock",CT:"Clit",NE:"Non-Erotic",H:"Hair",TAIL:"Tail",TONGUE:"Tongue",TENT:"Tentacle",SNAKE:"Snake Body",ARM:"Arm",CUR:"vs Curse",IMP:"vs Impregnation",ENTH:"vs Enthrallment",VIO:"vs Violate"};
function fmtMods(m){ return Object.entries(m||{}).map(([k,v])=>{ const op=/\*$/.test(k)?"×":/\/$/.test(k)?"÷":""; let b=k.replace(/[*\/]$/,""), at=""; if(b.includes("@")){ [b,at]=b.split("@"); }
  let zone=""; const z=b.match(/^(SEN|PP)_(\w+)$/); if(z){ b=z[1]; zone=ZN[z[2]]||z[2]; } const nm=(KN[b]||b)+(zone?" ("+zone+")":"")+(at?" ("+(ZN[at]||at)+")":"");
  return op?nm+" "+op+v:(typeof v==="number"?(v>0?"+":"")+v+" "+nm:nm+": "+v); }).join(", "); }
function glance(e){ const G=[]; const mods=fmtMods(e.m); if(mods) G.push(["Modifiers",mods]);
  if(e.f) G.push(["Scales with the count",Object.entries(e.f).map(([k,v])=>(KN[k.replace(/@.*/,"")]||k)+" = "+String(v).replace(/V/g,"count")).join(", ")]);
  if(e.v) G.push(["Count",e.v[0]+" ("+e.v[1]+"–"+e.v[2]+")"]);
  if(e.t) G.push(["Options",e.t.map(t=>t[0]+(fmtMods(t[1])?" — "+fmtMods(t[1]):""))]);
  if(e.t2) G.push(["Second choice",e.t2.map(t=>t[0]+(fmtMods(t[1])?" — "+fmtMods(t[1]):""))]);
  if(e.k) G.push(["Choices",e.k.map(t=>t[0]+(fmtMods(t[1])?" — "+fmtMods(t[1]):""))]);
  if(e.c) G.push(["Situational",e.c.map(t=>t[0]+(fmtMods(t[1])?" — "+fmtMods(t[1]):""))]);
  return G; }
// ---------- tags: what the sheet marks an entry with (data flags, its record's rules, special-roll and item properties) ----------
function objAt(s,i){ let d=0,j=i; for(;j<s.length;j++){ const c=s[j]; if(c==="{"||c==="["||c==="(") d++; else if(c==="}"||c==="]"||c===")"){ d--; if(!d) break; } } return s.slice(i+1,j); }
// the first-level keys of an object literal's body, each with the start of its value
function topKeys(s){ const out=[]; let d=0; for(let i=0;i<s.length;i++){ const c=s[i]; if(c==='"'||c==="'"||c==="`"){ const q=c; i++; while(i<s.length&&s[i]!==q){ if(s[i]==="\\") i++; i++; } continue; }
  if("{[(".includes(c)){ d++; continue; } if("}])".includes(c)){ d--; continue; }
  if(d===0&&/[A-Za-z_$]/.test(c)&&(i===0||/[,{\s]/.test(s[i-1]))){ const m=s.slice(i,i+200).match(/^([A-Za-z_$][\w$]*)\s*:\s*/); if(m){ const v=s.slice(i+m[0].length); let val=v[0]==="["?"["+objAt(v,0)+"]":v.match(/^[^,}]*/)[0]; out.push([m[1],val.trim()]); i+=m[1].length; } } } return out; }
const RN={ATT:"Attack",GRA:"Grapple",LEW:"Lewd",CUR:"Curse",VIO:"Violate",EVA:"Evasion",ESC:"Escape",STR:"Struggle",RES:"Resistance",BAR:"Barrier",SHD:"Shield"};
const human=k=>k.replace(/([a-z])([A-Z0-9])/g,"$1 $2").replace(/^./,c=>c.toUpperCase()).toLowerCase().replace(/^./,c=>c.toUpperCase());
const strs=v=>[...String(v).matchAll(/"([^"]+)"/g)].map(m=>m[1]);
// the tags people ask about, in words; the rest are shown by their name in the sheet (Armor Piercing: armorPiercing …)
const TAGW={"rules.armorPiercing":"Armor Piercing Blow: bypasses armor and Damage Negation (top 20%: double damage)","special.unavoid":"Undodgeable: bypasses Mana Barrier, Shields, Block and Parry",
  "special.noAP":"Costs no AP","special.noDmg":"Deals no damage","special.halfDmg":"Half damage","special.noMods":"No roll modifiers","special.anyRange":"Any range","special.trap":"A trap","special.spell":"Counts as a Spell",
  "special.replace":"Replaces the normal roll of its type","special.zoneSel":"Picks the erotic zone","special.noPartPen":"No body-part penalty","item.weapon":"Weapon","item.shield":"Shield","item.tape":"Sticks a piece on (Tape)","item.twoArms":"Held in two Arms",
  "item.empProof":"Unaffected by EMP","worn.noOral":"Wearer can't use the mouth","worn.noSight":"Wearer can't see","worn.noSolid":"Wearer can't eat solid food","worn.noConsumables":"Wearer can't use consumables"};
// lists in the shared code that name entries (a rule the shared code applies to each of them), in words where the list's use is clear
const LISTW={DTF_PIERCE:"Still hits a perfect dodge (Dodge Them Fools) on a 1",ENDURE_SRC:"Can Endure while Bound or Penetrated",DEFEND_SRC:"Can Defend while Bound or Penetrated",LANDED_TRAITS:"Fires when its roll lands",
  ITEM_SPELLS:"Item Spell",VIRGIN:"Virgin trait (lost on penetration)",HEIGHTS:"Height (size)",PAY_SRC:"Another way to pay a Spell's cost",UNHOLY:"Unholy",IMB_ELEM:"Imbue element",ELEMENTS:"Imbue element",FORM_SHARED:"Shared transformation form",
  CY_LEGACY:"Cybernetics option",CY_GROUPS:"Cybernetics option",ADV_ORDER:"Has an Advanced panel",BOND_KINDS:"Forms a bond",VIRUS:"Virus host",TRK_DEF:"Tracks a counter",WHISPER:"Works when whispered"};
const shared={lists:{},files:{}}; { const SD=path.join(B,"src"); for(const f of fs.readdirSync(SD).filter(f=>f.endsWith(".js")&&f!=="examples.js")){ const s=fs.readFileSync(path.join(SD,f),"utf8");
  // the list's text up to the first ";" or 3000 characters not counting whitespace (so the formatting doesn't change what is read)
  const upTo=(s,i)=>{ let j=i, n=0; while(j<s.length&&s[j]!==";"&&n<3001){ if(!/\s/.test(s[j])) n++; j++; } return s.slice(i,j); };
  for(const m of [...s.matchAll(/(?:const|let)\s+([A-Z_][A-Z0-9_]*)\s*=\s*(?=[\[{])/g)].map(m=>[m[0],m[1],upTo(s,m.index+m[0].length)])) for(const x of m[2].matchAll(/"([^"]+)"/g)) if(byName.has(x[1])) (shared.lists[x[1]]=shared.lists[x[1]]||new Set()).add(m[1]);
  for(const x of s.matchAll(/"([^"]*)"/g)) if(byName.has(x[1])) (shared.files[x[1]]=shared.files[x[1]]||new Set()).add(f); } }
// the hit's properties the sheet uses for bypasses: set by an entry's record, or on a shared-code line that names the entry
const HITW={noBar:"Bypasses Mana Barrier",apb:"Bypasses armor and Damage Negation",ignoreDN:"Ignores Damage Negation",dnPierce:"Ignores some Damage Negation",unavoid:"Undodgeable",undodge:"Undodgeable",
  pierce:"Pierces defenses: no Mana Barrier, Shields, Block or Parry",unavoidNext:"Makes the next attack undodgeable",noSP:"Bypasses SP"};
const HITRE=new RegExp("\\b(?:[pP]|P0|info|ST\\.cur)\\.("+Object.keys(HITW).join("|")+")\\s*=|\\b("+Object.keys(HITW).join("|")+")\\s*:\\s*(?:1|true|!)|\\b(pierce)\\s*=\\s*\\[","g");   // the last: the list of what makes a roll pierce (actions.js: Lock On …)
const hitTags={}; { const add=(n,k)=>{ (hitTags[n]=hitTags[n]||new Set()).add(k); };
  for(const [n,r] of Object.entries(recs)) for(const m of r.body.matchAll(HITRE)) add(n,m[1]||m[2]||m[3]);
  const SD=path.join(B,"src"); for(const f of fs.readdirSync(SD).filter(f=>f.endsWith(".js")&&f!=="examples.js")) for(const line of fs.readFileSync(path.join(SD,f),"utf8").split("\n")){ const ks=[...line.matchAll(HITRE)].map(m=>m[1]||m[2]||m[3]); if(!ks.length) continue;
    for(const x of line.matchAll(/"([^"]*)"/g)) if(byName.has(x[1])) ks.forEach(k=>add(x[1],k)); } }
function tagsOf(e){ const T=[], r=recs[e.n];
  [...(hitTags[e.n]||[])].forEach(k=>T.push([HITW[k],"hit property "+k]));
  [...(shared.lists[e.n]||[])].forEach(k=>T.push([LISTW[k]||"In the shared list "+k,"shared list "+k]));
  Object.keys(e.fl||{}).forEach(k=>T.push([human(k),"data flag "+k]));
  if(r) for(const slot of ["rules","boostRules","special","item","worn"]){ const re=new RegExp("\\b"+slot+"\\s*:\\s*\\{","g"); let m; while((m=re.exec(r.body))){ topKeys(objAt(r.body,m.index+m[0].length-1)).forEach(([k,v])=>{ const q=slot+"."+k;
      if(["ok","ui","use","land","after","info","gate","label","note","cost","dmg","defDice","once","part","zone","aoe","boostAoe","fixedPen","mode","found","blockDie","blockTake","noAim"].includes(k)&&slot!=="rules"&&slot!=="boostRules"){
        if(k==="once") T.push(["Once per "+strs(v).join("/"),q]); else if(k==="aoe"||k==="boostAoe") T.push(["Area: "+(strs(v)[0]||v),q]); else if(k==="part"||k==="zone") T.push(["Targets "+(strs(v)[0]||v),q]); else if(k==="fixedPen") T.push(["Fixed penalty "+v,q]); return; }
      if(k==="def"){ const L=strs(v); T.push([L.length?"Defended with "+L.map(x=>RN[x]||x).join(" / "):"No defending roll",q]); return; }
      if(k==="roll"){ const L=strs(v); T.push(["Rolls "+L.map(x=>RN[x]||x).join(" / "),q]); return; }
      if(k==="rolls"){ T.push(["Rolls "+strs(v).map(x=>RN[x]||x).join(" / "),q]); return; }
      if(k==="bypass"){ T.push(["Also bypasses "+strs(v).join(", "),q]); return; }
      T.push([TAGW[q]||(slot==="boostRules"?"Boost: ":"")+human(k),q]); }); } }
  // one tag per meaning: drop repeats and a short form when a longer one says it ("Undodgeable" beside "Undodgeable: bypasses …")
  return T.filter((t,i)=>T.findIndex(u=>u[0]===t[0])===i&&!T.some(u=>u!==t&&u[0].startsWith(t[0]+":"))); }
function immuneOf(e){ const r=recs[e.n]; if(!r) return []; const m=r.body.match(/\bimmune\s*:\s*\[/); return m?[...new Set(strs(objAt(r.body,m.index+m[0].length-1)).map(n=>idOf(n)||"?"+n))]:[]; }
function sheetNotes(e){ if(e.unlisted) return [["In the sheet","Not in the sheet's data: there is no option to pick it"]]; const N=[]; const r=recs[e.n], data=FX.filter(k=>e[k]!==undefined), nd=notDone.get(e.n);
  N.push(["How the sheet handles it",nd?"By hand: "+(nd.p||"no effects in the data and no record")+(nd.kind?" ("+nd.kind+")":""):[data.length?"data ("+data.join(", ")+")":"",r&&r.slots.length?"its record ("+r.slots.join(", ")+")":"",!data.length&&!(r&&r.slots.length)&&e.codeBy.length?"other entries' records":""].filter(Boolean).join(" · ")||"listed only"]);
  if(e.note) N.push(["Sheet note",e.note]); if(e.d&&(e.x||e.row)) N.push(["Sheet description",e.d]); if(e.more) N.push(["Sheet's copy of the text","Stops earlier, at a table or sub-heading: the rest is only here"]); if(e.max) N.push(["Sheet limit in its section",String(e.max)]);
  if(r) N.push(["Record file","src/reg/"+r.file]); if(shared.files[e.n]) N.push(["Also named in shared code",[...shared.files[e.n]].map(f=>"src/"+f).join(", ")]);
  return N; }

// ---------- Base Mechanics chapters: chosen by hand (the doc's own contents list names chapters the text heads differently) ----------
// [page title, the heading line it starts at, the line number to search from, its sub-headings (shown as h3 with links)]
const BM=[["Game Premise","Game Premise",20,["Game Setting"]],
  ["Stats & Rolls","Fundamental Mechanics",50,["Important Terminology","Main Stats","Item Stats","Roll Types","Key Terms","Default Stats","Heroine Dice Size","Villain Dice Size","Distinguished Dice Size","Corruption Meter (CM)","Enemy Categories","Enemy Default Stats","Enemy Dice Size"]],
  ["Turns, Actions & Body Parts","Turns & Game Flow",440,["Action Order","Roll Modifiers","Defeat Condition & Aftermath","Action Points (AP)","Body Part Actions","Metaphysical Actions","Body Part Interaction","Condensing AP For Roleplay","Style Points (SP) & Clothing Durability (CD)","Covered & Exposed"]],
  ["HP, Mana, Spells & Items","Health Points (HP)",740,["Changing Body Parts","Default HP","Mana, Spells, Physical, & Items","Mana","Spell Types","Spell Tiers","Physical","Items & Weight Capacity (WC)","Damage Modifiers"]],
  ["Resting, Experience & Sacrifice","Resting & Recovery",1100,["One-Off Threat","Hostile Surroundings","Enemy Territory","Experience Points & Level Up","Sacrifice Exchange"]],
  ["Sensitivity, Pleasure & Mana Drain","Sensitivity, Pleasure, & Mana Drain",1240,["Pleasure Mechanics","Sensitivity Dice Size","Body Part Pleasure Table","Sensitivity Roll Sexual Damage","Pleasure Progression","The 6 Stages of Penetration","Oral Pleasure","Pleasure Reduction","Sensitivity Chart","Ejaculation","Willing Ejaculation","Surrender (Natural 100)","Action Negation","Sensitivity Roll Exceptions","Lactation"]],
  ["Impregnation & Birthing","Impregnation",1600,["Birthing"]],
  ["Grappling & Penetration","Bound Limbs",1730,["Freeing A Bound Limb","Options Before Being Bound","Options After Being Bound","Bound Limb Consequences","Humanoid Body Parts","Non-Human Body Parts","Special Note For Airborne Characters","Stages of Penetration & Struggling","General Stages of Penetration","Defense While Bound Or Penetrated"]],
  ["Status Effects","Status Effects",2100,["Elemental Status Effects","Physical Status Effects","Special Status Effects"]],
  ["Positions & Group Dynamics","Relative Character Position",2350,["Any Position to Near","Position Changing & Group Dynamics"]],
  ["Enemy Hordes","Enemy Horde Management",2570,["Unit Size","General Stats","Group Dynamics","Items","Enemy Hoard Targeting Mechanics","Enemy Category & Offensive Dice Size","Offensive Roll Differences","Damage","Recovery","Status Effects","Non-Damaging Effects","Downsizing"]],
  ["Terrain","Terrain",3030,["Traits","Characteristics","Water","Land","Vegetation","Artificial"]],
  ["Dice Size Percentage Chance","Dice Size Percentage Chance",3360,["Within the Top Percentage","Within the Bottom Percentage"]],
  ["General Character Sheet (Manual Version)","General Character Sheet (Manual Version)",3480,[]],
  ["Enemy Build Guide","Enemy Build Guide (Very Outdated)",3730,[]]];
const topics=[]; { const L=lines("BaseMechanics"); const at=[];
  for(const [t,hd,from,subs] of BM){ const i=L.findIndex((l,k)=>k>=from-1&&l===hd); if(i<0){ warn.push("Base Mechanics heading not found: "+hd); continue; } at.push([t,i,subs]); }
  at.sort((x,y)=>x[1]-y[1]);
  if(at.length) topics.push({id:"bm-contents",title:"Change log and contents",group:"Base Mechanics",text:trimBlock(L.slice(0,at[0][1])).join("\n"),subs:[]});
  at.forEach(([t,i,subs],k)=>{ const end=k+1<at.length?at[k+1][1]:L.length; topics.push({id:"bm-"+slug(t),title:t,group:"Base Mechanics",text:trimBlock(L.slice(i,end)).join("\n"),subs:[...new Set(subs)]}); }); }
sections.forEach(s=>topics.push({id:s.id,title:s.title,group:FILE_TITLE[s.file],text:s.text,subs:[],before:s.before}));
topics.push({id:"clothing",title:"Clothing presets",group:"Items (sheet data)",links:[["Apparel entries",E.filter(e=>e.b==="Item"&&e.g==="Apparel").map(e=>e.id)]],table:{head:["Name","Layer","Group","Weight","Parts (CD)","Description"],rows:DB.clothing.map(c=>[c.n,c.layer,c.group||"",c.w||"",Object.entries(c.parts||{}).map(([p,v])=>p+" "+v).join(", "),c.d||""])}});
topics.push({id:"item-mods",title:"Item modifications",group:"Items (sheet data)",mods:DB.itemMods.map(m=>({n:m.n,cost:m.cost,t:m.t||""}))});
topics.push({id:"rulings",title:"Rulings and open questions",group:"Sheet notes",rulings:true});

// ---------- checks ----------
const noText=E.filter(e=>!e.x&&!e.row&&!(e.secs||[]).length);
const uncovered={}; FILES.forEach(f=>{ const L=lines(f), c=covered[f]; let n=0; const ex=[]; L.forEach((l,i)=>{ if(l&&l!=="~~~~"&&!c[i]){ n++; if(ex.length<5) ex.push(i+1+": "+l.slice(0,70)); } }); if(n) uncovered[f]={n,ex}; });
const ids=new Set(E.map(e=>e.id).concat(topics.map(t=>t.id))); const bad=[];
E.forEach(e=>[...e.mentions,...e.reqIds,...e.incIds,...e.secs,...e.codeNames].forEach(i=>{ if(!i.startsWith("?")&&!ids.has(i)) bad.push(e.n+" → "+i); }));
const unknownReq=E.flatMap(e=>[...e.reqIds,...e.incIds].filter(i=>i.startsWith("?")).map(i=>e.n+": "+i.slice(1)));

// ---------- page ----------
const pack={skip:[...SKIP],v:V.version,built:new Date().toISOString().slice(0,10),books:BOOK_ORDER.map(b=>[b,BOOK[b][0]]),
  entries:E.map(e=>({id:e.id,n:e.n,u:e.unlisted?1:0,b:e.b,g:e.g,s:e.s,meta:e.meta||"",x:(e.x||"")+(e.more?"\n\n"+e.more:""),row:e.row||"",rowHead:e.rowHead||"",glance:glance(e),notes:sheetNotes(e),tags:e.unlisted?[]:tagsOf(e),imm:e.unlisted?[]:immuneOf(e),secs:e.secs,
    rel:{req:e.reqIds,reqBy:e.requiredBy,inc:[...new Set(e.incIds.concat(e.incBy))],men:e.mentions,menBy:e.mentionedBy,code:e.codeNames,codeBy:e.codeBy,boost:(boosts[e.n]||[]).map(x=>[idOf(x.by)||x.by,x.text]),boosts:Object.entries(boosts).flatMap(([t,L])=>L.filter(x=>x.by===e.n).map(x=>[idOf(t)||"?"+t,x.text]))},rul:e.rul})),
  topics,rulings};
const tpl=fs.readFileSync(path.join(B,"encyclopedia-template.html"),"utf8");
const out=tpl.replace("{{TITLE}}",()=>"Fallen Heroine 4.5 Encyclopedia").replace("{{DATA}}",()=>JSON.stringify(pack).split("</").join("<\\/"));
fs.writeFileSync(path.join(ROOT,"Encyclopedia.html"),out);
console.log("Encyclopedia.html: "+E.length+" entries, "+topics.length+" topic pages, "+(out.length/1024|0)+" KB (sheet v"+V.version+")");
console.log("check: entries without any rule text: "+noText.length+(noText.length?" ("+noText.map(e=>e.n).join(", ")+")":""));
console.log("check: links that don't resolve: "+bad.length+(bad.length?" ("+bad.slice(0,10).join("; ")+")":""));
console.log("check: rulebook lines on no page: "+(Object.keys(uncovered).length?Object.entries(uncovered).map(([f,u])=>f+" "+u.n+" ["+u.ex.join(" | ")+"]").join("; "):"none"));
if(unknownReq.length) console.log("note: requires / incompatible names that aren't entries: "+unknownReq.length+" ("+unknownReq.slice(0,8).join("; ")+")");
if(extra.length) console.log("rulebook entries not in the sheet's data (own pages): "+extra.length+" ("+extra.map(u=>u.n+" ["+u.g+"]").join("; ")+")");
if(contLog.length) console.log("text that continues an entry past where the sheet's copy stops: "+contLog.length+"\n  "+contLog.join("\n  "));
if(warn.length) console.log("warnings: "+warn.join("; "));
