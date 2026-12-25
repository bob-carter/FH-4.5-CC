// ======================= PROFANE & SANCTIFIED: what the picked effects do (ITEM-MODS-PROPOSAL.md, phase 1) =======================
// The two effects picked on a Profane or Sanctified item or clothing piece (reg/mods.js, lists in itemmods.js) work for its
// wearer while it is equipped (an item: itemActive; a piece of clothing: worn). An effect picked twice on one item, or on two
// items, counts twice; doublings combine like Roll Multipliers (×2 and ×2 = ×4, ×2 and ÷2 = ×1; user ruling 2026-10-29).
// The body parts an item is equipped to: a held item's limb(s); a clothing piece's parts by the rulebook's General Body Part
// table (Items, Power Armor Upgrade: Shoulders / Upper / Lower Arm → Arm, Chest / Stomach / Genitalia / Ass → Main Body,
// Hips / Upper / Lower Leg → Leg); any other equipped item: where ITEM_SPOT puts it (user ruling 2026-10-30), its own body part
// (o.slot, as worn medical items keep it, or o.wornOn, picked on the item) for the ones that can go on different parts, else the
// Main Body. Shoulders count as both Arms and Hips as both Legs for HP; a Curse's location must match the spot itself.
// Hooks: the records "Profane" and "Sanctified" below (always slots), plus calls in the shared code where no slot exists:
// fxOnHit and doSensRoll (HP damage), hitCloth (Clothing damage), corrGain (negative Corruption), manaGain and End Turn's
// Mana Recovery (Mana gained), the heals (HP recovered), itemAccept / Block (item damage), curseAct (Sealed Miasma),
// immuneTo (Status Effects prevented), the equip / drop paths (Stuck), forced drops (Indelible), and Neutral Actions' AP.
const GENERAL_PART = {
  "Shoulders": "Arm",
  "Upper Arm": "Arm",
  "Lower Arm": "Arm",
  "Chest": "Main Body",
  "Stomach": "Main Body",
  "Genitalia": "Main Body",
  "Ass": "Main Body",
  "Hips": "Leg",
  "Upper Leg": "Leg",
  "Lower Leg": "Leg"
};
// where an item that is neither held nor clothing is equipped (user ruling 2026-10-30); "pick": chosen on the item
const ITEM_SPOT = [
  ["Head", ["Mask", "Eyewear", "Earwear", "Hat", "Augmented Reality Visor", "O.R.A.L."]],
  ["Arms", ["Gloves", "Fake Nails", "Cufflink", "Wristwatch"]],
  ["Legs", ["Footwear", "Socks", "Roller Skates", "Jet Boots"]],
  ["Shoulders", ["Scarf", "Cape"]],
  ["Hips", ["Belt"]],
  [
    "Main Body",
    [
      "Tie",
      "Pasties",
      "Jetpack",
      "Gravity Drive",
      "Magnetic Rise",
      "Pressure Tank",
      "S.P.L.U.R.T",
      "C.O.N.D.O.M.S.",
      "Yoni Egg",
      "Challenge Badge"
    ]
  ],
  [
    "pick",
    [
      "Extra Storage",
      "Enchanted Jewelry",
      "Enchanted Piercings",
      "Clasp",
      "Suction Cups",
      "Medical Mending",
      "Adhesive Bandages",
      "Adhesive Surgical Tape",
      "Compression Wrap",
      "Rolled Gauze"
    ]
  ]
];
const SPOT_PARTS = {
  Head: ["Head"],
  Arms: ["Left Arm", "Right Arm"],
  Legs: ["Left Leg", "Right Leg"],
  Shoulders: ["Left Arm", "Right Arm"],
  Hips: ["Left Leg", "Right Leg"],
  "Main Body": ["Main Body"]
};
// the Curse locations (BC_LOCS) on each spot or body part
const SPOT_LOCS = {
  Head: ["Head"],
  Arm: ["Shoulders", "Upper Arm", "Lower Arm"],
  Leg: ["Hips", "Upper Leg", "Lower Leg"],
  "Main Body": ["Chest", "Breast", "Stomach", "Pussy", "Cock", "Balls", "Ass"],
  Shoulders: ["Shoulders"],
  Hips: ["Hips"]
};
const itemSpot = o => {
  const n = (BYKEY[o.key] || {}).n || "";
  const r = ITEM_SPOT.find(([, L]) => L.some(x => n === x || n.startsWith(x + " ")));
  return r ? r[0] : "";
};
const BLESSED_MODS = ["Profane", "Sanctified"];
// every pick on the character's equipped items and worn clothing: [{n, mod, m, o, isCloth, src}]
function blessedPicks(st) {
  if (!st) return [];
  const out = [];
  const add = (o, isCloth, label) =>
    (o.mods || []).forEach(m => {
      if (!m || m.supp || !BLESSED_MODS.includes(m.n)) return;
      [m.e1, m.e2].forEach(
        n => n && out.push({ n, mod: m.n, m, o, isCloth, src: label + " (" + m.n + ": " + n + ")" })
      );
    });
  (st.items || []).forEach(o => itemActive(o) && add(o, false, itemName(o)));
  if (!st.simpleCloth) (st.clothes || []).forEach(c => c.eq !== false && add(c, true, c.name));
  return out;
}
const blessedOn = (st, n) => blessedPicks(st).filter(p => p.n === n);
const blessedN = (st, n) => blessedOn(st, n).length;
// a doubling picked k times as a factor (multipliers add); a doubling against a halving: factorOf
const blessedF = (st, up, down) => {
  // every HP recovery passes through "Loved Existence": Chronic Wound (noHeal) rejects all of it
  if (up === "Loved Existence" && st && typeof fxFlag === "function" && fxFlag(st, "noHeal")) return 0;
  // Apparition: "HP cannot be Restored. Does Reset at the End of Battle." (the reset doesn't come through here)
  if (up === "Loved Existence" && st && typeof regRule === "function" && regRule(st, "noHPRestore")) return 0;
  // Ferrous Sulfate (Pills & Injectables): Double All HP Recovered
  const u =
      (up ? blessedN(st, up) : 0) +
      (up === "Loved Existence" && st && typeof fxFlag === "function"
        ? (fxFlag(st, "healX2") ? 1 : 0) + (st !== ST && fxFlag(ST, "healOutX2") ? 1 : 0) // Tria Prima: HP they Restore to others
        : 0),
    d = down ? blessedN(st, down) : 0;
  return u || d ? factorOf(2 * u, 2 * d) : 1;
};
const blessedTxt = (st, up, down) =>
  blessedOn(st, up)
    .concat(down ? blessedOn(st, down) : [])
    .map(p => p.mod + ": " + p.n)
    .filter((x, i, A) => A.indexOf(x) === i)
    .join(", ");
