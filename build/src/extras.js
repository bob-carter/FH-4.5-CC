// ======================= QUICK WINS (after steps 1–5) =======================
// True Damage on incoming hits, and Characteristics / Traits that fit the abilities panel, special rolls,
// Spell effects, trackers and hooks without a new system.

// ---- rolls against a fixed number (Earthquake: Struggle; Resistance checks use resCheck in hooks.js)
function rollCheck(st,k,need,label){ const sC=computeFor(st); const d=sC.dice[k]||100, r=rnd(d); const t=fl(r*((sC.rolls[k]||{}).factor||1))+((sC.rolls[k]||{}).add|0); const ok=t>=need;
  st.log.unshift({title:label+": "+RNAME[k]+" "+t+" vs "+need,body:ok?"succeeded":"failed",turn:st.cur.turn,t:Date.now()}); return ok; }

// ---- True Damage: skips Damage Received / Negation and cybernetic halving (ST = the target, from Accept)
function trueApply(p,part){ const A=tabOf(p.fromId); let n=p.trueDmg|0; if(n<=0) return "";
  if(A) n=regReduce("trueOut",A,n,ST,p);
  { const im=regFirst("trueImmune",ST,part,A,p); if(im) return im; }
  const jp=A&&regFirst("trueParts",A,ST,part,p); const parts=jp?jp[0]:[part];
  parts.forEach(x=>{ ST.hp[x]=Math.max(0,C.hpOf(x)-n); });
  regFire("trueTaken",ST,part,n,A,p);
  let t=" · "+n+" True Damage to "+(jp?jp[1]:part);
  if(A) t+=regText(regFire("trueDealt",A,ST,p));
  return t; }
function trueHit(st,part,n,label){ const sC=computeFor(st); if(!sC.parts.some(x=>x.n===part)) part="Main Body"; st.hp[part]=Math.max(0,sC.hpOf(part)-n); st.log.unshift({title:label,body:n+" True Damage to the "+part,turn:st.cur.turn,t:Date.now()}); }

// ---- bonuses, Mana and HP one ally grants another: the giver's grantOut and the receiver's grantIn factors
const grantX=(giver,recv)=>giver&&recv&&giver!==recv&&isAlly(giver,recv)?regReduce("grantOut",giver,1,recv)*regReduce("grantIn",recv,1,giver):1;

// ---- a voice action used on targets (the records' voiced: Seductive Whisper)
const WHISPER=["Sticks & Stones","Come Get Some","Incantation","Hypnotic Suggestion","Honeyed Words","Hypnagogic Tone","Help Me","Command","Task","Triggered"];
function whisperAt(targets){ return regText(regFire("voiced",ST,targets)); }

// ---- ejaculating: what it gives whoever they penetrate (ejacGift: Invigorating Cum)
const INVIG_HOLE={Oral:[25,5],Ass:[50,10],Pussy:[100,20],Nipples:[10,2]};
const INVIG_CAT={Lowly:2,Monstrous:5,Devil:10,Fiend:15,Lord:20};
function invigCum(st,forced,manaLost){ return regFire("ejacGift",st,forced,manaLost).filter(x=>typeof x==="string").join(" · "); }

// ---- the Cock chart row a Forced Direct ejaculation uses (ejacRow: Quick Shot)
const quickShotRow=i=>COCK_CHART[i>=0?regReduce("ejacRow",ST,i):i];

// ---- Mother of Learning: this turn's roll results, by roll type
function rollHistAdd(type,total){ const H=ST.cur.rollHist&&ST.cur.rollHist.turn===ST.cur.turn?ST.cur.rollHist:(ST.cur.rollHist={turn:ST.cur.turn,L:[]}); H.L.push({type,total}); if(H.L.length>12) H.L.shift(); }

// ---- Nurse: feeding Milk Jugs to a character (the feeder's feedMilk: Refresh, All-Mother)
function mjFeed(by,t,n){ const s=t===by?"drank "+n+" MJ":tabName(t)+" fed "+n+" MJ"; return s+regFire("feedMilk",by,t,n).filter(x=>typeof x==="string").join(""); }

