// ======================= ADVANCED TECHNIQUES: Pyro-, Electro-, Glacio-, Geo-, Aero- and Hydrokinesis =======================
// "Many Elemental Traits use the Target Range Rules of Spells and are capable of Targeting Characters or Items of Any Position, but are
// not Spells themselves": a Neutral Action with one Target drop-down (etOpts): one Character 1 AP, a Group 2 AP, everyone 4 AP.
// Magic immunity doesn't stop them; a Horde needs an AOE (Small, Medium) or an Omni. Each needs its Elemental (data req).
const ET_LOG = (t, title, body) => t.log.unshift({ title, body, turn: t.cur.turn, t: Date.now() });
const etHidden = t => t !== ST && (t.status || []).some(s => s.name === "Hidden");
function etOpts(own) {
  encNormalize();
  const who = TABS.filter(t => t !== ST),
    foe = who.filter(t => !isAlly(t, ST)),
    pal = who.filter(t => isAlly(t, ST)),
    L = (own ? [ST].concat(pal, foe) : foe.concat(pal, ST)).map(t => ["S:" + TAB_ID(t), tabName(t) + " (1 AP)"]);
  ENC.groups.forEach((g, k) => {
    const M = g.members.map(tabOf).filter(Boolean);
    if (!M.length) return;
    L.push(["A:" + g.id, "Group " + (k + 1) + ": " + M.map(tabName).join(", ") + " (2 AP)"]);
    if (M.length > 1 && M.includes(ST))
      L.push(["A:" + g.id + ":x", "Group " + (k + 1) + " except " + tabName(ST) + " (2 AP)"]);
  });
  L.push(["O:", "Everyone (4 AP)"], ["O::x", "Everyone except " + tabName(ST) + " (4 AP)"]);
  return L;
}
function etTgts(v) {
  const [k, id, x] = String(v || "").split(":");
  const g = k === "A" && ENC.groups.find(q => q.id === id);
  const L =
    k === "O"
      ? TABS.slice()
      : k === "A"
        ? g
          ? g.members.map(tabOf).filter(Boolean)
          : []
        : [tabOf(id)].filter(Boolean);
  return { k, gid: id, ap: { S: 1, A: 2, O: 4 }[k] || 1, L: x ? L.filter(t => t !== ST) : L };
}
// why the Technique doesn't reach t
const etStop = (t, T) =>
  etHidden(t)
    ? "Hidden, can't be targeted"
    : isHordeT(t) && t !== ST && !hordeReach(t, { omni: T.k === "O", multi: T.k === "A" }, "fx")
      ? "a Horde, not reached"
      : "";
// one of these Neutral Actions: run(t, i) → text for each Character reached
const etTech = (run, ui, own) => ({
  cost: {},
  ui: () => flSel("tg", etOpts(own), "Target") + (ui ? ui() : ""),
  use(i) {
    const v = i.tg || etOpts(own)[0][0],
      T = etTgts(v);
    if (!T.L.length) return (note("Pick a target."), false);
    if (!flPay(T.ap)) return false;
    return T.L.map(t => tabName(t) + ": " + (etStop(t, T) || run(t, i))).join(" · ") + " · −" + T.ap + " AP";
  }
});
const etHas = (st, el) => hasName(st, el + ": Pure") || hasName(st, el + ": Corrupted");
// "Any Means to Reduce … Damage": an entry or worn piece that lowers, stops or absorbs that Elemental's damage
const etReduces = (st, el) =>
  regFire("elemTaken", st, el, { type: "ATT", part: "Main Body", imbue: [el + ": Pure"] }).some(
    v => v && ((v.x != null && v.x < 1) || v.up)
  );
const etProof = (st, el, own) => etHas(st, own) || etReduces(st, el);
// "Must Have Only … Imbued"
const etOnly = (L, el) => !!L && L.length > 0 && L.every(n => elemOf(n) === el);
const etCD = st => (computeFor(st).cd || {}).max | 0;
const etPartsOf = t => computeFor(t).parts.map(p => p.n);

