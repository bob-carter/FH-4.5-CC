REG("Tainted", {
  order: 30,
  sync(st, o) {
    brandSync(st, o, "Curse");
  },
  // the Associated Trait of each Branded Curse whose body part has HP, without TP
  boosts: {
    grant: st =>
      (st.bc || [])
        .filter(x => x.branded && !x.dis && BYKEY[x.key] && BYKEY[x.key].b === "Curse" && BYKEY[x.key].trait)
        .map(x => BYKEY[x.key].trait),
    traits: {}
  },
  bcRowUI(st, o, i, row, e) {
    if (e.b === "Curse")
      return `<div class="tiny" style="margin-top:3px">${chk("bc." + i + ".branded", !!row.branded, "Branded (Tainted: Strength 50, permanent)")}</div>`;
  }
});
const VIRTUE = ["Humility", "Chastity", "Temperance", "Charity", "Diligence", "Patience", "Kindness"];
// Refined Gold (Improved): "Can pick a Second Virtue" / "Can pick a Second Sin": the Second effect picker (o.tierB, boosts.js
// secondOK); embHas reads both picks
const embSecondOK = (st, e) => !!e && (e.n === "Virtue Embodiment" || e.n === "Sin Embodiment") && refinedRaw(st, e.n);
function embHas(st, o, i) {
  if (!o) return false;
  if ((o.tier | 0) === i) return true;
  return o.tierB !== undefined && o.tierB !== "" && o.tierB !== null && +o.tierB === i && embSecondOK(st, BYKEY[o.key]);
}
const virtueHas = (st, i) => embHas(st, recOf(st, "Virtue Embodiment"), i);
const sinHas = (st, i) => embHas(st, recOf(st, "Sin Embodiment"), i);
const virtueOf = st => {
  const o = recOf(st, "Virtue Embodiment");
  return o ? o.tier | 0 : -1;
};
const temperanceOn = () => TABS.some(t => virtueHas(t, 2) && t.cur.inBattle);
const CAT_RANK = Object.keys(ENEMY);
function aboveOf(a, b) {
  const ea = a.id.type === "Enemy",
    eb = b.id.type === "Enemy";
  if (ea && eb) return CAT_RANK.indexOf(a.enemy.cat) > CAT_RANK.indexOf(b.enemy.cat);
  if (!ea && !eb) return (a.lvl.level | 0) > (b.lvl.level | 0);
  return false;
}
const TOX = [
  "Toxic Trip",
  "Mana Madness",
  "Primrose Path",
  "Dulled Desire",
  "Bone Brittle",
  "Anticoagulant Agent",
  "Simulated Slumber",
  "Numbed Nerves",
  "Heavenway High"
];
const TOX_MAX = [5, 5, 4, 4, 3, 3, 2, 2, 1],
  TOX_ENEMY = { Lowly: 3, Monstrous: 4, Devil: 5, Fiend: 6, Lord: 7 },
  TOX_LATER = [2, 3, 4, 5, 8];
const toxOf = st => {
  const o = soulRec(st, "Toxicology"); // their own, or an item's (Endow / Gift)
  return o ? o.tier | 0 : -1;
};
const toxMax = st =>
  endowOn(st, "Toxicology")
    ? 3 // Endow: always 3 uses
    : rankOf(st).id.type === "Enemy"
      ? TOX_ENEMY[rankOf(st).enemy.cat] || 3
      : (TOX_MAX[toxOf(st)] || 1) + fl((charLv(st, "Toxicology") - 1) / 2);
function toxEligible() {
  const R = ST.roll,
    t = R.type;
  if (!["ATT", "GRA", "LEW", "VIO"].includes(t) || curTraitSpell()) return false;
  if (R.weapon && t === "ATT") return true;
  const p = R.part || "";
  if (hasName(ST, "Amorphous Blob")) return true;
  if (hasName(ST, "Undead") && (t === "ATT" || t === "VIO")) return true;
  return (
    (/Tail/.test(p) && (hasName(ST, "Prehensile Tail") || hasName(ST, "Multi-Tailed"))) ||
    (/Tongue/.test(p) && hasName(ST, "Beast Tongue")) ||
    (/Head|Mouth|Fang/.test(p) && hasName(ST, "Sharp Fangs")) ||
    (/Arm|Leg|Claw/.test(p) && hasName(ST, "Dangerous Claws")) ||
    (/Head|Mouth|Pussy|Cock/.test(p) && hasName(ST, "Shinobi No Jutsu"))
  );
}
function toxApply(t, by, n, total) {
  const i = TOX.indexOf(n);
  if (i < 0) return "";
  if (masteryOn(t, "Toxicology") && TOX[toxOf(t)] === n)
    return tabName(t) + " is immune to " + n + " (Toxicology, Mastery)";
  {
    const cy = cyImmune(t, n);
    if (cy) return tabName(t) + " is immune to " + n + " (" + cy + ")";
    const im = immuneTo(t, "Toxicology");
    if (im) return tabName(t) + " is immune to Toxicology (" + im + ")";
    const it = fxList(t).find(e => (e.immune || []).includes("Toxin: " + n));
    if (it) return tabName(t) + " is immune to " + n + " (" + it.name + ")";
  }
  const nm = "Toxin: " + n;
  const old = fxNamed(t, nm);
  if (old && (i === 0 || i === 1)) {
    old.stack = (old.stack | 0) + 1;
    old.note = n + " ×" + old.stack;
    return tabName(t) + ": " + n + " stacks (×" + old.stack + ")";
  }
  if (old) return tabName(t) + " already has " + n;
  const def = { name: nm, src: tabName(by), flags: { toxin: n, str: total | 0, battleOnly: 1 }, stack: 1, note: "" };
  if (i === 0) def.note = "−10% Max HP to the Main Body each turn (stacks)";
  if (i === 1) def.note = "−10% Max Mana each turn (stacks)";
  if (TOX_LATER.includes(i)) {
    def.flags.later = 1;
    def.note = "Takes effect at the start of their next turn unless purged";
  }
  if (i === 6) {
    def.dis = ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "RES", "BAR", "SHD"];
    def.flags.sleep = 1;
    def.note = "Asleep: only Struggle and Sensitivity Rolls; 5+ damage wakes them";
  }
  if (i === 7) {
    def.dis = ["EVA"];
    def.flags.noAPtox = 1;
    def.note = "Can't Evade or spend AP";
  }
  const e = addEffect(t, def);
  if (!e) return tabName(t) + " resists " + n;
  t.prompts.push({
    id: uid(),
    title: "Toxin: " + n,
    text: "Struggle Roll higher than " + (total | 0) + " (once per turn) to purge it.",
    btns: [
      { label: "Roll Struggle", fn: "toxStruggle", arg: e.id, cls: "alt" },
      { label: "Not now", fn: "none" }
    ]
  });
  return tabName(t) + ": " + n + " inflicted";
}
function toxStruggle(id) {
  const e = fxList(ST).find(x => x.id === id);
  if (!e) return;
  if (e.tried === ST.cur.turn) {
    note("Already tried this turn.");
    return;
  }
  e.tried = ST.cur.turn;
  const r = rollTotal(ST, "STR");
  if (r.total > e.flags.str) {
    removeEffect(ST, e.id);
    log("Toxin purged", e.flags.toxin + ": Struggle " + r.total + " > " + e.flags.str);
  } else log("Toxin holds", e.flags.toxin + ": Struggle " + r.total + " ≤ " + e.flags.str);
}
// Talisman User: per-tier stock (refilled on a Rest), no Mana; a Single Spell uses 1 Talisman, AOE 2, Omni 4
const TAL_T = ["Minor", "Moderate", "Major", "Monumental", "Magnificent"],
  TAL_BASE = [25, 20, 15, 10, 5],
  TAL_UP = [5, 4, 3, 2, 1],
  TAL_CAT = { Lowly: 1, Monstrous: 2, Devil: 3, Fiend: 4, Lord: 5 };
const talMax = (st, t) => {
  const j = TAL_T.indexOf(t);
  return rankOf(st).id.type === "Enemy"
    ? TAL_BASE[j] * (TAL_CAT[rankOf(st).enemy.cat] || 1)
    : TAL_BASE[j] + TAL_UP[j] * Math.max(0, charLv(st, "Talisman User") - 1);
};
const talNeed = st => {
  const ts = curTraitSpell(),
    tp = ts ? tsType(ts) : st.roll.spType || "Single";
  return { Single: 1, AOE: 2, Omni: 4 }[tp] || 1;
};
// the Spell Tier the current cast uses (a Combat Spell, or a Trait Spell's tier)
const talTier = st => {
  const t = st.roll.type || "";
  if (t.startsWith("SPELL:")) return t.slice(6);
  const ts = curTraitSpell();
  return ts ? tsTier(ts) : "Minor";
};
const TAL_STR = [20, 40, 60, 80, 100];
// the Mana Cost of one Talisman of a tier (what doubling pays per Talisman)
const talMana = tier => pkCost(tier, "Single", "Normal", 0);
// Chastity Talisman (trk chast: {str, loc, half}): True Damage it deals by Strength band; degradation by the challenging roll
const CTAL_DMG = s => 2 * Math.max(1, Math.min(10, Math.ceil(s / 20))),
  CTAL_DEG = r => 4 * Math.max(1, Math.min(5, Math.ceil(r / 20)));
