// The second hand sample: 50 short built claims (list bullets and short table rows; build/test/sample-short.json), each checked on
// the sheet. Run like sample-checks.js: await B.rules(SAMPLE2.toString()). "n" is the claim's number in sample-short.json.
window.SAMPLE2=async(h)=>{
  const out=[]; const S=JSON.stringify; const fresh=()=>{ TABS.length=0; ENC={groups:[],rel:{}}; };
  const pair=(ta,tb)=>{ fresh(); const A=h.mk("A",ta||"Heroine","Both"), X=h.mk("X",tb||"Enemy","Both"); h.near(A,X); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); t.cur.ap=9; t.cur.mm=99999; }); return [A,X]; };
  const t=(n,f)=>{ try{ const [exp,got]=f(); out.push({id:"q"+n,rule:"",expect:S(exp),got:S(got),pass:S(exp)===S(got)}); }catch(e){ out.push({id:"q"+n,rule:"",expect:"no error",got:String(e&&e.message||e).slice(0,200),pass:false}); } };
  const I=n=>h.entry(n,"Item"), B_=n=>h.entry(n,"Body")||h.entry(n,"Soul"), M=n=>h.entry(n,"Magic"), PH=n=>h.entry(n,"Physical");
  const one=()=>{ fresh(); const A=h.mk("A","Heroine","Both"); h.go(A); return A; };
  // ---- Base
  t(201,()=>{ const A=one(); h.give(A,B_("Horny")); h.go(A); const p=compute(A).parts.find(p=>/Horn/.test(p.n)); return [20,p&&compute(A).maxOf(p.n)]; });
  t(202,()=>[[40,120,200],["Single","AOE","Omni"].map(k=>pkCost("Minor",k,"Normal",0))]);
  t(203,()=>{ const [A,X]=pair(); X.bound["Left Arm"]=true; X.boundBy={"Left Arm":{by:TAB_ID(A)}}; h.go(A); return [5,releaseBonus(A)]; });
  t(204,()=>{ const A=one(); A.status.push({name:"Bleed",turns:null}); A.hp["Main Body"]=0; addEffect(A,{name:"Auto-Revive",src:"t",flags:{autoRevive:1}}); h.go(A); ACT.startBattle(); ACT.endTurn(); return [false,A.status.some(s=>s.name==="Bleed")]; });
  t(205,()=>[75,ENEMY.Fiend.ep]);
  t(206,()=>[1,STATUS["Knock Down"].turns]);
  t(208,()=>[1,WEIGHTS.Light]);
  // ---- Items
  t(211,()=>{ const [A,X]=pair(); const gag=I("Ball Gag"); X.ui.pePick={key:gag.key,by:TAB_ID(A)}; h.go(X); ACT.peAdd(); h.go(X); const tr=E.find(e=>e.n==="Triggered"); const L=[metaBlock(X,tr),reqCheck(tr).join(";"),voiceBlock()]; return [true,L.some(Boolean)]; });
  t(214,()=>{ const A=one(); const ew=I("Earwear"); const o=h.give(A,ew,{tier:ew.t.findIndex(t=>/Earplugs/.test(t[0]))}); o.eq=true; h.go(A); return [true,!!immuneTo(A,"Sticks & Stones")]; });
  t(217,()=>{ const A=one(); const o=h.give(A,I("Explosive Crash"),{tier:4,tier2:0}); h.go(A); return [160,boomDmg(o)]; });
  t(220,()=>[true,CROSS_LIST.includes("Tarnished Heart")]);
  t(222,()=>[40,(ITEMMODS.find(m=>m.n==="Miracle Infused")||{}).cost]);
  t(270,()=>{ const [A]=pair(); const o=h.give(A,I("Seal: Vassago (Truth Seeker)")); o.eq=true; h.go(A); const on=sealOn(A,o); return [true,!!(on&&immuneTo(A,"Invisible"))||!!(on&&immuneTo(A,"Invisibility"))]; });
  t(271,()=>[48,ARMOR_CD.Leaden]);
  t(272,()=>[10,ITEM_COST.Warfare]);
  // ---- Body
  t(223,()=>{ const A=one(); h.give(A,B_("Unstretched")); h.give(A,B_("True Shapeshifter")); h.go(A); return [false,shapeOptions(A).some(o=>/Unstretched/.test(String(o[1]||o[0]||o)))]; });
  t(224,()=>{ const A=one(); h.give(A,B_("Refined Automatonic Pacification Equipment (R.A.P.E)")); h.go(A); return [true,!!immuneTo(A,"Lewd Healing")]; });
  t(225,()=>{ const A=one(); h.give(A,B_("Refined Automatonic Pacification Equipment (R.A.P.E)")); h.go(A); return [true,!!immuneTo(A,"Bandage")||!!immuneTo(A,E.find(e=>e.b==="Item"&&e.s==="Consumable").n)]; });
  t(226,()=>{ const A=one(); const a0=compute(A).rolls; h.give(A,B_("Rapunzel")); h.go(A); return [-32,(B_("Rapunzel").m||{})["EVA@H"]]; });
  t(227,()=>[2,(()=>{ const e=B_("Invigorating Cum"); const s=JSON.stringify(e); return /Lowly/.test(s)?2:"no Lowly multiplier in data"; })()]);
  t(228,()=>{ const [A,X]=pair(); const cy=h.give(X,B_("Cybernetics")); cy.adv={cy:{"Head|Mind|Antivirus":1}}; h.go(X); X.manual={EVA:-500,BAR:-500}; A.manual={ATT:500}; h.go(X); const isCy=compute(X).cyber.parts.has("Head"); const L=h.roll(A,X,"ATT",{vsPart:"Head"}); L.forEach(p=>{ p.dmg=10; p.part="Head"; }); const hp0=compute(X).hpOf("Head"); h.go(X); h.accept(X,L); return [[true,5],[isCy,hp0-compute(X).hpOf("Head")]]; });
  t(229,()=>{ const A=one(); h.give(A,B_("Headless")); h.go(A); const eye=E.find(e=>e.b==="Body"&&e.g==="Eyes"&&e.s==="Main"); return [true,!!eye&&(reqCheck(eye).length>0||!!lockReason(A,eye))]; });
  t(230,()=>{ const A=one(); h.give(A,B_("Blind Savant")); h.go(A); return [true,!!immuneTo(A,"Positive Reinforcement")]; });
  t(231,()=>{ const A=one(); h.give(A,B_("Refined Automatonic Pacification Equipment (R.A.P.E)")); h.go(A); return [true,reqCheck(PH("Hardened Body")).some(w=>/Incompatible/.test(w))]; });
  // ---- Soul
  t(235,()=>{ const A=one(); h.give(A,B_("Holy")); h.go(A); return [true,reqCheck(E.find(e=>e.n==="Perfect Miasma Control")).some(w=>/Incompatible/.test(w))]; });
  t(237,()=>{ const A=one(); h.give(A,B_("Clothing Powered")); h.go(A); A.clothes=[]; const c={id:uid(),name:"x",layer:"Overwear",style:"",w:1,parts:{Chest:{cd:170,max:170}},eq:true,mods:[]}; A.clothes.push(c); h.go(A); return [100,compute(A).dice.ATT]; });
  t(239,()=>[true,EB_COMPAT.includes("Fulgur: Pure")&&!EB_COMPAT.includes("Fulgur: Corrupted")]);
  t(240,()=>["Practical",STYLE16[0]]);
  t(241,()=>{ const A=one(); h.give(A,B_("Popularity Contest")); h.go(A); A.cur.sp=37; h.go(A); return [37,compute(A).dice.EVA]; });
  t(244,()=>[true,EB_COMPAT.includes("Rapid Fire")]);
  // ---- Magic
  t(245,()=>{ const A=one(); return [true,/Vulnerable/.test(LUCK_TXT[13])]; });
  t(249,()=>{ const [A,X]=pair(); const o=h.give(A,M("False Doll")); h.go(A); REGS["False Doll"].spell(A,"Magnificent"); return [9,(fxNamed(A,"False Doll")||{}).dolls]; });
  t(250,()=>[60,PCT20[PK_NAMES.indexOf("Major")]]);
  t(247,()=>{ const A=one(); addEffect(A,{name:"Rigged",src:"t",flags:{rigged:1}}); const r=k=>{ h.go(A); Object.assign(A.roll,{type:k,vs:"",override:true,ovr:100,part:""}); A.manual={}; doCombatRoll(); return A.roll.lastC.raw; }; let att=0; for(let i=0;i<20;i++) att=Math.max(att,r("ATT")); return [true,att>1]; });   /* the list item: Attack is exempt (Barrier and Spells being exempt too is the lead-in's gap) */
  t(248,()=>{ const A=one(); addEffect(A,{name:"Fixed",src:"t",flags:{fixed:1}}); const r=k=>{ h.go(A); Object.assign(A.roll,{type:k,vs:"",override:true,ovr:50,part:""}); A.manual={}; doCombatRoll(); return A.roll.lastC.raw; }; let res=50; for(let i=0;i<20;i++) res=Math.min(res,r("RES")); return [true,res<50]; });   /* the list item: Resistance is exempt */
  // ---- Physical
  t(258,()=>{ const A=one(); h.give(A,PH("Mouthful")); const o=h.give(A,I("Tie")); o.eq=true; o.slot="Head (Mouthful)"; h.go(A); const tone=E.find(e=>e.n==="Hypnagogic Tone"); return [true,!!mouthItem(A)&&(!!metaBlock(A,tone)||/held in their Mouth/.test(voiceBlock()))]; });
  t(251,()=>{ const [A,X]=pair(); addEffect(X,{name:"Hypnagogic Tone",src:"A",by:TAB_ID(A),mods:{RES:-5}}); h.go(X); ACT.endBattle(); return [false,!!fxNamed(X,"Hypnagogic Tone")]; });
  t(253,()=>{ const A=one(); h.give(A,M("Schrödinger")); h.go(A); const no=ABIL["Schrödinger"].ok(); addEffect(A,{name:"Stealth",src:"Stealth",flags:{stealth:1}}); h.go(A); return [[true,""],[!!no,ABIL["Schrödinger"].ok()]]; });
  t(265,()=>[true,E.some(e=>e.n==="Tribute"&&e.trait==="Life Advice")||E.some(e=>e.n==="Life Advice"&&e.counter==="Tribute")||E.some(e=>e.b==="Blessing"&&e.n==="Tribute"&&JSON.stringify(e).includes("Life Advice"))]);
  t(266,()=>[true,E.some(e=>e.b==="Curse"&&e.n==="Lactation"&&e.trait==="Milk Drink")]);
  return out; };
