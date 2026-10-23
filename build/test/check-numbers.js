// Ruleset check plan, Phase 1: compares the numbers in an entry's rule text with the numbers in its data.
//   node build/test/check-numbers.js [--tier T1] [--long] [--all] [--group "Height"] [--book Body]
// Default: T1 entries with short rule text (< 400 characters), only the flagged ones.
// For each entry it lists
//   text-only  numbers the rule text states that no data field holds (missing or wrong number),
//   data-only  numbers in the data the text doesn't state (wrong number, or a value from a table),
//   words      clauses the data can't express ("Once per", "instead", "can't", "Immune", "when", "if" …).
// Main options whose rule text is only a description ("Pocket sized. |") take their numbers from the rulebook's
// table for the whole group: those are compared per group with the table in build/raw/<book>.norm.txt
// (the extracted tables are scrambled, so only the numbers are compared, not which row they belong to).
// Absolute values are compared (signs are scrambled in the tables). Read every flagged entry by hand.
const fs=require("fs"), path=require("path");
const B=path.join(__dirname,".."), ROOT=path.join(B,"..");
const V=JSON.parse(fs.readFileSync(path.join(B,"version.json"),"utf8"));
const html=fs.readFileSync(path.join(ROOT,V.name+".html"),"utf8"); const i0=html.indexOf("window.DB=")+10, i1=html.indexOf("</script>",i0); let raw=html.slice(i0,i1).trim(); if(raw.endsWith(";")) raw=raw.slice(0,-1);
const DB=JSON.parse(raw.split("<\\/script").join("</script"));
const G=JSON.parse(fs.readFileSync(path.join(__dirname,"check-groups.json"),"utf8")).entries;
const LOG=fs.existsSync(path.join(__dirname,"check-log.json"))?JSON.parse(fs.readFileSync(path.join(__dirname,"check-log.json"),"utf8")).entries:{};
const RAW={Body:"BodyCharacteristics",Soul:"SoulCharacteristics",Physical:"PhysicalTraits",Magic:"MagicTraits",Item:"Items",Blessing:"CursesandBlessings",Curse:"CursesandBlessings",BCTrait:"CursesandBlessings"};
const rawText={}; const rawOf=b=>rawText[b]??=fs.readFileSync(path.join(B,"raw",RAW[b]+".norm.txt"),"utf8");
const arg=(k,d)=>{ const i=process.argv.indexOf(k); return i<0?d:process.argv[i+1]; }, has=k=>process.argv.includes(k);
const TIER=arg("--tier","T1"), LONG=has("--long"), ALL=has("--all"), GROUP=arg("--group",null), BOOK=arg("--book",null);
const WORDS=[/once per/i,/\binstead\b/i,/can'?t|cannot|can not/i,/immune/i,/\bwhen(ever)?\b/i,/\bif\b/i,/\bonly\b/i,/\buntil\b/i,/\bremoved?\b/i,/\breplace/i,/\bstage \d/i,/\bturns?\b/i];
const MULT={doubl:2,double:2,tripl:3,quadrupl:4,halv:2,half:2};
// numbers in rule text (absolute values, as strings so 1.5 and 1.50 match)
function textNums(t){ const out=[]; for(const m of t.matchAll(/(\d+(?:\.\d+)?)/g)) out.push(String(+m[1]));
  for(const [w,k] of Object.entries(MULT)) if(new RegExp("\\b"+w,"i").test(t)) out.push(String(k)); return out; }
// numbers in data (skip labels, defaults and boosts)
function dataNums(e){ const out=[]; const num=v=>{ if(typeof v==="number"){ if(v!==0) out.push(String(Math.abs(v))); } else if(typeof v==="string"){ for(const m of v.matchAll(/(\d+(?:\.\d+)?)/g)) out.push(String(+m[1])); } else if(Array.isArray(v)) v.forEach(num); else if(v&&typeof v==="object") Object.values(v).forEach(num); };
  num(e.m); num(e.f); num(e.v&&e.v.slice(1)); num(e.cp);
  if(e.fl) for(const [k,v] of Object.entries(e.fl)) if(typeof v!=="number"||v!==1) num(v);
  for(const tk of ["t","t2"]) (e[tk]||[]).forEach(t=>{ num(t[1]); num(t[2]); (t[3]||[]).forEach(c=>{ num(c[1]); num(c[4]); }); num(t[5]); });
  (e.c||[]).forEach(c=>{ num(c[1]); num(c[4]); });
  return out; }
const diff=(a,b)=>a.filter(x=>!b.includes(x));   // sets: one table column ("Escape / Struggle −5") fills several keys
const uniq=a=>[...new Set(a)];
// a Main option whose rule text is only its description: its numbers are in the group table
const isTableRow=e=>/\|\s*$/.test((e.x||"").trim())||(e.x||"").trim()==="";
function groupTable(b,g){ const t=rawOf(b); const m=t.match(new RegExp("\\n"+g.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\s*\\n\\s*\\nMain\\b([\\s\\S]*?)\\n\\s*Secondary\\b")); return m?m[1]:null; }
const sel=G.filter(x=>x.tier===TIER&&(ALL||(LONG?x.len>=400:x.len<400))&&(!BOOK||x.b===BOOK)&&(!GROUP||x.g.split(" · ")[0]===GROUP));
const groups={}; let flagged=0;
for(const g of sel){ const e=DB.entries.find(x=>x.n===g.n&&x.b===g.b); const grp=g.g.split(" · ")[0];
  if(isTableRow(e)&&g.g.endsWith("Main")){ (groups[g.b+"|"+grp]??=[]).push(e); continue; }
  const t=((e.x||"")+" "+(e.d||"")).replace(/[A-Z][\w’']*\s+\d+\b(?=\s*(?:Penetration|\)))/g,""); // "Stage 1 Penetration" isn't a modifier
  const tn=textNums(t), dn=dataNums(e);
  const to=uniq(diff(tn,dn)), dO=uniq(diff(dn,tn)), w=WORDS.filter(r=>r.test(e.x||"")).map(r=>r.source.replace(/\\b/g,""));
  const flag=to.length||dO.length||w.length; if(flag) flagged++;
  if(flag||ALL) console.log(`${LOG[e.n]?"✓":"·"} ${e.n} [${e.b} · ${g.g}]${to.length?"  text-only: "+to.join(" "):""}${dO.length?"  data-only: "+dO.join(" "):""}${w.length?"  words: "+w.join(", "):""}`); }
for(const [k,es] of Object.entries(groups)){ const [b,grp]=k.split("|"); const tbl=groupTable(b,grp);
  if(!tbl){ console.log(`? ${grp} Main [${b}]: table not found in raw`); continue; }
  const tn=textNums(tbl.replace(/\(Choose[^)]*\)/g,"")), dn=es.flatMap(e=>dataNums(e).concat(textNums(e.x||"")));
  const to=uniq(diff(tn,dn)), dO=uniq(diff(dn,tn));
  if(to.length||dO.length) flagged++;
  console.log(`${to.length||dO.length?"!":"="} ${grp} Main [${b}] (${es.length}: ${es.map(e=>e.n).join(", ")})${to.length?"  table-only: "+to.join(" "):""}${dO.length?"  data-only: "+dO.join(" "):""}`); }
console.log(`\n${sel.length} entries, ${Object.keys(groups).length} Main tables, ${flagged} flagged`);