// ---- a Guaranteed Elemental Status Effect (no roll, no Resistance); all: on every Body Part (s.parts), for Frigid / Chilled
function etStatus(t, n, all) {
  const P = all ? etPartsOf(t).filter(p => !immuneAt(t, n, p)) : [],
    im = immuneTo(t, n) || (all ? (P.length ? "" : "every Body Part") : immuneAt(t, n, "Main Body"));
  if (im) return n + ": immune (" + im + ")";
  let s = t.status.find(x => x.name === n);
  if (!s) {
    asTab(t, () => addStatus(n));
    s = t.status.find(x => x.name === n);
    if (!s) return n + " prevented";
  } else s.turns = STATUS[n].turns;
  if (all) s.parts = P;
  return n + " inflicted" + (all ? " on " + (P.length === etPartsOf(t).length ? "every Body Part" : P.join(", ")) : "");
}
const etDrop = (t, L) => {
  const d = dropStatus(t, L);
  return d.length ? " · " + d.join(", ") + " removed" : "";
};
const etPick = (k, L, label) => () => flSel(k, L, label);

// ---- toggles for 0 AP, Once per Turn: Microwave, Frostbite (o.fieldOn: on; o.fieldT: the Turn it was turned on)
const etFieldOf = (st, n) => {
  const o = recOf(st, n);
  return o && o.fieldOn && !defeatedNow(st) ? o : null;
};
const etToggle = n => ({
  cost: {},
  once: "turn",
  ui: () => {
    const o = recOf(ST, n) || {};
    return `<span class="chip">${o.fieldOn ? "On" : "Off"}</span>`;
  },
  use() {
    const o = recOf(ST, n);
    if (!o) return false;
    o.fieldOn = o.fieldOn ? 0 : 1;
    o.fieldT = ST.cur.turn | 0;
    return o.fieldOn ? "on: every Near Character is in range" : "off";
  }
});
// whose n reaches st now (its own user included when self)
const etFields = (st, n, self) =>
  TABS.filter(a => etFieldOf(a, n) && (a === st ? self : rangeBetween(a, st) === "Near"));

