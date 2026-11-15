// Hand-written interaction scripts (several entries on one character, or across characters): the goldens give each entry
// to one character, so these cover how entries meet. Each is run with TEST.custom(id, fn.toString()) on the baseline build
// and on the current one, and the step snapshots are compared (runner.html: "Run interaction scripts").
// h = {mk, give, near, go, roll, accept, hit, sens, move, step, entry, ST}; app globals (ACT, TABS, ENC …) are in scope.
window.INTERACTIONS={
"defeat chain":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Ward","Heroine","Pussy"), B=h.mk("Friend","Heroine","Pussy"), X=h.mk("Foe","Enemy","Cock"); h.near(A,B); h.near(A,X);
  await h.step("setup",()=>{ g(A,"Determined"); const c=g(A,"Camaraderie","Blessing"); c.s.partner=TAB_ID(B); g(A,"Entwined Lives"); g(A,"Steadfast","Blessing"); g(A,"Suffer","Curse"); g(B,"Tithe","Blessing"); [A,B,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("heavy hits",()=>{ for(let i=0;i<4;i++){ const L=h.roll(X,A,"ATT"); L.forEach(p=>p.dmg=999); h.accept(A,L); } });
  await h.step("partner down",()=>{ B.hp["Main Body"]=0; for(let i=0;i<3;i++){ const L=h.roll(X,A,"ATT"); L.forEach(p=>p.dmg=999); h.accept(A,L); } });
  await h.step("turns",()=>{ for(let i=0;i<2;i++){ h.go(A); ACT.endTurn(); } }); },
"rolls sent":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Target","Heroine","Pussy"), X=h.mk("Foe","Enemy","Cock"); h.near(A,X);
  await h.step("setup",()=>{ g(A,"Gaze","Curse"); const m=g(A,"Messaging","Curse"); m.s.on=1; g(A,"Lofty","Blessing"); g(A,"Stringent","Blessing"); g(A,"Slave","Curse"); g(X,"Solomon","Blessing"); try{ g(A,"Demonic"); }catch(e){} g(X,"Violence","Blessing"); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); ENC.sacred=[{group:(groupOf(X)||{}).id,turns:3,by:TAB_ID(A),holy:true}]; X.cur.corrSpent=999; });
  await h.step("grapple and lewd",()=>{ h.hit(X,A,"GRA",{vsPart:"Left Arm"}); h.hit(X,A,"LEW",{vsZone:"O"}); h.hit(X,A,"VIO",{vsZone:"P",part:"Cock"}); h.hit(X,A,"ATT"); });
  await h.step("curse sent",()=>{ h.hit(X,A,"CUR"); });
  await h.step("defends",()=>{ for(const t of ["LEW","VIO","CUR"]){ const L=h.roll(X,A,t,{vsZone:t==="VIO"?"P":"B"}); h.go(A); L.forEach(p=>{ p.sr="Command"; p.label+=" Command"; if((A.incoming||[]).includes(p)) ACT.incDefend({dataset:{id:p.id,k:"RES"}}); }); h.accept(A,L); } });
  await h.step("turns",()=>{ for(let i=0;i<2;i++){ h.go(A); ACT.endTurn(); h.go(X); ACT.endTurn(); } }); },
"semen":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Receiver","Heroine","Pussy"), X=h.mk("Giver","Enemy","Cock"); h.near(A,X);
  await h.step("setup",()=>{ ["Cumdiction","Siphoning","Receptacle","Statistics","Wombgasm","Deep Focus","Breedgasm"].forEach(n=>g(A,n,"Curse")); g(A,"Continence","Blessing"); g(A,"Unsullied Body"); g(A,"White Vampire"); g(A,"Info Seducer"); g(X,"Deep Focus","Curse"); g(X,"Cumdiction","Curse"); g(X,"Siphoning","Curse"); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); A.bc.find(o=>BYKEY[o.key].n==="Wombgasm").s.stock=[{name:"Intense Orgasm",total:70}]; A.bc.find(o=>BYKEY[o.key].n==="Receptacle").c.Active=true; A.pen.Ass=5; });
  await h.step("semen",()=>{ h.go(A); A.log.unshift({title:"semen",body:[bcSemen(A,"Pussy",X),bcSemen(A,"Outside",X),bcSemen(A,"Ass",X)].join(" | ")}); });
  await h.step("continence gone",()=>{ A.bc.find(o=>BYKEY[o.key].n==="Continence").temp=0; h.go(A); A.log.unshift({title:"semen2",body:bcSemen(A,"Pussy",X)+" | "+bcSemen(A,"Ass",X)}); });
  await h.step("ejaculation",()=>{ A.penBy={Pussy:{by:TAB_ID(X)}}; h.go(X); X.log.unshift({title:"ejac",body:bcEjac(X,true)+" | "+bcEjac(X,false)+" | "+bcEjacMana(X,100)}); h.go(A); A.bc.find(o=>BYKEY[o.key].n==="Continence").temp=40; A.log.unshift({title:"mana",body:String(bcEjacMana(A,100))}); });
  await h.step("forced ejaculation",()=>{ h.go(X); PROMPT_FN.ejacForced(-1); }); },
