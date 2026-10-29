// A sample of the gaps found by reading Body and Soul claim by claim (2026-10-29), run on the current build.
// Each check sets the case up and states what the rulebook says; "pass" false means the gap is real (the sheet disagrees).
// Run in the test runner: const B=await load("#appB",current()); await B.rules(SAMPLE.toString())
window.SAMPLE=async(h)=>{
  const out=[]; const S=JSON.stringify;
  const fresh=()=>{ TABS.length=0; ENC={groups:[],rel:{}}; };
  const pair=(ta,tb)=>{ fresh(); const A=h.mk("A",ta||"Heroine","Both"), X=h.mk("X",tb||"Villain","Both"); h.near(A,X); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); t.cur.ap=9; }); return [A,X]; };
  const B_=n=>h.entry(n,"Body")||h.entry(n,"Soul"), I=n=>h.entry(n,"Item");
  const rule=(id,line,txt,f)=>{ try{ const [expect,got]=f(); out.push({id,rule:line+" · "+txt,expect:S(expect),got:S(got),pass:S(expect)===S(got)}); }catch(e){ out.push({id,rule:line+" · "+txt,expect:"no error",got:String(e&&e.message||e),pass:false}); } };
  const dmgOf=(A,X,o)=>{ const L=h.roll(A,X,"ATT",o); return L.length?L[0].dmg:null; };
  // control: a rule the reading marked built
  rule("control.silk","Body 223","Silk Hiding Steel: Physical Damage is always 2 (unarmed)",()=>{ const [A,X]=pair(); h.give(A,B_("Silk Hiding Steel")); h.go(A); return [2,dmgOf(A,X)]; });
  rule("gap.silk","Body 225","Silk Hiding Steel: a Ranged Weapon's EPD still counts (Light one-handed Ranged: +8, so 10)",()=>{ const [A,X]=pair(); h.give(A,B_("Silk Hiding Steel")); const w=h.give(A,I("Weapon User"),{tier:2,tier2:3}); w.eq=true; h.go(A); return [10,dmgOf(A,X,{weapon:w.id})]; });
  rule("gap.fallenMG","Soul 593–599","A Fallen Magical Girl counts as Fallen for Sacratus / Cleanse / Purify / Exonerate",()=>{ const [A]=pair(); h.give(A,B_("Henshin A Go Go Baby!")); h.give(A,B_("Magical Girl Transformation"),{tier:1}); h.go(A); return [true,unholy(A)]; });
  rule("gap.avatar","Body 4000","Avatar: Main Body at 0 HP doesn't Defeat a Villain",()=>{ const [,X]=pair(); h.give(X,B_("Avatar")); h.go(X); X.hp["Main Body"]=0; return [false,defeatedNow(X)]; });
  rule("gap.offWithHead","Body 3584","Off With Their Head: Head at 0 HP Defeats them",()=>{ const [,X]=pair(); h.give(X,B_("Off With Their Head")); h.go(X); X.hp.Head=0; return [true,defeatedNow(X)]; });
  rule("gap.undead","Body 4097","Undead: Main Body at 0 HP doesn't Defeat a Villain while other parts have HP",()=>{ const [,X]=pair(); h.give(X,B_("Undead")); h.go(X); X.hp["Main Body"]=0; return [false,defeatedNow(X)]; });
  rule("gap.unbirth","Body 2313","Unbirth Reincarnation: at Stage 3 the Opponent's Attack is Disabled",()=>{ const [A,X]=pair(); h.go(X); for(let i=0;i<3;i++) devour({from:"A",fromId:TAB_ID(A)},"Unbirth"); return [true,compute(X).dice.disabled.has("ATT")]; });
  rule("gap.veil","Body 1346","Through The Veil (Active): a Physical Attack reaches an Apparition",()=>{ const [A,X]=pair(); h.give(A,B_("Through The Veil")); A.cur.veil=true; h.give(X,B_("Apparition")); h.go(A); return [1,h.roll(A,X,"ATT").length]; });
  rule("gap.tangled","Body 1185","Tangled: a hit on a Hair Tendril takes double the damage from its Mana (10 damage: 1000 → 980)",()=>{ const [A,X]=pair(); h.give(X,B_("Rapunzel")); h.give(X,B_("Tangled")); h.go(X); X.cur.hair=1000; const L=h.roll(A,X,"ATT",{vsPart:"Hair Tendrils"}); L.forEach(p=>p.dmg=10); h.accept(X,L); return [980,X.cur.hair]; });
  return out;
};
