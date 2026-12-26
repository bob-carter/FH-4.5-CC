// ======================= CUSTOM SPELLS (S.P.E.L.L Creation) =======================
// A Custom Spell is a definition kept on the Trait record itself (o.cdef), so it goes wherever the record goes: saves, character
// files, Text Sheets, copies. Each definition registers a synthetic entry in BYKEY (b "Magic", key "Magic|<name>", e.cdef) with a
// generated meta line, plus SR[name] (a Spell that is rolled) and FX_DEFS[name] (cast without a roll on the caster or an Ally), so
// the Trait Spell code (traitSpell, doCombatRoll, castFx, sendIncoming) treats it like any other Spell. They are never in E: pickers and the
// rulebook lists don't show them.
// cdef: {kind: "spell", name, desc, off, def, from, fromTier, r: {Single, AOE, Omni}, who, dur, cat, main: {dmg, res, rep, mana, pp, ap,
//        wc, corr}, imm / cure / strip: {status: true}, long, stat: {status: picks}, mods: {roll: ±n}, dh (made with Divine Healer)}
const CX_SOUL = "Special Phenomenon Event Literalism Law (S.P.E.L.L) Creation";
const CX_WHO = [
  ["Yourself", 0],
  ["Allies", 5],
  ["Yourself & Allies", 10],
  ["Opponents", 15],
  ["Anyone", 20]
];
const CX_RANGE = [
  ["Single", 0, "Single-Target"],
  ["AOE", 5, "AOE"],
  ["Omni", 10, "Omni"]
];
const CX_CATS = {
  "Manakinesis": [0, "No effect of its own"],
  "Telepathy": [10, "Ignores the Offensive Penalty for Targeting the Head"],
  "Telekinesis": [5, "The Spell is defined as Physical"],
  "Magnokinesis": [5, "Main Stat and Roll Effects Doubled on Characters with a Charge"],
  "Chronokinesis": [5, "The effect on the Target can be delayed for any number of Turns"],
  "Spatiokinesis": [10, "Bypasses Armor, Shields, Barrier and Wall"],
  "Tychokinesis": [20, "Can Reroll Once if the Spell fails its Roll"],
  "Gyrokinesis": [5, "The effects of Lead and Feather Weight are ignored"],
  "Motokinesis": [20, "Can be combined with any Motokinesis Trait"],
  "Hallucikinesis": [5, "Combat Spell Damage can be set to Zero"],
  "Enthrallment": [20, "Can only be Rolled with Curse, but the Mana Cost is Zero"],
  "Erokinesis": [10, "PP Effect Quadrupled"],
  "Acoustikinesis: Audible": [5, "Affected by Seductive Whisper, Disorientation, Silence and Amplify"],
  "Acoustikinesis: Force": [5, "Affected by Defense Shatter, Silence and Amplify"],
  "Hemokinesis": [10, "Main Stat and Roll Effects Doubled if the Target has Bleed"],
  "Vitakinesis": [10, "Positive Main Stats and Roll Modifiers become Negative, and vice versa, for Undead Targets"],
  "Sanitization": [10, "Positive Main Stats and Roll Modifiers become Negative, and vice versa, for Demonic Targets"],
  "Animakinesis": [5, "Can only be Cast with Anima, but its Max HP Cost is Halved"],
  "Transmutation": [5, "Can inflict Status Effects on Cybernetic, Metallic Frame, Avatar and R.A.P.E Targets"],
  "Polymorphism": [20, "Change, Remove or Give One Humanoid / Non-Human Characteristic for the rest of the Battle"],
  "Lactokinesis": [5, "The Mana Cost can be paid with MJ"]
};
// Main Stats: [key, label, points for one, what one gives, signed, Sustained only]
const CX_MAIN = [
  ["dmg", "Combat Spell Damage", 1, "+1 Direct Damage", 0, 0],
  ["res", "Restore", 20, "20% of Max Total HP", 0, 0],
  ["rep", "Repair", 20, "20% of Max Total CD", 0, 0],
  ["mana", "Mana Damage", 1, "10 Mana", 0, 0],
  ["pp", "PP", 1, "±10 PP", 1, 0],
  ["ap", "AP", 20, "±1 AP", 1, 1],
  ["wc", "WC", 5, "±2 WC", 1, 1],
  ["corr", "Corruption", 1, "±1 Corruption", 1, 1]
];
const CX_PURE = {
  "Mana Burn": 10,
  "Paralyzed": 20,
  "Frigid": 10,
  "Brittle": 10,
  "Lightheaded": 10,
  "Wet": 10,
  "Dazzled": 10
};
const CX_CORR = {
  "Flushed": 10,
  "Ahegao": 20,
  "Chilled": 10,
  "Petrified": 20,
  "Airhead": 10,
  "Thirsty": 10,
  "Mindbreak": 20
};
const CX_SPEC = { "Heartache": 20, "Stunted": 20, "Vulnerable": 20, "Weakness": 20 };
const CX_STAT = Object.assign({}, CX_PURE, CX_CORR, CX_SPEC);
const CX_MODS = [
  ["ATT", "Attack"],
  ["LEW", "Lewd"],
  ["CUR", "Curse"],
  ["GRA", "Grapple"],
  ["VIO", "Violate"],
  ["EVA", "Evasion"],
  ["BAR", "Barrier"],
  ["ESC", "Escape"],
  ["STR", "Struggle"],
  ["RES", "Resistance"],
  ["SEN", "Sensitivity"],
  ["CHA", "Chastity Barrier"],
  ["SHD", "Shield"],
  ["DNEG", "Damage Negation"]
];
const CX_DEFS = ["EVA", "ESC", "STR", "RES"];
// a Custom Physical (reg/custom-phys.js) made with the Voice counts as both
const cxAud = D => D.cat === "Acoustikinesis: Audible" || D.meth === "Voice",
  cxForce = D => D.cat === "Acoustikinesis: Force" || D.meth === "Voice";
const cxOf = n => {
  const e = [BYKEY["Magic|" + n], BYKEY["Physical|" + n]].find(x => x && x.cdef);
  return e ? e.cdef : null;
};
const cxOfP = p => (p && (p.cdef || (p.sr && cxOf(p.sr)))) || null;
// "Spells that Target yourself or Allies do not require Rolls"
const cxFriendly = D => ["Yourself", "Allies", "Yourself & Allies"].includes(D.who);
// ---- Modified Spells: the existing Spells whose effect can be used
const cxFromTS = key => (BYKEY[key] && !BYKEY[key].cdef ? traitSpell({ key }) : null);
const cxVariable = key => {
  const t = cxFromTS(key);
  return !!t && t.tiers.length > 1;
};
function cxFromList() {
  return E.filter(e => e.b === "Magic" && traitSpell({ key: e.key }))
    .map(e => [e.key, e.n + " (" + (cxVariable(e.key) ? "Variable" : cxFromTS(e.key).tiers[0]) + ")"])
    .sort((a, b) => (a[1] < b[1] ? -1 : 1));
}
// ---- Points, Tier, and what is wrong with a definition
function cxPoints(D) {
  if (cboIs(D)) return 0;
  if (cxpIs(D)) return cxpPoints(D);
  const n = o => Object.values(o || {}).filter(Boolean).length;
  let p = 0;
  const v = D.from && cxVariable(D.from);
  if (D.from && !v) p += 10 * (PK_NAMES.indexOf(cxFromTS(D.from).tiers[0]) + 1);
  CX_RANGE.forEach(([k, x]) => (D.r || {})[k] && (p += x));
  p += (CX_WHO.find(x => x[0] === D.who) || [0, 0])[1];
  if (D.dur === "Sustained") p += 5;
  // Divine Healer: "Points gained from picking Vitakinesis is Reduced to Zero"
  p += D.cat === "Vitakinesis" && D.dh ? 0 : (CX_CATS[D.cat] || [0])[0];
  CX_MAIN.forEach(([k, , x]) => (p += Math.abs((D.main || {})[k] | 0) * x));
  p += n(D.imm) * 5 + n(D.cure) * 10 + n(D.strip) * 10;
  for (const k in D.stat || {}) p += (D.stat[k] | 0) * (CX_STAT[k] || 0) * (D.long ? 2 : 1);
  for (const k in D.mods || {}) p += Math.abs(D.mods[k] | 0) * 2;
  return v ? p * 2 : p;
}
const cxTier = D =>
  cboIs(D)
    ? cboTierOf(D.base)
    : cxpIs(D)
      ? cxpBaseAP(D) + " AP"
      : PK_NAMES[Math.max(0, Math.min(4, Math.ceil(cxPoints(D) / 20) - 1))];
