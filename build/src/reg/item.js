// ======================= REGISTRY: ITEMS (Item registry plan, phases 1–6, and follow-ups) =======================
// One record per Item, like the other books. Item records run once per equipped copy (o = that copy); Pacification
// Equipment placed on someone runs its `applied` slots on the wearer. Slots only Items have:
//   item: {weapon, shield, mode, found}  what the shared code asks about an Item (instead of its name)
//   proficiency: [proficient, skill issue]  its row in Item Proficiency (advanced.js IP_CATS is filled from these)
//   use: {cost, consume, run(st, o, i)}  an Active Item's Use button;  equip / unequip / dropped (st, o): state changes
//   itemUI (st, o, i): extra controls on its card and in the Items widget;  applied: {slot(wearer, r, placer, …)}
REG("Medical Mending", {
  proficiency: [
    "Medical Supplies they apply also restore 5% of the recipient's Max Total HP to that body part (Main Body for Pills).",
    "Medical Supplies they apply inflict True Damage equal to 5% of the recipient's Max Total HP instead."
  ]
});
// Roller Skates: not with Footwear or Jet Boots; hit by an Attack after an Evasion Roll in the bottom 20%: Knock Down
REG("Roller Skates", {
  order: 30,
  equipBlock(st) {
    return itemsNamed(st, "Footwear").length || itemsNamed(st, "Jet Boots").length
      ? "Roller Skates can't be worn with Footwear or Jet Boots"
      : "";
  },
  struck(T, o, A, p, dealt) {
    if (p.type !== "ATT" || !p.evaBot || immuneTo(T, "Knock Down") || T.status.some(s => s.name === "Knock Down"))
      return;
    T.status.push({ name: "Knock Down", turns: (STATUS["Knock Down"] || {}).turns ?? null });
    statusHook(T, "Knock Down");
    return "Roller Skates: a bottom-20% Evasion and hit: Knock Down";
  }
});
// a Shield takes a hit (a won Shield Roll, or Block redirecting to it): its Damage Negation dice (Weight × 12; Fulgur bypasses it) come off,
// the rest wears its OD down (Attacks and Spells only), its limb takes a quarter, and past its OD it breaks but still protects
// its Damage Negation die (Weight × 12; Item Proficiency doubles or halves it)
function shieldDie(o) {
  const ip = itemProps(BYKEY[o.key], o),
    pf = ipState(ST);
  let dnD = ip.dn | 0;
  if (pf.pro.has("Shield Bearer")) dnD *= 2;
  if (pf.bad.has("Shield Bearer")) dnD = fl(dnD / 2);
  return dnD;
}
function shieldTake(o, p) {
  const ip = itemProps(BYKEY[o.key], o);
  const dnD = shieldDie(o);
  // Shield Mastery: an attacker's roll in the bottom 20% does no damage to the Shield
  if (hasName(ST, "Shield Mastery") && (p.bot || pctOf(p) <= 0.2))
    return "blocked with " + itemName(o) + " (Shield Mastery: their bottom-20% roll does no damage)";
  const fulgur = (p.imbue || []).some(n => /^Fulgur/.test(n));
  const dn = dnD && !fulgur && dnOn() ? dnRoll("shield", dnD) : 0,
    d = Math.max(0, (p.dmg | 0) - dn),
    out = [];
  dnNote(itemName(o), Math.min(dn, p.dmg | 0));
  if (dn) out.push("Damage Negation d" + dnD + " = " + dn + dnTag("shield"));
  if (fulgur && dnD) out.push("Fulgur bypasses its Damage Negation");
  if (d > 0 && (p.type === "ATT" || p.type === "SPELL")) {
    const mx = ip.od || 0,
      cur = o.od ?? mx;
    o.od = Math.max(0, cur - d);
    out.push("Shield OD " + cur + " → " + o.od);
    if (mx && o.od <= 0) {
      ST.items.splice(ST.items.indexOf(o), 1);
      out.push("the Shield breaks (it still protects this time)");
    }
  }
  // the limb takes a quarter (Fulgur: the full damage); on an Arm, Lower Arm Armor absorbs it instead (and the Shield stays held)
  const c = computeFor(ST);
  if (!o.slot) heldAssign(ST, o, c);
  const limb =
      slotParts(o.slot).find(x => c.parts.some(q => q.n === x)) || (c.parts.find(x => /Arm/.test(x.n)) || {}).n,
    q = fulgur ? d : fl(d / 4);
  const lap = limb && /Arm/.test(limb) ? (/Left/.test(limb) ? "L" : "R") + " Lower Arm" : "",
    arm =
      lap && !ST.simpleCloth
        ? (ST.clothes || []).find(x => x.eq !== false && x.layer === "Armor" && x.parts[lap] && effCd(x, lap) > 0)
        : null;
  if (arm && q > 0) {
    const was = effCd(arm, lap);
    arm.parts[lap].cd = Math.max(0, was - q);
    out.push(
      arm.name + " (" + lap + ") absorbs " + q + (fulgur ? "" : " (¼)") + ": CD " + was + " → " + arm.parts[lap].cd
    );
  } else if (limb && q > 0) {
    ST.hp[limb] = Math.max(0, c.hpOf(limb) - q);
    out.push(limb + " −" + q + (fulgur ? " (Fulgur: full damage)" : " (¼)"));
    if (c.hpOf(limb) - q <= 0 && ST.items.includes(o)) {
      o.dropped = true;
      o.eq = false;
      itemEvent(ST, o, "dropped");
      out.push("the Shield is dropped");
    }
  }
  return "blocked with " + itemName(o) + (out.length ? ": " + out.join(", ") : "");
}
// the Shield that meets a roll: the one held on the body part it aims at, else the first
const shieldFor = p => {
  const L = ST.items.filter(x => itemActive(x) && itemIs(x, "shield") && heldReady(x));
  return L.find(x => slotParts(x.slot).includes(p && p.part)) || L[0];
};
REG("Shield Bearer", {
  order: 5,
  // equipped, it adds the Shield roll (d100) to the roll types; Block can send a hit to it (blockTake)
  item: {
    shield: 1,
    blockTake: (o, p) => shieldTake(o, p),
    blockDie: (o, p) =>
      (p.imbue || []).some(n => /^Fulgur/.test(n)) || (hasName(ST, "Shield Mastery") && (p.bot || pctOf(p) <= 0.2))
        ? 0
        : shieldDie(o)
  },
  proficiency: ["Shield Damage Negation is doubled.", "Shield Damage Negation is halved (rounded down)."],
  // against any Offensive Roll (not Rune Trap / Devious Trap): a Shield Roll (d100). Won, the Shield takes the hit (shieldTake)
  // once per attack (p.tried)
  reaction: {
    has: () => ST.items.some(o => o.eq && !o.dropped && itemIs(o, "shield") && heldReady(o)),
    when: p =>
      (OFFR.includes(p.type) || p.type === "SPELL") &&
      !["Rune Trap", "Devious Trap"].includes(p.sr) &&
      !(p.pierce && p.pierce.length) &&
      !(p.tried || []).some(x => /^Shield/.test(x)),
    roll: "SHD",
    label: "Shield (d100)",
    win: p => {
      const o = shieldFor(p);
      return o ? shieldTake(o, p) : "";
    }
  }
});
REG("Something of Note", {
  // its owner picks how it is equipped (Held / Wearable / Insertable, sonControls); a worn one shows up as a linked
  // clothing piece (sonSync); Scavenge hands out found things as one
  item: { mode: 1, found: "other" }
});
// Weapon User's Era / Effective Distance (t2: Melee · Antiquated, Modern, Energy, then Ranged ·): Antiquated +2 SP per Attack
// that deals damage, Modern ignores 5 Damage Negation, Energy +5 Attack (data); Ranged reaches any range, −10 against Near,
// and against Distant unless the Character has Sharpshooter, which instead gives +10 against Far and Distant. A copy counts
// when it is the Attack's weapon, or for "Unarmed / all EPD" (every equipped weapon adds its EPD then).
const wpnOn = (st, o, key) =>
  key === "ATT" && !st.roll.type.startsWith("SPELL:") && (!st.roll.weapon || st.roll.weapon === o.id);
const wpnEra = o => ["Antiquated", "Modern", "Energy"][(o.tier2 | 0) % 3],
  wpnRanged = o => (o.tier2 | 0) >= 3;
// a Weapon's chosen Physical Status Effect (Knock Down needs a Two-Handed one); proficient: any; skill issue: none
const wpnTwoHanded = o => /^Two-Handed/.test((tierOf(BYKEY[o.key], o, 1) || [""])[0] || "");
REG("Weapon User", {
  order: 30,
  itemUI: (st, o, i) =>
    `<label class="inline">Status Effect ${sel(`items.${i}.pstat`, [["", "— none —"]].concat(PHYS_ST.filter(n => n !== "Knock Down" || wpnTwoHanded(o)).map(n => [n, n])), o.pstat || "", 'style="width:auto"')}</label>`,
  physStatus(st, o, L, key) {
    if (!o.eq || !wpnOn(st, o, key) || (st.roll.weapon && st.roll.weapon !== o.id)) return;
    const pf = ipState(st);
    if (pf.bad.has("Weapon User")) return;
    if (o.armory && !pf.pro.has("Weapon User")) return;
    const ok = n => n !== "Knock Down" || wpnTwoHanded(o);
    const L2 = (pf.pro.has("Weapon User") ? PHYS_ST : o.pstat ? [o.pstat] : []).filter(ok);
    return L.concat(L2.map(n => ({ n, src: itemName(o) })));
  },
  // equipped, it is a weapon for Attacks (EPD, the Weapon picker, Disposable Weapon); Scavenge's Dubious Weapon is one
  item: { weapon: 1, found: "weapon" },
  rangeOK(st, o, key) {
    return wpnOn(st, o, key) && wpnRanged(o);
  },
  rangeMod(st, o, v, key, T) {
    if (!wpnOn(st, o, key) || !wpnRanged(o)) return;
    const at = r => T.some(t => rangeBetween(st, t) === r),
      ss = regRule(st, "anyRange");
    if (at("Near")) return v - 10;
    if (at("Distant") && !ss) return v - 10;
    if (ss && (at("Far") || at("Distant"))) return v + 10;
  },
  send(st, o, P) {
    if (P.type !== "ATT" || !wpnOn(st, o, "ATT")) return;
    const era = wpnEra(o);
    if (era === "Modern") P.dnPierce = 5;
    if (era === "Antiquated" && !P.antiq) P.antiq = o.id;
  },
  landed(A, o, T, p, dealt) {
    if (p.antiq !== o.id || !(dealt > 0)) return;
    const mx = computeFor(A).stats.SP,
      b = A.cur.sp | 0;
    A.cur.sp = Math.min(mx, b + 2);
    return A.cur.sp > b ? "Antiquated weapon: +2 SP" : "";
  },
  proficiency: [
    "Weapons (including Armory Creation / White Armoury) can inflict any Physical Status Effect. Knock Down is still two-handed only.",
    "Weapons can't inflict any Physical Status Effects."
  ]
});

// ======================= PACIFICATION EQUIPMENT (Item registry plan, phase 2) =======================
// Worn pieces (Wearable / Insertable) act on their wearer through `applied` slots, whether placed on someone (the Pacification
// Equipment panel or the offer after a landed roll) or worn by their owner. Held tools (impact toys, the remotes, the key,
// glue, chains) act through their holder's own slots. Extra slots: worn (rules for the wearer, read by wornRule),
// stack (how many applications the placed row offers), peStr (Roll Strength from the row), peUI / peActions (row controls),
// applied.placed / removed / escapeFail (events of a placed piece; a worn piece's equip / unequip / drop reuse them).
const PE_PART_SEN = {
  Oral: "O",
  Mouth: "O",
  Pussy: "P",
  Ass: "A",
  Cock: "CK",
  Nipples: "N",
  Breasts: "B",
  Chest: "B",
  Clit: "CT"
};
const peZone = r => PE_PART_SEN[r.part || r.slot] || "NE";
// a Sensitivity Roll made twice, the higher one counting (on another sheet: a prompt that says so)
function sensBest(st, zone, extra, label) {
  if (st !== ST) return sensAs(st, zone, extra, label + " (two rolls, keep the higher)");
  ST.roll.best2 = 1;
  const t = sensAs(st, zone, extra, label);
  delete ST.roll.best2;
  return t + " (higher of two)";
}
const rollFx = (st, name, mods, turns) => addEffect(st, { name, src: name, mods, turns });
// a held tool counts as used when its "Using …" toggle is on (or it has none)
function usingIt(o) {
  const e = BYKEY[o.key];
  const c = entryConds(e, o, false).find(c => /^Using/.test(c[0]));
  if (!c) return true;
  const u = (o.c || {})[c[0]];
  return u === undefined ? !!c[2] : !!u;
}
// the row controls of a placed piece (advanced2.js peAppliedHTML)
function peRowUI(r, j) {
  const e = BYKEY[r.key],
    R = e && REGS[e.n];
  if (!R) return "";
  let h = "";
  if (R.stack)
    h += `<label class="inline">Applications ${sel(
      `peApplied.${j}.stk`,
      Array.from({ length: R.stack }, (_, k) => [k + 1, String(k + 1)]),
      Math.max(1, r.stk | 0),
      'style="width:auto"'
    )}</label>`;
  if (typeof R.peUI === "function") h += regSafe(R, "peUI", () => R.peUI(ST, r, j)) || "";
  for (const k in R.peActions || {})
    h += `<button class="sm" data-a="peAct" data-j="${j}" data-k="${esc(k)}">${esc(k)}</button>`;
  return h;
}
const PE_ACT = {
  peAct(el) {
    const r = (ST.peApplied || [])[+el.dataset.j],
      e = r && BYKEY[r.key],
      R = e && REGS[e.n],
      f = R && R.peActions && R.peActions[el.dataset.k];
    if (!f) return;
    const t = regSafe(R, "peActions", () => f(ST, r));
    if (t) log(e.n, t);
    commit();
  }
};

// ---- Headwear
REG("Blindfold", {
  order: 5,
  worn: { noSight: 1 },
  // Attack and Evasion on a d10 (its +5 Sensitivity is data); with their eyes covered they are immune to sight-based effects
  wornImmune: [
    "Sneak Peek Distraction",
    "Smoke Bomb",
    "Flashbang",
    "Fake Threat",
    "Flasher",
    "Positive Reinforcement",
    "Dazzled",
    "Trance Goggles"
  ],
  applied: {
    dice(w, r, by, D) {
      let n = 0;
      for (const k of ["ATT", "EVA"])
        if (D[k] > 10) {
          D[k] = 10;
          n++;
        }
      if (n) D.why.blind = "Blindfold: Attack and Evasion on a d10";
    }
  }
});
REG("Brainwashing Headphones", {
  order: 5,
  // each turn start: a Resistance Roll against its Roll Strength, or one more step of +1 Sensitivity / −2 Escape (gone with it)
  // on a character with the Triggered Curse the steps are permanent (kept on the Curse, not the piece); Spiral Pupils on the placer: doubled
  applied: {
    turnStart(w, r, by, notes) {
      const t = rollTotal(w, "RES");
      if (t.total >= peStr(r)) {
        notes.push("Brainwashing Headphones: resisted (Resistance " + t.total + ")");
        return;
      }
      r.cum = (r.cum | 0) + 1;
      {
        const tg = cOn(w, "Triggered");
        if (tg) {
          bcS(tg).bwPerm = (bcS(tg).bwPerm | 0) + 1;
          r.cum--;
          notes.push("Brainwashing Headphones: the Triggered phrases (permanent ×" + bcS(tg).bwPerm + ")");
          return;
        }
      }
      notes.push("Brainwashing Headphones: hornier and more submissive (×" + r.cum + ")");
    },
    mods(w, r) {
      const k = r.cum | 0;
      const x = r.by && spiralOn(tabOf(r.by), w) ? 2 : 1;
      if (k)
        return [
          ["SEN", k * x, "Brainwashing Headphones (×" + k + (x > 1 ? ", Spiral Pupils ×2" : "") + ")"],
          ["ESC", -2 * k * x, "Brainwashing Headphones (×" + k + (x > 1 ? ", Spiral Pupils ×2" : "") + ")"]
        ];
    }
  }
});
REG("Trance Goggles", {
  order: 5,
  // before each action: Resistance 50 or more, or the AP is wasted
  applied: {
    actGate(w, r, by, key) {
      if (w !== ST || !key) return;
      const t = rollTotal(w, "RES");
      if (t.total < 50) return "Trance Goggles: Resistance " + t.total + " < 50, the AP is wasted";
    }
  }
});

