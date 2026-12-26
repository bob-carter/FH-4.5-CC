// ======================= EFFECTS ENGINE =======================
// One store for every temporary buff / debuff and every Sustained or lasting Spell: st.temps.
// An effect: {id,name,src,mods,turns|null,next,note, dis:[rolls], dice:{set:size}, flags:{...}, tick:{heal,all}, stage,
//             sus:{link,by,byName,spell,tier,cost}} — mods / dis / dice feed compute(); flags are read by the roll, damage and
// turn hooks below. Sustained Spells are paid by their caster at the start of every turn (Base Mechanics) and end on the
// listed cancel conditions; a cancelled Spell can't be recast for 2 turns. Status Effects (st.status) share the panel and timers.
const FX_TIERS = ["Minor", "Moderate", "Major", "Monumental", "Magnificent"];
const tierIx = t => Math.max(0, FX_TIERS.indexOf(t));
const ROLLSETS = {
  OFF: ["ATT", "GRA", "LEW", "CUR", "VIO"],
  CORE: ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "STR"],
  PHYS: ["ATT", "GRA", "LEW", "VIO"]
};
const fxList = st => st.temps || (st.temps = []);
// the effects that apply now: one another effect overrides (e.overrides: Immoveable over Overwhelming Force) stays on without
// applying, and while Grounded (flags.ground) the effects keeping them Airborne don't apply. Read-only: never assign it to temps
const fxLive = st => {
  const L = fxList(st);
  if (!L.some(e => e.overrides || (e.flags && e.flags.ground))) return L;
  const ov = new Set(L.flatMap(e => e.overrides || [])),
    gr = L.some(e => e.flags && e.flags.ground && !ov.has(e.name));
  return ov.size || gr ? L.filter(e => !ov.has(e.name) && !(gr && e.flags && e.flags.airborne)) : L;
};
const fxFlag = (st, f) => fxLive(st).find(t => t.flags && t.flags[f]);
const fxNamed = (st, n) => fxList(st).find(t => t.name === n);
// Action Negation (Base Mechanics): Neutral Actions Disabled for 1 Turn (Abilities, Changing Position, Equipping, Item actions,
// Neutral Spells): why st can't take one now, or ""
const neutralOff = st => (fxFlag(st, "noNeutral") ? "Neutral Actions are Disabled this Turn (Action Negation)" : "");
// Stillness itself (not Chlorhexidine's flag): on st now
const stillOn = st => {
  const s = fxFlag(st, "stillness");
  return !!s && s.name === "Stillness";
};
// Stillness: Does not prevent ... Roll Penalties caused by Curses or Characteristics (the effect's source or name is one)
function stillExempt(st, e) {
  if (!stillOn(st)) return false;
  if (/Curse/i.test(e.src || "")) return true;
  const x = E.find(z => (z.n === e.name || z.n === e.src) && z.b !== "Item");
  return !!x && ["Curse", "Body", "Soul"].includes(x.b);
}
function addEffect(st, def) {
  const e = Object.assign({ id: uid(), name: "Effect", src: "", mods: {}, turns: null }, def);
  if (fxFlag(st, "stillness") && e.mods && Object.values(e.mods).some(v => +v < 0) && !e.sus && !stillExempt(st, e))
    return null; // Stillness blocks new penalties
  if (e.unique) {
    const old = fxNamed(st, e.name);
    if (old) fxEnd(st, old, "replaced");
  }
  if (dvTruthNear()) e.at = st.cur.turn; // Truth deals with an Immediate Spell only in the Turn it was cast
  fxList(st).push(e);
  return e;
}
function removeEffect(st, id) {
  st.temps = fxList(st).filter(t => t.id !== id);
}
// timers: effects with a turn count tick down at End Turn; sustained ones last until cancelled
function tickEffects(st, notes) {
  const tick = a =>
    a.filter(x => {
      if ((x.next && !(x.flags && x.flags.nextTurns)) || x.turns == null) return true;
      x.turns--;
      if (x.turns <= 0) {
        notes.push(x.name + " ended");
        return false;
      }
      return true;
    });
  st.temps = tick(fxList(st));
  st.status = tick(st.status);
}

// ---- per-Spell definitions: (tier, ctx) → effect fields. ctx = {caster, target, ts, inputs}
const PCT20 = [20, 40, 60, 80, 95],
  HEALPCT = [5, 10, 15, 20, 25],
  EMPOWER = [8, 16, 24, 32, 40],
  HOLD = [20, 40, 60, 80, 100];
const FX_DEFS = {};

