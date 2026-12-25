// ======================= TECH AND MANA BATTERIES (v0.5.10.0) =======================
// Tech that runs on a Mana Battery apart from the character's Mana: Transformative Mech Suit's Full Mech Mode (its Internal
// Battery: o.bat on the Characteristic's row, its size o.batW) and Power Armor (an Armor Piece with the Power Armor Upgrade and a
// Mana Battery: its Mana in c.gemMM, full when unset, up to the battery's size). Every roll made with the Tech running costs battery Mana (Full Mech 10, and 10 per change of Position;
// Power Armor 5); at 0 the Tech shuts down (Full Mech drops to Compact Mode; Power Armor deactivates until recharged).
// Shared by both: the cost multiplier (techX: the batteryX flags of Nitro Charge ×2, Energy Conserver ½, a Power Armor virus ×4,
// Resource Mismanagement ×2), C.O.C.B.L.O.C (st.coc: "" Manual, "assist", "auto"), the Elemental power source (two Kinesis
// groups' Mana costs halved) and recharging on a Short or Long Rest.
const MECH_BAT = [
  ["Feathery", 0, 500],
  ["Light", 1, 1000],
  ["Medium", 2, 2000],
  ["Heavy", 4, 3000],
  ["Cumbersome", 8, 4000],
  ["Leaden", 16, 5000]
];
const TECH_SRC = {
  Fulgur: ["Magnokinesis", "Telepathy"],
  Incendium: ["Erokinesis", "Transmutation"],
  Glacialis: ["Mana Barrier", "Chronokinesis"],
  Terra: ["Gyrokinesis", "Polymorphism"],
  Ventus: ["Motokinesis", "Tychokinesis"],
  Nympha: ["Vitakinesis", "Hemokinesis"],
  Sacratus: ["Spatiokinesis", "Lactokinesis"],
  Malignus: ["Umbrakinesis", "Hallucikinesis"]
};
const COC_MODES = [
  ["", "Manual"],
  ["assist", "Assisted (+100 Mana: a failed Barrier Roll still protects)"],
  ["auto", "Automatic (Evasion disabled; blocks every Offensive Roll for its total + 25 Mana)"]
];
const mechRec = st => st && soulRec(st, "Transformative Mech Suit"); // their own, or an Item's Gift ("Toggled On to either Compact or Full Mech Mode")
const mechFull = st => {
  const o = mechRec(st);
  return !!o && (o.tier | 0) === 1;
};
// the battery's size by weight, plus 50 for each Level Up whose MM bonus went into it ("Mech Battery +50"; ×2 with Extra Extraordinary)
const mechLvBat = st => {
  if (!st || !st.lvl) return 0;
  let n = 0;
  for (let L = 2; L <= (st.lvl.level | 0); L++) if ((st.lvl.ups || {})[L] === "MECHBAT") n++;
  // Idealized Form: the Level Ups before the reset to Level 1 still count while the Mech Suit is kept
  const I = st.lvl.ideal;
  if (I && charLv(st, "Transformative Mech Suit") !== (st.lvl.level | 0 || 1))
    Object.values(I.ups || {}).forEach(u => u === "MECHBAT" && n++);
  return n * 50 * (regRule(st, "extraX") ? 2 : 1);
};
const mechCap = (o, st) => (MECH_BAT[o.batW | 0] || MECH_BAT[0])[2] + mechLvBat(st);
// Full Mech's power: the Internal Battery, or a Gemstone Host's Special Gemstone (o.pwr "gem", switched for 1 AP); every battery
// cost, Mana payment and shutdown reads and writes the one in use
const mechGem = st => {
  const o = mechRec(st);
  if (o && o.pwr === "bb") return tcBBGem(st); // a Battery Bitch's Mana (reg/toolconv.js)
  if (!o || o.pwr !== "gem" || typeof gemState !== "function") return null;
  const g = gemState(st);
  return g && g.o.on !== false && g.A.od > 0 ? g : null;
};
const mechBat = st => {
  const g = mechGem(st);
  return g ? Math.max(0, g.A.mm | 0) : Math.max(0, (mechRec(st) || {}).bat | 0);
};
function mechBatSet(st, v) {
  v = Math.max(0, v | 0);
  const g = mechGem(st);
  if (g) g.A.mm = v;
  else mechRec(st).bat = v;
}
const mechPwrName = st =>
  mechGem(st)
    ? mechGem(st).bb
      ? tabName(mechGem(st).bb) + "'s Mana (Battery Bitch)"
      : "the Special Gemstone"
    : "the Internal Battery";
