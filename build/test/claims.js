// Claims ledger (the rulebook as the single source of truth, step 3): every rule the rulebook states, and what the sheet does with it.
// A claim is one paragraph, table row or bullet of a book's text (build/raw/<book>.norm.txt), under its section heading. claims.json
// gives each one a status, directly ("claims", by key) or for a whole section / chapter ("areas"; a claim's own status wins):
//   checked  computed, never written: a rules check quotes it (rule-sources.json), so it is implemented and tested
//   built    implemented, no check yet (where: the file or record)
//   text     shown as text only, on purpose (why)
//   ruling   settled by the user (r, d)
//   flavour  not a rule (setting, examples of play, art credits …)
//   skip     out of scope (contents lists, change log, the manual sheet template, outdated guides)
//   gap      not in the sheet (why)
// part: "what is missing" on a status = the claim is built and maybe checked, but a piece of it isn't: it counts as a gap
// review: "entry" marks a status set for a whole entry (its record or report status), not yet read claim by claim
// A claim key is "<book>|<section>|<its first 100 characters>" (#2, #3 … for repeats in the same section).
// build.js calls check(): it stops when claims with no status, or "built" claims with no check, rise above the baseline (claims-baseline.json),
// on a written status for a claim no longer in the rulebook (its text changed: re-read it), and on "checked" written by hand.
//   node build/test/claims.js               → coverage by status, per chapter
//   node build/test/claims.js --todo [n]    → the first n claims with no status (default 40), with their keys
//   node build/test/claims.js --gaps        → every gap
//   node build/test/claims.js --section <s> → every claim of sections whose name contains s, with its status
const fs=require("fs"), path=require("path");
const RS=require("./rule-sources.js");
const T=__dirname, RAW=path.join(T,"..","raw"), LEDGER=path.join(T,"claims.json"), BASE=path.join(T,"claims-baseline.json");
const BOOKS_IN=["Base","Items","Body","Soul","Magic","Physical","Curses"];   // the books the ledger covers so far
// each book's chapter headings (the books don't mark them the same way)
const CHAPTERS={Magic:["Elemental","Manakinesis","Telepathy","Telekinesis","Magnokinesis","Chronokinesis","Spatiokinesis","Tychokinesis","Gyrokinesis","Motokinesis","Umbrakinesis","Hallucikinesis","Enthrallment","Erokinesis","Acoustikinesis","Hemokinesis","Vitakinesis","Sanitization","Animakinesis","Transmutation","Polymorphism","Lactokinesis"],
  Physical:["Damage","Brutality","Technique","Movement","Deception","Defense","Style","Restrain","Sensitivity","Perversion","Item Mastery","Tech Savvy","Survival","Roll Bonuses"],
  Curses:["Chaste Blessings","Blessing List","Lewd Curses","Curse List"],Body:["Humanoid Attributes","General Attributes","Upper Body Attributes","Lower Body Attributes","Non-Human Attributes","Fantastical","Enemy Only"],Soul:["Idios Kosmos","Koinos Kosmos"],Items:["Item Rules & Weight Capacity (WC)","General Item Mechanics","Warfare","Expendable","Apparel","Accessories","Utility","Supernatural","The 72 Ars Goetia Demons","High Tech","Pacification Equipment","Narrative","Modification"],Base:["Table of Contents","Change Log (10/13/2026)","Game Premise","Fundamental Mechanics","Sensitivity, Pleasure, & Mana Drain","Bound Limbs","Status Effects","Relative Character Position","Terrain","Dice Size Percentage Chance","General Character Sheet (Manual Version)","Enemy Build Guide (Very Outdated)"]};