// who a Neutral Spell lands on: Single → the chosen character (or the caster); AOE → the chosen Group; Omni → everyone
let FX_CONC = 1;
function fxTargets(ts) {
  if (CBO_T) return ((FX_CONC = 1), [CBO_T]); // a landed Combo's Spell reaches the one it hit
  const L = fxTargetsRaw(ts);
  FX_CONC = 1;
  if (typeof spellAttract !== "function") return L;
  const a = spellAttract(L, tsTier(ts));
  FX_CONC = a.n;
  if (a.L === L && L.length && REG_N) {
    const b = idealBound();
    if (b) {
      note(ts.name + " is Redirected to " + tabName(b.t) + "'s " + itemName(b.o) + " (Spellbound).");
      return []; // its effects reach the Item, not a Character
    }
  }
  return a.L;
}
function fxTargetsRaw(ts) {
  return ts.e && ts.e.cdef ? cxTargets(ts.e.cdef, fxTargetsAll(ts)) : fxTargetsAll(ts);
}
function fxTargetsAll(ts) {
  const R = ST.roll,
    tp = tsType(ts);
  if ((REGS[ts.name] || {}).selfOnly) return [ST]; // a Spell that only changes its caster
  if (tp === "Omni") return TABS.slice();
  if (tp === "AOE") {
    encNormalize();
    const g = ENC.groups.find(x => x.id === R.vsGroup) || groupOf(ST);
    return g ? g.members.map(tabOf).filter(Boolean) : [ST];
  }
  const t = R.vs && tabOf(R.vs);
  return [t || ST];
}
const isSustained = ts => /Sustained Spell/.test(ts.e.meta || "");
function fxCooldown(st, name) {
  const c = (st.cur.fxCD || {})[name];
  return c && c > st.cur.turn ? c - st.cur.turn : 0;
}
// can this Spell be cast now? (cooldown after a cancel, one instance per caster)
function fxCastBlock(ts) {
  if (cboIs(ts.e.cdef)) {
    const w = cboOk(ts.e.cdef);
    if (w) return w;
  }
  if (!FX_DEFS[ts.name] && !isSustained(ts)) return "";
  const cd = fxCooldown(ST, ts.name);
  if (cd) return ts.name + " was cancelled: it can be cast again in " + cd + " turn" + (cd > 1 ? "s" : "");
  if (
    isSustained(ts) &&
    (ST.cur.sustain || []).filter(s => s.name === ts.name).length >=
      (regRule(ST, "sustainTwice") && sustainTwiceReady(ST) ? 2 : 1)
  )
    return ts.name + " is already being sustained (cancel it first)";
  return "";
}
function castFx(ts, cost) {
  if (cboIs(ts.e.cdef)) return cboCast(ts, cost); // a Combo Spell: both its Spells (reg/custom-combo.js)
  const tier = tsTier(ts),
    def = FX_DEFS[ts.name],
    sus = isSustained(ts);
  if (!def && !sus) return "";
  if (ts.e.cdef) cost = cxCastStart(ts, cost);
  if (ts.e.cdef && ts.key) return ""; // a Custom Spell that is rolled: its effects come when it lands (reg/custom.js cxLand)
  // cast at triple cost (Motionless Casting): the upkeep from the next turn is the original cost
  if (ST.cur.motionless || ST.cur.motionlessLast === ST.cur.turn) {
    cost = fl(cost / 3);
    delete ST.cur.motionlessLast;
  }
  const T = fxTargets(ts),
    link = uid(),
    out = [];
  let anySus = false;
  T.forEach(t => {
    {
      let mi = magicImmune(t, ts.name, false) || (t !== ST && immuneTo(t, ts.name));
      // an immunity this same Spell just gave them doesn't stop it (Magnificent Miniaturize gives Super Mini, immune to Miniaturize)
      if (mi && fxList(t).some(e => e.name === ts.name && (e.grant || []).includes(mi))) mi = "";
      if (!mi && t !== ST) mi = cyGuardTrait(t, ts.name, ST); // Antivirus, Firewall
      if (mi) {
        out.push(tabName(t) + " (immune: " + mi + ")");
        return;
      }
    }
    const x = { caster: ST, target: t, ts, apply: 1, inputs: { roll: ST.roll.fxRoll, roll2: ST.roll.fxRoll2 } };
    const f = def ? def(tier, x) : { note: entrySummary(ts.e) };
    // pulled onto one character (Spell Magnet, Spellbound): (Stat / Roll Modifier) × Number of Targets
    if (FX_CONC > 1 && f && f.mods)
      f.mods = Object.fromEntries(
        Object.entries(f.mods).map(([k, v]) => [k, typeof v === "number" && !/[*\/]$/.test(k) ? v * FX_CONC : v])
      );
    if (typeof spellMagnetHit === "function" && ts.name !== "Spell Magnet") spellMagnetHit(t, tier);
    if (f && f.skip) {
      out.push(tabName(t) + " (" + f.skip + ")");
      return;
    } // the record sent it another way (a roll against Undead)
    if (t !== ST) {
      const w = fetishOn(t, [ts.name]);
      if (w) out.push(w);
    }
    const isSus = f.sustained !== false && sus;
    if (isSus) anySus = true;
    (f.cancels || []).forEach(n => {
      const o = fxNamed(t, n);
      FX_CANCEL_BY = ts.name; // a Spell that cancels another counts as Canceling it (Spellbound)
      try {
        if (o) fxEnd(t, o, ts.name);
      } finally {
        FX_CANCEL_BY = "";
      }
    });
    const e = addEffect(
      t,
      Object.assign(
        {
          name: ts.name,
          src: (t === ST ? "" : tabName(ST) + " · ") + tier + " " + tsType(ts) + (isSus ? " · Sustained" : "")
        },
        f,
        { sustained: undefined, cancels: undefined },
        f.did !== undefined ? { did: undefined } : {},
        isSus ? { sus: { link, by: TAB_ID(ST), byName: tabName(ST), spell: ts.name, tier, cost } } : {}
      )
    );
    if (e && e.flags && e.flags.hibernate) hibernateApply(e);
    if (e) out.push(tabName(t) + (f.did ? " (" + f.did + ")" : ""));
    else out.push(tabName(t) + " (blocked by Stillness)");
  });
  if (anySus)
    (ST.cur.sustain = ST.cur.sustain || []).push(
      Object.assign(
        { link, name: ts.name, tier, cost, targets: T.map(TAB_ID) },
        ts.o && ts.o.item ? { item: ts.o.item.id } : {}, // cast from an Enhanced Armory item's Trait (itemModSync)
        ts.o && ts.o.rapeBy ? { rapeBy: ts.o.rapeBy } : {}, // an Equipped R.A.P.E's Trait: its Mana keeps it up
        // cast from a Grimoire: it lasts the Turns bought when it was Stored (no upkeep), this one counted
        ST.cur.freeCast && ST.cur.freeCast.turns ? { paid: ST.cur.freeCast.turns - 1 } : {}
      )
    );
  if (ts.name === "Highlight")
    TABS.forEach(t => {
      ["Invisibility", "Stealth"].forEach(n => {
        const o = fxNamed(t, n);
        if (o) fxEnd(t, o, "Highlight");
      });
    });
  return (
    " · " +
    ts.name +
    " on " +
    out.join(", ") +
    (anySus ? " (sustained: " + cost + " Mana at the start of each turn)" : "")
  );
}
// losing the means to stay up (Flight undone, Vacuum Jump! disabled, Wings broken, the Artificial Lift destroyed, the Umbrella's float
// over): an Airborne character with nothing else keeping them up (reg/elevation.js elevMeans) goes into Freefall and lands at the start
// of their next Turn (20% of their Max Total HP to every body part and Knock Down, unless they can Land Safely then: safeLand).
// Forcibly Grounded by gravity: no damage. Returns the text, or "" when they don't fall
function fallDown(t, src) {
  if (elevPinned(t)) return freefallLand(t, true);
  const l = elevOf(t);
  if (l !== "Airborne" && !(l === "Floating" && src === "Levitation")) return "";
  if (elevMeans(t, l, src).length) return "";
  return freefallStart(t, src);
}
// end one sustained Spell (link) or all of a caster's (link null); starts the 2-turn cooldown
let FX_CANCEL_BY = ""; // set while a Spell cancels another (its name)
function sustainCancel(st, link, why) {
  const L = (st.cur.sustain || []).filter(s => !link || s.link === link);
  if (!L.length) return "";
  const falls = [];
  L.forEach(s => {
    TABS.forEach(t => {
      const gone = fxList(t).filter(e => e.sus && e.sus.link === s.link);
      const sb = spellboundTake(t, gone, why); // Spellbound improved by Refined Gold: a Canceled Spell goes to them instead (reg/soul-s.js)
      if (sb) falls.push(sb);
      t.temps = fxList(t).filter(e => !(e.sus && e.sus.link === s.link));
      // Don't Feel A Thing, however it ends: what it held back is applied at once
      gone
        .filter(e => e.flags && e.flags.numb)
        .forEach(e => {
          const r = numbRelease(t, e);
          if (r) falls.push(tabName(t) + ": " + r);
        });
      // undone while it kept them in the air (Flight, Levitation): the Elevation sync starts the Freefall (reg/elevation.js elevSync)
      if (why !== "battle ended" && gone.some(e => e.flags && (e.flags.airborne || e.flags.floating))) {
        const f = fallDown(t, (gone.find(e => e.flags && (e.flags.airborne || e.flags.floating)) || {}).name);
        if (f) falls.push(tabName(t) + ": " + f);
      }
    });
    (st.cur.fxCD = st.cur.fxCD || {})[s.name] =
      st.cur.turn + Math.max(0, (resOn(st, "Utility Mage") ? 1 : 2) - dcCD(st, s.name)); // Utility Mage · Resonate: −1 turn; Dramatic Call: Cooldown Reduced
  });
  st.cur.sustain = (st.cur.sustain || []).filter(s => !L.includes(s));
  const txt =
    L.map(s => s.name).join(", ") +
    " cancelled" +
    (why ? " (" + why + ")" : "") +
    (falls.length ? " · " + falls.join(" · ") : "");
  if (st === ST) log("Sustained Spell cancelled", txt);
  else st.log.unshift({ title: "Sustained Spell cancelled", body: txt, turn: st.cur.turn, t: Date.now() });
  return txt;
}
const sustainBreak = (st, why) =>
  auto("sustainBreak") && (st.cur.sustain || []).length ? sustainCancel(st, null, why) : "";

