// ======================= REGISTRY: Body Characteristics =======================
// One REG("Name", { … }) per entry, in alphabetical order. Slots and their arguments: see reg/core.js.
REG("Aggressive", {
  apOnly: { label: "Tentacle", re: /^Tentacle$/, lost: apPartLost }
});
// Amorphous Blob (tiers = States: Solid, Semi-Solid, Liquid). Solid: immune to Physical Status Effects but Knock Down;
// Semi-Solid: immune to all of them, Direct Physical Damage halved, Combat Spells ×2; Liquid: can't be targeted by Offensive
// Rolls and can't act. Left as rule text: Stuck, Super Gelatinous Bound Roll Strength, Limited Transformation, Unusual
// Penetration, Struggle / Resistance vs Magic halved, Liquid's escape, unequipping and uses per battle.
const PHYS_SE = ["Bleed", "Concussed", "Broken", "Severed", "Knock Down"];
const blobLiquid = t => {
  const o = recOf(t, "Amorphous Blob");
  return !!o && (o.tier | 0) === 2;
};
REG("Amorphous Blob", {
  order: 30,
  immuneTest(st, o, n, b) {
    const k = o.tier | 0;
    return k === 1 ? PHYS_SE.includes(b) : k === 0 ? PHYS_SE.includes(b) && b !== "Knock Down" : false;
  },
  damaged(st, o, r, p) {
    if ((o.tier | 0) !== 1 || !(r.d > 0) || !p) return r;
    if (p.type === "SPELL") {
      r.d *= 2;
      r.txt = (r.txt || "") + "Semi-Solid: Spell damage ×2 · ";
    } else if (p.type === "ATT") {
      r.d = fl(r.d / 2);
      r.txt = (r.txt || "") + "Semi-Solid: Physical Damage halved · ";
    }
    return r;
  },
  block(st, o) {
    if ((o.tier | 0) === 2) return ["Liquid", "A Puddle can't make Actions"];
  },
  always: {
    block(st) {
      const t = st.roll.type || "";
      if (!OFFR.includes(t) && !t.startsWith("SPELL:") && !t.startsWith("TSPELL:")) return;
      const L = rollTargets().find(x => x !== st && blobLiquid(x));
      if (L) return ["Liquid", tabName(L) + " is a Puddle: immune to Offensive Rolls"];
    }
  }
});
REG("Animal Ears", {
  order: 5,
  immune: [
    "Smoke Bomb",
    "False Doll",
    "Rune Trap",
    "Void",
    "Invisibility",
    "Unseen Danger",
    "Stealth",
    "Devious Trap",
    "Stalker Tentacle",
    "Flasher",
    "Bael",
    "Blindfold"
  ],
  // with Blind Savant a loud noise costs −100 instead of −10
  mods(st, o) {
    const l = condLabel(o, "Loud noise");
    if (l && (o.c || {})[l] && hasName(st, "Blind Savant"))
      return [
        ["OFF", -90, "Animal Ears + Blind Savant (loud noise)"],
        ["REACT", -90, "Animal Ears + Blind Savant (loud noise)"]
      ];
  },
  boostRules: { secondEvasion: 1 },
  trapImmune() {
    return true;
  }
});
REG("Ankle Biter", {
  rules: { smallTarget: 1 }
});
REG("Aphrodisiac Cum", {
  order: 5,
  rules: { refractoryPlus: 1 },
  orders: { cumInto: 5.01 },
  cumInto(st, o, t, hole) {
    const i = CUM_AT[hole] ?? 0;
    const pp = [5, 10, 15, 20][i],
      sb = [2, 4, 6, 8][i];
    t.cur.pp = Math.min(computeFor(t).ppMax, t.cur.pp + pp);
    addEffect(t, {
      name: "Aphrodisiac Cum",
      src: tabName(st),
      next: true,
      mods: { SEN: sb },
      note: "+" + sb + " to the next Sensitivity Roll"
    });
    if (hole === "Oral" && !fxNamed(t, "Aphrodisiac Cum (Oral)"))
      addEffect(t, {
        name: "Aphrodisiac Cum (Oral)",
        src: tabName(st),
        unique: 1,
        flags: { oralSens: 1, battleOnly: 1 },
        note: "Lewd / Violate force Oral Sensitivity Rolls this battle"
      });
    return tabName(t) + " +" + pp + " PP";
  }
});
REG("Attack Order", {
  ability: {
    ok: voiceBlock,
    use: () => {
      const L = [ST].concat(nearOf(ST).filter(t => isAlly(t, ST)));
      const b = 2 * L.length;
      L.forEach(t =>
        addEffect(t, {
          name: "Attack Order",
          src: tabName(ST),
          unique: 1,
          mods: { OFF: b * grantX(ST, t) },
          turns: 1,
          note: "Coordinated: +" + b * grantX(ST, t) + " while targeting the same opponent (participants spend 1 AP)"
        })
      );
      return L.length + " participants: +" + b + " Offensive this turn";
    }
  }
});
REG("Attractive Privilege", {
  order: 5,
  orders: { targeted: 5.03 },
  // Lewd / Violate against them are doubled
  targeted(st, o, P) {
    if (P.type === "LEW" || P.type === "VIO") {
      P.total *= 2;
      P.label += " (×2 Attractive Privilege)";
    }
  },
  grantIn(st, o, x) {
    return x * 2;
  }
});
REG("Audacious", {
  ability: {
    toggle: () => !!ST.cur.audacious,
    use: () => {
      ST.cur.audacious = !ST.cur.audacious;
      return ST.cur.audacious ? "Next combat roll: d2 after modifiers (1 = ×2, 2 = 0)" : "Audacious cancelled";
    }
  }
});
// Awakened Power: once per battle, Awakened for 3 turns then Backlash for 3
const NIP_ERECT = s => {
  const c = s.chars.find(
    o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].g === "Nipples" && BYKEY[o.key].s === "Main"
  );
  const f = c && BYKEY[c.key].fl;
  return f && f.nipT != null ? f.nipT : 100;
};
const CLIT_ERECT = s => {
  const c = s.chars.find(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].g === "Clit" && BYKEY[o.key].s === "Main");
  const f = c && BYKEY[c.key].fl;
  return f && f.clitT != null ? f.clitT : 100;
};
function awakenStart(st, z) {
  const n = z === "N" ? "Awakened Power: Nipples" : "Awakened Power: Clit";
  const o = recOf(st, n);
  if (!o || !st.cur.inBattle) return;
  st.cur.awaken = st.cur.awaken || {};
  if (st.cur.awaken[z]) return;
  if ((st.cur.pp | 0) < (z === "N" ? NIP_ERECT(st) : CLIT_ERECT(st))) return;
  st.cur.awaken[z] = st.cur.turn;
  awakenSync(st);
  log(n, "Awakened for 3 turns, then Backlash for 3");
}
function awakenSync(st) {
  [
    ["N", "Awakened Power: Nipples"],
    ["CT", "Awakened Power: Clit"]
  ].forEach(([z, n]) => {
    const o = recOf(st, n);
    if (!o) return;
    const t0 = (st.cur.awaken || {})[z];
    const age = t0 == null ? -1 : st.cur.turn - t0;
    setCond(o, "Awakened", age >= 0 && age < 3);
    setCond(o, "Backlash", age >= 3 && age < 6);
  });
}
REG("Avatar", {
  order: 30,
  // no conventional Defeat: the Main Body at 0 HP only disables their Traits (the Controller isn't built, so nothing Defeats them yet)
  defeatAt() {
    return "no";
  },
  rules: { avatar: 1, scentless: 1, downTraitsOff: 1 },
  immune: [
    "Bleed",
    "Concussed",
    "Broken",
    "Severed",
    "Knock Down",
    "Mana Void",
    "Hibernate",
    "Lewd Healing",
    "Breath Play",
    "Aphrodisiac Breath",
    "Aphrodisiac Fluid",
    "Aphrodisiac Cum",
    "Invigorating Cum"
  ],
  // and every Hemokinesis Trait, Consumable, Ointment, Apothecary Concoction and effect from Milk
  immuneTest(st, o, n, b, e) {
    const it = E.find(x => x.b === "Item" && x.n === b);
    return (
      !!(e && e.g === "Hemokinesis") ||
      !!(it && (it.s === "Consumable" || it.s === "Ointments")) ||
      /Concoction|Milk/.test(b)
    );
  }
});
REG("Awakened Power: Clit", {
  order: 30,
  sensPost(st, o) {
    if ((st.roll.zone || "P") === "CT" && st.roll.src !== "Other / forced") awakenStart(st, "CT");
  },
  sync(st) {
    awakenSync(st);
  },
  always: {
    battleStart(st) {
      st.cur.awaken = {};
    },
    battleEnd(st) {
      st.cur.awaken = {};
    }
  }
});
REG("Awakened Power: Nipples", {
  order: 30,
  sensPost(st, o) {
    if ((st.roll.zone || "P") === "N" && st.roll.src !== "Other / forced") awakenStart(st, "N");
  },
  sync(st) {
    awakenSync(st);
  }
});
REG("Barded", {
  apOnly: { label: "Tentacle", re: /^Tentacle$/, lost: apPartLost }
});
REG("Beaming Gaze", {
  special: {
    roll: "ATT",
    noAP: 1,
    once: "turn",
    cost: { SP: 10 },
    anyRange: 1,
    dmg: () => C.stats.SP,
    label: "Beaming Gaze"
  }
});
// an equipped Mask keeps the Mouth closed: Beast Tongue and Mouthful can't be used
const maskOn = st => (st.items || []).some(o => itemActive(o) && BYKEY[o.key].n === "Mask");
REG("Beast Tongue", {
  boostRules: { tongueDouble: 1 },
  rules: { ejacHole: { hole: "Oral", stage: 1, pct: 20, why: "Beast Tongue" } },
  apOnly: { label: "Tongue", re: /Tongue/, lost: (st, P, h) => (maskOn(st) ? "Mask equipped" : apPartLost(st, P, h)) }
});
// Packing Heat / Stallion / Behemoth and Girthy: opponent Sensitivity bonus on a successful Cock Violate at Stage 2+ (one label for the total)
const OPP_SEN_GIRTHY = [4, 8, 12];
function cockOppSen(st, P, t, info, b) {
  const R = st.roll,
    type = rollInfoType(info);
  if (!b || !(type === "VIO" && /Cock/.test(R.part || "Cock") && !/Tentacle|Arm|Item/.test(R.part || ""))) return;
  const h = holeFor(P.zone),
    stg = h ? t.pen[h] | 0 : 0;
  if (stg < 1) return;
  P.sensBonus = (P.sensBonus | 0) + b;
  const re = / \(\+(\d+) opponent Sensitivity\)/;
  if (re.test(P.label)) P.label = P.label.replace(re, (m, x) => " (+" + (+x + b) + " opponent Sensitivity)");
  else P.label += " (+" + b + " opponent Sensitivity)";
}
// grown by Grower, Not A Shower: doubled
const mainCockOppSen = (st, P, t, info) =>
  cockOppSen(
    st,
    P,
    t,
    info,
    C.flags.blank && C.flags.blank.Cock
      ? 0
      : (C.flags.oppSen | 0) * (st.cur.grown && hasName(st, "Grower, Not A Shower") ? 2 : 1)
  );
REG("Behemoth", {
  order: 30,
  send(st, o, P, t, info) {
    mainCockOppSen(st, P, t, info);
  }
});
REG("Bite Down", {
  // won: Physical Damage to what penetrated them; lost: a Cock / Tentacle Ejaculates, and the Violate lands with two Oral Sensitivity Rolls at double PP
  reaction: {
    when: p => p.type === "VIO" && p.zone === "O",
    roll: "ATT",
    label: "Bite Down (Attack)",
    win: p => {
      const A = tabOf(p.fromId);
      return A ? hitTab(A, penetrator(p), C.stats.BPD + C.stats.EPD) : "";
    },
    lose: "an accidental Ejaculation; two Oral Sensitivity Rolls at double PP",
    loseFx: p => {
      p.doubleSens = 1;
      p.ppX = (p.ppX || 1) * 2;
      const A = tabOf(p.fromId);
      if (A && /Cock|Tentacle/.test(p.using || "Cock"))
        A.prompts.push({
          id: uid(),
          title: "Bite Down",
          text: tabName(ST) + "'s failed bite sets you off: Ejaculate.",
          btns: [{ label: "Forced Ejaculation", fn: "ejacForced", arg: -1, cls: "primary" }]
        });
    }
  }
});
REG("Blind Savant", {
  order: 30,
  rules: { noSight: 1 },
  immune: [
    "Spiral Pupils",
    "Sneak Peek Distraction",
    "Stalker Tentacle",
    "Smoke Bomb",
    "Flashbang",
    "Fake Threat",
    "Bael",
    "Void",
    "Invisibility",
    "Unseen Danger",
    "Stealth",
    "Flasher",
    "Positive Reinforcement",
    "Blindfold",
    "Trance Goggles",
    "Dazzled"
  ],
  // defending: Stalker Tentacle's d10 Evasion doesn't apply; Evasion two / three dice tiers lower against Far / Distant attackers
  targeted(st, o, P, A) {
    const tC = computeFor(st);
    if (P.sr === "Stalker Tentacle") delete P.defDice;
    const rg = hasName(st, "Animal Ears") ? "" : rangeBetween(A, st);
    if (rg === "Far" || rg === "Distant") {
      const d = diceDown(tC.dice.EVA || 100, rg === "Far" ? 2 : 3);
      P.defDice = Object.assign({}, P.defDice || {}, { EVA: d || 1 });
      if (!d) P.undodge = true;
    }
  },
  // attacking: unseen / Marked targets don't change their dice; two / three tiers lower against Far / Distant
  diceVs(st, o, a, key, t, dice) {
    const [dv, dn] = a;
    if (!OFFR.includes(key)) return a;
    const T = rollTargets();
    if (T.length !== 1) return a;
    let d = dice,
      n = "";
    if (dn && !/unseen|Marked/.test(dn)) {
      d = dv;
      n = dn;
    }
    const rg = hasName(st, "Animal Ears") ? "" : rangeBetween(ST, T[0]);
    if (rg === "Far" || rg === "Distant") {
      const x = diceDown(d, rg === "Far" ? 2 : 3);
      return [x || 1, (n ? n + "; " : "") + "Blind Savant vs " + rg + ": d" + (x || "— (disabled)")];
    }
    return [d, n];
  },
  block(st) {
    const t = ST.roll.type || "";
    if (!OFFR.includes(t)) return;
    const T0 = rollTargets();
    if (T0.length !== 1 || hasName(st, "Animal Ears")) return;
    const rg = rangeBetween(ST, T0[0]);
    if ((rg === "Far" || rg === "Distant") && !diceDown(C.dice[t] || 100, rg === "Far" ? 2 : 3))
      return ["Blind Savant", "Dice lowered below d10 against a " + rg + " target: the roll is disabled"];
  }
});
REG("Bloom Tentacle", {
  order: 20,
  orders: { send: 5.02 },
  // Nipple / Clit Tentacle rolls ignore clothing (Singular Type: penalties doubled)
  send(st, o, P) {
    if (
      (P.type === "LEW" || P.type === "VIO") &&
      /Tentacle/.test(st.roll.part || "") &&
      (P.zone === "N" || P.zone === "CT")
    ) {
      P.bareSkin = 1;
      if (boosted(st, "Bloom Tentacle")) P.bloom = 1;
    }
  },
  // Singular Type: Nipple / Clit penalty results doubled (bloomX is set by its Lewd Rolls)
  always: {
    sensPenalty(st, mods) {
      if (mods && st.cur.bloomX) return Object.fromEntries(Object.entries(mods).map(([k, v]) => [k, v * 2]));
    }
  }
});
REG("Brainwashing Cum", {
  order: 5,
  rules: { refractoryPlus: 1 },
  orders: { cumInto: 5.02 },
  cumInto(st, o, t, hole) {
    const i = CUM_AT[hole] ?? 0;
    stackFx(
      t,
      "Brainwashing Cum",
      tabName(st),
      "RES",
      -[2, 4, 6, 8][i],
      e => "Resistance " + e.mods.RES + " until " + tabName(st) + " is Defeated or the battle ends"
    );
    return tabName(t) + " Resistance " + -[2, 4, 6, 8][i];
  }
});
REG("Bumpy Tentacle", {
  order: 5,
  orders: { send: 5.06 },
  send(st, o, P) {
    if (P.type === "VIO" && /Tentacle/.test(st.roll.part || ""))
      P.sensBonus = (P.sensBonus | 0) + (boosted(st, "Bumpy Tentacle") ? 20 : 5);
  }
});
REG("Clean Conscience", {
  order: 30,
  sync(st) {
    if ((st.cur.pp | 0) >= 1000) swapChar(st, "Clean Conscience", "Perverted Thoughts", "1000 PP reached: Purity lost");
  }
});
REG("Clench", {
  ability: {
    cost: { AP: 1 },
    ok: () => ((ST.pen.Ass | 0) > 0 ? "" : "Nothing is in your Ass"),
    use: () => {
      const b = (ST.penBy || {}).Ass;
      const A = b && tabOf(b.by);
      if (A) {
        A.ejac.delays = (A.ejac.delays | 0) + 1;
        addEffect(A, { name: "Clenched", src: tabName(ST), turns: 1, note: "Ejaculation delayed by " + tabName(ST) });
      }
      return "Ejaculation delayed" + (A ? " for " + tabName(A) : "");
    }
  }
});
REG("Cock Metamorphose", {
  ability: {
    cost: () => ({ AP: hasName(ST, "Amorphous Blob") || hasName(ST, "True Shapeshifter") ? 0 : 1 }),
    use: () => {
      const g = ST.id.genitals;
      ST.id.genitals = g === "Both" ? "Pussy" : "Both";
      setTimeout(() => lockSweep("Genitals changed to " + ST.id.genitals + "."), 0);
      return "Genitals " + g + " → " + ST.id.genitals;
    }
  }
});
REG("Codependency", {
  order: 5,
  grantOut(st, o, x) {
    return x * 2;
  }
});
REG("Comakinetic Generation", {
  ability: {
    once: "turn",
    ui: () => {
      const L = E.filter(e => e.b === "Body" && e.g === "Hair" && e.s === "Main");
      const cur = ST.chars.find(o => BYKEY[o.key] && BYKEY[o.key].g === "Hair" && BYKEY[o.key].s === "Main");
      return sel(
        "",
        L.map(e => [e.key, e.n]),
        cur ? cur.key : "",
        'class="abil-in" data-in="k" style="width:auto"'
      );
    },
    use: i => {
      const o = ST.chars.find(o => BYKEY[o.key] && BYKEY[o.key].g === "Hair" && BYKEY[o.key].s === "Main");
      if (!i.k) return false;
      const was = o ? BYKEY[o.key].n : "none";
      if (o) o.key = i.k;
      else ST.chars.push({ id: uid(), key: i.k, tier: 0, tier2: 0, v: 0, k: {}, on: true });
      return (
        "Main Hair " +
        was +
        " → " +
        BYKEY[i.k].n +
        " (extra Hair Mana returns to MM; Secondaries that need a longer length are disabled)"
      );
    }
  }
});
REG("Come Get Some", {
  ability: {
    once: "turn",
    ok: voiceBlock,
    ui: () => {
      const G = ENC.groups.filter(g => g !== groupOf(ST) || g.members.length > 1);
      return sel(
        "",
        G.map(g => [g.id, groupLabel(g)]),
        "",
        'class="abil-in" data-in="g" style="width:auto"'
      );
    },
    use: i => {
      const g = ENC.groups.find(x => x.id === i.g);
      if (!g) return false;
      const L = g.members.map(tabOf).filter(t => t && t !== ST && !isAlly(t, ST));
      L.forEach(t => {
        const o = fxNamed(t, "Come Get Some");
        if (o) {
          o.mods.OFF = (o.mods.OFF | 0) + 5;
          o.turns = 3;
        } else
          addEffect(t, {
            name: "Come Get Some",
            src: tabName(ST),
            mods: { OFF: 5 },
            turns: 3,
            flags: { taunt: TAB_ID(ST) },
            note: "Must target " + tabName(ST) + " (spend 1 AP to ignore)"
          });
      });
      return "Taunted " + L.map(tabName).join(", ");
    }
  }
});
REG("Concentrated Mana Milk", {
  order: 30,
  // Mana lost through Lactation ×2 / ×4 / ×6
  sensPre(st, o) {
    const zone = st.roll.zone || "P";
    if ((zone === "B" || zone === "N") && st.status.some(s => s.name === "Lactating"))
      st.cur.lactX = (st.cur.lactX ?? 1) * ([2, 4, 6][o.tier | 0] || 2);
  },
  // Milk Jugs suckled from her ×2 / ×4 / ×6
  onSpell: {
    "Suckle"(t, o, caster, r) {
      if (!/MJ from/.test(String(r))) return r;
      const k = [2, 4, 6][o.tier | 0] || 2,
        got = boosted(caster, "Suckle") ? 100 : 50;
      trkAdd(caster, "mj", got * (k - 1));
      return r + " · Concentrated Mana Milk ×" + k + " (" + got * k + " MJ)";
    }
  }
});
REG("Contortionist", {
  order: 30,
  // penalties for targeting their limbs are doubled
  targetPen(st, o, v) {
    if (v && /Arm|Leg/.test(ST.roll.vsPart || "")) return v * 2;
  },
  sync(st, o) {
    setCond(
      o,
      "Escape",
      Object.values(st.bound || {}).some(Boolean) ||
        Object.values(st.pen || {}).some(v => v > 0) ||
        (st.peApplied || []).some(r => !r.dis)
    );
  }
});
// Purifying / Corrupting Cum: Corruption and damage by where the Semen went
const CUM_LOC = { Outside: 0, Oral: 1, Ass: 2, Pussy: 3 },
  CUM_CORR = [2, 4, 6, 8],
  CUM_DMG = [2, 5, 20, 60];
