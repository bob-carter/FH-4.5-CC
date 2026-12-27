// ======================= EXPENDABLES (Item registry plan, phase 3) =======================
// Used up by their Use button: `use.cost` / `use.consume` can depend on the copy (o); a copy with several uses keeps
// `o.left`. A target picker (itemUI) lets them be given to a willing ally, or forced on a Near Opponent (forceSend).
const useTarget = (st, o) => (o.to && tabOf(o.to)) || st;
// force: also the Near Opponents ("Violate": force-fed, "Attack": force-injected); noAlly: no allies (a Dubious Consumable)
const targetPick = (st, o, i, label, force, noAlly) => {
  const L = noAlly ? [] : TABS.filter(t => t !== st && isAlly(t, st)),
    F = force ? TABS.filter(t => t !== st && !isAlly(t, st) && rangeBetween(st, t) === "Near") : [];
  return L.length || F.length
    ? `<label class="inline">${esc(label || "On")} ${sel(
        `items.${i}.to`,
        [["", "themself"]].concat(
          L.map(t => [TAB_ID(t), tabName(t)]),
          F.map(t => [TAB_ID(t), tabName(t) + " (force: " + force + " Roll)"])
        ),
        o.to || "",
        'style="width:auto"'
      )}</label>`
    : "";
};
const isFoe = (st, t) => !!t && t !== st && !isAlly(t, st) && t !== PP_FEED; // through a Poppet: no roll
const itemSnap = o => {
  const c = JSON.parse(JSON.stringify(o));
  delete c.to;
  delete c.left;
  return c;
};
// Force-feeding an Opponent (Consumable Connoisseur, Pills, Apothecary, Scavenger's Dubious Consumable): a Violate Roll at the
// Mouth, Evaded or Barriered as usual and Challenged with an Oral Struggle Roll ("a last ditch effort"; not against a Liquid
// through a Funnel Gag); a forced Injectable is an Attack Roll. What is fed is spent on the attempt; landed, it is applied to
// them (Consumable Connoisseur's spellLand, f: what was fed). liquid: a Liquid Consumable or a Concoction
function forceSend(st, t, f, label, liquid) {
  if (rangeBetween(st, t) !== "Near") {
    note(tabName(t) + " must be Near.");
    return false;
  }
  if (!f.inj) {
    const g = wornRule(t, "noConsumables") || (!liquid && wornRule(t, "noSolid"));
    if (g) {
      note(tabName(t) + " can't be fed it (" + g + ").");
      return false;
    }
  }
  const k = f.inj ? "ATT" : "VIO",
    r = rollTotal(st, k),
    fun = !f.inj && liquid && wornRule(t, "funnel");
  pushIncoming(
    t,
    st,
    Object.assign(
      { type: k, label, total: r.total, dmg: 0, landBy: "Consumable Connoisseur", feed: f },
      f.inj ? {} : { zone: "O", part: "Head", def: fun ? ["EVA", "BAR"] : ["EVA", "BAR", "STR"] }
    )
  );
  return (
    label +
    " at " +
    tabName(t) +
    ": " +
    RNAME[k] +
    " Roll " +
    r.total +
    (f.inj ? "" : fun ? " (" + fun + ": no Oral Struggle Roll)" : " (an Oral Struggle Roll can Challenge it)")
  );
}
// Injectables: "As long as they have a Limb not Covered by an Armor Piece"
const injLimb = t =>
  computeFor(t)
    .parts.filter(p => LIMB_RE.test(p.n))
    .some(p => !armorCovers(t, p.n));
// uses left on this copy; the copy is used up when they run out
const usesOf = (o, n) => {
  if (o.left == null) o.left = sizeUses(ST, o, n); // Size Matters on a character it doesn't suit
  return o.left;
};
const spendUse = o => {
  o.left = Math.max(0, (o.left | 0) - sizeUseCost(ST, o)); // Size Matters: an Enlarged Consumable on a character it doesn't suit takes 5 a use
  if (o.left > 0) return false;
  delete o.left;
  return true;
};
const healPart = (t, part, amt) => {
  const c = computeFor(t),
    p = c.parts.some(x => x.n === part) ? part : "Main Body";
  if (amt > 0 && cyPart(t, p)) return p + " is cybernetic: not restored";
  if (amt > 0 && (t.cur.ghostNeg || {})[p] > 0) {
    const k = Math.min(amt, t.cur.ghostNeg[p]); // Ghost In The Machine: out of the Negatives first
    t.cur.ghostNeg[p] -= k;
    if (amt === k) return p + " +" + amt + " HP (now −" + t.cur.ghostNeg[p] + ")";
    amt -= k;
  }
  t.hp[p] = Math.max(0, Math.min(c.maxOf(p), c.hpOf(p) + amt));
  return p + " " + (amt >= 0 ? "+" : "") + amt + " HP";
};
const dropStatus = (t, names) => {
  const go = s => names.includes(s.name) && !s.dry; // s.dry: Dehydrate, only a drink ends it (reg/elemental-tech.js)
  const had = t.status.filter(go).map(s => s.name);
  t.status = t.status.filter(s => !go(s));
  return had;
};

// ---- Consumables: the tier is Solid / Liquid × weight (uses, Lingering turns); the effect is picked on the item
const CONS_FX = [
  ["HP", "HP (20% of Max Total HP)"],
  ["MM", "Mana (20% of Max Mana)"],
  ["PP", "PP (50)"],
  ["status", "A Status Effect"],
  ["tox", "A Toxin (Toxicology)"],
  ["WC", "Weight Capacity (6)"],
  ["CORR", "Corruption (5)"],
  ["BPD", "Base Physical Damage (4)"],
  ["SD", "Spell Damage (4)"],
  ["PDR", "Physical Damage Received (10)"],
  ["SDR", "Spell Damage Received (10)"],
  ["roll", "One roll (4)"],
  ["elem", "An Elemental (Lingering)"],
  ["spell", "A Sustained Spell (Lingering)"],
  ["taint", "A Tainted Trait (Lingering)"],
  ["immune", "Immunity to a Status Effect (Lingering)"],
  ["toxImm", "Immunity to a Toxin (Lingering, Toxicology)"],
  ["char", "A Characteristic (Lasting)"],
  ["other", "Other (rule text)"]
];
// the effects applied as Apothecary's are (apoApply); a Characteristic's Lasting Effect ends on the Rest its weight sets
const CONS_APO = ["elem", "spell", "taint", "immune", "char"];
const LAST_REST = { Light: "short", Medium: "long", Heavy: "never" };
const CONS_AMT = { WC: 6, CORR: 5, BPD: 4, SD: 4, PDR: 10, SDR: 10, roll: 4 };
const consTier = o => {
  const t = tierOf(BYKEY[o.key], o, 1) || [""];
  const m = t[0].match(/^(\w+).*?(\d+) uses?, (\d+) turns?/) || [],
    w = (t[0].match(/Light|Medium|Heavy/) || ["Light"])[0];
  return { solid: m[1] !== "Liquid", uses: +m[2] || 1, turns: +m[3] || 1, rest: LAST_REST[w] };
};
// lt: the Lingering turns when they don't come from the item's tier (Apothecary)
// o.x multiplies every amount (Apothecary's Milk); o.apo: from an Apothecary Concoction (consumed Status Effects behave differently)
const APO_STATUS = {
  Frigid: { "ATT/": 2, "GRA/": 2, "LEW/": 2, "CUR/": 2, "VIO/": 2 },
  Chilled: { "EVA/": 2, "ESC/": 2, "STR/": 2, "RES/": 2, "BAR/": 2 }
};
function apoStatus(t, n, F) {
  const c = computeFor(t),
    turns = foraTurns(n, F);
  if (APO_STATUS[n]) {
    addEffect(t, {
      name: n + " (consumed)",
      src: "Apothecary",
      mods: APO_STATUS[n],
      turns: turns || 3 * (F || 1),
      note: n === "Frigid" ? "All Offensive Rolls halved" : "All Reactionary Rolls halved"
    });
    return n + " (consumed): all " + (n === "Frigid" ? "Offensive" : "Reactionary") + " Rolls halved";
  }
  const P =
    n === "Bleed" || n === "Brittle"
      ? c.parts
      : n === "Petrified"
        ? c.parts.filter(p => p.n !== "Head")
        : n === "Broken"
          ? c.parts.filter(p => /Arm|Leg/.test(p.n))
          : n === "Severed"
            ? c.parts.filter(p => /Tail|Tentacle|Tongue/.test(p.n))
            : null;
  if (!P) return null;
  P.forEach(p => {
    if (t.status.some(x => x.name === n && x.part === p.n)) return;
    t.status.push(Object.assign({ name: n, turns, part: p.n }, n === "Bleed" ? { dmg: 2 } : {}));
    if (n === "Severed") t.hp[p.n] = 0;
  });
  statusHook(t, n);
  return n + " on " + (P.length ? P.map(p => p.n).join(", ") : "no body part");
}
// "Toxicology is required to apply this Effect. Only Toxins possessed by the Character or their Allies can be used"
const toxShared = (st, t, n) =>
  [st, t].concat(TABS.filter(x => isAlly(x, t) || isAlly(x, st))).some(x => TOX[toxOf(x)] === n);
// o.foras: Foras's Doubling (a Concoction's, set by apoDrink, its Turns already Doubled); a Consumable's is its holder's (st)
function consApply(st, o, t, lt) {
  const fx = o.fx || "HP",
    F = o.foras || (o.apo ? 1 : forasX(st)),
    up = (o.sign || "+") === "+",
    c = computeFor(t),
    s = (up ? 1 : -1) * (o.x || 1) * F;
  if (fxFlag(t, "noConsume")) return "it does nothing (" + fxFlag(t, "noConsume").name + ")";
  if (o.dryUp) return "it does nothing (Desertification)";
  if ((BYKEY[o.key] || {}).n === "Consumable Connoisseur" && !consTier(o).solid) dryQuench(t); // a drink ends Dehydrate
  if (o.shroom) return fgEat(t);
  if (fx === "HP") {
    const a = fl(((c.totalHPmax || c.stats.HP) / (isHordeT(t) ? Math.max(1, t.enemy.members | 0) : 1)) * 0.2);
    return healPart(t, "Main Body", s * a);
  } // a Horde recovers by one member's stats from a Consumable
  if (fx === "MM") {
    const a = fl((c.stats.MM | 0) * 0.2);
    t.cur.mm = Math.max(0, Math.min(c.stats.MM, t.cur.mm + s * a));
    return (up ? "+" : "−") + Math.abs(s * a) + " Mana";
  }
  if (fx === "PP") {
    if (s > 0 && fxFlag(t, "noPPGain")) return "no PP gained (" + fxFlag(t, "noPPGain").name + ")";
    t.cur.pp = Math.max(0, Math.min(c.ppMax, t.cur.pp + s * 50));
    return (up ? "+" : "−") + Math.abs(s * 50) + " PP";
  }
  if (fx === "status") {
    const n = o.fxArg || "Bleed";
    if (up && o.apo && !immuneTo(t, n)) {
      const r = apoStatus(t, n, F);
      if (r) return r;
    }
    if (up) {
      if (!t.status.some(x => x.name === n)) t.status.push({ name: n, turns: foraTurns(n, F) });
      return n + " inflicted";
    }
    return dropStatus(t, [n]).length ? n + " removed" : "no " + n + " to remove";
  }
  if (fx === "tox") {
    const n = o.fxArg || TOX[0];
    if (!toxShared(st, t, n)) return "needs Toxicology with " + n + " (the Character or an Ally)";
    if (up) return toxApply(t, st, n, 50); // no Roll inflicts it: the default Roll Strength
    const e = fxNamed(t, "Toxin: " + n);
    if (!e) return "no " + n + " to remove";
    removeEffect(t, e.id);
    return n + " removed";
  }
  if (fx === "other") return "apply its effect from the rule text";
  const k = fx === "roll" ? o.fxArg || "ATT" : fx,
    turns = (lt || consTier(o).turns * (o.chefHat ? 2 : 1) + consChefDW(st, o)) * (o.foras ? 1 : F); // Chef Hat: made during a Rest with Brown Bagger, Turn Duration doubled
  // The Turn Duration of the last Consumable will always replace the previous one (all Lingering Effect Consumables)
  if (fx !== "char")
    fxList(t)
      .filter(x => x.src === "Consumable")
      .forEach(x => (x.turns = turns));
  if (!o.apo && CONS_APO.includes(fx)) {
    if (fx !== "char") return apoApply(st, Object.assign({}, o, { src: "Consumable" }), t, turns, 0);
    const rest = consTier(o).rest,
      r = apoApply(st, Object.assign({}, o, { src: "Consumable", rest }), t, turns, 0);
    // a Lasting Effect replaces the previous one's duration only within the Same Characteristic Category
    const e = BYKEY[(apoEntry(o.fxArg || "") || {}).key];
    if (e)
      t.chars.forEach(x => {
        if (x.consRest && BYKEY[x.key] && BYKEY[x.key].g === e.g) x.consRest = rest;
      });
    return r;
  }
  if (!o.apo && fx === "toxImm") {
    const n = o.fxArg || TOX[0];
    if (!toxShared(st, t, n)) return "needs Toxicology with " + n + " (the Character or an Ally)";
    if ((o.sign || "+") === "-") {
      const had = fxList(t).filter(e => (e.immune || []).includes("Toxin: " + n));
      had.forEach(e => (e.immune = e.immune.filter(x => x !== "Toxin: " + n)));
      return had.length ? "immunity to " + n + " removed" : "no immunity to " + n + " to remove";
    }
    addEffect(t, { name: "Consumable: immune to " + n, src: "Consumable", immune: ["Toxin: " + n], turns });
    return "immune to " + n + " for " + turns + " turn" + (turns > 1 ? "s" : "");
  }
  rollFx(
    t,
    "Consumable: " + (fx === "roll" ? RNAME[k] : k) + " " + (up ? "+" : "−") + Math.abs(s * CONS_AMT[fx]),
    { [k]: s * CONS_AMT[fx] },
    turns
  ).src = "Consumable";
  return (
    (fx === "roll" ? RNAME[k] : k) +
    " " +
    (up ? "+" : "−") +
    Math.abs(s * CONS_AMT[fx]) +
    " for " +
    turns +
    " turn" +
    (turns > 1 ? "s" : "") +
    " (every Lingering Consumable now lasts " +
    turns +
    ")"
  );
}
// Gourmet Chef: "All Consumables created by them will have Two Effects" (made by the eater, or ticked as made by a Gourmet Chef)
const consTwo = (st, o) => !!o.chef || hasName(st, "Gourmet Chef");
// Dedicated Warrior (~Survival~): "Gourmet Chef | +1 Turn Duration to Effects for Consumables they cook"
const consChefDW = (st, o) =>
  !o.apo && ((o.chef && o.chefDW) || (hasName(st, "Gourmet Chef") && dwFor(st, "Gourmet Chef"))) ? 1 : 0;
const consSecond = o =>
  Object.assign({}, o, {
    fx: o.fx2 || "HP",
    sign: o.sign2 || "+",
    fxArg: o.fxArg2,
    fxTier: o.fxTier2,
    fxRep: o.fxRep2
  });
