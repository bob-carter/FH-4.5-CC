// ======================= CUSTOM PHYSICALS (The Art of War) =======================
// The same frame as Custom Spells (reg/custom.js): the definition is on the Trait record (o.cdef, kind "phys"), cxReg registers the
// entry (key "Physical|<name>"), SR[name] when it is rolled at an Opponent, and ABIL[name] when it can be used on themself or an Ally
// (no Roll). The roll follows the standard rules of its Offensive Roll (cxpRollAs: the weapon, the piece used, the part acted with).
// cdef: {kind: "phys", name, desc, off, def, who, meth, cat, item: {use: true}, main: {dmg, mana, pp}, stat: {status: picks},
//        mods: {roll: ±n}, dance: "" | "main" | "mods"}
const CXP_METH = {
  "Arms": [0, "No effect of its own", ""],
  "Legs": [5, "One Reroll if the Roll is within the Bottom 20%", "Battle Dancer"],
  "Head": [5, "Double Damage against the Head", ""],
  "Voice": [10, "Affected by Seductive Whisper, Disorientation, Defense Shatter, Silence and Amplify", ""],
  "Ass": [10, "Main Stats Doubled if the Target has their Evasion Disabled", "Weapon Of Ass Destruction"],
  "Horns": [5, "Can be combined with Shove! or Toss!", "Horny"],
  "Tail": [10, "Can be used even if the Tail is only for Spells", "Prehensile Tail / Multi-Tailed"],
  "Tongue": [5, "+1 Sensitivity Roll for the Target", "Beast Tongue: Extremely Long"],
  "Tentacle": [5, "+1 Sensitivity Roll for the Target", "Non-Human: Tentacle"],
  "Wings": [20, "Can change to Any Position for 0 AP after a Successful Roll", "Wondrous Wings"]
};
const CXP_PART = {
  Arms: /Arm/,
  Legs: /Leg|Snake Body/,
  Head: /^(Extra )?Head/,
  Horns: /Horn/,
  Tail: /Tail/,
  Tongue: /Tongue/,
  Tentacle: /^Tentacle/,
  Wings: /Wing/
};
const CXP_CATS = {
  "Damage": [20, "All Damage is Doubled"],
  "Brutality": [40, "Points for Status Effects are Halved"],
  "Technique": [20, "Once per Turn, AP Cost lowered by 1"],
  "Movement": [20, "Every Successful Roll: +1 AP for Changing Positions on their Next Turn"],
  "Deception": [10, "Can use the Modifiers of a Different Roll"],
  "Defense": [20, "All Effects are Doubled; only on themself"],
  "Style": [20, "Gives SP: Half of their Max, unless the Action Fails"],
  "Restrain": [10, "Ignores Offensive Penalties when Targeting Limbs"],
  "Sensitivity": [10, "Sensitivity Rolls it forces are made with a d100"],
  "Perversion": [10, "PP Effect Quadrupled"],
  "Item Mastery": [0, "Can choose Item Use effects"],
  "Tech Savvy": [5, "Only affects Tech; its Rolls are Doubled"],
  "Survival": [
    60,
    "Restores a Quarter of HP and Mana, a Successful Short Rest; no Active Actions that Turn; only on themself"
  ],
  "Roll Bonuses": [40, "Roll Modifiers last 2 Turns"]
};
const CXP_SELF = ["Defense", "Survival"];
// Item Use: [key, group, label, what it does, points]
const CXP_ITEM = [
  ["combo", "Weapons", "Combo Attack", "Attack with All Equipped Weapons, their Extra Damage combined", 20],
  ["sure", "Weapons", "Guaranteed Status Effect", "The Weapon's Status Effect is always inflicted", 40],
  ["lead", "Ammo", "Leading Shot", "One Additional Roll after a Failed Roll", 20],
  ["unload", "Ammo", "Unload", "Uses up all Equipped Ammo, its Extra Physical Damage combined", 40],
  ["cautious", "Shield", "Cautious", "Damage Halved, Shield Roll Doubled this Turn", 10],
  ["turtle", "Shield", "Turtle", "Offensive Roll Halved, Shield Damage Negation Roll Doubled this Turn", 10],
  ["headwear", "Pacification Equipment", "Headwear", "+40 when Targeting the Head", 10],
  ["collars", "Pacification Equipment", "Collars", "Two Successful Escape Rolls to remove", 20],
  ["gags", "Pacification Equipment", "Gags", "Can be performed with Lewd", 10],
  ["vibrators", "Pacification Equipment", "Vibrators", "Violate can reach Stage 5", 10],
  ["dildos", "Pacification Equipment", "Dildos", "Penetration Stage advancement Doubled", 20],
  ["onaholes", "Pacification Equipment", "Onaholes", "Penetration Stage advancement Doubled", 20],
  ["ointments", "Pacification Equipment", "Ointments", "Stacks up to Five Times", 20],
  ["restraints", "Pacification Equipment", "Restraints", "Can be performed with Attack", 10],
  ["impact", "Pacification Equipment", "Impact", "Lewd on a Covered Body Part: its modifier is ignored", 10]
];
// Main Stats: [key, label, points for one, what one gives, signed]
const CXP_MAIN = [
  ["dmg", "Physical Damage", 1, "+1 HP & ID", 0],
  ["mana", "Mana Damage", 1, "10 Mana", 0],
  ["pp", "PP", 1, "±10 PP", 1]
];
const CXP_PHYS = { "Bleed": 10, "Concussed": 10, "Broken": 10, "Severed": 10, "Knock Down": 20 };
const CXP_STAT = Object.assign({}, CXP_PHYS, CX_SPEC);
const CXP_MODS = CX_MODS.filter(m => m[0] !== "CHA");
const cxpIs = D => !!D && D.kind === "phys";
// ---- Points and AP Cost
function cxpPoints(D) {
  let p = (CX_WHO.find(x => x[0] === D.who) || [0, 0])[1] + (CXP_METH[D.meth] || [0])[0] + (CXP_CATS[D.cat] || [0])[0];
  if (D.cat === "Item Mastery") CXP_ITEM.forEach(i => (D.item || {})[i[0]] && (p += i[4]));
  CXP_MAIN.forEach(([k, , x]) => (p += Math.abs((D.main || {})[k] | 0) * x));
  let s = 0;
  for (const k in D.stat || {}) s += (D.stat[k] | 0) * (CXP_STAT[k] || 0);
  p += D.cat === "Brutality" ? s / 2 : s;
  for (const k in D.mods || {}) p += Math.abs(D.mods[k] | 0) * 2;
  return p;
}
// 0 ~ 24 / 25 ~ 49 / 50 ~ 74 / 75 ~ 100: 1 to 4 AP; Technique one less; Mastery: Halved (Rounded Up). Shove! / Toss! costs its own AP too
const cxpBaseAP = D => Math.min(4, 1 + fl(cxpPoints(D) / 25)) - (D.cat === "Technique" ? 1 : 0);
const cxpAP = (D, st) =>
  (masteryOn(st, CXP_SOUL) ? Math.ceil(cxpBaseAP(D) / 2) : cxpBaseAP(D)) + (cxpWith(D, st) ? 1 : 0);
