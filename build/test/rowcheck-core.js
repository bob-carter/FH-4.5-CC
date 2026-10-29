// Table-row checker, the comparison half (rows.js reads the rulebook rows into expectations; this compares each one with the
// sheet's data). Runs in Node on the built page's DB (rows.js) and in the page itself (rules.js "data.rows"), so both see the
// same answer. ROWCMP(x, DB, app) → {r, got, why}:
//   match     the data says what the row says
//   mismatch  the data says something else (a lead: read it, then mark the claim gap or fix the parser)
//   absent    the data has no value for it (the behaviour may be in a record): the claim stays "built"
// app (page only): {abilCost, abilOnce, ABIL, traitSpell} for the meta-line checks that read the sheet's own parsing.
(function(){
const PARTMAP={"Upper Arm":["R Upper Arm","L Upper Arm"],"Lower Arm":["R Lower Arm","L Lower Arm"],"Upper Leg":["R Upper Leg","L Upper Leg"],"Lower Leg":["R Lower Leg","L Lower Leg"]};
const BOOKB={Body:["Body"],Soul:["Soul"],Physical:["Physical"],Magic:["Magic"],Items:["Item"],Curses:["Blessing","Curse","BCTrait"]};
const flat=s=>String(s||"").replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[–—−]/g,"-").replace(/\s+/g," ").trim();
const low=s=>flat(s).toLowerCase().replace(/[.:]+$/,"");
const S=JSON.stringify;
// an option's label without its sheet note: "Swift (+10 EVA, tail only)" → "swift"; "Lip: Softness" → also "softness"
const labs=l=>{ const a=low(String(l).replace(/\s*\(.*\)\s*$/,"")); const i=a.lastIndexOf(": "); return i<0?[a]:[a,a.slice(i+2)]; };
function entryOf(x,DB){ const bs=BOOKB[x.book]||[]; return DB.entries.find(e=>e.n===x.entry&&bs.includes(e.b))||DB.entries.find(e=>e.n===x.entry&&e.b!=="Item"&&!x.item)||null; }
function optOf(e,x){
  if(x.name&&low(x.name)===low(e.n)) return {at:"m",m:e.m||{}};
  const want=[x.name&&low(x.name),x.name&&x.name2&&low(x.name+": "+x.name2)].filter(Boolean);
  for(const f of ["t","t2","k","c"]) for(let i=0;i<(e[f]||[]).length;i++){ const o=e[f][i], L=labs(o[0]); if(want.some(w=>L.includes(w))) return {at:f+"["+i+"] "+o[0],m:o[1]||{},lim:f==="k"?o[2]:undefined}; }
  // a tier table whose rows start with their effect: the row's place in the table
  if(!x.name&&x.idx!=null){ const f=["t","t2"].find(f=>(e[f]||[]).length===x.rows); if(f) return {at:f+"["+x.idx+"] "+e[f][x.idx][0],m:e[f][x.idx][1]||{}}; }
  return null; }
function stat(x,DB){ const e=entryOf(x,DB); if(!e) return {r:"absent",why:"no entry "+x.entry};
  const o=optOf(e,x); if(!o) return {r:"absent",why:"no option "+(x.name||"#"+x.idx)+" on "+e.n};
  const got={}; for(const [k,v] of Object.entries(o.m)) if(v) got[k]=v; const bad=[], extra=[];
  for(const [k,v] of Object.entries(x.want)) if(got[k]!==v) bad.push(k+" "+v+" (data "+(got[k]==null?"none":got[k])+")");
  // a bare "Struggle" in a Pussy table: the data holds it on the zone (STR@P), which the row doesn't name
  if(bad.length&&Object.entries(x.want).every(([k,v])=>got[k]===v||!k.includes("@")&&Object.keys(got).some(g=>g.startsWith(k+"@")&&got[g]===v))) return {r:"absent",got:o.at+" "+S(got),why:"zone implied by the entry"};
  if(x.lim!=null&&o.lim!==x.lim) bad.push("limit "+x.lim+" (data "+o.lim+")");
  for(const k of Object.keys(got)) if(!(k in x.want)) extra.push(k);
  if(!Object.keys(got).length&&o.lim==null) return {r:"absent",got:o.at,why:"option has no modifiers"};
  return bad.length?{r:"mismatch",got:o.at+" "+S(got),why:bad.join("; ")}:{r:"match",got:o.at+(extra.length?" (also "+extra.join(", ")+")":"")}; }
function cloth(x,DB){ const V=DB.clothing.filter(c=>c.n===x.preset||c.n.startsWith(x.preset+" (")); if(!V.length) return {r:"absent",why:"no preset "+x.preset};
  const P=PARTMAP[x.part]||[x.part], has=c=>P.every(p=>c.parts[p]===x.cd);
  if(x.opt){ const base=V.find(c=>c.n===x.preset); if(base&&P.some(p=>p in base.parts)) return {r:"mismatch",got:S(base.parts),why:"optional "+x.part+" is in the base preset"}; return V.some(has)?{r:"match"}:{r:"mismatch",got:V.map(c=>c.n).join(", "),why:"no variant has "+x.part+" "+x.cd}; }
  const bad=V.filter(c=>!has(c)); return bad.length?{r:"mismatch",got:bad.map(c=>c.n+" "+S(c.parts)).join(" · "),why:x.part+" CD "+x.cd+" missing"}:{r:"match"}; }
function tpl(x,DB){ const t=(DB.customCloth||[]).find(t=>t.n===x.preset); if(!t) return {r:"absent",why:"no template "+x.preset};
  const L=x.opt?t.opt:t.req; return (L||[]).includes(x.part)?{r:"match"}:{r:"mismatch",got:S({req:t.req,opt:t.opt}),why:x.part+" not "+(x.opt?"optional":"required")}; }
function meta(x,DB,app){ const C=[x.entry,x.alt].filter(Boolean).map(n=>entryOf(Object.assign({},x,{entry:n}),DB)).filter(Boolean); if(!C.length) return {r:"absent",why:"no entry "+x.entry};
  const e=C.find(e=>flat(e.meta).includes(flat(x.text))); if(!e) return {r:"absent",got:C[0].meta,why:"not this entry's meta line (the ledger's where is off)"};
  const bad=[];
  // every name the Requires line lists ("A & B", "the X Trait") must be in the entry's req
  if(x.req&&x.req.length){ const have=String(e.req||"").split(/[&|]/).map(low); x.req.forEach(r=>{ const L=r.split(/ & | and /).map(s=>low(s.replace(/^(the|a|an) /i,"").replace(/ Trait$/,"")));
    if(!L.every(n=>have.includes(n))) bad.push("Requires "+r+" (data req: "+(e.req||"none")+")"); }); }
  if(app){ const A=app.ABIL[e.n];
    if(x.ap!=null&&A&&!A.cost){ const c=app.abilCost(e,A); if((c.AP|0)!==x.ap) bad.push("Cost "+x.ap+" AP (sheet "+S(c)+")"); }
    if(x.once&&A){ const o=app.abilOnce(e,A); if(o!==x.once) bad.push("Once per "+x.once+" (sheet "+(o||"none")+")"); }
    if(x.tier&&e.b==="Magic"){ const ts=app.traitSpell({key:e.key}); if(ts&&S(ts.tiers)!==S(x.tier)) bad.push("Tier "+x.tier.join("/")+" (sheet "+ts.tiers.join("/")+")"); }
    if(x.types&&e.b==="Magic"){ const ts=app.traitSpell({key:e.key}); if(ts&&S(ts.types)!==S(x.types)) bad.push("targets "+x.types.join("/")+" (sheet "+ts.types.join("/")+")"); } }
  return bad.length?{r:"mismatch",got:e.meta,why:bad.join("; ")}:{r:"match"}; }
function units(x,DB,app){ if(!app||!app.UNITS) return {r:"absent",why:"page only"}; const u=app.UNITS.find(u=>u[0]===x.name); if(!u) return {r:"mismatch",why:"no unit "+x.name};
  const got=[u[1],u[2],u[4]]; return S(got)===S([x.lo,x.hi,x.size])?{r:"match"}:{r:"mismatch",got:S(got),why:"expected "+S([x.lo,x.hi,x.size])}; }
const BY={stat,cloth,tpl,meta,units};
function ROWCMP(x,DB,app){ try{ return (BY[x.kind]||(()=>({r:"absent",why:"unknown kind"})))(x,DB,app); }catch(err){ return {r:"mismatch",why:"error: "+(err&&err.message||err)}; } }
if(typeof module!=="undefined") module.exports=ROWCMP; else window.ROWCMP=ROWCMP;
})();