// ---- Collars
REG("Bell Collar", {
  order: 5,
  // the bell gives away anyone hiding: their stealth and invisibility effects end (on placing and every turn start)
  applied: {
    placed(w) {
      return bellRing(w);
    },
    turnStart(w, r, by, notes) {
      const t = bellRing(w);
      if (t) notes.push(t);
    }
  }
});
function bellRing(w) {
  const L = fxList(w).filter(t => t.flags && (t.flags.stealth || t.flags.invisible));
  L.forEach(t => removeEffect(w, t.id));
  return L.length ? "Bell Collar: " + L.map(t => t.name).join(", ") + " ended" : "";
}
const VICTIM_FX = ["Heartache", "Stunted", "Vulnerable", "Weakness"];
REG("Victim Collar", {
  order: 5,
  // Heartache, Stunted, Vulnerable and Weakness that can't be removed while it is on
  applied: {
    placed(w) {
      VICTIM_FX.forEach(n => {
        if (!w.status.some(s => s.name === n)) w.status.push({ name: n, turns: null, src: "Victim Collar" });
      });
      return VICTIM_FX.join(", ") + " until it is removed";
    },
    turnStart(w, r, by, notes) {
      const miss = VICTIM_FX.filter(n => !w.status.some(s => s.name === n));
      miss.forEach(n => w.status.push({ name: n, turns: null, src: "Victim Collar" }));
      if (miss.length) notes.push("Victim Collar: " + miss.join(", ") + " again");
    },
    removed(w) {
      w.status = w.status.filter(s => s.src !== "Victim Collar");
      return "its Status Effects end";
    }
  }
});
// Shock Collar: worn; the Remote's holder shocks every Shock Collar they placed (or nobody's)
const SHOCK = [
  ["Arms", "NE"],
  ["Legs", "NE"],
  ["Breast", "B"],
  ["Nipples", "N"],
  ["Ass", "A"],
  ["Pussy", "P"],
  ["Clit", "CT"],
  ["Cock", "CK"]
];
function shockOnce(T) {
  const g = T.id.genitals,
    pussy = g !== "Cock",
    cock = g === "Cock" || g === "Both",
    parts = computeFor(T).parts.map(p => p.n);
  const L = SHOCK.filter(([n]) =>
    n === "Arms"
      ? parts.some(p => /Arm/.test(p))
      : n === "Legs"
        ? parts.some(p => /Leg/.test(p))
        : n === "Pussy" || n === "Clit"
          ? pussy
          : n === "Cock"
            ? cock
            : true
  );
  const [n, z] = L[rnd(L.length) - 1],
    pw = rnd(3),
    P = ["Low", "Mid", "High"][pw - 1];
  let t = n + " (" + P + " Power)";
  // Fulgur: immune → nothing; resistant (Wooly, Fulgur Resistance) → only High Power; Absorption → a positive modifier instead
  const et = REG_N ? regFirst("elemTaken", T, "Fulgur") : null;
  if (immuneTo(T, "Fulgur") || (et && et.x === 0)) return t + ": immune to Fulgur, no effect";
  if (et && et.absorb) {
    rollFx(T, "Shock Collar (absorbed)", { OFF: [2, 4, 8][pw - 1] }, 1);
    return t + ": absorbed, +" + [2, 4, 8][pw - 1] + " Offensive next turn";
  }
  if (et && et.x < 1 && pw < 3) return t + ": resisted (only High Power affects them)";
  if (n === "Arms" || n === "Legs")
    rollFx(T, "Shock Collar: Numbed " + n, { [n === "Arms" ? "ATT" : "EVA"]: -5 * pw }, 2);
  else if (["Breast", "Pussy", "Cock"].includes(n)) {
    const d = rnd(25 * pw);
    T.cur.mm = Math.max(0, T.cur.mm - d);
    t += ", −" + d + " Mana";
  } else if (n === "Nipples" || n === "Clit")
    rollFx(T, "Shock Collar: " + (n === "Clit" ? "Aching" : "Extra Tingly"), { ["SEN_" + z]: 5 + 5 * pw }, 1);
  else {
    T.cur.assShock = { pct: 20 * pw, turn: T.cur.turn };
    t += ", Ejaculation threshold lowered " + 20 * pw + "% for whoever penetrates their Ass next turn";
  }
  return t + " · " + sensAs(T, z, -10, "Shock Collar");
}
REG("Shock Collar Remote", {
  use: {
    cost: { AP: 1 },
    run(st) {
      const L = TABS.filter(
        T =>
          T !== st &&
          (T.peApplied || []).some(
            r => BYKEY[r.key] && BYKEY[r.key].n === "Shock Collar" && !r.dis && (!r.by || r.by === TAB_ID(st))
          )
      );
      return L.length
        ? L.map(T => tabName(T) + ": " + shockOnce(T)).join(" · ")
        : "nobody wears a Shock Collar you placed";
    }
  }
});

// ---- Gags: no Oral Penetration (a Violate Roll at the Mouth is stopped), no Consumables or no solid ones
function gagBlock(st) {
  const R = st.roll,
    k = R.type === "VIO" || (R.type.startsWith("SR:") && R.srRoll === "VIO");
  if (!k || R.vsZone !== "O") return;
  const T = rollTargets().find(t => t !== st && wornRule(t, "noOral"));
  if (T) return ["Oral Penetration blocked", tabName(T) + "'s mouth is blocked (" + wornRule(T, "noOral") + ")"];
}
REG("Ball Gag", {
  order: 5,
  worn: { noOral: 1, noConsumables: 1 },
  // the check for every gag sits here (the attacker's roll), reading each target's worn rules
  always: {
    block(st) {
      return gagBlock(st);
    }
  }
});
REG("Dildo Gag", { worn: { noOral: 1, noConsumables: 1 } });
REG("Funnel Gag", { worn: { noOral: 1, noSolid: 1 } });
REG("Ring Gag", {
  order: 5,
  worn: { noSolid: 1 },
  // no Struggle Rolls until Oral Penetration Stage 3
  applied: {
    dice(w, r, by, D) {
      if ((w.pen.Oral | 0) < 3 && D.STR) {
        D.disabled.add("STR");
        D.why.ringGag = "Ring Gag: no Struggle until Oral Stage 3";
      }
    }
  }
});
REG("Strap-On Gag", { worn: { noOral: 1, noConsumables: 1 } });
REG("Tentacle Gag", {
  order: 5,
  worn: { noOral: 1, noConsumables: 1 },
  applied: {
    turnStart(w, r, by, notes) {
      notes.push("Tentacle Gag: " + sensAs(w, "O", 0, "Tentacle Gag (Violate)"));
    }
  }
}); // its own Violate each turn, read as an Oral Sensitivity Roll; its Ejaculation is rule text

// ---- Vibrators: placed ones are switched on (row toggle); the Vibrator Remote's holder sets off every one they placed;
// the rings go off by themselves every turn. Held, the toys work on the Lewd / Violate Roll they're used with.
const VIBE = {
  "Wand Vibrator": { best: 1 },
  "Rabbit Vibrator": { best: 1, clitAt: 4 },
  "Clitoral Vibrator": { zone: "CT", mod: 20 },
  "Bullet Vibrator": {},
  "Egg Vibrator": {},
  "Payload Vibrator": {},
  "Nipple Ring Vibrator": { zone: "N", mod: 5, auto: 1 },
  "Clit Ring Vibrator": { zone: "CT", mod: 10, auto: 1 }
};
function vibeGo(w, r, name) {
  const V = VIBE[name],
    z = V.zone || peZone(r);
  let t = V.best ? sensBest(w, z, V.mod || 0, name) : sensAs(w, z, V.mod || 0, name);
  if (V.clitAt && (r.stage | 0) >= V.clitAt) t += " · " + sensAs(w, "CT", 0, name + " (clit)");
  return t;
}
const vibeUI = (st, r, j) => chk(`peApplied.${j}.off`, !!r.off, "switched off");
const vibeAuto = name => ({
  turnStart(w, r, by, notes) {
    if (!r.off) notes.push(name + ": " + vibeGo(w, r, name));
  }
});
const vibeHeld = (name, rolls) =>
  function (A, o, T, p) {
    if (T && rolls.includes(p.type) && p.pe && p.pe.id === o.id)
      return (
        name +
        ": " +
        vibeGo(
          T,
          {
            part: { P: "Pussy", A: "Ass", O: "Oral", CK: "Cock", N: "Nipples", B: "Breasts", CT: "Clit" }[p.zone] || "",
            stage: 0
          },
          name
        )
      );
  };
REG("Bullet Vibrator", {
  order: 5,
  peUI: vibeUI,
  mods(st, o) {
    return [["VIO", 20, "Bullet Vibrator"]];
  }
});
REG("Clit Ring Vibrator", { order: 5, peUI: vibeUI, applied: vibeAuto("Clit Ring Vibrator") });
REG("Clitoral Vibrator", { order: 5, landed: vibeHeld("Clitoral Vibrator", ["LEW"]) });
REG("Egg Vibrator", {
  order: 5,
  peUI: vibeUI,
  mods(st, o) {
    return [["VIO", 10, "Egg Vibrator"]];
  }
});
REG("Nipple Ring Vibrator", { order: 5, peUI: vibeUI, applied: vibeAuto("Nipple Ring Vibrator") });
REG("Payload Vibrator", {
  order: 5,
  peUI: vibeUI,
  applied: {
    orgasm(w, r) {
      if ((r.inj | 0) >= 3) return;
      r.inj = (r.inj | 0) + 1;
      return " · Payload Vibrator: Semen injected (" + r.inj + " of 3; apply its Balls Characteristic)";
    }
  }
});
REG("Rabbit Vibrator", { order: 5, peUI: vibeUI, landed: vibeHeld("Rabbit Vibrator", ["VIO"]) });
REG("Vibrator Remote", {
  use: {
    cost: { AP: 1 },
    run(st) {
      const out = [];
      TABS.forEach(T =>
        (T.peApplied || []).forEach(r => {
          const e = BYKEY[r.key];
          if (!e || !VIBE[e.n] || r.off || r.dis || r.by !== TAB_ID(st)) return;
          out.push(tabName(T) + " · " + e.n + ": " + vibeGo(T, r, e.n));
        })
      );
      return out.length ? out.join(" · ") : "no vibrator you placed is switched on";
    }
  }
});
REG("Wand Vibrator", { order: 5, peUI: vibeUI, landed: vibeHeld("Wand Vibrator", ["LEW", "VIO"]) });

// ---- Restraints
REG("Chastity Device", {
  order: 5,
  // Bra (Breasts & Nipples), Belt (Pussy & Ass) or Cage (Cock): those parts count as Covered while it is on
  peUI: (st, r, j) =>
    `<label class="inline">Type ${sel(`peApplied.${j}.type`, ["Bra", "Belt", "Cage"], r.type || "Belt", 'style="width:auto"')}</label>`,
  itemUI: (st, o, i) =>
    `<label class="inline">Type ${sel(`items.${i}.type`, ["Bra", "Belt", "Cage"], o.type || "Belt", 'style="width:auto"')}</label>`,
  applied: {
    caps(w, r, by, C) {
      const parts = { Bra: ["Chest"], Belt: ["Genitalia", "Ass"], Cage: ["Genitalia"] }[r.type || "Belt"] || [];
      parts.forEach(p => {
        if (C.cov.parts[p]) C.cov.parts[p].covered = true;
        else C.cov.parts[p] = { covered: true, top: { layer: "Underclothes", name: "Chastity Device", armor: false } };
      });
    }
  }
});
REG("Hardening Glue", {
  order: 5,
  // placed on a limb it binds it and hardens to OD 30 (an Escape removes it, Restraints are destroyed then)
  applied: {
    placed(w, r) {
      r.od = 30;
      r.odMax = 30;
      return peBindParts(w, r, { test: p => p === r.part }) + " (hardened: OD 30)";
    },
    removed(w, r) {
      return peFreeParts(w, r);
    }
  },
  // a successful Attack aimed at it while carried sets it off: −10 Evasion for the rest of the battle (and the glue is gone)
  itemHit(T, o, A, p) {
    if (p.type === "GRA") return;
    const i = T.items.indexOf(o);
    if (i >= 0) T.items.splice(i, 1);
    addEffect(T, { name: "Hardening Glue", src: "Hardening Glue", mods: { EVA: -10 }, flags: { battleOnly: 1 } });
    return { done: 1, txt: "Hardening Glue burst over " + tabName(T) + ": −10 Evasion for the rest of the battle" };
  }
});
const KEY_OK = ["Obedience Collar", "Shock Collar", "Victim Collar", "Bell Collar", "Handcuffs", "Chastity Device"];
function keyTargets(st) {
  const L = [];
  TABS.forEach(T =>
    (T.peApplied || []).forEach(r => {
      const e = BYKEY[r.key];
      if (e && KEY_OK.includes(e.n) && (!r.by || r.by === TAB_ID(st))) L.push([T, r, e]);
    })
  );
  return L;
}
REG("Special Key", {
  // lock / unlock one paired piece you placed: locked, its Roll Strength doubles and it can't simply be taken off
  itemUI: (st, o, i) => {
    const L = keyTargets(st);
    return L.length
      ? `<label class="inline">Pairs with ${sel(
          `items.${i}.keyFor`,
          L.map(([T, r, e]) => [r.id, e.n + " on " + tabName(T) + (r.locked ? " (locked)" : "")]),
          o.keyFor || L[0][1].id,
          'style="width:auto"'
        )}</label>`
      : '<span class="muted">nothing of yours to lock</span>';
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const L = keyTargets(st);
      const x = L.find(([T, r]) => r.id === o.keyFor) || L[0];
      if (!x) return false;
      const [T, r, e] = x;
      r.locked = !r.locked;
      return e.n + " on " + tabName(T) + (r.locked ? " locked (Roll Strength ×2)" : " unlocked");
    }
  }
});
REG("Tape", {
  item: { tape: 1 },
  order: 5,
  // a taped Vibrator that is switched on goes off once a turn by itself
  always: {
    turnStart(st, notes) {
      (st.peApplied || []).forEach(r => {
        const e = BYKEY[r.key];
        if (r.taped && !r.off && !r.dis && e && VIBE[e.n] && !VIBE[e.n].auto)
          notes.push(e.n + " (taped): " + vibeGo(st, r, e.n));
      });
    }
  },
  // up to four applications on one body part: +25 Roll Strength each
  stack: 4,
  peStr: r => 25 * Math.max(1, r.stk | 0)
});
REG("Zip Tie", {
  order: 5,
  // a failed Escape Roll cuts in: 2 Physical Damage to the limb it holds
  applied: {
    escapeFail(w, r) {
      const c = computeFor(w),
        p = c.parts.some(x => x.n === r.part) ? r.part : "Main Body";
      w.hp[p] = Math.max(0, c.hpOf(p) - 2);
      return "Zip Tie: " + p + " −2 HP";
    }
  }
});

// ---- Impact toys (held): on a landed Lewd Roll while used
const impactLand = f =>
  function (A, o, T, p) {
    if (T && p.type === "LEW" && usingIt(o)) return f(A, o, T, p);
  };