const CXP_SOUL = "The Art of War";
// the Method's requirement ("" when met)
function cxpNeeds(D, st) {
  const c = computeFor(st),
    ok = {
      Legs: () => hasName(st, "Battle Dancer"),
      Ass: () => hasName(st, "Weapon Of Ass Destruction"),
      Horns: () => hasName(st, "Horny"),
      Tail: () => hasName(st, "Prehensile Tail") || hasName(st, "Multi-Tailed"),
      Tongue: () => ((recOf(st, "Beast Tongue") || {}).tier | 0) === 2 && hasName(st, "Beast Tongue"),
      Tentacle: () => c.parts.some(p => /^Tentacle/.test(p.n)),
      Wings: () => hasName(st, "Wondrous Wings")
    }[D.meth];
  return !ok || ok() ? "" : D.meth + ": needs " + CXP_METH[D.meth][2];
}
function cxpErrors(D, st) {
  const L = [],
    pts = cxpPoints(D),
    n = cxpNeeds(D, st),
    w = cxCreateBlock(st, 1, "phys");
  if (!String(D.name || "").trim()) L.push("Give it a Name");
  if (pts > 100) L.push(pts + " Points: the Max is 100");
  if (n) L.push(n);
  if (CXP_SELF.includes(D.cat) && D.who !== "Yourself") L.push(D.cat + ": can only Target Yourself");
  if (w) L.push(w);
  return L;
}
function cxpClean(x) {
  const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(+v) || 0)),
    nums = (o, L, lo, hi) => Object.fromEntries(L.map(k => [k, int((o || {})[k], lo, hi)]).filter(z => z[1]));
  const D = {
    kind: "phys",
    name: cxNameOf(x.name),
    desc: String(x.desc || "").slice(0, 2000),
    off: OFFR.includes(x.off) ? x.off : "ATT",
    def: CX_DEFS.includes(x.def) ? x.def : "EVA",
    who: CX_WHO.some(w => w[0] === x.who) ? x.who : "Opponents",
    meth: CXP_METH[x.meth] ? x.meth : "Arms",
    cat: CXP_CATS[x.cat] ? x.cat : "Damage",
    item: {},
    main: {},
    stat: nums(x.stat, Object.keys(CXP_STAT), 0, 5),
    mods: nums(
      x.mods,
      CXP_MODS.map(m => m[0]),
      -50,
      50
    ),
    dance: ["main", "mods"].includes(x.dance) ? x.dance : ""
  };
  if (D.cat === "Item Mastery") CXP_ITEM.forEach(i => (x.item || {})[i[0]] && (D.item[i[0]] = true));
  CXP_MAIN.forEach(([k, , , , sg]) => {
    const v = int((x.main || {})[k], sg ? -100 : 0, 100);
    if (v) D.main[k] = v;
  });
  return D;
}
const cxpEffTxt = D =>
  [
    D.main.dmg ? "+" + D.main.dmg + " Physical Damage" : "",
    D.main.mana ? 10 * D.main.mana + " Mana Damage" : "",
    D.main.pp ? sgn(10 * D.main.pp) + " PP" : "",
    ...CXP_ITEM.filter(i => D.item[i[0]]).map(i => i[2]),
    ...Object.entries(D.stat).map(([k, v]) => k + " (" + (CX_SPEC[k] ? "their Bottom " : "Top ") + 20 * v + "%)"),
    ...CXP_MODS.filter(m => D.mods[m[0]]).map(m => sgn(D.mods[m[0]] * (m[0] === "DNEG" ? 5 : 1)) + " " + m[1])
  ].filter(Boolean);
