REG("Jinx", {
  order: 5,
  orders: { "always.defendResult": 5.05 },
  // overcoming Jinx: the Jinxed character's Roll in the Top 20% of their dice against their Target's Roll in its Bottom 20% Cancels
  // Jinx and inflicts 5 True Damage onto the Main Body of that Opponent (the contest's result stands)
  always: {
    defendResult(st, win, p, k, lc) {
      if (!p || !lc) return;
      const A = tabOf(p.fromId),
        jA = A && fxFlag(A, "jinx"),
        jD = fxFlag(st, "jinx");
      const over = (who, e, foe) => {
        fxEnd(who, e, "overcome");
        const mp = computeFor(foe).parts.some(x => x.n === "Main Body") ? "Main Body" : "Head";
        foe.hp[mp] = Math.max(0, computeFor(foe).hpOf(mp) - 5);
        log(
          "Jinx",
          tabName(who) +
            " overcomes Jinx (Top 20% vs Bottom 20%): Jinx cancelled, 5 True Damage to " +
            tabName(foe) +
            "'s " +
            mp
        );
      };
      if (jA && p.top && lc.bot) over(A, jA, st);
      else if (jD && lc.top && p.bot && A) over(st, jD, A);
    }
  },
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
// Leave Luck To The Heavens: both rolls (the caster active)
function luckRun() {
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
// a consequence that is a choice (55, 56, 97, 98): waits on the chooser's sheet (cur.luckPick: {k: "lose" | "gain" | "any", w: who
// the chosen consequence is for}) until they pick it under Abilities
const luckAsk = (t, x) => (t.cur.luckPick = (t.cur.luckPick || []).concat(x));
const luckNext = () => (ST.cur.luckPick || [])[0];
const luckOwn = st =>
  st.traits.filter(o => o.on !== false && BYKEY[o.key] && hasName(st, BYKEY[o.key].n)).map(o => BYKEY[o.key].n);
const luckGain = st =>
  E.filter(e => ["Physical", "Magic", "BCTrait"].includes(e.b) && !hasName(st, e.n))
    .map(e => [e.key, e.n])
    .sort((a, b) => a[1].localeCompare(b[1]));
// 95: the Traits of the last Character they targeted, for 1 Turn (o.luckTill: gone when their turn counter reaches it)
function luckBorrow(t) {
  const v = t.roll.vs && tabOf(t.roll.vs);
  if (!v || v === t) return tabName(t) + " has targeted nobody";
  const L = v.traits.filter(
    x => x.on !== false && !x.copied && BYKEY[x.key] && !t.traits.some(y => y.key === x.key && y.on !== false)
  );
  L.forEach(x =>
    t.traits.push(
      Object.assign(JSON.parse(JSON.stringify(x)), {
        id: uid(),
        copied: "Leave Luck To The Heavens",
        free: true,
        luckTill: (t.cur.turn | 0) + (t === ST ? 1 : 2)
      })
    )
  );
  return (
    tabName(t) +
    " can use " +
    tabName(v) +
    "'s Traits for 1 turn (" +
    (L.map(x => BYKEY[x.key].n).join(", ") || "none") +
    ")"
  );
}
const luckDrop = (st, f) => {
  if (st.traits.some(f)) st.traits = st.traits.filter(x => !f(x));
};
REG("Leave Luck To The Heavens", {
  order: 35,
  spell: () => luckRun(),
  always: {
    turnStart(st) {
      luckDrop(st, x => x.luckTill && x.luckTill <= (st.cur.turn | 0));
    },
    battleEnd(st) {
      luckDrop(st, x => x.copied === "Leave Luck To The Heavens");
      delete st.cur.luckPick;
    }
  },
  ability: {
    name: "Luck: make the choice",
    open: () => !!luckNext(),
    shown: () => !!luckNext(),
    skipOnce: () => true,
    cost: {},
    ui: () => {
      const x = luckNext();
      if (!x) return "";
      return sel(
        "",
        x.k === "lose"
          ? luckOwn(ST).map(n => [n, "Lose " + n])
          : x.k === "gain"
            ? luckGain(ST)
            : LUCK_TXT.map((t, i) => [String(i), i + ": " + t]).slice(1),
        "",
        'class="abil-in" data-in="w" style="width:auto;max-width:100%" aria-label="The choice"'
      );
    },
    use: i => {
      const x = luckNext();
      if (!x) return false;
      const drop = () => {
        ST.cur.luckPick.shift();
        if (!ST.cur.luckPick.length) delete ST.cur.luckPick;
      };
      if (x.k === "lose") {
        const L = luckOwn(ST),
          n = L.includes(i.w) ? i.w : L[0];
        drop();
        if (!n) return "no Trait to lose";
        addEffect(ST, {
          name: "Luck: " + n + " lost",
          src: "Leave Luck To The Heavens",
          flags: { offNames: [n], battleOnly: 1 },
          note: "The Trait is lost until the battle ends"
        });
        return n + " is lost until the battle ends";
      }
      if (x.k === "gain") {
        const L = luckGain(ST),
          g = L.find(y => y[0] === i.w || y[1] === i.w);
        if (!g) return (note("Pick the Trait to gain."), false);
        drop();
        ST.traits.push({
          id: uid(),
          key: g[0],
          tier: 0,
          tier2: 0,
          v: 0,
          k: {},
          c: {},
          on: true,
          free: true,
          copied: "Leave Luck To The Heavens"
        });
        return g[1] + " gained until the battle ends";
      }
      const c = i.w | 0;
      if (c < 1 || c >= LUCK_TXT.length) return (note("Pick a consequence."), false);
      drop();
      return "chose " + c + ": " + luckApply(c, x.w.map(tabOf).filter(Boolean));
    }
  }
});
// An Enemy Drained: "Which is selected is decided with a 2 Sided Dice": Max HP (by Category, %) or Max Mana, which the Drainer
// Recovers; "Every Second Successful Level Drain will instead force the Enemy to lose 1 Trait" (cur.ldN counts them, cur.ldHP the
// percentage of every part's Max HP lost: engine.js maxOf)
const DRAIN_CAT = { Lowly: [100, 200], Monstrous: [80, 400], Devil: [60, 600], Fiend: [40, 800], Lord: [20, 1000] };
const drainTraits = t =>
  t.traits.filter(x => x.on !== false && !x.copied && BYKEY[x.key] && BYKEY[x.key].b !== "BCTrait");
function drainEnemy(A, t) {
  t.cur.ldN = (t.cur.ldN | 0) + 1;
  const sp = specialPick(A, t, "Level Drain"),
    end = sp ? " · " + sp : "",
    tr = t.cur.ldN % 2 === 0 ? drainTraits(t) : [];
  if (tr.length) {
    (A.prompts = A.prompts || []).push({
      id: uid(),
      title: "Level Drain",
      text: tabName(t) + " loses 1 Trait of your choice. You can use it until you Rest.",
      btns: tr.map(x => ({ label: BYKEY[x.key].n, fn: "drainTake", arg: TAB_ID(t) + "|" + x.id }))
    });
    return " · Level Drain: 1 Trait lost, " + tabName(A) + " picks it" + end;
  }
  const [pc, mm] = DRAIN_CAT[(t.enemy || {}).cat] || DRAIN_CAT.Lowly,
    aC = computeFor(A);
  if (rnd(2) === 1) {
    const b = compute(t),
      was = hpSum(b);
    t.cur.ldHP = Math.min(100, (t.cur.ldHP | 0) + pc);
    const c = compute(t);
    c.parts.forEach(p => {
      if (c.hpOf(p.n) > c.maxOf(p.n)) t.hp[p.n] = c.maxOf(p.n);
    });
    const lost = was - hpSum(c);
    if (!cyPart(A, "Main Body")) A.hp["Main Body"] = Math.min(aC.maxOf("Main Body"), aC.hpOf("Main Body") + lost);
    return " · Level Drain: d2 = 1, Max HP −" + pc + "% (−" + lost + "), " + tabName(A) + " recovers as much HP" + end;
  }
  const had = computeFor(t).stats.MM | 0,
    n = Math.min(had, mm);
  addEffect(t, { name: "Level Drain (Max Mana)", src: tabName(A), mods: { MM: -n }, note: "Max Mana −" + n });
  t.cur.mm = Math.min(t.cur.mm | 0, had - n);
  const g = manaGain(A, n, aC.stats.MM, "Level Drain");
  return " · Level Drain: d2 = 2, Max Mana −" + n + ", " + tabName(A) + " +" + g.n + " Mana" + g.to + end;
}
// an Enemy Drainer: "All stolen Stat Bonuses and Traits are added to the Enemy" (the Level Up's Stat Bonus; kept until it is
// Defeated by the one it Drained or the battle ends)
function drainStats(A, t, L) {
  const m = { HP: ["HP", 20], MM: ["MM", 50], MR: ["MR", 5], SP: ["SP", 2] }[(t.lvl.ups || {})[L]];
  if (!A || A.id.type !== "Enemy" || L < 2 || !m) return "";
  addEffect(A, {
    name: "Level Drain (Level " + L + " of " + tabName(t) + ")",
    src: "Level Drain",
    mods: { [m[0]]: m[1] },
    flags: { drainOf: TAB_ID(t) },
    note: "The stolen Level's Stat Bonus"
  });
  return " · " + tabName(A) + " +" + m[1] + " " + m[0] + " (its Stat Bonus)";
}
// "They will Lose 1 Level along with All Stat Bonuses and Traits that they had gained with that Level": as many of their newest Traits
// as Trait Points that Level gave (n), while they have spent them; Off until the Level comes back. An Enemy Drainer can use them
function drainLose(t, A, n) {
  const c = compute(t),
    k = Math.min(n, Math.max(0, c.tpUsed - (c.stats.TP | 0) - (c.stats.TPM | 0) - (c.stats.TPP | 0)));
  if (!(k > 0)) return "";
  const L = t.traits.filter(x => x.on !== false && !x.free && !x.copied && BYKEY[x.key]).slice(-k);
  L.forEach(x => {
    x.on = false;
    x.drainTo = TAB_ID(A);
    if (A.id.type === "Enemy" && !A.traits.some(y => y.key === x.key))
      A.traits.push(
        Object.assign(JSON.parse(JSON.stringify(x)), {
          id: uid(),
          on: true,
          drainTo: undefined,
          copied: "Level Drain (Level)",
          drainOf: TAB_ID(t),
          free: true
        })
      );
  });
  return L.length ? " · Trait" + (L.length > 1 ? "s" : "") + " lost: " + L.map(x => BYKEY[x.key].n).join(", ") : "";
}
// the Levels returned (by: the Drainer, or every one): their Traits too
function drainBack(t, by) {
  t.traits.forEach(x => {
    if (x.drainTo && (!by || x.drainTo === by)) {
      x.on = true;
      delete x.drainTo;
    }
  });
  TABS.forEach(A => {
    if (!by || TAB_ID(A) === by) A.traits = A.traits.filter(x => x.drainOf !== TAB_ID(t));
  });
}
const drained = st => st.traits.filter(x => x.copied === "Level Drain");
REG("Level Drain", {
  order: 20,
  rules: { levelDrain: 1 },
  // "All Traits stolen in this matter can be freely used until they Rest. They are allowed to Permanently keep One"
  rest(st) {
    const L = drained(st);
    if (!L.length) return;
    L.forEach(x => (x.on = false));
    (st.prompts = st.prompts || []).push({
      id: uid(),
      title: "Level Drain",
      text: "The Traits you stole are gone after a Rest. You may Permanently keep one of them.",
      btns: L.map(x => ({ label: BYKEY[x.key].n, fn: "drainKeep", arg: x.id })).concat([
        { label: "None", fn: "drainKeep", arg: "" }
      ])
    });
  },
  always: {
    // "If the Character is Defeated by the Opponent they Drained, All Levels taken from them will be returned"
    afterHit(st, p, A) {
      const n = A && A !== st && (A.cur.drainBy || {})[TAB_ID(st)] | 0;
      if (!n || !defeatedNow(st)) return;
      A.lvl.level += n;
      drainBack(A, TAB_ID(st));
      A.cur.drained = Math.max(0, (A.cur.drained | 0) - n);
      delete A.cur.drainBy[TAB_ID(st)];
      fxList(st)
        .filter(e => e.flags && e.flags.drainOf === TAB_ID(A))
        .forEach(e => removeEffect(st, e.id));
      return " · Level Drain: " + n + " Level" + (n > 1 ? "s" : "") + " returned to " + tabName(A);
    }
  },
  prompts: {
    drainTake(a) {
      const [id, x] = String(a).split("|"),
        t = tabOf(id),
        o = t && t.traits.find(y => y.id === x);
      if (!o) return;
      t.traits.splice(t.traits.indexOf(o), 1);
      const n = BYKEY[o.key].n;
      (t.log = t.log || []).unshift({ title: "Level Drain", body: n + " lost", turn: t.cur.turn, t: Date.now() });
      if (!ST.traits.some(y => y.key === o.key))
        ST.traits.push(Object.assign(JSON.parse(JSON.stringify(o)), { id: uid(), copied: "Level Drain", free: true }));
      log("Level Drain", n + " taken from " + tabName(t) + ", until you Rest");
    },
    drainKeep(id) {
      const o = ST.traits.find(y => y.id === id);
      if (o) {
        o.on = true;
        delete o.copied; // theirs for good (free: it cost no Trait Points)
      }
      ST.traits = ST.traits.filter(y => y.copied !== "Level Drain");
      log("Level Drain", o ? BYKEY[o.key].n + " kept Permanently" : "no stolen Trait kept");
    }
  }
});
// Level Drain: a Heroine, Villain or Distinguished Drainer gains the EP needed to reach the Level they stole (Level L: the EP to go
// from L − 1 to L, 100 + 20 × (L − 2)); they can Level Up at once (the Level Up button)
function levelDrainGain(A, L) {
  if (!A || A.id.type === "Enemy" || L < 2) return "";
  const ep = 100 + 20 * (L - 2);
  A.lvl.ep = (A.lvl.ep | 0) + ep;
  return " · " + tabName(A) + " +" + ep + " EP (the Level " + L + " stolen)";
}
REG("Levitation", {
  // Floating while it lasts (the means: flags.floating; an Airborne character under Flight stays up and can switch for 0 AP); 1 AP to
  // become Grounded, Cancelling it. Ended by someone else while Floating: Freefall (ruling 2026-12-08)
  spellFx: (t, x) => {
    if (x.apply && x.target && !elevPinned(x.target) && elevOf(x.target) !== "Airborne" && elevOk("Floating"))
      elevSet(x.target, "Floating", "Levitation");
    return {
      flags: { floating: 1 },
      note: "Floating (Levitation); 1 AP to become Grounded, Cancelling it; with Flight, Floating or Airborne for 0 AP"
    };
  }
});
REG("Lewd Healing", {
  rules: { lewdHealing: 1 },
  prompts: {
    lewdSelf(z) {
      ST.cur.lewdHeal = 1;
      log("Lewd Healing", sensAs(ST, z, 0, "Lewd Healing (self)"));
    }
  }
});
// "Character make themselves Roll for Sensitivity": Masturbating, they can choose to roll Sensitivity on that body part (flipped)
function lewdSelfOffer(st, z) {
  if (!regRule(st, "lewdHealing") || !ZONENAME[z]) return;
  prompt_(
    "Lewd Healing",
    "Make yourself Roll for " + ZONENAME[z] + " Sensitivity? Its Sexual Damage and Mana Loss heal you.",
    [
      { label: "Roll Sensitivity", fn: "lewdSelf", cls: "primary", arg: z },
      { label: "No", fn: "none" }
    ]
  );
}
REG("Life Drain", {
  order: 5,
  orders: { landed: 5.04 },
  // a Physical Offensive Roll that deals damage heals their Main Body by that much and removes one of their Physical Status Effects
  landed(A, o, T, p, dealt) {
    if (hitIsPhys(p) && dealt > 0) {
      const aC = computeFor(A);
      if (!cyPart(A, "Main Body"))
        A.hp["Main Body"] = Math.min(
          aC.maxOf("Main Body"),
          aC.hpOf("Main Body") + fl(dealt * blessedF(A, "Loved Existence"))
        );
      const i = A.status.findIndex(x => (STATUS[x.name] || {}).t === "Physical"),
        gone = i >= 0 ? A.status.splice(i, 1)[0].name : "";
      return "Life Drain: " + tabName(A) + " +" + dealt + " HP" + (gone ? ", " + gone + " removed" : "");
    }
  }
});
REG("Idealized Form", {
  rules: { idealizedForm: 1 }, // its Level 9 requirement stays met after the reset to Level 1
  // the reset: back to Level 1, keeping the Level Up stats and the Sacrifice Exchange losses (lvl.ideal, read by compute)
  ability: {
    name: "Become Idealized (reset to Level 1)",
    ok: () => (ST.lvl.ideal ? "Already done" : (ST.lvl.level | 0) < 9 ? "Needs Level 9" : ""),
    use: () => {
      const L = ST.lvl.level | 0,
        ups = {},
        sac = {};
      for (let i = 2; i <= L; i++) {
        if (ST.lvl.ups[i]) ups[i] = ST.lvl.ups[i];
        if (ST.lvl.sac[i]) sac[i] = ST.lvl.sac[i];
      }
      // the Characteristics owned now keep their Leveling Up bonuses (charLv, reg/shared.js) while they aren't Removed
      const keep = (ST.chars || [])
        .filter(Boolean)
        .map(o => (BYKEY[o.key] || {}).n)
        .filter(Boolean);
      ST.lvl.ideal = { from: L, ups, sac, keep };
      for (let i = 2; i <= L; i++) {
        delete ST.lvl.ups[i];
        delete ST.lvl.sac[i];
      }
      ST.lvl.level = 1;
      return (
        "Reset from Level " +
        L +
        " to Level 1: Level Up stats and Sacrifice Exchange losses kept; change the Body and Idios Kosmos Characteristics now"
      );
    }
  }
});
// Life Devour: a defeated opponent gives a share of their Max HP and Max MM, by Enemy Category or (other characters) the Level difference
const DEVOUR_CAT = { Lowly: 20, Monstrous: 40, Devil: 60, Fiend: 80, Lord: 100 };
const devourPct = (st, t) =>
  t.id.type === "Enemy"
    ? DEVOUR_CAT[(t.enemy || {}).cat] | 0
    : Math.max(0, Math.min(200, 100 + 20 * ((t.lvl.level | 0) - (st.lvl.level | 0))));
REG("Life Devour", {
  order: 0, // explicit since v0.7.41.0: the default it always ran at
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
        hp = fl((hpSum(tC) * pc) / 100),
        mm = fl((tC.stats.MM * pc) / 100);
      ST.cur.devoured = (ST.cur.devoured || []).concat(TAB_ID(t));
      const mp = C.parts.find(p => p.n === "Main Body") ? "Main Body" : "Head";
      if (!cyPart(ST, mp)) ST.hp[mp] = Math.min(C.maxOf(mp), C.hpOf(mp) + fl(hp * blessedF(ST, "Loved Existence"))); // not a Cybernetic part
      const lg = manaGain(ST, mm, C.stats.MM, "Life Devour");
      return "Life Devour: " + tabName(t) + " (" + pc + "%) → +" + hp + " HP, +" + lg.n + " Mana" + lg.to;
    }
  },
  battleEnd(st) {
    delete st.cur.devoured;
  } // each opponent rewards once per battle
});
// Living Item: Merge (an Item merged with an Equipped Soul Fragment becomes a Tsukumogami with the Fragment's Soul Characteristic),
// or "The Soul Characteristic within a Tsukumogami can be extracted as a Soul Fragment or swapped with a Different One": Extract
// (the Tsukumogami loses its Soul, the Caster gains a Soul Fragment of it) and Swap (the Equipped Soul Fragment's Soul goes in, the
// Tsukumogami's comes out into that Fragment). Extract needs no Fragment (assumption: it makes one); all need Anima
const LIVING_OK = /Weapons|Shields|^Accessories|Ordinary|Supernatural|High Tech|Something/;
const livingFrag = () => ST.items.find(x => x.eq && !x.dropped && /Soul Fragment/.test(itemName(x)));
const livingMode = () => (["extract", "swap"].includes(ST.roll.itemOpt) ? ST.roll.itemOpt : "merge");
const livingWhy = o => {
  if (!o) return "choose the item";
  if (!ST.cur.anima) return "Living Item can only be Cast with Anima";
  const m = livingMode(),
    ts = modOn(o, "Tsukumogami");
  if (m === "merge") {
    const e = BYKEY[o.key] || {};
    if (!(LIVING_OK.test(e.s || "") || e.g === "Pacification Equipment"))
      return (
        itemName(o) +
        " can't become a Tsukumogami (a Weapon, Shield, Accessory, Utility, Pacification Equipment or Something)"
      );
    if (ts) return itemName(o) + " is already a Tsukumogami";
    return livingFrag() ? "" : "needs an equipped Soul Fragment";
  }
  if (!ts || !ts.soul || !BYKEY[ts.soul])
    return itemName(o) + " has no Soul Characteristic to " + (m === "swap" ? "swap" : "extract");
  if (m === "swap") {
    const fr = livingFrag();
    if (!fr) return "needs an equipped Soul Fragment";
    if (!fr.soulChar || !BYKEY[fr.soulChar]) return itemName(fr) + " holds no known Soul Characteristic";
  }
  return "";
};
REG("Living Item", {
  itemOpts: [
    ["merge", "Merge with the Soul Fragment"],
    ["extract", "Extract its Soul as a Soul Fragment"],
    ["swap", "Swap its Soul with the Soul Fragment's"]
  ],
  spellOk: () => livingWhy(pickItem().o),
  spell: () => {
    const { o } = pickItem();
    const why = livingWhy(o);
    if (why) return why;
    const m = livingMode(),
      fr = livingFrag();
    if (m === "merge") {
      ST.items.splice(ST.items.indexOf(fr), 1);
      const k = fr.soulChar && BYKEY[fr.soulChar] ? fr.soulChar : "";
      addMod(o, Object.assign({ n: "Tsukumogami", mode: "", soul: k }, k && fr.soulImp ? { soulImp: 1 } : {}));
      return itemName(o) + " becomes a Tsukumogami" + (k ? " with " + BYKEY[k].n : " (choose its Soul on the item)");
    }
    const ts = modOn(o, "Tsukumogami"),
      old = ts.soul;
    if (m === "extract") {
      o.mods = (o.mods || []).filter(x => x !== ts);
      giveItem(
        ST,
        "Something of Note",
        "Soul Fragment (" + itemName(o) + ": " + BYKEY[old].n + ")",
        Object.assign({ soulChar: old }, ts.soulImp ? { soulImp: 1 } : {})
      );
      return BYKEY[old].n + " extracted from " + itemName(o) + " as a Soul Fragment (no longer a Tsukumogami)";
    }
    ts.soul = fr.soulChar;
    fr.soulChar = old;
    [ts.soulImp, fr.soulImp] = [fr.soulImp ? 1 : 0, ts.soulImp ? 1 : 0]; // the Improved Version goes with its Soul
    delete fr.soulOf;
    fr.label = "Soul Fragment (" + itemName(o) + ": " + BYKEY[old].n + ")";
    return (
      itemName(o) + "'s Soul swapped: " + BYKEY[ts.soul].n + " in, " + BYKEY[old].n + " out into the Soul Fragment"
    );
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
      return `<div class="shrink"><label>&nbsp;</label>${st.cur.lockOnTurn === st.cur.turn ? '<span class="tiny muted">Lock On used this turn</span>' : chk("roll.lockOn", R.lockOn, "Lock On (×" + (lockOnType(st) === "AOE" ? 2 : 3) + " Mana, guaranteed)")}</div>`;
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
// Love Bomb Imbued: the Pure Elemental's Corrupted counterpart's Status Effect (Glacialis: Pure → Chilled), Guaranteed unless Immune
function loveBombStatus(n) {
  const c = IMBUE[n.replace(/: Pure$/, ": Corrupted")];
  return (c && c.status) || null;
}
REG("Love Bomb", {
  order: 30,
  send(st, o, P, t, info) {
    if (info && info.sr && info.sr.name === "Love Bomb") P.loveBomb = 1;
  },
  special: {
    spell: 1,
    dmg: x => fl((fl(ST.cur.pp / [25, 20, 15, 10, 5][tierIx(x.tier)]) + C.stats.SD) * (x.sdF || 1)),
    note: "PP ÷ tier divisor"
  }
});
REG("Lucky", {
  order: 5,
  orders: { "always.defendResult": 5.04 },
  // a Successful Roll caused by Lucky guarantees the Physical or Elemental Status Effect it carries (statusSure; the
  // target's immunities still apply)
  always: {
    send(st, P) {
      if (st.cur.luckyHit) P.statusSure = 1;
    },
    afterRoll(st) {
      delete st.cur.luckyHit;
    },
    // overcoming Lucky: a Roll in the Top 20% of its dice against the Lucky character's Roll in their Bottom 20% cancels Lucky
    // (and wins that contest); the Status Effect it inflicts on them is picked by hand
    defendResult(st, win, p, k, lc) {
      if (!p || !lc) return;
      const A = tabOf(p.fromId),
        lA = A && fxFlag(A, "lucky"),
        lD = fxFlag(st, "lucky");
      if (lA && lc.top && p.bot) {
        fxEnd(A, lA, "overcome");
        log("Lucky", tabName(st) + " overcomes " + tabName(A) + "'s Lucky (Top 20% vs Bottom 20%): Lucky cancelled");
        return true;
      }
      if (lD && p.top && lc.bot) {
        fxEnd(st, lD, "overcome");
        log(
          "Lucky",
          tabName(A || st) + " overcomes " + tabName(st) + "'s Lucky (Top 20% vs Bottom 20%): Lucky cancelled"
        );
        return false;
      }
    }
  },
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
// what lets Magic Devour consume this Spell (ruling 2026-11-27: only a Spell the listed protection would stop): Mana Barrier, a
// Spell they can Barrier; Elemental Resistance / Immunity / Absorption, a Spell imbued with their chosen Elemental; Elemental
// Affinity, one imbued with the Elemental it makes them Immune to; Elemental Imbalance, one they Resist. Magic Resistant
// activates it on its own d2 of 1 (reg/soul-i-r.js), not from here
function devourBy(st, p) {
  const els = [...new Set((p.imbue || []).map(elemOf))];
  if (hasName(st, "Mana Barrier") && !p.noBar) return "Mana Barrier";
  for (const n of ["Elemental Resistance", "Elemental Immunity", "Elemental Absorption"])
    if (els.some(el => elemPicked(st, n, el))) return n;
  if (
    recsOf(st, "Elemental Affinity").some(
      o => els.includes(IMB_ELEM[o.tier | 0]) && IMB_ELEM[o.tier | 0] !== "Malignus"
    )
  )
    return "Elemental Affinity";
  if (recOf(st, "Elemental Imbalance") && els.some(el => imbalanceOf(st).res.includes(el)))
    return "Elemental Imbalance";
  return "";
}
// "The Total Amount Earned can be given freely split between MM and HP. Any HP Recovered can be split and shared between any of their Body
// Parts": the Mana comes first; while a Body Part misses HP, a prompt turns any of it into HP (left: the Mana still to share)
const devourMiss = st => {
  const c = computeFor(st);
  return c.parts.map(p => [p.n, c.maxOf(p.n) - c.hpOf(p.n)]).filter(x => x[1] > 0 && !isInf(st, x[0]));
};
function devourShare(st, left) {
  const L = left > 0 ? devourMiss(st) : [];
  if (!L.length) return "";
  const B = [];
  L.forEach(([n, m]) => {
    const all = Math.min(left, m),
      half = fl(left / 2);
    B.push({ label: n + " +" + all + " HP", fn: "devourHP", arg: { n, v: all, left } });
    if (half > 0 && half < all) B.push({ label: n + " +" + half, fn: "devourHP", arg: { n, v: half, left } });
  });
  (st.prompts = st.prompts || []).push({
    id: uid(),
    title: "Magic Devour: share",
    text: "Take HP instead of Mana? " + left + " of what was recovered can still be shared between Body Parts.",
    btns: B.concat([{ label: "Keep the Mana", fn: "none" }])
  });
  return " (or HP: see the prompt)";
}
REG("Magic Devour", {
  prompts: {
    devourHP(a) {
      const v = Math.min(a.v | 0, ST.cur.mm | 0);
      ST.cur.mm -= v;
      const h = Math.min(C.maxOf(a.n), C.hpOf(a.n) + fl(v * blessedF(ST, "Loved Existence")));
      ST.hp[a.n] = h;
      C = compute(ST);
      log("Magic Devour", v + " as HP: " + a.n + " " + h + "/" + C.maxOf(a.n) + devourShare(ST, a.left - v));
    },
    devourDrop(n) {
      const s = ST.status.find(z => z.name === n);
      if (!s) return;
      ST.status = ST.status.filter(z => z !== s);
      log("Magic Devour", n + " removed");
    }
  },
  reaction: {
    has: () =>
      hasName(ST, "Magic Devour") &&
      (hasName(ST, "Mana Barrier") ||
        hasName(ST, "Elemental Immunity") ||
        hasName(ST, "Elemental Resistance") ||
        hasName(ST, "Elemental Absorption") ||
        hasName(ST, "Elemental Affinity") ||
        hasName(ST, "Elemental Imbalance") ||
        hasName(ST, "Magic Resistant")),
    when: p => (p.type === "SPELL" || !!p.textSpell) && !!devourBy(ST, p),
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
        room = manaRoom(ST, C.stats.MM, "Magic Devour"),
        mm = Math.min(n, room),
        hp = n - mm,
        gm = manaGain(ST, mm, C.stats.MM, "Magic Devour");
      // past the Max Mana: HP, the Main Body first, then the other Body Parts
      const shared = [];
      let hl = fl(hp * blessedF(ST, "Loved Existence"));
      devourMiss(ST)
        .sort((a, b) => (b[0] === "Main Body") - (a[0] === "Main Body"))
        .forEach(([n, m]) => {
          const k = Math.min(hl, m);
          if (k <= 0) return;
          ST.hp[n] = C.hpOf(n) + k;
          hl -= k;
          shared.push(n + " +" + k);
        });
      let x = hp > 0 ? " (HP: " + (shared.join(", ") || "nothing to heal") + ")" : "";
      if (!gm.to) x += devourShare(ST, gm.n);
      if (boosted(ST, "Magic Devour")) {
        const L = ST.status.filter(z => ["Physical", "Elemental"].includes((STATUS[z.name] || {}).t));
        if (L.length === 1) {
          ST.status = ST.status.filter(z => z !== L[0]);
          x += " · " + L[0].name + " removed";
        } else if (L.length > 1) {
          prompt_(
            "Magic Devour",
            "Remove one Physical or Elemental Status Effect:",
            L.map(z => ({ label: z.name, fn: "devourDrop", arg: z.name })).concat([{ label: "None", fn: "none" }])
          );
          x += " · pick the Status Effect to remove";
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
// Mana Cocoon Imbued with an Elemental (flags.cocoonEl). A: the Near Opponent whose Roll within the Top Twenty Percent met st's Cocoon
const cocoonEls = st => Object.keys(IMBUE).filter(n => (hasName(st, n) || corrGiven(st, n)) && imbueStageOk(IMBUE[n]));
const cocoonElOf = st => ((fxFlag(st, "cocoonEl") || {}).flags || {}).cocoonEl || "";
const cocoonDmg = st => fl((computeFor(st).stats.MR | 0) / 4); // MR ÷ 4 = Magical Elemental Damage (Rounded Down)
// Pure: the damage to the Body Part or Item making Physical Contact, then the Elemental's own Consequence
function cocoonPure(st, A, p, el) {
  if (!["ATT", "GRA", "LEW", "VIO"].includes(p.type)) return ""; // Spells and Curse Rolls make no Physical Contact
  const pre = "Mana Cocoon (" + el + "): ";
  return asTab(A, () => {
    const q = { type: "ATT", imbue: [el], dmg: cocoonDmg(st), from: tabName(st), fromId: TAB_ID(st) },
      base = q.dmg;
    const it =
      p.itemUsed || /^Item: /.test(p.using || "")
        ? A.items.find(o => o.id === p.itemUsed || "Item: " + itemName(o) === p.using)
        : null;
    elemTakenApply(q);
    if (!q.imbue.length) return pre + tabName(A) + " is immune";
    let d = q.dmg | 0;
    if (el === "Sacratus" && unholy(A)) d = base * 3; // "Damage is increased from Double to Triple"
    const out = [];
    if (it && it.eq) {
      const mx = itemProps(BYKEY[it.key], it).od,
        x = IMBUE[el].itemX || 1;
      if (mx) it.od = Math.max(0, (it.od ?? mx) - d * x);
      out.push(itemName(it) + " −" + d * x + " OD");
    } else out.push(hitTab(A, penetrator(p), d));
    const P0 = penetrator(p),
      part = C.parts.some(x => x.n === P0) ? P0 : "Main Body";
    if (el === "Incendium: Pure") {
      const m = Math.min(d, A.cur.mm | 0); // "Automatically consume Mana based on Damage Inflicted without the need to Roll"
      A.cur.mm -= m;
      const g = manaGain(st, m, undefined, "Incendium: Pure");
      out.push(m + " Mana consumed" + g.to);
    } else if (el === "Fulgur: Pure") {
      const was = A.status.length;
      statusOn(A, "Paralyzed");
      if (A.status.length > was) out.push("Paralyzed");
    } else if (el === "Glacialis: Pure") {
      if (p.type === "ATT") out.push(IMBUE[el].land({ type: "ATT", from: q.from, iceRoll: p.iceRoll }));
      else if (p.type === "GRA" && !it) {
        A.bound[part] = true;
        (A.boundStr = A.boundStr || {})[part] = 50;
        (A.boundBy = A.boundBy || {})[part] = { by: "", name: "Ice (Mana Cocoon)", ice: { hp: d } };
        out.push(part + " encased in Ice (Ice OD " + d + ")");
      }
    } else if (el === "Terra: Pure") {
      const w = fl(d / 5); // "Will Activate against Any Body Part and Item"
      if (w) {
        addEffect(A, {
          name: "Terra weight",
          src: q.from,
          flags: { addWeight: w },
          turns: 1,
          note: "+" + w + " Weight for 1 turn"
        });
        out.push("+" + w + " Weight for 1 turn");
      }
    } else if (el === "Ventus: Pure") {
      addEffect(st, {
        name: "Mana Cocoon: Ventus",
        src: "Mana Cocoon",
        unique: 1,
        turns: 1,
        flags: { cocoonFlip: TAB_ID(A) },
        note: "The Attack Penalty against All Body Parts of " + tabName(A) + " is a Bonus for 1 turn"
      });
      out.push("the Attack Penalties against " + tabName(A) + " are Bonuses for 1 turn");
    } else if (el === "Nympha: Pure") out.push(IMBUE[el].land({}));
    return pre + out.filter(Boolean).join(" · ");
  });
}
// Corrupted: dmg is the Damage they inflicted (what the Cocoon turned into Mana)
function cocoonCorrupt(st, A, p, el, dmg) {
  const e = fxNamed(A, "Mana Cocoon: Corruption"),
    n = (e ? e.mods.CORR | 0 : 0) + 5;
  if (e) e.mods.CORR = n;
  else
    addEffect(A, {
      name: "Mana Cocoon: Corruption",
      src: tabName(st) + "'s Mana Cocoon",
      mods: { CORR: 5 },
      flags: { battleOnly: 1 },
      note: "Corruption temporarily Increased for the Battle"
    });
  const out = ["Corruption +5 for the Battle (+" + n + ")"],
    q = { type: "LEW", from: tabName(st), fromId: TAB_ID(st), dmgPot: dmg, zone: p.zone || "" };
  asTab(A, () => {
    if (el === "Incendium: Corrupted") {
      A.cur.pp = Math.min(C.ppMax || 1000, (A.cur.pp | 0) + dmg);
      out.push("+" + dmg + " PP");
    } else if (el === "Fulgur: Corrupted") {
      const c = C,
        Z = [
          ["B", "Breast: Milk Spray"],
          ["N", "Nipples: Extra Tingly"],
          ["A", "Ass: Twitching"],
          ["P", "Pussy: Twitching"],
          ["CT", "Clit: Forced To Cum"],
          ["CK", "Cock: Forced To Cum"]
        ].filter(([z]) =>
          z === "P" || z === "CT"
            ? A.id.genitals !== "Cock"
            : z === "CK"
              ? ["Cock", "Both"].includes(A.id.genitals)
              : true
        );
      (st.prompts = st.prompts || []).push({
        id: uid(),
        title: "Mana Cocoon: Fulgur",
        text: "Choose the Penalty " + tabName(A) + " receives (Damage " + dmg + ").",
        btns: Z.map(([z, l]) => ({ label: l, fn: "cocoonFulg", arg: { a: TAB_ID(A), z, v: dmg } }))
      });
      out.push(tabName(st) + " chooses the Penalty");
    } else if (el === "Glacialis: Corrupted" || el === "Terra: Corrupted")
      out.push(IMBUE[el].land(Object.assign(q, { zone: q.zone || (el === "Terra: Corrupted" ? "NE" : "") })));
    else if (el === "Ventus: Corrupted") {
      const k = fl(dmg / 10);
      out.push(k ? sensAs(A, "NE", 0, "Mana Cocoon: Ventus", k) : "no Non-Erotic Sensitivity Roll");
    } else if (el === "Nympha: Corrupted") out.push(IMBUE["Nympha: Pure"].land({}));
    else if (el === "Malignus") {
      const L = A.bc.filter(o => BYKEY[o.key] && BYKEY[o.key].b === "Curse" && (o.str | 0) > 0);
      out.push(
        L.length
          ? curseForced(A, BYKEY[L[rnd(L.length) - 1].key].n, { by: TAB_ID(st) })
          : curseLanded({ total: p.total | 0, fromId: TAB_ID(st), part: "Main Body" })
      );
    }
  });
  return "Mana Cocoon (" + el + "): " + out.filter(Boolean).join(" · ");
}
REG("Mana Cocoon", {
  order: 20,
  orders: { "always.damaged": 20.06 },
  prompts: {
    cocoonFulg(a) {
      const A = tabOf(a.a);
      if (!A) return;
      log(
        "Mana Cocoon",
        asTab(A, () => IMBUE["Fulgur: Corrupted"].land({ zone: a.z, dmgPot: a.v, from: "Mana Cocoon", fromId: "" }))
      );
    }
  },
  // damage drains Mana instead (×10, Holy ×5) until it runs out
  always: {
    // "Every Successful Roll within the Top Twenty Percent of Dice made by a Near Opponent" (Corrupted: one that inflicts Any Damage)
    struck(st, A, p, dealt) {
      const el = cocoonElOf(st);
      if (!el || !A || A === st || !p.top || isAlly(A, st) || rangeBetween(A, st) !== "Near") return;
      if (IMBUE[el] && !IMBUE[el].corrupt) return cocoonPure(st, A, p, el);
      const d = p._cocoonD || dealt | 0;
      if (d > 0) return cocoonCorrupt(st, A, p, el, d);
    },
    // "Unwanted Items that have been Placed on them will take Damage Once per Turn"
    turnStart(st, notes) {
      const el = cocoonElOf(st);
      if (!el || !IMBUE[el] || IMBUE[el].corrupt) return;
      const d = cocoonDmg(st);
      (st.peApplied || [])
        .filter(r => r.odMax && r.od > 0 && tabOf(r.by) && !isAlly(tabOf(r.by), st))
        .forEach(r =>
          notes.push("Mana Cocoon: " + tetherHit(st, { type: "ATT", dmg: d, imbue: [el], item: { id: "pe:" + r.id } }))
        );
    },
    damaged(st, r, p) {
      if (fxFlag(st, "cocoon") && r.d > 0) {
        if (p) p._cocoonD = r.d;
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
    ui: () => {
      const L = fxNamed(ST, "Mana Cocoon") ? [] : cocoonEls(ST);
      return L.length
        ? sel(
            "",
            [["", "Not Imbued"]].concat(L.map(n => [n, n + (imbueCharged() ? " (" + imbueCostOf(n) + " AP)" : "")])),
            "",
            'class="abil-in" data-in="el" style="width:auto"'
          )
        : "";
    },
    use: i => {
      const o = fxNamed(ST, "Mana Cocoon");
      if (o) {
        removeEffect(ST, o.id);
        return "Mana Cocoon off";
      }
      const el = i && cocoonEls(ST).includes(i.el) ? i.el : "",
        ap = el && imbueCharged() ? imbueCostOf(el) : 0;
      if (ap > (ST.cur.ap | 0)) {
        note("Imbuing Mana Cocoon costs " + ap + " AP.");
        return false;
      }
      ST.cur.ap -= ap;
      addEffect(ST, {
        name: "Mana Cocoon",
        src: "Mana Cocoon",
        flags: Object.assign({ cocoon: 1, noPhysStatus: 1 }, el ? { cocoonEl: el } : {}),
        note:
          (el ? "Imbued with " + el + ". " : "") +
          "Damage to them and their items drains Mana instead (Damage × " +
          (boosted(ST, "Mana Cocoon") ? 5 : 10) +
          ")"
      });
      return "Mana Cocoon on" + (el ? ", Imbued with " + el + (ap ? " (−" + ap + " AP)" : "") : "");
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
      const g = manaGain(A, n, undefined, "Mana Drip");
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
  // to the Main Body each turn after 30, every HP / Mana gain to the debt after 40 (loanHM: what they had at the last commit), no Mana use after 50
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
        if (n0 >= 40 + add) notes.push("Mana Loan: all HP and Mana gained goes to the debt");
        if (n0 >= 50 + add) notes.push("Mana Loan: anything that requires Mana is disabled");
      } else st.cur.loanTurns = 0;
    },
    sync(st) {
      const on = ((st.trk || {}).loan | 0) > 0 && (st.cur.loanTurns | 0) >= 40 + (boosted(st, "Mana Loan") ? 5 : 0);
      if (!on) {
        if (st.cur.loanHM) delete st.cur.loanHM;
        return;
      }
      const was = st.cur.loanHM,
        c = computeFor(st),
        L = [];
      const take = g => {
        const n = Math.min(Math.max(0, g), trkGet(st, "loan"));
        if (n) trkAdd(st, "loan", -n);
        return n;
      };
      if (was) {
        const m = take((st.cur.mm | 0) - was.mm);
        if (m) {
          st.cur.mm -= m;
          L.push(m + " Mana");
        }
        c.parts.forEach(p => {
          if (was.hp[p.n] == null || isInf(st, p.n)) return;
          const h = take(c.hpOf(p.n) - was.hp[p.n]);
          if (!h) return;
          st.hp[p.n] = c.hpOf(p.n) - h;
          L.push(h + " HP (" + p.n + ")");
        });
        if (L.length)
          st.log.unshift({
            title: "Mana Loan",
            body: L.join(", ") + " gained goes to the debt (owed " + trkGet(st, "loan") + ")",
            turn: st.cur.turn,
            t: Date.now()
          });
      }
      const hp = {};
      c.parts.forEach(p => (hp[p.n] = st.hp[p.n] ?? c.hpOf(p.n)));
      st.cur.loanHM = { mm: st.cur.mm | 0, hp };
    },
    actGate(st, key, spell) {
      if (spell && loanLocked(st)) return "Mana Loan: 50 turns in debt, anything that requires Mana is disabled";
    }
  }
});
// the Items of the chosen character that can be Marked while Ose is Active (roll.markItem)
const markItems = st => {
  const t = tabOf(st.roll.vs);
  return oseOn(st) && t && st.roll.spType !== "AOE" && st.roll.spType !== "Omni" ? itemAimList(t) : [];
};
const markPick = st => markItems(st).find(x => x.id === st.roll.markItem);
// the roll in hand is made at someone Marked, or at an Item that is (followed by its id, whoever holds it now)
const markAim = t =>
  !!fxFlag(t, "marked") ||
  (!!ST.roll.vsItem &&
    itemAimList(t).some(x => x.id === ST.roll.vsItem) &&
    TABS.some(q => fxList(q).some(e => e.flags && e.flags.markedItem === ST.roll.vsItem)));
REG("Marked", {
  order: 10,
  rollUI(st, o, rtype, ts) {
    if (!ts || ts.name !== "Marked") return;
    const L = markItems(st);
    return L.length
      ? `<div><label>Mark (Ose)</label>${sel(
          "roll.markItem",
          [["", "The character"]].concat(L.map(x => [x.id, "Item: " + x.label])),
          (markPick(st) || {}).id || ""
        )}</div>`
      : "";
  },
  spellFx: (tier, x) => {
    const it = x && x.apply && markPick(x.caster),
      n = it && it.label.replace(/ \(\d+\/\d+ OD\).*$/, "");
    return it
      ? {
          did: n,
          flags: { markedItem: it.id },
          note: n + " is Marked (Ose): Offensive Rolls Targeting it use d100 and ignore negative modifiers"
        }
      : { flags: { marked: 1 }, note: "Offensive Rolls against them use d100 and ignore negative modifiers" };
  }
});
const alterable = o => /^(Weapons|Shields|Something)$/.test((BYKEY[o.key] || {}).s || "") || (triaOn(ST) && !o.parts); // Tria Prima: any Item
REG("Material Alteration", {
  spellOk: () => {
    const { o } = pickItem();
    return !o ? "choose the item" : alterable(o) ? "" : itemName(o) + " isn't a Weapon, Shield or Something";
  },
  spell: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    if (!alterable(o)) return itemName(o) + " isn't a Weapon, Shield or Something";
    const mat = ST.roll.itemOpt && MATERIALS[ST.roll.itemOpt] ? ST.roll.itemOpt : "Metal";
    formChange(o, "Material Means", { material: mat });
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
// Moovement "Requires Opponent to Consume 200 MJ" (Maternal Symbol: 100): cur.mjDrunk counts what a Nurse fed them since their last
// Rest; what they drank otherwise is typed on the roll panel (roll.mjSay)
const mooNeed = () => (boosted(ST, "Moovement") ? 100 : 200);
const mooWhy = t => {
  const n = (t.cur.mjDrunk | 0) + (ST.roll.mjSay | 0);
  return n >= mooNeed() ? "" : "needs to have drunk " + mooNeed() + " MJ (" + n + " so far)";
};
// a Spell with a condition on each target (why(t)): refused when nobody it would reach meets it
const needWhy = why => {
  const T = rollTargets().filter(t => t !== ST);
  return T.length && T.every(t => why(t)) ? tabName(T[0]) + " " + why(T[0]) : "";
};
REG("Moovement", {
  order: 5,
  spellOk: () => needWhy(mooWhy),
  rollUI: () =>
    `<label class="inline small">MJ they drank besides Nurse's ${num("roll.mjSay", ST.roll.mjSay || 0, "s")}</label>`,
  always: {
    rest(st) {
      delete st.cur.mjDrunk;
    }
  },
  spellFx: (t, x) =>
    (x && x.apply && x.target !== ST && mooWhy(x.target) && { skip: mooWhy(x.target) }) || {
      dis: RED_DIS.slice(),
      flags: { puppet: 1, noMove: 1 },
      note: "Puppeted through the Milk they drank; no Physical Offensive Rolls, Evasion or moving. Struggle 50 at the start of each turn: in control for that turn"
    }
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
    // Divine Healer: "Revived Characters are given both Undead and Avatar"
    const give = ["Undead"].concat(regRule(ST, "divineHealer") ? ["Avatar"] : []);
    give.forEach(nm => {
      const uk = Object.keys(BYKEY).find(k => BYKEY[k].n === nm);
      if (uk && !t.chars.some(o => o.key === uk))
        t.chars.push({ id: uid(), key: uk, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
    });
    return tabName(t) + " rises as an " + give.join(" and ") + " ally (" + n + " parts at 1 HP)";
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
      {
        const g = wornRule(t, "noConsumables");
        if (g) {
          note(tabName(t) + " can't drink Milk through the " + g + " (a Funnel Gag lets them).");
          return false;
        }
      }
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
    flags: { noMove: 1, moveBpd: 120, dmgTakenX: 0.25, dmgTakenOnly: 1, leadX2: 1, ground: 1 },
    mods: { EVA: -25, ESC: 25, STR: 25, "BPD*": 2 },
    note: "Lead Weight Evasion penalty and Escape / Struggle / Violate bonuses ×2, BPD ×4, Direct Damage taken ¼; can't move except by Teleportation / Exchange (unless BPD 120+)"
  })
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
  spellOk: () => {
    const { o } = pickItem();
    return !o
      ? "choose the item"
      : (BYKEY[o.key] || {}).s === "Consumable" || /Sentient Sex Doll/.test(itemName(o))
        ? itemName(o) + " can't be resized"
        : "";
  },
  spell: () => {
    const { o } = pickItem();
    if (!o) return "choose the item";
    if ((BYKEY[o.key] || {}).s === "Consumable" || /Sentient Sex Doll/.test(itemName(o)))
      return itemName(o) + " can't be resized";
    const s = ST.roll.itemOpt || "Enlarged";
    formChange(o, "Size Matters", s !== "Normal" ? Object.assign({ size: s }, triaOn(ST) ? { sameW: 1 } : {}) : null); // Tria Prima: same Weight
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
  // "Removing Any Phantom Armor Pieces will permanently Destroy it. This also applies if the Phantom Armor Piece has its CD
  // reduced to Zero."
  always: {
    sync(st) {
      const gone = (st.clothes || []).filter(
        c => c.phantom && (c.eq === false || Object.keys(c.parts || {}).every(p => (c.parts[p].cd | 0) <= 0))
      );
      if (gone.length) st.clothes = st.clothes.filter(c => !gone.includes(c));
    }
  },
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
    const cd = [16, 24, 32, 40, 48][tierIx(tier)] * (slinger(ST) ? 2 : 1),
      P = paPicked(ST),
      n = P.length;
    for (const part of P) {
      t.clothes.push({
        id: uid(),
        name: "Phantom Armor (" + part + ")",
        phantom: 1,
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
            if (!x.flags.phantomOse) x.fails = (x.fails | 0) + 1; // Ose: no Bonus Resistance
            notes.push(x.name + ": Resistance " + tot + " < " + x.flags.phantomStr);
          }
        });
    }
  },
  special: {
    spell: 1,
    roll: "CUR",
    dice: 100, // "a Special 100 Sided Dice"
    def: ["RES"],
    replace: 1,
    info: () => (oseOn(ST) ? { oseFx: 1 } : {}),
    land: p => {
      const part = p.part === "Main Body" ? "Head" : p.part;
      addEffect(ST, {
        name: "Phantom Pain: " + part,
        src: p.from,
        unique: 1,
        flags: Object.assign({ phantom: part, phantomStr: p.total }, p.oseFx ? { phantomOse: 1 } : {}),
        note:
          part +
          " acts as if at 0 HP. Resistance Roll once per turn against " +
          p.total +
          " to undo (" +
          (p.oseFx ? "Ose: no bonus per failure" : "+5 per failure") +
          ")."
      });
      return part + " feels destroyed (Phantom Pain)";
    }
  }
});
REG("Polarity Charge", {
  order: 5,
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
  // only compatible with Two Mana Barrier Specialties: Barrier Guardian and Energy Efficient Barrier
  ownWarn(st) {
    const o = advChar(st, "Mana Barrier"),
      bad = o
        ? (advOf(o, BYKEY[o.key]).spec || []).filter(
            s => s && !["Barrier Guardian", "Energy Efficient Barrier"].includes(s)
          )
        : [];
    return bad.length
      ? [
          "Incompatible with the Mana Barrier Specialty " +
            bad.join(", ") +
            " (only Barrier Guardian and Energy Efficient Barrier)"
        ]
      : [];
  },
  reaction: {
    has: () => hasName(ST, "Portal Creation"),
    when: p => OFFR.includes(p.type) || p.type === "SPELL",
    label: "Portal (two Barrier Rolls)",
    run: p => {
      const b1 = rollTotal(ST, "BAR"),
        b2 = rollTotal(ST, "BAR"),
        r1 = b1.total,
        r2 = b2.total;
      if (auto("barrierMana")) payMana(manaAdj(b1.raw + b2.raw, false)); // two Barrier Rolls (Mana Barrier dice and modifiers; Mana = the dice rolled)
      // an Offensive Roll Equal or Greater than the two Portal Rolls combined still lands
      if ((p.total | 0) >= r1 + r2)
        return { txt: "Portals " + r1 + " + " + r2 + " = " + (r1 + r2) + ": too slow, the hit still lands" };
      const A = tabOf(p.fromId);
      let x = "";
      if (A) {
        pushIncoming(A, ST, { type: p.type, label: "Portal: " + p.label, total: p.total, dmg: p.dmg, part: p.part });
        if (
          hasName(ST, "Portal Slice") &&
          !isRanged(p) &&
          !anyRangeOn(A) &&
          p.type !== "SPELL" &&
          ST.cur.sliceTurn !== ST.cur.turn &&
          p.using
        ) {
          // an Additional Two Barrier Rolls (their Mana as usual); the Appendage takes Lasting Damage: Rests don't restore it
          ST.cur.sliceTurn = ST.cur.turn;
          const s1 = rollTotal(ST, "BAR"),
            s2 = rollTotal(ST, "BAR");
          if (auto("barrierMana")) payMana(manaAdj(s1.raw + s2.raw, false));
          A.hp[p.using] = 0;
          (A.cur.lasting = A.cur.lasting || {})[p.using] = 1;
          x =
            " · Portal Slice (" +
            s1.total +
            " + " +
            s2.total +
            "): " +
            p.from +
            "'s " +
            p.using +
            " at 0 HP (Lasting Damage: Rests don't restore it)";
        }
      }
      return { negate: 1, txt: "Portals " + r1 + " + " + r2 + ": redirected at " + p.from + x };
    }
  }
});
// Possession: "While Possessing an Opponent, they are free to use both the Traits of their victim and their own." The
// victim's Traits (the ones they turned on) join the Possessor's entries (engine.js) while the victim carries their Possessed effect
function possessedTraits(st) {
  const id = st.uid;
  if (!id || typeof TABS === "undefined") return [];
  const out = [];
  for (const v of TABS)
    if (v !== st && (v.temps || []).some(e => e.flags && e.flags.possessed === id))
      for (const o of v.traits || []) if (o.on !== false && BYKEY[o.key]) out.push([o, "Possessed: " + tabName(v)]);
  for (const [o, t] of rapeTraits(st)) out.push([o, "R.A.P.E: " + tabName(t)]); // an Equipped R.A.P.E's Traits (reg/body-m-r.js)
  return out;
}
REG("Possession", {
  special: {
    roll: "VIO",
    info: () => ({ noBar: 1 }), // past Mana Barrier (Barrier Burst's list)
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
  spellLand: p => sanitizeLand(p, "purify"),
  // boosted: its Mana cost uses this Spell tier
  boostTier: "Minor",
  spell: t => {
    if (sanitizeFoe(t)) return sanitizeSend(t, "Purify");
    const n0 = t.status.length + t.temps.length;
    t.status = t.status.filter(s => !SANIT_STATUS(s.name));
    t.temps = t.temps.filter(x => !SANIT_TEMP(x));
    const n1 = n0 - t.status.length - t.temps.length;
    return tabName(t) + ": " + n1 + " effects removed" + profNegate(t, true) + oilsOff(t);
  }
});
// one AOE Push sends the whole Group to the same new Position (PP_PUSH: this cast's destination)
let PP_PUSH = null;
REG("Push & Pull", {
  order: 5,
  // "either a Single Character or Multiple Characters within a Group": an AOE cast moves every one of them (spellMulti)
  spellMulti: 1,
  // Push can be used to Position a Character Near another Character (not with Pull): the one picked (roll.ppNear)
  rollUI(st, o, rtype, ts, R) {
    if (!ts || ts.name !== "Push & Pull") return;
    const t = R.vs && tabOf(R.vs);
    if (!t) return;
    // "Characters with a Different Elevation can be Pulled Near the Caster and forcibly given the Elevation Level of the Caster.
    // Alternatively, they can be Pushed to Grounded or Airborne." (the Doc of 2026-12-11)
    const pull = groupOf(t) !== groupOf(st) && elevOf(t) !== elevOf(st);
    const ev = `<div><label>Elevation</label>${sel(
      "roll.ppElev",
      [["", pull ? "Pulled Near: they take yours (" + elevOf(st) + ")" : "— unchanged —"]].concat(
        ["Grounded", "Airborne"].filter(l => l !== elevOf(t)).map(l => [l, "Pushed to " + l])
      ),
      R.ppElev || ""
    )}</div>`;
    if (groupOf(t) !== groupOf(st)) return ev;
    const L = TABS.filter(x => x !== st && x !== t && groupOf(x) !== groupOf(st));
    if (!L.length) return ev;
    return (
      ev +
      `<div><label>Push Near</label>${sel("roll.ppNear", [["", "— Far from you —"]].concat(L.map(x => [TAB_ID(x), tabName(x)])), R.ppNear || "")}</div>`
    );
  },
  spellOk: t =>
    holdsAny(t) || Object.values(t.bound || {}).some(Boolean) || Object.values(t.pen || {}).some(v => v > 0)
      ? "can't move a Bound / Penetrated character or one Binding / Penetrating"
      : "",
  spell: t => {
    if (holdsAny(t) || Object.values(t.bound || {}).some(Boolean) || Object.values(t.pen || {}).some(v => v > 0))
      return "can't move a Bound / Penetrated character or one holding someone";
    const an = clawAnchor(t, "Push & Pull");
    if (an) return an;
    const same = groupOf(t) === groupOf(ST),
      k = TAB_ID(ST) + ":" + ST.cur.turn + ":" + (ST.log || []).length;
    const B = same && ST.roll.ppNear && tabOf(ST.roll.ppNear),
      push = ["Grounded", "Airborne"].includes(ST.roll.ppElev) && elevOf(t) !== ST.roll.ppElev ? ST.roll.ppElev : "";
    if (B && B !== t && B !== ST && groupOf(B) && groupOf(B) !== groupOf(ST)) {
      placeIn(t, groupOf(B).id);
      const pe = push ? elevForce(t, push, "Push & Pull") : "";
      return tabName(t) + " pushed Near " + tabName(B) + (pe ? " · " + pe : "");
    }
    placeIn(
      t,
      same
        ? PP_PUSH && PP_PUSH.k === k && ENC.groups.some(g => g.id === PP_PUSH.g)
          ? PP_PUSH.g
          : "new"
        : (groupOf(ST) || {}).id
    );
    if (same) PP_PUSH = { k, g: (groupOf(t) || {}).id };
    // Pulled Near with a Different Elevation: they're given the Caster's; or, alternatively, Pushed to Grounded or Airborne; only
    // the move, nothing locks it
    let ev = "";
    if (push) ev = elevForce(t, push, "Push & Pull");
    else if (!same && elevOf(t) !== elevOf(ST)) ev = elevForce(t, elevOf(ST), "Push & Pull");
    return tabName(t) + (same ? " pushed Far" : " pulled Near" + (ev ? " · " + ev : ""));
  }
});