// ---- Autosuggestion: a self-Command this turn, its consequence next turn
const AUTOSUG={ATT:"Attacks are Unavoidable",LEW:"Lewd Rolls are Unavoidable",GRA:"Grapple Rolls ignore Escape",CUR:"Curse Rolls ignore Resistance",VIO:"Violate Rolls ignore Struggle",
  EVA:"Evade everything this turn",ESC:"Automatically free from all Grapples this turn",STR:"Penetration can't advance this turn",RES:"Immune to anything needing a Resistance Roll this turn",BAR:"Mana Barrier blocks every Attack this turn",
  SPELL:"Combat Spells deal Triple Damage this turn (Quarter next turn)",PHYS:"Physical Attacks deal Triple Damage this turn (Quarter next turn)"};
const autoSugNow=k=>{ const a=ST.cur.autoSug; return a&&a.turn===ST.cur.turn&&a.k.includes(k); };

// ---- Fist Deep: Stage 5 with an Arm gives +30 Violate (Cock / Tentacle) on that hole to the whole team
function fistDeepBonus(t,hole){ return (ENC.fistDeep||[]).some(f=>f.t===TAB_ID(t)&&f.hole===hole&&f.side===sideOf(ST))?30:0; }


// Leave Luck To The Heavens: the consequences that can be applied directly; the rest are named for the GM
const LUCK_TXT=["","Instant Defeat (Resistance 70+ to resist)","Surrender","HP of all body parts → 1","HP of all body parts halved","All HP restored","Half of Max HP restored","Mana → 0","Mana halved","All Mana restored","Half of Max Mana restored"];
function luckApply(c,W){ const st=["Heartache","Stunted","Vulnerable","Weakness","Bleed","Concussed","Broken","Severed","Knock Down","Mana Burn","Paralyzed","Frigid","Brittle","Lightheaded","Wet","Dazzled","Flushed","Ahegao","Chilled","Petrified","Airhead","Thirsty","Mindbreak"];
  const each=f=>W.forEach(t=>f(t,computeFor(t)));
  if(c===3) each((t,tC)=>tC.parts.forEach(p=>t.hp[p.n]=Math.min(1,tC.hpOf(p.n))));
  if(c===4) each((t,tC)=>tC.parts.forEach(p=>t.hp[p.n]=fl(tC.hpOf(p.n)/2)));
  if(c===5) each((t,tC)=>tC.parts.forEach(p=>t.hp[p.n]=tC.maxOf(p.n)));
  if(c===6) each((t,tC)=>tC.parts.forEach(p=>t.hp[p.n]=Math.min(tC.maxOf(p.n),tC.hpOf(p.n)+fl(tC.maxOf(p.n)/2))));
  if(c===7) each(t=>t.cur.mm=0); if(c===8) each(t=>t.cur.mm=fl(t.cur.mm/2)); if(c===9) each((t,tC)=>t.cur.mm=tC.stats.MM); if(c===10) each((t,tC)=>t.cur.mm=Math.min(tC.stats.MM,t.cur.mm+fl(tC.stats.MM/2)));
  if(c===2) each(t=>{ if(!t.status.some(s=>s.name==="Surrender")) t.status.push({name:"Surrender",turns:null}); });
  if(c>=11&&c<=33){ const n=st[c-11]; each(t=>{ if(!t.status.some(s=>s.name===n)) t.status.push({name:n,turns:STATUS[n]&&STATUS[n].turns!=null?STATUS[n].turns:null}); }); return n+" (Strength 70; skip anyone Immune)"; }
  if(c===36) each((t,tC)=>t.cur.pp=tC.ppMax); if(c===37) each(t=>t.cur.pp=0);
  const R100={68:"ATT",69:"GRA",70:"LEW",71:"VIO",72:"CUR",73:"EVA",74:"ESC",75:"STR",76:"RES"}; if(R100[c]||R100[c-9]){ const k=R100[c]||R100[c-9], v=R100[c]?100:-100; each(t=>addEffect(t,{name:"Luck: "+sgn(v)+" "+RNAME[k],src:"Leave Luck To The Heavens",turns:1,mods:{[k]:v}})); return sgn(v)+" "+RNAME[k]+" for 1 turn"; }
  if(c===53||c===54) each((t,tC)=>addEffect(t,{name:"Luck: AP",src:"Leave Luck To The Heavens",turns:1,mods:{AP:c===53?tC.stats.AP:-Math.ceil(tC.stats.AP/2)}}));
  return LUCK_TXT[c]||"consequence "+c+" from the table (apply by hand)"; }

// prompt buttons (merged into PROMPT_FN in actions.js; records add theirs through their prompts slot)
const EXTRA_PROMPT={};
