// ======================= TEST HARNESS =======================
// Injected into a built sheet by runner.html (never part of the build). Gives dice and ids their own seeded sources,
// switches off rendering and saving, and exposes window.TEST:
//   TEST.list()            → scenario ids
//   TEST.run(id, detail)   → [{step, s: state hash, l: log hash, err, state?, log?}]   (detail adds the snapshots)
// Every scenario starts from an empty encounter with a seed taken from its id, so scenarios don't affect each other.
(function(){
const W=window;
const mulberry=a=>()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const fnv=s=>{ let h=0x811c9dc5; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; };
const hash=s=>fnv(s).toString(36)+"."+s.length.toString(36);
let uidN=0; W.__testUid=()=>"u"+(++uidN); W.__testRand=Math.random;
// no rendering or saving; the computed sheet still follows the active character
render=function(){ C=compute(ST); }; persist=function(){};
// the sheet's Content-Security-Policy blocks fetch in its frame; the checks that load test files fetch through the runner page
if(W.parent&&W.parent!==W) W.fetch=(...a)=>W.parent.fetch(...a);
// errors the sheet catches and only logs count as step errors too
let LOGGED=[]; { const ce=console.error.bind(console); console.error=(...a)=>{ LOGGED.push(a.map(x=>x&&x.message?x.message:String(x)).join(" ").slice(0,200)); ce(...a); }; }
// dialogs (ask / note) are answered OK straight away
const modal=document.getElementById("modal");
new MutationObserver(()=>{ if(!modal.hidden){ const b=document.getElementById("dlgOk"); if(b) b.click(); } }).observe(modal,{attributes:true,attributeFilter:["hidden"]});

// ---------- normalised snapshots ----------
// ids become #1, #2… in order of first appearance, timestamps and "_" helper fields are dropped, numbers are rounded
function canon(root){ const ids=new Map(); const seen=new WeakSet();
  const id=s=>{ if(!ids.has(s)) ids.set(s,"#"+(ids.size+1)); return ids.get(s); };
  const walk=v=>{ if(v===null||v===undefined) return null; const t=typeof v;
    if(t==="function") return undefined; if(t==="number") return Number.isFinite(v)?Math.round(v*1e6)/1e6:String(v); if(t==="boolean") return v;
    if(t==="string") return /^u\d+$/.test(v)?id(v):v.replace(/\bu\d+\b/g,m=>id(m));
    if(v instanceof Set) return walk([...v].sort());
    if(seen.has(v)) return "[cycle]"; seen.add(v);
    if(Array.isArray(v)){ const r=v.map(walk).map(x=>x===undefined?null:x); seen.delete(v); return r; }
    const o={}; for(const k of Object.keys(v).sort()){ if(k==="t"&&typeof v[k]==="number") continue; if(k[0]==="_") continue; const x=walk(v[k]); if(x!==undefined) o[k]=x; } seen.delete(v); return o; };
  return walk(root); }
function tabDigest(t){ const c=computeFor(t); const d=Object.assign({},c.dice); delete d.why; d.disabled=[...(c.dice.disabled||[])].sort();
  return {name:t.id.name,type:t.id.type,genitals:t.id.genitals,hp:Object.fromEntries(c.parts.map(p=>[p.n,[c.hpOf(p.n),c.maxOf(p.n)]])),stats:c.stats,dice:d,ppMax:c.ppMax,weight:c.weight,flags:c.flags,
    cur:t.cur,status:t.status,temps:t.temps,pen:t.pen,penMax:t.penMax,bound:t.bound,boundStr:t.boundStr,penBy:t.penBy,boundBy:t.boundBy,trk:t.trk,peApplied:t.peApplied,
    chars:t.chars,traits:t.traits,bc:t.bc,items:t.items,clothes:t.clothes,simple:t.simple,preg:t.preg,ejac:t.ejac,lvl:t.lvl,orgasms:t.orgasms,hpRaw:t.hp,hpMax:t.hpMax,
    incoming:t.incoming,prompts:(t.prompts||[]).map(p=>[p.title,p.text,(p.btns||[]).filter(Boolean).map(b=>b.label)])}; }
let logSeen=new Map();
function snapshot(){ const state=canon({active:TABS.indexOf(ST),tabs:TABS.map(tabDigest),enc:ENC});
  const log=canon(TABS.map(t=>{ const L=t.log||[], n=logSeen.get(t)||0; logSeen.set(t,L.length); return L.slice(0,Math.max(0,L.length-n)).reverse().map(e=>[e.title,e.body,e.mods]); }));
  return {state,log}; }

// ---------- building blocks ----------
const BOOKS=["Body","Soul","Physical","Magic","BCTrait","Blessing","Curse","Item"];   // Items since v0.4.11 (Item registry plan, phase 0)
const ENTRIES=(()=>{ const seen=new Set(); return E.filter(e=>BOOKS.includes(e.b)&&!seen.has(e.b+":"+e.n)&&seen.add(e.b+":"+e.n)); })();
const byId=id=>ENTRIES.find(e=>e.b+":"+e.n===id);
const entry=(n,b)=>E.find(x=>x.n===n&&(b?x.b===b:x.b!=="Item"));
// the recorded scenarios roll on without counting AP: the stop at too few AP (rollgate.js apStop) is off for them; the rules checks (W.TEST.rules) keep it
const AP_STOP=typeof apStop==="function"?apStop:null;
function reset(seed){ if(AP_STOP) apStop=()=>{}; uidN=0; W.__testRand=mulberry(seed); TABS.length=0; ENC={groups:[],rel:{}}; for(const k in AUTO) if(typeof AUTO[k]==="boolean") AUTO[k]=k!=="ruleFree"&&k!=="rmAsk"; AUTO.armorSpread="lowCD"; AUTO.orgasmAuto=false; AUTO.corrTrack=false; AUTO.rollLimit=false; if(typeof GRA_N!=="undefined") GRA_N.clear(); if(typeof MOVE_LOG!=="undefined") MOVE_LOG=[]; if(typeof META_USED!=="undefined") META_USED.clear(); if(typeof REWIND!=="undefined") for(const k in REWIND) delete REWIND[k]; logSeen=new Map(); }   // orgasmAuto is opt-in; the Offensive Roll Limit is off for the scenarios (they loop rolls), base.offRollLimit turns it on
function mk(name,type,gen){ const s=newState(); s.id.name=name; s.id.type=type; s.id.genitals=gen||"Pussy"; if(type==="Enemy"&&s.enemy) s.enemy.cat="Devil"; openTab(s,true); encNormalize(); return s; }
function give(st,e,o){ if(typeof e==="string") e=entry(e); if(!e) throw new Error("no entry"); const rec=Object.assign({id:uid(),key:e.key,tier:0,tier2:0,v:0,k:{},c:{},on:true},o||{});
  if(e.b==="Item"){ Object.assign(rec,{eq:true,qty:1},o||{}); st.items.push(rec); return rec; }
  if(e.b==="Blessing"||e.b==="Curse"){ Object.assign(rec,{str:50,temp:50,s:{},loc:"Main Body"}); st.bc.push(rec); } else (e.b==="Body"||e.b==="Soul"?st.chars:st.traits).push(rec); return rec; }
function near(a,b){ encNormalize(); const g=groupOf(a); if(g) placeIn0(b,g.id); encNormalize(); }
const go=st=>{ ST=st; C=compute(ST); };
function roll(a,b,type,o){ go(a); const R=a.roll; Object.assign(R,{type,vs:b?TAB_ID(b):"",vsPart:"Main Body",vsZone:"P",part:"",override:false,sovr:false,toxin:false,dual:false},o||{}); const n=b?(b.incoming||[]).length:0;
  doCombatRoll(); return b?(b.incoming||[]).slice(n).filter(p=>p.fromId===TAB_ID(a)):[]; }
function accept(b,L){ (L||[]).forEach(p=>{ if((b.incoming||[]).includes(p)){ go(b); ACT.incAccept({dataset:{id:p.id}}); } }); }
const hit=(a,b,type,o)=>accept(b,roll(a,b,type,o));
function sens(st,zone,extra,label,o){ go(st); Object.assign(st.roll,{zone,src:"Lewd",cloth:"auto",sovr:false},o||{}); doSensRoll(extra||0,label||"test"); st.roll.sovr=false; }
async function move(st,tg,to){ go(st); st.cur.ap=Math.max(st.cur.ap,9); const g=groupOf(tg); if(!g) return; await moveTo(st,g,to); }
const traitSpellRec=(st,n)=>st.traits.find(o=>BYKEY[o.key]&&BYKEY[o.key].n===n&&/Spell/.test(BYKEY[o.key].meta||""));

// ---------- scenario runner ----------
let OUT=null, DETAIL=false;
async function step(name,fn){ let err=""; LOGGED=[]; try{ await fn(); }catch(e){ err=String(e&&e.message||e).slice(0,200); } try{ commit(); }catch(e){ err=err||("commit: "+String(e&&e.message||e).slice(0,200)); }
  if(!err&&LOGGED.length) err="logged: "+LOGGED[0]; const snap=snapshot(); const r={step:name,s:hash(JSON.stringify(snap.state)),l:hash(JSON.stringify(snap.log))}; if(err) r.err=err; if(DETAIL){ r.state=snap.state; r.log=snap.log; } OUT.push(r); }

// the generic script: the owner fights the other character through every hook point
async function generic(e,variant){ const H=variant==="H"; const O=mk(H?"Owner":"Owner (Enemy)",H?"Heroine":"Enemy","Both"), X=mk(H?"Opponent":"Opponent (Heroine)",H?"Enemy":"Heroine","Both"); near(O,X);
  let rec=null;
  await step("setup",()=>{ rec=give(O,e); });
  await step("battle start",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); });
  await step("owner attacks",()=>hit(O,X,"ATT"));
  await step("owner attacks again",()=>{ hit(O,X,"ATT"); hit(O,X,"ATT"); });
  await step("owner is attacked",()=>hit(X,O,"ATT"));
  await step("owner grapples",()=>hit(O,X,"GRA",{vsPart:"Left Arm"}));
  await step("owner is groped",()=>hit(X,O,"LEW",{vsZone:"B"}));
  await step("owner is violated",()=>hit(X,O,"VIO",{vsZone:"P",part:"Cock"}));
  await step("owner violates",()=>hit(O,X,"VIO",{vsZone:"P",part:"Cock"}));
  await step("owner curses",()=>hit(O,X,"CUR"));
  await step("owner defends",()=>{ const L=roll(X,O,"ATT"); go(O); L.forEach(p=>{ const ch=defenseChain(p,C,O)[0]; if(ch&&ch[0]&&(O.incoming||[]).includes(p)) ACT.incDefend({dataset:{id:p.id,k:ch[0]}}); }); accept(O,L); });
  await step("sensitivity rolls",()=>{ ["P","CK","B","N","A","O","NE"].forEach(z=>sens(O,z)); });
  await step("forced orgasm & ejaculation",()=>{ sens(O,"P",70,"forced",{sovr:true,sovrD:1}); go(O); PROMPT_FN.ejacForced(-1); });
  await step("moves",async()=>{ await move(O,X,"Far"); await move(O,X,"Near"); });
  await step("entry action",()=>{ go(O); O.cur.ap=9; O.cur.mm=Math.max(O.cur.mm,999); O.cur.sp=Math.max(O.cur.sp,50); const n=e.n;
    if(ABIL[n]) useAbility(n,{t:TAB_ID(X),k:"",n:"",r:""});
    if(SR[n]&&!SR[n].spell&&hasName(O,n)) hit(O,X,"SR:"+n);
    const ts=traitSpellRec(O,n); if(ts){ hit(O,X,"TSPELL:"+ts.id,{spTier:"Major"}); }
    if(RX[n]){ const L=roll(X,O,"ATT"); go(O); L.forEach(p=>{ const r=RX[n]; if((r.has?r.has():hasName(O,n))&&r.when(p)&&(O.incoming||[]).includes(p)) ACT.incRx({dataset:{id:p.id,n}}); }); accept(O,L); } });
  await step("three turns",()=>{ for(let i=0;i<3;i++){ go(O); ACT.endTurn(); go(X); ACT.endTurn(); } });
  await step("rests",()=>{ go(O); PROMPT_FN.restHalf(); go(O); ACT.longRest(); });
  await step("battle end",()=>{ go(O); ACT.endBattle(); go(X); ACT.endBattle(); });
}

