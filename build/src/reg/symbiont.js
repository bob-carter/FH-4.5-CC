// ======================= CRYPTOID SYMBIONT (Body Characteristic: Fantastical) =======================
// The Symbiont is its own character sheet beside its Host's, with its own HP and AP: none of the Host's modifiers reach it.
//   Host  st.cur.sym   {hole, food, beh, cov: {area: 1}, hp, ap, fedT, actT, out, larvae, ov, ctl, spent}: its choices and state (hp / ap are
//                      copied here at every commit, so the sheet can be closed and opened again)
//         ctl          {t, act, def, left}: it controls the Host (def: a Defeated one, for `left` more Turns)
//   Its sheet  st.cur.symOf the Host's tab · symT its Type (0 Internal, 1 External) · symMM the Host's Mana it last saw · symKeep its AP
//   A victim   st.cur.larva [{id, by, hole, stage, hit: [tabs]}]: Symbiont Larvae in them
const SYM = "Cryptoid Symbiont";
const SYM_FOOD = ["Mana", "Pussy Juices", "Breast Milk", "Cum", "Blood"];
const SYM_BEH = ["Mutualism", "Parasitic", "Infector", "Sapient"];
const SYM_HOLES = { Pussy: "Womb", Ass: "Lower Intestines", Oral: "Stomach" };
const SYM_HZ = { Pussy: "P", Ass: "A", Oral: "O" };
const SYM_AREAS = [
  "Head",
  "Oral",
  "Shoulders",
  "Right Upper Arm",
  "Right Lower Arm",
  "Left Upper Arm",
  "Left Lower Arm",
  "Chest",
  "Stomach",
  "Genitalia",
  "Ass",
  "Hips",
  "Right Upper Leg",
  "Right Lower Leg",
  "Left Upper Leg",
  "Left Lower Leg"
];
// "Against an Opponent": the Physical Rolls each Food Source can be taken with
const SYM_FEED_ON = {
  "Mana": ["ATT", "GRA", "LEW", "VIO"],
  "Pussy Juices": ["LEW", "VIO"],
  "Breast Milk": ["LEW"],
  "Cum": ["LEW", "VIO"],
  "Blood": ["ATT", "LEW", "VIO"]
};
const SYM_OV = [80, 60, 40, 20]; // the Override Roll's Strength by its AP
const SYM_ACTS = [
  "",
  "Feeding or Actions that will give it the opportunity to Feed",
  "Only Lewd or Violate Rolls",
  "Only Physical Attacks or Grapples",
  "Only Spells or Neutral Actions",
  "Prioritize Distancing from Opponents, Healing, and Defensive Actions",
  "Return control to the Host"
];
// the Characteristic's row, read straight from the character's own list (this runs inside compute)
const symRec = st =>
  (st && (st.chars || []).find(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === SYM && !o.dis)) || null;
const symS = st => (st && st.cur && st.cur.sym) || null;
const symExt = st => !!symRec(st) && (symRec(st).tier | 0) === 1;
const symOK = st => {
  const s = symRec(st) && symS(st);
  return !!s && !!s.food && !!s.beh && (symExt(st) || !!s.hole);
};
const symTab = st => TABS.find(t => t.cur && t.cur.symOf && t.cur.symOf === TAB_ID(st)) || null;
const symHost = t => (t && t.cur && t.cur.symOf && tabOf(t.cur.symOf)) || null;
const symPar = st => (symS(st) || {}).beh === "Parasitic";
const symAPMax = st => (symPar(st) ? 8 : 4);
// their numbers now: computeFor answers from C for the open sheet, which is still the last sheet's while commit is running
const symC = st => {
  const p = ST;
  ST = st;
  try {
    return compute(st);
  } finally {
    ST = p;
  }
};
const symMax = st => {
  const s = symC(st).stats;
  return Math.max(1, symExt(st) ? Math.ceil(s.SP * 2) : Math.ceil(s.HP / 20));
};
const symHP = st => {
  const t = symTab(st),
    s = symS(st) || {};
  return t ? symC(t).hpOf("Main Body") : s.hp == null ? symMax(st) : Math.min(s.hp, symMax(st));
};
const symAP = st => {
  const t = symTab(st),
    s = symS(st) || {};
  return Math.min(symAPMax(st), t ? t.cur.ap | 0 : s.ap == null ? symAPMax(st) : s.ap);
};
const symSetHP = (st, v) => {
  const t = symTab(st);
  v = Math.max(0, Math.min(symMax(st), v));
  symS(st).hp = v;
  if (t) Object.keys(t.hpMax).forEach(k => (t.hp[k] = v));
  if (!v) delete symS(st).ctl;
};
const symSetAP = (st, v) => {
  const t = symTab(st);
  v = Math.max(0, Math.min(symAPMax(st), v));
  symS(st).ap = v;
  if (t) t.cur.ap = v;
};
const symPay = (st, n) => {
  if (!auto("abilityCost")) return true;
  if (symAP(st) < n) return (note("The Symbiont needs " + n + " AP (it has " + symAP(st) + ")."), false);
  symSetAP(st, symAP(st) - n);
  return true;
};
const symLives = st => symOK(st) && symHP(st) > 0;
// ---- its sheet: the parts it has (engine.js), and what it takes from its Host at every commit
const symParts = st =>
  !st.cur || !st.cur.symOf
    ? null
    : [{ n: "Main Body", def: 1, pen: st.cur.symT ? 0 : -20, src: SYM }].concat(
        st.cur.symT ? [] : [{ n: "Tentacle", def: 1, pen: -20, sen: "SEN_TENT", src: SYM }]
      );