REG("Corrupting Cum", {
  order: 30,
  rules: { refractoryPlus: 1 },
  cum(A, o, hole, t) {
    const out = [];
    const i = CUM_LOC[hole] ?? 0;
    if (["Heroine", "Villain", "Distinguished"].includes(t.id.type)) {
      const resist = t.id.type === "Heroine" && rollCheck(t, "RES", A.cur.lastHit | 0 || 50, "Corrupting Cum");
      if (resist) out.push("Corrupting Cum resisted");
      else {
        const dC = corrGain(t, CUM_CORR[i]);
        out.push("Corrupting Cum: +" + dC + " Corruption");
      }
    }
    if (hasName(t, "Holy") || isMG(t) || dragonOrigin(t) === 2) {
      const tC = computeFor(t);
      t.hp["Main Body"] = Math.max(0, tC.hpOf("Main Body") - CUM_DMG[i]);
      out.push("Corrupting Cum burns: −" + CUM_DMG[i] + " HP");
    }
    return out.join(" · ") || undefined;
  }
});
REG("Cybernetics", {
  advanced: {
    init(o, e) {
      const cy = {};
      (e.k || []).forEach((k, j) => {
        const n = (o.k || {})[j] | 0;
        if (!n) return;
        const [grp, mod] = k[0].split(": ");
        let gid = CY_LEGACY[grp];
        if (grp === "Main Body") gid = ["Strength", "Reinforced", "Balance"].includes(mod) ? "External" : "Internal";
        const g = CY_BY[gid];
        if (!g) return;
        const nm = mod.replace(/ \(.*\)$/, "");
        const host = g.multi
          ? "*"
          : g.host.test("Main Body")
            ? "Main Body"
            : g.host.test("Head")
              ? "Head"
              : g.id === "Arm"
                ? "Right Arm"
                : g.id === "Leg"
                  ? "Right Leg"
                  : g.id === "Tail"
                    ? "Tail"
                    : g.id === "Tentacle"
                      ? "Tentacle"
                      : "Main Body";
        cy[host + "|" + gid + "|" + nm] = n;
      });
      o.adv.cy = cy;
      o.adv.oc = "off";
      o.adv.lifter = "RES";
      o.adv.integ = {};
    },
    contrib(o, e, X) {
      const A = advOf(o, e),
        cy = A.cy || {};
      let total = 0;
      const cyb = cyParts(cy, X.parts);
      for (const key in cy) {
        const n = cy[key] | 0;
        if (n <= 0) continue;
        const [part, gid, mn] = key.split("|");
        const g = CY_BY[gid];
        const m = g && g.mods.find(x => x[0] === mn);
        if (!m) continue;
        total += n;
        const related = X.parts.filter(p => g.host.test(p.n));
        if (part !== "*" && !X.parts.some(p => p.n === part)) {
          X.C.notes.push("Cybernetics: " + mn + " is on " + part + ", which this character doesn't have");
          continue;
        }
        const off = part === "*" ? related.length && related.every(p => X.hpOf(p.n) <= 0) : X.hpOf(part) <= 0;
        if (off) {
          X.C.notes.push(
            "Cybernetics: " +
              g.label +
              " " +
              mn +
              " disabled (" +
              (part === "*" ? "all related parts" : part) +
              " at 0 HP)"
          );
          continue;
        }
        const src =
          e.n +
          " · " +
          g.label.replace(/ Mods$/, "") +
          ": " +
          mn +
          (part !== "*" && part !== "Main Body" ? " (" + part + ")" : "") +
          (n > 1 ? " ×" + n : "");
        for (const k in m[1]) {
          const v = m[1][k] * n;
          if (g.local && !m[5]) X.addPart(k, part, v, src);
          else X.add(k, v, src);
        }
      }
      if (total) {
        const has = nm => Object.keys(cy).some(k => k.split("|")[2] === nm && (cy[k] | 0) > 0);
        const resTo = has("Soul Lifter") && A.lifter && A.lifter !== "RES" ? A.lifter : "RES";
        X.add(resTo, -total, e.n + " (" + total + " Mods)" + (resTo !== "RES" ? " · moved by Soul Lifter" : ""));
        X.add("MR", -2 * total, e.n + " (" + total + " Mods)");
        if (has("Overclock") && A.oc === "active") X.add("MR", 10 * total, e.n + " · Overclock (active)");
        if (has("Overclock") && A.oc === "spent")
          X.add("MR*", 0, e.n + " · Overclock spent (MR 0 for the rest of the Battle)");
        if (has("Coordination")) {
          const c = X.parts.filter(p => /Extra Arm/.test(p.n) && cyb.has(p.n)).length;
          if (c)
            X.add("OFF", 3 * c, e.n + " · Coordination (" + c + " cybernetic extra arm" + (c > 1 ? "s" : "") + ")");
        }
        if (has("Stabilizer")) {
          const c = X.parts.filter(p => /Leg/.test(p.n) && cyb.has(p.n) && X.hpOf(p.n) <= 0).length;
          if (c) X.add("EVA", 5 * c, e.n + " · Stabilizer");
        }
        if (has("Hard Headed")) {
          const c = X.parts.filter(p => /Extra Head/.test(p.n) && cyb.has(p.n) && X.hpOf(p.n) <= 0).length;
          if (c) ["OFF", "EVA", "ESC", "STR", "RES"].forEach(r => X.add(r, 5 * c, e.n + " · Hard Headed"));
        }
      }
      X.C.cyber = { parts: cyb, total };
    },
    chips(o, e) {
      const cy = advOf(o, e).cy || {};
      const t = Object.values(cy).reduce((a, b) => a + (b | 0), 0);
      return t
        ? `<span class="chip">${t} Mod${t > 1 ? "s" : ""}</span><span class="chip neg">Resistance −${t}</span><span class="chip neg">MR −${2 * t}</span>`
        : `<span class="chip">No Mods yet</span>`;
    },
    raw(o, e) {
      const cy = advOf(o, e).cy || {};
      const L = [];
      for (const k in cy) {
        const n = cy[k] | 0;
        if (!n) continue;
        const [p, g, m] = k.split("|");
        L.push("   " + (p === "*" ? "All" : p) + " · " + CY_BY[g].label + ": " + m + (n > 1 ? " ×" + n : ""));
      }
      return L;
    },
    ui(o, i, e) {
      const A = advOf(o, e),
        cy = A.cy || (A.cy = {});
      const all = !!ST.ui.cyAll;
      const total = Object.values(cy).reduce((a, b) => a + (b | 0), 0);
      const cyb = cyParts(cy, C.parts);
      const has = nm => Object.keys(cy).some(k => k.split("|")[2] === nm && (cy[k] | 0) > 0);
      let h = `<div class="flex small" style="margin-bottom:8px"><span><b>${total}</b> Mod${total === 1 ? "" : "s"}</span><span>Resistance <b class="neg">−${total}</b>${has("Soul Lifter") && A.lifter !== "RES" ? " (moved to " + RNAME[A.lifter] + ")" : ""}</span><span>MR <b class="neg">−${2 * total}</b></span><span>Cybernetic parts: ${cyb.size ? [...cyb].map(p => `<span class="chip">⚙ ${esc(p)}</span>`).join("") : '<span class="muted">none</span>'}</span>
      <label class="inline" style="margin-left:auto">${`<input type="checkbox" data-bind="ui.cyAll" ${all ? "checked" : ""}>`}Show groups the character doesn't qualify for</label></div>`;
      for (const cat of CY_CATS) {
        const groups = CY_GROUPS.filter(g => g.cat === cat);
        let body = "",
          catN = 0;
        for (const g of groups) {
          const ok = cyReqOK(ST, g),
            hosts = cyHosts(g, C.parts);
          const n = Object.keys(cy)
            .filter(k => k.split("|")[1] === g.id)
            .reduce((a, k) => a + (cy[k] | 0), 0);
          catN += n;
          if (!all && (!ok || !hosts.length) && !n) continue;
          const head = g.mods
            .map(
              m =>
                `<th class="num">${esc(m[0])} ${advInfo(
                  m[0],
                  m[3] +
                    (Object.keys(m[1]).length
                      ? " (" +
                        Object.keys(m[1])
                          .map(k => modTxt(k, m[1][k]))
                          .join(", ") +
                        ")"
                      : "")
                )}<div class="tiny muted">max ${cyLimit(ST, g, m)}${g.per ? " each" : ""}</div>${m[4] && !hasName(ST, m[4]) ? `<div class="tiny warnline">needs ${esc(m[4])}</div>` : ""}</th>`
            )
            .join("");
          const rows = (hosts.length ? hosts : ["Main Body"])
            .map(p => {
              const dis = p === "*" ? false : C.parts.some(x => x.n === p) && C.hpOf(p) <= 0;
              const lab = p === "*" ? "All " + g.label.replace(/^Multi-/, "").toLowerCase() : p;
              return `<tr class="${dis ? "muted" : ""}"><td>${esc(lab)}${dis ? ' <span class="chip neg">0 HP · disabled</span>' : ""}</td>${g.mods
                .map(m => {
                  const key = p + "|" + g.id + "|" + m[0];
                  const v = cy[key] | 0;
                  const lim = cyLimit(ST, g, m);
                  const reqBad = m[4] && !hasName(ST, m[4]);
                  return `<td class="num"><input type="number" class="n s${v > lim ? " over" : ""}" min="0" max="${lim}" data-bind="chars.${i}.adv.cy.${key}" value="${v}" ${reqBad && !v ? 'disabled title="Requires ' + esc(m[4]) + '"' : ""}></td>`;
                })
                .join("")}</tr>`;
            })
            .join("");
          const warn = [];
          if (!ok)
            warn.push(
              "Requires " +
                (g.req === "pussy"
                  ? "a Pussy"
                  : g.req === "cock"
                    ? "a Cock"
                    : g.req === "breast"
                      ? "a Breast Characteristic"
                      : g.req)
            );
          if (!hosts.length) warn.push("The character has no matching body part");
          Object.keys(cy).forEach(k => {
            const [p, gid, mn] = k.split("|");
            if (gid !== g.id) return;
            const m = g.mods.find(x => x[0] === mn);
            if (m && (cy[k] | 0) > cyLimit(ST, g, m))
              warn.push(mn + " on " + (p === "*" ? "all" : p) + " is over its limit (" + cyLimit(ST, g, m) + ")");
          });
          body += `<div class="cyg"><div class="small"><b>${esc(g.label)}</b>${g.local ? ' <span class="tiny muted">· bonuses apply to rolls made with that limb (pick it under “Using body part” in the Actions and Reactions)</span>' : ""}${g.multi ? ' <span class="tiny muted">· one Mod makes all of these parts cybernetic</span>' : ""}</div>${warn.map(w => `<div class="warnline tiny">⚠ ${esc(w)}</div>`).join("")}
          <div class="tw"><table class="cyt"><tr><th>Part</th>${head}</tr>${rows}</table></div></div>`;
        }
        if (body)
          h += `<details class="more cycat" ${ST.ui["cyc_" + cat] === false ? "" : "open"} data-a="cyCat" data-ev="toggle" data-cat="${esc(cat)}"><summary>${esc(cat)} <span class="muted small">· ${catN} Mod${catN === 1 ? "" : "s"}</span></summary>${body}</details>`;
      }
      // magicktech controls
      if (has("Overclock") || has("Soul Lifter"))
        h += `<div class="row" style="margin-top:8px">${
          has("Overclock")
            ? `<div><label>Overclock</label>${sel(
                `chars.${i}.adv.oc`,
                [
                  ["off", "Not used"],
                  ["active", "Active (+" + 10 * total + " MR, 3 turns)"],
                  ["spent", "Spent (MR 0 rest of Battle)"]
                ],
                A.oc || "off"
              )}</div>`
            : ""
        }${
          has("Soul Lifter")
            ? `<div><label>Soul Lifter: Resistance penalty applies to</label>${sel(
                `chars.${i}.adv.lifter`,
                [
                  ["RES", "Resistance"],
                  ["EVA", "Evasion"],
                  ["ESC", "Escape"],
                  ["STR", "Struggle"]
                ],
                A.lifter || "RES"
              )}</div>`
            : ""
        }</div>`;
      // integration
      const integ = A.integ || (A.integ = {});
      const cand = ST.items.filter(it => {
        const x = BYKEY[it.key];
        return x && (x.s === "Weapons" || x.s === "Shields" || x.s === "High Tech" || x.s === "Something");
      });
      const used = cand.filter(it => integ[it.id] && integ[it.id].part).length;
      const partOpts = [["", "— not integrated —"]].concat([...cyb].map(p => [p, p]));
      h += `<details class="more" style="margin-top:10px" ${cand.length ? "open" : ""}><summary>Weapon, Shield, High Tech & Something Integration <span class="muted small">· ${used}/${total} slots</span></summary>
      <div class="small muted" style="margin:4px 0">Integrated items can't be dropped or taken, keep their weight and toggle on or off for 1 AP (one per body part, and only while that part holds nothing). Usable while the part has at least 1 HP. Slots = number of Mods. Power Armor can't be integrated.</div>
      ${
        cand.length
          ? `<div class="tw"><table><tr><th>Item</th><th>Integrated into</th><th>Toggled on</th></tr>${cand
              .map(it => {
                const x = BYKEY[it.key];
                const g = integ[it.id] || {};
                const dead = g.part && C.hpOf(g.part) <= 0;
                return `<tr><td>${esc(it.label || x.n)} <span class="tiny muted">${esc(x.s)}</span></td><td>${sel(`chars.${i}.adv.integ.${it.id}.part`, partOpts, g.part || "")}${g.part && !cyb.has(g.part) ? '<div class="warnline tiny">⚠ that part is no longer cybernetic</div>' : ""}</td><td>${g.part ? chk(`chars.${i}.adv.integ.${it.id}.on`, g.on, dead ? "part at 0 HP" : "") : ""}</td></tr>`;
              })
              .join(
                ""
              )}</table></div>${used > total ? `<div class="warnline">⚠ ${used} items integrated but only ${total} slots</div>` : ""}`
          : `<div class="muted small">No weapons, shields, High Tech or Something items in the inventory.</div>`
      }</details>`;
      const lost = [...cyb].reduce((a, p) => a + Math.max(0, C.maxOf(p) - C.hpOf(p)), 0);
      h += `<div class="flex small" style="margin-top:10px"><button class="sm" data-a="cyRepair" ${lost ? "" : "disabled"}>Repair cybernetic parts (${lost} Mana)</button><span class="muted">Cybernetic parts are immune to Physical Status Effects and Mana Burn, Flushed, Brittle, Frigid, Chilled & Petrified. Damage to cybernetic Head, Arm, Leg, Main Body, Tail, Long Tongue, Snake Body & Tentacle is halved (not Sensitivity damage); the Combat Dashboard applies this. Rests and healing don't restore them: repair after Battle with Mana or Tinker. Mods can be added or removed during a Long Rest.</span></div>`;
      return h;
    }
  }
});
// Physical Status Effects from a body part used for the roll (Base Mechanics p.81–83 list the Characteristics)
const usingPart = st => st.roll.part || "";
// Silk Hiding Steel: a guaranteed Bleed, Broken, Concussed or Severed with Physical Attacks
REG("Silk Hiding Steel", {
  order: 30,
  physStatus(st, o, L, key) {
    if (key === "ATT")
      return L.concat(["Bleed", "Broken", "Concussed", "Severed"].map(n => ({ n, g: 1, src: "Silk Hiding Steel" })));
  }
});
// Surgical Precision: Combat Spells can inflict any Physical Status Effect while its condition (Spell Damage halved) is on
REG("Surgical Precision", {
  order: 30,
  physStatus(st, o, L, key) {
    const l = condLabel(o, "Inflicting");
    if (key === "SPELL" && l && (o.c || {})[l]) return L.concat(PHYS_ST.map(n => ({ n, src: "Surgical Precision" })));
  }
});
REG("Dangerous Claws", {
  order: 30,
  physStatus(st, o, L, key) {
    if (key !== "ATT" && key !== "GRA") return;
    const lab = (tierOf(BYKEY[o.key], o, 1) || [""])[0] || "",
      p = usingPart(st);
    const ok = (/Arm/.test(p) && !/^Feet/.test(lab)) || (/Leg/.test(p) && /^(Feet|Both)/.test(lab));
    if (ok)
      return L.concat([
        { n: "Bleed", src: "Dangerous Claws" },
        { n: "Severed", src: "Dangerous Claws" }
      ]);
  },
  boostRules: { clawDouble: 1 }
});
REG("Detachable", {
  order: 20,
  orders: { damaged: 20.08 },
  // a blow of half a part's Max HP knocks it off
  damaged(st, o, r, p, part) {
    if (
      r.d > 0 &&
      part !== "Main Body" &&
      !/Ass|Genital/.test(part) &&
      r.d >= fl(C.maxOf(part) / 2) &&
      !(st.cur.detached || {})[part]
    ) {
      (st.cur.detached = st.cur.detached || {})[part] = true;
      detachSync(st);
      r.txt += part + " knocked off (Detachable) · ";
    }
    return r;
  },
  ability: {
    cost: { AP: 1 },
    ui: () =>
      sel(
        "",
        computeFor(ST)
          .parts.filter(p => p.n !== "Main Body")
          .map(p => [p.n, (ST.cur.detached || {})[p.n] ? "Reattach " + p.n : "Detach " + p.n]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      if (!i.k) return false;
      const D = (ST.cur.detached = ST.cur.detached || {});
      D[i.k] = !D[i.k];
      detachSync(ST);
      return i.k + (D[i.k] ? " detached (it has its own position and actions)" : " reattached");
    }
  }
});
// d100 against the opponents' combined Attack Rolls
function disarmingSmile() {
  const O = TABS.filter(t => t !== ST && !isAlly(t, ST));
  if (!O.length) return "No opponents";
  const r = rnd(100);
  const sum = O.reduce((a, t) => a + rollTotal(t, "ATT").total, 0);
  if (r >= sum) return "d100 " + r + " ≥ " + sum + ": they're convinced not to fight (half the EP for defeating them)";
  O.forEach(t =>
    addEffect(t, {
      name: "Unconvinced",
      src: tabName(ST),
      mods: { OFF: 5, EVA: 5, RES: 5 },
      flags: { battleOnly: 1 },
      note: "Disarming Smile failed: +5 Offensive, Evasion and Resistance for the battle"
    })
  );
  return "d100 " + r + " < " + sum + ": failed, opponents +5 Offensive / Evasion / Resistance";
}
REG("Disarming Smile", {
  ability: { once: "battle", ok: () => (inBattle() ? "" : "Start the battle first"), use: () => disarmingSmile() }
});
REG("Divide & Conquer", {
  ability: {
    ui: () =>
      sel(
        "",
        [["new", "Create a Duplicate"]].concat(
          TABS.filter(t => t.cur.dupOf === TAB_ID(ST)).map(t => [
            "merge:" + TAB_ID(t),
            "Merge " + tabName(t) + " (1 AP)"
          ])
        ),
        "new",
        'class="abil-in" data-in="k" style="width:auto"'
      ) +
      numIn("AP to give", 1) +
      `<input type="number" class="n s abil-in" data-in="t" placeholder="Max HP to give" value="20">`,
    use: i => {
      if ((i.k || "").startsWith("merge:")) {
        const d = tabOf(i.k.slice(6));
        if (!d) return false;
        if (auto("abilityCost")) {
          if (ST.cur.ap < 1) {
            note("Needs 1 AP.");
            return false;
          }
          ST.cur.ap--;
        }
        ST.items = ST.items.concat(d.items);
        const e = fxNamed(ST, "Divided");
        if (e) {
          e.mods.AP = Math.min(0, (e.mods.AP | 0) + (d.cur.ap | 0));
          e.mods.HP = Math.min(0, (e.mods.HP | 0) + ((d.hpMax || {})["Main Body"] | 0));
        }
        removeTab(d);
        return tabName(d) + " merged back (items, Max HP and AP returned)";
      }
      const ap = Math.max(1, +i.n || 1);
      const hp = Math.max(10, +i.t || 20);
      if (ap > C.stats.AP - 1 + (ST.cur.dupAP | 0) || ap > ST.cur.ap) {
        note("Not enough AP.");
        return false;
      }
      if (C.totalHPmax - hp <= 0) {
        note("Not enough HP.");
        return false;
      }
      const d = JSON.parse(JSON.stringify(ST));
      d.id.name = tabName(ST) + " (Duplicate)";
      d.items = [];
      d.hpMax = { "Main Body": hp };
      d.hp = { "Main Body": hp };
      d.cur.ap = ap;
      d.cur.dupOf = TAB_ID(ST);
      d.temps = [];
      d.status = [];
      spawnTab(d, ST, sideOf(ST));
      ST.cur.ap -= ap;
      addEffect(ST, {
        name: "Divided",
        src: "Divide & Conquer",
        mods: { AP: -ap, HP: -hp },
        note: "AP and Max HP given to Duplicates"
      });
      return "Duplicate created (" + ap + " AP, " + hp + " HP)";
    }
  }
});
// Extra Tight Pussy / Vice Grip lower the Ejaculation threshold of the Cock inside her
function ejacTighten(host, st, b, label) {
  const pr = st.prompts.find(p => /^Ejaculation check/.test(p.title));
  if (!pr) return;
  if (!((host.pen.Pussy | 0) > 0 && (host.penBy || {}).Pussy && host.penBy.Pussy.by === TAB_ID(st))) return;
  pr.text =
    pr.text
      .replace(/top (\d+)%/i, (m, x) => "top " + Math.min(100, +x + b) + "%")
      .replace(/Top (\d+)%/, (m, x) => "Top " + Math.min(100, +x + b) + "%") +
    " (" +
    tabName(host) +
    "'s " +
    label +
    ": threshold +" +
    b +
    "%)";
}
const ETHEREAL_HP = [20, 30, 40];
const doubleCockOK = () => hasName(ST, "Double Cocked") && /Cock/.test(ST.roll.part || "Cock");
const mainCockVio = st => {
  const o = st.chars.find(
    x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].g === "Cock" && BYKEY[x.key].s === "Main"
  );
  return o ? (BYKEY[o.key].m || {})["VIO@CK"] | 0 : 0;
};
REG("Double Cocked", {
  order: 40,
  rollUI(st, o, rtype, ts, R) {
    if (R.type === "VIO" && /Cock/.test(R.part || "Cock"))
      return `<div class="shrink"><label>&nbsp;</label>${chk("roll.dual", R.dual, "Both Cocks (Pussy + Ass)")}</div>`;
  },
  // two rolls, the higher counts, with the main Cock's Violate modifier counted twice
  raw(st, o, r, dice, type) {
    if (type === "VIO" && st.roll.dual && doubleCockOK()) {
      const r2 = rnd(dice);
      return [Math.max(r, r2), "Double Cocked: rolled " + r + " and " + r2 + ", higher kept"];
    }
  },
  preRoll(st, o) {
    const R = st.roll;
    if (R.dual && (R.type || "") === "VIO" && doubleCockOK()) {
      const v = mainCockVio(st);
      st.temps = st.temps.filter(e => e.name !== "Double Cocked");
      if (v) {
        st.temps.push({ id: uid(), name: "Double Cocked", src: "Double Cocked", mods: { "VIO@CK": v }, next: true });
        C = compute(st);
      }
    }
  },
  send(st, o, P, t) {
    const R = st.roll;
    if (R.dual && P.type === "VIO" && doubleCockOK()) {
      P.dual = 1;
      P.zone = "P";
      const b = C.flags.blank && C.flags.blank.Cock ? 0 : C.flags.oppSen | 0;
      if (b && (t.pen.Pussy | 0) + (t.pen.Ass | 0) >= 1) {
        P.sensBonus = (P.sensBonus | 0) + b;
      }
      P.label += " (Both Cocks: Pussy + Ass)";
    }
  },
  // on Accept the Ass advances too, with its own Sensitivity Roll
  always: {
    accepted(st, p, accept) {
      if (!p.dual) return;
      const q = Object.assign({}, p, {
        id: uid(),
        dual: 0,
        zone: "A",
        label: p.label.replace(" (Both Cocks: Pussy + Ass)", " (second Cock: Ass)"),
        toxin: null
      });
      (st.incoming = st.incoming || []).push(q);
      accept(q.id);
    }
  }
});
REG("Dual Set", {
  rules: { dualSet: 1 }
});
// Eagle Eyed: Offensive Rolls +30 against Distant targets (instead of the Distant penalty), −30 against Near ones
REG("Eagle Eyed", {
  rules: { rangeMod: { Distant: 30, Near: -30 } }
});
REG("Egg Laying Tentacle", {
  order: 5,
  // the Eggs grow over 10 turns: each turn −1 per Egg (at most −5 a turn, −50 in all) to Offensive, Evasion, Escape, Struggle
  // and MR; at 10 turns they are laid (what hatches is rule text)
  always: {
    turnStart(st, notes) {
      const e = fxNamed(st, "Eggs");
      if (!e) return;
      e.age = (e.age | 0) + 1;
      e.pen = Math.min(50, (e.pen | 0) + Math.min(5, e.count | 0));
      ["OFF", "EVA", "ESC", "STR", "MR"].forEach(k => (e.mods[k] = -e.pen));
      if (e.age >= 10) {
        removeEffect(st, e.id);
        notes.push("Eggs: " + e.count + " Egg" + (e.count > 1 ? "s are" : " is") + " laid (apply the result by hand)");
      } else notes.push("Eggs growing: −" + e.pen + " (" + e.age + " / 10 turns)");
    }
  },
  orders: { landed: 10.5 },
  // a Violate reaching Stage 4 (Pussy) or 5 (Mouth / Ass) lays an Egg (after Violence)
  landed(A, o, T, p) {
    if (!T || p.type !== "VIO") return;
    const h = holeFor(p.zone);
    const s = h ? T.pen[h] | 0 : 0;
    if ((h === "Pussy" && s >= 4) || ((h === "Oral" || h === "Ass") && s >= 5)) {
      const e = fxNamed(T, "Eggs");
      if (e) {
        e.count++;
        e.note = e.count + " Eggs (" + h + "), growing over 10 turns";
      } else
        addEffect(T, {
          name: "Eggs",
          src: p.from,
          count: 1,
          mods: {},
          note: "1 Egg (" + h + "), growing over 10 turns"
        });
      return "an Egg is laid";
    }
  },
  // each Egg pumped in: +10 on that Violate's Sensitivity Roll (ruling 2026-10-29: not kept per Egg)
  send(st, o, P, t) {
    if (!t || P.type !== "VIO") return;
    const h = holeFor(P.zone),
      s = h ? t.pen[h] | 0 : 0;
    if ((h === "Pussy" && s >= 4) || ((h === "Oral" || h === "Ass") && s >= 5)) P.sensBonus = (P.sensBonus | 0) + 10;
  }
});
REG("Ethereal Beauty", {
  order: 30,
  // permanent low Main Body HP (not with Healthy, Athletic, Swole or Greek Statue)
  // Living Plushie doubles it
  caps(st, o, C0) {
    const cap = ETHEREAL_HP[o.tier | 0] * (hasName(st, "Living Plushie") ? 2 : 1);
    if (
      cap &&
      !["Healthy", "Athletic", "Swole", "Greek Statue"].some(n => charNamed(st, n)) &&
      C0.parts.some(p => p.n === "Main Body")
    ) {
      const mo = C0.maxOf,
        ho = C0.hpOf;
      C0.maxOf = n => (n === "Main Body" ? Math.min(mo(n), cap) : mo(n));
      C0.hpOf = n => (n === "Main Body" ? Math.min(ho(n), C0.maxOf(n)) : ho(n));
      C0.notes.push("Ethereal Beauty: Main Body HP " + cap);
    }
  }
});
// Exotic Meat's Bumpy Ride is chosen (its chosen effect, or a second chosen effect)
const exoticBumpy = (st, o) => {
  const e = BYKEY[o.key];
  return [tierOf(e, o, 1), secondTier(st, e, o)].some(t => t && /^Bumpy Ride/.test(t[0]));
};
REG("Exotic Meat", {
  order: 5,
  orders: { send: 5.11 },
  // +5 to the opponent's Sensitivity Roll and a fixed 2 damage on every Cock Violate Roll (its −5 Cock Violate is data)
  send(st, o, P) {
    if (P.type !== "VIO" || !/Cock/.test(st.roll.part || "Cock") || !exoticBumpy(st, o)) return;
    P.sensBonus = (P.sensBonus | 0) + 5;
    P.bumpy = 1;
  },
  landed(A, o, T, p) {
    if (!T || !p.bumpy) return;
    trueHit(T, "Main Body", 2, "Bumpy Ride (" + tabName(A) + ")");
    return "Bumpy Ride: 2 damage";
  },
  // Tying The Knot: a Cock at Stage 4 can't be released until Defeat or Ejaculation
  releaseBlockBy(A, o, t, hole) {
    if (
      (o.tier | 0) === 0 &&
      ((t.pen || {})[hole] | 0) >= 4 &&
      /Cock/.test(((t.penBy || {})[hole] || {}).with || "Cock")
    )
      return "Knotted: can't be released until Defeat or Ejaculation (Tying The Knot)";
  }
});
REG("Extra Quiet", {
  rules: { extraQuiet: 1 }
});
REG("Extra Thick Load", {
  rules: { refractoryPlus: 1 }
});
REG("Extra Tight Pussy", {
  order: 30,
  aura: {
    sensPost(host, o, st) {
      if (!hasName(host, "Vice Grip")) ejacTighten(host, st, 20, "Extra Tight Pussy");
    }
  }
});
// Femininity / Masculinity Symbol: 20 PP = +1 to a chosen roll or damage until the battle ends; lost (and d10 dice) on a forced Orgasm / Ejaculation
const SYM_KEYS = ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "STR", "RES", "BPD", "SD"];
const symbolUI = () =>
  numIn("PP (×20)", 20) +
  sel(
    "",
    SYM_KEYS.map(k => [k, "+ " + (RNAME[k] || (k === "BPD" ? "Physical Damage" : "Spell Damage"))]),
    "ATT",
    'class="abil-in" data-in="k" style="width:auto"'
  );