// ================= Pyrokinesis
REG("Heat Wave", {
  order: 40,
  ability: etTech(
    (t, i) => etStatus(t, i.st || "Mana Burn") + etDrop(t, ["Frigid", "Chilled"]),
    etPick("st", ["Mana Burn", "Flushed"], "Status Effect")
  )
});
// the Ice on a limb (boundBy.ice): Superionic Ice is Immune to Incendium and Microwave
const iceOn = (t, l) => !!t.bound[l] && !!((t.boundBy || {})[l] || {}).ice;
const iceSuper = (t, l) => iceOn(t, l) && !!t.boundBy[l].superI;
function etThaw(t) {
  const L = Object.keys(t.boundBy || {}).filter(l => iceOn(t, l) && !iceSuper(t, l)),
    F = fxList(t).filter(e => /^Glacialis( |:|$)/.test(e.name || ""));
  L.forEach(l => freeLimb(t, l));
  F.forEach(e => removeEffect(t, e.id));
  const out = L.map(l => "Ice off the " + l)
    .concat([...new Set(F.map(e => e.name))].map(n => n + " removed"))
    .concat(dropStatus(t, ["Frigid", "Chilled"]).map(n => n + " removed"));
  return out.join(" · ");
}
REG("Microwave", {
  order: 40,
  ability: etToggle("Microwave"),
  always: {
    // "Removed after 1 Turn": at the end of a Turn spent in range (its user: not the Turn it was turned on)
    turnEnd(st, notes) {
      if (!etFields(st, "Microwave", true).some(a => a !== st || recOf(a, "Microwave").fieldT < (st.cur.turn | 0)))
        return;
      const x = etThaw(st);
      if (x) notes.push("Microwave: " + x);
    },
    battleEnd(st) {
      ["Microwave", "Frostbite"].forEach(n => {
        const o = recOf(st, n);
        if (o) delete o.fieldOn;
      });
    }
  }
});
REG("Sun Spot", {
  order: 40,
  always: {
    // Max Total CD − 80 off their Struggle and Resistance Rolls (cur.sunPen, read by the modifiers)
    sync(st) {
      const L = etFields(st, "Microwave").filter(a => hasName(a, "Sun Spot")),
        n = L.length ? Math.max(0, etCD(st) - 80) : 0;
      if (n && !etProof(st, "Incendium", "Glacialis")) st.cur.sunPen = n;
      else delete st.cur.sunPen;
    },
    mods: st =>
      st.cur.sunPen ? ["STR", "RES"].map(k => [k, -st.cur.sunPen, "Sun Spot (Max Total CD − 80)"]) : undefined
  }
});
// ---- Desertification: fluids in their Inventory do nothing any more (o.dryUp), Milk they carry is worthless; Dry Ejaculations for 2 Turns
const isFluid = o => {
  const e = BYKEY[o.key];
  return !!e && (!!o.vial || (e.n === "Consumable Connoisseur" && !consTier(o).solid) || /^Milk/.test(e.n));
};
const dryEjac = st => !!fxFlag(st, "dryEj");
function desertify(t) {
  const out = [];
  const I = t.cur.imbued || {};
  let k = 0;
  for (const a in I) {
    const n = I[a].filter(x => elemOf(x) !== "Nympha");
    k += I[a].length - n.length;
    I[a] = n;
  }
  if (k) out.push("Nympha Imbuements removed");
  if (etHas(t, "Glacialis")) out.push("their Liquids are Immune (Glacialis)");
  else {
    const L = (t.items || []).filter(o => isFluid(o) && !o.dryUp);
    L.forEach(o => (o.dryUp = 1));
    if (L.length) out.push(L.map(itemName).join(", ") + " useless");
    const kept = (t.items || []).reduce((a, o) => a + (o.th && o.th.k === "milk" ? o.mj | 0 : 0), 0),
      mj = trkGet(t, "mj") | 0;
    if (mj > kept && !hasName(t, "Cold Storage")) {
      trk(t).mj = kept;
      out.push(mj - kept + " MJ of Milk useless");
    }
  }
  addEffect(t, {
    name: "Desertification",
    src: tabName(ST),
    unique: 1,
    turns: 2,
    flags: { dryEj: 1 },
    note: "Dry Ejaculation: PP and Damage as usual, but no Semen and no Sensitivity Penalties"
  });
  return out.concat("Dry Ejaculations for 2 Turns").join(" · ");
}
REG("Desertification", {
  order: 40,
  ability: etTech(desertify),
  always: { sensPenalty: (st, mods) => (dryEjac(st) && st.roll.zone === "CK" ? null : mods) }
});
// ---- Explosive Power: a Power cast with only Incendium Imbued, ×6 Damage for ×3 Mana (roll.expPow)
const expOn = () => {
  if (!ST || !ST.roll.expPow || !hasName(ST, "Explosive Power")) return false;
  const k = ST.roll.type || "";
  return (/^SPELL:/.test(k) || k === "SR:Energy Blast") && etOnly(activeImbues("ATT"), "Incendium");
};
REG("Explosive Power", {
  order: 40,
  notSpell: 1, // a Trait for Spells, not a Spell
  rollUI(st, o, k) {
    const pw =
      (/^SPELL:/.test(k) && /Power/.test(st.roll.spMode || "")) || (k === "SR:Energy Blast" && ebMode() === "Power");
    return pw && etOnly(activeImbues("ATT"), "Incendium")
      ? chk("roll.expPow", st.roll.expPow, "Explosive Power: Damage ×6, Mana ×3")
      : "";
  }
});
// ---- Super Heated: a Deadly Shape's drawbacks don't count while the Attack is Imbued with only Incendium (p.dsHot, reg/mods-items.js)
REG("Super Heated", {
  order: 41,
  send(st, o, P) {
    if (P.ds && P.type === "ATT" && etOnly(P.imbue, "Incendium")) P.dsHot = 1;
  }
});
// ---- Hot Blooded: "Anything that Cost SP will be Halved (Rounded Down)"
const spCut = (st, n) => (n > 0 && hasName(st, "Hot Blooded") ? fl(n / 2) : n);
// ---- True … Maniplation: their Prime weighs nothing and never runs out (reg/item-followups.js, Tria Prima)
const PRIME_TRAIT = {
  soul: "True 🜍 Maniplation",
  spirit: "True ☿ Maniplation",
  body: "True 🜔 Maniplation"
};
const primeTrue = (st, o) => !!st && !!o && hasName(st, PRIME_TRAIT[o.prime || "soul"]);
REG("True 🜍 Maniplation", {
  order: 40,
  always: {
    itemWeightX: (st, f, o) => (o && (BYKEY[o.key] || {}).n === "Tria Prima" && primeTrue(st, o) ? 0 : f)
  }
});