const mechCapNow = st => {
  const g = mechGem(st);
  return g ? g.S.mm | 0 : mechCap(mechRec(st), st);
};
// Power Source (an Elemental picked) in Full Mech: Mundane, One Spell Pony, Chosen Discipline and Dedicated Warrior characters can use
// Spells, Barriers, Curse removal and Mana Traits (their Mana comes from the battery)
const mechPowered = st => mechFull(st) && !!mechRec(st).src;
const paOf = o => (o.mods || []).find(m => m && m.n === "Power Armor Upgrade");
const paPieces = st => (st.simpleCloth ? [] : st.clothes || []).filter(c => c.eq !== false && paOf(c));
// a piece at 0 CD on every part it covers is Destroyed: its battery holds 0 Mana and can't be used until it is fixed
const paDead = c => {
  const P = Object.keys(c.parts || {});
  return P.length > 0 && P.every(p => effCd(c, p) <= 0);
};
const paBatAll = st => paPieces(st).filter(c => paOf(c).battery);
const paBatteries = st => paBatAll(st).filter(c => !paDead(c));
const paBatRow = c => BATTERIES.find(b => b[0] === paOf(c).battery) || [0, 0, 0, 0];
const paCap = c => paBatRow(c)[2];
const paMM = c => (paDead(c) ? 0 : c.gemMM == null ? paCap(c) : Math.max(0, c.gemMM | 0));
// Gemstone Host as the power source (st.cur.paPwr "gem", switched for 1 AP): the armor's Mana is the Special Gemstone's. It is an
// alternative to a Mana Battery: Power Armor with no battery piece runs on the Gemstone without picking it
const paGem = st => {
  if (st.cur && st.cur.paPwr === "bb") return tcBBGem(st); // a Battery Bitch's Mana (reg/toolconv.js)
  if (!st.cur || typeof gemState !== "function") return null;
  if (st.cur.paPwr !== "gem" && !(paPieces(st).length && !paBatAll(st).length)) return null;
  const g = gemState(st);
  return g && g.o.on !== false && g.A.od > 0 ? g : null;
};
// the pool: the batteries, then the integrated Gemstone items (paGemItems, below); each [Mana, limit (read when filling), set]
const paPool = st =>
  paBatteries(st)
    .map(c => [paMM(c), () => paCap(c), v => (c.gemMM = v)])
    .concat(paGemItems(st).map(o => [Math.max(0, o.gemMM | 0), () => gemCap(st, o), v => (o.gemMM = v)]));
const paPowMM = st => {
  const g = paGem(st);
  return g ? Math.max(0, g.A.mm | 0) : paPool(st).reduce((a, x) => a + x[0], 0);
};
const paPowCap = st => {
  const g = paGem(st);
  return g ? g.S.mm | 0 : paPool(st).reduce((a, x) => a + x[1](), 0);
};
// set the pool's Mana: the Special Gemstone's, or shared over the pool in its order (spent first to last, filled first to last)
function paSet(st, v) {
  v = Math.max(0, v | 0);
  const g = paGem(st);
  if (g) {
    g.A.mm = Math.min(g.S.mm | 0, v);
    return;
  }
  let d = v - paPowMM(st);
  for (const [mm, cap, set] of paPool(st)) {
    if (!d) break;
    const x = d > 0 ? Math.max(0, Math.min(d, cap() - mm)) : -Math.min(-d, mm);
    set(mm + x);
    d -= x;
  }
}
// Power Armor runs while a battery piece (or the Special Gemstone) powers it and its power holds Mana. An equipped Artifact of
// Power keeps it running whatever its Mana, with or without a battery (user's ruling 2026-11-15), until the Artifact is lost. Deactivated, every benefit of the upgrade stops and each equipped piece gives −10 Attack / Evasion / Escape
// something to run on: a battery piece equipped, or the Special Gemstone
const paPowered = st => paBatAll(st).length > 0 || !!paGem(st);
// Tech Savvy (the group rule): a Tech Savvy Trait is only properly used with one of these (and Tool Conversion's War Trophy,
// Perverse Palladium and Battery Bitch: tcTechForm)
const TECH_SAVVY_TECH = [
  "Cybernetics",
  "Metallic Frame",
  "Refined Automatonic Pacification Equipment (R.A.P.E)",
  "Transformative Mech Suit",
  "Power Armor",
  "Cellphone",
  "Augmented Reality Visor",
  "Fulgur: Pure",
  "Fulgur: Corrupted",
  "Polarity Charge"
];
const TECH_SAVVY_MSG =
  "Needs a Tech to use: Cybernetics, Metallic Frame, R.A.P.E, Transformative Mech Suit, Power Armor, Tool Conversion, Cellphone, Augmented Reality Visor, Fulgur or Polarity Charge";
