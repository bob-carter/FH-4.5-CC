// ======================= WHO HOLDS WHOM (penetration & binding) =======================
// The character being held stores it: st.penBy[hole]={by,name,with}, st.boundBy[limb]={by,name}.
// Rules (Base Mechanics): a character penetrating with a Cock has Evasion disabled; penetration ends when the penetrated
// character lands a Moderate+ Combat Spell or a Physical Attack dealing at least half the penetrator's BPD.
// "Defense While Grabbing & Penetrating An Opponent": Release / Interrupt / Endure / Defend, offered on incoming rolls.
const ENDURE_SRC=["Indomitable","Amorphous Blob","Draconic Spirit","Undead","Super Mode Transformation","Lead Weight","Metallic Frame","Hardened Body","Regeneration","Determined","Brace Yourself","Block"];
const DEFEND_SRC=["Mana Barrier","Mana Cocoon","Shift Phase","Magic Devour","Wall","Reverse","Stop","Portal Creation"];
const TIER_RANK={Minor:1,Moderate:2,Major:3,Monumental:4,Magnificent:5};
const STAGE_BONUS=[0,25,20,15,10,5,0];
function holdsOf(st){ const id=TAB_ID(st), out={pen:[],bind:[]};
  TABS.forEach(t=>{ if(t===st) return; for(const h in (t.penBy||{})) if(t.penBy[h]&&t.penBy[h].by===id&&(t.pen[h]|0)>0) out.pen.push({t,hole:h,with:t.penBy[h].with,stage:t.pen[h]|0});
    for(const l in (t.boundBy||{})) if(t.boundBy[l]&&t.boundBy[l].by===id&&t.bound[l]) out.bind.push({t,limb:l}); });
  return out; }
// Ejaculation chance added by the holes they're penetrating (rule ejacHole on the penetrated: Thicker Than Oatmeal, Beast Tongue)
function ejacHoleNote(st){ const L=holdsOf(st).pen.flatMap(x=>{ const r=regRule(x.t,"ejacHole"), s=x.t.cur.assShock; return [r&&r.hole===x.hole&&x.stage>=r.stage?"+"+r.pct+"% ("+r.why+")":"", s&&x.hole==="Ass"&&x.t.cur.turn<=s.turn+1?"+"+s.pct+"% (Shock Collar)":""]; }).filter(Boolean); return L.length?" "+L.join(", "):""; }
const holdsAny=st=>{ const h=holdsOf(st); return h.pen.length+h.bind.length>0; };
function cockPenetrating(st){ return holdsOf(st).pen.filter(x=>!/Tentacle|Arm|Hand|Tongue|Tail/i.test(x.with||"Cock")); }
function endPen(t,h,why){ if(!t||!(h in t.pen)) return; t.pen[h]=0; if(t.penBy) delete t.penBy[h]; t.log.unshift({title:"Penetration ended",body:h+(why?": "+why:""),turn:t.cur.turn,t:Date.now()}); }
function freeLimb(t,l){ t.bound[l]=false; if(t.boundStr) delete t.boundStr[l]; if(t.boundBy) delete t.boundBy[l]; }
function releaseAll(st,onlyTarget){ const h=holdsOf(st); let n=0;
  h.pen.forEach(x=>{ if(!onlyTarget||x.t===onlyTarget){ endPen(x.t,x.hole,"released by "+tabName(st)); n++; } });
  h.bind.forEach(x=>{ if(!onlyTarget||x.t===onlyTarget){ freeLimb(x.t,x.limb); n++; } }); return n; }
