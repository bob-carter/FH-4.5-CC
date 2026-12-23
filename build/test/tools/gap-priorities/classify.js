// gaps by entry (gapdump.js) → system, effort. SYS, MAP and EFF are hand-kept: when a system is built, take it out of SYS and MAP
// (what is left of its entries then counts as quick or standalone)
const W={S:1,M:3,L:8,XL:20};
const SYS={
 quick:{name:"Quick fixes",effort:"S",desc:"Small gaps owned by one entry, each its own fix and test.",unblocks:"",deps:""},
 devour:{name:"Devour stages",effort:"M",desc:"The stages, their Pleasure, Attack Disabled and the Stage 6 Defeat are built. Missing for both entries: the Escape Roll challenge, the full-stomach penalties and the release.",unblocks:"Unbirth Reincarnation and Vore-ior.",deps:""},
 armor:{name:"Armor coverage",effort:"M",desc:"Armor Pieces' protection list for the parts they cover, and the Head armor Open / Enclosed choice.",unblocks:"The Armor Piece sections of Items, plus Beast Tongue / Mouthful under an Enclosed helmet.",deps:""},
 toys:{name:"Pacification toy models",effort:"M",desc:"The per-model options of worn and inserted toys that are still rule text.",unblocks:"The Onaholes, Dildos, Butt Plugs, Gags and Bridle riding that still have gaps.",deps:""},
 size:{name:"Size",effort:"L",desc:"One size model (Super Giant / Super Mini, Embiggen / Miniaturize tiers, Enlarged / Shrunken items) that weights, targeting and attacks read.",unblocks:"Super Giant and Super Mini.",deps:""},
 multipart:{name:"Per-part characteristics",effort:"L",desc:"Characteristics attached to one body part of many (each Head, Tentacle or Tail), with extra parts scaling clothing CD.",unblocks:"Multi-Headed, Multi-Tentacled and clothing CD for extra limbs.",deps:""},
 terrain:{name:"Terrain",effort:"L",desc:"Out of scope for now. The optional GM terrain rules: an encounter-level terrain setting (water, land, vegetation, flooring) with its Elemental and Characteristic interactions.",unblocks:"All the Terrain sections of Base Mechanics.",deps:""},
 builder:{name:"Custom-creation builders",effort:"XL",desc:"One point-buy builder framework (cost, Tier, Roll Types, Effects), then a builder per entry on top of it.",unblocks:"S.P.E.L.L Creation, The Art of War, Dramatic Call, Combo Spell, and Prodigious Spellslinger's Combo Spell boost.",deps:""},
 standalone:{name:"Standalone entries",effort:"varies",desc:"Larger gaps owned by one entry that need no shared system: each is its own piece of work.",unblocks:"",deps:""},
};
const MAP={
 devour:["Unbirth Reincarnation","Vore-ior"],
 armor:["(section) Items: Left Lower Leg","(section) Items: Enclosed","(section) Items: Open"],
 toys:["Pussy Onahole","Mouth Onahole","Ass Onahole","Voodoo Onahole","Strap-On Dildo","Exotic Dildo","Double-Sided Dildo","Mimic Onahole","Tail Butt Plug","Silicone Butt Plug","Strap-On Gag","Funnel Gag","Bridle"],
 size:["Super Giant","Super Mini"],
 multipart:["Multi-Headed","Multi-Tentacled","Multi-Tailed","(section) Items: Clothing","(section) Body: Main"],
 builder:["Special Phenomenon Event Literalism Law (S.P.E.L.L) Creation","The Art of War","Dramatic Call","Combo Spell","Prodigious Spellslinger"]};