const STATUS=new Set(["built","text","ruling","flavour","skip","gap"]);
// a heading: a short line, no sentence end, not a bullet or table row; a chapter heading is followed by "- Back To Table Of Contents"
const isHead=s=>s.length<45&&!/[.:|]$/.test(s)&&!/^- /.test(s)&&!s.includes("|")&&s!=="~~~~"&&!/^=+$/.test(s);
function extract(b){ const L=fs.readFileSync(path.join(RAW,RS.BOOKS[b]+".norm.txt"),"utf8").split(/\r?\n/).map(l=>l.trim()); const out=[], seen={};
  let ch="", sec="", ci=-1; const CH=CHAPTERS[b]||[];   // chapters come in order (a later section may share a chapter's name)
  for(let i=0;i<L.length;i++){ const s=L[i]; if(!s||s==="~~~~"||/^=+$/.test(s)) continue;
    const nx=L.slice(i+1).find(Boolean)||""; { const j=CH.indexOf(s,ci+1); if(j>ci&&j>=0){ ci=j; ch=s; sec=s; continue; } } if(isHead(s)){ if(nx==="- Back To Table Of Contents") ch=s; sec=s; continue; }
    if(/^\|[^|]*$/.test(s)||/^\| [^|]+(\| [^|]+)*$/.test(s)&&!/\d/.test(s)) continue;   // a table's header row
    const k0=b+"|"+sec+"|"+RS.flat(s).slice(0,100); const n=(seen[k0]=(seen[k0]||0)+1); out.push({key:n>1?k0+" #"+n:k0,book:b,ch,sec,line:i+1,text:s}); }
  return out; }
function load(){ try{ return JSON.parse(fs.readFileSync(LEDGER,"utf8")); }catch(e){ return {areas:{},claims:{}}; } }
// which claims a rules check quotes: where each part of the quote matched in the book (rule-sources.js spans), and the claims there
// (a short row like "Lowly | 10" is in several tables: only the one the quote matched counts)
function quoted(claims){ const S=JSON.parse(fs.readFileSync(path.join(T,"rule-sources.json"),"utf8")), by={}, at={};
  for(const b of BOOKS_IN){ const t=RS.bookText(b); let from=0; at[b]=claims.filter(c=>c.book===b).map(c=>{ const f=RS.flat(c.text), i=t.indexOf(f,from); if(i>=0) from=i+f.length; return [i,i+f.length,c]; }); }
  for(const [id,qs] of Object.entries(S)){ if(id.startsWith("//")) continue; for(const x of qs){ if(x.q==null||!BOOKS_IN.includes(x.b)) continue;
    for(const [a,z] of RS.spans(x.b,x.q)) for(const [i,j,c] of at[x.b]) if(i>=0&&i<z&&j>a) (by[c.key]=by[c.key]||new Set()).add(id); } }
  return by; }