// Release bonus: limbs bound (+5 each, max +25) and the deepest penetration stage reached
function releaseBonus(st){ const h=holdsOf(st); const limbs=Math.min(25,5*h.bind.length); const stage=h.pen.reduce((a,x)=>Math.max(a,STAGE_BONUS[x.stage]||0),0); return limbs+stage; }
const hasAnyName=(st,L)=>L.filter(n=>hasName(st,n)||(n==="Armor Piece"&&(st.clothes||[]).some(c=>c.eq!==false&&c.layer==="Armor")));
// attacker A hit defender D: does it end D's penetration of A?
function penInterruptCheck(D,A,p,dmg){
  const mine=holdsOf(D).pen.filter(x=>x.t===A&&!releaseBlocked(A,x.hole,TAB_ID(D))); if(!mine.length) return "";
  if(p.defended) return " · penetration kept (Defend)";
  const dC=computeFor(D); const half=fl((dC.stats.BPD|0)/2); const tier=p.type==="SPELL"?(TIER_RANK[(p.label.match(/Combat Spell (\w+)/)||[])[1]]||0):0;
  const endure=hasAnyName(D,ENDURE_SRC.concat(["Armor Piece"]));
  let ends;
  if(endure.length){ D.cur.endureMod=(D.cur.endureMod|0)+(tier===2?1:0); ends=tier>=3||D.cur.endureMod>=2||(p.type!=="SPELL"&&dmg>=(dC.stats.BPD|0)); if(!ends) return " · penetration kept (Endure: "+endure[0]+")"; }
  else ends=tier>=2||(p.type!=="SPELL"&&dmg>=half);
  if(!ends) return " · penetration continues (needs "+(p.type==="SPELL"?"a Moderate+ Spell":half+"+ damage")+")";
  mine.forEach(x=>endPen(A,x.hole,"interrupted by an attack on "+tabName(D))); D.cur.endureMod=0; return " · "+tabName(D)+"'s penetration of "+tabName(A)+" ended";
}
// defender-side option buttons for an incoming roll
function holdOptions(p){ if(!holdsAny(ST)) return "";
  const h=holdsOf(ST); const fromHeld=h.pen.concat(h.bind).some(x=>TAB_ID(x.t)===p.fromId); const bonus=releaseBonus(ST);
  const end=hasAnyName(ST,ENDURE_SRC.concat(["Armor Piece"])), def=hasAnyName(ST,DEFEND_SRC);
  let b=`<span class="hopt"><b class="tiny">While holding:</b> <button class="sm" data-a="incRelease" data-id="${p.id}" title="Let go of everyone you are binding or penetrating, regain Evasion and roll it with +${bonus}">Release + Evasion (+${bonus})</button>`;
  if(fromHeld&&!p.interrupted) b+=["ATT","GRA","LEW","VIO"].map(k=>`<button class="sm" data-a="incInterrupt" data-id="${p.id}" data-k="${k}" title="Interrupt with an Offensive Roll (costs AP); success stops their action">Interrupt: ${RNAME[k]}</button>`).join("");
  if((p.type==="ATT"||p.type==="SPELL")&&def.length&&!p.defended) b+=`<button class="sm" data-a="incDefendHold" data-id="${p.id}" title="${esc(def.join(", "))}: take it without the penetration ending">Defend (${esc(def[0])})</button>`;
  if((p.type==="ATT"||p.type==="SPELL")&&end.length) b+=`<span class="tiny muted" title="Endure: penetration only ends to two Moderate Spells, one Major+ Spell, or Physical damage ≥ your BPD">Endure (${esc(end[0])}) applies automatically</span>`;
  return b+`</span>`; }
function holdsHTML(){ const h=holdsOf(ST); const by=Object.keys(ST.penBy||{}).filter(k=>ST.penBy[k]&&(ST.pen[k]|0)>0), bb=Object.keys(ST.boundBy||{}).filter(k=>ST.boundBy[k]&&ST.bound[k]);
  if(!h.pen.length&&!h.bind.length&&!by.length&&!bb.length) return "";
  return `<div class="small" style="margin-top:6px">${by.map(k=>`<div>🔻 <b>${esc(k)}</b> penetrated by <b>${esc(ST.penBy[k].name)}</b> (${esc(ST.penBy[k].with||"Cock")}), Stage ${ST.pen[k]}</div>`).join("")}${bb.map(k=>`<div>🔻 <b>${esc(k)}</b> bound by <b>${esc(ST.boundBy[k].name)}</b></div>`).join("")}
    ${h.pen.map(x=>`<div>▶ Penetrating <b>${esc(tabName(x.t))}</b>'s ${esc(x.hole)} with ${esc(x.with||"Cock")} (Stage ${x.stage}) <button class="sm" data-a="releaseHold" data-id="${TAB_ID(x.t)}" data-k="pen:${esc(x.hole)}">Release</button></div>`).join("")}${h.bind.map(x=>`<div>▶ Binding <b>${esc(tabName(x.t))}</b>'s ${esc(x.limb)} <button class="sm" data-a="releaseHold" data-id="${TAB_ID(x.t)}" data-k="bind:${esc(x.limb)}">Release</button></div>`).join("")}
    ${cockPenetrating(ST).length?'<div class="warnline">Evasion disabled while penetrating with a Cock.</div>':""}</div>`; }