// the body parts the item is equipped to (only parts the character has)
function blessedParts(st, o, isCloth) {
  const have = computeFor(st).parts.map(x => x.n);
  let L;
  if (isCloth)
    L = Object.keys(o.parts || {}).flatMap(cp => {
      if (cp === "Head") return ["Head"];
      const side = /^R /.test(cp) ? "Right " : /^L /.test(cp) ? "Left " : "",
        g = GENERAL_PART[cp.replace(/^[RL] /, "")];
      if (!g) return [];
      return g === "Main Body" ? [g] : side ? [side + g] : ["Left " + g, "Right " + g];
    });
  else if (o.slot) L = slotParts(o.slot);
  else {
    const sp = itemSpot(o);
    L = sp === "pick" ? [o.wornOn || "Main Body"] : SPOT_PARTS[sp] || ["Main Body"];
  }
  return [...new Set(L)].filter(n => have.includes(n));
}
// the Curse location a Cursed pick starts at: the piece's first part, an Arm's Lower Arm, else the Stomach
function blessedLoc(o, isCloth) {
  if (isCloth && o) {
    const b = (Object.keys(o.parts || {})[0] || "").replace(/^[RL] /, "");
    if (BC_LOCS.some(l => l[0] === b)) return b;
  }
  return o && /Arm/.test(o.slot || "") ? "Lower Arm" : "Stomach";
}
const turnUses = (st, k) => {
  const u = st.cur[k];
  return u && u.turn === st.cur.turn ? u.n | 0 : 0;
};
const turnUse = (st, k) => (st.cur[k] = { turn: st.cur.turn, n: turnUses(st, k) + 1 });

// ---- AP: Offensive Rolls (Exhausting Offensive +1 / Exhilarating Offensive −1 once per turn), Reactionary Rolls (Tiring
// Defense +1), Neutral Actions (Strenuous Effort +1 / Worthwhile Effort −1 once per turn). Exhilarating and Worthwhile picked
// twice: −1 AP on two rolls (or actions) a turn (user ruling 2026-10-30).
let EXHIL_PENDING = null;
// the AP a Neutral Action costs (moves, abilities, equipping and picking up items): [AP, text]
function neutralAP(st, c) {
  const up = blessedN(st, "Strenuous Effort"),
    dn = Math.max(0, blessedN(st, "Worthwhile Effort") - turnUses(st, "worthUsed"));
  const caf = c > 0 && fxFlag(st, "apPlus") ? 1 : 0; // Caffeine's side effect: All Actions Cost an Extra +1 AP
  let w = (c + up + caf) * permaX(st), // Permafrost: doubled while Subsurface
    t = [up ? "Strenuous Effort +" + up : "", caf ? "Caffeine +1" : ""].filter(Boolean).join(", ");
  if (dn && w > 0) {
    w--;
    turnUse(st, "worthUsed");
    t += (t ? ", " : "") + "Worthwhile Effort −1";
  }
  return [w, t ? " (" + t + ")" : ""];
}

