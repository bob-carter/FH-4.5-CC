// ======================= REGISTRY: Physical Traits =======================
// One REG("Name", { … }) per entry, in alphabetical order. Slots and their arguments: see reg/core.js.
// Adoptive Muscle Memory: "it has been used at least Once": the Traits each character has used this session (an ability, a
// special roll or a Trait Spell; Passive Traits are always in use). Kept per tab id (not saved).
const TRAIT_SEEN = new Map();
function traitSeen(st, n) {
  if (!st || !n) return;
  const id = TAB_ID(st);
  if (!TRAIT_SEEN.has(id)) TRAIT_SEEN.set(id, new Set());
  TRAIT_SEEN.get(id).add(n);
}
const traitUsedBy = (t, e) => !/^Active/.test(e.meta || "") || !!(TRAIT_SEEN.get(TAB_ID(t)) || new Set()).has(e.n);
REG("Adoptive Muscle Memory", {
  order: 5,
  always: {
    abilityUsed: (st, e) => traitSeen(st, e && e.n),
    offensiveRoll: (st, key, sr) => traitSeen(st, sr && sr.name),
    spellCast: (st, n) => traitSeen(st, n)
  },
  // Dedicated Warrior (~Technique~): Can mimic and keep Two Physical Traits (one earlier copy kept)
  copyKeep(st, o, v, src) {
    return src === "Adoptive Muscle Memory" && dwFor(st, "Adoptive Muscle Memory") ? Math.max(v, 1) : v;
  },
  ability: {
    cost: { AP: 1 },
    ui: () => {
      const L = copyTraitOptions("Physical", 1);
      return L.length
        ? sel("", L, "", 'class="abil-in" data-in="k" style="width:auto"')
        : '<span class="tiny muted">no Physical Traits seen</span>';
    },
    use: i => (i.k ? copyTrait(i.k, "Adoptive Muscle Memory") : false)
  }
});
REG("Afterimage", {
  order: 20,
  // an AOE / Omni roll that reaches them: −10 per copy (no decoy roll)
  targeted(st, o, P) {
    const e = fxNamed(st, "Afterimage");
    if (!P.multi || !e || !(e.dolls > 0) || !(P.total > 0)) return;
    const x = 10 * e.dolls;
    P.total = Math.max(1, P.total - x);
    P.label += " (Afterimage −" + x + ")";
  },
  ability: {
    cost: {},
    ok: () =>
      C.parts.filter(p => /Leg|Snake/.test(p.n)).some(p => C.hpOf(p.n) <= 0 || ST.bound[p.n])
        ? "A Leg or the Snake Body is Bound or at 0 HP"
        : "",
    ui: () => numIn("copies", 1),
    use: i => {
      const n = Math.max(1, +i.n || 1),
        ap = dwFor(ST, "Afterimage") ? Math.ceil(n / 2) : n; // Dedicated Warrior (~Deception~): 1 AP per 2 Copies
      if (auto("abilityCost")) {
        if (ST.cur.ap < ap) {
          note("Afterimage needs " + ap + " AP.");
          return false;
        }
        ST.cur.ap -= ap;
      }
      addEffect(ST, {
        name: "Afterimage",
        src: "Afterimage",
        unique: 1,
        turns: 1,
        dolls: n,
        flags: { decoy: "keep", freeMove: 1 },
        note:
          n +
          " copies: a single-target roll at them rolls d" +
          (n + 1) +
          " first and only targets the Original on a 1 (then every copy goes); AOE / Omni: −" +
          10 * n +
          " to the roll"
      });
      return n + " copies for 1 turn" + (auto("abilityCost") ? " (−" + n + " AP)" : "");
    }
  }
});
REG("Alert", {
  rules: { alert: 1 }
});
REG("Ambush", {
  // Once per Opponent per Turn: the opponent they Ambushed (none listed: once this turn)
  ability: {
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && !isAlly(t, ST)),
        "the opponent ambushed"
      ),
    use: i => {
      const t = tabOf(i && i.t);
      if (!oncePerOpp(ST, "ambush", t ? TAB_ID(t) : ""))
        return "Ambush: already used against " + (t ? tabName(t) : "them") + " this turn";
      const n = dwFor(ST, "Ambush") ? 2 : 1; // Dedicated Warrior (~Deception~): Two Extra AP
      ST.cur.ap += n;
      return "+" + n + " AP this turn" + (t ? " (ambushed " + tabName(t) + ")" : "");
    }
  }
});
// Survival crafting (Ammo Run, Brown Bagger, Explosive Cook, Prepared Aid): during a Long Rest (after it: cur.repaired._long);
// Dedicated Warrior (~Survival~): during a Short Rest too, its Hostile Surroundings / Enemy Territory roll a 1 (Ammo Run: the roll
// must be a 1). cur.repaired.danger: the rest roll (restRoll)
function restCraft(n, strict) {
  const R = ST.cur.repaired;
  if (inBattle() || !R) return "Only during a Long Rest";
  if (R._long) return "";
  if (dwFor(ST, n) && (strict ? R.danger === 1 : !R.danger || R.danger === 1)) return "";
  return dwFor(ST, n)
    ? "A Short Rest only with " +
        (strict ? "a rest roll of 1" : "a rest roll of 1 in Hostile Surroundings / Enemy Territory")
    : "Only during a Long Rest";
}
REG("Ammo Run", {
  ability: {
    ok: () => restCraft("Ammo Run", true),
    ui: () => pickTab([ST].concat(allies()), "who") + numIn("how many", 10),
    use: i => {
      const t = tabOf(i.t) || ST;
      trkAdd(t, "ammo", Math.max(1, +i.n || 1));
      return tabName(t) + " +" + (+i.n || 1) + " Ammo";
    }
  }
});
REG("Aphrodisiac Breath", {
  // Near only; each exposure +10 / 20 / 30 / 40 PP and +5 / 10 / 15 / 20 to the next Sensitivity Roll; any exposure: Lewd / Violate force Oral Sensitivity for the battle
  special: {
    roll: "LEW",
    ok: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      return t && rangeBetween(ST, t) !== "Near" ? "The opponent must be Near" : "";
    },
    land: p => {
      if (bubbleOn(ST)) return "Aphrodisiac Breath: Negated (Purified Bubble)";
      const n = Math.min(4, (ST.cur.aphroBreath | 0) + 1);
      ST.cur.aphroBreath = n;
      const bx = tabOf(p.fromId) && dwFor(tabOf(p.fromId), "Aphrodisiac Breath") ? 2 : 1; // Dedicated Warrior (~Perversion~): Doubled
      const pp = 10 * n * bx * (noseyOn(ST) ? 2 : 1), // Nosey Snout: PP Gained Doubled
        sb = 5 * n * bx;
      ST.cur.pp = Math.min(C.ppMax, ST.cur.pp + pp);
      addEffect(ST, {
        name: "Aphrodisiac Breath",
        src: p.from,
        next: true,
        unique: 1,
        mods: { SEN: sb },
        note: "+" + sb + " to the next Sensitivity Roll (exposure " + n + ")"
      });
      if (!fxNamed(ST, "Aphrodisiac Breath (Oral)"))
        addEffect(ST, {
          name: "Aphrodisiac Breath (Oral)",
          src: p.from,
          unique: 1,
          flags: { oralSens: 1, battleOnly: 1 },
          note: "Lewd / Violate force Oral Sensitivity Rolls this battle"
        });
      const w = specialOnHit(ST, "Weakness", "Aphrodisiac Breath", p); // Base Mechanics: Weakness (ruling 2026-11-27)
      return (
        "Aphrodisiac Breath: +" +
        pp +
        " PP, next Sensitivity +" +
        sb +
        "; Lewd / Violate now force Oral Sensitivity Rolls" +
        (w ? " · " + w : "")
      );
    }
  }
});
REG("Aphrodisiac Fluid", {
  special: {
    roll: "LEW",
    land: p => {
      addEffect(ST, {
        name: "Aphrodisiac Fluid",
        src: p.from,
        unique: 1,
        // Dedicated Warrior (~Perversion~): a Resistance Roll against Double the Strength of the Original Roll
        flags: { aphroFluid: (p.total | 0) * (tabOf(p.fromId) && dwFor(tabOf(p.fromId), "Aphrodisiac Fluid") ? 2 : 1) },
        note:
          "Every Offensive / Reactionary Roll and Neutral Action forces a Non-Erotic Sensitivity Roll (−10) until a Resistance Roll of " +
          p.total +
          "+"
      });
      const gag = p.zone === "O" && wornRule(ST, "noConsumables");
      if (p.zone === "O" && !gag)
        addEffect(ST, {
          name: "Aphrodisiac Fluid (Oral)",
          src: p.from,
          unique: 1,
          flags: { oralSens: 1 },
          note: "Lewd / Violate force Oral Sensitivity Rolls this battle"
        });
      const w = specialOnHit(ST, "Weakness", "Aphrodisiac Fluid", p); // Base Mechanics: Weakness (ruling 2026-11-27)
      return (
        "Aphrodisiac Fluid absorbed" +
        (p.zone === "O" ? (gag ? " (not Orally: the " + gag + " blocks it)" : " (Oral)") : "") +
        (w ? " · " + w : "")
      );
    }
  }
});
REG("Armor Piercing Blow", {
  order: 20,
  rules: { armorPiercing: 1 },
  // a Physical Attack past Mana Barrier, Shields, Brace Yourself, Damage Negation, Cybernetics, Metallic Frame and Determined
  // (P.apb); part of its damage can go to the clothing over the part (roll.apbCloth, Chest / Stomach or Upper / Lower: roll.apbPart)
  send(st, o, P) {
    if (P.type !== "ATT" || P.textSpell) return;
    // what another effect already lets it past (kept if the target is immune to this Trait: Mana Barrier Resonate)
    if (P.noBar || (P.bypass || []).length) P.apbWas = { bar: !!P.noBar, by: P.bypass || [] };
    P.apb = 1;
    P.noBar = 1;
    P.bypass = [...new Set((P.bypass || []).concat(["Shield Bearer", "Brace Yourself"]))];
    if ((st.roll.apbCloth | 0) > 0) {
      P.apbCloth = st.roll.apbCloth | 0;
      P.apbPart = st.roll.apbPart || "";
    }
    P.label += " (Armor Piercing)";
  },
  rollUI(st, o, rtype) {
    if (rtype !== "ATT") return "";
    return `<div class="obox"><div class="ogl"><b>Armor Piercing Blow</b><span>part of the damage can go to clothing</span></div>
     <div class="orow"><span>To clothing</span>${num("roll.apbCloth", st.roll.apbCloth | 0, "s", 'min="0" aria-label="Damage to clothing"')}</div>
     <div class="orow"><span>Area</span>${sel(
       "roll.apbPart",
       [
         ["", "Chest / Upper"],
         ["Stomach", "Stomach"],
         ["Lower", "Lower"]
       ],
       st.roll.apbPart || "",
       'aria-label="Area"'
     )}</div></div>`;
  }
});
REG("Assassin", {
  rules: { assassin: 1 }
});
REG("Beastly Desire", {
  order: 5,
  orders: { landed: 5.07 },
  landed(A, o, T, p) {
    // Dedicated Warrior (~Perversion~): Two Additional Violate Rolls for Zero Action on their Next Turn
    if (!p.freeRoll && p.type === "VIO") {
      if (dwFor(A, "Beastly Desire")) freeNext(A, "VIO", "Beastly Desire");
      return freeNext(A, "VIO", "Beastly Desire");
    }
  }
});
REG("Blacksmith", {
  rules: { blacksmithX: 1 }, // Dedicated Warrior: its repair Roll counts double and can exceed Max (abilities.js Repair)
  ability: ABIL.Repair
});
REG("Blinding Draw", {
  rules: { blindingDraw: 1 }
});
REG("Block", {
  order: 5,
  // the defender picks the Arm / Tail / Tentacle (Legs with Battle Dancer; a Combat Spell too) or, against an Attack Roll (Attacks, Combat Spells), an equipped Item:
  // a Shield takes it as a won Shield Roll would (no Shield Roll, its Damage Negation once), another Item takes it and its limb a quarter
  reaction: {
    when: p => (OFFR.includes(p.type) && !p.multi) || (p.type === "SPELL" && !p.multi && !p.textSpell),
    label: "Block (limb / item)",
    run: p => {
      const c = computeFor(ST);
      const L = c.parts.filter(
        x => (/Arm|Tail|Tentacle/.test(x.n) || (/Leg/.test(x.n) && hasName(ST, "Battle Dancer"))) && c.hpOf(x.n) > 0
      );
      const I =
        p.type === "ATT" || p.type === "SPELL"
          ? ST.items.filter(
              o =>
                itemActive(o) &&
                heldReady(o) &&
                !(p.magNull && nullItem(o)) &&
                (itemIs(o, "shield") || (o.od ?? itemProps(BYKEY[o.key], o).od) > 0)
            )
          : [];
      if (!L.length && !I.length) return { txt: "nothing to block with" };
      ST.prompts.push({
        id: uid(),
        title: "Block",
        text: "Block " + p.from + "'s " + p.label + " with:",
        btns: I.map(o => ({
          label: itemName(o) + (o.slot && isHeldItem(o) ? " (" + o.slot + ")" : ""),
          fn: "blockWith",
          arg: { p: p.id, item: o.id }
        })).concat(L.map(x => ({ label: x.n, fn: "blockWith", arg: { p: p.id, part: x.n } })))
      });
      return { txt: "choose what blocks it, then Accept" };
    }
  },
  prompts: {
    blockWith(a) {
      const p = (ST.incoming || []).find(x => x.id === a.p);
      if (!p) return;
      // Dedicated Warrior (~Defense~): All Damage to Arms and Shields are Halved (Rounded Down)
      {
        const it = a.item && ST.items.find(o => o.id === a.item);
        if (dwFor(ST, "Block") && ((a.part && /Arm/.test(a.part)) || (it && itemIs(it, "shield")))) {
          p.dmg = fl((p.dmg | 0) / 2);
          p.label += " (Block ½)";
        }
      }
      p.cloth = null; // a roll aimed at clothing is redirected like any other: the clothing isn't hit (the user's rulings, 2026-11-05)
      if (a.item) {
        const it = ST.items.find(o => o.id === a.item);
        if (!it) return;
        p.blocked = itemName(it);
        p.blockItem = a.item;
        const lb = isHeldItem(it) ? slotParts(it.slot).find(x => C.parts.some(q => q.n === x)) : "";
        if (lb) p.part = lb;
        log(
          "Block",
          "blocked with " +
            itemName(it) +
            (itemIs(it, "shield")
              ? " (the Shield takes it: Damage Negation, OD, its limb ¼)"
              : " (it takes the damage" + (lb ? "; " + lb + " takes ¼" : "") + ")") +
            " · now Accept"
        );
      } else {
        p.part = a.part;
        p.blocked = a.part;
        log("Block", "redirected to " + a.part + " · now Accept");
      }
    }
  }
});
REG("Blue Blood", {
  order: 20,
  rules: { "brutal40:Bleed": 1 }, // Dedicated Warrior (~Brutality~): Bleed in the Top Forty Percent (effects.js physStatusLand)
  orders: { "always.turnStart": 20.01 },
  // Bleeding with an opponent who has it: −2 Mana and HP per turn
  always: {
    turnStart(st, notes) {
      if (
        st.status.some(s => s.name === "Bleed") &&
        TABS.some(t => t !== st && !isAlly(t, st) && hasName(t, "Blue Blood"))
      ) {
        st.cur.mm = Math.max(0, st.cur.mm - 2);
        st.hp["Main Body"] = Math.max(0, computeFor(st).hpOf("Main Body") - 2);
        notes.push("Blue Blood: −2 Mana and HP");
      }
    }
  }
});
REG("Brace Yourself", {
  reaction: {
    when: p =>
      OFFR.includes(p.type) &&
      !p.ignoreDN &&
      !p.apb &&
      !computeFor(ST).dice.disabled.has("EVA") &&
      !hasName(ST, "Indomitable"),
    label: "Brace Yourself (Struggle)",
    run: p => {
      const r = rollTotal(ST, "STR");
      // Dedicated Warrior (~Defense~): Up Percentage Reduction by +20%
      const cut = Math.min(
        1,
        pctMult(r.raw / r.dice, [0.8, 0.6, 0.4, 0.2, 0]) + (dwFor(ST, "Brace Yourself") ? 0.2 : 0)
      );
      p.dmg = (Math.round((p.dmg | 0) * (1 - cut) * 1000) / 1000) | 0;
      p.sensCut = cut;
      return {
        txt:
          "Struggle d" +
          r.dice +
          " = " +
          r.raw +
          ": −" +
          Math.round(cut * 100) +
          "% damage and Sensitivity result · now Accept the hit"
      };
    }
  }
});
REG("Breath Play", {
  order: 20,
  // Neck Bound: Evasion as if one Leg were Bound; a failed Evasion in the bottom 20% inflicts Stunted
  special: {
    roll: "GRA",
    part: "Neck",
    fixedPen: -40,
    replace: 1,
    land: p => {
      ST.bound.Neck = true;
      (ST.boundBy = ST.boundBy || {}).Neck = { by: p.fromId, name: p.from };
      addEffect(ST, {
        name: "Breath Play",
        src: p.from,
        mods: { "EVA/": 2 },
        flags: { choke: p.fromId, battleOnly: 1 },
        note: "Neck squeezed: Evasion as if one Leg were Bound; a Non-Erotic Sensitivity Roll each turn; −5 Offensive / Evasion / Resistance per turn after the first"
      });
      const x = specialOnHit(ST, "Stunted", "Breath Play", p); // any failed Reactionary Roll against the Grapple (ruling 2026-11-27)
      return "Neck Bound" + (x ? " · " + x : "");
    }
  },
  // each turn: a Non-Erotic Sensitivity Roll, −5 more per turn after the first (Attack disabled while Lifted); freed, the penalty fades 5 a turn
  always: {
    turnStart(st, notes) {
      const e = fxNamed(st, "Breath Play");
      if (!e) return;
      if (!e.freed && !st.bound.Neck) {
        e.freed = 1;
        e.mods = { OFF: e.pen | 0, EVA: e.pen | 0, RES: e.pen | 0 };
        e.dis = [];
        e.note = "Freed: the penalty fades by 5 a turn";
      }
      if (e.freed) {
        const x = Math.min(0, (e.pen | 0) + 5);
        e.pen = x;
        if (x >= 0) {
          removeEffect(st, e.id);
          notes.push("Breath Play: penalty gone");
        } else {
          e.mods = { OFF: x, EVA: x, RES: x };
          notes.push("Breath Play fading: " + x);
        }
        return;
      }
      e.n = (e.n | 0) + 1;
      if (e.n >= 2) {
        const by = tabOf(e.flags.choke); // Dedicated Warrior (~Perversion~): −10 Rolls instead of −5 per Turn
        e.pen = (by && dwFor(by, "Breath Play") ? -10 : -5) * (e.n - 1);
        e.mods = { "EVA/": 2, OFF: e.pen, EVA: e.pen, RES: e.pen };
        notes.push("Breath Play: " + e.pen + " Offensive / Evasion / Resistance");
      }
      e.dis = fxFlag(st, "lifted") ? ["ATT"] : [];
      st.prompts.push({
        id: uid(),
        title: "Breath Play",
        text: "Choked: make a Non-Erotic Sensitivity Roll.",
        btns: [
          { label: "Roll Non-Erotic Sensitivity", fn: "sensNE", cls: "primary" },
          { label: "Done by hand", fn: "none" }
        ]
      });
    }
  }
});
REG("Breathless Succession", {
  order: 30,
  // Dedicated Warrior (~Item Mastery~): +5 Offensive Roll when using Breathless Succession
  mods(st) {
    if (st.roll && st.roll.breathless && dwFor(st, "Breathless Succession"))
      return [["OFF", 5, "Breathless Succession (Dedicated Warrior)"]];
  },
  ability: {
    toggle: () => !!ST.roll.breathless,
    use: () => {
      ST.roll.breathless = !ST.roll.breathless;
      return ST.roll.breathless ? "All held items of the same roll type are used together (one AP)" : "Off";
    }
  }
});
REG("Brown Bagger", {
  ability: {
    ok: () => restCraft("Brown Bagger"),
    ui: () => pickTab([ST].concat(allies()), "who") + numIn("how many", 1),
    use: i => {
      const t = tabOf(i.t) || ST;
      trkAdd(t, "food", Math.max(1, +i.n || 1));
      return (
        tabName(t) +
        " +" +
        (+i.n || 1) +
        " Consumables" +
        (hasName(ST, "Gourmet Chef") ? " (two effects each)" : "") +
        (hatOn(ST, "Chef") ? " (Chef Hat: their Turn Durations are doubled)" : "")
      );
    }
  }
});
// the Characteristics and Traits a Riding Character needs to Target Opponents with Physical Actions
const CARRY_REACH = [
  "Prehensile Tail",
  "Multi-Tailed",
  "Prehensile Ponytail",
  "Weapon User",
  "Sharpshooter",
  "Vacuum Blast"
];
const carriedBy = t => {
  const c = fxNamed(t, "Carried");
  return (c && tabOf(c.flags.carriedBy)) || null;
};
const carryRiders = st => TABS.filter(t => t !== st && carriedBy(t) === st);
const carryForced = t => !!(fxNamed(t, "Carried") || { flags: {} }).flags.forced;
// riding a Mount by its Bridle (reg/item-pacification.js): the same effect, without Carry!'s own rules (its Evasion, reach and drops)
const onBridle = t => !!(fxNamed(t, "Carried") || { flags: {} }).flags.bridle;
// Dangerous Claws: Feet: "+1. Must be capable of becoming Airborne. Will Disable Battle Dancer"
const carryClaws = st => clawedFeet(st) && !clawFeetIn(st) && (elevOf(st) === "Airborne" || !!elevWays(st).Airborne);
// how many st can Carry (t: who is next); a Super Mini doesn't count unless the Carrier is one
function carryLimit(st, t, noClaws) {
  const sg = x => hasName(x, "Super Giant") || !!fxFlag(x, "bigMax");
  return sg(st) && sg(t)
    ? 1
    : 1 +
        (sg(st) ? 5 : 0) +
        (hasName(st, "Multi-Legged") ? (hasName(st, "Giant") ? 2 : 1) : 0) +
        (!noClaws && carryClaws(st) ? 1 : 0);
}
function carryWhy(st, t) {
  const sm = x => hasName(x, "Super Mini") || !!fxFlag(x, "miniMax"),
    sg = x => hasName(x, "Super Giant") || !!fxFlag(x, "bigMax");
  if (sm(st) && !sm(t)) return "A Super Mini can only carry Super Mini allies.";
  if (sg(t) && !sg(st)) return "Only another Super Giant can carry a Super Giant.";
  const lim = carryLimit(st, t);
  return !(sm(t) && !sm(st)) && carryRiders(st).length >= lim ? "Carry limit reached (" + lim + ")." : "";
}
function carryPut(st, t, forced) {
  addEffect(t, {
    name: "Carried",
    src: tabName(st),
    dis: forced ? ["EVA"] : [],
    flags: Object.assign({ carriedBy: TAB_ID(st) }, forced ? { forced: 1 } : {}),
    note: forced
      ? "Forced to ride " + tabName(st) + ": Evasion Disabled; 1 AP to get off (not while Bound)"
      : "Riding " + tabName(st) + ": uses their Evasion; moves with them, Position and Elevation Level"
  });
  if (rangeBetween(st, t) !== "Near") placeIn(t, (groupOf(st) || {}).id);
  if (elevOf(t) !== elevOf(st)) elevSet(t, elevOf(st), "Carry!");
  if (!isAlly(t, st)) terrOffer(t, "Carry!", st);
}
// "Opponents can be forcibly placed on the Character … with the use of the following": the ways st has for t now [[name, Mana]]
function carryForce(st, t) {
  const L = [],
    by = (e, k) => !!e && !!e.flags && e.flags[k] === TAB_ID(st),
    by2 = (x, n) => fxList(x).some(e => e.name === n && e.src === tabName(st)),
    mana = tier => manaAdj(pkCost(tier, "Single", "Normal", 0), true),
    free = !Object.values(t.bound || {}).some(Boolean) && !Object.values(t.pen || {}).some(v => v > 0) && !holdsAny(t);
  if (by(fxNamed(t, "Lifted"), "lifted")) L.push(["Lift", 0]);
  if (Object.entries(t.penBy || {}).some(([h, b]) => b && b.by === TAB_ID(st) && (t.pen[h] | 0) >= 6))
    L.push(["Stage 6 Penetration", 0]);
  if (by(fxNamed(t, "Honeyed Words"), "hwBy")) L.push(["Honeyed Words", 0]);
  if (hasName(st, "Hypnotic Suggestion") && by2(t, "Hypnotic Suggestion")) L.push(["Hypnotic Suggestion", 0]);
  ["Teleportation", "Exchange"].forEach(n => {
    if (!hasName(st, n) || !free || magicImmune(t, n, false)) return;
    const e = E.find(x => x.n === n && x.b === "Magic"),
      m = /Tier: (Minor|Moderate|Major|Monumental|Magnificent)/.exec((e && e.meta) || "");
    L.push([n, mana(m ? m[1] : "Monumental")]);
  });
  return L;
}
REG("Carry!", {
  order: 30,
  orders: { "always.actGate": 20.02, "always.dice": 91, "always.caps": 91 },
  always: {
    // Riding Character cannot Target Opponents with Physical Actions unless they possess one of CARRY_REACH
    actGate(st, key, spell, ts, T) {
      // Carrying one more with Clawed Feet Disables Battle Dancer
      if (
        !spell &&
        !ts &&
        /Leg/.test(st.roll.part || "") &&
        hasName(st, "Battle Dancer") &&
        carryRiders(st).length > 0 &&
        carryRiders(st).length > carryLimit(st, carryRiders(st)[0], true)
      )
        return "Battle Dancer is Disabled while their Clawed Feet Carry someone";
      if (spell || ts || !fxNamed(st, "Carried") || onBridle(st) || !["ATT", "GRA", "LEW", "VIO"].includes(key)) return;
      if (CARRY_REACH.some(n => hasName(st, n))) return;
      if (key === "LEW" && hasName(st, "Trick Riding")) return; // Trick Riding: Lewd Rolls without the need for Additional Traits
      // an Opponent forced onto the same Carrier: "without the restrictions of 'Carry!'"
      const by = carriedBy(st);
      if ((T || []).some(t => t !== st && !isAlly(t, st) && !(carryForced(t) && carriedBy(t) === by)))
        return "Carry!: while Riding, Physical Actions can't Target Opponents (needs a Prehensile Tail, Ponytail, Weapon User, Sharpshooter or Vacuum Blast)";
    },
    // "Characters Targeted by Offensive Rolls while Riding will use the Evasion Roll of the one being ridden upon"
    dice(st, D) {
      const by = !carryForced(st) && !onBridle(st) && carriedBy(st);
      if (!by || by === st || carriedBy(by) || hatOn(st, "Ranger")) return; // Ranger Hat: their own, then the Carrier's too
      const bD = computeFor(by).dice;
      D.EVA = bD.EVA;
      if (bD.disabled.has("EVA")) D.disabled.add("EVA");
      else D.disabled.delete("EVA");
      D.why.carry = "Evasion: " + tabName(by) + "'s (Riding)";
    },
    caps(st, C0) {
      const by = !carryForced(st) && !onBridle(st) && carriedBy(st);
      if (!by || by === st || carriedBy(by) || hatOn(st, "Ranger")) return;
      const r = computeFor(by).rolls.EVA;
      if (r) C0.rolls.EVA = Object.assign({}, r);
    },
    // forced to drop their Allies if their Evasion is Disabled or they are Defeated; an Ally is forced off by Knock Down
    sync(st) {
      const c = fxNamed(st, "Carried");
      if (!c || c.flags.bridle) return;
      const by = tabOf(c.flags.carriedBy);
      const why = !by
        ? "carrier gone"
        : !c.flags.forced && st.status.some(s => s.name === "Knock Down")
          ? "Knocked Down"
          : defeatedNow(by)
            ? tabName(by) + " Defeated"
            : !c.flags.forced && by !== st && compute(by).dice.disabled.has("EVA")
              ? tabName(by) + "'s Evasion Disabled"
              : "";
      if (why) {
        removeEffect(st, c.id);
        (st.log = st.log || []).unshift({ title: "Carry!", body: "Dropped: " + why, turn: st.cur.turn, t: Date.now() });
      }
    }
  },
  ability: {
    cost: () => ({ AP: hasName(ST, "Carry!") && dwFor(ST, "Carry!") ? 0 : 1 }), // Dedicated Warrior (~Movement~): 0 AP
    // "Getting off or on a Character with 'Carry!' will Cost 1 AP": for the Riders, with or without the Trait
    open: () => (!!fxNamed(ST, "Carried") && !onBridle(ST)) || carryOn(ST).length > 0,
    ok: () => (carryOpts().length ? "" : "nobody to Carry, set down or ride"),
    ui: () => sel("", carryOpts(), "", 'class="abil-in" data-in="k" style="width:auto"'),
    use: i => {
      const [m, id, how] = String(i.k || (i.t ? "put|" + i.t : (carryOpts()[0] || [""])[0])).split("|"),
        t = tabOf(id),
        c = m === "off" ? fxNamed(ST, "Carried") : t && fxNamed(t, "Carried");
      if (m === "off") {
        if (!c) return false;
        if (c.flags.forced && Object.values(ST.bound || {}).some(Boolean)) {
          note("Bound: they can't get off.");
          return false;
        }
        removeEffect(ST, c.id);
        return "Got off " + (c.src || "the Carrier");
      }
      if (!t) return false;
      if ((m === "down" || m === "put") && c && c.flags.carriedBy === TAB_ID(ST)) {
        removeEffect(t, c.id);
        return tabName(t) + " set down";
      }
      const [by, who] = m === "on" ? [t, ST] : [ST, t];
      const why = carryWhy(by, who);
      if (why) {
        note(why);
        return false;
      }
      if (m === "force") {
        const w = carryForce(ST, t).find(x => x[0] === how);
        if (!w) return false;
        if (w[1] && auto("spellMana")) {
          if (manaHave(ST) < w[1]) {
            note(how + " needs " + w[1] + " Mana.");
            return false;
          }
          manaSpend(ST, w[1]);
        }
        const an = clawAnchor(t, "Carry!");
        if (an) return an;
        carryPut(ST, t, true);
        return tabName(t) + " is forced to ride (" + how + (w[1] ? ", −" + w[1] + " Mana" : "") + "): Evasion Disabled";
      }
      carryPut(by, who);
      return m === "on" ? "Riding " + tabName(t) : tabName(t) + " is carried";
    }
  }
});
// the Near Allies with Carry! st can get on
const carryOn = st =>
  fxNamed(st, "Carried") ? [] : nearOf(st).filter(t => isAlly(t, st) && hasName(t, "Carry!") && nearReach(st, t));
