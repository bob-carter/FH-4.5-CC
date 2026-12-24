// ======================= REGISTRY: CLOTHING STYLES (Item registry plan, phase 7) =======================
// One record per clothing style (Stunning Style). Data: m (modifiers on the wearer), cdx (CD multiplier per body part),
// nocd (excluded from the CD Lewd / Violate penalty), covered / exposed, d (description). Rule slots read by the
// clothing code: noSP (a hit skips SP and goes straight to CD), spX (damage to SP ×n), hit (a hit at 0 SP: its text), w (extra Weight), spRepair (outside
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
STYLE("Comfy", { d: "Can only be Enhanced or Integrated with Spells; Spells housed within cost half." });
STYLE("Form Fitting", {
  d: "Can only be enhanced with Technique/Deception Physical Traits, in their Dedicated Warrior version; with that Soul each also gives +2 Evasion.",
  // "If they have Dedicated Warrior, each Trait will instead give a Bonus of +2 Evasion"
  fx(st, c, add) {
    const n = regRule(st, "dwUpgrades") ? housedKeys(c).length : 0;
    if (n) add("EVA", 2 * n, c.name + " (Form Fitting, Dedicated Warrior)");
  }
});
STYLE("Classy", { noSP: 1, spRepair: 10, d: "Always takes damage directly; SP×10 restores CD outside battle." });
STYLE("Plain", { spX: 2, d: "CD restored ×2; SP damage ×2." });
STYLE("Cute", {
  m: { SP: 4 },
  d: "+4 Max SP; body parts only drop to 0 after a number of hits at 0 SP.",
  // no Body Part takes damage until enough hits at 0 SP; then every Body Part drops to Zero CD
  hit(c, part) {
    const need = cuteNeed(c);
    c.cuteHits = (c.cuteHits | 0) + 1;
    if (c.cuteHits < need)
      return c.name + " (" + part + "): Cute, hit " + c.cuteHits + " of " + need + " at 0 SP, CD unchanged";
    for (const p in c.parts) c.parts[p].cd = 0;
    c.cuteHits = 0;
    return c.name + ": Cute, hit " + need + " of " + need + " at 0 SP: every Body Part drops to Zero CD";
  }
});
STYLE("Well-Worn", {
  d: "Effects stay active at 0 CD; CD per Body Part fixed: Underclothes 2, Outerwear 4, Overwear 6, Armor 2–10 by Weight.",
  // the universal values are twice the hits Cute counts: 1 / 2 / 3 by layer, 1 to 5 by Armor Weight
  cdSet: c => cuteNeed(c) * 2
});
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

// ---- the styles' rules that act in play (Items, Stunning Style): one record for the modification, always slots
const styleWorn = (st, s) => (st.simpleCloth ? [] : st.clothes || []).filter(c => c.eq !== false && styleOf(c) === s);
// Fashion Coordinator with a full outfit of that style: its upgrade replaces the style's own rule
const fcStyle = (st, s) => typeof fashionStyle === "function" && fashionStyle(st) === s;
// Plain: "All CD restored to it is Doubled" (Fashion Coordinator Plain: Quadrupled)
const cdRestoreX = (st, c) => (styleOf(c) !== "Plain" ? 1 : fcStyle(st, "Plain") ? 4 : 2);
// Classy: SP x 10 = CD Restored (Fashion Coordinator Classy: SP x 20)
const classyX = (st, c) =>
  (styleRec(styleOf(c)).spRepair || 0) * (styleOf(c) === "Classy" && fcStyle(st, "Classy") ? 2 : 1);
