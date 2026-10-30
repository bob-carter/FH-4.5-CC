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
// a Spell's tier table ("Minor | +8 | +16"): the record's spellFx at that tier must carry every number the row gives (in its
// modifiers, flags or note); none of them → the values live somewhere else (absent), some of them → a lead (mismatch)
function tier(x,DB,app){ if(!app||!app.REGS||!app.h) return {r:"absent",why:"page only"}; const R=app.REGS[x.entry]; if(!R||typeof R.spellFx!=="function") return {r:"absent",why:"no spellFx on "+x.entry};
  const A=app.h.mk("Caster","Heroine","Pussy"), B=app.h.mk("Target","Heroine","Pussy"); const out=R.spellFx(x.tier,{caster:A,target:B,inputs:{},apply:false,tier:x.tier})||{};
  const have=new Set(); const walk=v=>{ if(typeof v==="number") have.add(Math.abs(v)); else if(typeof v==="string") (v.match(/\d+(?:\.\d+)?/g)||[]).forEach(n=>have.add(+n)); else if(v&&typeof v==="object") Object.values(v).forEach(walk); }; walk(out);
  const miss=x.vals.filter(v=>!have.has(Math.abs(v))); const got=S(out).slice(0,200);
  return !miss.length?{r:"match",got}:miss.length===x.vals.length?{r:"absent",got,why:"no number of the row in spellFx("+x.tier+")"}:{r:"mismatch",got,why:x.tier+": "+miss.join(", ")+" not in spellFx"}; }
// fixed tables (a value per Unit Size, Enemy Category, weight class, tier or resource range): PROBE[book|section] asks the sheet
// for the row's values, from its own tables or by building a character; null → no probe for this row (absent)
const lowOf=l=>{ const m=String(l).match(/^\+?([\d,]+) ~ \+?([\d,]+)/); return m?Math.min(+m[1].replace(/,/g,""),+m[2].replace(/,/g,"")):null; };
const unit=(l,a)=>a.UNITS.find(u=>u[0]===l);
const powered=(mode,inv)=>(x,a)=>{ const v=lowOf(x.label); if(v==null) return null; const A=a.h.mk("Powered","Heroine","Pussy");
  if(inv) a.h.give(A,a.E.find(e=>e.n==="Power Inverter"),{tier:["PP","MM","HP","CD"].indexOf(mode)}); else if(mode!=="PP") a.h.give(A,a.E.find(e=>e.n===x.owner&&e.b==="Soul"));
  if(mode==="MM") A.cur.mm=v; if(mode==="PP") A.cur.pp=v; a.h.go(A); return [a.compute(A).dice.ATT]; };
const PROBE={
  "Base|Direct Damage":(x,a)=>{ const u=unit(x.label,a); return u&&[u[3]]; },
  "Base|(Only Applies To Enemy Hoard)":(x,a)=>{ const u=unit(x.label,a); return u&&[u[3]]; },
  "Base|(Only Applies To Player Characters)":(x,a)=>{ const u=unit(x.label,a); return u&&[-u[3]]; },
  "Base|Enemy Category & Offensive Dice Size":(x,a)=>{ const X=a.h.mk("Horde","Enemy","Pussy"); X.enemy.cat=x.label; X.enemy.horde=true; X.enemy.members=8; a.h.go(X); const C=a.compute(X); return [C.dice.hordeOff]; },
  "Items|Item Weight & WC":(x,a)=>x.label in a.WEIGHTS?[a.WEIGHTS[x.label]]:null,
  "Base|Body Adornments":(x,a)=>x.label in a.WEIGHTS?[a.WEIGHTS[x.label]]:null,
  "Soul|Talisman Limit":(x,a)=>{ const i=a.TAL_T.indexOf(x.label); return i<0?null:[/^\+/.test(x.raw[0])?a.TAL_UP[i]:a.TAL_BASE[i]]; },
  "Base|Spell Tiers":(x,a)=>a.PK_TIERS.some(t=>t[0]===x.label)?["Single","AOE","Omni"].map(t=>a.pkCost(x.label,t,"Normal",1)):null,
  "Base|Experience Points & Level Up":(x,a)=>a.ENEMY[x.label]?[a.ENEMY[x.label].ep]:null,
  "Soul|Mana Powered":(x,a)=>powered("MM",x.owner==="Power Inverter")(x,a),
  "Soul|(Default For Heroines)":(x,a)=>powered("PP",x.owner==="Power Inverter")(x,a)}   /* Power Inverter's Pleasure Powered table */;
function probe(x,DB,app){ if(!app||!app.h) return {r:"absent",why:"page only"}; const f=PROBE[x.sec]; const got=f&&f(x,app); if(!got) return {r:"absent",why:"no probe for this row"};
  return S(got)===S(x.vals)?{r:"match",got:S(got)}:{r:"mismatch",got:S(got),why:"expected "+S(x.vals)}; }
// an upgrade row ("Fiery | Increased to +10 Attack" under Dedicated Warrior): with the upgrader, the entry adds exactly the new
// amount to the stat (with x.key null, "Bonus increased to +10": every stat the entry changes on its own)
function boost(x,DB,app){ if(!app||!app.h) return {r:"absent",why:"page only"}; const {h,E}=app;
  const ent=n=>E.find(e=>e.n===n&&e.b!=="Item"); const up=ent(x.owner); if(!up) return {r:"absent",why:"no entry "+x.owner};
  const T=E.filter(e=>e.n===x.entry&&e.b!=="Item"); if(!T.length) return {r:"absent",why:"no entry "+x.entry};   /* two entries can share a name (Flexible): the one that passes */
  let last=null; for(const t of T){ last=boostOne(x,app,up,t); if(last.r==="match") return last; } return last; }
