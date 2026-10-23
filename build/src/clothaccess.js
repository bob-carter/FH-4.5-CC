// ======================= TARGETING CLOTHING =======================
// A clothing part can only be attacked while no worn, intact, non-displaced piece of a higher layer covers that body part
// (shorts shield the panties under them). Dress Malfunction displaces a part (or a whole piece): it keeps its CD but stops
// covering, exposing what is under it. Armor can't be displaced.
const LAYER_RANK={Underwear:0,Outerwear:1,Overwear:2,Armor:2};
const CLOTH_PEN={Head:-40,Shoulders:-5,"R Upper Arm":-5,"R Lower Arm":-5,"L Upper Arm":-5,"L Lower Arm":-5,Chest:0,Stomach:0,Genitalia:0,Ass:0,Hips:-10,"R Upper Leg":-10,"R Lower Leg":-10,"L Upper Leg":-10,"L Lower Leg":-10};
function clothDisp(c,p){ return c.layer!=="Armor"&&!!(c.displaced||(c.parts[p]&&c.parts[p].disp)); }
function clothBlocks(c,p){ return c.eq!==false&&!!c.parts[p]&&!clothDisp(c,p)&&(effCd(c,p)>0||!!(STYLES[styleOf(c)]||{}).covered); }
function coveredBy(st,c,p){ const r=LAYER_RANK[c.layer]|0; return (st.clothes||[]).find(o=>o!==c&&(LAYER_RANK[o.layer]|0)>r&&clothBlocks(o,p))||null; }
function clothAccessible(st,c,p){ return c.eq!==false&&!!c.parts[p]&&!coveredBy(st,c,p); }
function accessibleParts(st,c){ return Object.keys(c.parts).filter(p=>clothAccessible(st,c,p)&&effCd(c,p)>0); }
function partStatus(st,c,p){ if(c.eq===false) return "not worn"; if(effCd(c,p)<=0) return "destroyed"; const o=coveredBy(st,c,p); if(o) return "under "+o.name; return clothDisp(c,p)?"displaced":"outermost"; }
// hit every exposed part of a piece (or one part); returns the result messages
function hitClothParts(c,parts,amt){ const out=[]; parts.forEach(p=>{ hitCloth(c,p,amt); out.push(ST.ui.lastHit); }); ST.ui.lastHit=out.join(" · "); return out; }

// The clothing an attack on body part p actually hits: the outermost reachable piece with CD left there.
// A displaced piece is pulled aside, so whatever is under it takes the hit if there is something.
function outerPieceAt(st,p){ const L=(st.clothes||[]).filter(c=>c.eq!==false&&c.parts[p]&&effCd(c,p)>0&&clothAccessible(st,c,p));
  L.sort((a,b)=>(clothDisp(a,p)-clothDisp(b,p))||((LAYER_RANK[b.layer]|0)-(LAYER_RANK[a.layer]|0))); return L[0]||null; }
function clothTargetParts(st){ return CLOTH_PARTS.filter(p=>st.simpleCloth?!!simpleTop(st,p):!!outerPieceAt(st,p)); }
function clothPartLabel(st,p){ if(st.simpleCloth) return p+" · "+simpleTop(st,p)+" ("+(CLOTH_PEN[p]||0)+")"; const c=outerPieceAt(st,p); return p+" — "+c.name+" ("+effCd(c,p)+"/"+effMax(c,p)+" CD"+(clothDisp(c,p)?", displaced":"")+") · "+(CLOTH_PEN[p]||0); }

// ---- attacker controls (single target): aim at the body or at the clothing on a body part
function canAimCloth(){ const t=ST.roll.type; return t==="ATT"||t.startsWith("SPELL:")||(t==="LEW"&&regRule(ST,"lewdAimsCloth")); }
function clothAimControls(t){
  const R=ST.roll; if(!canAimCloth()) return "";
  let h=`<div><label>Aim at</label>${sel("roll.vsAim",[["body","Their body"],["cloth",R.type==="LEW"?"Their clothing (Dress Malfunction)":"Their clothing"]],R.vsAim||"body")}</div>`;
  if(R.vsAim!=="cloth") return h;
  const parts=clothTargetParts(t); if(!parts.includes(R.vsClothPart)) R.vsClothPart=parts[0]||"";
  h+=`<div style="flex:2"><label>Clothing on body part</label>${parts.length?sel("roll.vsClothPart",parts.map(p=>[p,clothPartLabel(t,p)]),R.vsClothPart):'<input disabled value="Nothing is covered">'}</div>`;
  if(parts.length&&!t.simpleCloth) h+=`<div class="shrink"><label>&nbsp;</label>${chk("roll.vsWhole",R.vsWhole,R.type==="LEW"?"Whole piece":"Total CD (whole piece)")}</div>`;
  return h;
}
function clothAimNote(t){ const R=ST.roll; if(R.vsAim!=="cloth"||!canAimCloth()) return "";
  const c=!t.simpleCloth&&R.vsClothPart?outerPieceAt(t,R.vsClothPart):null;
  return `<div class="tiny muted" style="margin-top:2px">The attack lands on the outermost clothing on that body part${c?" (now: "+esc(c.name)+")":""}; what's underneath can only be hit once it's destroyed or displaced. ${R.vsWhole?"Total CD: every exposed part of that piece takes the hit (the rules reserve this for AOE and Omni attacks); no body-part penalty.":"Single-target: the body part's penalty applies."} ${R.type==="LEW"?"Dress Malfunction displaces it instead of damaging it (Armor can't be displaced).":"SP absorbs the hit first unless the target bypasses SP."}</div>`; }