function carryOpts() {
  const L = [];
  if (fxNamed(ST, "Carried") && !onBridle(ST))
    L.push(["off", "Get off " + (fxNamed(ST, "Carried").src || "the Carrier")]);
  if (hasName(ST, "Carry!")) {
    nearOf(ST)
      .filter(t => isAlly(t, ST) && nearReach(ST, t) && !carriedBy(t))
      .forEach(t => L.push(["put|" + TAB_ID(t), "Carry " + tabName(t)]));
    carryRiders(ST).forEach(t => L.push(["down|" + TAB_ID(t), "Set down " + tabName(t)]));
    // "Corruption Stage: Sinful Or Higher: Opponents can be forcibly placed on the Character"
    if (soCorrOK(ST))
      TABS.filter(t => t !== ST && !isAlly(t, ST) && !carriedBy(t)).forEach(t =>
        carryForce(ST, t).forEach(([n, m]) =>
          L.push([
            "force|" + TAB_ID(t) + "|" + n,
            "Force " + tabName(t) + " to ride (" + n + (m ? ", −" + m + " Mana" : "") + ")"
          ])
        )
      );
  }
  carryOn(ST).forEach(t => L.push(["on|" + TAB_ID(t), "Get on " + tabName(t)]));
  return L;
}
REG("Charge!", {
  rules: { charge: 1 }
});
REG("Cleave", {
  order: 20,
  rules: { "brutal40:Severed": 1 }, // Dedicated Warrior (~Brutality~): Severed in the Top Forty Percent (effects.js physStatusLand)
  orders: { "always.statusAdded": 20.02 },
  // an opponent is Severed: on the Head, Defeated (every Head with Multi-Headed)
  always: {
    statusAdded(st, n) {
      if (n === "Severed" && TABS.some(t => t !== st && !isAlly(t, st) && hasName(t, "Cleave")))
        st.prompts.push({
          id: uid(),
          title: "Cleave",
          text: "Was Severed placed on the Head? That Defeats them instantly (Multi-Headed: only once every Head is Severed).",
          btns: [
            { label: "Head: Defeated", fn: "cleaveYes", cls: "primary" },
            { label: "No", fn: "none" }
          ]
        });
    }
  },
  prompts: {
    // one Head Severed (0 HP) each time; Defeated once every Head is Severed (Multi-Headed: not before)
    cleaveYes() {
      // Detachable: Severed can't "Defeat the Character with Cleave if their Head is Detachable"
      if (detCan(ST, "Head"))
        return log("Cleave", "Detachable: " + (detachTo(ST, "Head") || "the Head is already off") + ", not Defeated");
      const heads = C.parts.filter(p => /Head/.test(p.n)).map(p => p.n);
      const done = (ST.cur.cleaved = (ST.cur.cleaved || []).filter(n => heads.includes(n) && C.hpOf(n) <= 0)); // a Head that has HP again is back
      const h = heads.find(n => !done.includes(n));
      if (h) {
        done.push(h);
        ST.hp[h] = 0;
      }
      if (heads.every(n => done.includes(n))) {
        ST.hp["Main Body"] = 0;
        log("Cleave", "Head Severed: Defeated" + (heads.length > 1 ? " (every Head Severed)" : ""));
      } else log("Cleave", h + " Severed: " + (heads.length - done.length) + " Head(s) left");
    }
  }
});
REG("Clit Play", {
  order: 5,
  rules: { clitPlay: 1 }, // Lewd Rolls Target Clits at any PP (encounter.js zoneBlock)
  orders: { send: 5.1 },
  send(st, o, P) {
    // Dedicated Warrior (~Perversion~): a +20 Modifier
    if (P.type === "LEW" && P.zone === "CT") P.sensBonus = (P.sensBonus | 0) + (dwFor(st, "Clit Play") ? 20 : 10);
  }
});
// Code Swap works on Cybernetics, Metallic Frame, R.A.P.E, Transformative Mech Suit, Power Armor (an item), Tool Conversion's
// War Trophy, Perverse Palladium (Robotification) or Battery Bitch (tcTechForm, reg/toolconv.js), a
// Cellphone, an Audio Recorder or a High Tech Item
const CODE_SWAP_ON = [
  "Cybernetics",
  "Metallic Frame",
  "Refined Automatonic Pacification Equipment (R.A.P.E)",
  "Transformative Mech Suit"
];
const codeSwapHas = st =>
  CODE_SWAP_ON.some(n => hasName(st, n)) ||
  !!tcTechForm(st) ||
  (st.items || []).some(o => {
    const e = BYKEY[o.key];
    return e && (e.s === "High Tech" || ["Power Armor", "Cellphone", "Audio Recorder"].includes(e.n));
  });
// the Traits it can swap: [[slot, label, the kind of Trait]]. An Enhanced Armory or Infused High Tech Item, Cellphone, Audio Recorder or
// Power Armor piece: the Trait it carries. Cybernetics, a Metallic Frame, R.A.P.E, a Mech Suit or a Tool Form: the character's own Traits
const codeTechItem = o => {
  const e = BYKEY[o.key];
  return !!e && (e.s === "High Tech" || ["Power Armor", "Cellphone", "Audio Recorder"].includes(e.n));
};
const codeOwn = st => CODE_SWAP_ON.some(n => hasName(st, n)) || !!tcTechForm(st);
function codeSlots(st) {
  const out = [];
  (st.items || [])
    .filter(codeTechItem)
    .concat((st.clothes || []).filter(c => paOf(c)))
    .forEach(o =>
      (o.mods || []).forEach(m => {
        if (!m || !["Enhanced Armory", "Malice Infused", "Miracle Infused"].includes(m.n)) return;
        ["trait", "trait2"].forEach(f => {
          const e = BYKEY[m[f]];
          if (e) out.push(["i|" + o.id + "|" + m.n + "|" + f, (o.parts ? o.name : itemName(o)) + ": " + e.n, e]);
        });
      })
    );
  const inPA = new Set((st.clothes || []).flatMap(c => (paOf(c) || {}).traits || []));
  (st.traits || []).forEach(o => {
    const e = BYKEY[o.key];
    if (e && ["Physical", "Magic"].includes(e.b) && (codeOwn(st) || inPA.has(o.key)))
      out.push(["t|" + o.id, "Trait: " + e.n, e]);
  });
  return out;
}
// what can take a Trait's place: a Physical or Magic Trait for one of those, a Curse or Blessing Trait of the same group for an Infused one
const codeFits = (a, b) => (a.b === "BCTrait" ? b.b === "BCTrait" && b.g === a.g : ["Physical", "Magic"].includes(b.b));
const codeN = st => (dwFor(st, "Code Swap") ? 2 : 1); // Dedicated Warrior (~Tech Savvy~): "Can Swap out Two Traits"
function codeSwapUI(st) {
  const L = codeSlots(st),
    u = st.ui.codeSwap || {};
  if (!L.length) return '<span class="tiny muted">No Trait on your Tech to swap yet</span>';
  return Array.from({ length: codeN(st) }, (_, i) => {
    const s = L.find(x => x[0] === (u["a" + i] || "")),
      f = s || L[0];
    return (
      sel(`ui.codeSwap.a${i}`, [["", "— swap out —"]].concat(L.map(x => [x[0], x[1]])), s ? s[0] : "") +
      entryGroupSelect(
        `ui.codeSwap.b${i}`,
        e => codeFits(f[2], e) && e !== f[2],
        u["b" + i] || "",
        "— for which Trait —"
      )
    );
  }).join("");
}
function codeSwapDo(st) {
  const L = codeSlots(st),
    u = st.ui.codeSwap || {},
    P = [];
  for (let i = 0; i < codeN(st); i++) {
    const s = L.find(x => x[0] === u["a" + i]),
      e = BYKEY[u["b" + i]];
    if (!s || !e) continue;
    if (P.some(x => x[0] === s || x[1] === e)) return (note("Pick two different Traits."), false);
    if (!codeFits(s[2], e)) return (note(e.n + " can't take the place of " + s[2].n + "."), false);
    if (s[0][0] === "t" && st.traits.some(o => o.key === e.key)) return (note("They have " + e.n + " already."), false);
    P.push([s, e]);
  }
  // their own Traits: each new one's Requirements, once the old ones are gone
  const own = P.filter(x => x[0][0][0] === "t"),
    gone = own.map(x => x[0][0].split("|")[1]),
    then = Object.assign({}, st, {
      traits: st.traits
        .filter(o => !gone.includes(o.id))
        .concat(own.map(([, e]) => ({ id: uid(), key: e.key, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true })))
    }),
    bad = own.find(([, e]) => reqUnmet(then, e));
  if (bad) return (note(bad[1].n + ": " + reqText(bad[1])), false);
  if (!P.length) return (note("Pick the Trait to swap out and the one that takes its place."), false);
  P.forEach(([s, e]) => {
    const [k, id, mod, f] = s[0].split("|");
    if (k === "i") {
      const m = st.items
        .concat(st.clothes || [])
        .find(o => o.id === id)
        .mods.find(x => x && x.n === mod);
      m[f] = e.key;
      m[f === "trait" ? "traitTier" : "trait2Tier"] = 0;
    } else {
      const o = st.traits.find(x => x.id === id),
        was = o.key;
      Object.assign(o, { key: e.key, tier: 0, tier2: 0, v: e.v ? e.v[1] : 0, k: {}, c: {} });
      delete o.adv;
      // one Integrated into Power Armor stays Integrated
      (st.clothes || []).forEach(c => {
        const p = paOf(c);
        if (p && p.traits) p.traits = p.traits.map(x => (x === was ? e.key : x));
      });
    }
  });
  delete st.ui.codeSwap;
  return P.map(([s, e]) => s[1] + " swapped for " + e.n).join(" · ");
}
REG("Code Swap", {
  ability: {
    // during a Long Rest or a Successful Short Rest (Technokinesis: any time) and only with something to swap on
    ok: () =>
      !codeSwapHas(ST)
        ? "Needs Tech to swap on (Cybernetics, Metallic Frame, a Mech, a High Tech Item …)"
        : !hasName(ST, "Technokinesis") && (inBattle() || !ST.cur.repaired)
          ? "Only during a Long Rest or a Successful Short Rest"
          : !inBattle() && ST.cur.repaired && ST.cur.repaired._code && !hasName(ST, "Technokinesis")
            ? "Already used this Rest"
            : "",
    ui: () => codeSwapUI(ST),
    // Technokinesis: the Spell Version (Monumental, Single-Target) can be Cast at Any Time
    cost: () =>
      inBattle() && hasName(ST, "Technokinesis")
        ? { MM: manaAdj(pkCost("Monumental", "Single", "Normal", 0), true) }
        : {},
    // Dedicated Warrior (~Tech Savvy~): Can Swap out Two Traits
    use: () => {
      const r = codeSwapDo(ST);
      if (r && ST.cur.repaired) ST.cur.repaired._code = 1;
      return r;
    }
  }
});
REG("Combat Pragmatist", {
  special: {
    roll: "ATT",
    ui: () => {
      const L = ST.items.filter(o => !o.dropped && BYKEY[o.key]);
      return `<div><label>Hit them with</label>${
        L.length
          ? sel(
              "roll.srItem",
              L.map(o => [o.id, (o.label || BYKEY[o.key].n) + " (W" + itemProps(BYKEY[o.key], o).w + ")"]),
              ST.roll.srItem || L[0].id
            )
          : '<input disabled value="no items">'
      }</div>`;
    },
    dmg: x => cpItemDmg(ST.items.find(i => i.id === ST.roll.srItem)),
    // Apothecary: "Characters with Combat Pragmatist can apply its Effects by Attacking Opponents with the Vial itself. This will
    // Destroy the Vial in the process though"
    info: () => {
      const v = ST.items.find(i => i.id === ST.roll.srItem && i.vial);
      return v ? { cpVial: v.vial } : {};
    },
    after: () => {
      const i = ST.items.findIndex(x => x.id === ST.roll.srItem && x.vial);
      if (i >= 0) ST.items.splice(i, 1);
    },
    land: p =>
      p.cpVial
        ? " · the Vial breaks on them: " + apoDrink(tabOf(p.cpVial.by) || tabOf(p.fromId) || ST, p.cpVial, ST)
        : ""
  }
});
// Combat Pragmatist: an Item used to hit (or thrown with Think Fast): BPD + twice its Weight, × the Physical Damage factor
function cpItemDmg(o) {
  const w = o ? itemProps(BYKEY[o.key], o).w : 0,
    e = o && BYKEY[o.key],
    // Dedicated Warrior (~Item Mastery~): doubled for Shields, Pacification Equipment and Unique Items
    x2 =
      e && dwFor(ST, "Combat Pragmatist") && (e.s === "Shields" || e.g === "Pacification Equipment" || o.unique)
        ? 2
        : 1;
  return fl((C.stats.BPD + Math.max(1, w * 2) * x2) * C.pdFactor);
}
// Physical, Combo Craft: the chart of Base → Craft Item Categories that combine (Base row: the Craft categories marked Yes).
// Item Shift or Material Alteration combine anything except Unique Items (the two casts of either Spell are not counted)
const COMBO_OK = {
  "Weapon": [
    "Weapon",
    "Shield",
    "Explosive",
    "Ordinary",
    "Supernatural",
    "High Tech",
    "Pacification Equipment",
    "Narrative",
    "Unique"
  ],
  "Shield": ["Weapon", "Shield", "Explosive", "Ordinary", "Supernatural", "High Tech", "Narrative", "Unique"],
  "Consumable": ["Consumable", "Explosive", "Medical", "Narrative"],
  "Explosive": ["Weapon", "Explosive", "Narrative"],
  "Medical": ["Consumable", "Explosive", "Medical", "Narrative"],
  "Ammo": ["Explosive", "Ammo", "Narrative", "Unique"],
  "Clothing": [
    "Weapon",
    "Shield",
    "Explosive",
    "Clothing",
    "Accessory",
    "Ordinary",
    "Supernatural",
    "High Tech",
    "Pacification Equipment",
    "Narrative",
    "Unique"
  ],
  "Accessory": [
    "Weapon",
    "Shield",
    "Explosive",
    "Accessory",
    "Ordinary",
    "Supernatural",
    "High Tech",
    "Narrative",
    "Unique"
  ],
  "Ordinary": [
    "Weapon",
    "Explosive",
    "Ordinary",
    "Supernatural",
    "High Tech",
    "Pacification Equipment",
    "Narrative",
    "Unique"
  ],
  "Supernatural": [
    "Weapon",
    "Explosive",
    "Ordinary",
    "Supernatural",
    "High Tech",
    "Pacification Equipment",
    "Narrative",
    "Unique"
  ],
  "High Tech": [
    "Weapon",
    "Explosive",
    "Ordinary",
    "Supernatural",
    "High Tech",
    "Pacification Equipment",
    "Narrative",
    "Unique"
  ],
  "Pacification Equipment": ["Weapon", "Explosive", "Pacification Equipment", "Narrative", "Unique"],
  "Narrative": [
    "Weapon",
    "Shield",
    "Consumable",
    "Explosive",
    "Medical",
    "Ammo",
    "Clothing",
    "Accessory",
    "Ordinary",
    "Supernatural",
    "High Tech",
    "Pacification Equipment",
    "Narrative",
    "Unique"
  ],
  "Unique": [
    "Weapon",
    "Shield",
    "Explosive",
    "Clothing",
    "Accessory",
    "Ordinary",
    "Supernatural",
    "High Tech",
    "Pacification Equipment",
    "Narrative"
  ]
};
function comboCat(o) {
  const e = BYKEY[o.key];
  if (!e) return "";
  if (o.explosive) return "Explosive"; // Egg Nuke: the Curse Egg has the Explosive Categorization
  if (o.unique) return "Unique";
  const s = e.s || "",
    g = e.g || "";
  if (/^Weapons/.test(s)) return "Weapon";
  if (/^Shields/.test(s)) return "Shield";
  if (/^Accessories/.test(s)) return "Accessory";
  if (["Consumable", "Explosive", "Medical", "Ammo", "Ordinary", "Supernatural", "High Tech"].includes(s)) return s;
  if (g === "Pacification Equipment" || g === "Narrative") return g;
  if (e.cloth || g === "Apparel") return "Clothing";
  return "";
}
// why a Base and a Craft Item can't combine, or ""
function comboBlock(st, a, b) {
  const ca = comboCat(a),
    cb = comboCat(b);
  if (!ca || !cb) return "";
  const shift = hasName(st, "Item Shift") || hasName(st, "Material Alteration");
  if (shift && ca !== "Unique" && cb !== "Unique") return "";
  return (COMBO_OK[ca] || []).includes(cb)
    ? ""
    : "A " + ca + " Base can't take a " + cb + " Craft Item (Combo Craft chart)";
}
// Stability. Held: combo.uses of combo.max; at 0 it "revert[s] back into the Base Item". Wearable: "upon having its ID reduced to Half or
// Below its Max Total" (Dedicated Warrior: at Zero ID)
function comboRevert(st, o) {
  const n = itemName(o);
  if (o.combo.label) o.label = o.combo.label;
  else delete o.label;
  delete o.combo;
  delete o.uses;
  return n + " falls apart, back into " + itemName(o);
}
function comboSpend(st, o) {
  if (!o.combo || !o.combo.max) return "";
  o.combo.uses = Math.max(0, (o.combo.uses | 0) - 1);
  return o.combo.uses ? " · " + o.combo.uses + " Combo use(s) left" : " · " + comboRevert(st, o);
}
const comboWorn = st => st.items.filter(o => o.combo && o.combo.max);
REG("Combo Craft", {
  order: 20,
  always: {
    // an Attack with a Held Combo Item is a use of it
    offensiveRoll(st, key) {
      const o = key === "ATT" && st.roll.weapon && st.items.find(x => x.id === st.roll.weapon);
      if (o && o.combo && o.combo.max) return comboSpend(st, o);
    },
    sync(st) {
      st.items.forEach(o => {
        if (!o.combo || o.combo.max || !o.combo.worn) return;
        const mx = itemProps(BYKEY[o.key], o).od,
          at = dwFor(st, "Combo Craft") ? 0 : fl(mx / 2);
        if (!mx || (o.od ?? mx) > at) return;
        (st.log = st.log || []).unshift({
          title: "Combo Craft",
          body: comboRevert(st, o),
          turn: st.cur.turn,
          t: Date.now()
        });
      });
    }
  },
  ability: {
    ok: () => (inBattle() || !ST.cur.repaired ? "Only during a Long Rest or a Successful Short Rest" : ""),
    ui: () => {
      const L = ST.items.filter(o => !o.combo && BYKEY[o.key]),
        spent = comboWorn(ST).some(o => o.combo.uses < o.combo.max);
      if (spent && !(ST.cur.repaired || {})._combo)
        return (
          sel(
            "",
            [["", "Restore every Combo Item's Uses (no new one this Rest)"]].concat(
              L.map(o => [o.id, "Base: " + itemName(o)])
            ),
            "",
            'class="abil-in" data-in="k" style="width:auto"'
          ) +
          sel(
            "",
            L.map(o => [o.id, "Craft: " + itemName(o)]),
            "",
            'class="abil-in" data-in="t" style="width:auto"'
          )
        );
      return L.length > 1
        ? sel(
            "",
            L.map(o => [o.id, "Base: " + itemName(o)]),
            "",
            'class="abil-in" data-in="k" style="width:auto"'
          ) +
            sel(
              "",
              L.map(o => [o.id, "Craft: " + itemName(o)]),
              "",
              'class="abil-in" data-in="t" style="width:auto"'
            )
        : '<span class="tiny muted">needs two items</span>';
    },
    use: i => {
      const a = ST.items.find(x => x.id === i.k),
        b = ST.items.find(x => x.id === i.t),
        rep = (ST.cur.repaired = ST.cur.repaired || {});
      // "Choosing to Restore their existing Combo Items will, however, prevent the Character from creating new ones during that Rest"
      if (!i.k) {
        const W = comboWorn(ST);
        if (!W.length || rep._combo) {
          note(rep._combo ? "Already done this Rest." : "No Combo Item with Uses.");
          return false;
        }
        W.forEach(o => (o.combo.uses = o.combo.max));
        rep._combo = "restored";
        return W.map(itemName).join(", ") + ": Uses Restored; no new Combo Item this Rest";
      }
      if (rep._combo === "restored") {
        note("Uses were Restored this Rest: no new Combo Item.");
        return false;
      }
      if (!a || !b || a === b) return false;
      if (a.combo || b.combo) {
        note("A Combo Item cannot be used in the creation of another Combo Item.");
        return false;
      }
      {
        const why = comboBlock(ST, a, b);
        if (why) {
          note(why + ".");
          return false;
        }
      }
      ST.items = ST.items.filter(x => x !== b);
      const held = isHeldItem(a),
        name = "Combo: " + itemName(a) + " + " + itemName(b);
      a.combo = { craft: b, label: a.label || "" };
      a.label = name;
      rep._combo = "made"; // and the other way round: one of the two a Rest
      if (!held) {
        a.combo.worn = 1;
        return a.label + " (Wearable: until its ID is at Half)";
      }
      a.combo.uses = a.combo.max =
        (comboCat(a) === "Explosive" ? 1 : Math.max(1, itemProps(BYKEY[a.key], a).w)) *
        (dwFor(ST, "Combo Craft") ? 2 : 1); // the Combo Item's Weight (Base + Craft); an Explosive Base: One Use; Dedicated Warrior: Uses Doubled
      return a.label + " (" + a.combo.uses + " uses)";
    }
  }
});
REG("Concealed Surprise", {
  rules: { concealedSurprise: 1 }
});
REG("Confused", {
  order: 20,
  rules: { "brutal40:Concussed": 1 }, // Dedicated Warrior (~Brutality~): Concussed in the Top Forty Percent (effects.js physStatusLand)
  orders: { "always.turnStart": 20.02 },
  // Concussed with an opponent who has it: d2, on a 2 they attack their own allies this turn
  always: {
    turnStart(st, notes) {
      if (
        st.status.some(s => s.name === "Concussed") &&
        TABS.some(t => t !== st && !isAlly(t, st) && hasName(t, "Confused"))
      ) {
        const r = rnd(2);
        notes.push(
          "Confused: d2 = " +
            r +
            (r === 2 ? ": attacks their own allies this turn (or wastes the turn)" : ": acts normally")
        );
        if (r === 2)
          addEffect(st, {
            name: "Confused",
            src: "Confused",
            unique: 1,
            turns: 1,
            note: "Must target allies with Offensive Rolls, or waste the turn"
          });
      }
    }
  }
});
REG("Cool Down", {
  rules: { coolDown: 1 }
});
REG("Counter Dodge", {
  rules: { counterDodge: 1 }
});
REG("Coward", {
  rules: { coward: 1 },
  order: 5,
  orders: { rxButtons: 5.02 },
  // hide behind a Near ally (2 AP; 1 AP with Dedicated Warrior)
  rxButtons(st, o, p) {
    const ap = dwFor(st, "Coward") ? 1 : 2;
    return TABS.filter(t => t !== st && isAlly(t, st) && rangeBetween(st, t) === "Near")
      .map(
        t =>
          `<button class="sm" data-a="incMove" data-id="${p.id}" data-to="${TAB_ID(t)}" data-k="coward">Hide behind ${esc(tabName(t))} (${ap} AP)</button>`
      )
      .join("");
  }
});
REG("Cracked", {
  order: 20,
  rules: { "brutal40:Broken": 1 }, // Dedicated Warrior (~Brutality~): Broken in the Top Forty Percent (effects.js physStatusLand)
  orders: { "always.statusAdded": 20.01 },
  // an opponent is Broken: on the Main Body, every AP cost doubles
  always: {
    statusAdded(st, n) {
      if (n === "Broken" && TABS.some(t => t !== st && !isAlly(t, st) && hasName(t, "Cracked")))
        st.prompts.push({
          id: uid(),
          title: "Cracked",
          text: "Was Broken placed on the Main Body? Then every AP cost is doubled while it lasts.",
          btns: [
            { label: "Main Body", fn: "crackedYes", cls: "primary" },
            { label: "No", fn: "none" }
          ]
        });
    }
  },
  prompts: {
    crackedYes() {
      addEffect(ST, {
        name: "Cracked",
        src: "Cracked",
        unique: 1,
        flags: { apX: 2 },
        note: "Broken Main Body: every AP cost is doubled"
      });
      log("Cracked", "AP costs doubled while the Main Body is Broken");
    }
  }
});
REG("Death Grip", {
  rules: { deathGrip: 1 }
});
REG("Deflect", {
  rules: { deflect: 1 }
});
REG("Determined", {
  order: 10,
  // once (twice with Dedicated Warrior) per battle: the count clears when the battle ends
  battleEnd(st) {
    delete st.cur.determined;
  },
  // the Main Body at 0 HP: survives on 1 HP once per battle
  defeat(st) {
    // Dedicated Warrior (~Defense~): twice per battle
    if ((st.cur.determined | 0) >= (dwFor(st, "Determined") ? 2 : 1) || st.cur._apb) return;
    st.cur.determined = (st.cur.determined | 0) + 1;
    st.hp["Main Body"] = 1;
    return " · Determined: survives on 1 HP (once per battle)";
  }
});
// Devious Trap, made of Items (ENC.traps, devious: 1, keep: 1): acts [{type, total, dmg, item, name, part, zone}] one per AP, hp / max the
// Total HP of its Items, dn the Damage Negation Dice a Shield gives it, victim the Opponent it works on, sprung once it has Activated.
// Its Items stay in its maker's list as stored "trap:" + its id, until they go on the Opponent or it is Destroyed
const DT_ROLLS = ["GRA", "LEW", "VIO", "ATT"];
const dtPE = o => BYKEY[o.key].g === "Pacification Equipment";
const dtRoll = o =>
  itemIs(o, "weapon") ? "ATT" : dtPE(o) ? DT_ROLLS.find(k => peRolls(BYKEY[o.key]).includes(k)) || "" : "";
// "Launcher | Roll Used: None" (the Doc of 2026-12-17): the R.O.C.K.E.T
const dtLauncher = o => BYKEY[o.key].n === ROCKET_N && !o.loaded;
const dtId = o => o.od ?? (itemProps(BYKEY[o.key], o).od || 0);
const dtItems = st =>
  st.items.filter(
    o =>
      BYKEY[o.key] &&
      !o.dropped &&
      !o.stored &&
      !isInteg(o) &&
      (itemIs(o, "shield") || dtLauncher(o) || !!dtRoll(o)) &&
      !(dtId(o) <= 0 && itemProps(BYKEY[o.key], o).od)
  );
const dtHere = st =>
  (ENC.traps || []).find(
    t =>
      t.devious &&
      t.owner === TAB_ID(st) &&
      t.group === (groupOf(st) || {}).id &&
      ((!t.sprung && t.turn === st.cur.turn) || !!t.spent)
  );