// the generic Item script: the owner carries the Item equipped (Weapon User attacks with it); Pacification Equipment is
// also placed on the opponent; then unequip / equip and drop / pick up
async function genericItem(e,variant){ const H=variant==="H"; const O=mk(H?"Owner":"Owner (Enemy)",H?"Heroine":"Enemy","Both"), X=mk(H?"Opponent":"Opponent (Heroine)",H?"Enemy":"Heroine","Both"); near(O,X);
  let rec=null; const ix=()=>O.items.indexOf(rec), wpn=()=>e.n==="Weapon User"?{weapon:rec.id}:{};
  await step("setup",()=>{ rec=give(O,e); });
  await step("battle start",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); });
  await step("owner attacks",()=>hit(O,X,"ATT",wpn()));
  await step("owner is attacked",()=>hit(X,O,"ATT"));
  await step("owner grapples",()=>hit(O,X,"GRA",{vsPart:"Left Arm"}));
  await step("owner gropes",()=>hit(O,X,"LEW",{vsZone:"B"}));
  await step("owner is groped",()=>hit(X,O,"LEW",{vsZone:"B"}));
  await step("owner violates",()=>hit(O,X,"VIO",{vsZone:"P",part:"Cock"}));
  await step("owner is violated",()=>hit(X,O,"VIO",{vsZone:"P",part:"Cock"}));
  await step("owner defends",()=>{ const L=roll(X,O,"ATT"); go(O); L.forEach(p=>{ const ch=defenseChain(p,C,O)[0]; if(ch&&ch[0]&&(O.incoming||[]).includes(p)) ACT.incDefend({dataset:{id:p.id,k:ch[0]}}); }); accept(O,L); });
  await step("sensitivity rolls",()=>{ ["P","CK","B","A","O","NE"].forEach(z=>sens(O,z)); });
  await step("placed on the opponent",()=>{ if(e.g!=="Pacification Equipment") return; go(X); X.ui.pePick={key:e.key,by:TAB_ID(O)}; ACT.peAdd(); });
  await step("opponent acts while it's on",()=>{ if(e.g!=="Pacification Equipment") return; hit(X,O,"ATT"); hit(X,O,"LEW",{vsZone:"B"}); sens(X,"P"); });
  await step("entry action",()=>{ go(O); O.cur.ap=9; O.cur.mm=Math.max(O.cur.mm,999); O.cur.sp=Math.max(O.cur.sp,50); const n=e.n;
    if(ABIL[n]) useAbility(n,{t:TAB_ID(X),k:"",n:"",r:""});
    if(SR[n]&&!SR[n].spell&&(hasName(O,n)||hasItem(O,n))) hit(O,X,"SR:"+n); });
  await step("use it",()=>{ const R=REGS[e.n]; if(!R||!R.use||ix()<0) return; go(O); O.cur.ap=9; O.cur.mm=Math.max(O.cur.mm,999); useItem(ix()); });
  await step("three turns",()=>{ for(let i=0;i<3;i++){ go(O); ACT.endTurn(); go(X); ACT.endTurn(); } });
  await step("unequip and equip",()=>{ go(O); if(ix()<0) return; O.cur.ap=9; rec.eq=false; afterBind("items."+ix()+".eq",false); rec.eq=true; afterBind("items."+ix()+".eq",true); });
  await step("drop and pick up",()=>{ go(O); if(ix()<0) return; O.cur.ap=9; rec.eq=false; rec.dropped=true; ACT.pickUp({dataset:{i:String(ix())}}); });
  await step("rests",()=>{ go(O); PROMPT_FN.restHalf(); go(O); ACT.longRest(); });
  await step("battle end",()=>{ go(O); ACT.endBattle(); go(X); ACT.endBattle(); });
}