function cxErrors(D, st) {
  if (cxpIs(D)) return cxpErrors(D, st);
  const L = [],
    pts = cxPoints(D),
    ts = D.from && cxFromTS(D.from);
  if (!String(D.name || "").trim()) L.push("Give it a Name");
  if (pts > 100) L.push(pts + " Points: the Max is 100");
  if (!CX_RANGE.some(([k]) => (D.r || {})[k])) L.push("Choose at least one Target Range");
  if (ts) {
    CX_RANGE.forEach(([k, , l]) => {
      if ((D.r || {})[k] && !ts.types.includes(k))
        L.push(ts.name + " never had " + l + " (Modified Spells keep their Ranges)");
    });
    if (isSustained(ts) !== (D.dur === "Sustained"))
      L.push(
        ts.name + " is " + (isSustained(ts) ? "Sustained" : "Immediate") + " (Modified Spells keep their Duration)"
      );
  }
  if (!cxFriendly(D)) {
    if (D.off === "GRA" && D.dur !== "Sustained") L.push("Grapple: must be a Sustained Spell");
    if (D.cat === "Enthrallment" && D.off !== "CUR") L.push("Enthrallment: can only be Rolled with Curse");
  }
  if (D.dur !== "Sustained") {
    CX_MAIN.forEach(([k, l, , , , s]) => s && (D.main || {})[k] && L.push(l + ": Sustained only"));
    if (Object.values(D.imm || {}).some(Boolean)) L.push("Immunity: Sustained only");
    if (Object.values(D.strip || {}).some(Boolean)) L.push("Strip Protection: Sustained only");
  }
  const w = cxCreateBlock(st, 1);
  if (w) L.push(w);
  return L;
}
// why Custom Spells (kind "phys": Custom Physicals) can't be made (create) or used now
function cxCreateBlock(st, create, kind) {
  const soul = cxSoul(kind),
    lab = kind === "phys" ? soul : "S.P.E.L.L Creation";
  if (kind !== "phys" && regRule(st, "magicNull")) return "Incompatible with Magic Null";
  const own = (st.chars || []).filter(o => BYKEY[o.key] && BYKEY[o.key].n === soul);
  if (own.length && own.every(o => o.on === false || o.rent)) return lab + " is Disabled";
  if (create && !hasName(st, soul)) return "Needs " + lab;
  return "";
}
const cxSoul = kind => (kind === "phys" ? CXP_SOUL : CX_SOUL);
const cxNameOf = s =>
  String(s || "")
    .trim()
    .replace(/[|{}#\[\]]/g, "")
    .slice(0, 60);
// ---- a clean copy of a definition (from the form or a file): only known fields, no zeros
function cxClean(x) {
  const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(+v) || 0)),
    set = (o, L) => Object.fromEntries(L.filter(k => (o || {})[k]).map(k => [k, true])),
    nums = (o, L, lo, hi) => Object.fromEntries(L.map(k => [k, int((o || {})[k], lo, hi)]).filter(z => z[1]));
  x = x && typeof x === "object" ? x : {};
  if (x.kind === "phys") return cxpClean(x);
  if (x.kind === "combo") return cboClean(x);
  const D = {
    kind: "spell",
    name: cxNameOf(x.name),
    desc: String(x.desc || "").slice(0, 2000),
    off: OFFR.includes(x.off) ? x.off : "ATT",
    def: CX_DEFS.includes(x.def) ? x.def : "EVA",
    r: set(x.r, ["Single", "AOE", "Omni"]),
    who: CX_WHO.some(w => w[0] === x.who) ? x.who : "Opponents",
    dur: x.dur === "Sustained" ? "Sustained" : "Immediate",
    cat: CX_CATS[x.cat] ? x.cat : "Manakinesis",
    main: {},
    imm: set(x.imm, Object.keys(STATUS)),
    cure: set(x.cure, Object.keys(STATUS)),
    strip: set(x.strip, Object.keys(CX_STAT)),
    stat: nums(x.stat, Object.keys(CX_STAT), 0, 5),
    mods: nums(
      x.mods,
      CX_MODS.map(m => m[0]),
      -50,
      50
    )
  };
  CX_MAIN.forEach(([k, , , , sg]) => {
    const v = int((x.main || {})[k], sg ? -100 : 0, 100);
    if (v) D.main[k] = v;
  });
  if (x.long) D.long = 1;
  if (x.dh) D.dh = 1;
  if (x.from && cxFromTS(x.from)) {
    D.from = x.from;
  }
  return D;
}
// ---- registration: BYKEY / SR / FX_DEFS. Two different Spells of one name: the second is "<name> (2)"
const cxEffTxt = D => (cboIs(D) ? cboTxt(D) : cxpIs(D) ? cxpEffTxt(D) : cxSpellTxt(D));
const cxSpellTxt = D =>
  [
    D.from ? "the effect of " + BYKEY[D.from].n : "",
    ...CX_MAIN.filter(m => (D.main || {})[m[0]]).map(m => {
      const v = D.main[m[0]];
      return (
        {
          dmg: "+" + v + " Combat Spell Damage",
          res: "Restores " + 20 * v + "% of Max Total HP",
          rep: "Repairs " + 20 * v + "% of Max Total CD",
          mana: 10 * v + " Mana Damage",
          pp: sgn(10 * v) + " PP",
          ap: sgn(v) + " AP",
          wc: sgn(2 * v) + " WC",
          corr: sgn(v) + " Corruption"
        }[m[0]] || ""
      );
    }),
    Object.keys(D.imm || {}).length ? "Immunity to " + Object.keys(D.imm).join(", ") : "",
    Object.keys(D.cure || {}).length ? "Removes " + Object.keys(D.cure).join(", ") : "",
    Object.keys(D.strip || {}).length ? "Strips Immunity to " + Object.keys(D.strip).join(", ") : "",
    ...Object.entries(D.stat || {}).map(
      ([k, v]) =>
        k + " (" + (CX_SPEC[k] ? "their Bottom " : "Top ") + 20 * v + "%" + (D.long ? ", Long Lasting" : "") + ")"
    ),
    ...CX_MODS.filter(m => (D.mods || {})[m[0]]).map(m => sgn(D.mods[m[0]] * (m[0] === "DNEG" ? 5 : 1)) + " " + m[1])
  ].filter(Boolean);
const cxMeta = D => (cboIs(D) ? cboMeta(D) : cxpIs(D) ? cxpMeta(D) : cxSpellMeta(D));
const cxSpellMeta = D =>
  [
    "Custom",
    cxFriendly(D) ? "Neutral Action" : RNAME[D.off] + " Roll",
    D.dur + " Spell",
    CX_RANGE.filter(x => D.r[x[0]])
      .map(x => x[2])
      .join(" / "),
    "Tier: " + cxTier(D)
  ].join(" | ");
// does an open character (or a roll waiting on one) still use this registration? except: the record being registered
const cxHolds = (D, key) => cboIs(D) && cboParts(D).some(q => q.key === key); // a Combo made from it (reg/custom-combo.js)
const cxUsed = (key, except) =>
  TABS.some(
    t =>
      (t.traits || []).some(x => x !== except && x.cdef && (x.key === key || cxHolds(x.cdef, key))) ||
      (t.incoming || []).some(p => p.cdef && (cxKind(p.cdef) + "|" + p.cdef.name === key || cxHolds(p.cdef, key)))
  );
