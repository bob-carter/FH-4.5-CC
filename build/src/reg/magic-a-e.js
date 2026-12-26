// ======================= REGISTRY: Magic Traits =======================
// One REG("Name", { … }) per entry, in alphabetical order. Slots and their arguments: see reg/core.js.
REG("Accelerate", {
  spellFx: () => ({
    mods: { "OFF*": 2, "EVA*": 2 },
    cancels: ["Decelerate"],
    flags: { freeMove: 1 },
    note: "Offensive and Evasion ×2; can move while Threatened / Surrounded"
  })
});
REG("Advanced Puppetry", {
  ability: {
    once: "turn",
    ok: () => (shadowOf(ST) ? "" : "Needs your Shadow"),
    use: () => {
      const s = shadowOf(ST),
        was = fxNamed(s, "Advanced Puppetry");
      if (was) {
        s.id.genitals = was.gen || ST.id.genitals;
        removeEffect(s, was.id);
        return "The Shadow takes its Caster's form again";
      }
      const gen = s.id.genitals;
      s.id.genitals = "Both";
      addEffect(s, {
        gen,
        name: "Advanced Puppetry",
        src: tabName(ST),
        unique: 1,
        note: "Grows any body parts it needs for Grapple, Lewd and Violate (base use only)"
      });
      return "The Shadow reshapes itself";
    }
  }
});
REG("Aggressive Care", {
  rules: { aggressiveCare: 1 }
});
REG("Amplify", {
  order: 5,
  orders: { send: 5.08 },
  send(st, o, P, t, info) {
    if (info && info.sr && info.sr.name === "Sticks & Stones") P.amp = 1;
    if (incantNow(st) && (P.type === "SPELL" || P.textSpell) && (P.dmg | 0) > 0) {
      P.dmg *= 2;
      P.label += " (Amplify: Incantation ×2)";
    }
  }
});
// Anima paid with Max HP (an "Anima cost" effect, restored when the battle ends), or another way (animaPay: Blessing)
function animaMaxHP(st, n, why) {
  if (REG_N && regFirst("animaPay", st, n)) return why + " (paid another way)";
  const e = fxNamed(st, "Anima cost");
  if (e) e.mods.HP = (e.mods.HP | 0) - n;
  else
    addEffect(st, {
      name: "Anima cost",
      src: "Anima",
      mods: { HP: -n },
      note: "Max HP spent on Anima (restored when the battle ends)"
    });
  return why + ": Max HP −" + n;
}
REG("Anima", {
  order: 5,
  magicPierce: true,
  // "Anima Mana Barriers will Always Succeed regardless of Roll": 5 Max HP for Every Attack they endure
  defendResult(st, o, win, p, k) {
    if (k !== "BAR" || !st.cur.anima) return win;
    log("Anima", animaMaxHP(st, 5, "Anima Mana Barrier: always succeeds"));
    return true;
  },
  // an Anima Imbued roll that lands: Any One Special Status Effect of Choice on the Opponent (Doc of 2026-12-07: no Top Twenty
  // Percent gate any more)
  landed(A, o, T, p) {
    if (p && p.anima && T && T !== A && !isAlly(T, A)) {
      const s = specialPick(A, T, "Anima");
      if (s) return " · " + s;
    }
  },
  ability: {
    ok: () =>
      ST.cur.ap < (hasName(ST, "Inner Flow") ? 1 : 2) && auto("abilityCost")
        ? "Needs " + (hasName(ST, "Inner Flow") ? 1 : 2) + " AP"
        : "",
    ui: () =>
      sel(
        "",
        [
          ["on", "Imbue (rolls become Resistance Rolls)"],
          ["off", "Remove the Imbuement"]
        ],
        "on",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      if (auto("abilityCost")) ST.cur.ap -= hasName(ST, "Inner Flow") ? 1 : 2;
      if (i.k === "off") {
        delete ST.cur.anima;
        return "Anima removed";
      }
      ST.cur.anima = 1;
      return (
        "Anima imbued: Spells cost Max HP instead of Mana, Physical Actions 10 Max HP, damage lowers the target's Max HP" +
        (hasName(ST, "Inner Flow") ? " (Inner Flow: 1 AP)" : "")
      );
    }
  }
});
// ---- Animated Objects: a sheet each (cur.animated: the Item's id, cur.animBy: whose it is). The Item itself stays in its owner's
// inventory, unequipped (o.animOut), and keeps the OD the Animated Object has left; it comes back when the Spell or the Item ends
const animOf = t =>
  t && t.cur && t.cur.animated ? (tabOf(t.cur.animBy) || { items: [] }).items.find(o => o.id === t.cur.animated) : null;
const animEPD = t => itemEPD((t.items || [])[0] || {}) | 0;
const tsukuItems = st =>
  (st.items || []).filter(o => !o.dropped && !o.animOut && (o.mods || []).some(m => m && m.n === "Tsukumogami"));
// "Type of Rolls is Determined by their Item Classification"
function animRolls(o, pick) {
  const e = BYKEY[o.key];
  if (e.s === "Weapons") return ["ATT"];
  if (e.s === "Shields") return ["SHD"];
  if (e.g === "Apparel") return ["GRA"];
  if (e.g === "Pacification Equipment") {
    const L = peRolls(e).filter(k => ["GRA", "LEW", "VIO"].includes(k));
    return L.length ? L : ["LEW"];
  }
  if (e.g === "Utility") return ["ATT"];
  return [OFFR.includes(pick) ? pick : "ATT"]; // Something: "Caster can choose Any One Roll"
}
// "Spell Traits require Mana from a Gemstone Accessory": the Item's own Gemstone, else the fullest one its owner has Equipped
function animGem(t) {
  const o = tabOf(t.cur.animBy),
    it = animOf(t);
  if (!o || !it) return null;
  if (it.gemMM != null) return it;
  return gemItems(o).sort((a, b) => (b.gemMM | 0) - (a.gemMM | 0))[0] || null;
}
function animEnd(t, why) {
  const o = tabOf(t.cur.animBy),
    it = animOf(t);
  if (it) {
    it.od = Math.max(0, computeFor(t).hpOf("Main Body"));
    if (!it.od) it.broken = 1;
    delete it.animOut;
  }
  TABS.forEach(x => {
    if (x === t) return;
    Object.keys(x.boundBy || {}).forEach(
      p => x.boundBy[p] && x.boundBy[p].by === TAB_ID(t) && x.bound[p] && freeLimb(x, p)
    );
  });
  if (o)
    (o.log = o.log || []).unshift({
      title: "Animate Object",
      body: tabName(t) + " is an Item again (" + why + ")",
      turn: o.cur.turn,
      t: Date.now()
    });
  if (ST === t) {
    ST = o || TABS.find(x => x !== t) || ST;
    C = compute(ST);
  }
  removeTab(t);
}
function animMake(o, tier, pick) {
  const d = [10, 25, 50, 75, 100][tierN(tier)],
    m = newState(),
    hp = Math.max(1, (o.od != null ? o.od : itemProps(BYKEY[o.key], o).od) | 0 || 10),
    K = animRolls(o, pick),
    c = JSON.parse(JSON.stringify(o));
  m.id.name = "Animated " + itemName(o);
  m.cur.ap = 1;
  m.cur.animated = o.id;
  m.cur.animBy = TAB_ID(ST);
  m.cur.turn = ST.cur.turn;
  m.cur.inBattle = ST.cur.inBattle;
  m.cur.mm = 0;
  m.hpMax = { "Main Body": hp };
  m.hp = { "Main Body": hp };
  // the Item's own Traits and EPD come from a copy of it
  Object.assign(c, { id: uid(), eq: true, od: hp, slot: "" });
  delete c.gemMM;
  m.items = [c];
  const t = spawnTab(m, ST, sideOf(ST)),
    all = ["ATT", "GRA", "LEW", "VIO", "CUR"].filter(k => !K.includes(k)),
    dice = { EVA: d, ESC: d, STR: d };
  K.forEach(k => (dice[k] = d));
  addEffect(t, {
    name: "Animated Object",
    src: tabName(ST),
    dice,
    dis: all.concat(["RES", "SEN", "BAR"]),
    mods: { BPD: -(computeFor(t).stats.BPD | 0) }, // "Damage Determined by Item EPD"
    flags: { noRes: 1 },
    note:
      "1 AP; " +
      K.map(k => RNAME[k] || k).join(" / ") +
      ", Evasion, Escape and Struggle; immune to anything needing a Resistance, Struggle or Sensitivity Roll; d" +
      d
  });
  if (K[0] === "ATT") t.roll.weapon = c.id;
  o.eq = false;
  o.animOut = TAB_ID(t);
  return itemName(o) + " comes to life (d" + d + ")";
}
// who has an Animated Object on them: whoever Grappled and Equipped it, and whoever it Binds
const animOn = t => {
  const L = TABS.filter(x => x !== t && Object.values(x.boundBy || {}).some(b => b && b.by === TAB_ID(t))),
    h = t.cur.animHeld && tabOf(t.cur.animHeld);
  return h && !L.includes(h) ? L.concat([h]) : L;
};
const animOpts = () =>
  ST.cur.animated
    ? animOn(ST).map(x => ["jerk|" + TAB_ID(x), "Jerk " + tabName(x) + " around (Struggle against their BPD)"])
    : TABS.filter(t => t.cur.animated && animOn(t).includes(ST)).map(t => [
        "off|" + TAB_ID(t),
        "Remove " + tabName(t) + " (Escape against its OD)"
      ]);
REG("Animate Object", {
  order: 30,
  orders: { "always.send": 5 },
  spellOk: () => (tsukuItems(ST).length ? "" : "needs a Tsukumogami Item"),
  rollUI(st, o, rtype, ts, R) {
    if (!ts || ts.name !== "Animate Object") return;
    return (
      `<div class="shrink"><label>&nbsp;</label>${chk("roll.animAll", R.animAll, "Dense: every Tsukumogami Item at once")}</div>` +
      `<div><label>A Something rolls</label>${sel(
        "roll.animK",
        OFFR.map(k => [k, RNAME[k]]),
        R.animK || "ATT"
      )}</div>`
    );
  },
  spell: (t, tier) => {
    const L = tsukuItems(ST);
    if (!L.length) return "needs a Tsukumogami item";
    const A = ST.roll.animAll ? L : [L.find(x => x.id === ST.roll.srItem) || L[0]];
    return A.map(o => animMake(o, tier, ST.roll.animK)).join(" · ");
  },
  always: {
    equipDeny(st, o) {
      if (o && o.animOut && tabOf(o.animOut)) return itemName(o) + " is Animated";
    },
    // "Immune to anything that would require a Resistance, Struggle, or Sensitivity Roll"; "The Item will use its EPD for the Bound Strength
    // Roll Formula in place of BPD. Likewise, an Item Binding an Opponent"
    send(st, P, t) {
      if (t.cur.animated && ["LEW", "VIO", "CUR"].includes(P.type)) P.blockedBy = "an Animated Object: Immune";
      if (P.type !== "GRA") return;
      if (st.cur.animated) P.bstr = (P.bstr | 0) + animEPD(st) - (computeFor(st).stats.BPD | 0);
      if (t.cur.animated) P.bstr = (P.bstr | 0) + (computeFor(t).stats.BPD | 0) - animEPD(t);
    },
    resPre(st) {
      if (st.cur.animated) return "an Animated Object is Immune to anything needing a Resistance Roll";
    },
    sensSkip(st) {
      if (st.cur.animated) return "an Animated Object is Immune to Sensitivity Rolls";
    },
    // "Items can, however, be Grappled by Opponents, allowing them to Equipped them"
    landed(A, T, p) {
      if (!T || !T.cur || !T.cur.animated || p.type !== "GRA" || !T.bound[p.part]) return;
      T.cur.animHeld = TAB_ID(A);
      return tabName(A) + " Equips " + tabName(T);
    },
    // "waste their Actions by jerking them around": Any One Action Automatically Fails; "One Escape Roll per Turn"
    block(st) {
      if (st.cur.animated && st.roll.type === "ESC" && st.cur.animEsc === st.cur.turn)
        return ["Animate Object", "An Equipped Animated Object makes One Escape Roll per Turn"];
      const k = st.roll.type || "";
      if (!st.cur.jerked || (!OFFR.includes(k) && !/^(T?SPELL|SR):/.test(k))) return;
      const by = st.cur.jerked;
      if (peekMay("Animate Object: jerked around by " + by + ", this Action will fail (−1 AP)")) return;
      delete st.cur.jerked;
      if (rollAnyway()) return;
      if (auto("actAP") && st.cur.ap > 0) st.cur.ap--;
      return ["Animate Object", "Jerked around by " + by + ": the Action Fails (−1 AP)"];
    },
    afterRoll(st) {
      if (st.cur.animated && st.roll.type === "ESC") st.cur.animEsc = st.cur.turn;
    },
    sync(st) {
      if (!st.cur) return;
      (st.items || []).forEach(o => {
        if (o.animOut && !tabOf(o.animOut)) delete o.animOut;
      });
      if (!st.cur.animated || !st.cur.animBy) return;
      const o = tabOf(st.cur.animBy),
        it = animOf(st),
        hp = computeFor(st).hpOf("Main Body");
      if (!o || !it) return void animEnd(st, "its Item is gone");
      // the Sustained Spell: seen running once, then gone = over
      const on = (o.cur.sustain || []).some(s => s.name === "Animate Object");
      if (on) st.cur.animSus = 1;
      else if (st.cur.animSus) return void animEnd(st, "the Spell ended");
      it.od = hp;
      if (hp <= 0) return void animEnd(st, "Destroyed");
      const g = animGem(st),
        used = (st.cur.animMm | 0) - (st.cur.mm | 0);
      if (g && used > 0) g.gemMM = Math.max(0, (g.gemMM | 0) - used);
      st.cur.mm = st.cur.animMm = g ? g.gemMM | 0 : 0;
      if (st.cur.animHeld && !Object.keys(st.bound || {}).some(p => st.bound[p])) delete st.cur.animHeld; // it got free
    }
  },
  ability: {
    name: "Animated Object",
    cost: {},
    open: () => animOpts().length > 0,
    shown: () => animOpts().length > 0,
    ui: () => sel("", animOpts(), "", 'class="abil-in" data-in="k" style="width:auto"'),
    use: i => {
      const m = i.k || (animOpts()[0] || [""])[0],
        t = tabOf(m.split("|")[1]);
      if (!t) return false;
      if (ST.cur.inBattle && auto("abilityCost")) {
        if ((ST.cur.ap | 0) < 1) {
          note("Needs 1 AP.");
          return false;
        }
        ST.cur.ap--;
      }
      if (m.startsWith("jerk")) {
        const r = rollTotal(ST, "STR").total,
          b = computeFor(t).stats.BPD | 0;
        if (r > b) t.cur.jerked = tabName(ST);
        return (
          "Struggle " + r + " against BPD " + b + (r > b ? ": " + tabName(t) + "'s next Action Fails" : ": nothing")
        );
      }
      const od = computeFor(t).hpOf("Main Body"),
        r = rollTotal(ST, "ESC").total;
      if (r < od) return "Escape " + r + " against OD " + od + ": still on them";
      Object.keys(t.bound || {}).forEach(
        p => t.bound[p] && (t.boundBy || {})[p] && t.boundBy[p].by === TAB_ID(ST) && freeLimb(t, p)
      );
      Object.keys(ST.boundBy || {}).forEach(
        p => ST.boundBy[p] && ST.boundBy[p].by === TAB_ID(t) && ST.bound[p] && freeLimb(ST, p)
      );
      delete t.cur.animHeld;
      return "Escape " + r + " against OD " + od + ": " + tabName(t) + " Removed";
    }
  }
});
REG("Anti-Magic", {
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Moderate",
  spellFx: () => ({
    flags: { noSpells: 1, immuneMagic: 1 },
    note: "Immune to Magic (except the listed); can't cast or maintain other Spells"
  })
});
// Combination Traits: which Elementals can share one roll
const ELEM6 = ["Incendium", "Fulgur", "Glacialis", "Terra", "Ventus", "Nympha"];
const elemSplit = L => {
  const pure = L.filter(n => ELEM6.includes(n.replace(/: Pure$/, "")) && /: Pure$/.test(n)),
    corr = L.filter(n => ELEM6.includes(n.replace(/: Corrupted$/, "")) && /: Corrupted$/.test(n));
  return { pure, corr, other: L.filter(n => !pure.includes(n) && !corr.includes(n)) };
};
// Tri Elemental Mastery / Arc-en-Ciel: up to 3 / 6 of the six, all Pure or all Corrupted
const elemSet = (L, max) => {
  const S = elemSplit(L);
  return L.length <= max && !S.other.length && (!S.pure.length || !S.corr.length);
};
REG("Arc-en-Ciel", {
  order: 5,
  imbueRollOk(st, o, ok, n, key) {
    return ok || (elemCorrSix(n) && (key === "LEW" || key === "VIO"));
  },
  imbueMax(st, o, v) {
    return Math.max(v, 6);
  },
  imbueCombo(st, o, ok, L) {
    return ok || elemSet(L, 6);
  }
});
// Armory Creation: one materialized Weapon / Shield / 6 Ammo / Pacification Equipment (Sinful or higher; its Weight sets the Tier
// needed) for every target, Unique, Feathery, gone once dropped, unequipped or destroyed. By Spell Tier (×2 with Prodigious
// Spellslinger): Weapon EPD 8 / 16 one- / two-handed doubling per tier, 1 OD, no Physical Status Effect; Shield OD 32 doubling,
// DN dice = OD ÷ 4; Ammo EPD 4 doubling. Left as rule text: imbuing the Shield with an Elemental
const ARM_T = ["Minor", "Moderate", "Major", "Monumental", "Magnificent"],
  ARM_PE_W = [0, 1, 2, 4, 8, 16];