const HOLD_ACT={
  releaseHold(el){ const t=tabOf(el.dataset.id); if(!t) return; const [kind,k]=el.dataset.k.split(":"); if(kind==="pen"){ const rb=releaseBlocked(t,k,TAB_ID(ST)); if(rb){ note(rb); return; } } if(kind==="pen") endPen(t,k,"released by "+tabName(ST)); else freeLimb(t,k); log("Released",tabName(t)+"'s "+k); commit(); },
  incRelease(el){ const p=(ST.incoming||[]).find(x=>x.id===el.dataset.id); if(!p) return; const bonus=releaseBonus(ST); const n=releaseAll(ST); log("Released "+n+" hold"+(n>1?"s":""),"Evasion regained · +"+bonus+" to this Evasion Roll"); C=compute(ST);
    const R=ST.roll, keepSit=R.sit; R.sit=(+R.sit||0)+bonus; ENC_ACT.incDefend({dataset:{id:p.id,k:"EVA"}}); R.sit=keepSit; },
  incDefendHold(el){ const p=(ST.incoming||[]).find(x=>x.id===el.dataset.id); if(!p) return; p.defended=true; ENC_ACT.incAccept(el); },
  incInterrupt(el){ const p=(ST.incoming||[]).find(x=>x.id===el.dataset.id); if(!p) return; const k=el.dataset.k, R=ST.roll, att=tabOf(p.fromId);
    const keep={type:R.type,vs:R.vs,part:R.part}; R.type=k; R.vs=""; const prev=R.lastC; doCombatRoll(); Object.assign(R,keep); p.interrupted=true;
    if(R.lastC===prev){ commit(); return; } let t=R.lastC.total; if(k==="VIO"&&regBoost(ST,"girthyInterrupt")) t*=2; const win=ST.id.type==="Enemy"?t>p.total:t>=p.total;
    if(!win){ log("Interrupt failed",RNAME[k]+" "+t+" vs "+p.total+": you can still Endure, Defend, contest or accept"); commit(); return; }
    takeIncoming(p.id); let extra="";
    if(att&&k==="GRA"){ const limb=att&&computeFor(att).parts.some(x=>x.n===p.using)?p.using:(computeFor(att).parts.find(x=>/Arm/.test(x.n))||{}).n; if(limb){ att.bound[limb]=true; att.boundStr=att.boundStr||{}; att.boundStr[limb]=50+((C.stats.BPD|0)-(computeFor(att).stats.BPD|0)); att.boundBy=att.boundBy||{}; att.boundBy[limb]={by:TAB_ID(ST),name:tabName(ST)}; extra=" · "+tabName(att)+"'s "+limb+" Bound"; } }
    if(att&&(k==="LEW"||k==="VIO")){ att.prompts=att.prompts||[]; att.prompts.push({id:uid(),title:"Interrupted by "+tabName(ST),text:"Your action was interrupted with a "+RNAME[k]+" Roll: make an additional Sensitivity Roll.",btns:[{label:"Roll Sensitivity",fn:"sensAgain",cls:"alt"}]}); extra=" · "+tabName(att)+" must make an extra Sensitivity Roll"; }
    log("Interrupted "+p.from+"'s "+p.label,RNAME[k]+" "+t+" vs "+p.total+": action stopped"+extra); tellAttacker(p,"Interrupted by "+tabName(ST)+" ("+RNAME[k]+" "+t+")"+extra); commit(); }
};