const CTAL_ZONES = { Genitalia: ["P", "CT", "CK"], Nipples: ["N"] };
const ctalOf = st => {
  const c = trk(st).chast;
  return c && c.str > 0 ? c : null;
};
function ctalTrue(A, part, d) {
  if (!A) return "";
  const c = computeFor(A),
    p = c.parts.some(x => x.n === part) ? part : "Main Body";
  A.hp[p] = Math.max(0, c.hpOf(p) - d);
  return tabName(A) + "'s " + p + " −" + d + " True Damage";
}
// Talismans are Unique Held Items: cur.talEq {limb: {tier: number}} are the ones Equipped (part of the stock). "Multiple Talismans can be
// Equipped to the Same Limb. This will allow them to be Combined", so a Spell takes its whole set from one Limb
const talEq = st => st.cur.talEq || {};
const talEqN = (st, t) => Object.values(talEq(st)).reduce((a, x) => a + (x[t] | 0), 0);
const talSum = x => TAL_T.reduce((a, t) => a + (x[t] | 0), 0);
const talLimb = (st, t, n) => Object.keys(talEq(st)).find(l => (talEq(st)[l][t] | 0) >= n) || "";
// the Limbs that can take Talismans: any that holds Items, not Bound, with nothing else in it
const talLimbs = st =>
  heldLimbs(st, computeFor(st)).filter(
    l => !(st.bound || {})[l] && !heldNow(st).some(x => x.slot === l || slotParts(x.slot || "").includes(l))
  );