function symbolUse(n, i) {
  const pp = fl(Math.min(+i.n || 0, ST.cur.pp) / 20) * 20,
    v = pp / 20;
  if (v < 1) {
    note("Needs at least 20 PP.");
    return false;
  }
  const k = i.k || "ATT";
  ST.cur.pp -= pp;
  const o = fxNamed(ST, n);
  if (o) o.mods[k] = (o.mods[k] | 0) + v;
  else
    addEffect(ST, {
      name: n,
      src: n,
      mods: { [k]: v },
      flags: { battleOnly: 1, symbol: 1 },
      note:
        "Converted from PP until the battle ends; lost on a forced " +
        (n === "Femininity Symbol" ? "Orgasm" : "Ejaculation")
    });
  ST.cur.symPP = (ST.cur.symPP | 0) + pp;
  return pp + " PP → +" + v + " " + (RNAME[k] || k);
}
function symbolBacklash(st, turns) {
  const had = fxList(st).filter(e => e.flags && e.flags.symbol);
  st.temps = fxList(st).filter(e => !(e.flags && e.flags.symbol));
  st.cur.symPP = 0;
  st.temps = st.temps.filter(e => e.name !== "Symbol backlash");
  st.temps.push({
    id: uid(),
    name: "Symbol backlash",
    src: had[0] ? had[0].name : "Symbol",
    dice: { ATT: 10, EVA: 10, GRA: 10, ESC: 10, STR: 10 },
    turns,
    note: "The converted Mana went berserk: Attack, Evasion, Grapple, Escape and Struggle use d10"
  });
  return (
    "Symbol backlash: bonuses lost" +
    (had.length ? "" : " (none were active)") +
    ", d10 for " +
    turns +
    " turn" +
    (turns > 1 ? "s" : "")
  );
}
// Extreme Stretchiness: Direct Physical Damage without an Elemental imbue does nothing; Incendium / Glacialis ×2; Physical
// actions reach Far characters
REG("Extreme Stretchiness", {
  order: 30,
  // pulling a Far character Near for 1 AP (not Lead Weight; one with BPD at least theirs may pull them instead)
  ability: {
    name: "Stretch & pull",
    cost: { AP: 1 },
    ui: () =>
      pickTab(
        TABS.filter(t => t !== ST && rangeBetween(ST, t) === "Far"),
        "Far character"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      if (!gazeOk(t)) {
        note(tabName(t) + " is immune (Headless or Blind Savant).");
        return false;
      }
      if (hasName(t, "Lead Weight")) return tabName(t) + " (Lead Weight) can't be pulled";
      const bp =
        (computeFor(t).stats.BPD | 0) >= (C.stats.BPD | 0)
          ? " · " + tabName(t) + "'s BPD is at least theirs: they may pull them instead (1 AP)"
          : "";
      pullStep(ST, t);
      return tabName(t) + " pulled Near" + bp;
    }
  },
  rules: { boundEvaFree: 1 },
  immune: ["Bleed", "Broken", "Concussed", "Severed", "Knock Down"],
  elemTaken(st, o, el) {
    if (el === "Incendium" || el === "Glacialis") return { x: 2, txt: "Extreme Stretchiness: " + el + " ×2" };
  },
  // and their Elemental Status Effects are guaranteed (unless immune)
  elemSure(st, o, el) {
    return el === "Incendium" || el === "Glacialis";
  },
  damaged(st, o, r, p) {
    if (r.d > 0 && p && p.type === "ATT" && !(p.imbue && p.imbue.length)) {
      r.txt = (r.txt || "") + "Extreme Stretchiness: Physical Damage shrugged off · ";
      r.d = 0;
    }
    return r;
  },
  rangeOK(st, o, key) {
    return OFFR.includes(key) && !rollTargets().some(t => rangeBetween(st, t) === "Distant");
  }
});
REG("Femininity Symbol", {
  order: 30,
  sensResult(st, o, total, chart) {
    if (total >= 56 && chart !== "Cock") return symbolBacklash(st, 1);
  },
  sync(st, o) {
    o.v = fl((st.cur.symPP | 0) / 20);
    setCond(o, "Converted", (st.cur.symPP | 0) > 0);
  },
  always: {
    battleStart(st) {
      st.cur.symPP = 0;
    },
    battleEnd(st) {
      st.cur.symPP = 0;
      st.temps = fxList(st).filter(e => e.name !== "Symbol backlash");
    }
  },
  ability: { cost: { AP: 2 }, ui: () => symbolUI(), use: i => symbolUse("Femininity Symbol", i) }
});
REG("Firehose", {
  rules: { noEjacDelay: 1 }
});
REG("Flexible", {
  apOnly: { label: "Tentacle", re: /^Tentacle$/, lost: apPartLost }
});
REG("Frizzled", {
  special: {
    roll: "ATT",
    noAP: 1,
    once: "turn",
    ok: () => ((ST.cur.hair | 0) < 5 ? "Not enough Hair Mana" : ""),
    aoe: "near",
    def: [],
    dmg: () => fl((ST.cur.hair | 0) / 5),
    after: () => {
      ST.cur.hair = 0;
      addEffect(ST, {
        name: "Frizzled",
        src: "Frizzled",
        flags: { battleOnly: 1 },
        note: "Hair can't store Mana and Hair Secondaries are unusable for the rest of the battle"
      });
    }
  }
});
REG("Fuckable Nipples", {
  rules: { nipplePen: 1 }
});
REG("G-Spot Expert", {
  order: 20,
  // their Stage 4+ Pussy Violate Challenged successfully (the defender's own Violate Roll): the ×4 hits them instead
  missed(A, o, p, k, T) {
    if (p.type !== "VIO" || k !== "VIO" || !T || (T.pen.Pussy | 0) < 4 || holeFor(p.zone) !== "Pussy") return;
    A.cur.sensMul = 4;
    return " · G-Spot Expert reversed: " + sensAs(A, "CK", 0, "G-Spot Expert (Challenged): ×4 Pleasure and damage");
  },
  rules: { gSpot: 1 }
});
REG("Gemstone Host", {
  order: 20,
  // a Devil's Blessing can be Attacked directly (−50); the hit lowers the gem's OD (an Incendium imbue doubles it, as for Items)
  itemTargets(st, o) {
    const e = BYKEY[o.key];
    if (gemForm(o, e) !== "Devil’s Blessing") return;
    const A = advOf(o, e),
      S = gemStats(o, e);
    return [
      {
        id: "gem:" + o.id,
        label: "Gemstone on the " + (A.part || "Chest") + " (" + (A.od ?? S.od) + "/" + S.od + " OD)",
        pen: -50,
        unique: true
      }
    ];
  },
  itemTargetHit(st, o, p) {
    if ((p.item || {}).id !== "gem:" + o.id) return;
    const e = BYKEY[o.key],
      A = advOf(o, e),
      S = gemStats(o, e);
    if (p.type === "GRA") return "Grapple on the Gemstone: no effect";
    const x = (p.imbue || []).reduce((m, n) => m * ((IMBUE[n] && IMBUE[n].itemX) || 1), 1),
      d = fl((p.dmg | 0) * x),
      was = A.od ?? S.od;
    A.od = Math.max(0, was - d);
    return (
      "Gemstone −" +
      d +
      " OD" +
      (x !== 1 ? " (×" + x + ")" : "") +
      " (" +
      A.od +
      "/" +
      S.od +
      ")" +
      (A.od <= 0 ? ": its Mana, MR and damage bonus drop to 0" : "")
    );
  },
  advanced: {
    init(o, e) {
      o.adv.ep = 0;
      o.adv.ups = {};
      o.adv.mrTo = "gem";
      o.adv.part = "Chest";
    },
    contrib(o, e, X) {
      const A = advOf(o, e),
        G = GEM[gemForm(o, e)],
        t = pptier(X.st.cur.pp),
        S = gemStats(o, e);
      if (A.od == null) A.od = S.od;
      if (A.lastLvl == null) A.lastLvl = S.lvl;
      if (t && A.od > 0) X.add("EPD", G.dmg * t, e.n + " · " + gemForm(o, e) + " (Pleasure tier " + t + ")");
      else if (t) X.C.notes.push("Gemstone OD is 0: no damage bonus, Mana or MR");
      if (t) X.add("RES@CUR", -G.curse * t, e.n + " · Curse vulnerability (Pleasure tier " + t + ")");
    },
    chips(o, e) {
      const A = advOf(o, e),
        S = gemStats(o, e);
      return `<span class="chip">${esc(gemForm(o, e))}</span><span class="chip">Lv ${S.lvl}</span><span class="chip ${A.od > 0 ? "" : "neg"}">OD ${A.od ?? S.od}/${S.od}</span><span class="chip">Mana ${A.mm ?? S.mm}/${S.mm}</span>`;
    },
    raw(o, e) {
      const A = advOf(o, e),
        S = gemStats(o, e);
      return [
        "   " +
          gemForm(o, e) +
          " · Lv " +
          S.lvl +
          " · OD " +
          (A.od ?? S.od) +
          "/" +
          S.od +
          " · Mana " +
          (A.mm ?? S.mm) +
          "/" +
          S.mm +
          " · MR " +
          S.mr +
          (gemForm(o, e) === "Devil’s Blessing" ? " · bonded to " + (A.part || "Chest") : "")
      ];
    },
    ui(o, i, e) {
      const A = advOf(o, e),
        form = gemForm(o, e),
        G = GEM[form],
        S = gemStats(o, e);
      if (A.od == null) A.od = S.od;
      if (A.mm == null) A.mm = S.mm;
      const t = pptier(ST.cur.pp),
        womb = hasMain(ST, "Womb"),
        balls = hasMain(ST, "Balls");
      const host = gemHost(ST, A);
      const reqBad = form === "Power Core" ? !womb : !(womb || balls);
      let h = `<div class="row"><div><label>Form</label>${sel(
        `chars.${i}.tier`,
        [
          [0, "Devil’s Blessing"],
          [1, "Power Core"]
        ],
        o.tier | 0
      )}${reqBad ? `<div class="warnline tiny">⚠ Requires a Main Womb Characteristic${form === "Power Core" ? "" : " or Main Balls Characteristic"}</div>` : ""}</div>
      ${
        form === "Devil’s Blessing" && womb && balls
          ? `<div><label>Lust check uses</label>${sel(
              `chars.${i}.adv.host`,
              [
                ["Womb", "Womb"],
                ["Balls", "Balls"]
              ],
              host
            )}</div>`
          : ""
      }
      <div><label>Gemstone EP</label>${num(`chars.${i}.adv.ep`, A.ep | 0)}<div class="tiny muted">Level ${S.lvl} · next at ${S.lvl * 100} EP</div></div>
      <div><label>MR goes to</label>${sel(
        `chars.${i}.adv.mrTo`,
        [
          ["gem", "Gemstone Mana"],
          ["char", "Character Mana"]
        ],
        A.mrTo || "gem"
      )}</div></div>`;
      if (S.lvl > 1)
        h += `<div class="small" style="margin-top:6px"><b>Level-up upgrades</b> <span class="muted">(choose any time; levelling up restores OD and Mana)</span><div class="flex" style="margin-top:4px">${Array.from(
          { length: S.lvl - 1 },
          (_, j) => j + 2
        )
          .map(
            L =>
              `<label class="inline">Lv ${L} ${sel(
                `chars.${i}.adv.ups.${L}`,
                [
                  ["", "— choose —"],
                  ["OD", "+" + G.up.OD + " Max OD"],
                  ["MM", "+" + G.up.MM + " Max Mana"],
                  ["MR", "+" + G.up.MR + " MR"]
                ],
                (A.ups || {})[L] || "",
                'style="width:auto"'
              )}</label>`
          )
          .join("")}</div></div>`;
      h += `<div class="grid g4" style="margin-top:8px"><div><label>OD</label><div class="flex">${num(`chars.${i}.adv.od`, A.od, "s", `min="0" max="${S.od}"`)}<span>/ ${S.od}</span></div>${bar(A.od, S.od, "cd")}</div>
      <div><label>Stored Mana</label><div class="flex">${num(`chars.${i}.adv.mm`, A.mm, "s", `min="0" max="${S.mm}"`)}<span>/ ${S.mm}</span></div>${bar(A.mm, S.mm, "mm")}</div>
      <div><label>MR</label><input class="n" value="${A.od > 0 ? S.mr : 0} per turn" disabled></div>
      <div><label>Combined Mana</label><input class="n" value="${ST.cur.mm + (A.od > 0 ? A.mm | 0 : 0)}" disabled><div class="tiny muted">counts for Mana Powered dice</div></div></div>
     <div class="flex small" style="margin-top:6px"><input type="number" class="n s" id="gemAmt-${i}" placeholder="amount"><button class="sm" data-a="gemXfer" data-i="${i}" data-d="out" title="0 AP">Absorb into character</button><button class="sm" data-a="gemXfer" data-i="${i}" data-d="in" title="1 AP">Transfer to gemstone (1 AP)</button><button class="sm" data-a="gemOD" data-i="${i}">Damage OD</button><button class="sm" data-a="gemFull" data-i="${i}">Restore OD & Mana</button></div>
     <div class="tiny muted" style="margin-top:2px">All Mana loss from Sensitivity Rolls drains the gemstone first (applied automatically). Only Energy Blast or Dedicated Warrior can transfer Mana in and cast from it.${!hasName(ST, "Energy Blast") && !hasName(ST, "Dedicated Warrior") ? " This character has neither." : ""} At 0 OD its Mana, MR and damage bonus drop to 0.</div>`;
      h += `<div class="tw" style="margin-top:8px"><table><tr><th>Pleasure tier</th><th>PP</th><th class="num">Damage bonus (EPD)</th><th class="num">Resistance vs Curse</th>${form === "Devil’s Blessing" ? `<th class="num">Lust check (${host})</th>` : ""}</tr>
      ${PP_RANGES.map((r, k) => `<tr class="${k === t ? "hl" : ""}"><td>Tier ${k}</td><td>${r}</td><td class="num">${k ? "+" + G.dmg * k : "0"}</td><td class="num">${k ? "−" + G.curse * k : "0"}</td>${form === "Devil’s Blessing" ? `<td class="num">${gemLustStr(ST, A, k)}</td>` : ""}</tr>`).join("")}</table></div>`;
      if (form === "Devil’s Blessing") {
        const cp = (GEM_PARTS.find(p => p[0] === (A.part || "Chest")) || [])[1];
        const cov = C.cov.parts[cp];
        const hidden = cov && cov.covered;
        h += `<div class="row" style="margin-top:8px"><div><label>Bonded to</label>${sel(
          `chars.${i}.adv.part`,
          GEM_PARTS.map(p => p[0]),
          A.part || "Chest"
        )}</div><div style="flex:2"><label>&nbsp;</label><div class="small">${hidden ? `<span class="chip pos">Hidden</span> covered by ${esc(cov.top ? cov.top.name || cov.top.layer : "clothing")}` : '<span class="chip neg">Exposed</span>'} · Attacks targeting the gemstone get −50 Attack.</div></div>
       <div class="shrink"><label>&nbsp;</label><button class="sm alt" data-a="gemLustNow">Lust check (≥${gemLustStr(ST, A, t)})</button></div></div>
       <div class="tiny muted">A lust check is prompted automatically whenever a new Pleasure tier is reached and when a Battle starts.</div>`;
      } else
        h += `<div class="small muted" style="margin-top:8px">Bonded to the Womb. Only Sexual Damage from Pussy Penetration Stage 5–6 reduces its OD; it absorbs that damage instead of the Main Body until broken (applied automatically to Pussy Sensitivity Rolls).</div>`;
      return h;
    }
  }
});
REG("Gentle Lover", {
  order: 5,
  orders: { send: 5.04 },
  send(st, o, P) {
    if ((P.type === "LEW" || P.type === "VIO") && st.roll.gentle) P.gentle = 1;
  },
  rules: { gentle: 1 }
});
REG("Girthy", {
  order: 30,
  send(st, o, P, t, info) {
    cockOppSen(st, P, t, info, OPP_SEN_GIRTHY[o.tier | 0] || 4);
  }
});
// Girthy Tentacle: a successful Tentacle Violate at Stage 2+ gives the opponent +20 to their Sensitivity Roll (same Stage reading
// as Girthy: the hole is already penetrated when the roll is sent)
REG("Girthy Tentacle", {
  order: 30,
  send(st, o, P, t) {
    if (P.type !== "VIO" || !/Tentacle/.test(st.roll.part || "") || !t) return;
    const h = holeFor(P.zone);
    if (!h || (t.pen[h] | 0) < 1) return;
    P.sensBonus = (P.sensBonus | 0) + 20;
    P.label += " (+20 opponent Sensitivity: Girthy Tentacle)";
  },
  boostRules: { girthyInterrupt: 1 }
});
// Gritted Defiance: a Violate that breaks past the Lips (lands at Stage 1) goes straight to Stage 5
REG("Gritted Defiance", {
  order: 30,
  lewdHit(st, o, p) {
    if (p.type !== "VIO" || holeFor(p.zone) !== "Oral" || (st.pen.Oral | 0) !== 2) return;
    const lim = Math.min(st.penMax ?? 6, /^Item:/.test(p.using || "") ? 5 : 9),
      to = Math.min(5, lim);
    if (to <= 2) return;
    st.pen.Oral = to;
    return "Gritted Defiance: forced past the Lips to Stage " + to + " · ";
  }
});
REG("Grower, Not A Shower", {
  order: 20,
  orders: { turnStart: 20.3 },
  // grown: the new Main Cock's MR bonus and Violate penalty doubled (the opponent Sensitivity bonus in mainCockOppSen)
  mods(st, o) {
    if (!st.cur.grown) return;
    const c = st.chars.find(x => BYKEY[x.key] && BYKEY[x.key].g === "Cock" && BYKEY[x.key].s === "Main"),
      e = c && BYKEY[c.key];
    if (!e || !e.m) return;
    return [
      ["MR", e.m.MR | 0, "Grower, Not A Shower (×2)"],
      ["VIO@CK", e.m["VIO@CK"] | 0, "Grower, Not A Shower (×2)"]
    ].filter(x => x[1]);
  },
  // at 300 PP the Cock grows (back below 300)
  turnStart(st) {
    const big = st.cur.pp >= 300;
    const o = st.chars.find(x => BYKEY[x.key] && BYKEY[x.key].g === "Cock" && BYKEY[x.key].s === "Main");
    if (!o) return;
    if (big && !st.cur.grown) {
      st.cur.grown = o.key;
      const tgt = E.find(e => e.g === "Cock" && e.s === "Main" && e.n === (st.cur.growTo || "Packing Heat"));
      if (tgt) {
        o.key = tgt.key;
        bcLog(
          st,
          "Grower, Not A Shower",
          "300 PP: grows into " + tgt.n + " (MR bonus, Violate and Sensitivity penalties to opponents doubled)"
        );
      }
    } else if (!big && st.cur.grown) {
      o.key = st.cur.grown;
      delete st.cur.grown;
      bcLog(st, "Grower, Not A Shower", "Below 300 PP: back to normal");
    }
  },
  ability: {
    ui: () =>
      sel(
        "",
        ["Packing Heat", "Stallion", "Behemoth"].map(n => [n, n]),
        ST.cur.growTo || "Packing Heat",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      ST.cur.growTo = i.k || "Packing Heat";
      return "At 300 PP the Cock grows into " + ST.cur.growTo;
    }
  }
});
REG("Gut Smasher", {
  reaction: {
    when: p => p.type === "VIO" && p.zone === "CK",
    roll: "VIO",
    label: "Gut Smasher (Violate challenge)",
    win: p => {
      const A = tabOf(p.fromId);
      return A ? hitTab(A, "Main Body", C.stats.BPD) : "";
    },
    lose: "double PP"
  }
});
// Handicapped (tiers: Missing Arm, Missing Arms, Missing Leg, Missing Legs): no arms → no Offensive Rolls or Spells; a
// missing leg doubles the AP for moving while Grounded and halves rolls made with a Leg; both legs disable them
const grounded = st => !st.status.some(s => s.name === "Airborne");
REG("Handicapped", {
  order: 30,
  // missing both Arms: no holding or equipping Items
  equipDeny(st, o) {
    if ((o.tier | 0) === 1) return "Missing both Arms: they can't hold or equip Items";
  },
  block(st, o) {
    const t = st.roll.type || "",
      k = o.tier | 0;
    if (k === 1 && (OFFR.includes(t) || t.startsWith("SPELL:") || t.startsWith("TSPELL:")))
      return ["Missing both Arms", "No Offensive Rolls or Spells"];
    if (k === 3 && /Leg/.test(st.roll.part || "")) return ["Missing both Legs", "Rolls with Legs are disabled"];
  },
  raw(st, o, r) {
    if ((o.tier | 0) === 2 && /Leg/.test(st.roll.part || "")) return [fl(r / 2), "Missing Leg: halved"];
  },
  moveCost(st, o, c) {
    return (o.tier | 0) >= 2 && grounded(st) ? c * 2 : c;
  }
});
// The Bestial coats (Fuzzy Fluff, Shiny Scales, Plushy Plumage, Slippery Slime): how much of an Elemental imbue reaches them.
// base = the coat's own effect, t = per chosen effect (tier, and the second effect a boost allows); 0 = immunity;
// d: damage only (not the Corrupted effects)
const COATS = {
  "Fuzzy Fluff": {
    base: { Glacialis: 0.5, Incendium: 2 },
    t: [{ Glacialis: 0 }, { Malignus: 0.5 }, { Nympha: 0.5 }, { Fulgur: 0.5 }, {}]
  },
  "Shiny Scales": {
    base: { Incendium: 0.5, Glacialis: 2 },
    t: [{ Incendium: 0 }, { Sacratus: 0.5, d: 1 }, { Nympha: 0.5 }, {}, {}]
  },
  "Plushy Plumage": {
    base: { Ventus: 0.5, Terra: 2 },
    t: [{ Ventus: 0 }, { Glacialis: 0.5 }, { Nympha: 0.5 }, {}, {}]
  },
  "Slippery Slime": {
    base: { Nympha: 0.5 },
    dmgOnly: { Sacratus: 2 },
    t: [{ Nympha: 0 }, { Terra: 0.5, d: 1 }, { Ventus: 0.5 }, {}, {}]
  }
};
const coatTiers = (st, o) => {
  const e = BYKEY[o.key],
    L = [o.tier | 0];
  const t2 = secondTier(st, e, o);
  if (t2) L.push(e.t.indexOf(t2));
  return L;
};
const coatHas = (st, o, i) => coatTiers(st, o).includes(i);
function coatTaken(name) {
  return function (st, o, el) {
    const C0 = COATS[name];
    let x = 1,
      d = false;
    const f = (m, dm) => {
      if (m && m[el] != null) {
        x *= m[el];
        if (dm || m.d) d = true;
      }
    };
    f(C0.base);
    f(C0.dmgOnly, true);
    coatTiers(st, o).forEach(i => f(C0.t[i]));
    if (x === 1) return;
    return { x, dmgOnly: d && x !== 0, txt: name + ": " + el + (x === 0 ? " immune" : " ×" + x) };
  };
}
REG("Fuzzy Fluff", {
  order: 30,
  elemTaken: coatTaken("Fuzzy Fluff"),
  // Spines: 5 Extra Physical Damage to whoever lands an Attack or Grapple on them
  struck(st, o, A, p) {
    if (!A || A === st || !coatHas(st, o, 4) || !["ATT", "GRA"].includes(p.type)) return;
    trueHit(A, "Main Body", 5, "Spines (" + tabName(st) + ")");
    return "Spines: " + tabName(A) + " takes 5 damage";
  }
});
// Legless: moving costs double AP unless Airborne (Levitation counts through Airborne)
REG("Legless", {
  order: 30,
  moveCost(st, o, c) {
    return grounded(st) ? c * 2 : c;
  }
});
// Rooted: once Entrenched (its toggle), nobody can move them, themselves included
const rootedIn = o => !!(o.c || {})["Entrenched (EVA dice d10)"];
// Multi-Tentacled: +4 Offensive per Tentacle for whoever targets one; a Tentacle at 0 HP takes away its AP; damage to a
// Tentacle also hits the Main Body
const tentDown = st => Object.keys(st.hp || {}).filter(n => /^Tentacle( \d+)?$/.test(n) && st.hp[n] <= 0).length;
REG("Multi-Tentacled", {
  order: 30,
  targetPen(st, o, v, Rl) {
    const sr = curSR(),
      part = (sr && sr.part) || Rl.vsPart || "";
    return /Tentacle/.test(part) ? v + 4 * ((o.v | 0) + 1) : v;
  },
  mods(st, o) {
    const n = tentDown(st);
    if (n) return [["AP", -n, "Multi-Tentacled: Tentacles at 0 HP"]];
  },
  damaged(st, o, r, p, part) {
    if (!(r.d > 0) || !/^Tentacle/.test(part || "")) return r;
    const mb = computeFor(st).hpOf("Main Body");
    st.hp["Main Body"] = Math.max(0, mb - r.d);
    r.txt = (r.txt || "") + "Main Body −" + r.d + " as well (Multi-Tentacled) · ";
    return r;
  }
});
// Nosey Snout: smells the unseen (rule seesHidden: no d10 against Invisible / Stealth targets, except scentless ones) and
// isn't affected by the hiding / blinding effects below. Left as rule text: its weaknesses to scents (Oils, Pheromones …)
REG("Nosey Snout", {
  rules: { seesHidden: 1 },
  boostRules: { noseAll: 1 }, // Draconic Spirit boost: scentless characters aren't immune to the nose
  immuneTest(st, o, n, b) {
    return /^(Shinobi No Jutsu: Flashbang|Void|False Doll|Doppelganger|Invisib|Stealth|Stalker Tentacle|Flasher|Bael|Blindfold)/.test(
      n
    );
  }
});
// Padded Paws: hidden (Stealth / Invisibility) they can't be targeted and their attacks can't be dodged, like Extra Quiet
REG("Padded Paws", {
  rules: {
    extraQuiet: st => grounded(st) && !["Footwear", "Roller Skates", "Jet Boots"].some(n => itemsNamed(st, n).length)
  }
});
REG("Rooted", {
  order: 30,
  // Entrench for 2 AP (the Entrenched toggle, until the end of the battle)
  ability: {
    cost: { AP: 2 },
    ok: () => {
      const o = recOf(ST, "Rooted");
      return o && rootedIn(o) ? "Already Entrenched" : "";
    },
    use: () => {
      const o = recOf(ST, "Rooted");
      if (!o) return false;
      (o.c = o.c || {})["Entrenched (EVA dice d10)"] = true;
      return "Entrenched: nobody can move them, Evasion dice d10, until the end of the battle";
    }
  },
  moveBlock(st, o) {
    if (rootedIn(o)) return "Rooted: Entrenched until the end of the battle";
  },
  moveStop(st, o) {
    if (rootedIn(o)) return tabName(st) + " is Entrenched (Rooted): can't move until the end of the battle.";
  },
  battleEnd(st, o) {
    if (o.c) delete o.c["Entrenched (EVA dice d10)"];
  }
});
REG("Shiny Scales", {
  order: 30,
  elemTaken: coatTaken("Shiny Scales"),
  // Shed Skin: every Elemental Status Effect removed for 1 AP, once per 3 turns
  ability: {
    name: "Shed Skin",
    cost: { AP: 1 },
    ok: () => {
      const o = recOf(ST, "Shiny Scales");
      if (!o || !coatHas(ST, o, 3)) return "Needs the Shed Skin scales";
      const t = ST.cur.shedTurn;
      return t != null && ST.cur.turn < t + 3 ? "Again on turn " + (t + 3) : "";
    },
    use: () => {
      const L = ST.status.filter(s => /Elemental/.test((STATUS[s.name] || {}).t || ""));
      ST.status = ST.status.filter(s => !L.includes(s));
      ST.cur.shedTurn = ST.cur.turn;
      return L.length ? "Shed: " + L.map(s => s.name).join(", ") + " removed" : "Shed: no Elemental Status Effects";
    }
  }
});
REG("Plushy Plumage", {
  order: 30,
  elemTaken: coatTaken("Plushy Plumage"),
  // Vibrant: Offensive Rolls against them +10, against their Near allies −10
  targetPen(st, o, v) {
    return coatHas(st, o, 3) ? v + 10 : v;
  },
  aura: {
    targetPen(owner, o, st, v) {
      if (!coatHas(owner, o, 3) || !isAlly(owner, st) || rangeBetween(owner, st) !== "Near") return;
      return v - 10;
    }
  }
});
REG("Slippery Slime", {
  order: 30,
  elemTaken: coatTaken("Slippery Slime"),
  // Thick Coating: Direct Damage depletes SP first
  damaged(st, o, r) {
    if (!coatHas(st, o, 4) || !(r.d > 0) || !(st.cur.sp > 0)) return r;
    const a = Math.min(st.cur.sp | 0, r.d);
    st.cur.sp -= a;
    r.d -= a;
    r.txt = (r.txt || "") + "Thick Coating: " + a + " absorbed by SP · ";
    return r;
  }
});
REG("Headless", {
  order: 30,
  immune: [
    "Spiral Pupils",
    "High-Pitched Shriek",
    "Debilitating Roar",
    "Hypnotic Suggestion",
    "Honeyed Words",
    "Hypnagogic Tone",
    "Help Me",
    "Autosuggestion",
    "Command",
    "Task",
    "Triggered"
  ]
});
// Herbivore: once their Cock is taken completely (Stage 5+ in a Pussy or Ass; user ruling) it becomes Stud
REG("Herbivore", {
  order: 30,
  landed(A, o, T, p) {
    if (!T || p.type !== "VIO" || (p.using || "Cock") !== "Cock") return;
    const h = holeFor(p.zone);
    if ((h !== "Pussy" && h !== "Ass") || (T.pen[h] | 0) < 5) return;
    const stud = E.find(x => x.n === "Stud" && x.b === "Body");
    if (!stud) return;
    o.key = stud.key;
    o.tier = 0;
    return "Herbivore: taken completely, now Stud";
  }
});
REG("Hidden Compartment", {
  ability: {
    ok: () => (isExposed(ST, "Chest") ? "Breasts are exposed" : ""),
    ui: () => {
      const mx = hasName(ST, "Gargantuan Mana Jugs") ? 8 : hasName(ST, "Massive Mana Jugs") ? 4 : 2;
      const L = ST.items.filter(o => !o.eq && !o.dropped && BYKEY[o.key] && itemProps(BYKEY[o.key], o).w <= mx);
      return L.length
        ? sel(
            "",
            L.map(o => [o.id, itemName(o) + (o.hidden ? " (hidden)" : "")]),
            "",
            'class="abil-in" data-in="k" style="width:auto"'
          )
        : '<span class="tiny muted">nothing small enough</span>';
    },
    use: i => {
      const o = ST.items.find(x => x.id === i.k);
      if (!o) return false;
      ST.items.forEach(x => {
        if (x.hidden === "cleavage") delete x.hidden;
      });
      if (o.hidden) {
        delete o.hidden;
        return itemName(o) + " taken out";
      }
      o.hidden = "cleavage";
      o.wasHidden = 1;
      return itemName(o) + " hidden in her cleavage";
    }
  }
});
REG("High-Pitched Shriek", {
  special: {
    roll: "ATT",
    noAP: 1,
    once: "turn",
    ok: voiceBlock,
    aoe: "near",
    part: "Head",
    noPartPen: 1,
    def: ["STR"],
    noDmg: 1,
    replace: 1,
    land: () => {
      if (C.parts.some(x => x.n === "Head")) {
        ST.hp.Head = 0;
        return "Head HP → 0";
      }
      return "no Head";
    }
  }
});
REG("Hold It In", {
  rules: { longEjacDelay: 1 }
});
REG("Horny", {
  order: 30,
  physStatus(st, o, L, key) {
    if (key !== "ATT" || !/Horn/.test(usingPart(st))) return;
    const t = o.tier | 0;
    if (t === 0) return L.concat([{ n: "Bleed", src: "Horny: Straight" }]);
    if (t === 1)
      return L.concat([
        { n: "Knock Down", src: "Horny: Curved" },
        { n: "Concussed", src: "Horny: Curved" }
      ]);
  },
  boostRules: { hornDouble: 1 },
  apOnly: { label: "Horns", re: /^Horns$/, lost: apPartLost }
});
REG("Incantation", {
  order: 10,
  // on the turn of an Incantation, no other Spells
  castBlock(st) {
    if (st.cur.incantTurn === st.cur.turn && !st.cur.incant)
      return "An Incantation was spoken this turn: no other Spells";
  },
  ability: {
    once: "turn",
    ok: () => ((ST.pen.Oral | 0) > 0 ? "Mouth is penetrated" : ""),
    use: () => {
      ST.cur.incant = 1;
      ST.cur.incantTurn = ST.cur.turn;
      delete ST.cur.motionless;
      return "Next Spell: 0 AP, half Mana; it takes effect on their next turn (no other Spells this turn; taking damage or an Oral Lewd interrupts it)";
    }
  }
});
REG("Indomitable", {
  rules: { indomitable: 1 } // Resistance rolled wherever Evasion / Escape / Struggle would be (incDefend, escapeRoll)
  // its damage negation (a Resistance roll) is one of the Damage Negation dice on an incoming hit (dnPlan, indoOn in encounter.js)
});
REG("Intimidation", {
  order: 5,
  orders: { "aura.groupMods": 5.03, damaged: 25 },
  // opponents in their group: −2 Offensive / Evasion / Resistance per Height tier they're above them (×5 for a Super Giant)
  // once they take HP damage the penalties flip to bonuses, lost by each opponent they successfully target
  aura: {
    groupMods(m, o, st, d, mem) {
      if (!mem.includes(m) || isAlly(m, st)) return;
      const n = heightTier(m) - heightTier(st);
      if (n > 0) {
        const hs = fxFlag(m, "heightShift"),
          x = (hasName(m, "Super Giant") || (hs && (hs.flags.heightShift | 0) >= 4) ? 5 : 1) * (mechFull(m) ? 2 : 1),
          I = m.cur.intim; /* Full Mech Mode: ×2 */
        if (I && I.lost.includes(TAB_ID(st))) return;
        const s = I ? 1 : -1;
        return ["OFF", "EVA", "RES"].map(k => [
          k,
          s * 2 * n * x,
          (I ? "Emboldened against " : "Intimidated by ") + tabName(m)
        ]);
      }
    }
  },
  damaged(st, o, r) {
    if (r.d > 0 && st.cur.inBattle && !st.cur.intim) {
      st.cur.intim = { lost: [] };
      r.txt += "Intimidation broken: opponents' penalties become bonuses · ";
    }
    return r;
  },
  always: {
    landed(A, T) {
      if (T)
        TABS.forEach(m => {
          if (m.cur.intim && !isAlly(m, T) && !m.cur.intim.lost.includes(TAB_ID(T))) m.cur.intim.lost.push(TAB_ID(T));
        });
    },
    battleEnd(st) {
      delete st.cur.intim;
    }
  }
});
REG("Invigorating Cum", {
  order: 5,
  rules: { refractoryPlus: 1 }, // Refractory Period +1 turn (actions.js refractoryTurns)
  // whoever they're penetrating restores HP and Mana when they ejaculate
  ejacGift(st, o, forced, manaLost) {
    const out = [];
    const x = st.id.type === "Enemy" ? INVIG_CAT[st.enemy.cat] || 2 : st.lvl.level | 0 || 1;
    TABS.forEach(t => {
      if (t === st) return;
      Object.entries(t.penBy || {}).forEach(([hole, b]) => {
        if (!b || b.by !== TAB_ID(st)) return;
        const tC = computeFor(t);
        const [mm, hp] = forced ? [manaLost, manaLost] : (INVIG_HOLE[hole] || [10, 2]).map(v => v * x);
        t.hp["Main Body"] = Math.min(tC.maxOf("Main Body"), tC.hpOf("Main Body") + hp);
        t.cur.mm = Math.min(tC.stats.MM, t.cur.mm + mm);
        out.push(tabName(t) + " +" + hp + " HP, +" + mm + " Mana");
      });
    });
    return out.join(" · ");
  }
});
REG("Kegel Expert", {
  reaction: {
    when: p => p.type === "VIO" && p.zone === "P",
    roll: "VIO",
    label: "Kegel (Violate challenge)",
    win: p => {
      const A = tabOf(p.fromId);
      return A ? hitTab(A, penetrator(p), C.stats.BPD) : "";
    },
    lose: "the two Sensitivity Rolls from failing give double PP"
  }
});
REG("Kiss Addiction", {
  order: 20,
  // the target challenges with a Lewd Roll; winning, the kisser makes the Oral Sensitivity Roll instead
  missed(A, o, p, k, T) {
    if (p.sr === "Kiss Addiction" && k === "LEW")
      return " · Kiss Addiction backfires: " + sensAs(A, "O", 0, "Kiss Addiction");
  },
  special: { roll: "LEW", zone: "O", def: ["LEW"], land: () => "Oral Sensitivity Roll" }
});
REG("Knotty Tentacle", {
  order: 5,
  releaseBlockBy(A, o, t, hole) {
    const s = (t.pen || {})[hole] | 0;
    if (s >= (boosted(A, "Knotty Tentacle") ? 3 : 4) && /Tentacle/.test(((t.penBy || {})[hole] || {}).with || ""))
      return "Knotted: can't be released until Defeat or Ejaculation (Knotty Tentacle)";
  }
});
REG("Lead Weight", {
  rules: { chargeFixed: 1 },
  order: 30,
  immune: [
    "Push & Pull",
    "Fling",
    "Separate",
    "Gravity Well",
    "Lift",
    "Lifted",
    "Knock Down",
    "Carry!",
    "Drag!",
    "Exchange"
  ],
  // and every Movement Trait
  immuneTest(st, o, n, b, e) {
    return !!(e && e.g === "Movement");
  },
  // a Spell doubling its bonuses (Overwhelming Force: leadX2) doubles the Violate bonus during Penetration too
  mods(st, o) {
    const l = condLabel(o, "During Penetration");
    if (l && (o.c || {})[l] && fxFlag(st, "leadX2")) return [["VIO", 25, fxFlag(st, "leadX2").name]];
  }
});
REG("Lean", {
  apOnly: { label: "Tentacle", re: /^Tentacle$/, lost: apPartLost }
});
const lipEnd = st => {
  const e = fxNamed(st, "Lip Lock"),
    o = e && tabOf(e.flags.lipWith);
  [st, o].forEach(x => {
    const f = x && fxNamed(x, "Lip Lock");
    if (f) removeEffect(x, f.id);
  });
};
REG("Lip Lock", {
  order: 20,
  special: {
    roll: "LEW",
    zone: "O",
    land: p => {
      const A = tabOf(p.fromId);
      addEffect(ST, {
        name: "Lip Lock",
        src: p.from,
        dis: ["EVA"],
        flags: { lipWith: p.fromId, lipStr: p.total },
        note: "Kissed by " + p.from + ": Escape vs " + p.total + " or a successful Attack on them ends it"
      });
      if (A)
        addEffect(A, {
          name: "Lip Lock",
          src: tabName(ST),
          dis: ["EVA"],
          flags: { lipWith: TAB_ID(ST) },
          note: "Kissing " + tabName(ST)
        });
      return "Lip Lock: both lose Evasion";
    }
  },
  always: {
    // the kissed one breaks free with an Escape at the Lewd Roll's strength
    afterRoll(st, res) {
      if (st.roll.type !== "ESC") return;
      const e = fxNamed(st, "Lip Lock");
      if (!e || !e.flags.lipStr) return;
      if (res.total >= e.flags.lipStr) {
        lipEnd(st);
        log("Lip Lock", "Escape " + res.total + " ≥ " + e.flags.lipStr + ": the kiss is broken");
      }
    },
    // a successful Attack on the kisser ends it
    accepted(st, p) {
      if (p.type === "ATT" && fxNamed(st, "Lip Lock")) lipEnd(st);
    }
  }
});
REG("Lipstick Marking", {
  special: {
    roll: "LEW",
    land: p => {
      const k = SENKEY[p.zone] || "SEN";
      stackFx(
        ST,
        "Lipstick Marks (" + (ZONENAME[p.zone] || p.zone) + ")",
        p.from,
        k,
        2,
        o => o.count + " Mark(s): +" + 2 * o.count + " Sensitivity; remove all for 1 AP"
      );
      return "Lipstick Mark (+2 Sensitivity)";
    }
  }
});
REG("Long Reach", {
  order: 5,
  // their long Arms are easy to hit: targeting an Arm gets +20 instead of its usual −5 (not Violate / clothing aim)
  targetPen(st, o, v, Rl) {
    const sr = curSR();
    const part = (sr && sr.part) || Rl.vsPart;
    if (Rl.type === "VIO" || Rl.vsAim === "cloth" || !/Arm/.test(part || "")) return;
    const p = computeFor(st).parts.find(x => x.n === part);
    return v - (p ? +(p.pen || 0) : 0) + 20;
  }
});
REG("Lost In The Crowd", {
  order: 5,
  rules: { freeMove: "surrounded" }, // changes Position freely while Surrounded
  groupMods(st, o, d) {
    if (d.dyn === "Outnumber") return [["OFF", -d.allies, "Lost In The Crowd: no Outnumber bonus"]];
  }
});
REG("Loving", {
  apOnly: { label: "Tentacle", re: /^Tentacle$/, lost: apPartLost }
});
REG("Malicious", {
  apOnly: { label: "Tentacle", re: /^Tentacle$/, lost: apPartLost }
});
REG("Mana Void", {
  order: 30,
  // half the MR of every Near character goes to her each turn
  turnStart(st, o, notes) {
    const sC = computeFor(st);
    const L = TABS.filter(t => t !== st && rangeBetween(st, t) === "Near");
    const g = L.reduce((a, t) => a + Math.max(0, computeFor(t).stats.MR | 0), 0);
    if (g) {
      st.cur.mm = Math.min(sC.stats.MM, st.cur.mm + g);
      notes.push("Mana Void: +" + g + " Mana from " + L.map(tabName).join(", "));
    }
  },
  aura: {
    caps(owner, o, st, C0) {
      if (rangeBetween(st, owner) === "Near" && !C0._manaVoid) {
        C0._manaVoid = 1;
        C0.stats.MR = fl((C0.stats.MR | 0) / 2);
        C0.notes.push("MR halved: Near a Mana Void");
      }
    }
  }
});
REG("Masculinity Symbol", {
  order: 30,
  ejac(st, o, forced) {
    if (forced) return symbolBacklash(st, 2);
  },
  sync(st, o) {
    o.v = fl((st.cur.symPP | 0) / 20);
    setCond(o, "Converted", (st.cur.symPP | 0) > 0);
  },
  ability: { cost: { AP: 2 }, ui: () => symbolUI(), use: i => symbolUse("Masculinity Symbol", i) }
});
REG("Masochist", {
  rules: { masochist: 1 }
});
REG("Maternal Symbol", {
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here)
  boosts: {
    grant: ["Dribble"],
    traits: {
      "Dribble": "Automatically given. Can be cast on themselves for 0 AP if taken again.",
      "Suckle": "MJ gathered is doubled.",
      "Creampuff": "Missed attacks don't waste MJ.",
      "Pasteurization": "Required MJ is reduced to 50.",
      "Moovement": "Required MJ is reduced to 100.",
      "Nurse": "Feeding herself or Near allies costs 0 AP.",
      "Refresh": "Reduce PP equal to the MJ spent.",
      "Cold Storage": "MJ gathered is kept even if their ability to cast Spells is disabled.",
      "White Armoury": "MJ = Damage or HP."
    }
  }
});
REG("Metallic Frame", {
  order: 20,
  immune: [
    "Bleed",
    "Concussed",
    "Broken",
    "Severed",
    "Knock Down",
    "Mana Burn",
    "Flushed",
    "Brittle",
    "Frigid",
    "Chilled",
    "Petrified",
    "Mana Void",
    "Toxicology",
    "Phantom Pain",
    "Hibernate",
    "Dribble",
    "Lewd Healing",
    "Breath Play",
    "Aphrodisiac Breath",
    "Aphrodisiac Fluid",
    "Aphrodisiac Cum",
    "Invigorating Cum",
    "Consumables",
    "Ointment"
  ],
  immuneTest(st, o, n, b, e) {
    const it = E.find(x => x.b === "Item" && x.n === b);
    return (
      !!(e && e.b === "Magic" && RAPE_IMM_G.includes(e.g)) ||
      !!(it && /Consumable|Concoction|Ointment/.test(it.s || "")) ||
      /Concoction|Milk/.test(b)
    );
  },
  // an Attack's damage is negated by a die the size of that damage
  damaged(st, o, r, p) {
    if (p && p.type === "ATT" && r.d > 0 && !p.apb) {
      const n = rnd(r.d);
      r.d -= n;
      r.txt += "Metallic Frame: d" + (r.d + n) + " = " + n + " negated · ";
    }
    return r;
  },
  rules: { scentless: 1 }, // Nosey Snout can't smell them
  // viruses hit the Main Body
  techPart() {
    return "Main Body";
  }
});
REG("Milker Tentacle", {
  order: 5,
  orders: { send: 5.01 },
  boostRules: { milkerLactates: 1 },
  send(st, o, P) {
    if (P.type === "LEW" && /Tentacle/.test(st.roll.part || "")) {
      P.zone = "B";
      P.milker = 1;
      P.label += " (Milker: Breasts)";
    }
  }
});
// Modification Tentacle: the permanent change for each targeted body part (every two on one part: next tier down, by hand)
const MODTENT = {
  O: ["Lips", "SEN_O", 2, "Oral Sensitivity"],
  B: ["Breast", "SEN_B", 2, "Breast Sensitivity"],
  N: ["Nipples", "SEN_N", 2, "Nipple Sensitivity"],
  P: ["Pussy", "STR@P", -2, "Pussy Struggle"],
  CT: ["Clit", "SEN_CT", 2, "Clit Sensitivity"],
  A: ["Ass", "SEN_A", 2, "Ass Sensitivity"],
  CK: ["Cock", "EVA", -2, "Evasion"],
  ARM: ["Arms", "ESC@ARM", -2, "Arm Escape"]
};
REG("Modification Tentacle", {
  special: {
    roll: "LEW",
    land: p => {
      const A = tabOf(p.fromId),
        x = A && boosted(A, "Modification Tentacle") ? 2 : 1;
      const M = MODTENT[/Arm/.test(p.part || "") ? "ARM" : p.zone];
      if (!M) return "Modification Tentacle: apply the permanent change for the targeted body part (rule table)";
      let e = fxNamed(ST, "Modification Tentacle");
      if (!e)
        e = addEffect(ST, {
          name: "Modification Tentacle",
          src: p.from,
          mods: {},
          flags: { modTent: {} },
          note: "Permanent body changes"
        });
      if (!e) return "";
      e.mods[M[1]] = (e.mods[M[1]] | 0) + M[2] * x;
      const n = (e.flags.modTent[M[0]] = (e.flags.modTent[M[0]] | 0) + 1);
      return (
        "Modification Tentacle: " +
        M[0] +
        " " +
        (M[2] * x > 0 ? "+" : "") +
        M[2] * x +
        " " +
        M[3] +
        " (permanent)" +
        (x > 1 ? " (doubled: Singular Type)" : "") +
        (n % 2 === 0 ? " · second change: the " + M[0] + " Characteristic drops one tier (rule table)" : "")
      );
    }
  }
});
// Mother Of A Thousand Young: rolls how many babies on Impregnation (Tiredness after birth × babies, engine.js)
REG("Mother Of A Thousand Young", {
  order: 30,
  rules: { pregnancyFlip: 1 },
  sync(st) {
    const P = st.preg;
    if (!P.stage) {
      delete P.babies;
      return;
    }
    if (P.babies) return;
    const r = rnd(100);
    P.babies = r > 50 ? 1 : r > 20 ? 2 : r > 5 ? 3 : 4;
    (st.log = st.log || []).unshift({
      title: "Mother Of A Thousand Young",
      body: "d100 = " + r + ": " + P.babies + " " + (P.babies > 1 ? "babies" : "baby"),
      turn: st.cur.turn,
      t: Date.now()
    });
  }
});
REG("Motionless Casting", {
  rules: { motionless: 1 },
  ability: {
    once: "turn",
    use: () => {
      ST.cur.motionless = 1;
      delete ST.cur.incant;
      return "Next Spell this turn: 0 AP, ×3 Mana";
    }
  }
});
REG("Multi-Tailed", {
  order: 5,
  vAuto(st, o) {
    return (o.tier | 0) === 0 ? 8 : (o.tier | 0) === 1 ? Math.min(8, fl((st.lvl.level | 0) / 3)) : null;
  },
  vAutoWhy(st, o) {
    return (o.tier | 0) === 0
      ? "Immediate: all nine tails"
      : "Gradual: one more tail every three levels (level " + (st.lvl.level | 0) + ")";
  },
  sync(st, o) {
    const v = REGS["Multi-Tailed"].vAuto(st, o);
    if (v != null && o.v !== v) o.v = v;
  }
});
REG("Multi-Armed", {
  order: 5,
  rules: { multiArmed: 1 },
  // easier to hit: +5 Offensive per extra arm for whoever targets them (max +30)
  targetPen(st, o, v) {
    return v + 5 * Math.min(6, o.v | 0);
  }
});
REG("Multi-Headed", {
  order: 5,
  rules: { multiHeaded: 1 },
  // +10 Attack per extra head when targeting any of their Heads
  targetPen(st, o, v, Rl) {
    const sr = curSR(),
      part = (sr && sr.part) || Rl.vsPart || "";
    return /Head/.test(part) && Rl.type === "ATT" ? v + 10 * (o.v | 0) : v;
  }
});
// Multi-Breasted: MR bonus by the Main Nipples, × the same factor as the MM bonus (×2 per extra pair), ×3 with Supercharged: Nipples
const MB_NIP = {
  "Inverted": 2,
  "Pancake": 4,
  "Teensy Nub": 6,
  "Lovely Teat": 8,
  "Suckable Gumballs": 10,
  "Protruding Gumballs": 12,
  "Massive Gumballs": 14
};
REG("Multi-Breasted", {
  order: 5,
  // Milk Jugs and Mana lost during Lactation ×2 / ×4 / ×6 by extra pairs
  sensPre(st, o) {
    const zone = st.roll.zone || "P",
      v = o.v | 0;
    if (v && (zone === "B" || zone === "N") && st.status.some(s => s.name === "Lactating")) {
      st.cur.lactX = (st.cur.lactX ?? 1) * 2 * v;
      st.cur.mjX = (st.cur.mjX ?? 1) * 2 * v;
    }
  },
  mods(st, o) {
    const n = st.chars.find(
      x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].g === "Nipples" && BYKEY[x.key].s === "Main"
    );
    const b = n && MB_NIP[BYKEY[n.key].n];
    if (!b) return;
    return [
      ["MR", b * 2 * (o.v | 0) * (hasName(st, "Supercharged: Nipples") ? 3 : 1), "Multi-Breasted (Main Nipples)"]
    ];
  }
});
REG("Multi-Legged", {
  order: 30,
  physStatus(st, o, L, key) {
    if (key === "ATT" && /Leg/.test(usingPart(st)) && hasName(st, "Armless"))
      return L.concat([{ n: "Knock Down", src: "Multi-Legged" }]);
  },
  rules: { multiLegged: 1 }
});
REG("Nymphomaniac", {
  order: 90,
  // Lewd and Violate take the Attack dice as they end up after every other dice change (Super Mode, No Need for Spells, Berserk, effects)
  dice(st, o, D) {
    if (!D.ATT) return;
    D.LEW = D.ATT;
    D.VIO = D.ATT;
    D.why.nympho = "Nymphomaniac: Lewd / Violate use the Attack dice (d" + D.ATT + ")";
  }
});
REG("Off With Their Head", {
  order: 5,
  // Sensitivity dice never above d50
  senDice(st, o, sd) {
    return Math.min(sd, 50);
  },
  // no Main Body: the Head at 0 HP Defeats them
  defeatAt(st, o, sC) {
    return sC.hpOf("Head") <= 0 ? "yes" : "no";
  }
});
REG("On Your Knees for Your King", {
  order: 5,
  orders: { "always.actGate": 5.02 },
  // acting against them with their Cock exposed: Resistance 50, or only Lewd / Violate on it
  always: {
    actGate(st, key, spell, ts, T) {
      for (const t of T) {
        if (isAlly(t, st)) continue;
        const exP = !(computeFor(t).cov.parts.Genitalia || {}).covered;
        if (
          exP &&
          hasName(t, "On Your Knees for Your King") &&
          (t.id.genitals === "Cock" || t.id.genitals === "Both") &&
          key !== "LEW" &&
          key !== "VIO"
        ) {
          if (!resCheck(st, 50, "On Your Knees"))
            return (
              "On Your Knees: failed Resistance — must Lewd or Violate " +
              tabName(t) +
              "'s " +
              (t.id.genitals === "Cock" ? "Cock (Oral)" : "Pussy") +
              " instead"
            );
        }
      }
    }
  }
});
REG("On Your Knees For Your Queen", {
  order: 5,
  orders: { "always.actGate": 5.01 },
  // acting against them with their Pussy exposed: Resistance 50, or only Lewd / Violate on it
  always: {
    actGate(st, key, spell, ts, T) {
      for (const t of T) {
        if (isAlly(t, st)) continue;
        const exP = !(computeFor(t).cov.parts.Genitalia || {}).covered;
        if (
          exP &&
          hasName(t, "On Your Knees For Your Queen") &&
          (t.id.genitals === "Pussy" || t.id.genitals === "Both") &&
          key !== "LEW" &&
          key !== "VIO"
        ) {
          if (!resCheck(st, 50, "On Your Knees"))
            return (
              "On Your Knees: failed Resistance — must Lewd or Violate " +
              tabName(t) +
              "'s " +
              (t.id.genitals === "Cock" ? "Cock (Oral)" : "Pussy") +
              " instead"
            );
        }
      }
    }
  }
});
REG("Overflow", {
  ability: {
    cost: { PP: 200 },
    use: () => "Next ejaculation: semen Mana loss, Impregnation bonus and the listed Balls effects doubled"
  }
});
REG("Packing Heat", {
  order: 30,
  send(st, o, P, t, info) {
    mainCockOppSen(st, P, t, info);
  }
});
const psacActive = t => !!(t && t.cur.psac && t.cur.psac.on && !(t.cur.psac.strike && t.cur.psac.strike < t.cur.turn));
const psacStrike = st => !!(st.cur.psac && st.cur.psac.strike === st.cur.turn);
REG("Perverse Sacrifice", {
  order: 30,
  sync(st, o) {
    setCond(o, "Attack turn", psacStrike(st));
  },
  always: {
    // rolls against her are halved while she plays along; her strike halves their Evasion (evaHalfOf)
    targeted(st, P, A) {
      if (psacActive(st) && !isAlly(A, st)) {
        P.total = fl(P.total / 2);
        P.label += " (½ Perverse Sacrifice)";
      }
    },
    send(st, P) {
      if (psacStrike(st)) P.evaHalf = 1;
    },
    // the turn she strikes
    preRoll(st) {
      const key = OFFR.includes(st.roll.type || "") ? st.roll.type : null;
      if (key && st.cur.psac && st.cur.psac.on && !st.cur.psac.strike) {
        st.cur.psac.strike = st.cur.turn;
        const o = recOf(st, "Perverse Sacrifice");
        if (o) setCond(o, "Attack turn", true);
        C = compute(st);
      }
    },
    battleStart(st) {
      delete st.cur.psac;
    },
    battleEnd(st) {
      delete st.cur.psac;
    }
  },
  ability: {
    once: "battle",
    ok: () => (inBattle() ? "" : "Start the battle first"),
    use: () => {
      const w = ST.items.filter(o => o.eq && !o.dropped && BYKEY[o.key] && itemProps(BYKEY[o.key], o).held);
      w.forEach(o => itemDrop(ST, o, "offered"));
      ST.cur.psac = { on: 1, turn: ST.cur.turn };
      return (
        "Offers herself" +
        (w.length ? " (dropped " + w.map(itemName).join(", ") + ")" : "") +
        ": opponents' rolls against her are halved until she strikes; that turn her damage and Grapple are doubled and their Evasion halved"
      );
    }
  }
});
// Slurp disables Oral Struggle, Slick Walls Pussy Struggle, Please Be Gentle Struggle against Violate at Stage 2+
const noStrChain = L => L.map(g => g.filter(k => k !== "STR")).filter(g => g.length);
REG("Please Be Gentle", {
  order: 30,
  chain(st, o, L, p) {
    const h = holeFor(p.zone);
    if (p.type === "VIO" && h && (st.pen[h] | 0) >= 2) return noStrChain(L);
  }
});
// Possessive: a Near ally rolls Resistance in their place against Curse Rolls
REG("Possessive", {
  reaction: {
    has: () => TABS.some(t => t !== ST && isAlly(t, ST) && rangeBetween(ST, t) === "Near" && hasName(t, "Possessive")),
    when: p => p.type === "CUR",
    label: "Possessive ally resists",
    run: p => {
      const t = TABS.find(x => x !== ST && isAlly(x, ST) && rangeBetween(ST, x) === "Near" && hasName(x, "Possessive"));
      const r = rollTotal(t, "RES");
      if (r.total >= p.total)
        return { negate: 1, txt: tabName(t) + "'s Resistance " + r.total + " ≥ " + p.total + ": protected" };
      const o = fxNamed(t, "Possessive strain");
      if (o) o.mods.RES = (o.mods.RES | 0) - 5;
      else
        addEffect(t, {
          name: "Possessive strain",
          src: "Possessive",
          mods: { RES: -5 },
          flags: { battleOnly: 1 },
          note: "Cumulative −5 Resistance until the battle ends"
        });
      return {
        txt:
          tabName(t) +
          "'s Resistance " +
          r.total +
          " < " +
          p.total +
          ": failed (−5 Resistance for " +
          tabName(t) +
          "); you can still contest it yourself"
      };
    }
  }
});
REG("Possessive Hold", {
  order: 5,
  releaseBlock(st, o, hole) {
    if (hole === "Pussy" && ((st.pen || {})[hole] | 0) >= 4) return tabName(st) + " won't let go (Possessive Hold)";
  }
});
REG("Prehensile Ponytail", {
  apOnly: { label: "Hair", re: /^$/, lost: st => (st.bound.Hair ? "Hair Bound" : "") }
});
REG("Prehensile Tail", {
  order: 20,
  orders: { "always.damaged": 20.5 },
  // Draconic: Tail Attacks can Knock Down
  always: {
    damaged(st, r, p) {
      const A = tabOf(p.fromId);
      if (A && /Tail/.test(p.using || "") && p.type === "ATT" && boosted(A, "Prehensile Tail") && r.d > 0) {
        statusOn(st, "Knock Down");
        r.txt += "Tail: Knock Down · ";
      }
      return r;
    }
  },
  apOnly: { label: "Tail", re: /^Tail$/, lost: apPartLost }
});
REG("Prehensile Twintail", {
  order: 20,
  // the Hair Evasion penalty doubled (the Main Hair's penalty counted again)
  mods(st) {
    const h = st.chars.find(
        x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].g === "Hair" && BYKEY[x.key].s === "Main"
      ),
      e = h && BYKEY[h.key],
      v = e && e.m ? e.m["EVA@H"] | 0 : 0;
    if (v < 0) return [["EVA@H", v, "Prehensile Twintail (Hair Evasion penalty ×2)"]];
  },
  apOnly: { label: "Hair", re: /^$/, lost: st => (st.bound.Hair ? "Hair Bound" : "") }
});
REG("Professional Wrestler", {
  order: 30,
  // Bound Roll Strength = 100 + (own BPD − their BPD)
  send(st, o, P, t, info) {
    if (rollInfoType(info) === "GRA") P.bstr = 100 + ((C.stats.BPD | 0) - (computeFor(t).stats.BPD | 0));
  }
});
// Draconic Spirit's second choice: 1 Western Origins, 2 Eastern Origins
const dragonOrigin = t => {
  const o = recOf(t, "Draconic Spirit");
  return o ? o.tier2 | 0 : 0;
};
REG("Purifying Cum", {
  order: 30,
  rules: { refractoryPlus: 1 },
  cum(A, o, hole, t) {
    const out = [];
    const i = CUM_LOC[hole] ?? 0;
    if (["Heroine", "Villain", "Distinguished"].includes(t.id.type)) {
      t.cur.corrAdj = (t.cur.corrAdj | 0) - CUM_CORR[i];
      out.push("Purifying Cum: −" + CUM_CORR[i] + " Corruption");
    }
    if (fallenMG(t) || ["Demonic", "Undead"].some(n => hasName(t, n)) || dragonOrigin(t) === 1) {
      const tC = computeFor(t);
      t.hp["Main Body"] = Math.max(0, tC.hpOf("Main Body") - CUM_DMG[i]);
      out.push("Purifying Cum burns: −" + CUM_DMG[i] + " HP");
    }
    return out.join(" · ") || undefined;
  }
});
REG("Quick Shot", {
  order: 5,
  rules: { quickShot: 1 },
  // Forced Direct ejaculation uses the next row's chance and Mana
  ejacRow(st, o, i) {
    return Math.min(i + 1, COCK_CHART.length - 1);
  }
});
// Reckless Desire: Sexual Damage and Mana loss she deals with her Pussy are doubled too (received: fl.pussyDmgX)
REG("Reckless Desire", {
  order: 30,
  send(st, o, P) {
    if ((P.type === "LEW" || P.type === "VIO") && P.using === "Pussy") P.sexDmgX = (P.sexDmgX || 1) * 2;
  }
});
const RAPE_IMM_L = [
    "Mana Void",
    "Toxicology",
    "Consumables",
    "Phantom Pain",
    "Hibernate",
    "Dribble",
    "Lewd Healing",
    "Breath Play",
    "Aphrodisiac Breath",
    "Aphrodisiac Fluid",
    "Aphrodisiac Cum",
    "Invigorating Cum",
    "Ointment"
  ],
  RAPE_IMM_G = ["Vitakinesis", "Animakinesis", "Hemokinesis", "Polymorphism", "Sanitization"];