// a Characteristic's Subcategory, and what it replaces past the Max of its Category
function consCharUI(o, pre, k) {
  const e = apoEntry(o["fxArg" + k] || "");
  if (!e || e.b !== "Body" || (o["sign" + k] || "+") === "-") return "";
  const L = lastSecs(useTarget(ST, o) || ST, e),
    full = L.length >= (SEC_MAX[e.g] || 99) && e.s === "Secondary";
  return (
    (Array.isArray(e.t) && e.t.length
      ? sel(
          pre + "fxTier" + k,
          e.t.map((t, j) => [j, t[0]]),
          o["fxTier" + k] | 0,
          'style="width:auto" title="Its Subcategory"'
        )
      : "") +
    (full
      ? `<label class="inline">replaces ${sel(
          pre + "fxRep" + k,
          L.map(x => [x.key, BYKEY[x.key].n]),
          o["fxRep" + k] || L[L.length - 1].key,
          'style="width:auto"'
        )}</label>`
      : "")
  );
}
// one Effect's pickers (k "": the first; "2": the second)
function consFxUI(o, i, k) {
  const fx = o["fx" + k] || "HP",
    pre = `items.${i}.`;
  return `<label class="inline">Effect${k ? " 2" : ""} ${sel(pre + "fx" + k, CONS_FX, fx, 'style="width:auto"')}</label>${
    fx !== "other"
      ? sel(
          pre + "sign" + k,
          [
            ["+", fx === "status" || fx === "tox" ? "inflict" : "+"],
            ["-", fx === "status" || fx === "tox" ? "remove" : "−"]
          ],
          o["sign" + k] || "+",
          'style="width:auto"'
        )
      : ""
  }${
    fx === "roll"
      ? sel(
          pre + "fxArg" + k,
          ROLLS.slice(0, 9).map(r => [r, RNAME[r]]),
          o["fxArg" + k] || "ATT",
          'style="width:auto"'
        )
      : fx === "status" || fx === "immune"
        ? sel(pre + "fxArg" + k, Object.keys(STATUS), o["fxArg" + k] || "Bleed", 'style="width:auto"')
        : fx === "toxImm" || fx === "tox"
          ? sel(pre + "fxArg" + k, TOX, o["fxArg" + k] || TOX[0], 'style="width:auto"')
          : CONS_APO.includes(fx)
            ? `<input class="s" data-bind="${pre}fxArg${k}" value="${esc(o["fxArg" + k] || "")}" list="apoArgs" placeholder="name" style="width:130px">${apoArgList()}${fx === "char" ? consCharUI(o, pre, k) : ""}`
            : ""
  }`;
}
REG("Consumable Connoisseur", {
  proficiency: ["AP cost to eat or drink Consumables −1.", "AP cost to eat or drink Consumables +1."],
  itemUI: (st, o, i) => {
    const two = consTwo(st, o);
    return (
      consFxUI(o, i, "") +
      (two ? consFxUI(o, i, "2") : "") +
      chk(`items.${i}.chef`, o.chef, "Made by a Gourmet Chef") +
      (o.chef ? chk(`items.${i}.chefDW`, o.chefDW, "who is a Dedicated Warrior (Turns +1)") : "") +
      (o.chefHat || [st].concat(TABS).some(t => hasName(t, "Brown Bagger"))
        ? chk(`items.${i}.chefHat`, o.chefHat, "Made with Brown Bagger in a Chef Hat (Turns ×2)")
        : "") +
      `<span class="muted">${usesOf(o, consTier(o).uses)} use(s) left</span>${targetPick(st, o, i, "Feed", "Violate")}`
    );
  },
  // a force-feeding (forceSend) that landed: ST is the one fed, A the feeder
  spellLand(p, A) {
    const f = p.feed || {},
      by = A || ST;
    if (f.k === "cons")
      return (
        "force-fed: " + consApply(by, f.o, ST, f.lt) + (f.two ? " · " + consApply(by, consSecond(f.o), ST, f.lt) : "")
      );
    if (f.k === "pill") return pillDose(by, f.o, ST, f.inj);
    if (f.k === "apo") return "a Concoction forced down: " + apoDrink(by, f, ST);
    if (f.k === "dub") return "force-fed: " + dubApply(ST, f.D, by);
    return "";
  },
  use: {
    cost: o => {
      const pf = ipState(ST, o);
      return {
        AP: Math.max(
          0,
          (consTier(o).solid ? 2 : 1) -
            (pf.pro.has("Consumable Connoisseur") ? 1 : 0) +
            (pf.bad.has("Consumable Connoisseur") ? 1 : 0)
        )
      };
    },
    consume: o => spendUse(o),
    run(st, o) {
      const t = useTarget(st, o),
        T = consTier(o);
      usesOf(o, T.uses);
      if (isFoe(st, t))
        return forceSend(
          st,
          t,
          { k: "cons", o: itemSnap(o), two: consTwo(st, o) },
          "Force-feed " + itemName(o),
          !T.solid
        );
      const g =
        wornRule(t, "noConsumables") ||
        (T.solid && (wornRule(t, "noSolid") || (floraOf(t) === "Photosynthesis" && "Photosynthesis")));
      if (g) {
        note(tabName(t) + " can't eat or drink it (" + g + ").");
        return false;
      }
      // Gourmet Chef: a Consumable they made has Two Effects
      const two = consTwo(st, o) ? " · " + consApply(st, consSecond(o), t) : "";
      return (t !== st ? "fed to " + tabName(t) + ": " : "") + consApply(st, o, t) + two;
    }
  }
});

// ---- Pills & Injectables: Benefits, then Side Effects (Pill: from next turn, 5 turns each; Injectable: both now, 3 turns).
// Overdosed after more than Max Total HP ÷ 40 doses between rests; a dose while Overdosed defeats them.
const PILLS = {
  "Acetaminophen": [
    { flags: { limbZeroOK: 1 }, note: "Zero HP penalties of Arms, Legs and Head negated" },
    { flags: { noConsume: 1 }, note: "Consumables and Concoctions do nothing" }
  ],
  "Ashwagandha": [
    { mods: { "MR*": 2 }, note: "MR doubled" },
    { flags: { pillCast: 5 }, note: "Casting a Spell: 5 True Damage to the Main Body" }
  ],
  "Aspirin": [{ immuneG: "Hemokinesis", note: "Immune to Hemokinesis" }, { mods: { OFF: -10, REACT: -10 } }],
  "Caffeine": [{ mods: { RES: 50, STR: 50 } }, { flags: { apPlus: 1 }, note: "Every action costs +1 AP" }],
  "Epimedium": [
    { flags: { ppX2: 1 }, note: "PP gained doubled" },
    { flags: { pillLV: 5 }, note: "Lewd or Violate Rolls: 5 True Damage to the Main Body" }
  ],
  "Ferrous Sulfate": [
    { flags: { healX2: 1 }, note: "HP recovered doubled" },
    { flags: { pillMove: 5 }, note: "Changing position: 5 True Damage to the Main Body" }
  ],
  "Gabapentin": [
    { clear: ["Paralyzed"], note: "Paralyzed prevented" },
    { flags: { noAhegaoRoll: 1 }, note: "Can't roll against Ahegao" }
  ],
  "Haloperidol": [
    { immuneG: "Hallucikinesis", note: "Immune to Hallucikinesis" },
    { flags: { elemX2: 1 }, note: "Double damage from Elemental-imbued actions" }
  ],
  "Ivermectin": [
    { note: "Parasitization: a Tool back to Stage 4, an Incomplete one down Two Stages" },
    { status: "Weakness" }
  ],
  "Medroxyprogesterone": [{ note: "Can't be impregnated" }, { status: "Stunted" }],
  "Morphine": [
    {
      flags: { noDefeat: 1, noPhysStatus: 1 },
      clearPhys: 1,
      note: "Can't be defeated; Physical Status Effects negated"
    },
    { flags: { dmgTakenX: 2 }, note: "All damage taken doubled" }
  ],
  "Paroxetine": [
    {
      flags: { noPPGain: 1 },
      immune: ["Mindbreak"],
      note: "No PP gained (Sensitivity Rolls, Consumables), Mindbreak prevented"
    },
    { dice: { SEN: 100 }, note: "Sensitivity Rolls on a d100" }
  ],
  "Fluconazole": [
    { flags: { noFunga: 1 }, note: "Prevents and removes Funny Funga: Mushroom Host" },
    { status: "Heartache" }
  ]
};
function pillPart(t, name, def, turns, next, side) {
  const d = Object.assign({}, def);
  if (d.clear) {
    dropStatus(t, d.clear);
    delete d.clear;
  }
  if (d.clearPhys) {
    dropStatus(
      t,
      Object.keys(STATUS).filter(n => STATUS[n].t === "Physical")
    );
    delete d.clearPhys;
  }
  // Immunity to a Magic group (Aspirin: Hemokinesis, Haloperidol: Hallucikinesis): every Trait of it
  if (d.immuneG) {
    d.immune = E.filter(e => e.b === "Magic" && e.g === d.immuneG).map(e => e.n);
    delete d.immuneG;
  }
  const st = d.status;
  delete d.status;
  // Taking more of the Same Pill or Injectable while it is in effect restarts its Turn Duration (not a second copy)
  const nm = name + (side ? " (side effect)" : "");
  fxList(t)
    .filter(x => x.name === nm && x.src === "Pills & Injectables")
    .forEach(x => removeEffect(t, x.id));
  if (!side) t.cur.pillQ = (t.cur.pillQ || []).filter(q => q.name !== name);
  const e = addEffect(
    t,
    Object.assign({ name: name + (side ? " (side effect)" : ""), src: "Pills & Injectables", turns }, d)
  );
  if (next && e) e.next = 1;
  if (st && !t.status.some(s => s.name === st)) t.status.push({ name: st, turns, src: name });
  return e;
}
REG("Pills & Injectables", {
  order: 5,
  itemUI: (st, o, i) =>
    `<label class="inline">As ${sel(
      `items.${i}.form`,
      [
        ["Pill", "Pill (from next turn, 5 turns)"],
        ["Injectable", "Injectable (now, 3 turns)"]
      ],
      o.form || "Pill",
      'style="width:auto"'
    )}</label>${targetPick(st, o, i, "Give to", o.form === "Injectable" ? "Attack" : "Violate")}`,
  use: {
    cost: { AP: 1 },
    consume: 1,
    run(st, o) {
      const t = useTarget(st, o),
        name = (tierOf(BYKEY[o.key], o, 1) || ["?"])[0],
        inj = o.form === "Injectable";
      if (inj && !injLimb(t)) {
        note(tabName(t) + " has no Limb that isn't Covered by an Armor Piece: the Injectable can't be administered.");
        return false;
      }
      // forced on an Opponent: Violate (a Pill) or Attack (an Injectable)
      if (isFoe(st, t))
        return forceSend(
          st,
          t,
          { k: "pill", o: itemSnap(o), inj },
          (inj ? "Force-inject " : "Force-feed ") + name,
          false
        );
      if (!inj) {
        const g = wornRule(t, "noConsumables") || wornRule(t, "noSolid");
        if (g) {
          note(tabName(t) + " can't swallow it (" + g + ").");
          return false;
        }
      }
      return pillDose(st, o, t, inj);
    }
  },
  // a swallowed Pill's Side Effects follow its Benefits; doses and Overdosed reset on a rest. The True Damage Side Effects
  // (Ashwagandha: Casting Spells, Epimedium: Lewd or Violate Rolls, Ferrous Sulfate: Changing Position); Haloperidol's ×2 from
  // Elemental-imbued actions
  always: {
    castPaid(st) {
      const t = pillHurt(st, "pillCast", "casting a Spell");
      if (t) st.log.unshift({ title: "Side effect", body: t, turn: st.cur.turn, t: Date.now() });
    },
    offensiveRoll(st, key) {
      if (key === "LEW" || key === "VIO") {
        const t = pillHurt(st, "pillLV", key === "LEW" ? "a Lewd Roll" : "a Violate Roll");
        if (t) return " · " + t;
      }
    },
    moved(st) {
      const t = pillHurt(st, "pillMove", "changing position");
      if (t) st.log.unshift({ title: "Side effect", body: t, turn: st.cur.turn, t: Date.now() });
    },
    elemTaken(st, el) {
      const e = fxFlag(st, "elemX2");
      if (e) return { x: 2, txt: e.name + ": " + el + " damage ×2" };
    },
    turnStart(st, notes) {
      const Q = st.cur.pillQ || [];
      if (!Q.length) return;
      st.cur.pillQ = Q.filter(q => {
        if ((st.cur.turn | 0) < q.at) return true;
        const P = PILLS[q.name];
        if (P) pillPart(st, q.name, P[1], 5, false, true);
        notes.push(q.name + ": side effects for 5 turns");
        return false;
      });
    },
    rest(st) {
      if (!(st.cur.doses | 0) && !st.status.some(s => s.name === "Overdosed")) return;
      st.cur.doses = 0;
      dropStatus(st, ["Overdosed"]);
      return "Pills & Injectables: dose count reset";
    }
  }
});
// a Pill's True Damage Side Effect (flag k: its amount) on st
function pillHurt(st, k, why) {
  const e = fxFlag(st, k);
  if (!e) return "";
  const n = e.flags[k] | 0;
  trueHit(st, "Main Body", n, e.name);
  return e.name + ": " + n + " True Damage to the Main Body (" + why + ")";
}
// one dose of o (a Pill or Injectable) taken by t, given by st
function pillDose(st, o, t, inj) {
  const name = (tierOf(BYKEY[o.key], o, 1) || ["?"])[0],
    P = PILLS[name];
  {
    if (t.status.some(s => s.name === "Overdosed")) {
      t.hp["Main Body"] = 0;
      return name + ": " + tabName(t) + " was Overdosed and is Instantly Defeated (Main Body 0 HP)";
    }
    const c = computeFor(t),
      lim = Math.max(1, fl((c.stats.HP || c.totalHPmax) / 40)); // Max Total HP: the HP stat (the v9 ruling)
    t.cur.doses = (t.cur.doses | 0) + 1;
    if (P) {
      if (inj) {
        pillPart(t, name, P[0], 3);
        pillPart(t, name, P[1], 3, false, true);
      } else {
        pillPart(t, name, P[0], 5, true);
        (t.cur.pillQ = t.cur.pillQ || []).push({ name, at: (t.cur.turn | 0) + 6 });
      }
    }
    let x =
      name +
      (inj ? " injected" : " swallowed") +
      (t !== st ? " (" + tabName(t) + ")" : "") +
      " · dose " +
      t.cur.doses +
      " of " +
      lim;
    // Item Proficiency (Medical Mending): 5% of the recipient's Max Total HP healed / True Damage to the Main Body
    {
      const pf = ipState(st),
        mh = fl((c.totalHPmax || c.stats.HP) * 0.05);
      if (mh && pf.pro.has("Medical Mending")) x += " · Medical Mending: " + healPart(t, "Main Body", mh);
      else if (mh && pf.bad.has("Medical Mending")) {
        trueHit(t, "Main Body", mh, "Medical Mending (skill issue)");
        x += " · Medical Mending skill issue: " + mh + " True Damage";
      }
    }
    if (t.cur.doses > lim && !t.status.some(s => s.name === "Overdosed")) {
      t.status.push({ name: "Overdosed", turns: null });
      x += " · Overdosed";
    }
    if (name === "Ivermectin") x += tcMedicate(t, "Ivermectin"); // Tool Conversion: Medication (reg/toolconv.js)
    t.cur.ate = 1; // a Consumable taken (Sanitize's nausea)
    return x;
  }
}

// "used on the Turn before the Demon is Summoned": one Turn of its 10 has passed, or it was used just before the Battle
const fragrantBefore = st => {
  const e = fxNamed(st, "Fragrant Mixture");
  return !!e && (e.turns === 9 || (e.turns === 10 && !!e.flags.fragPre && (st.cur.turn | 0) <= 1));
};
REG("Fragrant Mixture", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = TABS.filter(t => t !== st && rangeBetween(st, t) === "Near");
    return L.length
      ? `<label class="inline">On ${sel(`items.${i}.to`, [["", "themself"]].concat(L.map(t => [TAB_ID(t), tabName(t) + (hasName(t, "Nosey Snout") ? " (Nosey Snout)" : "")])), o.to || "", 'style="width:auto"')}</label>`
      : "";
  },
  use: {
    cost: { AP: 2 },
    consume: true,
    run(st, o) {
      const t = useTarget(st, o);
      if (t !== st) {
        if (!hasName(t, "Nosey Snout")) return "sprayed on " + tabName(t) + " (no Nosey Snout to Disable)";
        addEffect(t, {
          name: "Fragrant Mixture (Nosey Snout Disabled)",
          src: tabName(st),
          turns: 10,
          flags: { noseyOff: 1 },
          note: "Nosey Snout Disabled for 10 Turns"
        });
        return "sprayed on " + tabName(t) + ": Nosey Snout Disabled for 10 Turns";
      }
      addEffect(st, {
        name: "Fragrant Mixture",
        src: "Fragrant Mixture",
        unique: 1,
        turns: 10,
        mods: { LEW: 5 },
        flags: Object.assign({ fragrant: 1 }, st.cur.inBattle ? {} : { fragPre: 1 }), // fragPre: used outside Battle
        note: "+5 Lewd; −10 Evasion against those with Nosey Snout (10 Turns)"
      });
      return "+5 Lewd for 10 Turns; −10 Evasion against Nosey Snout";
    }
  },
  always: {
    defendResult(st, win, p, k, c) {
      if (k !== "EVA" || !c || !fxFlag(st, "fragrant") || !noseyOn(tabOf(p.fromId))) return;
      const t = c.total - 10;
      return st.id.type === "Enemy" ? t > p.total : t >= p.total;
    }
  }
});
// ---- Medical supplies (10 = 1 Weight). Dressings are worn; cleansers and treatments are used up.
const MED = { w: 0.1 };
// Suction Cups: attached (2 AP, Nipples Exposed) they collect the Milk Lactation releases; a Grapple aimed at them detaches them and
// forces a Nipple Sensitivity Roll
const STORE_MAX = [4, 8, 16, 32],
  STORE_AIM = [-10, 0, 10, 20]; // the bigger the Max Weight Limit, the easier it is to Target: Pouch −10 … Backpack +20