"sensitivity":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Sensitive","Heroine","Pussy"), X=h.mk("Foe","Enemy","Cock"); h.near(A,X);
  await h.step("setup",()=>{ ["Mindmelt","Libido","Inferiority","Chained","Statistics","Forlorn","Pheromone"].forEach(n=>g(A,n,"Curse")); g(A,"Spaced Out"); g(A,"Lajja","Blessing"); g(A,"Poise","Blessing"); g(A,"Fatal Obsession"); g(A,"Memorize","Blessing"); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); A.status.push({name:"Lactating",turns:null}); A.bc.find(o=>BYKEY[o.key].n==="Forlorn").s.on=1; A.bc.find(o=>BYKEY[o.key].n==="Pheromone").s.on=1; computeFor(A).parts.filter(p=>/Arm|Leg/.test(p.n)).forEach(p=>A.bound[p.n]=true); });
  await h.step("kiss",()=>{ h.hit(X,A,"LEW",{vsZone:"O"}); });
  await h.step("rolls",()=>{ ["B","N","P","NE","B","N"].forEach(z=>h.sens(A,z,0,"Lewd from "+tabName(X))); h.sens(A,"P",80,"Lewd from "+tabName(X),{sovr:true,sovrD:1}); h.sens(A,"P",80,"test",{sovr:true,sovrD:1}); h.sens(A,"B",80,"test",{sovr:true,sovrD:1}); });
  await h.step("violated",()=>{ h.hit(X,A,"VIO",{vsZone:"P",part:"Cock"}); h.hit(X,A,"LEW",{vsZone:"B"}); h.hit(X,A,"GRA",{vsPart:"Left Arm"}); });
  await h.step("pp drop",()=>{ A.cur.pp=Math.max(0,A.cur.pp-50); });
  await h.step("battle end",()=>{ h.go(A); ACT.endBattle(); }); },
"turn start":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Blessed","Heroine","Pussy"), B=h.mk("Ally","Heroine","Pussy"), X=h.mk("Foe","Enemy","Cock"); h.near(A,B); h.near(A,X);
  await h.step("setup",()=>{ ["Ascension","Ataraxia","Galvanize","Self-Sufficiency","Tribute","Gleam","Steadfast"].forEach(n=>g(A,n,"Blessing")); g(A,"Glitter Glue"); g(A,"Saintly Aura"); g(A,"Radiance"); ["Attraction","Receptacle","Breedgasm","Command","Futafication","Messaging","Inferiority","Chained","Gaze","Forlorn","Wombgasm"].forEach(n=>g(A,n,"Curse")); g(X,"Pestilence"); g(A,"Clairvoyance");
    [A,B,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); A.cur.mm=9999; A.cur.corrSpent=5; A.cur.vision=2; A.cur.mrDebtNext=7; const S=n=>A.bc.find(o=>BYKEY[o.key].n===n).s; S("Breedgasm").preg=1; S("Command").cmd={by:TAB_ID(X),succ:0,order:"kneel"}; S("Futafication").prev="Pussy"; S("Chained").by=TAB_ID(X); S("Tribute").until=0; S("Inferiority").vs={[TAB_ID(X)]:1}; S("Attraction").alone=2; S("Gaze").queue=2; S("Gaze").turns=2; A.bc.find(o=>BYKEY[o.key].n==="Tribute").temp=30;
    h.go(X); X.cur.ap=9; useAbility("Pestilence",{}); ENC.delayed=[{t:TAB_ID(A),at:1,curse:"Receptacle",by:TAB_ID(X)}]; ENC.sacred=[{group:(groupOf(A)||{}).id,turns:2,by:TAB_ID(A),holy:false}]; A.cur.corrSpent=999; });
  await h.step("turns",()=>{ for(let i=0;i<4;i++){ [A,B,X].forEach(t=>{ h.go(t); ACT.endTurn(); }); } });
  await h.step("all-mother",()=>{ bcDisableTraits(A,"",1,"test"); for(let i=0;i<2;i++){ h.go(A); ACT.endTurn(); } });
  await h.step("radiance moved away",async()=>{ await h.move(B,X,"Far"); h.go(A); ACT.endTurn(); });
  await h.step("battle end",()=>{ [A,B,X].forEach(t=>{ h.go(t); ACT.endBattle(); }); }); },
"rests":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Rester","Heroine","Pussy");
  await h.step("setup",()=>{ ["Loom","Vestal","Memorandum","Conduct"].forEach(n=>g(A,n,"Blessing")); g(A,"Blissful Soul"); g(A,"Quick Prayer"); g(A,"Clairvoyance"); g(A,"Virgin Hope"); ["Wombgasm","Reprogram","Task"].forEach(n=>g(A,n,"Curse")); try{ g(A,"Deflowered"); }catch(e){} h.go(A); ACT.startBattle(); const S=n=>A.bc.find(o=>BYKEY[o.key].n===n); S("Wombgasm").s.stock=[{name:"Intense Orgasm",total:70}]; S("Reprogram").s.pending=1; S("Task").s.task={what:"x"}; S("Loom").temp=20; A.cur.vhope=2; ACT.bcTrigger({dataset:{i:A.bc.indexOf(S("Conduct"))}}); });
  await h.step("blocked rest",()=>{ h.go(A); ACT.endBattle(); PROMPT_FN.restHalf(); ACT.longRest(); });
  await h.step("rests",()=>{ delete A.bc.find(o=>BYKEY[o.key].n==="Task").s.task; h.go(A); PROMPT_FN.restHalf(); ACT.longRest(); });
  await h.step("battle and rests again",()=>{ h.go(A); ACT.startBattle(); ACT.endTurn(); ACT.endTurn(); ACT.endBattle(); ACT.bcTrigger({dataset:{i:A.bc.findIndex(o=>BYKEY[o.key].n==="Conduct")}}); PROMPT_FN.restHalf(); ACT.longRest(); }); },