const BY={}; for(const [s,L2] of Object.entries(MAP)) L2.forEach(n=>BY[n]=s);
// effort for standalone entries (judged from what's missing), else by size
const EFF={"Cryptoid Symbiont":"XL","Shan":"L","Avatar":"M","Off With Their Head":"S","Tentacle Abomination":"M","Soul Rend":"L","Amorphous Blob":"L","Harm":"M","Innocence":"M","Doppelganger":"M","Possessive":"M","Hat":"M","Special Ammo":"M","Shock Collar":"M","Dangerous Claws":"M","Handicapped":"M","Apparition":"M","Shinobi No Jutsu":"M","Heal":"M","Augmented Reality Visor":"M","Minion Recruitment":"L","Nosey Snout":"M","Attack Order":"M","Fashion Coordinator":"M","Detachable":"M","Pills & Injectables":"M","Gloves":"S","Spiritual Object":"M","Extra Storage":"M","Mirror":"S","Vassago":"S","Furfur":"S","Balam":"S","Magical Girl Transformation":"M","Apothecary":"M","Mana Cocoon":"S","White Armoury":"M","Devious Trap":"M","True Shapeshifter":"M","Tangled":"S","Fragrant Mixture":"S","Ritual Channeling":"S","(section) Curses: Blessing Manifestation":"M","D.R.A.I.N (Detain Remove Analyze Isolate Negate)":"S","(section) Magic: Both":"M","Unrefined Gemstone":"S","Consumable Connoisseur":"M","Explosive Crash":"S","Pressure Tank":"S","T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)":"S","(section) Items: Layering":"M","S.P.L.U.R (Super Pressurized Lactation Udder Rifle)":"M","Incantation":"M","Horny":"S","Modification Tentacle":"S","Carnal Mode Transformation":"S","Holy":"S","Style Is Substance":"S","(section) Magic: Corrupted":"M","Heart Knight":"S","Disorientation":"S","Empyreal Plane":"M","Blind Savant":"S","Cufflink":"S"};
const QUICK=new Set(["Gloves","Mirror","Vassago","Furfur","Balam","Mana Cocoon","Tangled","Fragrant Mixture","Ritual Channeling","D.R.A.I.N (Detain Remove Analyze Isolate Negate)","Unrefined Gemstone","Explosive Crash","Pressure Tank","T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)","Horny","Modification Tentacle","Carnal Mode Transformation","Holy","Style Is Substance","Heart Knight","Disorientation","Blind Savant","Cufflink"]);
// an entry on the partial table has its effort there (report-notes.json, the row's fourth field)
const TABLE=Object.fromEntries(JSON.parse(require("fs").readFileSync(require("path").join(__dirname,"..","..","report-notes.json"),"utf8")).partial.map(p=>[p[0],p[3]]));
const RANK={S:1,M:2,L:3,XL:4};
module.exports=L=>{
const rows=L.map(e=>{ const why=Object.keys(e.why).join(" · ").replace(/\s+/g," ");
  let sys=BY[e.n]||(/^Terrain \(optional GM rules/.test(why)?"terrain":undefined);
  // the lower of the hand-kept effort and what the number of gaps left suggests: entries shrink as they are built
  const left=e.gap<=2?"S":e.gap<=9?"M":e.gap<=30?"L":"XL", hand=EFF[e.n], row=TABLE[e.n], effort=row?row:hand&&RANK[hand]<RANK[left]?hand:left;
  if(!sys) sys=(effort==="S"||QUICK.has(e.n))?"quick":"standalone";
  const book=/^\(section\) (\w+)/.test(e.n)?e.n.match(/^\(section\) (\w+)/)[1]:{Body:"Body",Soul:"Soul",Magic:"Magic",Physical:"Physical",Item:"Items",Seal:"Items",Clothing:"Items",Modification:"Items",Custom:"Items",Blessing:"Curses",Curse:"Curses",BCTrait:"Curses"}[e.kind]||e.kind;
  return {n:e.n.replace(/^\(section\) \w+: /,"§ "),kind:/^\(section\)/.test(e.n)?"Section":e.kind,book,gap:e.gap,built:e.built,effort,sys,why}; });
const sys=Object.entries(SYS).map(([id,s])=>{ const R=rows.filter(r=>r.sys===id); const gaps=R.reduce((a,r)=>a+r.gap,0); const w=(s.effort in W&&id!=="quick")?W[s.effort]:R.reduce((a,r)=>a+(W[r.effort]||0),0);
  return Object.assign({id,entries:R.length,gaps,weight:w,score:w?+(gaps/w).toFixed(1):0},s); });
return {rows,sys}; };