REG("Refined Automatonic Pacification Equipment (R.A.P.E)", {
  rules: { scentless: 1 }, // Nosey Snout can't smell them
  // inorganic body: immune to every Status Effect, the listed entries, Consumables / Concoctions / Ointments, and five Magic groups
  immune: RAPE_IMM_L,
  immuneTest(st, o, n, b, e) {
    const it = E.find(x => x.b === "Item" && x.n === b);
    return (
      !!STATUS[b] ||
      !!(e && e.b === "Magic" && RAPE_IMM_G.includes(e.g)) ||
      !!(it && /Consumable|Concoction|Ointment/.test(it.s || "")) ||
      /Concoction|Milk/.test(b)
    );
  },
  advanced: {
    init(o, e) {
      o.adv.power = "";
      o.adv.move = "Legs";
      o.adv.form = "Creature";
      o.adv.integ = [];
    },
    flags(o, e, f) {
      const A = advOf(o, e);
      if ((RAPE_MOVE[A.move] || [])[2]) f.noLegs = 1;
      if (A.form === "Object") {
        const ok = new Set();
        (A.integ || []).forEach(r => {
          const x = BYKEY[r.key];
          if (x) peRolls(x).forEach(k => ok.add(k));
        });
        f.rapeAllowed = [...ok];
      }
    },
    contrib(o, e, X) {
      const A = advOf(o, e);
      const b = RAPE_BAT[o.tier | 0] || RAPE_BAT[0];
      X.C.mmFixed = { v: b[2], src: e.n + " · " + b[0] + " battery" };
      if (A.move === "Stationary") X.add("GRA*", 2, e.n + " · Stationary");
    },
    chips(o, e) {
      const A = advOf(o, e),
        b = RAPE_BAT[o.tier | 0] || RAPE_BAT[0];
      return `<span class="chip">${b[0]} battery · ${b[2]} Mana</span>${A.power ? `<span class="chip">${esc(A.power)}</span>` : ""}<span class="chip">${esc(A.move || "Legs")}</span><span class="chip">${esc(A.form || "Creature")}</span>`;
    },
    raw(o, e) {
      const A = advOf(o, e),
        b = RAPE_BAT[o.tier | 0] || RAPE_BAT[0];
      return [
        "   Battery " +
          b[0] +
          " (" +
          b[2] +
          " Mana) · Power Source " +
          (A.power || "—") +
          " · " +
          (A.move || "Legs") +
          " · " +
          (A.form || "Creature")
      ].concat(
        (A.integ || []).filter(r => BYKEY[r.key]).map(r => "   Integrated: " + BYKEY[r.key].n + " → " + (r.part || "?"))
      );
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      A.integ = A.integ || [];
      const b = RAPE_BAT[o.tier | 0] || RAPE_BAT[0];
      const mv = RAPE_MOVE[A.move || "Legs"];
      const hostParts = C.parts.filter(p => /Main Body|Arm|Tail|Tongue|Tentacle/.test(p.n)).map(p => p.n);
      const peOpts = [["", "— choose equipment —"]].concat(PE_LIST().map(x => [x.key, x.s + " · " + x.n]));
      const used = {};
      A.integ.forEach(r => {
        if (r.part) used[r.part] = (used[r.part] || 0) + 1;
      });
      const allowed = new Set();
      A.integ.forEach(r => {
        const x = BYKEY[r.key];
        if (x) peRolls(x).forEach(k => allowed.add(k));
      });
      const w = A.integ.reduce((a, r) => {
        const x = BYKEY[r.key];
        return a + (x ? itemProps(x, {}).w || 0 : 0);
      }, 0);
      const warns = [];
      if (ST.id.type !== "Enemy") warns.push("R.A.P.E is Enemy only");
      const bodyC = ST.chars
        .filter(x => x !== o && x.on !== false && BYKEY[x.key] && BYKEY[x.key].b === "Body")
        .map(x => BYKEY[x.key].n);
      if (A.form === "Object" && bodyC.length)
        warns.push("Objects are incompatible with all Body Characteristics: " + bodyC.join(", "));
      if (ST.status.length)
        warns.push("Immune to all Status Effects, but " + ST.status.map(s => s.name).join(", ") + " is active");
      if (ST.items.some(x => x.eq)) warns.push("R.A.P.E can't equip Items");
      Object.keys(used).forEach(p => {
        if (used[p] > 1) warns.push(p + " has " + used[p] + " integrated items; the limit is one per body part");
      });
      let h = `${warns.map(x => `<div class="warnline">⚠ ${esc(x)}</div>`).join("")}<div class="row"><div><label>Mana Battery</label>${sel(
        `chars.${i}.tier`,
        RAPE_BAT.map((x, j) => [j, x[0] + " (weight " + x[1] + ") · " + x[2] + " Mana"]),
        o.tier | 0
      )}<div class="tiny muted">Max Mana = battery (now ${C.stats.MM}); MR is 0. Shuts down at 0 Mana.</div></div>
      <div><label>Power Source</label>${sel(`chars.${i}.adv.power`, [["", "— choose Elemental —"]].concat(Object.keys(RAPE_PWR)), A.power || "")}<div class="tiny muted">${A.power ? "Costs for " + esc(RAPE_PWR[A.power]) + " are halved (rounded down)." : "Doesn't add Traits or let it use the Elemental in Battle."}</div></div>
      <div><label>Movement</label>${sel(`chars.${i}.adv.move`, Object.keys(RAPE_MOVE), A.move || "Legs")}<div class="tiny"><span class="pos">+</span> ${esc(mv[0])}<br><span class="neg">−</span> ${esc(mv[1])}</div></div>
      <div><label>Form</label>${sel(`chars.${i}.adv.form`, ["Creature", "Object"], A.form || "Creature")}<div class="tiny muted">${A.form === "Object" ? "Offensive Rolls only through integrated equipment; no ejaculation; a Unique Item others can equip (they use its Traits by draining its Mana)." : "All Offensive Rolls usable; can't be equipped by others."}</div></div></div>
     ${/Propulsion/.test(A.move || "") ? `<div class="flex small" style="margin-top:6px"><button class="sm" data-a="rapeHit" data-n="${A.move === "Powered Propulsion" ? 2 : 1}">Successful attack landed: disable ${A.move === "Powered Propulsion" ? "Flight" : "Levitation"} & Evasion (${A.move === "Powered Propulsion" ? 2 : 1} turn${A.move === "Powered Propulsion" ? "s" : ""})</button></div>` : ""}
     <div class="small" style="margin-top:10px"><b>Integrated Pacification Equipment</b> <span class="muted">· one per body part (Main Body / Arm / Tail / Tongue / Tentacle), used as a function of that part${A.form === "Object" ? ` · Object weight ${w}` : ""}</span></div>
     ${
       A.integ.length
         ? `<div class="tw"><table><tr><th>Equipment</th><th>Body part</th><th>Initiated by</th><th>Effect</th><th></th></tr>${A.integ
             .map((r, j) => {
               const x = BYKEY[r.key];
               return `<tr><td>${sel(`chars.${i}.adv.integ.${j}.key`, peOpts, r.key || "")}</td><td>${sel(`chars.${i}.adv.integ.${j}.part`, [["", "—"]].concat(hostParts), r.part || "")}</td><td class="small">${x ? esc(peInit(x)) : ""}</td><td class="tiny">${x ? esc(entrySummary(x)) : ""}</td><td><button class="sm danger" data-a="rapeRm" data-i="${i}" data-j="${j}">✕</button></td></tr>`;
             })
             .join("")}</table></div>`
         : `<div class="muted small">Nothing integrated yet.</div>`
     }
     <div class="flex small" style="margin-top:6px"><button class="sm" data-a="rapeAdd" data-i="${i}">+ Integrate equipment</button>${A.form === "Object" ? `<span>Usable Offensive Rolls: ${allowed.size ? [...allowed].map(k => `<span class="chip pos">${RNAME[k]}</span>`).join("") : '<span class="chip neg">none</span>'} <span class="muted">(others are disabled in the Actions and Reactions; Traits can still use them)</span></span>` : ""}</div>
     <details class="more" style="margin-top:8px"><summary>Immunities ▾</summary><div class="small">${esc(RAPE_IMMUNE)}</div></details>`;
      return h;
    }
  }
});
function dancerBroken(her, opp) {
  removeEffect(opp, (fxNamed(opp, "Sensational Dancer") || {}).id);
  addEffect(her, {
    name: "Rhythm broken",
    src: "Sensational Dancer",
    unique: 1,
    turns: 2,
    mods: { "ATT/": 2, "STR/": 2, "ESC/": 2, "LEW/": 2, "VIO/": 2 },
    note: "Her rhythm is thrown off: Attack, Struggle, Escape, Lewd and Violate halved"
  });
  return " · " + tabName(her) + "'s rhythm is broken (her rolls halved for 2 turns)";
}
const whisperTargets = i => {
  const t = tabOf(i.t);
  const g = i.g && ENC.groups.find(x => x.id === i.g);
  return t ? [t] : g ? g.members.map(tabOf).filter(Boolean) : [];
};
REG("Roper Tentacle", {
  order: 20,
  // a Tentacle Grapple binds one more limb (Singular Type: every free limb)
  always: {
    bound(st, p) {
      const A = tabOf(p.fromId);
      if (!A || !/Tentacle/.test(p.using || "") || !hasName(A, "Roper Tentacle")) return;
      const L = C.parts.filter(x => /Arm|Leg/.test(x.n) && !st.bound[x.n] && x.n !== p.part);
      const take = boosted(A, "Roper Tentacle") ? L : L.slice(0, 1);
      take.forEach(x => {
        st.bound[x.n] = true;
        (st.boundStr = st.boundStr || {})[x.n] = p.bstr;
        (st.boundBy = st.boundBy || {})[x.n] = { by: p.fromId, name: p.from, with: p.using };
      });
      if (take.length) return " · Roper Tentacle: " + take.map(x => x.n).join(", ") + " also Bound";
    }
  }
});
REG("Rough Master", {
  order: 5,
  orders: { peApplied: 5.03 },
  peApplied(by, o, r, init) {
    if (/Lewd|Violate/.test(init)) log("Rough Master", tabName(by) + " may roll Attack instead of " + init);
  }
});
REG("Sadist", {
  rules: { sadist: 1 }
});
REG("Scrubber Tentacle", {
  order: 5,
  orders: { send: 5.05 },
  send(st, o, P) {
    if ((P.type === "LEW" || P.type === "VIO") && /Tentacle/.test(st.roll.part || "")) {
      P.sensBonus = (P.sensBonus | 0) + 10;
      if (P.type === "LEW" && boosted(st, "Scrubber Tentacle")) P.ppX = 2;
    }
  }
});
REG("Seductive Whisper", {
  order: 5,
  // voice actions make everyone in the target's group roll a Non-Erotic Sensitivity Roll
  voiced(st, o, targets) {
    if (voiceBlock()) return;
    const out = new Set();
    targets.forEach(t => {
      const g = groupOf(t);
      (g ? g.members.map(tabOf) : [t]).filter(x => x && x !== st).forEach(x => out.add(x));
    });
    out.forEach(x =>
      x.prompts.push({
        id: uid(),
        title: "Seductive Whisper",
        text: tabName(st) + "'s voice: make a Non-Erotic Sensitivity Roll.",
        btns: [
          { label: "Roll Non-Erotic Sensitivity", fn: "sensNE", cls: "primary" },
          { label: "Done by hand", fn: "none" }
        ]
      })
    );
    if (out.size) return " · Seductive Whisper: " + [...out].map(tabName).join(", ") + " roll Non-Erotic Sensitivity";
  },
  onAbility: {
    "Come Get Some": (st, o, i, r) => r + whisperAt(whisperTargets(i)),
    "Hypnagogic Tone": (st, o, i, r) => r + whisperAt(whisperTargets(i))
  },
  prompts: {
    sensNE() {
      const R = ST.roll,
        keep = { zone: R.zone, src: R.src, cloth: R.cloth };
      R.zone = "NE";
      R.src = "Other / forced";
      R.cloth = "0";
      doSensRoll(0, "Seductive Whisper");
      Object.assign(R, keep);
    }
  }
});
REG("Sensational Dancer", {
  order: 30,
  // riding / grinding an opponent with Evasion disabled
  send(st, o, P, t, info) {
    const type = rollInfoType(info);
    if ((type === "VIO" || type === "LEW") && computeFor(t).dice.disabled.has("EVA")) P.dancer = 1;
  },
  always: {
    landed(A, T, p) {
      let x = "";
      if (A && T && p.dancer) {
        addEffect(T, {
          name: "Sensational Dancer",
          src: tabName(A),
          unique: 1,
          mods: { "ATT/": 2, "LEW/": 2, "STR/": 2, "ESC/": 2, "VIO/": 2 },
          flags: { dancer: TAB_ID(A), battleOnly: 1 },
          note: tabName(A) + " is on top: Attack, Lewd, Struggle, Escape and Violate halved"
        });
        x = " · " + tabName(T) + " is ridden (rolls halved)";
      }
      if (A && T && ["ATT", "LEW", "STR", "ESC", "VIO"].includes(p.type)) {
        const d = fxNamed(A, "Sensational Dancer");
        if (d && d.flags.dancer === TAB_ID(T) && !headphonesOn(T)) x += dancerBroken(T, A);
      }
      return x;
    },
    defended(st, p, k, A) {
      if (A && ["STR", "ESC"].includes(k)) {
        const d = fxNamed(st, "Sensational Dancer");
        if (d && d.flags.dancer === TAB_ID(A)) return dancerBroken(A, st);
      }
    },
    battleEnd(st) {
      st.temps = fxList(st).filter(e => e.name !== "Rhythm broken");
      TABS.forEach(t => {
        t.temps = fxList(t).filter(e => !(e.flags && e.flags.dancer === TAB_ID(st)));
      });
    }
  }
});
// Serpentine Creature: the coil, a Grapple with the Snake Body: the first lands on the Legs / Snake Body, a second (later) on the Main
// Body Binds every remaining limb, then four Escapes in one turn against that roll are needed. No Snake Body Escapes while Penetrated
REG("Serpentine Creature", {
  order: 20,
  boostRules: { motoTierDown: 1 },
  special: {
    roll: "GRA",
    part: "Main Body",
    label: "Coil (Snake Body)",
    ok: () => (C.parts.some(p => p.n === "Snake Body") && !ST.bound["Snake Body"] ? "" : "The Snake Body must be free"),
    land: p => {
      const by = p.fromId,
        c = ST.cur.coil,
        str = p.total | 0,
        bind = re =>
          computeFor(ST)
            .parts.map(x => x.n)
            .filter(n => re.test(n) && !ST.bound[n])
            .map(n => {
              ST.bound[n] = true;
              (ST.boundStr = ST.boundStr || {})[n] = str;
              (ST.boundBy = ST.boundBy || {})[n] = { by, name: p.from };
              return n;
            });
      if (c && c.by === by && c.turn !== ST.cur.turn) {
        const L = bind(/Arm|Leg|Snake|Tail|Wing|Tentacle|Head/);
        ST.cur.simEsc = { by, need: 4, label: "Coil" };
        delete ST.cur.coil;
        return (
          "Coiled completely: " +
          (L.join(", ") || "nothing more") +
          " Bound (four Escapes in one turn against " +
          str +
          ")"
        );
      }
      const L = bind(/Leg|Snake/);
      ST.cur.coil = { by, turn: ST.cur.turn };
      return "Coil begins: " + (L.join(", ") || "nothing") + " Bound (next turn: the rest)";
    }
  },
  block(st, o) {
    if ((st.roll.type || "") === "ESC" && st.roll.part === "Snake Body" && Object.values(st.pen || {}).some(v => v > 0))
      return ["Serpentine Creature", "No Escape for the Snake Body during Penetration"];
  }
});
REG("Sharp Fangs", {
  order: 30,
  // a Grapple with the Mouth: Evasion disabled for both while they hold on (sync clears it when the hold ends)
  send(st, o, P, t) {
    if (P.type === "GRA" && t && /Head|Mouth/.test(usingPart(st))) st.cur.mouthHold = TAB_ID(t);
  },
  sync(st) {
    const t = st.cur.mouthHold && tabOf(st.cur.mouthHold),
      held = t && Object.entries(t.boundBy || {}).some(([l, b]) => b && t.bound[l] && b.by === TAB_ID(st));
    const set = (x, on) => {
      const e = fxNamed(x, "Mouth Grapple");
      if (on && !e)
        addEffect(x, {
          name: "Mouth Grapple",
          src: "Sharp Fangs",
          unique: 1,
          dis: ["EVA"],
          note: "Evasion disabled while " + tabName(st) + " holds on with their Mouth"
        });
      if (!on && e) removeEffect(x, e.id);
    };
    if (t && held) {
      set(st, true);
      set(t, true);
    } else if (st.cur.mouthHold != null) {
      if (t) set(t, false);
      set(st, false);
      delete st.cur.mouthHold;
    }
  },
  physStatus(st, o, L, key) {
    if ((key === "ATT" || key === "GRA") && /Head|Mouth/.test(usingPart(st)))
      return L.concat([{ n: "Bleed", src: "Sharp Fangs" }]);
  },
  boostRules: { fangHold: 1 },
  rules: { fangs: 1 },
  apOnly: { label: "Mouth", re: /^Head$/, lost: (st, P, h) => (P.length && h("Head") <= 0 ? "Head at 0 HP" : "") }
});
REG("Slick Walls", {
  order: 30,
  chain(st, o, L, p) {
    if ((p.type === "VIO" || p.type === "LEW") && p.zone === "P") return noStrChain(L);
  }
});
REG("Slurp", {
  order: 30,
  chain(st, o, L, p) {
    if ((p.type === "VIO" || p.type === "LEW") && p.zone === "O") return noStrChain(L);
  }
});
const peekSeen = t => {
  if (fxNamed(t, "Seen it before")) return "";
  addEffect(t, {
    name: "Seen it before",
    src: "Sneak Peek Distraction",
    mods: { LEW: 10 },
    flags: { battleOnly: 1 },
    note: "+10 Lewd; ignores further Sneak Peek distractions this battle"
  });
  return tabName(t) + " +10 Lewd, ignores further distractions";
};
REG("Sneak Peek Distraction", {
  // either way the opponent gets +10 Lewd and ignores later distractions for the battle; not with the Breasts Exposed
  order: 20,
  missed(A, o, p, k, T) {
    if (p.sr === "Sneak Peek Distraction") return " · " + peekSeen(T);
  },
  special: {
    roll: "LEW",
    cost: { AP: 1 },
    aoe: "nearOpp",
    def: ["RES"],
    zone: "NE",
    replace: 1,
    ok: () => (isExposed(ST, "Chest") ? "Breasts are Exposed" : ""),
    land: p => {
      if (fxNamed(ST, "Seen it before")) return "ignores the distraction (seen it before)";
      const A = tabOf(p.fromId);
      if (A) A.cur.unavoidNext = 1;
      return "Distracted: " + p.from + "'s next Offensive Roll is Unavoidable · " + peekSeen(ST);
    }
  }
});
REG("Spindly Tentacle", {
  ability: {
    ok: () => "",
    ui: () =>
      pickTab(
        TABS.filter(
          t =>
            !isAlly(t, ST) &&
            rangeBetween(ST, t) === "Far" &&
            ((boosted(ST, "Spindly Tentacle") && t.id.type !== "Enemy") ||
              Object.values(t.boundBy || {}).some(b => b && b.by === TAB_ID(ST)))
        ),
        "Far opponent"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      const free = boosted(ST, "Spindly Tentacle") && t.id.type !== "Enemy";
      if (!free && auto("abilityCost")) {
        if (ST.cur.ap < 1) {
          note("Needs 1 AP.");
          return false;
        }
        ST.cur.ap--;
      }
      placeIn(t, (groupOf(ST) || {}).id);
      return tabName(t) + " pulled Near" + (free ? " (0 actions)" : " (1 AP)");
    }
  }
});
// The Look / Unnerving Stare: a Near character who can see them (Headless and Blind Savant are immune); no damaging actions this turn
const gazeOk = t => !hasName(t, "Headless") && !hasName(t, "Blind Savant");
const gazeNoDmg = (n, txt) => {
  if (!fxNamed(ST, n)) addEffect(ST, { name: n, src: n, turns: 1, note: txt });
};
REG("The Look", {
  ability: {
    once: "turn",
    ui: () =>
      pickTab(nearOf(ST).filter(gazeOk), "Near character who can see them") +
      " " +
      sel(
        "",
        ["NE", "O", "B", "N", "A", "P", "CT", "CK"].map(z => [z, ZONENAME[z]]),
        "NE",
        'class="abil-in" data-in="z" style="width:auto"'
      ),
    use: i => {
      const t = tabOf(i.t),
        z = i.z || "NE";
      if (!t) return false;
      if (!gazeOk(t)) {
        note(tabName(t) + " is immune (Headless or Blind Savant).");
        return false;
      }
      if (z !== "NE" && zoneCovered(t, z)) {
        note(ZONENAME[z] + " isn't Exposed.");
        return false;
      }
      t.prompts.push({
        id: uid(),
        title: "The Look",
        text: "Make a " + ZONENAME[z] + " Sensitivity Roll with a 10-sided dice (" + tabName(ST) + "'s gaze).",
        btns: [{ label: "OK", fn: "none" }]
      });
      gazeNoDmg("The Look", "No actions that inflict Direct or True Damage this turn");
      return tabName(t) + ": " + ZONENAME[z] + " Sensitivity Roll (d10) prompted";
    }
  }
});
REG("Unnerving Stare", {
  // −2 to all Offensive and Reactionary Rolls for 1 turn, doubled for every consecutive turn on the same character
  ability: {
    once: "turn",
    ui: () => pickTab(nearOf(ST).filter(gazeOk), "Near character who can see them"),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      const s = ST.cur.stare,
        pen = s && s.t === i.t && s.turn === ST.cur.turn - 1 ? s.pen * 2 : 2;
      ST.cur.stare = { t: i.t, turn: ST.cur.turn, pen };
      addEffect(t, {
        name: "Unnerved",
        src: tabName(ST),
        unique: 1,
        turns: 1,
        mods: { OFF: -pen, REACT: -pen },
        note: "Unnerving Stare: −" + pen + " to All Offensive and Reactionary Rolls"
      });
      gazeNoDmg("Unnerving Stare", "No actions that inflict Damage this turn");
      return tabName(t) + " unnerved: −" + pen + " Offensive and Reactionary Rolls for 1 turn";
    }
  }
});
REG("Spiral Pupils", {
  order: 30,
  // anything that makes the opponent defend with Evasion, a Shield or a Barrier ends it
  send(st, o, P) {
    const e = fxNamed(st, "Spiral Pupils");
    if (!e) return;
    const sr = P.sr && SR[P.sr];
    const def = sr ? sr.def || [] : P.type === "CUR" ? ["RES"] : ["EVA"];
    if (def.some(k => ["EVA", "SHD", "BAR"].includes(k))) {
      removeEffect(st, e.id);
      P.label += " (Spiral Pupils ends)";
    }
  },
  ability: {
    toggle: () => !!fxNamed(ST, "Spiral Pupils"),
    use: () => {
      const o = fxNamed(ST, "Spiral Pupils");
      if (o) {
        removeEffect(ST, o.id);
        return "Spiral Pupils off";
      }
      addEffect(ST, {
        name: "Spiral Pupils",
        src: "Spiral Pupils",
        flags: { spiral: 1 },
        note: "No actions that inflict Direct or True Damage this turn. Works while both characters can see each other (not Blindfolded or hidden; Headless and Blind Savant are immune). Improves Hypnotic Suggestion (+1 AP to resist), Honeyed Words (stay Near 3 turns), Hypnagogic Tone (−10, applied), Help Me (two Spells), Hibernate (+1 stage below 50, applied), Command (Resistance halved), Task, Triggered. Ends if the target defends with Evasion, Shield or Barrier."
      });
      return "Spiral Pupils on";
    }
  }
});
REG("Squeeze", {
  order: 30,
  // the Cock held back by her Pussy doesn't get an Ejaculation check
  always: {
    sensPost(st) {
      const pr = st.prompts.find(p => /^Ejaculation check/.test(p.title));
      if (!pr) return;
      const sq = fxNamed(st, "Squeezed");
      if (sq) {
        st.prompts = st.prompts.filter(p => p !== pr);
        log("Squeezed", sq.src + " holds the Ejaculation back");
      }
    }
  },
  ability: {
    ok: () =>
      (ST.pen.Pussy | 0) > 0 && (ST.penBy || {}).Pussy && tabOf(ST.penBy.Pussy.by) ? "" : "Nothing is inside her Pussy",
    use: () => {
      const t = tabOf(ST.penBy.Pussy.by);
      addEffect(t, {
        name: "Squeezed",
        src: tabName(ST),
        unique: 1,
        turns: 1,
        note: "Ejaculation is held back by " + tabName(ST) + "'s Pussy"
      });
      return tabName(t) + "'s Ejaculation is delayed";
    }
  }
});
REG("Stalker Tentacle", {
  boostRules: { stalkerUnavoid: 1 },
  special: { roll: "GRA", once: "battle", defDice: { EVA: 10 }, label: "Stalker Tentacle (Grapple)" }
});
REG("Stallion", {
  order: 30,
  send(st, o, P, t, info) {
    mainCockOppSen(st, P, t, info);
  }
});
REG("Starry", {
  order: 30,
  sync(st) {
    if (st.cur.inBattle && defeatedNow(st)) swapChar(st, "Starry", "Jaded", "Defeated");
  }
});
REG("Sticks & Stones", {
  order: 20,
  // resisted: the target picks +5 Attack, Lewd or Curse for the rest of the battle
  missed(A, o, p, k, T) {
    if (p.sr !== "Sticks & Stones") return;
    T.prompts.push({
      id: uid(),
      title: "Sticks & Stones",
      text: "You shrugged off " + tabName(A) + "'s insults. Take +5 to which roll for the rest of the battle?",
      btns: ["ATT", "LEW", "CUR"].map(r => ({ label: "+5 " + RNAME[r], fn: "sticksBonus", arg: r }))
    });
    return " · Sticks & Stones: emboldened (+5, their choice)";
  },
  prompts: {
    sticksBonus(r) {
      addEffect(ST, {
        name: "Emboldened (" + RNAME[r] + ")",
        src: "Sticks & Stones",
        mods: { [r]: 5 },
        flags: { battleOnly: 1 },
        note: "+5 " + RNAME[r] + " for the rest of the battle"
      });
      log("Sticks & Stones", "+5 " + RNAME[r] + " for the battle");
    }
  },
  special: {
    rolls: ["ATT", "LEW", "CUR"],
    noAP: 1,
    once: "target",
    ok: voiceBlock,
    def: ["RES"],
    noDmg: 1,
    replace: 1,
    land: p => {
      const b = C.hpOf("Main Body"),
        d = (hasName(ST, "Codependency") ? 10 : 5) * (p.amp ? 2 : 1);
      ST.hp["Main Body"] = Math.max(0, b - d);
      return d + " True Damage to the Main Body (ignores Damage Negation)";
    }
  }
});
// Supercharged: a Physical Attack or a position change while the Nipples (Clit) are covered
function superchargedRoll(st, z) {
  const n = z === "N" ? "Supercharged: Nipples" : "Supercharged: Clit";
  if (!hasName(st, n) || !zoneCovered(st, z)) return "";
  const t = sensAs(st, z, 0, n);
  if (st === ST) log(n, "Covered while moving: " + t);
  return t;
}
REG("Stout Strength", {
  rules: { keepBaseBPD: 1 }
});
REG("Stubborn Teats", {
  order: 20,
  // forced Lactation: Struggle 50+ (+10 per earlier success) resists it; failing doubles it
  lactResist(st) {
    const need = 50 + 10 * (st.cur.teats | 0);
    if (rollCheck(st, "STR", need, "Stubborn Teats")) {
      st.cur.teats = (st.cur.teats | 0) + 1;
      return true;
    }
    st.cur.lactX = 2;
    return false;
  }
});
// Super Giant: can't grow further; moving costs 2 AP less (read like Jetpack's "+2 AP"); no Distant penalty against them
REG("Super Giant", {
  order: 5,
  immune: ["Embiggen"],
  rules: { seenFar: 1 },
  moveCost(st, o, c) {
    return Math.max(0, c - 2);
  }
});
REG("Super Mini", {
  order: 5,
  immune: ["Miniaturize"],
  block(st) {
    if (st.roll.type === "GRA") return ["Super Mini", "Grapple Rolls are disabled"];
  },
  moveCost(st, o, c) {
    return c * 2;
  },
  // tiny and hard to see: −10 Offensive for whoever targets them from Far, −50 from Distant
  targetPen(st, o, v) {
    const rg = rangeBetween(ST, st);
    return rg === "Far" ? v - 10 : rg === "Distant" ? v - 50 : v;
  }
});
REG("Super Soaker", {
  order: 5,
  orders: { orgasm: 5.01 },
  orgasm(st, o, total) {
    if (total < 56) return;
    const r = rnd(100);
    st.cur.mm = Math.max(0, st.cur.mm - r);
    st.cur.pp = Math.max(0, st.cur.pp - r);
    addEffect(st, {
      name: "Super Soaker",
      src: "Super Soaker",
      mods: { RES: r },
      turns: 1,
      note: "+" + r + " Resistance after squirting"
    });
    return "Super Soaker: d100 = " + r + " (−" + r + " Mana, −" + r + " PP, +" + r + " Resistance for 1 turn)";
  }
});
REG("Supercharged: Clit", {
  order: 30,
  afterRoll(st, o) {
    if (physAttack() && hasName(st, "Battle Dancer") && /Leg/.test(st.roll.part || "")) superchargedRoll(st, "CT");
  },
  moved(st, o, voluntary) {
    if (voluntary) superchargedRoll(st, "CT");
  }
});
REG("Supercharged: Nipples", {
  order: 30,
  afterRoll(st, o) {
    if (physAttack()) superchargedRoll(st, "N");
  },
  moved(st, o, voluntary) {
    if (voluntary) superchargedRoll(st, "N");
  }
});
REG("Sweet Suffocation", {
  order: 30,
  // smothered: no Evasion (both), a Non-Erotic Sensitivity Roll every turn, −10 Offensive / Resistance per turn after the first, Defeated after 3 turns
  special: {
    roll: "GRA",
    part: "Head",
    land: p => {
      const A = tabOf(p.fromId);
      if (["Undead", "Avatar", "Metallic Frame"].some(n => hasName(ST, n))) return "no effect on " + tabName(ST);
      addEffect(ST, {
        name: "Sweet Suffocation",
        src: p.from,
        dis: ["EVA"],
        mods: {},
        flags: { smother: A ? TAB_ID(A) : "", battleOnly: 1 },
        note: "Head buried: Non-Erotic Sensitivity Roll each turn; −10 Offensive / Resistance per turn after the first; Defeated after 3 turns without Escaping"
      });
      if (A) addEffect(A, { name: "Smothering", src: tabName(ST), dis: ["EVA"], flags: { battleOnly: 1 } });
      return "Smothered (both lose Evasion)";
    }
  },
  always: {
    turnStart(st, notes) {
      const e = fxNamed(st, "Sweet Suffocation");
      if (!e) return;
      // freed (the Head no longer Bound): Evasion back, the penalty fades 10 a turn
      if (!e.freed && !(st.bound && st.bound.Head)) {
        e.freed = 1;
        e.dis = [];
        const A = tabOf(e.flags.smother),
          s2 = A && fxNamed(A, "Smothering");
        if (s2) removeEffect(A, s2.id);
        e.note = "Freed: the penalty fades by 10 a turn";
      }
      if (e.freed) {
        const x = Math.min(0, ((e.mods && e.mods.OFF) | 0) + 10);
        if (x >= 0) {
          removeEffect(st, e.id);
          notes.push("Sweet Suffocation: penalty gone");
        } else {
          e.mods = { OFF: x, RES: x };
          notes.push("Sweet Suffocation fading: " + x + " Offensive / Resistance");
        }
        return;
      }
      e.n = (e.n | 0) + 1;
      if (e.n > 3) {
        st.hp["Main Body"] = 0;
        removeEffect(st, e.id);
        const A = tabOf(e.flags.smother),
          s2 = A && fxNamed(A, "Smothering");
        if (s2) removeEffect(A, s2.id);
        notes.push("Sweet Suffocation: passed out after 3 turns (Defeated)");
        return;
      }
      if (e.n >= 2) {
        const x = -10 * (e.n - 1);
        e.mods = { OFF: x, RES: x };
        notes.push("Sweet Suffocation: " + x + " Offensive / Resistance");
      }
      st.prompts.push({
        id: uid(),
        title: "Sweet Suffocation",
        text: "Smothered: make a Non-Erotic Sensitivity Roll.",
        btns: [
          { label: "Roll Non-Erotic Sensitivity", fn: "sensNE", cls: "primary" },
          { label: "Done by hand", fn: "none" }
        ]
      });
    }
  }
});