// modifications and clothing styles (Item registry plan, phase 7): one modification on a weapon (or a clothing piece / armor
// where it belongs), or one style on a worn clothing piece, through a fight, clothing hits, turns and rests
const MOD_NAMES=()=>ITEMMODS.map(m=>m.n).concat(["Replica","Item Flux"]);
const keyOf=(n,b)=>(E.find(e=>e.n===n&&(!b||e.b===b))||{}).key;
function modSetup(n){ const curT=E.find(e=>e.b==="Curse"&&e.trait), blT=E.find(e=>e.b==="Blessing"&&e.trait);
  return {"Material Means":{material:"Metal"},"Stunning Style":{style:"Practical"},"Size Matters":{size:"Enlarged"},"Gemstone Accessory":{gem:"Medium"},"Enhanced Armory":{trait:keyOf("Full Force")},
    "Malice Infused":{trait:curT&&keyOf(curT.trait)},"Miracle Infused":{trait:blT&&keyOf(blT.trait)},"Profane":{e1:"−10 Attack",e2:"+10 Lewd"},"Sanctified":{e1:"+10 Attack",e2:"−10 Oral Sensitivity"},
    "Tsukumogami":{mode:"Endow",soul:keyOf("Inner Confidence"),soulTier:0},"Power Armor Upgrade":{battery:"Light",intP:1,intC:1},"Item Flux":{delta:2}}[n]||{}; }
