// Table-row checker: reads the rulebook's table rows (claims marked "built" that are "a | b | c" rows) into expectations and
// compares them with the sheet's data (rowcheck-core.js). A row the parser reads completely becomes an expectation; any row
// with words it can't account for is left alone ("unread": it stays "built" for checking by hand).
// Rows that match are asserted by the rules check "data.rows" (rules.js, on every full check), which quotes each of them in
// rule-sources.json, so the ledger counts them "checked". Mismatches are leads: read each, then fix the parser or the sheet,
// or mark the claim gap.
//   node build/test/rows.js            → read the rows, compare on the built page's data, write rows-expect.json, print a summary
//   node build/test/rows.js --list r   → the rows with result r (match, mismatch, absent, unread), with why
//   node build/test/rows.js --apply    → take the page's results (build/test/last-rows.json), write the "data.rows" quotes into
//                                        rule-sources.json (matches), mark mismatches gap in claims.json, store the results in
//                                        rows-expect.json (the rules check asserts the rows marked "match")
// The page run (meta lines and Unit Sizes need the sheet's own functions): in the runner's console,
//   const src=await (await fetch("/build/test/rowcheck-core.js",{cache:"no-store"})).text(), W={}; new Function("window","module",src)(W);
//   const X=await (await fetch("/build/test/rows-expect.json",{cache:"no-store"})).json(), B=await load("#appB",current());
//   const r=await B.rules(`async(h)=>{ … X.forEach(e=>{ TABS.length=0; ENC={groups:[],rel:{}}; out[e.key]={r:ROWCMP(e.x,DB,app).r, …} }) … }`);
//   with app = {abilCost,abilOnce,ABIL,traitSpell,UNITS,REGS,h,E,WEIGHTS,ENEMY,TAL_T,TAL_UP,TAL_BASE,PK_TIERS,pkCost,compute,luckApply} (as rules.js data.rows)
// Kinds read in the page only: units, tier (a Spell tier table against the record's spellFx at that tier) and probe (fixed tables:
// Unit Size multipliers, Horde Offensive dice, weights, Talisman Limit, Spell Tier costs, EP, Mana / Pleasure Powered dice; PROBE in rowcheck-core.js).
//   await save("last-rows.json",r)
// (the 2026-10-29 run is in CHANGES-SINCE-CHECK.md). Re-run all three after a rulebook import or a data change, then build.
const fs=require("fs"), path=require("path");
const C=require("./claims.js"), RS=require("./rule-sources.js"), {pinner}=require("./pin.js"), ROWCMP=require("./rowcheck-core.js");
const T=__dirname, RAW=path.join(T,"..","raw"), ROOT=path.join(T,"..","..");
const OWN=JSON.parse(fs.readFileSync(path.join(T,"last-owners.json"),"utf8"));
const LINES={}; const linesOf=b=>LINES[b]??=fs.readFileSync(path.join(RAW,RS.BOOKS[b]+".norm.txt"),"utf8").split(/\r?\n/).map(s=>s.trim());
const flat=RS.flat, low=s=>flat(s).toLowerCase();
// entries whose rule text lists upgrades to other entries (boost tables)
const UPGRADERS=["Dedicated Warrior","Holy","Demonic","Refined Gold"];
function loadDB(){ const V=JSON.parse(fs.readFileSync(path.join(T,"..","version.json"),"utf8")); const html=fs.readFileSync(path.join(ROOT,V.name+".html"),"utf8");
  const i0=html.indexOf("window.DB=")+10, i1=html.indexOf("</script>",i0); let raw=html.slice(i0,i1).trim(); if(raw.endsWith(";")) raw=raw.slice(0,-1); return JSON.parse(raw.split("<\\/script").join("</script")); }
function owner(c){ const f=RS.BOOKS[c.book]; let best=null; for(const o of OWN) if(o.f===f&&c.line>=o.a&&c.line<=o.b&&(!best||o.b-o.a<best.b-best.a)) best=o; return best; }
// ---- stat phrases → modifier keys
const BASE={attack:"ATT",grapple:"GRA",lewd:"LEW",curse:"CUR",violate:"VIO",evasion:"EVA",escape:"ESC",struggle:"STR",resistance:"RES",
  mr:"MR","mana recovery":"MR",mm:"MM","max mana meter":"MM","max mana":"MM","max total mm":"MM","mana meter":"MM",hp:"HP","max hp":"HP","max total hp":"HP",
  sp:"SP",ap:"AP",tp:"TP",bpd:"BPD","base physical damage":"BPD",epd:"EPD","extra physical damage":"EPD",sd:"SD","spell damage":"SD",wc:"WC","weight capacity":"WC",
  barrier:"BAR",corruption:"CORR","all offensive":"OFF",offensive:"OFF","all sensitivity":"SEN",sensitivity:"SEN","curse resistance":"RES@CUR","resistance against curse":"RES@CUR"};
