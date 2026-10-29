// ======================= REGISTRY: SHARED HELPERS =======================
// Small helpers several records use. Entry-specific helpers sit above their record in the book files.
const recOf=(st,n)=>st.chars.concat(st.traits).find(o=>o.on!==false&&BYKEY[o.key]&&BYKEY[o.key].n===n);
// Items (Item registry plan): the record's static `item` properties, and lookups by name over the equipped copies
function itemRec(e){ const R=e&&REGS[e.n]; return (R&&R.item)||{}; }
function itemIs(o,flag){ return !!itemRec(o&&BYKEY[o.key])[flag]; }
function itemsNamed(st,n){ return (st.items||[]).filter(o=>itemActive(o)&&BYKEY[o.key].n===n); }
function hasItem(st,n){ return itemsNamed(st,n).length>0; }
function itemCount(st,n){ return itemsNamed(st,n).reduce((a,o)=>a+(o.qty||1),0); }
// the Item that plays a role (found:"weapon" …) for code that hands one out
function itemFor(role){ const n=Object.keys(REGS).find(k=>REGS[k].item&&REGS[k].item.found===role); return n||""; }
// does a record do anything the sheet runs (not only static Item properties)? "By hand" is offered only then
function regActs(R){ return !!R&&Object.keys(R).some(k=>!["name","order","orders","note","item","proficiency","boosts","boostKey"].includes(k)); }
// an Item's own events and Use (only its own record; "by hand" skips them)
// o.vanish (materialized: Armory Creation): dropped, unequipped or destroyed, it is gone for good
function itemEvent(st,o,ev,...a){ if(!o||o.manual) return; if(o.vanish&&["unequip","dropped","destroyed"].includes(ev)){ const i=st.items.indexOf(o); if(i>=0) st.items.splice(i,1); return itemName(o)+" vanishes (materialized)"; } const e=BYKEY[o.key]||{}, R=REGS[e.n]; if(!R) return; if(typeof R[ev]==="function") return regSafe(R,ev,()=>R[ev](st,o,...a));
}
const recsOf=(st,n)=>st.chars.concat(st.traits).filter(o=>o.on!==false&&BYKEY[o.key]&&BYKEY[o.key].n===n);
const condLabel=(o,start)=>{ const e=BYKEY[o.key]; const c=entryConds(e,o,false).find(c=>c[0].startsWith(start)); return c?c[0]:null; };
const setCond=(o,start,v)=>{ const l=condLabel(o,start); if(!l) return; o.c=o.c||{}; o.c[l]=!!v; };
const zoneCovered=(st,z)=>{ const c=computeFor(st).cov.parts[ZONE_PART[z]]; return !!(c&&c.covered); };
const elemOf=n=>String(n).split(":")[0].trim();
const DICE_STEPS=[200,100,75,50,25,10];
const diceDown=(d,n)=>{ let i=DICE_STEPS.indexOf(d); if(i<0) i=DICE_STEPS.findIndex(x=>x<=d); i+=n; return i>=DICE_STEPS.length?0:DICE_STEPS[i]; };
const ALL_ROLLS=["ATT","GRA","LEW","CUR","VIO","EVA","ESC","STR","RES","BAR","SHD"];
const ROLL_KEY=/^(ATT|GRA|LEW|CUR|VIO|EVA|ESC|STR|RES|BAR|SHD|OFF|REACT|C5|CORE)$/;
const isRollMod=k=>{ const p=parseKey(k); return p.op==="+"&&ROLL_KEY.test(p.k); };
const spMaxOf=st=>computeFor(st).stats.SP|0;
// t makes a Sensitivity Roll now (as the active character); returns the Mana it cost them (Suckle, Refresh)
function sensManaLost(t,zone,label){ const pS=ST, pC=C; ST=t; C=compute(t); const b=t.cur.mm|0; try{ sensAs(t,zone,0,label); } finally{ const lost=Math.max(0,b-(t.cur.mm|0)); ST=pS; C=pC; return lost; } }
// pull t one step closer to st: Far → Near (into their Group), Distant → Far (a Group of their own, Far from st's)
function pullStep(st,t){ const rg=rangeBetween(st,t), g=groupOf(st); if(rg==="Near"||rg==="Self") return rg; if(rg==="Far"){ if(g) placeIn(t,g.id); return "Near"; }
  placeIn(t,"new"); encNormalize(); const tg=groupOf(t); if(tg&&g) ENC.rel[relKey(tg.id,g.id)]="Far"; return "Far"; }
