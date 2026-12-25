// ======================= ADVANCED TECHNIQUES: Pyro-, Electro-, Glacio-, Geo-, Aero- and Hydrokinesis =======================
// "Many Elemental Traits use the Target Range Rules of Spells and are capable of Targeting Characters or Items of Any Position, but are
// not Spells themselves": a Neutral Action with one Target drop-down (etOpts): one Character 1 AP, a Group 2 AP, everyone 4 AP.
// Immunity to Magic stops them (magicOff; user 2026-12-25); a Horde needs an AOE (Small, Medium) or an Omni. Each needs its Elemental (data req).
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
    : magicOff(t)
      ? "unaffected (" + magicOff(t) + ")"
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
// the Status Effects the caster's own version of the Element gives (user 2026-12-25): Pure the first, Corrupted the second; with
// both versions they pick
const elStList = (el, pure, corr) => {
  const p = hasName(ST, el + ": Pure"),
    c = hasName(ST, el + ": Corrupted");
  return p === c ? [pure, corr] : [p ? pure : corr];
};
const elStPick = (...a) => flSel("st", elStList(...a), "Status Effect");
const elStOf = (i, ...a) => {
  const L = elStList(...a);
  return L.includes(i.st) ? i.st : L[0];
};
const HEAT_ST = ["Incendium", "Mana Burn", "Flushed"],
  COLD_ST = ["Glacialis", "Frigid", "Chilled"],
  THIN_ST = ["Ventus", "Lightheaded", "Airhead"],
  RAIN_ST = ["Nympha", "Wet", "Thirsty"];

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
  magicOff(st) ? [] : TABS.filter(a => etFieldOf(a, n) && (a === st ? self : rangeBetween(a, st) === "Near"));