const techSavvyTech = st =>
  TECH_SAVVY_TECH.filter(n =>
    n === "Power Armor" ? paPieces(st).length > 0 : hasName(st, n) || hasItem(st, n)
  ).concat(tcTechForm(st) ? ["Tool Conversion: " + tcTechForm(st)] : []);
const paOn = st =>
  paPieces(st).length > 0 &&
  !fxFlag(st, "techOff") && // Power Off / BSOD
  !fxFlag(st, "paOff") && // EMP Ray: deactivated for 1 Turn
  !(typeof artifactLost === "function" && artifactLost(st)) &&
  ((typeof artifactHeld === "function" && artifactHeld(st)) || (paPowered(st) && paPowMM(st) > 0));
const techOn = st => mechFull(st) || paOn(st);
// Mundane, One Spell Pony, Chosen Discipline and Dedicated Warrior: Spells, Barriers, Curse removal and Mana Traits while the Tech runs
// (Full Mech with a Power Source; Power Armor needs none)
const techPowered = st => mechPowered(st) || paOn(st);
const techX = st => fxList(st).reduce((a, t) => a * ((t.flags && t.flags.batteryX) || 1), 1);
const techMM = st => (mechFull(st) ? mechBat(st) : paPowMM(st));
// spend battery Mana (× techX); returns false (and spends nothing) when there isn't enough
function techSpend(st, n, why) {
  n = Math.ceil(n * techX(st));
  if (n <= 0) return true;
  if (techMM(st) < n) return false;
  if (mechFull(st)) {
    mechBatSet(st, mechBat(st) - n);
    return true;
  }
  paSet(st, paPowMM(st) - n);
  return true;
}
// a battery at 0: Full Mech drops to Compact Mode, Power Armor deactivates
function techShutdown(st, notes) {
  if (artifactHeld(st)) return; // Artifact of Power: 0 Mana doesn't shut them down
  if (mechFull(st) && !(mechBat(st) > 0)) {
    const w = mechPwrName(st);
    mechRec(st).tier = 0;
    mechSync(st, mechRec(st));
    notes.push("Full Mech Mode shut down: " + w + " is empty");
  }
  if (paPieces(st).length && !st.cur.paOff && !paOn(st)) {
    st.cur.paOff = 1;
    notes.push("Power Armor deactivated: no Mana in " + (paGem(st) ? "the Special Gemstone" : "its batteries"));
  }
}
// a roll or a move with Tech running
function techCharge(st, what) {
  if (!techOn(st) || artifactHeld(st) || (what === "roll" && genFree(st))) return ""; // Artifact of Power: rolls cost no battery Mana
  const n = mechFull(st) ? (masteryOn(st, "Transformative Mech Suit") ? 5 : 10) : 5, // Mastery: 5 a roll or move in Full Mech
    N = [];
  const ok = techSpend(st, n, what);
  if (!ok) {
    if (mechFull(st)) mechBatSet(st, 0);
    else paSet(st, 0);
  }
  techShutdown(st, N);
  return (
    " · " +
    (ok
      ? (mechFull(st) ? "Full Mech" : "Power Armor") + " −" + Math.ceil(n * techX(st)) + " battery Mana (" + what + ")"
      : "battery empty") +
    (N.length ? " · " + N.join(" · ") : "")
  );
}
// the Elemental power source: [element] for Full Mech (its row) or Power Armor (the battery's modification; its benefit only when
// casting from the battery: Draw set to the Power Armor)
const techSrc = st =>
  mechFull(st)
    ? mechRec(st).src || ""
    : paOn(st) && st.cur.draw === "pa"
      ? (
          paBatteries(st)
            .map(paOf)
            .find(m => m.source) || {}
        ).source || ""
      : "";

// C.O.C.B.L.O.C's mode while it works: Full Mech, or Power Armor running for a character with Mana Barrier
const cocMode = st => (mechFull(st) ? st.coc || "" : paOn(st) && hasName(st, "Mana Barrier") ? st.coc || "" : "");

// ---- Power Armor's Integrated Traits (user rulings 2026-11-01): m.traits holds the keys of Traits picked for that piece (each Trait
// on one piece only; Enhanced Armory and Malice Infused Traits count), sorted by the Trait's book: a Magic Trait +5 battery Mana
// Recovery (× the equipped batteries; into the Special Gemstone without it), a Physical Trait +4 BPD, a Curse Trait +2 Curse. The old
// counters (intP / intM / intC) still count. A piece at 0 CD disables its Traits and their bonuses; deactivated, only the bonuses stop
const PA_CAT = e =>
  !e ? "" : e.b === "Magic" ? "M" : e.b === "Physical" ? "P" : e.b === "BCTrait" && e.g === "Curse Traits" ? "C" : "";
