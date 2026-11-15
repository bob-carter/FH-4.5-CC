// ======================= REGISTRY: CLOTHING STYLES (Item registry plan, phase 7) =======================
// One record per clothing style (Stunning Style). Data: m (modifiers on the wearer), cdx (CD multiplier per body part),
// nocd (excluded from the CD Lewd / Violate penalty), covered / exposed, d (description). Rule slots read by the
// clothing code: noSP (a hit skips SP and goes straight to CD), spX (damage to SP ×n), w (extra Weight), spRepair (outside
// battle each SP restores this much CD: the SP → CD button). STYLES (engine.js)
// is filled from these records in this order; the style picker lists them in it.
const STYLE_RECS = {};
function STYLE(name, rec) {
  if (STYLE_RECS[name]) throw new Error("STYLE: " + name + " registered twice");
  STYLE_RECS[name] = STYLES[name] = Object.assign({ name, m: {} }, rec);
  return STYLES[name];
}
const styleRec = n => STYLE_RECS[n] || {};
STYLE("Practical", { m: { EVA: -1 }, cdx: 2, d: "CD ×2 per body part; −1 Evasion." });
STYLE("Skimpy", { m: { LEW: 1 }, cdx: 0.5, d: "CD halved per body part; +1 Lewd." });
STYLE("Comfy", { d: "Spells housed within cost half." });
STYLE("Form Fitting", { d: "Can only be enhanced with Technique/Deception Physical Traits." });
STYLE("Classy", { noSP: 1, spRepair: 10, d: "Always takes damage directly; SP×10 restores CD outside battle." });
STYLE("Plain", { spX: 2, d: "CD restored ×2; SP damage ×2." });
STYLE("Cute", { m: { SP: 4 }, d: "+4 Max SP; body parts only drop to 0 after a number of hits at 0 SP." });
STYLE("Well-Worn", { d: "Effects stay active at 0 CD; CD permanently low." });
STYLE("Fortified", { w: 1, d: "Damage negated = Max SP ÷ 4; +1 Weight." });
STYLE("Super", { m: { BPD: 4 }, d: "+4 Base Physical Damage (true damage to self at half CD)." });
STYLE("Sexy", {
  m: { LEW: 1, VIO: 1, ATT: -2 },
  nocd: 1,
  d: "Excluded from the CD Lewd/Violate penalty; +1 Lewd & Violate, −2 Attack."
});
STYLE("Ugly", { m: { LEW: -4, VIO: -4 }, d: "−4 Lewd & Violate to you and all Near characters." });
STYLE("Cool", { d: "+2 SP on top-20% Offensive/RES rolls; −4 SP on any Sensitivity roll or bottom-20% roll." });
STYLE("Passé", { d: "You and Near characters −4 SP per turn." });
STYLE("Slutty", { exposed: 1, d: "Covered parts are always considered Exposed." });
STYLE("Conservative", { covered: 1, d: "Covered parts stay Covered even at 0 CD." });
