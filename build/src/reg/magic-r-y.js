REG("Rapid Fire", {
  boostRules: { rapidTwice: 1 },
  rules: { rapidFire: 1 }
});
const RED_DIS = ["EVA"].concat(ROLLSETS.PHYS);
// "Requires Opponent to Have Bleed Inflicted On All Their Limbs"
const redWhy = t => {
  const L = computeFor(t)
    .parts.map(p => p.n)
    .filter(n => LIMB_RE.test(n) && !t.status.some(s => s.name === "Bleed" && s.part === n));
  if (!computeFor(t).parts.some(p => LIMB_RE.test(p.n))) return "has no Limbs to Bleed from";
  return L.length ? "needs Bleed on all their Limbs (not on: " + L.join(", ") + ")" : "";
};
REG("Red Strings", {
  order: 5,
  spellOk: () => needWhy(redWhy),
  spellFx: (t, x) =>
    (x && x.apply && x.target !== ST && redWhy(x.target) && { skip: redWhy(x.target) }) || {
      dis: RED_DIS.slice(),
      flags: { puppet: 1, noMove: 1 },
      note: "The caster decides their actions; no Physical Offensive Rolls, Evasion, limb Spells or moving. Struggle 50 at the start of each turn: in control for that turn"
    },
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
      t.hp["Main Body"] = Math.min(
        tC.maxOf("Main Body"),
        tC.hpOf("Main Body") + fl(lost * blessedF(t, "Loved Existence"))
      );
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
    t.hp["Main Body"] = Math.min(tC.maxOf("Main Body"), tC.hpOf("Main Body") + fl(g * blessedF(t, "Loved Existence")));
    t.cur.mm += g;
    dryQuench(t); // Dehydrate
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
      dryQuench(ST);
      trk(ST).mj = 0;
      ST.hp["Main Body"] = Math.min(
        C.maxOf("Main Body"),
        C.hpOf("Main Body") + fl(n * blessedF(ST, "Loved Existence"))
      );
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
// what Replicate doesn't affect: Consumables, Concoctions, the Magical Girl Transformation Item, Tool Conversion's Sentient Sex Doll,
// Soul Fragments
const noReplica = o => {
  const e = BYKEY[o.key] || {};
  return (
    e.s === "Consumable" || /Concoction|Soul Fragment|Sentient Sex Doll|Magical Girl/.test(e.n + " " + itemName(o))
  );
};
REG("Replicate", {
  spellOk: () => {
    const { o } = pickItem();
    return !o || o.name ? "choose an item (not clothing)" : noReplica(o) ? itemName(o) + " can't be Replicated" : "";
  },
  spell: () => {
    const { t, o } = pickItem();
    if (!o || o.name) return "choose an item (not clothing)";
    if (noReplica(o)) return itemName(o) + " can't be Replicated";
    const c = JSON.parse(JSON.stringify(o));
    c.id = uid();
    c.eq = false;
    c.label = "Replica of " + itemName(o);
    delete c.gemMM; // MM: the Gemstone Will Always Be Empty
    const same = triaOn(ST); // Tria Prima: a Perfect Replicate
    if (!same) addMod(c, { n: "Replica" });
    t.items.push(c);
    return c.label + (same ? " created (a perfect one)" : " created (stats halved)");
  }
});
REG("Reroute", {
  order: 20,
  orders: { missed: 20.02 },
  // with Portal Creation: a Spell or ranged attack that was evaded can be sent back
  missed(A, o, p, k, T) {
    if ((p.type === "SPELL" || isRanged(p)) && hasName(A, "Portal Creation") && !singDelay(A, "Reroute"))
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
// Resize Convenience under Magnificent Embiggen / Miniaturize: the Items in their Inventory gain the Enlarged / Shrunken
// Modification while it lasts (a Size Matters entry marked rc; the Item's own Size Matters waits in o.rcWas and comes back after)
const rcSize = st =>
  !hasName(st, "Resize Convenience")
    ? ""
    : reqFx(st, "fx:Embiggen@Magnificent")
      ? "Enlarged"
      : reqFx(st, "fx:Miniaturize@Magnificent")
        ? "Shrunken"
        : "";
REG("Resize Convenience", {
  order: 20,
  always: {
    sync(st) {
      const s = rcSize(st);
      (st.items || []).forEach(o => {
        const L = o.mods || [],
          rc = L.find(m => m && m.rc);
        if (rc && rc.size === s) return;
        if (rc) {
          o.mods = L.filter(m => m !== rc).concat(o.rcWas || []);
          delete o.rcWas;
        }
        if (!s) return;
        const M = o.mods || [];
        o.rcWas = M.filter(m => m && m.n === "Size Matters");
        o.mods = M.filter(m => !(m && m.n === "Size Matters")).concat([{ n: "Size Matters", size: s, rc: 1 }]);
        if (!o.rcWas.length) delete o.rcWas;
      });
    }
  },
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
// "will Cost the Caster the Same Amount of AP and Mana as the Shadow that initiated the Action. The Roll Strength of an Action for the
// Caster will be the same as their Shadow": the Shadow's last roll this Turn (cur.shLast) goes out again as the Caster's own. Not
// "as long as the Shadow does not share the Same Amount of Body Parts as its Caster" (Advanced Puppetry)
REG("Reverse Shadow Puppetry", {
  ability: {
    ok: () => {
      const sh = shadowOf(ST);
      if (!sh || rangeBetween(ST, sh) !== "Near") return "Your Shadow must be Near";
      if (fxNamed(sh, "Advanced Puppetry"))
        return "The Shadow was reshaped (Advanced Puppetry): it must share the Same Amount of Body Parts";
      const a = shadowLast(sh);
      return a && ST.cur.inBattle && (ST.cur.ap < a.ap || manaHave(ST) < a.mana)
        ? "Needs " + a.ap + " AP" + (a.mana ? " and " + a.mana + " Mana" : "") + " (what the Shadow spent)"
        : "";
    },
    use: () => {
      const sh = shadowOf(ST),
        a = sh && shadowLast(sh);
      Object.keys(ST.bound || {}).forEach(l => {
        ST.bound[l] = false;
      });
      if (!a) return "Mimics the Shadow: bound parts freed (it has made no roll this Turn to repeat)";
      delete sh.cur.shLast;
      if (ST.cur.inBattle) ST.cur.ap = Math.max(0, ST.cur.ap - a.ap);
      if (a.mana) manaSpend(ST, a.mana);
      const to = a.L.map(([id, P]) => [tabOf(id), P]).filter(x => x[0]);
      to.forEach(([t, P]) => {
        ["id", "fromId", "from", "done", "tried", "t"].forEach(k => delete P[k]);
        pushIncoming(t, ST, P);
      });
      return (
        "Mimics the Shadow: " +
        (to.length
          ? to[0][1].label + " " + a.total + " at " + to.map(x => tabName(x[0])).join(", ")
          : "its last roll") +
        " · bound parts freed · −" +
        a.ap +
        " AP" +
        (a.mana ? ", −" + a.mana + " Mana" : "")
      );
    }
  }
});
const shadowLast = sh => (sh.cur.shLast && sh.cur.shLast.turn === sh.cur.turn ? sh.cur.shLast : null);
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
// Heal: HP Restored (Rounded Down) by Tier, % of the target's Max Total HP; one Physical Status Effect removed. The HP goes to the
// Main Body first, the rest to the other damaged body parts in order (the rule lets them distribute it). Main Body at 0: no effect.
// Against an Undead opponent: an Attack Roll (Resistance / Struggle); landed, that much damage to the Main Body and that much PP
const HEAL_PCT = { Minor: 20, Moderate: 40, Major: 60, Monumental: 80, Magnificent: 100 };
REG("Heal", {
  spellMulti: 1,
  spellLand(p) {
    const c = computeFor(ST),
      d = p.healAmt | 0;
    ST.hp["Main Body"] = Math.max(0, c.hpOf("Main Body") - d);
    ST.cur.pp = Math.min(c.ppMax, (ST.cur.pp | 0) + d);
    return "Heal on the Undead " + tabName(ST) + ": " + d + " damage to the Main Body, +" + d + " PP";
  },
  spell: (t, tier) => {
    const tC = computeFor(t),
      amt = fl(((tC.totalHPmax | 0) * ((HEAL_PCT[tier] || 20) + (regRule(ST, "divineHealer") ? 20 : 0))) / 100); // Divine Healer: Extra +20%
    if (undeadFoe(t)) return sendAtUndead(t, "Heal", { healAmt: amt });
    if (tC.hpOf("Main Body") < 1) return tabName(t) + ": no effect (Main Body at 0 HP)";
    if (fxFlag(t, "noHeal")) return tabName(t) + ": can't be healed";
    let left = fl(amt * blessedF(t, "Loved Existence"));
    const got = [];
    ["Main Body"].concat(tC.parts.map(p => p.n).filter(n => n !== "Main Body")).forEach(n => {
      const gx = typeof gauzeX === "function" ? gauzeX(t, n) : 1,
        room = cyPart(t, n) ? 0 : Math.max(0, tC.maxOf(n) - tC.hpOf(n)), // "All Vitakinesis Traits" never Restore a Cybernetic part
        a = Math.min(room, left * gx);
      if (a > 0) {
        t.hp[n] = tC.hpOf(n) + a;
        left -= Math.ceil(a / gx);
        got.push(n + " +" + a + (gx > 1 ? " (Rolled Gauze ×2)" : ""));
      }
    });
    const s = t.status.find(z => (STATUS[z.name] || {}).t === "Physical");
    if (s) t.status = t.status.filter(z => z !== s);
    return (
      tabName(t) +
      " healed: " +
      (got.length ? got.join(", ") : "already at full HP") +
      (s ? " · " + s.name + " removed" : "")
    );
  }
});
REG("Revive", {
  // against an Undead opponent: an Attack Roll; landed, they are Defeated outright
  spellLand(p) {
    C = computeFor(ST);
    C.parts.forEach(x => {
      ST.hp[x.n] = 0;
    });
    return "Revive: the Undead " + tabName(ST) + " is Defeated";
  },
  // parts at 0 back to 1 HP (Divine Healer: Half of their Max HP, Rounded Down); a revived Heroine's PP goes down to 500
  spell: t => {
    if (undeadFoe(t)) return sendAtUndead(t, "Revive");
    const tC = computeFor(t),
      dh = regRule(ST, "divineHealer");
    let n = 0;
    tC.parts.forEach(p => {
      // Cybernetic parts too: Revive is the exception to "All Vitakinesis Traits" (user 2026-12-17)
      if (tC.hpOf(p.n) <= 0) {
        t.hp[p.n] = dh ? Math.max(1, fl(tC.maxOf(p.n) / 2)) : 1;
        n++;
      }
    });
    const pp = n && t.id.type === "Heroine" && (t.cur.pp | 0) > 500;
    if (pp) t.cur.pp = 500;
    const ps = t.status.filter(s => (STATUS[s.name] || {}).t === "Physical");
    t.status = t.status.filter(s => !ps.includes(s));
    return (
      tabName(t) +
      " revived (" +
      n +
      (regRule(ST, "divineHealer") ? " parts at Half of their Max HP (Divine Healer)" : " parts at 1 HP") +
      (pp ? ", PP 500" : "") +
      ")" +
      (ps.length ? " · " + [...new Set(ps.map(s => s.name))].join(", ") + " removed" : "")
    );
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
  spellOk: () =>
    ST.cur.rewound
      ? "already used this battle"
      : (REWIND[TAB_ID(ST)] || []).length < 2
        ? "no earlier turn to return to"
        : "",
  spell: () => {
    const L = REWIND[TAB_ID(ST)] || [];
    if (ST.cur.rewound) return "already used this battle";
    if (L.length < 2) return "no earlier turn to return to";
    const paid = { mm: ST.cur.mm | 0, ap: ST.cur.ap | 0 };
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
    // what the caster had after paying for Rewind, not before
    ST.cur.mm = Math.min(ST.cur.mm | 0, paid.mm);
    ST.cur.ap = Math.min(ST.cur.ap | 0, paid.ap);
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
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  boostRules: { runeAllParts: 1 },
  // "Allows Character to Imbue Trap with Corrupted Elementals" (their own stage rule: Sinful or Higher)
  imbueRollOk(st, o, ok, n, key) {
    if (ok) return ok;
    const ts = curTraitSpell();
    return ts && ts.name === "Rune Trap" && key === "ATT" && IMBUE[n] && IMBUE[n].corrupt && n !== "Malignus"
      ? "solo"
      : ok;
  },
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
    land: (p, d) =>
      "Sacratus: Evasion bonuses and Barriers ignored" +
      (unholy(ST) && !elemPicked(ST, "Elemental Immunity", "Sacratus") ? " · damage doubled" : "")
  },
  // imbued hits on a Fallen Magical Girl, Undead or Demonic deal double damage (×3 for a Sacratus user with Holy)
  always: {
    // Dazzled, its Elemental Status Effect, on anyone: a d5 picks the Offensive Roll they use and the Reactionary Roll they get
    block: st => dazzBlock(st),
    afterRoll: (st, c) => dazzAfter(st, c),
    chain: (st, L, p) => dazzChain(st, L, p),
    damaged(st, r, p) {
      // Elemental Immunity (Sacratus) cancels the Weakness (user ruling 2026-12-01)
      if ((p.imbue || []).includes("Sacratus") && unholy(st) && !elemPicked(st, "Elemental Immunity", "Sacratus")) {
        const A2 = tabOf(p.fromId);
        const again =
          A2 && boosted(A2, "Sacratus") && A2.traits.some(o => BYKEY[o.key] && BYKEY[o.key].n === "Sacratus");
        // Undead: Double Damage; Quadruple combined with Demonic or Fallen Magical Girl; Instant Defeat with both
        const und = hasName(st, "Undead") ? [hasName(st, "Demonic"), fallenMG(st)].filter(Boolean).length : -1;
        if (und === 2) {
          st.hp["Main Body"] = 0;
          r.txt += "Sacratus: Undead, Demonic and Fallen Magical Girl: Instantly Defeated · ";
          return r;
        }
        const x = und === 1 ? 4 : again ? 3 : 2,
          dem = hasName(st, "Demonic") ? 2 : 1; // Demonic's own Weakness already doubled it (its elemTaken)
        if (x / dem !== 1) r.d = fl((r.d * x) / dem);
        r.txt += "Sacratus ×" + x + (dem > 1 ? " (with Demonic's ×2)" : "") + " · ";
      }
      return r;
    }
  }
});
REG("Schrödinger", {
  ability: {
    ok: () =>
      // unobserved: Invisible, Casting Stop, Hidden with a Smoke Bomb, In a Void, Within a Black Box (and Stealth)
      !(
        fxFlag(ST, "stealth") ||
        fxFlag(ST, "invisible") ||
        fxNamed(ST, "Stop") ||
        fxFlag(ST, "smoke") ||
        fxFlag(ST, "hidden") ||
        fxFlag(ST, "blackBox")
      )
        ? "Only while unobserved (Invisible, Stop, a Smoke Bomb, a Void, a Black Box, Stealth)"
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
// "Being the Shadow of the Caster, they possess the Same Number of Body Parts as them. As such, they follow the same rules for
// Grappling and Penetration": a Shadow (cur.shadowAP) takes its Caster's body parts (engine.js compute)
function shadowCaster(st) {
  if (!st.cur || !st.cur.shadowAP || typeof TABS === "undefined") return null;
  return TABS.find(x => x !== st && !(x.cur && x.cur.shadowAP) && shadowOf(x) === st) || null;
}
function shadowParts(st) {
  const c = shadowCaster(st);
  return c ? computeFor(c).parts : null;
}
// what the Shadow's roll cost it (always.preRoll → afterRoll), for Reverse Shadow Puppetry
let SHADOW_PRE = null;
REG("Shadow Puppetry", {
  order: 5,
  // after every other damage, dice, stat and defence step
  orders: {
    "always.damaged": 29.99,
    "always.dice": 90,
    "always.caps": 90,
    "always.chain": 90,
    "always.afterRoll": 90,
    "always.preRoll": 0.5
  },
  // the Shadow's AP per turn: 1 / 2 / 3 / 4 / 5 by Spell Tier (cur.shadowAP, set again at the start of each of its turns)
  always: {
    turnStart(st) {
      if (st.cur.shadowAP) st.cur.ap = st.cur.shadowAP;
    },
    // "All Rolls made by the Shadow will always be done with a 100 Sided Dice"
    dice(st, D) {
      if (!st.cur || !st.cur.shadowAP) return;
      ROLLS.forEach(k => {
        if (D[k]) D[k] = 100;
      });
      D.why.shadow = "Shadow: d100";
    },
    // "… and Physical Damage will mimic that of the Caster"
    caps(st, C0) {
      const c = shadowCaster(st);
      if (!c) return;
      const cC = computeFor(c);
      C0.stats.BPD = cC.stats.BPD;
      C0.stats.EPD = cC.stats.EPD;
      C0.pdFactor = cC.pdFactor;
    },
    // "the Shadow is capable of making Physical Offensive Rolls": no Curses, and Spells only with Twilight
    actGate(st, key, spell, ts) {
      if (!st.cur || !st.cur.shadowAP) return;
      if ((spell || ts) && !st.cur.manaFrom)
        return "A Shadow can only make Physical Offensive Rolls (Twilight lets it Cast)";
      if (key === "CUR" && !spell && !ts) return "A Shadow can only make Physical Offensive Rolls";
    },
    // "All Rolls made against the Shadow must be made with Resistance"
    chain(st, L, p) {
      if (!st.cur || !st.cur.shadowAP || !L.length) return;
      const d = computeFor(st).dice;
      return (p.done || []).includes("RES") || d.disabled.has("RES") ? [] : [["RES"]];
    },
    preRoll(st) {
      const c = shadowCaster(st);
      SHADOW_PRE = c ? { ap: st.cur.ap, mm: st.cur.manaFrom ? manaHave(c) : 0 } : null;
    },
    // the Action Reverse Shadow Puppetry can make the Caster mimic
    afterRoll(st, res, sent) {
      const c = shadowCaster(st);
      if (!c || !SHADOW_PRE || !sent || !sent.length) return;
      st.cur.shLast = {
        turn: st.cur.turn,
        total: sent[0][1].total,
        ap: Math.max(0, SHADOW_PRE.ap - st.cur.ap),
        mana: st.cur.manaFrom ? Math.max(0, SHADOW_PRE.mm - manaHave(c)) : 0,
        L: sent.map(([t, P]) => [TAB_ID(t), JSON.parse(JSON.stringify(P))])
      };
      SHADOW_PRE = null;
    },
    // "they possess no HP and cannot be harmed by any means": damage to the Shadow comes to nothing
    damaged(st, r) {
      if (st.cur && st.cur.shadowAP && r && r.d > 0) {
        r.d = 0;
        r.txt = (r.txt || "") + "the Shadow can't be harmed · ";
      }
      return r;
    }
  },
  spell: (t, tier) => {
    const c = newState();
    c.cur.shadowAP = tierIx(tier || "Minor") + 1;
    c.cur.ap = c.cur.shadowAP;
    c.uid = uid();
    c.id.name = "Shadow of " + tabName(ST);
    c.side = sideOf(ST);
    c.id.type = ST.id.type;
    c.id.genitals = ST.id.genitals;
    // "Any Roll Modifiers from the Main Body Characteristics of the Caster are given to them"
    c.chars = JSON.parse(
      JSON.stringify(ST.chars.filter(o => BYKEY[o.key] && BYKEY[o.key].b === "Body" && BYKEY[o.key].s === "Main"))
    );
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
    return "Shadow created (Physical Offensive Rolls only, " + c.cur.shadowAP + " AP a turn)" + (free || "");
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
  order: 5,
  // a Silenced character can't cast the listed Spells (abilities and specials: metaBlock; items: useItem)
  always: {
    castBlock(st) {
      const ts = curTraitSpell();
      return ts ? silenceBlock(st, ts.name) : "";
    }
  },
  spellFx: () => ({
    flags: { silenced: 1 },
    immune: SILENCE_LIST.slice(),
    note: "Can't use, and isn't affected by, the sound abilities Silence lists"
  })
});
// Slow: Offensive and Evasion halved, the Number of Actions (AP) halved (Rounded Down); Haste neutralizes it, it overrides
// Accelerate and Decelerate
REG("Slow", {
  spellFx: () => ({
    mods: { "OFF/": 2, "EVA/": 2, "AP/": 2 },
    cancels: ["Accelerate", "Decelerate", "Haste"],
    note: "Offensive and Evasion halved; Actions (AP) halved"
  })
});
REG("Singularity", {
  order: 5,
  // a Chronokinesis / Spatiokinesis Spell used as a Reaction (Teleportation's dodge, Reverse, Portal Creation): its effects would come
  // Turns after the roll it answers, so it can't answer it
  always: {
    rxBlock(st, n) {
      return singDelay(st, n) ? "Singularity: delayed" : null;
    }
  },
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
// Singularity: while the Gravity Well's caster keeps it Active with Singularity on, Chronokinesis and Spatiokinesis Spells are
// delayed by where their caster is relative to the Gravity Well when cast (its Position: where it pulled its targets): the Turns,
// counted on the caster (0: not delayed)
const SING_DELAY = { Near: 6, Far: 4, Distant: 2 };
function singDelay(st, name) {
  const e = E.find(x => x.n === name && x.b === "Magic");
  if (!e || !["Chronokinesis", "Spatiokinesis"].includes(e.g)) return 0;
  const W = TABS.find(t => fxNamed(t, "Singularity") && (t.cur.sustain || []).some(s => s.name === "Gravity Well"));
  if (!W) return 0;
  const s = W.cur.sustain.find(x => x.name === "Gravity Well"),
    at = TABS.find(t => fxList(t).some(x => x.sus && x.sus.link === s.link)) || W,
    r = st === at ? "Near" : rangeBetween(st, at);
  return SING_DELAY[r] || 6;
}
// an Ability delayed by Singularity (abilities.js useAbility): its inputs are kept, singRun uses it then
function singHold(n, inputs, d) {
  (ST.cur.singQ = ST.cur.singQ || []).push({
    abil: n,
    inputs: Object.assign({}, inputs || {}),
    at: ST.cur.turn + d,
    name: n
  });
  return "Singularity: its effects are delayed " + d + " Turns (to Turn " + (ST.cur.turn + d) + ")";
}
// the delayed Neutral Spells (cur.singQ, actions.js) take effect at the start of the caster's Turn they were delayed to
function singRun(st, notes) {
  const Q = st.cur.singQ || [],
    due = Q.filter(q => st.cur.turn >= q.at);
  if (!due.length) return;
  st.cur.singQ = Q.filter(q => !due.includes(q));
  const prev = ST,
    prevC = C,
    R = st.roll,
    keep = { type: R.type, vs: R.vs, spType: R.spType };
  ST = st;
  C = compute(st);
  st.cur.singRun = 1;
  try {
    for (const q of due) {
      if (q.abil) {
        const row = abilEntries().find(([e]) => e.n === q.abil),
          A = row && row[1],
          r = A && A.use ? A.use(q.inputs || {}) : "apply the effect from its rule text";
        notes.push(q.name + " takes effect (Singularity): " + (r === false ? "nothing happens" : r));
        continue;
      }
      R.type = q.type;
      R.vs = q.vs;
      if (q.spType) R.spType = q.spType;
      const ts = curTraitSpell();
      notes.push(
        ts
          ? q.name +
              " takes effect (" +
              (q.incant ? "Incantation" : "Singularity") +
              ")" +
              (spellFx(ts) + castFx(ts, q.cost))
          : q.name + " (" + (q.incant ? "Incantation" : "Singularity") + "): the Spell is gone"
      );
    }
  } finally {
    delete st.cur.singRun;
    Object.assign(R, keep);
    ST = prev;
    C = prevC;
  }
}
REG("Skilled Support", {
  rules: { secondFxRoll: 1 }
});
REG("Slow Heal", {
  prompts: {
    slowHealPart(a) {
      const t = tabOf(a.t),
        e = t && fxNamed(t, "Slow Heal (Undead)");
      if (!e) return;
      e.tick.part = a.p;
      e.note = e.note.replace(/ to the [^(]+ and /, " to the " + a.p + " and ");
      log("Slow Heal", tabName(t) + ": it damages the " + a.p);
    }
  },
  // against an Undead opponent: an Attack Roll; landed, the healing becomes damage each turn to a chosen Body Part (the caster's
  // prompt; the Main Body until then), with that much PP gained
  spellLand(p) {
    const tier = p.healTier | 0,
      A = tabOf(p.fromId);
    if (A)
      A.prompts.push({
        id: uid(),
        title: "Slow Heal: " + tabName(ST),
        text: "Which of their Body Parts does it damage every turn?",
        btns: computeFor(ST).parts.map(x => ({ label: x.n, fn: "slowHealPart", arg: { t: TAB_ID(ST), p: x.n } }))
      });
    addEffect(ST, {
      name: "Slow Heal (Undead)",
      src: p.from,
      unique: 1,
      tick: { harm: HEALPCT[tier] },
      flags: { battleOnly: 1 },
      note:
        "−" +
        HEALPCT[tier] +
        "% of Max Total HP to the Main Body and that much PP at the start of every turn until the battle ends"
    });
    return "Slow Heal turned on the Undead: −" + HEALPCT[tier] + "% Max Total HP and PP every turn";
  },
  spellFx: (t, x) =>
    x && x.apply && undeadFoe(x.target)
      ? { skip: sendAtUndead(x.target, "Slow Heal", { healTier: tierIx(t) }) }
      : {
          tick: { heal: HEALPCT[tierIx(t)] + (regRule(ST, "divineHealer") ? 5 : 0), physEvery: 2 }, // Divine Healer: Extra +5%
          unique: 1,
          sustained: false,
          flags: { battleOnly: 1 },
          note:
            "Restores " +
            (HEALPCT[tierIx(t)] + (regRule(ST, "divineHealer") ? 5 : 0)) +
            "% of Max Total HP at the start of every turn until the battle ends; one Physical Status Effect removed every second turn"
        }
});
// Defense Shatter (Magic · Acoustikinesis): Sonic Boom (p.shatter) makes a Mana Barrier fail and reduces the CD / OD (the
// rule's "ID", user ruling 2026-11-15) of Any Shields or Armor Pieces it Targets to Zero regardless of SP
const isShield = o => !!o && !!BYKEY[o.key] && /^Shields/.test(BYKEY[o.key].s || "");
function shatterArmor(c, parts) {
  const P = parts.filter(pp => c.parts[pp]);
  P.forEach(pp => (c.parts[pp].cd = 0));
  return "Defense Shatter: " + c.name + " (" + P.join(", ") + ") to 0 CD";
}
// Dense (Polemokinesis Spell Mode): "Any Items Equipped will receive the Same Damage as the Targeted Character" (Armor Pieces
// aren't Equipped Items, user ruling 2026-11-15); Defense Shatter takes a Shield straight to 0 OD
function denseItems(p, d) {
  const L = (ST.items || []).filter(
    o => o.eq && !o.dropped && !o.stored && !o.broken && BYKEY[o.key] && itemProps(BYKEY[o.key], o).od != null
  );
  const out = L.map(o => {
    if (p.shatter && isShield(o)) {
      o.od = 0;
      o.broken = 1;
      if (o.eq) {
        o.eq = false;
        itemEvent(ST, o, "unequip");
      }
      return "Defense Shatter: " + itemName(o) + " to 0 OD (Destroyed)";
    }
    return d > 0 ? itemAccept(Object.assign({}, p, { dmg: d, item: { id: o.id, name: itemName(o) } })) : "";
  }).filter(Boolean);
  return out.length ? " · Dense: " + out.join(" · ") : "";
}
// a Dense Spell aimed at Clothing hits every outermost layer, Armor included (user ruling 2026-11-15), whatever the aimed section
// wears: each exposed part of each piece takes the damage, an Armor section after its Damage Negation die (user ruling 2026-11-17;
// the body under it takes nothing). With Defense Shatter the Armor Pieces go to 0 CD
function denseCloth(p) {
  const tops = [...new Set(CLOTH_PARTS.map(pp => outerPieceAt(ST, pp, 1)).filter(Boolean))];
  if (!tops.length) return "No clothing left to hit";
  HIT_FROM = p;
  try {
    return (
      "Dense: " +
      tops
        .map(c =>
          p.shatter && c.layer === "Armor"
            ? shatterArmor(c, accessibleParts(ST, c, 1))
            : c.layer === "Armor"
              ? accessibleParts(ST, c, 1)
                  .map(cp => {
                    const h = armorHit(p, cp, p.dmg | 0);
                    return h ? h.txt : "";
                  })
                  .filter(Boolean)
                  .join(" · ")
              : hitClothParts(c, accessibleParts(ST, c, 1), p.dmg | 0).join(" · ")
        )
        .join(" · ")
    );
  } finally {
    HIT_FROM = null;
  }
}
REG("Defense Shatter", {
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  always: {
    barrierResult(st, br, p) {
      if (p && p.shatter && br.win)
        return { win: false, txt: "Defense Shatter: the Sonic Boom breaks through the Mana Barrier" + (br.txt || "") };
    }
  }
});
REG("Sonic Boom", {
  // a Polemokinesis Combat Spell cast as Sonic Boom: d200 Attack, no dice modifiers, no Elemental Magic; Smoke and unseen targets don't change it
  spellForm: {
    dice: 200,
    noMods: 1,
    noImbue: 1,
    seesAll: 1, // unaffected by Smoke Bomb, True Invisibility, Stealth and Invisibility (fxDiceVs)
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
// ---- a Soul Characteristic torn out (o.rent: by whom). Most are Completely Disabled (off). "Certain Koinos Kosmos when Disabled will still
// retain some aspect of it" (the Soul Rend table): those stay on with o.rentK, and what they lose is switched off where it is read
const REND_KEEP = {
  "Polemokinesis": "Bonuses from Multiple Penalties Disabled, Combat Spells cost Quadruple Mana",
  "Dedicated Warrior": "what was bought with MM and MR remains, no upgraded Physical Traits",
  "Vitality Powered": "Dice Size Reduced to 10",
  "Clothing Powered": "Dice Size Reduced to 10",
  "Transformative Mech Suit": "Full Mech Mode Disabled",
  "Hard Worker": "Roll Bonus Disabled",
  "Armed & Dangerous": "the MM and SP Sacrifices remain, the Status Effects and Item Modifications are Disabled"
};
const REND_OFF = {
  "Apothecary": "Concoctions made before remain, no new ones",
  "Shinobi No Jutsu": "the Specialized Equipment remains but can't be used, Penalties Disabled",
  "Talisman User": "the Talismans remain but can't be used, Spells can be Cast normally again",
  "Popularity Contest": "SP dropped to 0",
  "Righteous": "Branded Blessing Traits Disabled",
  "Tainted": "Branded Curse Traits Disabled",
  "Minion Recruitment": "no more Minions can be created",
  "Faithful Companion": "All Rolls and Stats of the Companion Halved",
  "Special Phenomenon Event Literalism Law (S.P.E.L.L) Creation": "Custom Spells can't be used or created",
  "The Art of War": "Custom Physical Traits can't be used or created"
};
const rentKept = (st, n) =>
  (st.chars || []).some(o => o.rentK && o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === n);
const rentOf = (st, key) => (st.chars || []).find(o => o.rent && o.key === key);
function rendTake(t, o, by) {
  const n = BYKEY[o.key].n;
  o.rent = by;
  if (REND_KEEP[n]) o.rentK = 1;
  else o.on = false;
  if (n === "Popularity Contest") t.cur.sp = 0;
  if (n === "Transformative Mech Suit") o.tier = 0;
  if (n === "Righteous" || n === "Tainted")
    (t.bc || []).forEach(x => {
      if (!x.branded || x.dis || BYKEY[x.key].b !== (n === "Tainted" ? "Curse" : "Blessing")) return;
      x.dis = true;
      x.rentOff = o.id;
    });
  return REND_KEEP[n] || REND_OFF[n] || "Completely Disabled";
}
function rendBack(t, o) {
  delete o.rent;
  delete o.rentK;
  o.on = true;
  if (t.chars.some(x => x !== o && x.absorbed && x.key === o.key))
    // one Absorbed meanwhile: their own takes its place
    t.chars = t.chars.filter(x => x === o || !x.absorbed || x.key !== o.key);
  (t.bc || []).forEach(x => {
    if (x.rentOff !== o.id) return;
    x.dis = false;
    delete x.rentOff;
  });
  // a Companion's halving ends (whoever Absorbed the Characteristic keeps it)
  TABS.forEach(x => (x.temps = (x.temps || []).filter(e => !(e.flags && e.flags.rentOf === TAB_ID(t) + "|" + o.key))));
  return BYKEY[o.key].n + " Recovered";
}
// the original host of a Soul Fragment, with the Characteristic it was torn from
const fragHost = f => {
  const t = f && f.soulOf && f.soulChar && tabOf(f.soulOf),
    o = t && rentOf(t, f.soulChar);
  return o ? [t, o] : null;
};
const isFrag = o => !!o && !!o.soulOf && !o.dropped && /Soul Fragment/.test(itemName(o));
REG("Soul Rend", {
  order: 30,
  always: {
    // "Destroying the Soul Fragment" gives the Characteristic back
    sync(st) {
      (st.items || []).forEach(f => {
        if (!f.soulOf || !f.soulChar || !/Soul Fragment/.test(itemName(f))) return;
        if (f.od == null) f.od = f.odMax = 1; // OD: 1/1
        if (f.od > 0 && !f.broken) return;
        const h = fragHost(f);
        if (!h) return;
        const x = rendBack(h[0], h[1]);
        (h[0].log = h[0].log || []).unshift({
          title: "Soul Fragment destroyed",
          body: x,
          turn: h[0].cur.turn,
          t: Date.now()
        });
      });
    },
    // "Taking a Short Successful Rest or Long Rest"
    rest(st) {
      const L = (st.chars || []).filter(o => o.rent);
      if (L.length) return "Soul Rend: " + L.map(o => rendBack(st, o)).join(", ");
    },
    // Quadruple Mana for Polemokinesis's Combat Spells
    manaCost(st, v, c, spell) {
      return spell && /^SPELL:/.test(st.roll.type || "") && rentKept(st, "Polemokinesis") ? v * 4 : v;
    }
  },
  // the Soul Fragments someone carries: Absorb (1 AP), or destroy
  ability: {
    name: "Soul Fragment",
    cost: {},
    noCast: 1, // Absorbing or destroying one casts nothing: no Anima needed ("Taking it back and Absorbing it")
    open: () => (ST.items || []).some(isFrag),
    shown: () => (ST.items || []).some(isFrag),
    ui: () =>
      sel(
        "",
        ST.items.filter(isFrag).map(f => [f.id, itemName(f)]),
        "",
        'class="abil-in" data-in="i" style="width:auto"'
      ) +
      sel(
        "",
        [
          ["take", "Absorb (1 AP)"],
          ["break", "Destroy"]
        ],
        "take",
        'class="abil-in" data-in="k" style="width:auto" title="Do"'
      ),
    use: i => {
      const L = ST.items.filter(isFrag),
        f = L.find(x => x.id === i.i) || L[0];
      if (!f) return false;
      const h = fragHost(f),
        n = f.soulChar && BYKEY[f.soulChar] ? BYKEY[f.soulChar].n : "";
      if (i.k === "break") {
        ST.items = ST.items.filter(x => x !== f);
        return itemName(f) + " destroyed" + (h ? ": " + tabName(h[0]) + "'s " + rendBack(h[0], h[1]) : "");
      }
      if (!f.soulStolen && !h) {
        note("Only a Soul Fragment formed from a Stolen Soul Characteristic can be Absorbed.");
        return false;
      }
      if (!h && f.soulOf !== TAB_ID(ST)) {
        note("Its Soul Characteristic was already Recovered.");
        return false;
      }
      if (h && h[0] !== ST && ST.chars.some(o => o.key === f.soulChar && !o.rent)) {
        note("They already have " + n + ".");
        return false;
      }
      if (ST.cur.inBattle && auto("abilityCost")) {
        if ((ST.cur.ap | 0) < 1) {
          note("Absorbing a Soul Fragment costs 1 AP.");
          return false;
        }
        ST.cur.ap--;
      }
      ST.items = ST.items.filter(x => x !== f);
      if (h && h[0] === ST) return "Taken back and Absorbed: " + rendBack(ST, h[1]);
      // a Characteristic of their own from here on, with the picks it was torn out with: kept through battles and Rests, even once its
      // original host Recovers theirs (user ruling 2026-12-23)
      const own = Object.assign(JSON.parse(JSON.stringify(h[1])), { id: uid(), on: true, absorbed: tabName(h[0]) });
      delete own.rent;
      delete own.rentK;
      ST.chars.push(own);
      return n + " Absorbed from " + tabName(h[0]);
    }
  },
  special: {
    spell: 1,
    def: ["RES"],
    replace: 1,
    // landed (ST = the target): the caster picks one of their Soul Characteristics (a prompt on the caster's sheet)
    land: p => {
      const A = tabOf(p.fromId);
      const L = ST.chars.filter(o => o.on !== false && !o.rent && BYKEY[o.key] && BYKEY[o.key].b === "Soul");
      if (!A) return "Soul Rend: no Soul Characteristic to take";
      (A.prompts = A.prompts || []).push({
        id: uid(),
        title: "Soul Rend",
        text: "Your Soul Rend landed on " + tabName(ST) + ". Which Soul Characteristic do you take?",
        // "Soul Fragments can be created from Characters without needing to Remove a Soul Characteristic"
        btns: L.map(o => ({ label: BYKEY[o.key].n, fn: "soulRend", arg: { t: TAB_ID(ST), id: o.id } })).concat([
          { label: "Only a Soul Fragment", fn: "soulRend", arg: { t: TAB_ID(ST), id: "" } }
        ])
      });
      return "Soul Rend: " + tabName(A) + " chooses a Soul Characteristic to take";
    }
  },
  // the chosen Soul Characteristic is Disabled (off, rent) and the caster gains a Soul Fragment of it
  prompts: {
    soulRend(a) {
      const t = tabOf(a.t),
        o = t && a.id && t.chars.find(x => x.id === a.id);
      if (t && !a.id) {
        giveItem(ST, "Something of Note", "Soul Fragment (" + tabName(t) + ")", { soulOf: a.t, od: 1, odMax: 1 });
        log("Soul Rend", "Soul Fragment of " + tabName(t) + " gained (nothing Removed)");
        return;
      }
      if (!o || o.rent) return;
      const n = BYKEY[o.key].n,
        left = rendTake(t, o, TAB_ID(ST));
      // "All Rolls and Stats of Companion are Halved": the Companion has its own Character Sheet, so the caster says which one it is
      if (n === "Faithful Companion")
        (ST.prompts = ST.prompts || []).push({
          id: uid(),
          title: "Faithful Companion",
          text: "Which sheet is " + tabName(t) + "'s Companion? All its Rolls and Stats are Halved.",
          btns: TABS.filter(x => x !== t && x !== ST && isAlly(x, t))
            .map(x => ({ label: tabName(x), fn: "rendComp", arg: TAB_ID(x) + "~" + TAB_ID(t) + "|" + o.key }))
            .concat([{ label: "None here", fn: "none" }])
        });
      // Refined Gold with Holy: "Soul Fragments created from them will retain the Improved Version of their Soul Characteristics"
      const imp = refinedOn(t) && boosted(t, "Refined Gold");
      giveItem(ST, "Something of Note", "Soul Fragment (" + tabName(t) + ": " + n + (imp ? ", Improved" : "") + ")", {
        soulOf: a.t,
        soulChar: o.key,
        soulStolen: 1,
        od: 1,
        odMax: 1,
        ...(imp ? { soulImp: 1 } : {})
      });
      log(
        "Soul Rend",
        n + " torn from " + tabName(t) + " (" + left + ") · Soul Fragment gained" + (imp ? " (Improved Version)" : "")
      );
    },
    rendComp(a) {
      const [id, of] = String(a).split("~"),
        x = tabOf(id);
      if (!x) return;
      addEffect(x, {
        name: "Companion's Soul torn",
        src: "Soul Rend",
        unique: 1,
        flags: { rentOf: of },
        mods: { "OFF/": 2, "REACT/": 2, "HP/": 2, "MM/": 2, "MR/": 2, "BPD/": 2, "SP/": 2, "AP/": 2 },
        note: "All Rolls and Stats Halved until Faithful Companion is Recovered"
      });
      log("Faithful Companion", tabName(x) + ": All Rolls and Stats Halved");
    }
  }
});
REG("Space Lock", {
  special: {
    spell: 1,
    roll: "GRA",
    replace: 1,
    info: () => ({ slTier: tsTier(curTraitSpell()), noBar: 1 }), // past Mana Barrier (Barrier Burst's list)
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
// Spell Magnet / Spellbound (Doc of 2026-11-21): the tier of the Spell being set up (a Combat Spell or a Magic Trait Spell)
function spellTierNow() {
  const t = ST.roll.type || "";
  if (t.startsWith("SPELL:")) return t.slice(6);
  const ts = curTraitSpell();
  return ts ? tsTier(ts) : "";
}
// who a Spell is pulled to: a Spell Magnet of the Spell's Tier, else a Spellbound character, either one Near the caster or Near one
// of the targets ("Spells Cast Near Them or Targeting Near Characters"; even the caster's own). An AOE or Omni Spell then
// "exclusively Targets" them: {L: [them], n: how many targets it stood in for} (SD, Stats and Roll Modifiers × n). Several
// Spellbound characters: the caster decides (roll.sbTo), else the one targeted, else the first. Spell Magnet comes before Spellbound,
// and an active S.U.C.C Near a target (or Near who it would go to) before both: that Spell is drawn into the device (magicImmune)
const spellboundNear = L =>
  TABS.filter(
    x =>
      regRule(x, "spellbound") &&
      (x === ST || rangeBetween(ST, x) === "Near" || L.some(y => y === x || rangeBetween(y, x) === "Near"))
  );
// a character's Spell Magnet of a Tier (they can hold one of each)
const magnetOf = (t, tier) => fxList(t).find(e => e.name === "Spell Magnet" && (e.flags || {}).magnet === tier);
function spellAttract(L, tier) {
  if (!REG_N || !tier || !L.length || L.some(x => x !== ST && succNear(x))) return { L, n: 1 };
  const near = a => a === ST || rangeBetween(ST, a) === "Near" || L.some(x => x === a || rangeBetween(x, a) === "Near");
  let a = TABS.find(x => magnetOf(x, tier) && near(x));
  if (!a) {
    const S = spellboundNear(L);
    a = S.find(x => TAB_ID(x) === ST.roll.sbTo) || S.find(x => L.includes(x)) || S[0];
  }
  if (!a || (L.length === 1 && L[0] === a)) return { L, n: 1 };
  return { L: [a], n: L.length };
}
// a Spell of its Tier landing on a Spell Magnet's bearer dispels it (two Spells with Prodigious Spellslinger's upgrade)
function spellMagnetHit(t, tier) {
  const e = magnetOf(t, tier);
  if (!e) return;
  e.flags.hits = (e.flags.hits | 0) + 1;
  if (e.flags.hits >= (e.flags.need || 1)) removeEffect(t, e.id);
}
REG("Spell Magnet", {
  // Immediate, Single-Target, any Tier: Spells of that Tier Cast Near them or at Near characters go to them; one Spell Magnet per
  // Tier at a time (a new one replaces it); dispelled once a Spell of its Tier lands on them (Prodigious Spellslinger: two)
  spellFx: (t, x) => {
    if (x.apply)
      TABS.forEach(s => {
        const o = magnetOf(s, t);
        if (o) removeEffect(s, o.id);
      });
    return {
      sustained: false,
      flags: { magnet: t, need: x.caster && boosted(x.caster, "Spell Magnet") ? 2 : 1 },
      note: t + " Spells Cast Near them or at Near characters are pulled to them (AOE / Omni: only them, × the targets)"
    };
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
    // Enthrallment: every Enthrallment Trait; Negative Effects from Apothecary, Effects From Semen and Ointments are checked where they
    // apply (apoApply, bcSemen / cumHook, pePlaceOn: stillOn)
    immune: Object.keys(STATUS)
      .filter(n => /Elemental|Special/.test(STATUS[n].t || ""))
      .concat(
        ["Toxicology"],
        E.filter(e => e.g === "Enthrallment" && e.b !== "Item").map(e => e.n)
      ),
    note: "Elemental / Special Status Effects, Toxicology, Apothecary's Negative Effects, Effects From Semen, Enthrallment, Ointments and new roll penalties (not those from Curses or Characteristics) can't affect them"
  })
});
// Magic, Stop: "The following cannot be Activated while Stop is Active": Iron Bell, All Enthrallment Traits, Obedience Collar,
// Task, Command. While anyone has Stop up, nobody rolls or casts those (Obedience Collar, an item, isn't read here)
const STOP_NO = ["Iron Bell", "Obedience Collar", "Task", "Command"];
// Characters can be Immune to Stop: Apparition, Holy, Demonic, Haste (Active), a Wristwatch (their immune lists), Any Chronokinesis Trait
const stopImmune = t =>
  immuneTo(t, "Stop") || E.filter(e => e.b === "Magic" && e.g === "Chronokinesis").find(e => hasName(t, e.n)) || "";
// the character whose Stop has t frozen in time (null: not Stopped, or Immune)
function stopBy(t) {
  if (!t || !TABS.some(x => x !== t && fxNamed(x, "Stop")) || stopImmune(t)) return null;
  return TABS.find(x => x !== t && fxNamed(x, "Stop")) || null;
}
REG("Stop", {
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  always: {
    block(st) {
      // a Stopped Character is frozen in time: no Actions until Stop is released (the Immune follow the Normal Turn Rules)
      const by = stopBy(st);
      if (by) return ["Stop", "Time is stopped for " + tabName(st) + " (" + tabName(by) + "'s Stop)"];
      if (!TABS.some(t => fxNamed(t, "Stop"))) return;
      const ts = curTraitSpell(),
        n = ts ? ts.name : st.roll.type.startsWith("SR:") ? st.roll.type.slice(3) : "",
        e = n && ((ts && ts.e) || E.find(x => x.n === n));
      if (n && (STOP_NO.includes(n) || (e && e.g === "Enthrallment")))
        return ["Stop", n + " can't be activated while Stop is Active"];
    }
  },
  ability: {
    ok: () => (fxNamed(ST, "Stop") ? "Already active" : ""),
    // the Caster can spend Multiple Turns in a Single Post (a Max of Three), one Activation (1000 Mana) each: the Turns are
    // the caster's own End Turns while the Stopped wait
    ui: () =>
      sel(
        "",
        [
          ["1", "1 Turn"],
          ["2", "2 Turns"],
          ["3", "3 Turns"]
        ],
        "1",
        'class="abil-in" data-in="n" style="width:auto"'
      ),
    use: i => {
      const n = clamp(+(i && i.n) || 1, 1, 3),
        c = 1000 * n;
      if (auto("spellMana")) {
        if (!canPay(c)) {
          note("Stop needs 1000 Mana per activation (" + c + " for " + n + " Turns).");
          return false;
        }
        payMana(c);
      }
      // All Actions Targeting them prior to Activation will Automatically Fail
      const gone = (ST.incoming || []).splice(0);
      gone.forEach(p => tellAttacker(p, "Failed: " + tabName(ST) + " cast Stop"));
      addEffect(ST, {
        name: "Stop",
        src: "Stop",
        unique: 1,
        turns: n,
        flags: { stop: 1 },
        note:
          "Time is stopped (" +
          n +
          " Turn" +
          (n > 1 ? "s" : "") +
          "): the Stopped can't act, and what is done to them waits until Stop is released (no Evasion or Shield against it then); immune: Apparition, Holy, Demonic, a Chronokinesis Trait, active Haste, a Wristwatch"
      });
      return (
        "Time stopped for " +
        n +
        " Turn" +
        (n > 1 ? "s" : "") +
        " (−" +
        c +
        " Mana)" +
        (gone.length ? " · " + gone.length + " roll" + (gone.length > 1 ? "s" : "") + " against them fail" : "")
      );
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
    // "Using Suckle on a Target in possession of Any Elemental will allow the Character to use Milk Imbued with their Elementals"
    const el = n ? Object.keys(IMBUE).filter(x => hasName(t, x)) : [];
    if (el.length) (trk(ST).mjEl = trk(ST).mjEl || {})[TAB_ID(t)] = el;
    const mc = milkContact(ST, t, true);
    return (
      tabName(t) +
      "'s Nipple Sensitivity Roll cost " +
      lost +
      " Mana: +" +
      n +
      " MJ" +
      (el.length ? " (Imbued with " + el.join(", ") + ")" : "") +
      mc
    );
  }
});
// Teleportation's Items (roll.tpItem: "pile|Position|id" on the ground, or "Character|id" carried): "instantaneously move Any Character or
// Item … If they can Target it, they can move it"
function tpItems(st) {
  const L = st.items
    .filter(o => !o.stored && !isInteg(o) && !o.dropped)
    .map(o => [TAB_ID(st) + "|" + o.id, itemName(o) + " (yours)"]);
  const T = st.roll.vs && tabOf(st.roll.vs);
  if (T && T !== st)
    T.items
      .filter(o => itemActive(o) && !o.stored && !isInteg(o))
      .forEach(o => L.push([TAB_ID(T) + "|" + o.id, itemName(o) + " (" + tabName(T) + "'s)"]));
  for (const g in ENC.piles || {})
    ENC.piles[g]
      .filter(x => !pileHiddenFrom(x, st))
      .forEach(x =>
        L.push([
          "pile|" + g + "|" + x.o.id,
          itemName(x.o) + (x.sky ? " (falling, " : " (Dropped, ") + groupLabel({ id: g }) + ")"
        ])
      );
  return L;
}
function tpItemMove(st, v, sky) {
  const a = v.split("|"),
    g = ENC.groups.find(y => y.id === st.roll.tpPos) || groupOf(st); // "they can freely choose what Position to place them"
  let x;
  if (!g) return "no Position to send it to";
  if (a[0] === "pile") {
    const P = (ENC.piles || {})[a[1]] || [];
    x = P.find(y => y.o.id === a[2]);
    if (!x) return "that Item is gone";
    P.splice(P.indexOf(x), 1);
  } else {
    const T = tabOf(a[0]),
      o = T && T.items.find(y => y.id === a[1]);
    if (!o) return "that Item is gone";
    if (o.eq) itemEvent(T, o, "unequip");
    const at = pileDrop(T, o, "Teleported");
    if (!at) return itemName(o) + " can't be moved";
    const P = pileOf(at.id);
    x = P.splice(
      P.findIndex(y => y.o === o),
      1
    )[0];
  }
  delete x.elev;
  delete x.hidden;
  delete x.sky;
  if (sky) x.sky = { by: TAB_ID(st) };
  pileOf(g.id).push(x);
  return itemName(x.o) + (sky ? " teleported into the sky above " : " teleported to ") + groupLabel(g);
}
// "They will receive 20 Physical Direct Damage upon plummeting into the ground at the end of the Following Character's Turn unless
// caught … All Apparel, with the exception of Armor, will be left unharmed by the fall"
function tpFall(st, notes) {
  for (const g in ENC.piles || {})
    ENC.piles[g]
      .filter(x => x.sky && (x.sky.by !== TAB_ID(st) || TABS.length < 2))
      .forEach(x => {
        delete x.sky;
        const o = x.o,
          e = BYKEY[o.key] || {},
          mx = itemProps(e, o).od;
        if (e.g === "Apparel" && !/Armor/.test((e.s || "") + (e.n || "")))
          return notes.push(itemName(o) + " lands unharmed (Apparel)");
        if (!mx) return notes.push(itemName(o) + " lands");
        o.od = Math.max(0, (o.od ?? mx) - 20);
        if (o.od <= 0) o.broken = 1;
        notes.push(
          itemName(o) + " plummets into the ground: −20 OD (" + o.od + "/" + mx + ")" + (o.od <= 0 ? ", Destroyed" : "")
        );
      });
}
REG("Teleportation", {
  order: 5,
  always: {
    turnEnd: (st, notes) => tpFall(st, notes)
  },
  // "Can freely Change Position while Threatened or Surrounded" (positions.js freeMove)
  rules: { freeMove: 1 },
  // "they can only Teleport Another Character a Max of Once per Turn" (cur.tpOther: the turn it was done)
  actGate(st, o, key, spell, ts, T) {
    if (!ts || ts.name !== "Teleportation" || st.cur.tpOther !== st.cur.turn) return;
    if (st.roll.tpItem) return; // an Item, not a Character
    if ((T || []).some(t => t !== st)) return "Teleportation: Another Character only Once per Turn (nothing spent)";
  },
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
  // Vertical Distance: "A Character can have their Elevation Level changed to Grounded or Airborne. Characters will become Airborne for
  // 1 Turn before going into Freefall unless they have the means to remain Airborne" (roll.tpElev)
  rollUI(st, o, rtype, ts, R) {
    if (!ts || ts.name !== "Teleportation") return;
    const L = tpItems(st);
    const it = L.length
      ? `<div><label>Teleports</label>${sel("roll.tpItem", [["", "the Character"]].concat(L), R.tpItem || "")}</div>`
      : "";
    if (it && L.some(x => x[0] === R.tpItem))
      return (
        it +
        `<div><label>Position</label>${sel("roll.tpPos", [["", "yours"]].concat(ENC.groups.map(g => [g.id, groupLabel(g)])), R.tpPos || "")}</div>` +
        `<div><label>Vertical Distance</label>${sel(
          "roll.tpElev",
          [
            ["", "to the ground here (or caught)"],
            ["Airborne", "into the sky (20 Damage when it lands)"]
          ],
          R.tpElev === "Airborne" ? "Airborne" : ""
        )}</div>`
      );
    return (
      it +
      `<div><label>Vertical Distance</label>${sel(
        "roll.tpElev",
        [
          ["", "keep their Elevation"],
          ["Grounded", "to Grounded"],
          ["Airborne", "to Airborne"]
        ],
        R.tpElev || ""
      )}</div>`
    );
  },
  spell: t => {
    const ti = ST.roll.tpItem;
    if (ti && tpItems(ST).some(x => x[0] === ti)) {
      ST.roll.tpItem = "";
      return tpItemMove(ST, ti, ST.roll.tpElev === "Airborne");
    }
    const same = groupOf(t) === groupOf(ST);
    const lv = ST.roll.tpElev,
      ev = lv && elevOf(t) !== lv ? elevForce(t, lv, "Teleportation", { grace: 1 }) : "";
    if (t === ST) {
      return "teleported (choose the new position with Move)" + (ev ? " · " + ev : "");
    }
    placeIn(t, same ? "new" : (groupOf(ST) || {}).id);
    ST.cur.tpOther = ST.cur.turn;
    return tabName(t) + " teleported " + (same ? "away" : "to " + tabName(ST)) + (ev ? " · " + ev : "");
  }
});
REG("Terra: Corrupted", {
  order: 30,
  // Petrified, its Elemental Status Effect, on anyone: the Petrified Body Parts behave as Bound; a Petrified Head Defeats them
  always: {
    sync: st => petrifySync(st),
    defeatAt: st => (petrifiedAt(st, "Head") ? "yes" : undefined),
    block: st => petrifyBlock(st)
  },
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
// Immune both ways: Avatar, Apparition, Holy, Demonic (and Immortal, whose Max HP can't change); Undead only Forwards; an equipped
// Artifact of Power
const TIMESHIFT_IMMUNE = ["Avatar", "Immortal", "Apparition", "Holy", "Demonic"];
const timeShiftImmune = (t, dir) =>
  TIMESHIFT_IMMUNE.find(n => hasName(t, n)) ||
  (dir === "fwd" && hasName(t, "Undead") ? "Undead" : "") ||
  (typeof artifactHeld === "function" && artifactHeld(t) ? "Artifact of Power" : "");
// The Characteristics that respond differently (instead of the quartered Max HP / Mana and d10 rolls): Amorphous Blob ½ / ×2 Max HP and
// Mana; Undead (Backwards) and Cybernetics (Backwards) Disabled (flags.offNames, reg/tech.js offKeys); Cybernetics (Forwards) its
// Resistance Penalty Doubled (−1 more per Mod); Metallic Frame its Damage Negation ×2 / ½ (flags.dnX); R.A.P.E Spell Mana ½ / ×2
// (flags.manaCostX); Draconic Spirit Offensive, Evasion, Resistance and damage ½ / ×2 (flags.dmgDealtX)
function timeShiftFx(t, fwd) {
  const L = [],
    m = {},
    f = {},
    off = [],
    R = (n, k) => k.forEach(x => (m[x + (fwd ? "*" : "/")] = 2));
  if (hasName(t, "Amorphous Blob")) {
    R("", ["HP", "MM"]);
    L.push(fwd ? "Grand Blob: Max HP and Mana Doubled" : "Diminished Blob: Max HP and Mana Halved");
  }
  if (!fwd && hasName(t, "Undead")) {
    off.push("Undead");
    L.push("Brought back to the living: Undead Disabled");
  }
  if (hasName(t, "Cybernetics")) {
    if (fwd) {
      const n = typeof mechCyb === "function" ? mechCyb(t) : 0;
      if (n) m.RES = (m.RES | 0) - n;
      L.push("Maintenance needed: Resistance Penalty Doubled (−" + n + ")");
    } else {
      off.push("Cybernetics");
      L.push("Flesh restored: Cybernetics Disabled");
    }
  }
  if (hasName(t, "Metallic Frame")) {
    f.dnX = fwd ? 0.5 : 2;
    L.push(fwd ? "Rusted: Damage Negation Halved" : "Shiny: Damage Negation Doubled");
  }
  if (hasName(t, "Refined Automatonic Pacification Equipment (R.A.P.E)")) {
    f.manaCostX = fwd ? 2 : 0.5;
    L.push(fwd ? "Run down: Spell Mana Cost Doubled" : "Brand New: Spell Mana Cost Halved");
  }
  if (hasName(t, "Draconic Spirit")) {
    R("", ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "RES"]);
    f.dmgDealtX = fwd ? 2 : 0.5;
    L.push(
      fwd
        ? "Ancient Power: Offensive, Evasion, Resistance and Damage Doubled"
        : "Inexperienced: Offensive, Evasion, Resistance and Damage Halved"
    );
  }
  if (off.length) f.offNames = off;
  return L.length ? { mods: m, flags: f, note: L.join("; ") } : null;
}
// Items: Backwards restores their ID completely, Forwards Destroys them; Targeted without a Roll; Magick Foci, Enhanced Armory and
// Artifact of Power Immune
const TIMESHIFT_ITEM_IMMUNE = ["Magick Foci", "Enhanced Armory", "Artifact of Power"];
REG("Time Shift", {
  order: 5,
  always: {
    itemTargetHit(st, p) {
      if (p.sr !== "Time Shift" || !p.item) return;
      const o = st.items.find(x => x.id === p.item.id) || pileFind(st, p.item.id);
      if (!o) return;
      const im = TIMESHIFT_ITEM_IMMUNE.find(n => hasModN(o, n));
      if (im) return itemName(o) + ": Immune to Time Shift (" + im + ")";
      const ip = itemProps(BYKEY[o.key], o);
      if (p.dir === "fwd") {
        o.od = 0;
        if (!o.broken) {
          o.broken = 1;
          itemEvent(st, o, "destroyed");
          if (o.eq && !o.pod) {
            o.eq = false;
            itemEvent(st, o, "unequip");
          }
        }
        return itemName(o) + " Aged Forwards: a broken mess, Destroyed";
      }
      delete o.od;
      delete o.broken;
      return itemName(o) + " Aged Backwards: ID Completely Restored" + (ip.od != null ? " (" + ip.od + " OD)" : "");
    }
  },
  special: {
    spell: 1,
    aimItem: 1,
    immuneWhy: t => timeShiftImmune(t, ST.roll.shiftDir || "back"),
    roll: "CUR",
    dice: 100, // "a Special 100 Sided Dice"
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
      if (p.item) return itemAccept(p); // aimed at an Item: its ID restored or Destroyed (itemTargetHit above)
      const im = timeShiftImmune(ST, p.dir);
      if (im) return "Immune to Time Shift (" + im + ")";
      const sx = timeShiftFx(ST, p.dir === "fwd"),
        nm = "Time Shift (" + (p.dir === "fwd" ? "Forwards" : "Backwards") + ")";
      addEffect(
        ST,
        sx
          ? {
              name: nm,
              src: p.from,
              unique: 1,
              flags: Object.assign({ resistStr: p.total }, sx.flags),
              mods: sx.mods,
              note: sx.note + ". Resistance once per turn (+5 per failure)."
            }
          : {
              name: nm,
              src: p.from,
              unique: 1,
              flags: { resistStr: p.total },
              mods: { "HP/": 4, "MM/": 4 },
              dice: { ATT: 10, GRA: 10, LEW: 10, CUR: 10, VIO: 10, EVA: 10 },
              note: "Max HP and Mana quartered; Offensive and Evasion use d10. Resistance once per turn (+5 per failure)."
            }
      );
      return "Time Shifted " + (p.dir === "fwd" ? "forwards" : "backwards") + (sx ? ": " + sx.note : "");
    }
  }
});
// Tri Elemental Mastery / Arc-en-Ciel: "Lewd or Violate can be Rolled for Corrupted" (combined Corrupted Elementals of the six)
const elemCorrSix = n => !!IMBUE[n] && !!IMBUE[n].corrupt && n !== "Malignus";
// how many of the six Elementals (Incendium, Glacialis, Fulgur, Terra, Ventus, Nympha) they have, Pure or Corrupted
const ELEM_SIX = ["Incendium", "Glacialis", "Fulgur", "Terra", "Ventus", "Nympha"];
const elemOwned = st => ELEM_SIX.filter(n => hasName(st, n + ": Pure") || hasName(st, n + ": Corrupted")).length;
REG("Tri Elemental Mastery", {
  order: 5,
  imbueRollOk(st, o, ok, n, key) {
    return ok || (elemCorrSix(n) && (key === "LEW" || key === "VIO"));
  },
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
      if (st.cur.doll == null || st.cur.doll < 1) return;
      st.cur.ap = 1;
      st.cur.doll--;
      if (st.cur.doll <= 0) {
        const c = computeFor(st);
        c.parts.forEach(p => (st.hp[p.n] = 0));
        st.cur.doll = 0; // still a Doll: no EP for it (awardEP)
        notes.push("True Doll: it turns into goo (with its Items)");
      } else notes.push("True Doll: 1 AP, " + st.cur.doll + " turn(s) left");
    }
  }
});
REG("True Elemental Mastery", {
  order: 5,
  // "Lewd, Curse, or Violate can be Rolled for Combined Corrupted Elementals. Attack or Curse can be Rolled for Combined Pure
  // Elementals" (the Corrupted six with Sacratus, the Pure six with Malignus)
  imbueRollOk(st, o, ok, n, key) {
    if (ok || !IMBUE[n]) return ok;
    const corr = n === "Sacratus" || elemCorrSix(n),
      pure = n === "Malignus" || (!IMBUE[n].corrupt && n !== "Sacratus");
    return (corr && ["LEW", "CUR", "VIO"].includes(key)) || (pure && ["ATT", "CUR"].includes(key));
  },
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
      s.cur.manaFrom = TAB_ID(ST); // its Spells' Mana comes from the Caster (more.js manaPayer)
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
  // Item Manipulation: an Item still Equipped to a limb can be carried with Unseen Hand (o.uh, a checkbox on the held item): for Zero
  // Mana, and its Weight will not affect the Character (engine.js weight)
  rules: { unseenCarry: 1 },
  // Item Manipulation with Motionless Casting: any number of items, not on a limb, weightless; dropped by a successful Attack or Grapple on the Head
  heldSlots(st) {
    return hasName(st, "Motionless Casting") ? [{ slot: "Unseen Hand", multi: 1, dropOn: "Head", noWeight: 1 }] : [];
  },
  // "Elemental Magic cannot be applied to Unseen Hand" (noImbue)
  // "considered Physical and can be augmented with Certain Physical Traits": Whirlwind Dance (whirlOK), Full Force (uhFactor), Armor
  // Piercing Blow (send: past defences; Double Damage in the Top Twenty Percent), Reversal, Weapon Mastery (its landed) and Deflect
  special: {
    spell: 1,
    noImbue: 1,
    whirlOK: () => true,
    dmg: x => {
      const apb =
        regRule(ST, "armorPiercing") && (x.top || (dwFor(ST, "armorPiercing") && x.raw > x.dice - fl(x.dice * 0.6)));
      const rv = ST.cur.xDmg && ST.cur.xDmg.src === "Reversal" ? ST.cur.xDmg.v | 0 : 0;
      return (fl((PK_BASE(x.tier) + C.stats.SD) * uhFactor(C)) + rv) * (apb ? 2 : 1);
    },
    note: "Physical damage"
  },
  always: {
    battleStart(st) {
      delete st.cur.uhStage;
    }
  },
  rangeOK(st, o, key) {
    if (["LEW", "VIO"].includes(key)) return uhLewd(st);
    return key === "ATT" && !!uhWeapon(st);
  },
  rollUI(st, o, rtype, ts, R) {
    if (rtype === "ATT" && !ts && uhWeapon(st))
      return `<div><label>Unseen Hand: add Spell damage</label>${sel(
        "roll.uhTier",
        [["", "None (the Weapon's own damage)"]].concat(
          PK_TIERS.map(t => [t[0], t[0] + " (−" + manaAdj(pkCost(t[0], "Single", "Normal", 0), true) + " Mana)"])
        ),
        R.uhTier || ""
      )}</div>`;
    if (["LEW", "VIO"].includes(rtype) && !ts && soCorrOK(st))
      return `<div class="shrink"><label>&nbsp;</label>${chk(
        "roll.uhLew",
        R.uhLew,
        "Unseen Hand (any range, −" + manaAdj(pkCost("Moderate", "Single", "Normal", 0), true) + " Mana)"
      )}</div>`;
  },
  block(st) {
    const c = uhCost(st);
    if (c && auto("spellMana") && manaHave(st) < c) return ["Unseen Hand", "Not enough Mana (" + c + ")"];
    if (uhLewd(st) && rollTargets().some(t => magicImmune(t, "Unseen Hand", false)))
      return ["Unseen Hand", "the target is immune to Magic"];
  },
  preRoll(st) {
    const c = uhCost(st);
    if (c && auto("spellMana")) payMana(c);
  },
  offensiveRoll(st) {
    const c = uhCost(st);
    if (c) return " · Unseen Hand −" + c + " Mana";
  },
  // "Unlike regular Violate Rolls, Opponents can still make Evasion Rolls"
  send(st, o, P, t) {
    if (!uhLewd(st) || P.type !== st.roll.type) return;
    P.using = "Unseen Hand";
    P.uhLew = 1;
    P.label = RNAME[P.type] + " with Unseen Hand";
    const h = P.type === "VIO" && holeFor(P.zone),
      stg = h ? t.pen[h] | 0 : 0;
    if (stg > 0) P.def = stg >= 5 ? ["EVA", "BAR"] : ["EVA|STR", "BAR"];
  },
  // "Every Successful Violate Roll with Unseen Hand that advances a Stage of Penetration will allow All Future Violate Rolls from that
  // Character to start at that Stage" (the target's cur.uhStage)
  landed(A, o, T, p) {
    const h = T && p.type === "VIO" && holeFor(p.zone);
    if (!h || !(h in T.pen)) return;
    const U = T.cur.uhStage || {},
      k = TAB_ID(A) + "|" + h,
      was = U[k] | 0;
    let txt = "";
    if (was > (T.pen[h] | 0)) {
      T.pen[h] = was;
      txt = "Unseen Hand: starts at Stage " + was;
    }
    if (p.uhLew) T.cur.uhStage = Object.assign(U, { [k]: Math.max(was, T.pen[h] | 0) });
    return txt;
  },
  // Item Manipulation: "Dropped Far or Distant Items can be picked up … Equipped Shields can be used to defend Near, Far and Distant Allies"
  ability: {
    ok: () =>
      uhPiles(ST).length || uhGuards(ST).length ? "" : "No Dropped Item elsewhere, and no Ally's roll to Shield",
    ui: () =>
      sel(
        "",
        uhPiles(ST)
          .map(([g, x]) => ["p|" + g + "|" + x.o.id, "Pick up " + itemName(x.o) + " (" + groupLabel({ id: g }) + ")"])
          .concat(
            uhGuards(ST).map(([t, p]) => [
              "s|" + TAB_ID(t) + "|" + p.id,
              "Shield " + tabName(t) + " from " + p.label + " " + p.total
            ])
          ),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      const [m, a, b] = String(i.k || "").split("|");
      if (m === "s") return guardUse(ST, i.k, uhGuards(ST));
      const f = uhPiles(ST).find(([g, x]) => g === a && x.o.id === b) || (!m && uhPiles(ST)[0]);
      if (!f) return false;
      ACT.pileTake({ dataset: { g: f[0], id: f[1].o.id } });
      if (!ST.items.includes(f[1].o)) return false;
      f[1].o.uh = true;
      return itemName(f[1].o) + " is drawn in with Unseen Hand";
    }
  }
});
// an Item kept in the air with Unseen Hand: ticked on the held Item (o.uh), or in Motionless Casting's slot
const uhHeld = (st, o) => !!o && !!regRule(st, "unseenCarry") && (!!o.uh || o.slot === "Unseen Hand");
const uhWeapon = st => {
  const w = st.roll.weapon && st.items.find(o => o.id === st.roll.weapon && o.eq && !o.dropped);
  return uhHeld(st, w) ? w : null;
};
// the Lewd or Violate use: "Corruption Stage: Sinful Or Higher … Tier: Moderate"
const uhLewd = st =>
  ["LEW", "VIO"].includes(st.roll.type) && !!st.roll.uhLew && !!regRule(st, "unseenCarry") && soCorrOK(st);
const uhCost = st => {
  const t = uhLewd(st) ? "Moderate" : st.roll.type === "ATT" && uhWeapon(st) ? st.roll.uhTier : "";
  return t ? manaAdj(pkCost(t, "Single", "Normal", 0), true) : 0;
};
// the Physical Damage multiplier without the Physical Traits Unseen Hand isn't compatible with (Full Force is)
const uhFactor = C0 => {
  const L = (C0.pdList || []).filter(
      c => /^Full Force/.test(c.src) || !E.some(e => e.b === "Physical" && String(c.src).startsWith(e.n))
    ),
    sum = op => L.filter(c => c.op === op).reduce((a, c) => a + c.v, 0);
  if (L.length === (C0.pdList || []).length) return C0.pdFactor;
  return (sum("*") || 1) / (sum("/") || 1);
};
// "Weapons manipulated with Unseen Hand will only use the Damage from the Weapon itself and Physical Traits compatible with Unseen Hand.
// Additional Damage can be added by Spending Mana on Any Spell Tier" (roll.uhTier)
const uhWeaponDmg = (st, C0) => {
  const w = uhWeapon(st);
  if (!w) return null;
  const t = st.roll.uhTier;
  return fl((itemEPD(w) + (t ? PK_BASE(t) + C0.stats.SD : 0)) * uhFactor(C0));
};
const uhPiles = st => {
  const g = groupOf(st);
  return Object.entries(ENC.piles || {})
    .filter(([id]) => g && id !== g.id)
    .flatMap(([id, L]) => L.filter(x => !pileHiddenFrom(x, st)).map(x => [id, x]));
};
const uhShield = st => st.items.find(o => itemActive(o) && itemIs(o, "shield") && heldReady(o) && uhHeld(st, o));
const uhGuards = st => guardRolls(st, () => uhShield(st));
// a remotely controlled Shield defending an Ally at any range (Unseen Hand, White Armoury): the Allies' rolls it can meet [[ally, roll,
// the Shield]], and the Shield Roll itself (v: "s|ally|roll")
function guardRolls(st, shield) {
  const sh = shield();
  return sh
    ? TABS.filter(t => t !== st && isAlly(t, st)).flatMap(t =>
        (t.incoming || []).filter(p => REGS["Shield Bearer"].reaction.when(p)).map(p => [t, p, sh])
      )
    : [];
}
function guardUse(st, v, L) {
  const [, a, b] = v.split("|"),
    g = L.find(([t, p]) => TAB_ID(t) === a && p.id === b);
  if (!g) return false;
  const [t, p, sh] = g,
    r = rollTotal(st, "SHD").total;
  if (st.id.type === "Enemy" ? r <= p.total : r < p.total) {
    (p.tried = p.tried || []).push("Shield " + r + " (" + tabName(st) + ")");
    return "Shield " + r + " vs " + p.total + ": " + tabName(t) + " isn't covered";
  }
  t.incoming = t.incoming.filter(x => x !== p);
  return "Shield " + r + " vs " + p.total + ": " + tabName(t) + " is covered, " + shieldTake(sh, p);
}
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
      if (p.anima) ST.cur.sensAnima = p.animaX || 1;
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
// Dispersing the dark (Shadow Puppetry, Void): "It can be dispersed, Canceling the Spell … Explosions, Incendium: Pure, Sacratus,
// Shinobi No Jutsu: Flashbang | Firecracker, Flasher" (and a Flashlight). t: who was hit or lit. Ends a Void on them; a Shadow
// is dispersed (its Caster's Shadow Puppetry Cancelled, the Shadow gone). Returns the text, or ""
function darkDisperse(t, src) {
  const out = [];
  fxList(t)
    .filter(e => e.name === "Void")
    .forEach(e => {
      fxEnd(t, e, src);
      out.push("Void on " + tabName(t) + " dispersed");
    });
  if (t.cur && t.cur.shadowAP) {
    const caster = TABS.find(x => x !== t && shadowOf(x) === t);
    const s = caster && (caster.cur.sustain || []).find(x => x.name === "Shadow Puppetry");
    if (s) sustainCancel(caster, s.link, "dispersed by " + src);
    removeTab(t);
    out.push(tabName(t) + " dispersed (Shadow Puppetry Cancelled)");
  }
  return out.length ? src + ": " + out.join(", ") : "";
}
// a landed roll that disperses the dark: imbued with Incendium: Pure or Sacratus, a Flashbang / Firecracker, an Explosive
function darkHit(t, p) {
  if (!p) return "";
  const src =
    (p.imbue || []).find(n => n === "Incendium: Pure" || n === "Sacratus") ||
    (["Flashbang", "Firecracker"].includes(p.shin) ? p.shin : "") ||
    (p.sr === "Explosive Crash" || p.explosion ? "an Explosion" : "");
  const t2 = src ? darkDisperse(t, src) : "";
  return t2 ? " · " + t2 : "";
}
// "The Void created is stationary and will be given its own Position while the Spell remains Active": those it envelops are moved
// into a Position of their own (one for all the targets of an AOE cast; voidPlace). "Those trapped can spend 1 AP to remove themselves
// from a Single-Target Void and 2 AP for an AOE Void": a Trackers button ends the Void on them and returns them to the Position they
// were taken from (when it is still there)
let VOID_LAST = null;
function voidPlace(x) {
  const t = x.target,
    from = (groupOf(t) || {}).id || "";
  const T = fxTargets(x.ts);
  if (!VOID_LAST || VOID_LAST.ts !== x.ts || VOID_LAST.c !== x.caster || t === T[0]) {
    placeIn(t, "new");
    VOID_LAST = { ts: x.ts, c: x.caster, g: (groupOf(t) || {}).id };
  } else placeIn(t, VOID_LAST.g);
  return from;
}
const voidCost = e => (e.flags && e.flags.voidAoe ? 2 : 1);
REG("Void", {
  order: 5,
  orders: { "always.trackerUI": 5.04 },
  spellFx: (tier, x) => {
    const from = x && x.apply && x.target ? voidPlace(x) : "";
    return {
      dis: ["EVA"],
      flags: Object.assign(
        { noMove: 1, noTarget: 1, hidden: 1 },
        x && x.ts && tsType(x.ts) !== "Single" ? { voidAoe: 1 } : {},
        from ? { voidFrom: from } : {}
      ),
      note: "Can't move, target or Evade; can't be targeted from outside; its own stationary Position"
    };
  },
  always: {
    trackerUI(st) {
      const e = fxNamed(st, "Void");
      if (e) return `<button class="sm" data-a="voidLeave">Leave the Void (${voidCost(e)} AP)</button>`;
    }
  },
  actions: {
    voidLeave() {
      const e = fxNamed(ST, "Void");
      if (!e) return;
      const ap = voidCost(e);
      if (auto("abilityCost")) {
        if (ST.cur.ap < ap) {
          note("Leaving the Void needs " + ap + " AP.");
          return;
        }
        ST.cur.ap -= ap;
      }
      const back = e.flags.voidFrom && ENC.groups.some(g => g.id === e.flags.voidFrom) ? e.flags.voidFrom : "";
      removeEffect(ST, e.id);
      if (back) placeIn(ST, back);
      log("Void", tabName(ST) + " breaks out of the Void" + (auto("abilityCost") ? " · −" + ap + " AP" : ""));
      commit();
    }
  }
});
// Wall: a Barrier Roll (Mana Barrier dice and modifiers) sets its HP; it takes Offensive Rolls in the character's stead, and only
// Physical / Combat Spell damage wears it down. Mana Barrier Specialties work the Wall way (Elemental Absorption = Elemental Protection)
const wallSpec = (st, n) => forneusOn(st) || advHas(st, "Mana Barrier", A => (A.spec || []).includes(n));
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
  const cd = Math.max(0, (wallSpec(O, "Energy Efficient Barrier") ? 1 : 2) + (extra | 0) - dcCD(O, "Wall"));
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
      if (!wallFor(st) || !(OFFR.includes(p.type) || p.type === "SPELL") || (p.bypass || []).includes("Wall")) return;
      const r = REGS.Wall.reaction.run(p);
      return Object.assign({ name: "Wall" }, r);
    },
    // Barrier Burst landed: Penetration is disrupted and Grapple Rolls are disabled for 1 turn
    afterHit(st, p) {
      if (!p.wallBurst) return;
      const h = holdsOf(st).pen;
      h.forEach(x => endPen(x.t, x.hole, "disrupted by Barrier Burst"));
      addEffect(st, { name: "Barrier Burst", src: p.from, dis: ["GRA"], turns: 1, note: "Can't make Grapple Rolls" });
      return "Barrier Burst: " + (h.length ? "Penetration disrupted, " : "") + "no Grapple Rolls for 1 turn";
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
      const malph = malphasOn(O); // Malphas: nothing Bypasses or Damages it
      if (!malph && ((p.imbue && p.imbue.some(n => /Sacratus/.test(n))) || /Rune Trap/.test(p.label)))
        return { txt: "bypasses Wall" };
      const A = tabOf(p.fromId),
        hurts = p.type === "ATT" || p.type === "SPELL",
        x = [];
      let d = !hurts ? 0 : smBot(O, Object.assign({}, p, { bot: 0 })) ? 0 : p.dmg | 0;
      if (d && wallSpec(O, "Elemental Absorption") && (p.imbue || []).some(n => WALL_ELEM.test(n))) {
        d = fl(d / 2);
        x.push("Elemental Protection: Elemental damage halved");
      }
      if (d && p.xrayX) {
        d *= p.xrayX;
        x.push("X-Ray: ×2 to the Wall");
      }
      if (d && malph) {
        d = 0;
        x.push("Malphas: it can't be Damaged");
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
  }
});
REG("Weightless", {
  order: 5,
  // Ethereal overrides its effects without Cancelling it: its bonuses and penalties drop out while Ethereal is on them (Ethereal's
  // own damage rule and WC 0 already supersede damage ×4 and WC ÷4); the Spell stays up
  always: {
    tempMods(st, m, t) {
      if (t && t.name === "Weightless" && fxNamed(st, "Ethereal")) return {};
    }
  },
  // Feather Weight's ±25 doubled (+25 / −25 on top)
  spellFx: () => ({
    mods: { EVA: 25, ATT: 25, LEW: 25, ESC: -25, STR: -25, "WC/": 4 },
    flags: { dmgTakenX: 4, dmgTakenOnly: 1, freeMove: 1 }, // freely Changes Position while Threatened or Surrounded
    note: "Feather Weight bonuses ×2 (Evasion / Attack / Lewd +50), Escape / Struggle penalties ×2 (−50), damage taken ×4, WC ÷4"
  })
});
const milkHeld = o => !!o && !!o.milkMade && o.eq && !o.dropped;
const milkGuards = st =>
  guardRolls(st, () => st.items.find(o => milkHeld(o) && itemActive(o) && itemIs(o, "shield") && heldReady(o)));
REG("White Armoury", {
  order: 5,
  // "the Character can remotely control White Armoury Items without the need for Unseen Hand. Equipped Weapons / Pacification Equipment can
  // Target Far & Distant Opponents … Motionless Casting will allow the Character to remotely control an Unlimited Number of White
  // Armoury Items without the need to Assign them a Limb"
  rangeOK: (st, o, key) => key === "ATT" && !!st.roll.weapon && milkHeld(st.items.find(x => x.id === st.roll.weapon)),
  heldSlots: st =>
    hasName(st, "Motionless Casting")
      ? [{ slot: "White Armoury", multi: 1, dropOn: "Head", noWeight: 1, only: o => !!o.milkMade }]
      : [],
  // "Can use Elemental Imbued Milk to enhance Rolls": a roll made with a Weapon of Imbued Milk carries its Elemental (o.milkEl)
  send(st, o, P) {
    const w = P.type === "ATT" && !P.textSpell && st.roll.weapon && st.items.find(x => x.id === st.roll.weapon);
    if (w && w.milkMade && w.milkEl) {
      imbueCarry(P, w.milkEl);
      P.label += " (" + w.milkEl + " Milk)";
    }
  },
  // Dropping a White Armoury Item instantly Destroys it
  always: {
    sync(st) {
      const L = (st.items || []).filter(o => o.milkMade && o.dropped);
      if (!L.length) return;
      st.items = st.items.filter(o => !L.includes(o));
      st.log.unshift({
        title: "White Armoury",
        body: L.map(itemName).join(", ") + " dropped: destroyed",
        turn: st.cur.turn,
        t: Date.now()
      });
    }
  },
  ability: {
    cost: () => ({}), // 1 AP to create an Item (use); blocking for an Ally is a reaction
    ui: () =>
      numIn("MJ") +
      sel(
        "",
        [
          ["W", "Weapon (1 AP)"],
          ["S", "Shield (1 AP)"]
        ].concat(
          milkGuards(ST).map(([t, p]) => [
            "s|" + TAB_ID(t) + "|" + p.id,
            "Shield " + tabName(t) + " from " + p.label + " " + p.total
          ])
        ),
        "W",
        'class="abil-in" data-in="k" style="width:auto"'
      ) +
      (milkElems(ST).length
        ? sel("", [["", "plain Milk"]].concat(milkElems(ST)), "", 'class="abil-in" data-in="el" style="width:auto"')
        : ""),
    // MJ ÷ 2 = its Damage and OD (OD at least 1); Light, Equipped on creation (Maternal Symbol: MJ = Damage or HP)
    use: i => {
      // "Equipped Shields can block Offensive Rolls for Near, Far & Distant Allies"
      if (/^s\|/.test(i.k || "")) return guardUse(ST, i.k, milkGuards(ST));
      if (ST.cur.inBattle && auto("abilityCost") && ST.cur.ap < 1) {
        note("Needs 1 AP.");
        return false;
      }
      const n = Math.min(+i.n || 0, trkGet(ST, "mj"));
      const v = boosted(ST, "White Armoury") ? n : fl(n / 2);
      if (v < 1) {
        note("Needs enough Milk Jugs for OD 1 (MJ ÷ 2).");
        return false;
      }
      const me = milkElPick(ST, i.el, n),
        el = me ? me.el : "",
        eTxt = el ? ", " + el : "";
      if (i.el && !me) {
        note("Not that much Imbued Milk.");
        return false;
      }
      mjSpend(ST, n, me && me.src);
      if (auto("abilityCost")) ST.cur.ap -= neutralAP(ST, 1)[0];
      const sh = i.k === "S",
        w = WEIGHTS.Light;
      if (sh)
        giveItem(ST, "Shield Bearer", "Milk Shield (" + n + " MJ: OD " + v + ")", {
          od: v,
          milkMade: 1,
          tierSet: ["Milk", {}, {}, [], [], { w, od: v }]
        });
      else
        giveItem(ST, "Weapon User", "Milk Weapon (" + n + " MJ: +" + v + " EPD, OD " + v + eTxt + ")", {
          od: v,
          milkMade: 1,
          ...(el ? { milkEl: el } : {}),
          tierSet: ["Milk", { EPD: v }, {}, [], [], { w, od: v }]
        });
      return (
        "Milk " + (sh ? "Shield" : "Weapon") + " from " + n + " MJ (" + (sh ? "" : "+" + v + " EPD, ") + "OD " + v + ")"
      );
    }
  }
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
  // "Attack or Curse can be Rolled for Yin Yang Mastery"; "use Sacratus and Sanitization Traits at Any Level of Corruption"
  imbueRollOk(st, o, ok, n, key) {
    return ok || ((n === "Sacratus" || n === "Malignus") && (key === "ATT" || key === "CUR"));
  },
  imbueAnyStage(st, o, ok, n) {
    return ok || n === "Sacratus";
  },
  // rule stageFree (e → true): entries whose Corruption Stage requirement doesn't apply to them (ui-sheet.js entry warnings)
  rules: { stageFree: e => e.g === "Sanitization" || e.n === "Sacratus" },
  // Sacratus and Malignus together in one roll
  imbueMax(st, o, v) {
    return Math.max(v, 2);
  },
  imbueCombo(st, o, ok, L) {
    return ok || L.every(n => n === "Sacratus" || n === "Malignus");
  }
});