const paTraits = c => ((paOf(c) || {}).traits || []).filter(k => PA_CAT(BYKEY[k]));
const paIntN = (c, cat) => (paOf(c)["int" + cat] | 0) + paTraits(c).filter(k => PA_CAT(BYKEY[k]) === cat).length;
const paLive = st => paPieces(st).filter(c => !paDead(c));
const paInt = (st, cat) => (paOn(st) ? paLive(st).reduce((a, c) => a + paIntN(c, cat), 0) : 0);
// the Traits that are off: integrated into a piece at 0 CD
const paDisKeys = st => new Set(paPieces(st).filter(clothSpent).flatMap(paTraits)); /* Well-Worn's stay Active */
// Grounded (an effect with flags.ground: Gravity Well, Overwhelming Force, Weightless): Wondrous Wings, Artificial Lift, Levitation,
// Flight, Jump! and Vacuum Jump! are Disabled; offKeys: every Disabled entry key (engine.js hasName,
// ownedEntries)
const GROUND_OFF = ["Wondrous Wings", "Artificial Lift", "Levitation", "Flight", "Jump!", "Vacuum Jump!"];
const groundedFx = st => !!(st && st.temps && st.temps.some(e => e.flags && e.flags.ground));
const offKeys = st => {
  const s = paDisKeys(st);
  if (groundedFx(st)) E.filter(e => GROUND_OFF.includes(e.n)).forEach(e => s.add(e.key));
  // an effect's flags.offNames: those entries Disabled while it lasts (Time Shift Backwards: Undead, Cybernetics)
  (st.temps || []).forEach(x => {
    const n = x.flags && x.flags.offNames;
    if (n) E.filter(e => n.includes(e.n)).forEach(e => s.add(e.key));
    if (x.flags && x.flags.innocent) E.filter(innocentOff).forEach(e => s.add(e.key)); // Innocence (reg/magic-f-i.js)
  });
  // a Frequency / Scent Dial set to off (reg/cymods.js)
  const D = (st.cur || {}).dialOff;
  if ((st.cur || {}).noNoise) E.filter(e => e.n === "Animal Ears").forEach(e => s.add(e.key)); // Noise Pollution (reg/terrain.js)
  if (D) E.filter(e => D.includes(e.n)).forEach(e => s.add(e.key));
  return s;
};
const paIntKeys = st => new Set(paLive(st).flatMap(paTraits));
// battery Mana Recovery each turn: into the Special Gemstone (no multiplier) or shared over the batteries (× their number)
const paMR = st => {
  const n = paInt(st, "M") * 5;
  return paGem(st) ? n : n * paBatteries(st).length;
};
// the battery's Damage Negation bonus on its own piece while the armor runs
const paDN = (st, c) => (c && paOn(st) && paOf(c) && paOf(c).battery && !paDead(c) ? paBatRow(c)[3] | 0 : 0);
// Incendium: Pure, Mana Drip, Magic Devour and Life Devour integrated, and Elemental Absorption: their Mana goes into the armor
const PA_FEED = ["Incendium: Pure", "Mana Drip", "Magic Devour", "Life Devour"];
const paFeeds = (st, from) =>
  !!from &&
  !mechFull(st) &&
  paOn(st) &&
  (from === "Elemental Absorption" ||
    (PA_FEED.includes(from) && [...paIntKeys(st)].some(k => (BYKEY[k] || {}).n === from)));
// ---- Integrated items (user rulings 2026-11-01): a Weapon, Shield, High Tech or Something item assigned to a piece (o.paIn = its id)
// can't be Dropped or Taken; instead of Equipping it is Toggled On / Off (o.eq; 1 AP in battle; one On per piece). It works while the
// armor runs, the piece has CD and the item OD (o.paStop marks one that can't now; itemActive reads it). Enhanced / Malice Infused
// Traits work On or Off; a Tsukumogami Soul has its own 1 AP switch (m.paSoulOff). A top-20% roll that damages the piece deals the same
// damage to the On item's OD. A Gemstone item's Mana joins the battery pool. Held items (Weapons, Shields, "Held") go on Arm pieces;
// the rest on any piece
const PA_ITEM_S = ["Weapons", "Shields", "High Tech", "Something"];
const paItemOK = e => !!e && PA_ITEM_S.includes(e.s);
const paHeld = e => !!e && (e.s === "Weapons" || e.s === "Shields" || /\bHeld\b/.test(e.meta || ""));
const paFits = (e, c) => !paHeld(e) || Object.keys(c.parts || {}).some(p => /Arm/.test(p));
const paHost = (st, o) => (o && o.paIn ? paPieces(st).find(c => c.id === o.paIn) || null : null);
const paItems = (st, c) => (st.items || []).filter(o => o.paIn && (!c || o.paIn === c.id));
// the integrated Gemstone items whose Mana is in the pool: toggled On, on a working piece
const paGemItems = st => paItems(st).filter(o => o.eq && o.gemMM != null && paHost(st, o) && !paDead(paHost(st, o)));
// sync: what each integrated item can do now, and the rules it keeps (never dropped, one On per piece)
function paItemSync(st) {
  const on = paOn(st);
  for (const o of paItems(st)) {
    if (!(st.clothes || []).some(c => c.id === o.paIn && paOf(c))) {
      delete o.paIn;
      delete o.paStop;
      continue;
    }
    if (o.dropped) delete o.dropped;
    const c = paHost(st, o),
      stop = !c || paDead(c) || !on || (o.od != null && o.od <= 0);
    if (stop) o.paStop = 1;
    else delete o.paStop;
  }
  paPieces(st).forEach(c => {
    const L = paItems(st, c).filter(o => o.eq);
    L.slice(1).forEach(o => (o.eq = false));
  });
}