// ================= Electrokinesis
// what draws Fulgur: a Metal or High Tech Item (o.metal: ticked on its row), a Body Part it is Equipped to, the Main Body of a Wet
// Character, Superionic Ice, a Cybernetic Body Part, any part of a Metallic Frame, anything with a Positive Charge
const METAL_RE = /Steel|Metal|Iron|Chain|Handcuff|Tin Can|Coin|Dagger|Sword|Blade/i;
function isMetal(o) {
  const e = BYKEY[(o || {}).key];
  if (!e) return false;
  if (o.metal != null) return !!o.metal;
  const m = modOn(o, "Material Conversion");
  if (m && m.material) return m.material === "Metal";
  return METAL_RE.test(o.label || e.n);
}
const isTech = o => ((BYKEY[(o || {}).key] || {}).s || "") === "High Tech";
const posCharge = t => !!t && (charged(t) || {}).sign === "+";
const drawsItem = (t, o) =>
  !!o && (isMetal(o) || isTech(o) || posCharge(t) || !!(o.superI && elemItem(t, o, "Glacialis")));
const elemItem = (t, o, el) => (((t.cur || {}).imbued || {})["ITEM:" + o.id] || []).some(n => elemOf(n) === el);
function drawsPart(t, part) {
  if (posCharge(t) || hasName(t, "Metallic Frame") || cyPart(t, part) || iceSuper(t, part)) return true;
  if (part === "Main Body" && t.status.some(s => s.name === "Wet")) return true;
  if ((t.clothes || []).some(c => c.eq !== false && modOn(c, "Power Armor Upgrade") && clothCovers(c, part)))
    return true;
  return (t.items || []).some(
    o => itemActive(o) && (isMetal(o) || isTech(o)) && (slotParts(o.slot) || []).includes(part)
  );
}
const drawsAny = t =>
  etPartsOf(t).some(p => drawsPart(t, p)) || (t.items || []).some(o => !o.stored && !o.hidden && drawsItem(t, o));
// what the roll set up now is aimed at: {part} or {item}
function etAim(t) {
  const R = ST.roll,
    k = R.type;
  if (R.vsAim === "item") {
    if (/^goo:/.test(R.vsItem || "")) return { part: R.vsItem.slice(4) };
    return { item: (t.items || []).find(o => o.id === R.vsItem) };
  }
  return { part: (k === "LEW" ? ZONE_PART[R.vsZone || R.zone] : R.vsPart) || "Main Body" };
}
const aimDraws = (t, a) => (a.item ? drawsItem(t, a.item) : !!a.part && drawsPart(t, a.part));
const fulRoll = P => !!P && ["ATT", "SPELL", "LEW"].includes(P.type) && etOnly(P.imbue, "Fulgur");
const fulNow = () => {
  const k = /^SPELL:|^SR:/.test(ST.roll.type || "") ? "ATT" : ST.roll.type;
  return ["ATT", "LEW", "GRA", "VIO", "CUR"].includes(k) && etOnly(activeImbues(k), "Fulgur");
};
REG("Path of Least Resistance", {
  order: 40,
  block(st) {
    if (rollMode() !== "single" || !fulNow()) return;
    const [t] = rollTargets();
    if (!t || t === st || aimDraws(t, etAim(t))) return;
    if (drawsAny(t))
      return [
        "Path of Least Resistance",
        tabName(t) + " has something that draws Fulgur: it can't be aimed at anything else"
      ];
    const x = TABS.find(q => q !== t && q !== st && rangeBetween(q, t) === "Near" && drawsAny(q));
    if (x) return ["Path of Least Resistance", tabName(x) + ", Near " + tabName(t) + ", draws the Fulgur instead"];
  },
  send(st, o, P, t) {
    if (!t || !etOnly(P.imbue, "Fulgur") || !OFFR.concat("SPELL").includes(P.type)) return;
    const a = P.item
      ? { item: (t.items || []).find(x => x.id === P.item.id) }
      : { part: P.zone && P.type !== "ATT" ? ZONE_PART[P.zone] : P.part };
    if (P.item && /^goo:/.test(P.item.id || "")) {
      delete a.item;
      a.part = P.item.id.slice(4);
    }
    if (!aimDraws(t, a)) return;
    P.undodge = 1;
    P.def = [];
    P.label += " (Path of Least Resistance: automatic success)";
  }
});
// the Metal tick on Item rows, while anyone here has Path of Least Resistance
const metalTick = (o, i) =>
  TABS.some(t => hasName(t, "Path of Least Resistance")) && !isTech(o)
    ? chk("items." + i + ".metal", isMetal(o), "Metal")
    : "";