// the extraQuiet rule may be a condition (Padded Paws: Grounded, Paws exposed)
const quietOn=t=>{ let q=regRule(t,"extraQuiet"); if(typeof q==="function") q=q(t); return !!q; };
// SP gains go through the spGain calls (Style Is Substance: Flavor of the Moment)
// addSP: a gain never lowers SP that is already above its max
const addSP=(st,n,why)=>{ if(typeof n==="number"&&REG_N){ n=regReduce("spGain",st,n,why); if(!n) return; } const mx=spMaxOf(st); const b=st.cur.sp|0; st.cur.sp=Math.max(b,n==="max"?mx:Math.min(mx,b+n)); if(st.cur.sp!==b) (st.log=st.log||[]).unshift({title:why,body:"SP "+b+" → "+st.cur.sp,turn:st.cur.turn,t:Date.now()}); };
const rollInfoType=info=>info.spell?"SPELL":info.key;
// a hit that landed: an Attack / a Spell / a Physical roll
const hitIsAtt=p=>p.type==="ATT"&&!p.textSpell, hitIsSpell=p=>p.type==="SPELL"||!!p.textSpell, hitIsPhys=p=>["ATT","GRA","LEW","VIO"].includes(p.type)&&!p.textSpell;
// a free follow-up action next turn (Weapon Mastery, Molester …)
function freeNext(A,k,label){ const F=A.cur.freeNext=A.cur.freeNext||{}; F[k]=(F[k]|0)+1; return label+": a free "+(RNAME[k]||"Spell")+" next turn"; }
// the Shadow made by Shadow Puppetry
const shadowOf=st=>TABS.find(t=>t.id&&t.id.name==="Shadow of "+tabName(st));
// Spells that help an ally (Soteriology, Tribute)
const HELP_SPELLS=["Cleanse","Purify","Purge","Revive","Detox"];
// the roll being set up: a Spell (Combat Spell, Magic Trait Spell or Mana Barrier) / a Physical Attack
const rollIsSpell=()=>{ const t=ST.roll.type||""; return t.startsWith("SPELL:")||t.startsWith("TSPELL:")||t==="BAR"; };
const physAttack=()=>ST.roll.type==="ATT"&&!curTraitSpell();
// a Characteristic that turns into another (Clean Conscience → Perverted Thoughts, Starry → Jaded)
// Defeat Condition (Base Mechanics): Main Body at 0 HP; Heroines also need 1000+ PP or an Ejaculation (in Refractory)
// a character converted to another side (Heroic Brainwashing, Heroine Fallen): Short-Term ends at the converter's Defeat,
// Long-Term at their own, Permanent never (convEnd checks at each End Turn)
const CONV_MODES=["Short-Term","Long-Term","Permanent"];
function convertTo(t,by,mode,src){ if(!t.conv) t.conv={was:t.side||null}; Object.assign(t.conv,{by:TAB_ID(by),mode:mode||"Short-Term",src}); t.side=sideOf(by); return "now on "+tabName(by)+"'s side ("+t.conv.mode+")"; }
function convEnd(st,notes){ const c=st.conv; if(!c||c.mode==="Permanent") return; const by=tabOf(c.by); if(c.mode==="Short-Term"?!by||defeatedNow(by):defeatedNow(st)){ if(c.was) st.side=c.was; else delete st.side; delete st.conv; notes.push(c.src+" ended ("+(c.mode==="Short-Term"?"the converter":"they")+" Defeated): back to their own side"); } }
const convSel=k=>sel("",CONV_MODES.map(m=>[m,m]),"Short-Term",'class="abil-in" data-in="'+k+'" style="width:auto"');
// Oral Lewd / Violate gives no Pleasure or Sensitivity Roll unless one of these is on either character (Base Mechanics, Oral Pleasure)
const ORAL_SENS=["Aphrodisiac Cum","Aphrodisiac Breath","Aphrodisiac Fluid","Cumdiction","Sensitivity","Violove"];
const oralSensOk=(...T)=>T.some(t=>t&&regOwned(t).some(([,e])=>e&&ORAL_SENS.includes(e.n)));
const defeatedNow=st=>{ const sC=computeFor(st); if(!sC.parts.some(p=>p.n==="Main Body")||sC.hpOf("Main Body")>0) return false; return st.id.type!=="Heroine"||(st.cur.pp|0)>=1000||(st.ejac&&st.ejac.refractory>0); };
const swapChar=(st,from,to,why)=>{ const o=st.chars.find(x=>BYKEY[x.key]&&BYKEY[x.key].n===from); const e=E.find(x=>x.n===to&&x.b==="Body"); if(!o||!e) return; o.key=e.key; delete o.c; (st.log=st.log||[]).unshift({title:from+" → "+to,body:why,turn:st.cur.turn,t:Date.now()}); };
// infinite HP: Immortal (the Main Body; every part with Undead) and an Otherworldly Entity (every part)
const entityOf=st=>st&&st.cur&&st.cur.entity;
function infiniteParts(st){ if(entityOf(st)) return "all"; if(!hasName(st,"Immortal")) return null; return hasName(st,"Undead")?"all":"main"; }
const isInf=(st,part)=>{ const k=infiniteParts(st); return k==="all"||(k==="main"&&part==="Main Body"); };