REG("Extra Storage", {
  order: 5,
  aimPen: (t, o) => STORE_AIM[o.tier | 0] | 0,
  itemUI: (st, o, i) => {
    const L = st.items.filter(
      x => x !== o && !x.stored && !x.dropped && !drillOn(x) && BYKEY[x.key] && BYKEY[x.key].n !== "Extra Storage"
    );
    const inside = st.items.filter(x => x.stored === o.id);
    return (
      `<span class="tiny muted">${inside.length ? "holds " + inside.map(x => `${esc(itemName(x))} <button class="sm" data-a="itemOut" data-id="${x.id}" title="Take it out (1 AP in battle)">out</button>`).join(", ") : "empty"} · max ${STORE_MAX[o.tier | 0]} W</span>` +
      (L.length
        ? sel(
            `items.${i}.put`,
            [["", "— put in —"]].concat(L.map(x => [x.id, itemName(x)])),
            o.put || "",
            'style="width:auto"'
          )
        : "")
    );
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const x = st.items.find(y => y.id === o.put);
      if (!x) {
        note("Pick the item to put in.");
        return false;
      }
      const w =
        st.items
          .filter(y => y.stored === o.id)
          .reduce((a, y) => a + (itemProps(BYKEY[y.key], y).w || 0) * (y.qty || 1), 0) +
        (itemProps(BYKEY[x.key], x).w || 0) * (x.qty || 1);
      if (w > STORE_MAX[o.tier | 0]) {
        note("Too heavy: " + w + " > " + STORE_MAX[o.tier | 0] + " W.");
        return false;
      }
      x.stored = o.id;
      x.eq = false;
      o.put = "";
      return itemName(x) + " put in (contents " + w + " W, the " + itemName(o) + " weighs " + fl(w / 2) + ")";
    }
  },
  sync(st, o) {
    o.wPlus = fl(
      st.items
        .filter(y => y.stored === o.id)
        .reduce((a, y) => a + (itemProps(BYKEY[y.key], y).w || 0) * (y.qty || 1), 0) / 2
    );
  },
  destroyed(st, o) {
    const L = st.items.filter(y => y.stored === o.id);
    L.forEach(y => {
      delete y.stored;
      y.dropped = true;
    });
    return L.length ? L.map(itemName).join(", ") + " spill out (dropped)" : "";
  }
});
// Hyperspace Cube: like Extra Storage, with no limit: stored Items weigh nothing and can't be Targeted; 1 AP to put one in or take
// it out (itemOut); destroyed, what is inside is trapped until it is repaired
const REPAIR_TOOL = {
  "Sewing Kit": { trait: "Handyman", cloth: c => !/Armor|Environmental/.test((c.layer || "") + " " + (c.name || "")) },
  "Crazy Glue": {
    trait: "Handyman",
    item: e => /^Accessories|Ordinary|Something/.test(e.s || "") || e.g === "Pacification Equipment"
  },
  "Machinist’s Hammer": {
    trait: "Blacksmith",
    cloth: c => /Armor|Environmental/.test((c.layer || "") + " " + (c.name || "")),
    item: e => /Shields|Weapons/.test(e.s || "")
  },
  "Universal Screwdriver": { trait: "Tinker", item: e => /High Tech/.test(e.s || "") }
};
// Blacksmith (Weapons, Shields), Handyman (Apparel, Ordinary, Pacification Equipment, Something), Tinker (High Tech): a repair Roll
// reaches the item categories of the Traits the Character has (their tools' lists above)
const repairCatOk = (st, e) => Object.values(REPAIR_TOOL).some(T => T.item && hasName(st, T.trait) && T.item(e));
// what else the three Traits repair besides Items: [[id, text, HP / CD lost, its Max, run(n)]]. Clothing (Handyman: "Apparel"), Armor
// Pieces (Blacksmith), Power Armor and Mech Armor (Tinker), each piece's CD over every part; an Artificial Body (Tinker: Metallic
// Frame, Cybernetic Body Parts, R.A.P.E), their own or a Near Ally's, its HP over the parts concerned
const repairCloth = (st, c) =>
  (hasName(st, "Tinker") && (!!paOf(c) || !!c.integ)) ||
  (hasName(st, "Blacksmith") && c.layer === "Armor" && !paOf(c)) ||
  (hasName(st, "Handyman") && c.layer !== "Armor" && !paOf(c));
function artParts(t) {
  const c = computeFor(t),
    all = hasName(t, "Metallic Frame") || hasName(t, "Refined Automatonic Pacification Equipment (R.A.P.E)");
  return c.parts.map(p => p.n).filter(n => all || c.cyber.parts.has(n));
}
function repairMore(st) {
  const L = [];
  // n points over the parts, in order: each takes what it misses; past: what is left goes on the first (Dedicated Warrior's Exceed Max)
  const spread = (P, miss, add, n, past) => {
    let left = n;
    P.forEach(p => {
      const a = Math.min(left, miss(p));
      if (a > 0) add(p, a);
      left -= Math.max(0, a);
    });
    if (past && left > 0 && P.length) add(P[0], left);
  };
  if (!st.simpleCloth)
    (st.clothes || []).forEach(c => {
      if (!repairCloth(st, c)) return;
      const P = Object.keys(c.parts || {}),
        miss = p => Math.max(0, effMax(c, p) - effCd(c, p)),
        lost = P.reduce((a, p) => a + miss(p), 0),
        mx = P.reduce((a, p) => a + effMax(c, p), 0);
      if (lost > 0)
        L.push([
          "c:" + c.id,
          c.name + " " + (mx - lost) + "/" + mx + " CD",
          lost,
          mx,
          (n, past) => {
            spread(P, miss, (p, a) => (c.parts[p].cd = effCd(c, p) + a), n * cdRestoreX(st, c), past);
            regFire("clothRepaired", st, c);
          }
        ]);
    });
  if (hasName(st, "Tinker"))
    [st].concat(nearOf(st).filter(t => isAlly(t, st))).forEach(t => {
      const P = artParts(t);
      if (!P.length) return;
      P.sort((a, b) => (b === "Main Body") - (a === "Main Body"));
      const c = computeFor(t),
        I = integLost(t), // its Integrated Items' OD too: "HP / ID can be Restored using anything that Affects Items or Cybernetics"
        miss = p => (Array.isArray(p) ? p[1] : Math.max(0, c.maxOf(p) - c.hpOf(p))),
        mx = P.reduce((a, p) => a + c.maxOf(p), 0) + I.reduce((a, x) => a + x[2], 0);
      P.push(...I);
      const lost = P.reduce((a, p) => a + miss(p), 0);
      if (lost > 0)
        L.push([
          "b:" + TAB_ID(t),
          (t === st ? "Artificial Body" : tabName(t) + "'s Artificial Body") + " " + (mx - lost) + "/" + mx + " HP",
          lost,
          mx,
          n => spread(P, miss, (p, a) => (Array.isArray(p) ? integFix(p[0], a) : (t.hp[p] = c.hpOf(p) + a)), n, false)
        ]);
    });
  return L;
}
const repairTargets = (st, n) => {
  const R = REPAIR_TOOL[n],
    L = [];
  if (R.item)
    st.items.forEach(x => {
      const e = BYKEY[x.key],
        mx = e && itemProps(e, x).od;
      if (e && mx && R.item(e) && (x.od ?? mx) < mx)
        L.push(["i:" + x.id, itemName(x) + " " + (x.od ?? mx) + "/" + mx, mx - (x.od ?? mx)]);
    });
  if (R.cloth)
    (st.clothes || []).forEach(c => {
      if (!R.cloth(c)) return;
      const lost = Object.keys(c.parts || {}).reduce((a, p) => a + Math.max(0, effMax(c, p) - effCd(c, p)), 0);
      if (lost > 0) L.push(["c:" + c.id, c.name + " (−" + lost + " CD)", lost]);
    });
  return L;
};
// "it can help make Devious Traps extra sturdy, Doubling their OD. Or quickly dismantling them, Reducing them to 0 OD"
const SCREW_N = "Universal Screwdriver";
const screwUp = st => st.items.some(o => itemActive(o) && BYKEY[o.key].n === SCREW_N);
const screwTraps = st =>
  (ENC.traps || []).filter(
    t =>
      t.devious &&
      t.group === (groupOf(st) || {}).id &&
      (t.sprung || t.owner === TAB_ID(st) || isAlly(tabOf(t.owner) || st, st))
  );
const repairRec = n => ({
  order: 5,
  itemUI: (st, o, i) => {
    const L = repairTargets(st, n).concat(
      n === SCREW_N ? screwTraps(st).map(t => ["t:" + t.id, "Dismantle the Devious Trap here", 0]) : []
    );
    return L.length
      ? `<label class="inline">Repair ${sel(`items.${i}.fix`, [["", "—"]].concat(L.map(([v, l, d]) => [v, l + " · " + fl(d / 2) + " Mana"])), o.fix || "", 'style="width:auto"')}</label>`
      : '<span class="tiny muted">nothing it can repair</span>';
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const trap = n === SCREW_N && screwTraps(st).find(t => "t:" + t.id === o.fix);
      if (trap) {
        o.fix = "";
        return SCREW_N + ": Devious Trap " + dtBreak(trap);
      }
      if (inBattle()) {
        note("Repairing with Mana is done during a rest.");
        return false;
      }
      const t = repairTargets(st, n).find(x => x[0] === o.fix);
      if (!t) {
        note("Pick what to repair.");
        return false;
      }
      const cost = fl(t[2] / 2),
        dbl = hasName(st, REPAIR_TOOL[n].trait);
      if (manaHave(st) < cost) {
        note("Needs " + cost + " Mana.");
        return false;
      }
      manaSpend(st, cost);
      if (t[0][0] === "i") {
        const x = st.items.find(y => "i:" + y.id === t[0]),
          mx = itemProps(BYKEY[x.key], x).od;
        x.od = (x.od ?? mx) + t[2] * (dbl ? 2 : 1);
        if (x.broken && x.od > 0) delete x.broken;
      } else {
        const c = st.clothes.find(y => "c:" + y.id === t[0]);
        for (const p in c.parts) {
          const d = Math.max(0, effMax(c, p) - effCd(c, p));
          c.parts[p].cd = effCd(c, p) + d * (dbl ? 2 : 1) * cdRestoreX(st, c);
        }
      }
      o.fix = "";
      return (
        n +
        ": " +
        t[1].replace(/ \(.*$/, "") +
        " repaired for " +
        cost +
        " Mana (half)" +
        (dbl ? " · " + REPAIR_TOOL[n].trait + ": restored doubled, past the Max" : "")
      );
    }
  }
});
Object.keys(REPAIR_TOOL).forEach(n => REG(n, repairRec(n)));
// a stored / written Spell: the roll set to it and cast with no Mana (the reader must know it: the roll list holds only their own)
const castStored = (st, sp, from, noAP) => {
  const R = st.roll,
    keep = R.type;
  R.type = sp.type;
  const md = R.spMode;
  if (sp.mode) R.spMode = sp.mode; // Grimoire: a Combat Spell Stored with the Spell Mode it was Cast with
  st.cur.freeCast = Object.assign(
    { from, noAP: noAP ? 1 : 0 },
    sp.dmg != null ? { dmg: sp.dmg } : {}, // … and the Damage of the Caster who Stored it
    sp.turns ? { turns: sp.turns } : {} // a Stored Sustained Spell: the Turns bought
  );
  try {
    doCombatRoll();
  } finally {
    delete st.cur.freeCast;
    if (sp.mode) R.spMode = md;
  }
  if (R.type === sp.type && keep !== sp.type) R.type = keep;
};
const spellChoices = st => {
  const keep = st === ST;
  return keep ? rollTypeOptions().filter(([v]) => /^(TSPELL|SPELL):/.test(v)) : [];
};
const spellCostNow = (st, type) => {
  const R = st.roll,
    k = R.type;
  R.type = type;
  try {
    return rollManaNow() | 0;
  } finally {
    R.type = k;
  }
};
// Grimoire: Spells stored during a rest (their Mana cost paid then), cast later for no Mana; each is gone once cast; all lost at 0 OD
const GRIM_LIMIT = { 1: 4, 2: 8, 4: 16, 8: 32, 16: 64 },
  GRIM_OD = { 1: 10, 2: 15, 4: 20, 8: 25, 16: 30 };
