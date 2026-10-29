// ======================= TECH AND MANA BATTERIES (v0.5.10.0) =======================
// Tech that runs on a Mana Battery apart from the character's Mana: Transformative Mech Suit's Full Mech Mode (its Internal
// Battery: o.bat on the Characteristic's row, its size o.batW) and Power Armor (an Armor Piece with the Power Armor Upgrade and a
// Mana Battery: its Mana in c.gemMM, full when unset, up to the battery's size). Every roll made with the Tech running costs battery Mana (Full Mech 10, and 10 per change of Position;
// Power Armor 5); at 0 the Tech shuts down (Full Mech drops to Compact Mode; Power Armor deactivates until recharged).
// Shared by both: the cost multiplier (techX: the batteryX flags of Nitro Charge ×2, Energy Conserver ½, a Power Armor virus ×4,
// Resource Mismanagement ×2), C.O.C.B.L.O.C (st.coc: "" Manual, "assist", "auto"), the Elemental power source (two Kinesis
// groups' Mana costs halved) and recharging on a Short or Long Rest.
const MECH_BAT=[["Feathery",0,500],["Light",1,1000],["Medium",2,2000],["Heavy",4,3000],["Cumbersome",8,4000],["Leaden",16,5000]];
const TECH_SRC={Fulgur:["Magnokinesis","Telepathy"],Incendium:["Erokinesis","Transmutation"],Glacialis:["Mana Barrier","Chronokinesis"],Terra:["Gyrokinesis","Polymorphism"],
  Ventus:["Motokinesis","Tychokinesis"],Nympha:["Vitakinesis","Hemokinesis"],Sacratus:["Spatiokinesis","Lactokinesis"],Malignus:["Umbrakinesis","Hallucikinesis"]};
const COC_MODES=[["","Manual"],["assist","Assisted (+100 Mana: a failed Barrier Roll still protects)"],["auto","Automatic (Evasion disabled; blocks every Offensive Roll for its total + 25 Mana)"]];
const mechRec=st=>st&&recOf(st,"Transformative Mech Suit");
const mechFull=st=>{ const o=mechRec(st); return !!o&&(o.tier|0)===1; };
const mechCap=o=>(MECH_BAT[o.batW|0]||MECH_BAT[0])[2];
const paOf=o=>(o.mods||[]).find(m=>m&&m.n==="Power Armor Upgrade");
const paPieces=st=>(st.clothes||[]).filter(c=>c.eq!==false&&paOf(c));
const paBatteries=st=>paPieces(st).filter(c=>paOf(c).battery);
const paCap=c=>(BATTERIES.find(b=>b[0]===paOf(c).battery)||[0,0,0])[2];
const paMM=c=>c.gemMM==null?paCap(c):Math.max(0,c.gemMM|0);
// Power Armor runs while a battery piece is equipped, holds Mana and isn't shut down
const paOn=st=>!(st.cur&&st.cur.paOff)&&paBatteries(st).some(c=>paMM(c)>0);
const techOn=st=>mechFull(st)||paOn(st);
const techX=st=>fxList(st).reduce((a,t)=>a*((t.flags&&t.flags.batteryX)||1),1);
const techMM=st=>mechFull(st)?(mechRec(st).bat|0):paBatteries(st).reduce((a,c)=>a+paMM(c),0);
// spend battery Mana (× techX); returns false (and spends nothing) when there isn't enough
function techSpend(st,n,why){ n=Math.ceil(n*techX(st)); if(n<=0) return true; if(techMM(st)<n) return false;
  if(mechFull(st)){ const o=mechRec(st); o.bat=(o.bat|0)-n; return true; }
  let left=n; for(const c of paBatteries(st)){ const x=Math.min(paMM(c),left); c.gemMM=paMM(c)-x; left-=x; if(!left) break; } return true; }
// a battery at 0: Full Mech drops to Compact Mode, Power Armor deactivates
function techShutdown(st,notes){ if(mechFull(st)&&!(mechRec(st).bat>0)){ mechRec(st).tier=0; mechSync(st,mechRec(st)); notes.push("Full Mech Mode shut down: the Internal Battery is empty"); }
  if(paPieces(st).length&&!st.cur.paOff&&!paBatteries(st).some(c=>paMM(c)>0)){ st.cur.paOff=1; notes.push("Power Armor deactivated: no Mana in its batteries"); } }