// ---- Complete Circuit: the other Body Parts take the same hit × 1 Airborne, ÷ 2 Floating, ÷ 4 Grounded, ÷ 8 Subsurface
const CIRCUIT = { Airborne: 1, Floating: 2, Grounded: 4, Subsurface: 8 };
REG("Complete Circuit", {
  order: 40,
  landed(st, o, T, p) {
    if (!T || !fulRoll(p) || p.multi || p.multiParts || p.item || p.cloth) return "";
    const div = CIRCUIT[elevOf(T)];
    if (p.type === "LEW")
      return asTab(T, () =>
        exposedZones(T, "LEW")
          .filter(z => z !== p.zone)
          .map(z =>
            IMBUE["Fulgur: Corrupted"].land(Object.assign({}, p, { zone: z, dmgPot: fl((p.dmgPot | 0) / div) }))
          )
          .filter(x => x && !/no negative/.test(x))
          .map(x => "Complete Circuit: " + x)
          .join(" · ")
      );
    const d = fl((p.dmg | 0) / div),
      L = etPartsOf(T).filter(x => x !== (p.part || "Main Body"));
    if (d < 1 || !L.length) return "";
    L.forEach(x => (T.hp[x] = Math.max(0, computeFor(T).hpOf(x) - (dvSafe(T, x) ? 0 : d))));
    return (
      "Complete Circuit: −" + d + " HP to every other Body Part" + (div > 1 ? " (÷" + div + ", " + elevOf(T) + ")" : "")
    );
  }
});
REG("Strike Down", {
  order: 41,
  landed: (st, o, T, p) => (T && fulRoll(p) && elevOf(T) === "Airborne" ? freefallStart(T, "Strike Down") : "")
});
// ---- Generator: Power Armor and a Mech roll without Mana (reg/tech.js techCharge); a Spell cast from a High Tech Item costs none
REG("Generator", {
  order: 40,
  manaCost(st, o, v, c, spell) {
    const r =
        spell && /^TSPELL:/.test(st.roll.type || "") && itemTraitRecs(st).find(x => "TSPELL:" + x.id === st.roll.type),
      it = r && (st.items || []).find(x => x.id === (r.item || {}).id);
    return it && isTech(it) ? 0 : v;
  }
});
const genFree = st => hasName(st, "Generator");
// Battery Charge: up to six Charges held instead of three
const chargeMax = t => (hasName(t, "Battery Charge") ? 6 : 3);
// ---- Ghost In The Machine: High Tech at 0 ID works again (o.ghost), or a machine Character ignores every Zero HP Consequence (flag
// ghost); more Damage goes into the negatives (o.od < 0, cur.ghostNeg); it ends with the battle
const GHOST_BODY = [
  "Cybernetics",
  "Metallic Frame",
  "Refined Automatonic Pacification Equipment (R.A.P.E)",
  "Transformative Mech Suit"
];
const ghostBody = t => GHOST_BODY.some(n => hasName(t, n)) || !!tcTechForm(t) || computeFor(t).cyber.total > 0;
const ghostOn = t => !!fxFlag(t, "ghost");
const ghostDebt = t => Object.values(t.cur.ghostNeg || {}).some(n => n > 0);
function ghostOpts() {
  return TABS.filter(t => !etHidden(t)).flatMap(t =>
    (ghostBody(t) && !ghostOn(t) && !ghostDebt(t)
      ? [["C:" + TAB_ID(t), tabName(t) + ": Zero HP Consequences"]]
      : []
    ).concat(
      (t.items || [])
        .filter(o => isTech(o) && o.od != null && (o.od | 0) === 0 && !o.ghost)
        .map(o => ["I:" + TAB_ID(t) + ":" + o.id, tabName(t) + "'s " + itemName(o)])
    )
  );
}
REG("Ghost In The Machine", {
  order: 40,
  ability: {
    cost: { AP: 1 },
    ok: () =>
      ghostOpts().length
        ? ""
        : "Needs a High Tech Item at 0 ID, or a Character with Cybernetics, a Metallic Frame or another machine body",
    ui: () => flSel("g", ghostOpts(), "What to keep running"),
    use(i) {
      const v = i.g || (ghostOpts()[0] || [""])[0],
        [k, id, it] = v.split(":"),
        t = tabOf(id);
      if (!t || !ghostOpts().some(x => x[0] === v)) return false;
      if (k === "C") {
        addEffect(t, {
          name: "Ghost In The Machine",
          src: tabName(ST),
          unique: 1,
          flags: { ghost: 1 },
          note: "Every Zero HP Body Part Consequence Negated until the battle ends; further Damage pushes the Body Part into the Negatives"
        });
        return tabName(t) + " ignores every Zero HP Body Part Consequence until the battle ends";
      }
      const o = t.items.find(x => x.id === it);
      o.ghost = 1;
      o.broken = 0;
      return tabName(t) + "'s " + itemName(o) + " works at 0 ID until the battle ends";
    }
  },
  always: {
    // before the hit comes off: what goes past 0 HP
    damaged(st, r, p, part) {
      const P = part || "Main Body",
        over = ghostOn(st) ? (r.d | 0) - Math.max(0, computeFor(st).hpOf(P)) : 0;
      if (over > 0) {
        const N = (st.cur.ghostNeg = st.cur.ghostNeg || {});
        N[P] = (N[P] | 0) + over;
        r.txt += "Ghost In The Machine: " + P + " at −" + N[P] + " HP · ";
      }
      return r;
    },
    defeatAt: st => (ghostOn(st) && !st.cur.coffin && !petrifiedAt(st, "Head") ? "no" : undefined),
    battleEnd(st) {
      fxList(st)
        .filter(e => e.flags && e.flags.ghost)
        .forEach(e => removeEffect(st, e.id));
      (st.items || []).forEach(o => {
        if (!o.ghost) return;
        delete o.ghost;
        if ((o.od | 0) <= 0) {
          o.broken = 1;
          o.eq = false;
        }
      });
    }
  }
});
// ---- Hyper Impulse: Dice +100 on every Offensive and Reactionary Roll but Sensitivity; each Roll costs 10 True Damage to every Body Part
const HYPER_K = ["ATT", "GRA", "LEW", "VIO", "CUR", "EVA", "ESC", "STR", "RES", "BAR"];
function hyperHit(st) {
  if (!fxFlag(st, "hyperI")) return "";
  etPartsOf(st).forEach(p => trueHit(st, p, 10, "Hyper Impulse"));
  return "Hyper Impulse: 10 True Damage to every Body Part";
}
REG("Hyper Impulse", {
  order: 40,
  ability: {
    cost: { AP: 1 },
    ui: () =>
      flSel(
        "tg",
        etOpts(1).filter(x => /^S:/.test(x[0])),
        "Target"
      ),
    use(i) {
      const t = tabOf(String(i.tg || "").slice(2)) || ST;
      if (etHidden(t)) return (note(tabName(t) + " is Hidden."), false);
      addEffect(t, {
        name: "Hyper Impulse",
        src: tabName(ST),
        unique: 1,
        turns: 1,
        flags: { hyperI: 1 },
        note: "Dice +100 on every Offensive and Reactionary Roll except Sensitivity; every Roll inflicts 10 True Damage to all their Body Parts"
      });
      return tabName(t) + ": Dice +100 for 1 Turn";
    }
  },
  always: {
    dice(st, D) {
      if (fxFlag(st, "hyperI")) HYPER_K.forEach(k => D[k] && (D[k] += 100));
    },
    afterRoll(st, res) {
      if (st.roll.type !== "SEN") hyperHit(st);
    }
  }
});
// ---- Twitch: make them do one Physical Action, or Disable one Reactionary Action; a Struggle Roll of at least its Roll Strength stops it
const TWITCH = [25, 50, 75, 0];
const TWITCH_DO = { ATT: "Attack", GRA: "Grapple", LEW: "Lewd", VIO: "Violate" },
  TWITCH_NO = { EVA: "Evasion", ESC: "Escape", STR: "Struggle", RES: "Resistance", BAR: "Mana Barrier" };