const armKinds = () =>
  [
    ["W1", "Weapon (one-handed)"],
    ["W2", "Weapon (two-handed)"],
    ["S", "Shield"],
    ["A", "Ammo (6)"]
  ].concat(
    STAGE_ORDER.indexOf(C.stage) >= STAGE_ORDER.indexOf("Sinful") || ST.id.type === "Enemy" || ST.cur.compOf
      ? [["P", "Pacification Equipment"]]
      : []
  ); // "Corruption Stage: Sinful Or Higher"
const armPEs = () => E.filter(e => e.b === "Item" && e.g === "Pacification Equipment").map(e => [e.key, e.n]);
// Armory Creation: a Character with Any Elementals can Imbue their Materialized Shield (o.armShield) with One for 0 AP (o.armEl): the
// Shield Negates Any Damage from the Same Elemental (reg/item.js shieldTake)
const armShields = st => (st.items || []).filter(o => o.armShield && !o.dropped);
const armEraOf = i => ["Antiquated", "Modern", "Energy"][(i | 0) % 3];
REG("Armory Creation", {
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  ability: {
    name: "Imbue the Materialized Shield (0 AP)",
    cost: { AP: 0 },
    ok: () => (!armShields(ST).length ? "No Materialized Shield" : !mbElems(ST).length ? "Needs Any Elementals" : ""),
    ui: () =>
      sel(
        "",
        armShields(ST).map(o => [o.id, itemName(o) + (o.armEl ? " (" + o.armEl + ")" : "")]),
        "",
        'class="abil-in" data-in="o" style="width:auto" title="The Materialized Shield"'
      ) +
      sel(
        "",
        [...new Set(mbElems(ST))].map(n => [n, n]),
        "",
        'class="abil-in" data-in="el" style="width:auto" title="The Elemental"'
      ),
    use: i => {
      const L = armShields(ST),
        o = L.find(x => x.id === i.o) || L[0],
        el = i.el || mbElems(ST)[0];
      if (!o || !el) return (note("Pick the Materialized Shield and the Elemental."), false);
      o.armEl = el;
      return itemName(o) + " imbued with " + el + ": it Negates Any " + el + " Damage";
    }
  },
  rollUI(st, o, rtype, ts) {
    if (!ts || ts.name !== "Armory Creation") return "";
    const k = st.roll.armKind || "W1",
      W = E.find(e => e.n === "Weapon User" && e.b === "Item");
    return (
      `<div><label>Materialize</label>${sel("roll.armKind", armKinds(), k)}</div>` +
      (k === "W1" || k === "W2" || k === "A"
        ? `<div><label>Type / Era</label>${sel(
            "roll.armEra",
            ((W && W.t2) || []).map((x, j) => [String(j), x[0]]),
            st.roll.armEra || "0"
          )}</div>`
        : "") +
      (k === "P" ? `<div><label>Equipment</label>${sel("roll.armPE", armPEs(), st.roll.armPE || "")}</div>` : "")
    );
  },
  spell: (t, tier) => {
    const i = Math.max(0, ARM_T.indexOf(tier)),
      x = slinger(ST) ? 2 : 1,
      k = ST.roll.armKind || "W1",
      ex = { vanish: 1 };
    if (k === "W1" || k === "W2") {
      const d = (k === "W1" ? 8 : 16) * 2 ** i * x;
      giveItem(
        t,
        "Weapon User",
        "Materialized " + (k === "W1" ? "one" : "two") + "-handed Weapon (+" + d + " EPD)",
        Object.assign(ex, {
          tier: k === "W1" ? 0 : 1,
          tier2: +ST.roll.armEra || 0,
          armory: 1,
          od: 1,
          tierSet: [(k === "W1" ? "One" : "Two") + "-Handed · Materialized", { EPD: d }, {}, [], [], { w: 0, od: 1 }]
        })
      );
      return tabName(t) + " receives a materialized Weapon (+" + d + " EPD, 1 OD)";
    }
    if (k === "S") {
      const od = 32 * 2 ** i * x,
        dn = fl(od / 4);
      giveItem(
        t,
        "Shield Bearer",
        "Materialized Shield (OD " + od + ", DN d" + dn + ")",
        Object.assign(ex, { od, armShield: 1, tierSet: ["Materialized", {}, {}, [], [], { w: 0, od, dn }] })
      );
      return tabName(t) + " receives a materialized Shield (OD " + od + ", DN d" + dn + ")";
    }
    if (k === "A") {
      const d = 4 * 2 ** i * x;
      giveItem(
        t,
        "Special Ammo",
        "Materialized Ammo (+" + d + " EPD)",
        Object.assign(ex, {
          qty: 6,
          od: 1,
          era: armEraOf(ST.roll.armEra),
          tierSet: ["Materialized", { EPD: d }, {}, [], [], { w: 0 }]
        })
      );
      return tabName(t) + " receives 6 materialized Ammo (+" + d + " EPD)";
    }
    const e = BYKEY[ST.roll.armPE];
    if (!e) return "Pick the Pacification Equipment to materialize";
    const need = ARM_PE_W.indexOf(itemProps(e, {}).w) - 1;
    if (need > i) return e.n + " needs a " + ARM_T[need] + " cast";
    t.items.push({
      id: uid(),
      key: e.key,
      tier: 0,
      tier2: 0,
      v: 0,
      k: {},
      c: {},
      on: true,
      eq: false,
      qty: 1,
      mods: [],
      label: "Materialized " + e.n,
      unique: 1,
      vanish: 1,
      od: 1
    });
    return tabName(t) + " receives a materialized " + e.n + " (1 OD)";
  }
});
REG("Astral Projection", {
  ability: {
    once: "turn",
    ok: () => (hasName(ST, "Apparition") ? "Already an Apparition" : ""),
    toggle: () => !!fxNamed(ST, "Astral Projection"),
    use: () => {
      const o = fxNamed(ST, "Astral Projection");
      if (o) {
        const b = TABS.find(t => t.cur.bodyOf === TAB_ID(ST));
        if (b && rangeBetween(ST, b) !== "Near") {
          note("You must be Near your Body to return.");
          return false;
        }
        if (b) removeTab(b);
        removeEffect(ST, o.id);
        return "Returned to the Body";
      }
      const b = newState();
      b.id.name = "Body of " + tabName(ST);
      b.cur.bodyOf = TAB_ID(ST);
      b.hpMax = JSON.parse(JSON.stringify(ST.hpMax));
      b.hp = JSON.parse(JSON.stringify(ST.hp));
      b.cur.ap = 0;
      spawnTab(b, ST, sideOf(ST));
      addEffect(ST, {
        name: "Astral Projection",
        src: "Anima",
        flags: { immunePhys: 1 },
        note: "An Apparition; whatever happens to the Body happens to them"
      });
      return "Left the Body behind";
    }
  }
});
REG("Auto-Revive", {
  order: 5,
  always: {
    battleStart(st) {
      delete st.cur.revived;
    },
    battleEnd(st) {
      delete st.cur.revived;
    }
  },
  spellFx: () => ({
    flags: { autoRevive: 1 },
    sustained: false,
    note: "Revived at their next turn if Defeated (once per battle)"
  })
});
// the ones "they" can be given, besides the Humanoid ones: Bestial, Multi-Armed … Detachable, Tentacle
const BALEFUL_FANT = /^(Multi-|Armless|Legless|Headless|Extreme Stretchiness|Amorphous Blob|Detachable)/;
const balefulOn = t => fxNamed(t, "Baleful Transformation");
const balefulMine = st => TABS.filter(t => (balefulOn(t) || {}).by === TAB_ID(st) && balefulOn(t).open);
REG("Baleful Transformation", {
  // "the Caster can force the Character to use a completely different set of Body Characteristics": the Caster changes them here until the
  // Transformed Character's next Turn; what was there comes back when the Transformation ends (its sync)
  ability: {
    cost: () => ({}),
    ok: () => (balefulMine(ST).length ? "" : "Transform someone first (until their next Turn)"),
    ui: () => {
      const L = balefulMine(ST).map(t => [TAB_ID(t), tabName(t)]),
        t = tabOf(ST.ui.fsT && L.some(x => x[0] === ST.ui.fsT) ? ST.ui.fsT : (L[0] || [])[0]) || ST;
      return sel("ui.fsT", L, TAB_ID(t), 'class="abil-in" data-in="t" style="width:auto"') + shapeUI(t);
    },
    use: i => {
      const t = tabOf(i.t) || balefulMine(ST)[0];
      if (!t || !balefulMine(ST).includes(t)) return false;
      const e = BYKEY[String(i.k || "").replace(/^add:|\*.*$/g, "")];
      if (e && e.g === "Non-Human" && e.s === "Fantastical" && !BALEFUL_FANT.test(e.n)) {
        note("Baleful Transformation can't give " + e.n + ".");
        return false;
      }
      const r = shapeApply(t, i.k, 3);
      return r ? tabName(t) + ": " + r : false;
    }
  },
  order: 5,
  orders: { "always.turnStart": 20.3 },
  always: {
    turnStart(st) {
      const e = balefulOn(st);
      if (e) delete e.open;
    },
    // a Long Rest: they can make Resistance Rolls against it again
    rest(st, kind) {
      const e = balefulOn(st);
      if (kind !== "long" || !e || !e.flags.balefulLock) return;
      delete e.flags.balefulLock;
      return "Baleful Transformation: Resistance Rolls against it are possible again";
    },
    sync(st) {
      const e = balefulOn(st);
      if (e && st.cur.inBattle && !e.flags.balefulLock && defeatedNow(st)) e.flags.balefulLock = 1;
      if (!e && (st.chars.some(o => o.shaped === 3) || (st.cur.shapeOff || []).some(x => x.m === 3))) shapeUndo(st, 3);
    }
  },
  special: {
    spell: 1,
    roll: "CUR",
    dice: 100, // "a Special 100 Sided Dice"
    def: ["RES"],
    replace: 1,
    land: p => {
      if (["True Shapeshifter", "Amorphous Blob", "Animalistic"].some(n => hasName(ST, n)) || cOn(ST, "Animalistic"))
        return "Immune to Baleful Transformation";
      const m = rnd(2),
        s = rnd(10);
      const FX = [
        { dis: ["ATT"], mods: { "LEW*": 2, "VIO*": 2 }, t: "Attack disabled; Lewd and Violate doubled" },
        { mods: { "PP*": 2 }, t: "all PP earned doubled" },
        { t: "all Traits disabled", traitsOff: 1 },
        { t: "the caster may swap their Traits" },
        { t: "can only speak in animal noises", silence: 1 },
        { t: "believes they always lived in this body" },
        { t: "HP of every body part set to 1", hp1: 1 },
        { mods: { "HP*": 2 }, t: "HP of every body part doubled", hp2: 1 },
        { mods: { "PD/": 999, "SD/": 999 }, t: "Spells and Physical Attacks deal 1 damage" },
        { mods: { "PD*": 2, "SD*": 2 }, t: "Spell and Physical damage doubled" }
      ][s - 1];
      // HP changes apply to both the Max and the Current HP of every body part (Baleful Transformation)
      const c = computeFor(ST);
      if (FX.hp1) c.parts.forEach(x => (ST.hp[x.n] = 1));
      if (FX.hp2) c.parts.forEach(x => (ST.hp[x.n] = c.hpOf(x.n) * 2));
      addEffect(ST, {
        name: "Baleful Transformation",
        src: p.from,
        by: p.fromId,
        open: 1,
        unique: 1,
        flags: Object.assign(
          { resistStr: p.total },
          FX.silence ? { silenced: 1 } : {},
          FX.hp1 ? { hpSet1: 1 } : {},
          FX.hp2 ? { hpX2: 1 } : {},
          FX.traitsOff ? { traitsOff: 1 } : {}
        ),
        mods: FX.mods || {},
        dis: FX.dis || [],
        note:
          "Body Characteristics replaced by the caster (their Baleful Transformation ability). Mind: " +
          (m === 1 ? "under the caster's control" : "keeps their personality") +
          ". d10 = " +
          s +
          ": " +
          FX.t +
          ". Two successful Resistance Rolls undo it."
      });
      return "Transformed (mind d2 = " + m + ", effect d10 = " + s + ": " + FX.t + ")";
    }
  }
});
REG("Beyond The Impossible", {
  spellFx: () => ({ flags: { noClamp: 1 }, note: "Roll results can go above the cap and below 1" })
});
REG("Black Box", {
  order: 5,
  // Ose: an Opponent of the caster needs 90 (kept on the effect: it lasts after Ose has gone)
  spellFx: (tier, x) => {
    const n = x && x.apply && oseOn(x.caster) && foeOf(x.target, x.caster) ? 90 : 70;
    return {
      dis: ["EVA"],
      flags: { noMove: 1, noTarget: 1, blackBox: n },
      note:
        "Sensory deprivation: can't move, target or Evade. Resistance " +
        n +
        (n > 70 ? " (Ose)" : "") +
        " at the start of each turn breaks free (+10 per failure)"
    };
  },
  // at the start of their turn: Resistance 70 to regain their senses, +10 per earlier failure
  always: {
    turnStart(st, notes) {
      fxList(st)
        .filter(x => x.flags && x.flags.blackBox)
        .forEach(x => {
          const tot = rollTotal(st, "RES").total + 10 * (x.fails | 0),
            n = Math.max(70, x.flags.blackBox | 0);
          if (tot >= n) {
            removeEffect(st, x.id);
            notes.push(x.name + ": senses regained (Resistance " + tot + ")");
          } else {
            x.fails = (x.fails | 0) + 1;
            notes.push(x.name + ": Resistance " + tot + " < " + n);
          }
        });
    }
  }
});
REG("Body Sacrifice", {
  ability: {
    ui: () =>
      sel(
        "",
        C.parts.map(p => p.n),
        "Main Body",
        'class="abil-in" data-in="p" style="width:auto"'
      ) + numIn("HP"),
    use: i => {
      const n = +i.n || 0;
      if (n <= 0) return false;
      ST.hp[i.p] = Math.max(0, C.hpOf(i.p) - n);
      ST.cur.sacrifice = (ST.cur.sacrifice | 0) + n;
      return i.p + " −" + n + " HP: next Attack +" + ST.cur.sacrifice + " damage";
    }
  }
});
REG("Boom Expert", {
  boostRules: { aoeHalf: 1 },
  rules: { boomExpert: 1 }
});
// the Portals open now (cur.bcPortal {turn, a, b: Positions, lv: the Exit's Elevation}), by whoever opened them
const bcOpen = () =>
  TABS.filter(t => t.cur && t.cur.bcPortal && t.cur.bcPortal.turn === t.cur.turn).map(t => [t, t.cur.bcPortal]);