const cxpMeta = D =>
  [
    "Custom",
    cxFriendly(D) ? "" : RNAME[D.off] + " Roll",
    D.meth,
    D.dance ? "Dance" : "",
    "Cost: " + cxpBaseAP(D) + " AP",
    D.cat === "Technique" ? "Once Per Turn" : ""
  ]
    .filter(Boolean)
    .join(" | ");
// ---- the Custom Physical being rolled now
const cxpNow = () => {
  const t = (ST && ST.roll && ST.roll.type) || "",
    s = t.startsWith("SR:") ? SR[t.slice(3)] : null;
  return s && s.cxp ? s.cxp : null;
};
// the roll type its standard rules are read by ("ATT"), or the plain roll type
const cxpRollAs = () => (cxpNow() || {}).off || ST.roll.type;
const cxpItem = k => !!((cxpNow() || {}).item || {})[k];
// the subcategory of the Pacification Equipment used on this roll
const cxpPeSub = () => {
  const o = ST.roll.peUse && ST.items.find(x => x.id === String(ST.roll.peUse).replace(/^tape:/, ""));
  return o ? BYKEY[o.key].s : "";
};
// Gags "Can be performed with Lewd", Restraints "with Attack"
const cxpPeRolls = e =>
  e.s === "Gags" && cxpItem("gags") ? ["LEW"] : e.s === "Restraints" && cxpItem("restraints") ? ["ATT"] : [];
const cxpShield = () => ST.items.some(o => o.eq && !o.dropped && itemIs(o, "shield"));
// Horns: combined with Shove! or Toss! ("" when not)
const cxpWith = (D, st) =>
  D.meth === "Horns" && ["Shove!", "Toss!"].includes(st.roll.cxWith) && hasName(st, st.roll.cxWith)
    ? st.roll.cxWith
    : "";
// the Method's body part: the one picked when it fits, else the first usable one
function cxpPart(D) {
  if (D.meth === "Ass") return "Ass";
  if (D.meth === "Voice") return "Head";
  const re = CXP_PART[D.meth],
    L = C.parts.map(p => p.n).filter(n => re.test(n));
  if (D.meth === "Arms" && !L.includes(ST.roll.part)) return "";
  if (L.includes(ST.roll.part)) return ST.roll.part;
  return L.find(n => !ST.bound[n] && C.hpOf(n) > 0) || L[0] || "";
}
// the Play page's Using list: only the Method's own parts (U: [part, label])
function cxpUsing(U) {
  const s = curSR(),
    D = s && s.cxp;
  if (!D || !CXP_METH[D.meth]) return U;
  if (!CXP_PART[D.meth]) return [[cxpPart(D), D.meth]];
  return U.filter(u => CXP_PART[D.meth].test(u[0]));
}
// Tech Savvy: "Can only affect Cybernetic Body Parts, Metallic Frame, R.A.P.E, Transformative Mech Suit, and Power Armor"
const cxpTech = (t, part) =>
  computeFor(t).cyber.parts.has(part) ||
  hasName(t, "Metallic Frame") ||
  hasName(t, "Transformative Mech Suit") ||
  hasName(t, RAPE_N) ||
  rapeIsObj(t) ||
  paPieces(t).length > 0;