"curse rolls":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Target","Heroine","Pussy"), B=h.mk("Ally","Heroine","Pussy"), X=h.mk("Witch","Enemy","Cock"); h.near(A,B); h.near(A,X);
  await h.step("setup",()=>{ g(X,"Twice Blight"); g(X,"Infection"); A.favored="Gaze\nGlow\nSlave"; B.favored="Gaze\nGlow\nSlave"; g(A,"Lofty","Blessing"); [A,B,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("curses",()=>{ for(let i=0;i<5;i++) h.hit(X,A,"CUR"); }); },
"pp watch":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Heated","Heroine","Pussy");
  await h.step("setup",()=>{ g(A,"Memorize","Blessing"); ["Futafication","Vibrancy","Animalistic"].forEach(n=>g(A,n,"Curse")); const t=g(A,"Spaced Out"); t.on=false; t.mindmelt=1; h.go(A); ACT.startBattle(); });
  await h.step("pp up",()=>{ for(const v of [40,120,260,350,700,1100]){ A.cur.pp=v; h.go(A); commit(); } });
  await h.step("pp down",()=>{ A.cur.pp=100; });
  await h.step("turn",()=>{ h.go(A); ACT.endTurn(); }); },
"blessing buttons":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Pious","Heroine","Pussy"), X=h.mk("Foe","Enemy","Cock"); h.near(A,X);
  const rows=()=>A.bc.map((o,i)=>bcRowHTML(i,o,BYKEY[o.key])).join("\n");
  await h.step("setup",()=>{ ["Bountiful","Love","Rite","Conduct","Reverence","Camaraderie"].forEach(n=>g(A,n,"Blessing")); g(A,"Panacea"); g(A,"Perfect Miasma Control"); ["Breedgasm","Gaze","Command","Liberated","Receptacle","Statistics"].forEach(n=>g(A,n,"Curse")); g(A,"Egg Nuke"); h.go(A); ACT.startBattle(); });
  await h.step("rows before",()=>{ h.go(A); A.log.unshift({title:"rows",body:rows()}); });
  await h.step("triggers",()=>{ h.go(A); A.bc.forEach((o,i)=>{ if(BYKEY[o.key].b==="Blessing") ACT.bcTrigger({dataset:{i}}); }); ACT.bcTrigger({dataset:{i:A.bc.findIndex(o=>BYKEY[o.key].n==="Love")}}); });
  await h.step("egg",()=>{ h.go(A); ACT.bcEgg(); });
  await h.step("curse rows",()=>{ h.go(A); A.bc.forEach((o,i)=>{ if(BYKEY[o.key].b==="Curse"){ ACT.bcTrigger({dataset:{i}}); ACT.bcForced({dataset:{i}}); } }); });
  await h.step("pmc allow",()=>{ A.bc.forEach(o=>{ o.s=o.s||{}; o.s.allow=1; }); h.go(A); A.bc.forEach((o,i)=>{ if(BYKEY[o.key].b==="Curse") ACT.bcForced({dataset:{i}}); }); });
  await h.step("birth",()=>{ const o=A.bc.find(o=>BYKEY[o.key].n==="Breedgasm"); o.s.preg=1; o.s.delays=2; h.go(A); PROMPT_FN.breedDelay(); PROMPT_FN.breedBirth(); });
  await h.step("rows after",()=>{ h.go(A); A.log.unshift({title:"rows",body:rows()}); });
  await h.step("nuke",()=>{ h.go(A); ACT.bcNuke(); }); },
