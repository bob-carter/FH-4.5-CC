// entry → its claims (by rulebook lines it owns). usage: node entryclaims.js partial|book:Body [from] [to]
const path=require("path"), R=process.cwd(); const O=require(R+"/build/test/last-owners.json"); const {check}=require(R+"/build/test/claims.js");
const FB={BodyCharacteristics:"Body",SoulCharacteristics:"Soul",MagicTraits:"Magic",PhysicalTraits:"Physical",Items:"Items",CursesandBlessings:"Curses"};
const r=check(); const byBook={}; for(const c of r.all) (byBook[c.book]=byBook[c.book]||[]).push(c);
function claimsOf(n,kind){ const names=n.split(" / "); const own=O.filter(o=>names.includes(o.n)&&o.kind!=="seal"&&(!kind||o.kind===kind)); const out=[]; for(const o of own) for(const c of byBook[FB[o.f]]||[]) if(c.line>=o.a&&c.line<=o.b) out.push(c); return {own,out}; }
module.exports={claimsOf,O,FB,r};
if(require.main===module){ const [mode,a,b]=process.argv.slice(2);
  let names; if(mode==="partial") names=require(R+"/build/test/report-notes.json").partial.map(p=>p[0]); else { const bk=mode.split(":")[1]; names=[...new Set(O.filter(o=>FB[o.f]===bk&&o.kind!=="seal").map(o=>o.n))]; }
  names=names.slice(+a||0,b?+b:undefined);
  for(const n of names){ const {own,out}=claimsOf(n); console.log("\n## "+n+" ["+own.map(o=>o.kind+" "+o.f+" "+o.a+"-"+o.b).join("; ")+"]"); out.forEach(c=>console.log("  "+c.line+" "+c.s+(c.checks.length?"("+c.checks.join(",")+")":"")+": "+c.text.replace(/\s+/g," ").slice(0,230))); }
}