function talEquip(st, l, t, n) {
  const Q = (st.cur.talEq = st.cur.talEq || {}),
    k = Math.min(n, trkGet(st, "tal_" + t) - talEqN(st, t));
  if (k > 0) (Q[l] = Q[l] || {})[t] = (Q[l][t] | 0) + k;
  return Math.max(0, k);
}
// n Talismans of a Tier used up or destroyed: the Equipped ones first (l: the Limb a Spell took them from)
function talTake(st, t, n, l) {
  trkAdd(st, "tal_" + t, -n);
  const Q = talEq(st);
  for (const x of (l ? [l] : []).concat(Object.keys(Q))) {
    if (n <= 0 || !Q[x]) continue;
    const k = Math.min(n, Q[x][t] | 0);
    Q[x][t] = (Q[x][t] | 0) - k;
    n -= k;
    if (!talSum(Q[x])) delete Q[x];
  }
}
// "A Max of Four Different Spells can be Cast at Once as long as they have enough Talismans Equipped" (Immediate Spells): after one is
// Cast from Equipped Talismans, up to three other ones follow for 0 AP, until they do anything else (cur.talAt {turn, list})
const talName = st => {
  const ts = curTraitSpell();
  return ts ? ts.name : (st.roll.type || "") + "|" + (st.roll.imbue || []).join("+");
};
const talNow = st => {
  const ts = curTraitSpell();
  return (st.roll.type || "").startsWith("SPELL:") || (!!ts && !isSustained(ts));
};
function talAtOnce(st) {
  const Q = st.cur.talAt;
  return !!(
    Q &&
    Q.turn === st.cur.turn &&
    Q.list.length < 4 &&
    talNow(st) &&
    !Q.list.includes(talName(st)) &&
    talLimb(st, talTier(st), talNeed(st) * (st.roll.talExtend ? 2 : 1))
  );
}
const CTAL_NO = st => hasName(st, "Talisman User") || !(st.trk && st.trk.chast);
REG("Talisman User", {
  order: 5,
  // "Once created, a Chastity Talisman … can be used by Any Character even if they do not possess Talisman User or Chastity Barrier"
  always: {
    itemTargets: st => {
      const c = CTAL_NO(st) ? null : ctalOf(st);
      return c ? [{ id: "ctal", label: "Chastity Talisman (" + c.str + ")", pen: 0 }] : undefined;
    },
    itemTargetHit(st, p, A) {
      if (!CTAL_NO(st) && (p.item || {}).id === "ctal") return REGS["Talisman User"].itemTargetHit(st, null, p, A);
    },
    mods: st => (CTAL_NO(st) ? undefined : REGS["Talisman User"].mods(st)),
    autoReact: (st, p) => (CTAL_NO(st) ? undefined : REGS["Talisman User"].autoReact(st, null, p)),
    trackerUI(st) {
      const c = CTAL_NO(st) ? null : ctalOf(st);
      return c
        ? `<span class="chip">Chastity Talisman (${esc(c.loc)}): ${c.str}${c.half ? ", half off" : ""}</span>` +
            (c.half ? '<button class="sm" data-a="ctalFix">Reapply it (2 AP)</button>' : "")
        : "";
    }
  },
  actions: {
    ctalFix() {
      const c = trk(ST).chast;
      if (!c || !c.half) return;
      if (inBattle() && auto("abilityCost")) {
        if (ST.cur.ap < 2) return note("Reapplying needs 2 AP.");
        ST.cur.ap -= 2;
      }
      c.half = 0;
      log("Chastity Talisman", "carefully reapplied (2 AP)");
      commit();
    }
  },
  // a set not Equipped yet is Equipped with the Cast: 1 AP more, as any Item; the next of up to Four Spells at Once: 0 AP
  apCost(st, o, w, spell, ts) {
    if (!(spell || ts) || !w) return w;
    if (talAtOnce(st)) return 0;
    return talLimb(st, talTier(st), talNeed(st) * (st.roll.talExtend ? 2 : 1)) ? w : w + 1;
  },
  afterRoll(st) {
    if (st.cur.talAt && !isSpellRoll()) delete st.cur.talAt;
  },
  orders: { rest: 5 },
  // Spells and Barriers need Talismans of that tier (2 for AOE, 4 for Omni; doubled for a longer Sustained Spell); they don't cost Mana
  castBlock(st, o, tier) {
    const n = talNeed(st) * (st.roll.talExtend ? 2 : 1);
    return trkGet(st, "tal_" + tier) >= n
      ? talLimb(st, tier, n) || talLimbs(st).length
        ? ""
        : "No free Limb to Equip " + n + " " + tier + " Talisman" + (n > 1 ? "s" : "") + " together"
      : "Needs " +
          n +
          " " +
          tier +
          " Talisman" +
          (n > 1 ? "s" : "") +
          " (" +
          (trkGet(st, "tal_" + tier) | 0) +
          " left, refill on a Rest)";
  },
  // paid: the Talismans go; a Sustained Spell just cast lasts 3 turns per Talisman set (6 when the Talismans or their Mana are doubled)
  castPaid(st, o, tier) {
    const n = talNeed(st) * (st.roll.talExtend ? 2 : 1);
    const l = talLimb(st, tier, n);
    if (l) talTake(st, tier, n, l);
    else trkAdd(st, "tal_" + tier, -n);
    if (talNow(st)) {
      const Q = st.cur.talAt;
      if (Q && Q.turn === st.cur.turn && Q.list.length < 4 && !Q.list.includes(talName(st))) Q.list.push(talName(st));
      else st.cur.talAt = { turn: st.cur.turn, list: [talName(st)] };
    } else delete st.cur.talAt;
    const s = (st.cur.sustain || [])
      .slice()
      .reverse()
      .find(x => x.tier === tier && x.talLeft == null);
    if (s) {
      s.talN = talNeed(st);
      s.talLeft = 3 * (st.roll.talExtend ? 2 : 1) * (st.roll.talMana ? 2 : 1);
      s.talTurns = s.talLeft;
    }
    st.roll.talExtend = false;
    st.roll.talMana = false;
  },
  // paying every Talisman's Mana Cost (roll.talMana): Combat Spell damage ×2, Sustained duration ×2
  castCost(st) {
    return st.roll.talMana ? talNeed(st) * (st.roll.talExtend ? 2 : 1) * talMana(talTier(st)) : 0;
  },
  damageX(st) {
    if ((st.roll.type || "").startsWith("SPELL:") && st.roll.talMana) return { x: 2, txt: "Talisman Mana paid: ×2" };
  },
  rollUI(st, o, rtype, ts) {
    if (!(rtype.startsWith("SPELL:") || ts)) return "";
    const n = talNeed(st) * (st.roll.talExtend ? 2 : 1),
      l = talLimb(st, talTier(st), n);
    return (
      `<div class="shrink"><label>&nbsp;</label><span class="chip">${
        talAtOnce(st)
          ? "Cast at Once with the last: " + (st.cur.talAt.list.length + 1) + " of 4, 0 AP"
          : l
            ? n + " Talisman" + (n > 1 ? "s" : "") + " from the " + esc(l)
            : "Talismans not Equipped: +1 AP"
      }</span></div>` +
      `<div class="shrink"><label>&nbsp;</label>${chk("roll.talMana", st.roll.talMana, "Pay the Talismans' Mana (damage / duration ×2)")}</div>` +
      (ts && isSustained(ts)
        ? `<div class="shrink"><label>&nbsp;</label>${chk("roll.talExtend", st.roll.talExtend, "Double the Talismans (+3 turns)")}</div>`
        : "")
    );
  },
  // a Sustained Spell runs on Talismans, not Mana: another set every 3 (6) turns, or it ends
  upkeep(st, o, s) {
    if (s.talLeft == null) return;
    s.talLeft--;
    if (s.talLeft > 0)
      return s.name + " sustained by Talisman (" + s.talLeft + " turn" + (s.talLeft > 1 ? "s" : "") + " left)";
    const n = s.talN || 1;
    if (trkGet(st, "tal_" + s.tier) < n) return sustainCancel(st, s.link, "no " + s.tier + " Talisman left");
    talTake(st, s.tier, n);
    s.talLeft = s.talTurns || 3;
    return s.name + ": " + n + " more " + s.tier + " Talisman" + (n > 1 ? "s" : "") + " used (" + s.talLeft + " turns)";
  },
  // Barriers only through Barrier Talismans
  dice(st, o, D) {
    if (D.BAR) {
      D.BAR = 0;
      D.disabled.add("BAR");
      D.why.talisman = "Talisman User: Barriers only through Barrier Talismans";
    }
  },
  sync(st) {
    const T = trk(st);
    TAL_T.forEach(t => {
      if (T["tal_" + t] === undefined) T["tal_" + t] = talMax(st, t);
    });
    if (hasName(st, "Mana Barrier") && !st.cur.talBar) st.cur.talBar = { tier: "Minor", n: 1, dbl: false };
  },
  rest(st) {
    let n = 0;
    TAL_T.forEach(t => {
      const d = talMax(st, t) - (trkGet(st, "tal_" + t) | 0);
      if (d > 0) {
        trkAdd(st, "tal_" + t, d);
        n += d;
      }
    });
    return n ? "Talisman User: " + n + " Talisman" + (n > 1 ? "s" : "") + " refilled" : "";
  },
  // Talismans can be aimed at (−50, 5 OD: a hit of 5 or more destroys one); the Chastity Talisman can be Grappled off
  itemTargets(st) {
    // "Only Equipped Talismans can be Targeted"
    const L = TAL_T.filter(t => talEqN(st, t) > 0).map(t => ({
      id: "tal:" + t,
      label: t + " Talisman (" + talEqN(st, t) + ")",
      pen: -50,
      unique: true
    }));
    if (ctalOf(st)) L.push({ id: "ctal", label: "Chastity Talisman (" + ctalOf(st).str + ")", pen: 0 });
    return L;
  },
  itemTargetHit(st, o, p, A) {
    const id = (p.item || {}).id || "";
    if (id.startsWith("tal:")) {
      const t = id.slice(4);
      if (p.type === "GRA") return "Grapple on a Talisman: no effect";
      if ((p.dmg | 0) < 5) return t + " Talisman holds (" + (p.dmg | 0) + " < 5 OD)";
      talTake(st, t, 1);
      return "a " + t + " Talisman is destroyed";
    }
    if (id !== "ctal") return;
    const c = ctalOf(st);
    if (!c) return "no Chastity Talisman";
    if (p.type !== "GRA") return "the Chastity Talisman ignores anything but Lewd, Violate and Grapple";
    if ((p.total | 0) >= c.str) {
      if (!c.half) {
        c.half = 1;
        return (
          "Chastity Talisman peeled halfway" + (c.loc === "Genitalia" ? " (Clit / Cock exposed, the −40 gone)" : "")
        );
      }
      trk(st).chast = null;
      return "Chastity Talisman removed (destroyed)";
    }
    return "the Chastity Talisman holds: " + ctalTrue(A, p.using, 2 * CTAL_DMG(c.str));
  },
  // the Chastity Talisman: −40 Sensitivity where it covers (not once peeled halfway on the Genitalia)
  mods(st) {
    const c = ctalOf(st);
    if (!c || (c.half && c.loc === "Genitalia")) return;
    return (CTAL_ZONES[c.loc] || []).map(z => [SENKEY[z], -40, "Chastity Talisman"]);
  },
  // Lewd and Violate at what it covers degrade it; a Violate never gets through while it stands: at or above its Strength it takes 1,
  // below it the body part that tried takes True Damage
  autoReact(st, o, p) {
    const c = ctalOf(st);
    if (!c || !(p.type === "LEW" || p.type === "VIO") || !(CTAL_ZONES[c.loc] || []).includes(p.zone)) return;
    const deg = CTAL_DEG(p.total | 0);
    c.str = Math.max(0, c.str - deg);
    let t = "Chastity Talisman −" + deg + " Strength (" + c.str + " left)";
    if (p.type === "LEW") {
      st.log.unshift({ title: "Chastity Talisman", body: t, turn: st.cur.turn, t: Date.now() });
      return;
    }
    if ((p.total | 0) >= c.str + deg) {
      c.str = Math.max(0, c.str - 1);
      t += ", and 1 more from the Violate";
    } else t += " · " + ctalTrue(tabOf(p.fromId), p.using, CTAL_DMG(c.str + deg));
    return { negate: 1, name: "Chastity Talisman", txt: "Violate stopped: " + t };
  },
  // Barrier Talismans (with Mana Barrier): a set of the chosen tier and number blocks a roll if their Strength reaches it;
  // making a Chastity Talisman (with Chastity Barrier, at a Rest) from Spell Talismans; reapplying a half-peeled one (2 AP)
  ability: {
    name: "Talismans",
    ui: () => {
      const B = ST.cur.talBar || {},
        c = trk(ST).chast,
        Q = talEq(ST),
        W = TABS.filter(t => t !== ST && isAlly(t, ST) && groupOf(t) === groupOf(ST));
      return (
        sel(
          "",
          [
            ["eq", "Equip to a Limb (1 AP)"],
            ["un", "Put away"]
          ].concat(hasName(ST, "Chastity Barrier") ? [["ch", "Chastity Talisman"]] : []),
          "eq",
          'class="abil-in" data-in="m" style="width:auto"'
        ) +
        sel(
          "",
          talLimbs(ST).map(l => [l, l]),
          "",
          'class="abil-in" data-in="l" style="width:auto"'
        ) +
        sel(
          "",
          TAL_T.map(t => [t, t]),
          "Minor",
          'class="abil-in" data-in="k" style="width:auto"'
        ) +
        numIn("n", 1) +
        `<span class="tiny muted">Equipped: ${
          Object.keys(Q)
            .map(
              l =>
                esc(l) +
                " " +
                TAL_T.filter(t => Q[l][t])
                  .map(t => Q[l][t] + " " + t)
                  .join(", ")
            )
            .join(" · ") || "none"
        }</span>` +
        `<span class="tiny muted">· Barrier set</span>` +
        sel("cur.talBar.tier", TAL_T, B.tier || "Minor") +
        num("cur.talBar.n", B.n || 1, "s", 'min="1"') +
        chk("cur.talBar.dbl", !!B.dbl, "Pay Mana (×2)") +
        (wallSpec(ST, "Elemental Absorption") && talElems(ST).length
          ? `<span class="tiny muted">· a Minor one Imbued with</span>` +
            sel("cur.talBar.el", [["", "—"]].concat(talElems(ST).map(e => [e, e])), B.el || "")
          : "") +
        (hasName(ST, "Chastity Barrier")
          ? `<span class="tiny muted">· Chastity Talisman${c ? " " + c.str + (c.half ? " (half off)" : "") : ""}</span>` +
            sel(
              "",
              [["", "worn by " + tabName(ST)]].concat(W.map(t => [TAB_ID(t), "worn by " + tabName(t)])),
              "",
              'class="abil-in" data-in="w" style="width:auto"'
            ) +
            sel(
              "",
              [
                ["Genitalia", "Genitalia"],
                ["Nipples", "Nipples"]
              ],
              (c && c.loc) || "Genitalia",
              'class="abil-in" data-in="r" style="width:auto"'
            )
          : "")
      );
    },
    ok: () => "",
    use: i => {
      if (i.m === "eq") {
        const l = i.l || talLimbs(ST)[0],
          k = i.k || "Minor",
          pay = ST.cur.inBattle && auto("abilityCost");
        if (!l || !talLimbs(ST).includes(l)) return (note("No free Limb to Equip Talismans to."), false);
        if (trkGet(ST, "tal_" + k) - talEqN(ST, k) < 1) return (note("No " + k + " Talismans left to Equip."), false);
        if (pay && ST.cur.ap < 1) return (note("Equipping needs 1 AP."), false);
        if (pay) ST.cur.ap--;
        return talEquip(ST, l, k, Math.max(1, +i.n || 1)) + " " + k + " Equipped to the " + l + (pay ? " (1 AP)" : "");
      }
      if (i.m === "un") {
        delete ST.cur.talEq;
        return "Talismans put away";
      }
      const W = (i.w && tabOf(i.w)) || ST,
        c = trk(W).chast;
      if (c && c.half && ST.cur.inBattle) {
        if (auto("abilityCost")) {
          if (ST.cur.ap < 2) {
            note("Reapplying needs 2 AP.");
            return false;
          }
          ST.cur.ap -= 2;
        }
        c.half = 0;
        return "Chastity Talisman carefully reapplied (2 AP)";
      }
      if (!hasName(ST, "Chastity Barrier"))
        return (
          "Barrier Talisman set: " + ((ST.cur.talBar || {}).n || 1) + " × " + ((ST.cur.talBar || {}).tier || "Minor")
        );
      if (ST.cur.inBattle) {
        note("A Chastity Talisman is made (or strengthened) during a Short or Long Rest.");
        return false;
      }
      const t = i.k || "Minor",
        n = Math.max(1, +i.n || 1);
      if (trkGet(ST, "tal_" + t) < n) {
        note("Not enough " + t + " Talismans.");
        return false;
      }
      talTake(ST, t, n);
      const per = [2, 4, 6, 8, 10][TAL_T.indexOf(t)];
      const C2 = (trk(W).chast = c || { str: 0, loc: i.r || "Genitalia", half: 0 });
      C2.str = Math.min(200, C2.str + per * n);
      return (
        "Chastity Talisman (" +
        (W === ST ? "" : tabName(W) + ", ") +
        C2.loc +
        "): Strength " +
        C2.str +
        " (−" +
        n +
        " " +
        t +
        ")"
      );
    }
  },
  // Barrier Burst through the Barrier Talisman set: their combined Strength must reach the cost, with a limb unbound
  burstPay(st, o, cost, dry) {
    const B = st.cur.talBar || {},
      t = B.tier || "Minor",
      n = Math.max(1, B.n | 0 || 1),
      str = n * TAL_STR[TAL_T.indexOf(t)] * (B.dbl ? 2 : 1),
      mm = B.dbl ? n * talMana(t) : 0;
    if (!computeFor(st).parts.some(p => /Arm|Leg|Tentacle|Tail|Wing/.test(p.n) && !st.bound[p.n]))
      return { err: "Barrier Burst needs a limb unbound" };
    if (talEqN(st, t) < n)
      return { err: "needs " + n + " " + t + " Barrier Talisman" + (n > 1 ? "s" : "") + " Equipped" };
    if (str < cost)
      return { err: n + " " + t + " Barrier Talisman" + (n > 1 ? "s" : "") + ": Strength " + str + " < " + cost };
    if (mm && auto("spellMana") && manaHave(st) < mm) return { err: "needs " + mm + " Mana to double" };
    if (!dry) {
      talTake(st, t, n);
      if (mm && auto("spellMana")) manaSpend(st, mm);
    }
    return { txt: n + " " + t + " Barrier Talisman" + (n > 1 ? "s" : "") + " (Strength " + str + " ≥ " + cost + ")" };
  },
  reaction: {
    has: () => !!talHolder(ST),
    // Heart Protection: "The Character can use a Barrier Talisman after a Failed Resistance Roll as a final defense" (an Impregnation has
    // its own Resistance Roll and is never offered here)
    when: p =>
      (OFFR.includes(p.type) || p.type === "SPELL") &&
      (!(p.done || []).includes("RES") || (!!talHolder(ST) && talSpecOK(talHolder(ST), "Heart Protection"))),
    label: "Barrier Talismans",
    run: p => talAfter(talRun(p)),
    // the reaction proper (talRun below); kept here as its body
    _body: p => {
      const H = talHolder(ST) || ST,
        B = H.cur.talBar || {},
        t = B.tier || "Minor",
        n = Math.max(1, B.n | 0 || 1);
      if (H !== ST && !talSpec(H, "Barrier Guardian"))
        return { txt: tabName(H) + ": no more Specializations this Turn" };
      if (talEqN(H, t) < n) return { txt: "needs " + n + " " + t + " Talisman" + (n > 1 ? "s" : "") + " Equipped" };
      if ((p.done || []).includes("RES") && !talSpec(H, "Heart Protection"))
        return { txt: "a Barrier Talisman after a Failed Resistance Roll needs Heart Protection" };
      const mm = B.dbl ? n * talMana(t) : 0;
      if (mm && auto("spellMana") && manaHave(H) < mm) return { txt: "needs " + mm + " Mana to double" };
      if (!(n === 1 && talEE(H, t))) talTake(H, t, n);
      if (mm && auto("spellMana")) manaSpend(H, mm);
      TAL_USED = { h: H, t, n, str: n * TAL_STR[TAL_T.indexOf(t)] * (B.dbl ? 2 : 1) };
      // Elemental Absorption: a Single Minor Talisman Imbued with an Elemental blocks Any Attack or Roll using it, earning Mana
      // Equivalent to the Cost of the Spell it absorbed
      if (
        t === "Minor" &&
        n === 1 &&
        B.el &&
        (p.imbue || []).some(x => elemOf(x) === B.el) &&
        talSpec(H, "Elemental Absorption")
      ) {
        const g =
          p.type === "SPELL" && p.cost
            ? manaGain(H, p.cost | 0, computeFor(H).stats.MM, "Elemental Absorption")
            : { n: 0 };
        return {
          negate: 1,
          txt:
            "1 Minor Barrier Talisman (Elemental Absorption: " +
            B.el +
            "): blocked" +
            (g.n ? " · +" + g.n + " Mana" : "")
        };
      }
      // Shatter Resistant: a Single Minor Talisman can defend against Any Offensive Roll, Once per Turn
      if (
        t === "Minor" &&
        n === 1 &&
        OFFR.includes(p.type) &&
        H.cur.shatterTurn !== H.cur.turn &&
        talSpec(H, "Shatter Resistant")
      ) {
        H.cur.shatterTurn = H.cur.turn;
        return {
          negate: 1,
          txt:
            "1 Minor Barrier Talisman (Shatter Resistant): blocked" + talCounter(p, H, t, TAL_STR[0] * (B.dbl ? 2 : 1))
        };
      }
      const str = n * TAL_STR[TAL_T.indexOf(t)] * (B.dbl ? 2 : 1);
      return str >= (p.total | 0)
        ? {
            negate: 1,
            txt:
              n +
              " " +
              t +
              " Barrier Talisman" +
              (n > 1 ? "s" : "") +
              ": Strength " +
              str +
              " ≥ " +
              p.total +
              ", blocked" +
              talCounter(p, H, t, str) +
              talBounce(p, H, t, str)
          }
        : {
            txt:
              n +
              " " +
              t +
              " Barrier Talisman" +
              (n > 1 ? "s" : "") +
              ": Strength " +
              str +
              " < " +
              p.total +
              ", not enough"
          };
    }
  }
});