function forceRoll(t, k, vs) {
  return asTab(t, () => {
    const R = ST.roll,
      keep = JSON.parse(JSON.stringify(R)),
      was = ST.log[0];
    Object.assign(R, {
      type: k,
      vs: TAB_ID(vs),
      autoAP: false,
      weapon: "",
      peUse: "",
      vsAim: "",
      vsPart: "Main Body",
      counter: null
    });
    doCombatRoll();
    const c = ST.roll.lastC;
    ST.roll = Object.assign(keep, { lastC: c });
    return ST.log[0] !== was ? ST.log[0].title : "no Roll was possible";
  });
}
REG("Twitch", {
  order: 40,
  ability: {
    cost: {},
    ui: () =>
      flSel(
        "tg",
        etOpts()
          .filter(x => /^S:/.test(x[0]) && x[0] !== "S:" + TAB_ID(ST))
          .map(x => [x[0], x[1].replace(" (1 AP)", "")]),
        "Target"
      ) +
      flSel(
        "ap",
        TWITCH.map((s, i) => [String(i + 1), i + 1 + " AP: " + (s ? "Strength " + s : "guaranteed")]),
        "AP"
      ) +
      flSel(
        "act",
        Object.entries(TWITCH_NO)
          .map(([k, n]) => ["-" + k, "Disable " + n])
          .concat(Object.entries(TWITCH_DO).map(([k, n]) => ["+" + k, "Force: " + n])),
        "Action"
      ) +
      flSel(
        "on",
        TABS.map(t => [TAB_ID(t), "aimed at " + tabName(t)]),
        "Target of the forced Action"
      ),
    use(i) {
      const t = tabOf(String(i.tg || "").slice(2)),
        n = Math.max(1, Math.min(4, +i.ap || 1)),
        a = i.act || "-EVA",
        k = a.slice(1),
        str = TWITCH[n - 1];
      if (!t || t === ST) return (note("Pick a target."), false);
      if (etHidden(t)) return (note(tabName(t) + " is Hidden."), false);
      const on = tabOf(i.on) || ST;
      if (a[0] === "+" && on === t) return (note("Pick someone else for the forced Action."), false);
      if (!flPay(n)) return false;
      if (str && !computeFor(t).dice.disabled.has("STR")) {
        const r = asTab(t, () => rollTotal(ST, "STR").total);
        hyperHit(t);
        ET_LOG(t, "Twitch: Struggle " + r + " vs " + str, r >= str ? "held still" : "failed");
        if (r >= str) return tabName(t) + " held still (Struggle " + r + " vs " + str + ") · −" + n + " AP";
      }
      if (a[0] === "-") {
        addEffect(t, { name: "Twitch", src: tabName(ST), turns: 1, dis: [k], note: TWITCH_NO[k] + " Disabled" });
        return tabName(t) + "'s " + TWITCH_NO[k] + " Disabled for 1 Turn · −" + n + " AP";
      }
      return (
        tabName(t) + " forced to " + TWITCH_DO[k] + " " + tabName(on) + " (" + forceRoll(t, k, on) + ") · −" + n + " AP"
      );
    }
  }
});

