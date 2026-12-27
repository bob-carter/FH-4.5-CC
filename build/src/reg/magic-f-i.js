REG("Fabricated Threat", {
  special: {
    spell: 1,
    roll: "ATT",
    noDmg: 1,
    gate: (raw, dice, tier) => {
      const pct = Math.min(
        100,
        ({ Minor: 20, Moderate: 40, Major: 60, Monumental: 80, Magnificent: 100 }[tier] || 20) + (oseOn(ST) ? 20 : 0) // Ose: Extra +20%
      );
      return raw > dice - Math.ceil((dice * pct) / 100)
        ? ""
        : "Not convincing (needs the top " + pct + "% of the dice): the opponents see through the illusion";
    },
    land: () => "An illusion: no damage, but it looked real (they had to use every defence)"
  }
});
// ---- False Dolls: "considered separate entities, but AP is shared between them and the Original": a sheet each (cur.dollOf: the Original),
// which can change Position and counts for Group Dynamics, and can't roll anything
const dollsOf = st => TABS.filter(t => t.cur && t.cur.dollOf === TAB_ID(st));
const dollFx = st => fxList(st).find(x => x.flags && x.flags.decoy === "lose" && (x.dolls | 0) > 0);
function dollGone(d) {
  const o = tabOf(d.cur.dollOf);
  if (ST === d) {
    ST = o || TABS.find(t => t !== d) || ST;
    C = compute(ST);
  }
  removeTab(d);
}
function dollMake(st, n) {
  dollsOf(st).forEach(dollGone);
  for (let i = 1; i <= n; i++) {
    const d = newState();
    d.id = Object.assign({}, st.id, { name: tabName(st) + " (Doll " + i + ")" });
    if (st.enemy) d.enemy = JSON.parse(JSON.stringify(st.enemy));
    d.cur.dollOf = TAB_ID(st);
    d.cur.turn = st.cur.turn;
    d.cur.inBattle = st.cur.inBattle;
    d.cur.ap = d.cur.dollAp = st.cur.ap;
    const t = spawnTab(d, st, sideOf(st));
    addEffect(t, {
      name: "False Doll (a copy)",
      src: tabName(st),
      flags: { freeMove: 1 },
      dis: OFFR.concat(["EVA", "ESC", "STR", "RES", "BAR", "SHD", "SEN"]),
      note: "A false copy: it can only change Position (its AP is the Original's)"
    });
  }
}
// one roll at a caster with Dolls and / or at the Dolls: k of the (Dolls + 1) are Targeted. true = the Original is found
function dollRoll(st, own, e, k, many) {
  const n = e.dolls | 0,
    all = many && k >= n + 1,
    r = all ? 0 : rnd(n + 1);
  if (r <= k) {
    fxEnd(own, e, "the Original was found");
    dollsOf(own).forEach(dollGone);
    log(
      e.name,
      (all
        ? "Every Doll and the Original Targeted at once, no roll"
        : "d" + (n + 1) + " = " + r + (k > 1 ? " (" + k + " or lower)" : "")) +
        ": " +
        tabName(st) +
        " found the Original (" +
        tabName(own) +
        "); every copy disappears"
    );
    return "";
  }
  return "d" + (n + 1) + " = " + r + (k > 1 ? " (needed " + k + " or lower)" : "");
}
REG("False Doll", {
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  // "Cannot be used while Hidden"
  spellOk: () => (fxFlag(ST, "invisible") || fxFlag(ST, "stealth") ? "can't be used while Hidden" : ""),
  // 1 / 3 / 5 / 7 / 9 Dolls until the Original is found; moves freely while Threatened / Surrounded
  spell: (t, tier) => {
    const n = tierIx(tier) * 2 + 1 + (oseOn(ST) ? 2 : 0); // Ose: +2 Dolls
    addEffect(t, {
      name: "False Doll",
      src: "False Doll",
      unique: 1,
      dolls: n,
      flags: { freeMove: 1, decoy: "lose" },
      note:
        n +
        " decoy(s): a single-target roll at them rolls d(Dolls + 1) first and only hits on a 1 (an AOE: 1 + each more it Targets); a miss removes the Dolls it Targeted"
    });
    dollMake(t, n);
    return n + " decoys";
  },
  // rolls at someone with decoys (flags.decoy: "lose" = a miss removes the Dolls, "keep" = it doesn't): the decoy roll
  always: {
    block(st) {
      if (!ROLL_PEEK) {
        delete st.roll._dollGo;
        delete st.roll._dollMiss;
      }
      if (st.cur.dollOf) return ["False Doll", "A Doll can't interact with anything: it only changes Position"];
      const k = st.roll.type || "";
      if (!OFFR.includes(k) && !k.startsWith("SPELL") && !k.startsWith("SR:")) return;
      const T = rollTargets(),
        many = T.length > 1 || ["group", "omni", "near", "whirl"].includes(rollMode());
      if (!T.length) return;
      if (ROLL_PEEK) {
        const own = T.map(t => (t.cur.dollOf ? tabOf(t.cur.dollOf) : t)).find(
            o => o && o !== st && !isAlly(o, st) && dollFx(o)
          ),
          e = own && dollFx(own);
        if (e && !immuneTo(st, e.name) && !cursedSeen(st, own))
          peekMay(e.name + ": a die decides whether the Original is found (" + (e.dolls | 0) + " left)");
        return;
      }
      if (many) {
        const fam = new Set(
          T.map(t => (t.cur.dollOf ? tabOf(t.cur.dollOf) : t)).filter(o => o && dollFx(o) && !isAlly(o, st))
        );
        fam.forEach(own => {
          const e = dollFx(own);
          if (immuneTo(st, e.name) || cursedSeen(st, own)) return;
          const D = T.filter(t => t.cur.dollOf === TAB_ID(own)),
            tabs = dollsOf(own).length,
            // Dolls without a sheet (made before they had one) stand Near the Original
            w = dollRoll(st, own, e, tabs ? D.length + (T.includes(own) ? 1 : 0) : (e.dolls | 0) + 1, true);
          if (!w) return;
          e.dolls = Math.max(0, (e.dolls | 0) - D.length);
          e.note = e.dolls + " decoy(s) left";
          D.forEach(dollGone);
          (st.roll._dollMiss = st.roll._dollMiss || []).push(TAB_ID(own));
          log(e.name, w + ": the Original isn't found, " + D.length + " Doll(s) disappear (" + e.dolls + " left)");
          if (e.dolls <= 0) fxEnd(own, e, "every Doll is gone");
        });
        st.roll._dollGo = 1;
        return;
      }
      const t = T[0].cur.dollOf ? tabOf(T[0].cur.dollOf) : T[0];
      if (!t || t === st) return;
      const e = fxList(t).find(x => x.flags && x.flags.decoy && (x.dolls | 0) > 0);
      if (!e) return;
      if (immuneTo(st, e.name) || cursedSeen(st, t))
        return t !== T[0] ? [e.name, tabName(st) + " sees that it is only a Doll"] : undefined;
      const w = rollAnyway() ? "" : dollRoll(st, t, e, 1, false);
      if (!w) {
        st.roll.vs = TAB_ID(t);
        return;
      }
      if (auto("actAP") && st.cur.ap > 0) st.cur.ap--;
      if (e.flags.decoy !== "lose") return [e.name, w + ": a copy was targeted"];
      const D = dollsOf(t),
        d = D.includes(T[0]) ? T[0] : D[0];
      e.dolls = (e.dolls | 0) - 1;
      e.note = e.dolls + " decoy(s) left";
      if (d) dollGone(d);
      if (st.roll.vs && !tabOf(st.roll.vs)) st.roll.vs = TAB_ID(t);
      if (e.dolls <= 0) fxEnd(t, e, "every Doll is gone");
      return [e.name, w + ": a decoy was hit and disappears (" + Math.max(0, e.dolls) + " left)"];
    },
    targets(st, L) {
      if (!st.roll._dollGo) return L;
      const M = st.roll._dollMiss || [];
      return L.filter(t => !t.cur.dollOf && !M.includes(TAB_ID(t)));
    },
    afterRoll(st) {
      delete st.roll._dollGo;
      delete st.roll._dollMiss;
    },
    // "nor can Dolls become Hidden"
    effectIn(st, d) {
      return st.cur && st.cur.dollOf && d && d.flags && (d.flags.invisible || d.flags.stealth) ? null : d;
    },
    sync(st) {
      if (!st.cur) return;
      if (st.cur.dollOf) {
        const o = tabOf(st.cur.dollOf);
        if (!o || !dollFx(o)) dollGone(st);
        return;
      }
      const e = dollFx(st),
        D = e ? dollsOf(st) : [];
      if (!D.length) return;
      D.splice(e.dolls).forEach(dollGone);
      // the AP shared between them: what any of them spent comes off everyone's
      const used = D.reduce((a, d) => a + Math.max(0, (d.cur.dollAp | 0) - (d.cur.ap | 0)), 0);
      if (used) st.cur.ap = Math.max(0, (st.cur.ap | 0) - used);
      D.forEach(d => (d.cur.ap = d.cur.dollAp = st.cur.ap));
    }
  }
});
REG("False Shapeshifter", {
  ability: {
    ok: () =>
      Object.keys(ST.cur.fsLeft || {}).some(id => tabOf(id))
        ? ""
        : "Cast False Shapeshifter first (each cast gives changes by tier)",
    ui: () => {
      const L = Object.entries(ST.cur.fsLeft || {})
        .filter(([id]) => tabOf(id))
        .map(([id, v]) => [id, tabName(tabOf(id)) + " (" + v + " left)"]);
      const t = tabOf(ST.ui.fsT && L.some(x => x[0] === ST.ui.fsT) ? ST.ui.fsT : (L[0] || [])[0]) || ST;
      return (
        sel("ui.fsT", L, TAB_ID(t), 'class="abil-in" data-in="t" style="width:auto"') +
        shapeUI(t, [
          ["hp", "Share out Max HP"],
          ["undo", "Change it all back"],
          ["keep", t.cur.shapeKeep ? "Don't keep the alterations" : "Keep the alterations after Battle"]
        ]) +
        (ST.ui.tsCat === "hp" ? shapeMoveUI(t) : "")
      );
    },
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      // "Characters are, however, free to keep any alterations made to them after Battle"
      if (i.c === "keep") {
        t.cur.shapeKeep = t.cur.shapeKeep ? 0 : 1;
        return tabName(t) + (t.cur.shapeKeep ? " keeps" : " doesn't keep") + " the alterations after Battle";
      }
      if (i.c === "undo") {
        shapeUndo(t, 1);
        return tabName(t) + ": changed back";
      }
      // "The HP for All Newly Added Body Parts have to be taken from Any Existing Body Parts they have": not a change of its own
      if (i.c === "hp") {
        const a = Math.floor(+i.a || 0),
          why = shapeMoveBlock(t, i.f, i.t2, a);
        if (why) {
          note(why);
          return false;
        }
        return tabName(t) + ": " + shapeMove(t, i.f, i.t2, a);
      }
      if (!((ST.cur.fsLeft[i.t] | 0) > 0)) {
        note("No changes left: cast it again.");
        return false;
      }
      const r = shapeApply(t, i.k, 1);
      if (!r) return false;
      ST.cur.fsLeft[i.t]--;
      return tabName(t) + ": " + r + (t.cur.shapeKeep ? "" : " (until the battle ends)");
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
  // Simplified GM Clothing Rules Option: Transmutation is exempted, so their clothing can't be restyled
  spellOk: () => {
    const { t, o } = pickItem();
    return o && o.parts && t.simpleCloth ? SIMPLE_CLOTH_NO : "";
  },
  spell: () => {
    const { t, o } = pickItem();
    if (!o || !o.parts) return "choose a piece of clothing";
    if (t.simpleCloth) return SIMPLE_CLOTH_NO;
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
        !peekMay("Fatigue: Resistance 50, or this Spell costs double Mana") &&
        !resCheck(st, 50, "Fatigue")
      ) {
        specialChance(st, "Stunted", "Fatigue");
        return "fatigue";
      }
    }
  }
});
REG("Fertilization Mark", {
  // read by impregCheck (actions-sens.js); cast on Contraceptive Magic it only removes it (pregSpellClash)
  spellFx: (t, x) => {
    if (x && x.apply) {
      if (hasName(x.target, "Empty Cradle")) return { skip: "Immune: Empty Cradle" };
      const c = pregSpellClash(x.target, "Contraceptive Magic");
      if (c) return { skip: c };
    }
    return {
      sustained: false,
      unique: 1,
      flags: { fertMark: 1, sealed: x && x.caster && hasName(x.caster, "Demonic") ? 1 : 0 },
      note: "The next Impregnation (given or received) is guaranteed: no Resistance Roll; it is removed once used"
    };
  }
});
const fetishable = e =>
  /\bActive\b|Cost:/.test(e.meta || "") || !!(REGS[e.n] && (REGS[e.n].ability || REGS[e.n].special || REGS[e.n].use));