// the ends x stands at: [[the opener, the other end's Position, its Elevation or ""]]
const bcEnds = x => {
  const g = (groupOf(x) || {}).id;
  return bcOpen().flatMap(([t, p]) => (p.a === g ? [[t, p.b, p.lv]] : p.b === g ? [[t, p.a, ""]] : []));
};
const bcMoveWhy = st => {
  const nm = noMoveFx(st),
    held = moveHeld(st);
  return nm ? "Can't Change Position (" + nm.name + ")" : held.length ? "Can't Change Position: " + held[0] : "";
};
function bcStep(x, to, lv) {
  BC_VOLUNTARY++;
  try {
    placeIn(x, to);
  } finally {
    BC_VOLUNTARY--;
  }
  return lv && lv !== elevOf(x) ? elevForce(x, lv, "Border Crossing") : "";
}
// whoever st pushes, throws or pulls this Turn with one of the listed Traits or Items goes out at the other Portal when they stand at one
// (cur.bcThru: the Turn it was chosen for). Read by placeIn for a forced move (below)
function bcRedirect(x, gid) {
  if (BC_VOLUNTARY || !ST || x === ST || !ST.cur || ST.cur.bcThru !== ST.cur.turn || !bcPusher(ST)) return null;
  const e = bcEnds(x)[0];
  return e && ENC.groups.some(g => g.id === e[1]) ? e : null;
}
function bcThrown(x, e) {
  if (e[2] && e[2] !== elevOf(x)) elevForce(x, e[2], "Border Crossing");
  terrOffer(x, "Border Crossing");
  log("Border Crossing", tabName(x) + " is forced through the Portals to " + groupLabel(groupOf(x)));
}
// held by ST with something that moves who it holds: Drag!, Lift, a Rope, T.I.E.D.U.P or a Sticky Rope
const bcPulls = (A, t) =>
  holdsOf(A).bind.some(b => b.t === t) &&
  (["Drag!", "Lift", "Sticky Goop"].some(n => hasName(A, n)) ||
    A.items.some(o => o.eq && !o.dropped && BYKEY[o.key] && BC_PUSH_ITEM.test(BYKEY[o.key].n)));
// "Characters can be forcibly pulled or pushed through Portals with the following"
const BC_PUSH = ["Push & Pull", "Fling", "Shove!", "Toss!", "Slam!", "Drag!", "Lift", "Sticky Goop"];
const BC_PUSH_ITEM = /T\.I\.E\.D\.U\.P|^Rope$|Leather Bullwhip/;
const bcPusher = st =>
  BC_PUSH.some(n => hasName(st, n)) ||
  st.items.some(o => o.eq && !o.dropped && BYKEY[o.key] && BC_PUSH_ITEM.test(BYKEY[o.key].n));
// Offensive Rolls through Portals: "Two Rolls with a 100 Sided Dice … The Strength of the Offensive Roll is Determined by the combined
// Number of the Two Rolls", for as much Mana (with less Mana left, the Strength is what they can pay)
const BC_KEYS = ["ATT", "GRA", "LEW", "VIO"];
const bcSR = st => BC_PUSH.concat(["Leather Bullwhip"]).some(n => st.roll.type === "SR:" + n);
const bcRolling = st =>
  !!st.roll.bcross &&
  (BC_KEYS.includes(st.roll.type) || bcSR(st)) &&
  hasName(st, "Border Crossing") &&
  hasName(st, "Portal Creation");
function bcRoll(st) {
  if (!bcRolling(st)) return null;
  const a = rnd(100),
    b = rnd(100),
    have = manaHave(st),
    v = auto("spellMana") ? Math.min(a + b, have) : a + b;
  if (auto("spellMana")) manaSpend(st, v);
  st.roll._bcN = v;
  return {
    v,
    txt:
      "Portals d100 + d100 = " +
      a +
      " + " +
      b +
      (v < a + b ? ", held to the " + v + " Mana left" : "") +
      " (−" +
      v +
      " Mana)"
  };
}
// a hold kept up through Portals (cur.bcHold [{t, k: "pen" | "bind", at, cost}]): "spend Mana Equivalent to the Original Two Portal
// Rolls Once per Turn"
const bcHeld = h => {
  const t = tabOf(h.t);
  return !!t && (h.k === "pen" ? (t.pen[h.at] | 0) > 0 : !!t.bound[h.at]);
};
REG("Border Crossing", {
  order: 20,
  orders: { "always.turnStart": 20.31 },
  rollUI(st, o, rtype, ts, R) {
    if ((BC_KEYS.includes(rtype) || bcSR(st)) && !ts && hasName(st, "Portal Creation"))
      return `<div class="shrink"><label>&nbsp;</label>${chk("roll.bcross", R.bcross, "Through Portals (two d100 as the Strength and the Mana)")}</div>`;
  },
  // Far and Distant Targets: with the Portals, or through ones they keep up on them
  rangeOK(st, o, key) {
    if (bcRolling(st)) return true;
    const T = rollTargets();
    return (
      BC_KEYS.includes(key) &&
      T.length > 0 &&
      T.every(t => rangeBetween(st, t) === "Near" || (st.cur.bcHold || []).some(h => h.t === TAB_ID(t) && bcHeld(h)))
    );
  },
  block(st) {
    if (bcRolling(st) && auto("spellMana") && manaHave(st) < 2)
      return ["Border Crossing", "Not enough Mana for the Portals"];
  },
  preRoll(st) {
    delete st.roll._bcN;
  },
  send(st, o, P) {
    if (st.roll._bcN) P.bcN = st.roll._bcN;
  },
  landed(A, o, T, p) {
    if (!T || !p.bcN || rangeBetween(A, T) === "Near") return;
    // a Grapple, or one of the listed techniques, made through the Portals can pull them through to its user
    if (T !== A && (bcPulls(A, T) || (p.sr && BC_PUSH.includes(p.sr)) || /Bullwhip/.test((p.using || "") + p.label)))
      (A.prompts = A.prompts || []).push({
        id: uid(),
        title: "Border Crossing",
        text: "Pull " + tabName(T) + " through the Portals to you?",
        btns: [
          { label: "Pull them through", fn: "bcPull", arg: TAB_ID(T) },
          { label: "No", fn: "none" }
        ]
      });
    const h = p.type === "VIO" && holeFor(p.zone),
      x =
        h && (T.pen[h] | 0) > 0
          ? { t: TAB_ID(T), k: "pen", at: h, cost: p.bcN }
          : p.type === "GRA" && T.bound[p.part]
            ? { t: TAB_ID(T), k: "bind", at: p.part, cost: p.bcN }
            : null;
    if (!x) return;
    A.cur.bcHold = (A.cur.bcHold || []).filter(y => !(y.t === x.t && y.at === x.at)).concat([x]);
    return "Portals kept open for it: " + x.cost + " Mana each Turn";
  },
  always: {
    turnStart(st, notes) {
      delete st.cur.bcPortal; // "The Portals will only remain open for the duration of their Turn"
      const L = (st.cur.bcHold || []).filter(h => bcHeld(h) && rangeBetween(st, tabOf(h.t)) !== "Near");
      const keep = [];
      L.forEach(h => {
        const t = tabOf(h.t);
        if (manaHave(st) >= h.cost) {
          if (auto("spellMana")) manaSpend(st, h.cost);
          keep.push(h);
          notes.push("Portals on " + tabName(t) + " kept open (−" + h.cost + " Mana)");
          return;
        }
        if (h.k === "pen") endPen(t, h.at, "the Portals closed");
        else freeLimb(t, h.at);
        notes.push("Portals on " + tabName(t) + " closed (needs " + h.cost + " Mana): " + h.at + " let go");
      });
      if (keep.length) st.cur.bcHold = keep;
      else delete st.cur.bcHold;
    }
  },
  prompts: {
    bcPull(id) {
      const t = tabOf(id),
        g = groupOf(ST);
      if (!t || !g) return;
      ST.cur.bcHold = (ST.cur.bcHold || []).filter(h => h.t !== id); // Near now: nothing to keep open
      placeIn(t, g.id);
      terrOffer(t, "Border Crossing");
      log("Border Crossing", tabName(t) + " pulled through the Portals to " + tabName(ST));
    }
  },
  ability: {
    // "can allow for Multiple Characters to step through them": whoever is at one of the Portals
    open: () => bcEnds(ST).length > 0 || (bcPusher(ST) && bcOpen().length > 0),
    ok: () =>
      bcOpts().length
        ? ""
        : !hasName(ST, "Portal Creation")
          ? "Needs Portal Creation"
          : bcMoveWhy(ST) || "Already opened this Turn",
    ui: () => {
      const L = bcOpts(),
        pos = ENC.groups.map(g => [g.id, groupLabel(g) + (g === groupOf(ST) ? " (here)" : "")]);
      return (
        sel("", L, "", 'class="abil-in" data-in="m" style="width:auto"') +
        (L.some(x => x[0] === "open")
          ? sel(
              "",
              pos,
              (groupOf(ST) || {}).id,
              'class="abil-in" data-in="from" style="width:auto" title="The Entrance"'
            ) +
            sel(
              "",
              pos
                .filter(x => x[0] !== (groupOf(ST) || {}).id)
                .concat([["new", "A new position"]], [pos.find(x => x[0] === (groupOf(ST) || {}).id)].filter(Boolean)),
              "",
              'class="abil-in" data-in="k" style="width:auto" title="The Exit"'
            ) +
            sel(
              "",
              ["Airborne", "Floating", "Grounded"].map(l => [l, "exit " + l]),
              elevOf(ST) === "Subsurface" ? "Grounded" : elevOf(ST),
              'class="abil-in" data-in="lv" style="width:auto" title="The Portal\'s Elevation Level (never Subsurface: no Portal inside solid matter)"'
            )
          : "")
      );
    },
    use: i => {
      const m = i.m || (bcOpts().some(x => x[0] === "open") ? "open" : (bcOpts()[0] || [""])[0]);
      if (m === "close") {
        delete ST.cur.bcPortal;
        return "Portals closed (0 AP)";
      }
      if (m === "thru") {
        const on = ST.cur.bcThru === ST.cur.turn;
        if (on) delete ST.cur.bcThru;
        else ST.cur.bcThru = ST.cur.turn;
        return on
          ? "Pushes and throws no longer aim at the Portals"
          : "Whoever stands at a Portal and is pushed, thrown or pulled by you this Turn goes through it";
      }
      if (m === "step" || /^push\|/.test(m)) {
        const x = m === "step" ? ST : tabOf(m.slice(5)),
          e = x && bcEnds(x)[0];
        if (!e) return false;
        if (m === "step" && bcMoveWhy(ST)) {
          note(bcMoveWhy(ST) + ".");
          return false;
        }
        const ev = bcStep(x, e[1], e[2]);
        return (
          (m === "step" ? "Stepped" : tabName(x) + " forced") + " through the portals (0 AP)" + (ev ? " · " + ev : "")
        );
      }
      if (m !== "open") return false;
      const g = groupOf(ST),
        from = i.from || (g || {}).id,
        here = from === (g || {}).id;
      // Character must be able to Change Positions to use Portals (Threatened or Surrounded doesn't stop them)
      if (here && bcMoveWhy(ST)) {
        note(bcMoveWhy(ST) + ".");
        return false;
      }
      if (from === i.k) {
        note("The two Portals need two Positions.");
        return false;
      }
      const r = rnd(100) + rnd(100);
      if (auto("spellMana")) {
        if (manaHave(ST) < r) {
          note("The portals need " + r + " Mana.");
          return false;
        }
        manaSpend(ST, r);
      }
      ST.cur.bcT = ST.cur.turn;
      // the exit Portal's Elevation Level: Airborne, Floating or Grounded (impossible inside solid matter)
      const lv = ["Airborne", "Floating", "Grounded"].includes(i.lv)
        ? i.lv
        : elevOf(ST) === "Subsurface"
          ? "Grounded"
          : elevOf(ST);
      const ev = here ? bcStep(ST, i.k || "new", lv) : "",
        to = here ? (groupOf(ST) || {}).id : i.k;
      // both ends stay open for the others while there is a Position at each
      if (ENC.groups.some(x => x.id === from) && ENC.groups.some(x => x.id === to))
        ST.cur.bcPortal = { turn: ST.cur.turn, a: from, b: to, lv };
      return (
        (here ? "Stepped through the portals" : "Portals opened") +
        " (−" +
        r +
        " Mana, 0 AP)" +
        (ev ? " · " + ev : "") +
        (ST.cur.bcPortal ? " · open to others this Turn" : "")
      );
    }
  }
});
function bcOpts() {
  const L = [],
    own = hasName(ST, "Border Crossing") && hasName(ST, "Portal Creation");
  if (own && ST.cur.bcT !== ST.cur.turn && !bcMoveWhy(ST)) L.push(["open", "Open two Portals"]);
  if (bcEnds(ST).length && !bcMoveWhy(ST)) L.push(["step", "Step through " + tabName(bcEnds(ST)[0][0]) + "'s Portals"]);
  if (bcPusher(ST))
    nearOf(ST)
      .filter(t => bcPulls(ST, t) && bcEnds(t).length)
      .forEach(t => L.push(["push|" + TAB_ID(t), "Force " + tabName(t) + " through (Bound by you)"]));
  if (bcPusher(ST) && bcOpen().length)
    L.push([
      "thru",
      (ST.cur.bcThru === ST.cur.turn ? "Stop aiming" : "Aim") + " your pushes and throws at the Portals"
    ]);
  if (ST.cur.bcPortal) L.push(["close", "Close the Portals"]);
  return L;
}
REG("Careful Casting", {
  order: 20,
  orders: { targets: 20.01 },
  // group / Omni Spells skip allies (unless an opponent holds them; Holy: always)
  targets(st, o, L) {
    const R = st.roll,
      mode = rollMode(),
      ts = curTraitSpell();
    const spell = R.type.startsWith("SPELL:") || !!ts;
    if (spell && (mode === "group" || mode === "omni") && (R.type.startsWith("SPELL:") || (ts && ts.key)))
      return L.filter(t => !isAlly(t, st) || (!boosted(st, "Careful Casting") && heldByOpp(t)));
  }
});
// Charge Party: charging a Spell also charges allies (in the group; Holy: everyone) (actions.js)
function chargeParty(spell) {
  const L = TABS.filter(t => t !== ST && isAlly(t, ST) && (boosted(ST, "Charge Party") || groupOf(t) === groupOf(ST)));
  L.forEach(t =>
    addEffect(t, {
      name: "Charged (" + spell.tier + ")",
      src: tabName(ST),
      next: true,
      flags: { charge: spell.dmg },
      note: "+" + spell.dmg + " Spell Damage on the next Energy Blast or Combat Spell"
    })
  );
  return L.length ? L.map(tabName).join(", ") + " charged" : "no allies to charge";
}
REG("Charge Party", {
  order: 5,
  chargeSpell(st, o, spell) {
    return "Charge Party: " + chargeParty(spell);
  }
});
// Chronic Wound: no HP Recovery (noHeal: every heal passes blessedF "Loved Existence", reg/mods-blessed.js) and no ridding
// themselves of Bleed: while it lasts, a Bleed that is removed comes back (the effect keeps a copy)
REG("Chronic Wound", {
  order: 5,
  always: {
    sync(st) {
      const e = fxFlag(st, "noHeal");
      if (!e) return;
      const now = st.status.filter(x => x.name === "Bleed");
      if (!now.length && (e.bleeds || []).length) {
        e.bleeds.forEach(b => st.status.push(Object.assign({}, b)));
        st.log.unshift({ title: "Chronic Wound", body: "Bleed can't be removed", turn: st.cur.turn, t: Date.now() });
      }
      e.bleeds = st.status.filter(x => x.name === "Bleed").map(x => Object.assign({}, x));
    }
  },
  spellFx: () => ({ flags: { noHeal: 1 }, note: "Can't recover HP or get rid of Bleed" })
});
// Cleanse / Purify / Exonerate used on an Undead, Demonic or Fallen Magical Girl opponent (after the Attack Roll beats their Resistance / Struggle)
// "Can be used with an Attack Roll against Certain Opponents and Challenged with a Resistance or Struggle Roll": sent as Heal is at the
// Undead (sendAtUndead, reg/magic-r-y.js); sanitizeLand applies it once it lands (ST = the target)
const sanitizeFoe = t => !!t && t !== ST && !isAlly(t, ST) && (unholy(t) || !!(t.cur.entity && t.cur.entity.seal));
const sanitizeSend = (t, name) =>
  sendAtUndead(t, name, { label: name + " (Attack Roll)", sanPart: ST.roll.vsPart || "Main Body" });