function symFit(t) {
  const h = symHost(t),
    c = symC(h),
    s = symS(h),
    mx = symMax(h),
    P = t.cur.symT ? ["Main Body"] : ["Main Body", "Tentacle"];
  Object.assign(t.base, {
    HP: mx,
    MM: c.stats.MM,
    MR: 0,
    SP: 0,
    AP: symAPMax(h),
    TP: 0,
    BPD: t.cur.symT ? 0 : mx, // "The Amount of Physical Damage it can inflict is Equal to their Max HP"
    EPD: 0,
    SD: c.stats.SD, // "Spell Damage is, however, the same as their Host"
    WC: 0
  });
  // one body: the Tentacle's HP is its HP
  const hp = Math.min(mx, ...P.map(p => (t.hp[p] == null ? mx : t.hp[p])));
  t.hpMax = {};
  P.forEach(p => {
    t.hpMax[p] = mx;
    t.hp[p] = hp;
  });
  s.hp = hp;
  t.cur.ap = Math.min(symAPMax(h), t.cur.ap | 0);
  s.ap = t.cur.ap;
  // "must draw the Cost from their Host"
  if (t.cur.symMM != null && t.cur.mm < t.cur.symMM) h.cur.mm = Math.max(0, h.cur.mm - (t.cur.symMM - t.cur.mm));
  t.cur.mm = t.cur.symMM = h.cur.mm;
  // "can only use Spells that the Host has in their possession"
  t.traits = h.traits
    .filter(o => o.on !== false && !o.dis && BYKEY[o.key] && BYKEY[o.key].b === "Magic")
    .filter(o => /Spell/.test(BYKEY[o.key].meta || "") && !/Passive/.test(BYKEY[o.key].meta || ""))
    .map(o => Object.assign(JSON.parse(JSON.stringify(o)), { id: "sy" + o.id }));
  t.side = sideOf(h);
  t.cur.inBattle = h.cur.inBattle;
}
function symOpen(st) {
  if (!symOK(st) || symTab(st)) return symTab(st);
  const s = symS(st),
    m = newState();
  m.id.name = "Symbiont of " + tabName(st);
  m.id.type = "Distinguished";
  m.id.genitals = "None";
  m.cur.symOf = TAB_ID(st);
  m.cur.symT = symExt(st) ? 1 : 0;
  m.cur.turn = st.cur.turn;
  const hp = symHP(st),
    ap = symAP(st),
    t = spawnTab(m, st, sideOf(st));
  t.hpMax = { "Main Body": hp };
  t.hp = { "Main Body": hp, "Tentacle": hp };
  t.cur.ap = ap;
  s.hp = hp;
  s.ap = ap;
  symFit(t);
  return t;
}
// Moving one moves the other
let SYM_MV = 0;
function symMoved(st) {
  const o = SYM_MV ? null : symHost(st) || symTab(st),
    g = groupOf(st);
  if (!o || !g || groupOf(o) === g) return;
  SYM_MV = 1;
  try {
    placeInRaw(o, g.id);
  } finally {
    SYM_MV = 0;
  }
}
// ---- the Second Skin: which Body Parts an External Symbiont Covers ("Once its HP has been Reduced to Zero, everything will be left Exposed")
const symCovOn = (st, a) => symExt(st) && !!((symS(st) || {}).cov || {})[a] && symLives(st);
function symPartCov(st, part) {
  const all = L => L.every(a => symCovOn(st, a));
  if (part === "Main Body") return all(["Chest", "Stomach"]);
  if (/^(Left|Right) (Arm|Leg)$/.test(part)) {
    const [s, l] = part.split(" ");
    return all([s + " Upper " + l, s + " Lower " + l]);
  }
  return symCovOn(st, part);
}
const SYM_ZAREA = { O: "Oral", B: "Chest", N: "Chest", P: "Genitalia", CT: "Genitalia", CK: "Genitalia", A: "Ass" };
// why a Lewd or Violate can't reach zone z of t: Covered by an External Symbiont, or an Internal one is out of that Orifice (zoneBlock)
function symZone(t, type, z) {
  if (!symRec(t) || !symS(t)) return "";
  if (
    SYM_ZAREA[z]
      ? symCovOn(t, SYM_ZAREA[z])
      : z === "TAIL"
        ? symCovOn(t, "Tail")
        : z === "TENT" && symCovOn(t, "Tentacle")
  )
    return "Covered by the Symbiont: Immune";
  const s = symS(t);
  return type === "VIO" && !symExt(t) && s.out && SYM_HZ[s.hole] === z && symLives(t)
    ? "the Symbiont is emerged from that Orifice"
    : "";
}
const symCurse = (t, part) => !!symRec(t) && symPartCov(t, part || "Main Body");
// a hit on a Covered Body Part: "All Direct Damage to a Covered Body Part will only harm the Symbiont" ("" when it isn't Covered)
function symTakes(st, part, d) {
  if (!(d > 0) || !symRec(st) || !symPartCov(st, part)) return "";
  const b = symHP(st);
  symSetHP(st, b - d);
  return (
    part +
    " is Covered: the Symbiont takes " +
    d +
    " (" +
    symHP(st) +
    " / " +
    symMax(st) +
    " HP" +
    (symHP(st) ? "" : ": everything is left Exposed") +
    ") · "
  );
}
// why the Symbiont on sheet t can't be Targeted by A (the send loop)
function symNoTarget(t, A, type) {
  const h = symHost(t);
  if (!h) return "";
  if (!t.cur.symT) return (symS(h) || {}).out ? "" : "inside its Host";
  return !isAlly(A, t) && (OFFR.includes(type) || type === "SPELL") ? "aim at a Covered Body Part of its Host" : "";
}
// ---- Feeding
let SYM_RUN = null; // the Sensitivity Roll of a Feed going on: {t, mj}
const symMilk = (st, mj) => {
  if (SYM_RUN && SYM_RUN.t === st) SYM_RUN.mj += mj;
};
// why it can't Feed on t ("" = it can). roll: an Opponent, with a Successful Offensive Roll
function symNoFeed(h, t, roll) {
  const s = symS(h);
  if (!symLives(h)) return "The Symbiont is at 0 HP";
  if (h.cur.inBattle && s.fedT === h.cur.turn) return "it can only Feed Once per Turn";
  if (t === h) return "";
  if (s.beh === "Parasitic") return "a Parasitic Symbiont refuses to Feed on anyone except the Host";
  if (rangeBetween(h, t) !== "Near") return tabName(t) + " isn't Near";
  if (!roll && !isAlly(h, t)) return "an Opponent is Fed on with a Successful Offensive Roll";
  return "";
}
const symDefOf = h => {
  const s = symS(h);
  return s.ctl && s.ctl.def ? s.ctl : null;
};
// it was Fed: HP, AP, and a Sapient one's reward and timers
function symFed(h, t, ap, hp) {
  const s = symS(h),
    was = symAP(h),
    out = [];
  if (hp) {
    const b = symHP(h);
    symSetHP(h, b + fl(symMax(h) * (symPar(h) ? 0.4 : 0.2)));
    if (symHP(h) > b) out.push("+" + (symHP(h) - b) + " HP");
    if (s.beh === "Sapient") {
      delete s.ov;
      if (symDefOf(h)) symDefOf(h).left = 4;
      const ep = t !== h ? Math.max(0, 4 - was) : 0;
      if (ep) {
        const g = regReduce("epGain", h, ep);
        h.lvl.ep = (h.lvl.ep | 0) + g;
        out.push(tabName(h) + " +" + g + " EP (its Reward at " + was + " AP)");
      }
    }
  }
  symSetAP(h, was + ap);
  out.unshift("+" + (symAP(h) - was) + " AP" + (ap > symAP(h) - was ? " (Max " + symAPMax(h) + ")" : ""));
  return out.join(", ");
}
// one Feed on t; n: how many times 20 HP (Blood) or MJ (Milk Jugs); returns the log text or false
function symFeed(h, t, n, roll) {
  const no = symNoFeed(h, t, roll);
  if (no) return (roll || note("The Symbiont can't Feed: " + no + "."), false);
  const s = symS(h),
    par = symPar(h),
    who = tabName(t);
  const done = x => {
    s.fedT = h.cur.turn;
    return "The Symbiont Feeds on " + who + ": " + x;
  };
  if (s.food === "Mana") {
    const m = par ? 150 : 100;
    if ((t.cur.mm | 0) < m) return (roll || note(who + " has less than " + m + " Mana."), false);
    t.cur.mm -= m;
    const own = symTab(h);
    if (own && t === h) own.cur.mm = own.cur.symMM = h.cur.mm;
    return done(m + " Mana absorbed, " + symFed(h, t, par ? 2 : 1, 1));
  }
  if (s.food === "Blood") {
    if (roll && !t.status.some(x => x.name === "Bleed")) return false;
    const each = par ? 30 : 20,
      c = symC(t),
      hp = c.hpOf("Main Body"),
      room = Math.max(1, Math.ceil((symAPMax(h) - symAP(h)) / (par ? 2 : 1))),
      k = Math.min(Math.max(1, n | 0 || 1), room, fl(hp / each));
    if (k < 1) return (roll || note(who + " has less than " + each + " HP."), false);
    t.hp["Main Body"] = hp - k * each;
    return done(k * each + " HP lost, " + symFed(h, t, k * (par ? 2 : 1), 1));
  }
  // the others: a Sensitivity Roll of the Target, answered in symAfter
  const z = { "Pussy Juices": "P", "Breast Milk": "N", "Cum": "CK" }[s.food],
    g = t.id.genitals;
  if (z === "P" && (g === "Cock" || g === "None")) return (roll || note(who + " has no Pussy."), false);
  if (z === "CK" && (g === "Pussy" || g === "None")) return (roll || note(who + " has no Cock."), false);
  if (
    z === "N" &&
    !t.status.some(x => x.name === "Lactating") &&
    !(t.preg && (t.preg.stage === "B" || t.preg.stage >= 4))
  )
    return (roll || note(who + " isn't Lactating."), false);
  const p = {
    type: "LEW",
    zone: z,
    label: "Feeding (" + s.food + ")",
    from: "Symbiont of " + tabName(h),
    fromId: TAB_ID(h),
    total: 0,
    done: [],
    symFeed: TAB_ID(h)
  };
  if (par) p.sexDmgX = 2; // "Doubling the Damage and Mana Loss from Sensitivity Rolls"
  sensQueue(t, p);
  return done(who + " makes a " + ZONENAME[z] + " Sensitivity Roll");
}
// around the Sensitivity Roll a Feed causes (sensLand): what it drank
function symSens(p, fn) {
  const h = p.symFeed && tabOf(p.symFeed);
  if (!h || !symS(h)) return fn();
  const s = symS(h),
    par = symPar(h) ? 2 : 1,
    t = ST;
  SYM_RUN = { t, mj: 0 };
  if (s.food === "Cum") t.cur.symCum = { h: TAB_ID(h), turn: t.cur.turn };
  let msg;
  try {
    msg = fn();
  } finally {
    p.symMJ = SYM_RUN.mj;
    SYM_RUN = null;
  }
  const total = t.roll.lastS ? t.roll.lastS.total : 0;
  if (s.food === "Pussy Juices")
    msg += " · The Symbiont: " + symFed(h, t, par * (total > 75 ? 4 : total > 50 ? 3 : total > 25 ? 2 : 1), 1);
  if (s.food === "Breast Milk")
    msg += " · The Symbiont drinks " + p.symMJ + " MJ: " + symFed(h, t, par * fl(p.symMJ / 40), 1);
  return msg;
}
// an Ejaculation while it Feeds on Cum: 4 AP each
function symEjac(st) {
  const q = st.cur.symCum,
    h = q && q.turn === st.cur.turn && tabOf(q.h);
  if (!h || !symLives(h)) return;
  const x = symFed(h, st, 4 * (symPar(h) ? 2 : 1), !q.fed);
  q.fed = 1;
  return "The Symbiont drinks the Cum: " + x;
}
// ---- an Internal one comes out of its Orifice, and goes back
const symHolds = t =>
  TABS.some(x => [x.boundBy, x.penBy].some(B => Object.values(B || {}).some(b => b && b.by === TAB_ID(t))));