const ROLLZ={nipple:"N",nipples:"N",oral:"O",pussy:"P",ass:"A",cock:"CK",tentacle:"TENT",tentacles:"TENT",breast:"B",breasts:"B",hair:"H",tail:"TAIL",arm:"ARM",arms:"ARM"};
const SENZ={oral:"O",lips:"O",breast:"B",breasts:"B",nipple:"N",nipples:"N",pussy:"P",clit:"CT",ass:"A",cock:"CK","non erotic":"NE","non-erotic":"NE"};
const ROLLK=new Set(["ATT","GRA","LEW","CUR","VIO","EVA","ESC","STR","RES","OFF"]);
function statOf(p){ let s=low(p).replace(/^(to|permanent|all) /,m=>m==="all "?"all ":"").replace(/\b(rolls?|modifier|bonus|penalty|loss|gain)\b/g,"").replace(/\s+/g," ").trim(); let zone=null;
  const only=s.match(/^(.*?) ?\((\w+) only\)$/)||s.match(/^(.*?) for (\w+)$/); if(only){ s=only[1].trim(); zone=ROLLZ[only[2]]; if(!zone) return null; }
  s=s.replace(/^to /,"");
  if(BASE[s]) return zone?(ROLLK.has(BASE[s])?BASE[s]+"@"+zone:null):BASE[s];
  const m=s.match(/^([a-z-]+(?: erotic)?) (.+)$/); if(!m||zone) return null;
  if(/^sensitivity$/.test(m[2])) return SENZ[m[1]]?"SEN_"+SENZ[m[1]]:null;
  const k=BASE[m[2]]; if(k&&ROLLK.has(k)&&ROLLZ[m[1]]) return k+"@"+ROLLZ[m[1]];
  return null; }
// one cell's effects: every number tied to a stat, nothing else left over. null when the cell can't be read
function effects(cell,col){ const t=flat(cell).replace(/\.$/,""); const out={}; let rest=t;
  if(/^[+-]?\d+$/.test(t)){ const k=col&&statOf(col); if(!k) return null; out[k]=/^\d/.test(t)&&/\b(loss|penalty)\b/i.test(col)?-t:+t; return out; }
  // clauses, each starting at a signed number: "+4 Struggle / Escape. -4 Resistance" → [+4 Struggle / Escape] [-4 Resistance]
  const parts=t.split(/(?=[+-]\d)/); if(parts.length<2&&!/^[+-]\d/.test(t)) return null;
  if(!/^[+-]\d/.test(parts[0])){ if(!/^(permanent|grants?)?\s*$/i.test(parts[0].trim())) return null; parts.shift(); }
  for(const p of parts){ const m=p.match(/^([+-]\d+) (.+?)[.,;]?\s*(?:and)?\s*$/); if(!m) return null;
    let zone=""; for(const s of m[2].split(/\s*\/\s*/)){ let k=statOf(s); if(k&&zone&&!k.includes("@")&&ROLLK.has(k)) k+="@"+zone; if(!k||k in out) return null; if(k.includes("@")) zone=k.split("@")[1]; out[k]=+m[1]; } }
  return out; }
const slashFix=s=>s;
// a header: "| A | B" with no numbers, or a prose line ending in its header ("… Effects … | Character | Opponent")
const isHeader=s=>/^\|/.test(s)&&!/\d/.test(s)||s.length>80&&/ \| /.test(s)&&!/\d/.test(s.split(" | ").slice(1).join(" | "));
const headOf=s=>/^\|/.test(s)?s.replace(/^\|\s*/,"").split(/\s*\|\s*/):s.split(" | ").slice(1);
// the table around a row: its header's columns (right-aligned) and the row's place among the rows
function table(L,i){ let j=i-1, idx=0, head=null; for(;j>=0;j--){ const s=L[j]; if(!s) continue; if(isHeader(s)){ head=headOf(s); break; } if(s.includes("|")){ idx++; continue; } break; }
  let rows=idx+1; for(let k=i+1;k<L.length;k++){ const s=L[k]; if(!s) continue; if(s.includes("|")&&!isHeader(s)){ rows++; continue; } break; } return {head,idx,rows}; }
