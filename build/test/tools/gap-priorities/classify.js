// gaps by entry → system, effort, priority; writes report-data.json
const fs=require("fs"); const L=require(__dirname+"/gaps-by-entry.json");
const W={S:1,M:3,L:8,XL:20};
const SYS={
 defeat:{name:"Defeat conditions",effort:"S",desc:"A registry hook so an entry can change when a character counts as Defeated. Today the check only reads Main Body HP.",unblocks:"Undead, Avatar, Off With Their Head and Tentacle Abomination (all four are bugs: they are Defeated at the wrong time). Multi-Headed and Apparition use the same hook later.",deps:""},
 quick:{name:"Quick fixes (note → mechanic)",effort:"S",desc:"Single-entry gaps where the sheet shows a note or prompt, and an existing flag, modifier or hook could apply it.",unblocks:"Many small entries; each is about an hour of work and needs a test.",deps:""},
 voice:{name:"Voice and suggestion",effort:"M",desc:"Hypnotic Suggestion's suggestion table (Resistance threshold and effect per suggestion), plus a voice range / potency modifier that voice effects read.",unblocks:"Hypnotic Suggestion and Obedience Collar (the collar uses the same table), Codependency, Megaphone (replaces its wrong Cheer Gear wiring), Headphones, Brainwashing Headphones, Spiral Pupils.",deps:""},
 semen:{name:"Ejaculation and impregnation",effort:"M",desc:"Hooks on Ejaculation, Semen landing and Impregnation, plus a pregnancy-protection flag that Fertilization Mark and Contraceptive Magic set and clear.",unblocks:"Quick Shot's table, Kegel Expert and Gut Smasher's forced Ejaculation, Extra Thick Load, Egg Laying Tentacle's birth, Payload Vibrator and Tentacle Gag's Balls Characteristic, Corrupting Cum, Deep Focus, Glutton.",deps:""},
 devour:{name:"Devour stages",effort:"M",desc:"One stage model for being swallowed: Pleasure multipliers by stage, Attack disabled from Stage 3, the Escape challenge and the after-meal penalties.",unblocks:"Unbirth Reincarnation and Vore-ior (they share it). Fixes the Stage 5 vs Stage 3 bug.",deps:""},
 armor:{name:"Armor coverage",effort:"M",desc:"Armor Pieces' protection list for the parts they cover, and the Head armor Open / Enclosed choice.",unblocks:"The Armor Piece sections of Items, plus Beast Tongue / Mouthful under an Enclosed helmet.",deps:""},
 airborne:{name:"Artificial Lift",effort:"S",desc:"The flight-gear group rule: 1 AP to become Airborne or Grounded, immunities while Airborne, falling when destroyed.",unblocks:"The Artificial Lift section and Gravity Drive.",deps:""},
 rocket:{name:"Item launching",effort:"M",desc:"Loading an item into R.O.C.K.E.T and launching it at Far / Distant targets.",unblocks:"R.O.C.K.E.T and its Restraints and Miscellaneous sections.",deps:""},
 toys:{name:"Pacification toy models",effort:"M",desc:"The per-model options of worn and inserted toys (Item plan phase 2 left them out): Sensitivity bonus, Ejaculation threshold, linked characters.",unblocks:"The Onaholes, Voodoo / Mimic Onahole, Strap-On / Exotic / Double-Sided Dildo, Tail and Silicone Butt Plug, Strap-On and Funnel Gag, Bridle riding.",deps:"Partly the Ejaculation hooks (Ejaculation thresholds)."},
 size:{name:"Size",effort:"L",desc:"One size model (Super Giant / Super Mini, Embiggen / Miniaturize tiers, Enlarged / Shrunken items) that weights, targeting and attacks read.",unblocks:"Super Giant and Super Mini.",deps:""},
 devourX:{},
 multipart:{name:"Per-part characteristics",effort:"L",desc:"Characteristics attached to one body part of many (each Head, Tentacle or Tail), with extra parts scaling clothing CD.",unblocks:"Multi-Headed, Multi-Tentacled, Multi-Tailed, clothing CD for extra limbs, one Main Tentacle.",deps:"The Defeat hook (now built) for a Head or Tentacle that Defeats them."},
 tech:{name:"Tech and Mana Battery",effort:"L",desc:"A shared model of Tech: a Mana Battery, toggles, being disabled or hacked, and per-Tech states.",unblocks:"Transformative Mech Suit, Power Armor Upgrade, Cybernetics' special Mods, Gremlin, Virtual Illness, Multipartite, Polymorphic, EMP Ray, Artifact of Power.",deps:"Tool Forms, for the War Trophy / Perverse Palladium / Battery Bitch rows of Virtual Illness and Multipartite."},
 mods:{name:"Modification options",effort:"L",desc:"Making each option of Profane, Sanctified and the other Modifications do what its text says, plus Tsukumogami's per-Soul effects.",unblocks:"Profane, Sanctified, Tsukumogami, Magick Foci, Reload, Sentimental Memento, and Cleanse / Purify negating Profane Items.",deps:"Tsukumogami's per-Soul effects read the Soul entries it grants."},
 terrain:{name:"Terrain",effort:"L",desc:"The optional GM terrain rules: an encounter-level terrain setting (water, land, vegetation, flooring) with its Elemental and Characteristic interactions.",unblocks:"All the Terrain sections of Base Mechanics.",deps:"Optional rules; you may prefer to mark them text."},
 tool:{name:"Tool Forms",effort:"XL",desc:"Tool Conversion as a whole: converting an Opponent into a Tool, the seven Tool Forms and their effects.",unblocks:"Tool Conversion, Mother Of A Thousand Young's Seedbed incompatibility, and the Tool Form rows of Virtual Illness and Multipartite.",deps:""},
 builder:{name:"Custom-creation builders",effort:"XL",desc:"One point-buy builder framework (cost, Tier, Roll Types, Effects), then a builder per entry on top of it.",unblocks:"S.P.E.L.L Creation, The Art of War, Dramatic Call, Combo Spell, and Prodigious Spellslinger's Combo Spell boost.",deps:""},
 narrative:{name:"Narrative by your decision",effort:"-",desc:"Entries you decided stay rule text: the Narrative-tool Items (2026-10-23) and the Seal Authorities beyond the combat ones. They count as gaps only because no code applies them.",unblocks:"Nothing to build. Reclassifying them as text would make the gap count honest.",deps:""},
 standalone:{name:"Standalone entries",effort:"varies",desc:"Gaps owned by one entry that need no shared system: each is its own piece of work.",unblocks:"",deps:""},
};
delete SYS.devourX;
const MAP={defeat:[],
 voice:["Hypnotic Suggestion","Obedience Collar","Codependency","Megaphone","Earwear","Brainwashing Headphones","Spiral Pupils"],
 semen:["Quick Shot","Extra Thick Load","Kegel Expert","Gut Smasher","Egg Laying Tentacle","Payload Vibrator","Tentacle Gag","Corrupting Cum","Fertilization Mark","Contraceptive Magic","Deep Focus","Glutton"],
 devour:["Unbirth Reincarnation","Vore-ior"],
 airborne:["Gravity Drive","(section) Items: Cost: 1 AP"],
 rocket:["R.O.C.K.E.T (Reusable Object Compact Kinetic Ejection Thruster)","(section) Items: Miscellaneous","(section) Items: Restraints"],
 armor:["(section) Items: Left Lower Leg","(section) Items: Enclosed","(section) Items: Open"],
 toys:["Pussy Onahole","Mouth Onahole","Ass Onahole","Voodoo Onahole","Strap-On Dildo","Exotic Dildo","Double-Sided Dildo","Mimic Onahole","Tail Butt Plug","Silicone Butt Plug","Strap-On Gag","Funnel Gag","Bridle"],
 size:["Super Giant","Super Mini"],
 multipart:["Multi-Headed","Multi-Tentacled","Multi-Tailed","(section) Items: Clothing","(section) Body: Main"],
 tech:["Transformative Mech Suit","Power Armor Upgrade","Cybernetics","Gremlin","Virtual Illness","Multipartite","Polymorphic","EMP Ray","Artifact of Power"],
 mods:["Tsukumogami","Profane","Sanctified","Magick Foci","Reload","Sentimental Memento","Cleanse","Purify"],
 tool:["Tool Conversion","Mother Of A Thousand Young"],
 builder:["Special Phenomenon Event Literalism Law (S.P.E.L.L) Creation","The Art of War","Dramatic Call","Combo Spell","Prodigious Spellslinger"]};