// a Launcher (tr.launch) sends the Trap's Restraints that are compatible with it (ROCKET_PE). It has no Roll of its own: what it sends
// is avoided as any R.O.C.K.E.T launch at a Far Opponent, with 70 or Greater (Any Defensive Options usable against Attack Rolls), and
// is Dropped where they were Targeted if they Succeed. Either way the Trap is Deactivated (tr.spent) "and will not Trigger again
// unless given more Restraint Pacification Equipment"
const dtRestraints = tr => {
  const O = tabOf(tr.owner);
  return tr.acts.filter(a => a.type === "GRA" && O && O.items.some(x => x.id === a.item && rocketPE(x)));
};
// every Restraint it sends leaves the Trap: f(the Item, its Action)
function dtSend(tr, f) {
  const O = tabOf(tr.owner),
    L = dtRestraints(tr);
  tr.acts = tr.acts.filter(a => !L.includes(a));
  tr.spent = 1;
  return L.map(a => {
    const x = O.items.find(y => y.id === a.item);
    O.items.splice(O.items.indexOf(x), 1);
    delete x.stored;
    return f(O, x, a);
  });
}
function dtRoll1(st, tr, o) {
  pushIncoming(
    st,
    tabOf(tr.owner) || st,
    Object.assign(
      {
        type: "ATT",
        total: Math.max(...tr.acts.map(a => a.total)),
        dmg: 0,
        def: ["EVA"],
        landBy: "Devious Trap",
        dtrap: tr.id
      },
      o
    )
  );
}
function dtLaunch(st, tr, fromG, toG) {
  if (tr.spent || toG === tr.group || !dtRestraints(tr).length) return "";
  if (relOf({ id: tr.group }, { id: toG }) !== "Far") return "";
  if (fromG === tr.group && elevOf(st) === "Grounded") return ""; // leaving its Position Triggers the Trap itself
  dtRoll1(st, tr, { label: "Devious Trap (Launcher)", dtlaunch: 1, total: 70, orGreater: 1, def: undefined });
  return "Devious Trap's Launcher triggered by " + tabName(st);
}
const DT_SPENT = "the Trap is Deactivated until given more Restraints";
const DT_AT = [
  ["", "where it goes"],
  ["Left Arm", "Left Arm"],
  ["Right Arm", "Right Arm"],
  ["Left Leg", "Left Leg"],
  ["Right Leg", "Right Leg"],
  ["Wings", "Wings"],
  ["Head", "Head"],
  ["z:O", "Oral"],
  ["z:N", "Nipples"],
  ["z:B", "Breasts"],
  ["z:P", "Pussy"],
  ["z:CT", "Clit"],
  ["z:CK", "Cock"],
  ["z:A", "Ass"]
];
// its Actions on t: every one when it Activates; "Only Actions tied to Attack, Lewd, and Violate Rolls can be done after the First Turn"
function dtGo(t, tr, first) {
  const O = tabOf(tr.owner) || t,
    say = [],
    atk = tr.acts.filter(a => a.type === "ATT" && a.dmg != null),
    put = o => pushIncoming(t, O, Object.assign({ dmg: 0, def: [], bypass: ["Shield Bearer"] }, o));
  // "Multiple Weapons can be used, adding to the Total Damage"
  if (atk.length) {
    put({
      type: "ATT",
      label: "Devious Trap (" + atk.map(a => a.name).join(", ") + ")",
      total: Math.max(...atk.map(a => a.total)),
      dmg: atk.reduce((s, a) => s + a.dmg, 0)
    });
    say.push("Attack");
  }
  tr.acts.forEach(a => {
    if (atk.includes(a) || (!first && a.type === "GRA")) return;
    const o = O.items.find(x => x.id === a.item),
      r = !o && a.type === "VIO" && (t.peApplied || []).find(x => x.src && x.src.id === a.item);
    if (!o && !r) return; // already placed on them, or gone
    const p = { type: a.type, label: "Devious Trap (" + a.name + ")", total: a.total };
    if (o) p.pe = { id: o.id, name: a.name, key: o.key, tape: 0 };
    else p.peIn = r.id;
    if (a.type === "GRA") p.part = a.part || "Left Arm";
    else p.zone = a.zone || "P";
    if (a.type === "VIO") {
      p.using = "Item: " + a.name;
      if (!first) p.def = ["STR"];
    }
    put(p);
    say.push(RNAME[a.type] + " (" + a.name + ")");
  });
  return say.length ? say.join(", ") : "";
}
function dtDmg(tr, d) {
  const n = tr.dn ? rnd(Math.max(1, fl(tr.max / 5))) : 0,
    x = Math.max(0, d - n);
  tr.hp = Math.max(0, tr.hp - x);
  const s =
    "Devious Trap −" + x + " OD (" + tr.hp + "/" + tr.max + ")" + (n ? ", its Shields negate " + Math.min(n, d) : "");
  return tr.hp > 0 ? s : s + " · " + dtBreak(tr);
}
// "Destroying a Trap will Drop All the Items used to create it, leaving them at 1 OD"
function dtBreak(tr) {
  const O = tabOf(tr.owner),
    L = O ? O.items.filter(o => o.stored === "trap:" + tr.id) : [];
  L.forEach(o => {
    delete o.stored;
    o.eq = false;
    o.dropped = true;
    o.od = 1;
  });
  ENC.traps = (ENC.traps || []).filter(x => x !== tr);
  return "Destroyed" + (L.length ? ": " + L.map(itemName).join(", ") + " dropped at 1 OD" : "");
}
// trapCheck (trackers.js): st enters or leaves its Position
function dtSpring(st, tr) {
  if (tr.victim === TAB_ID(st)) {
    delete tr.victim;
    return "Devious Trap: " + tabName(st) + " got away, it waits to be Triggered again";
  }
  if (!tr.acts.length || tr.spent) return "";
  dtRoll1(st, tr, { label: "Devious Trap" });
  return "Devious Trap triggered by " + tabName(st);
}
REG("Devious Trap", {
  order: 20,
  orders: { "always.turnStart": 20.32 },
  // Accept after the one Evasion Roll: it Activates
  spellLand(p) {
    const tr = (ENC.traps || []).find(x => x.id === p.dtrap);
    if (!tr) return "the Trap is gone";
    tr.sprung = 1;
    if (p.dtlaunch) {
      const s = dtSend(tr, (O, x, a) => {
        const at = a.part || "Left Arm";
        return rocketBind(
          O,
          ST,
          x,
          at,
          Object.keys(ROCKET_BIND).find(k => ROCKET_BIND[k].test(at))
        );
      });
      return "the Launcher sends: " + (s.join(" · ") || "nothing") + " · " + DT_SPENT;
    }
    tr.victim = TAB_ID(ST);
    return "Devious Trap Activated: " + dtGo(ST, tr, true);
  },
  always: {
    // "If the Opponent Succeeds, the Pacification Equipment is considered Dropped" at the Position where they were Targeted
    defended(st, p) {
      const tr = p && p.dtlaunch && (ENC.traps || []).find(x => x.id === p.dtrap);
      if (!tr) return;
      tr.sprung = 1;
      const L = dtSend(tr, (O, x) => rocketMissDrop(O, st, x, "launched, avoided"));
      return " · " + L.join(" · ") + " · " + DT_SPENT;
    },
    turnStart(st, notes) {
      (ENC.traps || []).forEach(tr => {
        if (!tr.devious || tr.victim !== TAB_ID(st)) return;
        if (tr.group !== (groupOf(st) || {}).id) return void delete tr.victim;
        const s = dtGo(st, tr, false);
        if (s) notes.push("Devious Trap: " + s);
      });
    },
    sync(st) {
      st.items.forEach(o => {
        if (/^trap:/.test(o.stored || "") && !(ENC.traps || []).some(t => "trap:" + t.id === o.stored)) delete o.stored;
      });
      (st.peApplied || []).forEach(r => {
        if (r.src && /^trap:/.test(r.src.stored || "")) delete r.src.stored;
      });
    },
    // "Traps can be Destroyed, but cannot be Targeted until they have Activated at least Once": on whoever it works on, or on anyone
    // at its Position while it works on nobody
    itemTargets(t) {
      const L = (ENC.traps || []).filter(
        tr => tr.devious && tr.sprung && (tr.victim ? tr.victim === TAB_ID(t) : tr.group === (groupOf(t) || {}).id)
      );
      return L.map(tr => ({
        id: "dtrap:" + tr.id,
        label: "Devious Trap (" + tr.hp + "/" + tr.max + " OD)",
        pen: 0,
        dropped: true
      }));
    },
    itemTargetHit(st, p) {
      const id = ((p.item || {}).id || "").match(/^dtrap:(.*)$/);
      if (!id) return;
      const tr = (ENC.traps || []).find(x => x.id === id[1]);
      if (!tr) return "The Devious Trap is no longer there";
      if (p.type !== "ATT" && !String(p.type).startsWith("SPELL")) return "Devious Trap: no effect";
      const x = (p.imbue || []).reduce((m, k) => m * ((IMBUE[k] && IMBUE[k].itemX) || 1), 1);
      return dtDmg(tr, fl((p.dmg | 0) * x));
    }
  },
  ability: {
    cost: { AP: 0 }, // 1 AP for each Item that makes a Roll, at least 1 AP for a Trap (user ruling 2026-12-16), in use
    ok: () => (dtItems(ST).length ? "" : "No Weapon, Shield or Pacification Equipment to make it of"),
    ui: () => {
      const tr = dtHere(ST);
      return (
        sel(
          "",
          dtItems(ST)
            .filter(o => !(tr && tr.launch && dtLauncher(o)))
            .map(o => [
              o.id,
              itemName(o) +
                (!dtRoll(o)
                  ? " (" + (dtLauncher(o) ? "Launcher" : "Shield") + ", " + (tr ? 0 : 1) + " AP)"
                  : " (" + RNAME[dtRoll(o)] + ", " + (tr && tr.pre ? 0 : 1) + " AP)")
            ]),
          "",
          'class="abil-in" data-in="w" style="width:auto"'
        ) +
        sel(
          "",
          DT_AT,
          "",
          'class="abil-in" data-in="at" style="width:auto" title="The Body Part its Pacification Equipment Targets"'
        ) +
        (tr
          ? `<span class="tiny muted">${tr.spent ? "Deactivated: give it more Restraints" : "adds to the Trap here"}: ${tr.acts.length} Action${tr.acts.length === 1 ? "" : "s"}${tr.launch ? ", a Launcher" : ""}, ${tr.hp} OD</span>`
          : "")
      );
    },
    use: i => {
      let o = dtItems(ST).find(x => x.id === i.w);
      if (!o) return false;
      if (terrNoTrap(ST)) {
        note(terrNoTrap(ST) + ".");
        return false;
      }
      const k = dtRoll(o),
        ln = !k && dtLauncher(o),
        shield = !k, // Roll Used: None (a Shield, the Launcher): it takes no AP of its own
        // Dedicated Warrior (~Item Mastery~): Two Items can be used per AP
        half = !shield && dwFor(ST, "Devious Trap") && ST.cur.dtHalf === ST.cur.turn,
        // a Trap costs at least 1 AP: a Shield or Launcher that starts one pays it, and it covers the first Item that makes a Roll (tr.pre)
        was = dtHere(ST);
      if (ln && was && was.launch) return false;
      if (was && was.spent && k !== "GRA") {
        note("The Trap is Deactivated: it needs Restraint Pacification Equipment.");
        return false;
      }
      if ((shield ? !was : !half && !(was && was.pre)) && auto("abilityCost")) {
        if ((ST.cur.ap | 0) < 1 && inBattle()) {
          note("Needs 1 AP.");
          return false;
        }
        ST.cur.ap = Math.max(0, (ST.cur.ap | 0) - 1);
      }
      if (!shield && dwFor(ST, "Devious Trap")) {
        if (half) delete ST.cur.dtHalf;
        else ST.cur.dtHalf = ST.cur.turn;
      }
      let tr = dtHere(ST);
      if (!tr) {
        placeTrap("Devious Trap", { devious: 1, keep: 1, turn: ST.cur.turn, acts: [], hp: 0, max: 0 });
        tr = ENC.traps[ENC.traps.length - 1];
      }
      if ((o.qty || 1) > 1) {
        o.qty--;
        o = Object.assign(JSON.parse(JSON.stringify(o)), { id: uid(), qty: 1 });
        ST.items.push(o);
      }
      const id = dtId(o) * (screwUp(ST) ? 2 : 1);
      tr.hp += id;
      tr.max += id;
      if (shield) {
        tr[ln ? "launch" : "dn"] = 1;
        if (!was) tr.pre = 1;
      } else if (!half) delete tr.pre;
      o.eq = false;
      o.stored = "trap:" + tr.id;
      if (ln) return itemName(o) + " set as the Trap's Launcher: " + tr.hp + " OD";
      if (!k)
        return itemName(o) + " protects the Trap: " + tr.hp + " OD, Damage Negation d" + Math.max(1, fl(tr.max / 5));
      delete tr.spent;
      const r = { total: Math.max(1, rollTotal(ST, k).total) * terrBuried(ST) }, // Buried Surprise
        at = i.at || "",
        e = BYKEY[o.key],
        dz = dtPE(o) && (peMeta(e).hole !== undefined ? INS_Z[insHoles(e)[0]] : "");
      tr.acts.push({
        type: k,
        total: r.total,
        dmg: dtPE(o) ? null : itemEPD(o),
        item: o.id,
        name: itemName(o),
        part: /^z:/.test(at) ? "" : at,
        zone: /^z:/.test(at) ? at.slice(2) : dz || ""
      });
      return (
        itemName(o) +
        " set in the Trap at " +
        groupLabel(groupOf(ST) || { id: "?" }) +
        ": " +
        RNAME[k] +
        " " +
        r.total +
        " · " +
        tr.acts.length +
        " Action(s), " +
        tr.hp +
        " OD"
      );
    }
  }
});
REG("Disposable Weapon", {
  rules: { disposeWeapon: 1 },
  ability: {
    ui: () => {
      const w = ST.items.filter(o => o.eq && BYKEY[o.key] && BYKEY[o.key].n === "Weapon User");
      return w.length
        ? sel(
            "",
            w.map(o => [o.id, o.label || "Weapon"]),
            "",
            'class="abil-in" data-in="w" style="width:auto"'
          )
        : '<span class="tiny muted">no weapon</span>';
    },
    use: i => {
      if (!i.w) return false;
      ST.cur.dispose = i.w;
      ST.roll.weapon = i.w;
      return "Next Attack with it: its EPD ×3, then it breaks";
    }
  }
});
REG("Drag!", {
  order: 20,
  // a voluntary move drags held opponents (BPD no higher than theirs) along (their Elevation too: reg/elevation.js elevCarry):
  // "Physically Dragging a Grounded Opponent to a Different Grounded Position will inflict 10 Physical Direct Damage to All Body Parts"
  companions(st) {
    if (computeFor(st).dice.disabled.has("EVA")) return;
    const out = [];
    const H = holdsOf(st);
    const L = new Set(H.bind.map(b => b.t));
    TABS.forEach(t => {
      if (
        Object.entries(t.boundBy || {}).length &&
        st.boundBy &&
        Object.values(st.boundBy).some(b => b && b.by === TAB_ID(t))
      )
        L.add(t);
    });
    L.forEach(t => {
      if (isAlly(t, st) || (computeFor(t).stats.BPD | 0) > (computeFor(st).stats.BPD | 0)) return;
      const an = clawAnchor(t, "Drag!", st);
      if (an) return void out.push(an);
      BC_VOLUNTARY++;
      try {
        placeInRaw(t, (groupOf(st) || {}).id);
      } finally {
        BC_VOLUNTARY--;
      }
      const gg = grounded(t) && grounded(st);
      if (gg) {
        const tC = computeFor(t);
        tC.parts.forEach(p => {
          t.hp[p.n] = Math.max(0, tC.hpOf(p.n) - 10);
        });
      }
      out.push(tabName(t) + " dragged along" + (gg ? " (10 damage to every body part)" : ""));
      // Dedicated Warrior (~Movement~): 5 Damage to any Appendages Binding them
      if (dwFor(st, "Drag!"))
        Object.entries(st.boundBy || {})
          .filter(([l, b]) => b && b.by === TAB_ID(t) && st.bound[l])
          .forEach(([l, b]) => {
            const tC = computeFor(t),
              part =
                (b.with && tC.parts.some(p => p.n === b.with) && b.with) ||
                (tC.parts.find(p => /Arm/.test(p.n)) || {}).n ||
                "Main Body";
            t.hp[part] = Math.max(0, tC.hpOf(part) - 5);
            out.push(tabName(t) + "'s " + part + " −5 (binding " + l + ")");
          });
    });
    return out;
  }
});
REG("Dress Malfunction", {
  rules: { dressPull: 1 },
  // a Lewd Roll that pulls a piece of clothing aside instead of damaging it (clothAccept: k.dress)
  special: {
    roll: "LEW",
    note: "pulls the clothing aside instead of damaging it (it keeps its CD; Armor can't be)",
    ok: () => {
      const t = rollTargets()[0];
      return t && !clothTargetParts(t).length ? "Nothing covers " + tabName(t) + ": no clothing to pull aside" : "";
    },
    // "Can be used to steal Items in an Opponent's Hidden Compartment if Character has Sticky Fingers and they Successfully
    // Target their Breasts": an item hidden in their cleavage (Hidden Compartment, o.hidden "cleavage") is taken on a landed Lewd
    // Roll at the Breasts, Equipped as Sticky Fingers allows
    ui: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      const L = t && hasName(ST, "Sticky Fingers") ? dressHidden(t) : [];
      return L.length
        ? `<div><label>Steal from the Hidden Compartment</label>${sel(
            "roll.srItem",
            [["", "— nothing —"]].concat(L.map(o => [o.id, itemName(o)])),
            L.some(o => o.id === ST.roll.srItem) ? ST.roll.srItem : ""
          )}</div>`
        : "";
    },
    info: () => (hasName(ST, "Sticky Fingers") && ST.roll.srItem ? { hcItem: ST.roll.srItem } : {}),
    land: p => {
      if (!p.hcItem) return "";
      const A = tabOf(p.fromId),
        o = dressHidden(ST).find(x => x.id === p.hcItem);
      if (!A || !o) return "";
      if (p.zone !== "B") return "Sticky Fingers: the Breasts weren't Targeted, nothing stolen";
      ST.items.splice(ST.items.indexOf(o), 1);
      delete o.hidden;
      o.eq = true;
      A.items.push(o);
      return "Sticky Fingers: " + itemName(o) + " stolen from the Hidden Compartment by " + p.from;
    }
  }
});
const dressHidden = t => (t.items || []).filter(o => o.hidden === "cleavage" && !o.dropped && BYKEY[o.key]);
// Dressed For The Occasion: a piece of Clothing in the Inventory for a completely new one, with a Stunning Style if they want one;
// Dedicated Warrior (~Style~): "New Clothing can be given One Additional Modification"
const dressMods = c =>
  ITEMMODS.filter(m => m.n !== "Stunning Style" && MODS[m.n] && modEligible(m.n, itemKind(c))).map(m => m.n);