// ================= Pyrokinesis
REG("Heat Wave", {
  order: 40,
  ability: etTech(
    (t, i) => etStatus(t, elStOf(i, ...HEAT_ST)) + etDrop(t, ["Frigid", "Chilled"]),
    () => elStPick(...HEAT_ST)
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
  !!o && !magicOff(t) && (isMetal(o) || isTech(o) || posCharge(t) || !!(o.superI && elemItem(t, o, "Glacialis")));
const elemItem = (t, o, el) => (((t.cur || {}).imbued || {})["ITEM:" + o.id] || []).some(n => elemOf(n) === el);
function drawsPart(t, part) {
  if (magicOff(t)) return false;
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
    if (!T || magicOff(T) || !fulRoll(p) || p.multi || p.multiParts || p.item || p.cloth) return "";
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
  landed: (st, o, T, p) =>
    T && !magicOff(T) && fulRoll(p) && elevOf(T) === "Airborne" ? freefallStart(T, "Strike Down") : ""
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
// ---- Ghost In The Machine: High Tech at 0 ID works again (o.ghost), or a machine Character ignores every Zero HP Consequence, the
// Main Body's too (user 2026-12-25) (flag ghost); more Damage goes into the negatives (o.od < 0, cur.ghostNeg); it ends with the battle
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
  return TABS.filter(t => !etHidden(t) && !magicOff(t)).flatMap(t =>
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
      if (st.cur.ghostNeg) delete st.cur.ghostNeg["Main Body"]; // the End of Battle leaves it with at least 1 HP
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
      if (magicOff(t)) return (note(tabName(t) + " is unaffected (" + magicOff(t) + ")."), false);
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
      if (magicOff(t)) return (note(tabName(t) + " is unaffected (" + magicOff(t) + ")."), false);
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
    (t, i) => etStatus(t, elStOf(i, ...COLD_ST), 1) + etDrop(t, ["Mana Burn", "Flushed"]),
    () => elStPick(...COLD_ST)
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
  tipNote: "Ice OD is 360 − Max Total CD; Ice Bound Strength is half of that",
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
          const n = 360 - etCD(st), // the Ice's OD; its Strength is half (user 2026-12-25; the book prints 360 - CD x 2 for both)
            x = superIceOn(a) ? 2 : 1,
            L = popParts(st),
            w = (recOf(a, "Popsicle") || {}).popAt;
          if (n <= 0 || !L.length || etProof(st, "Glacialis", "Incendium")) return;
          const p = L.includes(w) ? w : L[0];
          notes.push(
            "Popsicle: " +
              p +
              " encased in Ice (Strength " +
              fl(n / 2) * x +
              ", OD " +
              n * x +
              ")" +
              iceBind(st, p, a, fl(n / 2), n)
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
const permaX = st => (ENC.perma && elevOf(st) === "Subsurface" && !magicOff(st) ? 2 : 1);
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
// ---- Icy Coating: +4 Damage Negation, 3 Turns or until Direct Damage; stacks, and one hit breaks them all (user 2026-12-25)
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

// ================= Geokinesis
const onEarth = st => elevOf(st) === "Grounded",
  inEarth = st => ["Grounded", "Subsurface"].includes(elevOf(st));
const trapName = tr => tr.kind || "a Trap";
// the piles of dropped Items a Technique reaches: a Group's, or everyone's; a single Target's Position isn't one
const etPiles = T =>
  (T.k === "O" ? Object.keys(ENC.piles || {}) : T.k === "A" ? [T.gid] : []).flatMap(g => (ENC.piles || {})[g] || []);
const digList = () =>
  (ENC.traps || []).map(tr => [
    "T:" + tr.id,
    trapName(tr) + " on " + groupLabel(ENC.groups.find(g => g.id === tr.group) || { id: "?" }) + " (1 AP)"
  ]);
const pileList = f =>
  Object.values(ENC.piles || {})
    .flat()
    .filter(f)
    .map(x => ["D:" + x.o.id, itemName(x.o) + ", dropped (1 AP)"]);
const pileById = id =>
  Object.values(ENC.piles || {})
    .flat()
    .find(x => x.o.id === id);
// Sinkhole and Unearth also take a dropped Item (or a Trap) as their Target
const earthTech = (run, item, extra, stop) => ({
  cost: {},
  ui: () => flSel("tg", etOpts().concat(extra()), "Target"),
  use(i) {
    const v = i.tg || etOpts()[0][0];
    if (v[0] === "D" || v[0] === "T") {
      const x = v[0] === "D" ? pileById(v.slice(2)) : (ENC.traps || []).find(t => t.id === v.slice(2));
      if (!x || !flPay(1)) return false;
      if (v[0] === "D") return itemName(x.o) + ": " + item(x) + " · −1 AP";
      ENC.traps = ENC.traps.filter(t => t !== x);
      return trapName(x) + " swallowed · −1 AP";
    }
    const T = etTgts(v);
    if (!T.L.length) return (note("Pick a target."), false);
    if (!flPay(T.ap)) return false;
    const out = T.L.map(t => tabName(t) + ": " + ((stop || etStop)(t, T) || run(t)));
    etPiles(T).forEach(x => {
      const r = item(x);
      if (r) out.push(itemName(x.o) + ": " + r);
    });
    if (item === sinkItem && T.k !== "S") {
      const G = T.k === "O" ? null : T.gid,
        L = (ENC.traps || []).filter(t => !G || t.group === G);
      ENC.traps = (ENC.traps || []).filter(t => !L.includes(t));
      if (L.length) out.push(L.map(trapName).join(", ") + " swallowed");
    }
    return out.join(" · ") + " · −" + T.ap + " AP";
  }
});
const sinkItem = x => {
  if (x.elev && x.elev !== "Grounded") return "";
  x.elev = "Subsurface";
  x.hidden = 1;
  return "sinks out of sight (Subsurface)";
};
const riseItem = x => {
  if (x.elev !== "Subsurface") return "";
  delete x.elev;
  delete x.hidden;
  return "brought up (Grounded)";
};
REG("Sinkhole", {
  order: 40,
  ability: earthTech(
    t => {
      if (!onEarth(t)) return "not Grounded (" + elevOf(t) + ")";
      if (!elevOk("Subsurface")) return "Subsurface is Unavailable here (Environment)";
      elevSet(t, "Subsurface", "Sinkhole");
      return "sinks: Subsurface";
    },
    sinkItem,
    () => pileList(x => !x.elev || x.elev === "Grounded").concat(digList())
  )
});
// ---- Seismic Sense: while Grounded or Subsurface, a Spell with no Roll, or one that isn't against Evasion, reaches Grounded Characters
// while Submerged, Subsurface Characters, and dropped Subsurface Items (reg/elevation.js elevBlock, encounter.js)
const seisOn = st => hasName(st, "Seismic Sense") && inEarth(st);
function seisSpell() {
  if (!seisOn(ST)) return false;
  const ts = curTraitSpell(),
    sr = ts ? (REGS[ts.name] || {}).special : /^SR:/.test(ST.roll.type || "") ? curSR() : null;
  if (ts && !ts.key && !(sr && sr.def)) return true;
  return !!sr && !!(ts || sr.spell) && !!(sr.def || []).length && sr.def.every(k => k === "STR" || k === "RES");
}
const seisReach = (a, t) =>
  a === ST && t !== a && seisSpell() && (elevOf(t) === "Subsurface" || (submerged(a) && elevOf(t) === "Grounded"));
REG("Seismic Sense", {
  order: 40,
  tipNote:
    "While Grounded or Subsurface: Spells with no Roll, or Challenged by Struggle or Resistance, reach Subsurface Characters, and Grounded ones while Submerged"
});
REG("Unearth", {
  order: 40,
  ability: earthTech(
    t => {
      if (elevOf(t) !== "Subsurface") return "not Subsurface";
      elevSet(t, "Grounded", "Unearth");
      return "brought up: Grounded";
    },
    riseItem,
    () => pileList(x => x.elev === "Subsurface"),
    (t, T) => (elevOf(t) === "Subsurface" && !magicOff(t) ? "" : etStop(t, T)) // Hidden below the ground is no obstacle
  )
});
const MINE_W = ["Feathery", "Light", "Medium", "Heavy", "Cumbersome", "Leaden"],
  MINE_G = ["Sunstone", "Amethyst", "Celestite", "Jade", "Kyanite", "Aquamarine", "Labradorite", "Opal"];
const earthOk = f => () => (f(ST) ? "" : "Must be " + (f === onEarth ? "Grounded" : "Grounded or Subsurface"));
REG("Treasure Hunter", {
  order: 40,
  ability: {
    cost: { AP: 2 },
    ok: earthOk(inEarth),
    use() {
      const w = rnd(6),
        g = rnd(8);
      giveItem(ST, "Unrefined Gemstone", "", { gem: MINE_G[g - 1], wSet: MINE_W[w - 1], eq: false, unique: 0 });
      return "mined a " + MINE_W[w - 1] + " " + MINE_G[g - 1] + " (d6 = " + w + ", d8 = " + g + ")";
    }
  }
});
// ---- Gemstone Love: a Special Gemstone (Gemstone Host) or an Item with a Gemstone Accessory, its OD and Mana to Full
const loveOpts = st =>
  (gemState(st) ? [["H", "their Special Gemstone"]] : []).concat(
    (st.items || []).filter(o => gemStoneOn(o)).map(o => ["I:" + o.id, itemName(o)]),
    (st.clothes || []).filter(o => gemStoneOn(o)).map(o => ["I:" + o.id, o.name || itemName(o)])
  );
const gemStoneOn = o => !!modOn(o, "Gemstone Accessory");
REG("Gemstone Love", {
  order: 40,
  ability: {
    cost: { AP: 2 },
    ok: () => earthOk(inEarth)() || (loveOpts(ST).length ? "" : "No Special Gemstone and no Gemstoned Item"),
    ui: () => flSel("g", loveOpts(ST), "Gemstone"),
    use(i) {
      const v = (loveOpts(ST).find(x => x[0] === i.g) || loveOpts(ST)[0])[0];
      if (v === "H") {
        const g = gemState(ST);
        g.A.od = g.S.od;
        g.A.mm = g.S.mm;
        return "Special Gemstone: OD and Mana restored to Full";
      }
      const o = ST.items.concat(ST.clothes).find(x => x.id === v.slice(2)),
        cl = ST.clothes.includes(o),
        mx = !cl && BYKEY[o.key] ? itemProps(BYKEY[o.key], o).od : null;
      if (mx != null) {
        o.od = mx;
        delete o.broken;
      } else if (cl && o.parts) for (const p in o.parts) o.parts[p].cd = o.parts[p].max;
      const c = gemCap(ST, o);
      if (c > 0) o.gemMM = c;
      return (o.name || itemName(o)) + ": " + (cl ? "CD" : "OD") + " and Mana restored to Full";
    }
  }
});
// ---- Green Thumb: one Solid Consumable, its Weight and Effect of choice (set on its Item row)
REG("Green Thumb", {
  order: 40,
  ability: {
    cost: { AP: 2 },
    ok: earthOk(onEarth),
    ui: () =>
      flSel("w", ["Light", "Medium", "Heavy"], "Weight") +
      flSel(
        "fx",
        CONS_FX.filter(x => x[0] !== "tox" && x[0] !== "toxImm"),
        "Effect"
      ),
    use(i) {
      const w = Math.max(0, ["Light", "Medium", "Heavy"].indexOf(i.w));
      giveItem(ST, "Consumable Connoisseur", "Green Thumb Consumable", {
        tier: w,
        fx: i.fx || "HP",
        eq: false,
        unique: 0
      });
      return (
        "grew a Solid Consumable (" + (i.w || "Light") + ", " + CONS_FX.find(x => x[0] === (i.fx || "HP"))[1] + ")"
      );
    }
  }
});
// ---- Pillar: a Reaction; the block of Earth takes every Offensive Action aimed at them or an Ally at their Position (ENC.pillars: {group,
// by, od, max, turn}) until it is destroyed or its maker's Turn ends
const pillarAt = st => {
  const g = groupOf(st);
  return (
    g &&
    (ENC.pillars || []).find(q => q.group === g.id && tabOf(q.by) && (q.by === TAB_ID(st) || isAlly(tabOf(q.by), st)))
  );
};
// an Offensive Action aimed at someone behind a standing Pillar hits it instead (more.js pushIncoming, encounter.js); the copies of one
// AOE or Omni roll damage it once
function pillarStop(t, from, p) {
  if (!t || t === from || !OFFR.concat("SPELL").includes(p.type) || !pillarAt(t)) return false;
  ET_LOG(t, "Pillar", (p.label || p.type) + ": " + pillarHit(t, p));
  return true;
}
const pillarDrop = q => (ENC.pillars = (ENC.pillars || []).filter(x => x !== q));
function pillarHit(st, p) {
  const q = pillarAt(st);
  if (!q) return "";
  const d = ["ATT", "SPELL"].includes(p.type) && !(p.grp && p.grp === q.grp) ? Math.max(0, p.dmg | 0) : 0;
  if (p.grp) q.grp = p.grp;
  q.od = Math.max(0, q.od - d);
  if (q.od > 0) return "the Pillar takes it (OD " + q.od + "/" + q.max + ")";
  pillarDrop(q);
  return "the Pillar takes it and is destroyed";
}
REG("Pillar", {
  noAbil: 1,
  order: 40,
  reaction: {
    has: () => hasName(ST, "Pillar") && onEarth(ST) && (ST.cur.ap | 0) > 0 && !pillarAt(ST),
    when: p => OFFR.concat("SPELL").includes(p.type) && p.fromId !== TAB_ID(ST),
    label: "Pillar (the AP set on its row, 40 OD each)",
    run(p) {
      const n = Math.max(1, Math.min(ST.cur.ap | 0, (recOf(ST, "Pillar") || {}).plAP | 0 || 1));
      ST.cur.ap -= n;
      (ENC.pillars = ENC.pillars || []).push({ group: groupOf(ST).id, by: TAB_ID(ST), od: 40 * n, max: 40 * n });
      return { negate: 1, txt: "Pillar raised (" + 40 * n + " OD, −" + n + " AP): " + pillarHit(ST, p) };
    }
  },
  entryUI: (st, o, list, i) =>
    `<label class="inline">AP for the Pillar ${sel(
      list + "." + i + ".plAP",
      [1, 2, 3, 4, 5, 6].map(n => [n, n + " AP (" + 40 * n + " OD)"]),
      o.plAP || 1,
      'style="width:auto"'
    )}</label>`,
  always: {
    turnEnd(st, notes) {
      const L = (ENC.pillars || []).filter(q => q.by === TAB_ID(st));
      if (!L.length) return;
      ENC.pillars = ENC.pillars.filter(q => q.by !== TAB_ID(st));
      notes.push("the Pillar recedes back into the ground");
    },
    battleEnd() {
      delete ENC.pillars;
    }
  }
});
// a standing Pillar's own button on an incoming roll (the Allies behind it, and later rolls): no AP
Object.assign(RX, {
  "Pillar (standing)": {
    has: () => !!pillarAt(ST),
    when: p => OFFR.concat("SPELL").includes(p.type) && p.fromId !== TAB_ID(ST),
    label: "The Pillar takes it (0 AP)",
    run: p => ({ negate: 1, txt: pillarHit(ST, p) })
  }
});
const primeWeightless = {
  itemWeightX: (st, f, o) => (o && (BYKEY[o.key] || {}).n === "Tria Prima" && primeTrue(st, o) ? 0 : f)
};
REG("True 🜔 Maniplation", { order: 40, always: primeWeightless });
REG("True ☿ Maniplation", { order: 40, always: primeWeightless });

// ================= Aerokinesis
const etFx = (t, name, turns, flags, nt) => addEffect(t, { name, src: tabName(ST), unique: 1, turns, flags, note: nt });
// ---- Buoyancy Lock: Floating or Airborne can't be Removed or Changed (reg/elevation.js elevSet, elevClear, elevMeans)
const buoyLock = st => {
  const f = fxFlag(st, "buoy");
  return f && f.flags.buoy === elevOf(st) ? f : null;
};
REG("Buoyancy Lock", {
  order: 40,
  ability: etTech(t => {
    const l = elevOf(t);
    if (!aloft(t)) return "neither Floating nor Airborne";
    if (t.cur.ff) {
      delete t.cur.ff;
      t.status = t.status.filter(s => s.name !== "Freefall");
    }
    etFx(t, "Buoyancy Lock", 3, { buoy: l }, l + " can't be Removed or Changed");
    return l + " locked for 3 Turns";
  })
});
// ---- Tailwind: One Additional Evasion Roll after a Failed one, for 1 Turn (the Elevation reaction's rule: once per Failed Roll)
REG("Tailwind", {
  order: 40,
  ability: etTech(
    t => {
      etFx(t, "Tailwind", 1, { tailwind: 1 }, "One Additional Evasion Roll after Failing");
      return "One Additional Evasion Roll after Failing, for 1 Turn";
    },
    null,
    1
  )
});
Object.assign(RX, {
  "Tailwind Evasion": {
    has: () => !!fxFlag(ST, "tailwind"),
    when: p => (p.done || []).includes("EVA") && !p.windRetry,
    label: "Another Evasion (Tailwind)",
    run: p => {
      p.windRetry = 1;
      p.done = p.done.filter(k => k !== "EVA");
      (ST.incoming = ST.incoming || []).includes(p) || ST.incoming.push(p);
      return { txt: "Evasion can be rolled again" };
    }
  }
});
// ---- Favorable Wind: +1 AP each Turn that only pays for Physically Changing Position (effect flag wind = the Turn it was last used)
REG("Favorable Wind", {
  order: 40,
  ability: etTech(
    t => {
      etFx(t, "Favorable Wind", 3, { wind: -1 }, "+1 AP each Turn, only for Physically Changing Position");
      return "+1 AP for Physically Changing Position, for 3 Turns";
    },
    null,
    1
  )
});
const windAP = st => {
  const e = fxFlag(st, "wind");
  return e && e.flags.wind !== (st.cur.turn | 0) ? 1 : 0;
};
function windUse(st, c) {
  if (!c || !windAP(st)) return c;
  fxFlag(st, "wind").flags.wind = st.cur.turn | 0;
  return c - 1;
}
// ---- Cushion and Updraft: held up for 1 Turn (flags floating / airborne: elevMeans)
function liftFor(t, lvl, from, src) {
  const l = elevOf(t),
    fall = !!t.cur.ff;
  if (!(from.includes(l) || (lvl === "Floating" && fall))) return "not " + from.join(" or ") + " (" + l + ")";
  if (!elevOk(lvl)) return lvl + " is Unavailable here (Environment)";
  if (elevPinned(t)) return "held down by gravity";
  etFx(t, src, 1, lvl === "Floating" ? { floating: 1 } : { airborne: 1 }, lvl + " for 1 Turn");
  elevSet(t, lvl, src);
  return lvl + " for 1 Turn";
}
REG("Cushion", { order: 40, ability: etTech(t => liftFor(t, "Floating", ["Grounded"], "Cushion"), null, 1) });
REG("Updraft", {
  order: 40,
  ability: {
    cost: {},
    ui: () =>
      flSel("tg", etOpts(), "Target") +
      flSel(
        "ap",
        TWITCH.map((s, i) => [String(i + 1), i + 1 + " AP: " + (s ? "Strength " + s : "guaranteed")]),
        "AP for the Roll Strength"
      ),
    use(i) {
      const T = etTgts(i.tg || etOpts()[0][0]),
        n = Math.max(T.ap, Math.min(4, +i.ap || 1)),
        str = TWITCH[n - 1];
      if (!T.L.length) return (note("Pick a target."), false);
      if (!flPay(n)) return false;
      return (
        T.L.map(t => {
          const b = etStop(t, T);
          if (b) return tabName(t) + ": " + b;
          if (str && t !== ST && !isAlly(t, ST) && !computeFor(t).dice.disabled.has("EVA")) {
            const r = asTab(t, () => rollTotal(ST, "EVA").total);
            hyperHit(t);
            ET_LOG(t, "Updraft: Evasion " + r + " vs " + str, r >= str ? "stayed down" : "failed");
            if (r >= str) return tabName(t) + ": stayed down (Evasion " + r + " vs " + str + ")";
          }
          return tabName(t) + ": " + liftFor(t, "Airborne", ["Grounded", "Floating"], "Updraft");
        }).join(" · ") +
        " · −" +
        n +
        " AP"
      );
    }
  }
});
// ---- Blowout: every Near Character and Dropped Item to Far (Feather Weight: Distant); grips let go
function letGo(t, all) {
  const out = [];
  Object.keys(t.bound || {}).forEach(l => {
    const b = (t.boundBy || {})[l],
      by = b && tabOf(b.by);
    if (!t.bound[l] || !by || by === t || b.ice || b.od != null || b.tool) return;
    freeLimb(t, l);
    out.push(l);
  });
  return out;
}
REG("Blowout", {
  order: 40,
  ability: {
    cost: { AP: 2 },
    use() {
      const g = groupOf(ST),
        L = TABS.filter(t => t !== ST && rangeBetween(ST, t) === "Near" && !etHidden(t) && !magicOff(t));
      const free = [ST].concat(L).flatMap(t => letGo(t).map(l => tabName(t) + "'s " + l));
      const out = L.map(t => {
        const far = hasName(t, "Feather Weight") ? "Distant" : "Far";
        splitOff(t);
        ENC.rel[relKey(groupOf(t).id, groupOf(ST).id)] = far;
        return tabName(t) + " → " + far;
      });
      encNormalize();
      const P = (g && (ENC.piles || {})[g.id]) || [],
        away = P.filter(x => x.elev !== "Subsurface");
      if (away.length) {
        const id = uid();
        pileOf(id).push(...away);
        ENC.piles[g.id] = P.filter(x => !away.includes(x));
        ENC.rel[relKey(id, groupOf(ST).id)] = "Far";
        out.push(away.map(x => itemName(x.o)).join(", ") + " → Far");
      }
      return (out.join(" · ") || "nobody Near") + (free.length ? " · freed: " + free.join(", ") : "");
    }
  }
});
// ---- Purified Bubble: the air around whoever is Near is clean (its user included)
const bubbleOn = st => etFields(st, "Purified Bubble", true).length > 0;
REG("Purified Bubble", {
  order: 40,
  ability: Object.assign(etToggle("Purified Bubble"), { once: null }),
  always: {
    sync(st) {
      if (!(st.temps || []).length || !bubbleOn(st)) return;
      fxList(st)
        .filter(e => e.flags && (e.flags.smoke || e.flags.glitter))
        .forEach(e => removeEffect(st, e.id));
    }
  }
});
// ---- Thin Air: Incendium Negated in range; Lightheaded or Airhead while Near; from the 1st Turn without Changing Position −10 a Turn to
// Offensive and Resistance Rolls; after 3 Turns unconscious (cur.thin: {n Turns spent in it, pen})
const AERO = ["Buoyancy Lock", "Tailwind", "Favorable Wind", "Cushion", "Updraft", "Blowout", "Purified Bubble"];
const thinFields = st => etFields(st, "Thin Air");
const thinImmune = st => elevOf(st) === "Subsurface" || etProof(st, "Ventus", "Ventus");
REG("Thin Air", {
  order: 40,
  ownWarn(st) {
    const n = AERO.filter(x => hasName(st, x)).length;
    return n < 2 ? ["Requires Two Aerokinesis Traits (has " + n + ")"] : [];
  },
  ability: (() => {
    const A = etToggle("Thin Air");
    return Object.assign({}, A, {
      ui: () => A.ui() + elStPick(...THIN_ST),
      use(i) {
        const o = recOf(ST, "Thin Air");
        if (o && !o.fieldOn) o.thinSt = elStOf(i, ...THIN_ST);
        return A.use(i);
      }
    });
  })(),
  always: {
    sync(st) {
      const L = thinImmune(st) ? [] : thinFields(st),
        w = L.length ? recOf(L[0], "Thin Air").thinSt || "Lightheaded" : "";
      (st.status || [])
        .filter(s => s.src === "Thin Air" && s.name !== w)
        .forEach(s => (st.status = st.status.filter(x => x !== s)));
      if (w && !immuneTo(st, w) && !st.status.some(s => s.name === w)) {
        st.status.push({ name: w, turns: null, src: "Thin Air" });
        statusHook(st, w);
      }
      if (!L.length && st.cur.thin) {
        st.cur.thin.n = 0;
        if (!st.cur.thin.pen) delete st.cur.thin;
      }
    },
    elemTaken(st, n) {
      if (elemOf(n) === "Incendium" && (thinFields(st).length || etFieldOf(st, "Thin Air")))
        return { x: 0, txt: "Thin Air: Incendium Negated" };
    },
    turnEnd(st, notes) {
      const T = st.cur.thin;
      if (thinFields(st).length && !thinImmune(st)) {
        const q = (st.cur.thin = T || { n: 0, pen: 0 });
        q.n++;
        q.pen += 10;
        notes.push(
          "Thin Air: −" + q.pen + " to Offensive and Resistance Rolls" + (q.n >= 3 ? ", unconscious (Defeated)" : "")
        );
        if (q.n >= 3)
          addEffect(st, {
            name: "Unconscious (Thin Air)",
            src: "Thin Air",
            unique: 1,
            flags: { battleOnly: 1, unconscious: 1 },
            note: "Defeated: 3 Turns in Thin Air without Changing Position"
          });
      } else if (T) {
        T.pen = Math.max(0, T.pen - 10);
        T.n = 0;
        if (!T.pen) delete st.cur.thin;
      }
    },
    mods: st =>
      st.cur.thin && st.cur.thin.pen
        ? ["ATT", "GRA", "LEW", "VIO", "CUR", "RES"].map(k => [k, -st.cur.thin.pen, "Thin Air (−10 per Turn)"])
        : undefined,
    defeatAt: st => (fxNamed(st, "Unconscious (Thin Air)") ? "yes" : undefined),
    battleEnd(st) {
      delete st.cur.thin;
      ["Purified Bubble", "Thin Air"].forEach(n => {
        const o = recOf(st, n);
        if (o) delete o.fieldOn;
      });
    }
  }
});

// ================= Hydrokinesis
REG("Downpour", {
  order: 40,
  ability: etTech(
    (t, i) => etStatus(t, elStOf(i, ...RAIN_ST)) + etDrop(t, ["Brittle", "Petrified"]),
    () => elStPick(...RAIN_ST)
  )
});
const hasSt = (t, n) => (t.status || []).some(s => s.name === n);
// ---- Waterlogged: −1 AP for each soaked Clothing Item, until Wet ends. Coats, Jackets, Protective Gear and Armor stay dry, and so does
// what they Completely Cover
const DRY_G = ["Coat", "Jacket", "Protective Gear"];
const dryWear = c =>
  c.layer === "Armor" ||
  (c.layer === "Overwear" &&
    (DRY_G.includes((CLOTHES.find(x => x.n === c.name) || {}).group) || /\b(Coat|Jacket)\b/.test(c.name || "")));
function soaked(t) {
  const W = (t.clothes || []).filter(c => c.eq !== false && c.parts),
    dry = W.filter(dryWear);
  const on = c => Object.keys(c.parts).filter(p => (c.parts[p].max | 0) > 0);
  return W.filter(c => !dry.includes(c)).filter(
    c =>
      !(
        on(c).length &&
        on(c).every(p =>
          dry.some(d => (LAYER_RANK[d.layer] | 0) > (LAYER_RANK[c.layer] | 0) && d.parts[p] && effCd(d, p) > 0)
        )
      )
  );
}
REG("Waterlogged", {
  order: 40,
  ability: etTech(t => {
    if (!hasSt(t, "Wet")) return "not Wet";
    etFx(t, "Waterlogged", null, { soaked: 1 }, "−1 AP for each soaked Clothing Item, until Wet is Removed");
    return "Waterlogged: −" + soaked(t).length + " AP";
  }),
  always: {
    sync(st) {
      const e = fxFlag(st, "soaked");
      if (e && !hasSt(st, "Wet")) removeEffect(st, e.id);
    },
    mods(st) {
      const n = fxFlag(st, "soaked") ? soaked(st).length : 0;
      return n ? [["AP", -n, "Waterlogged (" + n + " soaked Clothing)"]] : undefined;
    }
  }
});
// ---- Dehydrate: Thirsty has no end, and only a drink takes it away (s.dry)
const DRINKS = "a Liquid Consumable, a Concoction, Milk or Semen";
REG("Dehydrate", {
  order: 40,
  ability: etTech(t => {
    const s = t.status.find(x => x.name === "Thirsty");
    if (!s) return "not Thirsty";
    s.turns = null;
    s.dry = 1;
    return "Thirsty until they drink " + DRINKS;
  })
});
function dryQuench(t) {
  if (!t.status.some(s => s.name === "Thirsty" && s.dry)) return "";
  t.status = t.status.filter(s => !(s.name === "Thirsty" && s.dry));
  return " · no longer Thirsty (Dehydrate)";
}
// ---- Temperature Dial: one more Elemental Status Effect on a Wet or Thirsty Character (s.dial); a new one replaces the last
REG("Temperature Dial", {
  order: 40,
  ability: etTech(
    (t, i) => {
      if (!hasSt(t, "Wet") && !hasSt(t, "Thirsty")) return "neither Wet nor Thirsty";
      const n = i.st || "Mana Burn",
        old = t.status.filter(s => s.dial && s.name !== n).map(s => s.name);
      t.status = t.status.filter(s => !(s.dial && s.name !== n));
      const r = etStatus(t, n),
        s = t.status.find(x => x.name === n);
      if (s) {
        s.dial = 1;
        if (["Frigid", "Chilled"].includes(n)) s.parts = ["Main Body"];
      }
      return r + (old.length ? " (replaces " + old.join(", ") + ")" : "");
    },
    etPick("st", ["Mana Burn", "Frigid", "Flushed", "Chilled"], "Status Effect")
  )
});
// ---- Water Abstraction: a Liquid Consumable (Restores HP or Mana), drunk at once or kept in a Thermos; from an Opponent by an Attack
// Roll that only a Struggle Roll stops, taking 20% of their Mana or HP
const WA_W = [
  ["Light", 1],
  ["Medium", 2],
  ["Heavy", 4]
];
function waMake(st, w, fx, how) {
  const k = ITEM_KEY("Consumable Connoisseur"),
    o = {
      id: uid(),
      key: k,
      tier: 3 + w,
      tier2: 0,
      v: 0,
      k: {},
      c: {},
      on: true,
      eq: false,
      qty: 1,
      mods: [],
      fx,
      label: "Abstracted Water",
      unique: 1
    };
  const th = (st.items || []).find(x => itemActive(x) && BYKEY[x.key].n === "Thermos" && !thermFull(st, x));
  if (how === "T" && th) {
    th.th = { k: "cons", o };
    th.mj = 0;
    return "kept in the Thermos";
  }
  const t = tabOf(how) || st;
  let r = "";
  for (let n = 0; n < consTier(o).uses; n++) r = consApply(st, o, t, 1);
  return tabName(t) + " drinks it: " + r + (consTier(o).uses > 1 ? " (× " + consTier(o).uses + ")" : "") + dryQuench(t);
}
const waUI = p =>
  flSel(
    "w",
    WA_W.map(([n, a], i) => [String(i), n + (p ? " (" + a + " AP)" : "")]),
    "Weight"
  ) +
  flSel(
    "fx",
    [
      ["HP", "Restores HP"],
      ["MM", "Restores Mana"]
    ],
    "Effect"
  ) +
  flSel(
    "to",
    [ST]
      .concat(TABS.filter(t => t !== ST && isAlly(t, ST) && rangeBetween(ST, t) === "Near"))
      .map(t => [TAB_ID(t), tabName(t) + " drinks it"])
      .concat(
        (ST.items || []).some(x => itemActive(x) && BYKEY[x.key].n === "Thermos" && !thermFull(ST, x))
          ? [["T", "into the Thermos"]]
          : []
      ),
    "Use"
  );
REG("Water Abstraction", {
  order: 40,
  ability: {
    cost: {},
    ui: () =>
      flSel(
        "vs",
        [["", "the Surroundings"]].concat(
          TABS.filter(t => t !== ST && !isAlly(t, ST)).map(t => [TAB_ID(t), tabName(t)])
        ),
        "Draw from"
      ) + waUI(1),
    use(i) {
      const w = Math.max(0, Math.min(2, +i.w || 0)),
        n = WA_W[w][1],
        fx = i.fx || "HP",
        t = tabOf(i.vs);
      if (t && etHidden(t)) return (note(tabName(t) + " is Hidden."), false);
      if (t && magicOff(t)) return (note(tabName(t) + " is unaffected (" + magicOff(t) + ")."), false);
      if (!flPay(n)) return false;
      if (!t) return waMake(ST, w, fx, i.to || TAB_ID(ST)) + " · −" + n + " AP";
      const r = rollTotal(ST, "ATT");
      hyperHit(ST);
      pushIncoming(t, ST, {
        type: "ATT",
        label: "Water Abstraction",
        total: r.total,
        dmg: 0,
        def: ["STR"],
        landBy: "Water Abstraction",
        wa: { w, fx, to: i.to || TAB_ID(ST) }
      });
      return "Attack Roll " + r.total + " at " + tabName(t) + " (Struggle prevents it) · −" + n + " AP";
    }
  },
  spellLand(p) {
    const A = tabOf(p.fromId),
      W = p.wa || {},
      c = computeFor(ST);
    let x;
    if (W.fx === "MM") {
      const n = Math.min(ST.cur.mm, fl((c.stats.MM | 0) * 0.2));
      ST.cur.mm -= n;
      x = "−" + n + " Mana";
    } else {
      const n = fl((c.totalHPmax || c.stats.HP) * 0.2);
      ST.hp["Main Body"] = Math.max(0, c.hpOf("Main Body") - n);
      x = "−" + n + " HP";
    }
    return "Water Abstraction: " + x + (A ? " · " + asTab(A, () => waMake(ST, W.w | 0, W.fx, W.to)) : "");
  }
});
// ---- Dense Pressure: a Dense Single-Target cast with only Nympha lands on one Body Part, its Damage × the Target's Body Parts (roll.densP)
const densPick = () => {
  const k = ST.roll.type || "";
  return (
    hasName(ST, "Dense Pressure") &&
    denseAim() &&
    rollMode() === "single" &&
    (/^SPELL:/.test(k) || k === "SR:Energy Blast") &&
    etOnly(activeImbues("ATT"), "Nympha")
  );
};
REG("Dense Pressure", {
  order: 40,
  notSpell: 1, // a Trait for Spells, not a Spell
  rollUI(st) {
    if (!densPick()) return "";
    const [t] = rollTargets(),
      L = t ? etPartsOf(t) : [];
    return L.length
      ? `<label class="inline">Dense Pressure ${sel("roll.densP", [["", "no: every Body Part"]].concat(L.map(p => [p, p + " only (Damage ×" + L.length + ")"])), st.roll.densP || "", 'style="width:auto"')}</label>`
      : "";
  },
  orders: { send: 9.9 },
  send(st, o, P, t) {
    if (!t || !st.roll.densP || !densPick()) return;
    const L = etPartsOf(t);
    if (!L.includes(st.roll.densP)) return;
    P.part = st.roll.densP;
    delete P.multiParts;
    delete P.dense;
    P.dmg = (P.dmg | 0) * L.length;
    P.label += " (Dense Pressure: " + P.part + ", Damage ×" + L.length + ")";
  }
});
const splashOn = st =>
  !!fxFlag(st, "splash") &&
  activeImbues(/^SPELL:|^SR:/.test(st.roll.type || "") ? "ATT" : st.roll.type || "ATT").some(
    n => elemOf(n) === "Nympha"
  );
// ---- Harmless Splash: their Nympha Imbued Actions cost no Mana and deal no Damage for 1 Turn
REG("Harmless Splash", {
  order: 40,
  ability: etTech(
    t => {
      etFx(t, "Harmless Splash", 1, { splash: 1 }, "Any Action Imbued with Nympha: no Damage and no Mana Cost");
      return "Nympha Imbued Actions cost no Mana and deal no Damage for 1 Turn";
    },
    null,
    1
  ),
  orders: { "always.send": 99 },
  always: {
    manaCost: (st, c) => (splashOn(st) ? 0 : c),
    send(st, P) {
      if (!fxFlag(st, "splash") || !(P.imbue || []).some(n => elemOf(n) === "Nympha")) return;
      P.dmg = 0;
      P.label += " (Harmless Splash: no Damage)";
    }
  }
});