// Counter Barrier with Barrier Talismans: Successfully blocking an Offensive Roll sends a Mana Blast at the Opponent who Targeted them
// if they are Near: its Spell Damage by the Talismans' Tier (Minor 20 … Magnificent 100), at the Body Part chosen on Mana Barrier
// (cbPartOf); avoided with a Reactionary Roll against the Barrier Talismans' Strength
const TAL_CB = [20, 40, 60, 80, 100];
// "Only Two Specializations can be chosen per Turn": a Specialization is usable if it's one of the (up to) two used this Turn
// (cur.talSpecs {turn, list})
function talSpecOK(st, n) {
  const T = st.cur.talSpecs && st.cur.talSpecs.turn === st.cur.turn ? st.cur.talSpecs.list : [];
  return wallSpec(st, n) && (T.includes(n) || T.length < 2 || forneusOn(st));
}
function talSpec(st, n) {
  if (!wallSpec(st, n)) return false;
  const T = st.cur.talSpecs && st.cur.talSpecs.turn === st.cur.turn ? st.cur.talSpecs : { turn: st.cur.turn, list: [] };
  if (!T.list.includes(n)) {
    if (T.list.length >= 2 && !forneusOn(st)) return false; // Forneus: no limit
    T.list.push(n);
  }
  st.cur.talSpecs = T;
  return true;
}
// Energy Efficient Barrier: "A Single Barrier Talisman can be used Twice on the Same Turn" (cur.talEE: the Turn and Tier of the
// one kept after its first use); true = not used up this time
function talEE(st, t) {
  const k = st.cur.talEE;
  if (k && k.turn === st.cur.turn && k.t === t) {
    delete st.cur.talEE;
    return false;
  }
  if (!talSpec(st, "Energy Efficient Barrier")) return false;
  st.cur.talEE = { turn: st.cur.turn, t };
  return true;
}
// the set used by the last Barrier Talisman reaction; Barrier Refund: "Gain Mana Equivalent to the Barrier Strength of the Talisman
// used"
let TAL_USED = null;
// the Barrier Talismans that protect st: their own (Talisman User with Mana Barrier), or a Near Ally's with Barrier Guardian
// ("Characters can use a Barrier Talisman to protect an Ally")
function talHolder(st) {
  const mine = x => hasName(x, "Talisman User") && hasName(x, "Mana Barrier");
  if (mine(st)) return st;
  const g = groupOf(st);
  return g
    ? g.members.map(tabOf).find(x => x && x !== st && isAlly(x, st) && mine(x) && wallSpec(x, "Barrier Guardian")) ||
        null
    : null;
}
function talRun(p) {
  TAL_USED = null;
  return REGS["Talisman User"].reaction._body(p);
}
function talAfter(r) {
  if (TAL_USED && talSpec(TAL_USED.h, "Barrier Refund")) {
    const g = manaGain(TAL_USED.h, TAL_USED.str, computeFor(TAL_USED.h).stats.MM, "Barrier Refund");
    if (g.n) r.txt += " · Barrier Refund: +" + g.n + " Mana";
  }
  TAL_USED = null;
  return r;
}
// Bounce with Barrier Talismans: "All Combat Spells can be Reflected back at an Opponent with. Non-Damaging Spells can be Reflected
// back as well with Any Moderate Talisman"; avoided with a Reactionary Roll against the Talisman Strength used, or defended against
function talBounce(p, H, tier, str) {
  const A = tabOf(p.fromId);
  if (!A || A === H || p.type !== "SPELL") return "";
  if (!((p.dmg | 0) > 0) && tier === "Minor") return "";
  if (!talSpec(H, "Bounce")) return "";
  pushIncoming(A, H, {
    type: "SPELL",
    label: "Bounce (" + p.label + ", Barrier Talismans)",
    total: str,
    dmg: p.dmg | 0,
    part: "Main Body",
    textSpell: p.textSpell || null
  });
  return " · Bounce: " + p.label + " reflected at " + tabName(A) + " (avoid: " + str + ")";
}
// the Elementals the Character has access to (for an Imbued Barrier Talisman)
const talElems = st => [
  ...new Set(
    Object.keys(IMBUE)
      .filter(n => hasName(st, n))
      .map(elemOf)
  )
];
function talCounter(p, H, tier, str) {
  const A = tabOf(p.fromId);
  if (!A || A === H || !OFFR.includes(p.type) || rangeBetween(H, A) !== "Near" || !talSpec(H, "Counter Barrier"))
    return "";
  const d = TAL_CB[TAL_T.indexOf(tier)] || 20;
  pushIncoming(A, H, {
    type: "SPELL",
    label: "Counter Barrier (Mana Blast, " + tier + " Talismans)",
    total: str,
    dmg: d,
    part: cbPartOf(H, A)
  });
  return " · Counter Barrier: a " + d + " Mana Blast at " + tabName(A) + " (avoid: " + str + ")";
}
// Tarnished Heart: Malignus, Enthrallment and Curse Traits allowed, each use +1 AP and a Non-Erotic Sensitivity Roll
const tarnishedUse = st => {
  const ts = curTraitSpell();
  return (
    !!(ts && ts.e && ["Enthrallment", "Curse Traits"].includes(ts.e.g)) || (st.roll.imbue || []).includes("Malignus")
  );
};
REG("Tarnished Heart", {
  order: 20,
  rules: { keepBlessings: 1 },
  boosts: { grant: ["Malignus", "Yin Yang Mastery"], traits: {} },
  // Resonate: these negative consequences are removed
  apCost(st, o, w, spell, ts) {
    return ts && ts.e && ["Enthrallment", "Curse Traits"].includes(ts.e.g) && !resOn(st, "Tarnished Heart") ? w + 1 : w;
  },
  imbueCost(st, o, c, n) {
    return n === "Malignus" && !resOn(st, "Tarnished Heart") ? c + 1 : c;
  },
  afterRoll(st, o, res, sent) {
    if (!tarnishedUse(st) || resOn(st, "Tarnished Heart")) return;
    log("Tarnished Heart", sensAs(st, "NE", 0, "Tarnished Heart"));
  }
});
REG("Toxicology", {
  order: 40,
  orders: { "always.damaged": 41 },
  trackers: [["tox", "Toxin uses", ["Toxicology"]]],
  prompts: {
    toxStruggle(id) {
      toxStruggle(id);
    },
    // a Guaranteed Broken or Concussed on the Body Part of choice ("Broken|Left Arm"); not if they are Immune to it
    toxBone(a) {
      if (!a) return;
      const [n, part] = a.split("|");
      if (immuneTo(ST, n)) return log("Bone Brittle", tabName(ST) + " is immune to " + n);
      if (!part) {
        addStatus(n);
        return log("Bone Brittle", n + " applied");
      }
      if (!ST.status.some(x => x.name === n && x.part === part)) {
        ST.status.push({ name: n, turns: (STATUS[n] || {}).turns ?? null, part });
        statusHook(ST, n);
      }
      log("Bone Brittle", n + " on " + part);
    }
  },
  rollUI(st, o, rtype, ts, R) {
    if (toxEligible())
      return `<div class="shrink"><label>&nbsp;</label>${chk("roll.toxin", R.toxin, "Apply " + TOX[toxOf(st)] + " (" + trkGet(st, "tox") + " uses)")}</div>`;
  },
  // uses = the roll's AP cost, checked before rolling and spent afterwards (also on a miss); the bottom 20% poisons them instead
  block(st, o) {
    const R = st.roll;
    if (R.toxin && toxEligible()) {
      const w = Math.max(1, apCostOf(null, null));
      if (trkGet(st, "tox") < w)
        return ["Toxicology", "Needs " + w + " toxin use" + (w > 1 ? "s" : "") + " (" + trkGet(st, "tox") + " left)"];
    }
  },
  preRoll(st, o) {
    delete st.cur.toxRoll;
    const R = st.roll;
    if (R.toxin && toxEligible()) {
      const w = Math.max(1, apCostOf(null, null));
      st.cur.toxRoll = { n: TOX[toxOf(st)], cost: w };
    }
  },
  afterRoll(st, o, res, sent) {
    if (!st.cur.toxRoll) return;
    const tr = st.cur.toxRoll;
    trkAdd(st, "tox", -tr.cost);
    if (res.bot) {
      sent.forEach(([, P]) => delete P.toxin);
      log("Toxicology", "Bottom 20%: " + toxApply(st, st, tr.n, res.total));
    } else if (!sent.length)
      log("Toxicology", tr.n + " ready: if the roll landed, apply it on the target's sheet (−" + tr.cost + " use)");
    delete st.cur.toxRoll;
  },
  rollAborted(st) {
    delete st.cur.toxRoll;
  },
  sync(st, o) {
    if (trk(st).tox === undefined) trk(st).tox = toxMax(st);
  },
  rest(st, o) {
    trk(st).tox = toxMax(st);
    return "Toxicology: " + toxMax(st) + " uses";
  },
  always: {
    send(st, P) {
      if (st.cur.toxRoll) P.toxin = Object.assign({}, st.cur.toxRoll);
    },
    landed(A, T, p) {
      if (T && p && p.toxin) {
        const ng = statusNeg(T, p, "tox");
        return " · " + (ng ? "Toxicology: " + ng : toxApply(T, A, p.toxin.n, p.total));
      }
    },
    // Simulated Slumber: 5+ damage wakes them
    damaged(st, r, p, part, d) {
      if (d >= 5) {
        const s = fxFlag(st, "sleep");
        if (s) {
          removeEffect(st, s.id);
          r.txt += "woken up (Simulated Slumber ends) · ";
        }
      }
      return r;
    },
    // the poisoned character's turn: damage over time, delayed toxins take effect, Numbed Nerves empties AP, a chance to purge
    turnStart(st, notes) {
      const N = x => {
        if (x) notes.push(x);
      };
      const sC = computeFor(st);
      fxList(st)
        .filter(e => e.flags && e.flags.toxin)
        .forEach(e => {
          const n = e.flags.toxin,
            k = e.stack || 1; // stacks (not a bitwise OR)
          if (n === "Toxic Trip") {
            const d = Math.ceil((sC.stats.HP | 0) * 0.1) * k; // Max Total HP = the HP stat
            st.hp["Main Body"] = Math.max(0, sC.hpOf("Main Body") - d);
            N("Toxic Trip: −" + d + " HP");
          }
          if (n === "Mana Madness") {
            const d = Math.ceil((sC.stats.MM | 0) * 0.1) * k;
            st.cur.mm = Math.max(0, st.cur.mm - d);
            N("Mana Madness: −" + d + " Mana");
          }
          if (e.flags.later) {
            removeEffect(st, e.id);
            if (n === "Primrose Path") {
              st.cur.pp = Math.min(sC.ppMax, st.cur.pp + 1000);
              N("Primrose Path: +1000 PP");
            }
            if (n === "Dulled Desire") {
              st.cur.pp = Math.max(0, st.cur.pp - 1000);
              N("Dulled Desire: −1000 PP");
            }
            if (n === "Anticoagulant Agent") {
              statusOn(st, "Bleed");
              N("Anticoagulant Agent: Bleed");
            }
            if (n === "Bone Brittle") {
              st.prompts.push({
                id: uid(),
                title: "Bone Brittle",
                text: "Apply Broken or Concussed (to the body part of the poisoner's choice).",
                btns: sC.parts
                  .filter(p => /Arm|Leg/.test(p.n))
                  .map(p => ({ label: "Broken: " + p.n, fn: "toxBone", arg: "Broken|" + p.n }))
                  .concat(
                    sC.parts.some(p => p.n === "Head")
                      ? [{ label: "Concussed: Head", fn: "toxBone", arg: "Concussed|Head" }]
                      : []
                  )
              });
              N("Bone Brittle takes effect");
            }
            if (n === "Heavenway High") {
              st.hp["Main Body"] = 0;
              addEffect(st, {
                name: "Comatose",
                src: "Heavenway High",
                dis: ALL_ROLLS.slice(),
                flags: { battleOnly: 1 },
                note: "Instant Defeat"
              });
              N("Heavenway High: Defeated");
            }
            return;
          }
          st.prompts = st.prompts.filter(p => p.title !== "Toxin: " + n);
          st.prompts.push({
            id: uid(),
            title: "Toxin: " + n,
            text: "Struggle Roll higher than " + e.flags.str + " (once per turn) to purge it.",
            btns: [
              { label: "Roll Struggle", fn: "toxStruggle", arg: e.id, cls: "alt" },
              { label: "Not now", fn: "none" }
            ]
          });
        });
      if (fxFlag(st, "noAPtox")) {
        st.cur.ap = 0;
        N("Numbed Nerves: no AP");
      }
    }
  }
});
// Transformative Mech Suit: Compact Mode (tier 0, Traits disabled) and Full Mech Mode (tier 1, on its Internal Battery);
// the Mode track, battery and shared Tech rules are in reg/tech.js
const mechCyb = st => {
  const o = recOf(st, "Cybernetics");
  const cy = o ? advOf(o, BYKEY[o.key]).cy || {} : {};
  return Object.values(cy).reduce((a, v) => a + Math.max(0, v | 0), 0);
};
const MECH_BIG = ["Lanky", "Statuesque", "Giant", "Unneeded Aggression"];
const MECH_BIND = p =>
  /Tentacle/.test(p.using || "") ||
  (p.imbue || []).includes("Glacialis: Corrupted") ||
  /Sticky|Clingy Glob|Steel Chains/.test((p.pe && p.pe.name) || p.using || "");