const cxpFriend = t => t === ST || isAlly(t, ST);
// why it can't be used now; t: the one it is used on without a Roll
function cxpOk(D, t) {
  const b = cxCreateBlock(ST, 0, "phys");
  if (b) return b;
  const o = ST.traits.find(x => x.cdef && x.key === "Physical|" + D.name && x.on !== false);
  if (o && o.endow && !endowOn(ST, CXP_SOUL)) return "Only usable while the Item with The Art of War is Equipped";
  const n = cxpNeeds(D, ST);
  if (n) return n;
  if (D.meth === "Voice" && cxGag(D)) return cxGag(D);
  const p = cxpPart(D);
  if (p && ST.bound[p]) return "Their " + p + " is Bound";
  if ((D.item.cautious || D.item.turtle) && !cxpShield()) return "Needs a Shield Equipped";
  if (D.cat === "Survival" && ST.cur.inBattle && ST.cur.actedTurn === ST.cur.turn)
    return "Survival: Active Actions were already made this Turn";
  if (t !== undefined) return "";
  const v = ST.roll.vs && tabOf(ST.roll.vs);
  if (v && cxpFriend(v))
    return cxMayHit(D, ST, v) ? "No Roll needed on them: use it from Abilities" : "Can only Target " + D.who;
  if (v && D.cat === "Tech Savvy" && !cxpTech(v, cxpAimPart(D))) return "Tech Savvy: can only affect Tech";
  const w = cxpWith(D, ST);
  if (w === "Toss!") return SR["Toss!"].ok();
  if (w && v) return cxpShoveNo(v);
  return "";
}
const cxpAimPart = D => (["LEW", "VIO"].includes(D.off) ? ZONE_PART[ST.roll.vsZone] : ST.roll.vsPart) || "Main Body";
// Shove!'s own conditions (reg/physical.js)
function cxpShoveNo(t) {
  if (!nearReach(ST, t)) return "Shove!: only a Near character";
  if ((computeFor(t).stats.BPD | 0) > (C.stats.BPD | 0)) return "Shove!: " + tabName(t) + " has more BPD";
  const held = x => Object.values(x.bound || {}).some(Boolean) || Object.values(x.pen || {}).some(v => v > 0);
  return heldDown() || holdsAny(ST) || holdsAny(t) || held(t)
    ? "Shove!: not while anyone involved is Bound or Penetrated"
    : "";
}
function cxpUI(D) {
  const R = ST.roll;
  let h = "";
  if (D.cat === "Deception")
    h += `<div><label>Modifiers of</label>${sel(
      "roll.cxMod",
      [["", RNAME[D.off] + " (this roll)"]].concat(
        ROLLS.slice(0, 9)
          .filter(k => k !== D.off)
          .map(k => [k, RNAME[k]])
      ),
      R.cxMod || ""
    )}</div>`;
  if (D.meth === "Horns") {
    const L = ["Shove!", "Toss!"].filter(n => hasName(ST, n));
    h += L.length
      ? `<div><label>Combine with</label>${sel("roll.cxWith", [["", "— nothing —"]].concat(L.map(n => [n, n + " (+1 AP)"])), cxpWith(D, ST))}</div>`
      : "";
    if (cxpWith(D, ST) === "Toss!") h += SR["Toss!"].ui();
  }
  return h;
}
// the special roll of a Custom Physical (custom.js cxReg)
const cxpSR = D => ({
  roll: D.off,
  cxp: D,
  audible: D.meth === "Voice" ? 1 : 0,
  def: [D.def],
  once: D.cat === "Technique" ? "turn" : "",
  cost: {
    get AP() {
      return cxpAP(D, ST);
    }
  },
  allWeapons: D.item.combo ? 1 : 0,
  dmgAdd: () => {
    const L = [
      D.main.dmg ? "+" + D.main.dmg + " (Physical Damage)" : "",
      D.cat === "Damage" ? "×2 (Damage)" : "",
      D.item.cautious ? "÷2 (Cautious)" : ""
    ].filter(Boolean);
    return L.length ? " · then " + L.join(", ") : "";
  },
  ok: () => cxpOk(D),
  ui: () => cxpUI(D),
  info: () =>
    Object.assign(
      { cdef: D },
      cxpWith(D, ST) === "Toss!" ? SR["Toss!"].info() : {},
      cxpWith(D, ST) ? { cxWith: cxpWith(D, ST) } : {}
    ),
  land: p => cxpLand(p, D),
  noPenAt: part => D.cat === "Restrain" && /Arm|Leg/.test(part),
  modKey: () => (D.cat === "Deception" && ROLLS.includes(ST.roll.cxMod) ? ST.roll.cxMod : ""),
  factor: () =>
    [D.cat === "Tech Savvy" ? [2, 0, "Tech Savvy"] : null, D.item.turtle ? [0, 2, "Turtle"] : null].filter(Boolean),
  bonus: () => (D.item.headwear && cxpPeSub() === "Headwear" && ST.roll.vsPart === "Head" ? [40, "Headwear"] : null),
  after: () => cxpShieldUse(D)
});
// Cautious / Turtle: "on their Current Turn"
function cxpShieldUse(D) {
  if (D.item.cautious)
    addEffect(ST, { name: "Cautious", src: D.name, turns: 1, mods: { "SHD*": 2 }, note: "Shield Roll Doubled" });
  if (D.item.turtle)
    addEffect(ST, {
      name: "Turtle",
      src: D.name,
      turns: 1,
      flags: { cxShieldDN: 2 },
      note: "Shield Damage Negation Roll Doubled"
    });
}
// used on themself or an Ally: no Roll (Abilities)
const cxpABIL = D => ({
  cost: () => ({ AP: cxpAP(D, ST) }),
  once: D.cat === "Technique" ? "turn" : "",
  ok: () => cxpOk(D, null),
  ui: () => (D.who === "Yourself" ? "" : pickTab(cxpReach(D), D.who === "Allies" ? "Ally" : "Target")),
  use: i => {
    const t = D.who === "Yourself" ? ST : tabOf(i.t);
    if (!t || !cxpReach(D).includes(t)) return false;
    if (D.cat === "Tech Savvy" && !cxpTech(t, "Main Body")) {
      note("Tech Savvy: can only affect Tech.");
      return false;
    }
    const f = cxCastFx(D, "", { apply: 1, target: t }),
      out = [f.skip === CX_NONE ? "" : f.skip || f.did || ""];
    if (!f.skip) {
      delete f.did;
      addEffect(t, Object.assign({ name: D.name, src: tabName(ST) }, f));
      out.push(f.note);
    }
    out.push(cxpStyle(D, ST));
    cxpShieldUse(D);
    if (D.cat === "Survival") {
      rest(0.25, "Survival (Short Rest)");
      ST.cur.cxNoAct = ST.cur.turn;
      out.push("a Successful Short Rest: a Quarter of HP and Mana; no Active Actions this Turn");
    }
    return tabName(t) + ": " + out.filter(Boolean).join(" · ");
  }
});
const cxpReach = D =>
  TABS.filter(t => cxpFriend(t) && cxMayHit(D, ST, t) && (nearReach(ST, t) || !!regRule(ST, "anyRange")));