// ---- start of the next turn (run from End Turn): upkeep, heals, Auto-Revive
function fxTurnStart(st, notes) {
  if (typeof singRun === "function") singRun(st, notes); // Singularity's delayed Spells
  const sC = st === ST ? C : computeFor(st);
  // upkeep: a record can keep it up another way (Talisman User's Talismans)
  if (auto("sustainUpkeep"))
    for (const s of (st.cur.sustain || []).slice()) {
      if (s.paid != null) {
        if (s.paid > 0) {
          s.paid--;
          notes.push(s.name + " kept up by its stored Turns (" + s.paid + " more)");
        } else notes.push(sustainCancel(st, s.link, "its stored Turns are over"));
        continue;
      }
      const u = REG_N && regFirst("upkeep", st, s);
      if (u) {
        notes.push(u);
        continue;
      }
      if (manaHave(st) >= s.cost) {
        manaSpend(st, s.cost);
        notes.push(s.name + " sustained (−" + s.cost + " Mana)");
      } else notes.push(sustainCancel(st, s.link, "not enough Mana"));
    }
  for (const e of fxList(st).filter(e => e.upkeepAP)) {
    if (e.flags && e.flags.airborne && umbUp(st)) {
      notes.push(e.name + " kept up (0 AP: Umbrella)");
      continue;
    }
    if (st.cur.ap >= e.upkeepAP) {
      st.cur.ap -= e.upkeepAP;
      notes.push(e.name + " kept up (−" + e.upkeepAP + " AP)");
    } else {
      removeEffect(st, e.id);
      notes.push(e.name + " ended (no AP)");
    }
  }
  if (!auto("fxTicks")) return;
  for (const e of fxList(st)) {
    if (e.tick && e.tick.physEvery && sC.hpOf("Main Body") > 0) {
      e.tc = (e.tc | 0) + 1;
      if (e.tc % e.tick.physEvery === 0) {
        const i = st.status.findIndex(x => (STATUS[x.name] || {}).t === "Physical");
        if (i >= 0) notes.push(e.name + ": " + st.status.splice(i, 1)[0].name + " removed");
      }
    } // tick.physEvery: a Physical Status Effect removed every n turns
    // tick.harm: the same percentage as damage instead (all: every body part), and that much PP gained (healing turned on the Undead)
    if (e.tick && e.tick.harm) {
      const h = e.tick.all ? null : Math.ceil((sC.totalHPmax * e.tick.harm) / 100);
      let pp = 0;
      if (e.tick.all)
        sC.parts.forEach(p => {
          const d = Math.ceil((sC.maxOf(p.n) * e.tick.harm) / 100);
          st.hp[p.n] = Math.max(0, sC.hpOf(p.n) - d);
          pp += d;
        });
      else {
        // tick.part: the Body Part chosen (Slow Heal on the Undead)
        const hp = sC.parts.some(p => p.n === e.tick.part) ? e.tick.part : "Main Body";
        st.hp[hp] = Math.max(0, sC.hpOf(hp) - h);
        pp = h;
      }
      st.cur.pp = Math.min(sC.ppMax, (st.cur.pp | 0) + pp);
      notes.push(
        e.name +
          ": −" +
          (e.tick.all
            ? e.tick.harm + "% HP to every body part"
            : h + " HP" + (e.tick.part ? " (" + e.tick.part + ")" : "")) +
          ", +" +
          pp +
          " PP"
      );
    }
    if (e.tick && e.tick.heal && !fxFlag(st, "noHeal") && sC.hpOf("Main Body") > 0) {
      const hf = blessedF(st, "Loved Existence"); // Sanctified: All HP Recovered is Doubled
      if (e.tick.all) {
        sC.parts.forEach(p => {
          if (cyPart(st, p.n)) return; // Vitakinesis never Restores a Cybernetic part
          const mx = sC.maxOf(p.n);
          st.hp[p.n] = Math.min(mx * ovX(e, st), sC.hpOf(p.n) + Math.ceil((mx * e.tick.heal * hf) / 100));
        });
        notes.push(e.name + ": +" + e.tick.heal + "% HP to every body part");
      } else {
        const h =
          Math.ceil((sC.totalHPmax * e.tick.heal * hf) / 100) *
          (typeof gauzeX === "function" ? gauzeX(st, "Main Body") : 1);
        // a Cybernetic Main Body isn't Restored: the other part that misses the most takes it
        const to = !cyPart(st, "Main Body")
          ? "Main Body"
          : (
              sC.parts
                .filter(p => !cyPart(st, p.n) && sC.hpOf(p.n) < sC.maxOf(p.n))
                .sort((a, b) => sC.maxOf(b.n) - sC.hpOf(b.n) - (sC.maxOf(a.n) - sC.hpOf(a.n)))[0] || {}
            ).n;
        if (to) st.hp[to] = Math.min(sC.maxOf(to) * ovX(e, st), sC.hpOf(to) + h);
        notes.push(
          e.name +
            (to
              ? ": +" + h + " HP" + (to === "Main Body" ? "" : " (" + to + ")")
              : ": the Cybernetic parts aren't restored")
        );
      }
      // an ally's healing Spell restored their HP: Tribute (reg/blessing.js)
      {
        const by = TABS.find(t => t !== st && tabName(t) === e.src && isAlly(t, st));
        const tb = by && typeof tribute === "function" ? tribute(st, by) : "";
        if (tb) notes.push(tb.replace(/^ · /, ""));
      }
    }
    if (e.flags && e.flags.autoRevive && sC.hpOf("Main Body") <= 0 && !st.cur.revived) {
      st.cur.revived = 1; // Will Only Activate Once Per Battle (cleared at battle start / end: Auto-Revive's record)
      const full = regRule(tabOf(e.sus && e.sus.by) || st, "fullRevive");
      sC.parts.forEach(p => {
        if (sC.hpOf(p.n) <= 0) st.hp[p.n] = full ? sC.maxOf(p.n) : 1;
      });
      st.status = st.status.filter(s => !(STATUS[s.name] && STATUS[s.name].t === "Physical"));
      removeEffect(st, e.id);
      notes.push("Auto-Revive: revived, Physical Status Effects removed"); // Cybernetic parts too, as Revive
    }
  }
}