function sanitizeLand(p, how) {
  // Exonerate on the Demon of a Seal of Ars Goetia: "Prematurely dismiss the Summoned Demon"
  if (how === "exonerate" && ST.cur.entity && ST.cur.entity.seal) {
    ST.cur.entity.gone = 1; // the summoner's sheet puts it away (reg/soul-i-r.js)
    return tabName(ST) + ": the Summoned Demon is dismissed";
  }
  return tabName(ST) + sanitizeHit(ST, how, tabOf(p.fromId) || ST, p.sanPart);
}
function sanitizeHit(t, how, A = ST, vsPart = ST.roll.vsPart) {
  if ((t !== A && isAlly(t, A)) || !unholy(t)) return "";
  const c = computeFor(t),
    part = c.parts.some(x => x.n === vsPart) ? vsPart : "Main Body",
    und = hasName(t, "Undead");
  if (how === "exonerate") {
    if (und) {
      c.parts.forEach(x => (t.hp[x.n] = 0));
      t.cur.noRevive = 1;
      return " · Undead: Defeated (no Necromancy)";
    }
    c.parts.forEach(x => (t.hp[x.n] = x.n === "Main Body" ? Math.min(1, c.hpOf(x.n)) : 0));
    return " · Main Body to 1 HP, every other body part to 0";
  }
  t.hp[part] = und ? 0 : fl(c.hpOf(part) / 2);
  let x = " · " + part + (und ? " to 0 HP" : " HP halved");
  if (how === "purify") {
    const e =
      fxNamed(t, "Purified") ||
      addEffect(t, { name: "Purified", src: "Purify", mods: {}, flags: { battleOnly: 1 }, stack: 0 });
    if (e) {
      e.stack = (e.stack | 0) + 1;
      const v = -10 * e.stack;
      e.mods = { OFF: v, REACT: v, SEN: v };
      x += " · " + v + " to all rolls for the battle";
    }
  }
  return x;
}
// Cleanse / Purify (Sanitization): Elemental or Special Status Effects, Toxicology, Sabnock: Strange Illness and Temporary Roll
// Penalties earned during Battle; not Curses nor Roll Penalties caused by Curses or Characteristics
const SANIT_STATUS = n => /Elemental|Special/.test((STATUS[n] || {}).t || "") || /Strange Illness/.test(n);
const SANIT_TEMP = x =>
  !!(x.flags && x.flags.toxin) || /Strange Illness/.test(x.name || "") || (NEG_TEMP(x) && !/Curse/i.test(x.src || ""));