const testCloth=(layer,mods)=>({id:uid(),name:"Test "+layer,layer,style:"",w:1,parts:{Chest:{cd:20,max:20},"Main Body":{cd:20,max:20}},eq:true,mods});
async function genericMod(n){ const O=mk("Owner","Heroine","Both"), X=mk("Opponent","Enemy","Both"); near(O,X); let piece=null, cloth=false;
  await step("setup",()=>{ const m=Object.assign({n},modSetup(n)); if(n==="Stunning Style"||n==="Power Armor Upgrade"){ cloth=true; piece=testCloth(n==="Power Armor Upgrade"?"Armor":"Outerwear",[m]); O.clothes.push(piece); } else { piece=give(O,entry("Weapon User","Item"),{tier:2,mods:[m]}); } });
  await step("battle start",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); });
  await step("owner attacks",()=>hit(O,X,"ATT",cloth?{}:{weapon:piece.id}));
  await step("owner is attacked",()=>hit(X,O,"ATT"));
  await step("clothing hit",()=>{ if(!cloth) return; go(O); hitCloth(piece,"Chest",10); ST.ui.hitDirect=true; hitCloth(piece,"Chest",5); ST.ui.hitDirect=false; });
  await step("sensitivity rolls",()=>{ ["P","B","NE"].forEach(z=>sens(O,z)); });
  await step("three turns",()=>{ for(let i=0;i<3;i++){ go(O); ACT.endTurn(); go(X); ACT.endTurn(); } });
  await step("rests",()=>{ go(O); PROMPT_FN.restHalf(); go(O); ACT.longRest(); });
  await step("battle end",()=>{ go(O); ACT.endBattle(); go(X); ACT.endBattle(); }); }