const dressNew = i => {
  const p = CLOTHES[+i];
  if (!p || i === "" || i == null) return null;
  const parts = {};
  for (const x in p.parts) parts[x] = { cd: p.parts[x], max: p.parts[x] };
  return { id: uid(), name: p.n, layer: p.layer, w: WEIGHTS[p.w] || 0, parts, eq: false, desc: p.d, mods: [] };
};
function dressUI(st) {
  const L = st.simpleCloth ? [] : (st.clothes || []).filter(c => c.layer !== "Armor"),
    u = st.ui.dress || {},
    c = dressNew(st.ui.clothPick);
  if (!L.length) return '<span class="tiny muted">No Clothing in the Inventory to swap</span>';
  return (
    sel(
      "ui.dress.old",
      [["", "— swap out —"]].concat(L.map(x => [x.id, x.name + (x.eq ? " (worn)" : "")])),
      u.old || ""
    ) +
    clothPresetSelect() +
    sel("ui.dress.style", [["", "— no Stunning Style —"]].concat(Object.keys(STYLES).map(k => [k, k])), u.style || "") +
    (dwFor(st, "Dressed For The Occasion") && c
      ? sel("ui.dress.mod", [["", "— no other Modification —"]].concat(dressMods(c).map(n => [n, n])), u.mod || "")
      : "")
  );
}
function dressSwap(st) {
  const u = st.ui.dress || {},
    i = (st.clothes || []).findIndex(c => c.id === u.old),
    c = dressNew(st.ui.clothPick);
  if (i < 0 || !c) return (note("Pick the Clothing to swap out and the new piece."), false);
  const was = st.clothes[i];
  if (STYLES[u.style]) c.mods.push({ n: "Stunning Style", style: u.style });
  if (u.mod && dwFor(st, "Dressed For The Occasion") && dressMods(c).includes(u.mod))
    c.mods.push(Object.assign({ n: u.mod }, (MODS[u.mod] || {}).defaults || {}));
  c.noCost = was.noCost || !!c.mods.length; // the Trait gives its Modifications: no Points
  st.clothes[i] = c;
  if (was.eq) {
    c.eq = true;
    clothEnforce(i, "add");
  }
  delete st.ui.dress;
  st.ui.clothPick = "";
  return (
    was.name + " swapped for " + c.name + (c.mods.length ? " (" + c.mods.map(m => m.style || m.n).join(", ") + ")" : "")
  );
}
REG("Dressed For The Occasion", {
  ability: {
    ok: () => (inBattle() || !(ST.cur.repaired || {})._long ? "Only during a Long Rest" : ""),
    // Dedicated Warrior (~Style~): New Clothing can be given One Additional Modification
    ui: () => dressUI(ST),
    use: () => dressSwap(ST)
  }
});
// the two Mana Battery modes, as the effect on t (the Trait's toggle, and their Technokinesis Spell version)
const TECH_FX = {
  "Energy Conserver": () => ({
    name: "Energy Conserver",
    src: "Energy Conserver",
    flags: { batteryX: 0.5 },
    note: "Mana Battery costs halved"
  }),
  "Nitro Charge": t => {
    const pa =
      t.items.some(x => x.eq && /Power Armor/.test(itemName(x))) ||
      t.items.some(x => x.eq && (x.mods || []).some(m => m && m.n === "Power Armor Upgrade")); // at least One Power Armor Piece Equipped
    return {
      name: "Nitro Charge",
      src: "Nitro Charge",
      flags: { batteryX: 2 },
      mods: pa
        ? { ATT: 20, GRA: 20, LEW: 20, CUR: 20, VIO: 20, EVA: 20, ESC: 20, STR: 20, BPD: 20, "SD*": 2, "WC*": 3 }
        : {},
      note:
        "Mana Battery costs doubled" +
        (pa
          ? "; Power Armor: +20 rolls, +20 BPD, ×3 Weight Capacity, Spell Damage ×2"
          : "; R.A.P.E: PP they cause doubled; Mech Suit defences per the rule text")
    };
  }
};
// ends it on t; one kept up as a Spell is Canceled for everyone it is on
function techFxOff(t, n) {
  const e = fxNamed(t, n);
  if (!e) return false;
  const by = e.sus && tabOf(e.sus.by);
  if (by) sustainCancel(by, e.sus.link, "toggled off");
  else removeEffect(t, e.id);
  return true;
}
// Technokinesis, "Nitro Charge & Energy Conserver: Neutral Action | Sustained Spell | Single-Target / AOE / Omni | Tier: Moderate. Both
// Spells can be Cast without needing to draw from a Mana Battery": the Caster's own Mana, and as much at the start of each Turn
REG("Technokinesis", {
  ability: {
    ok: () => (Object.keys(TECH_FX).some(n => hasName(ST, n)) ? "" : "Needs Nitro Charge or Energy Conserver"),
    ui: () =>
      sel(
        "",
        Object.keys(TECH_FX)
          .filter(n => hasName(ST, n))
          .map(n => [n, n + " (Sustained Spell)"]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ) +
      pickTab(TABS, "on") +
      tkScopeSel(),
    use: i => {
      const n = TECH_FX[i.k] && hasName(ST, i.k) ? i.k : Object.keys(TECH_FX).find(x => hasName(ST, x)),
        t = tabOf(i.t) || ST,
        sc = tkScope(i);
      if (!n) return false;
      const cd = fxCooldown(ST, n);
      if (cd || (ST.cur.sustain || []).some(s => s.name === n)) {
        note(n + (cd ? " was cancelled: it can be cast again in " + cd + " turn(s)." : " is already being sustained."));
        return false;
      }
      const paid = tkPay("Moderate", sc);
      if (paid === false) return false;
      const cost = manaAdj(pkCost("Moderate", sc, "Normal", 0), true),
        link = uid(),
        L =
          sc === "Single"
            ? [t]
            : sc === "AOE"
              ? ((groupOf(t) || {}).members || [TAB_ID(t)]).map(tabOf).filter(Boolean)
              : TABS.slice(),
        on = L.filter(x => !magicImmune(x, n, false));
      on.forEach(x => {
        Object.keys(TECH_FX).forEach(y => techFxOff(x, y));
        addEffect(
          x,
          Object.assign(TECH_FX[n](x), {
            sus: { link, by: TAB_ID(ST), byName: tabName(ST), spell: n, tier: "Moderate", cost }
          })
        );
      });
      if (!on.length) return n + ": no effect (immune)" + paid;
      (ST.cur.sustain = ST.cur.sustain || []).push({ link, name: n, tier: "Moderate", cost, targets: on.map(TAB_ID) });
      return (
        n + " on " + on.map(tabName).join(", ") + paid + " · sustained: " + cost + " Mana at the start of each turn"
      );
    }
  }
});
REG("Energy Conserver", {
  ability: {
    cost: () => (dwFor(ST, "Energy Conserver") ? {} : { AP: 1 }), // Dedicated Warrior (~Tech Savvy~): Toggling On or Off Cost 0 AP
    toggle: () => !!fxNamed(ST, "Energy Conserver"),
    use: () => {
      if (techFxOff(ST, "Energy Conserver")) {
        return "Energy Conserver off";
      }
      techFxOff(ST, "Nitro Charge");
      addEffect(ST, TECH_FX["Energy Conserver"](ST));
      return "Energy Conserver on";
    }
  }
});
REG("Escape Artist", {
  rules: { escapeArtist: 1 }
});
REG("Excitement", {
  order: 5,
  orders: { landed: 5.02 },
  landed(A, o, T, p) {
    if (p.type === "LEW" || p.type === "VIO") {
      const n = dwFor(A, "Excitement") ? 10 : 5; // Dedicated Warrior (~Sensitivity~): Increase PP by 10
      A.cur.pp = Math.min(computeFor(A).ppMax, A.cur.pp + n);
      return "Excitement: " + tabName(A) + " +" + n + " PP";
    }
  }
});
const cookBoom = () => E.find(e => e.b === "Item" && e.s === "Explosive");
REG("Explosive Cook", {
  ability: {
    ok: () => restCraft("Explosive Cook") || (cookBoom() ? "" : "no Explosive item"),
    ui: () => {
      const X = cookBoom();
      return (
        pickTab([ST].concat(allies()), "who") +
        numIn("how many", 1) +
        (X && X.t && X.t.length
          ? sel(
              "",
              X.t.map((x, j) => [j, x[0]]),
              0,
              'class="abil-in" data-in="k" style="width:auto" aria-label="Type"'
            )
          : "")
      );
    },
    use: i => {
      const t = tabOf(i.t) || ST,
        X = cookBoom(),
        n = Math.max(1, +i.n || 1),
        k = Math.max(0, +i.k || 0);
      t.items.push({
        id: uid(),
        key: X.key,
        tier: k,
        tier2: 0,
        v: 0,
        k: {},
        c: {},
        on: true,
        eq: true,
        qty: n,
        mods: [],
        madeBy: TAB_ID(ST)
      });
      return (
        tabName(t) +
        " +" +
        n +
        " " +
        X.n +
        (X.t && X.t[k] ? " (" + X.t[k][0] + ")" : "") +
        (hasName(ST, "Demolition Delight") ? " (double damage)" : "")
      );
    }
  }
});
// its chosen style counts only when every equipped piece shares it
function fashionStyle(st) {
  const o = recOf(st, "Fashion Coordinator");
  if (!o) return "";
  const e = BYKEY[o.key];
  const s = ((e.t || [])[o.tier | 0] || [""])[0].replace(/\s*\(.*\)$/, "");
  const L = (st.simpleCloth ? [] : st.clothes).filter(c => c.eq !== false);
  return L.length && L.every(c => styleOf(c) === s) ? s : "";
}
REG("Fashion Coordinator", {
  order: 30,
  tierGate(st, o) {
    return !fashionStyle(st);
  },
  // Ugly / Slutty PP and Passé SP to themselves and those around them
  turnStart(st, o, notes) {
    const s = fashionStyle(st);
    // Dedicated Warrior (~Style~): +2 SP per Turn as long as All Equipped Clothing has the Same Style
    if (s && dwFor(st, "Fashion Coordinator")) {
      addSP(st, 2, "Fashion Coordinator");
      notes.push("Fashion Coordinator: +2 SP");
    }
    const nearL = TABS.filter(t => t !== st && rangeBetween(st, t) === "Near");
    const ppTo = (L, v) =>
      L.forEach(t => {
        const tc = computeFor(t);
        t.cur.pp = clamp((t.cur.pp | 0) + v, 0, tc.ppMax);
      });
    if (s === "Ugly") {
      ppTo([st].concat(nearL), -10);
      notes.push("Fashion Coordinator (Ugly): −10 PP to them and everyone Near");
    }
    if (s === "Slutty") {
      ppTo([st].concat(nearL), 10);
      notes.push("Fashion Coordinator (Slutty): +10 PP to them and everyone Near");
    }
    if (s === "Passé") {
      [st]
        .concat(TABS.filter(t => t !== st && ["Near", "Far"].includes(rangeBetween(st, t))))
        .forEach(t => (t.cur.sp = Math.max(0, (t.cur.sp | 0) - 4)));
      notes.push("Fashion Coordinator (Passé): −4 SP to them and everyone Near / Far");
    }
  },
  // Fortified: Max SP ÷ 2 Damage Negation
  mods(st, o) {
    const mx = st.cur._spMax | 0;
    if (fashionStyle(st) === "Fortified" && mx)
      return [
        ["PDN", fl(mx / 2), "Fashion Coordinator (Fortified)"],
        ["SDN", fl(mx / 2), "Fashion Coordinator (Fortified)"]
      ];
  },
  // Well-Worn: SP refills when a body part's CD reaches 0
  clothHit(st, o, c, part, b) {
    if (b > 0 && c.parts[part] && effCd(c, part) === 0 && fashionStyle(st) === "Well-Worn") {
      st.cur.sp = computeFor(st).stats.SP;
      log("Fashion Coordinator (Well-Worn)", "SP refilled");
    }
  },
  sync(st, o) {
    st.cur._spMax = computeFor(st).stats.SP | 0;
  }
});
REG("Feint", {
  rules: { feint: 1 }
});
REG("Fist Deep", {
  rules: { fistDeep: 1 }
});
// Flex: the toggle ends with the Physical Attack it was on; 1 AP, once per turn
const flexPays = st => auto("actAP") && auto("abilityCost") && st.roll.autoAP !== false;
const flexOn = o => Object.keys(o.c || {}).filter(k => /^Flexing/.test(k) && o.c[k]);
REG("Flex", {
  order: 20,
  block(st, o) {
    if (!revAttack() || !flexOn(o).length) return;
    if (st.cur.flexTurn === st.cur.turn) return ["Flex", "Already used this turn"];
    if (flexPays(st) && (st.cur.ap | 0) < (st.cur.focus ? 0 : rollAPBase(curSR(), null, null) * cmbN(st)) + 1)
      return ["Flex", "Needs 1 AP more than the Attack"];
  },
  afterRoll(st, o, res, sent) {
    if (!revAttack() || !flexOn(o).length || !(sent && sent.length)) return;
    if (flexPays(st)) {
      st.cur.ap = Math.max(0, (st.cur.ap | 0) - 1);
      log("Flex", "−1 AP");
    }
    flexOn(o).forEach(k => (o.c[k] = false));
    st.cur.flexTurn = st.cur.turn;
  }
});
// Focused Release takes All AP; a Flex or an imbuing on the same roll keeps the AP it costs
const focusAP = st => Math.max(0, (st.cur.ap | 0) - optXAP(st));
const dwFocus = st => dwFor(st, "Focused Release");
REG("Focused Release", {
  ability: {
    ok: () => (ST.cur.ap > 0 ? "" : "No AP left"),
    use: () => {
      const n = focusAP(ST);
      if (auto("abilityCost")) ST.cur.ap -= n;
      ST.cur.focus = n;
      return "All " + n + " AP: next roll +" + 5 * n + ", damage +" + 10 * n;
    }
  }
});
// Follow!: "Cannot be Activated if the Character they are trying to Follow changes to an Elevation Level they are incapable of
// reaching" (ruling 2026-12-08: they follow only if they can reach it); why t can't follow st now, or ""
function followBlock(t, st) {
  const l = elevOf(st);
  if (l === elevOf(t) || elevWays(t)[l] || elevMeans(t, l).length) return "";
  return tabName(t) + " can't Follow " + tabName(st) + " to " + l + " (no means to reach it)";
}
REG("Follow!", {
  rules: { followAction: 1 }, // Dedicated Warrior: One Extra Action when they follow (more.js moveCompanions)
  ability: {
    ui: () =>
      pickTab(
        nearOf(ST).filter(t => nearReach(ST, t)),
        "Near character"
      ),
    toggle: () => !!fxNamed(ST, "Following"),
    use: i => {
      const o = fxNamed(ST, "Following");
      if (o) {
        removeEffect(ST, o.id);
        return "No longer following";
      }
      const t = tabOf(i.t);
      if (!t) return false;
      addEffect(ST, {
        name: "Following",
        src: tabName(t),
        flags: { follow: TAB_ID(t) },
        note: "Moves with " + tabName(t) + " (not through Teleportation / Exchange)"
      });
      return "Following " + tabName(t);
    }
  }
});
// a Violate from the holder keeps it going; a turn without one ends it
const fnHold = st => fxNamed(st, "Full Nelson") || fxNamed(st, "Mating Press");
// the techniques' Penalties: Full Nelson −10 Struggle (Evasion Disabled); Mating Press −20 Struggle and −10 Against Impregnation
// (the sheet's Resistance vs Impregnation, RES@IMP; Impregnation itself is resolved by hand)
const FN_MODS = { "AP*": 0, STR: -10 },
  MP_MODS = { "AP*": 0, STR: -20, "RES@IMP": -10 };
REG("Full Nelson / Mating Press", {
  order: 20,
  always: {
    accepted(st, p) {
      const e = fnHold(st);
      if (e && p.type === "VIO" && p.fromId === e.by) e.vio = st.cur.turn;
    },
    turnStart(st, notes) {
      const e = fnHold(st);
      if (!e) return;
      if (st.cur.turn > ((e.vio != null ? e.vio : e.made) | 0) + 1) {
        removeEffect(st, e.id);
        delete st.cur.simEsc;
        notes.push(e.name + " ends: no Violate landed last turn");
      }
    }
  },
  ability: {
    ui: () =>
      pickTab(
        TABS.filter(
          t =>
            t !== ST &&
            Object.values(t.boundBy || {}).filter(b => b && b.by === TAB_ID(ST)).length >=
              (dwFor(ST, "Full Nelson / Mating Press") ? 1 : 2)
        ),
        dwFor(ST, "Full Nelson / Mating Press")
          ? "opponent with a limb Bound by you"
          : "opponent with 2+ limbs Bound by you"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      if (giantOver(ST, t)) {
        note("A Super Giant is too big for Full Nelson / Mating Press on " + tabName(t) + ".");
        return false;
      }
      const mine = Object.entries(t.boundBy || {})
          .filter(([l, b]) => b && b.by === TAB_ID(ST) && t.bound[l])
          .map(([l]) => l),
        // Dedicated Warrior (~Restrain~): Only One Arm or Leg is required to fulfill either Condition
        need = dwFor(ST, "Full Nelson / Mating Press") ? 1 : 2,
        arms = mine.filter(l => /Arm/.test(l)).length >= need,
        legs = mine.filter(l => /Leg/.test(l)).length >= need,
        ex = z => isExposed(t, z === "A" ? "Ass" : "Genitalia");
      // Full Nelson: both Arms Bound and the Ass Exposed; Mating Press: both Legs Bound and the Pussy Exposed
      const fn = arms && ex("A"),
        mp = legs && t.id.genitals !== "Cock" && ex("P");
      if (!fn && !mp) {
        note(
          "Needs both Arms Bound with the Ass Exposed (Full Nelson) or both Legs Bound with the Pussy Exposed (Mating Press)."
        );
        return false;
      }
      const tech = fn ? "Full Nelson" : "Mating Press";
      t.cur.simEsc = { by: TAB_ID(ST), need: mine.length, label: tech };
      addEffect(t, {
        name: tech,
        src: tabName(ST),
        by: TAB_ID(ST),
        made: t.cur.turn,
        flags: { simHold: 1 },
        mods: Object.assign({}, fn ? FN_MODS : MP_MODS),
        dis: fn ? ["EVA"] : [],
        note:
          "AP 0 while " +
          tabName(ST) +
          " lands a Violate each turn; Escape needs every bound limb to succeed in the same turn" +
          (fn ? "; Evasion disabled, −10 Struggle" : "; −20 Struggle, −10 against Impregnation")
      });
      return tabName(t) + ": " + tech + " (AP 0)";
    }
  }
});
// what each Instruction can Target: General any Tech below; Devices: R.A.P.E, Perverse Palladium, Cellphone, Audio Recorder and
// High Tech Items (Power Armor is High Tech); Character: Cybernetics, Metallic Frame, R.A.P.E, Mech Suit, Power Armor, the Tool Conversions
const gremTech = t => {
  const c = computeFor(t);
  return {
    char: !!techOf(t) || !!(c.cyber && c.cyber.parts.size),
    dev:
      hasName(t, "Refined Automatonic Pacification Equipment (R.A.P.E)") ||
      paPieces(t).length > 0 ||
      !!tcTechForm(t, "Perverse Palladium") ||
      (t.items || []).some(o => {
        const e = BYKEY[o.key];
        return !!e && (e.s === "High Tech" || e.n === "Cellphone" || e.n === "Audio Recorder");
      })
  };
};
// Technokinesis: Gremlin and Virtual Illness Cast as Spells (Single-Target, AOE or Omni): no Roll; the Spell Tier sets the highest Instruction
// Threshold (Minor 10 … Magnificent 90) or the Virus HP (Minor 10 … Magnificent 160); its Mana is the Spell's (tkPay)
const TK_TIERS = ["Minor", "Moderate", "Major", "Monumental", "Magnificent"],
  TK_GREM = { Minor: 10, Moderate: 30, Major: 50, Monumental: 70, Magnificent: 90 },
  TK_VIRUS = { Minor: 10, Moderate: 20, Major: 40, Monumental: 80, Magnificent: 160 };
const tkSel = () =>
  hasName(ST, "Technokinesis")
    ? sel(
        "",
        [["", "as the Trait"]].concat(TK_TIERS.map(t => [t, "Spell (Technokinesis): " + t])),
        "",
        'class="abil-in" data-in="sp" style="width:auto"'
      )
    : "";
const tkScopeSel = () =>
  hasName(ST, "Technokinesis")
    ? sel(
        "",
        [
          ["Single", "Spell: Single-Target"],
          ["AOE", "Spell: AOE (their Group)"],
          ["Omni", "Spell: Omni"]
        ],
        "Single",
        'class="abil-in" data-in="sc" style="width:auto"'
      )
    : "";
const tkScope = i => (["AOE", "Omni"].includes(i.sc) ? i.sc : "Single");
// who the Spell version reaches: the chosen character, everyone in their Group (Allies included), or everyone but the Caster
function tkReach(t, sc) {
  if (sc === "Omni") return TABS.filter(x => x !== ST);
  if (sc === "AOE") {
    const g = groupOf(t);
    return g ? g.members.map(tabOf).filter(x => x && x !== ST) : [t];
  }
  return [t];
}
// the Spell version's Mana (and its 1 AP), paid before it lands; false when they can't
function tkPay(tier, sc) {
  const m = manaAdj(pkCost(tier, sc || "Single", "Normal", 0), true);
  if (auto("abilityCost")) {
    if ((ST.cur.ap | 0) < 1) return (note("Casting it costs 1 AP."), false);
    if (manaHave(ST) < m) return (note("Casting it at " + tier + " costs " + m + " Mana."), false);
    ST.cur.ap -= 1;
    manaSpend(ST, m);
  }
  return " (Technokinesis: " + tier + (sc && sc !== "Single" ? " " + sc : "") + " Spell, −1 AP, −" + m + " Mana)";
}
// ---- which Tech is hacked (the effect's flags.tech): "body" (a Metallic Frame, R.A.P.E, Mech Suit or Tool, the character itself), "cyber",
// "pa" (Power Armor) or an Item's id. A Second Instruction to the same Tech replaces the first; another Tech keeps its own
function hackTechs(t) {
  const c = computeFor(t),
    b = techOf(t),
    L = [];
  if (b && b !== "Cybernetics" && b !== "Power Armor")
    L.push({
      id: "body",
      n: b.replace(/^Refined.*\(R\.A\.P\.E\)$/, "R.A.P.E"),
      cat: ["General", "Character"].concat(/R\.A\.P\.E|Perverse Palladium/.test(b) ? ["Devices"] : [])
    });
  else if (c.cyber && c.cyber.parts.size) L.push({ id: "cyber", n: "Cybernetics", cat: ["General", "Character"] });
  else if (b === "Cybernetics") L.push({ id: "cyber", n: "Cybernetics", cat: ["General", "Character"] });
  if (paPieces(t).length || b === "Power Armor")
    L.push({ id: "pa", n: "Power Armor", cat: ["General", "Devices", "Character"] });
  (t.items || []).forEach(o => {
    const e = BYKEY[o.key];
    if (e && !o.dropped && (e.s === "High Tech" || e.n === "Cellphone" || e.n === "Audio Recorder"))
      L.push({ id: o.id, n: itemName(o), cat: ["General", "Devices"] });
  });
  return L;
}
const gremCat = j => (j < 4 ? "General" : j < 8 ? "Devices" : "Character");
const hackPick = (t, j, id) => hackTechs(t).find(x => x.cat.includes(gremCat(j)) && (!id || x.id === id));
const hackFx = (st, f) => (st.temps || []).filter(e => e.flags && e.flags.hackStr && (!f || e.flags[f] != null));
const hackName = (st, e) => (hackTechs(st).find(x => x.id === (e.flags || {}).tech) || { n: "hacked Tech" }).n;
// the roll being set up is made with that Tech
function hackUses(st, e) {
  const id = (e.flags || {}).tech,
    R = st.roll || {};
  if (!id || id === "body" || id === "pa") return true;
  if (id === "cyber") {
    const cy = (computeFor(st).cyber || {}).parts;
    return !!cy && (R.part ? cy.has(R.part) : cy.size > 0);
  }
  return [R.weapon, R.peUse].some(x => x && String(x).replace(/^tape:/, "") === id);
}
// Trash Bin: the Traits of a hacked Item or Power Armor piece give nothing
const hackTrashed = (st, o) =>
  (st.temps || []).some(
    e => e.flags && e.flags.trash && (e.flags.tech === o.id || (e.flags.tech === "pa" && !!o.parts && !!paOf(o)))
  );
// GIGO: the Hacker's d100 is the Roll Strength of every Action with the Tech (Reactionary Rolls aren't Actions)
function gigoNow(st, key, spell) {
  if (!spell && !OFFR.includes(key)) return null;
  return hackFx(st, "gigo").find(e => hackUses(st, e)) || null;
}
const hackWith = (t, f) => {
  const s0 = ST;
  ST = t;
  C = compute(t);
  try {
    return f();
  } finally {
    ST = s0;
    C = compute(s0);
  }
};
// Loop: the last Action that Targeted someone (cur.lastAct, kept for characters with Tech), made again with a new roll
function loopSend(t, v) {
  const la = t.cur.lastAct;
  if (!la || !v) return "";
  const P = JSON.parse(JSON.stringify(la.P)),
    vC = computeFor(v),
    parts = vC.parts.map(p => p.n),
    k = OFFR.includes(P.type) ? P.type : "ATT",
    r = rollTotal(t, k);
  Object.assign(P, {
    id: uid(),
    total: Math.max(1, r.total),
    done: [],
    tried: [],
    t: Date.now(),
    item: null,
    cloth: null
  });
  ["itemsMore", "bindMore", "grp", "multi", "omni", "place", "pe", "peIn", "top"].forEach(x => delete P[x]);
  P.top = r.raw >= r.dice - fl(r.dice * 0.2) + 1;
  if (!parts.includes(P.part))
    P.part = P.type === "GRA" ? parts.find(n => /Arm|Leg/.test(n)) || "Main Body" : "Main Body";
  if (P.multiParts) P.multiParts = parts;
  if (P.type === "VIO" && P.zone === "P" && v.id.genitals === "Cock") P.zone = "A";
  P.bstr = 50 + ((computeFor(t).stats.BPD | 0) - (vC.stats.BPD | 0));
  P.label += " (Loop)";
  if (v === t) {
    P.def = []; // "Successfully Target Themselves"
    (t.incoming = t.incoming || []).push(P);
    hackWith(t, () => ENC_ACT.incLand({ dataset: { id: P.id } }));
    return tabName(t) + " hits themselves: " + P.label + " " + P.total;
  }
  (v.incoming = v.incoming || []).push(P);
  return tabName(t) + " repeats it at " + tabName(v) + ": " + P.label + " " + P.total + " (they can defend)";
}
function loopRun(t, by) {
  const la = t.cur.lastAct;
  if (!la) return "no Action at a Character to repeat";
  const r = rollTotal(t, "STR"),
    x = r.total / r.dice,
    say = "repeats " + la.P.label + ", Struggle " + r.total + " of d" + r.dice + ": ",
    reach = v => v !== t && (rangeBetween(t, v) === "Near" || (la.far && rangeBetween(t, v) !== "")),
    pick = (L, who) => {
      if (!L.length) return say + "nobody in reach";
      if (L.length === 1) return say + loopSend(t, L[0]);
      (who.prompts = who.prompts || []).push({
        id: uid(),
        title: "Loop",
        text: tabName(t) + "'s Tech repeats " + la.P.label + ": who is Targeted?",
        btns: L.map(v => ({ label: tabName(v), fn: "loopAt", arg: TAB_ID(t) + "|" + TAB_ID(v) }))
      });
      return say + tabName(who) + " picks who is Targeted";
    };
  if (x <= 0.2) return say + loopSend(t, t);
  if (x <= 0.4)
    return pick(
      TABS.filter(v => reach(v) && isAlly(v, t)),
      by
    );
  if (x > 0.8)
    return pick(
      TABS.filter(v => reach(v) && !isAlly(v, t)),
      t
    );
  return say + "nobody is Targeted";
}
// Toggle Trouble: what t can switch On or Off
function hackToggles(t) {
  const L = [],
    seen = new Set();
  hackWith(t, () => {
    ownedEntries(t).forEach(([o, e]) => {
      const A = e && o.on !== false && (REGS[e.n] || {}).ability;
      if (!A || typeof A.toggle !== "function" || seen.has(e.n)) return;
      seen.add(e.n);
      L.push([e.n, !!A.toggle()]);
    });
  });
  if (mechRec(t)) L.push(["Mech Mode", mechFull(t)]);
  if (paPieces(t).length) L.push(["Power Armor", paOn(t)]);
  return L;
}
function hackToggle(t, n) {
  if (n === "Mech Mode") {
    const o = mechRec(t);
    if (!o) return "";
    o.tier = mechFull(t) ? 0 : 1;
    mechSync(t, o);
    return mechFull(t) ? "On" : "Off";
  }
  if (n === "Power Armor") {
    const e = fxNamed(t, "Power Armor switched Off");
    if (e) removeEffect(t, e.id);
    else
      addEffect(t, {
        name: "Power Armor switched Off",
        src: "Toggle Trouble",
        flags: { paOff: 1 },
        note: "Deactivated"
      });
    return e ? "On" : "Off";
  }
  const A = (REGS[n] || {}).ability;
  if (!A || typeof A.toggle !== "function") return "";
  return hackWith(t, () => {
    const ap = t.cur.ap; // the Hacker does it: it costs the hacked Character no AP
    A.use({ n: 10 });
    t.cur.ap = ap;
    return A.toggle() ? "On" : "Off";
  });
}
function toggleAsk(by, t) {
  const L = hackToggles(t);
  if (!L.length) return tabName(t) + " has nothing to switch On or Off";
  (by.prompts = by.prompts || []).push({
    id: uid(),
    title: "Toggle Trouble",
    text: "Switch something of " + tabName(t) + "'s On or Off:",
    btns: L.map(([n, on]) => ({ label: n + (on ? " Off" : " On"), fn: "hackTog", arg: TAB_ID(t) + "|" + n })).concat([
      { label: "Done", fn: "none" }
    ])
  });
  return "pick what to switch";
}
// Malfunction: "All Failed Actions with the Affected Tech will cause it to incur a Fixed 5 Damage on itself"
function malfunction(st, id) {
  const o = (st.items || []).find(x => x.id === id);
  if (o) {
    const v = (o.od != null ? o.od : itemProps(BYKEY[o.key], o).od) | 0;
    o.od = Math.max(0, v - 5);
    if (!o.od) o.broken = 1;
    return itemName(o) + " −5 OD" + (o.od ? "" : " (Destroyed)");
  }
  if (id === "pa") {
    const c = paPieces(st)[0],
      p = c && Object.keys(c.parts).find(x => (c.parts[x].cd | 0) > 0);
    if (p) {
      c.parts[p].cd = Math.max(0, c.parts[p].cd - 5);
      return c.name + " −5 CD";
    }
  }
  st.hp["Main Body"] = Math.max(0, computeFor(st).hpOf("Main Body") - 5);
  return "Main Body −5 HP";
}
const isTechSavvy = st => ownedEntries(st).some(([o, e]) => e && o.on !== false && e.g === "Tech Savvy");
// why st can't Challenge its hacks with that roll, or ""
function hackTryWhy(st, k) {
  const h = st.cur.hackTry;
  if (h && h.turn === st.cur.turn && h[k]) return "Already tried this turn";
  if (computeFor(st).dice.disabled.has(k)) return RNAME[k] + " is Disabled";
  if (k === "STR") return isTechSavvy(st) ? "" : "Needs a Tech Savvy Trait";
  return techOf(st) && techOf(st) !== "Power Armor" ? "" : "Needs Cybernetics, a Metallic Frame or R.A.P.E";
}
function hackButtons(st, e, i) {
  const b = (k, l) => {
    const w = hackTryWhy(st, k);
    return `<button class="sm alt" data-a="hackTry" data-k="${k}" ${w ? "disabled" : ""} title="${esc(w || l + ": removes every hack whose Threshold it reaches (once per turn)")}">${l}</button>`;
  };
  return (
    `<button class="sm alt" data-a="fxRestart" data-i="${i}" title="Restart: 1 AP, then 1 Turn of Cooldown">Restart</button>` +
    b("RES", "Resist") +
    (isTechSavvy(st)
      ? b("STR", "Struggle") +
        `<button class="sm alt" data-a="hackClear" title="Tech Savvy: removes all hacks, no Restart">Clear all (2 AP)</button>`
      : "") +
    `<button class="sm danger" data-a="rmTemp" data-i="${i}">✕</button>`
  );
}
function gremBlock(t, j, id) {
  return hackPick(t, j, id) ? "" : tabName(t) + " has no Tech that " + gremCat(j) + " Instructions can Target";
}
REG("Gremlin", {
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  // every roll made with the hacked Tech: Memory Leak −5 more (cumulative), Hazard 10 Physical Damage to the Main Body
  orders: { "always.missed": 25 },
  always: {
    block(st) {
      const R = st.roll,
        sr = curSR(),
        k = sr ? srKey(sr) : /^T?SPELL:/.test(R.type) ? "ATT" : R.type;
      if (!OFFR.includes(k)) return;
      const e = hackFx(st, "cross").find(x => x.flags.cross !== k && hackUses(st, x));
      if (e) return ["Crossed Wires", hackName(st, e) + " can only be used with " + RNAME[e.flags.cross] + " Rolls"];
    },
    // Resource Mismanagement: "Making Any Action with the Affected Tech will Cost Double AP and Mana" (its battery: techX)
    apCost(st, w) {
      return hackFx(st, "rm").some(e => hackUses(st, e)) ? w * 2 : w;
    },
    manaCost(st, v, c, spell) {
      return spell && hackFx(st, "rm").some(e => hackUses(st, e)) ? v * 2 : v;
    },
    // Memory Leak on an Item: only the rolls made with it
    mods(st) {
      const L = hackFx(st, "leak").filter(e => e.flags.leak && hackUses(st, e));
      if (L.length) return L.map(e => ["OFF", -e.flags.leak, "Memory Leak (" + hackName(st, e) + ")"]);
    },
    send(st, P) {
      const e = hackFx(st, "malf").find(x => hackUses(st, x));
      if (e) P.malf = e.flags.tech || "body";
    },
    missed(A, p) {
      if (p.malf && hackFx(A, "malf").length) return " · Malfunction: " + malfunction(A, p.malf);
    },
    // a powered-off Item works again once its hack is gone
    sync(st) {
      (st.items || []).forEach(o => {
        if (!o.hackOff || hackFx(st).some(e => e.flags.tech === o.id && e.flags.itemOff)) return;
        delete o.hackOff;
        delete o.pulseOff;
      });
    },
    turnStart(st) {
      TABS.forEach(t => {
        hackFx(t).forEach(e => {
          if (e.flags.by !== TAB_ID(st)) return;
          if (e.flags.gigo != null)
            (st.prompts = st.prompts || []).push({
              id: uid(),
              title: "GIGO",
              text: "GIGO on " + tabName(t) + " is " + e.flags.gigo + ". Reroll it (once per turn)?",
              btns: [
                { label: "Reroll", fn: "gigoRe", arg: TAB_ID(t) + "|" + e.id },
                { label: "Keep " + e.flags.gigo, fn: "none" }
              ]
            });
          if (e.flags.tog) toggleAsk(st, t);
        });
      });
    },
    // every roll made with the hacked Tech: Memory Leak −5 more (cumulative), Hazard 10 Physical Damage to the Body Part it is on
    afterRoll(st, res, sent) {
      if (!(sent && sent.length)) return;
      if (sent[0][0] !== st && hackTechs(st).length) {
        const P = JSON.parse(JSON.stringify(sent[0][1]));
        st.cur.lastAct = { P, far: P.type === "SPELL" || !!P.textSpell || isRanged(P) ? 1 : 0 };
      }
      hackFx(st, "memLeak").forEach(m => {
        if (!hackUses(st, m)) return;
        if (m.flags.leak != null) {
          m.flags.leak += 5;
          return;
        }
        m.mods = m.mods || {};
        m.mods.OFF = (m.mods.OFF | 0) - 5;
        m.mods.REACT = (m.mods.REACT | 0) - 5;
      });
      hackFx(st, "hazard").forEach(e => {
        if (!hackUses(st, e)) return;
        const c = computeFor(st),
          o = (st.items || []).find(x => x.id === e.flags.tech),
          at = o ? slotParts(o.slot)[0] : e.flags.tech === "cyber" ? st.roll.part : "",
          part = c.parts.some(p => p.n === at) ? at : "Main Body";
        st.hp[part] = Math.max(0, c.hpOf(part) - 10);
        (st.log = st.log || []).unshift({
          title: "Hazard",
          body: "10 Physical Damage to the " + part + " (hacked Tech)",
          turn: st.cur.turn,
          t: Date.now()
        });
      });
    }
  },
  prompts: {
    loopAt(a) {
      const [t, v] = String(a).split("|").map(tabOf);
      if (t && v) log("Loop", loopSend(t, v));
    },
    gigoRe(a) {
      const [id, fx] = String(a).split("|"),
        t = tabOf(id),
        e = t && t.temps.find(x => x.id === fx);
      if (!e) return;
      e.flags.gigo = rnd(100);
      e.note = e.note.replace(/\(d100: \d+\)/, "(d100: " + e.flags.gigo + ")");
      log("GIGO", tabName(t) + ": every Action with the hacked Tech rolls " + e.flags.gigo);
    },
    hackTog(a) {
      const i = String(a).indexOf("|"),
        t = tabOf(String(a).slice(0, i)),
        n = String(a).slice(i + 1);
      if (!t || !hackFx(t, "tog").length) return;
      log("Toggle Trouble", tabName(t) + "'s " + n + ": " + (hackToggle(t, n) || "nothing happened"));
      toggleAsk(ST, t);
    }
  },
  actions: {
    // "This can be done Once per Turn to Remove multiple unwanted Instructions. The Roll must be Equal or Higher"
    hackTry(el) {
      const k = el.dataset.k,
        w = hackTryWhy(ST, k);
      if (w) return note(w + ".");
      const h = ST.cur.hackTry;
      ST.cur.hackTry = Object.assign({}, h && h.turn === ST.cur.turn ? h : { turn: ST.cur.turn }, { [k]: 1 });
      const r = rollTotal(ST, k).total,
        L = hackFx(ST).filter(e => e.flags.hackStr <= r);
      L.forEach(e => removeEffect(ST, e.id));
      log("Challenge the hack", RNAME[k] + " " + r + ": " + (L.map(e => e.name).join(", ") || "no hack") + " removed");
      commit();
    },
    hackClear() {
      if (!isTechSavvy(ST)) return;
      if (hackFx(ST).some(e => (e.dis || []).length))
        return note("No Actions but Resistance and Restarting while it is shut down.");
      if (ST.cur.inBattle && auto("abilityCost")) {
        if ((ST.cur.ap | 0) < 2) return note("Removing all hacks costs 2 AP.");
        ST.cur.ap -= 2;
      }
      hackFx(ST).forEach(e => removeEffect(ST, e.id));
      log("Tech Savvy", "All hacks removed (2 AP)");
      commit();
    }
  },
  ability: {
    once: "turn",
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && !isAlly(t, ST)),
        "hacked opponent"
      ) +
      sel(
        "",
        GREMLIN.map((g, j) => [j, g[0] + " (" + g[1] + ")"]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ) +
      sel(
        "",
        [["", "their main Tech"]].concat(
          TABS.filter(t => t !== ST && !isAlly(t, ST)).flatMap(t =>
            hackTechs(t).map(x => [TAB_ID(t) + "|" + x.id, tabName(t) + ": " + x.n])
          )
        ),
        "",
        'class="abil-in" data-in="w" style="width:auto" title="Tech"'
      ) +
      sel(
        "",
        OFFR.map(k => [k, RNAME[k]]),
        "ATT",
        'class="abil-in" data-in="x" style="width:auto" title="Crossed Wires allows"'
      ) +
      tkSel() +
      tkScopeSel(),
    use: i => {
      const t = tabOf(i.t),
        g = GREMLIN[+i.k];
      if (!t || !g) return false;
      const sc = TK_GREM[i.sp] && hasName(ST, "Technokinesis") ? tkScope(i) : "Single";
      const wid = i.w && String(i.w).startsWith(TAB_ID(t) + "|") ? String(i.w).slice(TAB_ID(t).length + 1) : "",
        want = x => (x === t ? wid : "");
      const L = tkReach(t, sc).filter(x => !gremBlock(x, +i.k, want(x)));
      if (!L.length) {
        note((gremBlock(t, +i.k, wid) || "nobody there has Tech these Instructions can Target") + ".");
        return false;
      }
      const sp = TK_GREM[i.sp] && hasName(ST, "Technokinesis") ? i.sp : "";
      if (sp && TK_GREM[sp] < g[1]) {
        note(g[0] + " (" + g[1] + ") needs a higher Spell Tier than " + sp + " (" + TK_GREM[sp] + " or below).");
        return false;
      }
      const paid = sp ? tkPay(sp, sc) : "";
      if (paid === false) return false;
      const comp = fxNamed(t, "Virus: Companion");
      const bonus = comp ? (+(comp.flags || {}).companion || 5) * (comp.age | 0) : 0;
      const r = sp ? TK_GREM[sp] : rollTotal(ST, "ATT").total + bonus;
      // Dedicated Warrior (~Tech Savvy~): an Instruction higher than the Roll can be chosen if the Roll is within 10 below it
      const slack = dwFor(ST, "Gremlin") ? 10 : 0;
      if (r + slack < g[1])
        return "Attack " + r + (bonus ? " (+" + bonus + " Companion)" : "") + " vs " + g[1] + ": the hack fails";
      const out = [],
        hit = L.filter(x => {
          const b = cyGuard(x, "Firewall", "Gremlin", ST);
          if (b) out.push(" · " + tabName(x) + ": " + b);
          return !b;
        });
      const say = hit.map(x => gremHack(x, g, want(x), i.x)).filter(Boolean);
      return (
        (sp ? sp + " Spell" + paid : "Attack " + r) +
        ": " +
        (hit.map(tabName).join(", ") || "nobody") +
        " hacked (" +
        g[0] +
        ")" +
        say.map(x => " · " + x).join("") +
        out.join("")
      );
    }
  }
});
// t's Tech is hacked with the Instruction g (the latest replaces the one before)
function gremHack(t, g, id, cross) {
  let say = "";
  {
    {
      const T = hackPick(t, GREMLIN.indexOf(g), id) || { id: "body", n: "Tech" },
        it = (t.items || []).find(o => o.id === T.id);
      t.temps = t.temps.filter(e => !(e.name.startsWith("Hacked:") && ((e.flags || {}).tech || T.id) === T.id));
      const flags = { hackStr: g[1], restart: 1, tech: T.id, by: TAB_ID(ST) };
      const mods = {};
      // Power Off / BSOD: the Tech is disabled (techOff: Full Mech drops to Compact and can't be entered, Power Armor deactivates);
      // a Metallic Frame, R.A.P.E, Mech Suit or Tool (Robotification) character makes no rolls but Resistance until Restarted
      let dis = [];
      if (g[0] === "Power Off" || g[0] === "BSOD") {
        if (it) {
          flags.itemOff = 1;
          it.pulseOff = it.hackOff = 1;
        } else flags.techOff = 1;
        if (T.id === "body" && techBody(t)) dis = ALL_ROLLS.filter(k => k !== "RES");
      }
      if (g[0] === "Resource Mismanagement") {
        flags.batteryX = 2;
        flags.rm = 1;
      }
      if (g[0] === "Memory Leak") {
        flags.memLeak = 1;
        if (it) flags.leak = 0;
      }
      if (g[0] === "Crossed Wires") flags.cross = OFFR.includes(cross) ? cross : "ATT";
      if (g[0] === "Trash Bin") {
        if (T.id === "body") flags.traitsOff = 1;
        else flags.trash = 1;
      }
      if (g[0] === "Malfunction") flags.malf = 1;
      if (g[0] === "Toggle Trouble") flags.tog = 1;
      if (g[0] === "GIGO") {
        flags.gigo = rnd(100);
        say = "GIGO d100 = " + flags.gigo;
      }
      if (g[0] === "Hazard") flags.hazard = 1;
      if (g[0] === "BSOD") {
        const c = computeFor(t);
        const half = fl(curTotalHP(t) / 2);
        let left = half;
        c.parts
          .slice()
          .sort((a, b) => c.hpOf(b.n) - c.hpOf(a.n))
          .forEach(p => {
            const d = Math.min(left, c.hpOf(p.n));
            t.hp[p.n] = c.hpOf(p.n) - d;
            left -= d;
          });
      }
      addEffect(t, {
        name: "Hacked: " + g[0],
        src: tabName(ST),
        flags,
        mods,
        ...(g[0] === "Loop" ? { turns: 1 } : {}), // it repeats the Action once, when the Instruction is issued
        ...(dis.length ? { dis } : {}),
        note:
          T.n +
          ": " +
          g[2] +
          (flags.cross ? " (" + RNAME[flags.cross] + ")" : flags.gigo ? " (d100: " + flags.gigo + ")" : "") +
          ". Remove: Restart (1 AP, 1-turn cooldown), Resistance / Struggle " +
          g[1] +
          "+, or 2 AP with Tech Savvy."
      });
      if (g[0] === "Loop") say = loopRun(t, ST);
      if (g[0] === "Toggle Trouble") say = toggleAsk(ST, t);
    }
  }
  return say;
}
REG("Handyman", {
  ability: ABIL.Repair
});
REG("Hardened Body", {
  order: 30,
  immune: ["Bleed"]
});
REG("Hidden Stash", {
  rules: { hiddenStash: 1 }
});
REG("Hold Back The Moan", {
  reaction: {
    when: p => p.type === "LEW" || p.type === "VIO",
    roll: "STR",
    label: "Hold back (Struggle)",
    win: p => {
      p.noSens = 1;
      (ST.incoming = ST.incoming || []).push(p);
      ST.cur.moanPen = (ST.cur.moanPen | 0) + (dwFor(ST, "Hold Back The Moan") ? 5 : 10); // Dedicated Warrior (~Sensitivity~): Penalty lowered to -5
      return "no Sensitivity Roll when accepted";
    },
    keep: 1,
    lose: "two Sensitivity Rolls",
    loseFx: p => {
      p.doubleSens = 1;
      ST.cur.moanPen = 0;
    }
  }
});
REG("Hostage", {
  order: 20,
  orders: { "always.turnStart": 20.21, "always.defended": 20.01 },
  always: {
    // released once the hostage can fight again
    turnStart(st, notes) {
      const h = fxNamed(st, "Hostage");
      if (h) {
        const t = tabOf(h.flags.hostage);
        if (!t || !["ATT", "GRA", "LEW", "CUR", "VIO"].every(k => computeFor(t).dice.disabled.has(k))) {
          removeEffect(st, h.id);
          notes.push("Hostage released (they can fight again)");
        }
      }
    },
    // Offensive Rolls at their Main Body are quartered
    targeted(st, P) {
      // Dedicated Warrior (~Defense~): regardless of which Body Part is Targeted
      if (
        fxNamed(st, "Hostage") &&
        ((P.part || "Main Body") === "Main Body" || dwFor(st, "Hostage")) &&
        OFFR.includes(P.type)
      ) {
        P.total = fl((P.total | 0) / 4);
        P.label += " (¼ Hostage)";
      }
    },
    // Offensive rolls they avoid hit the hostage
    defended(st, p) {
      const h = fxNamed(st, "Hostage");
      if (h && OFFR.includes(p.type)) {
        const H = tabOf(h.flags.hostage);
        if (H) {
          const hc = computeFor(H);
          H.hp["Main Body"] = Math.max(0, hc.hpOf("Main Body") - (p.dmg | 0));
          return " · Hostage " + tabName(H) + " takes " + (p.dmg | 0);
        }
      }
    }
  },
  ability: {
    ui: () =>
      pickTab(
        TABS.filter(
          t =>
            t !== ST &&
            !isAlly(t, ST) &&
            ["ATT", "GRA", "LEW", "CUR", "VIO"].every(k => computeFor(t).dice.disabled.has(k))
        ),
        "opponent without Offensive Rolls"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      addEffect(ST, {
        name: "Hostage",
        src: tabName(t),
        unique: 1,
        flags: { hostage: TAB_ID(t) },
        note:
          "Offensive Rolls against their Main Body are quartered; missed Offensive Rolls hit " +
          tabName(t) +
          "'s Main Body"
      });
      return tabName(t) + " taken hostage";
    }
  }
});
REG("How Dare You", {
  order: 10,
  // who targeted them with Lewd or Violate since their own last turn
  targeted(st, o, P, A) {
    if (A && (P.type === "LEW" || P.type === "VIO")) (st.cur.lewdBy = st.cur.lewdBy || {})[TAB_ID(A)] = 1;
  },
  turnStart(st) {
    st.cur.lewdBy = {};
  },
  special: {
    roll: "ATT",
    part: "Head",
    ok: () => {
      const t = tabOf(ST.roll.vs);
      return t && !(ST.cur.lewdBy || {})[TAB_ID(t)]
        ? tabName(t) + " hasn't targeted them with Lewd or Violate this turn"
        : "";
    },
    land: p => {
      ST.cur.sp = 0;
      // Dedicated Warrior (~Style~): Opponents cannot gain SP for 1 Turn
      const A = tabOf(p.fromId);
      if (A && dwFor(A, "How Dare You")) {
        addEffect(ST, { name: "How Dare You", src: p.from, turns: 1, flags: { noSPGain: 1 }, note: "Can't gain SP" });
        return "SP → 0 · can't gain SP for 1 turn";
      }
      return "SP → 0";
    }
  }
});
const JUMP_PHYS = ["ATT", "GRA", "LEW", "VIO"];
REG("Jump!", {
  order: 20,
  orders: { apCost: 20.01, offensiveRoll: 20.01 },
  // Dedicated Warrior (~Movement~): Can simultaneously change their Position and make a Physical Offensive Roll (the jump's 1 AP covers both)
  apCost(st, o, w, spell, ts) {
    if (w && !spell && !ts && st.cur.jumpAtk === st.cur.turn && JUMP_PHYS.includes(st.roll.type)) return 0;
  },
  offensiveRoll(st, o, key, sr) {
    if (st.cur.jumpAtk !== st.cur.turn || !JUMP_PHYS.includes(key) || (sr && sr.spell)) return;
    delete st.cur.jumpAtk;
    return " · Jump!: made with the jump (0 AP)";
  },
  // can always land safely while no Leg / Snake Body is Bound or at 0 HP (reg/elevation.js safeLand)
  rules: { safeLanding: 1 },
  // "move from Near to Distant and Temporarily become Airborne during their Current Turn. They will become Grounded on their Next
  // Turn and cannot Jump again until their Following Turn" (the landing: reg/elevation.js elevTurnStart, cur.ff kind "jump").
  // Freely Changes Position while Threatened or Surrounded (the jump's own move)
  ability: {
    cost: { AP: 1 },
    ok: () =>
      C.parts.filter(p => /Leg|Snake/.test(p.n)).some(p => C.hpOf(p.n) <= 0 || ST.bound[p.n])
        ? "A Leg is Bound or at 0 HP"
        : ST.cur.jumpT != null && (ST.cur.turn | 0) - ST.cur.jumpT < 2
          ? "They can't Jump again until their Following Turn"
          : elevPinned(ST)
            ? "Forcibly Grounded"
            : !elevOk("Airborne")
              ? "Airborne is Unavailable here (Environment)"
              : "",
    ui: () => {
      const A = ENC.groups.filter(g => g !== groupOf(ST));
      return sel(
        "",
        [
          ["", "up where they are"],
          ["dist", "to Distant"]
        ].concat(A.map(g => [g.id, "Near " + groupLabel(g)])),
        "",
        'class="abil-in" data-in="t" style="width:auto"'
      );
    },
    use: i => {
      const dw = dwFor(ST, "Jump!") ? " · a Physical Offensive Roll this turn goes with the jump (0 AP)" : "";
      if (dw) ST.cur.jumpAtk = ST.cur.turn;
      let where = "";
      const g0 = i.t && i.t !== "dist" && ENC.groups.find(g => g.id === i.t);
      if (g0) {
        placeIn(ST, g0.id);
        where = " Near " + groupLabel(g0);
      } else if (i.t === "dist") {
        const old = groupOf(ST);
        placeIn(ST, "new");
        const g = groupOf(ST);
        if (old && g && old !== g) ENC.rel[relKey(g.id, old.id)] = "Distant";
        where = " to Distant";
      }
      ST.cur.jumpT = ST.cur.turn | 0;
      if (elevOf(ST) !== "Airborne") {
        elevSet(ST, "Airborne", "Jump!");
        // an Umbrella keeps a Feather Weight Character up for 2 Turns
        const up = elevMeans(ST, "Airborne", "Jump!").find(x => x === "Umbrella");
        if (up) return "Jumped" + where + ": Airborne, floating on with the Umbrella" + dw;
        freefallStart(ST, "Jump!", "jump");
      }
      return "Jumped" + where + ": Airborne this Turn, Grounded at the start of the next" + dw;
    }
  }
});
REG("Leave No Witnesses", {
  order: 20,
  rules: { lnw: 1 },
  // a one-action defeat keeps them hidden
  always: {
    afterHit(st, p, A) {
      if (!A || !A.cur.lnw) return;
      // Dedicated Warrior (~Deception~): in Two Attacks (the next attack after the one that revealed them counts too)
      const L = A.cur.lnw,
        dw = dwFor(A, "Leave No Witnesses");
      if ((L.turn === A.cur.turn || (dw && L.hit)) && computeFor(st).hpOf("Main Body") <= 0) {
        addEffect(A, L.e);
        delete A.cur.lnw;
        return " · Leave No Witnesses: " + tabName(A) + " stays hidden";
      }
      if (dw && !L.hit) L.hit = 1;
      else delete A.cur.lnw;
    }
  }
});
REG("Lift", {
  order: 5,
  orders: { "always.turnStart": 5.02 },
  // Lifted ends once no body part is bound by the lifter
  always: {
    turnStart(st, notes) {
      const lf = fxNamed(st, "Lifted");
      if (lf && !Object.entries(st.boundBy || {}).some(([l, b]) => b && b.by === lf.flags.lifted && st.bound[l])) {
        removeEffect(st, lf.id);
        notes.push("Lifted: set down (no longer bound)");
      }
    }
  },
  ability: {
    ok: () => {
      const B = holdsOf(ST).bind;
      if (!B.length) return "Bind a body part first";
      return "";
    },
    ui: () => pickTab([...new Set(holdsOf(ST).bind.map(b => b.t))], "bound opponent"),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      if (giantOver(ST, t)) {
        note("A Super Giant is too big to Lift " + tabName(t) + ".");
        return false;
      }
      const can =
        heightTier(ST) >= heightTier(t) ||
        hasName(ST, "Extreme Stretchiness") ||
        computeFor(ST).parts.some(p => /Tentacle/.test(p.n)) ||
        hasName(ST, "Unseen Hand") ||
        aloft(ST);
      if (!can) {
        note(
          "Lift needs equal or greater Height, Extreme Stretchiness, Tentacles, Unseen Hand or being Floating or Airborne."
        );
        return false;
      }
      addEffect(t, {
        name: "Lifted",
        src: tabName(ST),
        unique: 1,
        dis: ["EVA"],
        mods: dwFor(ST, "Lift") ? { "ESC/": 2 } : {}, // Dedicated Warrior (~Restrain~): All Escape Rolls are Halved while Active
        flags: { lifted: TAB_ID(ST) },
        note: "Held in the air by " + tabName(ST) + ": Evasion disabled until every bound body part is freed"
      });
      return tabName(t) + " lifted: Evasion disabled";
    }
  }
});
// Massage Therapist (Corruption Stage: Blemished Or Higher): the Lewd Roll with the piece this Character has in Use (advanced2.js
// peUseCtl) comes with another for 0 AP, in a row, with the same piece (user ruling 2026-12-16): any other Offensive Roll between them
// ends it (cur.mtRow {turn, left, id})
const mtPE = st => {
  const o = st.roll.type === "LEW" && st.roll.peUse && st.items.find(x => x.id === st.roll.peUse);
  return (
    !!o &&
    peRolls(BYKEY[o.key]).includes("LEW") &&
    (st.id.type === "Enemy" ||
      !!st.cur.compOf ||
      STAGE_ORDER.indexOf(computeFor(st).stage) >= STAGE_ORDER.indexOf("Blemished"))
  );
};
const mtLeft = st => {
  const m = st.cur.mtRow;
  return m && m.turn === st.cur.turn && m.id === st.roll.peUse ? m.left : 0;
};
REG("Massage Therapist", {
  order: 5,
  apCost(st, o, w, spell, ts) {
    if (w && !spell && !ts && mtLeft(st) > 0 && mtPE(st)) return 0;
  },
  offensiveRoll(st, o, key, sr) {
    if (key !== "LEW" || (sr && sr.spell) || !mtPE(st)) {
      delete st.cur.mtRow;
      return;
    }
    const had = mtLeft(st);
    // Dedicated Warrior (~Item Mastery~): Three Times in a Row for 1 AP
    const left = had > 0 ? had - 1 : dwFor(st, "Massage Therapist") ? 2 : 1;
    if (left) st.cur.mtRow = { turn: st.cur.turn, left, id: st.roll.peUse };
    else delete st.cur.mtRow;
    return had > 0
      ? " · Massage Therapist: 0 AP"
      : " · Massage Therapist: " + left + " more in a row with the same Equipment for 0 AP";
  }
});
REG("Mobile Pharmacy", {
  order: 5,
  // Medical Supplies weigh 1 per 20
  extraWeight(st, o, w) {
    return w + fl(((st.trk || {}).med | 0) / (dwFor(st, "Mobile Pharmacy") ? 30 : 20)); // Dedicated Warrior (~Survival~): every 30
  }
});
REG("Molester", {
  order: 5,
  orders: { landed: 5.08 },
  landed(A, o, T, p) {
    // Dedicated Warrior (~Perversion~): Two Additional Lewd Rolls for Zero Action on their Next Turn
    if (!p.freeRoll && p.type === "LEW") {
      if (dwFor(A, "Molester")) freeNext(A, "LEW", "Molester");
      return freeNext(A, "LEW", "Molester");
    }
  }
});
// what an item held in the Mouth blocks besides voice actions (voiceBlock): these Spells and actions
const MOUTH_BLOCK = [
  "Attack Order",
  "Incantation",
  "Hypnotic Suggestion",
  "Honeyed Words",
  "Hypnagogic Tone",
  "Help Me",
  "Autosuggestion",
  "Command",
  "Task",
  "Triggered"
];
REG("Mouthful", {
  order: 10,
  rules: { mouthWeapon: 1 },
  castBlock(st) {
    const ts = curTraitSpell();
    if (mouthItem(st) && ts && MOUTH_BLOCK.includes(ts.name))
      return ts.name + " can't be used with an item in their Mouth";
  },
  // and Oral can't be penetrated while it is there
  targeted(st, o, P) {
    if (P.type === "VIO" && P.zone === "O" && mouthItem(st)) {
      P.noPen = 1;
      P.label += " (Mouth full: no Oral Penetration)";
    }
  }
});
REG("My Turn Loser", {
  order: 5,
  orders: { onAbility: 5.02 },
  // the first Striking Pose of a turn before acting: the next action always succeeds if nothing harmed them since their last turn
  onAbility: {
    "Striking Pose": {
      before(st) {
        return st.cur.poseTurn !== st.cur.turn && st.cur.actedTurn !== st.cur.turn;
      },
      after(st, o, i, r, first) {
        if (first)
          prompt_(
            "My Turn Loser",
            "Did you avoid every harmful effect and all damage to yourself and your items since your last turn? Then your next action always succeeds unless the target is Immune.",
            [
              { label: "Yes", fn: "turnLoser", cls: "primary" },
              { label: "No", fn: "none" }
            ]
          );
      }
    }
  },
  prompts: {
    turnLoser() {
      ST.cur.unavoidNext = 1;
      const n = dwFor(ST, "My Turn Loser") ? 2 : 1; // Dedicated Warrior (~Style~): Increased to the Next Two Actions
      ST.cur.autoWin = n;
      log(
        "My Turn Loser",
        "Your next " +
          (n > 1 ? n + " actions always succeed" : "action always succeeds") +
          " unless the target is Immune"
      );
    }
  }
});
REG("Natural Lube", {
  order: 30,
  sync(st, o) {
    o.v = st.cur.lube | 0;
  },
  // +10 per stack to Pacification Equipment started by Violate
  peApplied(by, o, r, init) {
    const n = by.cur.lube | 0,
      per = dwFor(by, "Natural Lube") ? 20 : 10; // Dedicated Warrior (~Item Mastery~): +20 to the Roll
    if (n && /Violate/.test(init || "")) {
      r.str = (r.str | 0) + per * n;
      log("Natural Lube", "+" + per * n + " to the equipment's Roll Strength");
    }
  },
  always: {
    battleStart(st) {
      st.cur.lube = 0;
    },
    battleEnd(st) {
      st.cur.lube = 0;
    }
  },
  ability: {
    ok: () => ((ST.cur.lube | 0) >= 3 ? "Already stacked three times" : ""),
    use: () => {
      ST.cur.lube = (ST.cur.lube | 0) + 1;
      return (
        "+" +
        (dwFor(ST, "Natural Lube") ? 20 : 10) * ST.cur.lube +
        " to Pacification Equipment started by Violate for the rest of the battle"
      );
    }
  }
});
REG("Nipple Play", {
  order: 5,
  rules: { nipplePlay: 1 }, // Lewd Rolls Target Nipples at any PP (encounter.js zoneBlock)
  orders: { send: 5.09 },
  send(st, o, P) {
    // Dedicated Warrior (~Perversion~): a +20 Modifier
    if (P.type === "LEW" && P.zone === "N") P.sensBonus = (P.sensBonus | 0) + (dwFor(st, "Nipple Play") ? 20 : 10);
  }
});
REG("Nitro Charge", {
  order: 20,
  // R.A.P.E: All PP increases caused by them are Doubled (their Lewd and Violate Rolls)
  send(st, o, P) {
    if (
      (P.type === "LEW" || P.type === "VIO") &&
      fxNamed(st, "Nitro Charge") &&
      hasName(st, "Refined Automatonic Pacification Equipment (R.A.P.E)")
    )
      P.ppX = (P.ppX || 1) * 2;
  },
  // Nitro Bonuses: Full Mech only, against what they can't dodge (Integrated Armor and Reactive Armor Plating: one die, doubled)
  armorDN(st, o, d, part, p) {
    return d * mechNitroX(st, p);
  },
  ability: {
    cost: { AP: 1 },
    toggle: () => !!fxNamed(ST, "Nitro Charge"),
    use: () => {
      if (techFxOff(ST, "Nitro Charge")) {
        return "Nitro Charge off";
      }
      techFxOff(ST, "Energy Conserver");
      addEffect(ST, TECH_FX["Nitro Charge"](ST));
      return "Nitro Charge on";
    }
  }
});
REG("Observant", {
  order: 5,
  // Dedicated Warrior (~Defense~): +5 Evasion
  mods(st) {
    if (dwFor(st, "Observant")) return [["EVA", 5, "Observant (Dedicated Warrior)"]];
  },
  immune: [
    "Bael",
    "Void",
    "False Doll",
    "Rune Trap",
    "Invisibility",
    "Unseen Danger",
    "Doppelganger",
    "Stealth",
    "Devious Trap",
    "Stalker Tentacle",
    "Ambush",
    "Hidden Compartment",
    "Hidden Stash",
    "Concealed Surprise",
    "Afterimage",
    "P.R.I.S.O.N",
    "Shinobi No Jutsu: Traps"
  ],
  trapImmune() {
    return true;
  }
});
REG("Parry", {
  rules: { parry: 1 }
});
REG("Patience Is A Virtue", {
  order: 5,
  // unused AP carries into the next turn; carried AP is spent first and isn't carried again
  carryAP(st) {
    // Dedicated Warrior (~Technique~): Can save AP for Two Turns (up to two turns' AP carried)
    const k = dwFor(st, "Patience Is A Virtue") ? 2 : 1;
    return Math.max(0, Math.min(st.cur.ap | 0, k * (computeFor(st).stats.AP | 0)));
  }
});
REG("Pheromone Attraction", {
  rules: { pheromoneAttraction: 1 }
});
const pinEnd = (t, P) => {
  [
    [t, "Pinned Down"],
    [P, "Pinning"]
  ].forEach(([x, n]) => {
    const e = fxNamed(x, n);
    if (e) removeEffect(x, e.id);
  });
};
REG("Pin Down", {
  order: 20,
  always: {
    // an Escape Roll at least the Pin Roll Strength (50 + BPD difference) pushes them off (not a Lead Weight pinner)
    afterRoll(st, res) {
      if (st.roll.type !== "ESC") return;
      const e = fxNamed(st, "Pinned Down"),
        P = e && tabOf(e.flags.pinBy);
      if (!e || !P) return;
      const need = 50 + ((computeFor(P).stats.BPD | 0) - (computeFor(st).stats.BPD | 0));
      if (res.total >= need && !hasName(P, "Lead Weight")) {
        pinEnd(st, P);
        log("Pin Down", "Escape " + res.total + " ≥ " + need + ": pushed " + tabName(P) + " off");
      } else
        log(
          "Pin Down",
          "Escape " +
            res.total +
            (hasName(P, "Lead Weight") ? ": a Lead Weight pinner can't be pushed off with Escape" : " < " + need)
        );
    },
    // damaging the pinner pushes them off
    hurt(st, p, part, d, A) {
      const e = fxNamed(st, "Pinning"),
        T = e && tabOf(e.flags.pinOf);
      if (e && T && A === T && d > 0) {
        pinEnd(T, st);
        return " · Pin Down: pushed off";
      }
    }
  },
  ability: {
    cost: () => ({ AP: dwFor(ST, "Pin Down") ? 1 : 2 }), // Dedicated Warrior (~Restrain~): AP Cost reduced to 1 AP
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && rangeBetween(ST, t) === "Near" && computeFor(t).dice.disabled.has("EVA")),
        "opponent with Evasion disabled"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      addEffect(t, {
        name: "Pinned Down",
        src: tabName(ST),
        dis: ["EVA"],
        flags: { pinBy: TAB_ID(ST) },
        note:
          "Pinned by " +
          tabName(ST) +
          ": ends when they damage " +
          tabName(ST) +
          " or Escape at 50 + the BPD difference"
      });
      addEffect(ST, {
        name: "Pinning",
        src: tabName(t),
        dis: ["EVA"],
        flags: { pinOf: TAB_ID(t) },
        note: "Holding " + tabName(t) + " down"
      });
      return tabName(t) + " pinned (both lose Evasion)";
    }
  }
});
REG("Power Rest", {
  rules: { powerRest: 1 }
});
REG("Prepared", {
  order: 30,
  orders: { "always.turnStart": 31 },
  // +1 AP next turn for every opponent that moves Near (once per opponent per turn)
  aura: {
    moved(t, o, st) {
      if (isAlly(t, st) || rangeBetween(st, t) !== "Near") return;
      t.cur.prepFrom = t.cur.prepFrom || {};
      if (t.cur.prepFrom[TAB_ID(st)] === t.cur.turn) return;
      t.cur.prepFrom[TAB_ID(st)] = t.cur.turn;
      const n = dwFor(t, "Prepared") ? 2 : 1; // Dedicated Warrior (~Technique~): Increased to +2 AP
      t.cur.prepAP = (t.cur.prepAP | 0) + n;
      (t.log = t.log || []).unshift({
        title: "Prepared",
        body: tabName(st) + " moved Near: +" + n + " AP next turn",
        turn: t.cur.turn,
        t: Date.now()
      });
    }
  },
  always: {
    turnStart(st, notes) {
      if (st.cur.prepAP) {
        st.cur.ap += st.cur.prepAP;
        notes.push("Prepared: +" + st.cur.prepAP + " AP");
        st.cur.prepAP = 0;
      }
    },
    battleStart(st) {
      st.cur.prepAP = 0;
    },
    battleEnd(st) {
      st.cur.prepAP = 0;
    }
  }
});
REG("Prepared Aid", {
  ability: {
    ok: () => restCraft("Prepared Aid"),
    ui: () => pickTab([ST].concat(allies()), "who") + numIn("how many", 5),
    use: i => {
      const t = tabOf(i.t) || ST;
      trkAdd(t, "med", Math.max(1, +i.n || 1));
      return tabName(t) + " +" + (+i.n || 1) + " Medical Supplies";
    }
  }
});
REG("Professional Dom", {
  order: 5,
  orders: { peApplied: 5.01 },
  // Violate restraints they apply start two stages in
  peApplied(by, o, r, init) {
    const e = BYKEY[r.key],
      M = peMeta(e);
    if (!/Violate/.test(init) || !M.maxStage) return;
    const n = dwFor(by, "Professional Dom") ? 3 : 2; // Dedicated Warrior (~Item Mastery~): Three Stages
    r.stage = Math.min(n, M.maxStage, ST.penMax ?? 6);
    const h = r.part === "Mouth" ? "Oral" : r.part;
    if (h in ST.pen) ST.pen[h] = Math.max(ST.pen[h] | 0, r.stage);
    log("Professional Dom", e.n + " advances " + (n === 3 ? "three" : "two") + " stages");
  }
});
REG("Proper Cleaning", {
  rules: { properCleaning: 1 },
  order: 5,
  // Dedicated Warrior (~Item Mastery~): "Item Gemstone Mana is Fully Recovered" with a Long Rest
  rest(st, o, kind) {
    if (kind !== "long" || !dwFor(st, "Proper Cleaning")) return;
    const L = gemItems(st).filter(o => (o.gemMM | 0) < gemCap(st, o));
    L.forEach(o => (o.gemMM = gemCap(st, o)));
    if (L.length) return "Proper Cleaning: Gemstone Mana Fully Recovered (" + L.map(itemName).join(", ") + ")";
  }
});
// Proper Cleaning after a Long Rest: the Artificial Body (Metallic Frame: every body part; Cybernetics: the cybernetic parts) with HP lost
function artBodyLost() {
  if (!regRule(ST, "properCleaning") || !(ST.cur.repaired || {})._long) return [];
  const mf = hasName(ST, "Metallic Frame"),
    k = hasName(ST, "Tinker") && toolHeld(ST, SCREW_N) ? 2 : 1; // up to Double the Max with the Universal Screwdriver
  return C.parts
    .filter(p => mf || C.cyber.parts.has(p.n))
    .map(p => [p.n, Math.max(0, C.maxOf(p.n) * k - C.hpOf(p.n))])
    .filter(x => x[1] > 0);
}
REG("Protector", {
  order: 5,
  orders: { "aura.rxButtons": 5.01 },
  // a Near ally can take a single-target roll for them (any roll with Dedicated Warrior) (not against an opponent grappling / penetrating them, nor a
  // Fulgur-imbued roll: Fulgur ignores Protector); several Protectors become one dropdown (specials.js rxButtons)
  aura: {
    rxButtons(t, o, st, p) {
      if (!isAlly(t, st) || rangeBetween(st, t) !== "Near" || heldBy(st, p.fromId)) return;
      // Dedicated Warrior: an AOE / Omni roll too, in place of every Near ally (specials.js incMove)
      if (p.multi && !(p.grp && dwFor(t, "Protector"))) return;
      if ((p.imbue || []).some(n => /^Fulgur/.test(n))) return;
      return { protect: t };
    }
  }
});
REG("Quick Change", {
  rules: { quickChange: 1 }
});
// Dedicated Warrior: "Newly Equipped Items can be used Twice immediately afterwards for 0 AP": on the Turn it was Equipped (o.eqTurn),
// its Use button or an Attack with the Weapon, counted in o.qdN (reset as it is Equipped: actions.js)
const qdFree = (st, o) =>
  !!o &&
  !!st.cur.inBattle &&
  o.eqTurn === st.cur.turn &&
  (o.qdN | 0) < 2 &&
  hasName(st, "Quick Draw") &&
  dwFor(st, "Quick Draw");
