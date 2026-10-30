// List checker: reads the rulebook's name lists ("Incompatible with the following:", "Immune to the following:" and the bullets
// under them, claims marked "built") into expectations, and tests each name on the sheet (listcheck-core.js, in the page).
// Names that pass are asserted by the rules check "data.lists" (rules.js, on every full check), which quotes each of them in
// rule-sources.json, so the ledger counts them "checked". Mismatches are leads, not verdicts: a name may be spelled differently
// in the sheet, or the list may be conditional. Read each, then fix the sheet, the sheet's name, or mark the claim gap by hand.
//   node build/test/lists.js            → read the lists, write lists-expect.json, print a summary
//   node build/test/lists.js --list r   → the names with result r (match, mismatch, unread) after a page run, with why
//   node build/test/lists.js --apply    → take the page's results (build/test/last-lists.json), write the "data.lists" quotes into
//                                         rule-sources.json (matches) and store the results in lists-expect.json
// The page run: in the runner's console,
//   const src=await (await fetch("/build/test/listcheck-core.js",{cache:"no-store"})).text(), W={}; new Function("window","module",src)(W);
//   const X=await (await fetch("/build/test/lists-expect.json",{cache:"no-store"})).json(), B=await load("#appB",current());
//   const r=await B.rules(`async(h)=>{ const L=(${W.LISTCMP}), o={}; for(const e of ${JSON.stringify(X)}) o[e.key]=L(e.x,{h,E,STATUS,REGS,reqCheck,immuneTo,compute,castFx,traitSpell}); return o; }`);
//   await save("last-lists.json",r)
const fs=require("fs"), path=require("path");
const C=require("./claims.js"), RS=require("./rule-sources.js"), {pinner}=require("./pin.js");
const T=__dirname, RAW=path.join(T,"..","raw");
const OWN=JSON.parse(fs.readFileSync(path.join(T,"last-owners.json"),"utf8"));
const LINES={}; const linesOf=b=>LINES[b]??=fs.readFileSync(path.join(RAW,RS.BOOKS[b]+".norm.txt"),"utf8").split(/\r?\n/).map(s=>s.trim());
const flat=RS.flat;
function owner(c){ const f=RS.BOOKS[c.book]; let best=null; for(const o of OWN) if(o.f===f&&c.line>=o.a&&c.line<=o.b&&(!best||o.b-o.a<best.b-best.a)) best=o; return best; }
// a lead-in's last sentence decides the kind; conditional lists ("while Airborne") and lists of who is immune are left alone
function kindOf(lead){ const s=flat(lead).split(/(?<=[.!?])\s+/).pop();
  if(/\b(while|when|if|unless|except|not)\b/i.test(s)) return null;   // conditional, or a list of what it does not cover
  if(/^(characters with|all covered|the following|all entities|minions)/i.test(s)) return null;   // who is immune, only the parts a piece covers, or a summon's limits
  if(/incompatible( and unable to use)?( with)? the following( traits)?:?$/i.test(s)) return "inc";
  if(/(immune|immunity) to (the effects of )?the following( magic)?:?$/i.test(s)) return "imm";
  return null; }
const nameOf=t=>t.replace(/^- /,"").replace(/\.$/,"").trim();
// "Additionally, Holy will grant Immunity to the following:" → the list holds with Holy too
const withOf=lead=>{ const m=flat(lead).split(/(?<=[.!?])\s+/).pop().match(/^Additionally, ([A-Z][\w' -]+?) will grant/); return m?m[1]:undefined; };
function run(){ const all=C.check().all, out=[], skip={}; let lead=null, pb=null;
  for(const c of all){ if(c.book!==pb){ lead=null; pb=c.book; }
    if(!/^- /.test(c.text)){ lead=c; continue; }
    if(c.s!=="built"||!lead||c.text.length>=60||/[.:]$/.test(c.text)) continue;
    const k=kindOf(lead.text); if(!k) continue; const o=owner(c); if(!o){ skip["no owner"]=(skip["no owner"]||0)+1; continue; }
    out.push({key:c.key,x:{kind:k,owner:o.n,ownerKind:o.kind,name:nameOf(c.text),with:withOf(lead.text)}}); }
  return {out,skip}; }
// --apply: as rows.js, each match is quoted at its own place in the book (the nearest heading before it, " … ", then the bullet)
function apply(){ const P=JSON.parse(fs.readFileSync(path.join(T,"last-lists.json"),"utf8")), X=JSON.parse(fs.readFileSync(path.join(T,"lists-expect.json"),"utf8"));
  const all=C.check().all, byKey=Object.fromEntries(all.map(c=>[c.key,c]));
  const MATCH=new Set(X.filter(e=>P[e.key]&&P[e.key].r==="match").map(e=>e.key));
  const PIN=pinner(all,MATCH,linesOf);   // pin.js: each quote at its own place in the book
  const src=JSON.parse(fs.readFileSync(path.join(T,"rule-sources.json"),"utf8")), quotes=[], noQuote=[]; const n={};
  for(const e of X){ const p=P[e.key]; if(!p) continue; e.r=p.r; e.why=p.why||undefined; const c=byKey[e.key]; if(!c) continue;
    if(e.r==="match"){ const q=PIN.quote(c); if(q) quotes.push({b:c.book,q}); else { noQuote.push(c.book+" "+c.line); e.r="unquoted"; } }
    n[e.r]=(n[e.r]||0)+1; }
  src["data.lists"]=quotes; fs.writeFileSync(path.join(T,"rule-sources.json"),JSON.stringify(src,null,1)+"\n");
  fs.writeFileSync(path.join(T,"lists-expect.json"),JSON.stringify(X,null,0)+"\n");
  console.log(JSON.stringify(n)+": "+quotes.length+" quoted under data.lists, "+noQuote.length+" matched but couldn't be pinned ("+noQuote.slice(0,8).join(", ")+")"); }
module.exports={run,kindOf};
if(require.main===module&&process.argv[2]==="--apply") apply();
else if(require.main===module&&process.argv[2]==="--list"){ const X=JSON.parse(fs.readFileSync(path.join(T,"lists-expect.json"),"utf8")), P=(()=>{ try{ return JSON.parse(fs.readFileSync(path.join(T,"last-lists.json"),"utf8")); }catch(e){ return {}; } })();
  X.filter(e=>(P[e.key]||e).r===process.argv[3]).forEach(e=>console.log(e.x.kind,"|",e.x.owner,"|",e.x.name,"|",(P[e.key]||e).why||"")); }
else if(require.main===module){ const {out,skip}=run(); const keep=(()=>{ try{ return Object.fromEntries(JSON.parse(fs.readFileSync(path.join(T,"lists-expect.json"),"utf8")).map(e=>[e.key,e])); }catch(e){ return {}; } })();
  // names read before keep their last result (a name already quoted is no longer "built", so the ledger drops it from a new read)
  const by=Object.fromEntries(out.map(e=>[e.key,e])); for(const [k,e] of Object.entries(keep)) if(!by[k]&&e.r==="match") by[k]=e;
  const L=Object.values(by); fs.writeFileSync(path.join(T,"lists-expect.json"),JSON.stringify(L,null,0)+"\n");
  const k={}; L.forEach(e=>k[e.x.kind]=(k[e.x.kind]||0)+1); console.log(L.length+" listed names read",k,"skipped",skip); }