REG("Cleanse", {
  spellLand: p => sanitizeLand(p, "cleanse"),
  boostRules: { freeCleanse: 1 },
  spell: t => {
    if (sanitizeFoe(t)) return sanitizeSend(t, "Cleanse");
    const i = t.status.findIndex(s => SANIT_STATUS(s.name)),
      st = i >= 0 ? t.status.splice(i, 1)[0] : null; // One Elemental or Special Status Effect
    const n = t.temps.length;
    t.temps = t.temps.filter(x => !SANIT_TEMP(x));
    return (
      tabName(t) +
      ": " +
      (st ? st.name + " removed, " : "") +
      (n - t.temps.length) +
      " temporary penalties removed" +
      profNegate(t, false) +
      oilsOff(t)
    );
  }
});
REG("Clot", {
  order: 5,
  // Preventing (addStatus) and Removing Bleed: one they already have goes
  always: {
    sync(st) {
      if (fxFlag(st, "clot") && st.status.some(s => s.name === "Bleed")) {
        st.status = st.status.filter(s => s.name !== "Bleed");
        st.log.unshift({ title: "Clot", body: "Bleed removed", turn: st.cur.turn, t: Date.now() });
      }
    }
  },
  spellFx: () => ({
    flags: { clot: 1 },
    note: "Body parts other than the Main Body can't drop below 1 HP; prevents and removes Bleed"
  })
});
REG("Cold Storage", {
  order: 5,
  rules: { keepMilk: 1 },
  // Milk is lost when casting is disabled (Suckle); Maternal Symbol: Cold Storage keeps it then too
  always: {
    turnStart(st, notes) {
      if (!fxFlag(st, "noSpells") || !(trkGet(st, "mj") > 0)) return;
      if (hasName(st, "Cold Storage") && boosted(st, "Cold Storage")) return;
      trk(st).mj = 0;
      notes.push("Milk lost: casting is disabled");
    }
  }
});
REG("Contraceptive Magic", {
  // read by impregnate (actions-sens.js); cast on a Fertilization Mark it only removes it (pregSpellClash)
  spellFx: (t, x) => {
    const c = x && x.apply ? pregSpellClash(x.target, "Fertilization Mark") : "";
    if (c) return { skip: c };
    const n = boosted((x && x.caster) || ST, "Contraceptive Magic") ? 2 : 1;
    return {
      sustained: false,
      unique: 1,
      flags: { contra: n, sealed: x && x.caster && hasName(x.caster, "Holy") ? 1 : 0 },
      note:
        "Prevents the next " +
        (n > 1 ? "two Impregnations" : "Impregnation") +
        " (given or received) after a Failed Resistance Roll; it is removed once used"
    };
  }
});
REG("Copycat", {
  order: 5,
  // Holy: keeps one earlier copy
  copyKeep(st, o, v, src) {
    return src === "Copycat" && boosted(st, "Copycat") ? 1 : v;
  },
  ability: {
    cost: { AP: 1 },
    ui: () => {
      // "as long as they qualify for its prerequisites" (reqCheck: requirements, incompatibilities, Corruption Stage)
      // and "it has been used at least Once" (a Passive one is always in use; ENC.used for the rest)
      const used = n => Object.entries(ENC.used || {}).some(([id, U]) => id !== TAB_ID(ST) && U.includes(n));
      const L = copyTraitOptions("Magic").filter(
        ([k]) => !reqCheck(BYKEY[k]).length && (/^Passive/.test(BYKEY[k].meta || "") || used(BYKEY[k].n))
      );
      return L.length
        ? sel("", L, "", 'class="abil-in" data-in="k" style="width:auto"')
        : '<span class="tiny muted">no Magic Traits seen</span>';
    },
    use: i => (i.k ? copyTrait(i.k, "Copycat") : false)
  }
});
// the Imbued Milk a Creampuff is made of (roll.milkEl)
const creamEl = () => milkElPick(ST, ST.roll.milkEl, +ST.roll.mjSpend || 0);
REG("Creampuff", {
  order: 20,
  // "Can use Elemental Imbued Milk to enhance Attacks"
  send(st, o, P) {
    if (P.sr !== "Creampuff" && P.textSpell !== "Creampuff") return;
    const m = creamEl();
    if (!m) return;
    imbueCarry(P, m.el);
    P.mjSrc = m.src;
    P.label += " (" + m.el + " Milk)";
  },
  special: {
    spell: 1,
    roll: "ATT",
    ui: () =>
      `<div><label>MJ to spend</label>${num("roll.mjSpend", ST.roll.mjSpend || 0, "s", 'min="0" max="' + trkGet(ST, "mj") + '"')}</div>` +
      (milkElems(ST).length
        ? `<div><label>Imbued Milk</label>${sel("roll.milkEl", [["", "plain"]].concat(milkElems(ST)), ST.roll.milkEl || "")}</div>`
        : ""),
    ok: () =>
      ST.roll.milkEl && milkElems(ST).some(x => x[0] === ST.roll.milkEl) && !creamEl()
        ? "Not that much Imbued Milk"
        : (+ST.roll.mjSpend || 0) > 0 && +ST.roll.mjSpend <= trkGet(ST, "mj")
          ? ""
          : "Set the MJ to spend (have " + trkGet(ST, "mj") + ")",
    dmg: () => +ST.roll.mjSpend || 0,
    note: "MJ spent",
    info: () => ({ mj: +ST.roll.mjSpend || 0 }),
    after: () => {
      if (!boosted(ST, "Creampuff")) mjSpend(ST, +ST.roll.mjSpend || 0, (creamEl() || {}).src);
    },
    land: p => {
      const A = tabOf(p.fromId);
      if (A && boosted(A, "Creampuff")) mjSpend(A, p.mj | 0, p.mjSrc);
      return "";
    }
  }
});
REG("Darkness Dive", {
  order: 20,
  // a top-20% Offensive Roll that lands: no more dives until their next turn
  accepted(st, o, p) {
    if (p.top && OFFR.includes(p.type)) st.cur.diveFail = 1;
  },
  turnStart(st) {
    delete st.cur.diveFail;
  },
  reaction: {
    dodge: 1,
    has: () => hasName(ST, "Darkness Dive") && !ST.cur.diveFail,
    when: p => OFFR.includes(p.type) && !p.top && TABS.some(t => t !== ST && !fxFlag(t, "shadowless")),
    label: "Darkness Dive",
    run: () => {
      const c = manaAdj(pkCost("Major", "Single", "Normal", 0), true);
      if (auto("spellMana")) {
        if (!canPay(c)) return { txt: "needs " + c + " Mana" };
        payMana(c);
      }
      return { negate: 1, txt: "sinks into a shadow (−" + c + " Mana)" };
    }
  },
  spell: t => {
    if (fxFlag(t, "shadowless")) return tabName(t) + " has no Shadow";
    placeIn(ST, (groupOf(t) || {}).id);
    return "emerged from " + tabName(t) + "'s Shadow";
  }
});
REG("Decelerate", {
  spellFx: () => ({ mods: { "OFF/": 2, "EVA/": 2 }, cancels: ["Accelerate"], note: "Offensive and Evasion halved" })
});
// Decelerate / Slow: when every Opponent in their Group is under one of them, a character moves freely while Threatened or
// Surrounded (positions.js)
function slowedFree(st) {
  const g = groupOf(st);
  const O = g ? g.members.map(tabOf).filter(t => t && t !== st && !isAlly(t, st)) : [];
  return O.length > 0 && O.every(t => fxNamed(t, "Decelerate") || fxNamed(t, "Slow"));
}
REG("Dense Mix", {
  boostRules: { tripleMix: 1 },
  rules: { denseMix: 1 }
});
REG("Depower", {
  spellFx: (t, x) => {
    const v = -EMPOWER[tierIx(t)],
      R = [x.inputs.roll || "ATT"].concat(
        hasName(x.caster, "Skilled Support") && x.inputs.roll2 ? [x.inputs.roll2] : []
      );
    return {
      mods: Object.fromEntries(R.map(r => [r, v])),
      unique: 1,
      note: v + " to " + R.map(r => RNAME[r]).join(" and ")
    };
  }
});
REG("Despair", {
  spellFx: () => ({ dice: { CORE: 10 }, note: "Offensive, Evasion, Escape and Struggle use d10" })
});
REG("Detox", {
  // each cure: +2 Offensive / Evasion / Resistance for the battle (up to 5 times)
  spell: t => {
    const re = /Aphrodisiac|Brainwash|Sedative|Toxi|Pheromone/i;
    const n = t.temps.length;
    t.temps = t.temps.filter(x => !re.test((x.name || "") + " " + (x.src || "")));
    const oils = (t.peApplied || []).filter(r =>
      /^(Ylang Ylang|Lavender|Sandalwood) Oil$/.test((BYKEY[r.key] || {}).n || "")
    );
    if (oils.length) t.peApplied = t.peApplied.filter(r => !oils.includes(r));
    const k = n - t.temps.length + oils.length;
    if (!k) return tabName(t) + ": nothing to cure";
    let e = fxNamed(t, "Detoxed");
    if (!e) e = addEffect(t, { name: "Detoxed", src: "Detox", mods: {}, flags: { battleOnly: 1 }, stack: 0 });
    const s = e ? Math.min(5, (e.stack | 0) + k) : 0;
    if (e) {
      e.stack = s;
      e.mods = { OFF: 2 * s, EVA: 2 * s, RES: 2 * s };
    }
    return (
      tabName(t) +
      ": " +
      k +
      " toxin effect" +
      (k > 1 ? "s" : "") +
      " removed (+" +
      2 * s +
      " Offensive / Evasion / Resistance for the battle)"
    );
  }
});
REG("Disenchant", {
  spellOk: () => (pickItem().o ? "" : "choose the item"),
  spell: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    o.mods = (o.mods || []).filter(x => !(x && x.spell));
    // used during a Successful Short Rest or Long Rest (outside battle, after the rest: cur.repaired), Enhanced Armory is
    // Permanently Removed
    if (!inBattle() && ST.cur.repaired) o.mods = o.mods.filter(x => !(x && x.n === "Enhanced Armory"));
    (o.mods || []).forEach(x => {
      if (
        x &&
        ["Gemstone Accessory", "Enhanced Armory", "Magick Foci", "Enchanted Jewelry", "Enchanted Piercing"].includes(
          x.n
        )
      )
        x.disabled = 1;
    });
    shiftRevert(o);
    goldOff(o); // Berith: All That Glitters
    if (o.styleWas) {
      o.style = o.styleWas;
      delete o.styleWas;
    }
    return itemName(o) + " disenchanted for the battle";
  }
});
// both of a Disoriented character's rolls failed: 5 True Damage to one of their own body parts, which they choose
function disoBoth(st) {
  const c = computeFor(st);
  st.prompts.push({
    id: uid(),
    title: "Disoriented",
    text: "Both rolls failed: in their confusion they deal 5 True Damage to one of their own body parts. Which one?",
    btns: c.parts.filter(x => c.hpOf(x.n) > 0).map(x => ({ label: x.n, fn: "disoHurt", arg: x.n }))
  });
  return " · Disoriented: both rolls failed — 5 True Damage to a body part of their choice";
}
const disoWins = (st, t, vs, under) => (under ? t < vs : st.id.type === "Enemy" ? t > vs : t >= vs);
REG("Disorientation", {
  order: 20,
  orders: { "always.damaged": 20.09, "always.defendLost": 20.01, "always.defended": 20.09 },
  prompts: {
    disoHurt(part) {
      trueHit(ST, part, 5, "Disoriented");
    }
  },
  // sonic hits on an unarmoured Head
  always: {
    damaged(st, r, p, part) {
      const A = tabOf(p.fromId);
      if (
        p.sonic &&
        part === "Head" &&
        A &&
        hasName(A, "Disorientation") &&
        !st.clothes.some(c => c.eq !== false && c.layer === "Armor" && c.parts && c.parts.Head)
      ) {
        addEffect(st, {
          name: "Disoriented",
          src: p.from,
          unique: 1,
          turns: 1,
          flags: { diso: 1 },
          note: "Every Attack / Evasion / Escape / Struggle / Resistance / Barrier needs two successes in a row; failing both deals 5 True Damage to one of their own body parts"
        });
        r.txt += "Disoriented · ";
      }
      return r;
    },
    // a Disoriented defender lost: did the higher roll lose too?
    defendLost(st, p, k, c) {
      if (c && c.disoHi != null && !disoWins(st, c.disoHi, p.total, p.under)) return disoBoth(st);
    },
    // a Disoriented attacker was defended against: did the defence beat the higher roll too?
    defended(st, p, k, A) {
      const c = st.roll.lastC;
      if (A && p.disoHi != null && c && disoWins(st, c.total, p.disoHi, p.under)) return disoBoth(A);
    }
  }
});
// Divine Healer (divineHealer): Heal Extra +20 %, Slow Heal Extra +5 %, Revive: Gain Half of Max HP (reg/magic-r-y.js)
REG("Divine Healer", {
  rules: { fullRevive: 1, aggressiveCareSafe: 1, divineHealer: 1 }, // aggressiveCareSafe: Aggressive Care's Bottom Percent won't Damage Allies (encounter.js)
  boostRules: { vitaTierDown: 1 },
  order: 5,
  // "Harm: Can inflict One Physical Status Effect per Successful Cast": picked in the roll setup, sure to land unless Struggled against
  physStatus(st, o, L, key) {
    const s = key === "SPELL" && st === ST && curTraitSpell();
    if (s && s.name === "Harm") return L.concat(PHYS_ST.map(n => ({ n, g: 1, src: "Divine Healer: Harm" })));
  }
});
REG("Don’t Feel A Thing", {
  spellFx: () => ({
    flags: { numb: 1 },
    count: 0,
    deferred: { hp: 0, mm: 0 },
    note: "Sensitivity results give PP only; the rest is applied when the Spell ends (after 20 Sensitivity Rolls)"
  })
});
REG("Double Cast", {
  order: 5,
  orders: { landed: 5.09 },
  // not by a Counter Dodge or Parry (neither can Activate Double Cast); once per Successful Roll, however many it hits: an AOE / Omni
  // roll's copies share p.grp, and a target rolled for by itself has its own p.rollN (encounter.js sendIncoming)
  landed(A, o, T, p) {
    if (p.freeRoll || !hitIsSpell(p) || p.counter || p.parry) return;
    if (p.grp) {
      const k = p.grp + ":" + (p.rollN | 0),
        seen = A.cur.dcRolls || [];
      if (seen.includes(k)) return;
      A.cur.dcRolls = seen.concat(k).slice(-12);
    }
    const t = [freeNext(A, "SPELL", "Double Cast")];
    if (boosted(A, "Double Cast")) t.push(freeNext(A, "SPELL", "Double Cast"));
    return t.join(" · ");
  }
});
REG("Dribble", {
  order: 20,
  rollUI(st, o, rtype, ts) {
    if (!ts || ts.name !== "Dribble") return "";
    return `<div><label>Dribble</label>${sel(
      "roll.dribble",
      [
        ["", "Make them Lactate (or double it)"],
        ["Remove", "Remove their Lactation"]
      ],
      st.roll.dribble || ""
    )}</div>`;
  },
  // doubled Lactation (Milk Jugs and Mana loss, once); Dribble's own Lactation ends with Defeat or the battle; a removed one comes back after it
  always: {
    sensPre(st) {
      const s = st.status.find(x => x.name === "Lactating");
      const z = st.roll.zone || "P";
      if (s && s.dbl && (z === "B" || z === "N")) {
        st.cur.lactX = (st.cur.lactX ?? 1) * 2;
        st.cur.mjX = (st.cur.mjX ?? 1) * 2;
      }
    },
    battleEnd(st) {
      const s = st.status.find(x => x.name === "Lactating");
      if (s) {
        if (s.causes) s.causes = s.causes.filter(c => c !== "Dribble");
        delete s.dbl;
        if (s.causes && !s.causes.length && (s.causesWas || []).includes("Dribble"))
          st.status = st.status.filter(x => x !== s);
      }
      if (st.cur.lactOff) {
        st.status.push(st.cur.lactOff);
        delete st.cur.lactOff;
      }
    },
    defeat(st) {
      const s = st.status.find(x => x.name === "Lactating");
      if (s && (s.causes || []).length === 1 && s.causes[0] === "Dribble") st.status = st.status.filter(x => x !== s);
    }
  },
  // gathers Milk (Base Mechanics: Thermos, S.P.L.U.R.T and Dribble gather it)
  rules: { milkGather: 1 },
  // taken again (a chosen Trait as well as the Maternal Symbol grant): self-cast for 0 AP
  apCost(st, o, w, spell, ts) {
    if (
      ts &&
      ts.name === "Dribble" &&
      boosted(st, "Dribble") &&
      st.traits.some(o => BYKEY[o.key] && BYKEY[o.key].n === "Dribble") &&
      (!st.roll.vs || st.roll.vs === TAB_ID(st))
    )
      return 0;
  },
  spellFx: (t, x) => {
    const T = x.target;
    if (x.apply && T) {
      const s = T.status.find(y => y.name === "Lactating");
      if (ST.roll.dribble === "Remove") {
        if (s) {
          T.status = T.status.filter(y => y !== s);
          if (!((s.causes || []).length === 1 && s.causes[0] === "Dribble")) T.cur.lactOff = s;
        }
        return { sustained: false, turns: 1, note: "Lactation removed" + (s ? "" : " (there was none)") };
      }
      if (s) {
        s.dbl = 1;
        return { sustained: false, turns: 1, note: "Lactation doubled (Milk Jugs and Mana loss)" };
      }
      if (lactForce(T)) {
        const n = lactCause(T, "Dribble");
        n.causesWas = ["Dribble"];
      }
    }
    return { sustained: false, turns: 1, note: "Lactating (recasting doubles Milk Jugs and Mana loss once)" };
  }
});
// Earthquake: Knock Down to All Grounded Characters (a Struggle Roll against the tier's Roll Strength); Subsurfaced Characters take
// Direct Physical Damage to All Body Parts and Equipped Items by the tier instead (the Doc of 2026-12-11; Magnificent 640, user ruling
// 2026-12-12: the Doc's 740 is a typo, every tier doubles)
const QUAKE_SUB = { Minor: 40, Moderate: 80, Major: 160, Monumental: 320, Magnificent: 640 };
function quakeSub(x, d, A) {
  const c = computeFor(x);
  c.parts.forEach(p => {
    x.hp[p.n] = Math.max(0, c.hpOf(p.n) - d);
  });
  const sv = ST;
  let it = [];
  ST = x;
  try {
    it = (x.items || [])
      .filter(
        o => o.eq && !o.dropped && !o.stored && !o.broken && BYKEY[o.key] && itemProps(BYKEY[o.key], o).od != null
      )
      .map(o =>
        itemAccept({
          type: "SPELL",
          fromId: TAB_ID(A),
          from: tabName(A),
          dmg: d,
          item: { id: o.id, name: itemName(o) }
        })
      );
  } finally {
    ST = sv;
  }
  return tabName(x) + " (Subsurface) −" + d + " HP to every body part" + (it.length ? " · " + it.join(" · ") : "");
}
REG("Earthquake", {
  spell: (t, tier) => {
    const s = { Minor: 20, Moderate: 40, Major: 60, Monumental: 80, Magnificent: 100 }[tier] || 20;
    const all = TABS.filter(x => x !== ST && !immuneTo(x, "Earthquake")),
      L = all.filter(x => elevOf(x) === "Grounded"),
      sub = all
        .filter(x => elevOf(x) === "Subsurface")
        .map(x => quakeSub(x, (QUAKE_SUB[tier] || 40) * (hasName(ST, "Amplify") ? 2 : 1), ST));
    const down = L.filter(x => !rollCheck(x, "STR", s, "Earthquake"));
    down.forEach(x => {
      if (!x.status.some(q => q.name === "Knock Down"))
        x.status.push({ name: "Knock Down", turns: STATUS["Knock Down"].turns });
    });
    return (
      "Struggle " +
      s +
      "+: " +
      (down.length ? down.map(tabName).join(", ") + " Knocked Down" : "everyone Grounded kept their footing") +
      (sub.length ? " · " + sub.join(" · ") : "")
    );
  }
});
// Ego Swap (a Sustained Spell): the two characters' players swap sheets while it is sustained (cur.egoSwap: the other one); "All
// Animakinesis Traits will only be usable by the Original Soul who had it and they will be able to still use them in their new
// body": each sheet's Animakinesis Traits move to the other sheet meanwhile (o.egoFrom: the sheet they came from)
const egoAnima = st => (st.traits || []).filter(o => !o.egoFrom && BYKEY[o.key] && BYKEY[o.key].g === "Animakinesis");
const egoSwapPlayers = (a, b) => {
  const p = a.id.player;
  a.id.player = b.id.player;
  b.id.player = p;
  const L = egoAnima(a),
    M = egoAnima(b);
  a.traits = a.traits.filter(o => !L.includes(o)).concat(M.map(o => Object.assign(o, { egoFrom: TAB_ID(b) })));
  b.traits = b.traits.filter(o => !M.includes(o)).concat(L.map(o => Object.assign(o, { egoFrom: TAB_ID(a) })));
};
// the souls go back: the players, and each Animakinesis Trait to the sheet it came from
const egoUnswap = (a, b) => {
  const p = a.id.player;
  a.id.player = b.id.player;
  b.id.player = p;
  const back = (x, y) => {
    const L = x.traits.filter(o => o.egoFrom === TAB_ID(y));
    x.traits = x.traits.filter(o => !L.includes(o));
    L.forEach(o => delete o.egoFrom);
    return L;
  };
  const toB = back(a, b),
    toA = back(b, a);
  a.traits = a.traits.concat(toA);
  b.traits = b.traits.concat(toB);
};
REG("Ego Swap", {
  order: 5,
  // the Sustained Spell gone (cancelled, not paid, broken, the battle over): the souls go back
  always: {
    sync(st) {
      const t = st.cur.egoSwap && tabOf(st.cur.egoSwap);
      if (!st.cur.egoSwap) return;
      const on = t && [st, t].some(x => fxList(x).some(e => e.name === "Ego Swap" && e.sus));
      if (on) return;
      if (t && t.cur.egoSwap === TAB_ID(st)) {
        egoUnswap(st, t);
        delete t.cur.egoSwap;
        t.temps = fxList(t).filter(e => e.name !== "Souls swapped");
      }
      delete st.cur.egoSwap;
      st.temps = fxList(st).filter(e => e.name !== "Souls swapped");
    }
  },
  spell: t => {
    if (!t || t === ST) return "Ego Swap needs another character";
    egoSwapPlayers(ST, t);
    ST.cur.egoSwap = TAB_ID(t);
    t.cur.egoSwap = TAB_ID(ST);
    [ST, t].forEach(x =>
      addEffect(x, {
        name: "Souls swapped",
        src: "Ego Swap",
        unique: 1,
        note: "Ego Swap: players use each other's sheets while it is Sustained (Animakinesis Traits go with their own Soul)"
      })
    );
    return "Souls swapped with " + tabName(t) + " (players swapped)";
  }
});
// Elemental Resistance / Immunity / Absorption (one copy per Elemental; every copy is read through recsOf): Resistance
// halves the damage of its Elemental and protects from its Status Effects; Immunity upgrades any reduction of that
// Elemental to immunity, Absorption upgrades immunity to absorbing (encounter.js elemTakenApply)
const elemPicked = (st, n, el) => recsOf(st, n).some(x => IMB_ELEM[x.tier | 0] === el);
const elemStatuses = el =>
  Object.keys(IMBUE)
    .filter(k => k.split(":")[0].trim() === el)
    .map(k => IMBUE[k].status && IMBUE[k].status.n)
    .filter(Boolean);