// a battery piece Destroyed: its Mana drops to 0, and every other battery piece takes True Damage (that battery's DN bonus × the
// batteries equipped, the destroyed one counted) to its CD on each part it covers. c.paDown marks one already counted (cleared once fixed)
function paBacklash(st, notes) {
  for (let guard = 0; guard < 8; guard++) {
    const all = paBatAll(st),
      c = all.find(x => paDead(x) && !x.paDown);
    paPieces(st).forEach(x => {
      if (x.paDown && !paDead(x)) delete x.paDown;
    });
    if (!c) return;
    c.paDown = 1;
    c.gemMM = 0;
    const d = (paBatRow(c)[3] | 0) * all.length;
    const hit = all.filter(x => x !== c && !paDead(x));
    hit.forEach(x => Object.keys(x.parts).forEach(p => (x.parts[p].cd = Math.max(0, effCd(x, p) - d))));
    notes.push(
      c.name +
        " destroyed: its battery is at 0 Mana until fixed" +
        (hit.length ? "; power backlash: " + d + " True Damage to " + hit.map(x => x.name).join(", ") : "")
    );
  }
}

// ---- Mech Mode as a second transformation track (forms.js keeps Henshin's states; this one keeps Compact / Full Mech)
// Henshin's model: clothing and items carry over between the Modes unless ticked "only in this Mode" (x.mechOnly, its own flag so
// a Henshin tick doesn't swap here); a ticked piece stays with the Mode it was ticked in (Integrated items: tick them in Full Mech).
// Height Characteristics are always per Mode (the first visit copies the other Mode's). Entering Full Mech doubles current HP (Max
// HP ×2 is in the Mode's data); leaving halves it (rounded up); the small Heights are switched off while in Full Mech.
const MECH_SMALL = ["Mini", "Shorty", "Petite", "Side Step", "Lost In The Crowd", "Ankle Biter"];
const MECH_F = ["chars", "clothes", "items"],
  mechOwn = (f, x) => (f === "chars" ? (BYKEY[x.key] || {}).g === "Height" : !!x.mechOnly);
function mechSwap(st, o, to) {
  const S = o.snap || {},
    out = {};
  MECH_F.forEach(f => {
    out[f] = (st[f] || []).filter(x => mechOwn(f, x));
    st[f] = (st[f] || []).filter(x => !mechOwn(f, x));
  });
  // the other Mode's own pieces; the first time in a Mode, a copy of this one's Height (so each Mode has its own)
  MECH_F.forEach(f => {
    st[f] = st[f].concat(
      S[to]
        ? S[to][f] || []
        : f === "chars"
          ? JSON.parse(JSON.stringify(out[f])).map(x => Object.assign(x, { id: uid() }))
          : []
    );
  });
  o.snap = Object.assign({}, S, { [1 - to]: out });
  delete o.snap[to];
  o.mechV2 = 1;
  st.chars.forEach(x => {
    const e = BYKEY[x.key];
    if (e && MECH_SMALL.includes(e.n)) {
      if (to === 1 && x.on !== false) {
        x.on = false;
        x.mechOff = 1;
      } else if (to === 0 && x.mechOff) {
        x.on = true;
        delete x.mechOff;
      }
    }
  });
  // current HP doubles entering Full Mech and halves (rounded up) leaving it; a part at full stays full
  Object.keys(st.hp || {}).forEach(p => {
    const v = st.hp[p];
    if (typeof v === "number") st.hp[p] = to === 1 ? v * 2 : Math.ceil(v / 2);
  });
}
// saves from v0.5.10.0: each Mode's clothing was kept whole, and Integrated items (mechInt) were stored apart in Compact
function mechMigrate(st, o) {
  if (o.mechStore) {
    (o.snap = o.snap || {})[1] = o.snap[1] || {};
    o.snap[1].items = (o.snap[1].items || []).concat(o.mechStore.map(x => Object.assign(x, { mechOnly: true })));
    delete o.mechStore;
  }
  st.items.forEach(x => {
    if (x.mechInt) {
      x.mechOnly = true;
      delete x.mechInt;
    }
  });
  if (!o.mechV2 && o.snap && Object.keys(o.snap).length) {
    Object.values(o.snap).forEach(s => (s.clothes || []).forEach(c => (c.mechOnly = true)));
    st.clothes.forEach(c => (c.mechOnly = true));
    o.mechV2 = 1;
  }
}
// the Mode on the row changed (the switch ability, the tier picker, or a shutdown): swap once
function mechSync(st, o) {
  if (o.mechStore || (o.snap && !o.mechV2) || st.items.some(x => x.mechInt)) mechMigrate(st, o);
  const t = o.tier | 0;
  if (o.mode == null) {
    o.mode = t;
    return;
  }
  if (o.mode === t) return;
  o.mode = t;
  mechSwap(st, o, t);
}