REG("Transformative Mech Suit", {
  order: 20,
  // their Armor resizes with them
  resizeKeep(st, o, what) {
    return what === "armor";
  },
  rules: { mechSuit: 1 },
  sync(st, o) {
    if (o.rentK) o.tier = 0; // Soul Rend: Full Mech Mode Disabled
    mechSync(st, o);
    // Power Off / BSOD: Full Mech Mode is disabled
    if ((o.tier | 0) === 1 && fxFlag(st, "techOff")) {
      o.tier = 0;
      mechSync(st, o);
      (st.log = st.log || []).unshift({
        title: "Mech Mode",
        body: "Power Off: Full Mech Mode disabled (Compact Mode)",
        turn: st.cur.turn,
        t: Date.now()
      });
    }
    const a = mechArmor(st, o);
    if (a) (st.log = st.log || []).unshift({ title: "Mech Armor", body: a, turn: st.cur.turn, t: Date.now() });
  },
  // Full Mech: Damage Negation dice = installed Cybernetics × 5; battery Mana for every roll and change of Position; a Rest recharges it
  mods(st, o) {
    if ((o.tier | 0) !== 1) return;
    const L = [],
      n = mechCyb(st);
    if (n) L.push(["DNEG", 5 * n, "Full Mech Mode (Cybernetics ×" + n + " × 5)"]);
    // Nitro Charge: Full Mech's Evasion Penalty is Disabled
    if (fxNamed(st, "Nitro Charge")) L.push(["EVA", 10, "Nitro Charge: Full Mech's Evasion penalty disabled"]);
    // Increased Size: Lanky, Statuesque, Giant and Unneeded Aggression's Roll Bonuses and Penalties ×2 (counted once more; Intimidation: its aura)
    st.chars.forEach(c => {
      const e = BYKEY[c.key];
      if (!e || c.on === false || !MECH_BIG.includes(e.n)) return;
      const t = tierOf(e, c, 1),
        m = Object.assign({}, e.m || {}, t ? t[1] : {});
      for (const [k, v] of Object.entries(m))
        if (["ATT", "GRA", "EVA"].includes(k) && v) L.push([k, v, "Full Mech Mode: " + e.n + " ×2"]);
    });
    return L;
  },
  // every Offensive and Reactionary Roll (Sensitivity Rolls aren't combat rolls); user ruling 2026-11-01
  afterRoll(st, o) {
    if ((o.tier | 0) !== 1) return;
    const t = techCharge(st, "roll");
    if (t)
      (st.log = st.log || []).unshift({
        title: "Mana Battery",
        body: t.replace(/^ · /, ""),
        turn: st.cur.turn,
        t: Date.now()
      });
  },
  moved(st, o) {
    if ((o.tier | 0) !== 1) return;
    const t = techCharge(st, "change of Position");
    if (t)
      (st.log = st.log || []).unshift({
        title: "Mana Battery",
        body: t.replace(/^ · /, ""),
        turn: st.cur.turn,
        t: Date.now()
      });
  },
  rest(st, o) {
    o.bat = mechCap(o, st);
    return "Mech Internal Battery recharged (" + o.bat + ")";
  },
  // Full Mech: only Tentacles, Steel Chains, Glacialis: Corrupted or Sticky Goop can Bind them
  bindBlock(st, o, p) {
    if ((o.tier | 0) === 1 && !MECH_BIND(p))
      return "Full Mech Mode: only Tentacles, Steel Chains, Glacialis: Corrupted or Sticky Goop can Bind them";
  },
  // switched on the Mech Mode card (reg/tech.js renderMech), not with the tier picker
  noTierPick: true,
  actions: {
    async mechGo(el) {
      const o = mechRec(ST);
      if (!o) return;
      const to = +el.dataset.id;
      if ((o.tier | 0) === to) return;
      const W = mechWarn(ST, o, to);
      if (W.length && !(await ask(W.join("\n") + "\n\nSwitch anyway?", "Switch"))) return;
      const pay = ST.cur.inBattle && auto("abilityCost") && (ST.cur.ap | 0) > 0;
      if (pay) ST.cur.ap--;
      o.tier = to;
      mechSync(ST, o);
      log(
        "Mech Mode",
        (to ? "Full Mech Mode (" + mechPwrName(ST).replace(/^the /, "") + " " + mechBat(ST) + ")" : "Compact Mode") +
          (pay ? " · −1 AP" : "")
      );
      commit();
    },
    // Gemstone Host: power Full Mech from the Special Gemstone or the Internal Battery, switched for 1 AP in battle
    mechPwr(el) {
      const o = mechRec(ST);
      if (!o) return;
      const to = el.dataset.id || "";
      if ((o.pwr || "") === to) return;
      if (to === "bb" && !tcBBFor(ST)) {
        note("No Battery Bitch to power it (Stage 5 Penetration, or a Willing one's own Mana).");
        return;
      }
      if (to === "gem" && !(gemState(ST) && gemState(ST).A.od > 0)) {
        note("The Special Gemstone is destroyed.");
        return;
      }
      const pay = ST.cur.inBattle && auto("abilityCost");
      if (pay && (ST.cur.ap | 0) < 1) {
        note("Switching the power source costs 1 AP.");
        return;
      }
      if (pay) ST.cur.ap--;
      o.pwr = to;
      log(
        "Mech power",
        (to === "bb"
          ? "the Battery Bitch (" + mechBat(ST) + " Mana)"
          : to
            ? "the Special Gemstone (" + mechBat(ST) + " Mana)"
            : "the Internal Battery (" + mechBat(ST) + ")") + (pay ? " · −1 AP" : "")
      );
      commit();
    },
    // C.O.C.B.L.O.C: switching between its three Modes costs 1 AP in battle
    cocSet(el) {
      const to = el.value || "";
      if ((ST.coc || "") === to) return;
      const pay = ST.cur.inBattle && auto("abilityCost");
      if (pay && (ST.cur.ap | 0) < 1) {
        note("Switching C.O.C.B.L.O.C's Mode costs 1 AP.");
        render();
        return;
      }
      if (pay) ST.cur.ap--;
      ST.coc = to;
      log(
        "C.O.C.B.L.O.C",
        (COC_MODES.find(x => x[0] === to) || ["", to])[1].replace(/ \(.*$/, "") + (pay ? " · −1 AP" : "")
      );
      commit();
    },
    // Power Armor: a Trait integrated into this piece (each Trait once), taken out, or the old counters cleared
    paTrait(el) {
      const c = (ST.clothes || []).find(x => x.id === el.dataset.id),
        m = c && paOf(c),
        k = el.value;
      if (!m || !k || paPieces(ST).some(x => paTraits(x).includes(k))) return;
      (m.traits = m.traits || []).push(k);
      log("Power Armor", (BYKEY[k] || {}).n + " integrated into " + c.name);
      commit();
    },
    paTraitX(el) {
      const c = (ST.clothes || []).find(x => x.id === el.dataset.id),
        m = c && paOf(c);
      if (!m) return;
      m.traits = (m.traits || []).filter(k => k !== el.dataset.k);
      commit();
    },
    paOldX(el) {
      const c = (ST.clothes || []).find(x => x.id === el.dataset.id),
        m = c && paOf(c);
      if (!m) return;
      ["intP", "intM", "intC"].forEach(k => delete m[k]);
      commit();
    },
    // Power Armor: an item integrated into this piece (Toggled Off to start), taken out, Toggled On / Off (1 AP in battle; one On per
    // piece), and an integrated Tsukumogami Soul switched (1 AP in battle)
    paItem(el) {
      const c = (ST.clothes || []).find(x => x.id === el.dataset.id),
        o = (ST.items || []).find(x => x.id === el.value);
      if (!c || !paOf(c) || !o || o.ppTab || isInteg(o) || !paItemOK(BYKEY[o.key]) || !paFits(BYKEY[o.key], c)) return;
      o.paIn = c.id;
      o.eq = false;
      delete o.slot;
      log("Power Armor", itemName(o) + " integrated into " + c.name + " (Toggled Off)");
      commit();
    },
    paItemX(el) {
      const o = (ST.items || []).find(x => x.id === el.dataset.id);
      if (!o) return;
      delete o.paIn;
      delete o.paStop;
      o.eq = false;
      commit();
    },
    paItemTog(el) {
      const o = (ST.items || []).find(x => x.id === el.dataset.id),
        c = o && paHost(ST, o);
      if (!c) return;
      const pay = auto("abilityCost") && integCost(ST, !o.eq) > 0; // Quick Draw (On) and Swift Withdraw (Off): One Less AP
      if (pay && (ST.cur.ap | 0) < 1) {
        note("Toggling an integrated item costs 1 AP.");
        return;
      }
      if (pay) ST.cur.ap--;
      const to = !o.eq;
      if (to) paItems(ST, c).forEach(x => (x.eq = false));
      o.eq = to;
      log("Power Armor", itemName(o) + " Toggled " + (to ? "On" : "Off") + (pay ? " · −1 AP" : ""));
      commit();
    },
    paSoul(el) {
      const o = (ST.items || []).find(x => x.id === el.dataset.id),
        m = isInteg(o) && modOn(o, "Tsukumogami");
      if (!m) return;
      const pay = ST.cur.inBattle && auto("abilityCost");
      if (pay && (ST.cur.ap | 0) < 1) {
        note("Switching an integrated Tsukumogami's Soul costs 1 AP.");
        return;
      }
      if (pay) ST.cur.ap--;
      if (m.paSoulOff) delete m.paSoulOff;
      else m.paSoulOff = 1;
      log(
        o.paIn ? "Power Armor" : "Integration",
        itemName(o) + ": Soul " + (m.paSoulOff ? "Disabled" : "Enabled") + (pay ? " · −1 AP" : "")
      );
      commit();
    },
    // Power Armor with Gemstone Host: its power from the batteries or the Special Gemstone, switched for 1 AP in battle
    paPwr(el) {
      const to = el.dataset.id || "";
      if ((ST.cur.paPwr || "") === to) return;
      const g = gemState(ST);
      if (to === "bb" && !tcBBFor(ST)) {
        note("No Battery Bitch to power it (Stage 5 Penetration, or a Willing one's own Mana).");
        return;
      }
      if (to === "gem" && !(g && g.A.od > 0)) {
        note("The Special Gemstone is destroyed.");
        return;
      }
      const pay = ST.cur.inBattle && auto("abilityCost");
      if (pay && (ST.cur.ap | 0) < 1) {
        note("Switching the power source costs 1 AP.");
        return;
      }
      if (pay) ST.cur.ap--;
      if (to) ST.cur.paPwr = to;
      else delete ST.cur.paPwr;
      log(
        "Power Armor power",
        (to === "bb" ? "the Battery Bitch" : to ? "the Special Gemstone" : "the batteries") +
          " (" +
          paPowMM(ST) +
          " Mana)" +
          (pay ? " · −1 AP" : "")
      );
      commit();
    }
  },
  entryUI(st, o, list, i) {
    return `<div class="row" style="margin-top:4px"><div><label>Mana Battery</label>${sel(
      `${list}.${i}.batW`,
      MECH_BAT.map((b, j) => [String(j), b[0] + " (+" + b[1] + " W, " + b[2] + " Mana)"]),
      String(o.batW | 0)
    )}</div>
      <div class="shrink"><label>Battery Mana</label>${num(`${list}.${i}.bat`, o.bat | 0, "s", 'min="0" max="' + mechCap(o, st) + '"')}</div></div>
      <div class="tiny muted" style="margin-top:4px">Switch Modes, draw from the battery, pick the Power Source and C.O.C.B.L.O.C on the Mech Mode card at the top of the sheet.</div>`;
  },
  // C.O.C.B.L.O.C Automatic: a reaction that blocks the roll for its total + 25 battery Mana
  reaction: {
    has: () => cocMode(ST) === "auto",
    when: p => OFFR.includes(p.type) || /SPELL/.test(p.type || ""),
    label: "C.O.C.B.L.O.C (block)",
    run: p => {
      const n = (p.total | 0) + 25;
      if (!techSpend(ST, n, "C.O.C.B.L.O.C")) return { txt: "C.O.C.B.L.O.C: not enough battery Mana (" + n + ")" };
      return { negate: 1, txt: "C.O.C.B.L.O.C blocked it (−" + Math.ceil(n * techX(ST)) + " battery Mana)" };
    }
  },
  always: {
    // Power Armor: 5 battery Mana for every Offensive and Reactionary Roll; recharged on a Rest; battery Mana Recovery +5 per
    // Integrated Magic Trait × batteries
    afterRoll(st) {
      if (mechFull(st) || !paOn(st)) return;
      const t = techCharge(st, "roll");
      if (t)
        (st.log = st.log || []).unshift({
          title: "Mana Battery",
          body: t.replace(/^ · /, ""),
          turn: st.cur.turn,
          t: Date.now()
        });
    },
    rest(st) {
      const B = paBatteries(st);
      if (!B.length) return;
      B.forEach(c => (c.gemMM = paCap(c)));
      delete st.cur.paOff;
      return "Power Armor batteries recharged";
    },
    turnStart(st, notes) {
      const m = paMR(st);
      if (!m) return;
      const b = paPowMM(st);
      paSet(st, b + m);
      notes.push(
        (paGem(st) ? "Special Gemstone (Power Armor)" : "Power Armor batteries") + " +" + (paPowMM(st) - b) + " Mana"
      );
    },
    // Power Armor deactivated: each equipped piece −10 Attack / Evasion / Escape; running: Integrated Physical +4 BPD, Curse +2 Curse
    mods(st) {
      const L = [],
        P = paPieces(st);
      if (!P.length) return L;
      if (!paOn(st)) {
        ["ATT", "EVA", "ESC"].forEach(k =>
          L.push([k, -10 * P.length, "Power Armor deactivated (−10 × " + P.length + " pieces)"])
        );
        return L;
      }
      const bp = paInt(st, "P"),
        cu = paInt(st, "C");
      if (bp) L.push(["BPD", 4 * bp, "Power Armor (Integrated Physical Traits ×" + bp + ")"]);
      if (cu) L.push(["CUR", 2 * cu, "Power Armor (Integrated Curse Traits ×" + cu + ")"]);
      return L;
    },
    // C.O.C.B.L.O.C Assisted: a failed Barrier Roll still protects, for 100 battery Mana
    barrierResult(st, res, p) {
      if (res.win || cocMode(st) !== "assist") return;
      if (!techSpend(st, 100, "C.O.C.B.L.O.C")) return;
      return {
        win: true,
        txt:
          (res.txt || "") +
          " · C.O.C.B.L.O.C: the failed Barrier Roll still protects (−" +
          Math.ceil(100 * techX(st)) +
          " battery Mana)"
      };
    },
    // C.O.C.B.L.O.C Automatic: Evasion disabled while the Tech runs
    sync(st) {
      if (paPieces(st).length) {
        const N = [];
        paBacklash(st, N);
        if (!st.cur.paOff && !paOn(st)) {
          st.cur.paOff = 1;
          N.push("Power Armor deactivated");
        } else if (st.cur.paOff && paOn(st)) delete st.cur.paOff;
        N.forEach(n =>
          (st.log = st.log || []).unshift({ title: "Power Armor", body: n, turn: st.cur.turn, t: Date.now() })
        );
      } else if (st.cur.paOff) delete st.cur.paOff;
      if (paItems(st).length) paItemSync(st);
      if (st.cur.paPwr && (st.cur.paPwr === "bb" ? !tcBBFor(st) : !(typeof gemState === "function" && gemState(st))))
        delete st.cur.paPwr;
      const on = cocMode(st) === "auto",
        e = fxNamed(st, "C.O.C.B.L.O.C (Automatic)");
      if (on && !e)
        addEffect(st, {
          name: "C.O.C.B.L.O.C (Automatic)",
          src: "C.O.C.B.L.O.C",
          dis: ["EVA"],
          note: "Evasion disabled; the AI blocks Offensive Rolls (reaction)"
        });
      else if (!on && e) removeEffect(st, e.id);
    },
    // the Elemental power source halves the Mana cost of its two Kinesis groups
    manaCost(st, v) {
      const s = techSrc(st),
        ts = curTraitSpell();
      if (!s || !ts || !ts.e || !(TECH_SRC[s] || []).includes(ts.e.g)) return;
      return fl(v / 2);
    }
  }
});
REG("Utility Mage", {
  rules: { halfMana: 1, noCombatSpells: 1 }
});
// Charity: give an item to an ally (damage and ID doubled); the giver can never equip it again
REG("Virtue Embodiment", {
  order: 40,
  orders: { "always.turnStart": 41 },
  // Diligence: top 20% → allies +1 AP next turn; bottom 20% fails outright
  afterRoll(st, o, res, sent) {
    const R = st.roll,
      type = R.type || "";
    if (!OFFR.includes(type) || R._sloth || !embHas(st, o, 4)) return;
    if (res.top) {
      allies().forEach(t => (t.cur.bonusAP = (t.cur.bonusAP | 0) + 1));
      log("Diligence", "Top 20%: allies +1 AP next turn");
    }
    if (res.bot) {
      sent.forEach(([t, P]) => {
        t.incoming = t.incoming.filter(x => x !== P);
      });
      log("Diligence", "Bottom 20%: the roll fails automatically" + (sent.length ? " (withdrawn)" : ""));
    }
  },
  // Chastity: −40 PP to everyone Near each turn
  turnStart(st, o, notes) {
    if (!embHas(st, o, 1)) return;
    const nearL = TABS.filter(t => t !== st && rangeBetween(st, t) === "Near");
    if (nearL.length) {
      nearL.forEach(t => (t.cur.pp = Math.max(0, (t.cur.pp | 0) - 40)));
      notes.push("Chastity: −40 PP to " + nearL.map(tabName).join(", "));
    }
  },
  aura: {
    // Humility: +5 to anyone above their Level / Category (once, whoever has it)
    mods(owner, o, st) {
      if (TABS.find(t => t !== st && virtueHas(t, 0) && aboveOf(st, t)) === owner)
        return ["OFF", "EVA", "ESC", "STR", "RES"].map(k => [k, 5, "Humility (respected)"]);
    },
    // Patience: allies Near them gain +2 BPD (cumulative) and +2 SP each turn
    turnStart(owner, o, st, notes) {
      const nearL = TABS.filter(t => t !== st && rangeBetween(st, t) === "Near");
      if (nearL.find(t => isAlly(t, st) && virtueHas(t, 5)) !== owner) return;
      const sC = computeFor(st);
      const e = fxNamed(st, "Patience");
      if (e) e.mods.BPD = (e.mods.BPD | 0) + 2;
      else
        addEffect(st, {
          name: "Patience",
          src: "Virtue Embodiment",
          mods: { BPD: 2 },
          flags: { battleOnly: 1, patience: 1 },
          note: "Grows by +2 each turn Near them; lost on moving away"
        });
      st.cur.sp = Math.min(sC.stats.SP | 0, (st.cur.sp | 0) + 2);
      notes.push("Patience: +2 BPD (total +" + fxNamed(st, "Patience").mods.BPD + "), +2 SP");
    }
  },
  always: {
    // Temperance (anyone has it, in battle): bonuses gained in battle, HP and Mana gained, and Mana costs are halved for everyone
    tempMods(st, m, t) {
      if (m && st.cur.inBattle && temperanceOn() && !t.sus)
        return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, isRollMod(k) && +v > 0 ? fl(+v / 2) : v]));
    },
    manaCost(st, v) {
      if (temperanceOn() && v > 0) return fl(v / 2);
    },
    sync(st) {
      // Patience: the Damage Bonus is Removed upon moving away from the Character
      const pe = fxNamed(st, "Patience");
      if (
        pe &&
        pe.flags &&
        pe.flags.patience &&
        !TABS.some(t => t !== st && isAlly(t, st) && virtueHas(t, 5) && rangeBetween(st, t) === "Near")
      )
        st.temps = st.temps.filter(e => e !== pe);
      const sC = computeFor(st);
      if (temperanceOn() && st.cur.inBattle && !entityOf(st)) {
        const S = st.cur._tmp || { hp: {} };
        sC.parts.forEach(p => {
          if (isInf(st, p.n)) return;
          const cur = sC.hpOf(p.n),
            was = S.hp[p.n];
          if (was != null && cur > was) st.hp[p.n] = was + fl((cur - was) / 2);
          S.hp[p.n] = st.hp[p.n] ?? cur;
        });
        if (S.mm != null && st.cur.mm > S.mm) st.cur.mm = S.mm + fl((st.cur.mm - S.mm) / 2);
        S.mm = st.cur.mm;
        st.cur._tmp = S;
      } else delete st.cur._tmp;
      // Charity: a given-away item can't be equipped by its giver
      st.items.forEach(o => {
        if (o.givenBy === TAB_ID(st) && o.eq) {
          o.eq = false;
          (st.log = st.log || []).unshift({
            title: "Charity",
            body: itemName(o) + " was given away: it can't be equipped by them again",
            turn: st.cur.turn,
            t: Date.now()
          });
        }
      });
    },
    // Charity: a given item's damage is doubled
    itemEPD(st, v, o) {
      return v * ((o && o.charityX) || 1);
    },
    // Kindness: bonuses gained in battle are halved and shared with allies; allies' penalties are halved and shared with them
    effectIn(st, def) {
      if (!def || !def.mods || def.kindShare || !st.cur || !st.cur.inBattle) return def;
      const own = virtueHas(st, 6),
        kind = TABS.find(x => x !== st && isAlly(x, st) && virtueHas(x, 6));
      const pos = Object.entries(def.mods).filter(([k, v]) => isRollMod(k) && +v > 0),
        neg = Object.entries(def.mods).filter(([k, v]) => isRollMod(k) && +v < 0);
      if (own && pos.length) {
        const half = Object.fromEntries(pos.map(([k, v]) => [k, fl(+v / 2)]));
        def = Object.assign({}, def, { mods: Object.assign({}, def.mods, half) });
        TABS.filter(x => x !== st && isAlly(x, st)).forEach(x =>
          addEffect(x, {
            name: def.name + " (Kindness)",
            src: tabName(st),
            mods: half,
            turns: def.turns,
            next: def.next,
            kindShare: 1,
            flags: { battleOnly: 1 }
          })
        );
      } else if (kind && neg.length) {
        const half = Object.fromEntries(neg.map(([k, v]) => [k, Math.ceil(+v / 2)]));
        def = Object.assign({}, def, { mods: Object.assign({}, def.mods, half) });
        addEffect(kind, {
          name: def.name + " (Kindness, shared)",
          src: tabName(st),
          mods: half,
          turns: def.turns,
          next: def.next,
          kindShare: 1,
          flags: { battleOnly: 1 }
        });
      }
      return def;
    },
    // Diligence's extra AP arrives at the start of their turn
    turnStart(st, notes) {
      if (st.cur.bonusAP) {
        st.cur.ap += st.cur.bonusAP;
        notes.push("Diligence: +" + st.cur.bonusAP + " AP");
        st.cur.bonusAP = 0;
      }
    },
    // Patience ends on moving away
    moved() {
      TABS.forEach(t => {
        const e = fxNamed(t, "Patience");
        if (e && !TABS.some(x => x !== t && isAlly(x, t) && virtueHas(x, 5) && rangeBetween(x, t) === "Near"))
          removeEffect(t, e.id);
      });
    },
    battleStart(st) {
      delete st.cur._tmp;
      st.cur.bonusAP = 0;
    }
  },
  ability: {
    cost: {},
    ui: () => {
      const v = virtueOf(ST);
      if (!virtueHas(ST, 3)) return `<span class="tiny muted">${esc(VIRTUE[v] || "")}</span>`;
      const L = ST.items.filter(o => BYKEY[o.key] && !o.dropped);
      return (
        (L.length
          ? sel(
              "",
              L.map(o => [o.id, itemName(o)]),
              "",
              'class="abil-in" data-in="k" style="width:auto"'
            )
          : "") + pickTab(allies(), "ally")
      );
    },
    ok: () => (virtueHas(ST, 3) ? "" : VIRTUE[virtueOf(ST)] + " has no action (it works by itself)"),
    use: i => {
      const o = ST.items.find(x => x.id === i.k),
        t = tabOf(i.t);
      if (!o || !t) return false;
      ST.items = ST.items.filter(x => x !== o);
      o.eq = false;
      o.charityX = 2;
      o.givenBy = TAB_ID(ST);
      const mx = itemProps(BYKEY[o.key], o).od;
      o.od = (o.od ?? mx) * 2;
      t.items.push(o);
      return (
        itemName(o) +
        " given to " +
        tabName(t) +
        ": damage, ID and MM doubled; " +
        tabName(ST) +
        " can never equip it again"
      );
    }
  }
});