// Style: "SP based on Half (Rounded Down) their Max as long as the Action doesn't Fail"
function cxpStyle(D, A) {
  if (D.cat !== "Style" || !A) return "";
  const mx = computeFor(A).stats.SP | 0,
    b = A.cur.sp | 0;
  if (!mx) return "";
  A.cur.sp = Math.min(mx, b + fl(mx / 2));
  A.cur.spGain = A.cur.turn;
  return "Style: +" + (A.cur.sp - b) + " SP";
}
// Defense: all Effects ×2; Ass: Main Stats ×2 while their Evasion is Disabled; a Dance with music (Headphones, Musical Instrument):
// Main Stats or Roll Modifiers ×2
function cxpScale(D, t, A) {
  const d = D.cat === "Defense" ? 2 : 1,
    m = D.dance && A && musicOn(A) ? D.dance : "";
  return {
    x: d * (D.meth === "Ass" && t && computeFor(t).dice.disabled.has("EVA") ? 2 : 1) * (m === "main" ? 2 : 1),
    r: d * (m === "mods" ? 2 : 1),
    s: 1
  };
}
// ---- the raw roll (doCombatRoll). Legs: One Reroll within the Bottom 20%
function cxpRaw(D, raw, dice) {
  if (D.meth !== "Legs" || raw > fl(dice * 0.2)) return [raw, ""];
  const r = rnd(dice);
  return [r, "Legs: " + raw + " (Bottom 20%) Rerolled: " + r];
}
// ---- a landed Custom Physical (ST = the target)
function cxpLand(p, D) {
  const A = tabOf(p.fromId),
    out = cxInstant(D, ST, A, p),
    r = cxFields(D, ST, A, p, "");
  out.push(...r.txt.filter(Boolean));
  out.push(...cxStatuses(D, p));
  if (p.pe && p.type !== "GRA" && p.type !== "VIO") out.push(cxpPlace(p, A));
  if (p.pe && p.cxTwoEsc) {
    const w = ST.peApplied.filter(x => x.key === p.pe.key).pop();
    if (w) w.escNeed = 2;
  }
  if (r.f)
    addEffect(ST, Object.assign({ name: D.name, src: p.from, turns: cxTurns(D), note: cxEffTxt(D).join("; ") }, r.f));
  if (A) {
    out.push(cxpStyle(D, A));
    if (D.cat === "Movement") A.cur.cxMoveNext = (A.cur.cxMoveNext | 0) + 1;
    if (D.meth === "Wings") {
      addEffect(A, {
        name: "Wings",
        src: D.name,
        turns: 1,
        flags: { cxWing: 1 },
        note: "Their next change of Position costs 0 AP"
      });
      out.push(p.from + " can change to Any Position for 0 AP");
    }
  }
  // thrown away from the one who holds them: the hold of the same Action lets go
  if (p.cxWith) {
    if (p.type === "GRA" && ST.bound[p.part]) {
      ST.bound[p.part] = false;
      if (ST.boundStr) delete ST.boundStr[p.part];
      if (ST.boundBy) delete ST.boundBy[p.part];
    }
    const h = p.type === "VIO" && holeFor(p.zone);
    if (h && ST.pen[h] > 0) endPen(ST, h, p.cxWith);
  }
  if (p.cxWith === "Toss!") out.push(SR["Toss!"].land(p));
  if (p.cxWith === "Shove!") {
    const an = clawAnchor(ST, "Shove!", A);
    if (!an) placeIn(ST, "new");
    out.push(an || "shoved Far");
  }
  return out.filter(Boolean).join(" · ");
}
// Restraints with an Attack, Gags and Ointments with a Lewd: the piece goes on
function cxpPlace(p, A) {
  const s = (BYKEY[p.pe.key] || {}).s;
  if (s === "Restraints" && p.type === "ATT")
    return /Arm|Leg|Tail|Tentacle|Tongue|Wing/.test(p.part || "")
      ? peLand(Object.assign({}, p, { type: "GRA" }))
      : p.pe.name + ": aim at a limb to restrain it";
  if (s === "Gags" && p.type === "LEW")
    return p.zone === "O"
      ? peLand(Object.assign({}, p, { type: "GRA" }))
      : p.pe.name + ": aim at the Mouth to place it";
  if (s === "Ointments" && p.type === "LEW" && p.cxOil && A) {
    const o = A.items.find(x => x.id === p.pe.id),
      part = PE_HOLE_OF[p.zone] || p.part || "Main Body",
      was = ST.peApplied.find(x => x.key === p.pe.key && x.part === part);
    if (!o) return "";
    if (was) {
      if ((was.stk | 0 || 1) >= 5) return p.pe.name + ": already applied Five Times";
      if ((o.qty || 1) > 1) o.qty--;
      else A.items.splice(A.items.indexOf(o), 1);
      was.stk = (was.stk | 0 || 1) + 1;
      was.stkMax = 5;
      was.at = ST.cur.turn | 0;
      return p.pe.name + " ×" + was.stk;
    }
    const txt = pePlaceOn(A, ST, o, { type: "LEW", zone: p.zone, at: part }),
      w = ST.peApplied[ST.peApplied.length - 1];
    if (w && w.key === p.pe.key) w.stkMax = 5;
    return txt;
  }
  return "";
}
let CXP_MOVE = 0; // the AP the last priced change of Position saved with Movement's
REG(CXP_SOUL, {
  order: 20,
  orders: { "always.send": 5.09 },
  entryUI: (st, o, list) => (list === "chars" ? cxEditor(st, "phys") : ""),
  always: {
    send(st, P, t, info) {
      const D = info && info.sr && info.sr.cxp ? P.cdef : null;
      if (!D) return;
      const X = cxpScale(D, t, st),
        I = D.item,
        f = info.sep ? info.sep.factor : 1,
        s = P.pe
          ? (BYKEY[P.pe.key] || {}).s
          : P.peIn && t
            ? (BYKEY[(t.peApplied.find(q => q.id === P.peIn) || {}).key] || {}).s
            : "";
      P.cxRaw = info.rawRoll;
      P.cxDice = info.rawDice;
      P.cxF = f;
      // "+1 HP & ID" each; Damage: All Damage Doubled; Head: Double against the Head; Amplify on a Voice; Cautious: Halved
      const head = D.meth === "Head" && /^(Extra )?Head/.test(P.part || "") && !P.cloth && !P.item;
      const own = (D.main.dmg | 0) * X.x * Math.max(1, info.acts | 0),
        x = (D.cat === "Damage" ? 2 : 1) * (head ? 2 : 1) * (D.meth === "Voice" && hasName(st, "Amplify") ? 2 : 1);
      const d = fl((((P.type === "ATT" ? P.dmg | 0 : 0) + own) * x) / (I.cautious ? 2 : 1));
      if (P.type === "ATT") P.dmg = d;
      else if (d) P.cxDmg = d;
      if (D.meth === "Voice") {
        P.sonic = 1;
        if (hasName(st, "Defense Shatter")) P.shatter = 1;
      }
      if (D.meth === "Tongue" || D.meth === "Tentacle") P.doubleSens = (P.doubleSens | 0) + 1;
      if (D.cat === "Sensitivity") P.cxSen100 = 1;
      if (I.vibrators && s === "Vibrators") P.cxVib = 5;
      if ((I.dildos && s === "Dildos") || (I.onaholes && s === "Onaholes")) P.cxStageX = 2;
      if (I.collars && s === "Collars") P.cxTwoEsc = 1;
      if (I.ointments && s === "Ointments") P.cxOil = 1;
      if (I.impact && s === "Impact" && P.type === "LEW") P.bareSkin = 1;
      if (I.lead && P.type === "ATT" && cxpShoots(st)) P.cxLead = 1;
      if (I.sure && P.type === "ATT") {
        const W = st.items.filter(
            o => o.eq && !o.dropped && itemIs(o, "weapon") && (!st.roll.weapon || st.roll.weapon === o.id || I.combo)
          ),
          L = physOptions("ATT").filter(z => W.some(o => itemName(o) === z.src)),
          z = L.find(q => q.n === st.roll.pstat) || L[0];
        if (z) {
          P.pstat = z.n;
          P.statusSure = 1;
        }
      }
    },
    // Leading Shot; Toss!'s own miss
    missed(st, p, k, T) {
      const D = cxOfP(p);
      if (!cxpIs(D) || !T) return;
      if (p.cxWith === "Toss!" && !p.cxTossed)
        return REGS["Toss!"].missed(st, null, Object.assign({}, p, { sr: "Toss!" }), k, T);
      if (!p.cxLead || p.cxRe) return;
      st.prompts.push({
        id: uid(),
        title: p.label + " failed",
        text: "Leading Shot: One Additional Roll.",
        btns: [
          {
            label: "Roll again",
            fn: "cxAgain",
            arg: { t: TAB_ID(T), p: JSON.parse(JSON.stringify(p)) },
            cls: "primary"
          },
          { label: "No", fn: "none" }
        ]
      });
      return "Leading Shot: an Additional Roll is offered";
    },
    // "it will always be done with a 100 Sided Dice"
    senDice(st, sd) {
      if (st.cur.cxSen100) return 100;
    },
    block(st) {
      if (st.cur.cxNoAct === st.cur.turn && st.cur.inBattle && (OFFR.includes(cxpRollAs()) || rollIsSpell()))
        return ["Survival", "No Active Actions this Turn"];
    },
    moveCost(st, c) {
      CXP_MOVE = 0;
      if (fxFlag(st, "cxWing")) return 0;
      const e = fxFlag(st, "cxMove");
      if (!e || !(c > 0)) return;
      CXP_MOVE = Math.min(c, e.flags.cxMove | 0);
      return c - CXP_MOVE;
    },
    moveStop(st) {
      if (st.cur.cxNoAct === st.cur.turn && st.cur.inBattle) return "Survival: no Active Actions this Turn.";
    },
    moved(st, voluntary) {
      if (!voluntary) return;
      const w = fxFlag(st, "cxWing"),
        e = fxFlag(st, "cxMove");
      if (w) removeEffect(st, w.id);
      else if (e && CXP_MOVE) {
        e.flags.cxMove -= CXP_MOVE;
        if (e.flags.cxMove <= 0) removeEffect(st, e.id);
      }
      CXP_MOVE = 0;
    },
    turnStart(st, notes) {
      delete st.cur.cxNoAct;
      const n = st.cur.cxMoveNext | 0;
      if (!n) return;
      delete st.cur.cxMoveNext;
      addEffect(st, {
        name: "Movement",
        src: CXP_SOUL,
        turns: 1,
        flags: { cxMove: n },
        note: "+" + n + " AP for Changing Positions"
      });
      notes.push("Movement: +" + n + " AP for Changing Positions this Turn");
    },
    battleEnd(st) {
      delete st.cur.cxMoveNext;
      delete st.cur.cxNoAct;
    }
  }
});
// the weapon attacked with is Ranged and has Ammo (Leading Shot)
const cxpShoots = st =>
  st.items.some(
    o =>
      o.eq &&
      !o.dropped &&
      itemIs(o, "weapon") &&
      /^Ranged/.test((tierOf(BYKEY[o.key], o, 2) || [""])[0]) &&
      (!st.roll.weapon || st.roll.weapon === o.id)
  );