async function genericStyle(sty){ const O=mk("Owner","Heroine","Both"), X=mk("Opponent","Enemy","Both"); near(O,X); let piece=null;
  await step("setup",()=>{ piece=testCloth("Outerwear",[{n:"Stunning Style",style:sty}]); O.clothes.push(piece); });
  await step("battle start",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); });
  await step("owner attacks",()=>hit(O,X,"ATT"));
  await step("owner is attacked",()=>{ hit(X,O,"ATT"); hit(X,O,"LEW",{vsZone:"B"}); });
  await step("clothing hit",()=>{ go(O); hitCloth(piece,"Chest",10); ST.ui.hitDirect=true; hitCloth(piece,"Chest",5); ST.ui.hitDirect=false; O.cur.sp=0; hitCloth(piece,"Chest",30); });
  await step("sensitivity rolls",()=>{ ["P","B","NE"].forEach(z=>sens(O,z)); });
  await step("three turns",()=>{ for(let i=0;i<3;i++){ go(O); ACT.endTurn(); go(X); ACT.endTurn(); } });
  await step("rests",()=>{ go(O); PROMPT_FN.restHalf(); go(O); ACT.longRest(); });
  await step("battle end",()=>{ go(O); ACT.endBattle(); go(X); ACT.endBattle(); }); }