function read(c){ const w=(c.st||{}).where||"", L=linesOf(c.book), cells=c.text.split(/\s*\|\s*/), o=owner(c);
  let m;
  if((m=w.match(/clothing (preset|template) data, imported \(build\.js\): (.+)$/))){ const r=c.text.match(/^- (.+?) \| (?:CD: (\d+)\/(\d+))? ?(\(Optional\)|Optional|Required)?$/); if(!r) return {why:"clothing row shape"};
    if(m[1]==="template") return r[4]?{kind:"tpl",preset:m[2].trim(),part:r[1],opt:/Optional/.test(r[4])}:{why:"template row with no Required / Optional"};
    if(!r[3]) return {why:"preset row with no CD"}; return {kind:"cloth",preset:m[2].trim(),part:r[1],cd:+r[3],opt:!!r[4]}; }
  if((m=w.match(/^(.+?): meta line/))){ const x={kind:"meta",entry:m[1],alt:o&&o.n,item:c.book==="Items"}; const t=flat(c.text);
    const ap=t.match(/(?:^|\| )Cost: (\d+) AP(?: \||$)/); if(ap) x.ap=+ap[1]; if(/Once Per Turn/i.test(t)) x.once="turn"; if(/Once Per Battle/i.test(t)) x.once="battle";
    const rq=t.match(/\| Requires ([^|.]+?)(?:\.|$| \|)/); if(rq&&!/ or |,| and /i.test(rq[1])) x.req=[rq[1].trim()];
    const ti=t.match(/Tier: (Minor|Moderate|Major|Magnificent)(?: \||$)/); if(ti) x.tier=[ti[1]];
    if(/Single-Target|AOE|Omni/.test(t)) x.types=["Single","AOE","Omni"].filter(k=>t.includes(k==="Single"?"Single-Target":k));
    return x; }
  if(c.book==="Base"&&["Small","Medium","Large"].includes(c.sec)&&(m=c.text.match(/^([A-Za-z ]+) \| ([\d,]+) ~ ([\d,]+)$/))) return {kind:"units",name:m[1],lo:+m[2].replace(/,/g,""),hi:+m[3].replace(/,/g,""),size:c.sec};
  // a fixed table the page probes (rowcheck-core.js PROBE): the label and the first number of every other cell ("x2" → 2, "-1" → -1)
  if(ROWCMP.PROBES.includes(c.book+"|"+c.sec)&&!/^\|/.test(c.text)){ const raw=cells.slice(1), vals=raw.map(s=>{ const m=s.match(/^[x×÷]?\s?([+-]?[\d,]+(?:\.\d+)?)/); return m?+m[1].replace(/,/g,""):null; });
    if(raw.length&&vals.every(v=>v!=null)) return {kind:"probe",book:c.book,sec:c.book+"|"+c.sec,label:cells[0],raw,vals,owner:o&&o.n}; }
  // an upgrade row under an upgrader ("Fiery | Increased to +10 Attack", "Freedom | … +2 is Increased to +4"): page only
  if(o&&UPGRADERS.includes(o.n)&&cells.length===2){ const t=flat(cells[1]).replace(/\.$/,"");
    const m=t.match(/^(?:(.+?) )?increased to ([+-]\d+)(?: (.+))?$/i), m2=t.match(/^(?:bonuses are improved\. )?[+-]\d+ is increased to ([+-]\d+)$/i);
    if(m2) return {kind:"boost",book:c.book,owner:o.n,entry:cells[0],n:+m2[1],key:null};
    if(m&&!/\b(sp gain|sp loss|max negative|range|static strength|true damage|default)\b/i.test(t)){ const k=m[3]?statOf(m[3]):m[1]&&!/^bonus$/i.test(m[1])?statOf(m[1].replace(/ bonus$/i,"")):null;
      if(k||/^bonus$/i.test(m[1]||"")) return {kind:"boost",book:c.book,owner:o.n,entry:cells[0],n:+m[2],key:k}; } }
  // a Leave Luck To The Heavens consequence ("68 | +100 Attack For 1 Turn"), in its "Consequence" table: page only
  if(o&&o.n==="Leave Luck To The Heavens"&&/^\d+$/.test(cells[0])&&!/ #\d+$/.test(c.key)){ const tb=table(L,c.line-1); if(tb.head&&tb.head.join("|")==="Consequence"){ const t=flat(cells.slice(1).join(" | ")).replace(/\.$/,"");
    const x={kind:"luck",book:c.book,n:+cells[0]}; const st=t.match(/^Inflict (\w[\w ]*?)(?: On (?:All|the|Any) .*)?$/); if(st) x.status=st[1];   /* "Inflict Bleed On All Body Parts" */ const m=t.match(/^([+-]\d+) (\w+) For (\d+) Turns?$/i); if(m){ const k=statOf(m[2]); if(k){ x.key=k; x.v=+m[1]; } }
    const tu=t.match(/\bFor (\d+) Turns?\b/i); if(tu) x.turns=+tu[1]; return x; } }
  // a Spell tier table ("Minor | +8 | +16"): every other cell one number, compared with the record's spellFx at that tier (page only)
  { const tn=cells[0].match(/^(Minor|Moderate|Major|Monumental|Magnificent)$/); if(tn&&o&&o.kind==="Magic"){ const v=cells.slice(1).map(s=>s.trim().match(/^[x×÷+-]?\s?(\d+(?:\.\d+)?)\s?%?$/)); if(v.length&&v.every(Boolean)) return {kind:"tier",book:c.book,entry:o.n,tier:tn[1],vals:v.map(m=>+m[1])}; } }
  if(!/^entry |^modification record/.test(w)||!o) return {why:"no reader for this table"};
  const tb=table(L,c.line-1); const x={kind:"stat",book:c.book,entry:o.n,want:{}};
  const first=effects(slashFix(cells[0]),null); let from=1;
  if(first){ x.name=null; x.idx=tb.idx; x.rows=tb.rows; Object.assign(x.want,first); } else { x.name=cells[0]; if(/\d/.test(cells[0])) return {why:"name cell with a number"}; }
  // a "Body Part | Description | Effect" table: the option is "Part: Description"
  if(!first&&cells.length===3&&!/\d/.test(cells[1])&&cells[1].split(" ").length<=3&&/\d/.test(cells[2])) { x.name2=cells[1]; from=2; }
  for(let i=from;i<cells.length;i++){ const col=tb.head?tb.head[tb.head.length-(cells.length-i)]:null;
    if(!/\d/.test(cells[i])) continue;   // a description cell
    if(col&&/opponent|enemy|enemies|target|others|ally|allies|partner|near characters/i.test(col)) return {why:"column for someone else: "+col};
    if(col&&/number limit/i.test(col)){ const n=cells[i].match(/^(\d+)(?: Per \w+)?$/); if(!n) return {why:"limit cell"}; x.lim=+n[1]; continue; }
    const e=effects(slashFix(cells[i]),col); if(!e) return {why:"cell not read: "+cells[i]}; for(const k in e){ if(k in x.want) return {why:"stat twice"}; x.want[k]=e[k]; } }
  if(!Object.keys(x.want).length&&x.lim==null) return {why:"no numbers"};
  return x; }
