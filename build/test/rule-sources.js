// Rule sources (the rulebook as the single source of truth, step 2): each rules check (rules.js) names the rulebook sentence its
// expected values come from, in rule-sources.json: {"<check id>": [source, …]}, a source being one of
//   {"b": book, "q": quote}   b: Base, Body, Soul, Physical, Magic, Items or Curses (build/raw/<book>.norm.txt); q: the rulebook's
//                             words, copied; " … " skips words in between (the parts must come in order, within 800 characters).
//                             Spacing, curly quotes and dashes don't matter; everything else must match.
//   {"r": ruling, "d": date}  the user's ruling where the rulebook is silent or unclear (what they said, and when)
//   {"a": assumption}         an expected value with no source yet: listed until the user rules on it
// build.js calls check(): it stops when a quote isn't in the rulebook (the wording changed: re-read the rule, then fix the check
// and its quote) or names a check that doesn't exist. Checks with no quote are counted; that count may only go down
// (rule-sources-baseline.json), so every new check quotes its source.
//   node build/test/rule-sources.js          → coverage, and every check without a quote
//   node build/test/rule-sources.js <id>     → that check's quotes, each with the rulebook text around it
const fs=require("fs"), path=require("path");
const T=__dirname, RAW=path.join(T,"..","raw"), SRC=path.join(T,"rule-sources.json"), BASE=path.join(T,"rule-sources-baseline.json");
const BOOKS={Base:"BaseMechanics",Body:"BodyCharacteristics",Soul:"SoulCharacteristics",Physical:"PhysicalTraits",Magic:"MagicTraits",Items:"Items",Curses:"CursesandBlessings"};
const flat=s=>s.replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[–—−]/g,"-").replace(/\s+/g," ").trim();
const text={}; const book=b=>text[b]??=flat(fs.readFileSync(path.join(RAW,BOOKS[b]+".norm.txt"),"utf8"));
// where a quote is in its book: the index of its first part, or -1
// each part's [start, end] in the flattened text, at the first place they all match ([] when they don't): claims.js links by it
function spans(b,q){ if(!BOOKS[b]) return []; const t=book(b), parts=flat(q).split(/\s*…\s*/).filter(Boolean); let from=0;
  for(;;){ const i=t.indexOf(parts[0],from); if(i<0) return []; const S=[[i,i+parts[0].length]]; let at=i+parts[0].length, ok=true;
    for(const p of parts.slice(1)){ const j=t.indexOf(p,at); if(j<0||j-at>800){ ok=false; break; } S.push([j,j+p.length]); at=j+p.length; }
    if(ok) return S; from=i+1; } }
function find(b,q){ const S=spans(b,q); return S.length?S[0][0]:-1; }
function ids(){ const s=fs.readFileSync(path.join(T,"rules.js"),"utf8"); return [...new Set([...s.matchAll(/\b(?:eq|rule|try_)\("([^"]+)"/g)].map(m=>m[1]))]; }
function load(){ try{ return JSON.parse(fs.readFileSync(SRC,"utf8")); }catch(e){ return {}; } }
function check(){ const S=load(), I=ids(), known=new Set(I), bad=[], unknown=[];
  const rulings=[], assumed=[];
  for(const [id,qs] of Object.entries(S)){ if(id.startsWith("//")) continue; if(!known.has(id)) unknown.push(id);
    for(const x of qs){ if(x.q!=null){ if(find(x.b,x.q)<0) bad.push(id+": ["+x.b+"] "+x.q.slice(0,90)); } else if(x.r) rulings.push(id+": "+x.r); else if(x.a) assumed.push(id+": "+x.a); else bad.push(id+": a source needs q, r or a"); } }
  const none=I.filter(id=>!(S[id]&&S[id].length)); let B={}; try{ B=JSON.parse(fs.readFileSync(BASE,"utf8")); }catch(e){}
  const base=B.none??null, rose=base!=null&&none.length>base; if(base==null||none.length<base) fs.writeFileSync(BASE,JSON.stringify({none:none.length,updated:new Date().toISOString().slice(0,10)},null,1)+"\n");
  return {total:I.length,quoted:I.length-none.length,none,base:base??none.length,rose,bad,unknown,rulings,assumed}; }
module.exports={check,find,spans,flat,BOOKS,bookText:book};
if(require.main===module){ const id=process.argv[2];
  if(id){ for(const x of (load()[id]||[])){ if(x.q==null){ console.log(x.r?"[ruling "+(x.d||"")+"] "+x.r:"[assumption] "+x.a); continue; } const i=find(x.b,x.q), t=book(x.b); console.log("["+x.b+"] "+(i<0?"NOT FOUND: "+x.q:"…"+t.slice(Math.max(0,i-150),i+flat(x.q).length+150)+"…")); } }
  else { const r=check(); console.log(r.quoted+" of "+r.total+" checks name their source ("+r.none.length+" don't; baseline "+r.base+")");
    if(r.bad.length) console.log("quotes not in the rulebook:\n  "+r.bad.join("\n  ")); if(r.unknown.length) console.log("sources for checks that don't exist: "+r.unknown.join(", "));
    if(r.rulings.length) console.log("rulings ("+r.rulings.length+"):\n  "+r.rulings.join("\n  ")); if(r.assumed.length) console.log("assumptions waiting for a ruling ("+r.assumed.length+"):\n  "+r.assumed.join("\n  "));
    console.log("no source: "+r.none.join(" ")); } }