function statusOf(c,D){ const own=D.claims[c.key]; if(own) return own; return D.areas[c.book+"|"+c.sec]||D.areas[c.book+"|"+c.ch]||null; }
function check(){ const D=load(); D.areas=D.areas||{}; D.claims=D.claims||{}; const all=BOOKS_IN.flatMap(extract), Q=quoted(all), keys=new Set(all.map(c=>c.key));
  const secs=new Set(all.flatMap(c=>[c.book+"|"+c.sec,c.book+"|"+c.ch])); const count={checked:0}, open=[], bad=[];
  for(const c of all){ c.checks=Q[c.key]?[...Q[c.key]]:[]; const s=statusOf(c,D); c.s=s&&s.part?"gap":c.checks.length&&(!s||!["skip","flavour"].includes(s.s))?"checked":s?s.s:null; c.st=s&&s.part?Object.assign({},s,{why:c.sec+": "+s.part}):s;
    if(!c.s) open.push(c); else count[c.s]=(count[c.s]||0)+1; }
  for(const [k,v] of Object.entries(D.claims)){ if(k.startsWith("//")) continue; if(!keys.has(k)) bad.push("no longer in the rulebook: "+k); if(v.s==="checked") bad.push("\"checked\" is computed from rule-sources.json: "+k); else if(!STATUS.has(v.s)) bad.push("unknown status "+v.s+": "+k); }
  for(const k of Object.keys(D.areas)){ if(!k.startsWith("//")&&!secs.has(k)) bad.push("no such section or chapter: "+k); }
  // an entry in the report's partial table (report-notes.json) works only in part: its missing piece is a gap claim, so at least
  // one claim in the lines it owns (last-owners.json) must be a gap. "Sin Embodiment (Envy)" owns the lines of Sin Embodiment
  try{ const own=JSON.parse(fs.readFileSync(path.join(T,"last-owners.json"),"utf8")), part=JSON.parse(fs.readFileSync(path.join(T,"report-notes.json"),"utf8")).partial||[];
    const bookOf=Object.fromEntries(BOOKS_IN.map(b=>[RS.BOOKS[b],b]));
    for(const [n] of part){ const names=n.replace(/ \([^)]*\)$/,"").split(" / "), O=own.filter(o=>(names.includes(o.n)||o.n===n)&&bookOf[o.f]);
      if(O.length&&!all.some(c=>c.s==="gap"&&O.some(o=>bookOf[o.f]===c.book&&c.line>=o.a&&c.line<=o.b))) bad.push("partial entry with no gap claim (mark its missing piece, or take it off the partial table): "+n); } }catch(e){}
  // and the other way round: whoever owns a gap claim must be on the partial table, an open or narrative entry of the report, or listed
  // in report-notes.json "leftover" (built since; its old gap lines have no check of their own: [how many, the checks that cover the piece])
  bad.push(...unlisted(all));
  // the baseline, per book: claims with no status, and "built" claims (implemented, no check): neither may go up. A book added
  // to BOOKS_IN starts its own baseline at its first check
  let B={}; try{ B=JSON.parse(fs.readFileSync(BASE,"utf8")); }catch(e){} if(B.open!=null&&!B.books) B={books:{Base:{open:B.open,built:B.built}}};   // the one-book format
  B.books=B.books||{}; const built=count.built||0; let rose=false, builtRose=false, base=0, bbase=0, changed=false;
  for(const b of BOOKS_IN){ const o=open.filter(c=>c.book===b).length, u=all.filter(c=>c.book===b&&c.s==="built").length, x=B.books[b];
    if(!x){ B.books[b]={open:o,built:u}; changed=true; } else { if(o>x.open) rose=true; if(u>x.built) builtRose=true; if(o<x.open||u<x.built){ x.open=Math.min(o,x.open); x.built=Math.min(u,x.built); changed=true; } }
    base+=B.books[b].open; bbase+=B.books[b].built; }
  if(changed){ B.updated=new Date().toISOString().slice(0,10); fs.writeFileSync(BASE,JSON.stringify(B,null,1)+"\n"); }
  const entryReviewed=all.filter(c=>c.st&&c.st.review==="entry"&&c.s!=="checked").length;   // statuses set by entry (review: "entry"), not read one by one yet
  return {all,count,open,bad,base,rose,built,builtBase:bbase,builtRose,books:BOOKS_IN,entryReviewed}; }