// hand-written scenarios for setups the generic script can't reach
const SETUPS={
  "setup:pregnancy":async()=>{ const O=mk("Mother","Heroine","Pussy"); await step("pregnant",()=>{ go(O); ACT.startBattle(); O.status.push({name:"Pregnant",turns:null}); O.preg.stage=1; O.preg.turn=0; });
    await step("turns",()=>{ for(let i=0;i<6;i++){ go(O); ACT.endTurn(); } }); },
  "setup:outfit styles":async()=>{ const O=mk("Model","Heroine","Pussy"), X=mk("Watcher","Enemy","Cock"); near(O,X); const fc=give(O,"Fashion Coordinator",{tier:14});
    await step("outfit",()=>{ O.clothes=[{id:uid(),name:"Top",layer:"Outerwear",style:"Slutty",eq:true,parts:{Chest:{cd:20,max:20}}},{id:uid(),name:"Skirt",layer:"Outerwear",style:"Slutty",eq:true,parts:{Hips:{cd:20,max:20}}}]; go(O); ACT.startBattle(); });
    await step("turn",()=>{ go(O); ACT.endTurn(); }); await step("clothing hit",()=>hit(X,O,"ATT",{vsAim:"cloth",vsClothPart:"Chest"})); await step("other style",()=>{ fc.tier=1; go(O); ACT.endTurn(); }); },
  "setup:holds and escapes":async()=>{ const O=mk("Held","Heroine","Pussy"), X=mk("Holder","Enemy","Cock"); near(O,X); await step("battle",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); });
    await step("both arms bound",()=>{ hit(X,O,"GRA",{vsPart:"Left Arm"}); hit(X,O,"GRA",{vsPart:"Right Arm"}); }); await step("escapes",()=>{ for(let i=0;i<3;i++){ go(O); O.roll.type="ESC"; O.roll.part="Left Arm"; doCombatRoll(); } });
    await step("penetrated to stage 3",()=>{ for(let i=0;i<3;i++) hit(X,O,"VIO",{vsZone:"P",part:"Cock"}); }); await step("struggle",()=>{ go(O); O.roll.type="STR"; doCombatRoll(); }); },
  "setup:curses over rests":async()=>{ const O=mk("Cursed","Heroine","Pussy"); ["Lactation","Glow","Slave"].forEach(n=>give(O,entry(n,"Curse"))); give(O,entry("Continence","Blessing"));
    await step("battle",()=>{ go(O); ACT.startBattle(); }); await step("turns",()=>{ for(let i=0;i<2;i++){ go(O); ACT.endTurn(); } }); await step("forced activations",()=>{ go(O); O.bc.forEach((o,i)=>{ if(BYKEY[o.key].b==="Curse") ACT.bcForced({dataset:{i}}); }); });
    await step("rests",()=>{ go(O); ACT.endBattle(); PROMPT_FN.restHalf(); ACT.longRest(); }); },
  "setup:single sheet landed":async()=>{ const O=mk("Solo","Heroine","Pussy"); give(O,"Mana Drip"); await step("battle",()=>{ go(O); ACT.startBattle(); });
    await step("attack, landed",()=>{ roll(O,null,"ATT"); const p=O.prompts.find(x=>x.title==="Did it land?"); if(p) PROMPT_FN.landedYes(p.btns[0].arg); }); },
  "setup:sustained spell":async()=>{ const O=mk("Caster","Heroine","Pussy"), X=mk("Target","Enemy","Cock"); near(O,X); give(O,"Unseen Hand"); const h=give(O,"Hold");
    await step("battle",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); O.cur.mm=999; }); await step("cast Hold",()=>roll(O,X,"TSPELL:"+h.id,{spTier:"Major"}));
    await step("upkeep and escapes",()=>{ for(let i=0;i<3;i++){ go(O); ACT.endTurn(); go(X); X.roll.type="ESC"; X.roll.part=""; doCombatRoll(); ACT.endTurn(); } }); },
  "setup:toxin":async()=>{ const O=mk("Poisoner","Heroine","Pussy"), X=mk("Victim","Enemy","Cock"); near(O,X); give(O,"Toxicology",{tier:0}); give(O,"Sharp Fangs");
    await step("battle",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); }); await step("poisoned bite",()=>hit(O,X,"ATT",{part:"Head",toxin:true}));
    await step("victim turns",()=>{ for(let i=0;i<2;i++){ go(X); ACT.endTurn(); const p=X.prompts.find(x=>/^Toxin/.test(x.title)); if(p) PROMPT_FN.toxStruggle(p.btns[0].arg); } }); },
  "setup:double cocked":async()=>{ const O=mk("Twin","Enemy","Cock"), X=mk("Heroine","Heroine","Pussy"); near(O,X); give(O,"Packing Heat"); give(O,"Double Cocked");
    await step("battle",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); }); await step("both holes",()=>{ hit(O,X,"VIO",{vsZone:"P",part:"Cock",dual:true}); hit(O,X,"VIO",{vsZone:"P",part:"Cock",dual:true}); }); },
  "setup:otherworldly entity":async()=>{ const O=mk("Summoner","Heroine","Pussy"), X=mk("Foe","Enemy","Cock"); near(O,X); give(O,"Otherworldly Entity"); give(O,"Inner Confidence");
    await step("battle",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); }); await step("summon",()=>{ go(O); O.cur.ap=C.stats.AP; useAbility("Otherworldly Entity",{}); });
    await step("entity attacks",()=>{ const En=TABS.find(t=>t.cur.entity); if(En) hit(En,X,"ATT"); }); await step("entity turns",()=>{ for(let i=0;i<4;i++){ const En=TABS.find(t=>t.cur.entity); if(!En) break; go(En); ACT.endTurn(); } }); },
  "setup:immortal knock-out":async()=>{ const O=mk("Immortal","Heroine","Pussy"), X=mk("Foe","Enemy","Cock"); near(O,X); give(O,"Immortal");
    await step("battle",()=>{ go(O); ACT.startBattle(); go(X); ACT.startBattle(); }); await step("heavy hits",()=>{ for(let i=0;i<3;i++){ const L=roll(X,O,"ATT"); L.forEach(p=>p.dmg=90); accept(O,L); } });
    await step("head attack",()=>hit(X,O,"ATT",{vsPart:"Head"})); await step("soul rend",()=>{ go(O); SR["Soul Rend"].land({fromId:TAB_ID(X)}); }); },
  // the six rule gaps fixed after v0.4.9: bound Hair / Horn Evasion, Long Reach, Super Mini, Bumpy Ride, Reverse Flow
  "setup:rule gaps":async()=>{ const A=mk("Beast","Enemy","Cock"), X=mk("Heroine","Heroine","Pussy"), T=mk("Tiny","Heroine","Pussy"); near(A,X);
    await step("setup",()=>{ give(A,"Exotic Meat",{tier:1}); give(X,"Long Reach"); give(X,"Horny"); give(T,"Super Mini"); give(X,entry("Reverse Flow","BCTrait"),{k:{0:2,3:1}}); [A,X,T].forEach(t=>{ go(t); ACT.startBattle(); }); });
    await step("bumpy ride",()=>hit(A,X,"VIO",{vsZone:"P",part:"Cock"}));
    await step("long reach",()=>hit(A,X,"ATT",{vsPart:"Left Arm"}));
    await step("super mini at range",()=>{ give(A,"Sharpshooter"); hit(A,T,"ATT"); });
    await step("hair and horn bound",()=>{ X.bound.Hair=true; go(X); X.roll.type="EVA"; doCombatRoll(); delete X.bound.Hair; const H=compute(X).parts.find(p=>/Horn/.test(p.n)); if(H) X.bound[H.n]=true; go(X); doCombatRoll(); }); },
  "setup:three allies":async()=>{ const A=mk("Guard","Heroine","Pussy"), B=mk("Ward","Heroine","Pussy"), X=mk("Foe","Enemy","Cock"); near(A,B); near(A,X); give(A,"Assertive"); give(A,"Possessive"); give(A,"Virtue Embodiment",{tier:5});
    await step("battle",()=>{ [A,B,X].forEach(t=>{ go(t); ACT.startBattle(); }); }); await step("curse on the ward",()=>{ const L=roll(X,B,"CUR"); go(B); L.forEach(p=>{ if(RX.Possessive.has()&&RX.Possessive.when(p)) ACT.incRx({dataset:{id:p.id,n:"Possessive"}}); }); accept(B,L); });
    await step("turns",()=>{ for(let i=0;i<2;i++) [A,B,X].forEach(t=>{ go(t); ACT.endTurn(); }); }); }
};