// ---- Hibernate stages: penalties grow with the stage; a Resistance Roll once per turn moves it
function hibernateApply(e) {
  const s = e.stage | 0,
    p = -2 * s;
  e.mods = { OFF: p, EVA: p, ESC: p, STR: p, RES: p };
  // the Stage table (Google Doc 2026-11-27; user 2026-11-28): Stage 2 Spell Damage halved, 3 Physical Damage halved, 4 rolls
  // made twice (lower kept), 5 AP Cost doubled, 6 only Resistance and Sensitivity; lower Stages' penalties persist
  if (s >= 2) e.mods["SD/"] = 2;
  if (s >= 3) e.mods["PD/"] = 2;
  e.dis = s >= 6 ? ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "STR"] : [];
  if (s >= 4) e.flags.twice = 1;
  else delete e.flags.twice;
  if (s >= 5) e.flags.apX = 1;
  else delete e.flags.apX;
  e.note =
    "Stage " +
    s +
    (s >= 2 ? " · Spell Damage halved" : "") +
    (s >= 3 ? " · Physical Damage halved" : "") +
    (s >= 4 ? " · rolls made twice, lower kept" : "") +
    (s >= 5 ? " · AP costs doubled" : "") +
    (s >= 6 ? " · only Resistance and Sensitivity" : "");
}
function hibernateCheck(total) {
  const e = fxFlag(ST, "hibernate");
  if (!e || e.checked === ST.cur.turn) return "";
  e.checked = ST.cur.turn;
  const s0 = e.stage | 0;
  const up = e.sus && regBoost(tabOf(e.sus.by), "hibernateHarder") ? 10 : 0;
  if (total >= 80 + up) {
    if (s0 <= 1) {
      const by = e.sus && tabOf(e.sus.by);
      if (by) sustainCancel(by, e.sus.link, "broke free");
      else removeEffect(ST, e.id);
      return " · Hibernate broken";
    }
    e.stage = s0 - 1;
  } else if (total >= 50 + up) {
  } else if (total >= 21 + up) e.stage = Math.min(6, s0 + 1);
  else e.stage = Math.min(6, s0 + 2);
  {
    const cs = e.sus && tabOf(e.sus.by);
    if (total < 50 + up && spiralOn(cs, ST)) e.stage = Math.min(6, e.stage + 1);
  }
  hibernateApply(e);
  return " · Hibernate stage " + s0 + " → " + e.stage;
}
// Overflowing Vitality: the caster's heals may go up to double Max HP (Divine Healer: "up to over Triple of Max HP")
function ovX(e, st) {
  const by = (e.sus && tabOf(e.sus.by)) || TABS.find(t => tabName(t) === e.src) || st;
  return regRule(by, "vitalityX2") ? (regRule(by, "divineHealer") ? 3 : 2) : 1;
}

// ---- roll hooks (doCombatRoll)
// before rolling: Marked / Invisibility on the target change the attacker's dice
// t is hidden (flag names: invisible / stealth) from the viewer v
// a lit battlefield (flags.lit: Highlight): Smoke Bombs, True Invisibility, Stealth and Invisibility do nothing; traps are ignored
const litAll = () => TABS.some(t => fxFlag(t, "lit"));
// Curse Sight (rule seesCursed): viewer v sees through t's hiding (Smoke Bomb, True Invisibility, Stealth, Invisibility, False Doll) while t has an active Curse
const cursedSeen = (v, t) =>
  !!v && !!t && !!regRule(v, "seesCursed") && t.bc.some(o => BYKEY[o.key] && BYKEY[o.key].b === "Curse" && !o.dis);
const seesThrough = (t, v) =>
  !!(
    litAll() ||
    fxFlag(t, "gleamed") ||
    fxFlag(t, "glow") ||
    (fxFlag(t, "noise") && v && rangeBetween(t, v) === "Near") || // Noise Maker: against Near Characters
    (regRule(v, "seesHidden") && (!regRule(t, "scentless") || regBoost(v, "noseAll"))) ||
    cursedSeen(v, t) ||
    thermalSees(v, t) // the Visor's Thermal (reg/item-combat.js)
  );