REG("Grimoire", {
  order: 5,
  itemUI: (st, o, i) => {
    const S = o.spells || [],
      L = spellChoices(st);
    return `<label class="inline">Weight ${sel(
      `items.${i}.wt`,
      [
        ["0", "Feathery"],
        ["1", "Light"],
        ["2", "Medium"],
        ["4", "Heavy"],
        ["8", "Cumbersome"],
        ["16", "Leaden"]
      ].slice(1),
      String(o.wt || 1),
      'style="width:auto"'
    )}</label> <span class="tiny muted">${S.length} / ${GRIM_LIMIT[o.wt || 1]} stored${S.length ? ": " + S.map(x => esc(x.label)).join(", ") : ""}</span>${L.length ? ` <label class="inline">${inBattle() ? "Cast" : "Store"} ${sel(`items.${i}.pick`, [["", "—"]].concat(inBattle() ? S.map((x, j) => [String(j), x.label]) : L), o.pick || "", 'style="width:auto"')}</label>` : ""}${
      !inBattle() && L.length
        ? ` <label class="inline" title="A Sustained Spell lasts the Turns bought: its Cost × the Turns (Max 5)">Sustained Turns ${sel(
            `items.${i}.turns`,
            ["1", "2", "3", "4", "5"].map(v => [v, v]),
            String(o.turns || 1),
            'style="width:auto"'
          )}</label>`
        : ""
    }`;
  },
  use: {
    cost: { AP: 0 },
    run(st, o) {
      o.spells = o.spells || [];
      if ((o.od ?? GRIM_OD[o.wt || 1]) <= 0) {
        o.spells = [];
        note("The Grimoire is at 0 OD: its Spells are lost.");
        return false;
      }
      if (!inBattle()) {
        const L = spellChoices(st),
          x = L.find(([v]) => v === o.pick);
        if (!x) return (note("Pick a Spell to store."), false);
        if (o.spells.length >= GRIM_LIMIT[o.wt || 1]) return (note("The Grimoire is full."), false);
        // Sustained Spell Cost x Number of Turns Wanted = Mana Cost (Max 5 Turns); a Combat Spell keeps its Spell Mode and the
        // storer's Damage
        const R = st.roll,
          k0 = R.type;
        R.type = x[0];
        const ts = curTraitSpell(),
          cs = x[0].startsWith("SPELL:") ? C.spell.find(s => s.tier === x[0].slice(6)) : null;
        R.type = k0;
        const turns = ts && isSustained(ts) ? clamp(+o.turns || 1, 1, 5) : 0,
          m = spellCostNow(st, x[0]) * (turns || 1);
        if (manaHave(st) < m) return (note("Storing it costs " + m + " Mana."), false);
        manaSpend(st, m);
        const sp = { type: x[0], label: x[1] };
        if (turns) {
          sp.turns = turns;
          sp.label += " (" + turns + " Turn" + (turns > 1 ? "s" : "") + ")";
        }
        if (cs) {
          sp.mode = R.spMode || "Normal";
          sp.dmg = cs.dmg | 0;
          sp.label += " (" + sp.mode + ", " + sp.dmg + " dmg)";
        }
        o.spells.push(sp);
        o.pick = "";
        return sp.label + " stored (−" + m + " Mana)";
      }
      const j = +o.pick,
        sp = o.spells[j];
      if (!sp) return (note("Pick a stored Spell to cast."), false);
      o.spells.splice(j, 1);
      o.pick = "";
      castStored(st, sp, "the Grimoire");
      return sp.label + " cast from the Grimoire (no Mana; gone from it)";
    }
  }
});
// Magic Marker: writing a Spell costs double its AP and half its Mana; the written Spell is activated later for 0 AP, once
REG("Magic Marker", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = spellChoices(st);
    return o.written
      ? `<span class="tiny muted">written: ${esc(o.written.label)} (activate for 0 AP, once)</span>`
      : L.length
        ? `<label class="inline">Write ${sel(`items.${i}.pick`, [["", "—"]].concat(L), o.pick || "", 'style="width:auto"')}</label>`
        : "";
  },
  use: {
    cost: { AP: 0 },
    run(st, o) {
      if (o.written) {
        const sp = o.written;
        delete o.written;
        castStored(st, sp, "the Magic Marker", 1);
        return sp.label + " activated (0 AP, no Mana)";
      }
      const x = spellChoices(st).find(([v]) => v === o.pick);
      if (!x) return (note("Pick a Spell to write."), false);
      const m = fl(spellCostNow(st, x[0]) / 2),
        ap = 2 * Math.max(1, apCostOf(null, null));
      if (auto("abilityCost") && (st.cur.ap | 0) < ap) return (note("Writing it costs " + ap + " AP."), false);
      if (manaHave(st) < m) return (note("Writing it costs " + m + " Mana."), false);
      if (auto("abilityCost")) st.cur.ap -= ap;
      manaSpend(st, m);
      o.written = { type: x[0], label: x[1] };
      o.pick = "";
      return x[1] + " written (−" + ap + " AP, −" + m + " Mana, half)";
    }
  }
});
// P.R.I.S.O.N: dropped, a camouflaged Trap on its Position (trapCheck); triggered, an Evasion Roll against its Deployment Speed; caught:
// Arms and Legs Bound at 50 + (Weight × 10) − their BPD; with the Ass or Pussy Exposed, a Violate at 50 + (Weight × 5) once per turn.
// Its OD by Weight (Feathery 20 … Leaden 640) is kept on the Trap: once Triggered it can be Targeted (prison: on whoever it holds, a
// Dropped item hit without a roll; AOE / Omni at its Position through shinTrapsHit); at 0 OD it is Destroyed and frees them
const PRISON_SPEED = { 0: 100, 1: 85, 2: 70, 4: 55, 8: 40, 16: 25 };
const PRISON_OD = { 0: 20, 1: 40, 2: 80, 4: 160, 8: 320, 16: 640 };
const prisonTrap = st => st.cur.prison && (ENC.traps || []).find(x => x.prison && x.id === st.cur.prison.trap);
// the Trap's OD lowered by d; at 0 it is gone and everyone it holds is freed
function prisonDmg(tr, d) {
  tr.od = Math.max(0, (tr.od ?? PRISON_OD[tr.w | 0]) - d);
  let t = "P.R.I.S.O.N −" + d + " OD (" + tr.od + "/" + PRISON_OD[tr.w | 0] + ")";
  if (tr.od > 0) return t;
  ENC.traps = (ENC.traps || []).filter(x => x !== tr);
  const freed = TABS.filter(s => s.cur && s.cur.prison && s.cur.prison.trap === tr.id);
  freed.forEach(s => {
    Object.keys(s.boundBy || {}).forEach(l => {
      if ((s.boundBy[l] || {}).with !== "P.R.I.S.O.N") return;
      s.bound[l] = false;
      if (s.boundStr) delete s.boundStr[l];
      delete s.boundBy[l];
    });
    delete s.cur.prison;
  });
  return t + " · Destroyed" + (freed.length ? ": " + freed.map(tabName).join(", ") + " freed" : "");
}
const PRISON_N = "P.R.I.S.O.N (Pressure Reactive Impalement Subject Objectification Neutralizer)";
const prisonVio = (t, by, w) => {
  const z = !zoneCovered(t, "P") && /Pussy|Both/.test(t.id.genitals || "") ? "P" : !zoneCovered(t, "A") ? "A" : "";
  if (!z) return "";
  pushIncoming(t, tabOf(by) || ST, {
    type: "VIO",
    label: "P.R.I.S.O.N (Violate)",
    total: 50 + w * 5,
    zone: z,
    dmg: 0,
    using: "Item: P.R.I.S.O.N",
    def: ["STR"]
  });
  return " · its bar tries to Penetrate the " + ZONENAME[z] + " (" + (50 + w * 5) + ")";
};
REG(PRISON_N, {
  order: 5,
  itemUI: (st, o, i) =>
    `<label class="inline">Weight ${sel(
      `items.${i}.wt`,
      [
        ["0", "Feathery"],
        ["1", "Light"],
        ["2", "Medium"],
        ["4", "Heavy"],
        ["8", "Cumbersome"],
        ["16", "Leaden"]
      ],
      String(o.wt || 0),
      'style="width:auto"'
    )}</label>`,
  use: {
    cost: { AP: 0 },
    run(st, o) {
      const w = +o.wt || 0;
      placeTrap(PRISON_N, { prison: 1, w, keep: 1, od: PRISON_OD[w] });
      o.eq = false;
      o.dropped = true;
      return "P.R.I.S.O.N dropped on their Position (camouflaged; Deployment Speed " + PRISON_SPEED[w] + ")";
    }
  },
  spellLand(p) {
    const w = p.prisonW | 0,
      c = computeFor(ST),
      str = Math.max(1, 50 + w * 10 - (c.stats.BPD | 0)),
      L = c.parts.map(x => x.n).filter(n => /Arm|Leg/.test(n));
    L.forEach(n => {
      ST.bound[n] = true;
      (ST.boundStr = ST.boundStr || {})[n] = str;
      (ST.boundBy = ST.boundBy || {})[n] = { by: p.fromId, name: p.from, with: "P.R.I.S.O.N" };
    });
    ST.cur.prison = { by: p.fromId, w, trap: p.prisonId };
    return (
      "Caught by P.R.I.S.O.N: " +
      L.join(", ") +
      " Bound (Bound Roll Strength " +
      str +
      "), Evasion disabled" +
      prisonVio(ST, p.fromId, w)
    );
  },
  always: {
    turnStart(st, notes) {
      const pr = st.cur.prison;
      if (!pr) return;
      if (!Object.values(st.boundBy || {}).some(b => b && b.with === "P.R.I.S.O.N")) {
        delete st.cur.prison;
        return;
      }
      const v = prisonVio(st, pr.by, pr.w);
      if (v) notes.push("P.R.I.S.O.N" + v);
    },
    battleEnd(st) {
      delete st.cur.prison;
    },
    // the Triggered Trap holding them: a Target (it lies on the ground: a Dropped item, hit without a roll)
    itemTargets(t) {
      const tr = prisonTrap(t);
      if (!tr || !(tr.od > 0)) return;
      return [
        {
          id: "prison:" + tr.id,
          label: "P.R.I.S.O.N (" + tr.od + "/" + PRISON_OD[tr.w | 0] + " OD) · holding them",
          pen: 0,
          dropped: true
        }
      ];
    },
    itemTargetHit(st, p) {
      const id = ((p.item || {}).id || "").match(/^prison:(.*)$/);
      if (!id) return;
      const tr = (ENC.traps || []).find(x => x.prison && x.id === id[1]);
      if (!tr) return "P.R.I.S.O.N is no longer there";
      if (p.type !== "ATT" && !String(p.type).startsWith("SPELL")) return "P.R.I.S.O.N: no effect";
      const x = (p.imbue || []).reduce((m, k) => m * ((IMBUE[k] && IMBUE[k].itemX) || 1), 1);
      return prisonDmg(tr, fl((p.dmg | 0) * x));
    }
  }
});
// S.U.C.C: active (used, or dropped), every Spell aimed at anyone Near it is drawn in (not one cast on oneself)
const succNear = t =>
  TABS.some(h =>
    h.items.some(
      o =>
        BYKEY[o.key] &&
        BYKEY[o.key].n === "S.U.C.C (Supernatural Unit Concavity Creator)" &&
        o.succOn &&
        (h === t || rangeBetween(h, t) === "Near")
    )
  );
// Any Apparitions or Characters under the effects of Incorporeal Near the active S.U.C.C: unable to Change Positions, vulnerable to
// Physical Actions (appGhost, sendIncoming, moveHeld). Sustained Spells Cast before it was active stay (only new casts are drawn in)
const succHolds = t => succNear(t) && (!!recOf(t, "Apparition") || !!fxNamed(t, "Incorporeal"));
REG("S.U.C.C (Supernatural Unit Concavity Creator)", {
  order: 5,
  itemUI: (st, o) => `<span class="tiny muted">${o.succOn ? "active" : "off"}</span>`,
  use: {
    cost: { AP: 1 },
    run(st, o) {
      o.succOn = !o.succOn;
      return o.succOn ? "active: Spells aimed at anyone Near it are drawn in" : "switched off";
    }
  }
});
// R.O.C.K.E.T: load an Item (1 AP; it can't be Targeted), then launch it at a Far or Distant opponent: they must roll 70 (Far) / 50
// (Distant) or more to avoid it. An Explosive's damage is doubled; any other Item deals Extra Physical Damage by its Weight (doubled with
// Combat Pragmatist); Restraints launched are rule text
const ROCKET_N = "R.O.C.K.E.T (Reusable Object Compact Kinetic Ejection Thruster)",
  ROCKET_EPD = { 0: 1, 1: 2, 2: 4, 4: 8, 8: 16, 16: 32 };
const rocketOf = st => st.items.find(o => BYKEY[o.key] && BYKEY[o.key].n === ROCKET_N && o.eq && !o.dropped);
const rocketLoad = st => {
  const r = rocketOf(st);
  return r && r.loaded && st.items.find(x => x.id === r.loaded);
};
// Restraints launched from afar: Rope / Steel Chains bind Two Legs, All Arms or the Wings (o.rbind), the Titanium Carbon Fiber Net
// All, Hardening Glue Any (the part aimed at). Evaded or Defended, it is Dropped at the Position where the Opponent was Targeted
const ROCKET_PE = {
  "Rope": "pick",
  "Steel Chains": "pick",
  "Titanium Carbon Fiber Net": "all",
  "Hardening Glue": "any"
};
const ROCKET_BIND = { Legs: /Leg/, Arms: /Arm/, Wings: /Wing/ };
const rocketPE = x => !!x && ROCKET_PE[BYKEY[x.key].n];
function rocketBind(A, T, x, part, how) {
  T.items = T.items || [];
  A.items.push(x);
  const n = BYKEY[x.key].n,
    k = ROCKET_PE[n],
    c = computeFor(T),
    at =
      k === "any"
        ? c.parts.some(p => p.n === part)
          ? part
          : "Main Body"
        : (c.parts.find(p => (k === "all" ? true : ROCKET_BIND[how || "Legs"].test(p.n))) || {}).n;
  // the Snake Body: only Rope, Steel Chains or the Net (Serpentine Creature)
  if (!at || (at === "Snake Body" && k === "any")) {
    A.items.splice(A.items.indexOf(x), 1);
    return rocketMissDrop(A, T, x, at ? "the Snake Body can't be Bound by it" : "nothing to bind");
  }
  const txt = pePlaceOn(A, T, x, { type: "GRA", at, zone: "" }),
    r = (T.peApplied || [])[(T.peApplied || []).length - 1];
  if (!r || r.key !== x.key) return txt;
  if (k !== "any") {
    peFreeParts(T, r);
    return txt + " · " + peBindParts(T, r, k === "all" ? /./ : ROCKET_BIND[how || "Legs"]);
  }
  return txt;
}
// the launched Restraint lies at the Position where the Opponent was Targeted
function rocketMissDrop(A, T, x, why) {
  const g = groupOf(T);
  if (!g) return "";
  pileOf(g.id).push({ o: Object.assign(x, { eq: false }), owner: TAB_ID(A), why: why || "launched" });
  return itemName(x) + " lies at " + groupLabel(g);
}
REG(ROCKET_N, {
  order: 5,
  orders: { missed: 20.5 },
  // "R.O.C.K.E.T must be Equipped to Two Limbs"
  item: { twoArms: 1 },
  // its launch reaches Far and Distant targets (and only those: the special refuses Near)
  rangeOK(st, o) {
    const sr = curSR();
    return !!(sr && sr.name === ROCKET_N && o.eq && !o.dropped);
  },
  itemUI: (st, o, i) => {
    const L = st.items.filter(x => x !== o && !x.stored && !x.dropped && BYKEY[x.key]);
    const ld = o.loaded && st.items.find(x => x.id === o.loaded);
    return ld
      ? `<span class="tiny muted">loaded: ${esc(itemName(ld))} (launch it with the R.O.C.K.E.T roll)</span>` +
          (rocketPE(ld) === "pick"
            ? `<label class="inline">Binds ${sel(
                `items.${i}.rbind`,
                Object.keys(ROCKET_BIND).map(k => [
                  k,
                  k === "Legs" ? "Two Legs" : k === "Arms" ? "All Arms" : "the Wings"
                ]),
                o.rbind || "Legs",
                'style="width:auto"'
              )}</label>`
            : "")
      : `<label class="inline">Load ${sel(`items.${i}.put`, [["", "—"]].concat(L.map(x => [x.id, itemName(x)])), o.put || "", 'style="width:auto"')}</label>`;
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const x = st.items.find(y => y.id === o.put);
      if (o.loaded) return (note("It's already loaded."), false);
      if (!x) return (note("Pick the Item to load."), false);
      o.loaded = x.id;
      x.stored = o.id;
      x.eq = false;
      o.put = "";
      return itemName(x) + " loaded (it can't be Targeted)";
    }
  },
  special: {
    roll: "ATT",
    label: "R.O.C.K.E.T launch",
    avail: () => !!rocketLoad(ST),
    ok: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      return t && rangeBetween(ST, t) === "Near" ? "It can't Target a Near character" : "";
    },
    dmg: () => {
      const x = rocketLoad(ST);
      if (!x) return 0;
      if (rocketPE(x)) return 0; // a Restraint pacifies: no damage
      const e = BYKEY[x.key];
      if (e.n === "Explosive Crash") return boomDmg(x) * 2 * demoX(ST);
      return (ROCKET_EPD[itemProps(e, x).w | 0] || 1) * (hasName(ST, "Combat Pragmatist") ? 2 : 1);
    },
    info: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs),
        x = rocketLoad(ST),
        r = rocketOf(ST);
      return Object.assign(
        { total: t && rangeBetween(ST, t) === "Distant" ? 50 : 70, orGreater: 1 },
        rocketPE(x) ? { rocketPE: JSON.parse(JSON.stringify(x)), rocketBind: (r && r.rbind) || "Legs" } : {}
      );
    },
    // a launched Restraint that lands: placed on them, binding what it binds
    land: p => {
      if (!p.rocketPE) return "";
      const A = tabOf(p.fromId);
      if (!A) return "";
      const x = Object.assign(JSON.parse(JSON.stringify(p.rocketPE)), { eq: true });
      delete x.stored;
      return " · " + rocketBind(A, ST, x, p.part, p.rocketBind);
    },
    after: () => {
      const r = rocketOf(ST),
        x = rocketLoad(ST);
      if (!r || !x) return;
      delete r.loaded;
      ST.items.splice(ST.items.indexOf(x), 1);
    }
  },
  // "If the Opponent Succeeds, the Pacification Equipment is considered Dropped and will remain at the Position where the
  // Opponent was Targeted"
  missed(A, o, p, k, T) {
    if (!p.rocketPE || !T || !firstCopy(A, o)) return;
    const x = JSON.parse(JSON.stringify(p.rocketPE));
    delete x.stored;
    return " · " + rocketMissDrop(A, T, x, "launched, avoided");
  }
});
// Umbrella (Feather Weight): stays Airborne after Flight / Vacuum Jump! end (Teleportation, Toss!, Jump! too when they fall the same way)
// for up to 3 (Toss! / Jump!: 2) turns, then falls
const UMB_MAX = { Flight: 3, Teleportation: 3, "Toss!": 2, "Jump!": 2, "Vacuum Jump!": 3 };
// "Vacuum Jump! | 0 AP to remain Airborne" for a Feather Weight Character with one Equipped (effects.js fxTurnStart)
const umbUp = st =>
  hasName(st, "Feather Weight") &&
  st.items.some(o => o.eq && !o.dropped && BYKEY[o.key] && BYKEY[o.key].n === "Umbrella");