const cxKind = D => (cxpIs(D) ? "Physical" : "Magic"); // the book its entry belongs to
function cxDrop(key) {
  const n = BYKEY[key].n;
  delete BYKEY[key];
  delete SR[n];
  delete FX_DEFS[n];
  delete ABIL[n];
}
function cxReg(o) {
  if (!o || !o.cdef) return null;
  const D = (o.cdef = cxClean(o.cdef));
  if (!D.name) D.name = cxpIs(D) ? "Custom Physical" : "Custom Spell";
  const B = cxKind(D),
    same = JSON.stringify(D),
    base = D.name;
  let n = base;
  for (let i = 2; ; i++) {
    let was = BYKEY[B + "|" + n];
    const other = BYKEY[(B === "Magic" ? "Physical|" : "Magic|") + n]; // SR and FX_DEFS go by name
    if (was && was.cdef && JSON.stringify(Object.assign({}, was.cdef, { name: base })) === same) break;
    if (was && was.cdef && !cxUsed(was.key, o)) {
      cxDrop(was.key);
      was = null;
    }
    if (!E.some(e => e.n === n) && !was && !(other && other.cdef)) break;
    n = base.replace(/ \(\d+\)$/, "") + " (" + i + ")";
  }
  D.name = n;
  const key = B + "|" + n;
  o.key = key;
  if (!BYKEY[key]) {
    BYKEY[key] = {
      b: B,
      g: D.cat,
      s: "",
      n,
      key,
      id: key,
      cdef: JSON.parse(JSON.stringify(D)),
      meta: "Active | " + cxMeta(D),
      x:
        (D.desc ? D.desc + "\n\n" : "") +
        (cxpIs(D) ? [CXP_METH[D.meth][1], CXP_CATS[D.cat][1]].join("\n") : (CX_CATS[D.cat] || ["", ""])[1]) +
        "\n" +
        cxEffTxt(D)
          .map(t => "- " + t)
          .join("\n")
    };
    const D1 = BYKEY[key].cdef;
    if (cboIs(D)) {
      if (cboRoller(D1)) SR[n] = cboSR(D1);
    } else if (!cxFriendly(D)) SR[n] = cxpIs(D) ? cxpSR(D1) : cxSR(D1);
    if (cboIs(D)) return BYKEY[key];
    if (!cxpIs(D)) FX_DEFS[n] = (tier, x) => cxCastFx(D1, tier, x);
    else if (D.who !== "Opponents") ABIL[n] = cxpABIL(D1);
  }
  return BYKEY[key];
}
// every Custom Spell on a character is known (loaded, imported, received or copied): migrate and every commit
function cxRegAll(st) {
  ((st && st.traits) || []).forEach(o => {
    if (!o || !o.cdef) return;
    const e = BYKEY[o.key];
    if (!(e && e.cdef && JSON.stringify(e.cdef) === JSON.stringify(o.cdef))) cxReg(o);
  });
  ((st && st.incoming) || []).forEach(p => {
    if (p && p.cdef && !cxOf(p.cdef.name)) cxIncoming(p);
  });
}
// ---- casting
const cxNow = () => {
  const ts = typeof curTraitSpell === "function" ? curTraitSpell() : null;
  return ts && ts.e.cdef ? ts : null;
};
const cxMayHit = (D, a, t) =>
  t === a
    ? !["Allies", "Opponents"].includes(D.who)
    : isAlly(t, a)
      ? !["Yourself", "Opponents"].includes(D.who)
      : !cxFriendly(D);
// the characters a cast reaches: only those it can Target (Yourself: always the caster)
const cxTargets = (D, L) => (cboIs(D) ? L : D.who === "Yourself" ? [ST] : L.filter(t => cxMayHit(D, ST, t)));
// Anyone: no Roll while the one picked is the caster or an Ally
function cxKey(D, key) {
  if (cboIs(D)) {
    const r = cboRoller(D);
    return r ? cboKeyQ(r) : null;
  }
  if (D.who !== "Anyone" || !ST || !ST.roll || (ST.roll.spType || "Single") !== "Single") return key;
  const t = ST.roll.vs && tabOf(ST.roll.vs);
  return t && (t === ST || isAlly(t, ST)) ? null : key;
}
// a sound: Silence, a penetrated or Gagged Mouth stop the caster
const cxGag = D =>
  cxAud(D) || cxForce(D)
    ? (cxAud(D) ? voiceBlock() : "") ||
      (fxFlag(ST, "silenced") ? "Silenced" : gagged(ST) ? "Gagged (" + gagged(ST) + ")" : "")
    : "";
function cxOk(D) {
  const R = ST.roll,
    ts = cxNow(),
    b = cxCreateBlock(ST);
  if (b) return b;
  if (ts && ts.o && ts.o.endow && !endowOn(ST, CX_SOUL))
    return "Only usable while the Item with S.P.E.L.L Creation is Equipped";
  const g = cxGag(D);
  if (g) return g;
  if (D.cat === "Animakinesis" && !ST.cur.anima) return "Can only be Cast with Anima";
  const t = R.vs && tabOf(R.vs);
  if ((R.spType || "Single") === "Single" && D.who !== "Yourself") {
    if (t && !cxMayHit(D, ST, t)) return "Can only Target " + D.who;
    if (!t && D.who === "Allies") return "Pick an Ally as the Target";
  }
  if (D.cat === "Lactokinesis" && R.cxMJ && trkGet(ST, "mj") < cxManaOf(ts))
    return "Not enough MJ (" + cxManaOf(ts) + ")";
  return "";
}
// S.P.E.L.L Creation improved (Mastery, Refined Gold): the Tier is lowered by one; Minor Spells are cast for zero Mana (boosts.js tsMana)
const cxLower = () => masteryOn(ST, CX_SOUL);
const cxNoMana = D => D.cat === "Enthrallment" || (D.cat === "Lactokinesis" && !!ST.roll.cxMJ);
// the Mana cost, whatever the choice of paying in MJ. Motokinesis: the combined Trait's cost is added
function cxManaOf(ts) {
  const was = ST.roll.cxMJ;
  ST.roll.cxMJ = false;
  try {
    return tsMana(ts);
  } finally {
    ST.roll.cxMJ = was;
  }
}
const cxMoto = () =>
  ST.traits.filter(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].g === "Motokinesis" && !o.cdef && traitSpell(o));