const qdWeapon = (st, key) => key === "ATT" && !!st.roll.weapon && st.items.find(o => o.id === st.roll.weapon);
REG("Quick Draw", {
  rules: { quickDraw: 1 },
  order: 20,
  orders: { apCost: 20.02, offensiveRoll: 20.02 },
  apCost(st, o, w, spell, ts) {
    if (w && !spell && !ts && qdFree(st, qdWeapon(st, st.roll.type))) return 0;
  },
  offensiveRoll(st, o, key, sr) {
    const it = !(sr && sr.spell) && qdWeapon(st, key);
    if (!qdFree(st, it)) return;
    it.qdN = (it.qdN | 0) + 1;
    return " · Quick Draw: newly Equipped, 0 AP (" + it.qdN + " of 2)";
  }
});
REG("Quick Retrieval", {
  rules: { quickRetrieval: 1 }
});
// Quick Strike: a tick on any Physical Offensive Roll (Attack, Grapple, Lewd, Violate, and the specials that make one, e.g. Lip Lock),
// like Lock On on a Spell: Undodgeable, past Shields, Block, Mana Barrier, Parry and Portal Creation; damage halved; Status Effects
// guaranteed at Strength 50. Once per turn (twice with Dedicated Warrior ~Technique~): cur.srUsed / cur.srTwice["Quick Strike"]
function qsRollOK(st) {
  const t = st.roll.type || "";
  if (["ATT", "GRA", "LEW", "VIO"].includes(t)) return !curTraitSpell();
  if (!t.startsWith("SR:")) return false;
  const sr = curSR();
  return !!(sr && !sr.spell && ["ATT", "GRA", "LEW", "VIO"].includes(srKey(sr)));
}
function qsUsedUp(st) {
  if ((st.cur.srUsed || {})["Quick Strike"] !== st.cur.turn) return false;
  return !dwFor(st, "Quick Strike") || ((st.cur.srTwice || {})["Quick Strike"] | 0) >= 2;
}
const quickStrikeNow = st => !!st.roll.qs && hasName(st, "Quick Strike") && qsRollOK(st) && !qsUsedUp(st);
REG("Quick Strike", {
  order: 20,
  orders: { rollUI: 20.02 },
  rules: { quickStrike: { once: "turn", dwTwice: 1 } }, // Can only be Activated Once per Turn (qsUsedUp; Dedicated Warrior ~Technique~: Twice)
  rollUI(st, o, rtype, ts, R) {
    if (!qsRollOK(st)) return;
    return `<div class="shrink"><label>&nbsp;</label>${qsUsedUp(st) ? '<span class="tiny muted">Quick Strike used this turn</span>' : chk("roll.qs", R.qs, "Quick Strike (Undodgeable, damage ½)")}</div>`;
  },
  // its Status Effects are guaranteed, at Strength 50
  send(st, o, P) {
    if ((P.pierce || []).includes("Quick Strike")) P.str50 = 1;
  },
  // used up by a roll that went out with it
  afterRoll(st, o, res, sent) {
    if (!(sent && sent.length && quickStrikeNow(st))) return;
    const U = (st.cur.srUsed = st.cur.srUsed || {}),
      N = (st.cur.srTwice = st.cur.srTwice || {});
    N["Quick Strike"] = U["Quick Strike"] === st.cur.turn ? (N["Quick Strike"] | 0) + 1 : 1;
    U["Quick Strike"] = st.cur.turn;
    st.roll.qs = false;
  }
});
const REGEN = [
  [5, 3],
  [10, 2],
  [15, 1],
  [20, 0]
];
REG("Regeneration", {
  order: 30,
  // % of Max Total HP to the most damaged body parts at the start of the turn; Physical Status Effects wear off
  turnStart(st, o, notes) {
    const sC = computeFor(st);
    if (fxFlag(st, "noHeal") || !(sC.hpOf("Main Body") > 0)) return;
    const [pct, turns] = REGEN[o.tier | 0] || REGEN[0];
    // Dedicated Warrior (~Defense~): Double HP Gain
    let left = Math.ceil(((sC.stats.HP | 0) * pct) / 100) * (dwFor(st, "Regeneration") ? 2 : 1),
      got = 0;
    const P = sC.parts
      .slice()
      .sort(
        (a, b) =>
          (a.n === "Main Body" ? -1 : b.n === "Main Body" ? 1 : 0) ||
          sC.maxOf(b.n) - sC.hpOf(b.n) - (sC.maxOf(a.n) - sC.hpOf(a.n))
      );
    for (const p of P) {
      if (left <= 0) break;
      const miss = sC.maxOf(p.n) - sC.hpOf(p.n);
      if (miss <= 0 || (sC.hpOf(p.n) <= 0 && p.n !== "Main Body") || (sC.cyber && sC.cyber.parts.has(p.n))) continue; // not a Cybernetic part
      const h = Math.min(miss, left);
      st.hp[p.n] = sC.hpOf(p.n) + h;
      left -= h;
      got += h;
    }
    const gone = [];
    st.status = st.status.filter(s => {
      if ((STATUS[s.name] || {}).t !== "Physical") return true;
      s.regen = (s.regen | 0) + 1;
      if (s.regen >= turns) {
        gone.push(s.name);
        return false;
      }
      return true;
    });
    notes.push("Regeneration: +" + got + " HP" + (gone.length ? " · " + gone.join(", ") + " healed" : ""));
  }
});
REG("Relaxing Massage", {
  ability: {
    once: "battle",
    ui: () => pickTab(allies(), "ally"),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      const b = t.cur.pp;
      t.cur.pp = dwFor(ST, "Relaxing Massage") ? 0 : fl(b / 2);
      return tabName(t) + " PP " + b + " → " + t.cur.pp;
    }
  }
});
function relentKey() {
  const R = ST.roll,
    T = rollTargets();
  if (T.length !== 1) return null;
  const z =
    R.type === "LEW" || R.type === "VIO" ? { N: "B", CT: "P" }[R.vsZone] || R.vsZone || "P" : R.vsPart || "Main Body";
  return TAB_ID(T[0]) + "|" + z;
}
REG("Relentless", {
  order: 30,
  // +5 per consecutive Offensive Roll at the same body part
  preRoll(st, o) {
    const key = OFFR.includes(st.roll.type || "") ? st.roll.type : null;
    if (!key) return;
    st.temps = st.temps.filter(e => e.name !== "Relentless");
    const k = relentKey(),
      cur = st.cur.relentless;
    const n = k && cur && cur.k === k ? cur.n : 0;
    if (n)
      st.temps.push({
        id: uid(),
        name: "Relentless",
        src: "Relentless",
        mods: { [key]: (dwFor(st, "Relentless") ? 10 : 5) * n }, // Dedicated Warrior (~Technique~): Bonus increased to +10
        next: true,
        note: n + " in a row on the same body part"
      });
    C = compute(st);
  },
  afterRoll(st, o) {
    if (!OFFR.includes(st.roll.type || "")) return;
    const k = relentKey(),
      cur = st.cur.relentless;
    st.cur.relentless = k ? { k, n: cur && cur.k === k ? cur.n + 1 : 1 } : null;
  },
  sync(st, o) {
    o.v = (st.cur.relentless || {}).n | 0;
  },
  always: {
    battleStart(st) {
      st.cur.relentless = null;
    },
    battleEnd(st) {
      st.cur.relentless = null;
      st.temps = fxList(st).filter(e => e.name !== "Relentless");
    }
  }
});
// HP lost this battle (Reversal adds half of it to an unleashed attack)
const revTrack = st => {
  if (!hasName(st, "Reversal")) return;
  const sC = computeFor(st);
  const hp = sC.parts.reduce((a, p) => a + Math.max(0, sC.hpOf(p.n)), 0);
  const was = st.cur._revHP;
  st.cur._revHP = hp;
  if (st.cur.inBattle && was != null && hp < was) st.cur.revLost = (st.cur.revLost | 0) + (was - hp);
};
const revAttack = () => physAttack() || (curSR() || {}).name === "Unseen Hand"; // Unseen Hand can be augmented with it
REG("Reversal", {
  order: 30,
  preRoll(st, o) {
    if (revAttack() && (o.c || {})[condLabel(o, "Unleash")]) {
      const v = dwFor(st, "Reversal") ? st.cur.revLost | 0 : fl((st.cur.revLost | 0) / 2); // Dedicated Warrior (~Damage~): HP Loss = Bonus
      if (v) st.cur.xDmg = { v, src: "Reversal" };
    }
  },
  afterRoll(st, o) {
    if (revAttack() && (o.c || {})[condLabel(o, "Unleash")]) {
      st.cur.revLost = 0;
      setCond(o, "Unleash", false);
    }
  },
  sync(st, o) {
    revTrack(st);
    o.v = st.cur.revLost | 0;
  },
  always: {
    battleStart(st) {
      st.cur.revLost = 0;
      delete st.cur._revHP;
    },
    battleEnd(st) {
      st.cur.revLost = 0;
      delete st.cur._revHP;
    }
  }
});
REG("Reverse Pickpocketing", {
  ability: {
    cost: { AP: 1 },
    ui: () => {
      const L = ST.items.filter(o => !o.eq && !o.dropped && BYKEY[o.key]);
      return (
        pickTab(
          nearOf(ST).filter(t => !isAlly(t, ST)),
          "Near opponent"
        ) +
        (L.length
          ? sel(
              "",
              L.map(o => [o.id, o.label || BYKEY[o.key].n]),
              "",
              'class="abil-in" data-in="k" style="width:auto"'
            ) +
            // Dedicated Warrior (~Deception~): Can give Two Items at Once
            (dwFor(ST, "Reverse Pickpocketing") && L.length > 1
              ? sel(
                  "",
                  [["", "(no second item)"]].concat(L.map(o => [o.id, o.label || BYKEY[o.key].n])),
                  "",
                  'class="abil-in" data-in="k2" style="width:auto"'
                )
              : "")
          : '<span class="tiny muted">no unequipped items</span>')
      );
    },
    use: i => {
      const t = tabOf(i.t);
      const j = ST.items.findIndex(o => o.id === i.k);
      if (!t || j < 0) return false;
      const o = ST.items.splice(j, 1)[0];
      o.eq = false;
      t.items.push(o);
      let x = "";
      const j2 =
        i.k2 && i.k2 !== i.k && dwFor(ST, "Reverse Pickpocketing") ? ST.items.findIndex(q => q.id === i.k2) : -1;
      if (j2 >= 0) {
        const o2 = ST.items.splice(j2, 1)[0];
        o2.eq = false;
        t.items.push(o2);
        x = " and " + (o2.label || BYKEY[o2.key].n);
      }
      return (o.label || BYKEY[o.key].n) + x + " given to " + tabName(t);
    }
  }
});
// Right Back At Ya's next throw for 0 AP: the return trip on the turn after a dodge (k "back"), the second target the turn of a hit (k "two")
const rbayNow = st => {
  const r = st && st.cur && st.cur.rbay;
  return r && r.turn === st.cur.turn ? r : null;
};
// "Cannot be used Integrated Items"
const rbayOn = st => hasName(st, "Right Back At Ya") && !isInteg(st.items.find(o => o.id === st.roll.weapon));
// the Item comes back to the thrower: with Any Body Part Bound they must Intercept it with a Grapple Roll or avoid it with an
// Evasion Roll (avoided: Dropped Near them; neither: it hits them). Its roll is the throw's total, its damage the Item's Extra Damage
// (user ruling 2026-11-21)
function rbayReturn(A, p) {
  if (!Object.values(A.bound || {}).some(Boolean)) return "";
  const w = A.items.find(o => o.id === p.rbayW);
  (A.incoming = A.incoming || []).push({
    id: uid(),
    fromId: TAB_ID(A),
    from: tabName(A),
    type: "ATT",
    label: "Right Back At Ya: the returning " + (w ? itemName(w) : "Item"),
    total: p.total | 0,
    dmg: w ? itemEPD(w) | 0 : 0,
    part: "Main Body",
    zone: "P",
    def: ["EVA"],
    rbayCatch: p.rbayW || 1,
    done: [],
    tried: [],
    t: Date.now()
  });
  return " · Right Back At Ya: a Bound body part — " + tabName(A) + " must catch it (Grapple) or avoid it (Evasion)";
}
REG("Right Back At Ya", {
  order: 20,
  orders: { landed: 20.01, missed: 20.01, defended: 20.01 },
  // dodged with an Evasion Roll: back at them or another target on the next turn for 0 AP (the Item's Extra Damage only)
  missed(A, o, p, k) {
    if (p.sr !== "Think Fast" || !p.rbay) return;
    if (k !== "EVA" || p.rbayBack) return rbayReturn(A, p);
    A.cur.rbay = { k: "back", turn: (A.cur.turn | 0) + 1 };
    return " · Right Back At Ya: the Item comes back next turn — throw it again with Think Fast for 0 AP (its Extra Damage only)";
  },
  // Dedicated Warrior (~Item Mastery~): Can hit Two Targets if the first hit is Successful
  landed(A, o, T, p) {
    if (p.sr !== "Think Fast" || !p.rbay) return;
    if (p.rbay2 || p.rbayBack || !dwFor(A, "Right Back At Ya")) return rbayReturn(A, p);
    A.cur.rbay = { k: "two", turn: A.cur.turn | 0, first: T ? TAB_ID(T) : null };
    return " · Right Back At Ya: it can hit a second target — throw it again with Think Fast for 0 AP";
  },
  // the returning Item avoided with Evasion: it crashes into the ground Near them (a Dropped Item)
  defended(st, o, p, k) {
    if (!p.rbayCatch || k !== "EVA") return;
    const w = st.items.find(x => x.id === p.rbayCatch);
    if (!w) return;
    w.eq = false;
    w.dropped = true;
    itemEvent(st, w, "dropped");
    return " · Right Back At Ya: " + itemName(w) + " crashed into the ground Near them";
  },
  // Intercept it with a Grapple Roll: caught
  reaction: {
    when: p => !!p.rbayCatch,
    roll: "GRA",
    label: "Catch it (Grapple)",
    win: () => "caught"
  }
});
REG("Right To Bear Legs", {
  rules: { legWeapons: 1 }
});
// Physical, Scavenger: Something Questionable (d72), the Pacification Equipment found
const SCAV_Q = [
  "Blindfold",
  "Trance Goggles",
  "Brainwashing Headphones",
  "Obedience Collar",
  "Shock Collar",
  "Shock Collar Remote",
  "Victim Collar",
  "Bell Collar",
  "Ball Gag",
  "Ring Gag",
  "Dildo Gag",
  "Strap-On Gag",
  "Funnel Gag",
  "Tentacle Gag: Aphrodisiac Cum",
  "Tentacle Gag: Brainwashing Cum",
  "Tentacle Gag: Invigorating Cum",
  "Tentacle Gag: Purifying Cum",
  "Tentacle Gag: Corrupting Cum",
  "Wand Vibrator",
  "Clitoral Vibrator",
  "Rabbit Vibrator",
  "Bullet Vibrator",
  "Egg Vibrator",
  "Payload Vibrator: Aphrodisiac Cum",
  "Payload Vibrator: Brainwashing Cum",
  "Payload Vibrator: Invigorating Cum",
  "Payload Vibrator: Purifying Cum",
  "Payload Vibrator: Corrupting Cum",
  "Nipple Ring Vibrator",
  "Clit Ring Vibrator",
  "Vibrator Remote",
  "Strap-On Dildo: Normal",
  "Strap-On Dildo: Magical",
  "Strap-On Dildo: Cursed",
  "Double Sided Dildo",
  "Exotic Dildo",
  "Cursed Dildo",
  "Bad Dildo",
  "Pussy Onahole: Tight",
  "Pussy Onahole: Adjustable Suckage",
  "Pussy Onahole: Pleasure Bumps",
  "Pussy Onahole: Soft",
  "Mouth Onahole: Living Tongue",
  "Mouth Onahole: Super Suckage",
  "Mouth Onahole: Warm",
  "Mouth Onahole: Lubricated",
  "Ass Onahole: Extra Thick",
  "Ass Onahole: Fuckable Cheeks",
  "Ass Onahole: Gripping",
  "Ass Onahole: Irresistibly Tight",
  "Voodoo Onahole",
  "Mimic Onahole",
  "Stretchable Onahole",
  "Anal Beads",
  "Crystal Butt Plug",
  "Tail Butt Plug",
  "Lube",
  "Ylang Ylang Oil",
  "Lavender Oil",
  "Sandalwood Oil",
  "Tape",
  "Handcuffs",
  "Enchanted Rope",
  "Hardening Glue",
  "Steel Chains",
  "Titanium Carbon Fiber Net",
  "Paddle",
  "Cane",
  "Balanced Flogger",
  "Ball Handle Flogger",
  "Cat O' Nine Tails Flogger",
  "Leather Bullwhip"
];
// Junk (d6): the Category; its Effect is Active while it is on their person (Something of Note's always hooks, reg/item.js)
const SCAV_JUNK = ["Useless", "Viscous", "Horribly Smelly", "Unnecessarily Big", "Cursed", "Jagged"];
// the sheet's Item for a table row: the exact name, else the name before ":" (variants such as "Mouth Onahole: Super Suckage"),
// hyphens ignored ("Double Sided Dildo")
function scavItemName(row) {
  const nm = s =>
      s
        .toLowerCase()
        .replace(/[-\s]+/g, " ")
        .trim(),
    base = row.split(":")[0];
  const e = E.find(x => x.b === "Item" && (nm(x.n) === nm(row) || nm(x.n) === nm(base)));
  return e ? e.n : "";
}
REG("Scavenger", {
  ability: { cost: { AP: 1 }, once: "turn", dwTwice: 1, use: () => scavenge() } // Dedicated Warrior: Twice per Turn
});
REG("Shake It Off", {
  rules: { shakeOff: 1 }
});
REG("Shove!", {
  ability: {
    cost: { AP: 1 },
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && nearReach(ST, t)),
        "Near character"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      const tC = computeFor(t);
      if ((tC.stats.BPD | 0) > (C.stats.BPD | 0)) {
        note(tabName(t) + " has more BPD.");
        return false;
      }
      // nor on anyone Binding or Penetrating another character (Shove!); with Dedicated Warrior (~Movement~) it can be used on a
      // Bound / Penetrated character, or an opponent Binding / Penetrating an ally (not one holding anybody else)
      const tid = TAB_ID(t),
        dw = dwFor(ST, "Shove!"),
        holding = TABS.some(
          o =>
            o !== t &&
            !(dw && (o === ST || isAlly(o, ST))) &&
            [o.boundBy, o.penBy].some(m => Object.values(m || {}).some(x => x && x.by === tid))
        );
      const held = Object.values(t.bound || {}).some(Boolean) || Object.values(t.pen || {}).some(v => v > 0);
      if ((held && !dw) || holding || heldDown()) {
        note("Not while anyone involved is Bound or Penetrated.");
        return false;
      }
      const an = clawAnchor(t, "Shove!");
      if (an) return an;
      placeIn(t, "new");
      terrOffer(t, "Shove!");
      return tabName(t) + " shoved Far";
    }
  }
});
REG("Sick Maneuvering", {
  ability: {
    cost: { SP: 20 },
    ok: () => (ST.cur.sp < 20 ? "Needs 20 SP" : ST.cur.spGain !== ST.cur.turn ? "Only after gaining SP this turn" : ""),
    use: () => {
      const n = dwFor(ST, "Sick Maneuvering") ? 2 : 1; // Dedicated Warrior (~Style~): +2 AP
      ST.cur.ap += n;
      return "+" + n + " AP";
    }
  }
});
// Slam!: "Only Certain Physical Traits are compatible with this Second Physical Roll": Professional Warrior, No Need for Spells,
// Full Force; the other Physical Traits' modifiers to the Attack Roll are left out of it
const SLAM_OK = ["Professional Warrior", "No Need for Spells", "Full Force"];
function slamRoll(st) {
  const r = rollTotal(st, "ATT"),
    L = (computeFor(st).rolls.ATT || {}).list || [];
  const off = L.filter(
    c => !SLAM_OK.includes(c.src) && E.some(e => e.b === "Physical" && e.n === c.src) && c.op === "+"
  );
  return {
    total: Math.max(1, r.total - off.reduce((a, c) => a + (+c.v || 0), 0)),
    off: [...new Set(off.map(c => c.src))]
  };
}
REG("Slam!", {
  order: 20,
  // Dedicated Warrior (~Movement~): Failing the Second Roll will still Damage the Opponent they moved
  missed(A, o, p, k, T) {
    if (p.landBy !== "Slam!" || !dwFor(A, "Slam!")) return;
    const m = tabOf(p.slamT);
    if (!m) return;
    const d = p.dmg | 0,
      mC = computeFor(m);
    m.hp["Main Body"] = Math.max(0, mC.hpOf("Main Body") - d);
    return " · Slam!: " + tabName(m) + " still takes " + d + " (BPD)";
  },
  ability: {
    name: "Slam! (smash)",
    ok: () => {
      const s = ST.cur.slam;
      return s && s.turn === ST.cur.turn && tabOf(s.t) ? "" : "Slam someone first (this turn)";
    },
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && !isAlly(t, ST) && (!ST.cur.slam || TAB_ID(t) !== ST.cur.slam.t)),
        "second opponent"
      ),
    use: i => {
      const t = tabOf(i.t),
        s = ST.cur.slam,
        m = s && tabOf(s.t);
      if (!t || !m) {
        note("Pick the second opponent.");
        return false;
      }
      const r = slamRoll(ST);
      pushIncoming(t, ST, {
        type: "ATT",
        label:
          "Slam! (" + tabName(m) + " smashed into them)" + (r.off.length ? " (without " + r.off.join(", ") + ")" : ""),
        total: r.total,
        dmg: computeFor(ST).stats.BPD | 0,
        landBy: "Slam!",
        slamT: s.t
      });
      delete ST.cur.slam;
      return "Attack Roll " + r.total + ": " + tabName(m) + " hurled at " + tabName(t);
    }
  },
  spellLand(p) {
    const d = p.dmg | 0,
      m = tabOf(p.slamT);
    ST.hp["Main Body"] = Math.max(0, C.hpOf("Main Body") - d);
    if (m) {
      const mC = computeFor(m);
      m.hp["Main Body"] = Math.max(0, mC.hpOf("Main Body") - d);
    }
    return (
      "Slam! smash: " + d + " damage (BPD) to " + tabName(ST) + "'s Main Body" + (m ? " and " + tabName(m) + "'s" : "")
    );
  },
  special: {
    rolls: ["ATT", "GRA"],
    part: "Main Body",
    land: p => {
      if (Object.values(ST.bound || {}).some(Boolean) || Object.values(ST.pen || {}).some(v => v > 0) || holdsAny(ST))
        return "can't be Slammed while Bound / Penetrated or holding someone";
      const an = clawAnchor(ST, "Slam!", tabOf(p.fromId));
      if (an) return an;
      placeIn(ST, "new");
      const A = tabOf(p.fromId);
      if (A) terrOffer(ST, "Slam!", A);
      if (A) A.cur.slam = { t: TAB_ID(ST), turn: A.cur.turn };
      return "Slammed Far (Slam! (smash): a second Attack Roll can hurl them into another opponent, BPD to both Main Bodies)";
    }
  }
});
REG("Slap", {
  special: {
    roll: "ATT",
    noDmg: 1,
    replace: 1,
    zoneSel: 1,
    land: p => {
      const R = ST.roll;
      const keep = { zone: R.zone, cloth: R.cloth, src: R.src };
      R.zone = p.zone || "B";
      R.cloth = C.cov && R.zone && clothPenaltyFor(C, R.zone).armor ? "auto" : "0";
      R.src = "Other / forced";
      const by = tabOf(p.fromId),
        n = by && dwFor(by, "Slap") ? 10 : 5; // Dedicated Warrior (~Perversion~): a +10 Modifier
      if (p.anima) ST.cur.sensAnima = p.animaX || 1; // Anima: its Sexual Damage cuts Max HP
      doSensRoll(n, "Slap from " + p.from);
      const s = R.lastS ? R.lastS.total : "";
      Object.assign(R, keep);
      return "Slap: Sensitivity Roll +" + n + " (" + s + "), no HP or clothing damage";
    }
  }
});
REG("Slow Breathing", {
  ability: {
    cost: { AP: 2 },
    ok: () => (!inBattle() ? "Battle only" : heldDown() ? "Not while Bound or Penetrated" : ""),
    use: () => {
      const n = dwFor(ST, "Slow Breathing") ? 100 : 50; // Dedicated Warrior (~Sensitivity~): Reduce PP by 100
      ST.cur.pp = Math.max(0, ST.cur.pp - n);
      return "PP −" + n;
    }
  }
});
REG("Squeezing Hug", {
  rules: { squeezingHug: 1 }
});
REG("Stance Change", {
  order: 30,
  // the chosen bonus for Technical / Defense; back to Balanced when Bound or Evasion is disabled
  mods(st, o) {
    const v = clamp(o.v | 0, 0, 40);
    if (v && ((o.tier | 0) === 2 || (o.tier | 0) === 3))
      return [[o.stanceKey || "ATT", v, "Stance Change (" + (o.tier === 2 ? "Technical" : "Defense") + ")"]];
  },
  sync(st, o) {
    if (
      (o.tier | 0) !== 0 &&
      (Object.values(st.bound || {}).some(Boolean) || computeFor(st).dice.disabled.has("EVA"))
    ) {
      o.tier = 0;
      (st.log = st.log || []).unshift({
        title: "Stance Change",
        body: "Back to Balanced (Bound or Evasion disabled)",
        turn: st.cur.turn,
        t: Date.now()
      });
    }
  },
  // Dedicated Warrior: 1 AP
  ability: {
    cost: () => ({ AP: dwFor(ST, "Stance Change") ? 1 : 2 }),
    ui: () => {
      const o = recOf(ST, "Stance Change");
      const k = (o && o.stanceKey) || "ATT";
      return (
        sel(
          "",
          [
            ["0", "Balanced"],
            ["1", "Power"],
            ["2", "Technical"],
            ["3", "Defense"]
          ].filter(([v]) => +v !== ((o && o.tier) | 0)),
          "",
          'class="abil-in" data-in="k" style="width:auto" aria-label="Switch to"'
        ) +
        numIn("≤40", (o && o.v) || 10).replace("<input ", '<input aria-label="Amount (≤40)" ') +
        sel(
          "",
          ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "STR", "RES", "BAR", "SHD", "DNEG"].map(r => [
            r,
            "+X to " + (RNAME[r] || "Damage Negation")
          ]),
          k,
          'class="abil-in" data-in="r" style="width:auto" aria-label="Bonus to"'
        )
      );
    },
    use: i => {
      const o = recOf(ST, "Stance Change");
      if (!o) return false;
      const s = +i.k;
      if (s === (o.tier | 0)) {
        note("Choose a different Stance.");
        return false;
      }
      // Technical can't give away more Base Physical Damage than they have (before the stance's own sacrifice)
      const bpd0 = (C.stats.BPD | 0) + ((o.tier | 0) === 2 ? clamp(o.v | 0, 0, 40) : 0);
      const v = clamp(+i.n || 0, 0, s === 2 ? Math.min(40, Math.max(0, bpd0)) : 40);
      const r = i.r || "ATT";
      if (s === 2 && !["ATT", "GRA", "LEW", "CUR", "VIO"].includes(r)) {
        note("Technical: pick an Offensive Roll.");
        return false;
      }
      if (s === 3 && ["ATT", "GRA", "LEW", "CUR", "VIO"].includes(r)) {
        note("Defense: pick a Reactionary or Damage Negation roll.");
        return false;
      }
      o.tier = s;
      o.v = v;
      o.stanceKey = r;
      return [
        "Balanced",
        "Power: −" + v + " Attack / Evasion, +" + v + " EPD / Resistance",
        "Technical: −" + v + " BPD, +" + v + " " + RNAME[r],
        "Defense: −" + v + " Offensive, +" + v + " " + (RNAME[r] || "Damage Negation")
      ][s];
    }
  }
});
REG("Stealth", {
  ability: {
    once: "battle",
    // Dedicated Warrior (~Deception~): Can Reactivate Stealth for 1 AP as long as they are not Near any Opponents
    dwAgain: () => !nearOf(ST).some(t => !isAlly(t, ST)),
    cost: () => ((ST.cur.abilUsed || {})["Stealth"] != null && dwFor(ST, "Stealth") ? { AP: 1 } : {}),
    // hide at the beginning of Any Battle (its first turn; assumed ruling, RULES-FOR-CLARIFICATION.md)
    ok: () =>
      fxFlag(ST, "glow")
        ? "Glow: can't hide"
        : fxFlag(ST, "gleamed")
          ? "Gleam: can't hide"
          : inBattle() && (ST.cur.turn | 0) > 1 && (ST.cur.abilUsed || {})["Stealth"] == null && !fxFlag(ST, "smoke") // a Smoke Bomb allows it
            ? "Only at the beginning of a Battle (its first turn)"
            : "",
    use: () => {
      addEffect(ST, {
        name: "Stealth",
        src: "Stealth",
        unique: 1,
        // Can freely Change Position while Threatened or Surrounded; a Charge!'s move keeps it, its attack ends it (user ruling 2026-11-26)
        flags: { stealth: 1, endOnAttack: 1, endOnHit: 1, freeMove: 1 },
        note: "Opponents use d10 for Offensive and Evasion against them; ends when hit or after an Offensive Roll"
      });
      return "Hidden";
    }
  }
});
// Sticky Fingers can steal Equipped Items with Dedicated Warrior (~Deception~), or with Unseen Hand: "Sticky Fingers will allow the
// Character to take Any Item from an Opponent as long as said Item isn't Hidden" (Hidden Stash's hidden Items stay safe)
const sfEquipped = A => dwFor(A, "Sticky Fingers") || hasName(A, "Unseen Hand");
REG("Sticky Fingers", {
  special: {
    roll: "GRA",
    replace: 1,
    ui: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      const L = t
        ? t.items.filter(
            o =>
              // Dedicated Warrior (~Deception~) or Unseen Hand: Can steal Equipped Items
              (!o.eq || sfEquipped(ST)) &&
              !o.dropped &&
              BYKEY[o.key] &&
              !o.hidden &&
              !(
                hasName(t, "Hidden Stash") &&
                !o.eq &&
                itemProps(BYKEY[o.key], o).w <= (dwFor(t, "hiddenStash") ? 2 : 1)
              )
          )
        : [];
      return `<div><label>Item to steal</label>${
        L.length
          ? sel(
              "roll.srItem",
              L.map(o => [o.id, o.label || BYKEY[o.key].n]),
              ST.roll.srItem || L[0].id
            )
          : '<input disabled value="no unequipped items">'
      }</div>`;
    },
    info: () => ({ item: ST.roll.srItem }),
    land: p => {
      const A = tabOf(p.fromId);
      const i = ST.items.findIndex(o => o.id === p.item && (!o.eq || (A && sfEquipped(A))) && !takeBlock(ST, o));
      if (!A || i < 0) return "nothing stolen";
      const o = ST.items.splice(i, 1)[0];
      o.eq = true;
      A.items.push(o);
      return (o.label || BYKEY[o.key].n) + " stolen by " + p.from;
    }
  }
});
// Sticky Goop: the ability spends HP (a Minimum of 1) to create a Sticky Rope, Clingy Glob or Gooey Trap: a Something of Note
// (o.goop = {k, by, made: the turn}) whose OD is the HP spent, Automatically Equipped. Each is used with a Grapple Roll (goopUse):
// the Rope and the Glob reach Far and Distant Opponents on the Same Turn they were created (Near after that); the Trap is Dropped at
// the user's Position. Those who possess Sticky Goop are Immune to all its Effects (goopImmune). The Rope or the Glob can be aimed at
// an Item of the Target's instead (o.toItem): it sticks to it, gooping it (x.gooped; the Glob's Weight goes with it). A gooped Item,
// or a Sticky Goop Item of someone else's, Equipped can't be Unequipped unless Destroyed or with an Escape Roll of 50+, Once per Turn
// against One Item (goopStuckWhy, actions.js). Left as rule text: pulling an Item with the Rope
const GOOP = { rope: "Sticky Rope", glob: "Clingy Glob", trap: "Gooey Trap" };
const GOOP_LIMB = /Arm|Leg|Tail|Tentacle|Wing|Snake Body/;
const goopImmune = t => !!t && hasName(t, "Sticky Goop");
// the Gooey Trap on st's Position (not theirs, not if they are Immune)
const gooeyAt = st => {
  const g = groupOf(st);
  return (
    (!!g &&
      !goopImmune(st) &&
      (ENC.traps || []).find(tr => tr.gooey && tr.group === g.id && tr.owner !== TAB_ID(st))) ||
    null
  );
};
const goopRopeOf = A => (A.items || []).find(o => o.goop && o.goop.k === "rope" && o.goop.on && !o.dropped);
function goopUI(st, o, i) {
  const G = o.goop,
    T = G.on && tabOf(G.on);
  if (G.k === "trap")
    return `<span class="tiny muted">Drop it at your Position (Grapple Roll: the Trap's Strength)</span>`;
  if (G.k === "rope" && T)
    return `<span class="tiny muted">stuck to ${esc(tabName(T))} (${esc(rangeBetween(st, T))}): Use to pull them (Distant to Far 1 AP, Far to Near 2 AP)</span>`;
  const far = G.made === st.cur.turn,
    L = TABS.filter(t => foeOf(t, st) && (far || rangeBetween(st, t) === "Near"));
  if (!L.length)
    return `<span class="tiny muted">no Opponent in reach${far ? "" : " (Near only after the turn it was made)"}</span>`;
  const to = L.some(t => TAB_ID(t) === o.to) ? o.to : TAB_ID(L[0]),
    t = tabOf(to);
  let h = `<label class="inline">At ${sel(
    `items.${i}.to`,
    L.map(x => [TAB_ID(x), tabName(x) + " (" + rangeBetween(st, x) + ")"]),
    to,
    'style="width:auto"'
  )}</label>`;
  {
    const I = goopItems(t);
    if (I.length)
      h += `<label class="inline">aim at ${sel(
        `items.${i}.toItem`,
        [["", G.k === "glob" ? "a Limb" : "them"]].concat(I.map(x => [x.id, itemName(x)])),
        I.some(x => x.id === o.toItem) ? o.toItem : "",
        'style="width:auto"'
      )}</label>`;
  }
  if (G.k === "glob" && !(o.toItem && goopItems(t).some(x => x.id === o.toItem))) {
    const P = computeFor(t)
      .parts.filter(p => GOOP_LIMB.test(p.n) && !t.bound[p.n])
      .map(p => p.n);
    h += P.length
      ? `<label class="inline">on ${sel(
          `items.${i}.limb`,
          P.map(n => [n, n]),
          P.includes(o.limb) ? o.limb : P[0],
          'style="width:auto"'
        )}</label>`
      : `<span class="tiny muted">no free Limb</span>`;
  }
  return h;
}
// the Items of t a Rope or a Glob can goop: on their person, not Hidden or stored, not gooped yet, not a Sticky Goop Item
const goopItems = t => (t.items || []).filter(x => BYKEY[x.key] && !x.hidden && !x.stored && !x.gooped && !x.goop);
// why st can't Unequip o now: a gooped Item, or a Sticky Goop Item that isn't theirs, sticks unless Destroyed; an Escape Roll of 50+
// (Once per Turn, One Item) frees it. "" when it comes off
function goopStuckWhy(st, o) {
  const theirs = o.goop && o.goop.by && o.goop.by !== TAB_ID(st);
  if (!(o.gooped || theirs) || o.broken || goopImmune(st)) return "";
  if (inBattle() && st.cur.goopEsc === st.cur.turn)
    return itemName(o) + " is stuck (Sticky Goop): Escape can be Rolled Once per Turn";
  st.cur.goopEsc = st.cur.turn;
  const r = rollTotal(st, "ESC").total;
  if (r >= 50) {
    log("Sticky Goop", "Escape " + r + " vs 50: " + itemName(o) + " Unequipped");
    return "";
  }
  return "Escape " + r + " vs 50: " + itemName(o) + " stays stuck (Sticky Goop: Destroy it or Escape 50+)";
}
// the AP: a Grapple 1; pulling with the Rope Distant to Far 1, Far to Near 2
function goopCost(o) {
  const T = o.goop.k === "rope" && o.goop.on && tabOf(o.goop.on);
  return { AP: T && rangeBetween(ST, T) === "Far" ? 2 : 1 };
}
function goopUse(st, o) {
  const G = o.goop;
  if (G.k === "rope" && G.on) return goopPull(st, o);
  if (G.k === "trap") {
    const g = groupOf(st);
    if (!g) return "no Position to Drop it at";
    if (terrNoTrap(st)) return terrNoTrap(st);
    if ((ENC.traps || []).some(tr => tr.gooey && tr.group === g.id))
      return "a Gooey Trap is already at this Position: Adding Multiple Traps at the Same Position will do Nothing";
    const r = rollTotal(st, "GRA");
    placeTrap("Gooey Trap", { gooey: 1, str: r.total, od: o.od, keep: 1 });
    G.gone = 1;
    return "Gooey Trap Dropped at " + groupLabel(g) + " (Strength " + r.total + ", Grapple Roll)";
  }
  const t = o.to && tabOf(o.to);
  if (!t || t === st || !foeOf(t, st)) {
    note("Pick who to throw it at.");
    return false;
  }
  const rg = rangeBetween(st, t);
  if (rg !== "Near" && G.made !== st.cur.turn) {
    note("Far or Distant only on the Same Turn it was created.");
    return false;
  }
  let part = "Main Body";
  const toItem = o.toItem && goopItems(t).some(x => x.id === o.toItem) ? o.toItem : "";
  if (G.k === "glob" && !toItem) {
    part = o.limb && computeFor(t).parts.some(p => p.n === o.limb) ? o.limb : "";
    if (!part || t.bound[part]) {
      note("Pick a free Limb.");
      return false;
    }
  }
  if (G.k === "rope" && goopRopeOf(st)) return "Only One Sticky Rope at a time";
  const r = rollTotal(st, "GRA");
  pushIncoming(t, st, {
    type: "GRA",
    label: GOOP[G.k] + " (Sticky Goop)",
    total: r.total,
    bstr: r.total,
    part,
    landBy: "Sticky Goop",
    goop: { k: G.k, id: o.id, item: toItem }
  });
  if (G.k === "glob") {
    G.thrown = 1;
    o.eq = false;
  } else G.out = TAB_ID(t);
  return GOOP[G.k] + " at " + tabName(t) + " (" + rg + "): Grapple Roll " + r.total;
}
// pulling the Rope's Target one range closer: Knock Down unless Immune, never a Lead Weight character; a Target whose BPD is
// Equal or Greater chooses to be pulled or to pull the user instead for 1 AP (t.pullBack, pullChoice)
function goopPull(st, o) {
  const t = tabOf(o.goop.on);
  if (!t) {
    delete o.goop.on;
    return "the Rope's Target is gone";
  }
  const rg = rangeBetween(st, t);
  if (rg === "Near") return tabName(t) + " is already Near";
  if (hasName(t, "Lead Weight")) return tabName(t) + " (Lead Weight) can't be pulled";
  if (!hasName(st, "Lead Weight") && (computeFor(t).stats.BPD | 0) >= (computeFor(st).stats.BPD | 0)) {
    t.pullBack = { by: TAB_ID(st), n: "Sticky Rope", from: rg };
    return (
      tabName(t) + "'s BPD is Equal or Greater: they choose to be pulled or to pull " + tabName(st) + " instead (1 AP)"
    );
  }
  return rg === "Distant" ? goopPullFar(st, t) : lassoPull(st, t);
}
// Distant to Far: t leaves for a Position Far from by's, Knock Down unless Immune
function goopPullFar(by, t) {
  const g = groupOf(by),
    n = splitOff(t);
  if (g && n) ENC.rel[relKey(n.id, g.id)] = "Far";
  encNormalize();
  let kd = "";
  if (!immuneTo(t, "Knock Down") && !t.status.some(s => s.name === "Knock Down")) {
    t.status.push({ name: "Knock Down", turns: (STATUS["Knock Down"] || {}).turns ?? null });
    statusHook(t, "Knock Down");
    kd = ", Knock Down";
  }
  return tabName(t) + " pulled Far" + kd;
}
// the Target removes the Rope: an Escape Roll against the Original Grapple Roll, Once per Turn, Removes All Ropes (Dropped at
// their Position)
function goopRopeEscape(st) {
  const L = st.goopRope || [];
  if (!L.length) return "";
  if (st.cur.ropeEsc === st.cur.turn) return "Once per Turn";
  st.cur.ropeEsc = st.cur.turn;
  const r = rollTotal(st, "ESC").total,
    need = Math.max(...L.map(x => x.str | 0));
  if (r < need) return "Escape " + r + " vs " + need + ": the Sticky Rope holds";
  L.forEach(x => {
    const A = tabOf(x.by),
      o = A && (A.items || []).find(y => y.id === x.id);
    if (!o) return;
    delete o.goop.on;
    delete o.goop.out;
    A.items.splice(A.items.indexOf(o), 1);
    o.eq = false;
    const g = groupOf(st);
    if (g) pileOf(g.id).push({ o, owner: TAB_ID(A) });
  });
  delete st.goopRope;
  return "Escape " + r + " vs " + need + ": every Sticky Rope Removed and Dropped";
}
function goopRopePrompt(st) {
  if (!(st.goopRope || []).length || (st.prompts || []).some(q => q.goopRope)) return;
  (st.prompts = st.prompts || []).push({
    id: uid(),
    goopRope: 1,
    title: "Sticky Rope",
    text:
      "A Sticky Rope is stuck to you. An Escape Roll against the Original Grapple Roll (" +
      Math.max(...st.goopRope.map(x => x.str | 0)) +
      ") Removes All Ropes, Once per Turn.",
    btns: [
      { label: "Roll Escape", fn: "goopRopeEsc", cls: "primary" },
      { label: "Not now", fn: "none" }
    ]
  });
}
REG("Sticky Goop", {
  order: 5,
  ability: {
    ui: () =>
      sel("", Object.entries(GOOP), "rope", 'class="abil-in" data-in="k" style="width:auto"') +
      numIn("HP (= its OD)", 1),
    use: i => {
      const k = GOOP[i.k] ? i.k : "rope",
        n = +i.n | 0,
        hp = computeFor(ST).hpOf("Main Body");
      if (n < 1) {
        note("A Minimum Cost of 1 HP is needed to create a Sticky Goop Item.");
        return false;
      }
      if (n >= hp) {
        note("Not enough HP (Main Body " + hp + ").");
        return false;
      }
      ST.hp["Main Body"] = hp - n;
      giveItem(ST, "Something of Note", GOOP[k] + " (Sticky Goop)", { eq: true });
      const o = ST.items[ST.items.length - 1];
      o.goop = { k, by: TAB_ID(ST), made: ST.cur.turn };
      o.od = o.odMax = n * (dwFor(ST, "Sticky Goop") ? 2 : 1); // Dedicated Warrior: Double HP
      if (k !== "rope") o.wSet = k === "glob" ? "Medium" : "Heavy";
      const h = heldAssign(ST, o);
      if (h) o.eq = false;
      return (
        GOOP[k] +
        " created: " +
        n +
        " HP spent, OD " +
        o.od +
        "/" +
        o.od +
        (h ? " (carried: " + h + ")" : " (Equipped)")
      );
    }
  },
  // the Grapple Roll landed (ST = the Target): the Rope sticks to them (st.goopRope; the user's copy knows who: o.goop.on); the
  // Glob restrains the Limb (it moves onto them, its Weight theirs, Equipped to that Limb: Two Successful Escape Rolls against the
  // Original Grapple Roll to remove it, or Destroy it)
  spellLand(p, A) {
    const G = p.goop || {},
      o = A && (A.items || []).find(x => x.id === G.id);
    if (!o) return "the " + (GOOP[G.k] || "Sticky Goop") + " is gone";
    if (goopImmune(ST)) {
      if (G.k === "glob") A.items.splice(A.items.indexOf(o), 1);
      else delete o.goop.out;
      return tabName(ST) + " possesses Sticky Goop: Immune to all its Effects";
    }
    // aimed at an Item: it sticks to it (the Item is gooped: sticky for whoever Equips it); the Glob goes with it (its Weight)
    if (G.item) {
      const x = ST.items.find(y => y.id === G.item);
      if (!x) return "the Item is no longer there";
      x.gooped = { k: G.k, by: TAB_ID(A) };
      if (G.k === "glob") {
        A.items.splice(A.items.indexOf(o), 1);
        o.eq = false;
        o.goop = { k: "glob", by: TAB_ID(A), onItem: x.id };
        ST.items.push(o);
      } else {
        o.goop.onItem = x.id;
        delete o.goop.out;
      }
      return (
        GOOP[G.k] +
        " stuck to " +
        itemName(x) +
        ": gooped (whoever Equips it can't Unequip it unless it is Destroyed or with an Escape Roll of 50+)" +
        (G.k === "glob" ? "; the Glob's Weight added" : "")
      );
    }
    if (G.k === "rope") {
      o.goop.on = TAB_ID(ST);
      delete o.goop.out;
      (ST.goopRope = ST.goopRope || []).push({ by: TAB_ID(A), id: o.id, str: p.total | 0 });
      goopRopePrompt(ST);
      return (
        "Sticky Rope stuck to " +
        tabName(ST) +
        ": it can be Targeted without a Roll; Escape Roll " +
        (p.total | 0) +
        "+ to Remove it"
      );
    }
    const l = p.part;
    if (!GOOP_LIMB.test(l || "") || ST.bound[l]) return "Clingy Glob: the " + l + " can't be restrained";
    A.items.splice(A.items.indexOf(o), 1);
    o.eq = true;
    o.slot = l;
    o.goop = { k: "glob", by: TAB_ID(A), stuck: l };
    ST.items.push(o);
    ST.bound[l] = true;
    (ST.boundStr = ST.boundStr || {})[l] = p.total | 0;
    (ST.boundBy = ST.boundBy || {})[l] = {
      by: "",
      name: "Clingy Glob (" + p.from + ")",
      with: "Clingy Glob",
      glob: o.id,
      need: 2
    };
    return (
      "Clingy Glob stuck to the " +
      l +
      " (Two Successful Escape Rolls of " +
      (p.total | 0) +
      "+ or Destroy it; no New Items Equipped there)"
    );
  },
  always: {
    // the Rope stuck to them can be Targeted without any need to Roll
    itemTargets(st) {
      return (st.goopRope || []).map(x => {
        const A = tabOf(x.by),
          o = A && (A.items || []).find(y => y.id === x.id);
        return {
          id: "goopr:" + x.id,
          label:
            "Sticky Rope (" +
            tabName(A || st) +
            ")" +
            (o ? " (" + o.od + "/" + o.odMax + " OD)" : "") +
            " · stuck to them",
          pen: 0,
          dropped: true
        };
      });
    },
    itemTargetHit(st, p) {
      const k = (p.item || {}).id || "";
      if (!/^goopr:/.test(k)) return;
      const id = k.slice(6),
        x = (st.goopRope || []).find(y => y.id === id),
        A = x && tabOf(x.by),
        o = A && (A.items || []).find(y => y.id === id);
      if (!o) return "the Sticky Rope is no longer there";
      if (p.type !== "ATT" && p.type !== "SPELL") return "Sticky Rope: no effect";
      const d = fl((p.dmg | 0) * (p.imbue || []).reduce((m, n) => m * ((IMBUE[n] && IMBUE[n].itemX) || 1), 1));
      o.od = Math.max(0, (o.od | 0) - d);
      if (o.od > 0) return "Sticky Rope −" + d + " OD (" + o.od + "/" + o.odMax + ")";
      st.goopRope = st.goopRope.filter(y => y !== x);
      A.items.splice(A.items.indexOf(o), 1);
      return "Sticky Rope −" + d + " OD: Destroyed";
    },
    // the Gooey Trap: Every Turn on its Position, an Escape Roll against its Strength at the Beginning of the Turn; failed, no
    // changing Positions (without Spells) and no Evasion Rolls until the next one
    turnStart(st, notes) {
      goopRopePrompt(st);
      const e = fxNamed(st, "Gooey Trap");
      if (e) removeEffect(st, e.id);
      const tr = gooeyAt(st),
        O = tr && tabOf(tr.owner);
      if (!tr || !O || isAlly(O, st)) return;
      const r = rollTotal(st, "ESC").total;
      if (r >= (tr.str | 0)) {
        notes.push("Gooey Trap: Escape " + r + " vs " + tr.str + ": not stalled");
        return;
      }
      addEffect(st, {
        name: "Gooey Trap",
        src: tr.ownerName,
        dis: ["EVA"],
        flags: { noMove: 1, battleOnly: 1 },
        note: "Stuck in the Gooey Trap: no changing Positions (without Spells) or Evasion Rolls this turn"
      });
      notes.push("Gooey Trap: Escape " + r + " vs " + tr.str + ": stuck (no moving, no Evasion this turn)");
    }
  }
});
REG("Striking Pose", {
  ability: {
    cost: { AP: 1 },
    ok: () => (TABS.length > 1 ? "" : "Nobody is watching"),
    use: () => {
      // Dedicated Warrior (~Style~): Striking Pose +4, Flourish +6, Showboasting −2 AP, Centerpiece +6, Outshine −6
      const dw = dwFor(ST, "Striking Pose");
      const n = hasName(ST, "Flourish") && ST.cur.actedTurn === ST.cur.turn ? (dw ? 6 : 4) : dw ? 4 : 2;
      ST.cur.sp = Math.min(C.stats.SP, ST.cur.sp + n);
      ST.cur.spGain = ST.cur.turn;
      const t = ["SP +" + n];
      if (hasName(ST, "Showboasting")) {
        ST.cur.discount = dw ? 2 : 1;
        t.push("next action −" + ST.cur.discount + " AP");
      }
      if (hasName(ST, "Centerpiece"))
        nearAllies().forEach(a => {
          a.cur.sp = Math.min(computeFor(a).stats.SP, a.cur.sp + (dw ? 6 : 4));
          t.push(tabName(a) + " +" + (dw ? 6 : 4) + " SP");
        });
      if (hasName(ST, "Outshine"))
        nearOpps().forEach(a => {
          a.cur.sp = Math.max(0, a.cur.sp - (dw ? 6 : 4));
          t.push(tabName(a) + " −" + (dw ? 6 : 4) + " SP");
        });
      ST.cur.poseTurn = ST.cur.turn;
      return t.join(" · ");
    }
  }
});
REG("Stylish Finisher", {
  order: 5,
  orders: { landed: 5.1 },
  rules: { finisherPrompt: 1 },
  // defeating with full SP: EP = a quarter of their max SP
  landed(A, o, T, p, dealt) {
    const aC = computeFor(A);
    if (dealt > 0 && (T ? computeFor(T).hpOf("Main Body") <= 0 : p.defeated) && A.cur.sp >= aC.stats.SP) {
      const ep = fl(aC.stats.SP / 4) * (dwFor(A, "Stylish Finisher") ? 2 : 1); // Dedicated Warrior (~Style~): Extra EP is Doubled
      A.lvl.ep = (A.lvl.ep | 0) + ep;
      return "Stylish Finisher: +" + ep + " EP";
    }
  }
});
REG("Swagger", {
  rules: { swagger: 1 }
});
REG("Swift Withdraw", {
  rules: { swiftWithdraw: 1 }
});
// Bulldozed: a Knock Down they inflict halves the target's AP for 2 turns (Takedown Flip applies it itself)
REG("Bulldozed", {
  order: 20,
  rules: { "brutal40:Knock Down": 1 }, // Dedicated Warrior (~Brutality~): Knock Down in the Top Forty Percent (effects.js physStatusLand)
  inflicted(A, o, T, L) {
    if (!L.includes("Knock Down") || fxNamed(T, "Bulldozed")) return;
    addEffect(T, { name: "Bulldozed", src: tabName(A), mods: { "AP/": 2 }, turns: 2, note: "AP halved for 2 turns" });
    return " · Bulldozed: AP halved for 2 turns";
  }
});
REG("Takedown Flip", {
  ability: {
    cost: { AP: 2 },
    ui: () => pickTab(boundByMe(), "character you have Bound"),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      if (computeFor(t).dice.disabled.has("EVA")) {
        note("Their Evasion is already Disabled.");
        return false;
      }
      if (immuneTo(t, "Knock Down")) {
        note(tabName(t) + " is immune to Knock Down.");
        return false;
      }
      if (!t.status.some(s => s.name === "Knock Down"))
        t.status.push({
          name: "Knock Down",
          turns: STATUS["Knock Down"] && STATUS["Knock Down"].turns != null ? STATUS["Knock Down"].turns : null
        });
      let x = tabName(t) + " Knocked Down";
      // Dedicated Warrior (~Restrain~): Inflict Physical Damage based on their BPD to the Main Body (or Head)
      if (dwFor(ST, "Takedown Flip")) {
        const d = fl((C.stats.BPD | 0) * (C.pdFactor || 1)),
          tC = computeFor(t),
          part = i.part === "Head" && tC.parts.some(p => p.n === "Head") ? "Head" : "Main Body";
        t.hp[part] = Math.max(0, tC.hpOf(part) - d);
        x += ", " + part + " −" + d + " HP";
      }
      if (hasName(ST, "Bulldozed")) {
        addEffect(t, {
          name: "Bulldozed",
          src: tabName(ST),
          mods: { "AP/": 2 },
          turns: 2,
          note: "AP halved for 2 turns"
        });
        x += ", AP halved for 2 turns";
      }
      return x;
    }
  }
});
REG("Tension Relief", {
  order: 5,
  orders: { landed: 5.01 },
  landed(A, o, T, p) {
    if (hitIsAtt(p)) {
      const n = dwFor(A, "Tension Relief") ? 10 : 5; // Dedicated Warrior (~Sensitivity~): Reduce PP by 10
      A.cur.pp = Math.max(0, A.cur.pp - n);
      return "Tension Relief: " + tabName(A) + " −" + n + " PP";
    }
  }
});
// Think Fast with Combat Pragmatist: "All Items can be thrown to Damage Opponents" (roll.tfItem: an Item that isn't a Weapon, its
// damage as Combat Pragmatist's); without it only the Weapon chosen is thrown
// Explosives (an Explosive Categorization included: Egg Nuke's Curse Egg) can be thrown without it
const tfOK = (st, o) =>
  !o.dropped &&
  !!BYKEY[o.key] &&
  !itemIs(o, "weapon") &&
  (hasName(st, "Combat Pragmatist") || itemExplosive(o) || (BYKEY[o.key].n === CAPT && capFree(o.id))); // C.A.P.T.U.R.E: "with Think Fast"