function symOut(h) {
  const s = symS(h);
  if (symExt(h) || !symLives(h)) return (note("The Symbiont can't emerge."), false);
  if ((h.pen[s.hole] | 0) > 0) return (note("It can't emerge from an Orifice that is being Penetrated."), false);
  if (zoneCovered(h, SYM_HZ[s.hole])) return (note("The Orifice must be Exposed (" + s.hole + ")."), false);
  symOpen(h);
  s.out = 1;
  return "A Tentacle emerges from the " + s.hole;
}
function symIn(h) {
  const s = symS(h),
    t = symTab(h);
  if (h.cur.inBattle && s.actT === h.cur.turn)
    return (note("It performed an Action this Turn: it can't return inside until the next one."), false);
  if (t && symHolds(t)) return (note("It is holding or Penetrating someone: Release them first."), false);
  delete s.out;
  return "The Tentacle returns inside";
}
// ---- Infector: Symbiont Larvae
const symLarva = (t, by, hole, stage) => {
  if ((t.cur.larva || []).some(q => q.hole === hole)) return "";
  (t.cur.larva = t.cur.larva || []).push({ id: uid(), by, hole, stage });
  return "a Symbiont Larva is in " + tabName(t) + "'s " + hole + " (Stage " + stage + " Penetration)";
};
// an Internal one releases a Larva into the Orifice its Tentacle is in, at that Stage
const symLarvaAt = h => {
  const t = symTab(h);
  if (!t) return [];
  return TABS.flatMap(x =>
    Object.entries(x.penBy || {})
      .filter(([k, b]) => b && b.by === TAB_ID(t) && (x.pen[k] | 0) > 0 && SYM_HZ[k])
      .map(([k]) => [x, k])
  );
};
const symSlave = st => fxList(st).find(e => e.flags && e.flags.symSlave);
// removing one from t: 1 AP before Stage 5; at Stages 5 and 6, 2 AP and an Escape Roll of 50 or Greater
function symPull(by, t, q) {
  if (by !== t && rangeBetween(by, t) !== "Near") return (note(tabName(t) + " isn't Near."), false);
  if (symSlave(t)) {
    if (by === t) return (note("An Obedient Slave can't Remove it."), false);
    if (!(q.hit || []).includes(TAB_ID(by)))
      return (
        note("The Larva has taken over: a Successful Attack Roll against " + tabName(t) + " is needed first."),
        false
      );
  }
  const n = q.stage >= 5 ? 2 : 1;
  if (by.cur.inBattle && auto("abilityCost")) {
    if ((by.cur.ap | 0) < n) return (note("Removing it costs " + n + " AP."), false);
    by.cur.ap -= n;
  }
  let x = "";
  if (n === 2) {
    const r = rollTotal(by, "ESC");
    x = " (Escape " + r.total + ")";
    if (r.total < 50)
      return "The Larva in " + tabName(t) + "'s " + q.hole + " stays: Escape " + r.total + ", 50 or Greater is needed";
  }
  symDrop(t, q);
  return "The Larva is Removed from " + tabName(t) + "'s " + q.hole + x;
}
function symDrop(t, q) {
  t.cur.larva = (t.cur.larva || []).filter(z => z !== q);
  if (!t.cur.larva.length) delete t.cur.larva;
  const f = symSlave(t);
  if (f && !(t.cur.larva || []).some(z => z.stage >= 6)) t.temps = t.temps.filter(z => z !== f);
}
// ---- Sapient: the Override
function symAct6(h) {
  const s = symS(h),
    c = s.ctl,
    keep = c.def || c.by;
  for (let i = 0; i < 60; i++) {
    const r = rnd(6);
    if (r === 6 && keep) continue; // "Any 6 Rolled will be Rerolled"
    c.act = r;
    c.t = h.cur.turn;
    if (r === 6) {
      delete s.ctl;
      return "d6 = 6: " + SYM_ACTS[6];
    }
    return "d6 = " + r + ": " + SYM_ACTS[r];
  }
  return "";
}
const symCtl = st => {
  const s = symS(st);
  return s && s.ctl && symRec(st) ? s.ctl : null;
};
// a Defeated Host: it takes over for 4 Turns
function symRise(st) {
  const s = symS(st);
  if (!symLives(st) || s.beh !== "Sapient" || s.spent || !st.cur.inBattle || (s.ctl && s.ctl.def)) return "";
  s.ctl = { t: st.cur.turn, def: 1, left: 4 };
  return "The Symbiont assumes control of the Defeated Host (4 Turns, reset by Feeding) · " + symAct6(st);
}
function symTurn(st, notes) {
  const s = symS(st);
  if (!s || !st.cur.inBattle || s.beh !== "Sapient") return;
  if (!symLives(st)) return void delete s.ctl;
  if (!s.ctl && defeatedNow(st)) {
    const x = symRise(st);
    if (x) notes.push(x);
    return;
  }
  const c = s.ctl;
  if (c) {
    if (c.def && --c.left <= 0) {
      delete s.ctl;
      s.spent = 1;
      return void notes.push("The Symbiont is exhausted: the Host can't continue the Battle");
    }
    if (st.cur.turn - c.t >= 2) notes.push("The Symbiont controls the Host · " + symAct6(st));
    return;
  }
  const ap = symAP(st);
  if (ap >= 4) return void delete s.ov; // "the threat of being Overtaken is removed when the Symbiont is at Max 4 AP"
  s.ov = (s.ov | 0) + 1;
  if (s.ov < 3) return;
  delete s.ov;
  const r = rollTotal(st, "RES");
  if (r.total >= SYM_OV[ap])
    return void notes.push(
      "The Symbiont tries to Override: Resistance " + r.total + " vs " + SYM_OV[ap] + ", prevented"
    );
  s.ctl = { t: st.cur.turn };
  notes.push("The Symbiont Overrides the Host (Resistance " + r.total + " vs " + SYM_OV[ap] + ") · " + symAct6(st));
}
// what the d6 lets a controlled Host do ("Changing Position and Reactionary Rolls can be used regardless of what is Rolled")
function symGate(st) {
  const c = symCtl(st),
    R = st.roll,
    type = R.type || "";
  if (!c || !c.act || R._rx) return "";
  const ts = curTraitSpell(),
    spell = type.startsWith("SPELL:") || !!ts,
    off = OFFR.includes(type);
  if (!spell && !off) return ""; // Reactionary Rolls
  const ok =
    c.act === 1
      ? !spell && (SYM_FEED_ON[symS(st).food] || []).includes(type)
      : c.act === 2
        ? type === "LEW" || type === "VIO"
        : c.act === 3
          ? type === "ATT" || type === "GRA"
          : c.act === 4
            ? spell
            : !off && !type.startsWith("SPELL:");
  return ok ? "" : "The Symbiont is in control: " + SYM_ACTS[c.act];
}
// ---- the actions, from the Host's ability or the Symbiont's own sheet
function symOpts(h) {
  const s = symS(h),
    L = [];
  if (!symOK(h)) return L;
  if (symLives(h)) {
    L.push(["feed|" + TAB_ID(h), "Feed on the Host"]);
    if (!symPar(h))
      TABS.filter(t => t !== h && !t.cur.symOf && isAlly(t, h) && rangeBetween(h, t) === "Near").forEach(t =>
        L.push(["feed|" + TAB_ID(t), "Feed on " + tabName(t) + " (willing)"])
      );
    if (s.food === "Breast Milk") L.push(["jug", "Feed on Milk Jugs (40 MJ each AP)"]);
    if (!symExt(h)) L.push(s.out ? ["in", "Return inside (0 AP)"] : ["out", "Emerge from the " + s.hole]);
    if (s.beh === "Mutualism") L.push(["give", "Pass its AP to the Host (0 AP)"]);
    if (s.beh === "Infector" && !symExt(h))
      symLarvaAt(h).forEach(([t, k]) =>
        L.push(["larva|" + TAB_ID(t) + "|" + k, "Release a Larva into " + tabName(t) + "'s " + k + " (1 AP)"])
      );
    if (s.beh === "Sapient" && !s.ctl) L.push(["ctl", "The Host is under another's control: it assumes control"]);
    if (s.ctl) L.push(["reroll", "It can't perform the chosen Actions: Reroll"]);
  }
  if (!symTab(h)) L.push(["open", "Open its sheet"]);
  return L;
}
function symDo(h, w, n) {
  const s = symS(h),
    [k, a, b] = String(w || "").split("|");
  if (!symOK(h)) return false;
  if (k === "open") return symOpen(h) ? "Its sheet is open" : false;
  if (k === "feed") {
    const t = tabOf(a);
    return t ? symFeed(h, t, n) : false;
  }
  if (k === "jug") {
    const no = symNoFeed(h, h);
    if (no) return (note("The Symbiont can't Feed: " + no + "."), false);
    const mj = Math.max(0, n | 0);
    if (mj < 40) return (note("1 AP per 40 MJ: say how many MJ it drinks."), false);
    s.fedT = h.cur.turn;
    return "The Symbiont drinks " + mj + " MJ: " + symFed(h, h, fl(mj / 40) * (symPar(h) ? 2 : 1), 1);
  }
  if (k === "out") return symOut(h);
  if (k === "in") return symIn(h);
  if (k === "give") {
    const q = Math.min(Math.max(1, n | 0 || 1), symAP(h));
    if (q < 1) return (note("The Symbiont has no AP."), false);
    symSetAP(h, symAP(h) - q);
    h.cur.ap = (h.cur.ap | 0) + q;
    return "The Symbiont passes " + q + " AP to " + tabName(h) + " (used this Turn)";
  }
  if (k === "larva") {
    const t = tabOf(a);
    if (!t || (t.cur.larva || []).some(q => q.hole === b)) return (note("A Larva is already there."), false);
    if (!symPay(h, 1)) return false;
    s.actT = h.cur.turn;
    return "The Symbiont releases a Larva: " + symLarva(t, TAB_ID(h), b, Math.max(1, t.pen[b] | 0));
  }
  if (k === "ctl") {
    s.ctl = { t: h.cur.turn, by: 1 };
    return "The Symbiont assumes control of the Host · " + symAct6(h);
  }
  if (k === "reroll") return "The Symbiont Rerolls: " + symAct6(h);
  return false;
}
const symLine = h =>
  "Symbiont: " +
  symHP(h) +
  " / " +
  symMax(h) +
  " HP, " +
  symAP(h) +
  " / " +
  symAPMax(h) +
  " AP" +
  (symExt(h) ? "" : (symS(h) || {}).out ? ", emerged" : ", inside") +
  (symCtl(h) ? ", in control (" + SYM_ACTS[symCtl(h).act] + ")" : "");