REG("Paddle", { order: 5, landed: impactLand((A, o, T, p) => "Paddle: " + sensAs(T, p.zone || "NE", 10, "Paddle")) });
REG("Cane", { order: 5, landed: impactLand((A, o, T, p) => "Cane: " + sensAs(T, p.zone || "NE", 5, "Cane")) });
REG("Balanced Flogger", {
  order: 5,
  landed: impactLand((A, o, T) => {
    rollFx(T, "Balanced Flogger", { ALL: -5 }, 1);
    return "Balanced Flogger: −5 to all rolls for 1 turn";
  })
});
REG("Ball Handle Flogger", {
  order: 5,
  landed: impactLand((A, o, T) => {
    const n = Math.max(1, itemCount(A, "Ball Handle Flogger"));
    rollFx(T, "Ball Handle Flogger", { ALL: -2 }, n);
    return "Ball Handle Flogger: −2 to all rolls for " + n + " turn" + (n > 1 ? "s" : "");
  })
});
REG("Cat O' Nine Tails Flogger", {
  order: 5,
  landed: impactLand((A, o, T, p) => {
    rollFx(T, "Cat O' Nine Tails", { ALL: -30 }, 1);
    return "Cat O' Nine Tails: −30 to all rolls for 1 turn · " + sensAs(T, p.zone || "NE", -10, "Cat O' Nine Tails", 9);
  })
});
REG("Leather Bullwhip", {
  order: 5,
  itemUI: (st, o, i) => lassoUI(st, o, i),
  use: { cost: { AP: 1 }, run: (st, o) => lassoUse(st, o) },
  applied: {
    placed(w, r) {
      return peBindParts(w, r, { test: p => p === r.part });
    },
    removed(w, r) {
      return peFreeParts(w, r);
    }
  },
  // Lewd: three Sensitivity Rolls and −10 Offensive / Reactionary for 1 turn; Attack: a Sensitivity Roll at −20. Grapple
  // (bind and pull) is rule text.
  landed(A, o, T, p) {
    if (!T) return;
    if (p.type === "LEW" && usingIt(o)) {
      rollFx(T, "Leather Bullwhip", { OFF: -10, REACT: -10 }, 1);
      return (
        "Leather Bullwhip: −10 Offensive and Reactionary for 1 turn · " +
        sensAs(T, p.zone || "NE", 0, "Leather Bullwhip", 3)
      );
    }
    if (p.type === "ATT") return "Leather Bullwhip: " + sensAs(T, "NE", -20, "Leather Bullwhip");
  }
});

// ---- Ointments: placed with a Lewd Roll, up to three applications
REG("Aphrodisiac Oil", {
  order: 5,
  stack: 3,
  applied: {
    mods(w, r) {
      const k = Math.max(1, r.stk | 0);
      return [["SEN_" + peZone(r), 10 * k, "Aphrodisiac Oil" + (k > 1 ? " ×" + k : "")]];
    }
  }
});
REG("Brainwash Oil", { stack: 3 });
REG("Sedative Oil", { stack: 3 });

// ---- Anal toys
REG("Anal Beads", {
  order: 5,
  // at Stage 5 every physical Offensive Roll of the wearer means an Ass Sensitivity Roll; pulling them out, one per stage
  applied: {
    offensiveRoll(w, r, by, key) {
      if ((r.stage | 0) >= 5 && ["ATT", "GRA", "LEW", "VIO"].includes(key))
        return " · Anal Beads: " + sensAs(w, "A", 0, "Anal Beads");
    },
    moved(w, r) {
      if ((r.stage | 0) >= 5) log("Anal Beads", sensAs(w, "A", 0, "Anal Beads (moving)"));
    },
    removed(w, r) {
      const n = r.stage | 0;
      if (n > 0) return "pulled out: " + sensAs(w, "A", 0, "Anal Beads", n);
    }
  }
});
REG("Crystal Butt Plug", {
  order: 5,
  // Mana Recovery flipped: each turn start they lose twice their MR (so the turn's MR leaves them at −MR)
  applied: {
    turnStart(w, r, by, notes) {
      const mr = computeFor(w).stats.MR | 0;
      if (mr > 0) {
        w.cur.mm = Math.max(0, w.cur.mm - 2 * mr);
        notes.push("Crystal Butt Plug: MR flipped (−" + 2 * mr + " Mana)");
      }
    }
  }
});

// ======================= EXPENDABLES (Item registry plan, phase 3) =======================
// Used up by their Use button: `use.cost` / `use.consume` can depend on the copy (o); a copy with several uses keeps
// `o.left`. A target picker (itemUI) lets them be given to a willing ally; force-feeding an Opponent (Violate / Attack Roll,
// challenged with an Oral Struggle) is applied by hand.
const useTarget = (st, o) => (o.to && tabOf(o.to)) || st;
const targetPick = (st, o, i, label) => {
  const L = TABS.filter(t => t !== st && isAlly(t, st));
  return L.length
    ? `<label class="inline">${esc(label || "On")} ${sel(`items.${i}.to`, [["", "themself"]].concat(L.map(t => [TAB_ID(t), tabName(t)])), o.to || "", 'style="width:auto"')}</label>`
    : "";
};
// uses left on this copy; the copy is used up when they run out
const usesOf = (o, n) => {
  if (o.left == null) o.left = n;
  return o.left;
};
const spendUse = o => {
  o.left = (o.left | 0) - 1;
  if (o.left > 0) return false;
  delete o.left;
  return true;
};
const healPart = (t, part, amt) => {
  const c = computeFor(t),
    p = c.parts.some(x => x.n === part) ? part : "Main Body";
  t.hp[p] = Math.max(0, Math.min(c.maxOf(p), c.hpOf(p) + amt));
  return p + " " + (amt >= 0 ? "+" : "") + amt + " HP";
};
const dropStatus = (t, names) => {
  const had = t.status.filter(s => names.includes(s.name)).map(s => s.name);
  t.status = t.status.filter(s => !names.includes(s.name));
  return had;
};