// a roll or a move with Tech running
function techCharge(st,what){ if(!techOn(st)) return ""; const n=mechFull(st)?10:5, N=[]; const ok=techSpend(st,n,what); if(!ok){ const o=mechRec(st); if(mechFull(st)) o.bat=0; else paBatteries(st).forEach(c=>c.gemMM=0); }
  techShutdown(st,N); return " · "+(ok?(mechFull(st)?"Full Mech":"Power Armor")+" −"+Math.ceil(n*techX(st))+" battery Mana ("+what+")":"battery empty")+(N.length?" · "+N.join(" · "):""); }
// the Elemental power source: [element] for Full Mech (its row) or Power Armor (the battery's modification)
const techSrc=st=>mechFull(st)?(mechRec(st).src||""):paOn(st)?((paBatteries(st).map(paOf).find(m=>m.source)||{}).source||""):"";

// ---- Mech Mode as a second transformation track (forms.js keeps Henshin's states; this one keeps Compact / Full Mech)
// Henshin's model: clothing and items carry over between the Modes unless ticked "only in this Mode" (x.mechOnly, its own flag so
// a Henshin tick doesn't swap here); a ticked piece stays with the Mode it was ticked in (Integrated items: tick them in Full Mech).
// Height Characteristics are always per Mode (the first visit copies the other Mode's). Entering Full Mech doubles current HP (Max
// HP ×2 is in the Mode's data); leaving halves it (rounded up); the small Heights are switched off while in Full Mech.
const MECH_SMALL=["Mini","Shorty","Petite","Side Step","Lost In The Crowd","Ankle Biter"];
const MECH_F=["chars","clothes","items"], mechOwn=(f,x)=>f==="chars"?(BYKEY[x.key]||{}).g==="Height":!!x.mechOnly;
function mechSwap(st,o,to){ const S=o.snap||{}, out={};
  MECH_F.forEach(f=>{ out[f]=(st[f]||[]).filter(x=>mechOwn(f,x)); st[f]=(st[f]||[]).filter(x=>!mechOwn(f,x)); });
  // the other Mode's own pieces; the first time in a Mode, a copy of this one's Height (so each Mode has its own)
  MECH_F.forEach(f=>{ st[f]=st[f].concat(S[to]?S[to][f]||[]:f==="chars"?JSON.parse(JSON.stringify(out[f])).map(x=>Object.assign(x,{id:uid()})):[]); });
  o.snap=Object.assign({},S,{[1-to]:out}); delete o.snap[to]; o.mechV2=1;
  st.chars.forEach(x=>{ const e=BYKEY[x.key]; if(e&&MECH_SMALL.includes(e.n)){ if(to===1&&x.on!==false){ x.on=false; x.mechOff=1; } else if(to===0&&x.mechOff){ x.on=true; delete x.mechOff; } } });
  // current HP doubles entering Full Mech and halves (rounded up) leaving it; a part at full stays full
  Object.keys(st.hp||{}).forEach(p=>{ const v=st.hp[p]; if(typeof v==="number") st.hp[p]=to===1?v*2:Math.ceil(v/2); }); }
// saves from v0.5.10.0: each Mode's clothing was kept whole, and Integrated items (mechInt) were stored apart in Compact
function mechMigrate(st,o){ if(o.mechStore){ (o.snap=o.snap||{})[1]=o.snap[1]||{}; o.snap[1].items=(o.snap[1].items||[]).concat(o.mechStore.map(x=>Object.assign(x,{mechOnly:true}))); delete o.mechStore; }
  st.items.forEach(x=>{ if(x.mechInt){ x.mechOnly=true; delete x.mechInt; } });
  if(!o.mechV2&&o.snap&&Object.keys(o.snap).length){ Object.values(o.snap).forEach(s=>(s.clothes||[]).forEach(c=>c.mechOnly=true)); st.clothes.forEach(c=>c.mechOnly=true); o.mechV2=1; } }
// the Mode on the row changed (the switch ability, the tier picker, or a shutdown): swap once
function mechSync(st,o){ if(o.mechStore||o.snap&&!o.mechV2||st.items.some(x=>x.mechInt)) mechMigrate(st,o); const t=o.tier|0; if(o.mode==null){ o.mode=t; return; } if(o.mode===t) return; o.mode=t; mechSwap(st,o,t); }

// Full Mech Mode pays every Mana cost from its Internal Battery, never the character
{ const mh=manaHave; manaHave=function(st){ return mechFull(st)?Math.max(0,mechRec(st).bat|0):mh.apply(this,arguments); }; }
{ const ms=manaSpend; manaSpend=function(st,n){ if(!mechFull(st)) return ms.apply(this,arguments); const o=mechRec(st); o.bat=Math.max(0,(o.bat|0)-Math.max(0,n|0)); }; }