REG("Swift Form", {
  rules: { swiftForm: 1 }
});
REG("Tangled", {
  // a bound Hair only disables that tendril: Evasion stays
  rules: { tangledHair: 1 }
});
REG("Tentacle Abomination", {
  // Singular: its one Tentacle at 0 HP Defeats them; Hydra: every Tentacle at 0 HP (Internal Organ: the usual rule)
  defeatAt(st, o, sC) {
    const t = o.tier | 0;
    if (t > 1) return;
    const T = sC.parts.filter(p => /Tentacle/.test(p.n));
    if (!T.length) return;
    return (t === 0 ? T.some(p => sC.hpOf(p.n) <= 0) : T.every(p => sC.hpOf(p.n) <= 0)) ? "yes" : "no";
  },
  boostKey: "Singular Type",
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here)
  boosts: {
    label: "Singular Type (Tentacle Abomination)",
    on: st =>
      st.chars.some(
        o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === "Tentacle Abomination" && (o.tier | 0) === 0
      ),
    traits: {
      "Modification Tentacle": "All effects are doubled.",
      "Scrubber Tentacle": "All Pleasure gained from Lewd Rolls is doubled.",
      "Milker Tentacle": "Lewd Rolls force the Heroine to Lactate; she rolls a d25 for the Mana lost.",
      "Bloom Tentacle": "All Nipple or Clit Sensitivity Roll penalty results are doubled.",
      "Roper Tentacle": "Can target all limbs with one Grapple Attack.",
      "Stalker Tentacle": "The first Grapple Attack in Battle is unavoidable.",
      "Spindly Tentacle": "Can forcibly pull Far Heroines to Near for 0 actions.",
      "Knotty Tentacle": "Violate Attacks can't be interrupted once Stage 3 of Ass or Pussy Penetration is reached.",
      "Bumpy Tentacle": "+20 to the Sensitivity Roll on every Violate Attack.",
      "Girthy Tentacle": "All Violate Attacks used to interrupt the Heroine's attacks are doubled.",
      "Slippery Tentacle": {
        t: "Raised to +20 Violate / −20 Grapple (applied).",
        m: { "VIO@TENT": 10, "GRA@TENT": -10 }
      }
    }
  }
});
REG("Tentacle Polymorphism", {
  ability: {
    cost: { AP: 1 },
    ui: () =>
      sel(
        "",
        E.filter(e => e.b === "Body" && e.g === "Tentacle" && e.s === "Main").map(e => [e.key, e.n]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      if (!i.k) return false;
      ST.chars = ST.chars.filter(c => !(BYKEY[c.key] && BYKEY[c.key].g === "Tentacle" && BYKEY[c.key].s === "Main"));
      ST.chars.push({ id: uid(), key: i.k, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
      return "Tentacle becomes " + BYKEY[i.k].n + " (pick its Secondary set on the sheet)";
    }
  }
});
const veilOn = st => !!(st && st.cur && st.cur.veil && hasName(st, "Through The Veil"));
REG("Thicker Than Oatmeal", {
  rules: { thickCheeks: 1, ejacHole: { hole: "Ass", stage: 2, pct: 20, why: "Thicker Than Oatmeal" } }
});
REG("Through The Veil", {
  order: 30,
  // while Active: immune to Hallucikinesis, Offensive Rolls ignore Mana Barrier, the Head and Main Body lose 5 HP each turn
  immuneTest(st, o, n, b, e) {
    return !!(veilOn(st) && e && e.g === "Hallucikinesis");
  },
  send(st, o, P, t, info) {
    if (veilOn(st) && OFFR.includes(rollInfoType(info))) P.noBar = 1;
  },
  turnStart(st, o, notes) {
    if (!veilOn(st)) return;
    const sC = computeFor(st);
    ["Head", "Main Body"].forEach(p => {
      if (sC.parts.some(x => x.n === p)) st.hp[p] = Math.max(0, sC.hpOf(p) - 5);
    });
    notes.push("Through The Veil: −5 HP to the Head and Main Body");
  },
  sync(st, o) {
    setCond(o, "Active", veilOn(st));
  },
  always: {
    battleEnd(st) {
      st.cur.veil = false;
      const o = recOf(st, "Through The Veil");
      if (o) setCond(o, "Active", false);
    }
  },
  ability: {
    once: "turn",
    skipOnce: i => !!(i && i.k),
    toggle: () => veilOn(ST),
    ui: () => {
      const L = TABS.flatMap(t =>
        fxList(t)
          .filter(e => e.sus)
          .map(e => [TAB_ID(t) + "|" + e.id, tabName(t) + ": " + e.name])
      );
      return veilOn(ST) && L.length
        ? sel(
            "",
            [["", "Switch off"]].concat(L.map(([v, l]) => [v, "Destroy " + l])),
            "",
            'class="abil-in" data-in="k" style="width:auto"'
          )
        : "";
    },
    use: i => {
      if (veilOn(ST) && i.k) {
        const [tid, id] = i.k.split("|"),
          t = tabOf(tid),
          e = t && fxList(t).find(x => x.id === id);
        if (!e) return false;
        if (auto("abilityCost")) {
          if (ST.cur.ap < 1) {
            note("Needs 1 AP.");
            return false;
          }
          ST.cur.ap--;
        }
        fxEnd(t, e, "destroyed (Through The Veil)");
        delete (ST.cur.abilUsed || {})["Through The Veil"];
        return e.name + " on " + tabName(t) + " destroyed (−1 AP)";
      }
      ST.cur.veil = !veilOn(ST);
      const o = recOf(ST, "Through The Veil");
      if (o) setCond(o, "Active", ST.cur.veil);
      return ST.cur.veil ? "Active: −5 Resistance, −5 HP to the Head and Main Body each turn" : "Switched off";
    }
  }
});
REG("True Shapeshifter", {
  ability: {
    ok: () => (hasName(ST, "Preserved Form") && bOn(ST, "Figuration") ? "Preserved Form: your body can't change" : ""),
    ui: () =>
      sel("", shapeOptions(ST), "", 'class="abil-in" data-in="k" style="width:auto"') +
      sel(
        "",
        [
          ["slow", "Slow (1 AP)"],
          ["fast", "Fast (0 AP, 10 HP)"]
        ],
        "slow",
        'class="abil-in" data-in="n" style="width:auto"'
      ),
    use: i => {
      if (i.n !== "fast" && auto("abilityCost")) {
        if (ST.cur.ap < 1) {
          note("Needs 1 AP.");
          return false;
        }
        ST.cur.ap--;
      }
      const t = shapeApply(ST, i.k);
      if (!t) return false;
      if (i.n === "fast" && !hasName(ST, "Extreme Stretchiness") && !hasName(ST, "Amorphous Blob"))
        ST.hp["Main Body"] = Math.max(0, C.hpOf("Main Body") - 10);
      return "Shapeshift (" + (i.n === "fast" ? "fast, −10 HP" : "slow") + "): " + t;
    }
  }
});
REG("Twitchy", {
  apOnly: { label: "Tentacle", re: /^Tentacle$/, lost: apPartLost }
});
// Twitchy Antennae: 1 AP (this turn's, or next turn's) to perfectly evade a Spell while Evasion works
REG("Twitchy Antennae", {
  reaction: {
    dodge: 1,
    has: () => hasName(ST, "Twitchy Antennae") && !C.dice.disabled.has("EVA"),
    when: p => p.type === "SPELL",
    label: "Twitchy Antennae (1 AP)",
    run: () => ({ negate: 1, txt: "sensed and evaded (" + spendDTF() + ")" })
  }
});
REG("Unbirth Reincarnation", {
  special: {
    roll: "VIO",
    ok: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      return t && !computeFor(t).dice.disabled.has("EVA") ? "Their Evasion must be Disabled" : "";
    },
    label: "Unbirth (Pussy)",
    replace: 1,
    land: p => devour(p, "Unbirth")
  }
});
// Undead: immunities (Malignus only without Holy, which instead makes them immune to the healing Spells); the defeat rule
// and the Trait interactions live in holds.js / more.js and those Traits' records
const UNDEAD_HOLY = ["Heal", "Slow Heal", "Revive", "Harm", "Soothing Aura", "Cleanse", "Purify", "Exonerate"];
REG("Undead", {
  order: 30,
  // Defeated only when every body part but the Main Body is at 0 HP; the Main Body at 0 HP only disables their Traits
  defeatAt(st, o, sC) {
    const L = sC.parts.filter(p => p.n !== "Main Body");
    if (!L.length) return;
    return L.every(p => sC.hpOf(p.n) <= 0) ? "yes" : "no";
  },
  rules: { downTraitsOff: 1 },
  // Defeated: every body part but the Main Body is left with 1 HP after the battle
  battleEnd(st) {
    if (!defeatedNow(st)) return;
    const sC = computeFor(st);
    sC.parts.forEach(p => {
      if (p.n !== "Main Body" && sC.hpOf(p.n) <= 0) st.hp[p.n] = 1;
    });
  },
  immune: ["Bleed", "Concussed", "Broken", "Mana Void", "Toxicology", "Hibernate"],
  immuneTest(st, o, n, b, e) {
    const holy = hasName(st, "Holy");
    return (
      (b === "Malignus" && !holy) ||
      (holy && UNDEAD_HOLY.includes(b)) ||
      !!(e && e.g === "Hemokinesis" && e.b === "Magic")
    );
  },
  elemTaken(st, o, el) {
    if (el === "Malignus" && !hasName(st, "Holy")) return { x: 0, txt: "Undead: Malignus immune" };
  }
});
REG("Vacuum Sealed", {
  ability: {
    cost: { AP: 1 },
    toggle: () => !!fxNamed(ST, "Vacuum Sealed"),
    use: () => {
      const o = fxNamed(ST, "Vacuum Sealed");
      if (o) {
        removeEffect(ST, o.id);
        return "Vacuum Sealed off";
      }
      addEffect(ST, {
        name: "Vacuum Sealed",
        src: "Vacuum Sealed",
        flags: { vacuum: 1 },
        note: "Anything in their Mouth has its Violate and Struggle Rolls halved; their own Oral Violate can't advance Penetration"
      });
      return "Vacuum Sealed on";
    }
  }
});
REG("Ventriloquist", {
  order: 5,
  // the thrown voice makes their next Offensive Roll Unavoidable
  always: {
    offensiveRoll(st) {
      const vo = fxNamed(st, "Ventriloquist");
      if (vo) {
        st.cur.unavoidNext = 1;
        removeEffect(st, vo.id);
        return " · Ventriloquist: Unavoidable";
      }
    }
  },
  ability: {
    once: "turn",
    ok: voiceBlock,
    use: () => {
      const used = ST.cur.ventUsed || (ST.cur.ventUsed = []);
      const O = nearOf(ST).filter(t => !isAlly(t, ST) && !used.includes(TAB_ID(t)));
      if (!O.length) {
        note("Every Near opponent has already been distracted this battle.");
        return false;
      }
      O.forEach(t => used.push(TAB_ID(t)));
      [ST].concat(nearOf(ST).filter(t => isAlly(t, ST))).forEach(t =>
        addEffect(t, {
          name: "Ventriloquist",
          src: tabName(ST),
          unique: 1,
          turns: 1,
          flags: { unavoidOne: 1 },
          note: "Next Offensive Roll is Unavoidable"
        })
      );
      return "Distracted " + O.map(tabName).join(", ") + ": you and Near allies get one Unavoidable Offensive Roll";
    }
  }
});
REG("Vice Grip", {
  order: 30,
  aura: {
    sensPost(host, o, st) {
      ejacTighten(host, st, 40, "Vice Grip");
    }
  }
});
REG("Vore-ior", {
  special: {
    roll: "VIO",
    ok: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      if (!t) return "Choose the opponent";
      let n = 0;
      if (heightTier(t) < heightTier(ST)) n++;
      if (heightTier(t) < 4 && heightTier(ST) >= 4) n++;
      if (hasName(ST, "Super Giant") || fxFlag(ST, "bigMax")) n++;
      if (hasName(t, "Super Mini") || fxFlag(t, "miniMax")) n++;
      if (computeFor(t).dice.disabled.has("EVA")) n++;
      return n >= 2 ? "" : "Needs two of the listed conditions";
    },
    label: "Swallow (Vore)",
    replace: 1,
    land: p => devour(p, "Vore")
  }
});
REG("Weapon Of Ass Destruction", {
  special: {
    roll: "ATT",
    part: "Main Body",
    noPartPen: 1,
    ok: () => (C.dice.disabled.has("EVA") ? "Can't be used while Evasion is disabled" : ""),
    dmg: () => {
      const o = recOf(ST, "Weapon Of Ass Destruction");
      const x = [10, 20, 30][o ? o.tier | 0 : 0];
      return fl(((C.stats.BPD | 0) + (C.stats.EPD | 0)) * C.pdFactor) + x;
    },
    note: "Ass attack: BPD + EPD plus +10 / 20 / 30 by size",
    label: "Weapon Of Ass Destruction (Attack)"
  }
});
REG("White Fountain", {
  order: 30,
  // permanently Lactating
  sync(st) {
    lactCause(st, "White Fountain");
  }
});
REG("White Projectile", {
  special: {
    roll: "ATT",
    anyRange: 1,
    noDmg: 1,
    replace: 1,
    cost: { AP: 1 },
    ok: () =>
      ST.cur.pp < 100
        ? "Needs 100 PP"
        : Object.values(ST.pen || {}).some(v => v > 0) ||
            TABS.some(t => t !== ST && Object.values(t.penBy || {}).some(b => b && b.by === TAB_ID(ST)))
          ? "Not during Penetration"
          : "",
    ui: () => `<div><label>PP to spend</label>${num("roll.wpPP", ST.roll.wpPP || 100, "s")}</div>`,
    info: () => ({ wpPP: Math.max(0, Math.min(+ST.roll.wpPP || 100, ST.cur.pp)) }),
    after: () => {
      const n = Math.max(0, Math.min(+ST.roll.wpPP || 100, ST.cur.pp));
      ST.cur.pp -= n;
    },
    land: p => {
      const n = p.wpPP | 0,
        out = [];
      const part = p.cloth
        ? p.cloth.part
        : { "Main Body": "Chest", Head: "Head" }[p.part] ||
          (/Arm/.test(p.part) ? "Lower Arm" : /Leg/.test(p.part) ? "Upper Leg" : "Chest");
      const c = outerPieceAt(ST, part);
      if (c && n) {
        hitCloth(c, part, n * 2);
        out.push(ST.ui.lastHit || c.name + " −" + n * 2 + " CD");
      } else if (n) {
        const b = ST.cur.mm;
        ST.cur.mm = Math.max(0, b - n);
        out.push(part + " Exposed: Mana −" + (b - ST.cur.mm));
      }
      if (/Wing/.test(p.part || "")) {
        addEffect(ST, {
          name: "White Projectile (Wings)",
          src: p.from,
          turns: 3,
          note: "Wings glued: no extra Wing Evasion Roll, anyone can become Near (Cleanse / Purify remove it)"
        });
        out.push("Wings glued for 3 turns");
      }
      return "White Projectile (" + n + " PP): " + (out.join(" · ") || "no effect");
    }
  }
});
// Wondrous Wings: while Airborne and the Wings aren't broken (its toggle or 0 HP): a second Evasion Roll after a failed one,
// once per opponent each turn, and immunity to ground effects
const wingsUp = st => {
  const o = recOf(st, "Wondrous Wings");
  return !!o && !grounded(st) && !(o.c || {})["Wings broken (−20 EVA)"] && !(st.hp && st.hp.Wings <= 0);
};
const wingEva = p => {
  const m = (ST.cur.wingEva = ST.cur.wingEva || {});
  m[p.fromId] = ST.cur.turn;
};
REG("Wondrous Wings", {
  order: 30,
  // Restraints don't disable Evasion or movement while the Wings work
  rules: { restraintFree: st => wingsUp(st), freeMove: 1 },
  // still up while the Wings work (another way out of a fall)
  staysAirborne(st, o, src) {
    return src !== "Wondrous Wings" && wingsUp(st);
  },
  // a single damaging hit breaks the Wings (−20 Evasion for the battle); Bound (Grapple / Restraint) disables them; either while Airborne: a fall
  damaged(st, o, r, p, part) {
    if (part !== "Wings" || !(r.d > 0)) return r;
    (o.c = o.c || {})["Wings broken (−20 EVA)"] = true;
    r.txt = (r.txt || "") + "Wings broken (−20 Evasion for the battle) · ";
    if (!grounded(st)) {
      const f = fallDown(st, "Wondrous Wings");
      if (f) r.txt += f + " · ";
    }
    return r;
  },
  sync(st, o) {
    if (st.bound.Wings && !grounded(st) && !st.cur.wingFell) {
      st.cur.wingFell = 1;
      const f = fallDown(st, "Wondrous Wings");
      if (f) st.log.unshift({ title: "Wondrous Wings", body: "Wings Bound: " + f, turn: st.cur.turn, t: Date.now() });
    }
    if (!st.bound.Wings) delete st.cur.wingFell;
  },
  boostRules: { secondEvasion: 1 },
  immuneTest(st, o, n, b) {
    return (
      wingsUp(st) &&
      ["Knock Down", "Shinobi No Jutsu", "Rune Trap", "Sticky Goop", "Devious Trap", "Earthquake"].includes(b)
    );
  },
  trapImmune(st) {
    return wingsUp(st);
  },
  reaction: {
    dodge: 1,
    has: () => wingsUp(ST),
    when: p =>
      (p.tried || []).some(x => /^Evasion/.test(x)) &&
      !(p.tried || []).some(x => /^Wondrous Wings/.test(x)) &&
      (ST.cur.wingEva || {})[p.fromId] !== ST.cur.turn,
    roll: "EVA",
    label: "Second Evasion (Wondrous Wings)",
    win: p => {
      wingEva(p);
      return "evaded on the second try";
    },
    loseFx: wingEva
  }
});