// "Elemental Vulnerabilities or Weaknesses earned from the following cannot be Removed with Elemental Resistance" (ruling
// 2026-11-27): against a Weakness one of them gives that Elemental, Resistance does nothing and the damage stays doubled
const ER_KEEP = [
  "Fuzzy Fluff",
  "Shiny Scales",
  "Plushy Plumage",
  "Slippery Slime",
  "Extreme Stretchiness",
  "Holy",
  "Demonic"
];
function erKeptWeak(st, el) {
  for (const n of ER_KEEP) {
    const o = recOf(st, n),
      R = REGS[n];
    if (o && R && typeof R.elemTaken === "function") {
      const v = R.elemTaken(st, o, el);
      if (v && v.x > 1) return n;
    }
  }
  if (recOf(st, "Elemental Imbalance") && imbalanceOf(st).vul.includes(el)) return "Elemental Imbalance";
  return "";
}
REG("Elemental Resistance", {
  order: 30,
  elemTaken(st, o, el) {
    if (!elemPicked(st, "Elemental Resistance", el)) return;
    const w = erKeptWeak(st, el);
    if (w) return { x: 1, txt: "Elemental Resistance can't remove " + w + "'s " + el + " Weakness" };
    return { x: 0.5, dmgOnly: 1, txt: "Elemental Resistance: " + el + " ½" };
  },
  immuneTest(st, o, n, b) {
    return recsOf(st, "Elemental Resistance").some(x => elemStatuses(IMB_ELEM[x.tier | 0]).includes(b));
  }
});
REG("Elemental Immunity", {
  order: 30,
  elemTaken(st, o, el) {
    if (elemPicked(st, "Elemental Immunity", el)) return { up: "neg" };
  }
});
REG("Elemental Absorption", {
  order: 30,
  elemTaken(st, o, el) {
    // "Items Enhanced with this Trait will always be able to Absorb their Chosen Element": nothing to upgrade needed
    if (o._item && IMB_ELEM[o.tier | 0] === el)
      return { x: 0, up: "abs", txt: "Elemental Absorption (Enhanced Item): " + el };
    if (elemPicked(st, "Elemental Absorption", el)) return { up: "abs" };
  }
});
REG("Elemental Boost", {
  order: 30,
  // doubles the damage of its Elemental (one record per Elemental chosen)
  damageX(st, o, imb) {
    const els = [...new Set((imb || []).map(elemOf))];
    if (!els.length) return;
    const boost = new Set(recsOf(st, "Elemental Boost").map(x => IMB_ELEM[x.tier | 0]));
    let x = 1;
    const t = [];
    els.forEach(el => {
      if (boost.has(el)) {
        x *= 2;
        t.push("Elemental Boost " + el + " ×2");
      }
    });
    return t.length ? { x, txt: t.join(" · ") } : undefined;
  }
});
REG("Elemental Break", {
  rules: { elemBreak: 1 }
});
REG("Embiggen", {
  order: 30,
  spell: (t, tier) => {
    const r = sizeShift(t, tier, 1);
    if (fxNamed(t, "Embiggen")) t.cur.bigMM = 1;
    return r;
  },
  // once Embiggen is over they lose Any Excess Mana (the HP above the Max is already capped)
  always: {
    sync(st) {
      sizeSync(st); // Embiggen and Miniaturize: the Heights they Disable (more.js)
      if (!st.cur.bigMM || fxNamed(st, "Embiggen")) return;
      delete st.cur.bigMM;
      st.cur.mm = Math.min(st.cur.mm | 0, compute(st).stats.MM); // compute: computeFor would give the cached sheet from before
    }
  }
});
REG("Emergency Fix", {
  ability: {
    cost: { AP: 1 },
    ok: () => (Object.values(ST.pen || {}).some(v => v > 0) ? "Not while penetrated" : ""),
    ui: () => {
      const L = ST.items
        .filter(o => o.eq && !o.dropped && BYKEY[o.key])
        .map(o => [o, itemProps(BYKEY[o.key], o).od])
        .filter(([o, mx]) => mx && (o.od ?? mx) > 0 && (o.od ?? mx) < mx);
      return L.length
        ? sel(
            "",
            L.map(([o, mx]) => [o.id, (o.label || BYKEY[o.key].n) + " " + (o.od ?? mx) + "/" + mx]),
            "",
            'class="abil-in" data-in="w" style="width:auto"'
          ) + numIn("OD")
        : '<span class="tiny muted">nothing damaged</span>';
    },
    use: i => {
      const o = ST.items.find(x => x.id === i.w);
      if (!o) return false;
      const mx = itemProps(BYKEY[o.key], o).od,
        cur = o.od ?? mx;
      const per = triaOn(ST) ? 1 : 2, // Tria Prima: 2 Mana per 2 ID
        n = Math.min(+i.n || 0, mx - cur, fl(manaHave(ST) / per));
      if (n <= 0) return false;
      manaSpend(ST, per * n);
      o.od = cur + n;
      return (o.label || BYKEY[o.key].n) + " +" + n + " OD (−" + per * n + " Mana)";
    }
  }
});
REG("Empower", {
  spellFx: (t, x) => {
    const v = EMPOWER[tierIx(t)],
      R = [x.inputs.roll || "ATT"].concat(
        hasName(x.caster, "Skilled Support") && x.inputs.roll2 ? [x.inputs.roll2] : []
      );
    return {
      mods: Object.fromEntries(R.map(r => [r, v])),
      unique: 1,
      note: "+" + v + " to " + R.map(r => RNAME[r]).join(" and ")
    };
  }
});
REG("Enfeeble", {
  order: 5,
  // cast on someone: BPD ÷ 1.5 / 2 / 2.5 / 3 / 3.5 (its own toggle covers casting it on themselves; it switches off while the effect is on them)
  spellFx: t => ({
    mods: { "BPD/": [1.5, 2, 2.5, 3, 3.5][tierIx(t)] },
    note: "Base Physical Damage ÷" + [1.5, 2, 2.5, 3, 3.5][tierIx(t)]
  }),
  sync(st, o) {
    if (fxNamed(st, "Enfeeble")) setCond(o, "Affecting self", false);
  }
});
// "Enhanced Items that possess an Elemental can only be Imbued with that Elemental … the AP Cost … is Reduced to 0": the Elementals an
// Enhanced Item possesses
const enhElems = o =>
  ((o && o.mods) || [])
    .filter(m => m && m.n === "Enhanced Armory" && !m.disabled)
    .flatMap(m => [m.trait, m.trait2])
    .map(k => (BYKEY[k] || {}).n)
    .filter(n => IMBUE[n]);