// ---- the form's own part (custom.js cxEditor)
function cxpForm(st, x, D) {
  const fr = cxFriendly(D),
    num1 = (f, k, lab, sub, lo, hi) => cxNum("ui.cx." + f + "." + k, D[f][k], lab, sub, lo, hi),
    groups = [...new Set(CXP_ITEM.map(i => i[1]))];
  return `<div class="cxgrid">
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
      <label class="bxtile"><span class="bprtk">Method</span>${sel(
        "ui.cx.meth",
        Object.keys(CXP_METH).map(k => [k, k + " (" + CXP_METH[k][0] + ")"]),
        D.meth
      )}<span class="tiny muted">${esc(CXP_METH[D.meth][1])}</span></label>
      <label class="bxtile"><span class="bprtk">Category</span>${sel(
        "ui.cx.cat",
        Object.keys(CXP_CATS).map(k => [k, k + " (" + CXP_CATS[k][0] + ")"]),
        D.cat
      )}<span class="tiny muted">${esc(CXP_CATS[D.cat][1])}</span></label>
      <label class="bxtile"><span class="bprtk">Dance</span>${sel(
        "ui.cx.dance",
        [
          ["", "Not a Dance"],
          ["main", "Dance: Main Stats"],
          ["mods", "Dance: Roll Modifiers"]
        ],
        D.dance
      )}<span class="tiny muted">Doubled with Headphones or a Musical Instrument</span></label>
    </div>
    ${
      D.cat === "Item Mastery"
        ? cxFold(
            "Item Use",
            cxCount(D.item),
            groups
              .map(
                g =>
                  `<div class="cxig"><b class="small">${esc(g)}</b>${CXP_ITEM.filter(i => i[1] === g)
                    .map(i => chk("ui.cx.item." + i[0], D.item[i[0]], i[2] + " (" + i[4] + "): " + i[3]))
                    .join("")}</div>`
              )
              .join("")
          )
        : ""
    }
    ${cxFold("Main Stats", cxCount(D.main), CXP_MAIN.map(m => num1("main", m[0], m[1], m[3] + " · 1 Point", m[4] ? -100 : 0, 100)).join(""))}
    ${
      fr
        ? ""
        : cxFold(
            "Status Effects",
            cxCount(D.stat),
            Object.keys(CXP_STAT)
              .map(k =>
                num1(
                  "stat",
                  k,
                  k,
                  (D.cat === "Brutality" ? CXP_STAT[k] / 2 : CXP_STAT[k]) + " Points for each 20%",
                  0,
                  5
                )
              )
              .join("")
          )
    }
    ${cxFold("Roll Modifiers (" + cxTurns(D) + (cxTurns(D) > 1 ? " Turns)" : " Turn)"), cxCount(D.mods), CXP_MODS.map(m => num1("mods", m[0], m[1], (m[0] === "DNEG" ? "±5" : "±1") + " · 2 Points", -50, 50)).join(""))}`;
}