"helpful spells":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Priest","Heroine","Pussy"), B=h.mk("Ally","Heroine","Pussy"), X=h.mk("Foe","Enemy","Cock"); h.near(A,B); h.near(A,X);
  await h.step("setup",()=>{ g(A,"Soteriology","Blessing"); g(B,"Tribute","Blessing"); g(X,"Tribute","Blessing"); g(A,"Tribute","Blessing"); [A,B,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("spells",()=>{ h.go(A); const out=["Cleanse","Purify","Purge","Revive","Detox"].map(n=>SPELL_FX[n]?SPELL_FX[n](B,"Minor"):"-"); out.push(SPELL_FX.Cleanse?SPELL_FX.Cleanse(X,"Minor"):"-"); out.push(SPELL_FX.Cleanse?SPELL_FX.Cleanse(A,"Minor"):"-"); A.log.unshift({title:"spells",body:out.join(" | ")}); });
  await h.step("turns",()=>{ for(let i=0;i<2;i++){ [A,B].forEach(t=>{ h.go(t); ACT.endTurn(); }); } }); },
"camaraderie and earth-bound":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Pair A","Heroine","Pussy"), B=h.mk("Pair B","Heroine","Pussy"), X=h.mk("Foe","Enemy","Cock"); h.near(A,B); h.near(A,X);
  await h.step("setup",()=>{ const c=g(A,"Camaraderie","Blessing"); c.s.partner=TAB_ID(B); [A,B,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("forced apart",()=>{ placeIn(B,"new"); });
  await h.step("voluntary",async()=>{ await h.move(B,X,"Far"); });
  await h.step("earth-bound",()=>{ ["Ascension","Poise","Loom","Violence","Ataraxia"].forEach(n=>g(A,n,"Blessing")); A.cur.pp=700; A.cur.corrSpent=5; h.hit(A,X,"ATT"); h.sens(A,"P",0,"Lewd from "+tabName(X)); h.go(A); ACT.endTurn(); h.go(A); ACT.endBattle(); PROMPT_FN.restHalf(); });
  await h.step("silver heart",()=>{ g(A,"Silver Heart"); h.go(A); ACT.startBattle(); A.cur.pp=700; A.cur.corrSpent=5; h.hit(A,X,"ATT"); h.sens(A,"P",0,"Lewd from "+tabName(X)); h.go(A); ACT.endTurn(); }); },
// ---- phase 5 (more.js, extras.js, hooks.js, trackers.js, specials.js)
"landed traits":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Brute","Enemy","Cock"), X=h.mk("Heroine","Heroine","Pussy"); h.near(A,X);
  await h.step("setup",()=>{ ["Tension Relief","Excitement","Mana Drip","Life Drain","Soul Absorption","Weapon Mastery","Beastly Desire","Molester","Double Cast","Stylish Finisher","Egg Laying Tentacle"].forEach(n=>{ try{ g(A,n); }catch(e){} }); g(A,"Violence","Blessing"); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); A.cur.sp=999; A.hp["Main Body"]=1; });
  await h.step("hits",()=>{ h.hit(A,X,"ATT"); h.hit(A,X,"LEW",{vsZone:"B"}); for(let i=0;i<5;i++) h.hit(A,X,"VIO",{vsZone:"P",part:"Cock"}); });
  await h.step("defeat",()=>{ const L=h.roll(A,X,"ATT"); L.forEach(p=>p.dmg=9999); h.accept(X,L); });
  await h.step("single sheet",()=>{ h.go(A); A.log.unshift({title:"landed",body:landedHooks(A,null,{type:"SPELL",dmg:5,defeated:true},5)}); });
  await h.step("turn",()=>{ h.go(A); ACT.endTurn(); }); },
"group mods":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Leader","Heroine","Pussy"), B=h.mk("Friend","Heroine","Pussy"), X=h.mk("Giant","Enemy","Cock"), Y=h.mk("Imp","Enemy","Cock"); h.near(A,B); h.near(A,X); h.near(A,Y);
  const dump=()=>TABS.forEach(t=>t.log.unshift({title:"mods",body:JSON.stringify(auraMods(t))}));
  await h.step("setup",()=>{ g(A,"Lost In The Crowd"); g(A,"The Power of Friendship"); g(A,"Galvanize","Blessing"); g(B,"Positive Reinforcement"); const m=g(B,"Messaging","Curse"); m.s.on=1; g(X,"Intimidation"); try{ g(X,"Giant"); }catch(e){} g(A,"One-Man Army"); g(A,"Self-Sufficiency","Blessing"); X.enemy.horde=1; X.enemy.members=40; [A,B,X,Y].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("mods",dump);
  await h.step("ally away",async()=>{ await h.move(B,X,"Far"); dump(); }); },
"act gates":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Attacker","Enemy","Cock"), X=h.mk("Queen","Heroine","Pussy"); h.near(A,X);
  await h.step("setup",()=>{ g(X,"On Your Knees For Your Queen"); g(X,"Heartthrob"); g(X,"Fatigue"); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); X.clothes=[]; h.go(X); X.cur.ap=9; useAbility("Heartthrob",{}); });
  await h.step("attacks",()=>{ for(let i=0;i<4;i++) h.hit(A,X,"ATT"); h.hit(A,X,"LEW",{vsZone:"P"}); });
  await h.step("gate log",()=>{ h.go(A); A.roll.type="ATT"; A.roll.vs=TAB_ID(X); A.log.unshift({title:"gates",body:[actGate("ATT",null,null),actGate("ATT",{},null),actGate("LEW",null,null)].join(" | ")}); }); },
"turn start bands":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Aura","Heroine","Pussy"), B=h.mk("Ally","Heroine","Cock"), X=h.mk("Foe","Enemy","Cock"); h.near(A,B); h.near(A,X);
  await h.step("setup",()=>{ g(X,"Lust Aura"); g(B,"Brilliant Light"); g(X,"Blue Blood"); g(X,"Confused"); g(A,"Item Reconstruction"); g(A,"Item Reconstruction"); g(B,"Grower, Not A Shower"); g(A,"Rewind"); g(A,"Mana Loan"); g(A,"Gleam","Blessing",{temp:20}); [A,B,X].forEach(t=>{ h.go(t); ACT.startBattle(); });
    h.go(X); X.cur.ap=9; useAbility("Lust Aura",{}); A.status.push({name:"Bleed",turns:null},{name:"Concussed",turns:null}); A.cur.autoSugNext=["ATT","SPELL"]; A.cur.rushEnd=2; trk(A).loan=500; A.cur.loanTurns=9; B.cur.pp=350;
    A.clothes=[{id:uid(),name:"Coat",layer:"Outerwear",eq:true,parts:{Chest:{cd:5,max:20}}}]; addEffect(A,{name:"Lifted",src:"Foe",unique:1,dis:["EVA"],flags:{lifted:TAB_ID(X)}}); });
  await h.step("turns",()=>{ for(let i=0;i<3;i++) [A,B,X].forEach(t=>{ h.go(t); ACT.endTurn(); }); });
  await h.step("rewind",()=>{ h.go(A); A.log.unshift({title:"rewind",body:String((REWIND[TAB_ID(A)]||[]).length)}); }); },
"damage chain":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Striker","Enemy","Cock"), X=h.mk("Target","Heroine","Pussy"), H0=h.mk("Hostage","Heroine","Pussy"); h.near(A,X); h.near(A,H0);
  await h.step("setup",()=>{ g(X,"Detachable"); g(X,"Mana Cocoon"); try{ g(X,"Demonic"); }catch(e){} g(X,"Deliberation","Blessing"); g(A,"Disorientation"); [A,X,H0].forEach(t=>{ h.go(t); ACT.startBattle(); }); X.cur.mm=60;
    addEffect(X,{name:"Hostage",src:"Hostage",unique:1,flags:{hostage:TAB_ID(H0)}}); addEffect(X,{name:"Shadowless",src:"x",flags:{shadowless:1}}); });
  await h.step("hits",()=>{ const L=h.roll(A,X,"ATT",{vsPart:"Left Arm"}); L.forEach(p=>{ p.dmg=60; p.imbue=["Sacratus"]; }); h.accept(X,L);
    const M=h.roll(A,X,"ATT",{vsPart:"Head"}); M.forEach(p=>{ p.dmg=30; p.sonic=1; p.anima=1; p.part="Head"; }); h.accept(X,M); });
  await h.step("cocoon on",()=>{ addEffect(X,{name:"Mana Cocoon",src:"Mana Cocoon",flags:{cocoon:1}}); X.cur.mm=500; const L=h.roll(A,X,"ATT"); L.forEach(p=>{ p.dmg=40; p.anima=1; }); h.accept(X,L); });
  await h.step("defended",()=>{ g(A,"Shockwave"); g(A,"Reroute"); g(A,"Portal Creation"); const L=h.roll(A,X,"ATT"); h.go(X); L.forEach(p=>{ p.sonic=1; p.label+=" Ranged"; if((X.incoming||[]).includes(p)) ACT.incDefend({dataset:{id:p.id,k:"EVA"}}); }); h.accept(X,L); });
  await h.step("turn",()=>{ h.go(X); ACT.endTurn(); }); },