REG("Umbrella", {
  order: 5,
  staysAirborne(st, o, src) {
    if (!o.eq || o.dropped || !hasName(st, "Feather Weight")) return;
    if (o.floatLeft > 0) return "Umbrella";
    const m = UMB_MAX[src];
    if (!m) return;
    o.floatLeft = m;
    return "Umbrella";
  },
  turnStart(st, o, notes) {
    if (!(o.floatLeft > 0)) return;
    o.floatLeft--;
    if (o.floatLeft > 0) return notes.push("Umbrella: still Airborne (" + o.floatLeft + " more turn(s))");
    const f = fallDown(st, "Umbrella");
    if (f) notes.push(f);
  }
});
// "There is a line of Exotic Dildos modeled after each of the Four Exotic Meat Cocks, allowing their Effects to be used. Only One
// Exotic Meat per Exotic Dildo" (o.exo). The Strap-On Dildo and the Strap-On Gag "can have the same properties as an Exotic or Cursed
// Dildo" (o.exo "cursed")
const EXO_FX = [
  ["knot", "Tying The Knot"],
  ["bumpy", "Bumpy Ride"],
  ["drill", "Drill Bit"],
  ["worm", "Prehensile Worm"]
];
const exoUI = cursed => (st, o, i) =>
  `<label class="inline">${cursed ? "Properties" : "Exotic Meat"} ${sel(
    "items." + i + ".exo",
    [["", "— none —"]].concat(
      EXO_FX.map(([k, n]) => [k, (cursed ? "Exotic Dildo: " : "") + n]),
      cursed ? [["cursed", "Cursed Dildo"]] : []
    ),
    o.exo || "",
    'style="width:auto"'
  )}</label>`;
// the one this Violate Roll is made with: {fx, n: the part the Roll uses}, or {}
function exoUse(st) {
  const R = st.roll;
  if (R.type !== "VIO") return {};
  if (R.peUse) {
    const o = st.items.find(x => x.id === R.peUse);
    return o && o.exo ? { fx: o.exo, n: "Item: " + itemName(o) } : {};
  }
  // an Exotic Dildo already inside, pushed deeper
  const T = R.vsPeIn && tabOf(R.vs),
    q = T && (T.peApplied || []).find(x => x.id === R.vsPeIn);
  if (q) return q.src && q.src.exo ? { fx: q.src.exo, n: "Item: " + BYKEY[q.key].n } : {};
  if (!/^Item: /.test(R.part || "")) return {};
  const o = st.items.find(
    x => x.exo && itemActive(x) && (REGS[BYKEY[x.key].n].item || {}).violateWith && "Item: " + itemName(x) === R.part
  );
  if (o) return { fx: o.exo, n: R.part };
  const r = (st.peApplied || []).find(x => x.src && x.src.exo && BYKEY[x.key] && "Item: " + BYKEY[x.key].n === R.part);
  return r ? { fx: r.src.exo, n: R.part } : {};
}
// Tying The Knot on an inserted Exotic Dildo: from Stage 4 it can't be taken out
const exoKnotted = (st, r) => {
  const h = r.part === "Mouth" ? "Oral" : r.part,
    A = r.by && tabOf(r.by);
  return (
    inBattle() && !!r.src && r.src.exo === "knot" && (st.pen[h] | 0) >= 4 && !defeatedNow(st) && !(A && defeatedNow(A))
  );
};
const CURSED_D = () => REGS["Cursed Dildo"].applied;
REG("Exotic Dildo", {
  order: 5,
  itemUI: exoUI(false),
  // shared by the three (the roller's, then the one penetrated)
  always: {
    // Prehensile Worm: "One Extra Lewd or Violate Roll can be performed … Once per Turn for 0 AP"
    apCost(st, w) {
      if (w && exoUse(st).fx === "worm" && st.cur.exoWorm !== st.cur.turn) return 0;
    },
    offensiveRoll(st) {
      if (exoUse(st).fx === "worm" && st.cur.exoWorm !== st.cur.turn) {
        st.cur.exoWorm = st.cur.turn;
        return " · Prehensile Worm: 0 AP (once per turn)";
      }
    },
    send(st, P) {
      if (P.type !== "VIO") return;
      const x = exoUse(st);
      if (!x.fx) return;
      P.exo = x.fx;
      if (x.fx === "bumpy") P.sensBonus = (P.sensBonus | 0) + 5;
    },
    landed(A, T, p) {
      if (!T || !p.exo || p.noPen) return;
      if (p.exo === "bumpy") {
        trueHit(T, "Main Body", 2, "Bumpy Ride (" + tabName(A) + ")");
        return "Bumpy Ride: 2 damage";
      }
      const h = holeFor(p.zone);
      if (!h) return;
      if (p.exo === "knot") (T.cur.exoIn = T.cur.exoIn || {})[h] = { fx: "knot" };
      if (p.exo === "cursed" && !((T.cur.exoIn || {})[h] || {}).id)
        (T.cur.exoIn = T.cur.exoIn || {})[h] = { fx: "cursed", id: uid(), pend: 1 };
    },
    // the Cursed one: "Upon Penetration, the Opponent is afflicted with a Random Curse … will disappear upon removal"
    sync(st) {
      const I = st.cur.exoIn;
      if (!I) return;
      const say = t => t && st.log.unshift({ title: "Cursed Dildo", body: t, turn: st.cur.turn, t: Date.now() });
      for (const h in I) {
        const r = I[h],
          inside = (st.pen[h] | 0) > 0;
        if (inside && r.pend) {
          delete r.pend;
          say(CURSED_D().placed(st, r));
        } else if (!inside) {
          delete I[h];
          if (r.fx === "cursed" && !r.pend) say(CURSED_D().removed(st, r));
        }
      }
      if (!Object.keys(I).length) delete st.cur.exoIn;
    },
    orgasm(st) {
      for (const r of Object.values(st.cur.exoIn || {})) r.keep = 1;
    },
    ejac(st) {
      for (const r of Object.values(st.cur.exoIn || {})) r.keep = 1;
    },
    // Tying The Knot: from Stage 4 "Release is not possible"; a Dildo doesn't Ejaculate, so until one of the two is Defeated
    releaseBlockBy(A, t, hole) {
      if (
        (A.cur.inBattle || t.cur.inBattle) &&
        ((t.cur.exoIn || {})[hole] || {}).fx === "knot" &&
        (t.pen[hole] | 0) >= 4 &&
        /^Item: /.test(((t.penBy || {})[hole] || {}).with || "") &&
        !defeatedNow(A) &&
        !defeatedNow(t)
      )
        return "Knotted: can't be released until one of them is Defeated (Tying The Knot)";
    }
  }
});
REG("Strap-On Dildo", {
  order: 5,
  item: { violateWith: 1 },
  itemUI: exoUI(true),
  equipBlock(st) {
    return (st.pen.Pussy | 0) > 0 ? "A Strap-On Dildo can't be put on while the Pussy is penetrated" : "";
  }
});
// Double-Sided Dildo: once it has them at Stage 3 or deeper, the user inserts the other end: their own Pussy at Stage 5
const DSD = "Item: Double-Sided Dildo";
// "All Violate Rolls with the Dildo while it is inserted into Both Pussies are made with their Pussy. This applies to the Opponent as
// well": the part st's Violate Roll at roll.vs uses ("Pussy"), or "". The one holding it: when the Roll uses the Dildo; the Opponent has
// nothing else to pick, so when no other part is chosen
function dsdPart(st) {
  const R = st.roll,
    t = R.type === "VIO" && R.vs && tabOf(R.vs);
  if (!t) return "";
  const isD = r => !!r && !!BYKEY[r.key] && BYKEY[r.key].n === "Double-Sided Dildo";
  // v took the other end of u's Dildo: it is in u's hands and in both Pussies
  const held = (u, v) => {
    const b = (u.penBy || {}).Pussy;
    return (
      (v.peApplied || []).some(r => isD(r) && r.by === TAB_ID(u)) &&
      !!b &&
      b.with === DSD &&
      b.by === TAB_ID(v) &&
      (u.pen.Pussy | 0) > 0 &&
      (v.pen.Pussy | 0) > 0
    );
  };
  if (held(st, t))
    return isD(st.items.find(o => o.id === R.peUse)) || isD((t.peApplied || []).find(r => r.id === R.vsPeIn))
      ? "Pussy"
      : "";
  return held(t, st) && (!R.part || R.part === "Pussy") ? "Pussy" : "";
}
REG("Double-Sided Dildo", {
  order: 5,
  always: {
    preRoll(st) {
      const p = dsdPart(st);
      if (p) st.roll.part = p;
    },
    send(st, P) {
      if (P.type === "VIO" && !P.pe && !P.peIn && dsdPart(st)) {
        P.using = DSD;
        P.label += " (the Double-Sided Dildo)";
      }
    }
  },
  use: {
    cost: { AP: 0 },
    run(st, o) {
      let hit = null;
      TABS.forEach(t =>
        (t.peApplied || []).forEach(r => {
          if (!hit && r.by === TAB_ID(st) && BYKEY[r.key] && BYKEY[r.key].n === "Double-Sided Dildo") {
            const h = r.part === "Mouth" ? "Oral" : r.part;
            if ((t.pen[h] | 0) >= 3) hit = [t, h];
          }
        })
      );
      if (!hit) return (note("The Dildo must be in them at Stage 3 or deeper."), false);
      if (!(st.id.genitals === "Pussy" || st.id.genitals === "Both"))
        return (note("It needs the user's Pussy."), false);
      st.pen.Pussy = Math.max(st.pen.Pussy | 0, 5);
      (st.penBy = st.penBy || {}).Pussy = {
        by: TAB_ID(hit[0]),
        name: tabName(hit[0]),
        with: "Item: Double-Sided Dildo"
      };
      return "the other end inside: Pussy Stage 5 (Violate Rolls with the Dildo are made with the Pussy, theirs too)";
    }
  }
});
// Rolled Gauze: HP recovered on the body part it is worn on is doubled (Heal, healing over time)
const gauzeX = (st, part) =>
  st &&
  st.items.some(
    o => o.eq && !o.dropped && BYKEY[o.key] && BYKEY[o.key].n === "Rolled Gauze" && (o.slot || "Main Body") === part
  )
    ? 2
    : 1;
REG("Hyperspace Cube", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = st.items.filter(
      x => x !== o && !x.stored && !x.dropped && !drillOn(x) && BYKEY[x.key] && BYKEY[x.key].n !== "Hyperspace Cube"
    );
    const inside = st.items.filter(x => x.stored === o.id);
    const broken = (o.od ?? itemProps(BYKEY[o.key], o).od) <= 0;
    return (
      `<span class="tiny muted">${inside.length ? "holds " + inside.map(x => esc(itemName(x)) + (broken ? "" : ` <button class="sm" data-a="itemOut" data-id="${x.id}" title="Take it out (1 AP in battle)">out</button>`)).join(", ") + (broken ? " (trapped until it is repaired)" : "") : "empty"}</span>` +
      (L.length && !broken
        ? sel(
            `items.${i}.put`,
            [["", "— put in —"]].concat(L.map(x => [x.id, itemName(x)])),
            o.put || "",
            'style="width:auto"'
          )
        : "")
    );
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if ((o.od ?? itemProps(BYKEY[o.key], o).od) <= 0) {
        note("The Hyperspace Cube is destroyed: repair it first.");
        return false;
      }
      const x = st.items.find(y => y.id === o.put);
      if (!x) {
        note("Pick the item to put in.");
        return false;
      }
      x.stored = o.id;
      x.eq = false;
      o.put = "";
      return itemName(x) + " put in the Hyperspace Cube (weightless, can't be Targeted)";
    }
  },
  sync(st, o) {
    o.wPlus = 0;
  },
  destroyed(st, o) {
    const n = st.items.filter(y => y.stored === o.id).length;
    return n ? n + " item(s) trapped inside until it is repaired" : "";
  }
});
// Dryer: removes Wet
REG("Dryer", {
  order: 5,
  itemUI: (st, o, i) => targetPick(st, o, i),
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const t = useTarget(st, o),
        had = dropStatus(t, ["Wet"]);
      return (had.length ? "Wet removed" : "not Wet") + (t !== st ? " (" + tabName(t) + ")" : "");
    }
  }
});
// Mimikaki: on a willing ally or an opponent whose Evasion is disabled: a Non-Erotic (Animal Ears: Ear) Sensitivity Roll and −10
// Resistance for 1 turn, stacking
const earPickTargets = st =>
  TABS.filter(
    t => t !== st && (isAlly(t, st) || computeFor(t).dice.disabled.has("EVA")) && rangeBetween(st, t) === "Near"
  );
REG("Mimikaki", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = earPickTargets(st);
    return `<label class="inline">On ${sel(`items.${i}.to`, [["", "themself"]].concat(L.map(t => [TAB_ID(t), tabName(t)])), o.to || "", 'style="width:auto"')}</label>`;
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const t = useTarget(st, o);
      if (t !== st && !earPickTargets(st).includes(t)) {
        note("A willing ally, or an opponent whose Evasion is disabled, Near.");
        return false;
      }
      const e = stackFx(
        t,
        "Mimikaki",
        tabName(st),
        "RES",
        -10,
        x => "Resistance " + x.mods.RES + " (Mimikaki, 1 turn)"
      );
      if (e) e.turns = 1;
      const ears = lewdZonesOf(t).some(([k]) => k === "EARS");
      return (
        "Mimikaki: " +
        sensAs(t, ears ? "EARS" : "NE", 0, "Mimikaki") +
        " · Resistance −10 for 1 turn" +
        (t !== st ? " (" + tabName(t) + ")" : "")
      );
    }
  }
});
// Heavy Duty Duct Tape: in battle, 1 ID back on an Item at 0 ID (not a Consumable), or 1 HP on a body part at 0 HP
REG("Heavy Duty Duct Tape", {
  order: 5,
  itemUI: (st, o, i) => {
    const c = computeFor(st),
      L = st.items
        .filter(
          x =>
            x !== o &&
            BYKEY[x.key] &&
            BYKEY[x.key].s !== "Consumable" &&
            itemProps(BYKEY[x.key], x).od &&
            (x.od ?? 1) <= 0
        )
        .map(x => [x.id, itemName(x) + " (0 ID)"])
        .concat(c.parts.filter(p => c.hpOf(p.n) <= 0).map(p => ["part:" + p.n, p.n + " (0 HP)"]));
    return L.length
      ? `<label class="inline">Fix ${sel(`items.${i}.fix`, [["", "—"]].concat(L), o.fix || "", 'style="width:auto"')}</label>`
      : '<span class="tiny muted">nothing at 0</span>';
  },
  use: {
    cost: { AP: 2 },
    run(st, o) {
      const f = o.fix || "";
      if (/^part:/.test(f)) {
        const p = f.slice(5);
        if (computeFor(st).hpOf(p) > 0) return false;
        st.hp[p] = 1;
        o.fix = "";
        return p + " back to 1 HP";
      }
      const x = st.items.find(y => y.id === f);
      if (!x || (x.od ?? 1) > 0) {
        note("Pick something at 0.");
        return false;
      }
      x.od = 1;
      if (x.broken) delete x.broken;
      o.fix = "";
      return itemName(x) + " back to 1 ID";
    }
  }
});
// Brush (2 AP, on themself or an ally): removes Frizzled; Mana Porosity and Fluffy MR doubled for 20 turns; brushing Animal Ears and
// Tails brings their Sensitivity Rolls
REG("Brush", {
  order: 5,
  itemUI: (st, o, i) => targetPick(st, o, i),
  use: {
    cost: { AP: 2 },
    run(st, o) {
      const t = useTarget(st, o),
        out = [];
      const fz = fxNamed(t, "Frizzled");
      if (fz) {
        fxEnd(t, fz, "Brush");
        out.push("Frizzled removed");
      }
      // Mana Porosity (Hair MR) and Fluffy (Prehensile Tail, MR): their MR added again for 20 turns
      const tc = computeFor(t),
        mods = {};
      ["MR", "HAIRMR"].forEach(k => {
        const v = (tc.g(k).list || [])
          .filter(c => c.op === "+" && /Mana Porosity|Fluffy/.test(c.src || ""))
          .reduce((a, c) => a + (+c.v || 0), 0);
        if (v) mods[k] = v;
      });
      if (Object.keys(mods).length) {
        addEffect(t, {
          name: "Brushed",
          src: tabName(st),
          unique: 1,
          turns: 20,
          mods,
          note: "Mana Porosity / Fluffy MR doubled"
        });
        out.push("Mana Porosity / Fluffy MR doubled for 20 turns");
      }
      const Z = lewdZonesOf(t).map(([k]) => k);
      if (Z.includes("EARS")) out.push(sensAs(t, "EARS", 0, "Brush"));
      if (Z.includes("TAIL")) out.push(sensAs(t, "TAIL", 0, "Brush"));
      return (
        "Brush" + (t !== st ? " (" + tabName(t) + ")" : "") + ": " + (out.length ? out.join(" · ") : "nothing to fix")
      );
    }
  }
});
// Clasp: "Disables use of One Tail or Tendril from Ponytail, Twintail, and Tangled": that Tail's or Tendril's AP is lost while it is worn
const claspOn = st => (hasItem(st, "Clasp") ? 1 : 0);
const claspTail = st =>
  claspOn(st) && (hasName(st, "Prehensile Ponytail") || hasName(st, "Prehensile Twintail")) ? 1 : 0;
