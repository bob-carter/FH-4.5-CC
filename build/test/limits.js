// Limits checker: reads the rulebook's limit statements (claims marked "built" that say nothing else: "Lasts 3 Turns." under a
// Status Effect, "Can only be used Once per Battle." in an entry) into expectations and tests each on the sheet
// (limitcheck-core.js, in the page). A limit inside a longer rule isn't read: checking only its limit wouldn't check the claim.
// Matches are asserted by the rules check "data.limits" (rules.js, on every full check) and quoted in rule-sources.json.
//   node build/test/limits.js            → read the limits, write limits-expect.json, print a summary
//   node build/test/limits.js --list r   → the limits with result r (match, mismatch, absent) after a page run, with why
//   node build/test/limits.js --apply    → take the page's results (build/test/last-limits.json), write the "data.limits" quotes into
//                                          rule-sources.json (matches), mark mismatches gap, store the results in limits-expect.json
// The page run: in the runner's console,
//   const src=await (await fetch("/build/test/limitcheck-core.js",{cache:"no-store"})).text(), W={}; new Function("window","module",src)(W);
//   const X=await (await fetch("/build/test/limits-expect.json",{cache:"no-store"})).json(), B=await load("#appB",current());
//   const r=await B.rules(`async(h)=>{ const L=(${W.LIMCMP}), o={}; for(const e of ${JSON.stringify(X)}) o[e.key]=L(e.x,{STATUS,REGS,ABIL,E,abilOnce}); return o; }`);
//   await save("last-limits.json",r)
const fs=require("fs"), path=require("path");
const C=require("./claims.js"), RS=require("./rule-sources.js"), {pinner}=require("./pin.js");
const T=__dirname, RAW=path.join(T,"..","raw");
const OWN=JSON.parse(fs.readFileSync(path.join(T,"last-owners.json"),"utf8"));
const LINES={}; const linesOf=b=>LINES[b]??=fs.readFileSync(path.join(RAW,RS.BOOKS[b]+".norm.txt"),"utf8").split(/\r?\n/).map(s=>s.trim());
const flat=RS.flat;
function owner(c){ const f=RS.BOOKS[c.book]; let best=null; for(const o of OWN) if(o.f===f&&c.line>=o.a&&c.line<=o.b&&(!best||o.b-o.a<best.b-best.a)) best=o; return best; }
const NUM={one:1,two:2,three:3};
function read(c){ const t=flat(c.text);
  // the Status Effect is the nearest heading above that starts its description (list labels such as "Reactionary Rolls" and
  // numbered lines inside it are stepped over)
  let m=t.match(/^Lasts (\d+|one|two|three) Turns?\.?$/i); if(m&&c.book==="Base"){ const L=linesOf(c.book); let s=c.sec; for(let j=c.line-2;j>=0&&j>c.line-40;j--){ const l=L[j]; if(!l||/^\d+\. |^- /.test(l)||l.length>=45||/[.:|]$/.test(l)) continue; const nx=L.slice(j+1).find(Boolean)||""; if(nx.length<60) continue; s=l; break; }
    return {kind:"status",status:s,turns:NUM[m[1].toLowerCase()]||+m[1]}; }
  m=t.match(/^(?:This )?(?:Can|Will) only (?:be )?(?:used|Activated?|Triggered|done) Once per (Battle|Turn)\.?$/i)||t.match(/^(?:This can only be done|Only) Once per (Battle|Turn)\.?$/i);
  if(m){ const o=owner(c); if(o) return {kind:"once",owner:o.n,per:m[1].toLowerCase()}; }
  return null; }
function run(){ const all=C.check().all, out=[]; for(const c of all){ if(c.s!=="built"||c.text.includes("|")) continue; const x=read(c); if(x) out.push({key:c.key,x}); } return out; }
function apply(){ const P=JSON.parse(fs.readFileSync(path.join(T,"last-limits.json"),"utf8")), X=JSON.parse(fs.readFileSync(path.join(T,"limits-expect.json"),"utf8"));
  const all=C.check().all, byKey=Object.fromEntries(all.map(c=>[c.key,c]));
  const MATCH=new Set(X.filter(e=>P[e.key]&&P[e.key].r==="match").map(e=>e.key));
  const PIN=pinner(all,MATCH,linesOf);   // pin.js: each quote at its own place in the book
  const src=JSON.parse(fs.readFileSync(path.join(T,"rule-sources.json"),"utf8")), led=JSON.parse(fs.readFileSync(path.join(T,"claims.json"),"utf8")), quotes=[], noQuote=[], n={};
  for(const e of X){ const p=P[e.key]; if(!p) continue; e.r=p.r; e.why=p.why||undefined; const c=byKey[e.key]; if(!c) continue;
    if(e.r==="match"){ const q=PIN.quote(c); if(q) quotes.push({b:c.book,q}); else { noQuote.push(c.book+" "+c.line); e.r="unquoted"; } }
    if(e.r==="mismatch") led.claims[e.key]={s:"gap",why:"limit check (limits.js): "+p.why};
    n[e.r]=(n[e.r]||0)+1; }
  src["data.limits"]=quotes; fs.writeFileSync(path.join(T,"rule-sources.json"),JSON.stringify(src,null,1)+"\n"); fs.writeFileSync(path.join(T,"claims.json"),JSON.stringify(led,null,1)+"\n");
  fs.writeFileSync(path.join(T,"limits-expect.json"),JSON.stringify(X,null,0)+"\n");
  console.log(JSON.stringify(n)+": "+quotes.length+" quoted under data.limits, "+noQuote.length+" matched but couldn't be pinned ("+noQuote.slice(0,8).join(", ")+")"); }
module.exports={run,read};
if(require.main===module&&process.argv[2]==="--apply") apply();
else if(require.main===module&&process.argv[2]==="--list"){ const X=JSON.parse(fs.readFileSync(path.join(T,"limits-expect.json"),"utf8")), P=(()=>{ try{ return JSON.parse(fs.readFileSync(path.join(T,"last-limits.json"),"utf8")); }catch(e){ return {}; } })();
  X.filter(e=>(P[e.key]||e).r===process.argv[3]).forEach(e=>console.log(e.x.kind,"|",e.x.owner||e.x.status,"|",e.x.per||e.x.turns,"|",(P[e.key]||e).why||"")); }
else if(require.main===module){ const out=run(); const keep=(()=>{ try{ return JSON.parse(fs.readFileSync(path.join(T,"limits-expect.json"),"utf8")); }catch(e){ return []; } })();
  // limits read before keep their last result (a limit already quoted is no longer "built", so the ledger drops it from a new read)
  const by=Object.fromEntries(out.map(e=>[e.key,e])); for(const e of keep) if(!by[e.key]&&e.r==="match") by[e.key]=e;
  const L=Object.values(by); fs.writeFileSync(path.join(T,"limits-expect.json"),JSON.stringify(L,null,0)+"\n");
  const k={}; L.forEach(e=>k[e.x.kind]=(k[e.x.kind]||0)+1); console.log(L.length+" limits read",k); }