// ---- Status Effects: Profane places its picks on the wearer (not when immune), Sanctified prevents its picks. Every listed Status
// Effect is read as able to influence any body part (assumption waiting for a ruling). A Profane one can be lifted for three turns
// with a Resistance Roll of 50 or more (the "Challenging Roll"; assumption waiting for a ruling), once per turn, as many rolls as
// the Profane Status Effects they have. st.cur.profLift = {name: turn it returns}.
const blessedStatus = p => (p.n.match(/^(?:Inflicts|Prevents) (.+)$/) || [])[1] || "";
function blessedPrevents(st, n) {
  const p = blessedPicks(st).find(x => x.mod === "Sanctified" && blessedStatus(x) === n);
  return p ? p.src : "";
}
function profaneStatusSync(st) {
  const want = [
    ...new Set(
      blessedPicks(st)
        .filter(p => p.mod === "Profane" && /^Inflicts /.test(p.n))
        .map(blessedStatus)
    )
  ];
  const lift = st.cur.profLift || {};
  for (const k of Object.keys(lift)) if (lift[k] <= st.cur.turn) delete lift[k];
  if (!Object.keys(lift).length) delete st.cur.profLift;
  // placed ones no longer wanted (item off, lifted) come off; wanted ones go on
  st.status = st.status.filter(s => !s.profane || (want.includes(s.name) && !lift[s.name]));
  for (const n of want) {
    if (lift[n] || st.status.some(s => s.name === n) || immuneTo(st, n)) continue;
    st.status.push({ name: n, turns: null, profane: 1 });
  }
}

// the Challenging Roll: a Resistance Roll of 50 or more lifts that Status Effect for three turns; each Profane Status Effect can be
// tried once per turn (st.cur.profTry = {name: turn tried})
function profChallengeBtn(st, s, i) {
  const tried = (st.cur.profTry || {})[s.name] === st.cur.turn;
  return `<button class="sm alt" data-a="profChallenge" data-i="${i}" ${tried ? "disabled" : ""} title="Profane: a Challenging Roll (Resistance 50+) removes it for three turns; once per turn">Challenge</button>`;
}
function profChallenge(st, i) {
  const s = st.status[i];
  if (!s || !s.profane) return;
  const T = (st.cur.profTry = st.cur.profTry || {});
  if (T[s.name] === st.cur.turn) return;
  T[s.name] = st.cur.turn;
  if (rollCheck(st, "RES", 50, "Profane (" + s.name + ")")) {
    (st.cur.profLift = st.cur.profLift || {})[s.name] = st.cur.turn + 3;
    st.status.splice(i, 1);
  }
}

// ---- Profane: Cursed: one row in st.bc at Strength 100 while the item is equipped (bc row field profane = the item's id)
function profaneCurseSync(st) {
  const want = blessedOn(st, "Cursed").filter(p => p.m.curse && BYKEY[p.m.curse]);
  const ids = want.map(p => p.o.id);
  st.bc = (st.bc || []).filter(r => !r.profane || ids.includes(r.profane));
  for (const p of want) {
    const r = st.bc.find(x => x.profane === p.o.id),
      loc = p.m.curseLoc || blessedLoc(p.o, p.isCloth);
    if (r && r.key === p.m.curse) {
      r.loc = loc;
      continue;
    }
    if (r) st.bc.splice(st.bc.indexOf(r), 1);
    const e = BYKEY[p.m.curse];
    st.bc.push({
      id: uid(),
      key: e.key,
      str: 100,
      temp: 100,
      loc,
      tier: 0,
      c: {},
      k: {},
      v: e.v ? e.v[1] : 0,
      profane: p.o.id
    });
  }
}