const BY={}; for(const [s,L2] of Object.entries(MAP)) L2.forEach(n=>BY[n]=s);
// effort for standalone entries (judged from what's missing), else by size
const EFF={"Cryptoid Symbiont":"XL","Shan":"L","Avatar":"M","Off With Their Head":"S","Tentacle Abomination":"M","Soul Rend":"L","Amorphous Blob":"L","Harm":"M","Innocence":"M","Doppelganger":"M","Possessive":"M","Hat":"M","Special Ammo":"M","Shock Collar":"M","Dangerous Claws":"M","Handicapped":"M","Apparition":"M","Shinobi No Jutsu":"M","Heal":"M","Augmented Reality Visor":"M","Minion Recruitment":"L","Nosey Snout":"M","Attack Order":"M","Fashion Coordinator":"M","Detachable":"M","Pills & Injectables":"M","Gloves":"S","Spiritual Object":"M","Extra Storage":"M","Mirror":"S","Vassago":"S","Furfur":"S","Balam":"S","Magical Girl Transformation":"M","Apothecary":"M","Mana Cocoon":"S","White Armoury":"M","Devious Trap":"M","True Shapeshifter":"M","Tangled":"S","Fragrant Mixture":"S","Ritual Channeling":"S","(section) Curses: Blessing Manifestation":"M","D.R.A.I.N (Detain Remove Analyze Isolate Negate)":"S","(section) Magic: Both":"M","Unrefined Gemstone":"S","Consumable Connoisseur":"M","Explosive Crash":"S","Pressure Tank":"S","T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)":"S","(section) Items: Layering":"M","S.P.L.U.R (Super Pressurized Lactation Udder Rifle)":"M","Incantation":"M","Horny":"S","Modification Tentacle":"S","Carnal Mode Transformation":"S","Holy":"S","Style Is Substance":"S","(section) Magic: Corrupted":"M","Heart Knight":"S","Disorientation":"S","Empyreal Plane":"M","Blind Savant":"S","Cufflink":"S"};
const QUICK=new Set(["Gloves","Mirror","Vassago","Furfur","Balam","Mana Cocoon","Tangled","Fragrant Mixture","Ritual Channeling","D.R.A.I.N (Detain Remove Analyze Isolate Negate)","Unrefined Gemstone","Explosive Crash","Pressure Tank","T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)","Horny","Modification Tentacle","Carnal Mode Transformation","Holy","Style Is Substance","Heart Knight","Disorientation","Blind Savant","Cufflink"]);
const BUG=new Set(["Unbirth Reincarnation","Megaphone","Silk Hiding Steel","Vore-ior"]);
const rows=L.map(e=>{ const why=Object.keys(e.why).join(" · ").replace(/\s+/g," ");
  let sys=BY[e.n]||(/^Terrain \(optional GM rules/.test(why)?"terrain":undefined); const narrative=(e.kind==="Item"&&/Narrative tool/.test(why))||(e.kind==="Seal"&&e.n!=="Shan"&&/no behaviour \(none\)/.test(why))||e.n==="Seals of Ars Goetia";
  if(!sys&&narrative) sys="narrative";
  let effort=sys&&sys!=="narrative"&&sys!=="standalone"?null:null;
  if(sys==="narrative") effort="-"; else if(EFF[e.n]) effort=EFF[e.n]; else effort=e.gap<=2?"S":e.gap<=9?"M":e.gap<=30?"L":"XL";
  if(!sys) sys=(effort==="S"||QUICK.has(e.n))?"quick":"standalone";
  const book=/^\(section\) (\w+)/.test(e.n)?e.n.match(/^\(section\) (\w+)/)[1]:{Body:"Body",Soul:"Soul",Magic:"Magic",Physical:"Physical",Item:"Items",Seal:"Items",Clothing:"Items",Modification:"Items",Custom:"Items",Blessing:"Curses",Curse:"Curses",BCTrait:"Curses"}[e.kind]||e.kind;
  return {n:e.n.replace(/^\(section\) \w+: /,"§ "),kind:/^\(section\)/.test(e.n)?"Section":e.kind,book,gap:e.gap,built:e.built,effort,sys,bug:BUG.has(e.n),why}; });
const sys=Object.entries(SYS).map(([id,s])=>{ const R=rows.filter(r=>r.sys===id); const gaps=R.reduce((a,r)=>a+r.gap,0); const w=(s.effort in W&&id!=="quick")?W[s.effort]:R.reduce((a,r)=>a+(W[r.effort]||0),0);
  return Object.assign({id,entries:R.length,gaps,bugs:R.filter(r=>r.bug).length,weight:w,score:w?+(gaps/w).toFixed(1):0},s); });
fs.writeFileSync(__dirname+"/report-data.json",JSON.stringify({rows,sys},null,1));
console.log(sys.map(s=>s.id.padEnd(11)+String(s.entries).padStart(4)+String(s.gaps).padStart(6)+"  "+s.effort+"  score "+s.score).join("\n"));
console.log("total",rows.reduce((a,r)=>a+r.gap,0),rows.length);