REG("Clasp", {
  order: 5,
  mods(st) {
    if (claspTail(st)) return [["AP", -1, "Clasp: One Tail Disabled"]];
  },
  block(st) {
    if (st.roll.part === "Hair" && hasName(st, "Prehensile Ponytail"))
      return ["Clasp", "The Ponytail is Disabled by the Clasp"];
  }
});
// Comb (2 AP, on themself or an ally): Destroys a Hair Tendril of Tangled Hair (Hair Mana −250), and takes the Hair's Evasion Penalty
// away for 10 Turns
const COMBED = "Combed";
REG("Comb", {
  order: 5,
  itemUI: (st, o, i) =>
    targetPick(st, o, i) +
    (hasName(useTarget(st, o), "Tangled")
      ? ` <label class="inline">${sel(
          `items.${i}.comb`,
          [
            ["", "Only remove the Evasion Penalty"],
            ["tendril", "Also Destroy a Hair Tendril (Hair Mana −250)"]
          ],
          o.comb || "",
          'style="width:auto"'
        )}</label>`
      : ""),
  use: {
    cost: { AP: 2 },
    run(st, o) {
      const t = useTarget(st, o),
        out = [];
      if (!hasHair(t)) {
        note(tabName(t) + " has no Hair to comb.");
        return false;
      }
      if (o.comb === "tendril" && hasName(t, "Tangled") && (t.cur.hair | 0) >= 250) {
        const was = t.cur.hair | 0;
        t.cur.hair = Math.max(0, was - 250);
        out.push("a Hair Tendril Destroyed: Hair Mana " + was + " → " + t.cur.hair);
      }
      addEffect(t, {
        name: COMBED,
        src: tabName(st),
        unique: 1,
        turns: 10,
        flags: { hairEvaFree: 1 },
        note: "No Evasion Penalty from Hair"
      });
      out.push("no Evasion Penalty from Hair for 10 Turns");
      return "Comb" + (t !== st ? " (" + tabName(t) + ")" : "") + ": " + out.join(" · ");
    }
  }
});
// Yoni Egg: inserted (equipped) in the Pussy, MR doubled; dropped on an Orgasm or Ejaculation while the Pussy is Exposed
REG("Yoni Egg", {
  order: 5,
  mods(st, o) {
    if (o.eq && !o.dropped && /Pussy|Both/.test(st.id.genitals || "")) return [["MR*", 2, "Yoni Egg"]];
  },
  sensResult(st, o, total) {
    if (!o.eq || o.dropped || total < 56 || zoneCovered(st, "P")) return;
    o.eq = false;
    o.dropped = true;
    return "Yoni Egg dropped (Orgasm with the Pussy Exposed)";
  }
});
// Onaholes (held, Initiated By Violate; Using on the roll panel): the model chosen on the item changes the Violate it makes
const ONA_MODELS = {
  "Pussy Onahole": ["Tight", "Adjustable Suckage", "Pleasure Bumps", "Soft"],
  "Mouth Onahole": ["Living Tongue", "Super Suckage", "Warm", "Lubricated"],
  "Ass Onahole": ["Extra Thick", "Fuckable Cheeks", "Gripping", "Irresistibly Tight"]
};
const onaModel = (n, o) => (o && o.model) || ONA_MODELS[n][0];
const onaRec = n => ({
  order: 5,
  // Ass Onahole, Fuckable Cheeks: it can be Initiated by Lewd too (peOffer reads initRolls)
  initRolls: o => (n === "Ass Onahole" && onaModel(n, o) === "Fuckable Cheeks" ? ["LEW"] : []),
  // placed on a Cock: Extra Thick's Item HP is 30; Irresistibly Tight makes Delaying Ejaculation Impossible (a worn rule)
  applied: {
    placed(w, r) {
      if (n === "Ass Onahole" && onaModel(n, r.src) === "Extra Thick") {
        r.od = 30;
        r.odMax = 30;
        return "Extra Thick (Item HP 30)";
      }
    }
  },
  // Pussy Onahole, Adjustable Suckage: the threshold for Ejaculation Rolls 20% lower (ejacHoleNote reads ejacPlus)
  worn: r =>
    n === "Ass Onahole" && onaModel(n, r.src) === "Irresistibly Tight"
      ? { noEjacDelay: 1 }
      : n === "Pussy Onahole" && onaModel(n, r.src) === "Adjustable Suckage"
        ? { ejacPlus: 20 }
        : null,
  itemUI: (st, o, i) =>
    `<label class="inline">Model ${sel(
      `items.${i}.model`,
      ONA_MODELS[n].map(m => [m, m]),
      o.model || ONA_MODELS[n][0],
      'style="width:auto"'
    )}</label>`,
  sync(st, o) {
    if (n === "Ass Onahole") o.odMax = (o.model || ONA_MODELS[n][0]) === "Extra Thick" ? 30 : undefined;
  },
  send(st, o, P) {
    if (!(P.pe && P.pe.id === o.id && P.type === "VIO")) return;
    const m = o.model || ONA_MODELS[n][0];
    if (m === "Tight") P.sensBonus = (P.sensBonus | 0) + 10;
    else if (m === "Pleasure Bumps" || m === "Warm" || m === "Gripping") P.ppX = (P.ppX || 1) * 2;
    else if (m === "Soft") {
      P.manaX = 2;
      P.noSexDmg = 1;
    } else if (m === "Living Tongue") P.doubleSens = 1;
    else if (m === "Super Suckage") P.noRefr = 1;
    else if (m === "Lubricated") P.twoStage = 1; // Successful Violate Rolls advance Two Stages (encounter.js)
    P.label += " (" + m + ")";
  }
});
Object.keys(ONA_MODELS).forEach(n => REG(n, onaRec(n)));
// Mimic Onahole: "resemble the Pussy, Ass, or Mouth of the Character Equipping it. Allows them to use Pussy, Ass, or Mouth Violate
// Roll Modifiers when using the Mimic Onahole" (o.mimic: the Zone; the Pussy first, the Ass without one)
const MIMIC_Z = [
  ["P", "Pussy"],
  ["A", "Ass"],
  ["O", "Mouth"]
];
const mimicZ = (st, o) =>
  MIMIC_Z.filter(([z]) => z !== "P" || st.id.genitals !== "Cock").some(([z]) => z === o.mimic)
    ? o.mimic
    : st.id.genitals === "Cock"
      ? "A"
      : "P";
REG("Mimic Onahole", {
  order: 5,
  itemUI: (st, o, i) =>
    `<label class="inline">Resembles their ${sel(
      `items.${i}.mimic`,
      MIMIC_Z.filter(([z]) => z !== "P" || st.id.genitals !== "Cock"),
      mimicZ(st, o),
      'style="width:auto"'
    )}</label>`,
  preRoll(st, o) {
    st.temps = st.temps.filter(t => t.name !== "Mimic Onahole");
    if (st.roll.type !== "VIO" || st.roll.peUse !== o.id) return;
    const z = mimicZ(st, o),
      m = computeFor(st).g("VIO", z),
      mods = {};
    if (m.add) mods.VIO = m.add;
    if (m.mul) mods["VIO*"] = m.mul;
    if (m.div) mods["VIO/"] = m.div;
    if (!Object.keys(mods).length) return;
    st.temps.push({
      id: uid(),
      name: "Mimic Onahole",
      src: "Mimic Onahole (" + MIMIC_Z.find(x => x[0] === z)[1] + ")",
      mods,
      next: true
    });
    C = compute(st);
  }
});
// Tail Butt Plug: "Lewd Rolls on their Tail will force them to make a Tail Sensitivity Roll" while it is Equipped (Inserted): the Tail
// becomes a Zone a Lewd Roll can aim at (lewdZonesOf)
const tailPlug = t =>
  (t.peApplied || []).some(r => (BYKEY[r.key] || {}).n === "Tail Butt Plug") &&
  !computeFor(t).parts.some(p => /Tail/.test(p.n));
// Integrated into Cybernetics (o.cyIn, ticked on the row) or Power Armor (o.paIn): always on, can't be Detached, and the Nipples
// needn't be Exposed
const cupsIn = (st, o) => isInteg(o) || (!!o.cyIn && hasName(st, "Cybernetics"));
REG("Suction Cups", {
  order: 5,
  equipBlock: st => splDeny(st), // S.P.L.U.R.T (reg/item-combat.js)
  itemUI: (st, o, i) =>
    (hasName(st, "Cybernetics") && !isInteg(o)
      ? chk(`items.${i}.cyIn`, !!o.cyIn, "integrated into Cybernetics") + " "
      : "") +
    `<span class="tiny muted">${cupsIn(st, o) ? "integrated (attached)" : o.attached ? "attached" : "detached"}</span>`,
  use: {
    cost: { AP: 2 },
    run(st, o) {
      if (cupsIn(st, o)) {
        note("Integrated Suction Cups can't be Detached.");
        return false;
      }
      if (o.attached) {
        o.attached = 0;
        return "Suction Cups detached";
      }
      if (zoneCovered(st, "N")) {
        note("The Nipples must be Exposed.");
        return false;
      }
      o.attached = 1;
      return "Suction Cups attached: Milk is collected";
    }
  },
  milkStore(st, o, n, src) {
    if (!(o.attached || cupsIn(st, o)) || !(itemActive(o) || isInteg(o))) return; // Integrated: works unequipped
    mjGain(st, n, src);
    return n + " MJ through the Suction Cups";
  },
  itemHit(T, o, A, p) {
    if (p.type !== "GRA" || !o.attached || cupsIn(T, o)) return;
    o.attached = 0;
    const pS = ST,
      pC = C;
    ST = T;
    C = compute(T);
    const s = sensAs(T, "N", 0, "Suction Cups pulled off");
    ST = pS;
    C = pC;
    return { done: 1, txt: "Suction Cups detached · " + s };
  }
});
REG("Adhesive Bandages", {
  order: 5,
  item: MED,
  // worn on a body part: its Bleed is negated if it does 10 or less (it can be inflicted again)
  equip(st, o) {
    const b = st.status.find(s => s.name === "Bleed" && (!o.slot || !s.part || s.part === o.slot));
    if (!b) return "";
    if ((b.dmg | 0) > 10) return "Bleed too heavy (" + b.dmg + " > 10): not negated";
    st.status = st.status.filter(s => s !== b);
    return "Bleed" + (b.part ? " on " + b.part : "") + " negated";
  }
});
REG("Adhesive Surgical Tape", {
  item: MED,
  note: "Worn: Compression Wrap and Rolled Gauze last through Short Rests (their records check for it); equipped Dressings can't be Removed or Targeted by Opponents (tapeGuards)."
});
// Adhesive Surgical Tape: its holder's equipped Dressings (Adhesive Bandages, Compression Wrap, Rolled Gauze) can't be Removed or
// Targeted by Opponents (itemNoAim, takeBlock)
const DRESSINGS = ["Adhesive Bandages", "Compression Wrap", "Rolled Gauze"];
function tapeGuards(st, o) {
  return !!(
    o &&
    o.eq &&
    !o.dropped &&
    BYKEY[o.key] &&
    DRESSINGS.includes(BYKEY[o.key].n) &&
    hasItem(st, "Adhesive Surgical Tape")
  );
}
REG("Compression Wrap", {
  order: 5,
  item: MED,
  // worn: Broken is negated while it is on (unusable after the next rest)
  equip(st, o) {
    return dropStatus(st, ["Broken"]).length ? "Broken negated" : "";
  },
  turnStart(st, o, notes) {
    if (dropStatus(st, ["Broken"]).length) notes.push("Compression Wrap: Broken negated");
  },
  rest(st, o, kind) {
    if (kind === "short" && hasItem(st, "Adhesive Surgical Tape"))
      return "Compression Wrap kept (Adhesive Surgical Tape)";
    const i = st.items.indexOf(o);
    if (i >= 0) st.items.splice(i, 1);
    return "Compression Wrap: used up (rest)";
  }
});
REG("Rolled Gauze", {
  order: 5,
  orders: { damaged: 20.03 },
  item: MED,
  // worn: Bleed negated; lost after three Direct Damage hits on its body part or any rest (HP doubling is rule text)
  equip(st, o) {
    o.hits = 0;
    return dropStatus(st, ["Bleed"]).length ? "Bleed negated" : "";
  },
  damaged(st, o, r, p, part) {
    if (o.slot && part !== o.slot) return r;
    o.hits = (o.hits | 0) + 1;
    if (o.hits >= 3) {
      const i = st.items.indexOf(o);
      if (i >= 0) st.items.splice(i, 1);
      r.txt = (r.txt || "") + " · Rolled Gauze falls off (3 hits)";
    }
    return r;
  },
  rest(st, o, kind) {
    if (kind === "short" && hasItem(st, "Adhesive Surgical Tape")) return "Rolled Gauze kept (Adhesive Surgical Tape)";
    const i = st.items.indexOf(o);
    if (i >= 0) st.items.splice(i, 1);
    return "Rolled Gauze: used up (rest)";
  }
});
REG("Povidone-Iodine Wipe", {
  item: MED,
  use: {
    cost: { AP: 1 },
    consume: 1,
    run(st, o) {
      const t = useTarget(st, o);
      const L = t.status.filter(s => s.name === "Bleed"),
        b = L.find(s => o.part && s.part === o.part) || L.sort((x, y) => (y.dmg | 0) - (x.dmg | 0))[0];
      if (!b) return "no Bleed to clean";
      b.dmg = Math.min(b.dmg | 0 || 2, 2);
      return tabName(t) + "'s Bleed" + (b.part ? " on " + b.part : "") + " reduced to 2 damage";
    }
  },
  // "Reduces Bleed Damage to a Body Part down to 2": the Bleeding part picked (default: the heaviest)
  itemUI: (st, o, i) => {
    const t = useTarget(st, o),
      B = t.status.filter(s => s.name === "Bleed" && s.part);
    return (
      targetPick(st, o, i) +
      (B.length
        ? `<label class="inline">Part ${sel(`items.${i}.part`, [["", "the heaviest"]].concat(B.map(s => [s.part, s.part + " (" + (s.dmg | 0 || 2) + ")"])), o.part || "", 'style="width:auto"')}</label>`
        : "")
    );
  }
});
REG("Saline Solution Spray", {
  item: MED,
  // 5 uses: ends one Sustained Spell on the target (any character)
  itemUI: (st, o, i) => {
    const L = TABS.map(t => [t, fxList(t).filter(x => x.sus)]).filter(([, L]) => L.length);
    return (
      `<span class="muted">${usesOf(o, 5)} use(s) left</span>` +
      (L.length
        ? `<label class="inline">End ${sel(
            `items.${i}.spellFx`,
            L.flatMap(([t, F]) => F.map(x => [x.id, x.name + " on " + tabName(t)])),
            o.spellFx || "",
            'style="width:auto"'
          )}</label>`
        : '<span class="muted">no Sustained Spells</span>')
    );
  },
  use: {
    cost: { AP: 1 },
    consume: o => spendUse(o),
    run(st, o) {
      usesOf(o, 5);
      for (const t of TABS) {
        const x = fxList(t).find(f => f.sus && (!o.spellFx || f.id === o.spellFx));
        if (x) {
          fxEnd(t, x, "Saline Solution Spray");
          return x.name + " on " + tabName(t) + " ended";
        }
      }
      note("No Sustained Spell to end.");
      return false;
    }
  }
});
REG("Chlorhexidine Solution Spray", {
  item: MED,
  // 3 uses: removes temporary roll penalties from battle (not Curses') and prevents new ones for 3 turns
  itemUI: (st, o, i) => `<span class="muted">${usesOf(o, 3)} use(s) left</span>` + targetPick(st, o, i),
  use: {
    cost: { AP: 1 },
    consume: o => spendUse(o),
    run(st, o) {
      usesOf(o, 3);
      const t = useTarget(st, o);
      const L = fxList(t).filter(x => NEG_TEMP(x) && !/Curse/i.test(x.src || "") && !x.sus);
      L.forEach(x => removeEffect(t, x.id));
      addEffect(t, {
        name: "Chlorhexidine",
        src: "Chlorhexidine Solution Spray",
        turns: 3,
        flags: { stillness: 1 },
        note: "No new temporary roll penalties"
      });
      return (
        (L.length ? L.length + " penalt" + (L.length > 1 ? "ies" : "y") + " removed" : "nothing to remove") +
        "; no new ones for 3 turns"
      );
    }
  }
});
const QUICK = {
  "Instant Cold Pack": [["Mana Burn", "Flushed"], 0],
  "Instant Heat Pack": [["Frigid", "Chilled"], 0],
  "Lubricating Eye Drops": [["Dazzled"], 3],
  "Oral Rehydration Salts": [["Thirsty"], 1],
  "Petroleum Jelly": [["Brittle", "Petrified"], 5]
};
REG("Quick Treatments", {
  item: MED,
  itemUI: (st, o, i) => {
    const k = o.kind || "Instant Cold Pack",
      n = QUICK[k][1];
    return `<label class="inline">${sel(`items.${i}.kind`, Object.keys(QUICK), k, 'style="width:auto"')}</label>${n ? `<span class="muted">${usesOf(o, n)} use(s) left</span>` : ""}${targetPick(st, o, i)}`;
  },
  use: {
    cost: { AP: 1 },
    consume: o => {
      const n = QUICK[o.kind || "Instant Cold Pack"][1];
      return n ? spendUse(o) : false;
    },
    run(st, o) {
      const k = o.kind || "Instant Cold Pack",
        t = useTarget(st, o);
      if (QUICK[k][1]) usesOf(o, QUICK[k][1]);
      const had = dropStatus(t, QUICK[k][0]);
      return (
        k +
        ": " +
        (had.length ? had.join(", ") + " removed" : "nothing to remove") +
        (t !== st ? " (" + tabName(t) + ")" : "")
      );
    }
  }
});