// ---- Sanctified: Sealed Miasma: a Curse placed on a body part a Sealed Miasma item is equipped to can't activate
// the Curse locations an item covers: a clothing piece's own parts (Genitalia: Pussy / Cock / Balls; Chest: Chest / Breast), a
// Shoulders / Hips item just that spot, anything else every location on its body parts
function blessedLocs(st, o, isCloth) {
  if (isCloth)
    return Object.keys(o.parts || {}).flatMap(cp => {
      const b = cp.replace(/^[RL] /, "");
      return b === "Genitalia" ? ["Pussy", "Cock", "Balls"] : b === "Chest" ? ["Chest", "Breast"] : [b];
    });
  const sp = !o.slot && itemSpot(o);
  if (sp === "Shoulders" || sp === "Hips") return SPOT_LOCS[sp];
  return blessedParts(st, o, false).flatMap(b => SPOT_LOCS[b.replace(/^(Left|Right) /, "")] || []);
}
function sealedMiasma(st, row) {
  if (!row || !row.loc) return "";
  for (const p of blessedOn(st, "Sealed Miasma")) if (blessedLocs(st, p.o, p.isCloth).includes(row.loc)) return p.src;
  return "";
}

// ---- Profane: Stuck (the wearer can't unequip it) / Sanctified: Indelible (nobody else can make them lose it)
const blessedHas = (o, n) =>
  (o.mods || []).some(m => m && !m.supp && BLESSED_MODS.includes(m.n) && [m.e1, m.e2].includes(n)); // m.supp: Negated (itemModSync)
// Cleanse (all false: One Equipped Profane Item, 1 Turn) / Purify (all: All of them, 3 Turns): their Effects are Negated (itemModSync
// reads flags.profNeg)
function profNegate(t, all) {
  const L = (t.items || [])
    .filter(o => itemActive(o))
    .concat(t.simpleCloth ? [] : (t.clothes || []).filter(c => c.eq !== false))
    .filter(o => (o.mods || []).some(m => m && m.n === "Profane"));
  const done = new Set(fxList(t).flatMap(e => (e.flags && Array.isArray(e.flags.profNeg) ? e.flags.profNeg : [])));
  const pick = all ? L : L.filter(o => !done.has(o.id)).slice(0, 1);
  if (!pick.length) return "";
  const nm = o => (t.items.includes(o) ? itemName(o) : o.name);
  addEffect(t, {
    name: all ? "Profane Items Negated (Purify)" : "Profane Item Negated (Cleanse): " + nm(pick[0]),
    src: all ? "Purify" : "Cleanse",
    turns: all ? 3 : 1,
    flags: { profNeg: all ? "all" : pick.map(o => o.id) },
    note:
      (all ? "Every Equipped Profane Item's Effects are Negated" : nm(pick[0]) + "'s Profane Effects are Negated") +
      " (" +
      (all ? 3 : 1) +
      " Turn" +
      (all ? "s" : "") +
      ")"
  });
  return (
    ", " +
    (all ? "every Equipped Profane Item" : nm(pick[0]) + " (Profane)") +
    " Negated for " +
    (all ? "3 Turns" : "1 Turn")
  );
}
const stuckOn = o => !!o && blessedHas(o, "Stuck") && (o.eq || o.eq === undefined);

// ---- damage between the item and its body part: Mutual Destruction (damage to the item also hits the part, unreduced) and Noble
// Sacrifice (Direct and Sexual Damage to the part goes to the item instead; several such items on the part share it in turn)
function mutualDestruction(st, o, d) {
  if (!d || !blessedHas(o, "Mutual Destruction")) return "";
  const parts = blessedParts(st, o, false);
  const part = parts[0] || "Main Body";
  const c = computeFor(st);
  st.hp[part] = Math.max(0, c.hpOf(part) - d);
  return "Mutual Destruction: " + part + " −" + d + " HP";
}
function nobleSacrifice(st, part, d) {
  if (!d) return [d, ""];
  const L = blessedOn(st, "Noble Sacrifice").filter(p => !p.isCloth && blessedParts(st, p.o, false).includes(part));
  if (!L.length) return [d, ""];
  const t = [];
  for (const p of L) {
    if (!d) break;
    const e = BYKEY[p.o.key],
      ip = e && itemProps(e, p.o);
    if (!ip || ip.od == null) continue;
    const od = p.o.od ?? ip.od;
    const take = Math.min(d, od);
    p.o.od = od - take;
    d -= take;
    t.push(itemName(p.o) + " −" + take + " OD");
    if (p.o.od <= 0 && !p.o.broken) {
      p.o.broken = 1;
      itemEvent(st, p.o, "destroyed");
      if (p.o.eq) {
        p.o.eq = false;
        itemEvent(st, p.o, "unequip");
      }
      t.push(itemName(p.o) + " destroyed");
    }
  }
  return [d, t.length ? "Noble Sacrifice: " + t.join(", ") : ""];
}