// a spiral (Spiral Pupils) from caster c works on t only while both can see each other: no worn rule noSight (Blindfold) or rule noSight
// on either, neither hidden from the other, and t not immune to the effect (Headless, Blind Savant)
const sightless = st => !!(wornRule(st, "noSight") || regRule(st, "noSight") || noEvil(st, "Sight"));
function spiralOn(c, t) {
  const e = c && fxFlag(c, "spiral");
  return !!e && !!t && !sightless(c) && !sightless(t) && !hiddenFrom(t, c) && !hiddenFrom(c, t) && !immuneTo(t, e.name);
}
function hiddenFrom(t, v, flags) {
  return (flags || ["invisible", "stealth"]).some(f => fxFlag(t, f)) && !seesThrough(t, v);
}
function fxDiceVs(key, dice) {
  if (!OFFR.includes(key)) return [dice, ""];
  {
    // a spell form that sound carries past sight (spellForm.seesAll: Sonic Boom)
    const F = ST.roll.spForm && REGS[ST.roll.spForm];
    if (F && F.spellForm && F.spellForm.seesAll) return [dice, ""];
  }
  const T = rollTargets();
  if (T.length !== 1) return [dice, ""];
  const t = T[0];
  if (markAim(t)) return [100, "Marked target: d100"];
  if (fxFlag(t, "smoke") && !litAll() && !cursedSeen(ST, t) && !immuneTo(ST, "Smoke Bomb"))
    return [10, "In the smoke: d10"]; // an attacker Immune to Smoke Bomb (Blind Savant) rolls as usual
  // Padded Paws against Blind Savant / Animal Ears Near: two dice tiers down
  if (
    (fxFlag(t, "stealth") || fxFlag(t, "invisible") || fxFlag(t, "smoke")) &&
    pawsQuiet(t) &&
    tracksByEar(ST) &&
    !seesThrough(t, ST)
  ) {
    const d = diceDown(dice, 2);
    return [d || 1, "Padded Paws: d" + (d || "— (disabled)")];
  }
  if (hiddenFrom(t, ST)) return [10, tabName(t) + " is unseen: d10"];
  return [dice, ""];
}
// sending: an Invisible attacker's Physical actions (an Unseen Danger caster's Combat Spells) are defended with d10 Evasion / Shield / Barrier
// (the attack that ends Invisibility still counts: HID_E keeps it from before fxOnAttack, for that one send)
let HID_E = null;
// (Stealth: every Offensive Roll, Evasion only)
function fxHiddenDef(P, t, phys, spell, off) {
  const inv = HID_E && HID_E.flags && HID_E.flags.invisible ? HID_E : fxFlag(ST, "invisible"),
    stl = HID_E && HID_E.flags && HID_E.flags.stealth ? HID_E : fxFlag(ST, "stealth");
  const e = phys && inv ? inv : spell && fxFlag(ST, "unseen") ? fxFlag(ST, "unseen") : off && stl ? stl : null;
  if (!e || (e !== fxFlag(ST, "unseen") && seesThrough(ST, t)) || (immuneTo(t, e.name) && !thermalCold(t, ST))) return;
  P.defDice = Object.assign({}, P.defDice, e === stl && e !== inv ? { EVA: 10 } : { EVA: 10, SHD: 10, BAR: 10 });
  P.label += " (unseen: d10 " + (e === stl && e !== inv ? "Evasion" : "defences") + ")";
}
// after rolling: Jinx / Lucky / Rigged / Fixed / Hibernate (roll twice) on the roller
// Rigged / Fixed leave only the rolls they list alone: Attack, Lewd, Grapple, Violate, Curse, Evasion, Escape, Struggle, Resistance,
// Sensitivity (a Barrier, a Shield or a Spell roll is affected)
const FX_RAW_CORE = ["ATT", "LEW", "GRA", "VIO", "CUR", "EVA", "ESC", "STR", "RES"];
// Disoriented (Disorientation): Two Successful Attack, Evasion, Escape, Struggle, Resistance, or Barrier Rolls in succession per Action —
// rolled twice and the lower kept (one opposing roll: both succeed exactly when the lower does); DISO keeps both for the double failure
const DISO_ROLLS = ["ATT", "EVA", "ESC", "STR", "RES", "BAR"];
let DISO = null;
function fxRaw(type, raw, dice, key) {
  const notes = [];
  DISO = null;
  const core = FX_RAW_CORE.includes(type) || /^SEN/.test(type);
  if (!core && fxFlag(ST, "rigged")) {
    raw = 1;
    notes.push("Rigged: 1");
  }
  if (!core && fxFlag(ST, "fixed")) {
    raw = dice;
    notes.push("Fixed: max");
  }
  const h = fxFlag(ST, "twice");
  if (h && core) {
    const r2 = rnd(dice);
    if (r2 < raw) {
      notes.push("Hibernate: rolled twice (" + raw + ", " + r2 + "), lower kept");
      raw = r2;
    } else notes.push("Hibernate: rolled twice (" + raw + ", " + r2 + "), lower kept");
  }
  if (fxFlag(ST, "diso") && DISO_ROLLS.includes(key || type)) {
    const r2 = rnd(dice);
    DISO = [Math.min(raw, r2), Math.max(raw, r2)];
    notes.push("Disoriented: rolled twice (" + raw + ", " + r2 + "), both must succeed");
    raw = DISO[0];
  }
  return [raw, notes];
}
function fxResult(raw, dice, total, cap) {
  let out = total,
    note = "",
    jinxed = false;
  const j = fxFlag(ST, "jinx"),
    l = fxFlag(ST, "lucky");
  // Jinx and Lucky on the same character neutralize each other (Magic Traits: "The Effects of Jinx can be neutralized with Lucky")
  if (j && l) return [total, "Jinx and Lucky neutralize each other"];
  if (j && raw <= Math.ceil((dice * j.flags.jinx) / 100)) {
    out = 1;
    jinxed = true;
    note = "Jinx: automatic failure (bottom " + j.flags.jinx + "%)";
  } else if (l && raw > dice - Math.ceil((dice * l.flags.lucky) / 100)) {
    out = cap;
    note = "Lucky: automatic success (top " + l.flags.lucky + "%)";
    ST.cur.luckyHit = 1; // its Physical / Elemental Status Effect is guaranteed (Lucky's send, reg/magic-j-p.js)
  }
  if (jinxed) {
    ST.hp["Main Body"] = Math.max(0, C.hpOf("Main Body") - 5);
    note += " · 5 True Damage to the Main Body";
  }
  return [out, note];
}
// offensive rolls end Invisibility / Stealth on the roller
// end an effect early; a Sustained Spell is cancelled for everyone it affects (and its caster's upkeep and cooldown follow)
function fxEnd(st, e, why) {
  const by = e.sus && tabOf(e.sus.by);
  if (by) sustainCancel(by, e.sus.link, why);
  else removeEffect(st, e.id);
}
function fxOnAttack() {
  if (fxFlag(ST, "unseen")) return "";
  const L = fxList(ST).filter(e => e.flags && e.flags.endOnAttack);
  if (L.length && regRule(ST, "lnw"))
    ST.cur.lnw = { turn: ST.cur.turn, e: JSON.parse(JSON.stringify(Object.assign({}, L[0], { id: undefined }))) };
  L.forEach(e => fxEnd(ST, e, "attacked"));
  return L.length ? " · " + L.map(e => e.name).join(", ") + " ended" : "";
}
// incoming hit on the active character: damage multipliers and HP floors
// Damage-taken multipliers and dividers combine like Roll Multipliers (user ruling 2026-10-29): multipliers add (×2 and ×2 = ×4),
// dividers add (÷2 and ÷2 = ÷4), and together they subtract (factorOf). Sources: every effect's dmgTakenX (below 1 a divider) and
// dmgTakenHalf, and the entry flags; an effect with dmgTakenOnly strengthens the entry's own one and replaces it (Overwhelming
// Force's ¼ for Lead Weight's ½, Weightless's ×4 for Feather Weight's ×2). A ×0 (Immoveable) takes nothing
function fxOnHit(part, d, p) {
  const msgs = [];
  if (d) {
    const L = [];
    const fx = fxLive(ST).filter(e => e.flags),
      repl = fx.some(e => e.flags.dmgTakenOnly);
    fx.forEach(e => {
      if (e.flags.dmgTakenX != null) L.push([e.flags.dmgTakenX, e.name]);
      if (e.flags.dmgTakenHalf) L.push([0.5, e.name]);
    });
    // a Gyrokinesis Custom Spell ignores Lead and Feather Weight (p.cxGyro)
    if (!repl && !cxNoWeight(ST, p)) {
      if (C.flags.dmgTakenX) L.push([C.flags.dmgTakenX, "Direct Damage taken"]);
      if (C.flags.dmgTakenHalf && !(p && p.harm)) L.push([0.5, "Direct Damage taken"]); // Harm bypasses Lead Weight
    }
    if (p && fallenVsPure(ST, tabOf(p.fromId))) L.push([2, "Fallen, against a Pure Magical Girl"]);
    // Profane: Pained Existence: All HP Damage is Doubled (each pick)
    blessedOn(ST, "Pained Existence").forEach(p => L.push([2, p.mod + ": " + p.n]));
    if (L.some(([v]) => v === 0)) {
      d = 0;
      msgs.push(L.find(([v]) => v === 0)[1] + " ×0");
    } else if (L.length) {
      let mul = 0,
        div = 0;
      L.forEach(([v]) => {
        if (v > 1) mul += v;
        else if (v < 1) div += 1 / v;
      });
      const f = factorOf(mul, div);
      if (f !== 1) {
        d = fl(d * f);
        msgs.push(
          L.map(x => x[1])
            .filter((n, i, A) => A.indexOf(n) === i)
            .join(", ") +
            " " +
            factorTxt(f)
        );
      }
    }
  }
  {
    const az = fxFlag(ST, "anyDmgZero");
    if (az && d > 0) {
      d = C.hpOf(part);
      msgs.push(az.name + ": " + part + " to 0");
    }
  }
  const cur = C.hpOf(part);
  let floor = 0;
  if (part !== "Main Body" && fxFlag(ST, "clot")) floor = 1;
  if (part === "Main Body" && fxFlag(ST, "noDefeat")) floor = 1;
  if (floor && cur - d < floor) {
    d = Math.max(0, cur - floor);
    msgs.push((part === "Main Body" ? "Fate Defiance" : "Clot") + ": stays at " + floor + " HP");
  }
  const st = fxList(ST).filter(e => e.flags && e.flags.endOnHit);
  st.forEach(e => fxEnd(ST, e, "hit"));
  if (st.length) msgs.push(st.map(e => e.name).join(", ") + " ended");
  return [d, msgs.length ? " (" + msgs.join("; ") + ")" : ""];
}
// Don't Feel A Thing: hold Sensitivity damage / Mana loss (and the Additional Effects, actions-sens.js) back; the Spell ends after 20
// Sensitivity Rolls (numbEnd, once that roll's effects are held). However it ends (Canceled, its Trait Disabled, the battle over),
// everything held is applied at once (numbRelease, from sustainCancel)
function fxNumb(mana, dmg) {
  const e = fxFlag(ST, "numb");
  if (!e) return "";
  e.deferred = e.deferred || { hp: 0, mm: 0 };
  e.deferred.hp += dmg;
  e.deferred.mm += mana;
  e.count = (e.count | 0) + 1;
  if (e.count >= 20) return "numbed (20/20)";
  e.note =
    "Sensitivity results give PP only (" +
    e.count +
    "/20 · held back: " +
    e.deferred.mm +
    " Mana, " +
    e.deferred.hp +
    " HP)";
  return "numbed (" + e.count + "/20)";
}