// Cool: +2 SP on a Successful top-20 % Offensive or Resistance Roll (Fashion Coordinator Cool: +4)
const coolN = st => (styleWorn(st, "Cool").length ? (fcStyle(st, "Cool") ? 4 : 2) : 0);
function coolTop(st) {
  const n = coolN(st);
  if (!n) return "";
  const b = st.cur.sp | 0;
  addSP(st, n, "Cool style");
  return st.cur.sp > b ? " · " + tabName(st) + " +" + (st.cur.sp - b) + " SP (Cool)" : "";
}
function coolLose(st, why) {
  if (!coolN(st)) return;
  const b = st.cur.sp | 0;
  st.cur.sp = Math.max(0, b - 4);
  if (b !== st.cur.sp) log("Cool style", tabName(st) + ": −" + (b - st.cur.sp) + " SP (" + why + ")");
}
// Cute: the hits at 0 SP before every Body Part drops to Zero CD
const CUTE_HITS = { Underwear: 1, Outerwear: 2, Overwear: 3 },
  CUTE_ARMOR = { Light: 1, Medium: 2, Heavy: 3, Cumbersome: 4, Leaden: 5 };
function cuteNeed(c) {
  if (c.layer === "Armor") return CUTE_ARMOR[Object.keys(ARMOR_CD).find(k => WEIGHTS[k] === (c.w || 0))] || 1;
  return CUTE_HITS[c.layer] || 1;
}
// Fortified: the Body Parts a piece is Equipped to (its clothing sections)
const FORT_COVER = Object.assign({}, ARMOR_COVER, {
  "Main Body": ["Shoulders", "Chest", "Stomach", "Hips", "Ass", "Genitalia"]
});
// a piece with all its CD at Zero: its Traits stop, except Well-Worn's ("will remain Active even if the Outfit has all its CD reduced to Zero")
const clothSpent = c => paDead(c) && styleOf(c) !== "Well-Worn";
// the Traits housed in a piece (its modifications that grant one)
const housedKeys = c =>
  (c.mods || []).flatMap(m => {
    const M = m && typeof m !== "string" && !m.disabled && !m.supp && MODS[m.n];
    return M && M.grantKeys ? M.grantKeys(m, c).filter(Boolean) : [];
  });
// Form Fitting: "Can use the Upgraded Version from Dedicated Warrior without the need to possess that Soul": the Traits housed in
// the Form Fitting pieces worn now. dwFor(st, n): the Upgraded Version of one Trait (its name, or a rule or flag it gives)
const formTraits = st =>
  styleWorn(st, "Form Fitting")
    .flatMap(c => (clothSpent(c) ? [] : housedKeys(c).map(k => BYKEY[k])))
    .concat(dcDed(st)); // Dramatic Call · Dedicated
const dwFor = (st, n) =>
  regRule(st, "dwUpgrades") ||
  (!!st &&
    formTraits(st).some(e => e && (e.n === n || (e.fl || {})[n] || ((REGS[e.n] || {}).rules || {})[n] !== undefined)));
const pieceCd = c => Object.keys(c.parts).reduce((a, p) => a + effCd(c, p), 0),
  pieceMax = c => Object.keys(c.parts).reduce((a, p) => a + effMax(c, p), 0);
// Comfy: "Can only be Enhanced or Integrated with Spells"; Form Fitting: "only … with Physical Traits from Technique and Deception"
const styleTraitOK = (c, k) => {
  const s = styleOf(c),
    e = BYKEY[k];
  if (!e) return true;
  if (s === "Comfy") return e.b === "Magic" && /Spell/.test(e.meta || "");
  if (s === "Form Fitting") return e.b === "Physical" && /^(Technique|Deception)/.test(e.g || "");
  return true;
};
// the Traits housed in a Comfy piece worn now (Enhanced / Integrated: the modifications that grant one)
const comfyHas = (st, key) =>
  styleWorn(st, "Comfy").some(c =>
    (c.mods || []).some(m => {
      const M = m && typeof m !== "string" && !m.disabled && !m.supp && MODS[m.n];
      return !!(M && M.grantKeys && M.grantKeys(m, c).includes(key));
    })
  );