const blessedRec = {
  order: 30,
  always: {
    // every commit: Profane's Status Effects and Curse on the wearer follow the equipped items
    sync(st) {
      if (this.name !== "Profane") return;
      profaneStatusSync(st);
      profaneCurseSync(st);
    },
    // Cracked Basin: Mana spent ×2 (the Mana cost of a Spell, Barrier or ability)
    manaCost(st, v) {
      if (this.name !== "Profane") return v;
      const f = blessedF(st, "Cracked Basin");
      return f !== 1 ? fl(v * f) : v;
    },
    // Corrupting Influence: positive Corruption gained ×2 (negative: corrGain)
    corrGainX(st, x) {
      if (this.name !== "Profane") return x;
      return x * blessedF(st, "Corrupting Influence");
    },
    apCost(st, w, spell) {
      const key = st.roll && st.roll.type,
        off = OFFR.includes(key) || !!spell;
      if (!off) return w;
      if (this.name === "Profane") return w + blessedN(st, "Exhausting Offensive");
      const left = blessedN(st, "Exhilarating Offensive") - turnUses(st, "exhilUsed");
      EXHIL_PENDING = null;
      if (left > 0 && w > 0) {
        EXHIL_PENDING = st;
        return w - 1;
      }
      return w;
    },
    afterRoll(st) {
      const key = st.roll && st.roll.type;
      if (this.name === "Sanctified") {
        if (EXHIL_PENDING === st && OFFR.includes(key)) turnUse(st, "exhilUsed");
        EXHIL_PENDING = null;
        return;
      }
      // Tiring Defense: +1 AP to every Reactionary Roll (Evasion, Escape, Struggle, Resistance, Barrier)
      const n = blessedN(st, "Tiring Defense");
      if (n && (REACTR.includes(key) || key === "BAR") && auto("actAP") && !VIGIL_REROLL) {
        st.cur.ap = Math.max(0, st.cur.ap - n);
        log("Tiring Defense", "+" + n + " AP for the Reactionary Roll (AP " + st.cur.ap + ")");
      }
    },
    // Leech (20% of the body part's Max HP; user ruling 2026-10-30) and Mana Sink (20% of their MM) each turn; neither stacks.
    // Mana lost counts Cracked Basin.
    turnStart(st, notes) {
      if (this.name !== "Profane") return;
      const c = computeFor(st);
      const lp = blessedOn(st, "Leech")[0];
      if (lp) {
        const part = blessedParts(st, lp.o, lp.isCloth)[0] || "Main Body",
          n = fl(c.maxOf(part) * 0.2);
        st.hp[part] = Math.max(0, c.hpOf(part) - n);
        notes.push("Leech (" + lp.src + "): " + part + " −" + n + " HP");
      }
      const mp = blessedOn(st, "Mana Sink")[0];
      if (mp) {
        const n = fl(fl((c.stats.MM | 0) * 0.2) * blessedF(st, "Cracked Basin")),
          b = st.cur.mm | 0;
        st.cur.mm = Math.max(0, b - n);
        notes.push("Mana Sink (" + mp.src + "): Mana " + b + "→" + st.cur.mm);
      }
    },
    // Noble Sacrifice: Direct Damage to the body part goes to the item
    damaged(st, r, p, part) {
      if (this.name !== "Sanctified" || !r || !(r.d > 0)) return r;
      const [d, t] = nobleSacrifice(st, part, r.d);
      if (!t) return r;
      return { d, txt: r.txt + t + " · " };
    }
  }
};
REG("Profane", Object.assign({}, blessedRec));
REG("Sanctified", Object.assign({}, blessedRec));

// ---- Vigilant Defense: one Reactionary Roll a turn can be rolled again (the roll panel's button; no AP the second time)
let VIGIL_REROLL = false;
function vigilLeft(st) {
  return blessedN(st, "Vigilant Defense") - turnUses(st, "vigilUsed");
}
function vigilButton() {
  const R = ST.roll,
    key = R && R.type;
  if (!(REACTR.includes(key) || key === "BAR") || !R.lastC || vigilLeft(ST) <= 0) return "";
  return `<button class="sm" data-a="vigilReroll" title="Sanctified: Vigilant Defense: roll this Reactionary Roll again (once per turn)">Reroll (Vigilant Defense)</button>`;
}
function vigilReroll() {
  if (vigilLeft(ST) <= 0) return;
  turnUse(ST, "vigilUsed");
  VIGIL_REROLL = true;
  try {
    log("Vigilant Defense", "Rerolling the " + (RNAME[ST.roll.type] || ST.roll.type) + " Roll");
    doCombatRoll();
  } finally {
    VIGIL_REROLL = false;
  }
}