"true damage":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Judge","Heroine","Pussy"), X=h.mk("Sinner","Enemy","Cock"); h.near(A,X);
  await h.step("setup",()=>{ g(A,"Truly Heavenly"); g(A,"Justice Enforcer"); g(A,"Too Cool For You"); g(A,"My Turn Loser"); g(A,"Striking Pose"); g(A,"Steadfast","Blessing"); g(X,"Godly"); g(X,"Adaptive Immunity"); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); X.cur.corrSpent=999; });
  await h.step("true hits",()=>{ for(let i=0;i<2;i++){ const L=h.roll(A,X,"ATT"); L.forEach(p=>p.trueDmg=7); h.accept(X,L); } });
  await h.step("pose",()=>{ const L=h.roll(A,X,"ATT"); h.go(A); A.cur.ap=9; useAbility("Striking Pose",{}); X.hp["Main Body"]=1; h.accept(X,L); h.go(A); useAbility("Striking Pose",{}); }); },
"casting":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Mage","Heroine","Pussy"), B=h.mk("Ally","Heroine","Pussy"), X=h.mk("Foe","Enemy","Cock"); h.near(A,B); h.near(A,X);
  await h.step("setup",()=>{ ["Tri Elemental Mastery","Yin Yang Mastery","Apparition","World Flow","Lock On","Malignus","Sacratus","Careful Casting","Selective Casting","Power Bomb","Talisman User","Mana Loan","Codependency"].forEach(n=>{ try{ g(A,n); }catch(e){} }); const ea=g(A,"Elemental Affinity"); ea.tier=6; g(B,"Attractive Privilege"); [A,B,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("values",()=>{ h.go(A); A.roll.imbue=["Sacratus","Malignus"]; A.roll.lockOn=true; A.cur.mm=5; A.log.unshift({title:"vals",body:JSON.stringify([imbueMax(),activeImbues("ATT").length,imbueCostOf("Sacratus"),imbueCostOf("Fulgur: Pure"),castExtras(30,"Single"),castExtras(30,"AOE"),talismanBlock("Minor"),loanCover(40),A.cur.mm,grantX(A,B),grantX(B,A),carryAP(A)])}); });
  await h.step("rows",()=>{ h.go(A); A.roll.type="ATT"; A.log.unshift({title:"ui",body:moreRollUI("SPELL:x",null,A.roll)}); }); },
"cum and milk":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Stud","Enemy","Cock"), X=h.mk("Heroine","Heroine","Pussy"), N=h.mk("Mother","Heroine","Pussy"); h.near(A,X); h.near(A,N);
  await h.step("setup",()=>{ ["Aphrodisiac Cum","Brainwashing Cum","Invigorating Cum","Quick Shot"].forEach(n=>g(A,n)); g(N,"Refresh"); g(N,"All-Mother"); g(N,"Lajja","Blessing"); g(X,"Glow","Curse"); g(X,"Stubborn Teats"); [A,X,N].forEach(t=>{ h.go(t); ACT.startBattle(); }); h.hit(A,X,"VIO",{vsZone:"P",part:"Cock"}); h.hit(A,X,"VIO",{vsZone:"P",part:"Cock"}); });
  await h.step("ejaculate",()=>{ h.go(A); A.log.unshift({title:"cum",body:cumHook(A)+" | "+invigCum(A,false,0)+" | "+JSON.stringify(quickShotRow(1))}); h.go(A); PROMPT_FN.ejacForced(1); });
  await h.step("milk",()=>{ h.go(N); N.log.unshift({title:"milk",body:mjFeed(N,X,30)+" | "+mjFeed(N,N,10)}); X.log.unshift({title:"lact",body:String(lactForce(X))+String(lactForce(X))}); }); },
"misc hooks":async(h)=>{ const g=(st,n,b,o)=>h.give(st,h.entry(n,b),o); const A=h.mk("Brawler","Enemy","Cock"), X=h.mk("Heroine","Heroine","Pussy"), B=h.mk("Guard","Heroine","Pussy"); h.near(A,X); h.near(X,B);
  await h.step("setup",()=>{ g(A,"Cracked"); g(A,"Cleave"); g(X,"Observant"); g(B,"Protector"); g(X,"Coward"); g(A,"Polarity Cushion"); g(A,"Polarity Crash"); g(A,"Seductive Whisper"); g(A,"Come Get Some"); g(X,"Mana Loan"); g(X,"Refresh"); g(X,"Ritual Channeling"); trk(X).mj=5; trk(X).loan=3; [A,X,B].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("statuses",()=>{ statusHook(X,"Broken"); statusHook(X,"Severed"); statusHook(X,"Mindbreak"); });
  await h.step("buttons",()=>{ const L=h.roll(A,X,"ATT"); h.go(X); X.log.unshift({title:"rx",body:L.map(p=>rxButtons(p)).join("")+trackersHTML()}); h.accept(X,L); });
  await h.step("traps and charges",()=>{ h.go(A); placeTrap("Devious Trap",{total:50,dmg:5}); X.log.unshift({title:"trap",body:JSON.stringify(trapCheck(X,(groupOf(A)||{}).id,"x"))}); h.go(A); A.log.unshift({title:"charge",body:chargeApply(X,"+")+" | "+chargeApply(B,"-")}); });
  await h.step("voice",()=>{ h.go(A); A.cur.ap=9; useAbility("Come Get Some",{g:(groupOf(X)||{}).id}); }); },
"boosts":async(h)=>{ const g=(st,n,b,o)=>{ try{ return h.give(st,h.entry(n,b),o); }catch(e){ return null; } }; const D=h.mk("Demon","Enemy","Both"), Ho=h.mk("Saint","Heroine","Pussy"), T=h.mk("Tentacle","Enemy","Cock"), P=h.mk("Spellslinger","Heroine","Pussy"), X=h.mk("Heroine","Heroine","Pussy");
  [Ho,T,P,X].forEach(t=>h.near(D,t));
  const dump=()=>TABS.forEach(t=>{ const c=computeFor(t); t.log.unshift({title:"sheet",body:JSON.stringify([Object.fromEntries(Object.entries(c.rolls).map(([k,v])=>[k,[v.add,v.factor]])),c.stats,c.dice])}); });
  await h.step("setup",()=>{ g(D,"Demonic"); ["Charm","Pitiable","Spaced Out","Fatal Obsession","Alt-Ego","Heroine Fallen","A Little Beastly","Desperate Strength","Cocky Bitch","Power Word","Freedom","Mana Overflow","Rebellious Brat","Premonition Of Perversion","White Vampire","Reverse Flow"].forEach(n=>g(D,n)); ["Pheromone","Lesser","Sway","Receptacle","Siphoning","Chained"].forEach(n=>g(D,n,"Curse"));
    g(Ho,"Holy"); ["Weaved Fate","Virgin Hope","Entwined Lives","Careful Casting","Power Bomb","Lock On","Shadow Puppetry","Independence"].forEach(n=>g(Ho,n)); ["Loom","Camaraderie","Vestal"].forEach(n=>g(Ho,n,"Blessing")); g(Ho,"Untouched Flower");
    g(T,"Singular Type"); ["Bloom Tentacle","Roper Tentacle","Modification Tentacle","Prehensile Tail","Knotty Tentacle"].forEach(n=>g(T,n)); g(T,"Draconic Spirit");
    g(P,"Prodigious Spellslinger"); ["Magic Mimicry","Mana Loan","Double Cast"].forEach(n=>g(P,n)); g(P,"Maternal Symbol"); g(P,"Dribble");
    const c=Ho.bc.find(o=>BYKEY[o.key].n==="Camaraderie"); if(c) c.s.partner=TAB_ID(X); D.traits.forEach(o=>{ if(BYKEY[o.key].n==="A Little Beastly") o.v=2; });
    TABS.forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("sheets",dump);
  await h.step("abilities",()=>{ h.go(D); D.cur.ap=20; D.log.unshift({title:"ui",body:String((ABIL.Charm||{}).ui&&ABIL.Charm.ui())}); useAbility("Charm",{k:"toggle"}); useAbility("Charm",{k:"taunt"}); useAbility("Alt-Ego",{}); useAbility("Pitiable",{t:TAB_ID(X)});
    h.go(P); P.cur.ap=20; P.cur.mm=9999; ENC.spellHist=[{by:TAB_ID(X),label:"Spark",total:40,type:"SPELL",dmg:5}]; P.log.unshift({title:"mm",body:String(ABIL["Magic Mimicry"].ui())}); useAbility("Magic Mimicry",{k:"0",t:TAB_ID(X)});
    h.go(Ho); Ho.cur.mm=9999; const sp=SPELL_FX["Shadow Puppetry"]; Ho.log.unshift({title:"shadow",body:sp?sp(Ho,"Minor"):"-"}); });
  await h.step("rolls",()=>{ h.hit(T,X,"GRA",{vsPart:"Left Arm",part:"Tentacle"}); X.cur.pp=Math.max(X.cur.pp|0,150); h.hit(T,X,"LEW",{vsZone:"N",part:"Tentacle"}); h.hit(T,X,"ATT",{part:"Tail"}); h.hit(T,X,"SR:Modification Tentacle");
    X.status.push({name:"Lactating",turns:null}); h.go(Ho); Ho.roll.type="ATT"; Ho.roll.vs=TAB_ID(X); Ho.log.unshift({title:"targets",body:rollTargets().map(tabName).join(",")});
    h.go(P); P.roll.type="ATT"; P.roll.vs=""; try{ P.log.unshift({title:"dribble",body:String(apCostOf(null,{name:"Dribble"}))}); }catch(e){ P.log.unshift({title:"dribble",body:"n/a"}); } });
  await h.step("chained and moved",async()=>{ h.go(D); const ch=D.bc.find(o=>BYKEY[o.key].n==="Chained"); if(ch) ch.s.by=TAB_ID(X); await h.move(X,D,"Far"); h.sens(D,"P",80,"Lewd from "+tabName(X),{sovr:true,sovrD:1}); statusHook(X,"Mindbreak"); });
  await h.step("turns",()=>{ D.cur.pp=0; X.hp["Main Body"]=0; for(let i=0;i<3;i++) TABS.forEach(t=>{ h.go(t); ACT.endTurn(); }); dump(); });
  await h.step("battle end",()=>{ TABS.forEach(t=>{ h.go(t); ACT.endBattle(); }); }); },
// ---- phase 6 (rules and slots in the core files)
"body rules":async(h)=>{ const g=(st,n,b,o)=>{ try{ return h.give(st,h.entry(n,b),o); }catch(e){ return null; } }; const A=h.mk("Many","Enemy","Both"), X=h.mk("Binder","Heroine","Pussy"), Y=h.mk("Plain","Heroine","Pussy"); h.near(A,X); h.near(A,Y);
  const dump=()=>TABS.forEach(t=>{ const c=computeFor(t); t.log.unshift({title:"sheet",body:JSON.stringify([c.stats,c.dice,c.weight,c.traitLimit,c.epNeed,Object.fromEntries(Object.entries(c.rolls).map(([k,v])=>[k,[v.add,v.factor]]))])}); });
  await h.step("setup",()=>{ ["Multi-Armed","Multi-Legged","Multi-Headed","Extreme Stretchiness","Stout Strength","Habitual Defense","Mobile Pharmacy","Special","Hard Worker","Immortal","Mana Barrier","Off With Their Head","Early Sacrifice Exchange","Mother Of A Thousand Young","Alt-Ego","Dedicated Warrior"].forEach(n=>g(A,n)); g(Y,"Multi-Armed");
    trk(A).med=55; A.clothes=[{id:uid(),name:"Plate",layer:"Armor",eq:true,w:8,parts:{Chest:{cd:20,max:20}}}]; A.preg.stage=2; A.cur.persona=true; [A,X,Y].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("sheets",dump);
  await h.step("bound",()=>{ ["Left Arm","Right Arm","Left Leg"].forEach(p=>{ A.bound[p]=true; Y.bound[p]=true; }); computeFor(A).parts.filter(p=>/Head/.test(p.n)).forEach(p=>A.hp[p.n]=0); A.cur.pp=700; dump(); });
  await h.step("rolls",()=>{ h.hit(A,X,"ATT"); h.hit(A,X,"GRA",{vsPart:"Left Arm"}); h.go(A); A.roll.type="BAR"; doCombatRoll(); });
  await h.step("turn",()=>{ h.go(A); ACT.endTurn(); dump(); }); },
"action rules":async(h)=>{ const g=(st,n,b,o)=>{ try{ return h.give(st,h.entry(n,b),o); }catch(e){ return null; } }; const A=h.mk("Rogue","Enemy","Cock"), X=h.mk("Mark","Heroine","Pussy"); h.near(A,X);
  await h.step("setup",()=>{ ["Hidden Stash","Blinding Draw","Quick Draw","Swift Withdraw","Quick Change","Feint","Charge!","Death Grip","Concealed Surprise","Armor Piercing Blow","Assassin","Rapid Fire","Stylish Finisher","Quick Shot","Shining Spirit","Extra Thick Load","Purifying Cum","Alert","Power Rest","Cool Down","Composure","Cold Storage","Quick Retrieval","Sadist","Hold It In","Escape Artist","Tight Hold","Thicker Than Oatmeal","Heavenly Depths","Extra Quiet","Ventriloquist"].forEach(n=>g(A,n)); g(X,"Thicker Than Oatmeal"); g(X,"Firehose");
    A.items.push({id:uid(),key:(E.find(e=>e.b==="Item"&&/Dagger|Knife|Sword/.test(e.n))||E.find(e=>e.b==="Item")).key,tier:0,tier2:0,v:0,k:{},c:{},on:true,eq:false,qty:1,mods:[]}); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("equip",()=>{ h.go(A); A.cur.ap=9; try{ ACT.pickUp({dataset:{i:0}}); }catch(e){} A.log.unshift({title:"ap",body:String(A.cur.ap)}); });
  await h.step("rolls",()=>{ h.go(A); Object.assign(A.roll,{feint:true,charge:true,assassin:true}); h.hit(A,X,"ATT"); h.hit(A,X,"VIO",{vsZone:"A",part:"Cock"}); h.hit(A,X,"GRA",{vsPart:"Left Arm"}); h.go(X); X.roll.type="ESC"; X.roll.part="Left Arm"; doCombatRoll(); X.roll.part="Left Arm"; doCombatRoll(); });
  await h.step("statuses and ejaculation",()=>{ h.go(A); try{ ACT.addStatus&&ACT.addStatus({dataset:{n:"Heartache"}}); }catch(e){} addStatus("Heartache"); A.cur.pp=900; PROMPT_FN.ejacForced(1); h.go(X); try{ ACT.delayEjac(); ACT.delayEjac(); }catch(e){} });
  await h.step("rests",()=>{ h.go(A); A.cur.pp=500; ACT.endBattle(); PROMPT_FN.restHalf(); A.log.unshift({title:"after rest",body:JSON.stringify([A.cur.pp,A.cur.sp,A.cur.mm,trkGet(A,"mj")])}); ACT.longRest(); }); },
"incoming rules":async(h)=>{ const g=(st,n,b,o)=>{ try{ return h.give(st,h.entry(n,b),o); }catch(e){ return null; } }; const A=h.mk("Tentacles","Enemy","Cock"), X=h.mk("Heroine","Heroine","Pussy"), B=h.mk("Nurse","Heroine","Pussy"); h.near(A,X); h.near(X,B);
  await h.step("setup",()=>{ ["Milker Tentacle","Bloom Tentacle","Scrubber Tentacle","Bumpy Tentacle","Clingy Miasma","Amplify","Nipple Play","Clit Play","Gentle Lover","Trick Shot","Elemental Break","Whirlwind Dance","Sharpshooter","Fist Deep","G-Spot Expert","Lewd Healing","Level Drain","Static Charge","Static Burst","Professional Dom","Massage Therapist","Rough Master"].forEach(n=>g(A,n)); ["Attractive Privilege","Adaptive Immunity","Masochist","Swagger","Squeezing Hug","Miasma Immunity","Lajja"].forEach(n=>g(X,n)); g(X,"Lajja","Blessing"); g(B,"Aggressive Care"); g(A,"Avatar");
    X.status.push({name:"Lactating",turns:null}); [A,X,B].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("tentacle rolls",()=>{ X.cur.pp=Math.max(X.cur.pp|0,150); h.hit(A,X,"LEW",{vsZone:"N",part:"Tentacle"}); h.hit(A,X,"LEW",{vsZone:"CT",part:"Tentacle"}); for(let i=0;i<5;i++) h.hit(A,X,"VIO",{vsZone:"P",part:"Tentacle"}); h.hit(A,X,"CUR"); h.go(A); A.roll.gentle=true; h.hit(A,X,"LEW",{vsZone:"B"}); A.roll.gentle=false; A.roll.trick=true; h.hit(A,X,"ATT"); A.roll.trick=false; });
  await h.step("accept rules",()=>{ const L=h.roll(A,X,"ATT"); L.forEach(p=>p.dmg=30); h.accept(X,L); const M=h.roll(A,X,"ATT"); M.forEach(p=>p.dmg=30); h.accept(X,M); const N=h.roll(B,X,"ATT",{}); N.forEach(p=>{ p.dmg=10; p.pct=0.9; }); h.accept(X,N); const K=h.roll(X,A,"ATT"); K.forEach(p=>p.dmg=9999); h.accept(A,K); });
  await h.step("defences",()=>{ for(const t of ["ATT","GRA"]){ const L=h.roll(A,X,t,{vsPart:"Left Arm"}); h.go(X); L.forEach(p=>{ if((X.incoming||[]).includes(p)) ACT.incDefend({dataset:{id:p.id,k:"EVA"}}); }); h.accept(X,L); } });
  await h.step("restraint",()=>{ const e=E.find(x=>x.b==="Item"&&x.s==="Restraints")||E.find(x=>x.b==="Item"&&/Gag|Rope|Cuff/.test(x.n)); h.go(X); if(e){ X.ui.pePick={key:e.key,by:TAB_ID(A)}; try{ ACT.peAdd(); }catch(err){ X.log.unshift({title:"pe",body:String(err.message)}); } } }); },
"misc rules":async(h)=>{ const g=(st,n,b,o)=>{ try{ return h.give(st,h.entry(n,b),o); }catch(e){ return null; } }; const A=h.mk("Model","Heroine","Pussy"), X=h.mk("Foe","Enemy","Cock");  h.near(A,X);
  await h.step("setup",()=>{ ["Fuckable Nipples","Wrongful Insertion","Sharp Fangs","Swift Form","Skilled Support","Shake It Off","Chastity Barrier","Utility Mage","Generous Split","Dress Malfunction","Social Faux Pas","Parry","Counter Dodge","Deflect","Overflowing Vitality","Curse Sight","Leave No Witnesses","Right To Bear Legs","Mouthful","Death Grip","Boom Expert","Omni-Directional","Proper Cleaning","Selective Casting","Pheromone Attraction"].forEach(n=>g(A,n)); g(X,"Liberated","Curse"); g(X,"Inferiority","Curse");
    X.clothes=[{id:uid(),name:"Shirt",layer:"Outerwear",eq:true,parts:{Chest:{cd:2,max:20}}}]; [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("values",()=>{ h.go(A); A.log.unshift({title:"vals",body:JSON.stringify([holeFor("N"),manaAdj(40,true),apCostOf(null,null),canAimCloth(),rangeBlock("ATT",null),recvAdj("ATT",10)])}); });
  await h.step("repair",()=>{ h.go(X); ACT.clothRepair({dataset:{i:0}}); ACT.repairAllCloth(); });
  await h.step("inferiority dice",()=>{ const o=X.bc.find(x=>BYKEY[x.key].n==="Inferiority"); o.s.vs={[TAB_ID(A)]:1}; h.go(X); X.roll.type="ATT"; X.roll.vs=TAB_ID(A); X.log.unshift({title:"dice",body:JSON.stringify(fxDiceVs("ATT",50))}); h.hit(X,A,"ATT"); });
  await h.step("defend",()=>{ const L=h.roll(X,A,"ATT"); h.go(A); A.log.unshift({title:"rx",body:L.map(p=>rxButtons(p)).join("")}); L.forEach(p=>{ if((A.incoming||[]).includes(p)) ACT.incDefend({dataset:{id:p.id,k:"EVA"}}); }); h.accept(A,L); }); },
// ---- phase 7 (boost rules)
"boost rules":async(h)=>{ const g=(st,n,b,o)=>{ try{ return h.give(st,h.entry(n,b),o); }catch(e){ return null; } }; const A=h.mk("Dragon","Enemy","Cock"), X=h.mk("Heroine","Heroine","Pussy"), B=h.mk("Ally","Enemy","Cock"); h.near(A,X); h.near(A,B);
  await h.step("setup",()=>{ ["Draconic Spirit","Prodigious Spellslinger","Demonic"].forEach(n=>g(A,n)); g(A,"Tentacle Abomination",{tier:0});
    ["Horny","Dangerous Claws","Beast Tongue","Sharp Fangs","Wondrous Wings","Animal Ears","Serpentine Creature","Overcharged","Boom Expert","Rapid Fire","Mana Aura","Dense Mix","Malignus","One-Man Army","Girthy Tentacle","Stalker Tentacle","Rune Trap","Selective Casting","Omni-Directional","Social Faux Pas","Composure"].forEach(n=>g(A,n));
    g(X,"Holy"); ["Cleanse","Divine Healer","Generous Split"].forEach(n=>g(X,n)); [A,X,B].forEach(t=>{ h.go(t); ACT.startBattle(); }); });
  await h.step("values",()=>{ h.go(A); const rx=RX["Second Evasion (Draconic)"]; A.log.unshift({title:"vals",body:JSON.stringify([boostAOE(41,"AOE"),boostAOE(41,"Single"),rx?!!rx.has():null,apCostOf(null,null)])}); h.go(X); X.log.unshift({title:"vals",body:JSON.stringify([rx?!!rx.has():null,boostAOE(41,"AOE")])}); });
  await h.step("attacks",()=>{ h.hit(A,X,"ATT",{part:"Horn"}); h.hit(A,X,"ATT",{part:"Left Arm"}); h.hit(A,X,"GRA",{vsPart:"Left Arm",part:"Fangs"}); h.go(X); X.roll.type="ESC"; X.roll.part="Left Arm"; doCombatRoll(); });
  await h.step("mana aura",()=>{ h.go(A); A.cur.manaAura=20; A.cur.mm=500; ACT.endTurn(); });
  await h.step("evasion",()=>{ const L=h.roll(X,A,"ATT"); h.go(A); L.forEach(p=>{ if((A.incoming||[]).includes(p)) ACT.incDefend({dataset:{id:p.id,k:"EVA"}}); }); A.log.unshift({title:"rx",body:L.map(p=>rxButtons(p)).join("")}); h.accept(A,L); }); }
};