const cxMotoPick = D => (D.cat === "Motokinesis" && cxMoto().find(o => o.id === ST.roll.cxMoto)) || null;
function cxMotoCost(ts) {
  const m = cxMotoPick(ts.e.cdef);
  return m ? pkCost(traitSpell(m).tiers[0], tsType(ts), "Normal", 0) : 0;
}
// what a cast carries besides its roll; also what runs once per cast: the MJ paid, the link of a Sustained cast
let CX_CAST = null;
function cxCastStart(ts, cost) {
  const D = ts.e.cdef;
  let c = cost;
  if (D.cat === "Lactokinesis" && ST.roll.cxMJ) {
    c = cxManaOf(ts);
    mjSpend(ST, c);
  }
  CX_CAST = { link: uid(), cost: c, tier: cxTier(D), mj: D.cat === "Lactokinesis" && ST.roll.cxMJ ? 1 : 0 };
  return c;
}
// the extra choices on the roll
function cxUI(D) {
  const R = ST.roll;
  let h = "";
  if (D.cat === "Hallucikinesis" && D.main.dmg | 0)
    h += chk("roll.cxZero", R.cxZero, "Combat Spell Damage set to Zero");
  if (D.cat === "Lactokinesis") h += chk("roll.cxMJ", R.cxMJ, "Pay with MJ (" + trkGet(ST, "mj") + " held)");
  if (D.cat === "Chronokinesis")
    h += `<div><label>Delay (Turns)</label>${num("roll.cxDelay", R.cxDelay | 0, "xs", 'min="0" max="99"')}</div>`;
  if (D.cat === "Motokinesis")
    h += `<div><label>Combine with</label>${sel("roll.cxMoto", [["", "— nothing —"]].concat(cxMoto().map(o => [o.id, BYKEY[o.key].n])), R.cxMoto || "")}</div>`;
  if (D.cat === "Polymorphism") {
    const t = (R.vs && tabOf(R.vs)) || ST,
      cat = SHAPE_CATS.some(c => c[0] === R.cxCat) ? R.cxCat : SHAPE_CATS[0][0];
    h += `<div><label>Characteristic</label>${sel(
      "roll.cxCat",
      SHAPE_CATS.map(c => [c[0], c[1]]),
      cat
    )}${sel("roll.cxShape", [["", "— no change —"]].concat(shapeOptions(t, cat)), R.cxShape || "")}</div>`;
  }
  return h;
}
// the special roll of a Custom Spell that is rolled
function cxSR(D) {
  const O = D.from && SR[BYKEY[D.from].n];
  const S = {
    spell: 1,
    cx: 1,
    ghost: D.cat === "Telekinesis" ? 0 : 1, // a Spell reaches the Incorporeal, unless it is Physical
    audible: cxAud(D) ? 1 : 0,
    def: [D.def],
    ok: () => cxOk(D),
    ui: () => cxTierRun(D, () => (O && O.ui ? O.ui() : "")) + cxUI(D),
    info: () =>
      Object.assign(
        {},
        cxTierRun(D, () => (O && O.info ? O.info() : {})),
        { cdef: D }
      ),
    land: p => cxLand(p, D),
    noPenAt: part => D.cat === "Telepathy" && part === "Head"
  };
  // Attack: "No Damage based on Tier"; only the Combat Spell Damage picked (and what a Modified Spell deals)
  S.dmg = x => {
    const n = ST.roll.cxZero && D.cat === "Hallucikinesis" ? 0 : D.main.dmg | 0,
      o = O && O.dmg ? cxTierRun(D, () => O.dmg(Object.assign({}, x, { tier: cxFromTier(D) }))) : 0;
    return (n ? n + (C.stats.SD | 0) : 0) * (hasName(ST, "Amplify") && (cxAud(D) || cxForce(D)) ? 2 : 1) + (o | 0);
  };
  return S;
}
// the Tier an existing Spell's effect works at: its own; a Variable one, the Tier the Custom Spell comes to
const cxFromTier = D => (cxVariable(D.from) ? cxTier(D) : cxFromTS(D.from).tiers[0]);
let CX_TIER = "";
function cxTierRun(D, f) {
  if (!D.from) return f();
  const was = CX_TIER;
  CX_TIER = cxFromTier(D);
  try {
    return f();
  } finally {
    CX_TIER = was;
  }
}
// the Custom Spell can't reach them: a sound they can't hear (core.js immuneTo asks it for a Custom Spell's name)
function cxImmune(t, D) {
  if (!cxAud(D) && !cxForce(D)) return "";
  const s = immuneTo(t, cxAud(D) ? "Command" : "Sonic Boom");
  return /Earwear|Silence|Shan/.test(s) || fxFlag(t, "silenced") ? s || "Silence" : "";
}
// Animakinesis: "Max HP Cost is Halved"; Gyrokinesis: "The Effects of Lead and Feather Weight are ignored"
const cxAnimaX = ts => (ts && ts.e.cdef && ts.e.cdef.cat === "Animakinesis" ? 2 : 1);
const cxNoWeight = (t, p) => !!(p && p.cxGyro) && (hasName(t, "Lead Weight") || hasName(t, "Feather Weight"));
// ---- the effects on one character t: from A, at payload p (null: cast without a roll)
// Doubled (Magnokinesis on a Charge, Hemokinesis on Bleed; music with Acoustikinesis), reversed (Vitakinesis on the Undead, Sanitization on Demonic)
function cxScale(D, t, A, p) {
  if (cxpIs(D)) return cxpScale(D, t, A);
  const main = [];
  if (
    (D.cat === "Magnokinesis" && (charged(t) || (p && p.cxCh))) ||
    (D.cat === "Hemokinesis" && t.status.some(s => s.name === "Bleed"))
  )
    main.push(2);
  const x = main.length ? 2 : 1;
  return {
    x: x * (A && (cxAud(D) || cxForce(D)) && musicOn(A) ? 2 : 1), // Main Stats
    r: x, // Roll Modifiers
    s:
      (D.cat === "Vitakinesis" && hasName(t, "Undead")) ||
      (D.cat === "Sanitization" && (hasName(t, "Demonic") || !!(t.cur.entity && t.cur.entity.seal)))
        ? -1
        : 1
  };
}
function cxHeal(t, amt) {
  const c = computeFor(t);
  if (fxFlag(t, "noHeal")) return "can't be healed";
  let left = fl(amt * blessedF(t, "Loved Existence"));
  const got = [];
  ["Main Body"].concat(c.parts.map(q => q.n).filter(n => n !== "Main Body")).forEach(n => {
    const a = cyPart(t, n) ? 0 : Math.min(left, Math.max(0, c.maxOf(n) - c.hpOf(n)));
    if (a <= 0) return;
    t.hp[n] = c.hpOf(n) + a;
    left -= a;
    got.push(n + " +" + a);
  });
  return "healed " + (got.join(", ") || "nothing (full HP)");
}
function cxHurt(t, part, d, p) {
  return asTab(t, () => {
    const pt = C.parts.some(q => q.n === part) ? part : "Main Body",
      r = recvAdj(!p || D_PHYS(p) ? "ATT" : "SPELL", d, p || {}),
      n = Math.max(0, r.d);
    ST.hp[pt] = Math.max(0, C.hpOf(pt) - n);
    return pt + " −" + n + " HP" + r.txt;
  });
}
const D_PHYS = p => (cxOfP(p) || {}).cat === "Telekinesis" || cxpIs(cxOfP(p));
function cxCD(t, pct) {
  if (t.simpleCloth || !(t.clothes || []).length) return "";
  let left = fl((computeFor(t).cd.max * Math.abs(pct)) / 100),
    n = 0;
  t.clothes.forEach(c =>
    Object.keys(c.parts || {}).forEach(q => {
      const cd = effCd(c, q),
        a = Math.min(left, pct > 0 ? Math.max(0, effMax(c, q) - cd) : cd);
      if (a <= 0) return;
      c.parts[q].cd = pct > 0 ? cd + a : cd - a;
      left -= a;
      n += a;
    })
  );
  return (pct > 0 ? "repaired " : "clothing −") + n + " CD";
}
// what happens at once (HP, CD, Mana, PP, Status Effects removed) → texts
function cxInstant(D, t, A, p) {
  const X = cxScale(D, t, A, p),
    v = k => (D.main[k] | 0) * X.x * X.s,
    c = computeFor(t),
    out = [];
  const res = v("res");
  if (res) {
    const a = fl((c.totalHPmax * 20 * Math.abs(res)) / 100);
    out.push(res > 0 ? cxHeal(t, a) : cxHurt(t, "Main Body", a, p));
  }
  if (v("rep")) {
    const r = cxCD(t, 20 * v("rep"));
    if (r) out.push(r);
  }
  const mn = 10 * v("mana") * (D.cat === "Damage" ? 2 : 1); // Damage (Custom Physical): All Damage is Doubled
  if (mn > 0) {
    const b = manaHave(t);
    manaSpend(t, Math.min(b, mn));
    out.push("−" + Math.min(b, mn) + " Mana");
  } else if (mn < 0) out.push("+" + manaGain(t, -mn).n + " Mana");
  const pp = 10 * v("pp") * (D.cat === "Erokinesis" || D.cat === "Perversion" ? 4 : 1);
  if (pp) {
    const b = t.cur.pp | 0;
    t.cur.pp = Math.max(0, Math.min(c.ppMax, b + pp));
    out.push("PP " + b + "→" + t.cur.pp);
  }
  // Combat Spell Damage outside an Attack (its own Accept deals an Attack's)
  const d = p
    ? p.cxDmg | 0
    : cxFriendly(D)
      ? D.main.dmg | 0
        ? ((D.main.dmg | 0) + (cxpIs(D) ? 0 : C.stats.SD | 0)) * X.x * X.s * (D.cat === "Damage" ? 2 : 1)
        : 0
      : 0;
  if (d > 0)
    out.push(
      cxHurt(t, p ? (["LEW", "VIO"].includes(p.type) ? ZONE_PART[p.zone] : p.part) || "Main Body" : "Main Body", d, p)
    );
  if (d < 0) out.push(cxHeal(t, -d));
  const had = t.status.filter(s => (D.cure || {})[s.name]).map(s => s.name);
  if (had.length) {
    t.status = t.status.filter(s => !(D.cure || {})[s.name]);
    out.push(had.join(", ") + " removed");
  }
  return out;
}
const cxTurns = D => (D.cat === "Roll Bonuses" ? 2 : 1);
// what lasts: Roll Modifiers, AP / WC / Corruption, Immunity, Strip Protection (1 Turn, or while Sustained)
function cxLasting(D, t, A, p) {
  const X = cxScale(D, t, A, p),
    m = {};
  CX_MODS.forEach(([k]) => {
    const n = (D.mods[k] | 0) * X.r * X.s;
    if (n) m[k] = n * (k === "DNEG" ? 5 : 1);
  });
  [
    ["ap", "AP", 1],
    ["wc", "WC", 2],
    ["corr", "CORR", 1]
  ].forEach(([k, K, n]) => {
    const w = (D.main[k] | 0) * n * X.x * X.s;
    if (w) m[K] = w;
  });
  const f = { mods: m };
  if (Object.keys(D.imm || {}).length) f.immune = Object.keys(D.imm);
  if (Object.keys(D.strip || {}).length) f.flags = { cxStrip: Object.keys(D.strip) };
  return f;
}
// a Modified Spell's (or the combined Motokinesis Trait's) own effect on t: {txt, f (effect fields)}
function cxOldFx(key, tier, t, A, p) {
  const n = BYKEY[key].n,
    ts = { o: null, e: BYKEY[key], name: n, key: null, tiers: [tier], types: ["Single"] };
  if (p && SR[n] && SR[n].land && SR[n].spell) return { txt: SR[n].land(p) || "" };
  if (SPELL_FX[n]) return { txt: asTab(A || t, () => SPELL_FX[n](t, tier)) || "" };
  if (FX_DEFS[n]) {
    const f =
      asTab(A || t, () =>
        FX_DEFS[n](tier, {
          caster: A || t,
          target: t,
          ts,
          apply: 1,
          inputs: { roll: (A || t).roll.fxRoll, roll2: (A || t).roll.fxRoll2 }
        })
      ) || {};
    return f.skip ? { txt: f.skip } : { txt: "", f };
  }
  return { txt: "apply " + n + "'s effect from its rule text" };
}
// the effect record of one cast on t; null when nothing lasts
function cxFields(D, t, A, p, tier) {
  let f = cxLasting(D, t, A, p);
  const txt = [];
  const add = r => {
    if (r.txt) txt.push(r.txt);
    if (r.f)
      f = Object.assign({}, r.f, {
        mods: Object.entries(f.mods).reduce((m, [k, v]) => ((m[k] = (+m[k] || 0) + v), m), Object.assign({}, r.f.mods)),
        flags: Object.assign({}, r.f.flags, f.flags),
        immune: (r.f.immune || []).concat(f.immune || []),
        old: 1
      });
  };
  if (D.from) add(cxOldFx(D.from, cxFromTier(D), t, A, p));
  const mk = p ? p.cxMoto : (cxMotoPick(D) || {}).key;
  if (mk && BYKEY[mk]) add(cxOldFx(mk, traitSpell({ key: mk }).tiers[0], t, A, null));
  const sh = p ? p.cxShape : D.cat === "Polymorphism" ? ST.roll.cxShape : "";
  if (sh) txt.push(shapeApply(t, sh, 4));
  const any =
    f.old || Object.keys(f.mods).length || (f.immune || []).length || (f.flags && Object.keys(f.flags).length);
  delete f.old;
  if (!(f.immune || []).length) delete f.immune;
  return { f: any ? f : null, txt };
}
const CX_NONE = "nothing to change";
// cast without a roll (effects.js castFx): the effect fields for t
function cxCastFx(D, tier, x) {
  if (!x || !x.apply) return cxLasting(D, (x && x.target) || ST, ST);
  const t = x.target;
  if (!cxMayHit(D, ST, t)) return { skip: "can only Target " + D.who };
  if (D.cat === "Chronokinesis" && (ST.roll.cxDelay | 0) > 0 && !x.now) {
    cxWait(t, { n: ST.roll.cxDelay | 0, by: TAB_ID(ST), cast: Object.assign({}, CX_CAST), cdef: D });
    return { skip: "delayed " + (ST.roll.cxDelay | 0) + " Turns" };
  }
  const did = cxInstant(D, t, ST, null),
    r = cxFields(D, t, ST, null, tier),
    all = did.concat(r.txt).filter(Boolean).join(", ");
  if (!r.f && D.dur !== "Sustained") return { skip: all || CX_NONE };
  return Object.assign({ turns: D.dur === "Sustained" ? null : cxTurns(D), note: cxEffTxt(D).join("; ") }, r.f || {}, {
    did: all
  });
}
// effects waiting on t (Chronokinesis): cur.cxWait [{n: Turns left, by, p | cast, cdef}]
const cxWait = (t, w) => (t.cur.cxWait = t.cur.cxWait || []).push(w);
// a landed Custom Spell (SR.land: ST = the target)
function cxLand(p, D) {
  if (p.cxDelay > 0) {
    cxWait(ST, { n: p.cxDelay | 0, by: p.fromId, p: Object.assign({}, p, { cxDelay: 0 }) });
    return "its effects are delayed " + p.cxDelay + " Turn" + (p.cxDelay > 1 ? "s" : "");
  }
  const A = tabOf(p.fromId),
    out = cxInstant(D, ST, A, p),
    r = cxFields(D, ST, A, p, cxTier(D));
  out.push(...r.txt.filter(Boolean));
  out.push(...cxStatuses(D, p));
  const sus = D.dur === "Sustained";
  if (sus && A) {
    const c = p.cxCast || { link: uid(), cost: 0, tier: cxTier(D) };
    let s = (A.cur.sustain = A.cur.sustain || []).find(z => z.link === c.link);
    if (!s) {
      s = { link: c.link, name: D.name, tier: c.tier, cost: c.cost, targets: [] };
      if (c.mj) s.mj = 1;
      A.cur.sustain.push(s);
    }
    s.targets.push(TAB_ID(ST));
    addEffect(
      ST,
      Object.assign(
        { name: D.name, src: p.from + " · " + c.tier + " · Sustained", note: cxEffTxt(D).join("; ") },
        r.f || {},
        {
          flags: Object.assign(
            {},
            (r.f || {}).flags,
            { cxStr: p.total, cxDef: D.def },
            p.type === "GRA" ? { cxBind: p.part } : {},
            p.type === "VIO" ? { cxHole: holeFor(p.zone) } : {}
          ),
          sus: { link: c.link, by: p.fromId, byName: p.from, spell: D.name, tier: c.tier, cost: c.cost }
        }
      )
    );
    if (p.type === "GRA" && ST.boundBy && ST.boundBy[p.part]) ST.boundBy[p.part].cx = c.link;
    out.push("Sustained: a " + RNAME[D.def] + " Roll of " + p.total + " or more frees them, once per Turn");
  } else if (r.f)
    addEffect(
      ST,
      Object.assign({ name: D.name, src: p.from, turns: sus ? null : 1, note: cxEffTxt(D).join("; ") }, r.f)
    );
  return out.filter(Boolean).join(" · ");
}
// Status Effects: Elemental ones in the Top 20% per pick (a Resistance Roll prevents them), Special ones when their Reactionary Roll
// failed in its Bottom 20% per pick. Transmutation: past the immunity of Cybernetics, Metallic Frame, Avatar and R.A.P.E
const CX_TECH = /cybernetic|Metallic Frame|Avatar|R\.A\.P\.E/i;
function cxStatuses(D, p) {
  const out = [],
    part = p.part || "Main Body",
    str = p.total | 0;
  for (const n in D.stat || {}) {
    const k = D.stat[n] | 0,
      spec = !!CX_SPEC[n];
    if (k && cxpIs(D) && CXP_PHYS[n]) {
      const at = ["LEW", "VIO"].includes(p.type) ? ZONE_PART[p.zone] || part : part;
      if (p.pct != null && p.pct > 1 - 0.2 * k + 1e-9)
        out.push(
          physStatusLand(Object.assign({}, p, { pstat: n, pstatG: 1, statusSure: 0, part: at })).replace(/^ · /, "")
        );
      continue;
    }
    if (!k || ST.status.some(s => s.name === n)) continue;
    const pc = spec ? p.defPct : p.pct;
    if (spec ? !(pc != null && pc <= 0.2 * k + 1e-9) : !(pc != null && pc > 1 - 0.2 * k + 1e-9)) continue;
    const cyb = CY_ELEM_IMM.includes(n) && computeFor(ST).cyber.parts.has(part) ? "cybernetic part" : "",
      im = immuneAt(ST, n, part) || cyb;
    if (im && !(D.cat === "Transmutation" && CX_TECH.test(im))) {
      out.push(n + ": immune (" + im + ")");
      continue;
    }
    if (!spec) {
      const c = computeFor(ST),
        r = !c.dice.disabled.has("RES") && c.dice.RES ? rollTotal(ST, "RES") : null;
      if (r && (ST.id.type === "Enemy" ? r.total > str : r.total >= str)) {
        out.push(n + " resisted (Resistance " + r.total + " vs " + str + ")");
        continue;
      }
    }
    const n0 = ST.status.length;
    // past an immunity (Transmutation): addStatus would refuse it
    if (im) {
      statusHook(ST, n);
      ST.status.push({ name: n, turns: STATUS[n].turns != null ? STATUS[n].turns : null });
    } else addStatus(n);
    if (ST.status.length === n0) {
      out.push(n + " prevented");
      continue;
    }
    const s = ST.status.find(z => z.name === n);
    if (!spec) s.str = str;
    if (n === "Brittle") s.part = part;
    if (n === "Petrified") petrifyAdd(ST, s, part);
    if (D.long) s.turns = null;
    out.push(n + " inflicted" + (D.long ? " (Long Lasting: until a Successful Roll)" : ""));
  }
  return out;
}
// ---- a Custom Spell in a roll's importable summary: its definition and what the roll carries of it
const CX_KEYS = [
  "cdef",
  "cxDmg",
  "cxDelay",
  "cxMoto",
  "cxShape",
  "cxGyro",
  "cxCh",
  "magDmg",
  "noShield",
  "noArmor",
  "sonic",
  "shatter",
  "pct",
  "cxSen100",
  "cxVib",
  "cxStageX",
  "cxTwoEsc",
  "cxOil",
  "cxLead",
  "cxWith",
  "doubleSens",
  "tossInto",
  "tossAir",
  "cboDmg",
  "cboCast",
  "dcx"
];
const cxCarry = p => Object.fromEntries(CX_KEYS.filter(k => p[k] !== undefined).map(k => [k, p[k]]));
function cxCarried(p, s) {
  try {
    const x = importClean(safeParse(s), "", { strings: 0, numbers: 0, lists: 0, pictures: 0, deep: 0, ids: 0 }, 0);
    CX_KEYS.forEach(k => x[k] !== undefined && (p[k] = x[k]));
    cxIncoming(p);
  } catch (e) {}
}
// a roll from another sheet: its Spell is registered here, under the name it has here
function cxIncoming(p) {
  if (!p || !p.cdef) return;
  const o = { cdef: p.cdef };
  cxReg(o);
  p.cdef = o.cdef;
  p.sr = o.cdef.name;
}
// ---- a failed roll made again (Tychokinesis): the same roll with new dice, at the same target
const cxAgain = a => {
  const t = tabOf(a.t),
    p = a.p;
  if (!t) return;
  const raw = rnd(p.cxDice || 100),
    q = Object.assign(JSON.parse(JSON.stringify(p)), {
      id: uid(),
      done: [],
      tried: [],
      skipped: [],
      cxRe: 1,
      total: Math.max(1, (p.total | 0) + fl(raw * (p.cxF || 1)) - fl((p.cxRaw | 0) * (p.cxF || 1))),
      cxRaw: raw,
      pct: raw / (p.cxDice || 100),
      top: raw > (p.cxDice || 100) * 0.8,
      bot: raw <= (p.cxDice || 100) * 0.2,
      t: Date.now()
    });
  ["defBot", "defPct", "evaBot", "barFail", "_dealt"].forEach(k => delete q[k]);
  (t.incoming = t.incoming || []).push(q);
  autoReact(t, q);
  log("Reroll: " + p.label, "d" + (p.cxDice || 100) + " → " + raw + ": " + q.total + " (was " + p.total + ")");
};
// the target's Roll against the Original Roll Strength, once per Turn
const cxFree = a => {
  const e = fxList(ST).find(x => x.id === a.id);
  if (!e || e.flags.cxTried === ST.cur.turn) return;
  e.flags.cxTried = ST.cur.turn;
  const r = rollTotal(ST, e.flags.cxDef),
    ok = r.total >= (e.flags.cxStr | 0);
  log(
    (ok ? "Free of " : "Still held by ") + e.name,
    RNAME[e.flags.cxDef] + " " + r.total + (ok ? " ≥ " : " < ") + e.flags.cxStr
  );
  if (ok) cxFreed(ST, e);
};
function cxFreed(t, e) {
  const link = e.sus && e.sus.link;
  t.temps = fxList(t).filter(x => x !== e);
  cxLetGo(t, e);
  const by = e.sus && tabOf(e.sus.by),
    s = by && (by.cur.sustain || []).find(x => x.link === link);
  if (s && !TABS.some(x => fxList(x).some(z => z.sus && z.sus.link === link)))
    sustainCancel(by, link, "everyone it held is free");
}
// the hold of a Custom Grapple or Violate ends with its effect
function cxLetGo(t, e) {
  const F = e.flags || {},
    q = F.cxBind;
  if (q && t.bound[q] && ((t.boundBy || {})[q] || {}).cx === (e.sus || {}).link) {
    t.bound[q] = false;
    if (t.boundStr) delete t.boundStr[q];
    if (t.boundBy) delete t.boundBy[q];
  }
  if (F.cxHole && t.pen[F.cxHole] > 0 && ((t.penBy || {})[F.cxHole] || {}).by === (e.sus || {}).by)
    endPen(t, F.cxHole, e.name + " ended");
}
REG(CX_SOUL, {
  order: 20,
  orders: { "always.send": 5.09 },
  prompts: { cxAgain, cxFree },
  entryUI: (st, o, list) => (list === "chars" ? cxEditor(st, "spell") : ""),
  always: {
    // per target: what the roll carries, and what depends on whom it hits
    send(st, P, t, info) {
      const D = info && info.sr && info.sr.cx ? P.cdef : null;
      if (!D) return;
      const X = t ? cxScale(D, t, st) : { x: 1, s: 1 },
        R = st.roll,
        f = info.sep ? info.sep.factor : 1;
      P.cxCast = CX_CAST;
      if (t && D.cat === "Magnokinesis" && charged(t)) P.cxCh = 1; // a Successful Attack dispels the Charge before the Spell's effects land
      P.cxRaw = info.rawRoll;
      P.cxDice = info.rawDice;
      P.cxF = f;
      P.dmg = (P.dmg | 0) * X.x * X.s;
      if (P.type !== "ATT" || P.dmg < 0 || (R.cxDelay | 0 && D.cat === "Chronokinesis")) {
        P.cxDmg = P.dmg;
        P.dmg = 0;
      }
      if (D.cat !== "Telekinesis") P.magDmg = 1;
      if (P.type === "GRA") P.bstr = P.total; // "Opponents can free themselves by Rolling against the Original Spell Roll"
      if (P.type === "GRA" || P.type === "VIO") P.using = "Spell"; // the caster holds nothing: "Caster can still make Evasion Rolls"
      if (D.cat === "Chronokinesis" && R.cxDelay | 0) P.cxDelay = R.cxDelay | 0;
      if (D.cat === "Spatiokinesis") {
        P.noBar = 1;
        P.noShield = 1;
        P.noArmor = 1;
        P.bypass = [...new Set((P.bypass || []).concat(["Mana Barrier", "Wall", "Block"]))];
      }
      if (D.cat === "Gyrokinesis") P.cxGyro = 1;
      if (cxAud(D)) P.sonic = 1;
      if (cxForce(D) && hasName(st, "Defense Shatter")) P.shatter = 1;
      const m = cxMotoPick(D);
      if (m) P.cxMoto = m.key;
      if (D.cat === "Polymorphism" && R.cxShape) P.cxShape = R.cxShape;
    },
    missed(st, p, k, T) {
      const D = cxOfP(p);
      if (
        !D ||
        !(D.cat === "Tychokinesis" || (cboIs(D) && cboParts(D).some(q => (q.cdef || {}).cat === "Tychokinesis"))) ||
        p.cxRe ||
        !T
      )
        return;
      st.prompts.push({
        id: uid(),
        title: p.label + " failed",
        text: "Tychokinesis: it can be Rerolled Once.",
        btns: [
          { label: "Reroll", fn: "cxAgain", arg: { t: TAB_ID(T), p: JSON.parse(JSON.stringify(p)) }, cls: "primary" },
          { label: "No", fn: "none" }
        ]
      });
      return "a Reroll is offered";
    },
    // a Sustained Lactokinesis Spell paid with MJ stays up with MJ
    upkeep(st, s) {
      if (!s.mj || trkGet(st, "mj") < s.cost) return;
      mjSpend(st, s.cost);
      return s.name + " sustained (−" + s.cost + " MJ)";
    },
    turnStart(st, notes) {
      const W = st.cur.cxWait || [];
      if (W.length) {
        W.forEach(w => w.n--);
        const due = W.filter(w => w.n <= 0);
        st.cur.cxWait = W.filter(w => w.n > 0);
        if (!st.cur.cxWait.length) delete st.cur.cxWait;
        due.forEach(w => {
          const A = tabOf(w.by) || st,
            D = w.p ? cxOfP(w.p) : w.cdef;
          if (w.p) notes.push(D.name + " (delayed): " + asTab(st, () => cxLand(w.p, D)));
          else
            notes.push(
              D.name +
                " (delayed): " +
                asTab(A, () => {
                  const f = cxCastFx(D, cxTier(D), { apply: 1, now: 1, target: st }),
                    s = D.dur === "Sustained" && w.cast;
                  if (f.skip) return f.skip;
                  const did = f.did;
                  delete f.did;
                  if (s)
                    (A.cur.sustain = A.cur.sustain || []).push({
                      link: s.link,
                      name: D.name,
                      tier: s.tier,
                      cost: s.cost,
                      targets: [TAB_ID(st)]
                    });
                  addEffect(
                    st,
                    Object.assign(
                      { name: D.name, src: tabName(A) },
                      f,
                      s
                        ? {
                            sus: {
                              link: s.link,
                              by: TAB_ID(A),
                              byName: tabName(A),
                              spell: D.name,
                              tier: s.tier,
                              cost: s.cost
                            }
                          }
                        : {}
                    )
                  );
                  return did || "in effect";
                })
            );
        });
      }
      st.prompts = st.prompts.filter(p => !(p.btns || []).some(b => b.fn === "cxFree"));
      fxList(st)
        .filter(e => e.flags && e.flags.cxStr)
        .forEach(e =>
          st.prompts.push({
            id: uid(),
            title: "Break free of " + e.name,
            text:
              "A " + RNAME[e.flags.cxDef] + " Roll of " + e.flags.cxStr + " or more ends it on you (once per Turn).",
            btns: [
              { label: "Roll " + RNAME[e.flags.cxDef], fn: "cxFree", arg: { id: e.id }, cls: "alt" },
              { label: "Not now", fn: "none" }
            ]
          })
        );
    },
    sync(st) {
      cxRegAll(st);
      // a limb freed another way ends the hold; a hold that ended lets go
      fxList(st)
        .filter(e => e.flags && e.flags.cxBind && !st.bound[e.flags.cxBind])
        .forEach(e => cxFreed(st, e));
      const L = fxList(st);
      for (const q in st.boundBy || {}) {
        const b = st.boundBy[q];
        if (b && b.cx && !L.some(e => (e.sus && e.sus.link === b.cx) || e.cxl === b.cx))
          cxLetGo(st, { flags: { cxBind: q }, sus: { link: b.cx } });
      }
    },
    battleEnd(st) {
      delete st.cur.cxWait;
      if (st.chars.some(o => o.shaped === 4) || (st.cur.shapeOff || []).some(x => x.m === 4)) shapeUndo(st, 4);
    }
  }
});