const tfItem = st => (st.roll.tfItem && st.items.find(o => o.id === st.roll.tfItem && tfOK(st, o))) || null;
REG("Think Fast", {
  special: {
    roll: "ATT",
    anyRange: 1,
    ui: () => {
      const L = ST.items.filter(o => tfOK(ST, o));
      if (!L.length) return "";
      return `<div><label>Throw</label>${sel(
        "roll.tfItem",
        [["", "The Weapon chosen"]].concat(
          L.map(o => [o.id, (o.label || BYKEY[o.key].n) + " (W" + itemProps(BYKEY[o.key], o).w + ")"])
        ),
        ST.roll.tfItem || ""
      )}</div>`;
    },
    get dmg() {
      const o = tfItem(ST);
      // a Curse Egg does its damage by exploding (eggBoom, after)
      return o ? () => (o.curseEgg ? 0 : cpItemDmg(o)) : undefined;
    },
    // Right Back At Ya: "Can be used with Whirlwind Dance, but will require Multiple Items to toss at Each Target and Quick Draw to use Unequipped Items"
    whirlOK: () => hasName(ST, "Right Back At Ya"),
    // thrown at Far Characters; Dedicated Warrior (~Item Mastery~): Distant Characters and Positions are Targetable
    ok: () => {
      const r = rbayNow(ST);
      if (r && r.k === "two" && rollTargets().some(t => TAB_ID(t) === r.first))
        return "Right Back At Ya: the second hit needs a different target";
      if (rollMode() === "whirl") {
        const n = rollTargets().length,
          m = ST.items.filter(o => itemIs(o, "weapon") && (o.eq || hasName(ST, "Quick Draw"))).length;
        if (m < n)
          return (
            "Right Back At Ya with Whirlwind Dance: one Item for each target (" +
            n +
            " targets, " +
            m +
            " Items" +
            (hasName(ST, "Quick Draw") ? "" : " equipped; Quick Draw lets unequipped Items count") +
            ")"
          );
      }
      return !dwFor(ST, "Think Fast") && rollTargets().some(t => t !== ST && rangeBetween(ST, t) === "Distant")
        ? "Think Fast reaches Far characters (Distant with Dedicated Warrior)"
        : "";
    },
    label: "Think Fast (throw)",
    // Right Back At Ya: the return trip (next turn) and the second target (Dedicated Warrior) cost 0 AP
    get noAP() {
      return !!rbayNow(ST) && rbayOn(ST);
    },
    info: () => {
      const r = rbayNow(ST);
      if (!rbayOn(ST)) return {};
      const W = { rbay: 1, rbayW: ST.roll.weapon || null };
      if (!r) return W;
      r.used = 1;
      if (r.k === "back") {
        // "Damage for the return trip is limited to the Extra Damage of the Item itself"
        const w = ST.items.find(o => o.id === ST.roll.weapon);
        return Object.assign(W, { rbayBack: 1, dmg: w ? itemEPD(w) | 0 : 0 });
      }
      return Object.assign(W, { rbay2: 1 });
    },
    after: () => {
      if (rbayNow(ST) && rbayNow(ST).used) delete ST.cur.rbay;
      const egg = tfItem(ST);
      // Egg Nuke: the thrown Curse Egg explodes on impact, where it was thrown
      if (egg && egg.curseEgg && egg.nuke) {
        ST.items = ST.items.filter(o => o !== egg);
        log("Egg Nuke", eggBoom(egg, rollTargets()[0] || null));
        return;
      }
      const w = egg || ST.items.find(o => o.id === ST.roll.weapon);
      // without Right Back At Ya the Item stays where it lands (an Integrated Item can't be dropped)
      if (!hasName(ST, "Right Back At Ya") && !isInteg(w)) {
        if (w) {
          w.eq = false;
          w.dropped = true;
          itemEvent(ST, w, "dropped");
        }
      }
    }
  }
});
REG("Tight Hold", {
  rules: { tightHold: 1 }
});
REG("Tinker", {
  ability: ABIL.Repair
});
REG("Too Cool For You", {
  order: 5,
  orders: { onAbility: 5.01 },
  // Striking Pose: their last pending hit deals True Damage; a defeat with it gives +2 SP
  onAbility: {
    "Striking Pose"(st, o, i, r) {
      let last = null;
      TABS.forEach(t =>
        (t.incoming || []).forEach(p => {
          if (p.fromId === TAB_ID(st) && (p.dmg | 0) > 0) last = p;
        })
      );
      if (last) {
        last.trueDmg = (last.trueDmg | 0) + (last.dmg | 0);
        last.dmg = 0;
        last.coolSP = 1;
        // Dedicated Warrior (~Style~): Can bypass Immunities (user ruling 2026-11-21: everything except C.O.N.D.O.M.S.)
        if (dwFor(st, "Too Cool For You")) last.coolBypass = 1;
        last.label += " (True Damage)";
        return r + " · Too Cool For You: " + last.label + " deals True Damage";
      }
    }
  },
  always: {
    trueDealt(st, T, p) {
      if (p.coolSP && computeFor(T).hpOf("Main Body") <= 0) {
        st.cur.sp = Math.min(computeFor(st).stats.SP, st.cur.sp + 2);
        return " · Too Cool For You: " + tabName(st) + " +2 SP";
      }
    }
  }
});
REG("Toss!", {
  order: 20,
  // "Requires Shove! & 30 Or Greater BPD" (the Doc of 2026-12-07): the BPD half, as a warning on the owned Trait
  ownWarn(st) {
    const b = computeFor(st).stats.BPD | 0;
    return b < 30 ? ["Requires 30 Or Greater BPD (has " + b + ")"] : [];
  },
  // a failed toss still moves them, with 1 Physical Direct Damage to the Main Body (and Airborne for 1 Turn if that was the toss)
  missed(A, o, p, k, T) {
    if (p.sr !== "Toss!") return;
    const an = clawAnchor(T, "Toss!", A);
    if (an) return " · " + an;
    const tC = computeFor(T);
    T.hp["Main Body"] = Math.max(0, tC.hpOf("Main Body") - 1);
    placeIn(T, "new");
    terrOffer(T, "Toss!", A);
    const ev = p.tossAir && elevOf(T) !== "Airborne" ? elevForce(T, "Airborne", "Toss!") : "";
    return " · Toss!: still thrown Far (1 damage)" + (ev ? " · " + ev : "");
  },
  special: {
    roll: "GRA",
    cost: { AP: 1 },
    ok: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      return heldDown() ||
        holdsAny(ST) ||
        (t &&
          (holdsAny(t) || Object.values(t.bound || {}).some(Boolean) || Object.values(t.pen || {}).some(v => v > 0)))
        ? "Not while anyone involved is Bound / Penetrated or holding someone"
        : "";
    },
    // "Opponents can be smashed into a Far or Distant Second Opponent with a Successful Grapple Roll, dealing Base Physical Damage to
    // the Main Body. Opponents who had their Allies Tossed into them will receive Half (Rounded Down) Base Physical Damage"
    land: p => {
      const A = tabOf(p.fromId);
      const an = clawAnchor(ST, "Toss!", A);
      if (an) return an;
      const d = A ? computeFor(A).stats.BPD | 0 : 0;
      placeIn(ST, "new");
      if (A) terrOffer(ST, "Toss!", A);
      const t2 = p.tossInto && tabOf(p.tossInto);
      let x = "";
      if (t2 && t2 !== ST) {
        ST.hp["Main Body"] = Math.max(0, C.hpOf("Main Body") - d);
        // Dedicated Warrior (~Movement~): Full Base Physical Damage inflicted on the Second Opponent
        const full = A && dwFor(A, "Toss!"),
          h = full ? d : fl(d / 2),
          t2C = computeFor(t2);
        t2.hp["Main Body"] = Math.max(0, t2C.hpOf("Main Body") - h);
        x =
          " · " +
          d +
          " damage (BPD) to the Main Body · " +
          tabName(t2) +
          " hit for " +
          h +
          (full ? " (BPD)" : " (half BPD)");
      }
      const ev = p.tossAir && elevOf(ST) !== "Airborne" ? elevForce(ST, "Airborne", "Toss!") : "";
      return "Tossed Far" + x + (ev ? " · " + ev : "");
    },
    replace: 1,
    info: () => ({ tossInto: ST.roll.tossInto || "", tossAir: ST.roll.tossAir ? 1 : 0 }),
    ui: () =>
      `<div><label>Toss into</label>${sel("roll.tossInto", [["", "— no one —"]].concat(TABS.filter(t => t !== ST && rangeBetween(ST, t) !== "Near").map(t => [TAB_ID(t), tabName(t) + " (" + rangeBetween(ST, t) + ")"])), ST.roll.tossInto || "")}</div><div>${chk("roll.tossAir", !!ST.roll.tossAir, "Airborne for 1 Turn")}</div>`
  }
});
REG("Trick Shot", {
  rules: { trickShot: 1 }
});
// Trick Shot: "Any Attack that spends Ammo": the Attack's weapon is Ranged and it has Ammo (Ammo Run's count, or Special Ammo loaded)
function trickAmmo(st) {
  const w = st.roll.weapon && (st.items || []).find(o => o.id === st.roll.weapon),
    t2 = w && BYKEY[w.key] && tierOf(BYKEY[w.key], w, 2);
  if (!t2 || !/^Ranged/.test(t2[0])) return false;
  return trkGet(st, "ammo") > 0 || (st.items || []).some(o => o.eq && itemIs(o, "loaded"));
}
// Vacuum Blast: Physical Attacks reach Far / Distant, with a Spell's −10 against Distant targets
REG("Vacuum Blast", {
  order: 30,
  // an Attack made with it (at a Far / Distant Opponent) Cannot be Imbued with Elementals
  imbueAllow(st, o, ok) {
    return (st.roll.type || "") === "ATT" && rollTargets().some(t => rangeBetween(st, t) !== "Near") ? false : ok;
  },
  rangeMod(st, o, v, key, T) {
    // Dedicated Warrior (~Technique~): No Distant Penalty. +10 Attack Roll against Far & Distant Enemies
    if (dwFor(st, "Vacuum Blast")) return T.some(t => rangeBetween(st, t) !== "Near") ? Math.max(0, v) + 10 : v;
    if (T.some(t => rangeBetween(st, t) === "Distant" && !regRule(t, "seenFar")) && !regRule(st, "rangeMod"))
      return v - 10;
  },
  rules: { anyRange: 1 }
});
REG("Vacuum Jump!", {
  order: 20,
  // Disabled while Airborne (a Leg Bound or at 0 HP): the effect ends; with nothing else keeping them up, Freefall (lands safely only
  // through Jump!, which needs the same Legs)
  sync(st) {
    const e = fxNamed(st, "Airborne (Vacuum Jump!)");
    if (!e) return;
    const c = computeFor(st);
    if (!c.parts.some(p => /Leg/.test(p.n) && (c.hpOf(p.n) <= 0 || st.bound[p.n]))) return;
    removeEffect(st, e.id);
    const f = fallDown(st, "Vacuum Jump!");
    st.log.unshift({
      title: "Vacuum Jump!",
      body: "Disabled (a Leg is Bound or at 0 HP)" + (f ? ": " + f : ""),
      turn: st.cur.turn,
      t: Date.now()
    });
  },
  ability: {
    cost: () => (dwFor(ST, "Vacuum Jump!") ? {} : { AP: 1 }), // Dedicated Warrior (~Movement~): 0 AP Cost
    toggle: () => !!fxNamed(ST, "Airborne (Vacuum Jump!)"),
    use: () => {
      const o = fxNamed(ST, "Airborne (Vacuum Jump!)");
      if (o) {
        removeEffect(ST, o.id);
        // ending it themselves: they land safely (through Jump!), unless something else keeps them up
        if (elevOf(ST) === "Airborne" && !elevMeans(ST, "Airborne").length) elevSet(ST, "Grounded", "Vacuum Jump!");
        return "Landed";
      }
      if (elevPinned(ST)) {
        note(tabName(ST) + " is forcibly Grounded.");
        return false;
      }
      addEffect(ST, {
        name: "Airborne (Vacuum Jump!)",
        src: "Vacuum Jump!",
        upkeepAP: 1,
        flags: { airborne: 1 },
        note: "Airborne: 1 AP per turn; ends if a Leg is Bound or at 0 HP (then Freefall)"
      });
      if (elevOf(ST) !== "Airborne") elevSet(ST, "Airborne", "Vacuum Jump!");
      return "Airborne";
    }
  }
});
// Anti-Virus Software: "can Damage the Virus with either Physical or Combat Spells without the need to Roll. The AP, Mana Cost, and
// Damage … is identical to the Infected Character": [key, label, Mana, Damage]
function virusHits(st) {
  const c = computeFor(st);
  return [["P", "Physical", 0, fl(((c.stats.BPD | 0) + (c.stats.EPD | 0)) * c.pdFactor)]]
    .concat(
      (c.spell || []).map(s => ["S:" + s.tier, s.tier + " Spell", pkCost(s.tier, "Single", "Normal", 0), s.dmg | 0])
    )
    .map(([k, l, m, d]) => [k, l + " (1 AP" + (m ? ", " + m + " Mana" : "") + "): " + d, m, d]);
}
REG("Virtual Illness", {
  actions: {
    virusHit(el) {
      const e = ST.temps[+el.dataset.i],
        h = virusHits(ST).find(x => x[0] === el.value);
      if (!e || !h || !(e.flags && e.flags.virus)) return;
      if (ST.cur.inBattle && auto("abilityCost")) {
        if (ST.cur.ap < 1) return note("Needs 1 AP.");
        if (h[2] && manaHave(ST) < h[2]) return note("Needs " + h[2] + " Mana.");
        ST.cur.ap--;
      } else if (h[2] && manaHave(ST) < h[2]) return note("Needs " + h[2] + " Mana.");
      if (h[2]) manaSpend(ST, h[2]);
      const was = e.hp | 0;
      e.hp = Math.max(0, was - h[3]);
      e.note = String(e.note || "").replace(/Virus HP \d+/, "Virus HP " + e.hp);
      if (!e.hp) removeEffect(ST, e.id);
      log("Anti-Virus", h[1] + " · Virus HP " + was + " → " + e.hp + (e.hp ? "" : ": destroyed"));
      commit();
    }
  },
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  always: {
    turnStart(st, notes) {
      const v = st.temps.find(e => e.flags && e.flags.virus && e.flags.hidden);
      if (!v) return;
      const r = rollTotal(st, "RES").total;
      if (r >= (v.flags.findRes || 50)) {
        delete v.flags.hidden;
        notes.push("Polymorphic virus found (Resistance " + r + ")");
      } else notes.push("Polymorphic virus still hidden (Resistance " + r + ")");
    }
  },
  ability: {
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && !isAlly(t, ST) && techOf(t)),
        "opponent with Tech"
      ) +
      numIn("AP to spend", 1) +
      sel(
        "",
        [["", "Plain virus"]].concat(
          ["Polymorphic", "Multipartite", "Companion"].filter(n => hasName(ST, n)).map(n => [n, n])
        ),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ) +
      tkSel() +
      tkScopeSel(),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      const sp = TK_VIRUS[i.sp] && hasName(ST, "Technokinesis") ? i.sp : "";
      const sc = sp ? tkScope(i) : "Single",
        L = sc === "Single" ? [t] : tkReach(t, sc).filter(techOf);
      const paid = sp ? tkPay(sp, sc) : "";
      if (paid === false) return false;
      const ap = Math.max(1, +i.n || 1);
      if (!sp && auto("abilityCost")) {
        if (ST.cur.ap < ap) {
          note("Not enough AP.");
          return false;
        }
        ST.cur.ap -= ap;
      }
      return L.map(x => virusOn(x, i, sp, ap)).join(" · ") + (paid || "");
    }
  }
});
// t is infected (One Virus at a Time)
function virusOn(t, i, sp, ap) {
  const cg = cyGuard(t, "Antivirus", "Virtual Illness", ST);
  if (cg) return tabName(t) + ": " + cg;
  {
    {
      t.temps = t.temps.filter(e => !e.name.startsWith("Virus"));
      const tech = techOf(t);
      const vf =
          tech === "War Trophy"
            ? { sensD10: 1 }
            : tech === "Battery Bitch"
              ? { mrDrain: 1 }
              : tech === "Perverse Palladium"
                ? { ppNegOff: 1 }
                : tech === "Transformative Mech Suit"
                  ? { mechLock: 1 }
                  : tech === "Power Armor"
                    ? { batteryX: 4 }
                    : tech === "Metallic Frame"
                      ? { sensX2: 1 }
                      : tech === "Refined Automatonic Pacification Equipment (R.A.P.E)"
                        ? { sensDealtHalf: 1 }
                        : {},
        vm = {};
      if (tech === "Cybernetics") {
        const n = mechCyb(t);
        if (n) {
          vm.RES = -n;
          vm.MR = -2 * n;
        }
      }
      if (vf.mechLock && mechFull(t)) {
        const mo = mechRec(t);
        mo.tier = 0;
        mechSync(t, mo);
      }
      // Dedicated Warrior (~Tech Savvy~): Virus HP is Doubled; Polymorphic needs a Resistance Roll of 70 or Higher
      const vhp = (sp ? TK_VIRUS[sp] : ap * 20) * (dwFor(ST, "Virtual Illness") ? 2 : 1); // Technokinesis: by Spell Tier
      addEffect(t, {
        name: "Virus" + (i.k ? ": " + i.k : ""),
        src: tabName(ST),
        hp: vhp,
        mods: vm,
        flags: Object.assign(
          { virus: 1 },
          vf,
          // Dedicated Warrior (~Tech Savvy~): Multipartite's True Damage is Increased to 10; Companion: Number of Turns x 10
          i.k === "Multipartite" ? { multipartite: dwFor(ST, "Virtual Illness") ? 10 : 5 } : {},
          i.k === "Companion" ? { companion: dwFor(ST, "Virtual Illness") ? 10 : 5 } : {},
          i.k === "Polymorphic" ? { hidden: 1, findRes: dwFor(ST, "Virtual Illness") ? 70 : 50 } : {}
        ),
        age: 0,
        note:
          (VIRUS[tech] || "") +
          " · Virus HP " +
          vhp +
          " (Anti-Virus attacks: no roll; AP, Mana and damage as the infected character's own)" +
          (i.k === "Polymorphic"
            ? " · hidden until Resistance " + (dwFor(ST, "Virtual Illness") ? 70 : 50) + "+"
            : "") +
          (i.k === "Multipartite" ? " · " + (dwFor(ST, "Virtual Illness") ? 10 : 5) + " True Damage per turn" : "") +
          (i.k === "Companion" ? " · +" + (dwFor(ST, "Virtual Illness") ? 10 : 5) + " to Gremlin per turn" : "")
      });
      return tabName(t) + " infected (" + tech + ", " + vhp + " HP)";
    }
  }
}
REG("Waist Grab", {
  special: {
    roll: "GRA",
    part: "Main Body",
    // Soul, Dedicated Warrior (~Restrain~): Waist Grab | +10 Grapple when Targeting Main Body
    bonus: st => (dwFor(st, "Waist Grab") ? [10, "Waist Grab (Dedicated Warrior)"] : null),
    land: p => {
      addEffect(ST, { name: "Waist Grab", src: p.from, dis: ["EVA"], note: "Grabbed around the waist by " + p.from });
      return "Evasion disabled";
    }
  }
});
REG("Weapon Mastery", {
  order: 5,
  orders: { landed: 5.06, missed: 5.06 },
  // not by a Counter Dodge or Parry (neither can Activate Weapon Mastery)
  landed(A, o, T, p) {
    if (!p.freeRoll && hitIsAtt(p) && !p.counter && !p.parry) {
      const t = freeNext(A, "ATT", "Weapon Mastery");
      // "Weapon Mastery and Double Cast can be used together, giving Two Additional Unseen Hand Offensive Rolls"
      return p.sr === "Unseen Hand" && hasName(A, "Double Cast") ? t + " · " + freeNext(A, "ATT", "Double Cast") : t;
    }
  },
  // Dedicated Warrior (~Technique~): a Second Physical Attack as long as they Roll a 50 or Higher (hit or not)
  missed(A, o, p) {
    if (!p.freeRoll && hitIsAtt(p) && !p.counter && !p.parry && (p.total | 0) >= 50 && dwFor(A, "Weapon Mastery"))
      return freeNext(A, "ATT", "Weapon Mastery");
  }
});
REG("Whirlwind Dance", {
  rules: { whirlwind: 1 }
});
REG("Work Up", {
  ability: {
    cost: { AP: 1 },
    ok: () => (inBattle() ? "" : "Battle only"),
    use: () => {
      const n = dwFor(ST, "Work Up") ? 100 : 50; // Dedicated Warrior (~Sensitivity~): Increase PP by 100
      ST.cur.pp = Math.min(C.ppMax, ST.cur.pp + n);
      return "PP +" + n;
    }
  }
});
REG("Wrongful Insertion", {
  rules: { itemViolate: 1 }
});
// Zoom!: changes Position freely while Threatened or Surrounded (not with a leg Bound or at 0 HP); AP ×2 is its data toggle. Its record
// is in reg/terrain.js (it hosts what Terrain does to everyone)
// ---- Burrow! (Doc of 2026-12-24): Grounded to Subsurface (Submerged at once) for 2 AP, 1 less with Dangerous Claws and 1 less with
// Dedicated Warrior; also one of the Elevation buttons (reg/elevation.js elevWays). Against an Offensive Roll it stands in for the
// Evasion Roll: the dive is paid once (cur.burT = its turn), and every waiting Roll outside the Top 20% goes over their head. A Top
// 20% Roll has to be Rolled against; failing (cur.burOut = the turn) ends it for the rest of the Turn
const burrowCost = st => Math.max(0, 2 - (hasName(st, "Dangerous Claws") ? 1 : 0) - (dwFor(st, "Burrow!") ? 1 : 0));
const burrowUnder = st => st.cur.burT === st.cur.turn && elevOf(st) === "Subsurface";
const burrowWhy = st =>
  elevOf(st) !== "Grounded"
    ? "Must Be Grounded"
    : elevPinned(st)
      ? "Forcibly Grounded"
      : elevOk("Subsurface")
        ? ""
        : "Subsurface is Unavailable here";