// ---- Explosives: an Attack special roll with fixed damage by weight; set off early when its carrier takes damage
// the Explosive the roll uses: the one picked on the roll panel (roll.boomId), else the first one carried
// Demolition Delight: "All Explosives created by them will have their Damage Doubled": its maker's (o.madeBy: Explosive Cook), else (added
// by hand) its carrier's
const boomMaker = (o, st) => (o && o.madeBy && tabOf(o.madeBy)) || st;
const demoX = (st, o) => {
  const m = boomMaker(o, st);
  return m && hasName(m, "Demolition Delight") ? 2 : 1;
};
// everyone a blast at T reaches: Medium its Group, Large the Group and those Far from it, Massive everyone
const boomReach = (T, o) => {
  const r = boomRadius(o);
  if (r === "Massive") return TABS.slice();
  if (r !== "Medium" && r !== "Large") return [T];
  return TABS.filter(x => x === T || rangeBetween(T, x) === "Near" || (r === "Large" && rangeBetween(T, x) === "Far"));
};
REG("Demolition Delight", {
  // Dedicated Warrior (~Item Mastery~): "Can Remotely Detonate Explosives they create for 1 AP"
  ability: {
    cost: { AP: 1 },
    ok: () =>
      !dwFor(ST, "Demolition Delight")
        ? "Needs Dedicated Warrior"
        : myBooms(ST).length
          ? ""
          : "none of their Explosives around",
    ui: () =>
      sel(
        "",
        myBooms(ST).map(([t, o]) => [TAB_ID(t) + "|" + o.id, tabName(t) + ": " + boomLabel(o)]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      const L = myBooms(ST),
        x = L.find(([t, o]) => TAB_ID(t) + "|" + o.id === i.k) || (!i.k && L[0]);
      if (!x) return false;
      return "Remotely Detonated: " + REGS["Explosive Crash"].struck(x[0], x[1], ST, { part: "Main Body" }, 1);
    }
  }
});
const myBooms = st =>
  TABS.flatMap(t =>
    (t.items || [])
      .filter(o => BYKEY[o.key] && BYKEY[o.key].n === "Explosive Crash" && boomMaker(o, t) === st)
      .map(o => [t, o])
  );
const boomOf = st => {
  const L = itemsNamed(st, "Explosive Crash");
  return L.find(o => o.id === st.roll.boomId) || L[0];
};
// Blast Radius (Items, Explosive Crash): Tiny one body part; Small every body part of one character; Medium every character in a
// group, every body part; Large the group and the characters Far from it; Massive everyone
const boomRadius = (o, e) =>
  ((tierOf(e || BYKEY[o.key], o, 2) || [""])[0].match(/^(Tiny|Small|Medium|Large|Massive)/) || [, "Tiny"])[1];
const boomLabel = o =>
  itemName(o) +
  " · " +
  (tierOf(BYKEY[o.key], o, 1) || ["Light"])[0].replace(/ \(.*$/, "") +
  " " +
  boomDmg(o) +
  " · " +
  boomRadius(o) +
  " · " +
  (o.boomKind === "Magical"
    ? "Magical" + (o.boomEl ? " (" + o.boomEl + ")" : "")
    : "Physical" + (o.fxArg ? " (" + o.fxArg + ")" : "")) +
  ((o.qty || 1) > 1 ? " ×" + o.qty : "");
const boomDmg = o => {
  const t = tierOf(BYKEY[o.key], o, 1) || ["(10 dmg)"];
  return +((t[0].match(/(\d+) dmg/) || [])[1] || 10);
};
const boomWide = o => /Medium|Large|Massive/.test((tierOf(BYKEY[o.key], o, 2) || [""])[0]);
REG("Explosive Crash", {
  order: 5,
  // "The Weight of the Explosive is Multiplied depending on how large the Explosion can become": Tiny ×1 … Massive ×5
  item: {
    weightX: (o, e) => 1 + Math.max(0, ["Tiny", "Small", "Medium", "Large", "Massive"].indexOf(boomRadius(o, e)))
  },
  proficiency: ["Unaffected by their own Explosives.", "Any Explosive they equip explodes after 1 Turn."],
  // Damage: Physical (one guaranteed Physical Status Effect of choice) or Magical (one Pure or Corrupted Elemental imbued)
  itemUI: (st, o, i) =>
    `<label class="inline">Damage ${sel(
      `items.${i}.boomKind`,
      [
        ["Physical", "Physical"],
        ["Magical", "Magical"]
      ],
      o.boomKind || "Physical",
      'style="width:auto"'
    )}</label>${
      o.boomKind === "Magical"
        ? `<label class="inline">Elemental ${sel(`items.${i}.boomEl`, [["", "— none —"]].concat(Object.keys(IMBUE).map(n => [n, n])), o.boomEl || "", 'style="width:auto"')}</label>`
        : `<label class="inline">Status ${sel(`items.${i}.fxArg`, [["", "— none —"]].concat(Object.keys(STATUS).filter(n => STATUS[n].t === "Physical")), o.fxArg || "", 'style="width:auto"')}</label>`
    }`,
  // the roll panel: which Explosive to throw, when more than one is carried
  orders: { rollUI: 20.01 },
  rollUI(st, o, rtype) {
    const L = itemsNamed(st, "Explosive Crash");
    if (rtype !== "SR:Explosive Crash" || L[0] !== o) return;
    const cur = boomOf(st);
    return `<div><label>Explosive</label>${
      L.length > 1
        ? sel(
            "roll.boomId",
            L.map(x => [x.id, boomLabel(x)]),
            cur ? cur.id : ""
          )
        : `<span class="small">${esc(cur ? boomLabel(cur) : "none carried")}</span>`
    }</div>`;
  },
  // every body part of each character it reaches (Small and bigger)
  send(st, o, P, t, info) {
    if (!(info && info.sr && info.sr.name === "Explosive Crash") || o !== boomOf(st) || !t) return;
    if (boomRadius(o) !== "Tiny") P.multiParts = computeFor(t).parts.map(x => x.n);
  },
  special: {
    roll: "ATT",
    label: "Explosive Crash",
    get aoe() {
      const o = ST && boomOf(ST);
      if (!o) return undefined;
      return { Medium: "group", Large: "groupFar", Massive: "all" }[boomRadius(o)];
    },
    dmg: () => {
      const o = boomOf(ST);
      return o ? boomDmg(o) * demoX(ST, o) : 0;
    },
    land: p => {
      const n = p.boomFx;
      if (n && immuneTo(ST, n)) return immuneTxt(ST, n, immuneTo(ST, n));
      if (n && !ST.status.some(s => s.name === n)) {
        ST.status.push({ name: n, turns: (STATUS[n] || {}).turns ?? null });
        return "Explosive: " + n;
      }
    },
    info: () => {
      const o = boomOf(ST) || {};
      return o.boomKind === "Magical"
        ? Object.assign({ boomFx: "", magDmg: 1 }, o.boomEl ? { imbue: [o.boomEl] } : {})
        : { boomFx: o.fxArg || "" };
    },
    after: () => {
      const o = boomOf(ST);
      if (!o) return;
      if ((o.qty || 1) > 1) o.qty--;
      else ST.items.splice(ST.items.indexOf(o), 1);
    }
  },
  // damage to its carrier sets it off: its damage to the carrier (the body part hit, or all of them for the wider blasts);
  // Item Proficiency: proficient, unaffected by their own Explosives; skill issue, an equipped one goes off after 1 turn
  equip(st, o) {
    if (ipState(st).bad.has("Explosive Crash")) o.armed = st.cur.turn;
  },
  turnStart(st, o, notes) {
    if (o.armed == null || st.cur.turn <= o.armed) return;
    delete o.armed;
    const t = REGS["Explosive Crash"].struck(st, o, null, { part: "Main Body" }, 1);
    if (t) notes.push("Skill issue: " + t);
  },
  struck(T, o, A, p, dealt) {
    if (!(dealt > 0)) return;
    const full = boomDmg(o) * demoX(T, o),
      d = ipState(T).pro.has("Explosive Crash") ? 0 : full;
    const i = T.items.indexOf(o);
    if (i >= 0) {
      if ((o.qty || 1) > 1) o.qty--;
      else T.items.splice(i, 1);
    }
    const part = p.part || "Main Body",
      c = computeFor(T);
    if (boomWide(o) || /Small/.test((tierOf(BYKEY[o.key], o, 2) || [""])[0]))
      c.parts.forEach(x => {
        T.hp[x.n] = Math.max(0, c.hpOf(x.n) - d);
      });
    else T.hp[part] = Math.max(0, c.hpOf(part) - d);
    // "Damaging the Character carrying it and Anyone around them depending on its Blast Radius. The Attack Roll Strength of a prematurely
    // detonated Explosive is 50"
    const others = boomReach(T, o).filter(x => x !== T),
      M = boomMaker(o, T);
    others.forEach(x =>
      pushIncoming(
        x,
        T,
        Object.assign(
          {
            type: "ATT",
            label: "Explosive set off early (" + tabName(T) + "'s)",
            total: 50,
            dmg: ipState(x).pro.has("Explosive Crash") && x === M ? 0 : full,
            def: ["EVA"],
            multi: 1,
            multiParts: computeFor(x).parts.map(y => y.n)
          },
          o.boomKind === "Magical"
            ? Object.assign({ magDmg: 1 }, o.boomEl ? { imbue: [o.boomEl] } : {})
            : { boomFx: o.fxArg || "", sr: "Explosive Crash" }
        )
      )
    );
    return (
      "Explosive set off early: " +
      d +
      " damage to " +
      tabName(T) +
      (others.length ? "; a Strength 50 roll (" + full + " damage) to " + others.map(tabName).join(", ") : "")
    );
  }
});

// ---- Special Ammo: its EPD counts only while a Ranged Weapon is equipped; one is used up with each ranged Attack
const rangedHeld = st =>
  (st.items || []).some(
    o => itemActive(o) && itemIs(o, "weapon") && /^Ranged/.test((tierOf(BYKEY[o.key], o, 2) || [""])[0])
  );
// how many pieces of it one Attack fires: all with Unload (The Art of War), the volley with Item Proficiency, else one
const ammoShots = (st, o) =>
  o.eq && cxpItem("unload")
    ? o.qty || 1
    : ipState(st).pro.has("Special Ammo")
      ? Math.max(1, Math.min(o.volley | 0, o.qty || 1))
      : 1;
const AMMO_EL = [
  "Incendium: Pure",
  "Fulgur: Pure",
  "Glacialis: Pure",
  "Terra: Pure",
  "Ventus: Pure",
  "Nympha: Pure",
  "Sacratus"
];
// "Each individual piece of Ammo can be given a Physical Trait or Imbued with a Pure Elemental" (o.ammoTr / o.ammoEl): the Attack
// made with the Ranged Weapon it is loaded in has that Trait (granted like a Characteristic's Traits, boosts.js)
const AMMO_TR = [
  "Full Force",
  "Up Close & Personal",
  "Armor Piercing Blow",
  "No Need for Spells",
  "Quick Strike",
  "Whirlwind Dance"
];
function ammoTraits(st) {
  if (!st.roll || st.roll.type !== "ATT" || !st.roll.weapon) return [];
  const w = rangedWeapons(st).find(x => x.id === st.roll.weapon);
  if (!w || reloadHas(w, "No Traits")) return []; // Reload, No Traits: "Traits or Imbued Elementals on Ammo will not be taken account of"
  return (st.items || [])
    .filter(
      o =>
        itemIs(o, "loaded") &&
        itemActive(o) &&
        AMMO_TR.includes(o.ammoTr) &&
        (!o.load || o.load === w.id) &&
        ammoFits(o, w)
    )
    .map(o => o.ammoTr);
}
REG("Special Ammo", {
  order: 5,
  boosts: { on: st => ammoTraits(st).length > 0, traits: {}, grant: ammoTraits },
  // loaded into a Ranged Weapon (equipped), it can't be aimed at
  // eqAP: Antiquated "1 AP to Equip Ammo", Modern "2 AP to Equip up to 20 Ammo", Energy "1 AP to Equip up to Any Amount"
  item: { noAim: (st, o) => !!o.eq, loaded: 1, eqAP: o => (o.era === "Modern" ? 2 : 1) }, // loaded: Equipped to a Ranged Weapon, not held (more.js isAmmo)
  // Antiquated: "Only One Ammo can be Equipped at a time" (in one Weapon); Modern: up to 20 at once
  equipBlock(st, o) {
    if ((o.era || "Antiquated") === "Antiquated") {
      const other = (st.items || []).find(
        x =>
          x !== o &&
          x.eq &&
          !x.dropped &&
          BYKEY[x.key] &&
          BYKEY[x.key].n === "Special Ammo" &&
          (x.era || "Antiquated") === "Antiquated"
      );
      if (other) return "Antiquated Ammo: Only One can be Equipped at a time";
    }
    if (o.era === "Modern" && (o.qty || 1) > 20) return "Modern Ammo: up to 20 can be Equipped at a time";
    return "";
  },
  proficiency: [
    "Can unload multiple Ammo equipped to a Weapon from a single Attack.",
    "Each use damages the Weapon by the Ammo's Extra Physical Damage."
  ],
  // its EPD counts while it is loaded in an equipped Ranged Weapon (o.load, more.js ammoLoad)
  tierGate(st, o) {
    return (
      !rangedHeld(st) ||
      !(o.eq && (!o.load || rangedWeapons(st).some(w => w.id === o.load))) ||
      !rangedWeapons(st).some(w => ammoFits(o, w) && (!o.load || w.id === o.load))
    );
  },
  // proficient: a volley (o.volley Ammo) from one Attack, each adding its EPD
  itemUI: (st, o, i) =>
    `<label class="inline">Era ${sel(
      `items.${i}.era`,
      [
        ["Antiquated", "Antiquated"],
        ["Modern", "Modern"],
        ["Energy", "Energy"]
      ],
      o.era || "Antiquated",
      'style="width:auto"'
    )}</label>` +
    (ipState(st).pro.has("Special Ammo")
      ? `<label class="inline">Per Attack ${num(`items.${i}.volley`, o.volley || 1, "s", 'min="1"')}</label>`
      : "") +
    (o.vanish
      ? ""
      : `<label class="inline">Imbued ${sel(`items.${i}.ammoEl`, [["", "none"]].concat(AMMO_EL.map(n => [n, n])), o.ammoEl || "", 'style="width:auto"')}</label>`) +
    (o.ammoEl || o.vanish
      ? ""
      : `<label class="inline">Trait ${sel(`items.${i}.ammoTr`, [["", "none"]].concat(AMMO_TR.map(n => [n, n])), o.ammoTr || "", 'style="width:auto"')}</label>`),
  // "Each individual piece of Ammo can be … Imbued with a Pure Elemental": a Ranged Attack firing it carries that Elemental
  send(st, o, P) {
    if (!o.ammoEl || !AMMO_EL.includes(o.ammoEl) || P.type !== "ATT" || !st.roll.weapon) return;
    const w = (st.items || []).find(x => x.id === st.roll.weapon);
    if (
      !w ||
      !/^Ranged/.test((tierOf(BYKEY[w.key], w, 2) || [""])[0]) ||
      (o.load && o.load !== w.id) ||
      !ammoFits(o, w) ||
      reloadHas(w, "No Traits")
    )
      return;
    imbueCarry(P, o.ammoEl);
    P.label += " (" + o.ammoEl + " Ammo)";
  },
  // Energy: Any Ammo still Equipped in the Weapon will become useless and need to be thrown away any time they have a Rest
  rest(st, o) {
    if (o.era !== "Energy" || !o.eq) return;
    const i = st.items.indexOf(o);
    if (i >= 0) st.items.splice(i, 1);
    return "Special Ammo (Energy) still Equipped is useless after the Rest: thrown away";
  },
  sync(st, o) {
    if (o.vanish) {
      delete o.ammoTr; // Armory Creation: "Only its Era can be chosen"
      delete o.ammoEl;
    }
    if (o.ammoEl && o.ammoTr) delete o.ammoTr; // one or the other
  },
  afterRoll(st, o) {
    if (o.lastShot) st.items = st.items.filter(x => x !== o);
  },
  preRoll(st, o) {
    if (o.ammoTr) C = compute(st);
    const un = o.eq && cxpItem("unload"), // Unload (The Art of War): every piece of it at once
      n = ammoShots(st, o);
    st.temps = st.temps.filter(t => t.name !== "Special Ammo volley" || (un && t.ammo !== o.id));
    if (o.load && st.roll.weapon && o.load !== st.roll.weapon) return; // loaded in another Weapon
    if (n > 1 && cxpRollAs() === "ATT" && rangedHeld(st)) {
      st.temps.push({
        id: uid(),
        name: "Special Ammo volley",
        ammo: o.id,
        src: "Special Ammo",
        mods: { EPD: AMMO_EPD(o) * (n - 1) },
        next: true
      });
      C = compute(st);
    }
  },
  offensiveRoll(st, o, key) {
    if (key !== "ATT" || !rangedHeld(st) || !st.roll.weapon) return;
    const w = st.items.find(x => x.id === st.roll.weapon);
    if (!w || !/^Ranged/.test((tierOf(BYKEY[w.key], w, 2) || [""])[0])) return;
    if (o.load && o.load !== w.id) return; // loaded in another weapon
    if (!ammoFits(o, w)) return; // another Era
    const mine = t => t.name === "Special Ammo volley" && t.ammo === o.id,
      vol = st.temps.some(mine) ? (cxpItem("unload") ? o.qty || 1 : Math.min(o.volley | 0, o.qty || 1)) : 1;
    st.temps = st.temps.filter(t => !mine(t));
    for (let k = 0; k < vol; k++) {
      if ((o.qty || 1) > 1) o.qty--;
      else {
        o.lastShot = 1; // the last one: gone once the roll is out (afterRoll), which still carries its Trait or Elemental
        break;
      }
    }
    // Item Proficiency skill issue: the Weapon takes the Ammo's EPD as damage
    let x = "";
    if (ipState(st).bad.has("Special Ammo")) {
      const d = AMMO_EPD(o),
        mx = itemProps(BYKEY[w.key], w).od;
      if (mx) {
        w.od = Math.max(0, (w.od ?? mx) - d);
        x = " (skill issue: the Weapon −" + d + " OD)";
      }
    }
    return " · Special Ammo used" + (vol > 1 ? " ×" + vol + " (volley)" : "") + x;
  }
});
// ---- Voodoo Onahole: linked to One Character's Pussy, Ass or Mouth (o.link: {t, z}) for 1 AP. Each Successful Use (a landed Violate
// with it, or Masturbation with it held) makes them roll that Sensitivity at −10 (flat, user ruling 2026-12-23), with
// the Penetration Stage of the Cock or Tentacle inside it. An Ejaculation inside it reaches the Linked Character (cumHook)
const VOO = "Voodoo Onahole";
const VOO_HOLE = { P: "Pussy", A: "Ass", O: "Oral" };
const vooZones = t => MIMIC_Z.filter(([z]) => z !== "P" || t.id.genitals !== "Cock");
const vooLink = o => (o && o.link && tabOf(o.link.t) && VOO_HOLE[o.link.z] ? o.link : null);
const vooTxt = o => {
  const L = vooLink(o);
  return L ? "Linked to " + tabName(tabOf(L.t)) + "'s " + MIMIC_Z.find(x => x[0] === L.z)[1] : "not linked";
};
function vooRoll(o, by, stage, total) {
  const L = vooLink(o);
  if (!L) return "";
  const t = tabOf(L.t);
  sensQueue(t, {
    type: "VIO",
    zone: L.z,
    label: VOO,
    from: tabName(by),
    fromId: TAB_ID(by),
    total: total | 0,
    sensBonus: -10,
    penAt: Math.min(5, stage | 0),
    done: []
  });
  return (
    VOO + ": " + tabName(t) + " rolls " + ZONENAME[L.z] + " Sensitivity at −10 (Stage " + Math.min(5, stage | 0) + ")"
  );
}
// the held one used to Masturbate a Cock or Tentacle: each time one Stage deeper, to Stage 5
const vooHeld = st =>
  (st.items || []).find(o => BYKEY[o.key] && BYKEY[o.key].n === VOO && itemActive(o) && heldReady(o) && vooLink(o));
function vooMast(st, z, total) {
  const o = (z === "CK" || z === "TENT") && !noEvil(st, "Understanding") && vooHeld(st);
  if (!o) return "";
  o.mStage = Math.min(5, (o.mStage | 0) + 1);
  o.mTurn = st.cur.turn;
  return vooRoll(o, st, o.mStage, total);
}
// where st's Ejaculation goes when their Cock is inside a linked one: [the Linked Character, the hole], or null
function vooInside(st) {
  const r = (st.peApplied || []).find(
      q => !q.dis && BYKEY[q.key] && BYKEY[q.key].n === VOO && q.part === "Cock" && vooLink(q.src)
    ),
    h = vooHeld(st),
    L = r ? vooLink(r.src) : h && h.mTurn === st.cur.turn ? vooLink(h) : null;
  return L ? [tabOf(L.t), VOO_HOLE[L.z]] : null;
}
REG("Voodoo Onahole", {
  order: 5,
  itemUI(st, o, i) {
    const to = tabOf(o.to) || TABS.find(t => t !== st) || st;
    return `<label class="inline">Link to ${sel(
      `items.${i}.to`,
      TABS.map(t => [TAB_ID(t), tabName(t)]),
      TAB_ID(to),
      'style="width:auto"'
    )}</label><label class="inline">'s ${sel(
      `items.${i}.lz`,
      vooZones(to),
      vooZones(to).some(([z]) => z === o.lz) ? o.lz : vooZones(to)[0][0],
      'style="width:auto"'
    )}</label><span class="muted">${esc(vooTxt(o))}</span>`;
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const t = tabOf(o.to) || TABS.find(x => x !== st) || st,
        Z = vooZones(t),
        z = Z.some(x => x[0] === o.lz) ? o.lz : Z[0][0];
      o.link = { t: TAB_ID(t), z };
      delete o.mStage;
      return vooTxt(o);
    }
  },
  peUI: (st, r) => `<span class="muted">${esc(vooTxt(r.src))}</span>`,
  battleEnd(st, o) {
    delete o.mStage;
  },
  applied: {
    used(w, r, p) {
      if (p.zone === "TENT") {
        r.part = "Tentacle";
        r.stage = Math.min(5, (r.stage | 0) + 1);
      }
      return vooRoll(r.src, tabOf(p.fromId) || w, r.stage || 1, p.total);
    }
  }
});
// ---- Thermos: "Filling a Thermos Costs 1 AP. It can hold only One of the following inside at a time": a Liquid Consumable (Turn Duration
// Doubled), an Apothecary Concoction (One-Time and Lingering Effects Doubled) or Milk, up to 100 MJ, from anyone who Lactated in the past
// 2 Turns. o.th {k: "cons", o: the Consumable} | {k: "apo", o: the Vial's Item} | {k: "milk"} (o.mj, a part of the MJ held, as the Tank's)
//   cur.lactN {t, n}: the MJ they last sprayed that nothing gathered, and on which Turn (more.js lactSpray)
const THERM_MJ = 100;
const lactoAny = st =>
  (st.traits || []).some(
    o =>
      o.on !== false &&
      BYKEY[o.key] &&
      (BYKEY[o.key].g === "Lactokinesis" || (BYKEY[o.key].cdef || {}).cat === "Lactokinesis")
  );
const thermMilk = st =>
  TABS.filter(t => {
    const q = t.cur.lactN;
    return (
      q && q.n > 0 && (t.cur.turn | 0) - (q.t | 0) <= 2 && (t === st || rangeBetween(st, t) === "Near" || lactoAny(st))
    );
  });
const thermLiq = st =>
  (st.items || []).filter(
    x =>
      !x.dropped &&
      !x.stored &&
      !x.gold &&
      (x.vial || (BYKEY[x.key] && BYKEY[x.key].n === "Consumable Connoisseur" && !consTier(x).solid))
  );
const thermMj = (st, o) => (o.th && o.th.k === "milk" ? tankMj(st, o) : 0);
const thermFull = (st, o) => !!o.th && (o.th.k !== "milk" || thermMj(st, o) > 0);
const thermTxt = (st, o) =>
  !thermFull(st, o)
    ? "empty"
    : o.th.k === "milk"
      ? "Milk, " + thermMj(st, o) + " / " + THERM_MJ + " MJ"
      : itemName(o.th.o) + (o.th.k === "apo" ? " (Effects Doubled)" : " (Turn Duration Doubled)");
const thermOpts = (st, o) =>
  (thermFull(st, o) ? [] : thermLiq(st).map(x => [x.id, itemName(x)])).concat(
    !thermFull(st, o) || (o.th.k === "milk" && thermMj(st, o) < THERM_MJ)
      ? thermMilk(st).map(t => [
          "m" + TAB_ID(t),
          (t === st ? "their own" : tabName(t) + "'s") + " Milk (" + t.cur.lactN.n + " MJ)"
        ])
      : []
  );
const thermDrink = (st, o) => thermFull(st, o) && o.th.k !== "milk";
REG("Thermos", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = thermOpts(st, o);
    return (
      `<span class="muted">${esc(thermTxt(st, o))}</span>` +
      (thermDrink(st, o)
        ? targetPick(st, o, i, "Drink / feed", "Violate")
        : L.length
          ? `<label class="inline">Fill with ${sel(`items.${i}.fill`, L, L.some(x => x[0] === o.fill) ? o.fill : L[0][0], 'style="width:auto"')}</label>`
          : "")
    );
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if (thermDrink(st, o)) return thermPour(st, o);
      const L = thermOpts(st, o),
        k = (L.find(x => x[0] === o.fill) || L[0] || [])[0];
      if (!k) {
        note("Nothing to fill the Thermos with.");
        return false;
      }
      if (k[0] === "m" && tabOf(k.slice(1))) {
        const t = tabOf(k.slice(1)),
          have = thermMj(st, o),
          n = Math.min(THERM_MJ - have, t.cur.lactN.n);
        o.th = { k: "milk" };
        o.mj = have + n;
        mjGain(st, n, k.slice(1));
        t.cur.lactN.n -= n;
        return (
          "filled with " +
          n +
          " MJ of " +
          (t === st ? "their own" : tabName(t) + "'s") +
          " Milk (" +
          o.mj +
          " / " +
          THERM_MJ +
          ")"
        );
      }
      const x = st.items.find(q => q.id === k);
      st.items.splice(st.items.indexOf(x), 1);
      o.th = { k: x.vial ? "apo" : "cons", o: x };
      o.mj = 0;
      return "filled with " + itemName(x);
    }
  },
  turnStart(st, o) {
    if (o.mj) o.mj = tankMj(st, o);
  },
  // OD 0: what is inside is lost
  destroyed(st, o) {
    const n = thermMj(st, o),
      w = thermFull(st, o) && thermTxt(st, o);
    if (n) mjSpend(st, n);
    o.mj = 0;
    delete o.th;
    if (w) return "what the Thermos held is lost: " + w;
  }
});
function thermPour(st, o) {
  const x = o.th.o,
    t = useTarget(st, o);
  if (o.th.k === "apo") {
    const r = vialUse(st, { vial: Object.assign({}, x.vial, { x: (x.vial.x || 1) * 2 }), to: o.to });
    if (r === false) return false;
    delete o.th;
    return r + " (Thermos: ×2)";
  }
  const T = consTier(x),
    lt = 2 * (T.turns * (x.chefHat ? 2 : 1) + consChefDW(st, x)),
    two = consTwo(st, x);
  usesOf(x, T.uses);
  let r;
  if (isFoe(st, t)) {
    r = forceSend(st, t, { k: "cons", o: itemSnap(x), two, lt }, "Force-feed " + itemName(x), true);
    if (r === false) return false;
  } else {
    const g = wornRule(t, "noConsumables");
    if (g) {
      note(tabName(t) + " can't drink it (" + g + ").");
      return false;
    }
    r =
      (t !== st ? "fed to " + tabName(t) + ": " : "") +
      consApply(st, x, t, lt) +
      (two ? " · " + consApply(st, consSecond(x), t, lt) : "");
  }
  if (spendUse(x)) delete o.th;
  return r + " (Thermos: Turn Duration Doubled)";
}
// anyone in play carrying a Thermos: only then is the Milk nothing else gathered noted (more.js lactSpray)
const thermHere = () => TABS.concat(ST).some(t => t && (t.items || []).some(o => (BYKEY[o.key] || {}).n === "Thermos"));
