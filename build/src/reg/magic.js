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
      const s = shadowOf(ST);
      s.id.genitals = "Both";
      addEffect(s, {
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
  }
});
REG("Anima", {
  magicPierce: true,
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
REG("Animate Object", {
  spell: (t, tier) => {
    const L = ST.items.filter(o => (o.mods || []).some(m => m && m.n === "Tsukumogami"));
    if (!L.length) return "needs a Tsukumogami item";
    const o = L.find(x => x.id === ST.roll.srItem) || L[0];
    const d = [10, 25, 50, 75, 100][tierN(tier)];
    const m = newState();
    m.id.name = "Animated " + itemName(o);
    m.cur.ap = 1;
    m.cur.animated = o.id;
    m.hpMax = { "Main Body": Math.max(1, o.od | 0 || 10) };
    m.hp = { "Main Body": Math.max(1, o.od | 0 || 10) };
    spawnTab(m, ST, sideOf(ST));
    addEffect(m, {
      name: "Animated Object",
      src: tabName(ST),
      dice: { ATT: d, GRA: d, LEW: d, VIO: d, EVA: d, ESC: d, STR: d },
      flags: { noRes: 1 },
      note: "1 AP; immune to Resistance / Struggle / Sensitivity effects; d" + d
    });
    return itemName(o) + " comes to life (d" + d + ")";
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
  ].concat(["Sinful", "Lewd", "Fallen"].includes(C.stage) ? [["P", "Pacification Equipment"]] : []);
const armPEs = () => E.filter(e => e.b === "Item" && e.g === "Pacification Equipment").map(e => [e.key, e.n]);
REG("Armory Creation", {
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
      x = hasName(ST, "Prodigious Spellslinger") ? 2 : 1,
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
        Object.assign(ex, { od, tierSet: ["Materialized", {}, {}, [], [], { w: 0, od, dn }] })
      );
      return tabName(t) + " receives a materialized Shield (OD " + od + ", DN d" + dn + ")";
    }
    if (k === "A") {
      const d = 4 * 2 ** i * x;
      giveItem(
        t,
        "Special Ammo",
        "Materialized Ammo (+" + d + " EPD)",
        Object.assign(ex, { qty: 6, od: 1, tierSet: ["Materialized", { EPD: d }, {}, [], [], { w: 0 }] })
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
  spellFx: () => ({
    flags: { autoRevive: 1 },
    sustained: false,
    note: "Revived at their next turn if Defeated (once per battle)"
  })
});
REG("Baleful Transformation", {
  special: {
    spell: 1,
    roll: "CUR",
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
        { mods: { "HP*": 2 }, t: "HP of every body part doubled" },
        { mods: { "PD/": 999, "SD/": 999 }, t: "Spells and Physical Attacks deal 1 damage" },
        { mods: { "PD*": 2, "SD*": 2 }, t: "Spell and Physical damage doubled" }
      ][s - 1];
      if (FX.hp1) {
        const c = computeFor(ST);
        c.parts.forEach(x => (ST.hp[x.n] = 1));
      }
      addEffect(ST, {
        name: "Baleful Transformation",
        src: p.from,
        unique: 1,
        flags: Object.assign(
          { resistStr: p.total },
          FX.silence ? { silenced: 1 } : {},
          FX.traitsOff ? { traitsOff: 1 } : {}
        ),
        mods: FX.mods || {},
        dis: FX.dis || [],
        note:
          "Body Characteristics replaced by the caster. Mind: " +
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
  spellFx: () => ({
    dis: ["EVA"],
    flags: { noMove: 1, noTarget: 1, blackBox: 1 },
    note: "Sensory deprivation: can't move, target or Evade. Resistance 70 at the start of each turn breaks free (+10 per failure)"
  }),
  // at the start of their turn: Resistance 70 to regain their senses, +10 per earlier failure
  always: {
    turnStart(st, notes) {
      fxList(st)
        .filter(x => x.flags && x.flags.blackBox)
        .forEach(x => {
          const tot = rollTotal(st, "RES").total + 10 * (x.fails | 0);
          if (tot >= 70) {
            removeEffect(st, x.id);
            notes.push(x.name + ": senses regained (Resistance " + tot + ")");
          } else {
            x.fails = (x.fails | 0) + 1;
            notes.push(x.name + ": Resistance " + tot + " < 70");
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
REG("Border Crossing", {
  ability: {
    once: "turn",
    ok: () => (hasName(ST, "Portal Creation") ? "" : "Needs Portal Creation"),
    ui: () =>
      sel(
        "",
        ENC.groups
          .filter(g => g !== groupOf(ST))
          .map(g => [g.id, groupLabel(g)])
          .concat([["new", "A new position"]]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      const r = rnd(100) + rnd(100);
      if (auto("spellMana")) {
        if (manaHave(ST) < r) {
          note("The portals need " + r + " Mana.");
          return false;
        }
        manaSpend(ST, r);
      }
      BC_VOLUNTARY++;
      try {
        placeIn(ST, i.k || "new");
      } finally {
        BC_VOLUNTARY--;
      }
      return "Stepped through the portals (−" + r + " Mana, 0 AP)";
    }
  }
});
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
REG("Chronic Wound", {
  spellFx: () => ({ flags: { noHeal: 1 }, note: "Can't recover HP or remove the listed effects" })
});
// Cleanse / Purify / Exonerate used on an Undead, Demonic or Fallen Magical Girl opponent (after the Attack Roll beats their Resistance / Struggle)
function sanitizeHit(t, how) {
  if (isAlly(t, ST) || !unholy(t)) return "";
  const c = computeFor(t),
    part = c.parts.some(x => x.n === ST.roll.vsPart) ? ST.roll.vsPart : "Main Body",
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
  return x + " (the Attack Roll is contested by Resistance or Struggle)";
}
REG("Cleanse", {
  boostRules: { freeCleanse: 1 },
  spell: t => {
    const h = sanitizeHit(t, "cleanse");
    if (h) return tabName(t) + h;
    const st = t.status.shift();
    const n = t.temps.length;
    t.temps = t.temps.filter(x => !NEG_TEMP(x));
    return (
      tabName(t) + ": " + (st ? st.name + " removed, " : "") + (n - t.temps.length) + " temporary penalties removed"
    );
  }
});
REG("Clot", {
  spellFx: () => ({
    flags: { clot: 1 },
    note: "Body parts other than the Main Body can't drop below 1 HP; prevents Bleed"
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
  spellFx: () => ({
    sustained: false,
    note:
      "Prevents the next " +
      (boosted(ST, "Contraceptive Magic") ? "two Impregnations" : "Impregnation") +
      " (given or received); remove the effect once used"
  })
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
      const L = copyTraitOptions("Magic");
      return L.length
        ? sel("", L, "", 'class="abil-in" data-in="k" style="width:auto"')
        : '<span class="tiny muted">no Magic Traits seen</span>';
    },
    use: i => (i.k ? copyTrait(i.k, "Copycat") : false)
  }
});
REG("Creampuff", {
  special: {
    spell: 1,
    roll: "ATT",
    ui: () =>
      `<div><label>MJ to spend</label>${num("roll.mjSpend", ST.roll.mjSpend || 0, "s", 'min="0" max="' + trkGet(ST, "mj") + '"')}</div>`,
    ok: () =>
      (+ST.roll.mjSpend || 0) > 0 && +ST.roll.mjSpend <= trkGet(ST, "mj")
        ? ""
        : "Set the MJ to spend (have " + trkGet(ST, "mj") + ")",
    dmg: () => +ST.roll.mjSpend || 0,
    note: "MJ spent",
    info: () => ({ mj: +ST.roll.mjSpend || 0 }),
    after: () => {
      if (!boosted(ST, "Creampuff")) trkAdd(ST, "mj", -(+ST.roll.mjSpend || 0));
    },
    land: p => {
      const A = tabOf(p.fromId);
      if (A && boosted(A, "Creampuff")) trkAdd(A, "mj", -(p.mj | 0));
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
    const k = n - t.temps.length;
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
  spell: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    o.mods = (o.mods || []).filter(x => !(x && x.spell));
    (o.mods || []).forEach(x => {
      if (
        x &&
        ["Gemstone Accessory", "Enhanced Armory", "Magick Foci", "Enchanted Jewelry", "Enchanted Piercing"].includes(
          x.n
        )
      )
        x.disabled = 1;
    });
    delete o.shift;
    if (o.styleWas) {
      o.style = o.styleWas;
      delete o.styleWas;
    }
    return itemName(o) + " disenchanted for the battle";
  }
});
REG("Disorientation", {
  order: 20,
  orders: { "always.damaged": 20.09 },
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
          note: "Every Attack / Evasion / Escape / Struggle / Resistance / Barrier needs two successes in a row; failing both deals 5 True Damage to one of their own body parts"
        });
        r.txt += "Disoriented · ";
      }
      return r;
    }
  }
});
REG("Divine Healer", {
  rules: { fullRevive: 1 },
  boostRules: { vitaTierDown: 1 }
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
  landed(A, o, T, p) {
    if (p.freeRoll || !hitIsSpell(p)) return;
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
  // gathers Milk (Base Mechanics: Thermos, S.P.L.U.R and Dribble gather it)
  rules: { milkGather: 1 },
  // taken again: self-cast for 0 AP
  apCost(st, o, w, spell, ts) {
    if (ts && ts.name === "Dribble" && boosted(st, "Dribble") && (!st.roll.vs || st.roll.vs === TAB_ID(st))) return 0;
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
REG("Earthquake", {
  spell: (t, tier) => {
    const s = { Minor: 20, Moderate: 40, Major: 60, Monumental: 80, Magnificent: 100 }[tier] || 20;
    const L = TABS.filter(x => x !== ST && !fxFlag(x, "airborne"));
    const down = L.filter(x => !rollCheck(x, "STR", s, "Earthquake"));
    down.forEach(x => {
      if (!x.status.some(q => q.name === "Knock Down"))
        x.status.push({ name: "Knock Down", turns: STATUS["Knock Down"].turns });
    });
    return (
      "Struggle " +
      s +
      "+: " +
      (down.length ? down.map(tabName).join(", ") + " Knocked Down" : "everyone kept their footing")
    );
  }
});
REG("Ego Swap", {
  spell: t => {
    const a = ST.id.player,
      b = t.id.player;
    ST.id.player = b;
    t.id.player = a;
    [ST, t].forEach(x =>
      addEffect(x, {
        name: "Ego Swap",
        src: tabName(ST),
        unique: 1,
        note: "Souls swapped: players use each other's sheets (Animakinesis stays with the original Soul)"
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
REG("Elemental Resistance", {
  order: 30,
  elemTaken(st, o, el) {
    if (elemPicked(st, "Elemental Resistance", el))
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
  spell: (t, tier) => sizeShift(t, tier, 1)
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
      const n = Math.min(+i.n || 0, mx - cur, fl(manaHave(ST) / 2));
      if (n <= 0) return false;
      manaSpend(ST, 2 * n);
      o.od = cur + n;
      return (o.label || BYKEY[o.key].n) + " +" + n + " OD (−" + 2 * n + " Mana)";
    }
  }
});
REG("Empathy Protection", {
  spell: bondSpell("Empathy Protection")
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
REG("Enhancement", {
  spell: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    if ((o.mods || []).some(x => x && x.n === "Enhanced Armory")) return "already Enhanced";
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
  // Near an Event Horizon at the start of their turn: Lead Weight costs 1 AP (unless Immovable), Clawed Feet 1 AP more, or they are pulled in
  always: {
    turnStart(st, notes) {
      const H = TABS.find(t => t !== st && fxNamed(t, "Event Horizon") && rangeBetween(st, t) === "Near");
      if (!H || fxNamed(st, "Immoveable")) return;
      const n = (hasName(st, "Lead Weight") ? 1 : 0) + (clawedFeet(st) ? 1 : 0);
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
REG("Exchange", {
  spell: t => {
    if (holdsAny(t) || Object.values(t.bound || {}).some(Boolean)) return "can't Exchange a Bound / holding character";
    const a = (groupOf(ST) || {}).id,
      b = (groupOf(t) || {}).id;
    if (a === b) return "already together";
    placeIn(t, a);
    placeIn(ST, b);
    return "swapped places with " + tabName(t);
  }
});
// Exonerate: the target chooses a Curse to remove (it must be willing)
REG("Exonerate", {
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Major",
  spell: t => {
    const h = sanitizeHit(t, "exonerate");
    if (h) return tabName(t) + h;
    const L = t.bc.map((o, j) => [o, j]).filter(([o]) => BYKEY[o.key] && BYKEY[o.key].b === "Curse");
    if (!L.length) return tabName(t) + " has no Curses";
    t.prompts.push({
      id: uid(),
      title: "Exonerate",
      text: tabName(ST) + " offers to remove a Curse (only if you are willing).",
      btns: L.map(([o]) => ({ label: "Remove " + BYKEY[o.key].n, fn: "bcRemove", arg: o.id })).concat([
        { label: "Refuse", fn: "none" }
      ])
    });
    return tabName(t) + " may choose a Curse to remove";
  }
});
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
      const e = fxFlag(st, "taunt");
      if (!e || !(OFFR.includes(key) || spell)) return;
      const by = tabOf(e.flags.taunt);
      if (by && T.some(t => t !== by && !isAlly(t, st)))
        return e.name + ": " + tabName(st) + " can only target " + tabName(by);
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
REG("Fabricated Threat", {
  special: {
    spell: 1,
    roll: "ATT",
    noDmg: 1,
    gate: (raw, dice, tier) => {
      const pct = { Minor: 20, Moderate: 40, Major: 60, Monumental: 80, Magnificent: 100 }[tier] || 20;
      return raw > dice - Math.ceil((dice * pct) / 100)
        ? ""
        : "Not convincing (needs the top " + pct + "% of the dice): the opponents see through the illusion";
    },
    land: () => "An illusion: no damage, but it looked real (they had to use every defence)"
  }
});
REG("False Doll", {
  // 1 / 3 / 5 / 7 / 9 Dolls until the Original is found; moves freely while Threatened / Surrounded
  spell: (t, tier) => {
    const n = tierIx(tier) * 2 + 1;
    addEffect(t, {
      name: "False Doll",
      src: "False Doll",
      unique: 1,
      dolls: n,
      flags: { freeMove: 1, decoy: "lose" },
      note:
        n +
        " decoy(s): a single-target roll at them rolls d(Dolls + 1) first and only hits on a 1 (an AOE: 1 + extra targets, by hand); a miss removes a Doll"
    });
    return n + " decoys";
  },
  // single-target rolls at someone with decoys (flags.decoy: "lose" = a miss removes one, "keep" = it doesn't): the decoy roll
  always: {
    block(st) {
      const k = st.roll.type || "";
      if (!OFFR.includes(k) && !k.startsWith("SPELL") && !k.startsWith("SR:")) return;
      const T = rollTargets();
      if (T.length !== 1 || T[0] === st) return;
      const t = T[0],
        e = fxList(t).find(x => x.flags && x.flags.decoy && (x.dolls | 0) > 0);
      if (!e || immuneTo(st, e.name)) return;
      const n = e.dolls | 0,
        r = rnd(n + 1);
      if (r === 1) {
        fxEnd(t, e, "the Original was found");
        log(e.name, "d" + (n + 1) + " = 1: " + tabName(st) + " found the Original; every copy disappears");
        return;
      }
      if (auto("actAP") && st.cur.ap > 0) st.cur.ap--;
      if (e.flags.decoy !== "lose") return [e.name, "d" + (n + 1) + " = " + r + ": a copy was targeted"];
      e.dolls = n - 1;
      e.note = e.dolls + " decoy(s) left";
      if (e.dolls <= 0) fxEnd(t, e, "every Doll is gone");
      return [
        e.name,
        "d" + (n + 1) + " = " + r + ": a decoy was hit and disappears (" + Math.max(0, e.dolls) + " left)"
      ];
    }
  }
});
REG("False Shapeshifter", {
  ability: {
    ok: () =>
      Object.values(ST.cur.fsLeft || {}).some(v => v > 0)
        ? ""
        : "Cast False Shapeshifter first (each cast gives changes by tier)",
    ui: () => {
      const L = Object.entries(ST.cur.fsLeft || {})
        .filter(([, v]) => v > 0)
        .map(([id, v]) => [id, tabName(tabOf(id) || ST) + " (" + v + " left)"]);
      const t = tabOf((L[0] || [])[0]) || ST;
      return (
        sel("", L, "", 'class="abil-in" data-in="t" style="width:auto"') +
        sel("", shapeOptions(t), "", 'class="abil-in" data-in="k" style="width:auto"')
      );
    },
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      const r = shapeApply(t, i.k);
      if (!r) return false;
      ST.cur.fsLeft[i.t]--;
      return tabName(t) + ": " + r + " (until the battle ends)";
    }
  },
  spell: (t, tier) => {
    const n = [1, 3, 5, 7, 9][tierN(tier)];
    (ST.cur.fsLeft = ST.cur.fsLeft || {})[TAB_ID(t)] = n;
    return tabName(t) + " can be changed " + n + " times (use the False Shapeshifter ability)";
  }
});
REG("Fashionista", {
  itemOpts: ["Slutty", "Cute", "Elegant", "Casual", "Sporty", "Gothic", "Fortified"],
  spell: () => {
    const { o } = pickItem();
    if (!o || !o.parts) return "choose a piece of clothing";
    o.styleWas = o.styleWas ?? (o.style || "");
    o.style = ST.roll.itemOpt || "Slutty";
    return o.name + " restyled: " + o.style;
  }
});
REG("Fate Defiance", {
  spellFx: () => ({
    flags: { noDefeat: 1 },
    note: "Actions that would Defeat them are prevented (Main Body stays at 1 HP)"
  })
});
REG("Fatigue", {
  order: 5,
  orders: { "always.actGate": 5.04 },
  // opponents in its reach casting: Resistance 50, or the Spell costs double Mana
  always: {
    actGate(st, key, spell, ts) {
      if (
        (spell || ts) &&
        TABS.some(t => t !== st && !isAlly(t, st) && hasName(t, "Fatigue") && reachOf(t, "Fatigue").includes(st)) &&
        !resCheck(st, 50, "Fatigue")
      ) {
        specialChance(st, "Stunted", "Fatigue");
        return "fatigue";
      }
    }
  }
});
REG("Fertilization Mark", {
  spellFx: () => ({
    sustained: false,
    note: "The next Impregnation (given or received) is guaranteed; remove the effect once used"
  })
});
REG("Fetish Fuel", {
  prompts: {
    fetishSet(a) {
      const t = tabOf(a.t);
      if (!t) return;
      t.temps = t.temps.filter(e => e.name !== "Fetish Fuel");
      addEffect(t, {
        name: "Fetish Fuel",
        src: tabName(ST),
        flags: { fetish: a.n },
        note: "Using " + a.n + " (or having it used on them) forces a Non-Erotic Sensitivity Roll until the battle ends"
      });
      log("Fetish Fuel", tabName(t) + " fixates on " + a.n);
    }
  },
  spell: t => {
    const L = t.traits.filter(o => o.on !== false && BYKEY[o.key] && /Active/.test(BYKEY[o.key].meta || ""));
    if (!L.length) return tabName(t) + " has no active Traits to fixate on";
    ST.prompts.push({
      id: uid(),
      title: "Fetish Fuel",
      text: "Choose the Fetish for " + tabName(t) + ".",
      btns: L.slice(0, 10).map(o => ({
        label: BYKEY[o.key].n,
        fn: "fetishSet",
        arg: { t: TAB_ID(t), n: BYKEY[o.key].n }
      }))
    });
    return "choose the Fetish";
  }
});
REG("Final Rites", {
  ability: {
    once: "battle",
    ok: () => (C.hpOf("Main Body") <= 0 ? "" : "Only upon Defeat"),
    use: () => {
      const F = ST.cur.free || (ST.cur.free = {});
      F.SPELL = (F.SPELL | 0) + 1;
      ST.cur.freeMana = 1;
      return "Cast any one Spell now for 0 AP and 0 Mana (Sustained Spells stay until the battle ends)";
    }
  }
});
REG("Fixed", {
  spellFx: () => ({
    flags: { fixed: 1 },
    note: "Rolls other than ATT/LEW/GRA/VIO/CUR/EVA/ESC/STR/RES/Sensitivity always roll the maximum"
  })
});
REG("Flight", {
  order: 5,
  // Airborne, an extra Evasion Roll after a failed one, the trap / Knock Down immunities, free movement; overrides Levitation
  spellFx: (t, x) => {
    if (x.apply && x.target && !x.target.status.some(s => s.name === "Airborne"))
      x.target.status.push({ name: "Airborne", turns: null, src: "Flight" });
    return {
      flags: { airborne: 1, freeMove: 1, liftRetry: 1, fallOnLoss: 1, restraintFree: 1 },
      immune: LIFT_IMMUNE.slice(),
      note: "Airborne; one more Evasion Roll after a failed one; immune to Knock Down and traps; moves freely while Threatened / Surrounded. Restraints don't disable Evasion or movement; forced off while Airborne: 20% Max Total HP fall damage to every part and Knock Down"
    };
  },
  // the Spell gone: the Airborne it gave ends too
  always: {
    turnStart(st, notes) {
      if (!fxNamed(st, "Flight") && st.status.some(s => s.name === "Airborne" && s.src === "Flight")) {
        st.status = st.status.filter(s => !(s.name === "Airborne" && s.src === "Flight"));
        notes.push("Flight ended: Grounded");
      }
    }
  },
  reaction: {
    has: () => !!fxFlag(ST, "liftRetry"),
    when: p => (p.done || []).includes("EVA") && !p.liftRetry,
    label: "Another Evasion (Levitation / Flight)",
    run: p => {
      p.liftRetry = 1;
      p.done = p.done.filter(k => k !== "EVA");
      (ST.incoming = ST.incoming || []).includes(p) || ST.incoming.push(p);
      return { txt: "Evasion can be rolled again" };
    }
  }
});
REG("Fling", {
  spell: t => {
    const second = TABS.find(x => x !== t && x !== ST && !isAlly(x, ST));
    const dmg = PK_BASE("Major") + (C.stats.SD | 0);
    const sep = hasName(ST, "Separate") ? (releaseAll(t) ? " · Separate: everyone it held is freed" : "") : "";
    if (!second) {
      placeIn(t, "new");
      const tC = computeFor(t);
      t.hp["Main Body"] = Math.max(0, tC.hpOf("Main Body") - 5);
      return tabName(t) + " flung (5 True Damage, no second opponent)" + sep;
    }
    const r = rollTotal(ST, "ATT").total,
      ev = rollTotal(second, "EVA").total;
    placeIn(t, (groupOf(second) || {}).id);
    if (r >= ev) {
      [t, second].forEach(x => {
        const xC = computeFor(x);
        x.hp["Main Body"] = Math.max(0, xC.hpOf("Main Body") - dmg);
      });
      return (
        tabName(t) +
        " smashed into " +
        tabName(second) +
        " (Attack " +
        r +
        " vs " +
        ev +
        "): " +
        dmg +
        " Spell Damage to both" +
        sep
      );
    }
    const tC = computeFor(t);
    t.hp["Main Body"] = Math.max(0, tC.hpOf("Main Body") - 5);
    return tabName(t) + " flung, " + tabName(second) + " dodged (" + r + " vs " + ev + "): 5 True Damage" + sep;
  }
});
REG("Forced Bond", {
  spell: bondSpell("Forced Bond")
});
REG("Forge", {
  spell: () => {
    const { t, o } = pickItem();
    const k = ST.roll.itemOpt && BYKEY[ST.roll.itemOpt] ? ST.roll.itemOpt : null;
    if (!k) return "choose what to Forge";
    if (o) {
      const i = t.items.indexOf(o);
      if (i >= 0) t.items.splice(i, 1);
    }
    ST.items.push({
      id: uid(),
      key: k,
      tier: 0,
      tier2: 0,
      v: 0,
      k: {},
      c: {},
      on: true,
      eq: true,
      qty: 1,
      mods: [],
      label: "Forged " + BYKEY[k].n
    });
    return "Forged " + BYKEY[k].n + (o ? " (from " + itemName(o) + ")" : "");
  }
});
REG("Fulgur: Corrupted", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  imbue: {
    rolls: ["LEW"],
    corrupt: 1,
    send: { bareSkin: 1, noNegSens: 1 },
    status: { n: "Ahegao", at: "Head" },
    land: p => {
      const v = p.dmgPot | 0,
        z = p.zone;
      // Breast: Milk Spray · Nipples: Extra Tingly (÷2) · Ass / Pussy: Twitching (÷4) · Clit / Cock: Forced To Cum; penalties last 1 turn
      if (z === "B") {
        const m = Math.min(v, ST.cur.mm);
        ST.cur.mm -= m;
        const kept = milkKeep(ST, v, TAB_ID(ST));
        const A = tabOf(p.fromId),
          mc = A ? milkContact(A, ST, false) : "";
        return (
          "Fulgur Milk Spray: −" + m + " Mana, " + v + " MJ of Milk released" + (kept ? " (" + kept + ")" : "") + mc
        );
      }
      // Static Charge: the modifiers doubled against a Charged opponent
      if (z === "N" || z === "A" || z === "P") {
        const A2 = tabOf(p.fromId),
          add = fl(v / (z === "N" ? 2 : 4)) * (A2 && regRule(A2, "staticCharge") && charged(ST) ? 2 : 1);
        if (!add) return "Fulgur: no negative Sensitivity modifiers";
        addEffect(ST, {
          name: "Fulgur: " + (z === "N" ? "Extra Tingly" : "Twitching"),
          src: p.from,
          mods: { [SENKEY[z]]: add },
          turns: 1,
          note: "+" + add + " " + ZONENAME[z] + " Sensitivity (stacks)"
        });
        return (
          "Fulgur " +
          (z === "N" ? "Extra Tingly" : "Twitching") +
          ": +" +
          add +
          " " +
          ZONENAME[z] +
          " Sensitivity for 1 turn"
        );
      }
      if (z === "CT" || z === "CK") {
        const m = Math.min(v, ST.cur.mm),
          q = Math.min(v, ST.cur.pp);
        ST.cur.mm -= m;
        ST.cur.pp -= q;
        return "Fulgur Forced To Cum: −" + m + " Mana, −" + q + " PP";
      }
      return "Fulgur: no negative Sensitivity modifiers";
    }
  }
});
REG("Fulgur: Pure", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  // Damage Negation ignored (encounter.js): the listed Traits, Shields / Block, Cybernetics halving, Brace Yourself; a hit on clothing also hits HP
  imbue: {
    rolls: ["ATT"],
    send: { ignoreDN: 1 },
    status: { n: "Paralyzed", at: "Head", wet: 1 },
    land: () => "Fulgur: ignores Damage Negation"
  }
});
REG("Gemstone Encrustment", {
  order: 10,
  // a successful rest gives the sacrificed Max MM back
  rest(st) {
    const L = fxList(st).filter(e => e.name === "Gemstone Encrustment");
    if (!L.length) return;
    L.forEach(e => removeEffect(st, e.id));
    return "Gemstone Encrustment: sacrificed Max MM restored";
  },
  ability: {
    cost: { AP: 2 },
    ui: () => {
      const L = ST.items.concat(ST.clothes).filter(o => o.parts || BYKEY[o.key]);
      return (
        sel(
          "",
          L.map(o => [o.id, itemName(o)]),
          "",
          'class="abil-in" data-in="k" style="width:auto"'
        ) + numIn("Max MM to sacrifice", 100)
      );
    },
    use: i => {
      const o = ST.items.concat(ST.clothes).find(x => x.id === i.k);
      const n = Math.max(0, +i.n || 0);
      if (!o || !n) return false;
      const g =
        GEMS.slice()
          .reverse()
          .find(x => x[2] <= n) || GEMS[0];
      addMod(o, { n: "Gemstone Accessory", gem: g[0] });
      addEffect(ST, {
        name: "Gemstone Encrustment",
        src: "Gemstone Encrustment",
        mods: { MM: -n },
        note: "Max MM sacrificed until a successful Rest"
      });
      return itemName(o) + " gets an empty " + g[0] + " Gemstone (−" + n + " Max MM until you Rest)";
    }
  }
});
REG("Glacialis: Corrupted", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  imbue: {
    rolls: ["LEW"],
    corrupt: 1,
    status: { n: "Chilled", at: "any" },
    land: p => {
      const k = SENKEY[p.zone] || "SEN",
        v = fl((p.dmgPot | 0) / 4);
      if (!v) return "Glacialis: no Sensitivity modifier (damage potential " + (p.dmgPot | 0) + ")";
      addEffect(ST, {
        name: "Glacialis chill",
        src: p.from,
        unique: 1,
        mods: { [k]: v },
        turns: 1,
        note: "+" + v + " Sensitivity on the targeted part (doesn't stack)"
      });
      return "Glacialis: +" + v + " " + (ZONENAME[p.zone] || "") + " Sensitivity for 1 turn";
    }
  }
});
REG("Glacialis: Pure", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  imbue: {
    rolls: ["ATT", "GRA"],
    status: { n: "Frigid", at: "any" },
    land: p => {
      if (p.type === "GRA") {
        const b = (ST.boundBy || {})[p.part];
        const hp = p.dmgPot | 0;
        if (b) b.ice = { hp };
        return (
          "Glacialis: " +
          p.part +
          " encased in Ice (strength " +
          ((ST.boundStr || {})[p.part] | 0) +
          ", Ice HP " +
          hp +
          "; they keep Evasion; Escape vs the Ice or destroy it with an Attack)"
        );
      }
      addEffect(ST, { name: "Glacialis −5", src: p.from, mods: { [p.iceRoll || "EVA"]: -5 }, turns: 1 });
      return "Glacialis: −5 " + RNAME[p.iceRoll || "EVA"] + " for 1 turn";
    }
  }
});
// Gravity Shift: the caster picks Lead, Feather, or removing the target's own Lead / Feather Weight for the battle (roll.gsMode)
const GS_W = ["Lead Weight", "Feather Weight"];
REG("Gravity Shift", {
  order: 20,
  rollUI(st, o, rtype, ts) {
    if (!ts || ts.name !== "Gravity Shift") return "";
    return `<div><label>Gravity Shift</label>${sel(
      "roll.gsMode",
      [
        ["", "Lead (or switch)"],
        ["Feather", "Feather"],
        ["Remove", "Remove their Lead / Feather Weight"]
      ],
      st.roll.gsMode || ""
    )}</div>`;
  },
  always: {
    battleEnd(st) {
      st.chars.concat(st.traits).forEach(o => {
        if (o.gsOff) {
          o.on = true;
          delete o.gsOff;
        }
      });
    }
  },
  spell: t => {
    if (ST.roll.gsMode === "Remove") {
      const L = t.chars.concat(t.traits).filter(o => o.on !== false && BYKEY[o.key] && GS_W.includes(BYKEY[o.key].n));
      t.temps = t.temps.filter(e => !e.name.startsWith("Gravity Shift"));
      L.forEach(o => {
        o.on = false;
        o.gsOff = 1;
      });
      return (
        tabName(t) +
        ": " +
        (L.length
          ? L.map(o => BYKEY[o.key].n).join(", ") + " removed for the battle"
          : "no Lead / Feather Weight to remove")
      );
    }
    if (ST.roll.gsMode === "Feather") {
      t.temps = t.temps.filter(e => !e.name.startsWith("Gravity Shift"));
      addEffect(t, {
        name: "Gravity Shift: Feather",
        src: tabName(ST),
        flags: { feather: 1 },
        note: "Feather Weight for this battle"
      });
      return tabName(t) + ": Feather Weight";
    }
    const lead = !fxNamed(t, "Gravity Shift: Lead");
    t.temps = t.temps.filter(e => !e.name.startsWith("Gravity Shift"));
    addEffect(t, {
      name: "Gravity Shift: " + (lead ? "Lead" : "Feather"),
      src: tabName(ST),
      flags: lead ? { lead: 1 } : { feather: 1 },
      note: (lead ? "Lead" : "Feather") + " Weight for this battle (cast again to switch)"
    });
    return tabName(t) + ": " + (lead ? "Lead" : "Feather") + " Weight";
  }
});
REG("Gravity Well", {
  spellFx: () => ({ flags: { noMove: 1 }, note: "Pulled to the Gravity Well's position; can't move away" })
});
// Harm: 20–100% of the target's Max Total HP by tier; heals the Undead; no effect on the listed
const HARM_NO = ["Magic Null", "Apparition", "Metallic Frame", "Refined Automatonic Pacification Equipment (R.A.P.E)"];
REG("Harm", {
  order: 30,
  special: {
    spell: 1,
    def: ["RES", "STR"],
    dmg: x => PK_BASE(x.tier) + C.stats.SD,
    info: () => ({ harmPct: (tierIx(tsTier(curTraitSpell() || { tier: "Minor" })) + 1) * 20 }),
    land: p => {
      if (!p.harmHeal) return "";
      const c = computeFor(ST);
      c.parts.forEach(x => (ST.hp[x.n] = Math.min(c.maxOf(x.n), c.hpOf(x.n) + p.harmHeal)));
      return "Undead: healed " + p.harmHeal + " HP instead";
    }
  },
  send(st, o, P, t, info) {
    if (!(info && info.sr && info.sr.name === "Harm") || !t) return;
    const tC = computeFor(t),
      d = fl(((tC.totalHPmax | 0) * (P.harmPct | 20)) / 100);
    if (
      HARM_NO.some(n => hasName(t, n)) ||
      fxFlag(t, "immuneMagic") ||
      fxFlag(t, "immunePhys") ||
      (tC.cyber && tC.cyber.parts.has(P.part))
    ) {
      P.dmg = 0;
      P.label += " (Harm can't damage " + tabName(t) + ")";
      return;
    }
    if (hasName(t, "Undead")) {
      P.dmg = 0;
      P.harmHeal = d;
      P.label += " (heals the Undead)";
      return;
    }
    P.dmg = d;
    P.label += " (" + P.harmPct + "% of Max HP: " + d + ")";
  }
});
REG("Haste", {
  spellFx: () => ({
    mods: { "OFF*": 2, "EVA*": 2, "AP*": 2 },
    cancels: ["Accelerate", "Decelerate", "Slow"],
    flags: { freeMove: 1 },
    note: "Offensive and Evasion ×2; AP ×2; can move while Threatened / Surrounded"
  })
});
REG("Heart Knight", {
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Major",
  spellFx: () => ({
    dice: { CORE: 100 },
    mods: { "OFF*": 2, "EVA*": 2, "ESC*": 2, "STR*": 2, "BPD*": 2, "SP*": 2, "MR*": 2, "AP*": 2 },
    flags: { dmgTakenHalf: 1 },
    note: "Offensive / Evasion / Escape / Struggle use d100 and are doubled; BPD, SP, MR and AP doubled; damage received halved. Status Effects and Sensitivity results ignored (by hand); devoted to the caster"
  })
});
REG("Heartthrob", {
  order: 5,
  orders: { "always.actGate": 5.03 },
  // active: anyone in its reach acting against them needs Resistance 50, or the action is wasted
  always: {
    actGate(st, key, spell, ts, T) {
      for (const t of T) {
        if (isAlly(t, st)) continue;
        if (fxNamed(t, "Heartthrob") && reachOf(t, "Heartthrob").includes(st) && !resCheck(st, 50, "Heartthrob")) {
          let v = "";
          if (t.cur.heartVul !== t.cur.turn) {
            v = specialChance(st, "Vulnerable", "Heartthrob");
            if (v) t.cur.heartVul = t.cur.turn;
          }
          return "Heartthrob: failed Resistance — the action is wasted" + (v ? " · " + v : "");
        }
      }
    }
  },
  ability: {
    toggle: () => !!fxNamed(ST, "Heartthrob"),
    use: () => {
      const o = fxNamed(ST, "Heartthrob");
      if (o) {
        removeEffect(ST, o.id);
        return "Heartthrob off";
      }
      addEffect(ST, {
        name: "Heartthrob",
        src: "Heartthrob",
        note: "Near opponents need Resistance 50+ before acting against them, or the action is wasted"
      });
      return "Heartthrob on";
    }
  }
});
const HEAT_ZONES = [
  ["P", "Pussy"],
  ["CK", "Cock"],
  ["A", "Ass"],
  ["O", "Oral"],
  ["B", "Breasts"],
  ["N", "Nipples"],
  ["CT", "Clit"],
  ["NE", "Non-Erotic"]
];
REG("Heated", {
  order: 30,
  rollUI(st, o, rtype, ts, R) {
    if (ts && ts.name === "Heated")
      return `<div style="flex-basis:100%"><label>Heated body parts</label><div class="flex" style="gap:8px">${HEAT_ZONES.map(([z, l]) => chk("roll.heat." + z, !!(R.heat || {})[z], l)).join("")}</div></div>`;
  },
  always: {
    // Heated wears off the body part that just rolled, and ends with the battle
    sensPost(st) {
      const zone = st.roll.zone || "P";
      st.temps.forEach(e => {
        if (e.flags && e.flags.heated && e.flags.heated[zone]) {
          delete e.flags.heated[zone];
          delete e.mods[SENKEY[zone]];
        }
      });
      st.temps = st.temps.filter(e => !(e.flags && e.flags.heated && !Object.keys(e.flags.heated).length));
    },
    battleEnd(st) {
      st.temps = fxList(st).filter(e => !(e.flags && e.flags.heated));
    }
  },
  spellFx: (t, x) => {
    const v = 10 * (tierIx(t) + 1);
    const Z = HEAT_ZONES.map(z => z[0]).filter(z => (ST.roll.heat || {})[z]);
    if (!Z.length) Z.push("P");
    x.target.temps = (x.target.temps || []).filter(e => {
      if (!(e.flags && e.flags.heated)) return true;
      Z.forEach(z => {
        delete e.flags.heated[z];
        delete e.mods[SENKEY[z]];
      });
      return Object.keys(e.flags.heated).length > 0;
    });
    return {
      sustained: false,
      mods: Object.fromEntries(Z.map(z => [SENKEY[z], v])),
      flags: { heated: Object.fromEntries(Z.map(z => [z, 1])) },
      note:
        "+" +
        v +
        " Sensitivity (" +
        Z.map(z => ZONENAME[z]).join(", ") +
        "); each wears off after that body part's next Sensitivity Roll, all at End Battle"
    };
  }
});
REG("Heavenly Depths", {
  rules: { animaHalf: 1 }
});
REG("Help Me", {
  // not on a Bound / Penetrated opponent; a Spell without a set Tier is cast at a d5 Tier
  special: {
    roll: "CUR",
    boostAoe: "group",
    noAP: 1,
    once: "turn",
    ok: () => {
      const v = voiceBlock();
      if (v) return v;
      const t = tabOf(ST.roll.vs);
      return t && (Object.values(t.bound || {}).some(Boolean) || Object.values(t.pen || {}).some(x => (x | 0) > 0))
        ? "Can't be used on a Bound or Penetrated opponent"
        : "";
    },
    def: ["RES"],
    replace: 1,
    land: p => {
      const r = rnd(5),
        tier = TIERS5[r - 1];
      addEffect(ST, {
        name: "Help Me",
        src: p.from,
        turns: 1,
        note:
          "Must use one of their Spells to benefit " +
          p.from +
          " next turn (a Spell without a set Tier: d5 = " +
          r +
          ", " +
          tier +
          ")"
      });
      return "Compelled to help " + p.from + " · d5 = " + r + ": " + tier + " if the Spell has no set Tier";
    }
  }
});
// the conditions met by t (two are needed, or a Surrender)
const brainConds = (t, by) =>
  [
    ["AP 0", (t.cur.ap | 0) <= 0],
    ["1000 PP", (t.cur.pp | 0) >= 1000],
    ["Cursed by them", t.bc.some(o => BYKEY[o.key] && BYKEY[o.key].b === "Curse" && o.by === TAB_ID(by) && !o.dis)],
    ["Ahegao", t.status.some(s => s.name === "Ahegao")],
    ["Mindbreak", t.status.some(s => s.name === "Mindbreak")]
  ]
    .filter(c => c[1])
    .map(c => c[0]);
REG("Heroic Brainwashing", {
  order: 20,
  // the conversions of both Heroic Brainwashing and Heroine Fallen end by their duration (convEnd, reg/shared.js)
  always: {
    turnStart(st, notes) {
      convEnd(st, notes);
    }
  },
  // no roll: any two conditions (or a Surrender) convert the opponent to their side, for the chosen duration
  ability: {
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && !isAlly(t, ST)),
        "opponent"
      ) + convSel("k"),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      const L = brainConds(t, ST),
        sur = t.status.some(s => s.name === "Surrender");
      if (L.length < 2 && !sur)
        return (
          tabName(t) + " meets " + (L.length ? L.join(", ") : "no condition") + ": two are needed (or a Surrender)"
        );
      return (
        tabName(t) +
        " is " +
        convertTo(t, ST, i.k, "Heroic Brainwashing") +
        " (" +
        (sur ? "Surrender" : L.join(" + ")) +
        ")"
      );
    }
  }
});
REG("Heroine Fallen", {
  order: 20,
  orders: { "always.statusAdded": 20.5 },
  // Demonic: a Mindbroken Heroine joins the side of an opponent who has it
  // a Surrender converts her with no Resistance Roll (an opponent with Heroine Fallen)
  always: {
    statusAdded(st, n) {
      if (n === "Mindbreak" && st.id.type === "Heroine") {
        const by = TABS.find(t => t !== st && !isAlly(t, st) && boosted(t, "Heroine Fallen"));
        if (by) {
          const x = convertTo(st, by, by.cur.fallenMode, "Heroine Fallen");
          st.log.unshift({ title: "Heroine Fallen", body: "Mindbroken: " + x, turn: st.cur.turn, t: Date.now() });
        }
      }
      if (n === "Surrender" && st.id.type === "Heroine") {
        const by = TABS.find(t => t !== st && !isAlly(t, st) && hasName(t, "Heroine Fallen"));
        if (by) {
          const x = convertTo(st, by, by.cur.fallenMode, "Heroine Fallen");
          st.log.unshift({
            title: "Heroine Fallen",
            body: "Surrender: converted with no Resistance Roll, " + x,
            turn: st.cur.turn,
            t: Date.now()
          });
        }
      }
    }
  },
  special: {
    roll: "CUR",
    ui: () =>
      `<div><label>Duration</label>${sel(
        "cur.fallenMode",
        CONV_MODES.map(m => [m, m]),
        ST.cur.fallenMode || "Short-Term"
      )}</div>`,
    ok: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      return !t
        ? "Choose the Heroine"
        : !t.status.some(s => s.name === "Mindbreak")
          ? "The Heroine must suffer Mindbreak"
          : "";
    },
    def: ["RES"],
    replace: 1,
    land: p => {
      const A = tabOf(p.fromId);
      return A ? "Turned: " + convertTo(ST, A, A.cur.fallenMode, "Heroine Fallen") : "Turned";
    }
  }
});
REG("Hibernate", {
  boostRules: { hibernateHarder: 1 },
  spellFx: () => ({
    stage: 1,
    flags: { hibernate: 1 },
    note: "Stage 1. A Resistance Roll once per turn moves the stage (80+ back one, 50–79 stays, 21–49 +1, ≤20 +2)"
  })
});
// ======================= SPELLS & ABILITIES =======================
// Hold (Telekinesis, Sustained): no Evasion or physical moves; Escape once per turn against its strength
REG("Hold", {
  order: 30,
  // one Escape Roll per turn against its strength, for whoever is held
  always: {
    afterRoll(st, res) {
      if (st.roll.type !== "ESC") return;
      const h = fxFlag(st, "holdStr");
      if (h && h.tried !== st.cur.turn) {
        h.tried = st.cur.turn;
        if (res.total >= h.flags.holdStr) {
          fxEnd(st, h, "broke free");
          log("Hold broken", "Escape " + res.total + " ≥ " + h.flags.holdStr + ": free (the Spell ends)");
        } else log("Hold", "Escape " + res.total + " < " + h.flags.holdStr + ": still held");
      }
    }
  },
  spellFx: t => ({
    dis: ["EVA"],
    flags: { noMove: 1, holdStr: HOLD[tierIx(t)] },
    note:
      "Held by an invisible force: no Evasion or physical position changes. Escape Roll ≥ " +
      HOLD[tierIx(t)] +
      " once per turn ends it (Actions and Reactions → Escape)"
  })
});
REG("Honeyed Words", {
  // Spiral Pupils: they must stay Near the caster for 3 turns
  special: {
    roll: "CUR",
    boostAoe: "group",
    noAP: 1,
    once: "turn",
    ok: voiceBlock,
    def: ["RES"],
    replace: 1,
    info: () => ({ hwSpiral: spiralOn(ST, tabOf(ST.roll.vs)) ? 1 : 0 }),
    land: p => {
      const n = p.hwSpiral ? 3 : 1;
      addEffect(ST, {
        name: "Honeyed Words",
        src: p.from,
        turns: n,
        note:
          "Must move Near " +
          p.from +
          (n > 1 ? " and stay Near for " + n + " turns" : " on their next turn") +
          " (Airborne are grounded)"
      });
      return "Compelled to move Near " + p.from + (n > 1 ? " (3 turns, Spiral Pupils)" : "");
    }
  },
  // Codependency: their Resistance Roll against it is halved
  always: {
    defendResult(st, win, p, k, c) {
      if (k !== "RES" || p.sr !== "Honeyed Words" || !c || !hasName(st, "Codependency")) return;
      const t = fl(c.total / 2);
      return st.id.type === "Enemy" ? t > p.total : t >= p.total;
    }
  }
});
REG("Hope", {
  spellFx: () => ({ dice: { CORE: 100 }, note: "Offensive, Evasion, Escape and Struggle use d100" })
});
REG("Hypnagogic Tone", {
  order: 5,
  ability: {
    once: "turn",
    ok: () => ((ST.pen.Oral | 0) > 0 ? "The Mouth is being penetrated" : ""),
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && !isAlly(t, ST) && rangeBetween(ST, t) === "Near"),
        boosted(ST, "Hypnagogic Tone") ? "opponent (whole group)" : "opponent"
      ),
    use: i => {
      const t0 = tabOf(i.t);
      if (!t0) return false;
      const g = groupOf(t0);
      const hv0 = spiralOn(ST, t0) ? 10 : 5;
      const L =
        boosted(ST, "Hypnagogic Tone") && g ? g.members.map(tabOf).filter(x => x && x !== ST && !isAlly(x, ST)) : [t0];
      return L.map(t => {
        const hv = hv0 * (hasName(t, "Codependency") ? 2 : 1);
        const o = fxNamed(t, "Hypnagogic Tone");
        if (o) {
          o.mods.RES = (o.mods.RES | 0) - hv;
        } else
          addEffect(t, {
            name: "Hypnagogic Tone",
            src: tabName(ST),
            by: TAB_ID(ST),
            mods: { RES: -hv },
            note:
              "Cumulative −" +
              hv +
              " Resistance until the caster is Defeated, the battle ends or they take an Attack / Violate"
          });
        return tabName(t) + " Resistance " + (o ? o.mods.RES : -hv);
      }).join(", ");
    }
  },
  // the penalty ends when they take an Attack / Violate, the caster is Defeated, or the battle ends
  always: {
    accepted(st, p) {
      if (p.type !== "ATT" && p.type !== "VIO") return;
      const e = fxNamed(st, "Hypnagogic Tone");
      if (e) removeEffect(st, e.id);
    },
    turnStart(st) {
      const e = fxNamed(st, "Hypnagogic Tone"),
        by = e && tabOf(e.by);
      if (e && by && defeatedNow(by)) removeEffect(st, e.id);
    },
    battleEnd(st) {
      const e = fxNamed(st, "Hypnagogic Tone");
      if (e) removeEffect(st, e.id);
    }
  }
});
// ---- the suggestion table (Hypnotic Suggestion; the Obedience Collar's commands): [name, effect, margin, roll they waste a turn on]
// A suggestion works when the Curse Roll beats their Resistance Roll by its margin ("Opponent Roll + margin => Character Roll").
// A Hypnotic Suggestion owner ordering a Collared opponent uses the strengthened table: every margin 34 lower.
const HYPNO = [
  ["Anything Non-Sexual", "", 0],
  ["Remove Clothing", "removes one clothing item", 2],
  ["Present", "−5 to Struggle Rolls against the caster (stacks)", 4],
  ["Masturbate", "a Pussy or Cock Sensitivity Roll at −10", 6],
  ["Allow Touching", "−5 to Evasion Rolls against the caster's Lewd Rolls (stacks)", 8],
  ["Handjob", "the caster may make a Lewd Roll for Ejaculation, its Willing Ejaculation chance 20 % higher", 10],
  ["Boobjob", "one extra Lewd Roll against the Breasts", 12],
  ["Blowjob", "one extra Violate Roll against Oral", 14],
  ["Hotdogging", "one extra Lewd Roll against the Ass", 16],
  ["Cock Teasing", "one extra Lewd Roll against the Pussy, Clit or Cock", 18],
  ["Ass Pounding", "one extra Violate Roll against the Ass", 20],
  ["No Barrier", "Chastity Barrier disabled until the battle ends", 22],
  ["Raw Sex", "one extra Violate Roll against the Pussy or Cock", 24],
  ["Attack Ally", "wastes a turn making Attack Rolls against their allies", 26, "ATT"],
  ["Restrain Ally", "wastes a turn making Grapple Rolls against their allies", 28, "GRA"],
  ["Pleasure Ally", "wastes a turn making Lewd Rolls against their allies", 30, "LEW"],
  ["Fuck Ally", "wastes a turn making Violate Rolls against their allies", 32, "VIO"],
  ["Damn Ally", "wastes a turn making Curse Rolls against their allies", 34, "CUR"]
];
const HYPNO_FREE = {
  Handjob: "LEW",
  Boobjob: "LEW",
  Blowjob: "VIO",
  Hotdogging: "LEW",
  "Cock Teasing": "LEW",
  "Ass Pounding": "VIO",
  "Raw Sex": "VIO"
};
const collared = t => !!t && !!wornRule(t, "obedience");
// their Resistance Roll against this roll (the last one they made; 0 when they accepted without rolling)
const hypnoRes = p => {
  const m = (p.tried || [])
    .map(x => /^Resistance (-?\d+)/.exec(x))
    .filter(Boolean)
    .pop();
  return m ? +m[1] : 0;
};
const hypnoUI = () =>
  `<div><label>Suggestion</label>${sel(
    "roll.hypno",
    HYPNO.map((h, i) => [String(i), h[0] + " (+" + h[2] + ")"]),
    String(ST.roll.hypno || 0)
  )}</div>` +
  (() => {
    const t = tabOf(ST.roll.vs);
    const L = t ? t.clothes.filter(c => c.eq !== false && c.layer !== "Armor") : [];
    return L.length
      ? `<div><label>Clothing to remove</label>${sel("roll.hypnoCloth", [["", "(outermost)"]].concat(L.map(c => [c.id, c.name])), ST.roll.hypnoCloth || "")}</div>`
      : "";
  })();
// what a suggestion does to ST (the target, on Accept); by = the one who gave it; margin shift −34 for the strengthened table
function hypnoLand(p, label) {
  const A = tabOf(p.fromId),
    i = clamp(p.hypno | 0, 0, HYPNO.length - 1),
    h = HYPNO[i],
    need = hypnoRes(p) + h[2] - (p.hypnoStrong ? 34 : 0);
  const ok = i === 0 || p.total >= need;
  const H = ok ? h : HYPNO[0];
  const turn = {
    name: label,
    src: p.from,
    turns: 1,
    dis: H[3] ? ["ATT", "GRA", "LEW", "CUR", "VIO"].filter(k => k !== H[3]) : ["ATT", "GRA", "LEW", "CUR", "VIO"],
    note: H[3]
      ? "Must spend their next turn making " + RNAME[H[3]] + " Rolls against their allies"
      : "Loses their next turn following " + p.from + "'s instructions"
  };
  addEffect(ST, turn);
  let x = "";
  if (H[0] === "Remove Clothing") {
    const L = ST.clothes.filter(c => c.eq !== false && c.layer !== "Armor");
    const c = L.find(y => y.id === p.hypnoCloth) || L.find(y => y.layer === "Outerwear") || L[0];
    if (c) {
      c.eq = false;
      x = c.name + " removed";
    } else x = "no clothing to remove";
  }
  if (H[0] === "Present" || H[0] === "Allow Touching") {
    const P = (ST.cur.hypnoPen = ST.cur.hypnoPen || {}),
      q = (P[p.fromId] = P[p.fromId] || {});
    const k = H[0] === "Present" ? "STR" : "EVA";
    q[k] = (q[k] | 0) + 5;
    x =
      "−" +
      q[k] +
      " " +
      (k === "STR" ? "Struggle against " + p.from : "Evasion against " + p.from + "'s Lewd Rolls") +
      " until the battle ends";
  }
  if (H[0] === "Masturbate") x = sensAs(ST, genZone(ST), -10, label + " (Masturbate)");
  if (H[0] === "No Barrier") {
    addEffect(ST, {
      name: "No Barrier",
      src: p.from,
      dis: ["CHA"],
      flags: { battleOnly: 1 },
      note: "Chastity Barrier disabled until the battle ends"
    });
    x = "Chastity Barrier disabled until the battle ends";
  }
  if (HYPNO_FREE[H[0]] && A) {
    x = freeNext(A, HYPNO_FREE[H[0]], label + " (" + H[0] + ")");
    if (H[0] === "Handjob") A.cur.ejacBoost = 20;
  }
  const why =
    i === 0
      ? ""
      : ok
        ? h[0] + " (" + p.total + " vs " + need + ")"
        : h[0] + " needs " + need + ", the roll was " + p.total + ": only Anything Non-Sexual";
  return "Hypnotized for 1 turn" + (why ? " · " + why : "") + (x ? " · " + x : "");
}
REG("Hypnotic Suggestion", {
  order: 20,
  // Codependency: two successful Resistance Rolls are needed; Spiral Pupils: each Resistance Roll costs them 1 AP more;
  // a Collared target: the strengthened table (and, with Spiral Pupils, a d200)
  send(st, o, P, t) {
    if (P.sr !== "Hypnotic Suggestion" || !t) return;
    if (hasName(t, "Codependency")) {
      P.resNeed = 2;
      P.resWhy = "Codependency";
    }
    if (spiralOn(st, t)) P.resAP = 1;
    if (collared(t)) P.hypnoStrong = 1;
  },
  special: {
    roll: "CUR",
    boostAoe: "group",
    noAP: 1,
    once: "turn",
    ok: voiceBlock,
    def: ["RES"],
    replace: 1,
    ui: hypnoUI,
    dice: () => {
      const t = tabOf(ST.roll.vs);
      return t && collared(t) && spiralOn(ST, t) ? 200 : 0;
    },
    info: () => ({ hypno: ST.roll.hypno | 0, hypnoCloth: ST.roll.hypnoCloth || "" }),
    land: p => hypnoLand(p, "Hypnotic Suggestion")
  },
  // Present / Allow Touching: their Struggle against the caster, or their Evasion against the caster's Lewd Rolls, at −5 each (until the battle ends)
  always: {
    defendResult(st, win, p, k, c) {
      const q = (st.cur.hypnoPen || {})[p.fromId] || {};
      const v = k === "STR" ? q.STR | 0 : k === "EVA" && p.type === "LEW" ? q.EVA | 0 : 0;
      if (!v || !c) return;
      const t = c.total - v;
      return p.under ? t < p.total : st.id.type === "Enemy" ? t > p.total : t >= p.total;
    },
    battleEnd(st) {
      delete st.cur.hypnoPen;
    }
  }
});
REG("Ideal Self", {
  spell: t => {
    const c = computeFor(t);
    const m = {};
    const names = new Set(t.chars.filter(o => o.on !== false && BYKEY[o.key]).map(o => BYKEY[o.key].n));
    ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "STR", "RES", "BAR", "SHD"].forEach(k => {
      const g = c.g(k);
      (g.list || []).forEach(x => {
        const v = +(x.v ?? x.add ?? 0);
        const src = String(x.src || "");
        if (v < 0 && [...names].some(n => src.startsWith(n))) m[k] = (m[k] | 0) - v;
      });
    });
    addEffect(t, {
      name: "Ideal Self",
      src: tabName(ST),
      unique: 1,
      mods: m,
      note: "Additive and subtractive roll penalties from Characteristics removed"
    });
    return (
      tabName(t) +
      " becomes their Ideal Self" +
      (Object.keys(m).length
        ? " (" +
          Object.entries(m)
            .map(([k, v]) => "+" + v + " " + k)
            .join(", ") +
          ")"
        : "")
    );
  }
});
REG("Immoveable", {
  // Lead Weight ×4: Escape / Struggle +75 more; BPD ×6 (Lead Weight's ×2 included); Direct Damage nullified
  spellFx: () => ({
    dis: ["EVA"].concat(ROLLSETS.PHYS),
    flags: { noMove: 1, moveBpd: 360, freeBpd: 360, dmgTakenX: 0 },
    mods: { ESC: 75, STR: 75, "BPD*": 3 },
    cancels: ["Overwhelming Force"],
    note: "Evasion and all Physical actions disabled; can't move (unless BPD 360+); BPD ×6, Escape / Struggle bonuses ×4, Direct Damage nullified"
  })
});
REG("Incendium: Corrupted", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  imbue: {
    rolls: ["LEW"],
    corrupt: 1,
    status: { n: "Flushed", at: "Main Body" },
    land: p => {
      const n = fl((p.dmgPot | 0) / 2);
      ST.cur.pp = Math.min(computeFor(ST).ppMax, ST.cur.pp + n);
      return "Incendium: +" + n + " PP (damage potential " + (p.dmgPot | 0) + " ÷ 2)";
    }
  }
});
REG("Incendium: Pure", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  // a hit that deals Direct Damage: roll a die the size of the damage dealt; that much Mana moves from the target to the attacker
  // itemX: Items aimed at take double damage
  imbue: {
    rolls: ["ATT"],
    itemX: 2,
    status: { n: "Mana Burn", at: "any" },
    land: p => {
      const d = p._dealt | 0;
      if (d < 1) return "";
      const A = tabOf(p.fromId);
      const n = Math.min(rnd(d), ST.cur.mm);
      ST.cur.mm -= n;
      const g = A ? manaGain(A, n) : { to: "" };
      return "Incendium: d" + d + " → " + n + " Mana drained" + g.to;
    }
  }
});
REG("Incorporeal", {
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Moderate",
  spellFx: () => ({
    dis: ROLLSETS.PHYS,
    flags: { immunePhys: 1 },
    immune: ["Sonic Boom", "Earthquake"],
    note: "Immune to Physical actions, Sonic Boom and Earthquake; can't use Physical actions"
  })
});
REG("Independence", {
  order: 20,
  // their Shadow (Shadow Puppetry) moves on its own
  shadowFree() {
    return " · Independence: it moves on its own";
  }
});
REG("Innocence", {
  spell: t => {
    if (t.cur.innocence) {
      return tabName(t) + ": already used this battle";
    }
    t.cur.innocence = 1;
    const v = boosted(ST, "Innocence") ? 20 : 10;
    t.cur.corrAdj = (t.cur.corrAdj | 0) - v;
    return tabName(t) + " −" + v + " Corruption (permanent)";
  }
});
REG("Inter-Dimensional Storage", {
  spell: t => {
    const o = ST.items.find(x => x.id === ST.roll.srItem);
    if (!o) return "choose the item under the Spell";
    o.stored = !o.stored;
    if (o.stored) o.eq = false;
    return (o.label || BYKEY[o.key].n) + (o.stored ? " stored (weightless, untargetable)" : " retrieved");
  }
});
REG("Intertwined Stars", {
  spell: bondSpell("Intertwined Stars")
});
REG("Invigorate", {
  order: 5,
  // cast on someone: BPD ×1.5 / 2 / 2.5 / 3 / 3.5 (its own toggle covers casting it on themselves; it switches off while the effect is on them)
  spellFx: t => ({
    mods: { "BPD*": [1.5, 2, 2.5, 3, 3.5][tierIx(t)] },
    note: "Base Physical Damage ×" + [1.5, 2, 2.5, 3, 3.5][tierIx(t)]
  }),
  sync(st, o) {
    if (fxNamed(st, "Invigorate")) setCond(o, "Sustained on self", false);
  }
});
REG("Invisibility", {
  spellFx: () => ({
    flags: { invisible: 1, endOnAttack: 1 },
    note: "Opponents roll d10 to attack them and d10 to defend against their Physical actions; ends when they attack or use Shield / Barrier"
  })
});
REG("Item Charge", {
  ability: {
    ok: () => (hasName(ST, "Polarity Charge") ? "" : "Needs Polarity Charge"),
    ui: () => {
      const L = [];
      TABS.forEach(t => t.items.forEach(o => L.push([TAB_ID(t) + "|" + o.id, tabName(t) + ": " + itemName(o)])));
      return (
        sel("", L, "", 'class="abil-in" data-in="k" style="width:auto"') +
        sel(
          "",
          [
            ["+", "Positive"],
            ["-", "Negative"]
          ],
          "+",
          'class="abil-in" data-in="n" style="width:auto"'
        )
      );
    },
    use: i => {
      const [tid, iid] = (i.k || "").split("|");
      const t = tabOf(tid);
      const o = t && t.items.find(x => x.id === iid);
      if (!o) return false;
      const sign = i.n || "+";
      const tgt = (ENC.charges || []).map(c => tabOf(c.t)).find(x => x && charged(x).sign !== sign);
      if (tgt && tgt !== t) {
        t.items = t.items.filter(x => x !== o);
        o.eq = false;
        o.stuck = 1;
        tgt.items.push(o);
        return itemName(o) + " flies to " + tabName(tgt) + " and sticks (can't be equipped)";
      }
      o.eq = false;
      o.dropped = true;
      return itemName(o) + " repelled and dropped";
    }
  }
});
REG("Item Flux", {
  order: 20,
  // the caster Defeated: every weight change they made reverts
  always: {
    defeat(st) {
      const id = TAB_ID(st);
      TABS.forEach(t =>
        (t.items || []).forEach(o => {
          if (o.mods) o.mods = o.mods.filter(m => !(m && m.n === "Item Flux" && m.by === id));
        })
      );
    }
  },
  spell: (t, tier) => {
    const { o } = pickItem();
    if (!o) return "choose the item under the Spell";
    const n = [1, 2, 4, 8, 16][tierN(tier)] * (ST.roll.itemOpt === "-" ? -1 : 1);
    const m = (o.mods || []).find(x => x && x.n === "Item Flux");
    if (m) m.delta += n;
    else addMod(o, { n: "Item Flux", delta: n, spell: 1, by: TAB_ID(ST) });
    return itemName(o) + " weight " + sgn(n);
  }
});
REG("Item Reconstruction", {
  order: 20,
  orders: { turnStart: 20.15 },
  // equipped items and clothing mend once per turn (20% with one copy, +10% per extra copy, up to 50%)
  turnStart(st, o, notes) {
    const n = st.traits.filter(x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].n === "Item Reconstruction").length;
    if (!n) return;
    const pc = [0.1, 0.2, 0.3, 0.4, 0.5][Math.min(4, n)];
    let k = 0;
    st.items.forEach(x => {
      if (x.eq && x.odMax && x.od > 0 && x.od < x.odMax) {
        x.od = Math.min(x.odMax, x.od + Math.ceil(x.odMax * pc));
        k++;
      }
    });
    st.clothes.forEach(c => {
      if (c.eq === false) return;
      for (const p in c.parts) {
        const mx = effMax(c, p);
        if (c.parts[p].cd > 0 && c.parts[p].cd < mx) {
          c.parts[p].cd = Math.min(mx, c.parts[p].cd + Math.ceil(mx * pc));
          k++;
        }
      }
    });
    if (k) notes.push("Item Reconstruction: " + k + " pieces mended (" + Math.round(pc * 100) + "%)");
  }
});
REG("Item Shift", {
  spell: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    o.shift = ST.roll.itemOpt || "Weapon";
    return itemName(o) + " now works as a " + o.shift + " (same weight tier, same OD; reverts after battle)";
  }
});
REG("Jinx", {
  spellFx: t => ({
    flags: { jinx: PCT20[tierIx(t)] },
    note:
      "Rolls in the bottom " + PCT20[tierIx(t)] + "% of the dice fail automatically (5 True Damage to the Main Body)"
  })
});
REG("Lacerate", {
  special: {
    spell: 1,
    def: ["STR"],
    noDmg: 1,
    replace: 1,
    land: () => {
      addStatus("Bleed");
      return "Bleed inflicted";
    }
  }
});
REG("Leave Luck To The Heavens", {
  spell: () => {
    const who = rnd(8),
      c = rnd(100);
    const opp = TABS.filter(x => x !== ST && !isAlly(x, ST)),
      al = TABS.filter(x => x !== ST && isAlly(x, ST));
    const pick = ST.roll.vs && tabOf(ST.roll.vs);
    const W = [
      [ST],
      pick && isAlly(pick, ST) ? [pick] : al.length ? [al[0]] : [ST],
      al.length ? al : [ST],
      [ST].concat(al),
      pick && !isAlly(pick, ST) ? [pick] : opp.slice(0, 1),
      opp,
      TABS.filter(x => x !== ST),
      TABS.slice()
    ][who - 1];
    return "d8 = " + who + ", d100 = " + c + " → " + W.map(tabName).join(", ") + ": " + luckApply(c, W);
  }
});
REG("Level Drain", {
  rules: { levelDrain: 1 }
});
const LIFT_IMMUNE = [
  "Knock Down",
  "Shinobi No Jutsu: Traps",
  "Rune Trap",
  "Sticky Goop: Gooey Trap",
  "Devious Trap",
  "Earthquake"
];
REG("Levitation", {
  // neither Grounded nor Airborne; an extra Evasion Roll after a failed one (the Flight reaction); the trap / Knock Down immunities
  spellFx: () => ({
    flags: { liftRetry: 1, restraintFree: 1 },
    immune: LIFT_IMMUNE.slice(),
    note: "Neither Grounded nor Airborne; one more Evasion Roll after a failed one; immune to Knock Down and traps. Restraints don't disable Evasion or movement"
  })
});
REG("Lewd Healing", {
  rules: { lewdHealing: 1 }
});
REG("Life Drain", {
  order: 5,
  orders: { landed: 5.04 },
  // a Physical Offensive Roll that deals damage heals their Main Body by that much and removes one of their Physical Status Effects
  landed(A, o, T, p, dealt) {
    if (hitIsPhys(p) && dealt > 0) {
      const aC = computeFor(A);
      A.hp["Main Body"] = Math.min(aC.maxOf("Main Body"), aC.hpOf("Main Body") + dealt);
      const i = A.status.findIndex(x => (STATUS[x.name] || {}).t === "Physical"),
        gone = i >= 0 ? A.status.splice(i, 1)[0].name : "";
      return "Life Drain: " + tabName(A) + " +" + dealt + " HP" + (gone ? ", " + gone + " removed" : "");
    }
  }
});
REG("Idealized Form", {
  rules: { idealizedForm: 1 } // its Level 9 requirement stays met after the reset to Level 1
});
// Life Devour: a defeated opponent gives a share of their Max HP and Max MM, by Enemy Category or (other characters) the Level difference
const DEVOUR_CAT = { Lowly: 20, Monstrous: 40, Devil: 60, Fiend: 80, Lord: 100 };
const devourPct = (st, t) =>
  t.id.type === "Enemy"
    ? DEVOUR_CAT[(t.enemy || {}).cat] | 0
    : Math.max(0, Math.min(200, 100 + 20 * ((t.lvl.level | 0) - (st.lvl.level | 0))));
REG("Life Devour", {
  ability: {
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && !isAlly(t, ST) && defeatedNow(t) && !(ST.cur.devoured || []).includes(TAB_ID(t))),
        "defeated opponent"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      if (!defeatedNow(t) || (ST.cur.devoured || []).includes(TAB_ID(t))) {
        note(tabName(t) + " isn't a defeated opponent who hasn't rewarded them yet.");
        return false;
      }
      const pc = devourPct(ST, t),
        tC = computeFor(t),
        hp = fl((tC.parts.reduce((a, p) => a + tC.maxOf(p.n), 0) * pc) / 100),
        mm = fl((tC.stats.MM * pc) / 100);
      ST.cur.devoured = (ST.cur.devoured || []).concat(TAB_ID(t));
      const mp = C.parts.find(p => p.n === "Main Body") ? "Main Body" : "Head";
      ST.hp[mp] = Math.min(C.maxOf(mp), C.hpOf(mp) + hp);
      manaGain(ST, mm, C.stats.MM);
      return "Life Devour: " + tabName(t) + " (" + pc + "%) → +" + hp + " HP, +" + mm + " Mana";
    }
  },
  battleEnd(st) {
    delete st.cur.devoured;
  } // each opponent rewards once per battle
});
REG("Living Item", {
  spell: () => {
    const { t, o } = pickItem();
    if (!o) return "choose the item";
    const frag = ST.items.findIndex(x => /Soul Fragment/.test(itemName(x)));
    if (frag < 0) return "needs an equipped Soul Fragment";
    ST.items.splice(frag, 1);
    addMod(o, { n: "Tsukumogami", mode: "", soul: "" });
    return itemName(o) + " becomes a Tsukumogami (choose its Soul on the item)";
  }
});
// Lock On applies to this Spell: ticked, Single-Target (AOE with Holy), not stored as a Charge, and not used yet this turn
function lockOnNow(st, tp) {
  const R = st.roll;
  return (
    !!R.lockOn &&
    hasName(st, "Lock On") &&
    R.spMode !== "Charge" &&
    st.cur.lockOnTurn !== st.cur.turn &&
    (tp === "Single" || (tp === "AOE" && boosted(st, "Lock On")))
  );
}
const lockOnType = st => {
  const ts = curTraitSpell();
  return ts ? tsType(ts) : st.roll.spType || "Single";
};
REG("Lock On", {
  order: 20,
  orders: { castCost: 20.01, rollUI: 20.01 },
  // ×3 Mana (AOE ×2 with Holy): the Spell can't be avoided (sent Unavoidable in doCombatRoll)
  castCost(st, o, c, tp) {
    if (lockOnNow(st, tp)) c *= tp === "AOE" ? 2 : 3;
    return c;
  },
  rollUI(st, o, rtype, ts, R) {
    if (rtype.startsWith("SPELL:") || (ts && ts.key))
      return `<div class="shrink"><label>&nbsp;</label>${st.cur.lockOnTurn === st.cur.turn ? '<span class="tiny muted">Lock On used this turn</span>' : chk("roll.lockOn", R.lockOn, "Lock On (×3 Mana, guaranteed)")}</div>`;
  },
  // its Elemental Status Effects are guaranteed, at Strength 50
  send(st, o, P) {
    if (lockOnNow(st, lockOnType(st)) && (P.type === "SPELL" || P.textSpell)) {
      P.str50 = 1;
      if ((P.imbue || []).includes("Malignus")) P.lockMal = 1;
    }
  },
  // with Malignus: the one it hits makes a Non-Erotic Sensitivity Roll
  landed(A, o, T, p) {
    if (p.lockMal) return " · Lock On (Malignus): " + sensAs(T, "NE", 0, "Lock On (Malignus)");
  },
  // once per turn: a cast that went out with it uses it up
  afterRoll(st, o, res, sent) {
    const t = st.roll.type || "";
    if ((t.startsWith("SPELL:") || t.startsWith("TSPELL:")) && sent && sent.length && lockOnNow(st, lockOnType(st))) {
      st.cur.lockOnTurn = st.cur.turn;
      st.roll.lockOn = false;
    }
  }
});
REG("Locked Potential", {
  spellFx: () => ({ flags: { traitsOff: 1 }, note: "Their Traits are disabled" })
});
REG("Love Bomb", {
  special: {
    spell: 1,
    dmg: x => fl((fl(ST.cur.pp / [25, 20, 15, 10, 5][tierIx(x.tier)]) + C.stats.SD) * (x.sdF || 1)),
    note: "PP ÷ tier divisor"
  }
});
REG("Lucky", {
  spellFx: t => ({
    flags: { lucky: PCT20[tierIx(t)] },
    note: "Rolls in the top " + PCT20[tierIx(t)] + "% of the dice succeed automatically"
  })
});
REG("Lust Aura", {
  order: 5,
  orders: { "always.turnStart": 5.03 },
  // active: everyone Near gains 40 PP at the start of their turn
  always: {
    turnStart(st, notes) {
      TABS.filter(t => t !== st).forEach(t => {
        if (rangeBetween(st, t) === "Near" && fxNamed(t, "Lust Aura")) {
          st.cur.pp = Math.min(computeFor(st).ppMax, st.cur.pp + 40);
          notes.push("Lust Aura from " + tabName(t) + ": +40 PP");
        }
      });
    }
  },
  ability: {
    toggle: () => !!fxNamed(ST, "Lust Aura"),
    use: () => {
      const o = fxNamed(ST, "Lust Aura");
      if (o) {
        removeEffect(ST, o.id);
        return "Lust Aura off";
      }
      addEffect(ST, {
        name: "Lust Aura",
        src: "Lust Aura",
        note: "All Near characters gain +40 PP at the start of their turn"
      });
      return "Lust Aura on";
    }
  }
});
REG("Magic Devour", {
  reaction: {
    has: () =>
      hasName(ST, "Magic Devour") &&
      (hasName(ST, "Mana Barrier") ||
        hasName(ST, "Elemental Immunity") ||
        hasName(ST, "Elemental Resistance") ||
        hasName(ST, "Elemental Absorption") ||
        hasName(ST, "Elemental Affinity") ||
        hasName(ST, "Magic Resistant")),
    when: p => p.type === "SPELL" || !!p.textSpell,
    label: "Magic Devour",
    run: p => {
      const corr = (p.imbue || []).some(n => /Corrupted/.test(n)),
        sp = p.type === "SPELL" && !p.textSpell;
      const cost =
        p.cost != null
          ? p.cost
          : (() => {
              const e = E.find(x => x.n === p.textSpell);
              const tr = e && ((e.meta || "").match(/Tier: (\w+)/) || [])[1];
              return PK_NAMES.includes(tr) ? pkCost(tr, "Single", "Normal", 0) : 40;
            })();
      const n = fl((sp ? (corr ? p.dmgPot | 0 : p.dmg | 0) : cost) / 2),
        room = manaRoom(ST, C.stats.MM),
        mm = Math.min(n, room),
        hp = n - mm,
        gm = manaGain(ST, mm, C.stats.MM);
      if (hp > 0) ST.hp["Main Body"] = Math.min(C.maxOf("Main Body"), C.hpOf("Main Body") + hp);
      let x = hp > 0 ? " (+" + hp + " Main Body HP; split it by hand)" : "";
      if (boosted(ST, "Magic Devour")) {
        const s = ST.status.find(z => ["Physical", "Elemental"].includes((STATUS[z.name] || {}).t));
        if (s) {
          ST.status = ST.status.filter(z => z !== s);
          x = " · " + s.name + " removed";
        }
      }
      return { negate: 1, txt: "Spell consumed: +" + mm + " Mana" + gm.to + x };
    }
  }
});
REG("Magic Mimicry", {
  ability: {
    cost: { AP: 1 },
    ok: () => (ENC.lastSpell && ENC.lastSpell.by !== TAB_ID(ST) ? "" : "No Spell to mimic yet"),
    ui: () => {
      const H = (ENC.spellHist || []).filter(s => s.by !== TAB_ID(ST));
      const last = H.length ? H[H.length - 1].by : null;
      const L = boosted(ST, "Magic Mimicry") ? H.filter(s => s.by === last) : H.slice(-1);
      return (
        sel(
          "",
          L.map((s, j) => [H.indexOf(s), s.label + " (" + s.total + ")"]),
          "",
          'class="abil-in" data-in="k" style="width:auto"'
        ) +
        pickTab(
          TABS.filter(t => t !== ST),
          "target"
        )
      );
    },
    use: i => {
      {
        const H = ENC.spellHist || [];
        if (i.k != null && H[+i.k]) ENC.lastSpell = H[+i.k];
      }
      const L = ENC.lastSpell,
        t = tabOf(i.t);
      if (!L || !t) return false;
      pushIncoming(t, ST, {
        type: L.type,
        label: "Mimicked " + L.label,
        total: L.total,
        dmg: L.dmg,
        part: L.part || "Main Body",
        textSpell: L.textSpell || null
      });
      return "Mimicked " + L.label + " (" + L.total + ") at " + tabName(t);
    }
  }
});
REG("Malignus", {
  order: 20,
  orders: { castCost: 20.02 },
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands
  imbue: {
    rolls: ["CUR", "ATT"],
    spellOnly: 1,
    corrupt: 1,
    minStage: "Blemished",
    status: { n: "Mindbreak", at: "Head" },
    land: p => "Malignus: Curse Roll without conditions"
  },
  boostRules: { malignusAgain: st => st.traits.some(o => BYKEY[o.key] && BYKEY[o.key].n === "Malignus") },
  // Spell Modes (Rapid / Power / Dense) can't be used with Malignus
  block(st) {
    const R = st.roll;
    if (/^SPELL:/.test(R.type || "") && (R.imbue || []).includes("Malignus") && (R.spMode || "Normal") !== "Normal")
      return ["Malignus", "Spell Modes can't be used with Malignus"];
  },
  // Spells imbued with Malignus are free
  castCost(st, o, c) {
    if ((st.roll.imbue || []).includes("Malignus")) return 0;
  }
});
REG("Mana Aura", {
  boostRules: { manaAuraFar: 1 },
  ability: {
    cost: {},
    ui: () => numIn("Mana each", ST.cur.manaAura || ""),
    toggle: () => !!ST.cur.manaAura,
    use: i => {
      if (ST.cur.manaAura) {
        delete ST.cur.manaAura;
        return "Mana Aura off";
      }
      const n = +i.n || 0;
      if (n <= 0) return false;
      if (auto("abilityCost")) {
        if (ST.cur.ap < 1) {
          note("Mana Aura needs 1 AP.");
          return false;
        }
        ST.cur.ap--;
      }
      ST.cur.manaAura = n;
      return (
        "Mana Aura on: " +
        n +
        " Mana to each " +
        (boosted(ST, "Mana Aura") ? "Near or Far" : "Near") +
        " ally at End Turn (1 AP per turn)"
      );
    }
  }
});
REG("Mana Cocoon", {
  order: 20,
  orders: { "always.damaged": 20.06 },
  // damage drains Mana instead (×10, Holy ×5) until it runs out
  always: {
    damaged(st, r) {
      if (fxFlag(st, "cocoon") && r.d > 0) {
        const x = boosted(st, "Mana Cocoon") ? 5 : 10;
        const need = r.d * x;
        if (manaHave(st) >= need) {
          manaSpend(st, need);
          r.txt += "Mana Cocoon: −" + need + " Mana instead · ";
          r.d = 0;
        } else {
          const cov = fl(st.cur.mm / x);
          st.cur.mm = 0;
          r.d -= cov;
          r.txt += "Mana Cocoon: Mana ran out · ";
        }
      }
      return r;
    }
  },
  ability: {
    once: "turn",
    toggle: () => !!fxNamed(ST, "Mana Cocoon"),
    use: () => {
      const o = fxNamed(ST, "Mana Cocoon");
      if (o) {
        removeEffect(ST, o.id);
        return "Mana Cocoon off";
      }
      addEffect(ST, {
        name: "Mana Cocoon",
        src: "Mana Cocoon",
        flags: { cocoon: 1, noPhysStatus: 1 },
        note:
          "Damage to them and their items drains Mana instead (Damage × " + (boosted(ST, "Mana Cocoon") ? 5 : 10) + ")"
      });
      return "Mana Cocoon on";
    }
  }
});
REG("Mana Drip", {
  order: 5,
  orders: { landed: 5.03 },
  landed(A, o, T, p) {
    if (!OFFR.concat(["SPELL"]).includes(p.type)) return;
    const n = fl((computeFor(A).stats.MR | 0) / (boosted(A, "Mana Drip") ? 2 : 4));
    if (n) {
      const g = manaGain(A, n);
      return "Mana Drip: +" + g.n + " Mana" + g.to;
    }
  }
});
const loanLocked = st =>
  ((st.trk || {}).loan | 0) > 0 && (st.cur.loanTurns | 0) >= 50 + (boosted(st, "Mana Loan") ? 5 : 0);
REG("Mana Loan", {
  order: 5,
  orders: { trackerUI: 5.01, "always.turnStart": 50.07 },
  // when Mana runs short, borrow the rest (max 10,000 owed)
  coverMana(st, o, c) {
    if (payWith() !== "MM" || loanLocked(st)) return false;
    const short = c - st.cur.mm;
    if (short <= 0) return true;
    if (trkGet(st, "loan") + short > 10000) return false;
    trkAdd(st, "loan", short);
    st.cur.mm += short;
    log("Mana Loan", "Borrowed " + short + " Mana (owed " + trkGet(st, "loan") + ")");
    return true;
  },
  trackerUI(st) {
    if (trkGet(st, "loan")) return `<button class="sm" data-a="loanRepay">Repay from Mana</button>`;
  },
  actions: {
    loanRepay() {
      const n = Math.min(ST.cur.mm, trkGet(ST, "loan"));
      ST.cur.mm -= n;
      trkAdd(ST, "loan", -n);
      log("Mana Loan", "Repaid " + n + " (owed " + trkGet(ST, "loan") + ")");
      commit();
    }
  },
  // unpaid debt (+5 turns each with Prodigious Spellslinger): MR to the debt after 10 / 20 turns, 5% Max HP True Damage
  // to the Main Body each turn after 30, other HP / Mana gains to the debt after 40 (by hand), no Mana use after 50
  always: {
    turnStart(st, notes) {
      if (trkGet(st, "loan") > 0) {
        const n0 = (st.cur.loanTurns = (st.cur.loanTurns | 0) + 1);
        const add = boosted(st, "Mana Loan") ? 5 : 0;
        const sc = computeFor(st),
          mr = sc.stats.MR | 0;
        const part = n0 >= 20 + add ? mr : n0 >= 10 + add ? fl(mr / 2) : 0;
        if (part > 0) {
          const n = Math.min(part, trkGet(st, "loan"), st.cur.mm);
          st.cur.mm -= n;
          trkAdd(st, "loan", -n);
          notes.push("Mana Loan (" + n0 + " turns owed): " + n + " MR goes to the debt");
        }
        if (n0 >= 30 + add) {
          const d = fl(sc.totalHPmax * 0.05);
          st.hp["Main Body"] = Math.max(0, sc.hpOf("Main Body") - d);
          notes.push("Mana Loan: " + d + " True Damage to the Main Body");
        }
        if (n0 >= 40 + add) notes.push("Mana Loan: all HP and Mana gained goes to the debt (by hand)");
        if (n0 >= 50 + add) notes.push("Mana Loan: anything that requires Mana is disabled");
      } else st.cur.loanTurns = 0;
    },
    actGate(st, key, spell) {
      if (spell && loanLocked(st)) return "Mana Loan: 50 turns in debt, anything that requires Mana is disabled";
    }
  }
});
REG("Marked", {
  spellFx: () => ({ flags: { marked: 1 }, note: "Offensive Rolls against them use d100 and ignore negative modifiers" })
});
REG("Material Alteration", {
  spell: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    const mat = ST.roll.itemOpt && MATERIALS[ST.roll.itemOpt] ? ST.roll.itemOpt : "Metal";
    addMod(o, { n: "Material Means", material: mat, spell: 1, replace: 1 });
    return itemName(o) + " becomes " + mat + " (" + MATERIALS[mat].d + ")";
  }
});
REG("Meditation", {
  // Max HP reductions (effects, and Anima's soul damage) are undone; lost HP stays lost
  ability: {
    cost: { AP: 2 },
    use: () => {
      const n = ST.temps.length;
      ST.temps = ST.temps.filter(
        t => !(t.mods && Object.entries(t.mods).some(([k, v]) => /^(HP|MaxHP)/.test(k) && +v < 0))
      );
      let a = 0;
      if (ST.cur.animaLoss) {
        for (const p in ST.cur.animaLoss) {
          if (ST.hpMax && ST.hpMax[p] != null) {
            ST.hpMax[p] += ST.cur.animaLoss[p];
            a += ST.cur.animaLoss[p];
          }
        }
        delete ST.cur.animaLoss;
      }
      return (
        "Max Total HP restored (" +
        (n - ST.temps.length) +
        " reductions removed" +
        (a ? ", +" + a + " Max HP from Anima" : "") +
        "); lost HP stays lost"
      );
    }
  }
});
REG("Meld", {
  ability: {
    ok: () =>
      TABS.some(t => /^Shadow of /.test(tabName(t)) && t.cur && t.id.name === "Shadow of " + tabName(ST))
        ? ""
        : "Needs your Shadow",
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && !isAlly(t, ST) && !fxFlag(t, "shadowless")),
        "opponent"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      addEffect(t, {
        name: "Meld",
        src: tabName(ST),
        unique: 1,
        flags: { resistStr: 50 },
        note:
          tabName(ST) +
          "'s Shadow can waste their AP or force their actions. Resistance 50+ resists each turn, 90+ cancels (+5 per failure)."
      });
      return "Shadow melds into " + tabName(t) + "'s Shadow";
    }
  }
});
REG("Miniaturize", {
  spell: (t, tier) => sizeShift(t, tier, -1)
});
REG("Moovement", {
  spellFx: () => ({
    dis: RED_DIS.slice(),
    flags: { puppet: 1, noMove: 1 },
    note: "Puppeted through the Milk they drank; no Physical Offensive Rolls, Evasion or moving. Struggle 50 at the start of each turn: in control for that turn"
  })
});
REG("Necromancy", {
  spell: t => {
    const c = computeFor(t);
    let n = 0;
    c.parts.forEach(p => {
      if (c.hpOf(p.n) <= 0) {
        t.hp[p.n] = 1;
        n++;
      }
    });
    t.side = sideOf(ST);
    const uk = Object.keys(BYKEY).find(k => BYKEY[k].n === "Undead");
    if (uk && !t.chars.some(o => o.key === uk))
      t.chars.push({ id: uid(), key: uk, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
    return tabName(t) + " rises as an Undead ally (" + n + " parts at 1 HP)";
  }
});
REG("Nurse", {
  ability: {
    ok: () => (trkGet(ST, "mj") ? "" : "No Milk Jugs"),
    ui: () => pickTab([ST].concat(TABS.filter(t => t !== ST)), "who") + numIn("MJ"),
    use: i => {
      const t = tabOf(i.t) || ST,
        n = Math.min(+i.n || 0, trkGet(ST, "mj"));
      if (n < 1) return false;
      if (!isAlly(t, ST) && t !== ST) {
        note("Feeding an opponent needs an Attack or Lewd Roll: roll it, then use Nurse when it lands.");
      }
      const free = boosted(ST, "Nurse") && (t === ST || (rangeBetween(ST, t) === "Near" && isAlly(t, ST)));
      if (!free && auto("abilityCost")) {
        if (ST.cur.ap < 1) {
          note("Nurse needs 1 AP.");
          return false;
        }
        ST.cur.ap--;
      }
      trkAdd(ST, "mj", -n);
      return mjFeed(ST, t, n) + (free ? " (0 AP, Maternal Symbol)" : "");
    }
  }
});
REG("Nympha: Corrupted", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  // the Violate Roll's strength is the damage potential (set when sent, Casting Modes don't change it)
  imbue: {
    rolls: ["VIO"],
    corrupt: 1,
    status: { n: "Thirsty", at: "Mouth" },
    land: p => "Nympha: slips past tightness / size limits; can't be challenged with a Violate Roll"
  }
});
REG("Nympha: Pure", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  imbue: {
    rolls: ["ATT"],
    status: { n: "Wet", at: "Main Body" },
    land: () => {
      const n = fxList(ST).length;
      ST.temps = fxList(ST).filter(e => !(e.mods && Object.values(e.mods).some(v => +v > 0)) && !e.sus);
      (ST.cur.sustain || []).slice().forEach(s => sustainCancel(ST, s.link, "Nympha"));
      return "Nympha: " + (n - ST.temps.length) + " bonuses and Sustained Spells washed away";
    }
  }
});
REG("Omni-Directional", {
  boostRules: { omniCheap: 1 },
  rules: { omniDirectional: 1 }
});
REG("Orgasmic Gasp", {
  order: 30,
  // the caster picks: Orgasm (a 56 result), Direct Ejaculation (51) or both
  rollUI(st, o, rtype, ts, R) {
    if (ts && ts.name === "Orgasmic Gasp")
      return `<div><label>Force</label>${sel(
        "roll.gasp",
        [
          ["56", "Orgasm (56)"],
          ["51", "Direct Ejaculation (51)"],
          ["both", "Both"]
        ],
        R.gasp || "56"
      )}</div>`;
  },
  // a Lewd Roll Spell, contested with Struggle; the Sensitivity Roll's result is set, not raised
  special: {
    spell: 1,
    roll: "LEW",
    def: ["STR"],
    replace: 1,
    info: () => ({ gasp: ST.roll.gasp || "56" }),
    land: p => {
      const L = p.gasp === "both" ? [56, 51] : [+p.gasp || 56];
      return L.map(n => {
        ST.cur.sensFixed = n;
        const t = sensAs(ST, p.zone || "P", 0, "Orgasmic Gasp from " + p.from);
        delete ST.cur.sensFixed;
        return t;
      }).join(" · ");
    }
  }
});
REG("Overcharged", {
  boostRules: { overchargeTop40: 1 },
  rules: { overcharged: 1 }
});
REG("Overflowing Vitality", {
  rules: { vitalityX2: 1 }
});
REG("Overwhelming Force", {
  // Lead Weight doubled: Evasion −25 more, Escape / Struggle +25 more; BPD ×4 (Lead Weight's ×2 included), Direct Damage taken ¼
  // the ¼ replaces Lead Weight's ½ (dmgTakenOnly); the Violate bonus doubles through Lead Weight's record (leadX2)
  spellFx: () => ({
    flags: { noMove: 1, moveBpd: 120, dmgTakenX: 0.25, dmgTakenOnly: 1, leadX2: 1 },
    mods: { EVA: -25, ESC: 25, STR: 25, "BPD*": 2 },
    note: "Lead Weight Evasion penalty and Escape / Struggle / Violate bonuses ×2, BPD ×4, Direct Damage taken ¼; can't move except by Teleportation / Exchange (unless BPD 120+)"
  })
});
REG("Pain To Pleasure", {
  // AOE / Omni casts bond every target
  spellMulti: 1,
  spell: bondSpell("Pain To Pleasure")
});
// Pasteurized Milk gives the Traits of whoever it came from (trk mjBy): pick a source with enough Milk, then one of their Traits
const pastNeed = () => (boosted(ST, "Pasteurization") ? 50 : 100);
const pastSources = () => {
  const B = mjBy(ST);
  return Object.keys(B).filter(id => B[id] >= pastNeed() && tabOf(id));
};
REG("Pasteurization", {
  // drinking costs 1 AP per 100 MJ
  ability: {
    cost: () => (ST.cur.inBattle ? { AP: Math.max(1, Math.ceil(pastNeed() / 100)) } : {}),
    ok: () => (pastSources().length ? "" : "Needs " + pastNeed() + " MJ of one character's Milk"),
    ui: () => {
      const L = [];
      pastSources().forEach(id => {
        const t = tabOf(id);
        t.traits.forEach(o => {
          const e = BYKEY[o.key];
          if (e && !o.copied) L.push([id + "|" + e.key, e.n + " (" + tabName(t) + "'s Milk)"]);
        });
      });
      return (
        pickTab([ST].concat(allies()), "who drinks") +
        (L.length
          ? sel("", L, "", 'class="abil-in" data-in="k" style="width:auto"')
          : '<span class="tiny muted">no Traits in the Milk held</span>')
      );
    },
    use: i => {
      const d = tabOf(i.t) || ST;
      if (!i.k) return false;
      const cut = i.k.indexOf("|"),
        src = i.k.slice(0, cut),
        key = i.k.slice(cut + 1),
        s = tabOf(src);
      if (!s || !BYKEY[key]) return false;
      const need = pastNeed();
      if ((mjBy(ST)[src] | 0) < need) {
        note("Not enough of " + tabName(s) + "'s Milk.");
        return false;
      }
      mjSpend(ST, need, src);
      d.traits.push({
        id: uid(),
        key,
        tier: 0,
        tier2: 0,
        v: 0,
        k: {},
        c: {},
        on: true,
        copied: "Pasteurization",
        free: true
      });
      return (
        tabName(d) +
        " drinks " +
        tabName(s) +
        "'s Milk and gains " +
        BYKEY[key].n +
        " until the battle ends (−" +
        need +
        " MJ)" +
        milkContact(d, s, true)
      );
    }
  }
});
REG("Perfect Fit", {
  spell: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    const s = ST.roll.itemOpt || "Enlarged";
    o.mods = (o.mods || []).filter(x => !(x && x.n === "Size Matters"));
    if (s !== "Normal") o.mods.push({ n: "Size Matters", size: s, spell: 1 });
    return itemName(o) + ": " + s;
  }
});
// the caster ticks the body parts (roll.paParts; none ticked: Chest), one piece per part, each costing the Spell's Mana
const paPicked = st => {
  const P = st.roll.paParts || {},
    L = CLOTH_PARTS.filter(p => P[p]);
  return L.length ? L : ["Chest"];
};
REG("Phantom Armor", {
  order: 20,
  rollUI(st, o, rtype, ts) {
    if (!ts || ts.name !== "Phantom Armor") return "";
    const P = st.roll.paParts || {};
    return `<div style="flex-basis:100%"><label>Phantom Armor pieces (${paPicked(st).length})</label><div class="flex small" style="flex-wrap:wrap;gap:4px 10px">${CLOTH_PARTS.map(p => chk("roll.paParts." + p, !!P[p], p)).join("")}</div></div>`;
  },
  castCost(st, o, c) {
    const ts = curTraitSpell();
    return ts && ts.name === "Phantom Armor" ? c * paPicked(st).length : c;
  },
  // CD 16 / 24 / 32 / 40 / 48 by tier (×2 with Prodigious Spellslinger); Damage Negation dice = CD ÷ 4
  spell: (t, tier) => {
    const cd = [16, 24, 32, 40, 48][tierIx(tier)] * (hasName(ST, "Prodigious Spellslinger") ? 2 : 1),
      P = paPicked(ST),
      n = P.length;
    for (const part of P) {
      t.clothes.push({
        id: uid(),
        name: "Phantom Armor (" + part + ")",
        layer: "Armor",
        style: "",
        w: 0,
        parts: { [part]: { cd, max: cd } },
        eq: true,
        mods: []
      });
    }
    return (
      tabName(t) +
      " gains " +
      n +
      " Phantom Armor piece" +
      (n > 1 ? "s" : "") +
      " (" +
      P.join(", ") +
      "; " +
      cd +
      " CD each, d" +
      fl(cd / 4) +
      " Damage Negation)"
    );
  }
});
REG("Phantom Pain", {
  order: 5,
  // once per turn a Resistance Roll against the Spell's original strength undoes it (+5 to the next try after each failure)
  always: {
    turnStart(st, notes) {
      fxList(st)
        .filter(x => x.flags && x.flags.phantom)
        .forEach(x => {
          const r = rollTotal(st, "RES"),
            tot = r.total + 5 * (x.fails | 0);
          if (tot >= (x.flags.phantomStr | 0)) {
            removeEffect(st, x.id);
            notes.push(x.name + ": shaken off (Resistance " + tot + ")");
          } else {
            x.fails = (x.fails | 0) + 1;
            notes.push(x.name + ": Resistance " + tot + " < " + x.flags.phantomStr);
          }
        });
    }
  },
  special: {
    spell: 1,
    roll: "CUR",
    def: ["RES"],
    replace: 1,
    land: p => {
      const part = p.part === "Main Body" ? "Head" : p.part;
      addEffect(ST, {
        name: "Phantom Pain: " + part,
        src: p.from,
        unique: 1,
        flags: { phantom: part, phantomStr: p.total },
        note:
          part + " acts as if at 0 HP. Resistance Roll once per turn against " + p.total + " to undo (+5 per failure)."
      });
      return part + " feels destroyed (Phantom Pain)";
    }
  }
});
REG("Polarity Charge", {
  spell: (t, tier) => chargeApply(t, ST.roll.polSign || "+", tsType(curTraitSpell()) === "AOE")
});
REG("Polarity Crash", {
  order: 5,
  // two opponents attracted to each other: damage by the distance they crossed
  chargeAttract(st, o, a, b, dist) {
    if (isAlly(a, st) || isAlly(b, st)) return;
    const d = { Near: 2, Far: 5, Distant: 20 }[dist] || 2;
    [a, b].forEach(x => {
      const xC = computeFor(x);
      x.hp["Main Body"] = Math.max(0, xC.hpOf("Main Body") - d);
    });
    return "Polarity Crash: " + d + " damage to both";
  }
});
REG("Polarity Cushion", {
  order: 5,
  // allies they attract keep their Evasion
  chargeCushion() {
    return true;
  }
});
REG("Polarity Scatter", {
  ability: {
    ui: () => pickTab([ST].concat(allies()), "bound character"),
    use: i => {
      const t = tabOf(i.t) || ST;
      const bs = Object.entries(t.boundBy || {})
        .filter(([l, b]) => b && t.bound[l])
        .map(([l, b]) => [l, tabOf(b.by)]);
      const ct = charged(t);
      if (!ct || !bs.length) return "needs a Charge and a binder";
      if (!bs.every(([, b]) => b && charged(b) && charged(b).sign === ct.sign)) {
        note("Every binder needs the same Charge.");
        return false;
      }
      bs.forEach(([l]) => {
        t.bound[l] = false;
        delete t.boundBy[l];
        if (t.boundStr) delete t.boundStr[l];
      });
      placeIn(t, "new");
      return tabName(t) + " repelled free of every bind";
    }
  }
});
REG("Portal Creation", {
  reaction: {
    has: () => hasName(ST, "Portal Creation"),
    when: p => OFFR.includes(p.type) || p.type === "SPELL",
    label: "Portal (two Barrier Rolls)",
    run: p => {
      const b1 = rollTotal(ST, "BAR"),
        b2 = rollTotal(ST, "BAR"),
        r1 = b1.total,
        r2 = b2.total;
      if (auto("barrierMana")) payMana(manaAdj(b1.raw + b2.raw, false)); // two Barrier Rolls (Mana Barrier dice and modifiers; Mana = the dice rolled) if((p.total|0)>=r1+r2) return {txt:"Portals "+r1+" + "+r2+" = "+(r1+r2)+": too slow, the hit still lands"};
      const A = tabOf(p.fromId);
      let x = "";
      if (A) {
        pushIncoming(A, ST, { type: p.type, label: "Portal: " + p.label, total: p.total, dmg: p.dmg, part: p.part });
        if (
          hasName(ST, "Portal Slice") &&
          !isRanged(p) &&
          p.type !== "SPELL" &&
          ST.cur.sliceTurn !== ST.cur.turn &&
          p.using
        ) {
          ST.cur.sliceTurn = ST.cur.turn;
          const pr = rnd(100) + rnd(100);
          A.hp[p.using] = 0;
          x = " · Portal Slice (" + pr + "): " + p.from + "'s " + p.using + " at 0 HP (lasting)";
        }
      }
      return { negate: 1, txt: "Portals " + r1 + " + " + r2 + ": redirected at " + p.from + x };
    }
  }
});
REG("Possession", {
  special: {
    roll: "VIO",
    ok: () => (hasName(ST, "Apparition") || fxNamed(ST, "Astral Projection") ? "" : "Needs Apparition"),
    replace: 1,
    land: p => {
      addEffect(ST, {
        name: "Possessed",
        src: p.from,
        unique: 1,
        flags: { resistStr: p.total, possessed: p.fromId },
        note:
          p.from +
          " controls their actions and can use their Traits. Resistance once per turn against " +
          p.total +
          " (+5 per failure)."
      });
      return "Possessed by " + p.from;
    }
  }
});
REG("Power Bomb", {
  order: 20,
  orders: { targets: 20.03 },
  // a Power-mode group Combat Spell also hits whoever is Far from that group (Holy: everyone)
  targets(st, o, L) {
    const R = st.roll;
    if (!(R.type.startsWith("SPELL:") && rollMode() === "group" && /Power/.test(R.spMode || ""))) return;
    const g = ENC.groups.find(x => x.id === R.vsGroup);
    const extra = TABS.filter(
      t =>
        t !== st &&
        !L.includes(t) &&
        (boosted(st, "Power Bomb") || (g && g.members.some(m => tabOf(m) && rangeBetween(tabOf(m), t) === "Far")))
    );
    return L.concat(extra);
  }
});
REG("Projection", {
  order: 20,
  orders: { targets: 20.04 },
  // these voice special rolls reach everyone they could (Near opponents, or everyone Near)
  targets(st, o, L) {
    const sr = curSR();
    if (
      rollMode() === "near" &&
      sr &&
      ["High-Pitched Shriek", "Hypnotic Suggestion", "Hypnagogic Tone", "Help Me"].includes(sr.name)
    )
      return TABS.filter(t => t !== st && (sr.aoe === "near" || !isAlly(t, st)));
  }
});
REG("Purge", {
  spell: (t, tier) => {
    const n = (TIER_PURGE[tier] || 40) * (boosted(ST, "Purge") ? 2 : 1),
      b = t.cur.pp;
    t.cur.pp = Math.max(0, b - n);
    return tabName(t) + " PP " + b + " → " + t.cur.pp;
  }
});
REG("Purify", {
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Minor",
  spell: t => {
    const h = sanitizeHit(t, "purify");
    if (h) return tabName(t) + h;
    const n = t.status.length + t.temps.filter(NEG_TEMP).length;
    t.status = [];
    t.temps = t.temps.filter(x => !NEG_TEMP(x));
    return tabName(t) + ": " + n + " effects removed";
  }
});
REG("Push & Pull", {
  spell: t => {
    if (holdsAny(t) || Object.values(t.bound || {}).some(Boolean) || Object.values(t.pen || {}).some(v => v > 0))
      return "can't move a Bound / Penetrated character or one holding someone";
    const same = groupOf(t) === groupOf(ST);
    placeIn(t, same ? "new" : (groupOf(ST) || {}).id);
    return tabName(t) + (same ? " pushed Far" : " pulled Near (grounded for 1 turn if Airborne)");
  }
});
REG("Rapid Fire", {
  boostRules: { rapidTwice: 1 },
  rules: { rapidFire: 1 }
});
const RED_DIS = ["EVA"].concat(ROLLSETS.PHYS);
REG("Red Strings", {
  order: 5,
  spellFx: () => ({
    dis: RED_DIS.slice(),
    flags: { puppet: 1, noMove: 1 },
    note: "The caster decides their actions; no Physical Offensive Rolls, Evasion, limb Spells or moving. Struggle 50 at the start of each turn: in control for that turn"
  }),
  // at the start of their turn: Struggle 50 to control their body this turn
  always: {
    turnStart(st, notes) {
      fxList(st)
        .filter(x => x.flags && x.flags.puppet)
        .forEach(x => {
          const tot = rollTotal(st, "STR").total,
            ok = tot >= 50;
          x.dis = ok ? [] : RED_DIS.slice();
          x.flags.noMove = ok ? 0 : 1;
          notes.push(x.name + ": Struggle " + tot + (ok ? " ≥ 50: in control this turn" : " < 50: still a puppet"));
        });
    }
  }
});
REG("Refresh", {
  order: 5,
  ability: {
    name: "Nurse (Refresh)",
    ok: () => (ST.status.some(s => s.name === "Lactating") ? "" : "Only while Lactating"),
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && isAlly(t, ST) && rangeBetween(ST, t) === "Near"),
        "ally who drinks"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      if (auto("abilityCost")) {
        if ((t.cur.ap | 0) < 1) {
          note(tabName(t) + " needs 1 AP.");
          return false;
        }
        t.cur.ap--;
      }
      const lost = sensManaLost(ST, "N", "Refresh (nursing)"),
        tC = computeFor(t);
      t.hp["Main Body"] = Math.min(tC.maxOf("Main Body"), tC.hpOf("Main Body") + lost);
      t.cur.mm += lost;
      return (
        tabName(t) +
        " drinks (1 AP): " +
        lost +
        " Mana lost to the Nipple Sensitivity Roll, +" +
        lost +
        " HP and Mana for them"
      );
    }
  },
  orders: { feedMilk: 5.01, trackerUI: 5.02 },
  // Milk Jugs they feed (or drink) restore that much HP and Mana and remove a Physical Status Effect per 25 (Holy: also −PP)
  feedMilk(by, o, t, n) {
    const tC = computeFor(t);
    const g = n * grantX(by, t);
    t.hp["Main Body"] = Math.min(tC.maxOf("Main Body"), tC.hpOf("Main Body") + g);
    t.cur.mm += g;
    const k = fl(n / 25);
    const gone = t.status
      .filter(x => (STATUS[x.name] || {}).t === "Physical")
      .slice(0, k)
      .map(x => x.name);
    t.status = t.status.filter(x => !gone.includes(x.name));
    if (boosted(by, "Refresh")) t.cur.pp = Math.max(0, t.cur.pp - n);
    return " · +" + g + " HP and Mana" + (gone.length ? ", removed " + gone.join(", ") : "");
  },
  trackerUI(st) {
    if (trkGet(st, "mj")) return `<button class="sm" data-a="mjDrink">Drink Milk (restore HP & Mana = MJ)</button>`;
  },
  actions: {
    mjDrink() {
      const n = trkGet(ST, "mj");
      if (!n) return;
      trk(ST).mj = 0;
      ST.hp["Main Body"] = Math.min(C.maxOf("Main Body"), C.hpOf("Main Body") + n);
      ST.cur.mm += n;
      if (boosted(ST, "Refresh")) ST.cur.pp = Math.max(0, ST.cur.pp - n);
      const k = fl(n / 25);
      const gone = ST.status
        .filter(s => (STATUS[s.name] || {}).t === "Physical")
        .slice(0, k)
        .map(s => s.name);
      ST.status = ST.status.filter(s => !gone.includes(s.name));
      log(
        "Refresh",
        "Drank " + n + " MJ: +" + n + " HP and Mana" + (gone.length ? ", removed " + gone.join(", ") : "")
      );
      commit();
    }
  }
});
REG("Replicate", {
  spell: () => {
    const { t, o } = pickItem();
    if (!o || o.name) return "choose an item (not clothing)";
    const c = JSON.parse(JSON.stringify(o));
    c.id = uid();
    c.eq = false;
    c.label = "Replica of " + itemName(o);
    addMod(c, { n: "Replica" });
    t.items.push(c);
    return c.label + " created (stats halved)";
  }
});
REG("Reroute", {
  order: 20,
  orders: { missed: 20.02 },
  // with Portal Creation: a Spell or ranged attack that was evaded can be sent back
  missed(A, o, p, k, T) {
    if ((p.type === "SPELL" || isRanged(p)) && hasName(A, "Portal Creation"))
      A.prompts.push({
        id: uid(),
        title: "Reroute",
        text: tabName(T) + " evaded your " + p.label + ". Reroute it back at them with two Barrier Rolls?",
        btns: [
          {
            label: "Reroute",
            fn: "reroute",
            arg: { t: TAB_ID(T), label: p.label, total: p.total, dmg: p.dmg | 0, type: p.type, part: p.part },
            cls: "primary"
          },
          { label: "No", fn: "none" }
        ]
      });
  },
  prompts: {
    reroute(a) {
      const t = tabOf(a.t);
      if (!t) return;
      const b1 = rollTotal(ST, "BAR"),
        b2 = rollTotal(ST, "BAR"),
        r = b1.raw + b2.raw;
      if (auto("barrierMana")) payMana(manaAdj(r, false));
      pushIncoming(t, ST, { type: a.type, label: "Rerouted " + a.label, total: a.total, dmg: a.dmg, part: a.part });
      log("Reroute", a.label + " rerouted at " + tabName(t) + " (portals " + r + " Mana)");
    }
  }
});
REG("Resize Convenience", {
  order: 20,
  // Embiggen / Miniaturize don't tear their clothing or drop their items
  resizeKeep(st, o, what) {
    return what === "all";
  }
});
REG("Reverse", {
  reaction: {
    when: p => OFFR.includes(p.type) || p.type === "SPELL",
    label: "Reverse (time)",
    run: p => {
      const spell = p.type === "SPELL" || !!p.textSpell;
      const tier = spell
        ? p.tier || "Moderate"
        : isRanged(p)
          ? TIERS5[Math.min(4, fl((p.total | 0) / 20.01))]
          : "Moderate";
      const c = manaAdj(pkCost(tier, "Single", "Normal", 0), true);
      if (auto("spellMana")) {
        if (!canPay(c)) {
          return { txt: "needs " + c + " Mana" };
        }
        payMana(c);
      }
      const A = tabOf(p.fromId);
      if ((spell || isRanged(p)) && A) {
        pushIncoming(A, ST, { type: p.type, label: "Reversed " + p.label, total: p.total, dmg: p.dmg, part: p.part });
        return { negate: 1, txt: "redirected back at " + p.from + " (−" + c + " Mana)" };
      }
      return { negate: 1, txt: "undone (−" + c + " Mana)" };
    }
  }
});
REG("Reverse Shadow Puppetry", {
  ability: {
    ok: () =>
      TABS.some(t => t.id.name === "Shadow of " + tabName(ST) && rangeBetween(ST, t) === "Near")
        ? ""
        : "Your Shadow must be Near",
    use: () => {
      const sh = TABS.find(t => t.id.name === "Shadow of " + tabName(ST));
      const L = sh && sh.roll && sh.roll.lastC;
      Object.keys(ST.bound || {}).forEach(l => {
        ST.bound[l] = false;
      });
      return (
        "Mimics the Shadow" +
        (L ? " (its last roll " + L.total + ")" : "") +
        ": bound parts freed, AP and Mana as the Shadow spent"
      );
    }
  }
});
REG("Reversed Fortune", {
  spellFx: () => ({ flags: { reverse: 1 }, note: "Their contests are reversed: wins become losses and vice versa" })
});
// a healing Spell cast at an Undead opponent: an Attack Roll they Challenge with Resistance or Struggle; the record's spellLand applies it
const undeadFoe = t => !!t && t !== ST && !isAlly(t, ST) && hasName(t, "Undead");
function sendAtUndead(t, name, extra) {
  const r = rollTotal(ST, "ATT");
  pushIncoming(
    t,
    ST,
    Object.assign(
      {
        type: "ATT",
        label: name + " (against Undead)",
        total: r.total,
        dmg: 0,
        def: ["RES", "STR"],
        textSpell: name,
        landBy: name
      },
      extra
    )
  );
  return name + " sent at " + tabName(t) + " as an Attack Roll (" + r.total + "): Resistance or Struggle to Challenge";
}
REG("Revive", {
  // against an Undead opponent: an Attack Roll; landed, they are Defeated outright
  spellLand(p) {
    C = computeFor(ST);
    C.parts.forEach(x => {
      ST.hp[x.n] = 0;
    });
    return "Revive: the Undead " + tabName(ST) + " is Defeated";
  },
  // parts at 0 back to 1 HP; a revived Heroine's PP goes down to 500
  spell: t => {
    if (undeadFoe(t)) return sendAtUndead(t, "Revive");
    const tC = computeFor(t);
    let n = 0;
    tC.parts.forEach(p => {
      if (tC.hpOf(p.n) <= 0) {
        t.hp[p.n] = 1;
        n++;
      }
    });
    const pp = n && t.id.type === "Heroine" && (t.cur.pp | 0) > 500;
    if (pp) t.cur.pp = 500;
    return tabName(t) + " revived (" + n + " parts at 1 HP" + (pp ? ", PP 500" : "") + ")";
  }
});
REG("Rewind", {
  order: 60,
  // snapshots of every sheet at the start of each of their turns (the last 6)
  turnStart(st) {
    const L = (REWIND[TAB_ID(st)] = REWIND[TAB_ID(st)] || []);
    L.push({ turn: st.cur.turn, data: JSON.stringify({ tabs: TABS.map(t => [TAB_ID(t), t]), enc: ENC }) });
    if (L.length > 6) L.shift();
  },
  spell: () => {
    const L = REWIND[TAB_ID(ST)] || [];
    if (ST.cur.rewound) return "already used this battle";
    if (L.length < 2) return "no earlier turn to return to";
    const s = L[L.length - 2];
    const d = JSON.parse(s.data);
    d.tabs.forEach(([id, obj]) => {
      const t = tabOf(id);
      if (t) {
        Object.keys(t).forEach(k => {
          if (k !== "uid") delete t[k];
        });
        Object.assign(t, obj);
      }
    });
    Object.assign(ENC, d.enc);
    ST.cur.rewound = 1;
    addEffect(ST, {
      name: "Rewind",
      src: "Rewind",
      unique: 1,
      turns: 1,
      flags: { clairvoyant: 1 },
      note: "Knows what's coming: actions against them are evaded, theirs are Unavoidable"
    });
    return "Time rewound to the start of turn " + s.turn;
  }
});
REG("Rigged", {
  spellFx: () => ({
    flags: { rigged: 1 },
    note: "Rolls other than ATT/LEW/GRA/VIO/CUR/EVA/ESC/STR/RES/Sensitivity always roll 1"
  })
});
REG("Rune Trap", {
  boostRules: { runeAllParts: 1 },
  special: { spell: 1, trap: 1, noDmg: 1 }
});
REG("Sacratus", {
  order: 20,
  orders: { "always.damaged": 20.02 },
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands
  imbue: {
    rolls: ["ATT"],
    maxStage: "Blemished",
    send: { noBar: 1, noEvaBonus: 1 },
    status: { n: "Dazzled", at: "Head" },
    land: (p, d) => "Sacratus: Evasion bonuses and Barriers ignored" + (unholy(ST) ? " · damage doubled" : "")
  },
  // imbued hits on a Fallen Magical Girl, Undead or Demonic deal double damage (×3 for a Sacratus user with Holy)
  always: {
    damaged(st, r, p) {
      if ((p.imbue || []).includes("Sacratus") && unholy(st)) {
        const A2 = tabOf(p.fromId);
        const again =
          A2 && boosted(A2, "Sacratus") && A2.traits.some(o => BYKEY[o.key] && BYKEY[o.key].n === "Sacratus");
        r.d *= again ? 3 : 2;
        r.txt += "Sacratus ×" + (again ? 3 : 2) + " · ";
      }
      return r;
    }
  }
});
REG("Schrödinger", {
  ability: {
    ok: () =>
      !(fxFlag(ST, "stealth") || fxFlag(ST, "invisible") || fxNamed(ST, "Stop"))
        ? "Only while unobserved (Invisible, Stealth, Stop…)"
        : TABS.some(t => ["Through The Veil", "Blind Savant", "Animal Ears", "Observant"].some(n => hasName(t, n)))
          ? "Someone can still perceive you"
          : "",
    ui: () =>
      sel(
        "",
        ENC.groups
          .filter(g => g !== groupOf(ST))
          .map(g => [g.id, groupLabel(g)])
          .concat([["new", "A new position"]]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      BC_VOLUNTARY++;
      try {
        placeIn(ST, i.k || "new");
      } finally {
        BC_VOLUNTARY--;
      }
      return "Moved for 0 AP while unobserved";
    }
  }
});
REG("Selective Casting", {
  order: 20,
  orders: { targets: 20.02, rollUI: 20.02 },
  boostRules: { selectiveFree: 1 },
  rules: { selectiveCasting: 1 },
  // Omni Magic Trait Spells: only opponents or only allies
  targets(st, o, L) {
    const R = st.roll,
      ts = curTraitSpell();
    const spell = R.type.startsWith("SPELL:") || !!ts;
    if (spell && rollMode() === "omni" && R.selCast && ts && !ts.key)
      return L.filter(t => (R.selCast === "ally" ? isAlly(t, st) : !isAlly(t, st)));
  },
  rollUI(st, o, rtype, ts, R) {
    if (ts && !ts.key && tsType(ts) === "Omni")
      return `<div><label>Selective Casting</label>${sel(
        "roll.selCast",
        [
          ["", "Everyone"],
          ["opp", "Opponents only"],
          ["ally", "Allies only"]
        ],
        R.selCast || ""
      )}</div>`;
  }
});
REG("Shadow Puppetry", {
  spell: t => {
    const c = newState();
    c.uid = uid();
    c.id.name = "Shadow of " + tabName(ST);
    c.side = sideOf(ST);
    c.id.type = ST.id.type;
    c.chars = JSON.parse(JSON.stringify(ST.chars.filter(o => BYKEY[o.key] && BYKEY[o.key].g === "Form")));
    TABS.push(migrate(c));
    const g = groupOf(ST);
    if (g) g.members.push(TAB_ID(c));
    const s = shadowOf(ST),
      free = regFirst("shadowFree", ST);
    if (s && !free)
      addEffect(s, {
        name: "Following",
        src: tabName(ST),
        flags: { follow: TAB_ID(ST) },
        note: "Bound to its Caster's position (Independence frees it)"
      });
    return "Shadow created (Physical Offensive Rolls only)" + (free || "");
  }
});
REG("Shadowless", {
  spell: t => {
    addEffect(t, {
      name: "Shadowless",
      src: tabName(ST),
      unique: 1,
      flags: { shadowless: 1 },
      note: "No Shadow: no Shadow Puppetry, can't be used for Darkness Dive; Incendium and Sacratus damage doubled"
    });
    return tabName(t) + " has no Shadow";
  }
});
REG("Share", {
  spell: bondSpell("Share")
});
REG("Sharing Is Caring", {
  ability: {
    cost: { AP: 1 },
    ui: () =>
      (boosted(ST, "Sharing Is Caring")
        ? pickTab(
            allies().filter(t => rangeBetween(ST, t) !== "Distant"),
            "Near or Far ally"
          )
        : pickTab(nearAllies(), "Near ally")) + numIn("Mana"),
    use: i => {
      const t = tabOf(i.t),
        n = Math.min(+i.n || 0, manaHave(ST));
      if (!t || n <= 0) return false;
      manaSpend(ST, n);
      const g = n * grantX(ST, t);
      t.cur.mm += g;
      return g + " Mana to " + tabName(t) + (g > n ? " (doubled)" : "");
    }
  }
});
REG("Shift Phase", {
  ability: {
    cost: { AP: 1 },
    ok: () => (ST.cur.phaseTurn === ST.cur.turn ? "Already switched this turn" : ""),
    ui: () =>
      sel(
        "",
        [
          ["blue", "Blue: immune to Spells"],
          ["red", "Red: immune to Physical"],
          ["off", "Off"]
        ].concat(
          boosted(ST, "Shift Phase") && !ST.cur.phaseInv ? [["inv", "Invincible for 1 turn (once per battle)"]] : []
        ),
        "blue",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      ST.cur.phaseTurn = ST.cur.turn;
      ST.temps = ST.temps.filter(t => t.name !== "Shift Phase");
      if (i.k === "off") return "Shift Phase off";
      if (i.k === "inv") {
        ST.cur.phaseInv = 1;
        addEffect(ST, {
          name: "Shift Phase",
          src: "Shift Phase",
          turns: 1,
          flags: { immunePhys: 1, immuneMagic: 1 },
          note: "Invincible this turn"
        });
        return "Invincible for 1 turn";
      }
      addEffect(ST, {
        name: "Shift Phase",
        src: "Shift Phase",
        flags: i.k === "blue" ? { immuneMagic: 1 } : { immunePhys: 1 },
        note: i.k === "blue" ? "Mode Blue: immune to Spells" : "Mode Red: immune to Physical"
      });
      return i.k === "blue" ? "Mode Blue" : "Mode Red";
    }
  }
});
REG("Shining Spirit", {
  rules: { noSpecialStatus: 1 }
});
REG("Shockwave", {
  order: 20,
  orders: { missed: 20.01 },
  // a sonic attack Evaded: Struggle against it or take half its damage
  missed(A, o, p, k, T) {
    if (!p.sonic || k !== "EVA") return;
    if (!rollCheck(T, "STR", p.total, "Shockwave")) {
      const d = fl((p.dmg | 0) / 2);
      const pt = C.parts.some(x => x.n === p.part) ? p.part : "Main Body";
      T.hp[pt] = Math.max(0, C.hpOf(pt) - d);
      return " · Shockwave: " + pt + " −" + d;
    }
    return " · Shockwave resisted";
  }
});
REG("Silence", {
  spellFx: () => ({ flags: { silenced: 1 }, note: "Can't use, and isn't affected by, the listed Voice abilities" })
});
REG("Singularity", {
  ability: {
    cost: { AP: 1 },
    toggle: () => !!fxNamed(ST, "Singularity"),
    use: () => {
      const o = fxNamed(ST, "Singularity");
      if (o) {
        removeEffect(ST, o.id);
        return "Singularity off";
      }
      addEffect(ST, {
        name: "Singularity",
        src: "Gravity Well",
        flags: { singularity: 1 },
        note: "Chronokinesis and Spatiokinesis Spells are delayed: Near 6, Far 4, Distant 2 turns"
      });
      return "Singularity active";
    }
  }
});
REG("Skilled Support", {
  rules: { secondFxRoll: 1 }
});
REG("Slow Heal", {
  // against an Undead opponent: an Attack Roll; landed, the healing becomes damage each turn, with that much PP gained
  spellLand(p) {
    const tier = p.healTier | 0;
    addEffect(ST, {
      name: "Slow Heal (Undead)",
      src: p.from,
      unique: 1,
      tick: { harm: HEALPCT[tier] },
      flags: { battleOnly: 1 },
      note: "−" + HEALPCT[tier] + "% of Max Total HP and that much PP at the start of every turn until the battle ends"
    });
    return "Slow Heal turned on the Undead: −" + HEALPCT[tier] + "% Max Total HP and PP every turn";
  },
  spellFx: (t, x) =>
    x && x.apply && undeadFoe(x.target)
      ? { skip: sendAtUndead(x.target, "Slow Heal", { healTier: tierIx(t) }) }
      : {
          tick: { heal: HEALPCT[tierIx(t)], physEvery: 2 },
          unique: 1,
          sustained: false,
          flags: { battleOnly: 1 },
          note:
            "Restores " +
            HEALPCT[tierIx(t)] +
            "% of Max Total HP at the start of every turn until the battle ends; one Physical Status Effect removed every second turn"
        }
});
REG("Sonic Boom", {
  // a Polemokinesis Combat Spell cast as Sonic Boom: d200 Attack (Smoke / unseen dice still change it), no dice modifiers, no Elemental Magic
  spellForm: {
    dice: 200,
    noMods: 1,
    noImbue: 1,
    dmgX: st => (hasName(st, "Amplify") ? 2 : 1),
    info: () => ({ sonic: 1, shatter: hasName(ST, "Defense Shatter") })
  }
});
REG("Soothing Aura", {
  order: 20,
  // Near Undead: a Resistance or Struggle Roll of 50+ each turn (whichever is better), or every body part takes the healing as damage, with that much PP
  always: {
    turnStart(st, notes) {
      if (!hasName(st, "Undead")) return;
      const src = TABS.find(t => t !== st && rangeBetween(st, t) === "Near" && fxNamed(t, "Soothing Aura"));
      if (!src) return;
      const e = fxNamed(src, "Soothing Aura"),
        pct = (e.tick && e.tick.heal) | 0;
      if (!pct) return;
      const c = computeFor(st),
        k = !c.dice.disabled.has("STR") && (c.dice.STR | 0) > (c.dice.RES | 0) ? "STR" : "RES";
      if (rollCheck(st, k, 50, "Soothing Aura")) {
        notes.push("Soothing Aura: resisted (" + RNAME[k] + " 50+)");
        return;
      }
      let pp = 0;
      c.parts.forEach(p => {
        const d = Math.ceil((c.maxOf(p.n) * pct) / 100);
        st.hp[p.n] = Math.max(0, c.hpOf(p.n) - d);
        pp += d;
      });
      st.cur.pp = Math.min(c.ppMax, (st.cur.pp | 0) + pp);
      notes.push("Soothing Aura (Undead): −" + pct + "% HP to every body part, +" + pp + " PP");
    }
  },
  spellFx: t => ({
    tick: { heal: HEALPCT[tierIx(t)], all: 1, physEvery: 2 },
    note:
      "Restores " +
      HEALPCT[tierIx(t)] +
      "% of each body part's HP at the start of every turn; Physical Status Effects removed every second turn"
  })
});
REG("Soul Absorption", {
  order: 5,
  orders: { landed: 5.05 },
  landed(A, o, T, p, dealt) {
    if (!(dealt > 0)) return;
    const e = fxNamed(A, "Soul Absorption");
    if (e) e.mods.HP = (e.mods.HP | 0) + dealt;
    else
      addEffect(A, {
        name: "Soul Absorption",
        src: "Soul Absorption",
        mods: { HP: dealt },
        note: "Max HP raised by Soul Absorption for this battle"
      });
    return "Soul Absorption: +" + dealt + " Max HP";
  }
});
REG("Soul Rend", {
  special: {
    spell: 1,
    def: ["RES"],
    replace: 1,
    land: () =>
      "Soul Rend: disable one Soul Characteristic of the caster's choice (switch it off under Characteristics)"
  }
});
REG("Space Lock", {
  special: {
    spell: 1,
    roll: "GRA",
    replace: 1,
    info: () => ({ slTier: tsTier(curTraitSpell()) }),
    land: p => {
      const s = { Minor: 20, Moderate: 40, Major: 60, Monumental: 80, Magnificent: 100 }[p.slTier] || 20;
      ST.bound[p.part] = true;
      (ST.boundStr = ST.boundStr || {})[p.part] = s;
      (ST.boundBy = ST.boundBy || {})[p.part] = { by: "", name: "Space Lock (" + p.from + ")" };
      return p.part + " locked in space (Bound Roll Strength " + s + "; nobody has to hold it)";
    }
  }
});
REG("Spaghettification", {
  ability: {
    cost: { AP: 1 },
    use: () => {
      const L = nearOf(ST);
      const w = L.concat([ST]).reduce((a, t) => a + (computeFor(t).weight | 0), 0) + L.length * 10;
      L.forEach(t => {
        const tC = computeFor(t);
        tC.parts.forEach(p => {
          t.hp[p.n] = Math.max(0, tC.hpOf(p.n) - w);
        });
      });
      return L.length
        ? w + " Direct Physical Damage to every body part of " + L.map(tabName).join(", ")
        : "nobody is Near";
    }
  }
});
REG("Static Burst", {
  rules: { staticBurst: 1 }
});
REG("Static Charge", {
  rules: { staticCharge: 1 }
});
REG("Stillness", {
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Moderate",
  spellFx: () => ({
    flags: { stillness: 1 },
    note: "Elemental / Special Status Effects, toxins and new roll penalties can't be applied"
  })
});
REG("Stop", {
  ability: {
    ok: () => (fxNamed(ST, "Stop") ? "Already active" : ""),
    use: () => {
      const c = 1000;
      if (auto("spellMana")) {
        if (!canPay(c)) {
          note("Stop needs 1000 Mana per activation.");
          return false;
        }
        payMana(c);
      }
      addEffect(ST, {
        name: "Stop",
        src: "Stop",
        unique: 1,
        turns: 1,
        flags: { clairvoyant: 1, immunePhys: 1, immuneMagic: 1 },
        note: "Time is stopped: actions against them fail, theirs succeed (immune: Apparition, Holy, Demonic, Chronokinesis, active Haste)"
      });
      return "Time stopped (−1000 Mana)";
    }
  }
});
REG("Suckle", {
  spell: t => {
    if (!t.status.some(s => s.name === "Lactating")) return tabName(t) + " isn't Lactating";
    const lost = sensManaLost(t, "N", "Suckle"),
      cov = zoneCovered(t, "B");
    if (cov)
      return (
        tabName(t) +
        " makes a Nipple Sensitivity Roll (−" +
        lost +
        " Mana), but the Breasts are covered: no Milk collected"
      );
    const n = lost * (boosted(ST, "Suckle") ? 2 : 1);
    if (n) mjGain(ST, n, TAB_ID(t));
    const mc = milkContact(ST, t, true);
    return tabName(t) + "'s Nipple Sensitivity Roll cost " + lost + " Mana: +" + n + " MJ" + mc;
  }
});
REG("Teleportation", {
  reaction: {
    dodge: 1,
    has: () => hasName(ST, "Teleportation"),
    when: p => OFFR.includes(p.type) && !p.top,
    label: "Teleport away",
    run: () => {
      const c = manaAdj(pkCost("Magnificent", "Single", "Normal", 0), true);
      if (auto("spellMana")) {
        if (!canPay(c)) return { txt: "needs " + c + " Mana" };
        payMana(c);
      }
      return { negate: 1, txt: "teleported out of the way (−" + c + " Mana)" };
    }
  },
  spell: t => {
    const same = groupOf(t) === groupOf(ST);
    if (t === ST) {
      return "teleported (choose the new position with Move)";
    }
    placeIn(t, same ? "new" : (groupOf(ST) || {}).id);
    return tabName(t) + " teleported " + (same ? "away" : "to " + tabName(ST));
  }
});
REG("Terra: Corrupted", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  // one extra Sensitivity Penalty Effect: the chart result for damage potential ÷ 2, no Sensitivity Roll and no PP
  imbue: {
    rolls: ["LEW"],
    corrupt: 1,
    status: { n: "Petrified", at: "any" },
    land: p => {
      const n = fl((p.dmgPot | 0) / 2);
      if (n < 1) return "Terra: no Sensitivity Penalty (damage potential " + (p.dmgPot | 0) + ")";
      ST.cur.sensFixed = n;
      ST.cur.sensNoPP = 1;
      const t = sensAs(ST, p.zone || "P", 0, "Terra: Corrupted");
      delete ST.cur.sensFixed;
      delete ST.cur.sensNoPP;
      return "Terra: Sensitivity Penalty Effect for " + n + " (" + t + ")";
    }
  }
});
REG("Terra: Pure", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  // a hit on the Main Body: damage dealt ÷ 5 Weight for 1 turn (stacks)
  imbue: {
    rolls: ["ATT"],
    status: { n: "Brittle", at: "any" },
    land: p => {
      if (p.part !== "Main Body") return "";
      const w = fl((p._dealt | 0) / 5);
      if (!w) return "";
      addEffect(ST, {
        name: "Terra weight",
        src: p.from,
        flags: { addWeight: w },
        turns: 1,
        note: "+" + w + " Weight for 1 turn"
      });
      return "Terra: +" + w + " Weight for 1 turn";
    }
  }
});
REG("Time Shift", {
  special: {
    spell: 1,
    roll: "CUR",
    def: ["RES"],
    replace: 1,
    ui: () =>
      `<div><label>Direction</label>${sel(
        "roll.shiftDir",
        [
          ["back", "Backwards"],
          ["fwd", "Forwards"]
        ],
        ST.roll.shiftDir || "back"
      )}</div>`,
    info: () => ({ dir: ST.roll.shiftDir || "back" }),
    land: p => {
      if (["Undead", "Avatar", "Immortal", "Apparition", "Holy", "Demonic"].some(n => hasName(ST, n)))
        return "Immune to Time Shift";
      addEffect(ST, {
        name: "Time Shift (" + (p.dir === "fwd" ? "Forwards" : "Backwards") + ")",
        src: p.from,
        unique: 1,
        flags: { resistStr: p.total },
        mods: { "HP/": 4, "MM/": 4 },
        dice: { ATT: 10, GRA: 10, LEW: 10, CUR: 10, VIO: 10, EVA: 10 },
        note: "Max HP and Mana quartered; Offensive and Evasion use d10 (special Characteristics react as written). Resistance once per turn (+5 per failure)."
      });
      return "Time Shifted " + (p.dir === "fwd" ? "forwards" : "backwards");
    }
  }
});
REG("Tri Elemental Mastery", {
  order: 5,
  imbueMax(st, o, v) {
    return Math.max(v, 3);
  },
  imbueCombo(st, o, ok, L) {
    return ok || elemSet(L, 3);
  }
});
REG("True Doll", {
  order: 5,
  // a copy Near the original that lasts 1 / 3 / 5 / 7 / 9 turns on a fixed 1 AP
  spell: (t, tier) => {
    const c = JSON.parse(JSON.stringify(t));
    c.uid = uid();
    c.incoming = [];
    c.log = [];
    c.prompts = [];
    c.id.name = "Doll of " + tabName(t);
    const n = tierIx(tier) * 2 + 1;
    c.cur.doll = n;
    c.cur.ap = 1;
    TABS.push(c);
    const g = groupOf(t);
    if (g) g.members.push(TAB_ID(c));
    return "Doll of " + tabName(t) + " created (" + n + " turn" + (n > 1 ? "s" : "") + ", 1 AP, no EP)";
  },
  always: {
    turnStart(st, notes) {
      if (st.cur.doll == null) return;
      st.cur.ap = 1;
      st.cur.doll--;
      if (st.cur.doll <= 0) {
        const c = computeFor(st);
        c.parts.forEach(p => (st.hp[p.n] = 0));
        delete st.cur.doll;
        notes.push("True Doll: it turns into goo (with its Items)");
      } else notes.push("True Doll: 1 AP, " + st.cur.doll + " turn(s) left");
    }
  }
});
REG("True Elemental Mastery", {
  order: 5,
  // the Pure six with Malignus, or the Corrupted six with Sacratus
  imbueMax(st, o, v) {
    return Math.max(v, 7);
  },
  imbueCombo(st, o, ok, L) {
    if (ok) return ok;
    const S = elemSplit(L);
    return (
      S.other.length <= 1 &&
      ((!S.corr.length && S.other.every(n => n === "Malignus")) ||
        (!S.pure.length && S.other.every(n => n === "Sacratus")))
    );
  }
});
REG("Twilight", {
  ability: {
    ok: () => (shadowOf(ST) ? "" : "Needs your Shadow"),
    use: () => {
      const s = shadowOf(ST);
      let n = 0;
      ST.traits.forEach(o => {
        const e = BYKEY[o.key];
        if (
          e &&
          e.b === "Magic" &&
          e.g !== "Umbrakinesis" &&
          /Spell/.test(e.meta || "") &&
          !s.traits.some(x => x.key === o.key)
        ) {
          s.traits.push({
            id: uid(),
            key: o.key,
            tier: o.tier | 0,
            tier2: 0,
            v: 0,
            k: {},
            c: {},
            on: true,
            copied: "Twilight",
            free: true
          });
          n++;
        }
      });
      s.cur.mm = ST.cur.mm;
      return "The Shadow can cast " + n + " of your Spells (Mana comes from you)";
    }
  }
});
REG("Unseen Danger", {
  spellFx: () => ({
    flags: { unseen: 1 },
    note: "Opponents defend against their Combat Spells with d10; attacking doesn't end Invisibility / Stealth"
  })
});
// Magic Trait Spells that resolve differently
REG("Unseen Hand", {
  magicPierce: "attack",
  order: 20,
  // Item Manipulation with Motionless Casting: any number of items, not on a limb, weightless; dropped by a successful Attack or Grapple on the Head
  heldSlots(st) {
    return hasName(st, "Motionless Casting") ? [{ slot: "Unseen Hand", multi: 1, dropOn: "Head", noWeight: 1 }] : [];
  },
  special: { spell: 1, dmg: x => fl((PK_BASE(x.tier) + C.stats.SD) * C.pdFactor), note: "Physical damage" }
});
REG("Ventus: Corrupted", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  // damage potential ÷ 10 Sensitivity Rolls without PP
  imbue: {
    rolls: ["LEW"],
    corrupt: 1,
    status: { n: "Airhead", at: "Head" },
    land: p => {
      const n = fl((p.dmgPot | 0) / 10);
      if (n < 1) return "Ventus: no extra Sensitivity Rolls (damage potential " + (p.dmgPot | 0) + ")";
      ST.cur.sensNoPP = 1;
      const t = sensAs(ST, p.zone || "P", 0, "Ventus: Corrupted", n);
      delete ST.cur.sensNoPP;
      return "Ventus: " + n + " Sensitivity Roll" + (n > 1 ? "s" : "") + " without PP (" + t + ")";
    }
  }
});
REG("Ventus: Pure", {
  // the Elemental imbue (specials.js IMBUE): rolls it can go on, what it does when the roll lands, status = its Elemental Status Effect
  imbue: {
    rolls: ["ATT"],
    flipPen: 1,
    status: { n: "Lightheaded", at: "Head" },
    land: () => "Ventus: targeting penalty became a bonus"
  }
});
REG("Void", {
  spellFx: () => ({
    dis: ["EVA"],
    flags: { noMove: 1, noTarget: 1, hidden: 1 },
    note: "Can't move, target or Evade; can't be targeted from outside"
  })
});
REG("Voodoo Karma", {
  spell: bondSpell("Voodoo Karma")
});
REG("Voodoo Protection", {
  spell: bondSpell("Voodoo Protection")
});
// Wall: a Barrier Roll (Mana Barrier dice and modifiers) sets its HP; it takes Offensive Rolls in the character's stead, and only
// Physical / Combat Spell damage wears it down. Mana Barrier Specialties work the Wall way (Elemental Absorption = Elemental Protection)
const wallSpec = (st, n) => advHas(st, "Mana Barrier", A => (A.spec || []).includes(n));
// the Wall protecting st: their own, or a Near ally's with Barrier Guardian
function wallFor(st) {
  const up = x => x.cur.wall && x.cur.wall.hp > 0;
  if (up(st)) return st;
  const g = groupOf(st);
  return g
    ? g.members.map(tabOf).find(x => x && x !== st && isAlly(x, st) && up(x) && wallSpec(x, "Barrier Guardian")) || null
    : null;
}
// the Wall comes down: cooldown 2 turns (1 with Energy Efficient Barrier, +extra), Barrier Refund returns its Mana
function wallBreak(O, extra) {
  const W = O.cur.wall;
  O.cur.wall = null;
  const cd = (wallSpec(O, "Energy Efficient Barrier") ? 1 : 2) + (extra | 0);
  O.cur.wallCD = O.cur.turn + cd;
  let t = "Wall destroyed (" + cd + "-turn cooldown)";
  if (W && W.mana && wallSpec(O, "Barrier Refund")) {
    const mx = computeFor(O).stats.MM;
    O.cur.mm = Math.min(Math.max(mx, O.cur.mm), O.cur.mm + W.mana);
    t += " · Barrier Refund: +" + W.mana + " Mana";
  }
  return t;
}
const WALL_ELEM = /^(Incendium|Fulgur|Glacialis|Terra|Ventus|Nympha)/;
REG("Wall", {
  order: 20,
  // every Offensive Roll is taken by Wall as it arrives (theirs, or a Barrier Guardian's); the reaction button stays for "by hand"
  always: {
    autoReact(st, p) {
      if (!wallFor(st) || !(OFFR.includes(p.type) || p.type === "SPELL")) return;
      const r = REGS.Wall.reaction.run(p);
      return Object.assign({ name: "Wall" }, r);
    }
  },
  reaction: {
    has: () => !!wallFor(ST),
    when: p => OFFR.includes(p.type) || p.type === "SPELL",
    label: "Wall takes it",
    run: p => {
      const O = wallFor(ST),
        W = O.cur.wall,
        by = O === ST ? "" : " (" + tabName(O) + "'s, Barrier Guardian)";
      if ((p.imbue && p.imbue.some(n => /Sacratus/.test(n))) || /Rune Trap/.test(p.label))
        return { txt: "bypasses Wall" };
      const A = tabOf(p.fromId),
        hurts = p.type === "ATT" || p.type === "SPELL",
        x = [];
      let d = !hurts ? 0 : hasName(O, "Shield Mastery") && pctOf(p) <= 0.2 ? 0 : p.dmg | 0;
      if (d && wallSpec(O, "Elemental Absorption") && (p.imbue || []).some(n => WALL_ELEM.test(n))) {
        d = fl(d / 2);
        x.push("Elemental Protection: Elemental damage halved");
      }
      W.hp -= d;
      if (W.hp <= 0 && wallSpec(O, "Shatter Resistant") && !W.held) {
        W.hp = 1;
        W.held = 1;
        x.push("Shatter Resistant: holds at 1 HP (once per Wall)");
      }
      const near = A && !isAlly(A, O) && rangeBetween(O, A) === "Near";
      // Counter Barrier: a chunk of Wall flies back at a Near attacker who damaged it (avoidable against the Wall's Barrier Roll)
      if (near && d > 0 && wallSpec(O, "Counter Barrier")) {
        pushIncoming(A, O, {
          type: "ATT",
          label: "Counter Barrier (chunk of Wall)",
          total: W.roll,
          dmg: d,
          part: computeFor(A).parts.some(x => x.n === O.cur.counterPart) ? O.cur.counterPart : "Main Body"
        });
        x.push("Counter Barrier: " + d + " damage sent at " + tabName(A));
      }
      // Bounce: a Near Physical Attack is reflected; unavoidable on the attacking body part, ranged ones can be avoided
      if (near && p.type === "ATT" && wallSpec(O, "Bounce")) {
        if (isRanged(p)) {
          pushIncoming(A, O, {
            type: "ATT",
            label: "Bounce (reflected " + p.label + ")",
            total: W.roll,
            dmg: p.dmg | 0,
            part: "Main Body"
          });
          x.push("Bounce: reflected at " + tabName(A));
        } else x.push("Bounce: " + hitTab(A, p.using || "Main Body", p.dmg | 0));
      }
      let t =
        "Wall" +
        by +
        " absorbs " +
        d +
        (hurts ? "" : " (only Physical / Combat Spell damage wears it down)") +
        " (" +
        Math.max(0, W.hp) +
        " HP left)";
      if (W.hp <= 0) t += " · " + wallBreak(O);
      return { negate: 1, txt: t + x.map(s => " · " + s).join("") };
    }
  },
  ability: {
    cost: { AP: 1 },
    ok: () => {
      if (ST.cur.wall) return wallSpec(ST, "Barrier Burst") ? "" : "Wall is already up";
      if ((ST.cur.wallCD | 0) >= ST.cur.turn) return "Cooldown: castable again on turn " + ((ST.cur.wallCD | 0) + 1);
      if (!C.dice.BAR) return "Can't make Barrier Rolls";
      const th = wallSpec(ST, "Energy Efficient Barrier") ? 50 : 100;
      return manaHave(ST) < th ? "Needs " + th + " Mana to start a Barrier Roll" : "";
    },
    ui: () =>
      ST.cur.wall
        ? '<span class="tiny muted">Barrier Burst at</span>' +
          sel(
            "",
            ENC.groups.map(g => [g.id, groupLabel(g)]),
            (groupOf(ST) || {}).id || "",
            'class="abil-in" data-in="k" style="width:auto"'
          ) +
          (wallSpec(ST, "Counter Barrier")
            ? '<span class="tiny muted">Counter Barrier aims at</span>' +
              sel(
                "cur.counterPart",
                ["Main Body", "Head", "Left Arm", "Right Arm", "Left Leg", "Right Leg"],
                ST.cur.counterPart || "Main Body"
              )
            : "")
        : wallSpec(ST, "Energy Efficient Barrier")
          ? sel(
              "",
              [
                ["50", "d50"],
                ["100", "d100"]
              ],
              "50",
              'class="abil-in" data-in="k" style="width:auto"'
            )
          : "",
    use: i => {
      const W = ST.cur.wall;
      // Barrier Burst: the Wall becomes an AOE Physical Attack, damage = its remaining HP; +1 turn of cooldown
      if (W) {
        const g = ENC.groups.find(x => x.id === i.k) || groupOf(ST);
        const T = (g ? g.members.map(tabOf) : []).filter(x => x && x !== ST && !isAlly(x, ST));
        if (!T.length) {
          note("No opponents in that group.");
          return false;
        }
        const r = rollTotal(ST, "ATT");
        T.forEach(t =>
          pushIncoming(t, ST, {
            type: "ATT",
            label: "Barrier Burst (Wall)",
            total: r.total,
            dmg: W.hp,
            part: "Main Body",
            wallBurst: 1
          })
        );
        return (
          "Barrier Burst: Attack " +
          r.total +
          ", " +
          W.hp +
          " damage at " +
          T.map(tabName).join(", ") +
          " · " +
          wallBreak(ST, 1)
        );
      }
      const dice = i.k === "100" ? 100 : C.dice.BAR,
        rr = C.rolls.BAR || {},
        raw = rnd(dice),
        total = Math.max(1, fl(raw * (rr.factor || 1)) + (rr.add | 0));
      const cost = auto("barrierMana") ? manaAdj(raw, false) : 0;
      if (cost) payMana(cost);
      const rp = hasName(ST, "Reinforced Protection"),
        hp = total * (rp ? 2 : 1);
      ST.cur.wall = { hp, max: hp, roll: total, mana: cost };
      return (
        "Wall: Barrier Roll d" +
        dice +
        " " +
        raw +
        (total !== raw ? " → " + total : "") +
        " · " +
        hp +
        " HP" +
        (rp ? " (Reinforced Protection ×2)" : "") +
        (cost ? " · −" + cost + " Mana" : "") +
        " (Offensive Rolls hit the Wall first)"
      );
    }
  },
  // while a Wall is up: no False Doll or Invisibility (Mana Barrier is closed off in the reaction chain)
  castBlock(st) {
    const ts = curTraitSpell();
    if (st.cur.wall && ts && /^(False Doll|Invisibility)$/.test(ts.name))
      return ts.name + " can't be used while Wall is Active";
  },
  // Barrier Burst landed: Penetration is disrupted and Grapple Rolls are disabled for 1 turn
  always: {
    afterHit(st, p) {
      if (!p.wallBurst) return;
      const h = holdsOf(st).pen;
      h.forEach(x => endPen(x.t, x.hole, "disrupted by Barrier Burst"));
      addEffect(st, { name: "Barrier Burst", src: p.from, dis: ["GRA"], turns: 1, note: "Can't make Grapple Rolls" });
      return "Barrier Burst: " + (h.length ? "Penetration disrupted, " : "") + "no Grapple Rolls for 1 turn";
    }
  }
});
REG("Weightless", {
  // Feather Weight's ±25 doubled (+25 / −25 on top)
  spellFx: () => ({
    mods: { EVA: 25, ATT: 25, LEW: 25, ESC: -25, STR: -25, "WC/": 4 },
    flags: { dmgTakenX: 4, dmgTakenOnly: 1 },
    note: "Feather Weight bonuses ×2 (Evasion / Attack / Lewd +50), Escape / Struggle penalties ×2 (−50), damage taken ×4, WC ÷4"
  })
});
REG("White Armoury", {
  ability: {
    cost: { AP: 1 },
    ui: () => numIn("MJ"),
    use: i => {
      const n = Math.min(+i.n || 0, trkGet(ST, "mj"));
      const v = boosted(ST, "White Armoury") ? n : fl(n / 2);
      if (v < 1) {
        note("Needs enough Milk Jugs for OD 1 (MJ ÷ 2).");
        return false;
      }
      trkAdd(ST, "mj", -n);
      giveItem(ST, "Weapon User", "Milk weapon (" + n + " MJ: damage & OD " + v + ")", { od: v });
      return "Milk weapon from " + n + " MJ (damage & OD " + v + ")";
    }
  }
});
REG("Wordless Connection", {
  spell: bondSpell("Wordless Connection")
});
REG("World Flow", {
  order: 5,
  orders: { imbueCost: 5.03 },
  imbueCost(st, o, c) {
    return c - 1;
  }
});
REG("Yin Yang Mastery", {
  order: 20,
  // Sacratus and Malignus together in one roll
  imbueMax(st, o, v) {
    return Math.max(v, 2);
  },
  imbueCombo(st, o, ok, L) {
    return ok || L.every(n => n === "Sacratus" || n === "Malignus");
  }
});