const burrowMay = (st, p) => st.cur.burOut !== st.cur.turn && gaapCan(st, p) && (burrowUnder(st) || !burrowWhy(st));
REG("Burrow!", {
  order: 20,
  ability: {
    cost: () => ({ AP: burrowCost(ST) }),
    ok: () => burrowWhy(ST),
    use: () => {
      elevSet(ST, "Subsurface", "Burrow!");
      return "dug down: Subsurface, Submerged";
    }
  },
  reaction: {
    when: p => !p.top && burrowMay(ST, p) && (burrowUnder(ST) || !inBattle() || (ST.cur.ap | 0) >= burrowCost(ST)),
    label: "Burrow! (instead of Evasion)",
    run: () => {
      if (burrowUnder(ST)) return { negate: 1, txt: "already underground: it passes over them" };
      const c = inBattle() && auto("abilityCost") ? burrowCost(ST) : 0;
      ST.cur.ap -= c;
      elevSet(ST, "Subsurface", "Burrow!");
      ST.cur.burT = ST.cur.turn;
      return { negate: 1, txt: "burrowed underneath (Subsurface, −" + c + " AP)" };
    }
  },
  accepted(st, o, p) {
    if (!p.top || !burrowMay(st, p)) return;
    st.cur.burOut = st.cur.turn;
    bcLog(st, "Burrow!", "Failed against a Top Twenty Percent Roll: no more Burrowing away from Rolls this Turn");
  },
  always: {
    battleEnd(st) {
      delete st.cur.burT;
      delete st.cur.burOut;
    }
  }
});
// ---- Another One: 20 SP for one more use of a Characteristic or Trait limited to Once per Turn or Battle (cur.again = {name: {t: the
// turn, n: times}}; Dedicated Warrior: twice). An Ability's or Special Roll's use is let through once more (cur.againOK = {key: the
// turn, or "battle"}, spent where the use is marked: abilities.js, actions.js); the others clear their own mark
const againOk = (st, k) => {
  const v = (st.cur.againOK || {})[k];
  return v != null && (v === "battle" || v === st.cur.turn);
};
const againSpend = (st, k) => {
  if (againOk(st, k)) delete st.cur.againOK[k];
};
// the marks kept on the character: [name, "turn" or "battle", is it used up, clear it]
const againTurn = (n, f) => [n, "turn", st => st.cur[f] != null && st.cur[f] === st.cur.turn, st => delete st.cur[f]];
const againOpp = (n, k) => [
  n,
  "turn",
  st => ((st.cur.oppOnce || {})[k] || {}).turn === st.cur.turn,
  st => delete st.cur.oppOnce[k]
];
const againWake = (n, z) => [
  n,
  "battle",
  st => (st.cur.awaken || {})[z] != null && st.cur.turn >= st.cur.awaken[z] + 6, // Awakened 3 turns and its Backlash 3: over
  st => {
    delete st.cur.awaken[z];
    awakenStart(st, z);
  }
];
const AGAIN = [
  againTurn("Flex", "flexTurn"),
  againTurn("Lock On", "lockOnTurn"),
  againTurn("Portal Slice", "sliceTurn"),
  againTurn("Shift Phase", "phaseTurn"),
  againTurn("Teleportation", "tpOther"),
  againTurn("Escape Artist", "escArtist"),
  againTurn("Exotic Meat", "wormTurn"),
  againTurn("Amorphous Blob", "blobRx"),
  againTurn("Prodigious Spellslinger", "shatterTurn"),
  againTurn("Quick Retrieval", "qrTurn"),
  againTurn("Swift Withdraw", "swTurn"),
  againTurn("Prepared", "prepFrom"),
  againOpp("Ambush", "ambush"),
  againOpp("Assassin", "assassin"),
  [
    "Quick Strike",
    "turn",
    st => qsUsedUp(st),
    st => {
      if (dwFor(st, "Quick Strike")) st.cur.srTwice["Quick Strike"] = 1;
      else delete st.cur.srUsed["Quick Strike"];
    }
  ],
  ["Blinding Draw", "turn", st => (st.cur.bdraw || {}).turn === st.cur.turn, st => delete st.cur.bdraw],
  [
    "Draconic Spirit",
    "turn",
    st => st.cur.breathTurn === st.cur.turn || Object.values(st.cur.breathHeads || {}).includes(st.cur.turn),
    st => {
      delete st.cur.breathTurn;
      Object.keys(st.cur.breathHeads || {}).forEach(
        h => st.cur.breathHeads[h] === st.cur.turn && delete st.cur.breathHeads[h]
      );
    }
  ],
  [
    "Determined",
    "battle",
    st => (st.cur.determined | 0) >= (dwFor(st, "Determined") ? 2 : 1),
    st => st.cur.determined--
  ],
  againWake("Awakened Power: Nipples", "N"),
  againWake("Awakened Power: Clit", "CT"),
  ["Henshin A Go Go Baby!", "battle", st => !!st.cur.henshinUsed && !isMG(st), st => (st.cur.henshinUsed = false)],
  [
    "Carnal Mode Transformation",
    "battle",
    st => !!st.cur.carnalUsed && !carnalOn(recOf(st, "Carnal Mode Transformation")),
    st => {
      delete st.cur.carnalUsed;
      const n = "Carnal Mode Transformation";
      if ((st.cur.pp | 0) >= 1000) REGS[n].ppChange(st, recOf(st, n), 0, st.cur.pp);
    }
  ]
];
const againMax = st => (dwFor(st, "Another One") ? 2 : 1);
// what can be Reactivated now: [{n, once, free}]
function againList(st) {
  const L = [],
    add = (n, once, free) => {
      const r = (st.cur.again || {})[n];
      if (r && (once === "battle" || r.t === st.cur.turn) && r.n >= againMax(st)) return;
      if (!L.some(x => x.n === n)) L.push({ n, once, free });
    },
    let1 = (k, once) => () => ((st.cur.againOK = st.cur.againOK || {})[k] = once === "battle" ? "battle" : st.cur.turn),
    fits = e => !e || !["Item", "Curse", "Blessing"].includes(e.b);
  abilEntries().forEach(([e, X]) => {
    const once = abilOnce(e, X);
    if (once && fits(e) && abilUsed(e, X)) add(e.n, once === "battle" ? "battle" : "turn", let1("a:" + e.n, once));
  });
  Object.keys(st.cur.srUsed || {}).forEach(k => {
    const [n, vs] = k.split("@"),
      sr = SR[n];
    if (!sr || !sr.once || !fits(E.find(e => e.n === n)) || againOk(st, "s:" + k)) return;
    const u = st.cur.srUsed[k];
    if (sr.once !== "battle" && u !== st.cur.turn) return;
    if (sr.dwTwice && dwFor(st, n) && ((st.cur.srTwice || {})[k] | 0) < 2) return;
    const t = vs && tabOf(vs);
    add(n + (t ? " (" + tabName(t) + ")" : ""), sr.once === "battle" ? "battle" : "turn", let1("s:" + k, sr.once));
  });
  AGAIN.forEach(([n, once, used, free]) => {
    if (hasName(st, n) && used(st)) add(n, once, () => free(st));
  });
  // Comfy: each Enhanced or Integrated Spell once per battle for no Mana (reg/styles.js)
  Object.keys(st.cur.comfyUsed || {}).forEach(k => {
    if (BYKEY[k]) add("Comfy: " + BYKEY[k].n, "battle", () => delete st.cur.comfyUsed[k]);
  });
  // Cybernetics, Auto-Stimulate: once per turn (reg/cymods.js)
  [
    ["stimN", "Nipple"],
    ["stimCT", "Clit"]
  ].forEach(([k, g]) => {
    if (cyUsed(st, k)) add("Auto-Stimulate (" + g + ")", "turn", () => delete st.cur.cyUse[k]);
  });
  return L;
}
REG("Another One", {
  order: 20,
  ability: {
    cost: { SP: 20 },
    ok: () => (againList(ST).length ? "" : "Nothing limited to Once per Turn or Battle has been used up"),
    ui: () =>
      sel(
        "",
        againList(ST).map(x => [x.n, x.n + " (once per " + x.once + ")"]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      const L = againList(ST),
        x = L.find(q => q.n === (i || {}).k) || L[0];
      if (!x) return false;
      const G = (ST.cur.again = ST.cur.again || {}),
        r = G[x.n];
      G[x.n] = { t: ST.cur.turn, n: r && (x.once === "battle" || r.t === ST.cur.turn) ? r.n + 1 : 1 };
      x.free();
      return x.n + " can be used once more this " + (x.once === "battle" ? "Battle" : "Turn");
    }
  },
  always: {
    battleEnd(st) {
      delete st.cur.again;
      delete st.cur.againOK;
    }
  }
});
// ---- Denied: 20 SP prevents One Neutral or Offensive Action from a Near Opponent (Dedicated Warrior: one from each of them). An
// Offensive Action they have made is stopped while its Roll waits (every copy of it, whoever it is against); otherwise their next
// one of the kind picked is (the effect's flag denied: "Offensive", "Neutral" or "any", for their next Turn). What it cost stays spent
const denyOpp = (st, t) => !!t && t !== st && !isAlly(t, st) && rangeBetween(st, t) === "Near";
const denyRoll = p => OFFR.includes(p.type) || p.type === "SPELL";
// two waiting Rolls of the one Action: the copies of an AOE / Omni Roll (P.grp), or one Action's several Rolls ("(roll 1 of 3)")
const denyBase = p => (/ \(roll \d+ of \d+\)$/.test(p.label || "") ? p.label.replace(/ \(roll \d+ of \d+\)$/, "") : "");
const denySame = (p, q) =>
  q.fromId === p.fromId &&
  (q.id === p.id ||
    (!!p.grp && q.grp === p.grp) ||
    (!!denyBase(p) && denyBase(q) === denyBase(p) && Math.abs(q.t - p.t) < 50));
function denyStop(st, p) {
  let n = 0;
  TABS.forEach(t => {
    const L = t.incoming || [],
      k = L.filter(q => !denySame(p, q));
    n += L.length - k.length;
    if (k.length < L.length) t.incoming = k;
  });
  if (n) tellAttacker(p, "Denied by " + tabName(st) + ": prevented");
  return n;
}
// the last Offensive Action t has waiting on anyone
const denyLast = t =>
  TABS.flatMap(x => (x.incoming || []).filter(p => p.fromId === TAB_ID(t) && denyRoll(p)))
    .sort((a, b) => a.t - b.t)
    .pop();
function denyNext(st, t, kind) {
  fxList(t)
    .filter(e => e.flags && e.flags.denied)
    .forEach(e => removeEffect(t, e.id));
  addEffect(t, {
    name: "Denied",
    src: tabName(st),
    turns: 1,
    flags: { denied: kind },
    note: "Their next " + (kind === "any" ? "Neutral or Offensive" : kind) + " Action is prevented"
  });
}
// st takes an Action of this kind: "" or why it is prevented (which uses the denial up)
function denyNow(st, kind) {
  const e = fxList(st).find(x => x.flags && x.flags.denied && (x.flags.denied === "any" || x.flags.denied === kind));
  if (!e) return "";
  removeEffect(st, e.id);
  return "Denied by " + e.src + ": the " + kind + " Action is prevented";
}
REG("Denied", {
  order: 20,
  reaction: {
    when: p => denyRoll(p) && (ST.cur.sp | 0) >= spCut(ST, 20) && denyOpp(ST, tabOf(p.fromId)),
    label: "Denied (20 SP)",
    run: p => {
      if (auto("abilityCost")) ST.cur.sp -= spCut(ST, 20);
      const more = dwFor(ST, "Denied") ? nearOpps().filter(t => TAB_ID(t) !== p.fromId) : [],
        L = more.map(denyLast).filter(Boolean);
      denyStop(ST, p);
      L.forEach(q => denyStop(ST, q));
      return {
        negate: 1,
        txt: "prevented (−20 SP)" + (L.length ? " · also " + L.map(q => q.from + "'s " + q.label).join(", ") : "")
      };
    }
  },
  ability: {
    cost: { SP: 20 },
    ok: () => (nearOpps().length ? "" : "No Opponent is Near"),
    ui: () =>
      (dwFor(ST, "Denied") ? "" : pickTab(nearOpps(), "the opponent")) +
      sel(
        "",
        (nearOpps().some(denyLast) ? [["now", "the Offensive Action they just made"]] : []).concat([
          ["any", "their next Action"],
          ["Offensive", "their next Offensive Action"],
          ["Neutral", "their next Neutral Action"]
        ]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      const all = nearOpps(),
        k = (i || {}).k || "any",
        T = dwFor(ST, "Denied") ? all : [all.find(t => TAB_ID(t) === (i || {}).t) || all[0]];
      if (k !== "now") {
        T.forEach(t => denyNext(ST, t, k));
        return T.map(tabName).join(", ") + ": next " + (k === "any" ? "" : k + " ") + "Action prevented";
      }
      const L = T.map(denyLast).filter(Boolean);
      if (!L.length) {
        note("They have no Offensive Action waiting.");
        return false;
      }
      L.forEach(p => denyStop(ST, p));
      return "prevented " + L.map(p => p.from + "'s " + p.label).join(", ");
    }
  },
  always: {
    battleEnd(st) {
      fxList(st)
        .filter(e => e.flags && e.flags.denied)
        .forEach(e => removeEffect(st, e.id));
    }
  }
});