function numbRelease(t, e) {
  if (!e || e.released || !t.hp) return "";
  e.released = 1;
  const D = e.deferred || {},
    c = computeFor(t),
    mp = c.parts.find(p => p.n === "Main Body") ? "Main Body" : "Head";
  t.cur.mm = Math.max(0, (t.cur.mm | 0) - (D.mm | 0));
  t.hp[mp] = Math.max(0, c.hpOf(mp) - (D.hp | 0));
  const names = [],
    prev = ST;
  ST = t; // addStatus / prompt_ act on the active character
  try {
    for (const x of D.fx || []) {
      if (x.temp) t.temps.push(Object.assign({}, x.temp, { id: uid() }));
      else if (x.s) addStatus(x.s);
      else if (x.p) prompt_(x.p[0], x.p[1], x.p[2]);
      names.push(x.temp ? x.temp.name : x.s || x.p[0]);
    }
  } finally {
    ST = prev;
  }
  return (
    "Don’t Feel A Thing ended: −" +
    (D.mm | 0) +
    " Mana, −" +
    (D.hp | 0) +
    " HP" +
    (names.length ? ", " + names.join(", ") : "") +
    " applied at once"
  );
}
function numbEnd(t, e, why) {
  const by = e.sus && tabOf(e.sus.by);
  if (by) return sustainCancel(by, e.sus.link, why) ? "Don’t Feel A Thing ended (" + why + ")" : "";
  const r = numbRelease(t, e);
  removeEffect(t, e.id);
  return r;
}