function boostOne(x,app,up,t){ const {h}=app;
  const KEYS=["ATT","GRA","LEW","CUR","VIO","EVA","ESC","STR","RES","AP","CORR","BPD","SD","HP","MM","MR","SP"];
  const val=(L,k)=>{ TABS.length=0; ENC={groups:[],rel:{}}; const A=h.mk("Boost",up.enemy||t.enemy?"Enemy":"Heroine","Pussy"); L.forEach(e=>h.give(A,e)); h.go(A); const C=app.compute(A); return C.rolls&&C.rolls[k]?C.rolls[k].add|0:C.stats[k]|0; };
  const keys=(x.key?[x.key]:KEYS).filter(k=>val([t],k)!==val([],k)); if(!keys.length) return {r:"absent",why:x.entry+" changes no stat on its own (a Spell, or a conditional bonus)"};
  const got=keys.map(k=>[k,val([up,t],k)-val([up],k),val([t],k)-val([],k)]); const bad=got.filter(g=>g[1]!==x.n);
  return bad.length?{r:"mismatch",got:S(got),why:"with "+x.owner+": "+bad.map(g=>g[0]+" "+(g[1]>=0?"+":"")+g[1]+" (without: "+g[2]+")").join(", ")+", expected "+x.n}:{r:"match",got:S(got)}; }
// a Leave Luck To The Heavens result ("68 | +100 Attack For 1 Turn"): applied to a character who fails every Resistance Roll,
// it must do what the row says (a Status Effect named in it, the modifier, an effect lasting the turn count); a result the sheet
// only names for the GM ("apply by hand") is a mismatch
// HP / Mana / Pleasure results: [set before, read after, expected after] on the Main Body, Mana or PP
const LUCK_RES={3:[A=>{},A=>A.hp["Main Body"],()=>1],4:[A=>{},(A,C)=>C.hpOf("Main Body"),(A,C)=>Math.floor(C.maxOf("Main Body")/2)],5:[A=>A.hp["Main Body"]=5,(A,C)=>C.hpOf("Main Body"),(A,C)=>C.maxOf("Main Body")],
  6:[A=>A.hp["Main Body"]=5,(A,C)=>C.hpOf("Main Body"),(A,C)=>Math.min(C.maxOf("Main Body"),5+Math.floor(C.maxOf("Main Body")/2))],7:[A=>A.cur.mm=100,A=>A.cur.mm,()=>0],8:[A=>A.cur.mm=100,A=>A.cur.mm,()=>50],
  9:[A=>A.cur.mm=0,A=>A.cur.mm,(A,C)=>C.stats.MM],10:[A=>A.cur.mm=0,A=>A.cur.mm,(A,C)=>Math.floor(C.stats.MM/2)],36:[A=>A.cur.pp=0,A=>A.cur.pp,(A,C)=>C.ppMax],37:[A=>A.cur.pp=100,A=>A.cur.pp,()=>0]};
function luck(x,DB,app){ if(!app||!app.luckApply) return {r:"absent",why:"page only"}; const A=app.h.mk("Lucky","Heroine","Pussy"); A.manual={RES:-500}; app.h.go(A);
  const res=LUCK_RES[x.n]; if(res) res[0](A); app.h.go(A); const C0=app.compute(A);
  const before=(A.temps||[]).length, txt=String(app.luckApply(x.n,[A])||""); if(/apply by hand/.test(txt)) return {r:"mismatch",got:txt,why:"named for the GM only (apply by hand)"};
  const fx=(A.temps||[]).slice(before).concat((A.temps||[]).filter(e=>e.src==="Leave Luck To The Heavens")), bad=[];
  if(res){ app.h.go(A); const C=app.compute(A), got=res[1](A,C), want=res[2](A,C0); if(got!==want) bad.push("after: "+got+", expected "+want); }
  if(!res&&!x.status&&!x.key&&!x.turns) return {r:"absent",got:txt,why:"applied, but nothing in the row to compare"};
  if(x.status&&!A.status.some(s=>s.name===x.status)) bad.push("no "+x.status);
  if(x.key&&!fx.some(e=>(e.mods||{})[x.key]===x.v)) bad.push("no "+x.key+" "+x.v+" effect");
  if(x.turns&&!fx.some(e=>e.turns===x.turns)&&!(x.status&&A.status.some(s=>s.name===x.status&&s.turns===x.turns))) bad.push("nothing lasting "+x.turns+" turn(s)");
  return bad.length?{r:"mismatch",got:txt+" "+S(fx.map(e=>[e.name,e.turns,e.mods])),why:bad.join("; ")}:{r:"match",got:txt}; }
const BY={stat,cloth,tpl,meta,units,tier,probe,boost,luck};
function ROWCMP(x,DB,app){ try{ return (BY[x.kind]||(()=>({r:"absent",why:"unknown kind"})))(x,DB,app); }catch(err){ return {r:"mismatch",why:"error: "+(err&&err.message||err)}; } }
ROWCMP.PROBES=Object.keys(PROBE);   // the sections rows.js reads as "probe" rows
if(typeof module!=="undefined") module.exports=ROWCMP; else window.ROWCMP=ROWCMP;
})();