// the items Enhancement can Imprint: a Weapon, Shield, Apparel, Utility, Pacification Equipment or Something
const enhanceable = o => {
  const e = BYKEY[o.key] || {};
  if (o.vanish || o.milkMade) return false; // Enhanced Armory: not for Items made with Armory Creation and White Armoury
  return (
    /^(Weapons|Shields|Ordinary|Supernatural|High Tech|Something)$/.test(e.s || "") ||
    e.g === "Apparel" ||
    e.g === "Pacification Equipment"
  );
};
REG("Enhancement", {
  spellOk: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    if (!enhanceable(o)) return itemName(o) + " can't be Enhanced";
    const m = (o.mods || []).find(x => x && x.n === "Enhanced Armory");
    return m && !triaMore(m) ? "already Enhanced" : "";
  },
  spell: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    if (!enhanceable(o)) return itemName(o) + " can't be Enhanced";
    const m0 = (o.mods || []).find(x => x && x.n === "Enhanced Armory");
    if (m0 && !triaMore(m0)) return "already Enhanced";
    const tr =
      ST.traits.find(
        x =>
          x.on !== false &&
          !x.copied &&
          BYKEY[x.key] &&
          BYKEY[x.key].b !== "BCTrait" &&
          BYKEY[x.key].n === ST.roll.itemOpt
      ) || ST.traits.find(x => x.on !== false && !x.copied && BYKEY[x.key] && BYKEY[x.key].b !== "BCTrait");
    if (!tr) return "no Trait to imprint";
    if (m0) {
      if (m0.trait === tr.key) return itemName(o) + " already has " + BYKEY[tr.key].n;
      m0.trait2 = tr.key;
      m0.tria = 1; // Tria Prima: One Additional Trait, Once per Enhanced Item
      return itemName(o) + " Enhanced with " + BYKEY[tr.key].n + " as well";
    }
    addMod(o, { n: "Enhanced Armory", trait: tr.key });
    return itemName(o) + " Enhanced with " + BYKEY[tr.key].n;
  }
});
REG("Environment Charge", {
  ability: {
    ok: () => (hasName(ST, "Polarity Charge") ? "" : "Needs Polarity Charge"),
    ui: () =>
      sel(
        "",
        ENC.groups.map(g => [g.id, groupLabel(g)]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ) +
      sel(
        "",
        [
          ["+", "Positive"],
          ["-", "Negative"]
        ],
        "+",
        'class="abil-in" data-in="n" style="width:auto"'
      ),
    use: i => {
      const g = ENC.groups.find(x => x.id === i.k);
      if (!g) return false;
      ENC.envCharge = { group: g.id, sign: i.n || "+" };
      const out = (ENC.charges || [])
        .map(c => tabOf(c.t))
        .filter(Boolean)
        .map(envReact)
        .filter(Boolean);
      return groupLabel(g) + " charged " + (i.n || "+") + (out.length ? " · " + out.join(", ") : "");
    }
  }
});
REG("Ethereal", {
  // Feather Weight's ±25 quadrupled (+75 / −75 on top), WC 0, any damage takes the part to 0 HP, free movement
  spellFx: () => ({
    mods: { EVA: 75, ATT: 75, LEW: 75, ESC: -75, STR: -75, "WC*": 0 },
    flags: { anyDmgZero: 1, freeMove: 1 },
    note: "Feather Weight ×4 (Evasion / Attack / Lewd +100, Escape / Struggle −100), WC 0, any damage sets that body part to 0 HP; moves freely while Threatened / Surrounded"
  })
});
REG("Event Horizon", {
  order: 20,
  orders: { "always.actGate": 20.01 },
  // Near an Event Horizon at the start of their turn: Lead Weight costs 1 AP (unless Immovable), Clawed Feet 1 AP more, or they are pulled in
  always: {
    // Nothing can leave: Spells, Thrown Items (a thrown Explosive) and Ranged Attacks made Near the Gravity Well can only Target
    // the one who made them
    actGate(st, key, spell, ts, T) {
      const H = TABS.find(t => fxNamed(t, "Event Horizon") && (t === st || rangeBetween(st, t) === "Near"));
      if (!H) return;
      const ranged =
        spell ||
        ts ||
        st.roll.type === "SR:Explosive Crash" ||
        (key === "ATT" && st.roll.weapon && regFirst("rangeOK", st, "ATT"));
      if (ranged && (T || []).some(t => t !== st))
        return "Event Horizon: nothing can leave: " + tabName(st) + " can only Target themselves Near the Gravity Well";
    },
    turnStart(st, notes) {
      const H = TABS.find(t => t !== st && fxNamed(t, "Event Horizon") && rangeBetween(st, t) === "Near");
      if (!H || fxNamed(st, "Immoveable")) return;
      const n = (hasName(st, "Lead Weight") ? 1 : 0) + (clawedFeet(st) && !clawFeetIn(st) ? 1 : 0);
      if (!n) return;
      if ((st.cur.ap | 0) >= n) {
        st.cur.ap -= n;
        notes.push("Event Horizon: −" + n + " AP to resist the pull");
      } else notes.push("Event Horizon: not enough AP to resist, pulled into the Gravity Well");
    }
  },
  ability: {
    cost: { AP: 1 },
    toggle: () => !!fxNamed(ST, "Event Horizon"),
    use: () => {
      const o = fxNamed(ST, "Event Horizon");
      if (o) {
        removeEffect(ST, o.id);
        return "Event Horizon off";
      }
      addEffect(ST, {
        name: "Event Horizon",
        src: "Gravity Well",
        flags: { horizon: 1 },
        note: "Spells, thrown items and ranged attacks made Near the Gravity Well can only target the one who made them. Lead Weight / Clawed Feet need extra AP to resist the pull."
      });
      return "Event Horizon: nothing can leave";
    }
  }
});
const exBound = t =>
  holdsAny(t) || Object.values(t.bound || {}).some(Boolean) || Object.values(t.pen || {}).some(v => v > 0);
REG("Exchange", {
  order: 5,
  // "instantaneously Switch the Positions of Two Different Characters": the second is the Caster, or another Character (roll.exWith)
  rollUI(st, o, rtype, ts, R) {
    if (!ts || ts.name !== "Exchange" || !R.vs) return;
    const L = TABS.filter(x => x !== st && TAB_ID(x) !== R.vs && groupOf(x)).map(x => [TAB_ID(x), tabName(x)]),
      I = exgItems(st).map(([g, x]) => [
        "i|" + g + "|" + x.o.id,
        itemName(x.o) + " (Dropped, " + groupLabel({ id: g }) + ")"
      ]);
    if (!L.length && !I.length) return;
    return `<div><label>Switches with</label>${sel("roll.exWith", [["", "you"]].concat(L, I), R.exWith || "")}</div>`;
  },
  spellOk: t =>
    (ST.roll.exWith && ST.roll.exWith !== ST.roll.vs && tabOf(ST.roll.exWith) && exBound(tabOf(ST.roll.exWith))) ||
    holdsAny(t) ||
    Object.values(t.bound || {}).some(Boolean) ||
    Object.values(t.pen || {}).some(v => v > 0)
      ? "can't Exchange a Bound / Penetrated character or one Binding / Penetrating"
      : "",
  spell: t => {
    if (holdsAny(t) || Object.values(t.bound || {}).some(Boolean) || Object.values(t.pen || {}).some(v => v > 0))
      return "can't Exchange a Bound / Penetrated character or one Binding / Penetrating";
    if (/^i\|/.test(ST.roll.exWith || "")) return exgItem(t, ST.roll.exWith);
    const x0 = ST.roll.exWith && ST.roll.exWith !== TAB_ID(t) && tabOf(ST.roll.exWith),
      Z = x0 || ST;
    if (exBound(Z)) return "can't Exchange a Bound / Penetrated character or one Binding / Penetrating";
    const a = (groupOf(Z) || {}).id,
      b = (groupOf(t) || {}).id;
    if (a === b) return "already together";
    placeIn(t, a);
    placeIn(Z, b);
    // switching Positions switches Elevations too: "If a Character is made Airborne without a means to remain Airborne, they will Fall
    // after 1 Turn and become Forcibly Grounded" (a Freefall landing at the start of their next Turn: ruling 2026-12-08)
    const ea = elevOf(Z),
      eb = elevOf(t),
      fall = [];
    if (ea !== eb) {
      const x1 = elevForce(t, ea, "Exchange"),
        x2 = elevForce(Z, eb, "Exchange");
      [x1, x2].forEach(x => x && fall.push(x));
    }
    const red = exgRedirect(t, Z);
    return (
      (Z === ST ? "swapped places with " + tabName(t) : tabName(t) + " and " + tabName(Z) + " swapped places") +
      (fall.length ? " · " + fall.join(" · ") : "") +
      (red.length ? " · " + red.join(" · ") : "")
    );
  },
  prompts: {
    // the attacker was Switched: "Any Character of their choice Near them"; arg "where it is|the roll|who"
    exPick(a) {
      const [from, id, to] = String(a).split("|"),
        f = tabOf(from),
        t = tabOf(to),
        p = f && (f.incoming || []).find(x => x.id === id);
      if (!p || !t) return;
      if (t !== f) exgMove(p, f, t);
      log("Exchange", p.label + " continues at " + tabName(t));
    }
  }
});
// "Only Dropped Items can be Switched with a Character": the Items lying at another Position
const exgItems = st => {
  const g = groupOf(tabOf(st.roll.vs) || st);
  return Object.entries(ENC.piles || {})
    .filter(([id]) => !g || id !== g.id)
    .flatMap(([id, L]) => L.filter(x => !pileHiddenFrom(x, st)).map(x => [id, x]));
};
// Spells and Ranged Physical Actions, which follow the Switch (a Ranged Weapon, Sharpshooter, Vacuum Blast, Think Fast)
const exgRanged = p => p.type === "SPELL" || !!p.textSpell || /^Spell\b/.test(p.label || "") || isRanged(p);
const exgMove = (p, from, to) => {
  from.incoming = from.incoming.filter(x => x !== p);
  if (p.part && !computeFor(to).parts.some(x => x.n === p.part)) p.part = "Main Body";
  p.done = [];
  p.tried = [];
  p.cloth = null;
  (to.incoming = to.incoming || []).push(p);
};
// "All Unresolved Spells and Physical Actions made with a Ranged Weapon … Targeting the Character who was Switched are Redirected to
// whomever they have Switched with and vice versa. Physical Actions that require the Target to be Near will continue unhindered to either
// Any Character of their choice Near them if they are the ones who have been Switched or the Character who Switched with the one they
// were Targeting"
function exgRedirect(t, Z) {
  const out = [];
  // [whose roll it is at, who they Switched with (null: a bystander, for the rolls of the two themselves), the rolls]
  TABS.map(x => [x, x === t ? Z : x === Z ? t : null, (x.incoming || []).slice()]).forEach(([from, to, L]) =>
    L.forEach(p => {
      const A = tabOf(p.fromId);
      if (!exgRanged(p) && !["ATT", "GRA", "LEW", "VIO"].includes(p.type)) return; // a Curse isn't bound to a Position
      if (!to && (exgRanged(p) || !A || (A !== t && A !== Z))) return;
      if (to && (exgRanged(p) || A !== to)) {
        exgMove(p, from, to);
        out.push(p.label + " redirected to " + tabName(to));
        return;
      }
      const N = nearOf(A).filter(x => x !== A);
      if (!N.length) {
        from.incoming = from.incoming.filter(x => x !== p);
        out.push(p.label + ": nobody is Near " + tabName(A) + " now");
        return;
      }
      (A.prompts = A.prompts || []).push({
        id: uid(),
        title: "Exchange",
        text: "You were Switched: your " + p.label + " (" + p.total + ") continues at any Character Near you. Who?",
        btns: N.map(x => ({
          label: tabName(x),
          fn: "exPick",
          arg: TAB_ID(from) + "|" + p.id + "|" + TAB_ID(x),
          cls: "primary"
        }))
      });
      out.push(tabName(A) + " picks who their " + p.label + " hits");
    })
  );
  return out;
}
// t Switched with the Dropped Item of "i|Position|item"; what was coming at t by Spell or Ranged Action meets the Item
function exgItem(t, v) {
  const [, gid, iid] = v.split("|"),
    L = (ENC.piles || {})[gid] || [],
    i = L.findIndex(x => x.o.id === iid),
    g = groupOf(t);
  if (i < 0 || !g) return "the Item isn't there any more";
  const x = L.splice(i, 1)[0],
    old = g.id,
    e0 = elevOf(t);
  placeIn(t, gid);
  const fall = elevForce(t, x.elev || "Grounded", "Exchange");
  if (e0 === "Subsurface") x.elev = e0;
  else delete x.elev;
  delete x.hidden;
  delete x.sky; // Exchange catches an Item falling from the sky
  pileOf(old).push(x);
  const out = [];
  (t.incoming || []).slice().forEach(p => {
    if (!exgRanged(p) && !["ATT", "GRA", "LEW", "VIO"].includes(p.type)) return;
    t.incoming = t.incoming.filter(y => y !== p);
    const od = x.o.od ?? itemProps(BYKEY[x.o.key], x.o).od;
    if (od && (p.dmg | 0) > 0) x.o.od = Math.max(0, od - (p.dmg | 0));
    out.push(p.label + " meets " + itemName(x.o) + (od ? " (OD " + od + " → " + (x.o.od ?? od) + ")" : ""));
    if (od && x.o.od === 0) {
      const P = pileOf(old);
      if (P.includes(x)) P.splice(P.indexOf(x), 1);
      out.push(itemName(x.o) + " is destroyed");
    }
  });
  encNormalize();
  return (
    tabName(t) +
    " and " +
    itemName(x.o) +
    " swapped places" +
    (fall ? " · " + fall : "") +
    (out.length ? " · " + out.join(" · ") : "")
  );
}
// Exonerate: the target chooses a Curse to remove (it must be willing)
REG("Exonerate", {
  // and "Just simply Cast Exonerate to remove the Miasma clinging onto their Body and Soul" (Objectification: reg/toolconv.js)
  spellLand: p =>
    sanitizeLand(p, "exonerate") +
    (tcOf(ST) && tcOf(ST).m === "Objectification" ? " · " + tcClear(ST, "Exonerate") : ""),
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Major",
  prompts: {
    // "It can also Remove Curses, Malice Infused, and Profane from Items": arg "tab|item|what" (what: a Curse key, or the modification)
    exonItem(a) {
      const [tid, iid, ...rest] = String(a).split("|"),
        what = rest.join("|"), // a Curse key holds a "|" itself ("Curse|Name")
        t = tabOf(tid),
        o = t && gearAll(t).find(x => x.id === iid);
      if (!o) return;
      if (what === "Malice Infused" || what === "Profane") {
        const m = (o.mods || []).find(x => x && x.n === what);
        o.mods = (o.mods || []).filter(x => x !== m);
        const R = m && MODS[m.n];
        if (R && typeof R.removed === "function") R.removed(o, m);
        log("Exonerate", what + " removed from " + itemName(o));
      } else {
        const c = (o.curses || []).find(x => x.key === what);
        o.curses = (o.curses || []).filter(x => x !== c);
        if (c) log("Exonerate", BYKEY[c.key].n + " removed from " + itemName(o));
      }
      commit();
    },
    // Purification: "transform a Lewd Curse back into a Chaste Blessing" (its Counterpart; same Strength and place)
    exonPurify(id) {
      const o = ST.bc.find(x => x.id === id),
        n = o && BYKEY[o.key] && BYKEY[o.key].n,
        e = n && E.find(x => x.b === "Blessing" && x.n === blessingOf(n));
      if (!e) return;
      if (badgeOn(ST, "Forever Marked")) return log("Forever Marked (Challenge Badge)", n + " can't be Removed");
      const i = ST.bc.indexOf(o),
        s = o.str | 0;
      ST.bc[i] = { id: uid(), key: e.key, str: s, temp: s, loc: o.loc, tier: 0, c: {}, k: {}, v: e.v ? e.v[1] : 0 };
      log("Exonerate", n + " purified back into " + e.n);
      commit();
    }
  },
  spell: t => {
    if (sanitizeFoe(t)) return sanitizeSend(t, "Exonerate");
    const I = [];
    gearAll(t).forEach(o => {
      (o.curses || []).forEach(c => BYKEY[c.key] && I.push([o, c.key, BYKEY[c.key].n]));
      (o.mods || []).forEach(m => m && (m.n === "Malice Infused" || m.n === "Profane") && I.push([o, m.n, m.n]));
    });
    if (I.length)
      ST.prompts.push({
        id: uid(),
        title: "Exonerate: Items",
        text: "Remove one of these from " + tabName(t) + "'s Items:",
        btns: I.map(([o, w, n]) => ({
          label: n + " from " + itemName(o),
          fn: "exonItem",
          arg: TAB_ID(t) + "|" + o.id + "|" + w
        })).concat([{ label: "None", fn: "none" }])
      });
    const L = t.bc.map((o, j) => [o, j]).filter(([o]) => BYKEY[o.key] && BYKEY[o.key].b === "Curse");
    if (!L.length) return tabName(t) + " has no Curses" + (I.length ? " · choose what to remove from their Items" : "");
    t.prompts.push({
      id: uid(),
      title: "Exonerate",
      text: tabName(ST) + " offers to remove a Curse (only if you are willing).",
      btns: L.map(([o]) => ({ label: "Remove " + BYKEY[o.key].n, fn: "bcRemove", arg: o.id }))
        .concat(
          L.filter(([o]) => blessingOf(BYKEY[o.key].n)).map(([o]) => ({
            label: "Purify " + BYKEY[o.key].n + " into " + blessingOf(BYKEY[o.key].n),
            fn: "exonPurify",
            arg: o.id
          }))
        )
        .concat([{ label: "Refuse", fn: "none" }])
    });
    return tabName(t) + " may choose a Curse to remove" + (I.length ? " · choose what to remove from their Items" : "");
  }
});
// the taunt this roll would go against: {e, by, ap: the AP that ignores it, 0 when it can't be ignored}, else null. Come Get Some:
// Opponents can ignore the taunt by spending 1 AP (then for the rest of that turn)
function tauntNow(st, key, spell, T) {
  const e = fxFlag(st, "taunt"),
    by = e && tabOf(e.flags.taunt);
  if (!by || !(OFFR.includes(key) || spell) || !T.some(t => t !== by && !isAlly(t, st))) return null;
  if (e.flags.ignoreAP && e.flags.ignored === st.cur.turn) return null;
  return { e, by, ap: e.flags.ignoreAP | 0 };
}
REG("Eyes On Me", {
  order: 5,
  // strength: the tier's 20 / 40 / 60 / 80 / 100 plus the caster's Attack or Lewd modifier (the higher)
  spellFx: (t, x) => {
    const cc = x.caster ? computeFor(x.caster) : null,
      m = cc ? Math.max((cc.rolls.ATT || {}).add | 0, (cc.rolls.LEW || {}).add | 0) : 0,
      h = HOLD[tierIx(t)] + m;
    return {
      flags: { taunt: x.caster ? TAB_ID(x.caster) : "", hold: h },
      note:
        "Must target " +
        (x.caster ? tabName(x.caster) : "the caster") +
        " with Offensive Rolls; Resistance " +
        h +
        "+ once per turn breaks free (and ends the Spell)"
    };
  },
  always: {
    // Offensive Rolls and Spells only at the caster
    actGate(st, key, spell, ts, T) {
      const x = tauntNow(st, key, spell, T);
      if (!x) return;
      if (!x.ap || (st.cur.ap | 0) < 1 + x.ap)
        return (
          x.e.name +
          ": " +
          tabName(st) +
          " can only target " +
          tabName(x.by) +
          (x.ap ? " (ignoring it costs " + x.ap + " AP more)" : "")
        );
      if (ROLL_PEEK) return;
      st.cur.ap -= x.ap;
      x.e.flags.ignored = st.cur.turn;
      log(x.e.name, tabName(st) + " ignores the taunt (−" + x.ap + " AP)");
    },
    // a taunt ends when the one who made it is Defeated (user ruling 2026-12-25), its bonus with it: every effect that forces a Target
    sync(st) {
      fxList(st)
        .filter(e => e.flags && e.flags.taunt)
        .forEach(e => {
          const by = tabOf(e.flags.taunt);
          if (!by || by === st || !by.cur.inBattle || !defeatedNow(by)) return;
          fxEnd(st, e, tabName(by) + " is Defeated");
          st.log.unshift({
            title: e.name + " ended",
            body: tabName(by) + " is Defeated",
            turn: st.cur.turn,
            t: Date.now()
          });
        });
    },
    // once per turn, at the start of their turn: Resistance against its strength; breaking free ends the Spell
    turnStart(st, notes) {
      const e = fxList(st).find(x => x.flags && x.flags.taunt && x.flags.hold);
      if (!e) return;
      const tot = rollTotal(st, "RES").total;
      if (tot >= (e.flags.hold | 0)) {
        fxEnd(st, e, "broke free");
        notes.push(e.name + ": Resistance " + tot + " ≥ " + e.flags.hold + ": broke free (the Spell ends)");
      } else notes.push(e.name + ": Resistance " + tot + " < " + e.flags.hold);
    }
  }
});
// ---- Doppelganger: a disguise on its caster (flags.doppel: {as: "" a stranger, "absent" an Opponent who isn't present, or the tab of
// one who is; ok: a condition was met for everyone; far: the Opponents who were Far or Distant; sure: those they Attacked; sus: a Trait
// that gave them away, or an Ally helped; set: a level picked by hand}). The level is per Opponent: dopAware(viewer, disguised)
const dopFx = t => fxFlag(t, "doppel");
const dopFoes = st => TABS.filter(t => t !== st && !isAlly(t, st) && !(t.cur && t.cur.dollOf));
// the conditions met right now for every Opponent (the last one, Far or Distant, is per Opponent)
const dopConds = st => {
  const sm = fxNamed(st, "Smoke Bomb"); // it lasts the Turn it was used on
  return [
    !st.cur.inBattle && "before the battle",
    sm && sm.src === tabName(st) && "Smoke Bomb this Turn",
    demonOf(st) === sealFull("Bael") && "Bael",
    fxFlag(st, "stealth") && "Stealth",
    fxFlag(st, "invisible") && "Invisibility"
  ].filter(Boolean);
};
const DOP_LV = ["Oblivious", "Suspicious", "Certain"];
function dopAware(v, t) {
  const e = v && t && v !== t && dopFx(t);
  if (!e || isAlly(v, t)) return "";
  if (immuneTo(v, "Doppelganger") || cursedSeen(v, t)) return "Certain";
  const D = e.flags.doppel,
    id = TAB_ID(v);
  if (DOP_LV.includes((D.set || {})[id])) return D.set[id];
  if (D.as === id || (D.sure || {})[id] || !(D.ok || (D.far || []).includes(id)))
    return D.ose || oseOn(t) ? "Suspicious" : "Certain"; // Ose: "Opponents will never become Certain" (D.ose: cast while he was Active)
  return D.sus || (D.as && D.as !== "absent" && tabOf(D.as)) ? "Suspicious" : "Oblivious";
}
// an Opponent (v) trying to act against t: "" = as normal, {txt, never: 1} = Oblivious, {txt} = Suspicious and the d2 came up 2
function dopStop(v, t) {
  const a = dopAware(v, t);
  if (a === "Oblivious")
    return { never: 1, txt: tabName(v) + " is Oblivious to " + tabName(t) + "'s disguise: no Actions against them" };
  if (a !== "Suspicious") return "";
  const r = rnd(2);
  if (r === 1) {
    log("Doppelganger", "Suspicious of " + tabName(t) + ": d2 = 1, the Action goes ahead");
    return "";
  }
  return { txt: "Suspicious of " + tabName(t) + ": d2 = 2, they don't Act" };
}
// "Can freely Change Position while Threatened or Surrounded against Oblivious Opponents"
const dopFreeMove = st => {
  if (!dopFx(st)) return false;
  const g = groupOf(st),
    L = (g ? g.members.map(tabOf) : []).filter(t => t && t !== st && !isAlly(t, st));
  return L.length > 0 && L.every(t => dopAware(t, st) === "Oblivious");
};
const dopSus = (st, why) => {
  const e = dopFx(st);
  if (!e || e.flags.doppel.sus) return;
  e.flags.doppel.sus = why;
  return "Doppelganger: Oblivious Opponents become Suspicious (" + why + ")";
};
// a Trait used while mimicking an Opponent who isn't present: the sheet can't know whether they possess it
function dopTrait(st, n) {
  const e = dopFx(st),
    x = E.find(q => q.n === n && ["Physical", "Magic", "BCTrait"].includes(q.b));
  if (!e || !x || n === "Doppelganger" || e.flags.doppel.as !== "absent" || e.flags.doppel.sus) return;
  st.prompts.push({
    id: uid(),
    title: "Doppelganger",
    text:
      "Does the Opponent " +
      tabName(st) +
      " is mimicking possess " +
      n +
      "? If not, Oblivious Opponents become Suspicious.",
    btns: [
      { label: "They have it", fn: "none", cls: "primary" },
      { label: "They don't", fn: "dopNo", arg: n }
    ]
  });
}
const dopHelp = (st, t) =>
  t && t !== st && isAlly(t, st) && dopFx(st) ? dopSus(st, "they helped " + tabName(t)) : undefined;
const dopRollName = st => {
  const k = st.roll.type || "",
    ts = curTraitSpell();
  return k.startsWith("SR:") ? k.slice(3) : ts ? ts.name : "";
};
const dopAsTxt = as =>
  !as
    ? "a stranger"
    : as === "absent"
      ? "an Opponent who isn't present"
      : tabName(tabOf(as) || { id: { name: "someone gone" } });
REG("Doppelganger", {
  order: 5,
  orders: { "always.block": 5.08, "always.send": 5.08, "always.afterRoll": 5.08, "always.targets": 5.08 },
  selfOnly: 1,
  // who to resemble, and whether a condition is met now
  rollUI(st, o, rtype, ts) {
    if (!ts || ts.name !== "Doppelganger") return;
    const F = dopFoes(st),
      c = dopConds(st),
      far = F.filter(t => rangeBetween(st, t) !== "Near");
    return (
      `<div><label>Disguised as</label>${sel(
        "roll.dopAs",
        [
          ["", "A stranger"],
          ["absent", "An Opponent who isn't present"]
        ].concat(F.map(t => [TAB_ID(t), tabName(t) + " (present)"])),
        st.roll.dopAs || ""
      )}</div><div class="tiny muted">` +
      (c.length
        ? "Fools every Opponent: " + esc(c.join(", "))
        : far.length
          ? "Fools only those Far or Distant now: " + esc(far.map(tabName).join(", "))
          : "No condition met: every Opponent will be Certain") +
      "</div>"
    );
  },
  spellFx: (tier, x) => {
    if (!x || !x.apply) return { note: "A disguise that fools all five senses" };
    const st = x.caster,
      c = dopConds(st),
      as = st.roll.dopAs === "absent" || tabOf(st.roll.dopAs) ? st.roll.dopAs : "",
      far = dopFoes(st)
        .filter(t => rangeBetween(st, t) !== "Near")
        .map(TAB_ID);
    return {
      unique: 1,
      flags: { doppel: { as, ok: c.length ? 1 : 0, far, sure: {}, set: {}, sus: "", ose: oseOn(st) ? 1 : 0 } },
      note:
        "Disguised as " +
        dopAsTxt(as) +
        (c.length
          ? " (" + c.join(", ") + ")"
          : far.length
            ? " (fools those who were Far or Distant)"
            : " (no condition met)") +
        ": Oblivious Opponents can't act against them, Suspicious ones roll a d2 first"
    };
  },
  // each Opponent's level, and a level set by hand
  entryUI(st) {
    const e = dopFx(st);
    if (!e) return "";
    const j = st.temps.indexOf(e),
      set = e.flags.doppel.set || {};
    return (
      `<div class="flex tiny" style="gap:6px;flex-wrap:wrap"><span>Disguised as ${esc(dopAsTxt(e.flags.doppel.as))}.</span>` +
      dopFoes(st)
        .map(t => {
          const id = TAB_ID(t);
          return `<label class="inline">${esc(tabName(t))}: <b>${dopAware(t, st)}</b> ${sel(
            `temps.${j}.flags.doppel.set.${id}`,
            [["", "by the rules"]].concat(DOP_LV.map(x => [x, x])),
            set[id] || "",
            'style="width:auto"'
          )}</label>`;
        })
        .join("") +
      "</div>"
    );
  },
  prompts: {
    dopNo(n) {
      const t = dopSus(ST, "they used " + n);
      if (t) log("Doppelganger", t);
    },
    // the d2 came up 2: act against the Ally being mimicked, or not at all
    dopTurn(id) {
      if (!tabOf(id)) return;
      ST.roll.vs = id;
      doCombatRoll();
    },
    dopWait() {
      if (auto("actAP") && ST.cur.inBattle && ST.cur.ap > 0) ST.cur.ap--;
      log("Doppelganger", tabName(ST) + " doesn't Act (the AP is spent)");
    }
  },
  spellCast(st, o, n) {
    if (n === "Doppelganger") return;
    dopTrait(st, n);
    const t = st.roll.vs && tabOf(st.roll.vs);
    const h = dopHelp(st, t);
    if (h) log("Doppelganger", h);
  },
  abilityUsed(st, o, e, res, i) {
    dopTrait(st, e.n);
    return dopHelp(st, i && i.t && tabOf(i.t));
  },
  always: {
    // "An Oblivious Opponent cannot make any Actions against them. A Suspicious Opponent … Roll a 2 Sided Dice first"
    block(st) {
      if (!ROLL_PEEK) delete st.roll._dopOut;
      if (!TABS.some(t => t !== st && dopFx(t)) || (rollAnyway() && !ROLL_PEEK)) return;
      const k = st.roll.type || "",
        ts = curTraitSpell();
      if (!OFFR.includes(k) && !k.startsWith("SPELL") && !k.startsWith("SR:") && !ts) return;
      if (ts && (REGS[ts.name] || {}).selfOnly) return;
      const all = rollTargets(),
        T = all.filter(t => dopAware(st, t));
      if (!T.length) return;
      const many = all.length > 1 || ["group", "omni", "near", "whirl"].includes(rollMode());
      if (ROLL_PEEK) {
        const N = T.filter(t => dopAware(st, t) === "Oblivious");
        if (N.length === all.length) return ["Doppelganger", dopStop(st, N[0]).txt];
        T.filter(t => !N.includes(t)).forEach(t =>
          peekMay("Doppelganger: Suspicious of " + tabName(t) + ", a d2 decides whether they Act")
        );
        return;
      }
      if (many) {
        const out = T.map(t => [t, dopStop(st, t)]).filter(x => x[1]);
        if (!out.length) return;
        out.forEach(x => log("Doppelganger", x[1].txt));
        if (out.length === all.length) return ["Doppelganger", "nobody left to act against"];
        st.roll._dopOut = out.map(x => TAB_ID(x[0]));
        return;
      }
      const s = dopStop(st, T[0]);
      if (!s) return;
      if (s.never) return ["Doppelganger", s.txt];
      const m = tabOf(dopFx(T[0]).flags.doppel.as);
      if (m && m !== st)
        st.prompts.push({
          id: uid(),
          title: "Doppelganger",
          text: s.txt + ". Instead take Action against " + tabName(m) + ", the Ally they mimic?",
          btns: [
            { label: "Act against " + tabName(m), fn: "dopTurn", arg: TAB_ID(m), cls: "primary" },
            { label: "Don't Act", fn: "dopWait" }
          ]
        });
      else if (auto("actAP") && st.cur.inBattle && st.cur.ap > 0) st.cur.ap--;
      return ["Doppelganger", s.txt];
    },
    targets(st, L) {
      const x = st.roll && st.roll._dopOut;
      return x && x.length ? L.filter(t => !x.includes(TAB_ID(t))) : undefined;
    },
    rollAborted(st) {
      delete st.roll._dopOut;
    },
    // "Attacked the Opponent": Certain from then on
    send(st, P, t) {
      const e = t && t !== st && !isAlly(t, st) && dopFx(st);
      if (e) (e.flags.doppel.sure = e.flags.doppel.sure || {})[TAB_ID(t)] = 1;
    },
    afterRoll(st) {
      delete st.roll._dopOut;
      if (dopFx(st) && dopRollName(st)) dopTrait(st, dopRollName(st));
    }
  }
});