// ---- effects panel rows (Status & Temporary Effects card)
function fxDetail(t) {
  const b = [];
  if (t.mods && Object.keys(t.mods).length) b.push(chipsFor(t.mods));
  if (t.dice)
    b.push(
      Object.entries(t.dice)
        .map(([k, v]) => `<span class="chip">${esc(k === "CORE" ? "Offensive/EVA/ESC/STR" : k)} d${v}</span>`)
        .join("")
    );
  if (t.dis && t.dis.length) b.push(`<span class="chip neg">disabled: ${esc(t.dis.join(", "))}</span>`);
  if (t.tick && t.tick.heal) b.push(`<span class="chip pos">+${t.tick.heal}% HP per turn</span>`);
  if (t.note) b.push(`<div class="small">${esc(t.note)}</div>`);
  return b.join("");
}
function fxDuration(t, i) {
  if (t.sus)
    return `<span class="small">sustained by <b>${esc(t.sus.byName)}</b><br><span class="tiny muted">${t.sus.cost} Mana per turn</span></span>`;
  return t.next ? "next roll" : t.turns == null ? "until removed" : num(`temps.${i}.turns`, t.turns, "s") + " turns";
}
function fxButtons(t, i) {
  // Restarting after a Pulse Grenade (reg/soul-s.js techRestart)
  if (t.flags && t.flags.omni) return omniUI(ST, i); // Omniscience (reg/bctrait.js)
  if (t.flags && t.flags.hackStr) return hackButtons(ST, t, i); // Gremlin (reg/physical.js)
  if (t.flags && t.flags.restart)
    return `<button class="sm alt" data-a="fxRestart" data-i="${i}" title="Restart: 1 AP, then 1 Turn of Cooldown">Restart</button><button class="sm danger" data-a="rmTemp" data-i="${i}">✕</button>`;
  if (t.flags && t.flags.virus && !t.flags.hidden)
    return (
      sel(
        "",
        [["", "Anti-Virus…"]].concat(virusHits(ST).map(([k, l]) => [k, l])),
        "",
        `data-a="virusHit" data-ev="change" data-i="${i}" title="Anti-Virus Software: an attack on the Virus, no roll" style="width:auto"`
      ) + `<button class="sm danger" data-a="rmTemp" data-i="${i}">✕</button>`
    );
  return t.sus
    ? `<button class="sm danger" data-a="fxCancel" data-by="${esc(t.sus.by)}" data-link="${esc(t.sus.link)}" title="Cancel the Spell for everyone it affects">Cancel</button>`
    : `<button class="sm danger" data-a="rmTemp" data-i="${i}">✕</button>`;
}
// Antenna Adjustment (rule antenna, reg/telepathy.js): a tier picker on each Sustained Spell with more than one tier
function antennaSel(s) {
  if (!regRule(ST, "antenna")) return "";
  const o = ST.traits.find(x => BYKEY[x.key] && BYKEY[x.key].n === s.name),
    ts = o && traitSpell(o);
  if (!ts || ts.tiers.length < 2) return "";
  return (
    " " +
    sel(
      "",
      ts.tiers,
      s.tier,
      `data-a="tpAntenna" data-ev="change" data-link="${esc(s.link)}" title="Antenna Adjustment: change the tier without cancelling" style="width:auto"`
    )
  );
}
function sustainingHTML() {
  const L = ST.cur.sustain || [];
  const cds = Object.entries(ST.cur.fxCD || {}).filter(([, v]) => v > ST.cur.turn);
  if (!L.length && !cds.length) return "";
  return `<div class="small sustaining" style="margin-top:6px"><b>Sustaining:</b> ${L.map(s => `<span class="chip">${esc(s.name)} · ${esc(s.tier)} ${antennaSel(s)} · ${s.cost} Mana/turn · on ${esc(s.targets.map(id => tabName(tabOf(id) || { id: { name: "?" } })).join(", "))} <button class="sm" data-a="fxCancel" data-by="${esc(TAB_ID(ST))}" data-link="${esc(s.link)}">Cancel</button></span>`).join(" ") || "nothing"}${cds.length ? ` <span class="tiny muted">· cooldown: ${cds.map(([n, v]) => esc(n) + " " + (v - ST.cur.turn) + "t").join(", ")}</span>` : ""}</div>`;
}

// ---- Physical Status Effects (Base Mechanics p.81–83). Records offer them through the physStatus slot (list, roll key →
// list of {n, g: guaranteed, src}); the attacker picks one in the roll setup (R.pstat). It lands on a top-20% roll (or
// always when guaranteed), never on an imbued roll, only on the body part it fits, and the target may Struggle against the roll.
const PHYS_ST = ["Bleed", "Concussed", "Broken", "Severed", "Knock Down"];
const physPartOk = (n, part) =>
  n === "Concussed"
    ? part === "Head"
    : n === "Broken"
      ? /Arm|Leg/.test(part)
      : n === "Severed"
        ? /Tail|Tentacle|Tongue|Hair Tendril|Mushroom Cap/.test(part)
        : n === "Knock Down"
          ? part === "Main Body"
          : true;