// the rows to read: built ones, and every row an earlier run read (its claim may be checked or a row-check gap by now)
function run(){ const DB=loadDB(), all=C.check().all, out=[]; let prev=new Map(); try{ prev=new Map(JSON.parse(fs.readFileSync(path.join(T,"rows-expect.json"),"utf8")).map(e=>[e.key,e.x])); }catch(e){}
  const rows=all.filter(c=>c.text.includes("|")&&(c.s==="built"||prev.has(c.key)));
  for(const c of rows){ let x=read(c); if(!x.kind&&prev.get(c.key)) x=Object.assign({},prev.get(c.key));   /* a row read before whose claim lost its "where" */ const base={key:c.key,book:c.book,line:c.line,text:c.text};
    if(!x.kind){ out.push(Object.assign(base,{r:"unread",why:x.why})); continue; } Object.assign(x,{book:x.book||c.book,text:x.kind==="meta"?c.text:undefined});
    const res=x.kind==="meta"||x.kind==="units"||x.kind==="tier"||x.kind==="probe"||x.kind==="boost"||x.kind==="luck"?Object.assign(ROWCMP(x,DB,null),x.kind==="meta"?{}:{r:"page"}):ROWCMP(x,DB,null);
    out.push(Object.assign(base,{x},res)); }
  return out; }