REG("Fetish Fuel", {
  prompts: {
    fetishSet(a) {
      const t = tabOf(a.t);
      if (!t) return;
      t.temps = t.temps.filter(e => e.name !== "Fetish Fuel");
      addEffect(t, {
        name: "Fetish Fuel",
        src: tabName(ST),
        flags: { fetish: a.n, battleOnly: 1 }, // removed at the End of Battle; a new Fetish overwrites it
        note: "Using " + a.n + " (or having it used on them) forces a Non-Erotic Sensitivity Roll until the battle ends"
      });
      log("Fetish Fuel", tabName(t) + " fixates on " + a.n);
    }
  },
  spell: t => {
    // "One Chosen Characteristic, Trait, or Item … used by them or on them", "something that has to be actively used": theirs, the
    // caster's
    const L = [t, ST]
      .flatMap(x => x.traits.concat(x.chars, x.items))
      .filter(o => o.on !== false && !o.stored && BYKEY[o.key] && fetishable(BYKEY[o.key]))
      .filter((o, i, A) => A.findIndex(y => y.key === o.key) === i);
    if (!L.length) return tabName(t) + " has nothing actively used to fixate on";
    ST.prompts.push({
      id: uid(),
      title: "Fetish Fuel",
      text: "Choose the Fetish for " + tabName(t) + ".",
      btns: L.map(o => ({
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
      ST.cur.finalRites = (ST.cur.sustain || []).map(s => s.link); // the Sustained Spells from before
      return "Cast any one Spell now for 0 AP and 0 Mana (Sustained Spells stay until the battle ends or the Defeat is undone)";
    }
  },
  order: 5,
  // a Sustained Spell cast with it (0 Mana upkeep) lasts until the End of Battle, or until their Defeat is Nullified
  always: {
    sync(st) {
      const was = st.cur.finalRites;
      if (!was || computeFor(st).hpOf("Main Body") <= 0) return;
      delete st.cur.finalRites;
      (st.cur.sustain || [])
        .filter(s => !was.includes(s.link))
        .forEach(s => sustainCancel(st, s.link, "Defeat undone"));
    },
    battleEnd(st) {
      delete st.cur.finalRites;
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
  // Airborne while it lasts (the means: flags.airborne); with Levitation too they switch between Floating and Airborne for 0 AP, and
  // become Grounded for 1 AP, Cancelling it (the Elevation buttons, reg/elevation.js elevWays). The Elevation Levels' own rules
  // (Immunities, Restraints, free movement, the extra Evasion Roll, Freefall) are Base Mechanics: reg/elevation.js
  spellFx: (t, x) => {
    if (x.apply && x.target && !elevPinned(x.target) && elevOk("Airborne")) elevSet(x.target, "Airborne", "Flight");
    return {
      flags: { airborne: 1 },
      note: "Airborne (Flight); 1 AP to become Grounded, Cancelling it; with Levitation, Floating or Airborne for 0 AP. Undone by someone else while Airborne: Freefall"
    };
  },
  // the Elevation Levels for everyone (this record hosts them): every commit, the levels follow their means; every turn start,
  // Teleportation's grace Turn ends and a Freefall lands
  always: {
    sync(st) {
      elevSync(st);
    },
    turnStart(st, notes) {
      elevTurnStart(st, notes);
    }
  },
  // Airborne: One Additional Evasion Roll after a Failed Roll, once per Failed Roll with no limit per Turn (ruling 2026-12-08); Jet
  // Boots: one while Floating
  reaction: {
    has: () => elevExtraEva(ST),
    when: p => (p.done || []).includes("EVA") && !p.liftRetry,
    label: "Another Evasion (Airborne)",
    run: p => {
      p.liftRetry = 1;
      p.done = p.done.filter(k => k !== "EVA");
      (ST.incoming = ST.incoming || []).includes(p) || ST.incoming.push(p);
      return { txt: "Evasion can be rolled again" };
    }
  }
});
REG("Fling", {
  order: 30,
  // Follows the same rules as Push & Pull: no Bound / Penetrated character, nor one Binding / Penetrating
  spellOk: t =>
    hasName(ST, "Push & Pull")
      ? REGS["Push & Pull"].spellOk(t)
      : "Fling needs Push & Pull (its effect is limited to it)",
  // "Like Unseen Hand, Elemental Magic cannot be applied to this Spell"
  imbueAllow(st, o, ok) {
    const ts = curTraitSpell();
    return ts && ts.name === "Fling" ? false : ok;
  },
  // "can be augmented with the same Traits as Unseen Hand": Whirlwind Dance (everyone in the Second Opponent's Group, +1 AP), Full Force,
  // Armor Piercing Blow, Reversal and Weapon Mastery
  rollUI(st, o, rtype, ts, R) {
    if (!ts || ts.name !== "Fling") return;
    const L = TABS.filter(x => x !== st && !isAlly(x, st) && TAB_ID(x) !== R.vs);
    return `<div><label>Smash them into</label>${sel(
      "roll.flingAt",
      L.map(x => [TAB_ID(x), tabName(x)]),
      R.flingAt || ""
    )}</div>${regRule(st, "whirlwind") ? `<div class="shrink"><label>&nbsp;</label>${chk("roll.flingW", R.flingW, "Whirlwind Dance (their whole Group, +1 AP)")}</div>` : ""}`;
  },
  apCost(st, o, w, spell, ts) {
    if (ts && ts.name === "Fling" && flingWhirl(st)) return w + (dwFor(st, "whirlwind") ? 0 : 1);
  },
  spell: t => {
    const foes = TABS.filter(x => x !== t && x !== ST && !isAlly(x, ST)),
      first = foes.find(x => TAB_ID(x) === ST.roll.flingAt) || foes[0],
      L = first && flingWhirl(ST) ? foes.filter(x => groupOf(x) === groupOf(first)) : first ? [first] : [];
    const sep = hasName(ST, "Separate") ? (releaseAll(t) ? " · Separate: everyone it held is freed" : "") : "";
    const hit = (x, d) => {
      x.hp["Main Body"] = Math.max(0, computeFor(x).hpOf("Main Body") - d);
    };
    if (!first) {
      placeIn(t, "new");
      hit(t, 5);
      return tabName(t) + " flung (5 True Damage, no second opponent)" + sep;
    }
    const a = rollTotal(ST, "ATT"),
      r = a.total,
      ff = (C.pdList || []).find(c => /^Full Force/.test(c.src) && c.op === "*"),
      rvO = recOf(ST, "Reversal"),
      rv =
        rvO && (rvO.c || {})[condLabel(rvO, "Unleash")]
          ? dwFor(ST, "Reversal")
            ? ST.cur.revLost | 0
            : fl((ST.cur.revLost | 0) / 2)
          : 0,
      apb = regRule(ST, "armorPiercing") && a.raw > a.dice - fl(a.dice * (dwFor(ST, "armorPiercing") ? 0.6 : 0.2));
    if (rv) {
      ST.cur.revLost = 0; // "will reset even if they miss"
      setCond(rvO, "Unleash", false);
    }
    const dmg = ((PK_BASE("Major") + (C.stats.SD | 0)) * (ff ? ff.v : 1) + rv) * (apb ? 2 : 1);
    placeIn(t, (groupOf(first) || {}).id);
    const R = L.map(x => [x, rollTotal(x, "EVA").total]),
      got = R.filter(([, e]) => r >= e);
    got.forEach(([x]) => hit(x, dmg));
    hit(t, got.length ? dmg : 5);
    const why = [
        ff ? "Full Force ×" + ff.v : "",
        rv ? "Reversal +" + rv : "",
        apb ? "Armor Piercing Blow ×2" : ""
      ].filter(Boolean),
      wm = got.length && hasName(ST, "Weapon Mastery") ? " · " + freeNext(ST, "ATT", "Weapon Mastery") : "";
    return (
      tabName(t) +
      (got.length
        ? " smashed into " +
          got.map(([x, e]) => tabName(x) + " (Attack " + r + " vs " + e + ")").join(", ") +
          ": " +
          dmg +
          " Spell Damage to " +
          (got.length > 1 ? "each" : "both") +
          (why.length ? " (" + why.join(", ") + ")" : "")
        : " flung, " +
          R.map(([x, e]) => tabName(x) + " dodged (" + r + " vs " + e + ")").join(", ") +
          ": 5 True Damage") +
      wm +
      sep
    );
  }
});
const flingWhirl = st => !!st.roll.flingW && !!regRule(st, "whirlwind");
// Forge's raw material: an item on their person that uses OD with at least the Weight of what is Forged (Item Recycling), or their own
// Clothes with the CD the Weight needs (Feathery 5, Light 10, Medium 20, Heavy 40, Cumbersome 80, Leaden 160); "" = it can be used
const FORGE_CD = { 0: 5, 1: 10, 2: 20, 4: 40, 8: 80, 16: 160 }; // Feathery … Leaden
// Simplified GM Clothing Rules Option: "exempt them from … Clothing Powered, Transmutation"
const SIMPLE_CLOTH_NO = "Simplified Clothing Rules: Transmutation can't use their clothing";
// Item Recycling: "Those Items must have a Combined Weight that is Equal or Heavier than what is being Forged": the main pick plus
// up to two more (roll.forgeX1 / forgeX2, more.js); clothing pools its CD the same way (items and clothing aren't mixed)
const forgeMats = () => {
  const { t, o } = pickItem();
  const L = o ? [o] : [];
  for (const f of ["forgeX1", "forgeX2"]) {
    const v = ST.roll[f] || "";
    const x = t.items.find(i => TAB_ID(t) + "|" + i.id === v) || t.clothes.find(i => TAB_ID(t) + "|" + i.id === v);
    if (x && !L.includes(x)) L.push(x);
  }
  return { t, L };
};
const forgeWhy = (t, L, k) => {
  if (!k) return "choose what to Forge";
  if (!L.length) return "choose the raw material (an item that uses OD, or their own clothing)";
  if (L.some(o => o.parts) && t.simpleCloth) return SIMPLE_CLOTH_NO;
  if (t !== ST) return "the raw material must be on their person";
  const w = itemProps(BYKEY[k], { key: k }).w;
  const cl = L.filter(o => o.parts);
  if (cl.length && cl.length < L.length) return "use items or clothing, not both";
  if (cl.length) {
    const need = FORGE_CD[w] == null ? null : fl(FORGE_CD[w] / (triaOn(ST) ? 2 : 1)), // Tria Prima: Halved
      cd = cl.reduce((s, o) => s + Object.values(o.parts).reduce((a, p) => a + (p.cd | 0), 0), 0);
    if (need == null) return "Clothing can't be Forged into something that heavy";
    return cd < need ? cl.map(o => o.name).join(" + ") + " has " + cd + " CD (" + need + " needed)" : "";
  }
  let sum = 0;
  for (const o of L) {
    const P = itemProps(BYKEY[o.key] || {}, o);
    if (!P.od) return itemName(o) + " doesn't use OD";
    if (
      /Magical Girl|Sentient Sex Doll/.test(itemName(o) + " " + (BYKEY[o.key] || {}).n) ||
      modOn(o, "Magick Foci") ||
      modOn(o, "Artifact of Power")
    )
      return itemName(o) + " can't be used to Forge";
    sum += P.w | 0;
  }
  // Tria Prima: "at a Minimum One Tier Lighter than what is being Forged"
  return sum < (triaOn(ST) ? ([0, 0, 1, 2, 4, 8][[0, 1, 2, 4, 8, 16].indexOf(w)] ?? w) : w)
    ? (L.length > 1 ? "their Combined Weight is lighter" : itemName(L[0]) + " is lighter") + " than what is Forged"
    : "";
};
REG("Forge", {
  spellOk: () => {
    const { t, L } = forgeMats();
    return forgeWhy(t, L, ST.roll.itemOpt && BYKEY[ST.roll.itemOpt] ? ST.roll.itemOpt : null);
  },
  spell: () => {
    const { t, L } = forgeMats();
    const k = ST.roll.itemOpt && BYKEY[ST.roll.itemOpt] ? ST.roll.itemOpt : null;
    const why = forgeWhy(t, L, k);
    if (why) return why;
    for (const o of L) {
      const A = o.parts ? t.clothes : t.items,
        i = A.indexOf(o);
      if (i >= 0) A.splice(i, 1);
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
    return "Forged " + BYKEY[k].n + " (from " + L.map(itemName).join(" + ") + ")";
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
      if (p.elecAll) {
        // electrified Water: "Effects for All Body Parts are Activated" (reg/terrain.js)
        // Skip Breast zones when this character has No Breasts. GK
        const g = ST.id.genitals,
          Z = ["B", "N", "A"]
            .concat(g === "Cock" ? ["CK"] : g === "Both" ? ["P", "CT", "CK"] : ["P", "CT"])
            .filter(q => zoneAvailable(ST, q));
        return Z.map(q => IMBUE["Fulgur: Corrupted"].land(Object.assign({}, p, { elecAll: 0, zone: q }))).join(" · ");
      }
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
    send: { ignoreDN: 1, armorFull: 1 }, // armorFull: on Armor, the body part takes the full damage too (user ruling 2026-11-27)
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
      const L = gemEncTargets(ST),
        F = L.filter(o => (o.mods || []).some(m => m && m.n === "Gemstone Accessory"));
      return (
        sel(
          "",
          L.map(o => [o.id, itemName(o)]),
          "",
          'class="abil-in" data-in="k" style="width:auto"'
        ) +
        sel(
          "",
          [["", "Manifest a new Gemstone"]]
            .concat(
              gemRefineList(ST).map(o => ["r:" + o.id, "Refine " + itemName(o) + " (" + gemRefineWeight(ST, o) + ")"])
            )
            .concat(F.map(o => [o.id, "Transfer from " + itemName(o)])),
          "",
          'class="abil-in" data-in="f" style="width:auto"'
        ) +
        (triaOn(ST) && F.length
          ? sel(
              "",
              [["", "The whole Gemstone"]].concat(L.map(o => [o.id, "Split: the other half to " + itemName(o)])),
              "",
              'class="abil-in" data-in="h" style="width:auto"'
            )
          : "") +
        numIn("Max MM to sacrifice", 100)
      );
    },
    use: i => {
      const L = gemEncTargets(ST),
        o = L.find(x => x.id === i.k);
      if (!o) return false;
      // Refine (the Doc of 2026-12-12): "Any Unrefined Gemstones in their Inventory can be used to create a Gemstone Accessory. The
      // Weight of the Gemstone Embedded into the Item is Equivalent to the Weight of the Unrefined Gemstone … Permanently Remove the
      // Unrefined Gemstone from their Inventory" (no Max MM sacrificed)
      if (String(i.f || "").startsWith("r:")) {
        const u = gemRefineList(ST).find(x => x.id === i.f.slice(2));
        if (!u || u === o) return false;
        const w = gemRefineWeight(ST, u);
        ST.items.splice(ST.items.indexOf(u), 1);
        addMod(o, { n: "Gemstone Accessory", gem: w });
        return itemName(o) + " gets an empty " + w + " Gemstone, Refined from " + itemName(u) + " (removed for good)";
      }
      // Transfer: an existing Gemstone is Removed from One Item and Embedded into Another (with its Mana)
      if (i.f) {
        const s = L.find(x => x.id === i.f),
          m = s && s !== o && (s.mods || []).find(x => x && x.n === "Gemstone Accessory");
        if (!m) return false;
        s.mods = s.mods.filter(x => x !== m);
        // Tria Prima: split in Half and given to Two Items, Max MM and Weight Halved (its Mana with it)
        const h = triaOn(ST) && i.h ? L.find(x => x.id === i.h) : null;
        if (h && h !== o) {
          const mm = fl((s.gemMM | 0) / 2);
          delete s.gemMM;
          [o, h].forEach(x => {
            (x.mods = x.mods || []).push(Object.assign({}, m, { cut: (m.cut || 1) * 2 }));
            if (mm) x.gemMM = mm;
          });
          return "Gemstone of " + itemName(s) + " split between " + itemName(o) + " and " + itemName(h);
        }
        (o.mods = o.mods || []).push(m);
        if (s.gemMM) {
          o.gemMM = s.gemMM;
          delete s.gemMM;
        }
        return "Gemstone moved from " + itemName(s) + " to " + itemName(o);
      }
      const n = Math.max(0, +i.n || 0);
      if (!n) return false;
      const g =
        GEMS.slice()
          .reverse()
          .find(x => x[2] <= n * (triaOn(ST) ? 2 : 1)) || GEMS[0]; // Tria Prima: Max MM Sacrificed x 2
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
// Refine: the Unrefined Gemstones in their Inventory, and the Gemstone Weight one makes (the item's own Weight: Heavy as written)
const gemRefineList = st => (st.items || []).filter(o => BYKEY[o.key] && BYKEY[o.key].n === "Unrefined Gemstone");
function gemRefineWeight(st, u) {
  const w = itemProps(BYKEY[u.key], u).w | 0;
  return (GEMS.slice()
    .reverse()
    .find(g => g[1] <= w) || GEMS[0])[0];
}
// what a Gemstone can be Embedded into: a Weapon, Shield, Apparel, Utility, Pacification Equipment or Something in the Inventory (clothing
// counts as Apparel)
const gemEncTargets = st =>
  st.items
    .filter(o => BYKEY[o.key] && modEligible("Gemstone Accessory", itemKind(o)))
    .concat(st.clothes.filter(o => o.parts || BYKEY[o.key]));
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
        const sup = superIceOn(tabOf(p.fromId)), // Superionic Ice: OD and Strength doubled (reg/elemental-tech.js)
          hp = (p.dmgPot | 0) * (sup ? 2 : 1);
        if (b) Object.assign(b, { ice: { hp }, od: hp, odMax: hp }, sup ? { superI: 1 } : {});
        if (b && sup) ST.boundStr[p.part] = (ST.boundStr[p.part] | 0) * 2;
        return (
          "Glacialis: " +
          p.part +
          " encased in " +
          (sup ? "Superionic " : "") +
          "Ice (Ice Bound Strength " +
          ((ST.boundStr || {})[p.part] | 0) +
          ", Ice OD " +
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
  order: 5,
  spellCast(st, o, name) {
    if (name !== "Gravity Well") return;
    const g = groupOf(st);
    if (!g) return;
    const moved = TABS.filter(
      t => t !== st && groupOf(t) !== g && !magicImmune(t, name, false) && !clawAnchor(t, "Gravity Well", st)
    );
    moved.forEach(t => placeIn(t, g.id));
    let n = 0;
    for (const id of Object.keys(ENC.piles || {}))
      if (id !== g.id && ENC.piles[id].length) {
        n += ENC.piles[id].length;
        pileOf(g.id).push(...ENC.piles[id]);
        ENC.piles[id] = [];
      }
    encNormalize();
    moved.forEach(t => terrOffer(t, "Gravity Well"));
    log(
      "Gravity Well",
      (moved.length ? moved.map(tabName).join(", ") + " drawn in" : "no one to draw in") +
        (n ? " · " + n + " Dropped Item" + (n > 1 ? "s" : "") + " drawn in" : "")
    );
  },
  // drags down All Floating and Airborne Characters and forcibly Grounds them (flags.ground: the flight / jump Traits Disabled, reg/tech.js)
  spellFx: () => ({
    flags: { noMove: 1, ground: 1 },
    note: "Pulled to the Gravity Well's position; can't move away; forcibly Grounded (Wondrous Wings, Artificial Lift, Levitation, Flight, Jump! and Vacuum Jump! Disabled)"
  })
});
// Harm: 20–100% of the target's Max Total HP by tier; heals the Undead; no effect on the listed
const HARM_NO = ["Magic Null", "Apparition", "Metallic Frame", "Refined Automatonic Pacification Equipment (R.A.P.E)"];
// A Successful Hit Disables these for 2 Turns
const HARM_OFF = ["Magic Devour", "Regeneration", "Slow Heal", "Life Devour", "Life Drain"];
// bypassed, "allowing Harm to do Direct Damage"
const HARM_BYPASS = [
  "Amorphous Blob",
  "Draconic Spirit",
  "Lead Weight",
  "Hardened Body",
  "Determined",
  "Magic Devour",
  "Wall",
  "Portal Creation",
  "Mana Barrier",
  "Block"
];
const harmRoll = () => (ST.roll.type || "").startsWith("TSPELL:") && castsNow("Harm");
// the Damage Negation stat Harm meets: without what the bypassed entries give (Hardened Body, Scaly Defense)
function harmDN(st) {
  const keep = st.temps;
  st.temps = (keep || []).concat({
    id: "_harm",
    name: "Harm",
    src: "Harm",
    mods: {},
    flags: { offNames: HARM_BYPASS }
  });
  try {
    return compute(st).stats.DNEG | 0;
  } finally {
    st.temps = keep;
  }
}
REG("Harm", {
  order: 30,
  special: {
    spell: 1,
    noCondense: 1, // its damage is a share of the target's Max HP: Condense doesn't apply (user 2026-11-23)
    noImbue: 1, // "Elemental Magic cannot be applied to Harm"
    def: ["RES", "STR"],
    dmg: x => PK_BASE(x.tier) + C.stats.SD,
    info: () => ({
      harmPct: (tierIx(tsTier(curTraitSpell() || { tier: "Minor" })) + 1) * 20,
      harm: 1,
      bypass: HARM_BYPASS.slice() // set as it is sent: Wall answers a roll as it arrives
    }),
    land: p => {
      if (!p.harmHeal) {
        if (!p.harm || p.harmNo) return "";
        addEffect(ST, {
          name: "Harm",
          src: p.from,
          unique: 1,
          turns: 2,
          flags: { offNames: HARM_OFF },
          note: HARM_OFF.join(", ") + " Disabled"
        });
        return "Harm: " + HARM_OFF.join(", ") + " Disabled for 2 turns";
      }
      const c = computeFor(ST);
      c.parts.forEach(x => {
        if (!cyPart(ST, x.n))
          ST.hp[x.n] = Math.min(c.maxOf(x.n), c.hpOf(x.n) + fl(p.harmHeal * blessedF(ST, "Loved Existence")));
      });
      return "Undead: healed " + p.harmHeal + " HP instead";
    }
  },
  send(st, o, P, t, info) {
    if (!(info && info.sr && info.sr.name === "Harm") || !t) return;
    const tC = computeFor(t),
      d = fl(((tC.totalHPmax | 0) * (P.harmPct || 20)) / 100);
    if (P.item || P.cloth) {
      P.dmg = 0;
      P.harmNo = 1;
      P.label += " (Harm can't damage Items)";
      return;
    }
    if (
      HARM_NO.some(n => hasName(t, n)) ||
      fxFlag(t, "immuneMagic") ||
      fxFlag(t, "immunePhys") ||
      (tC.cyber && tC.cyber.parts.has(P.part))
    ) {
      P.dmg = 0;
      P.harmNo = 1;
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
    immune: ["Stop"], // Haste, while Active, makes them Immune to Stop
    flags: { freeMove: 1 },
    note: "Offensive and Evasion ×2; AP ×2; can move while Threatened / Surrounded"
  })
});
// Spiral Pupils on the caster: cast as an Immediate Spell that lasts until the Battle has Ended (battleOnly), or until they Remove it
// by Recasting it on the same character
REG("Heart Knight", {
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Major",
  spellFx: (t, x) => {
    const sp = !!x && !!x.caster && spiralOn(x.caster, x.target);
    if (sp && x.target) {
      const old = fxList(x.target).find(e => e.name === "Heart Knight" && e.flags && e.flags.hkSpiral);
      if (old) {
        removeEffect(x.target, old.id);
        return { skip: "Heart Knight Removed (Recast, Spiral Pupils)" };
      }
    }
    return Object.assign(
      hkFx(),
      sp
        ? {
            sustained: false,
            flags: Object.assign(hkFx().flags, { hkSpiral: 1, battleOnly: 1 }),
            note: hkFx().note + " · Spiral Pupils: Immediate, until the Battle has Ended or Recast"
          }
        : {}
    );
  }
});
const hkFx = () => ({
  dice: { CORE: 100 },
  mods: { "OFF*": 2, "EVA*": 2, "ESC*": 2, "STR*": 2, "BPD*": 2, "SP*": 2, "MR*": 2, "AP*": 2 },
  flags: { dmgTakenHalf: 1, endure: 1, sensIgnore: 1 },
  // "All Status Effects are Ignored": immune to every Status Effect while in the trance
  immune: Object.keys(STATUS),
  note: "Offensive / Evasion / Escape / Struggle use d100 and are doubled; BPD, SP, MR and AP doubled; damage received halved; can Endure Attacks during Penetration; Status Effects ignored. Sensitivity Roll results ignored except PP; devoted to the caster"
});
REG("Heartthrob", {
  order: 5,
  orders: { "always.actGate": 5.03 },
  // active: anyone in its reach acting against them needs Resistance 50, or the action is wasted
  always: {
    actGate(st, key, spell, ts, T) {
      for (const t of T) {
        if (isAlly(t, st)) continue;
        if (
          fxNamed(t, "Heartthrob") &&
          reachOf(t, "Heartthrob").includes(st) &&
          !peekMay("Heartthrob: Resistance 50 against " + tabName(t) + ", or the action is lost") &&
          !resCheck(st, 50, "Heartthrob")
        ) {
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
    if (ts && ts.name === "Heated") {
      // Hide unavailable zones for the selected targets. GK
      const targets = rollTargets(),
        zones = HEAT_ZONES.filter(([z]) => !targets.length || targets.some(t => zoneAvailable(t, z)));
      return `<div style="flex-basis:100%"><label>Heated body parts</label><div class="flex" style="gap:8px">${zones.map(([z, l]) => chk("roll.heat." + z, !!(R.heat || {})[z], l)).join("")}</div></div>`;
    }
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
    const v = 10 * (tierIx(t) + 1),
      selected = HEAT_ZONES.map(z => z[0]).filter(z => (ST.roll.heat || {})[z]),
      Z = selected.filter(z => zoneAvailable(x.target, z));
    // Do not fall back to another zone when all saved choices are unavailable. GK
    if (selected.length && !Z.length)
      return { sustained: false, mods: {}, flags: {}, note: "No effect: the selected zones aren't present." };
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
  // not on a Bound / Penetrated opponent; the Opponent must be Near (a Near-Ranged Action: Elevation Levels); a Spell without a set
  // Tier is cast at a d5 Tier
  special: {
    roll: "CUR",
    boostAoe: "group",
    noAP: 1,
    once: "turn",
    ok: () => {
      const v = voiceBlock();
      if (v) return v;
      const t = tabOf(ST.roll.vs);
      if (t && (Object.values(t.bound || {}).some(Boolean) || Object.values(t.pen || {}).some(x => (x | 0) > 0)))
        return "Can't be used on a Bound or Penetrated opponent";
      if (t && rangeBetween(ST, t) !== "Near" && !hasName(ST, "Projection"))
        return "The Opponent must be Near (Projection: Far and Distant too)";
      if (t && !elevReach(ST, t)) return "Can't reach " + tabName(t) + " (" + elevOf(t) + ") from " + elevOf(ST);
      return "";
    },
    def: ["RES"],
    replace: 1,
    // Spiral Pupils on the caster: Two Spells; Codependency on the Opponent: an extra 1 AP wasted (taken from the current turn)
    land: p => {
      const r = rnd(5),
        tier = TIERS5[r - 1],
        A = tabOf(p.fromId),
        two = !!A && spiralOn(A, ST),
        cod = hasName(ST, "Codependency");
      if (cod) ST.cur.ap = Math.max(0, (ST.cur.ap | 0) - 1);
      addEffect(ST, {
        name: "Help Me",
        src: p.from,
        turns: 1,
        flags: two ? { helpTwo: 1 } : {},
        note:
          "Must use " +
          (two ? "two of their Spells (Spiral Pupils)" : "one of their Spells") +
          " to benefit " +
          p.from +
          " next turn (a Spell without a set Tier: d5 = " +
          r +
          ", " +
          tier +
          ")" +
          (cod ? "; Codependency: 1 extra AP wasted" : "")
      });
      return (
        "Compelled to help " +
        p.from +
        (two ? " with Two Spells (Spiral Pupils)" : "") +
        " · d5 = " +
        r +
        ": " +
        tier +
        " if the Spell has no set Tier" +
        (cod ? " · Codependency: −1 AP now" : "")
      );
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
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  // Spiral Pupils: they must stay Near the caster for 3 turns
  special: {
    roll: "CUR",
    boostAoe: "group",
    noAP: 1,
    once: "turn",
    // "Cannot be used on a Character incapable of Changing Position"
    ok: () => {
      const v = voiceBlock();
      if (v) return v;
      const t = tabOf(ST.roll.vs);
      return t &&
        (moveHeld(t).length || noMoveFx(t) || t.status.some(s => s.name === "Knock Down" || s.name === "Paralyzed"))
        ? tabName(t) + " can't Change Position"
        : "";
    },
    def: ["RES"],
    replace: 1,
    info: () => ({ hwSpiral: spiralOn(ST, tabOf(ST.roll.vs)) ? 1 : 0 }),
    land: p => {
      const n = p.hwSpiral ? 3 : 1;
      addEffect(ST, {
        name: "Honeyed Words",
        src: p.from,
        turns: n,
        // Musical Instrument Pitch 0 ~ 2 heard by the caster: AP Wasted is Doubled
        flags: {
          hwBy: p.fromId,
          hwX2: typeof pitchIn === "function" && tabOf(p.fromId) && pitchIn(tabOf(p.fromId), 0, 2) ? 1 : 0
        },
        note:
          "Must move Near " +
          p.from +
          (n > 1 ? " and stay Near for " + n + " turns" : " on their next turn") +
          " (given their Elevation Level)"
      });
      const h = specialOnHit(ST, "Heartache", "Honeyed Words", p); // Base Mechanics: Heartache (ruling 2026-11-27)
      return "Compelled to move Near " + p.from + (n > 1 ? " (3 turns, Spiral Pupils)" : "") + (h ? " · " + h : "");
    }
  },
  // Codependency: their Resistance Roll against it is halved
  always: {
    // at the Beginning of their Turn: moved Near the caster (the move's AP spent), unless something stops them moving
    turnStart(st, notes) {
      const e = fxNamed(st, "Honeyed Words"),
        A = e && e.flags && tabOf(e.flags.hwBy);
      if (!A || rangeBetween(st, A) === "Near" || rangeBetween(st, A) === "Self") return;
      const why = moveHeld(st).concat(noMoveFx(st) ? [noMoveFx(st).name] : []);
      if (why.length) {
        notes.push("Honeyed Words: can't move Near " + tabName(A) + " (" + why.join(", ") + ")");
        return;
      }
      const c = (MOVE_COST[rangeBetween(st, A) + ">Near"] || 1) * (e.flags.hwX2 ? 2 : 1);
      placeIn(st, groupOf(A).id);
      st.cur.ap = Math.max(0, (st.cur.ap | 0) - c);
      // "Characters with a Different Elevation then their Opponent can still be compelled Near them and forcibly given the Elevation
      // Level they have"
      const ev = elevOf(st) !== elevOf(A) ? elevForce(st, elevOf(A), "Honeyed Words") : "";
      notes.push("Honeyed Words: moved Near " + tabName(A) + " (−" + c + " AP)" + (ev ? " · " + ev : ""));
    },
    defendResult(st, win, p, k, c) {
      if (k !== "RES" || p.sr !== "Honeyed Words" || !c || !hasName(st, "Codependency")) return;
      const t = fl(c.total / 2);
      return st.id.type === "Enemy" ? t > p.total : t >= p.total;
    }
  }
});
// Highlight (Omni, Sustained): while it lasts, Smoke Bombs, Bael's True Invisibility, Stealth and Invisibility are disabled (litAll:
// seesThrough, fxDiceVs, rollTargets) and traps are ignored (trapCheck); casting it also ends Invisibility and Stealth (castFx)
REG("Highlight", {
  spellFx: () => ({
    flags: { lit: 1 },
    note: "Everyone and every trap is visible: Smoke Bombs, True Invisibility, Stealth and Invisibility do nothing; traps are ignored"
  })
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
      // Musical Instrument Pitch 0: "Increased to -10 Resistance per Use"
      const hv0 = spiralOn(ST, t0) || (typeof pitchIn === "function" && pitchIn(ST, 0, 0)) ? 10 : 5;
      const L =
        boosted(ST, "Hypnagogic Tone") && g ? g.members.map(tabOf).filter(x => x && x !== ST && !isAlly(x, ST)) : [t0];
      return L.map(t => {
        // Opponents prevent it with a Resistance Roll of 70 or Greater; failed in the bottom 20% of their dice: Heartache (Doc 2026-11-27)
        if (resCheck(t, 70, "Hypnagogic Tone")) return tabName(t) + " resisted (Resistance 70)";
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
        const h = specialChance(t, "Heartache", "Hypnagogic Tone");
        return tabName(t) + " Resistance " + (o ? o.mods.RES : -hv) + (h ? " · " + h : "");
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
    // Musical Instrument Pitch 2 ~ 4: "Opponent Resistance Roll is Halved (Rounded Down)"
    if (typeof pitchIn === "function" && pitchIn(st, 2, 4)) P.resHalf = 1;
  },
  special: {
    roll: "CUR",
    boostAoe: "group",
    noAP: 1,
    once: "turn",
    // Opponent must be Near (a single target; a boosted group by its members' own ranges)
    ok: () => {
      const v = voiceBlock();
      if (v) return v;
      const t = tabOf(ST.roll.vs);
      return t && rangeBetween(ST, t) !== "Near" ? "The Opponent must be Near" : "";
    },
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
      const v = k === "STR" ? q.STR | 0 : k === "EVA" && p.type === "LEW" ? q.EVA | 0 : 0,
        half = k === "RES" && p.sr === "Hypnotic Suggestion" && p.resHalf;
      if ((!v && !half) || !c) return;
      const t = half ? fl(c.total / 2) : c.total - v;
      return p.under ? t < p.total : st.id.type === "Enemy" ? t > p.total : t >= p.total;
    },
    battleEnd(st) {
      delete st.cur.hypnoPen;
    }
  }
});
REG("Ideal Self", {
  // on an Ally: a Soul Fragment from them must be Equipped (one that names someone else doesn't count)
  spellOk: t =>
    !t ||
    t === ST ||
    ST.items.some(
      x =>
        x.eq !== false &&
        !x.dropped &&
        /Soul Fragment/.test(itemName(x)) &&
        (!/\(/.test(itemName(x)) || itemName(x).includes(tabName(t)))
    )
      ? ""
      : "needs an Equipped Soul Fragment from " + tabName(t),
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
  order: 5,
  spellOk: t =>
    hasName(ST, "Overwhelming Force") || hasName(t, "Lead Weight")
      ? ""
      : "Requires Overwhelming Force, or a Target with Lead Weight",
  always: {
    tempMods(st, m, t) {
      if (t && t.name === "Overwhelming Force" && fxList(st).some(e => (e.overrides || []).includes(t.name))) return {};
    }
  },
  // Lead Weight ×4: Escape / Struggle +75 more; BPD ×6 (Lead Weight's ×2 included); Direct Damage nullified
  spellFx: () => ({
    dis: ["EVA"].concat(ROLLSETS.PHYS),
    flags: { noMove: 1, moveBpd: 360, freeBpd: 360, dmgTakenX: 0, ground: 1 },
    mods: { ESC: 75, STR: 75, "BPD*": 3 },
    // "Overwhelming Force can have its effects overridden by Immovable. This will not Cancel the Spell" (fxLive, tempMods below)
    overrides: ["Overwhelming Force"],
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
      // against Undead the roll is automatically maxed (user ruling 2026-11-27; Undead: "Incendium | … Max Mana received")
      const n = Math.min(regRule(ST, "incendiumMax") ? d : rnd(d), ST.cur.mm);
      ST.cur.mm -= n;
      const g = A ? manaGain(A, n, undefined, "Incendium: Pure") : { to: "" };
      return "Incendium: d" + d + " → " + n + " Mana drained" + g.to;
    }
  }
});
REG("Incorporeal", {
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Moderate",
  // on an Apparition it does the opposite (Apparition: "The Fourth Method, Incorporeal, will only make them Physical for the
  // duration the Spell is in effect"): the flag appLit (appGhost, reg/soul-a-d.js), no Physical immunity
  spellFx: (tier, x) =>
    x && x.target && recOf(x.target, "Apparition")
      ? {
          flags: { appLit: 1 },
          note: "Made Physical while Incorporeal lasts: affected by Physical actions and able to use them"
        }
      : {
          dis: ROLLSETS.PHYS,
          flags: { immunePhys: 1 },
          immune: ["Sonic Boom", "Earthquake", "Terra", "Unseen Hand"], // Bestows Immunity to the following Magic (Unseen Hand added: claim check v26)
          note: "Immune to Physical actions, Sonic Boom, Earthquake and Terra; can't use Physical actions"
        }
});
REG("Independence", {
  order: 20,
  // their Shadow (Shadow Puppetry) moves on its own
  shadowFree() {
    return " · Independence: it moves on its own";
  }
});
// what the Attack Roll of Innocence Disables for the Remainder of the Battle, besides the Curses on them (always.sync) and a Magical
// Girl's Fallen status (fallenMG): Demonic, Tainted, Malignus, All Enthrallment, Erokinesis and Curse Traits (reg/tech.js offKeys)
const innocentOff = e =>
  ["Demonic", "Tainted", "Malignus"].includes(e.n) ||
  (e.b === "Magic" && ["Enthrallment", "Erokinesis"].includes(e.g)) ||
  (e.b === "BCTrait" && e.g === "Curse Traits");
REG("Innocence", {
  order: 31,
  always: {
    sync(st) {
      const on = !!fxFlag(st, "innocent");
      for (const o of st.bc || []) {
        if (!BYKEY[o.key] || BYKEY[o.key].b !== "Curse") continue;
        if (on && !o.dis) {
          o.dis = true;
          bcS(o).innocent = 1;
        } else if (!on && o.s && o.s.innocent) {
          o.dis = false;
          delete o.s.innocent;
        }
      }
    }
  },
  rollUI(st, o, rtype, ts, R) {
    if (ts && ts.name === "Innocence" && rollTargets().some(t => t !== st && !isAlly(t, st)))
      return `<div class="shrink"><label>Innocence</label>${chk("roll.innocAtk", R.innocAtk, "With an Attack Roll: Disable Demonic, Tainted, Fallen, Curses … (instead of −10 Corruption)")}</div>`;
  },
  spellLand(p) {
    addEffect(ST, {
      name: "Innocence",
      src: p.from,
      unique: 1,
      flags: { innocent: 1, battleOnly: 1 },
      note: "Demonic, Tainted, Fallen, Curses, Malignus and all Enthrallment, Erokinesis and Curse Traits Disabled until the battle ends"
    });
    return "Innocence: Demonic, Tainted, Fallen, Curses, Malignus and all Enthrallment, Erokinesis and Curse Traits Disabled until the battle ends";
  },
  spell: t => {
    if (t.cur.innocence) {
      return tabName(t) + ": already used this battle";
    }
    t.cur.innocence = 1;
    // used with an Attack Roll (Challenged with Resistance or Struggle): the pick under the Spell, at an Opponent
    if (ST.roll.innocAtk && t !== ST && !isAlly(t, ST)) return sendAtUndead(t, "Innocence", { label: "Innocence" });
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
    flags: { invisible: 1, endOnAttack: 1, freeMove: 1 }, // freely Changes Position while Threatened or Surrounded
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
  spellOk: () => (pickItem().o ? "" : "choose the item under the Spell"),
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
const IREC_LV = ["First · Slow (20% of Max ID)", "Second · Mid (30%)", "Third · Fast (40%)", "Fourth · Extreme (50%)"];
REG("Item Reconstruction", {
  order: 20,
  orders: { turnStart: 20.15 },
  // equipped items and clothing mend once per turn (20% with one copy, +10% per extra copy, up to 50%)
  rules: { levels: 1 }, // taken again: the Build page asks to raise its Level instead
  entryUI(st, o, list, i) {
    return `<div class="small" style="margin-top:4px">Level ${sel(
      `${list}.${i}.lvl`,
      IREC_LV.map((l, j) => [String(j + 1), l]),
      String(o.lvl || 1)
    )} <span class="tiny muted">(taking it again replaces the previous version)</span></div>`;
  },
  turnStart(st, o, notes) {
    const R = st.traits.filter(x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].n === "Item Reconstruction"),
      n = Math.max(R.length, ...R.map(x => +x.lvl || 1));
    if (!n) return;
    const pc = [0.1, 0.2, 0.3, 0.4, 0.5][Math.min(4, n)] * (triaOn(st) ? 2 : 1); // Tria Prima: Doubled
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
          c.parts[p].cd = Math.min(mx, c.parts[p].cd + Math.ceil(mx * pc) * cdRestoreX(st, c));
          k++;
        }
      }
    });
    if (k) notes.push("Item Reconstruction: " + k + " pieces mended (" + Math.round(pc * 100) + "%)");
  }
});
REG("Item Shift", {
  spellOk: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    const why = shiftRefuse(o);
    if (why) return why;
    return shiftTargets(o).length ? "" : "nothing of the same Weight Tier to become";
  },
  spell: () => {
    const { o } = pickItem();
    const T = o ? shiftTargets(o) : [],
      pick = T.find(([v]) => v === ST.roll.itemOpt) || T[0]; // the list shows the first one until another is picked
    if (!o || shiftRefuse(o) || !pick) return "choose the item and what it becomes";
    const was = itemName(o),
      od = itemProps(BYKEY[o.key] || {}, o).od,
      cut = pick[0].lastIndexOf("|"),
      k = pick[0].slice(0, cut),
      i = pick[0].slice(cut + 1);
    if (!o.shiftFrom) {
      o.shiftFrom = { key: o.key, tier: o.tier | 0, tier2: o.tier2 | 0 };
      o.shiftOD = od;
    }
    o.key = k;
    o.tier = +i;
    o.tier2 = 0;
    return was + " becomes " + pick[1] + " (OD " + od + " kept; reverts at the End of Battle)";
  }
});