const PHYS_PART_TXT = {
  Concussed: "the Head",
  Broken: "an Arm or Leg",
  Severed: "a Tail, Tentacle, Tongue or Mushroom Cap",
  "Knock Down": "the Main Body"
};
function physOptions(key) {
  if (!REG_N || !key) return [];
  const L = regReduce("physStatus", ST, [], key) || [];
  const seen = new Map();
  L.forEach(o => {
    const x = seen.get(o.n);
    if (!x || (o.g && !x.g)) seen.set(o.n, o);
  });
  return [...seen.values()];
}
function physStatusUI(k) {
  const L = physOptions(ROLLS.includes(k) ? k : "ATT");
  if (!L.length) return "";
  const R = ST.roll;
  return `<div><label>Physical Status Effect</label>${sel("roll.pstat", [["", "— none —"]].concat(L.map(o => [o.n, o.n + (o.g ? " (guaranteed)" : "") + " · " + o.src])), R.pstat || "")}</div>`;
}
// the defender (ST) after accepting p
// str50: guaranteed at Strength 50 (Quick Strike)
function physStatusLand(p) {
  const bn = !p.pstat ? brittlePick(ST, p) : ""; // Brittle: an Attack against the Brittle Body Part inflicts its Physical Status Effect
  const n = p.pstat || bn;
  // Dedicated Warrior (~Brutality~): the attacker's Blue Blood / Confused / Cracked / Cleave / Bulldozed lands its Status in the Top 40%
  const A0 = tabOf(p.fromId),
    top40 = !!A0 && dwFor(A0, "brutal40:" + n) && regRule(A0, "brutal40:" + n) && (p.pct != null ? p.pct : 0) > 0.6;
  // Deadly Shape (Edged): Bleed and Severed are guaranteed against a Target without Damage Negation (p._dsDN: this Attack met some)
  const edged = p.ds === "Edged" && !p._dsDN && (n === "Bleed" || n === "Severed");
  if (!n || (!bn && !p.pstatG && !edged && !p.top && !top40 && !p.str50 && !p.statusSure)) return "";
  {
    const ng = statusNeg(ST, p, "phys", n);
    if (ng) return " · " + n + ": " + ng;
  }
  const str = p.str50 ? 50 : p.total | 0;
  const part = p.part || "Main Body",
    tC = computeFor(ST);
  if (!physPartOk(n, part)) return " · " + n + ": needs " + PHYS_PART_TXT[n] + " as the target";
  if (!hordeReach(ST, p, "status")) return " · " + n + ": the Horde is immune (its Unit Size and the roll\x27s reach)";
  const im =
    immuneAt(ST, n, part) ||
    (tC.cyber && tC.cyber.parts.has(part) ? "cybernetic part" : "") ||
    (fxFlag(ST, "noPhysStatus") ? fxFlag(ST, "noPhysStatus").name : "");
  if (im) return " · " + n + ": immune (" + im + ")";
  if (!p.statusSure && !bn && !tC.dice.disabled.has("STR") && tC.dice.STR) {
    const r = rollTotal(ST, "STR"),
      won = ST.id.type === "Enemy" ? r.total > str : r.total >= str;
    if (won) return " · " + n + " prevented (Struggle " + r.total + " vs " + str + ")";
  }
  if (n === "Bleed") {
    const b = ST.status.find(x => x.name === "Bleed" && x.part === part);
    if (b) {
      b.dmg = (b.dmg | 0) + 2;
      return " · Bleed on " + part + " worsens (+2: " + b.dmg + " next)";
    }
    ST.status.push({ name: "Bleed", turns: null, part, dmg: 2 });
    statusHook(ST, "Bleed");
    return " · Bleed on " + part + " (−2 HP at the end of their turn, doubling)";
  }
  // Tangled: Severed instantly Destroys a Hair Tendril, Reducing its Mana by 250
  if (n === "Severed" && part === "Hair Tendrils") {
    const was = ST.cur.hair | 0;
    ST.cur.hair = Math.max(0, was - 250);
    if (ST.bound["Hair Tendrils"] && (ST.tendrilB | 0) > 1) ST.tendrilB--;
    else if (ST.bound["Hair Tendrils"]) {
      ST.bound["Hair Tendrils"] = false;
      if (ST.boundStr) delete ST.boundStr["Hair Tendrils"];
      if (ST.boundBy) delete ST.boundBy["Hair Tendrils"];
    }
    return " · a Hair Tendril Severed: Hair Mana −" + (was - ST.cur.hair) + " (" + ST.cur.hair + ")";
  }
  if (n === "Severed" && detCan(ST, part)) return " · Severed: " + detachTo(ST, part) + " (no harm)"; // Detachable: Sliced
  if (n === "Severed") {
    ST.hp[part] = 0;
    if (!ST.status.some(x => x.name === "Severed" && x.part === part)) {
      ST.status.push({ name: "Severed", turns: null, part });
      statusHook(ST, "Severed");
    }
    return " · " + part + " Severed (0 HP)";
  }
  if (n === "Broken") {
    if (!ST.status.some(x => x.name === "Broken" && x.part === part)) {
      ST.status.push({ name: "Broken", turns: null, part });
      statusHook(ST, "Broken");
    }
    return " · " + part + " Broken" + (/Arm/.test(part) ? " (its attacks deal half damage)" : " (+1 AP to Evade)");
  }
  const had = ST.status.some(x => x.name === n);
  addStatus(n);
  return ST.status.some(x => x.name === n) && !had ? " · " + n + " inflicted" : "";
}
const brokenPart = (st, part) => !!part && st.status.some(x => x.name === "Broken" && x.part === part);
// end of their turn: Bleed damage (2, doubling each turn)
function bleedTick(st, notes) {
  const sC = computeFor(st);
  st.status
    .filter(x => x.name === "Bleed")
    .forEach(b => {
      const part = b.part && sC.parts.some(q => q.n === b.part) ? b.part : "Main Body",
        d = b.dmg | 0 || 2;
      st.hp[part] = Math.max(0, sC.hpOf(part) - d);
      notes.push("Bleed: " + part + " −" + d + " HP");
      b.dmg = d * 2;
    });
}
// once per turn: end an Elemental Status Effect with Resistance against the roll that caused it, a Special one with Resistance or Struggle above 50
const shakeKind = s => {
  const t = (STATUS[s.name] || {}).t || "";
  return /Elemental/.test(t) && s.name !== "Mindbreak" && s.str ? "elem" : t === "Special" ? "special" : "";
};
function shakePrompts(st) {
  st.prompts = st.prompts.filter(p => !/^Shake off /.test(p.title));
  st.status.forEach(s => {
    const k = shakeKind(s);
    if (!k) return;
    st.prompts.push({
      id: uid(),
      title: "Shake off " + s.name,
      text:
        k === "elem"
          ? "Resistance Roll of " + s.str + " or more ends it (once per turn)."
          : "A Resistance or Struggle Roll above 50 ends it (once per turn).",
      btns: [{ label: "Roll Resistance", fn: "statusShake", arg: { n: s.name, k: "RES" }, cls: "alt" }]
        .concat(k === "special" ? [{ label: "Roll Struggle", fn: "statusShake", arg: { n: s.name, k: "STR" } }] : [])
        .concat([{ label: "Not now", fn: "none" }])
    });
  });
}
function statusShake(a) {
  const s = ST.status.find(x => x.name === a.n);
  if (!s) return;
  if (s.tried === ST.cur.turn) {
    note("Already tried this turn.");
    return;
  }
  s.tried = ST.cur.turn;
  const k = shakeKind(s),
    r = rollTotal(ST, a.k || "RES");
  const ok = k === "elem" ? r.total >= s.str : r.total > 50;
  if (ok) {
    ST.status = ST.status.filter(x => x !== s);
    log(s.name + " ended", RNAME[a.k || "RES"] + " " + r.total + (k === "elem" ? " ≥ " + s.str : " > 50"));
  } else log(s.name + " holds", RNAME[a.k || "RES"] + " " + r.total + (k === "elem" ? " < " + s.str : " ≤ 50"));
}

const FX_ACT = {
  fxCancel(el) {
    const by = tabOf(el.dataset.by);
    if (by) sustainCancel(by, el.dataset.link, "cancelled");
    commit();
  }
};