// ---- Consumables: the tier is Solid / Liquid × weight (uses, Lingering turns); the effect is picked on the item
const CONS_FX = [
  ["HP", "HP (20% of Max Total HP)"],
  ["MM", "Mana (20% of Max Mana)"],
  ["PP", "PP (50)"],
  ["status", "A Status Effect"],
  ["WC", "Weight Capacity (6)"],
  ["CORR", "Corruption (5)"],
  ["BPD", "Base Physical Damage (4)"],
  ["SD", "Spell Damage (4)"],
  ["PDR", "Physical Damage Received (10)"],
  ["SDR", "Spell Damage Received (10)"],
  ["roll", "One roll (4)"],
  ["other", "Other (rule text)"]
];
const CONS_AMT = { WC: 6, CORR: 5, BPD: 4, SD: 4, PDR: 10, SDR: 10, roll: 4 };
const consTier = o => {
  const t = tierOf(BYKEY[o.key], o, 1) || [""];
  const m = t[0].match(/^(\w+).*?(\d+) uses?, (\d+) turns?/) || [];
  return { solid: m[1] !== "Liquid", uses: +m[2] || 1, turns: +m[3] || 1 };
};
// lt: the Lingering turns when they don't come from the item's tier (Apothecary)
// o.x multiplies every amount (Apothecary's Milk); o.apo: from an Apothecary Concoction (consumed Status Effects behave differently)
const APO_STATUS = {
  Frigid: { "ATT/": 2, "GRA/": 2, "LEW/": 2, "CUR/": 2, "VIO/": 2 },
  Chilled: { "EVA/": 2, "ESC/": 2, "STR/": 2, "RES/": 2, "BAR/": 2 }
};
function apoStatus(t, n) {
  const c = computeFor(t),
    turns = (STATUS[n] || {}).turns ?? null;
  if (APO_STATUS[n]) {
    addEffect(t, {
      name: n + " (consumed)",
      src: "Apothecary",
      mods: APO_STATUS[n],
      turns: turns || 3,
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
function consApply(st, o, t, lt) {
  const fx = o.fx || "HP",
    up = (o.sign || "+") === "+",
    c = computeFor(t),
    s = (up ? 1 : -1) * (o.x || 1);
  if (fxFlag(t, "noConsume")) return "it does nothing (" + fxFlag(t, "noConsume").name + ")";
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
    t.cur.pp = Math.max(0, Math.min(c.ppMax, t.cur.pp + s * 50));
    return (up ? "+" : "−") + Math.abs(s * 50) + " PP";
  }
  if (fx === "status") {
    const n = o.fxArg || "Bleed";
    if (up && o.apo && !immuneTo(t, n)) {
      const r = apoStatus(t, n);
      if (r) return r;
    }
    if (up) {
      if (!t.status.some(x => x.name === n)) t.status.push({ name: n, turns: (STATUS[n] || {}).turns ?? null });
      return n + " inflicted";
    }
    return dropStatus(t, [n]).length ? n + " removed" : "no " + n + " to remove";
  }
  if (fx === "other") return "apply its effect from the rule text";
  const k = fx === "roll" ? o.fxArg || "ATT" : fx,
    turns = lt || consTier(o).turns;
  fxList(t)
    .filter(x => x.src === "Consumable")
    .forEach(x => (x.turns = turns));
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
REG("Consumable Connoisseur", {
  proficiency: ["AP cost to eat or drink Consumables −1.", "AP cost to eat or drink Consumables +1."],
  itemUI: (st, o, i) => {
    const fx = o.fx || "HP";
    return `<label class="inline">Effect ${sel(`items.${i}.fx`, CONS_FX, fx, 'style="width:auto"')}</label>${
      fx !== "other"
        ? sel(
            `items.${i}.sign`,
            [
              ["+", fx === "status" ? "inflict" : "+"],
              ["-", fx === "status" ? "remove" : "−"]
            ],
            o.sign || "+",
            'style="width:auto"'
          )
        : ""
    }${
      fx === "roll"
        ? sel(
            `items.${i}.fxArg`,
            ROLLS.slice(0, 9).map(r => [r, RNAME[r]]),
            o.fxArg || "ATT",
            'style="width:auto"'
          )
        : fx === "status"
          ? sel(`items.${i}.fxArg`, Object.keys(STATUS), o.fxArg || "Bleed", 'style="width:auto"')
          : ""
    }<span class="muted">${usesOf(o, consTier(o).uses)} use(s) left</span>${targetPick(st, o, i, "Feed")}`;
  },
  use: {
    cost: o => {
      const pf = ipState(ST);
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
      const g = wornRule(t, "noConsumables") || (T.solid && wornRule(t, "noSolid"));
      if (g) {
        note(tabName(t) + " can't eat or drink it (" + g + ").");
        return false;
      }
      return (t !== st ? "fed to " + tabName(t) + ": " : "") + consApply(st, o, t);
    }
  }
});

// ---- Pills & Injectables: Benefits, then Side Effects (Pill: from next turn, 5 turns each; Injectable: both now, 3 turns).
// Overdosed after more than Max Total HP ÷ 40 doses between rests; a dose while Overdosed defeats them.
const PILLS = {
  "Acetaminophen": [
    { note: "Zero HP penalties of Arms, Legs and Head negated (apply by hand)" },
    { flags: { noConsume: 1 }, note: "Consumables and Concoctions do nothing" }
  ],
  "Ashwagandha": [
    { mods: { "MR*": 2 }, note: "MR doubled" },
    { note: "Casting a Spell: 5 True Damage to the Main Body (apply by hand)" }
  ],
  "Aspirin": [{ note: "Immune to Hemokinesis (apply by hand)" }, { mods: { OFF: -10, REACT: -10 } }],
  "Caffeine": [{ mods: { RES: 50, STR: 50 } }, { note: "Every action costs +1 AP (apply by hand)" }],
  "Epimedium": [
    { note: "PP gained doubled (apply by hand)" },
    { note: "Lewd or Violate Rolls: 5 True Damage to the Main Body (apply by hand)" }
  ],
  "Ferrous Sulfate": [
    { note: "HP recovered doubled (apply by hand)" },
    { note: "Changing position: 5 True Damage to the Main Body (apply by hand)" }
  ],
  "Gabapentin": [{ clear: ["Paralyzed"], note: "Paralyzed prevented" }, { note: "Can't roll against Ahegao" }],
  "Haloperidol": [
    { note: "Immune to Hallucikinesis (apply by hand)" },
    { note: "Double damage from Elemental-imbued actions (apply by hand)" }
  ],
  "Ivermectin": [{ note: "Parasitization prevented and removed (apply by hand)" }, { status: "Weakness" }],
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
    { note: "No PP gained, Mindbreak prevented (apply by hand)" },
    { dice: { SEN: 100 }, note: "Sensitivity Rolls on a d100" }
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
  const st = d.status;
  delete d.status;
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
    )}</label>${targetPick(st, o, i, "Give to")}`,
  use: {
    cost: { AP: 1 },
    consume: 1,
    run(st, o) {
      const t = useTarget(st, o),
        name = (tierOf(BYKEY[o.key], o, 1) || ["?"])[0],
        P = PILLS[name],
        inj = o.form === "Injectable";
      if (!inj) {
        const g = wornRule(t, "noConsumables") || wornRule(t, "noSolid");
        if (g) {
          note(tabName(t) + " can't swallow it (" + g + ").");
          return false;
        }
      }
      if (t.status.some(s => s.name === "Overdosed")) {
        t.hp["Main Body"] = 0;
        return name + ": " + tabName(t) + " was Overdosed and is Instantly Defeated (Main Body 0 HP)";
      }
      const c = computeFor(t),
        lim = Math.max(1, fl((c.totalHPmax || c.stats.HP) / 40));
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
      return x;
    }
  },
  // a swallowed Pill's Side Effects follow its Benefits; doses and Overdosed reset on a rest
  always: {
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

// ---- Medical supplies (10 = 1 Weight). Dressings are worn; cleansers and treatments are used up.
const MED = { w: 0.1 };
// Suction Cups: attached (2 AP, Nipples Exposed) they collect the Milk Lactation releases; a Grapple aimed at them detaches them and
// forces a Nipple Sensitivity Roll
const STORE_MAX = [4, 8, 16, 32];
REG("Extra Storage", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = st.items.filter(
      x => x !== o && !x.stored && !x.dropped && BYKEY[x.key] && BYKEY[x.key].n !== "Extra Storage"
    );
    const inside = st.items.filter(x => x.stored === o.id);
    return (
      `<span class="tiny muted">${inside.length ? "holds " + inside.map(itemName).join(", ") : "empty"} · max ${STORE_MAX[o.tier | 0]} W</span>` +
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
REG("Suction Cups", {
  order: 5,
  itemUI: (st, o, i) => `<span class="tiny muted">${o.attached ? "attached" : "detached"}</span>`,
  use: {
    cost: { AP: 2 },
    run(st, o) {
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
    if (!o.attached || !itemActive(o)) return;
    mjGain(st, n, src);
    return n + " MJ through the Suction Cups";
  },
  itemHit(T, o, A, p) {
    if (p.type !== "GRA" || !o.attached) return;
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
  note: "Worn: Compression Wrap and Rolled Gauze last through Short Rests (their records check for it); protecting dressings from being removed or targeted is rule text."
});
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
      const b = t.status.filter(s => s.name === "Bleed").sort((x, y) => (y.dmg | 0) - (x.dmg | 0))[0];
      if (!b) return "no Bleed to clean";
      b.dmg = Math.min(b.dmg | 0 || 2, 2);
      return tabName(t) + "'s Bleed" + (b.part ? " on " + b.part : "") + " reduced to 2 damage";
    }
  },
  itemUI: (st, o, i) => targetPick(st, o, i)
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
const boomOf = st => itemsNamed(st, "Explosive Crash")[0];
const boomDmg = o => {
  const t = tierOf(BYKEY[o.key], o, 1) || ["(10 dmg)"];
  return +((t[0].match(/(\d+) dmg/) || [])[1] || 10);
};
const boomWide = o => /Medium|Large|Massive/.test((tierOf(BYKEY[o.key], o, 2) || [""])[0]);
REG("Explosive Crash", {
  order: 5,
  proficiency: ["Unaffected by their own Explosives.", "Any Explosive they equip explodes after 1 Turn."],
  itemUI: (st, o, i) =>
    `<label class="inline">Status ${sel(`items.${i}.fxArg`, [["", "— none —"]].concat(Object.keys(STATUS).filter(n => STATUS[n].t === "Physical")), o.fxArg || "", 'style="width:auto"')}</label>`,
  special: {
    roll: "ATT",
    label: "Explosive Crash",
    get aoe() {
      const o = ST && boomOf(ST);
      return o && boomWide(o) ? "nearOpp" : undefined;
    },
    dmg: () => {
      const o = boomOf(ST);
      return o ? boomDmg(o) : 0;
    },
    land: p => {
      const n = p.boomFx;
      if (n && !ST.status.some(s => s.name === n)) {
        ST.status.push({ name: n, turns: (STATUS[n] || {}).turns ?? null });
        return "Explosive: " + n;
      }
    },
    info: () => ({ boomFx: (boomOf(ST) || {}).fxArg || "" }),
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
    const d = ipState(T).pro.has("Explosive Crash") ? 0 : boomDmg(o);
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
    return (
      "Explosive set off early: " +
      d +
      " damage" +
      (boomWide(o)
        ? " to " + tabName(T) + " and everyone in its blast (apply to the others by hand)"
        : " to " + tabName(T))
    );
  }
});

// ---- Special Ammo: its EPD counts only while a Ranged Weapon is equipped; one is used up with each ranged Attack
const rangedHeld = st =>
  (st.items || []).some(
    o => itemActive(o) && itemIs(o, "weapon") && /^Ranged/.test((tierOf(BYKEY[o.key], o, 2) || [""])[0])
  );
REG("Special Ammo", {
  order: 5,
  // loaded into a Ranged Weapon (equipped), it can't be aimed at
  item: { noAim: (st, o) => !!o.eq },
  proficiency: [
    "Can unload multiple Ammo equipped to a Weapon from a single Attack.",
    "Each use damages the Weapon by the Ammo's Extra Physical Damage."
  ],
  tierGate(st, o) {
    return !rangedHeld(st);
  },
  // proficient: a volley (o.volley Ammo) from one Attack, each adding its EPD
  itemUI: (st, o, i) =>
    ipState(st).pro.has("Special Ammo")
      ? `<label class="inline">Per Attack ${num(`items.${i}.volley`, o.volley || 1, "s", 'min="1"')}</label>`
      : "",
  preRoll(st, o) {
    const n = Math.min(o.volley | 0, o.qty || 1);
    st.temps = st.temps.filter(t => t.name !== "Special Ammo volley");
    if (n > 1 && ipState(st).pro.has("Special Ammo") && (st.roll.type || "") === "ATT" && rangedHeld(st)) {
      st.temps.push({
        id: uid(),
        name: "Special Ammo volley",
        src: "Special Ammo",
        mods: { EPD: ([2, 4, 8, 16, 32][o.tier | 0] || 2) * (n - 1) },
        next: true
      });
      C = compute(st);
    }
  },
  offensiveRoll(st, o, key) {
    if (key !== "ATT" || !rangedHeld(st) || !st.roll.weapon) return;
    const w = st.items.find(x => x.id === st.roll.weapon);
    if (!w || !/^Ranged/.test((tierOf(BYKEY[w.key], w, 2) || [""])[0])) return;
    const vol = st.temps.some(t => t.name === "Special Ammo volley") ? Math.min(o.volley | 0, o.qty || 1) : 1;
    st.temps = st.temps.filter(t => t.name !== "Special Ammo volley");
    for (let k = 0; k < vol; k++) {
      if ((o.qty || 1) > 1) o.qty--;
      else {
        st.items.splice(st.items.indexOf(o), 1);
        break;
      }
    }
    // Item Proficiency skill issue: the Weapon takes the Ammo's EPD as damage
    let x = "";
    if (ipState(st).bad.has("Special Ammo")) {
      const d = [2, 4, 8, 16, 32][o.tier | 0] || 2,
        mx = itemProps(BYKEY[w.key], w).od;
      if (mx) {
        w.od = Math.max(0, (w.od ?? mx) - d);
        x = " (skill issue: the Weapon −" + d + " OD)";
      }
    }
    return " · Special Ammo used" + (vol > 1 ? " ×" + vol + " (volley)" : "") + x;
  }
});

// ======================= APPAREL (Item registry plan, phase 4) =======================
// Worn accessories. Their modifiers and toggles are data; these records add what data can't: covering a zone,
// immunities (equipped Items take part in immuneTo like any owner), and a few roll effects.
const tierName = o => (tierOf(BYKEY[o.key], o, 1) || [""])[0];
// immunity by tier: {tier name: pattern of names it is immune to}
// map: tier → a name pattern, or [pattern, groups] (a whole entry group: "Telepathy" covers every Telepathy Trait)
const tierImmune = map =>
  function (st, o, n, b, e) {
    const v = map[tierName(o).replace(/ \(pair\)$/, "")];
    if (!v) return false;
    const [re, G] = Array.isArray(v) ? v : [v, []];
    return re.test(n) || !!(e && G.includes(e.g));
  };
const COLD = /^(Frigid|Chilled)$/;
// cover clothing parts while worn (Mask: the Mouth; Pasties: Nipples and Pussy / Clit)
function coverParts(C, parts, name) {
  parts.forEach(p => {
    if (C.cov.parts[p]) {
      if (!C.cov.parts[p].covered) C.cov.parts[p].onlyBy = name;
      C.cov.parts[p].covered = true;
    } else C.cov.parts[p] = { covered: true, onlyBy: name, top: { layer: "Body Adornment", name, armor: false } };
  });
} // onlyBy: nothing else covers it
REG("Mask", {
  order: 5,
  // Oral stays Covered whatever the clothing's CD; Mouthful can't hold items in the Mouth (flag mouthShut; Beast Tongue: maskOn in body.js)
  caps(st, o, C) {
    coverParts(C, ["Head"], "Mask");
    C.flags.mouthShut = 1;
  }
});
REG("Eyewear", {
  order: 5,
  // under an Enclosed Helmet (read as an Armor piece covering the Head) it can't be aimed at
  item: {
    noAim: (st, o) =>
      o.eq &&
      !st.simpleCloth &&
      (st.clothes || []).some(c => c.eq !== false && c.layer === "Armor" && c.parts && c.parts.Head)
  },
  immuneTest: tierImmune({ Sunglasses: /Flashbang|Flasher|Dazzled/ }),
  // Prescription: −8 Evasion / Attack / Lewd for its owner while it isn't worn
  always: {
    mods(st) {
      const o = (st.items || []).find(
        x => BYKEY[x.key] && BYKEY[x.key].n === "Eyewear" && /Prescription/.test(tierName(x))
      );
      if (o && !itemActive(o))
        return [
          ["EVA", -8, "Prescription Eyewear not worn"],
          ["ATT", -8, "Prescription Eyewear not worn"],
          ["LEW", -8, "Prescription Eyewear not worn"]
        ];
    }
  }
});
REG("Earwear", {
  // Earplugs negate voice and sound effects (an opponent's Grapple on them pulls them out); Earmuffs prevent Frigid / Chilled;
  // Headphones boost Sensational Dancer, Battle Dancer and Whirlwind Dance (headphonesOn, read by those records)
  itemHit(st, o, A, p) {
    if (p.type === "GRA" && (o.tier | 0) === 0 && o.eq) {
      o.eq = false;
      return { done: 1, txt: "Earplugs pulled out" };
    }
  },
  immuneTest: tierImmune({
    Earplugs:
      /^(Sticks & Stones|Come Get Some|High-Pitched Shriek|Ventriloquist|Attack Order|Animal Ears|Debilitating Roar|Draconic Spirit: Debilitating Roar|Hypnotic Suggestion|Honeyed Words|Hypnagogic Tone|Help Me|Autosuggestion|Command|Task|Triggered|Brainwashing Headphones)$/,
    Earmuffs: COLD
  })
});
// ---- Clothing rules: what a preset's rulebook text (its own and its group's) states, read at build time into its r
// (build.js clothRules). A worn piece with rules joins its wearer's records (regOwned), as long as the CD it covers holds.
const CLOTH_R = new Map((typeof CLOTHES !== "undefined" ? CLOTHES : []).filter(c => c.r).map(c => [c.n, c.r]));
const clothHolds = (c, parts) =>
  (parts || Object.keys(c.parts || {})).some(p => c.parts && c.parts[p] && effCd(c, p) > 0);
const clothCovers = (c, part) => clothHolds(c, ARMOR_COVER[part] || [part]);
const CLOTH_BASE = {
  order: 30,
  orders: { targeted: 15 },
  // im: the wearer is immune (Gas Mask); imCov: only the covered body parts are (user, 2026-10-28): a Status Effect from a hit on a
  // part it covers, or any, when it covers every body part they have
  immuneTest(st, c, n, b) {
    const r = clothR(c),
      lc = x => String(x).toLowerCase(),
      has = L => !!L && L.some(x => lc(x) === lc(n) || lc(x) === lc(b));
    if (!clothHolds(c)) return false;
    if (has(r.im)) return true;
    return (
      has(r.imCov) && (STATUS_AT ? clothCovers(c, STATUS_AT) : computeFor(st).parts.every(p => clothCovers(c, p.n)))
    );
  },
  // Pure Damage and Corrupted Effects of an imbued Elemental: ignored (Fire Proximity, Hazmat, Atmospheric Diver) or halved (Apron, Pinafore)
  elemTaken(st, c, el) {
    const r = clothR(c);
    if (!clothHolds(c)) return;
    if ((r.elImm || []).includes(el)) return { x: 0, txt: c.name + ": immune to " + el };
    if ((r.elHalf || []).includes(el)) return { x: 0.5, txt: c.name + ": " + el + " halved" };
  },
  // Robe: MR doubled while worn (one Robe counts)
  caps(st, c, C) {
    const r = clothR(c);
    if (r.mrX && clothRecs(st).find(x => clothR(x[0]).mrX)[0] === c) C.stats.MR *= r.mrX;
  },
  // Skirts and Dresses: −10 to Lewd / Violate at the Genitalia they protect, until its CD is gone
  targetPen(st, c, v, Rl) {
    const r = clothR(c);
    if (
      r.genPen &&
      (Rl.type === "LEW" || Rl.type === "VIO") &&
      ZONE_PART[Rl.vsZone || Rl.zone] === "Genitalia" &&
      clothHolds(c, ["Genitalia"])
    )
      return v - r.genPen;
  },
  // Gas Mask and Helmets: no Lewd or Violate against Oral; Atmospheric Diver: covered body parts can't be targeted with Offensive Rolls
  targeted(st, c, P) {
    const r = clothR(c);
    if (r.noOral && (P.type === "LEW" || P.type === "VIO") && P.zone === "O" && clothHolds(c)) P.blockedBy = c.name;
    if (
      r.noAim &&
      ["ATT", "GRA", "LEW", "VIO"].includes(P.type) &&
      clothCovers(c, P.type === "LEW" || P.type === "VIO" ? ZONE_PART[P.zone] : P.part)
    )
      P.blockedBy = c.name;
  }
};
const CLOTH_RECS = new Map();
function clothRecs(st) {
  const L = [];
  if (st.simpleCloth) return L;
  for (const c of st.clothes || []) {
    if (c.eq === false || !clothR(c)) continue;
    if (!CLOTH_RECS.has(c.name)) CLOTH_RECS.set(c.name, Object.assign({}, CLOTH_BASE, { name: c.name }));
    L.push([c, { n: c.name, b: "Clothing" }, CLOTH_RECS.get(c.name)]);
  }
  return L;
}
// a piece's rules: its preset's, or (a Custom Clothing piece) its template's group rules
const CUSTOM_R = new Map(((typeof DB !== "undefined" && DB.customCloth) || []).filter(t => t.r).map(t => [t.n, t.r]));
function clothR(c) {
  return CLOTH_R.get(c.name) || (c.custom && CUSTOM_R.get(c.custom)) || null;
}
const clothOwner = c => TABS.find(t => (t.clothes || []).includes(c)) || ST;
// Serpentine Creature can't wear Pants or Shorts, nor Underwear on the Genitalia (but Strapless or Custom Panties): the reason, or ""
const SERP_UNDER = [...CLOTH_R.values()].map(r => r.serpUnder).find(Boolean) || [];
function clothDeny(st, c) {
  if (!c || st.simpleCloth || !hasName(st, "Serpentine Creature")) return "";
  const r = clothR(c) || {};
  if (r.serpNo) return "Serpentine Creature can't wear " + (c.name || "it");
  if (
    c.layer === "Underwear" &&
    c.parts &&
    c.parts.Genitalia &&
    !SERP_UNDER.some(x => (c.name + " | " + (c.custom || "")).includes(x))
  )
    return "Serpentine Creature can't wear Underwear on the Genitalia (except " + SERP_UNDER.join(" or ") + ")";
  return "";
}
// Multi-Breasted: one Bra per pair of Breasts may be worn at once (Bras don't clash with each other up to that number)
function clothShare(c, d) {
  const a = clothR(c),
    b = clothR(d);
  if (!(a && a.perPair && b && b.perPair)) return false;
  const st = clothOwner(c);
  return (st.clothes || []).filter(x => x.eq !== false && (clothR(x) || {}).perPair).length <= cyBreastPairs(st);
}
// Pants and Shorts: items stored inside aren't Targeted and weigh nothing (stored = the piece's id), up to Total Max CD ÷ 30 Weight;
// putting one in or taking it out is 1 AP in battle (Place / Take an Item)
const clothStoreCap = c =>
  fl(Object.keys(c.parts || {}).reduce((a, p) => a + effMax(c, p), 0) / ((clothR(c) || {}).storeDiv || 1));
const clothStoreW = (st, c) =>
  st.items.filter(y => y.stored === c.id).reduce((a, y) => a + (itemProps(BYKEY[y.key], y).w || 0) * (y.qty || 1), 0);
function clothStoreUI(st, c, i) {
  const r = clothR(c);
  if (!r || !r.storeDiv) return "";
  const inside = st.items.filter(y => y.stored === c.id && BYKEY[y.key]),
    L = st.items.filter(y => !y.stored && !y.dropped && BYKEY[y.key]);
  return (
    `<div class="flex small" style="margin-top:6px"><span>Inside: ${inside.length ? inside.map(y => `${esc(itemName(y))} <button class="sm" data-a="clothUnstore" data-i="${i}" data-id="${y.id}" title="Take it out (1 AP in battle)">out</button>`).join(" ") : '<span class="muted">nothing</span>'} · ${clothStoreW(st, c)}/${clothStoreCap(c)} W</span>` +
    (L.length
      ? `${sel("", [["", "— put in —"]].concat(L.map(y => [y.id, itemName(y)])), "", `id="cst-${i}" style="width:auto"`)}<button class="sm" data-a="clothStore" data-i="${i}" title="Store it (1 AP in battle): not Targeted, no Weight">Store</button>`
      : "") +
    `</div>`
  );
}
const clothStoreAP = () => {
  if (!inBattleOf(ST)) return true;
  if (ST.cur.ap < 1) {
    note("Needs 1 AP.");
    return false;
  }
  ST.cur.ap--;
  return true;
};
const CLOTH_STORE_ACT = {
  clothStore(el) {
    const c = ST.clothes[+el.dataset.i],
      s = $("#cst-" + el.dataset.i),
      o = c && s && ST.items.find(y => y.id === s.value);
    if (!o) {
      note("Pick the item to store.");
      return;
    }
    const w = clothStoreW(ST, c) + (itemProps(BYKEY[o.key], o).w || 0) * (o.qty || 1);
    if (w > clothStoreCap(c)) {
      note("Too heavy: " + w + " > " + clothStoreCap(c) + " W.");
      return;
    }
    if (!clothStoreAP()) return;
    o.stored = c.id;
    o.eq = false;
    log("Stored", itemName(o) + " inside " + c.name + " (" + w + "/" + clothStoreCap(c) + " W)");
    commit();
  },
  clothUnstore(el) {
    const c = ST.clothes[+el.dataset.i],
      o = ST.items.find(y => y.id === el.dataset.id);
    if (!c || !o || o.stored !== c.id || !clothStoreAP()) return;
    delete o.stored;
    log("Taken out", itemName(o) + " from " + c.name);
    commit();
  }
};
REG("Hat", { immuneTest: tierImmune({ "Tin Foil": [/Pathokinesis/, ["Telepathy"]] }) });
REG("Scarf", { immune: ["Frigid", "Chilled"] });
REG("Tie", {
  equipBlock(st, o) {
    return itemsNamed(st, "Tie").some(x => x !== o) ? "Only one Tie can be equipped to the Main Body at a time" : "";
  }
});
// Skateboard: riding (its toggle) ends on a successful Offensive Roll against the rider; damage while riding knocks them down
const SK_RIDE = "Riding (+6 EVA)";
REG("Skateboard", {
  order: 30,
  // 1 AP to jump on (it is dropped to ride) or step off: the Riding toggle
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const on = !(o.c || {})[SK_RIDE];
      (o.c = o.c || {})[SK_RIDE] = on;
      return on
        ? "drops the board and starts Riding (+6 Evasion; still −20 Attack as an equipped item)"
        : "steps off the Skateboard";
    }
  },
  equipBlock(st) {
    return hasName(st, "Serpentine Creature") || hasName(st, "Multi-Legged")
      ? "Characters with Serpentine Creature or Multi-Legged can't ride a Skateboard"
      : "";
  },
  struck(T, o, A, p, dealt) {
    if (!(o.c || {})[SK_RIDE] || (!OFFR.includes(p.type) && p.type !== "SPELL")) return;
    o.c[SK_RIDE] = false;
    let t = "knocked off the Skateboard";
    if (dealt > 0 && T === ST && !immuneTo(T, "Knock Down")) {
      addStatus("Knock Down");
      t += " · Knock Down";
    }
    return t;
  }
});
// Kick Scooter: +8 Evasion while equipped (data); every successful Offensive Roll against the rider makes them drop it
REG("Kick Scooter", {
  order: 30,
  // equipped to two Arms (both usable)
  item: { twoArms: 1 },
  equipBlock(st) {
    if (hasName(st, "Serpentine Creature") || hasName(st, "Multi-Legged"))
      return "Characters with Serpentine Creature or Multi-Legged can't ride a Scooter";
    const c = computeFor(st),
      A = c.parts.filter(p => /Arm/.test(p.n) && c.hpOf(p.n) > 0 && !st.bound[p.n]);
    return A.length < 2 ? "A Kick Scooter needs two free Arms" : "";
  },
  struck(T, o, A, p) {
    if (!OFFR.includes(p.type) && p.type !== "SPELL") return;
    o.eq = false;
    o.dropped = true;
    itemEvent(T, o, "dropped");
    return "Kick Scooter dropped";
  }
});
REG("Gloves", { immuneTest: tierImmune({ Wool: COLD }) });
REG("Socks", { immuneTest: tierImmune({ Wool: COLD }) });
REG("Footwear", {
  immuneTest: tierImmune({ Boots: /Caltrops/ }),
  equipBlock(st) {
    return clawFeet(st)
      ? "Footwear can't be worn with Clawed Feet or Padded Paws"
      : hasItem(st, "Roller Skates") || hasItem(st, "Jet Boots")
        ? "Footwear can't be worn with Roller Skates or Jet Boots"
        : "";
  }
});
REG("Wristwatch", { immune: ["Stop"] });
REG("Cape", {
  order: 5,
  manaCost(st, o, v) {
    const ts = curTraitSpell();
    if (ts && /^(Levitation|Flight)$/.test(ts.name) && (!st.roll.vs || st.roll.vs === TAB_ID(st))) return 0;
  },
  // grabbed by the cape: Evasion is disabled while any of their limbs is Bound (Levitation / Flight at 0 Mana is rule text)
  dice(st, o, D) {
    if (Object.values(st.bound || {}).some(Boolean) && D.EVA) {
      D.disabled.add("EVA");
      D.why.cape = "Cape: grabbed (Evasion disabled while Grappled)";
    }
  }
});
REG("Fake Nails", {
  order: 5,
  // not with Gloves (except Fingerless) or Lower Arm Armor
  equipBlock(st) {
    if (itemsNamed(st, "Gloves").some(g => !/Fingerless/.test(tierName(g))))
      return "Fake Nails can't be used with Gloves (except Fingerless)";
    return !st.simpleCloth &&
      (st.clothes || []).some(
        c => c.eq !== false && c.layer === "Armor" && Object.keys(c.parts || {}).some(p => /Lower Arm/.test(p))
      )
      ? "Fake Nails can't be used with Lower Arm Armor"
      : "";
  },
  // a Lewd Roll with their hands (no other body part picked) gives +5 to the opponent's Sensitivity Roll
  send(st, o, P) {
    const part = st.roll.part || "";
    if (P.type === "LEW" && (!part || /Arm/.test(part))) P.sensBonus = (P.sensBonus | 0) + 5;
  }
});
// the three pieces; each can be aimed at (Attack or Grapple: Destroyed or Removed) and is listed in o.lost once gone
const PASTY = [
  ["Right Nipple", "Chest", { SEN_N: 10 }],
  ["Left Nipple", "Chest", { SEN_N: 10 }],
  ["Pussy/Clit", "Genitalia", { SEN_P: 10, SEN_CT: 10 }]
];
REG("Pasties", {
  order: 5,
  // Nipples and Pussy / Clit stay Covered while worn (−10 Nipple / Clit Sensitivity is data); taken off or lost in battle,
  // those zones get +10 to Lewd Sensitivity Rolls for the rest of the battle
  caps(st, o, C) {
    const lost = o.lost || [];
    coverParts(
      C,
      ["Chest", "Genitalia"].filter(z => !PASTY.some(([n, zz]) => zz === z && lost.includes(n))),
      "Pasties"
    );
  },
  // a lost piece takes its −10 away too
  mods(st, o) {
    const lost = o.lost || [],
      L = [];
    if (lost.some(n => /Nipple/.test(n))) L.push(["SEN_N", 10, "Pasties (Nipple Pasty gone)"]);
    if (lost.includes("Pussy/Clit")) L.push(["SEN_CT", 10, "Pasties (Pussy/Clit Pasty gone)"]);
    return L;
  },
  itemTargets(st, o) {
    const lost = o.lost || [];
    return PASTY.filter(([n]) => !lost.includes(n)).map(([n]) => ({
      id: "pasty:" + o.id + ":" + n,
      label: n + " Pasty",
      pen: -20
    }));
  },
  itemTargetHit(st, o, p) {
    const m = /^pasty:([^:]+):(.+)$/.exec((p.item || {}).id || "");
    if (!m || m[1] !== o.id) return;
    const n = m[2],
      pc = PASTY.find(x => x[0] === n);
    if (!pc || (o.lost || []).includes(n)) return n + " Pasty is already gone";
    (o.lost = o.lost || []).push(n);
    if (st.cur.inBattle)
      addEffect(st, {
        name: "Pasties lost (" + n + ")",
        src: "Pasties",
        mods: pc[2],
        flags: { battleOnly: 1 },
        note: "Exposed: +10 to its Sensitivity Rolls until the end of the battle"
      });
    return (
      n +
      " Pasty " +
      (p.type === "GRA" ? "removed" : "destroyed") +
      ": exposed, +10 to its Sensitivity Rolls for the rest of the battle"
    );
  },
  unequip(st, o) {
    if (!st.cur.inBattle) return;
    addEffect(st, {
      name: "Pasties lost",
      src: "Pasties",
      mods: { SEN_N: 10, SEN_P: 10, SEN_CT: 10 },
      flags: { battleOnly: 1 },
      note: "Until the end of the battle"
    });
    return "Nipples, Pussy and Clit exposed: +10 to their Sensitivity Rolls for the rest of the battle";
  },
  dropped(st, o) {
    return REGS.Pasties.unequip(st, o);
  }
});

// ======================= COMBAT UTILITY (Item registry plan, phase 5) =======================
const nearTabs = st => TABS.filter(t => t !== st && rangeBetween(st, t) === "Near");
const firstCopy = (st, o) => itemsNamed(st, BYKEY[o.key].n)[0] === o; // "Does not stack": only one copy counts
const wears = (t, n) => wornList(t).some(([r]) => BYKEY[r.key] && BYKEY[r.key].n === n);
const allyOf = (a, b) => a !== b && isAlly(a, b);
const trueAll = (t, d) => {
  const c = computeFor(t);
  c.parts.forEach(p => {
    t.hp[p.n] = Math.max(0, c.hpOf(p.n) - d);
  });
};

// ---- Sustained Spell helpers and team items
// Cheer Gear (the group rule): Sustained Spells cost 1 AP each turn instead of Mana; Dropped or Destroyed, All Sustained Spells end
const cheerUpkeep = function (st, o, s) {
  if (st.cur.ap < 1) return sustainCancel(st, s.link, "no AP for " + itemName(o));
  st.cur.ap--;
  return s.name + " sustained by " + itemName(o) + " (−1 AP)";
};
const cheerLost = function (st, o) {
  return sustainCancel(st, null, itemName(o) + " lost") || undefined;
};
const CHEER = { upkeep: cheerUpkeep, dropped: cheerLost, destroyed: cheerLost };
// Headphones (Earwear) on: boosts Sensational Dancer, Battle Dancer and Whirlwind Dance (read by those records)
const headphonesOn = st =>
  !!st && st.items.some(o => o.eq && !o.dropped && BYKEY[o.key] && BYKEY[o.key].n === "Earwear" && (o.tier | 0) === 2);
// Megaphone: the listed voice special rolls reach everyone, allies and opponents alike (Command, Task, Triggered and Ronove: Dictate aren't rolls)
const MEGAPHONE = ["Sticks & Stones", "High-Pitched Shriek"];
const megaphoneOn = st =>
  !!st &&
  st.items.some(
    o => o.eq && !o.dropped && BYKEY[o.key] && BYKEY[o.key].n === "Megaphone"
  ); /* Debilitating Roar (an ability) reads it */
REG("Megaphone", {
  order: 20,
  orders: { targets: 20.05 },
  targets(st, o, L) {
    const sr = curSR();
    if (sr && MEGAPHONE.includes(sr.name)) return TABS.filter(t => t !== st);
  }
});
// Obedience Collar: anyone without Hypnotic Suggestion may order a Collared opponent (a d100, the suggestion table);
// a Hypnotic Suggestion owner uses the strengthened table through Hypnotic Suggestion itself; Spiral Pupils: a d200
REG("Obedience Collar", {
  order: 5,
  worn: { obedience: 1 },
  special: {
    roll: "CUR",
    noAP: 1,
    once: "turn",
    def: ["RES"],
    replace: 1,
    avail: () => TABS.some(t => t !== ST && !isAlly(t, ST) && collared(t)),
    ok: () => {
      const v = voiceBlock();
      if (v) return v;
      if (hasName(ST, "Hypnotic Suggestion")) return "Use Hypnotic Suggestion: the Collar strengthens it";
      const t = tabOf(ST.roll.vs);
      return t && collared(t) ? "" : "Order a Collared opponent";
    },
    dice: () => {
      const t = tabOf(ST.roll.vs);
      return t && spiralOn(ST, t) ? 200 : 100;
    },
    ui: () => hypnoUI(),
    info: () => ({ hypno: ST.roll.hypno | 0, hypnoCloth: ST.roll.hypnoCloth || "" }),
    land: p => hypnoLand(p, "Obedience Collar")
  }
});
REG("Foam Finger", Object.assign({ order: 5 }, CHEER));
REG("Banner", {
  order: 5,
  ...CHEER,
  // +1 AP for allies under any Sustained Spell its holder cast (one Banner counts)
  aura: {
    mods(owner, o, st) {
      if (!firstCopy(owner, o) || !allyOf(st, owner)) return;
      if (fxList(st).some(x => x.sus && x.sus.by === TAB_ID(owner)))
        return [["AP", 1, "Banner (" + tabName(owner) + ")"]];
    }
  }
});
REG("Spirit Stick", {
  order: 5,
  ...CHEER,
  // +20 Resistance for its holder and their allies; dropped, −20 Resistance for all of them for 2 turns
  mods(st, o) {
    if (firstCopy(st, o)) return [["RES", 20, "Spirit Stick"]];
  },
  aura: {
    mods(owner, o, st) {
      if (firstCopy(owner, o) && allyOf(st, owner)) return [["RES", 20, "Spirit Stick (" + tabName(owner) + ")"]];
    }
  },
  dropped(st, o) {
    [st].concat(TABS.filter(t => allyOf(t, st))).forEach(t => rollFx(t, "Spirit Stick dropped", { RES: -20 }, 2));
    return ["the team's spirits drop: −20 Resistance for 2 turns", cheerLost(st, o)].filter(Boolean).join(" · ");
  }
});
REG("Iron Bell", {
  // ends every Sustained Spell maintained by its user and all Near characters; their Spell cooldowns are cleared
  use: {
    cost: { AP: 1 },
    run(st) {
      const L = [st].concat(nearTabs(st));
      const out = L.map(t => {
        const x = sustainCancel(t, null, "Iron Bell");
        t.cur.fxCD = {};
        return x ? tabName(t) + ": " + x : "";
      }).filter(Boolean);
      return out.length ? out.join(" · ") : "no Sustained Spells to end; cooldowns cleared";
    }
  }
});
REG("Spiritual Object", {
  order: 5,
  // Minor and Moderate Combat Spells cost no Mana (its Elemental attunement is rule text)
  castCost(st, o, c) {
    if (!firstCopy(st, o)) return;
    const t = (st.roll.type || "").replace("SPELL:", "");
    if (t === "Minor" || t === "Moderate") return 0;
  }
});

// ---- Area tools
REG("Laser Pointer", {
  // Near characters with a Bestial Characteristic (not blindfolded) waste 1 AP unless their Resistance reaches 70
  use: {
    cost: { AP: 1 },
    run(st) {
      const L = nearTabs(st).filter(
        t =>
          t.chars.some(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].s === "Bestial") &&
          !wears(t, "Blindfold") &&
          !hasName(t, "Blind Savant")
      );
      return L.length
        ? L.map(t => {
            const r = rollTotal(t, "RES");
            if (r.total >= 70) return tabName(t) + " ignores it (Resistance " + r.total + ")";
            t.cur.ap = Math.max(0, (t.cur.ap | 0) - 1);
            return tabName(t) + " chases the dot (Resistance " + r.total + ", −1 AP)";
          }).join(" · ")
        : "nobody Near is drawn to it";
    }
  }
});
REG("Professional Camera", {
  // the flash: Dazzled on all Near characters; a Near Apparition takes 20% of its Max HP
  use: {
    cost: { AP: 2 },
    run(st) {
      const L = nearTabs(st);
      if (!L.length) return "nobody Near";
      return L.map(t => {
        let x = immuneTo(t, "Dazzled")
          ? tabName(t) + " is immune to Dazzled"
          : t.status.some(s => s.name === "Dazzled")
            ? tabName(t) + " already Dazzled"
            : (t.status.push({ name: "Dazzled", turns: (STATUS.Dazzled || {}).turns ?? null }),
              tabName(t) + " Dazzled");
        if (hasName(t, "Apparition") && (!st.roll.vs || st.roll.vs === TAB_ID(t))) {
          const c = computeFor(t),
            d = fl((c.totalHPmax || c.stats.HP) * 0.2);
          t.hp["Main Body"] = Math.max(0, c.hpOf("Main Body") - d);
          x += " (Apparition: −" + d + " HP)";
        }
        return x;
      }).join(" · ");
    }
  }
});
REG("Flashlight", {
  // cancels Umbrakinesis Sustained Spells on Near or Far characters (letting Apparitions be hit physically is rule text)
  use: {
    cost: { AP: 1 },
    run(st) {
      const out = [];
      TABS.filter(t => rangeBetween(st, t) !== "Distant").forEach(t =>
        fxList(t)
          .filter(x => x.sus && (E.find(e => e.n === x.sus.spell) || {}).g === "Umbrakinesis")
          .forEach(x => {
            fxEnd(t, x, "Flashlight");
            out.push(x.name + " on " + tabName(t));
          })
      );
      return out.length ? "ended: " + out.join(", ") : "no Umbrakinesis Spell in range";
    }
  }
});
const EMP_TECH = /High Tech/;
REG("EMP Ray", {
  // Near Opponents: Metallic Frame loses its Traits for a turn, Tool Conversion takes 5 True Damage on every body part,
  // their High Tech Items lose 5 OD (a Cellphone is wrecked); the other targets in its table are rule text
  use: {
    cost: { AP: 1 },
    run(st) {
      const L = nearTabs(st).filter(t => !allyOf(t, st));
      if (!L.length) return "no Near Opponent";
      return L.map(t => {
        const x = [];
        if (hasName(t, "Metallic Frame")) {
          addEffect(t, { name: "EMP: Traits disabled", src: "EMP Ray", turns: 1, flags: { traitsOff: 1 } });
          x.push("Traits disabled for 1 turn");
        }
        if (ownsAny(t, ["Tool Conversion: Robotification"])) {
          trueAll(t, 5);
          x.push("5 True Damage to every body part");
        }
        t.items
          .filter(
            o =>
              BYKEY[o.key] &&
              EMP_TECH.test(BYKEY[o.key].s || "") &&
              !(REGS[BYKEY[o.key].n] && REGS[BYKEY[o.key].n].item && REGS[BYKEY[o.key].n].item.empProof)
          )
          .forEach(o => {
            const mx = itemProps(BYKEY[o.key], o).od;
            if (/Cellphone/.test(BYKEY[o.key].n)) o.od = 0;
            else if (mx) o.od = Math.max(0, (o.od ?? mx) - 5);
            x.push(itemName(o) + " OD " + (o.od ?? "—"));
          });
        return tabName(t) + ": " + (x.join(", ") || "nothing electronic");
      }).join(" · ");
    }
  }
});
REG("Cross", {
  order: 5,
  // needs a Blessing; Near characters with the listed Characteristics, Magic Spell Traits or Curse Traits take 5 True Damage
  // × that count on every body part and their Sustained Spells end (being driven Far is rule text); once per turn.
  // Carried, it gives immunity to a summoned Demon's Authority (the Seals).
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if (!st.bc.some(b => BYKEY[b.key] && BYKEY[b.key].b === "Blessing" && !b.dis)) {
        note("The Cross needs its holder to be Blessed.");
        return false;
      }
      if (st.cur.crossTurn === st.cur.turn) {
        note("The Cross can be used once per turn.");
        return false;
      }
      st.cur.crossTurn = st.cur.turn;
      const out = nearTabs(st)
        .map(t => {
          if (entityOf(t) && !isAlly(t, st)) {
            t.cur.entity.gone = 1;
            return tabName(t) + " is banished";
          }
          const n = t.chars
            .concat(t.traits)
            .filter(
              x =>
                x.on !== false &&
                BYKEY[x.key] &&
                (CROSS_LIST.includes(BYKEY[x.key].n) ||
                  (BYKEY[x.key].b === "Magic" && /\bSpell\b/.test(BYKEY[x.key].meta || "")) ||
                  (BYKEY[x.key].b === "BCTrait" && /Curse/.test(BYKEY[x.key].g || "")))
            ).length;
          if (!n) return "";
          trueAll(t, 5 * n);
          const s = sustainCancel(t, null, "Cross");
          return tabName(t) + ": " + 5 * n + " True Damage to every body part" + (s ? " · " + s : "");
        })
        .filter(Boolean);
      return out.length ? out.join(" · ") : "nobody Near is affected";
    }
  },
  immuneTest(st, o, n) {
    return /^Seal: |Authority/.test(n);
  }
});
const CROSS_LIST = [
  "Perverted Thoughts",
  "Motionless Casting",
  "Surgical Precision",
  "Horny",
  "Serpentine Creature",
  "Undead",
  "Gemstone Host",
  "Utility Mage",
  "One Spell Pony",
  "Mana Barrier",
  "Mana Powered",
  "Prodigious Spellslinger",
  "Extra Extraordinary",
  "Perfect Miasma Control",
  "Magical Girl Transformation",
  "Carnal Mode Transformation",
  "Draconic Spirit",
  "Apparition",
  "Demonic",
  "Tarnished Heart",
  "Sin Embodiment",
  "Energy Blast",
  "Idol Love",
  "Polemokinesis",
  "Tainted",
  "Tool Conversion",
  "Otherworldly Entity",
  "Special Phenomenon Event Literalism Law (S.P.E.L.L) Creation"
];

// ---- Reactions
const MIRROR_TIERS = ["Minor", "Moderate", "Major", "Monumental", "Magnificent"];
REG("Mirror", {
  // 1 AP (this turn's or next turn's): an incoming Spell is reflected back at its caster if the Mirror can take its Tier,
  // otherwise the Mirror shatters. Its Max Spell Tier is picked on the item (it follows the Mirror's weight).
  itemUI: (st, o, i) =>
    `<label class="inline">Holds up to ${sel(`items.${i}.maxTier`, MIRROR_TIERS, o.maxTier || "Minor", 'style="width:auto"')}</label>`,
  reaction: {
    has: () => hasItem(ST, "Mirror"),
    when: p => (p.type === "SPELL" || !!p.textSpell) && p.textSpell !== "Unseen Hand",
    label: "Mirror (reflect, 1 AP)",
    run: p => {
      const o = itemsNamed(ST, "Mirror")[0];
      const ap = spendDTF();
      const tier = p.tier || "Minor";
      if (MIRROR_TIERS.indexOf(tier) > MIRROR_TIERS.indexOf(o.maxTier || "Minor")) {
        ST.items.splice(ST.items.indexOf(o), 1);
        return { txt: ap + " · the Mirror shatters (" + tier + " is too strong)" };
      }
      const A = tabOf(p.fromId);
      if (A) {
        const back = Object.assign({}, p, {
          id: uid(),
          fromId: TAB_ID(ST),
          from: tabName(ST),
          label: p.label + " (Mirrored)",
          done: [],
          tried: [],
          part: "Main Body",
          cloth: null,
          multi: false
        });
        (A.incoming = A.incoming || []).push(back);
      }
      return { negate: 1, txt: ap + " · reflected back" + (A ? " at " + tabName(A) : "") };
    }
  }
});
const GEMS_ELEM = {
  Sunstone: "Incendium",
  Amethyst: "Fulgur",
  Celestite: "Glacialis",
  Jade: "Terra",
  Kyanite: "Ventus",
  Aquamarine: "Nympha",
  Labradorite: "Sacratus",
  Opal: "Malignus"
};
REG("Unrefined Gemstone", {
  order: 5,
  // 1 AP: absorbs an incoming action imbued with its gem's Elemental (negated); charged, it halves the damage of that
  // Pure Elemental. Releasing the absorbed action is rule text.
  itemUI: (st, o, i) =>
    `<label class="inline">${sel(
      `items.${i}.gem`,
      Object.keys(GEMS_ELEM).map(g => [g, g + " (" + GEMS_ELEM[g] + ")"]),
      o.gem || "Sunstone",
      'style="width:auto"'
    )}</label>${o.charged ? '<span class="chip">charged</span>' : ""}`,
  reaction: {
    has: () => itemsNamed(ST, "Unrefined Gemstone").some(o => !o.charged),
    when: p => (p.imbue || []).length > 0,
    label: "Unrefined Gemstone (absorb, 1 AP)",
    run: p => {
      const o = itemsNamed(ST, "Unrefined Gemstone").find(
        o => !o.charged && (p.imbue || []).some(n => elemOf(n) === GEMS_ELEM[o.gem || "Sunstone"])
      );
      if (!o) return { txt: "no Gemstone of this Elemental" };
      ST.cur.ap = Math.max(0, ST.cur.ap - 1);
      o.charged = GEMS_ELEM[o.gem || "Sunstone"];
      return { negate: 1, txt: "absorbed " + o.charged + " · −1 AP" };
    }
  },
  damaged(st, o, r, p) {
    if (o.charged && (p.imbue || []).includes(o.charged + ": Pure")) {
      r.d = fl(r.d / 2);
      r.txt = (r.txt || "") + "Unrefined Gemstone halves " + o.charged + " · ";
    }
    return r;
  },
  orders: { damaged: 20.03 }
});
REG("Jet Boots", {
  equipBlock(st) {
    return hasItem(st, "Footwear") ? "Jet Boots can't be worn with Footwear" : "";
  },
  // while Airborne: one more Evasion Roll after a failed one, once per Opponent each turn
  reaction: {
    has: () => hasItem(ST, "Jet Boots") && ST.status.some(s => s.name === "Airborne"),
    when: p => (p.done || []).includes("EVA") && (ST.cur.jetBoots || {})[p.fromId] !== ST.cur.turn,
    label: "Jet Boots (another Evasion)",
    run: p => {
      (ST.cur.jetBoots = ST.cur.jetBoots || {})[p.fromId] = ST.cur.turn;
      p.done = p.done.filter(k => k !== "EVA");
      (ST.incoming = ST.incoming || []).includes(p) || ST.incoming.push(p);
      return { txt: "Evasion can be rolled again" };
    }
  }
});

// ---- Flight gear (the AP for changing position is rule text)
REG("Gravity Drive", {
  immuneTest(st, o, n, b, e) {
    return !!(e && e.g === "Gyrokinesis" && st.status.some(s => s.name === "Airborne"));
  }
});
REG("Magnetic Rise", {
  order: 5,
  item: { empProof: 1 },
  immuneTest(st, o, n, b, e) {
    return !!(e && e.g === "Magnokinesis" && st.status.some(s => s.name === "Airborne"));
  },
  moveCost(st, o, c) {
    return st.status.some(s => s.name === "Airborne") ? Math.max(0, c - 1) : c;
  }
});

// ---- Augmented Reality Visor: switched between modes for 1 AP (Use). Aim Assist: two Offensive rolls, the higher vs Far /
// Distant targets and the lower vs Near ones; Thermal: unaffected by stealth and invisibility. Scanner and X-Ray are rule text.
const VISOR = ["Off", "Scanner", "Aim Assist", "Thermal", "X-Ray"];
REG("Augmented Reality Visor", {
  order: 5,
  // X-Ray: can inflict Broken and Concussed
  physStatus(st, o, L, key) {
    if (key === "ATT" && o.mode2 === "X-Ray")
      return L.concat([
        { n: "Broken", src: "X-Ray" },
        { n: "Concussed", src: "X-Ray" }
      ]);
  },
  itemUI: (st, o, i) =>
    `<span class="muted">Mode: ${esc(o.mode2 || "Off")}</span><label class="inline">switch to ${sel(`items.${i}.next`, VISOR, o.next || "Aim Assist", 'style="width:auto"')}</label>`,
  use: {
    cost: { AP: 1 },
    run(st, o) {
      o.mode2 = o.next || "Aim Assist";
      return "Visor: " + o.mode2;
    }
  },
  raw(st, o, r, dice, type) {
    if (o.mode2 !== "Aim Assist" || !OFFR.includes(type)) return;
    const T = rollTargets()[0];
    if (!T || T === st) return;
    const r2 = rnd(dice),
      far = rangeBetween(st, T) !== "Near",
      v = far ? Math.max(r, r2) : Math.min(r, r2);
    return [v, "Aim Assist: " + r + " / " + r2 + ", the " + (far ? "higher" : "lower") + " counts"];
  },
  immuneTest(st, o, n) {
    return o.mode2 === "Thermal" && /^(Bael|Stealth|False Doll|Invisibility|Stalker Tentacle)/.test(n);
  }
});

// ---- The milk set: Pressure Tank stores Milk Jugs (MJ tracker) from its Suction Cups each turn while on; Milk Rifle's
// Attacks spend up to its limit as Extra Physical Damage
const TANK_MAX = { Light: 100, Medium: 200, Heavy: 400, Cumbersome: 800, Leaden: 1600 },
  RIFLE_MAX = { Feathery: 10, Light: 20, Medium: 40, Heavy: 80, Cumbersome: 160, Leaden: 320 };
const wPick = (i, o, key, L, def) =>
  `<label class="inline">Weight ${sel(`items.${i}.${key}`, L, o[key] || def, 'style="width:auto"')}</label>`;
// the Milk in a Pressure Tank (o.mj) is part of the owner's Milk Jugs; spending Milk empties tanks too (capped by the pool)
const tankMj = (st, o) => Math.min(o.mj | 0, trkGet(st, "mj"));
REG("Pressure Tank", {
  order: 5,
  itemUI: (st, o, i) =>
    wPick(i, o, "tw", Object.keys(TANK_MAX), "Light") +
    chk(`items.${i}.on2`, !!o.on2, "extracting") +
    `<span class="muted">${tankMj(st, o)} / ${TANK_MAX[o.tw || "Light"]} MJ</span>`,
  // extracting: the sprayed Milk goes into the tank, up to its size; full, extraction turns off
  milkStore(st, o, n, src) {
    if (!o.on2) return;
    const mx = TANK_MAX[o.tw || "Light"],
      have = tankMj(st, o),
      k = Math.min(n, mx - have);
    if (k <= 0) {
      o.on2 = false;
      return;
    }
    o.mj = have + k;
    mjGain(st, k, src);
    if (o.mj >= mx) o.on2 = false;
    return k + " MJ into the Pressure Tank" + (o.mj >= mx ? " (full: extraction off)" : "");
  },
  turnStart(st, o, notes) {
    if (o.mj) o.mj = tankMj(st, o);
    if (!o.on2) return;
    const cups = itemsNamed(st, "Suction Cups").length;
    if (!cups) return;
    for (let k = 0; k < cups && o.on2; k++) notes.push("Pressure Tank: " + sensAs(st, "N", 0, "Pressure Tank"));
  },
  // OD 0: the Milk inside is lost for good
  destroyed(st, o) {
    const n = tankMj(st, o);
    if (n) {
      mjSpend(st, n);
      o.mj = 0;
      return "the Pressure Tank's " + n + " MJ are lost";
    }
  }
});
REG("Milk Rifle", {
  order: 5,
  item: { weapon: 1 },
  itemUI: (st, o, i) =>
    wPick(i, o, "rw", Object.keys(RIFLE_MAX), "Feathery") +
    `<label class="inline">MJ per shot ${num(`items.${i}.mjShot`, o.mjShot | 0, "xs", 'min="0"')}</label>`,
  // the EPD of an Attack with it is the MJ spent (up to its limit; taken from the MJ tracker)
  itemEPD(st, o, ep, it) {
    if (it !== o) return;
    const n = Math.min(o.mjShot | 0, RIFLE_MAX[o.rw || "Feathery"], trkGet(st, "mj") | 0);
    return n;
  },
  offensiveRoll(st, o, key) {
    if (key !== "ATT" || st.roll.weapon !== o.id) return;
    const n = Math.min(o.mjShot | 0, RIFLE_MAX[o.rw || "Feathery"], trkGet(st, "mj") | 0);
    if (n) {
      trkAdd(st, "mj", -n);
      return " · Milk Rifle: −" + n + " MJ";
    }
  }
});

// ======================= SEALS OF ARS GOETIA (Item registry plan, phase 6) =======================
// Holding a Seal while summoning with Otherworldly Entity calls its Demon (entity.seal); its Authority is active while that
// Entity is present. Only the combat-relevant Authorities are automated (user decision); the rest stay rule text.
// An Authority doesn't reach anyone holding the same Seal or a Cross (immuneTo), nor a summoner with Balam.
const sealFull = s => (E.find(e => e.b === "Item" && e.n.startsWith("Seal: " + s + " ")) || {}).n || "Seal: " + s;
const demonOf = st => {
  const en = typeof entOf === "function" && entOf(st);
  return (en && en.cur.entity.seal) || "";
};
const sealOn = (st, o) => demonOf(st) === BYKEY[o.key].n;
const sealHits = (t, o) => !hasItem(t, BYKEY[o.key].n) && !immuneTo(t, BYKEY[o.key].n);
const anySeal = s => TABS.find(t => demonOf(t) === sealFull(s));
const foeOf = (a, b) => a !== b && !isAlly(a, b);
// the Demon's own events on summoning (Otherworldly Entity calls these): change the Entity, then act on the battle
function sealSummon(st, e) {
  const o = (st.items || []).find(x => itemActive(x) && /^Seal: /.test(BYKEY[x.key].n));
  if (!o) return "";
  const R = REGS[BYKEY[o.key].n];
  e.cur.entity.seal = BYKEY[o.key].n;
  if (R && typeof R.summon === "function") regSafe(R, "summon", () => R.summon(st, o, e));
  const t = R && typeof R.summoned === "function" ? regSafe(R, "summoned", () => R.summoned(st, o, e)) : "";
  return " · " + BYKEY[o.key].n.replace("Seal: ", "") + " answers" + (t ? ": " + t : "");
}

REG("Seal: Bael (True Invisibility)", {
  order: 5,
  rules: { freeMove: st => demonOf(st) === sealFull("Bael") }, // moves freely while Threatened / Surrounded
  // opponents the summoner targets defend with Evasion / Shield / Barrier on a d10
  send(st, o, P, t) {
    if (sealOn(st, o) && t && sealHits(t, o)) P.defDice = Object.assign({}, P.defDice, { EVA: 10, SHD: 10, BAR: 10 });
  },
  // True Invisibility: nobody can target the summoner
  always: {
    block(st) {
      const T = rollTargets().find(
        t =>
          t !== st &&
          demonOf(t) === sealFull("Bael") &&
          !hasItem(st, sealFull("Bael")) &&
          !immuneTo(st, sealFull("Bael"))
      );
      if (T) return ["True Invisibility", tabName(T) + " can't be targeted (Bael)"];
    }
  }
});
REG("Seal: Vassago (Truth Seeker)", {
  order: 5,
  immuneTest(st, o, n) {
    return (
      sealOn(st, o) &&
      /^(Bael|Void|False Doll|Rune Trap|Invisib|Unseen Danger|Doppelganger|Stealth|Devious Trap|Stalker Tentacle|Ambush|Concealed Surprise|Afterimage)/.test(
        n
      )
    );
  }
});
REG("Seal: Marbas (Reconstruction)", {
  order: 5,
  // Reconstruction: HP, CD and Items fully restored; Status Effects and roll penalties (not from Curses) removed
  summoned(st) {
    const c = computeFor(st);
    c.parts.forEach(p => {
      st.hp[p.n] = c.maxOf(p.n);
    });
    (st.clothes || []).forEach(cl => {
      for (const p in cl.parts) cl.parts[p].cd = cl.parts[p].max;
    });
    st.items.forEach(x => {
      const mx = itemProps(BYKEY[x.key], x).od;
      if (mx) x.od = mx;
    });
    st.status = [];
    st.temps = fxList(st).filter(x => !(NEG_TEMP(x) && !/Curse/i.test(x.src || "")));
    return "HP, CD and Items restored; Status Effects and penalties removed";
  }
});
REG("Seal: Barbatos (Beast Tamer)", {
  order: 5,
  // Beast Tamer: Bestial opponents can't damage the summoner; the summoner's damage and PP to them are doubled
  damaged(st, o, r, p) {
    const A = tabOf(p.fromId);
    if (
      sealOn(st, o) &&
      A &&
      A.chars.some(x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].s === "Bestial") &&
      r.d > 0
    ) {
      r.txt += "Barbatos: no damage from a Bestial opponent · ";
      r.d = 0;
    }
    return r;
  },
  orders: { damaged: 20.03 },
  send(st, o, P, t) {
    if (
      sealOn(st, o) &&
      t &&
      sealHits(t, o) &&
      t.chars.some(x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].s === "Bestial")
    ) {
      if (P.dmg) P.dmg *= 2;
      if (P.type === "LEW" || P.type === "VIO") P.ppX = (P.ppX || 1) * 2;
      if (P.dmg || P.ppX) P.label += " (Barbatos ×2)";
    }
  }
});
REG("Seal: Paimon (Subliminal Messaging)", {
  order: 5,
  // Subliminal Messaging: opponents roll Resistance on a d50 (Buer cancels it for its summoner)
  aura: {
    dice(owner, o, st, D) {
      if (sealOn(owner, o) && foeOf(st, owner) && sealHits(st, o) && demonOf(st) !== sealFull("Buer") && D.RES) {
        D.RES = 50;
        D.why.paimon = "Paimon: Resistance on a d50";
      }
    }
  }
});
REG("Seal: Buer (Mental Fortitude)", {
  order: 5,
  // Mental Fortitude: the summoner rolls Resistance on a d200 (unless an opponent's Paimon is active)
  dice(st, o, D) {
    if (sealOn(st, o) && !TABS.some(t => foeOf(t, st) && demonOf(t) === sealFull("Paimon")) && D.RES) {
      D.RES = 200;
      D.why.buer = "Buer: Resistance on a d200";
    }
  }
});
REG("Seal: Sitri (Naked Desire)", {
  order: 5,
  // Naked Desire: every character's clothing CD drops to 0 and their PP fills up
  summoned(st) {
    TABS.forEach(t => {
      if (t !== st && (hasItem(t, sealFull("Sitri")) || immuneTo(t, sealFull("Sitri")))) return;
      (t.clothes || []).forEach(cl => {
        for (const p in cl.parts) cl.parts[p].cd = 0;
      });
      t.cur.pp = computeFor(t).ppMax;
    });
    return "everyone's clothing CD 0 and PP full";
  }
});
REG("Seal: Beleth (Make Love Not War)", {
  order: 5,
  // Make Love Not War: nobody can make Offensive Rolls other than Lewd and Violate (Orgasm defeating them is rule text)
  always: {
    block(st) {
      const B = TABS.find(t => demonOf(t) === sealFull("Beleth"));
      if (!B || (st !== B && (hasItem(st, sealFull("Beleth")) || immuneTo(st, sealFull("Beleth"))))) return;
      const R = st.roll,
        k = R.type.startsWith("SR:")
          ? R.srRoll || (SR[R.type.slice(3)] || {}).roll
          : R.type.startsWith("SPELL")
            ? "ATT"
            : R.type;
      if (["ATT", "GRA", "CUR"].includes(k))
        return ["Make Love Not War", "Only Lewd and Violate Rolls while Beleth is summoned"];
    }
  }
});
REG("Seal: Leraje (Absolute Precision)", {
  order: 5,
  // Absolute Precision: one chosen Offensive Roll always rolls its maximum; in battle, changing it costs 1 AP (Use)
  itemUI: (st, o, i) =>
    st.cur.inBattle
      ? `<label class="inline">Max roll: ${esc(RNAME[o.fxArg || "ATT"])} · change to ${sel(
          `items.${i}.fxNext`,
          OFFR.map(r => [r, RNAME[r]]),
          o.fxNext || o.fxArg || "ATT",
          'style="width:auto"'
        )}</label>`
      : `<label class="inline">Max roll ${sel(
          `items.${i}.fxArg`,
          OFFR.map(r => [r, RNAME[r]]),
          o.fxArg || "ATT",
          'style="width:auto"'
        )}</label>`,
  use: {
    cost: o => (ST.cur.inBattle ? { AP: 1 } : {}),
    run(st, o) {
      const r = o.fxNext || o.fxArg || "ATT";
      if (r === (o.fxArg || "ATT")) {
        note("Pick a different roll first.");
        return false;
      }
      o.fxArg = r;
      return "Absolute Precision moved to " + RNAME[r];
    }
  },
  raw(st, o, r, dice, type) {
    if (sealOn(st, o) && type === (o.fxArg || "ATT") && r < dice) return [dice, "Leraje: maximum roll"];
  }
});
const PURSON_CAT = { Lowly: 1, Monstrous: 5, Devil: 10, Fiend: 15, Lord: 20 };
REG("Seal: Purson (Enochian)", {
  order: 5,
  // Enochian: once per turn, 0 AP, Unavoidable damage to every body part and equipped Item of one Near Opponent: 10 × Level / Enemy Category, max 200
  itemUI: (st, o, i) => {
    const L = TABS.filter(t => foeOf(t, st) && rangeBetween(st, t) === "Near");
    return L.length
      ? `<label class="inline">On ${sel(
          `items.${i}.to`,
          L.map(t => [TAB_ID(t), tabName(t)]),
          o.to || TAB_ID(L[0]),
          'style="width:auto"'
        )}</label>`
      : "";
  },
  use: {
    cost: {},
    run(st, o) {
      if (!sealOn(st, o)) {
        note("Purson isn't summoned.");
        return false;
      }
      if (st.cur.pursonTurn === st.cur.turn) {
        note("Enochian: once per turn.");
        return false;
      }
      if ((st.pen.Oral | 0) > 0 || fxFlag(st, "silenced")) {
        note("Enochian: not with the Mouth penetrated or Silenced.");
        return false;
      }
      const t = tabOf(o.to) || TABS.find(x => foeOf(x, st) && rangeBetween(st, x) === "Near");
      if (!t || !sealHits(t, o)) return false;
      st.cur.pursonTurn = st.cur.turn;
      const d = Math.min(200, 10 * (st.id.type === "Enemy" ? PURSON_CAT[st.enemy.cat] || 10 : st.lvl.level | 0 || 1));
      trueAll(t, d);
      t.items
        .filter(x => x.eq)
        .forEach(x => {
          const mx = itemProps(BYKEY[x.key], x).od;
          if (mx) x.od = Math.max(0, (x.od ?? mx) - d);
        });
      return "Enochian: " + d + " damage to every body part and equipped Item of " + tabName(t);
    }
  }
});
REG("Seal: Astaroth (Lethargy)", {
  order: 5,
  // Lethargy: opponents' actions cost double AP (0 becomes 1)
  aura: {
    apCost(owner, o, st, w) {
      if (sealOn(owner, o) && foeOf(st, owner) && sealHits(st, o)) return Math.max(1, (w | 0) * 2);
    }
  }
});
REG("Seal: Furfur (Tempest)", {
  order: 5,
  // Tempest: Far or Distant characters have their Evasion halved (Lead Weight, Apparition, Ventus are immune); the Lightning Bolt is rule text
  aura: {
    mods(owner, o, st) {
      if (
        sealOn(owner, o) &&
        rangeBetween(owner, st) !== "Near" &&
        sealHits(st, o) &&
        !["Lead Weight", "Apparition", "Ventus: Pure", "Ventus: Corrupted"].some(n => hasName(st, n)) &&
        !(st.items || []).some(x => x.charged === "Ventus")
      )
        return [["EVA/", 2, "Furfur: Tempest"]];
    }
  }
});
// Submerged's two immunity lists, as the rulebook gives them (an option of an entry counts only with that option); a Nympha-charged
// item stands for a Charged Aquamarine. Not read: Power Armor with an Enclosed Helmet (drowning)
const FOCALOR_BASE = [
  "Fuzzy Fluff: Slick",
  "Shiny Scales: Aquatic",
  "Plushy Plumage: Waterproof",
  "Slippery Slime",
  "Apparition",
  "Nympha: Pure",
  "Nympha: Corrupted"
];
const FOCALOR_DICE = FOCALOR_BASE.concat(["group:Gyrokinesis"]),
  FOCALOR_AIR = FOCALOR_BASE.concat([
    "Undead",
    "Avatar",
    "Metallic Frame",
    "Refined Automatonic Pacification Equipment (R.A.P.E)"
  ]);
const focalorAqua = st => (st.items || []).some(x => x.charged === "Nympha");
const focalorFree = st => ownsAny(st, FOCALOR_DICE) || focalorAqua(st);
const focalorDice = (st, D) => {
  if (focalorFree(st)) return;
  ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "STR"].forEach(k => {
    if (D[k] > 10) D[k] = 10;
  });
  D.why.focalor = "Focalor: Offensive / Evasion / Escape / Struggle on a d10";
};
const focalorDrown = (st, notes) => {
  if (ownsAny(st, FOCALOR_AIR) || focalorAqua(st)) return;
  const c = computeFor(st),
    d = fl((c.totalHPmax || c.stats.HP) * 0.2);
  st.hp["Main Body"] = Math.max(0, c.hpOf("Main Body") - d);
  notes.push("Focalor: drowning, Main Body −" + d + " HP");
};
REG("Seal: Focalor (Submerged)", {
  order: 5,
  // Submerged: everyone's Offensive / Evasion / Escape / Struggle on a d10 and 20% of Max Total HP lost each turn start (with the listed immunities)
  dice(st, o, D) {
    if (sealOn(st, o)) focalorDice(st, D);
  },
  // moving costs double the AP
  moveCost(st, o, c) {
    return sealOn(st, o) && !focalorFree(st) ? c * 2 : c;
  },
  aura: {
    dice(owner, o, st, D) {
      if (sealOn(owner, o) && sealHits(st, o)) focalorDice(st, D);
    },
    moveCost(owner, o, st, c) {
      return sealOn(owner, o) && sealHits(st, o) && !focalorFree(st) ? c * 2 : c;
    },
    turnStart(owner, o, st, notes) {
      if (sealOn(owner, o) && sealHits(st, o)) focalorDrown(st, notes);
    }
  },
  turnStart(st, o, notes) {
    if (sealOn(st, o)) focalorDrown(st, notes);
  }
});
REG("Seal: Vepar (Bell Toll)", {
  order: 5,
  // Bell Toll (2 AP): the marked Opponent is Defeated after 3 of their turns, even after Vepar leaves
  itemUI: (st, o, i) => {
    const L = TABS.filter(t => foeOf(t, st));
    return L.length
      ? `<label class="inline">Point at ${sel(
          `items.${i}.to`,
          L.map(t => [TAB_ID(t), tabName(t)]),
          o.to || TAB_ID(L[0]),
          'style="width:auto"'
        )}</label>`
      : "";
  },
  use: {
    cost: { AP: 2 },
    run(st, o) {
      if (!sealOn(st, o)) {
        note("Vepar isn't summoned.");
        return false;
      }
      const t = tabOf(o.to) || TABS.find(x => foeOf(x, st));
      if (!t || !sealHits(t, o)) return false;
      t.cur.bellToll = { at: (t.cur.turn | 0) + 3, by: TAB_ID(st) };
      return "Bell Toll: " + tabName(t) + " falls in 3 turns";
    }
  },
  // cancelled when the summoner is Defeated or no longer holds the Seal (destroyed or taken)
  always: {
    turnStart(st, notes) {
      const b = st.cur.bellToll;
      if (!b) return;
      const S = tabOf(b.by);
      if (!S || defeatedNow(S) || !hasItem(S, sealFull("Vepar"))) {
        delete st.cur.bellToll;
        notes.push("Bell Toll cancelled");
        return;
      }
      if ((st.cur.turn | 0) < b.at) return;
      delete st.cur.bellToll;
      st.hp["Main Body"] = 0;
      notes.push("Bell Toll: Defeated");
    }
  }
});
REG("Seal: Balam (Kingly Aura)", {
  order: 5,
  immuneTest(st, o, n) {
    return sealOn(st, o) && /^Seal: /.test(n);
  }
});
REG("Seal: Gremory (Captivated)", {
  order: 5,
  // Captivated: the summoner's Lewd and Violate Rolls can't be evaded or defended against
  send(st, o, P, t) {
    if (sealOn(st, o) && t && sealHits(t, o) && (P.type === "LEW" || P.type === "VIO")) {
      P.def = [];
      P.undodge = 1;
      P.label += " (Gremory: can't be defended)";
    }
  },
  // and Mana Barrier, Chastity Barrier and Shield Rolls are disabled for everyone it reaches
  // Wall, Block and Parry are disabled outright
  aura: {
    rxBlock(owner, o, st, n) {
      return sealOn(owner, o) && sealHits(st, o) && (n === "Block" || n === "Parry");
    },
    castBlock(owner, o, st) {
      const ts = curTraitSpell();
      if (sealOn(owner, o) && sealHits(st, o) && ts && ts.name === "Wall")
        return "Wall is disabled while Gremory is Active";
    },
    dice(owner, o, st, D) {
      if (!sealOn(owner, o) || !sealHits(st, o)) return;
      let n = 0;
      ["BAR", "CHA", "SHD"].forEach(k => {
        if (D[k]) {
          D.disabled.add(k);
          n++;
        }
      });
      if (n) D.why.gremory = "Gremory: Barriers and Shields disabled";
    }
  }
});
REG("Seal: Andras (Crippling Fear)", {
  order: 5,
  // Crippling Fear: characters Near the summoner have Heartache, Stunted, Vulnerable and Weakness
  aura: {
    turnStart(owner, o, st, notes) {
      if (!sealOn(owner, o) || rangeBetween(owner, st) !== "Near" || !sealHits(st, o)) return;
      const miss = VICTIM_FX.filter(n => !st.status.some(s => s.name === n));
      miss.forEach(n => st.status.push({ name: n, turns: 3, src: "Andras" }));
      if (miss.length) notes.push("Andras: " + miss.join(", "));
    }
  },
  summoned(st, o) {
    nearTabs(st)
      .filter(t => sealHits(t, o))
      .forEach(t =>
        VICTIM_FX.forEach(n => {
          if (!t.status.some(s => s.name === n)) t.status.push({ name: n, turns: 3, src: "Andras" });
        })
      );
    return "Crippling Fear on everyone Near";
  }
});
REG("Seal: Phenex (Once More)", {
  order: 5,
  // Once More: defeated allies get their HP back in full
  summoned(st) {
    const L = TABS.filter(t => t !== st && isAlly(t, st) && computeFor(t).hpOf("Main Body") <= 0);
    L.forEach(t => {
      const c = computeFor(t);
      c.parts.forEach(p => {
        t.hp[p.n] = c.maxOf(p.n);
      });
    });
    return L.length ? L.map(tabName).join(", ") + " restored" : "no defeated ally";
  }
});
REG("Seal: Cimeies (Built For War)", {
  order: 5,
  // Built For War: the summoner's Base Physical Damage + the Demon's Physical Damage
  mods(st, o) {
    if (sealOn(st, o)) return [["BPD", entOf(st).cur.entity.phys | 0, "Cimeies: Built For War"]];
  }
});
REG("Seal: Andromalius (Judgment)", {
  order: 5,
  // Judgment (1 AP): True Damage (positive Corruption) or healing (negative) of Corruption × 2 on every body part of one character
  itemUI: (st, o, i) =>
    `<label class="inline">Judge ${sel(
      `items.${i}.to`,
      TABS.map(t => [TAB_ID(t), tabName(t)]),
      o.to || TAB_ID(st),
      'style="width:auto"'
    )}</label>`,
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if (!sealOn(st, o)) {
        note("Andromalius isn't summoned.");
        return false;
      }
      const t = tabOf(o.to) || st;
      if (t !== st && !sealHits(t, o)) return false;
      const c = computeFor(t),
        v = (c.corr | 0) * 2;
      if (!v) return tabName(t) + ": Corruption 0, nothing happens";
      c.parts.forEach(p => {
        t.hp[p.n] = Math.max(0, Math.min(c.maxOf(p.n), c.hpOf(p.n) - v));
      });
      return (
        "Judgment on " + tabName(t) + ": " + (v > 0 ? v + " True Damage" : -v + " HP healed") + " on every body part"
      );
    }
  }
});
REG("Seal: Orobas (Faithful)", {
  order: 5,
  summon(st, o, e) {
    e.cur.entity.turns *= 2;
  }
});
REG("Seal: Marchosias (Loyalty of the Fallen)", {
  order: 5,
  summon(st, o, e) {
    e.cur.entity.phys *= 2;
    e.cur.entity.spell *= 2;
  }
});

// ======================= FOLLOW-UPS (after the Item plan: open Items and partial effects) =======================
const clawFeet = st => {
  const o = recOf(st, "Dangerous Claws");
  return !!(o && /Feet/.test((tierOf(BYKEY[o.key], o, 1) || [""])[0])) || hasName(st, "Padded Paws");
};
const airborne = st => st.status.some(s => s.name === "Airborne");
REG("Animal Gear", {
  order: 5,
  // on a leg it doesn't stop them moving, but changing position costs +1 AP
  applied: {
    moveCost(w, r, by, c) {
      return /Leg/.test(r.part || r.slot || "") ? c + 1 : c;
    }
  }
});
REG("Jetpack", {
  order: 5,
  // +2 AP for changing position while Airborne (read as the move costing 2 AP less); not for Winged characters
  equipBlock(st) {
    return hasName(st, "Wondrous Wings") ? "A Jetpack can't be worn by Winged characters" : "";
  },
  moveCost(st, o, c) {
    return airborne(st) ? Math.max(0, c - 2) : c;
  }
});
REG("Lube", {
  order: 5,
  // stacks up to three times: +10 Violate per application while it is used (the first is its toggle)
  itemUI: (st, o, i) =>
    `<label class="inline">Applications ${sel(
      `items.${i}.stk`,
      [
        [1, "1"],
        [2, "2"],
        [3, "3"]
      ],
      Math.max(1, o.stk | 0),
      'style="width:auto"'
    )}</label>`,
  mods(st, o) {
    const k = Math.max(1, o.stk | 0);
    if (k > 1 && usingIt(o)) return [["VIO", 10 * (k - 1), "Lube ×" + k]];
  }
});
const PLUG_SIZE = { Feathery: 1, Light: 2, Medium: 4, Heavy: 8, Cumbersome: 16, Leaden: 32 };
REG("Silicone Butt Plug", {
  order: 5,
  // inserting or pulling it out: an Ass Sensitivity Roll with its size's modifier (the Violate penalty is rule text)
  peUI: (st, r, j) =>
    `<label class="inline">Size ${sel(`peApplied.${j}.size`, Object.keys(PLUG_SIZE), r.size || "Feathery", 'style="width:auto"')}</label>`,
  applied: {
    placed(w, r) {
      return "inserted: " + sensAs(w, "A", PLUG_SIZE[r.size || "Feathery"], "Silicone Butt Plug");
    },
    removed(w, r) {
      return "pulled out: " + sensAs(w, "A", PLUG_SIZE[r.size || "Feathery"], "Silicone Butt Plug");
    }
  }
});
REG("Cufflink", {
  order: 5,
  // can't be aimed at with Attacks (it can still be taken)
  item: { noAim: 1 },
  // attached to a coat or jacket (an Outerwear / Overwear piece with Lower Arms, one Cufflink per piece): that piece's Max Lower Arm CD is doubled (effMax)
  itemUI: (st, o, i) => {
    const L = (st.clothes || []).filter(
      c =>
        /Outerwear|Overwear/.test(c.layer || "") &&
        Object.keys(c.parts || {}).some(p => /Lower Arm/.test(p)) &&
        (!c.cuffed || c.cuffed === o.id)
    );
    return L.length
      ? `<label class="inline">On ${sel(`items.${i}.cuffFor`, [["", "—"]].concat(L.map(c => [c.id, c.name])), o.cuffFor || "", 'style="width:auto"')}</label>`
      : '<span class="muted">no clothing with Lower Arms</span>';
  },
  sync(st, o) {
    (st.clothes || []).forEach(c => {
      if (c.cuffed === o.id && c.id !== o.cuffFor) delete c.cuffed;
      if (c.id === o.cuffFor) c.cuffed = o.id;
    });
  },
  unequip(st, o) {
    (st.clothes || []).forEach(c => {
      if (c.cuffed === o.id) delete c.cuffed;
    });
  },
  dropped(st, o) {
    REGS.Cufflink.unequip(st, o);
  }
});
REG("T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)", {
  order: 5,
  // the beam: a Grapple of 70 at any range, Bound Roll Strength 70 (pulling closer is rule text)
  special: { roll: "GRA", anyRange: 1, noMods: 1, label: "T.I.E.D.U.P beam", info: () => ({ bstr: 70, beam: 1 }) },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const L = TABS.filter(
        t =>
          t !== st &&
          Object.values(t.boundBy || {}).some(b => b && b.by === TAB_ID(st)) &&
          rangeBetween(st, t) !== "Near"
      );
      const t = L[0];
      if (!t) return "no one held by the beam at range";
      return tabName(t) + " pulled to " + pullStep(st, t);
    }
  },
  raw(st, o, r, dice, type) {
    if (st.roll.type === "SR:" + BYKEY[o.key].n) return [70, "T.I.E.D.U.P beam: Grapple 70"];
  }
});
REG("D.R.A.I.N (Detain Remove Analyze Isolate Negate)", {
  order: 5,
  // the ray (2 AP, Roll Strength 70): unless they resist with Resistance 70+, the Opponent starts Lactating and is drained
  // for the rest of the battle: a Breast Sensitivity Roll (−10) after each physical Attack, a Nipple one (−10) after each
  // Spell. The random Special Status Effects on low rolls are rule text.
  itemUI: (st, o, i) => {
    const L = TABS.filter(t => t !== st && !isAlly(t, st));
    return L.length
      ? `<label class="inline">At ${sel(
          `items.${i}.to`,
          L.map(t => [TAB_ID(t), tabName(t)]),
          o.to || TAB_ID(L[0]),
          'style="width:auto"'
        )}</label>`
      : "";
  },
  use: {
    cost: { AP: 2 },
    run(st, o) {
      const t = tabOf(o.to) || TABS.find(x => x !== st && !isAlly(x, st));
      if (!t) return false;
      if (hasName(t, "Mundane")) return tabName(t) + " is immune (Mundane)";
      const r = rollTotal(t, "RES");
      if (r.total >= 70) return tabName(t) + " resists (Resistance " + r.total + ")";
      lactCause(t, "D.R.A.I.N");
      addEffect(t, {
        name: "D.R.A.I.N",
        src: tabName(st),
        unique: 1,
        turns: null,
        flags: { drain: 1 },
        note: "Milk sprays after every Attack and Spell until the battle ends"
      });
      return tabName(t) + " is drained (Resistance " + r.total + ")";
    }
  },
  always: {
    afterRoll(st, res) {
      if (!fxNamed(st, "D.R.A.I.N")) return;
      const t = st.roll.type || "";
      if (t.startsWith("SPELL") || t.startsWith("TSPELL")) log("D.R.A.I.N", sensAs(st, "N", -10, "D.R.A.I.N"));
      else if (["ATT", "GRA", "LEW", "VIO"].includes(t)) log("D.R.A.I.N", sensAs(st, "B", -10, "D.R.A.I.N"));
    },
    battleEnd(st) {
      const e = fxNamed(st, "D.R.A.I.N");
      if (e) removeEffect(st, e.id);
    }
  }
});

REG("Pom Pom", {
  order: 5,
  ...CHEER,
  // with a Pom Pom on every Arm and Tentacle, the same Sustained Spell can be cast twice (effects.js fxCastBlock)
  rules: { sustainTwice: 1 }
});
function sustainTwiceReady(st) {
  const limbs = computeFor(st).parts.filter(p => /Arm|Tentacle/.test(p.n)).length;
  return limbs > 0 && itemCount(st, "Pom Pom") >= limbs;
}
REG("Cursed Dildo", {
  order: 5,
  // on penetration: a random Curse from the wearer's wish-list (Favored Curses) at a d100 Strength, or that Curse's Forced
  // Activation if they already have it; their other Curses +5. The new Curse goes with the dildo unless they Orgasm or Ejaculate.
  applied: {
    placed(w, r) {
      const all = E.filter(e => e.b === "Curse");
      const fav = (w.favored || "")
        .split(/\n/)
        .map(s => s.trim().toLowerCase())
        .filter(Boolean)
        .map(n => all.find(e => e.n.toLowerCase() === n))
        .filter(Boolean);
      w.bc
        .filter(o => BYKEY[o.key] && BYKEY[o.key].b === "Curse")
        .forEach(o => {
          o.str = Math.min(100, (o.str | 0) + 5);
        });
      if (!fav.length) return "no Favored Curses listed: pick the Curse by hand (other Curses +5)";
      const e = fav[rnd(fav.length) - 1];
      if (w.bc.some(o => o.key === e.key))
        return e.n + ": Forced Activation · " + (curseForced(w, e.n, {}) || "apply it by hand");
      const s = rnd(100);
      w.bc.push({
        id: uid(),
        key: e.key,
        tier: 0,
        tier2: 0,
        v: 0,
        k: {},
        c: {},
        on: true,
        str: s,
        s: {},
        loc: "Main Body",
        cursedDildo: r.id
      });
      r.keep = 0;
      return e.n + " at Strength " + s + " (other Curses +5)";
    },
    orgasm(w, r) {
      r.keep = 1;
    },
    ejac(w, r) {
      r.keep = 1;
    },
    removed(w, r) {
      if (r.keep) {
        w.bc.forEach(o => {
          if (o.cursedDildo === r.id) delete o.cursedDildo;
        });
        return "the Curse stays (they climaxed)";
      }
      const n = w.bc.length;
      w.bc = w.bc.filter(o => o.cursedDildo !== r.id);
      return n > w.bc.length ? "its Curse leaves with it" : "";
    }
  }
});
// several body parts bound by one piece: placing binds them (Bound Roll Strength = its Roll Strength), removing frees them
function peBindParts(w, r, re) {
  const L = computeFor(w)
    .parts.map(p => p.n)
    .filter(n => re.test(n));
  w.boundStr = w.boundStr || {};
  L.forEach(p => {
    w.bound[p] = true;
    w.boundStr[p] = peStr(r);
  });
  r.boundParts = L;
  return L.length ? L.join(", ") + " Bound" : "nothing to bind";
}
function peFreeParts(w, r) {
  (r.boundParts || []).forEach(p => {
    delete w.bound[p];
    if (w.boundStr) delete w.boundStr[p];
  });
  return (r.boundParts || []).length ? "freed: " + r.boundParts.join(", ") : "";
}
REG("Titanium Carbon Fiber Net", {
  order: 5,
  // every limb at once, Non-Human ones too (four simultaneous Escape Rolls are rule text)
  applied: {
    placed(w, r) {
      return peBindParts(w, r, /Arm|Leg|Tail|Tentacle|Wing|Snake/);
    },
    removed(w, r) {
      return peFreeParts(w, r);
    },
    escNeed() {
      return 4;
    }
  }
});
REG("Bodysack", {
  order: 5,
  // over the top half (Head, Arms, Wings, Horns) or the bottom half (Legs, Snake Body, Tails); stuffing them in fully is rule text
  peUI: (st, r, j) =>
    `<label class="inline">Half ${sel(
      `peApplied.${j}.half`,
      [
        ["Top", "Top half"],
        ["Bottom", "Bottom half"]
      ],
      r.half || "Top",
      'style="width:auto"'
    )}</label>`,
  applied: {
    placed(w, r) {
      return peBindParts(w, r, (r.half || "Top") === "Top" ? /Head|Arm|Wing|Horn/ : /Leg|Snake|Tail/);
    },
    removed(w, r) {
      return peFreeParts(w, r);
    },
    escNeed(w, r) {
      return r.full ? 4 : 2;
    }
  },
  // the one who placed it spends 2 AP to stuff them in fully: every body part Bound
  peActions: {
    "Stuff in fully (2 AP)": (w, r) => {
      if (r.full) return "already stuffed in fully";
      const A = r.by && tabOf(r.by);
      if (A && auto("abilityCost")) {
        if ((A.cur.ap | 0) < 2) {
          note(tabName(A) + " needs 2 AP.");
          return "";
        }
        A.cur.ap -= 2;
      }
      r.full = 1;
      peFreeParts(w, r);
      return "stuffed in fully: " + peBindParts(w, r, /./) + " (four Escapes in one turn to get out)";
    }
  }
});
// Rope and Steel Chains: with any Arm or Leg already Bound, or with Evasion disabled, they restrain every Arm and Leg (Evasion
// disabled); otherwise the limb they are placed on. The lasso (Use, 1 AP): bind one limb of a Near character, or pull a Far one
// Near with Knock Down (not Lead Weight; one with BPD at least theirs may pull back instead)
const ROPE_LIMB = /Arm|Leg/;
const ropeApplied = nm => ({
  placed(w, r) {
    const all =
      Object.keys(w.bound || {}).some(p => w.bound[p] && ROPE_LIMB.test(p)) || computeFor(w).dice.disabled.has("EVA");
    return all ? peBindParts(w, r, ROPE_LIMB) + " (Evasion disabled)" : peBindParts(w, r, { test: p => p === r.part });
  },
  removed(w, r) {
    return peFreeParts(w, r);
  },
  dice(w, r, by, D) {
    if ((r.boundParts || []).length > 1 && D.EVA) {
      D.disabled.add("EVA");
      D.why.rope = nm + ": every limb restrained, Evasion disabled";
    }
  }
});
const lassoUI = (st, o, i) => {
  const L = TABS.filter(t => foeOf(t, st) && rangeBetween(st, t) !== "Distant");
  return L.length
    ? `<label class="inline">Lasso ${sel(
        `items.${i}.to`,
        L.map(t => [TAB_ID(t), tabName(t) + " (" + rangeBetween(st, t) + ")"]),
        o.to || TAB_ID(L[0]),
        'style="width:auto"'
      )}</label>`
    : "";
};
function lassoUse(st, o) {
  const t = o.to && tabOf(o.to);
  if (!t || t === st) {
    note("Pick who to lasso.");
    return false;
  }
  const rg = rangeBetween(st, t);
  if (rg === "Near") {
    const c = computeFor(t),
      part = c.parts.find(p => ROPE_LIMB.test(p.n) && !t.bound[p.n]);
    if (!part) return tabName(t) + " has no free limb to bind";
    return pePlaceOn(st, t, o, { type: "GRA", at: part.n, zone: "" });
  }
  if (rg !== "Far") return tabName(t) + " is too far";
  if (hasName(t, "Lead Weight")) return tabName(t) + " (Lead Weight) can't be pulled";
  if ((computeFor(t).stats.BPD | 0) >= (computeFor(st).stats.BPD | 0))
    note(tabName(t) + "'s BPD is at least theirs: they may pull " + tabName(st) + " instead (1 AP).");
  const g = groupOf(st);
  if (g) placeIn(t, g.id);
  let kd = "";
  if (!immuneTo(t, "Knock Down") && !t.status.some(s => s.name === "Knock Down")) {
    t.status.push({ name: "Knock Down", turns: (STATUS["Knock Down"] || {}).turns ?? null });
    statusHook(t, "Knock Down");
    kd = ", Knock Down";
  }
  return tabName(t) + " pulled Near" + kd;
}
REG("Rope", {
  order: 5,
  itemUI: lassoUI,
  use: { cost: { AP: 1 }, run: (st, o) => lassoUse(st, o) },
  applied: ropeApplied("Rope")
});
REG("Steel Chains", {
  order: 5,
  mods(st, o) {
    return [["GRA", -20, "Steel Chains (unwieldy)"]];
  },
  itemUI: lassoUI,
  use: { cost: { AP: 1 }, run: (st, o) => lassoUse(st, o) },
  applied: ropeApplied("Steel Chains")
});