// ---- the row's choices
function symEditor(st) {
  const s = symS(st) || {},
    ext = symExt(st),
    lock = st.cur.inBattle && symOK(st),
    pick = (k, L, l) =>
      `<label class="fld"><span>${l}</span>${sel("", [["", "— pick —"]].concat(L), s[k] || "", `data-a="symPick" data-ev="change" data-k="${k}"${lock ? " disabled" : ""}`)}</label>`;
  const areas = SYM_AREAS.concat(
    symC(st)
      .parts.map(p => p.n)
      .filter(n => !/^(Head|Main Body|(Left|Right) (Arm|Leg))$/.test(n))
  );
  const D = st.ui.symCov || s.cov || {};
  let x = `<div class="flex" style="flex-wrap:wrap;gap:8px">`;
  if (!ext)
    x += pick(
      "hole",
      Object.entries(SYM_HOLES)
        .filter(([h]) => h !== "Pussy" || !["Cock", "None"].includes(st.id.genitals))
        .map(([h, w]) => [h, w + " (" + h + ")"]),
      "Lives in"
    );
  x += pick("food", SYM_FOOD, "Food Source") + pick("beh", SYM_BEH, "Behavior") + "</div>";
  if (!symOK(st)) return `<div class="cx">${x}</div>`;
  x += `<div class="small" style="margin:6px 0">${esc(symLine(st))}${s.beh === "Infector" && ext ? " · Symbiont Larvae: " + (s.larvae | 0) + " (Feather)" : ""}${symTab(st) ? "" : ` <button class="sm" data-a="symOpenTab">Open its sheet</button>`}</div>`;
  if (ext) {
    const ch = JSON.stringify(D) !== JSON.stringify(s.cov || {});
    x += `<div class="small muted">Covered Body Parts</div><div class="flex" style="flex-wrap:wrap;gap:4px">${areas
      .map(
        a =>
          `<button class="sm ${D[a] ? "primary" : "alt"}" data-a="symArea" data-k="${esc(a)}" aria-pressed="${D[a] ? "true" : "false"}">${D[a] ? "✓ " : ""}${esc(a)}</button>`
      )
      .join(
        ""
      )}</div><div class="flex" style="margin-top:6px"><button class="sm" data-a="symAll" data-v="1">Cover all</button><button class="sm" data-a="symAll" data-v="0">Expose all</button>${ch ? `<button class="sm primary" data-a="symShift">Shift${st.cur.inBattle ? " (1 AP of the Symbiont)" : ""}</button>` : ""}</div>`;
  }
  return `<div class="cx">${x}</div>`;
}
Object.assign(ENC_ACT, {
  symPick(el) {
    const s = (ST.cur.sym = ST.cur.sym || {});
    s[el.dataset.k] = el.value;
    if (el.dataset.k === "hole") delete s.out;
    commit();
  },
  symOpenTab() {
    symOpen(ST);
    commit();
  },
  symArea(el) {
    const D = (ST.ui.symCov = ST.ui.symCov || Object.assign({}, (symS(ST) || {}).cov));
    if (D[el.dataset.k]) delete D[el.dataset.k];
    else D[el.dataset.k] = 1;
    commit();
  },
  symAll(el) {
    ST.ui.symCov = {};
    if (el.dataset.v === "1")
      SYM_AREAS.concat(C.parts.map(p => p.n).filter(n => !/^(Head|Main Body|(Left|Right) (Arm|Leg))$/.test(n))).forEach(
        a => (ST.ui.symCov[a] = 1)
      );
    commit();
  },
  symShift() {
    const s = symS(ST);
    if (!s || !ST.ui.symCov) return;
    if (symHP(ST) < 1) return note("The Symbiont is at 0 HP.");
    if (ST.cur.inBattle && !symPay(ST, 1)) return;
    s.cov = ST.ui.symCov;
    delete ST.ui.symCov;
    log(
      "The Symbiont shifts" + (ST.cur.inBattle ? " (1 AP)" : ""),
      "Covers: " + (Object.keys(s.cov).join(", ") || "nothing")
    );
    commit();
  },
  // the Symbiont's sheet: its actions
  symGo() {
    const h = symHost(ST) || ST,
      u = ST.ui.sym || {},
      L = symOpts(h),
      w = L.some(q => q[0] === u.w) ? u.w : (L[0] || [])[0],
      x = symDo(h, w, +u.n || 0);
    if (x) log(SYM, x);
    commit();
  },
  symPullOut(el) {
    const t = tabOf(el.dataset.t),
      q = t && (t.cur.larva || []).find(z => z.id === el.dataset.id),
      x = q && symPull(ST, t, q);
    if (x) log("Symbiont Larvae", x);
    commit();
  },
  // an External one helps with a Reactionary Roll, or makes it by itself
  symRx(el) {
    const p = (ST.incoming || []).find(q => q.id === el.dataset.id),
      k = el.dataset.k,
      solo = el.dataset.solo === "1";
    if (!p || !symLives(ST) || !symExt(ST)) return;
    if (C.dice.disabled.has(k)) return note(RNAME[k] + " is Disabled for the Host.");
    if (!symPay(ST, 1)) return;
    const d = rnd(100),
      R = ST.roll,
      sit = R.sit;
    log(
      "The Symbiont " + (solo ? "makes the " + RNAME[k] + " Roll" : "assists the " + RNAME[k] + " Roll"),
      "d100 = " + d + " · −1 AP of the Symbiont"
    );
    if (solo) R.symSolo = d;
    else R.sit = (+R.sit || 0) + d;
    try {
      ENC_ACT.incDefend({ dataset: { id: p.id, k } });
    } finally {
      R.sit = sit;
      delete R.symSolo;
    }
  }
});
REG("Cryptoid Symbiont", {
  order: 20,
  orders: { "sync": 60, "always.sync": 60 },
  entryUI: (st, o, list) => (list === "chars" ? symEditor(st) : ""),
  ability: {
    ok: () => (symOK(ST) ? "" : "Pick its Food Source and Behavior in its row on the Build page"),
    ui: () => {
      const L = symOpts(ST);
      return (
        (L.length ? sel("", L, "", 'class="abil-in" data-in="w" style="width:auto"') : "") +
        numIn({ "Blood": "× 20 HP", "Breast Milk": "MJ" }[(symS(ST) || {}).food] || "AP", "") +
        (symOK(ST) ? ` <span class="tiny muted">${esc(symLine(ST))}</span>` : "")
      );
    },
    use: i => symDo(ST, i.w, +i.n || 0)
  },
  mods(st) {
    // "All Offensive and Reactionary Rolls have a -10 Penalty"
    if (symCtl(st))
      return [
        ["OFF", -10, "Controlled by the Symbiont"],
        ["REACT", -10, "Controlled by the Symbiont"]
      ];
  },
  block(st) {
    const x = symGate(st);
    if (x) return [SYM, x];
  },
  turnStart(st, o, notes) {
    symTurn(st, notes);
  },
  battleStart(st) {
    const s = symS(st);
    if (!s) return;
    ["fedT", "actT", "ov", "ctl", "spent"].forEach(k => delete s[k]);
    if (symOpen(st)) symTab(st).cur.inBattle = true;
  },
  battleEnd(st) {
    const s = symS(st);
    if (s) ["fedT", "actT", "ov", "ctl", "spent"].forEach(k => delete s[k]);
  },
  rest(st) {
    const s = symS(st);
    if (!symLives(st) || s.beh !== "Infector" || !symExt(st)) return;
    s.larvae = (s.larvae | 0) + 1;
    return "A Symbiont Larva appears in their Inventory (" + s.larvae + ")";
  },
  defeat(st) {
    return defeatedNow(st) ? symRise(st) : "";
  },
  // it moves the Defeated Host's body, until it exhausts itself
  defeatAt(st) {
    const s = symS(st);
    if (s && s.ctl && s.ctl.def) return "no";
  },
  sync(st) {
    const s = symS(st);
    if (!s) return;
    if (symExt(st)) {
      delete s.out;
      const L = st.simpleCloth ? [] : st.clothes.filter(c => c.eq !== false);
      if (L.length && symOK(st)) {
        L.forEach(c => (c.eq = false));
        st.log.unshift({
          title: SYM,
          body: "It hates Clothing: " + L.map(c => c.name || "a piece").join(", ") + " taken off",
          turn: st.cur.turn,
          t: Date.now()
        });
      }
    }
    if (s.ctl && s.ctl.def && symC(st).hpOf("Main Body") > 0) delete s.ctl.def; // no longer Defeated
  },
  rxButtons(st, o, p) {
    if (!symExt(st) || !symLives(st) || symAP(st) < 1 || !p) return "";
    const L = defenseChain(p, C, st).flat().join("|").split("|");
    return ["EVA", "ESC", "STR", "RES"]
      .filter(k => L.includes(k) && !C.dice.disabled.has(k))
      .map(
        k =>
          `<button class="sm alt" data-a="symRx" data-id="${esc(p.id)}" data-k="${k}" title="1 AP of the Symbiont: a d100 added to your ${esc(RNAME[k])} Roll">${esc(RNAME[k])} + Symbiont</button>` +
          `<button class="sm alt" data-a="symRx" data-id="${esc(p.id)}" data-k="${k}" data-solo="1" title="1 AP of the Symbiont: it makes the ${esc(RNAME[k])} Roll for you (d100)">Symbiont's ${esc(RNAME[k])}</button>`
      )
      .join("");
  },
  raw(st, o, r) {
    if (st.roll.symSolo) return [st.roll.symSolo, "the Symbiont's d100"];
  },
  defendResult(st, o, win, p) {
    const d = st.roll.symSolo;
    if (d) return st.id.type === "Enemy" ? d > p.total : d >= p.total;
  },
  always: {
    dice(st, D) {
      if (st.cur && st.cur.symOf) Object.keys(D).forEach(k => (typeof D[k] === "number" ? (D[k] = 100) : 0));
    },
    sync(st) {
      if (!st.cur.symOf) return;
      const h = symHost(st);
      if (!h || !symOK(h) || (symExt(h) ? 1 : 0) !== (st.cur.symT | 0)) {
        if (h && symS(h)) symS(h).ap = st.cur.ap;
        removeTab(st);
        if (ST === st) {
          ST = h || TABS[0] || st;
          C = compute(ST);
        }
        return;
      }
      symFit(st);
      symMoved(h);
    },
    block(st) {
      const h = symHost(st),
        R = st.roll,
        type = R.type || "";
      if (h) {
        if (!symLives(h)) return [SYM, "It is at 0 HP"];
        if (!st.cur.symT && !symS(h).out && !R._rx)
          return [SYM, "It must emerge from an Orifice to perform Any Actions"];
        if (st.cur.symT && !R._rx) {
          if (OFFR.includes(type)) return [SYM, "An External Symbiont makes Reactionary Rolls and Casts Spells"];
          if (rollTargets().some(t => t !== st && t !== h))
            return [SYM, "It can only Cast on Themselves or their Host"];
        }
      }
      const f = symSlave(st);
      if (f && !R._rx) {
        const by = tabOf(f.flags.symSlave);
        if (by && OFFR.includes(type) && rollTargets().some(t => isAlly(t, by)))
          return ["Obedient Slave", "They obey " + tabName(by) + ": no Offensive Rolls against them or their Allies"];
      }
    },
    afterRoll(st) {
      const h = symHost(st);
      if (h && symS(h) && !st.roll._rx) symS(h).actT = h.cur.turn;
    },
    targeted(t, P) {
      if (symHost(t) && !t.cur.symT && P.part === "Main Body") P.part = "Tentacle"; // what is out is its Tentacle
    },
    rollUI(st, rtype) {
      const h = symHost(st) || st,
        s = symRec(h) && symS(h),
        key = st.roll.type || "";
      if (!s || !symOK(h) || !symLives(h)) return "";
      let x = "";
      if (!symPar(h) && (SYM_FEED_ON[s.food] || []).includes(key))
        x += `<div class="shrink"><label>&nbsp;</label>${chk("roll.symFeed", st.roll.symFeed, "The Symbiont Feeds (" + s.food + ") if it lands")}</div>`;
      if (st === h && key === "VIO" && s.beh === "Infector" && symExt(h) && (s.larvae | 0) > 0)
        x += `<div class="shrink"><label>&nbsp;</label>${chk("roll.symLarva", st.roll.symLarva, "Place a Symbiont Larva (" + s.larvae + ")")}</div>`;
      return x;
    },
    send(st, P, t) {
      const h = symHost(st) || st,
        s = symRec(h) && symS(h);
      if (!s || !symOK(h)) return;
      if (st.roll.symFeed && !P.magic && !P.textSpell && !isAlly(h, t) && (SYM_FEED_ON[s.food] || []).includes(P.type))
        P.symFeed = TAB_ID(h);
      if (st === h && st.roll.symLarva && P.type === "VIO" && s.beh === "Infector" && symExt(h) && (s.larvae | 0) > 0) {
        P.symLarva = TAB_ID(h);
        P.noPen = 1;
        P.label += " (Symbiont Larva)";
      }
    },
    landed(A, T, p) {
      if (!T) return; // a single sheet: no target
      const out = [];
      if (p.type === "ATT") (T.cur.larva || []).forEach(q => (q.hit = [...new Set((q.hit || []).concat(TAB_ID(A)))]));
      const h = p.symFeed && tabOf(p.symFeed);
      if (h && symS(h)) {
        const x = symFeed(h, T, 9, 1);
        if (x) out.push(x);
      }
      const b = p.symLarva && tabOf(p.symLarva);
      if (b && symS(b) && (symS(b).larvae | 0) > 0) {
        const hole = Object.keys(SYM_HZ).find(k => SYM_HZ[k] === p.zone),
          x = hole && symLarva(T, TAB_ID(b), hole, 1);
        if (x) {
          symS(b).larvae--;
          out.push(x);
        }
      }
      return out.join(" · ");
    },
    accepted(st, p) {
      const q = p.larva && (st.cur.larva || []).find(z => z.id === p.larva);
      if (!q || (st.incoming || []).includes(p)) return;
      delete p.larva;
      if (q.stage < 5 || p.top) q.stage = Math.min(6, q.stage + 1);
      st.log.unshift({
        title: "Symbiont Larvae",
        body: "Buried deeper in the " + q.hole + ": Stage " + q.stage,
        turn: st.cur.turn,
        t: Date.now()
      });
    },
    ejac: st => symEjac(st),
    turnEnd(st) {
      if (st.cur.symOf) st.cur.symKeep = st.cur.ap;
    },
    battleStart(st) {
      const h = symHost(st);
      if (h && symS(h)) st.cur.ap = symS(h).ap | 0;
    },
    turnStart(st, notes) {
      delete st.cur.symCum;
      // "AP is a finite resource that is not renewed unless they Feed"
      if (st.cur.symOf && st.cur.symKeep != null) {
        st.cur.ap = st.cur.symKeep;
        delete st.cur.symKeep;
      }
      (st.cur.larva || []).slice().forEach(q => {
        if (q.stage < 6) {
          // "Once per Turn, it will make a Violate Roll with a 100 Sized Dice with No Modifiers"
          const r = rnd(100),
            by = tabOf(q.by);
          pushIncoming(st, by || st, {
            type: "VIO",
            label: "Symbiont Larva",
            using: "Symbiont Larva",
            total: r,
            rawRoll: r,
            rawDice: 100,
            pct: r / 100,
            top: r > 80,
            bot: r <= 20,
            zone: SYM_HZ[q.hole],
            noPen: 1,
            oneStage: 1,
            larva: q.id
          });
          notes.push("The Larva in their " + q.hole + " makes a Violate Roll: " + r);
          return;
        }
        const r = rollTotal(st, "RES");
        const f = symSlave(st);
        if (f) st.temps = st.temps.filter(z => z !== f);
        if (r.total >= 80)
          return void notes.push("Symbiont Larva: Resistance " + r.total + " (80 or Greater): they can act this Turn");
        const by = tabOf(q.by);
        addEffect(st, {
          name: "Obedient Slave",
          src: "Symbiont Larva",
          unique: 1,
          flags: { symSlave: q.by },
          note:
            "Obeys " +
            (by ? tabName(by) : "the Larva's parent") +
            " (Resistance " +
            r.total +
            ", 80 or Greater was needed)"
        });
        notes.push(
          "Symbiont Larva: Resistance " +
            r.total +
            ": an Obedient Slave of " +
            (by ? tabName(by) : "its parent") +
            " this Turn"
        );
      });
    },
    // "The Larvae will grow quickly into an adult after a Long Rest"
    rest(st, kind) {
      const q = kind === "long" && (st.cur.larva || []).find(z => z.stage >= 6);
      if (!q) return;
      symDrop(st, q);
      const e = E.find(x => x.n === SYM && x.b === "Body"),
        by = tabOf(q.by);
      if (symRec(st)) return "The Larva is gone: they already have a Symbiont";
      st.chars.push({ id: uid(), key: e.key, tier: by && symExt(by) ? 1 : 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
      return "The Larva grows into an adult: they gain " + SYM;
    },
    trackerUI(st) {
      const h = symHost(st);
      let x = "";
      if (h && symOK(h)) {
        const L = symOpts(h),
          u = st.ui.sym || {};
        x += `<div class="flex" style="flex-wrap:wrap;gap:6px"><b>${esc(symLine(h))}</b>${sel("ui.sym.w", L, L.some(q => q[0] === u.w) ? u.w : (L[0] || [""])[0], 'style="width:auto"')}<input type="number" class="n s" data-bind="ui.sym.n" value="${esc(u.n ?? "")}" placeholder="n" aria-label="How many"><button class="sm primary" data-a="symGo">Do it</button></div>`;
      }
      TABS.filter(t => (t.cur.larva || []).length && (t === st || rangeBetween(st, t) === "Near")).forEach(t =>
        t.cur.larva.forEach(
          q =>
            (x += `<div class="flex"><span class="small">Symbiont Larva in ${t === st ? "your" : esc(tabName(t)) + "'s"} ${esc(q.hole)}: Stage ${q.stage}</span><button class="sm" data-a="symPullOut" data-t="${esc(TAB_ID(t))}" data-id="${esc(q.id)}">Remove (${q.stage >= 5 ? "2 AP, Escape 50+" : "1 AP"})</button></div>`)
        )
      );
      return x;
    }
  }
});