// characters who can't spend Mana: Dedicated Warrior (Spells, Barriers, repairs, Curse removal, Mana Traits), and Mundane in Full
// Mech (its battery holds Mana); both may while the Tech runs with its Power Source (Full Mech with one picked, or Power Armor)
const manaBarred = st =>
  !!st &&
  !techPowered(st) &&
  (regRule(st, "dwUpgrades") || (mechFull(st) && computeFor(st).flags.mundane && !artifactHeld(st)));
// Full Mech Mode pays every Mana cost from its Internal Battery, never the character
{
  const mh = manaHave;
  manaHave = function (st) {
    if (manaBarred(st)) return 0;
    return mechFull(st) ? mechBat(st) : mh.apply(this, arguments);
  };
}
// Nitro Charge's Mech bonus: ×2 Damage Negation (Integrated Armor and Reactive Armor Plating) against what they can't dodge
const mechNitroX = (st, p) =>
  mechFull(st) && fxNamed(st, "Nitro Charge") && p && (p.undodge || p.unavoid || (p.pierce || []).length) ? 2 : 1;
// a Tech body (Power Off / BSOD stop all its rolls but Resistance): Metallic Frame, R.A.P.E, Mech Suit, Tool Conversion: Robotification
const techBody = st =>
  ["Metallic Frame", "Refined Automatonic Pacification Equipment (R.A.P.E)", "Transformative Mech Suit"].some(n =>
    hasName(st, n)
  ) || tcRobot(st);
// Transformative Mech Suit: Integrating an Armor Piece is the player's choice (the Integrated tick on its row, c.integ; user ruling
// 2026-11-17). An Integrated piece belongs to Full Mech (mechOnly, c.integMo marks that the tick set it): its protection, Damage
// Negation and Weight count only there; ticked in Compact Mode it goes straight to Full Mech's pieces. Armor that isn't Integrated
// is ordinary clothing in both Modes. Power Armor Pieces can't be Integrated. Returns what it did
function mechArmor(st, o) {
  if (st.simpleCloth) return "";
  const N = [],
    A = (st.clothes || []).filter(c => c.layer === "Armor");
  A.forEach(c => {
    if (c.integ && paOf(c)) {
      delete c.integ;
      N.push(c.name + ": Power Armor Pieces can't be Integrated");
    }
    if (c.integ) {
      c.mechOnly = true;
      c.integMo = 1;
    } else if (c.integMo) {
      delete c.mechOnly;
      delete c.integMo;
    }
  });
  const mv = (o.tier | 0) === 0 ? A.filter(c => c.integ) : [];
  if (mv.length) {
    st.clothes = st.clothes.filter(c => !mv.includes(c));
    const S = (o.snap = o.snap || {});
    if (!S[1])
      S[1] = {
        chars: JSON.parse(JSON.stringify(st.chars.filter(x => (BYKEY[x.key] || {}).g === "Height"))).map(x =>
          Object.assign(x, { id: uid() })
        ),
        clothes: [],
        items: []
      };
    S[1].clothes = (S[1].clothes || []).concat(mv);
    N.push(mv.map(c => c.name).join(", ") + " Integrated: worn in Full Mech Mode only");
  }
  return N.join(" · ");
}
{
  const ds = drawSrc;
  drawSrc = function (st) {
    return mechFull(st) ? { kind: "mech", o: mechRec(st), st } : ds.apply(this, arguments);
  };
} // restores (manaGain) go to Full Mech's power
{
  const ms = manaSpend;
  manaSpend = function (st, n) {
    if (!mechFull(st)) return ms.apply(this, arguments);
    mechBatSet(st, mechBat(st) - Math.max(0, n | 0));
  };
}