// ---------- the with-and-without comparison (inert.js) ----------
// An entry's scenario run as usual, then again with a "null twin" in its place: the same book, group, section and meta line
// (so weight, OD and the generic item paths match), but no data, no registry record and a name nothing in the code knows.
// Every step whose state and log match, once the entry's own key and name are written the same way, is a step where the entry
// did nothing of its own. Markers in the log ("by hand", "rule text") are collected too.
const TWIN_N="Null Twin";
const twinOf=e=>({n:TWIN_N,b:e.b,g:e.g,s:e.s,meta:e.meta,cat:e.cat,key:"TWIN|"+e.b});
const escRe=x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
async function runTwin(id){ const [eid,variant]=id.split("|"); const e=byId(eid); if(!e) return null;
  const once=async ent=>{ OUT=[]; DETAIL=true; reset(fnv(id)); try{ await (e.b==="Item"?genericItem:generic)(ent,variant); }catch(err){ OUT.push({step:"crash",err:String(err&&err.message||err)}); } TABS.length=0; ENC={groups:[],rel:{}}; return OUT; };
  const real=await once(e);
  const t=twinOf(e); BYKEY[t.key]=t; E.push(t);
  let twin; try{ twin=await once(t); } finally { E.splice(E.indexOf(t),1); delete BYKEY[t.key]; }
  const reN=new RegExp(escRe(e.n),"g"), reK=new RegExp(escRe(e.key),"g");
  const norm=x=>JSON.stringify(x===undefined?null:x).replace(reK,t.key).replace(reN,TWIN_N);
  const markers=[...new Set(real.flatMap(r=>JSON.stringify(r.log||"").match(/(by hand[^"\\]{0,80}|rule text[^"\\]{0,40}|no on-hit effects)/g)||[]))].slice(0,4);
  const steps=real.map((r,i)=>{ const w=twin[i]||{}; return {step:r.step,state:norm(r.state)!==norm(w.state),log:norm(r.log)!==norm(w.log)}; });
  return {id,e:e.n,b:e.b,steps,acts:steps.filter(x=>x.state||x.log).map(x=>x.step+(x.state?"":" (log only)")),markers,err:real.map(r=>r.err).filter(Boolean)[0]||""}; }