// the Comfy Spell the roll is casting now: its key, or ""
const comfyKey = st => {
  const ts = st === ST ? curTraitSpell() : null;
  return ts && ts.e && comfyHas(st, ts.e.key) ? ts.e.key : "";
};
// Fashion Coordinator (Comfy): "Can Cast each Enhanced or Integrated Spell for Zero Mana Once per battle"
const comfyFree = (st, k) => fcStyle(st, "Comfy") && inBattle() && !(st.cur.comfyUsed || {})[k];
const comfyCast = st => {
  const k = comfyKey(st);
  if (!k || !comfyFree(st, k)) return;
  (st.cur.comfyUsed = st.cur.comfyUsed || {})[k] = 1;
  log("Fashion Coordinator (Comfy)", BYKEY[k].n + " cast for Zero Mana (Once per battle)");
};
REG("Stunning Style", {
  order: 30,
  always: {
    // Comfy: "Any Spells housed within them will have their Cost Halved (Rounded Down)"
    manaCost(st, v, c, spell) {
      const k = spell ? comfyKey(st) : "";
      if (k) return comfyFree(st, k) ? 0 : fl(v / 2);
    },
    spellCast(st) {
      comfyCast(st);
    },
    battleStart(st) {
      delete st.cur.comfyUsed;
    },
    // Ugly: All Near Characters receive -4 Lewd and Violate (the wearer's own is the style's modifier)
    mods(st) {
      if ((TABS || []).some(t => t !== st && styleWorn(t, "Ugly").length && rangeBetween(st, t) === "Near"))
        return [
          ["LEW", -4, "Ugly style (Near)"],
          ["VIO", -4, "Ugly style (Near)"]
        ];
    },
    // Passé: Yourself and All Near Characters -4 SP per Turn, at the start of the wearer's turn (user ruling 2026-12-15)
    turnStart(st, notes) {
      if (!styleWorn(st, "Passé").length || fcStyle(st, "Passé")) return;
      [st]
        .concat((TABS || []).filter(t => t !== st && rangeBetween(st, t) === "Near"))
        .forEach(t => (t.cur.sp = Math.max(0, (t.cur.sp | 0) - 4)));
      notes.push("Passé style: −4 SP to them and everyone Near");
    },
    // Cool: -4 SP on an Offensive (Combat Spells too: user ruling 2026-12-15) / Resistance Roll in the Bottom Twenty Percent,
    // and on Any Sensitivity Roll
    afterRoll(st, res) {
      const k = (st.roll || {}).type || "";
      if (k.startsWith("TSPELL:")) comfyCast(st);
      if (res && res.bot && (OFFR.includes(k) || k === "RES" || k.startsWith("SPELL:")))
        coolLose(st, "Bottom 20 % roll");
    },
    sensPost(st, res) {
      if (res && res.total) coolLose(st, "Sensitivity Roll");
    },
    // Fortified: Direct Damage to a Body Part it is Equipped to is lowered by Max Total SP ÷ 4 (none at Zero CD)
    damaged(st, r, p, part) {
      if (!(r.d > 0) || (p && p.ignoreDN) || fcStyle(st, "Fortified")) return r;
      const cps = FORT_COVER[part] || [part],
        on = styleWorn(st, "Fortified").some(c => cps.some(cp => c.parts[cp]) && pieceCd(c) > 0),
        n = on ? fl(spMaxOf(st) / 4) : 0;
      if (!n) return r;
      const d = Math.max(0, r.d - n);
      return { d, txt: r.txt + "Fortified style: −" + (r.d - d) + " · " };
    },
    // Super: at half CD or less, every Physical Damage they inflict gives them 4 × Super pieces True Damage to the Main Body
    landed(A, T, p, dealt) {
      if (!(dealt > 0) || !p || p.type !== "ATT") return;
      const L = styleWorn(A, "Super");
      if (!L.some(c => pieceCd(c) <= fl(pieceMax(c) / 2))) return;
      const n = 4 * L.length;
      trueHit(A, "Main Body", n, "Super style");
      return tabName(A) + " takes " + n + " True Damage to the Main Body (Super style at half CD)";
    }
  }
});