// ================= Glaciokinesis
REG("Cold Front", {
  order: 40,
  ability: etTech(
    (t, i) => etStatus(t, i.st || "Frigid", 1) + etDrop(t, ["Mana Burn", "Flushed"]),
    etPick("st", ["Frigid", "Chilled"], "Status Effect")
  )
});
// the Body Parts Frigid or Chilled now (s.parts; one added by hand without a part: all of them)
const frozenParts = st => {
  const L = (st.status || []).filter(s => ["Frigid", "Chilled"].includes(s.name));
  return L.some(s => !s.parts) ? etPartsOf(st) : [...new Set(L.flatMap(s => s.parts))];
};
const POP_ORDER = ["Right Arm", "Left Arm", "Right Leg", "Left Leg"];
const popParts = t =>
  etPartsOf(t)
    .filter(p => !t.bound[p])
    .sort((a, b) => ((POP_ORDER.indexOf(a) + 99) % 99) - ((POP_ORDER.indexOf(b) + 99) % 99));
function iceBind(t, part, by, str, od) {
  const x = superIceOn(by) ? 2 : 1;
  t.bound[part] = true;
  (t.boundStr = t.boundStr || {})[part] = str * x;
  (t.boundBy = t.boundBy || {})[part] = {
    by: TAB_ID(by),
    name: "Ice",
    ice: { hp: od * x },
    od: od * x,
    odMax: od * x,
    ...(x > 1 ? { superI: 1 } : {})
  };
  return heldBoundDrop(t, part);
}
REG("Frostbite", {
  order: 40,
  ability: etToggle("Frostbite"),
  always: {
    // Held Items on a Frigid or Chilled Body Part can't be used while in range (o.frz: reg/core.js itemActive)
    sync(st) {
      const on = etFields(st, "Frostbite").length > 0;
      if (!on && !(st.items || []).some(o => o.frz)) return;
      const F = on ? frozenParts(st) : [];
      (st.items || []).forEach(o => {
        if (F.length && o.eq && isHeldItem(o) && slotParts(o.slot).some(p => F.includes(p))) o.frz = 1;
        else delete o.frz;
      });
    }
  }
});
REG("Popsicle", {
  order: 40,
  entryUI(st, o, list, i) {
    const L = [...new Set(["", ...TABS.filter(t => t !== st).flatMap(etPartsOf)])];
    return `<label class="inline">Encase ${sel(
      list + "." + i + ".popAt",
      L.map(p => [p, p || "the first free limb"]),
      o.popAt || "",
      'style="width:auto"'
    )}</label>`;
  },
  always: {
    turnStart(st, notes) {
      etFields(st, "Frostbite")
        .filter(a => hasName(a, "Popsicle"))
        .forEach(a => {
          const n = 360 - 2 * etCD(st),
            L = popParts(st),
            w = (recOf(a, "Popsicle") || {}).popAt;
          if (n <= 0 || !L.length || etProof(st, "Glacialis", "Incendium")) return;
          const p = L.includes(w) ? w : L[0];
          notes.push(
            "Popsicle: " +
              p +
              " encased in Ice (Strength and OD " +
              n * (superIceOn(a) ? 2 : 1) +
              ")" +
              iceBind(st, p, a, n, n)
          );
        });
    }
  }
});
// ---- Frozen Coffin: Defeated while every Limb is Bound with Ice (cur.coffin)
const allIced = t => {
  const L = etPartsOf(t).filter(p => LIMB_RE.test(p));
  return L.length > 0 && L.every(p => iceOn(t, p));
};
REG("Frozen Coffin", {
  order: 40,
  ability: etTech(t => {
    if (!allIced(t)) return "not all of their Limbs are Bound with Ice";
    t.cur.coffin = 1;
    return "entombed, Instant Defeat until a Limb is freed";
  }),
  always: {
    sync(st) {
      if (st.cur.coffin && !allIced(st)) delete st.cur.coffin;
    },
    defeatAt: st => (st.cur.coffin && allIced(st) ? "yes" : undefined)
  }
});
// ---- Permafrost: every AP Cost of a Subsurface Character doubled, for the battle (ENC.perma)
const permaX = st => (ENC.perma && elevOf(st) === "Subsurface" ? 2 : 1);
REG("Permafrost", {
  order: 40,
  ability: {
    cost: { AP: 4 },
    ok: () => (ENC.perma ? "The ground is already frozen" : ""),
    use() {
      ENC.perma = 1;
      return "the Earth below is frozen: every AP Cost doubled for Subsurface Characters until the battle ends";
    }
  },
  always: {
    battleEnd() {
      delete ENC.perma;
    }
  }
});
// ---- Superionic Ice (o.off: turned off): their Ice and the Items they Imbue with Glacialis have ×2 OD (Ice: ×2 Strength too), are Immune
// to Incendium, and break at a single point of Fulgur Damage
const superIceOn = st => {
  const o = st && recOf(st, "Superionic Ice");
  return !!o && !o.supOff;
};
REG("Superionic Ice", {
  noAbil: 1,
  order: 40,
  entryUI: (st, o, list, i) => chk(list + "." + i + ".supOff", o.supOff, "Use regular Ice instead"),
  always: {
    battleEnd(st) {
      (st.items || []).forEach(o => {
        if (!o.superI) return;
        delete o.superI;
        const mx = itemProps(BYKEY[o.key], o).od;
        if (o.od != null && o.od > mx) o.od = mx;
      });
    }
  }
});
function superImbue(st, act, L) {
  const o = superIceOn(st) && (L || []).some(n => elemOf(n) === "Glacialis") && actItem(act);
  if (!o || o.superI) return "";
  const mx = itemProps(BYKEY[o.key], o).od | 0;
  o.superI = 1;
  if (o.od != null) o.od += mx;
  return " · Superionic Ice: OD ×2";
}
// ---- Icy Coating: +4 Damage Negation, 3 Turns or until Direct Damage; stacks
REG("Icy Coating", {
  order: 40,
  ability: etTech(
    t => {
      addEffect(t, {
        name: "Icy Coating",
        src: tabName(ST),
        turns: 3,
        mods: { DNEG: 4 },
        flags: { icy: 1 },
        note: "+4 DN until Direct Damage"
      });
      const n = fxList(t).filter(e => e.flags && e.flags.icy).length;
      return "+4 DN for 3 Turns" + (n > 1 ? " (" + n + " stacked)" : "");
    },
    null,
    1
  ),
  always: {
    hurt(st, p, part, dealt) {
      const L = fxList(st).filter(e => e.flags && e.flags.icy);
      if (!(dealt > 0) || !L.length) return "";
      L.forEach(e => removeEffect(st, e.id));
      return "the Icy Coating breaks";
    }
  }
});