function clothAimPenalty(){ const R=ST.roll; if(R.vsAim!=="cloth"||!canAimCloth()) return null; return R.vsWhole?0:(CLOTH_PEN[R.vsClothPart]||0); }
function clothPayload(t){ const R=ST.roll; if(R.vsAim!=="cloth"||!canAimCloth()||!R.vsClothPart) return null;
  const c=t.simpleCloth?null:outerPieceAt(t,R.vsClothPart);
  return {simple:!!t.simpleCloth,part:R.vsClothPart,whole:!t.simpleCloth&&!!R.vsWhole,dress:R.type==="LEW",name:t.simpleCloth?(simpleTop(t,R.vsClothPart)||"clothing"):(c?c.name:"clothing")}; }
function clothOutText(p){ const k=p.cloth; const where=k.whole?"every exposed part of the clothing on "+k.part+" ("+k.name+")":"the clothing on "+k.part+" ("+k.name+")";
  return k.dress?"Dress Malfunction: "+where+" displaced":(p.dmg|0)+" damage to "+where+" (SP absorbs it first)"; }
// defender accepts a roll aimed at the clothing on a body part (resolved against what covers it now)
function clothAccept(p){ const k=p.cloth;
  if(k.simple){ const L=simpleTop(ST,k.part); if(!L) return k.part+" is no longer covered"; ST.simple[L]=ST.simple[L]||{};
    if(k.dress){ ST.simple[L][k.part]="Removed"; return L+" on "+k.part+" displaced (marked Removed)"; }
    if(ST.cur.sp>0&&!ST.ui.hitDirect){ const b=ST.cur.sp; ST.cur.sp=Math.max(0,b-(p.dmg|0)); let x=""; const A=tabOf(p.fromId); if(A&&regRule(ST,"fauxPas")){ const n=b-ST.cur.sp; const n2=n*(regBoost(ST,"fauxPasDouble")?2:1); A.cur.sp=Math.max(0,A.cur.sp-n2); x=" · Social Faux Pas: "+p.from+" −"+n2+" SP"; } return "SP "+b+"→"+ST.cur.sp+" absorbed the hit"+x; }
    ST.simple[L][k.part]="Destroyed"; return L+" on "+k.part+" Destroyed"; }
  const c=outerPieceAt(ST,k.part); if(!c) return "Nothing covers "+k.part+" any more";
  if(k.dress){ if(c.layer==="Armor") return "Armor can't be displaced"; const P=k.whole?accessibleParts(ST,c):[k.part]; P.forEach(pp=>c.parts[pp].disp=true); return c.name+" displaced ("+P.join(", ")+")"; }
  HIT_FROM=p; try{ return hitClothParts(c,k.whole?accessibleParts(ST,c):[k.part],p.dmg|0).join(" · "); } finally{ HIT_FROM=null; }
}
let HIT_FROM=null; // the incoming roll currently hitting clothing (set by clothAccept)
// Social Faux Pas: whoever drains their SP loses the same amount
function fauxPas(n){ const A=HIT_FROM&&tabOf(HIT_FROM.fromId); if(!A||!n||!regRule(ST,"fauxPas")) return ""; const n2=n*(regBoost(ST,"fauxPasDouble")?2:1); A.cur.sp=Math.max(0,A.cur.sp-n2); return " · Social Faux Pas: "+HIT_FROM.from+" −"+n2+" SP"; }
const CLOTHAIM_ACT={
  fixDisplaced(el){ const c=ST.clothes[+el.dataset.i]; if(!c) return; c.displaced=false; for(const p in c.parts) delete c.parts[p].disp; if(ST.cur.ap>0) ST.cur.ap--; log("Clothing fixed",c.name+" put back in place · −1 AP"); commit(); }
};