// --apply: the page's results (last-rows.json, saved by the runner) decide; matches get a quote under "data.rows", each one
// pinned to its own place in the book (a row that is also written earlier gets the nearest heading before it, " … ", then the row);
// mismatches become gap claims with the reason; rows waiting for a ruling (RULING) are left as they are
const RULING={"Base|Large|Army Group | 50,001 ~ 200,000":"Army Group's range repeats Field Army's (50,001 ~ 200,000)","Base|Large|Army Region | 50,001 ~ 1,000,000":"Army Region's range starts at 50,001 like Field Army's"};
function apply(){ const P=JSON.parse(fs.readFileSync(path.join(T,"last-rows.json"),"utf8")), X=JSON.parse(fs.readFileSync(path.join(T,"rows-expect.json"),"utf8"));
  const all=C.extract?require("./claims.js").check().all:[], byKey=Object.fromEntries(all.map(c=>[c.key,c]));
  const src=JSON.parse(fs.readFileSync(path.join(T,"rule-sources.json"),"utf8")), led=JSON.parse(fs.readFileSync(path.join(T,"claims.json"),"utf8"));
  const quotes=[], noQuote=[], gaps=[]; let n=0; const MATCH=new Set(X.filter(e=>P[e.key]&&P[e.key].r==="match").map(e=>e.key));
  const PIN=pinner(all,MATCH,linesOf);   // pin.js: each quote at its own place in the book
  for(const e of X){ const p=P[e.key]; if(!p) continue; e.r=RULING[e.key]?"ruling":p.r; const c=byKey[e.key]; if(!c) continue;
    const own=led.claims[e.key]; if(e.r==="match"&&own&&own.s==="gap"&&/^(Requires line not enforced|row check)/.test(own.why||"")) led.claims[e.key]={s:"built",where:"row check (rows.js): fixed"};
    if(e.r==="match"){ const q=PIN.quote(c); if(q) quotes.push({b:c.book,q}); else { noQuote.push(c.book+" "+c.line); e.r="unquoted"; } }
    if(e.r==="mismatch"){ const rq=(p.why||"").match(/^Requires (.+?) \(data req: [^)]*\)$/);
      const why=rq?"Requires line not enforced: the requirement isn't a list of entries the sheet can check (build.js reads those into req): "+rq[1]:"row check: "+p.why;
      led.claims[e.key]=Object.assign({},led.claims[e.key]||{},{s:"gap",why}); delete led.claims[e.key].where; gaps.push(c.book+" "+c.line); } n++; }
  src["data.rows"]=quotes; fs.writeFileSync(path.join(T,"rule-sources.json"),JSON.stringify(src,null,1)+"\n"); fs.writeFileSync(path.join(T,"claims.json"),JSON.stringify(led,null,1)+"\n");
  fs.writeFileSync(path.join(T,"rows-expect.json"),JSON.stringify(X,null,0)+"\n");
  console.log(n+" rows from the page: "+quotes.length+" quoted under data.rows, "+gaps.length+" marked gap, "+noQuote.length+" matched but couldn't be pinned to their place ("+noQuote.slice(0,8).join(", ")+")"); }
module.exports={run,read,statOf,effects};
if(require.main===module&&process.argv[2]==="--apply") apply();
else if(require.main===module){ const a=process.argv.slice(2), R=run();
  fs.writeFileSync(path.join(T,"rows-expect.json"),JSON.stringify(R.filter(r=>r.x).map(r=>({key:r.key,x:r.x,r:r.r})),null,0)+"\n");
  if(a[0]==="--list"){ R.filter(r=>r.r===a[1]&&(!a[2]||r.book===a[2])).forEach(r=>console.log(r.book+" "+r.line+"\t"+r.text.slice(0,120)+"\n\t→ "+(r.why||"")+(r.got?"  [got "+String(r.got).slice(0,160)+"]":""))); }
  const by={}; R.forEach(r=>{ const k=(r.x?r.x.kind:"-")+" "+r.r; by[k]=(by[k]||0)+1; }); console.log(R.length+" built rows:",by); }