// ======================= THE BUILDER (in the Soul's row on the Build page) =======================
// The draft is ST.ui.cx (the same fields as cdef, plus id: the Trait being changed)
const cxBlank = () => ({
  name: "",
  desc: "",
  off: "ATT",
  def: "EVA",
  from: "",
  r: { Single: true },
  who: "Opponents",
  dur: "Immediate",
  cat: "Manakinesis",
  main: {},
  imm: {},
  cure: {},
  strip: {},
  long: false,
  stat: {},
  mods: {}
});
const cxFold = (title, n, body) =>
  `<details class="cxf" ${n ? "open" : ""}><summary>${esc(title)}${n ? ` <span class="bptag on">${n}</span>` : ""}</summary><div class="cxg">${body}</div></details>`;
const cxNum = (path, v, lab, sub, lo, hi) =>
  `<label class="cxn${v ? " on" : ""}"><span><b>${esc(lab)}</b><span class="tiny muted">${esc(sub)}</span></span>${num(path, v | 0, "xs", `min="${lo}" max="${hi}" aria-label="${esc(lab)}"`)}</label>`;
const cxCount = o => Object.values(o || {}).filter(Boolean).length;
function cxEditor(st, kind) {
  const made = st.traits.filter(o => o.cdef && o.cdef.kind === kind);
  const list = made
    .map(o => {
      const e = BYKEY[o.key];
      return e
        ? `<div class="cxrow"><span><b>${esc(e.n)}</b> <span class="tiny muted">${esc(cxTier(o.cdef))} · ${cxPoints(o.cdef)} Points · ${esc(cxEffTxt(o.cdef).join(", ") || "no effects")}</span></span><span><button class="sm" data-a="cxEdit" data-id="${esc(o.id)}">Change</button><button class="sm danger" data-a="cxDel" data-id="${esc(o.id)}">Remove</button></span></div>`
        : "";
    })
    .join("");
  const x = st.ui.cx && (st.ui.cx.kind || "spell") === kind ? st.ui.cx : null,
    ph = kind === "phys";
  if (!x)
    return `<div class="cx">${list}<button class="sm primary" data-a="cxNew" data-k="${kind}" ${cxCreateBlock(st, 1, kind) ? "disabled" : ""}>Create a Custom ${ph ? "Physical" : "Spell"}</button><span class="tiny muted">Each one is a ${ph ? "Physical" : "Magic"} Trait and takes a Trait Point.</span></div>`;
  const D = cxClean(Object.assign({}, x, { dh: hasName(st, "Divine Healer") })),
    pts = cxPoints(D),
    err = cxErrors(D, st),
    fr = cxFriendly(D),
    ts = D.from ? cxFromTS(D.from) : null;
  const foot = `${err.map(t => `<div class="bbwarn">⚠ ${esc(t)}</div>`).join("")}
    <div class="cxbtn"><button class="primary" data-a="cxSave" ${err.length ? "disabled" : ""}>${x.id ? "Save the changes" : ph ? "Add the Physical" : "Add the Spell"}</button><button data-a="cxCancel">Cancel</button></div>`,
    top =
      costs => `<div class="cxtop"><label class="bxtile"><span class="bprtk">Name</span>${txt("ui.cx.name", x.name, 'maxlength="60" aria-label="Name"')}</label><div class="cxsum"><b class="num">${pts}</b><span class="tiny muted">of 100 Points</span><b>${esc(cxTier(D))}</b><span class="tiny muted">${costs}</span></div></div>
    <label class="bxtile"><span class="bprtk">Description</span><textarea data-bind="ui.cx.desc" rows="2" aria-label="Description">${esc(x.desc || "")}</textarea></label>`;
  if (ph)
    return `<div class="cx">${list}<div class="cxed">${top(cxpAP(D, st) !== cxpBaseAP(D) ? cxpAP(D, st) + " AP with Mastery" : "Action Cost")}${cxpForm(st, x, D)}${foot}</div></div>`;
  const stat = L =>
    Object.entries(L)
      .map(([k, v]) => cxNum("ui.cx.stat." + k, D.stat[k], k, v + " Points for each 20%", 0, 5))
      .join("");
  const flags = (f, L, v) =>
    L.map(k => chk("ui.cx." + f + "." + k, D[f][k], k)).join("") + `<span class="tiny muted">${v} Points each</span>`;
  const names = Object.keys(STATUS).filter(k => /Elemental|Physical|Special/.test(STATUS[k].t));
  return `<div class="cx">${list}<div class="cxed">
    <div class="cxtop"><label class="bxtile"><span class="bprtk">Name</span>${txt("ui.cx.name", x.name, 'maxlength="60" aria-label="Name"')}</label><div class="cxsum"><b class="num">${pts}</b><span class="tiny muted">of 100 Points</span><b>${esc(cxTier(D))}</b><span class="tiny muted">${CX_RANGE.filter(
      q => D.r[q[0]]
    )
      .map(q => q[2] + " " + (D.cat === "Enthrallment" ? 0 : pkCost(cxTier(D), q[0], "Normal", 0)) + " Mana")
      .join(" · ")}</span></div></div>
    <label class="bxtile"><span class="bprtk">Description</span><textarea data-bind="ui.cx.desc" rows="2" aria-label="Description">${esc(x.desc || "")}</textarea></label>
    <div class="cxgrid">
      ${
        fr
          ? '<div class="bxtile cxwide"><span class="bprtk">Roll</span><span class="small">No Roll needed</span></div>'
          : `<label class="bxtile"><span class="bprtk">Offensive Roll</span>${sel(
              "ui.cx.off",
              ["ATT", "LEW", "CUR", "GRA", "VIO"].map(k => [k, RNAME[k]]),
              D.off
            )}</label><label class="bxtile"><span class="bprtk">Opponent's Reactionary Roll</span>${sel(
              "ui.cx.def",
              CX_DEFS.map(k => [k, RNAME[k]]),
              D.def
            )}</label>`
      }
      <label class="bxtile"><span class="bprtk">Who can be Targeted</span>${sel(
        "ui.cx.who",
        CX_WHO.map(w => [w[0], w[0] + " (" + w[1] + ")"]),
        D.who
      )}</label>
      <label class="bxtile"><span class="bprtk">Duration</span>${sel(
        "ui.cx.dur",
        [
          ["Immediate", "Immediate (0)"],
          ["Sustained", "Sustained (5)"]
        ],
        D.dur
      )}</label>
      <label class="bxtile"><span class="bprtk">Spell Origin</span>${sel("ui.cx.from", [["", "Original (0)"]].concat(cxFromList()), D.from || "")}${ts ? `<span class="tiny muted">${cxVariable(D.from) ? "Variable: all Points ×2" : 10 * (PK_NAMES.indexOf(ts.tiers[0]) + 1) + " Points"}</span>` : ""}</label>
      <label class="bxtile"><span class="bprtk">Category</span>${sel(
        "ui.cx.cat",
        Object.keys(CX_CATS).map(k => [k, k + " (" + (k === "Vitakinesis" && D.dh ? 0 : CX_CATS[k][0]) + ")"]),
        D.cat
      )}<span class="tiny muted">${esc(CX_CATS[D.cat][1])}</span></label>
    </div>
    <div class="cxrg"><span class="bprtk">Target Range</span>${CX_RANGE.map(q => chk("ui.cx.r." + q[0], D.r[q[0]], q[2] + " (" + q[1] + ")")).join("")}</div>
    ${cxFold("Main Stats", cxCount(D.main), CX_MAIN.map(m => cxNum("ui.cx.main." + m[0], D.main[m[0]], m[1], m[3] + " · " + m[2] + " Point" + (m[2] > 1 ? "s" : "") + (m[5] ? " · Sustained only" : ""), m[4] ? -100 : 0, 100)).join(""))}
    ${fr ? "" : cxFold("Pure Elemental Status Effects", cxCount(Object.fromEntries(Object.keys(CX_PURE).map(k => [k, D.stat[k]]))), stat(CX_PURE))}
    ${fr ? "" : cxFold("Corrupted Elemental Status Effects", cxCount(Object.fromEntries(Object.keys(CX_CORR).map(k => [k, D.stat[k]]))), stat(CX_CORR))}
    ${fr ? "" : cxFold("Special Status Effects", cxCount(Object.fromEntries(Object.keys(CX_SPEC).map(k => [k, D.stat[k]]))), stat(CX_SPEC))}
    ${fr ? "" : `<div>${chk("ui.cx.long", x.long, "Long Lasting: until a Successful Roll (Status Effect Points ×2)")}</div>`}
    ${cxFold("Immunity (Sustained only)", cxCount(D.imm), flags("imm", names, 5))}
    ${cxFold("Cure", cxCount(D.cure), flags("cure", names, 10))}
    ${cxFold("Strip Protection (Sustained only)", cxCount(D.strip), flags("strip", Object.keys(CX_STAT), 10))}
    ${cxFold("Roll Modifiers", cxCount(D.mods), CX_MODS.map(m => cxNum("ui.cx.mods." + m[0], D.mods[m[0]], m[1], (m[0] === "DNEG" ? "±5" : "±1") + " · 2 Points", -50, 50)).join(""))}
    ${err.map(t => `<div class="bbwarn">⚠ ${esc(t)}</div>`).join("")}
    <div class="cxbtn"><button class="primary" data-a="cxSave" ${err.length ? "disabled" : ""}>${x.id ? "Save the changes" : "Add the Spell"}</button><button data-a="cxCancel">Cancel</button></div>
  </div></div>`;
}
// the Soul is lent by an Item (Endow, Bestow, Gift): no row of its own, so the builder is in the Traits card
const cxLentUI = (st, tab) => {
  const kind = tab === "Magic" ? "spell" : tab === "Physical" ? "phys" : "",
    soul = cxSoul(kind);
  return kind && hasName(st, soul) && !st.chars.some(o => BYKEY[o.key] && BYKEY[o.key].n === soul)
    ? `<div class="bbopt bbreg">${cxEditor(st, kind)}</div>` + dcLentUI(st, tab)
    : dcLentUI(st, tab);
};
Object.assign(ENC_ACT, {
  cxNew(el) {
    ST.ui.cx =
      el && el.dataset.k === "phys"
        ? Object.assign(cxBlank(), { kind: "phys", cat: "Damage", meth: "Arms", item: {}, dance: "" })
        : cxBlank();
    commit();
  },
  cxCancel() {
    delete ST.ui.cx;
    commit();
  },
  cxEdit(el) {
    const o = ST.traits.find(x => x.id === el.dataset.id);
    if (!o) return;
    ST.ui.cx = Object.assign(cxBlank(), JSON.parse(JSON.stringify(o.cdef)), { id: o.id });
    commit();
  },
  cxSave() {
    const x = ST.ui.cx,
      D = x && cxClean(Object.assign({}, x, { dh: hasName(ST, "Divine Healer") }));
    if (!D || cxErrors(D, ST).length) return;
    const t = cxAdd(ST, D, x.id);
    delete ST.ui.cx;
    log(
      (x.id ? "Changed: " : cxpIs(D) ? "Custom Physical: " : "Custom Spell: ") + BYKEY[t.key].n,
      cxTier(D) + " (" + cxPoints(D) + " Points)"
    );
    commit();
  },
  async cxDel(el) {
    const o = ST.traits.find(x => x.id === el.dataset.id);
    if (!o || (AUTO.rmAsk && !(await ask("Remove " + BYKEY[o.key].n + "?", "Remove")))) return;
    const n = BYKEY[o.key].n;
    ST.traits = ST.traits.filter(x => x !== o);
    commit();
    removedToast(n);
  }
});
// a definition becomes a Trait (or changes the one with this id)
function cxAdd(st, D, id) {
  let o = id && st.traits.find(x => x.id === id);
  if (o) {
    // the old definition goes if nobody else has it, so the name is free again
    if (BYKEY[o.key] && !cxUsed(o.key, o)) cxDrop(o.key);
    o.cdef = D;
  } else {
    o = { id: uid(), key: "", tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true, cdef: D };
    // Endow: "Spells created do not count towards their Trait Total, but can only be used while Item is Equipped"
    if (endowOn(st, cxSoul(D.kind))) {
      o.free = true;
      o.endow = 1;
    }
    st.traits.push(o);
  }
  cxReg(o);
  return o;
}