function unlisted(all){ const N=JSON.parse(fs.readFileSync(path.join(T,"report-notes.json"),"utf8")), has=new Set([...N.partial.map(p=>p[0]),...require("./report.js").build().D.rows.map(x=>x.n),
    ...Object.entries(JSON.parse(fs.readFileSync(path.join(T,"manual-notes.json"),"utf8"))).filter(([,v])=>v&&["open","narrative"].includes(v.s)).map(x=>x[0])]), S=N.gapSections||{}, L=N.leftover||{}, out=[];
  for(const e of require("./tools/gap-priorities/gapdump.js")({all})){ const n=e.n.replace(/^\(section\) /,""), seal="Seal: "+n+" (";
    if(has.has(n)||has.has(S[n])||[...has].some(h=>h.startsWith(seal))||Object.keys(e.why).every(w=>/^Terrain \(optional GM rules/.test(w))) continue;
    if(L[n]&&e.gap<=L[n][0]) continue;
    out.push("gap claims but no row on the partial table"+(L[n]?" (more than the "+L[n][0]+" leftover ones)":"")+": "+n+" ("+e.gap+")"); }
  return out; }
// how a status is printed: "built" is implemented with no rules check, so it reads as untested (refactor plan A4)
const LABEL=s=>s==="built"?"built (untested)":s;
// CLAIMS-GAPS.md: every gap, grouped by book and reason, the most claims first (written by every build: test/gap-docs.js)
function summary(r,asOf){
    let md="# Rulebook claims the sheet doesn't apply\n\nWritten by every build from the claims ledger (build/test/claims.json), as of "+asOf+": "+(r.count.gap||0)+" gaps. Terrain is out of scope for now. One line per reason; the number is how many rulebook claims (paragraphs, rows, bullets) it covers.\n";
    md+="\n| Book | checked | built (untested) | gap |\n|---|---|---|---|\n"+BOOKS_IN.map(b=>{ const n=s=>r.all.filter(c=>c.book===b&&c.s===s).length; return "| "+b+" | "+n("checked")+" | "+n("built")+" | "+n("gap")+" |"; }).join("\n")+"\n\n\"Checked\": a rules check quotes the claim. \"Built (untested)\": implemented, but no check covers it yet; samples found many of these wrong, so they don't count as done.\n";
    for(const b of BOOKS_IN){ const g={}; r.all.filter(c=>c.book===b&&c.s==="gap").forEach(c=>{ const w=((c.st||{}).why||"").replace(/^(.*?): (no behaviour|main effect missing|named in shared code only).*/,"$1: $2"); (g[w]=g[w]||[]).push(c.line); });
      const E=Object.entries(g).sort((x,y)=>y[1].length-x[1].length); md+="\n## "+b+" ("+E.reduce((t,x)=>t+x[1].length,0)+" claims)\n\n"+E.map(([w,L])=>"- "+L.length+" · "+w+" (lines "+L.slice(0,4).join(", ")+(L.length>4?" …":"")+")").join("\n")+"\n"; }
    return md; }
module.exports={check,extract,LABEL,summary};
if(require.main===module){ const r=check(), a=process.argv.slice(2);
  if(a[0]==="--summary"){ require("./gap-docs.js").write(); console.log("wrote CLAIMS-GAPS.md and gap-priorities.html"); }
  else if(a[0]==="--todo"){ r.open.slice(0,+(a[1]||40)).forEach(c=>console.log(c.line+"\t"+c.key)); console.log(r.open.length+" with no status"); }
  else if(a[0]==="--gaps"){ r.all.filter(c=>c.s==="gap").forEach(c=>console.log(c.line+"\t["+c.sec+"] "+c.text.slice(0,140)+"\n\t→ "+((c.st||{}).why||""))); }
  else if(a[0]==="--section"){ r.all.filter(c=>c.sec.includes(a[1])||c.ch.includes(a[1])).forEach(c=>console.log(c.line+"\t"+(c.s||"—").padEnd(8)+"["+c.sec+"] "+c.text.slice(0,150)+(c.checks.length?"  ⟵ "+c.checks.join(", "):""))); }
  else { const by={}; r.all.forEach(c=>{ const k=c.book+" · "+(c.ch||"(front)"); (by[k]=by[k]||{})[c.s||"none"]=((by[k]||{})[c.s||"none"]||0)+1; });
    console.log(r.all.length+" claims: "+Object.entries(r.count).map(([k,v])=>v+" "+LABEL(k)).join(", ")+", "+r.open.length+" with no status (baseline "+r.base+")");
    for(const [k,v] of Object.entries(by)) console.log("  "+k.padEnd(48)+Object.entries(v).map(([s,n])=>LABEL(s)+" "+n).join(" · "));
    if(r.bad.length) console.log("problems:\n  "+r.bad.join("\n  ")); } }