W.TEST={
  async twin(id){ return runTwin(id); },
  // run a hand-written script (string: async (h, id) => { … } using the helpers below) and return its step snapshots
  // ruleset checks (rules.js): an array of {id, rule, expect, got, pass}
  async rules(src,asrc){ OUT=[]; DETAIL=false; reset(fnv("rules")); if(AP_STOP) apStop=AP_STOP; const h={mk,give,near,go,roll,accept,hit,sens,move,step,entry,ST:()=>ST}; let r=[]; try{ r=await (eval("("+src+")"))(h); if(asrc) r=await (eval("("+asrc+")"))(h,r); }catch(err){ r.push({id:"crash",rule:"",expect:"",got:String(err&&err.stack||err).slice(0,300),pass:false}); } TABS.length=0; ENC={groups:[],rel:{}}; return r; },
  async custom(id,src,detail){ OUT=[]; DETAIL=!!detail; reset(fnv(id)); const h={mk,give,near,go,roll,accept,hit,sens,move,step,entry,ST:()=>ST}; try{ await (eval("("+src+")"))(h,id); }catch(err){ OUT.push({step:"crash",s:"",l:"",err:String(err&&err.message||err)}); } TABS.length=0; ENC={groups:[],rel:{}}; return OUT; },
  list(){ return ENTRIES.flatMap(e=>[e.b+":"+e.n+"|H",e.b+":"+e.n+"|E"]).concat(Object.keys(SETUPS),MOD_NAMES().map(n=>"Mod:"+n),Object.keys(STYLES).map(n=>"Style:"+n)); },
  version:APP.version,
  async run(id,detail){ OUT=[]; DETAIL=!!detail; reset(fnv(id)); try{
      if(SETUPS[id]) await SETUPS[id]();
      else if(id.startsWith("Mod:")) await genericMod(id.slice(4)); else if(id.startsWith("Style:")) await genericStyle(id.slice(6)); else { const [eid,variant]=id.split("|"); const e=byId(eid); if(!e) throw new Error("unknown scenario"); await (e.b==="Item"?genericItem:generic)(e,variant); }
    }catch(err){ OUT.push({step:"crash",s:"",l:"",err:String(err&&err.message||err)}); }
    TABS.length=0; ENC={groups:[],rel:{}}; return OUT; }
};
})();