// ---- the Mech Mode card (beside Henshin's Transformation card, same layout): the two Modes, the battery and its Draw tick,
// the Power Source and C.O.C.B.L.O.C. Switching lists any rule that isn't met and asks, like Henshin's formGo.
function mechWarn(st, o, to) {
  const W = [];
  if (Object.values(st.bound || {}).some(Boolean) || Object.values(st.pen || {}).some(v => (v | 0) > 0))
    W.push("Can't transform while Bound or during Penetration.");
  if (to === 1 && !(mechBat(st) > 0))
    W.push(
      (mechGem(st) ? "The Special Gemstone" : "The Internal Battery") +
        " is empty: Full Mech Mode shuts down on its first roll."
    );
  if (to === 1 && fxFlag(st, "mechLock")) W.push("A virus locks them in Compact Mode.");
  if (to === 1 && fxFlag(st, "techOff")) W.push("Power Off: the Tech is disabled until Restarted.");
  // Henshin A Go Go Baby!: the Unpowered State can't switch to Full Mech Mode
  if (to === 1 && regRule(st, "henshin") && !isTransformed(st) && !henshinFree(st))
    W.push("Unpowered (Henshin A Go Go Baby!): Full Mech Mode needs the Powered State; Transform first.");
  if (st.cur.inBattle && (st.cur.ap | 0) < 1) W.push("Switching costs 1 AP (has " + (st.cur.ap | 0) + ").");
  return W;
}
// the new layout's Mech Mode block (v0.7.26.0): the mode as two buttons, the battery as a meter, where the power comes from,
// Draw as a switch, Power Source and the C.O.C.B.L.O.C mode as tiles, the rules in a fold; the same fields and actions as renderMech
function bfMech() {
  const o = mechRec(ST);
  if (!o) return "";
  const i = ST.chars.indexOf(o),
    t = o.tier | 0,
    cap = mechCap(o, ST),
    bat = o.bat | 0,
    g = typeof gemState === "function" && gemState(ST),
    gem = mechGem(ST),
    bb = tcBBFor(ST);
  const md = (m, lab) =>
    `<button class="${t === m ? "on" : ""}" data-a="mechGo" data-id="${m}" aria-pressed="${t === m}">${esc(lab)}</button>`;
  const pct = cap ? Math.max(0, Math.min(100, (bat / cap) * 100)) : 0;
  const lv = mechLvBat(ST);
  return `<div class="bfblk"><div class="bfh"><span class="bplbl">Mech Mode</span><span class="bptag ${t ? "on" : ""}">${t ? "Full Mech Mode" : "Compact Mode"}</span></div>
   <div class="bfrow"><span class="bseg" role="group" aria-label="Mech Mode">${md(0, "Compact")}${md(1, "Full Mech")}</span>${g || bb ? `<span class="bseg" role="group" aria-label="Power from"><button class="${gem ? "" : "on"}" data-a="mechPwr" data-id="">Battery</button>${g ? `<button class="${gem && !gem.bb ? "on" : ""}" data-a="mechPwr" data-id="gem" ${g.A.od > 0 ? "" : "disabled"}>Gemstone (${Math.max(0, g.A.mm | 0)})</button>` : ""}${bb ? `<button class="${gem && gem.bb ? "on" : ""}" data-a="mechPwr" data-id="bb">Battery Bitch (${bb.cur.mm | 0})</button>` : ""}</span>` : ""}</div>
   <div class="bfbat"><span class="bprtk">Internal Battery</span><span class="bxbar"><i style="width:${pct}%"></i></span><b class="num">${bat}</b><span class="muted small">/ ${cap}${lv ? ` <span class="tiny">(+${lv} Level Up)</span>` : ""}</span></div>
   <div class="bfsw"><label class="bbswl" title="Draw: all Mana use comes from the battery (Spells, and the Magical Girl State's upkeep in Full Mech). Off: Full Mech still pays Mana costs from the battery; the upkeep comes from her own Mana."><span class="bpsw"><input type="checkbox" data-a="gemDraw" data-ev="change" data-id="mech" ${ST.cur.draw === "mech" ? "checked" : ""} ${mechBat(ST) > 0 ? "" : "disabled"}><span></span></span>Draw from the battery</label></div>
   <div class="bxtiles"><label class="bxtile"><span class="bprtk">Power Source</span>${sel(`chars.${i}.src`, [["", "—"]].concat(Object.keys(TECH_SRC).map(k => [k, k + ": " + TECH_SRC[k].join(" & ") + " ½"])), o.src || "")}</label><label class="bxtile"><span class="bprtk">C.O.C.B.L.O.C</span><select data-a="cocSet" data-ev="change">${COC_MODES.map(([v, l]) => `<option value="${v}" ${(ST.coc || "") === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label></div>
   <details class="bxmore"><summary>How Mech Mode works</summary><div class="small muted">Switching costs 1 AP in battle and can't be done while Bound or Penetrated. Compact: Traits disabled. Full Mech: runs on the Internal Battery (10 Mana a roll or change of Position; Mana costs come from it; empty, it shuts down; a Rest recharges it), HP doubled, only Tentacles, Steel Chains, Glacialis: Corrupted or Sticky Goop can Bind them. Clothing and items carry over unless ticked “only this one” under Mech Mode. Battery size: on the Characteristic's row. A Gemstone Host can power Full Mech from the Special Gemstone instead (switch for 1 AP). A Level Up's MM bonus can go into the battery (Level-Up Bonuses: Mech Battery +50). With a Power Source, Full Mech lets Mundane, One Spell Pony, Chosen Discipline and Dedicated Warrior characters use Spells and Barriers from the battery.</div></details></div>`;
}
function renderMech() {
  const o = mechRec(ST);
  if (!o) return "";
  const i = ST.chars.indexOf(o),
    t = o.tier | 0,
    cap = mechCap(o, ST),
    drawn = ST.cur.draw === "mech",
    g = typeof gemState === "function" && gemState(ST),
    gem = mechGem(ST),
    bb = tcBBFor(ST);
  const btn = (m, lab) =>
    `<button class="${t === m ? "primary" : ""}" data-a="mechGo" data-id="${m}">${esc(lab)}</button>`;
  return `<div class="card formbar"><h4>Mech Mode <span class="r small muted">Active: <b>${t ? "Full Mech Mode" : "Compact Mode"}</b></span></h4>
   <div class="flex">${btn(0, "Compact")}${btn(1, "Full Mech")}</div>
   <div class="row" style="margin-top:8px"><div class="shrink"><label>Internal Battery</label><div><b>${o.bat | 0}</b> / ${cap}${mechLvBat(ST) ? ` <span class="tiny muted">(+${mechLvBat(ST)} Level Up)</span>` : ""}</div></div>
    ${g || bb ? `<div class="shrink"><label>Power from</label><div class="flex"><button class="sm ${gem ? "" : "primary"}" data-a="mechPwr" data-id="">Battery</button>${g ? `<button class="sm ${gem && !gem.bb ? "primary" : ""}" data-a="mechPwr" data-id="gem" ${g.A.od > 0 ? "" : "disabled"}>Special Gemstone (${Math.max(0, g.A.mm | 0)})</button>` : ""}${bb ? `<button class="sm ${gem && gem.bb ? "primary" : ""}" data-a="mechPwr" data-id="bb">Battery Bitch (${bb.cur.mm | 0})</button>` : ""}</div></div>` : ""}
    <div class="shrink"><label>&nbsp;</label><label class="inline" title="Draw: all Mana use comes from the battery (Spells, and the Magical Girl State's upkeep in Full Mech). Off: Full Mech still pays Mana costs from the battery; the upkeep comes from her own Mana."><input type="checkbox" data-a="gemDraw" data-ev="change" data-id="mech" ${drawn ? "checked" : ""} ${mechBat(ST) > 0 ? "" : "disabled"}>Draw from the battery</label></div>
    <div><label>Power Source</label>${sel(`chars.${i}.src`, [["", "—"]].concat(Object.keys(TECH_SRC).map(k => [k, k + ": " + TECH_SRC[k].join(" & ") + " ½"])), o.src || "")}</div>
    <div><label>C.O.C.B.L.O.C</label><select data-a="cocSet" data-ev="change">${COC_MODES.map(([v, l]) => `<option value="${v}" ${(ST.coc || "") === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div></div>
   <div class="tiny muted" style="margin-top:6px">Switching costs 1 AP in battle and can't be done while Bound or Penetrated. Compact: Traits disabled. Full Mech: runs on the Internal Battery (10 Mana a roll or change of Position; Mana costs come from it; empty, it shuts down; a Rest recharges it), HP doubled, only Tentacles, Steel Chains, Glacialis: Corrupted or Sticky Goop can Bind them. Clothing and items carry over unless ticked “only this one” under Mech Mode. Battery size: on the Characteristic's row. A Gemstone Host can power Full Mech from the Special Gemstone instead (switch for 1 AP). A Level Up's MM bonus can go into the battery (Level-Up Bonuses: Mech Battery +50). With a Power Source, Full Mech lets Mundane, One Spell Pony, Chosen Discipline and Dedicated Warrior characters use Spells and Barriers from the battery.</div></div>`;
}
