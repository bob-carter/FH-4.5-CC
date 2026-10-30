// Apothecary: Vials holding a Concoction of up to N effects (the Consumable effects); counts by category for Enemies
const APO_CAT = { Lowly: 0, Monstrous: 1, Devil: 2, Fiend: 3, Lord: 4 };
const apoN = (st, base, up) => (st.id.type === "Enemy" ? base + (APO_CAT[st.enemy.cat] | 0) : base) + (up | 0); // vials 3–7, combined effects 2–6, Lingering turns 1–5
// the Consumable effects plus Apothecary's own: immunity, a Sustained Spell, an Elemental, a Tainted Trait, a Characteristic (Lasting),
// Milk (25 MJ: every effect of that Concoction ×2)
const APO_FX = () =>
  CONS_FX.filter(([k]) => k !== "other").concat([
    ["immune", "Immunity to a Status Effect"],
    ["spell", "A Sustained Spell"],
    ["elem", "An Elemental"],
    ["taint", "A Tainted Trait"],
    ["char", "A Characteristic (Lasting)"],
    ["milk", "Milk (25 MJ: all ×2)"]
  ]);
// names for the effect's argument (a datalist)
function apoArgList() {
  const L = ROLLS.slice(0, 9)
    .map(r => RNAME[r])
    .concat(
      Object.keys(STATUS),
      Object.keys(IMBUE),
      E.filter(e => (e.b === "BCTrait" && e.s === "Tainted") || e.b === "Body").map(e => e.n),
      E.filter(e => e.b === "Magic" && /Sustained Spell/.test(e.meta || "")).map(e => e.n)
    );
  return `<datalist id="apoArgs">${[...new Set(L)].map(n => `<option value="${esc(n)}">`).join("")}</datalist>`;
}
const apoEntry = n => E.find(e => e.n === n && e.b !== "Item");
// what an Apothecary effect does beyond the Consumable ones (t drinks; lt Lingering turns, lr Lasting rests)
function apoApply(st, c, t, lt, lr) {
  const up = c.sign !== "-",
    n = c.fxArg || "";
  if (c.fx === "immune") {
    if (up) {
      addEffect(t, { name: "Concoction: immune to " + n, src: "Apothecary", immune: [n], turns: lt });
      return "immune to " + n + " for " + lt + " turn" + (lt > 1 ? "s" : "");
    }
    const had = fxList(t).filter(e => (e.immune || []).includes(n));
    had.forEach(e => (e.immune = e.immune.filter(x => x !== n)));
    return had.length ? "immunity to " + n + " removed" : "no immunity to " + n + " to remove";
  }
  if (c.fx === "spell") {
    if (up) {
      t.cur.freeMana = 1;
      return "their next Spell (" + (n || "a Sustained Spell") + ") is cast at once with no Mana";
    }
    const e = fxList(t).find(x => x.sus && (!n || x.name === n));
    if (!e) return "no Sustained Spell to disable";
    fxEnd(t, e, "Concoction");
    return e.name + " disabled";
  }
  if (c.fx === "elem" || c.fx === "taint") {
    const e = apoEntry(n);
    if (!e) return "choose the " + (c.fx === "elem" ? "Elemental" : "Tainted Trait");
    if (up) {
      if (hasName(t, e.n)) return tabName(t) + " already has " + e.n;
      t.traits.push({
        id: uid(),
        key: e.key,
        tier: 0,
        tier2: 0,
        v: 0,
        k: {},
        c: {},
        on: true,
        copied: "Apothecary",
        free: true
      });
      addEffect(t, { name: "Concoction: " + e.n, src: "Apothecary", turns: lt, flags: { apoTrait: e.key } });
      return e.n + " for " + lt + " turn" + (lt > 1 ? "s" : "");
    }
    const o = t.traits.find(x => x.key === e.key && x.on !== false);
    if (!o) return "no " + e.n + " to remove";
    o.on = false;
    o.apoOff = 1;
    addEffect(t, { name: "Concoction: no " + e.n, src: "Apothecary", turns: lt, flags: { apoRestore: e.key } });
    return e.n + " removed for " + lt + " turn" + (lt > 1 ? "s" : "");
  }
  if (c.fx === "char") {
    const e = apoEntry(n);
    if (!e || e.b !== "Body") return "choose a Body Characteristic";
    if (up) {
      if (hasName(t, e.n)) return tabName(t) + " already has " + e.n;
      const rep =
        e.s === "Main"
          ? t.chars.find(x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].g === e.g && BYKEY[x.key].s === "Main")
          : null;
      const id = uid();
      if (rep) {
        rep.on = false;
        rep.apoOff = 1;
        rep.apoBy = id;
      }
      t.chars.push({
        id,
        key: e.key,
        tier: 0,
        tier2: 0,
        v: 0,
        k: {},
        c: {},
        on: true,
        copied: "Apothecary",
        apoRests: lr
      });
      return (
        e.n + (rep ? " (replacing " + BYKEY[rep.key].n + ")" : "") + " until " + lr + " Rest" + (lr > 1 ? "s" : "")
      );
    }
    const o = t.chars.find(x => x.key === e.key && x.on !== false);
    if (!o) return "no " + e.n + " to remove";
    o.on = false;
    o.apoOff = 1;
    o.apoRests = lr;
    return e.n + " removed until " + lr + " Rest" + (lr > 1 ? "s" : "");
  }
  return consApply(st, Object.assign({ apo: 1 }, c), t, lt);
}
REG("Apothecary", {
  order: 20,
  trackers: [["vials", "Vials (Apothecary)", ["Apothecary"]]],
  rest(st, o) {
    const n = apoN(st, 3, o.vialUp);
    if (trkGet(st, "vials") < n) {
      trk(st).vials = n;
      return "Apothecary: Vials refilled (" + n + ")";
    }
  },
  // Lingering Elemental / Tainted Traits end with their effect; Lasting Characteristics count down by Rests (whoever drank them)
  always: {
    turnStart(st) {
      st.traits = st.traits.filter(
        o => !(o.copied === "Apothecary" && !fxList(st).some(e => e.flags && e.flags.apoTrait === o.key))
      );
      st.traits.forEach(o => {
        if (o.apoOff && !fxList(st).some(e => e.flags && e.flags.apoRestore === o.key)) {
          o.on = true;
          delete o.apoOff;
        }
      });
    },
    rest(st) {
      const out = [];
      st.chars.slice().forEach(o => {
        if (o.apoRests == null) return;
        o.apoRests--;
        if (o.apoRests > 0) return;
        delete o.apoRests;
        if (o.copied === "Apothecary") {
          st.chars = st.chars.filter(x => x !== o);
          st.chars.forEach(x => {
            if (x.apoBy === o.id) {
              x.on = true;
              delete x.apoOff;
              delete x.apoBy;
            }
          });
          out.push(BYKEY[o.key].n + " (Concoction) wears off");
        } else {
          o.on = true;
          delete o.apoOff;
          out.push(BYKEY[o.key].n + " returns");
        }
      });
      return out.length ? "Apothecary: " + out.join(", ") : "";
    }
  },
  ability: {
    cost: { AP: 1 },
    ok: () => (trkGet(ST, "vials") > 0 ? "" : "No Vials left (refill on a Rest)"),
    ui: () => {
      const o = recOf(ST, "Apothecary") || {},
        n = apoN(ST, 2, o.mixUp),
        ix = ST.chars.indexOf(o);
      let h = pickTab([ST].concat(nearOf(ST)), "who drinks") + apoArgList();
      for (let j = 0; j < n; j++)
        h +=
          sel(
            "",
            [["", "— effect " + (j + 1) + " —"]].concat(APO_FX()),
            j ? "" : "HP",
            `class="abil-in" data-in="f${j}" style="width:auto"`
          ) +
          sel(
            "",
            [
              ["+", "+ / give"],
              ["-", "− / remove"]
            ],
            "+",
            `class="abil-in" data-in="s${j}" style="width:auto"`
          ) +
          `<input class="abil-in s" data-in="a${j}" list="apoArgs" placeholder="roll / status / name" style="width:130px">`;
      // the level-up upgrades (one per Level): Vials, Effects per Concoction, Lingering turns, Lasting Rests
      if (ix >= 0 && ST.id.type !== "Enemy")
        h += `<span class="tiny muted">Upgrades</span> Vials ${num(`chars.${ix}.vialUp`, o.vialUp | 0, "s", "min=0")} Effects ${num(`chars.${ix}.mixUp`, o.mixUp | 0, "s", "min=0")} Lingering ${num(`chars.${ix}.turnUp`, o.turnUp | 0, "s", "min=0")} Lasting ${num(`chars.${ix}.restUp`, o.restUp | 0, "s", "min=0")}`;
      return h;
    },
    use: i => {
      const t = tabOf(i.t) || ST,
        o = recOf(ST, "Apothecary") || {};
      if (!isAlly(t, ST) && t !== ST)
        note(
          "Forcing it down an opponent's throat needs a Violate Roll (they may Struggle): roll it, then use this when it lands."
        );
      const L = [];
      for (let j = 0; j < apoN(ST, 2, o.mixUp); j++)
        if (i["f" + j]) {
          let a = i["a" + j] || "";
          const rk = ROLLS.find(r => RNAME[r] === a);
          if (rk) a = rk;
          L.push({
            fx: i["f" + j],
            sign: i["s" + j] || "+",
            fxArg: a || (i["f" + j] === "status" ? "Bleed" : i["f" + j] === "roll" ? "ATT" : "")
          });
        }
      if (!L.length) return false;
      const milk = L.some(c => c.fx === "milk");
      if (milk && trkGet(ST, "mj") < 25) {
        note("Milk in a Concoction needs 25 MJ.");
        return false;
      }
      if (milk) mjSpend(ST, 25);
      trkAdd(ST, "vials", -1);
      const lt = apoN(ST, 1, o.turnUp),
        lr = apoN(ST, 1, o.restUp),
        x = milk ? 2 : 1;
      return (
        tabName(t) +
        " drinks a Concoction" +
        (milk ? " (with Milk: ×2)" : "") +
        ": " +
        L.filter(c => c.fx !== "milk")
          .map(c => apoApply(ST, Object.assign({ x }, c), t, lt, lr))
          .join(" · ") +
        " (" +
        trkGet(ST, "vials") +
        " Vials left)" +
        tribute(t, ST) +
        (milk ? milkContact(t, ST, true) : "")
      );
    }
  }
});
// Apparition: no Body (data: Body Characteristics, Physical Traits, Mana, BPD, WC off); purely Physical actions (Attack, Grapple,
// Lewd, Violate without an Elemental imbue) pass through them both ways until they are Made Physical (its toggle); the
// immunities below. Left as rule text: shared HP, no healing, Items, Anima-only Spells
const APP_PHYS = ["ATT", "GRA", "LEW", "VIO"];
const appGhost = t => {
  const o = recOf(t, "Apparition");
  return !!o && !(o.c || {})["Made Physical (Milk / Semen / Anima / light)"];
};
const physRoll = st => {
  const t = st.roll.type || "";
  return APP_PHYS.includes(t) && !(curSR() && curSR().spell) && !activeImbues(t).length;
};
REG("Apparition", {
  order: 5,
  rules: { scentless: 1 }, // Nosey Snout can't smell them
  immune: ["Unseen Hand", "Stop", "Time Shift", "Sonic Boom", "Earthquake"],
  immuneTest(st, o, n, b, e) {
    return !!(e && e.b === "Magic" && ["Gyrokinesis", "Vitakinesis", "Polymorphism"].includes(e.g));
  },
  elemTaken(st, o, el) {
    if (el === "Terra") return { x: 0, txt: "Apparition: Terra immune" };
  },
  block(st, o) {
    if (appGhost(st) && physRoll(st))
      return ["Apparition", "Purely Physical actions pass through the mortal plane (not Made Physical)"];
  },
  always: {
    block(st) {
      if (!physRoll(st)) return;
      const T = rollTargets().find(t => t !== st && appGhost(t));
      if (T) return ["Apparition", tabName(T) + " is a ghost: purely Physical actions pass through them"];
    }
  },
  orders: { imbueCost: 5.02 },
  imbueCost(st, o, c) {
    return Math.min(c, 1);
  }
});
REG("Battle Dancer", {
  order: 20,
  // a Leg Attack in the bottom 20% that a Near opponent Evades: the Leg is Grappled and Bound, with a guaranteed Knock Down
  missed(A, o, p, k, T) {
    if (p.type !== "ATT" || k !== "EVA" || !p.bot || !/Leg/.test(p.using || "") || !T || rangeBetween(A, T) !== "Near")
      return;
    A.bound[p.using] = true;
    (A.boundBy = A.boundBy || {})[p.using] = { by: TAB_ID(T), name: tabName(T) };
    (A.boundStr = A.boundStr || {})[p.using] = 50;
    let kd = "";
    if (!immuneTo(A, "Knock Down") && !A.status.some(s => s.name === "Knock Down")) {
      A.status.push({ name: "Knock Down", turns: (STATUS["Knock Down"] || {}).turns ?? null });
      statusHook(A, "Knock Down");
      kd = ", Knock Down";
    }
    return " · Battle Dancer: " + p.using + " caught by " + tabName(T) + " (Bound" + kd + ")";
  },
  apOnly: { label: "Legs", re: /Leg/, lost: (st, P, h) => apPartLost(st, P, h, true) }
});
// Carnal Mode Transformation: triggers at 1000 PP (once per battle) and lasts until 0 PP; −100 PP at the start of each turn;
// damage doesn't reduce HP but costs 5 PP per point. Its toggle carries the d100 Lewd / Violate (engine). Left as rule text:
// Penetration can't be interrupted, Lewd / Violate penalties removed
const CARNAL = "Carnal Mode active (Lewd/Violate d100, no Lewd/Violate penalties)";
const carnalOn = o => !!(o.c || {})[CARNAL];
function carnalOff(st, o, why) {
  (o.c = o.c || {})[CARNAL] = false;
  (st.log = st.log || []).unshift({ title: "Carnal Mode ended", body: why, turn: st.cur.turn, t: Date.now() });
}
REG("Carnal Mode Transformation", {
  order: 30,
  ppChange(st, o, before, now) {
    if (now >= 1000 && before < 1000 && !carnalOn(o) && !st.cur.carnalUsed) {
      st.cur.carnalUsed = 1;
      (o.c = o.c || {})[CARNAL] = true;
      (st.log = st.log || []).unshift({
        title: "Carnal Mode",
        body: "Triggered at 1000 PP",
        turn: st.cur.turn,
        t: Date.now()
      });
    } else if (carnalOn(o) && now <= 0) carnalOff(st, o, "0 PP");
  },
  turnStart(st, o, notes) {
    if (!carnalOn(o)) return;
    st.cur.pp = Math.max(0, (st.cur.pp | 0) - 100);
    notes.push("Carnal Mode: −100 PP");
    if (st.cur.pp <= 0) carnalOff(st, o, "0 PP");
  },
  damaged(st, o, r) {
    if (!carnalOn(o) || !(r.d > 0)) return r;
    const pp = 5 * r.d;
    st.cur.pp = Math.max(0, (st.cur.pp | 0) - pp);
    r.txt = (r.txt || "") + "Carnal Mode: no HP lost, −" + pp + " PP · ";
    r.d = 0;
    if (st.cur.pp <= 0) carnalOff(st, o, "0 PP");
    return r;
  },
  battleEnd(st, o) {
    delete st.cur.carnalUsed;
    if (carnalOn(o)) carnalOff(st, o, "battle ended");
  }
});
// Super Mode Transformation: the toggle carries the d100 and the doubling (engine); 0 AP on / off, one use per turn active, uses per
// battle 1 + 1 per 4 Levels (Enemies by category, Lowly 1 … Lord 5). Active: damage received halved, Status Effects removed and
// ignored, Sensitivity results' Mana loss / damage / penalties ignored. Ended: the Aftermath for as many turns as it was active,
// those results doubled. Left as rule text: the Extra Trait(s), enduring Attacks during Penetration
const SUPER = "Super Mode active (d100, ×2 rolls/BPD/SD/MR/AP)",
  SUPER_AFT = "Aftermath (halved)";
const superOn = o => !!(o.c || {})[SUPER],
  superAft = o => !!(o.c || {})[SUPER_AFT];
const superMax = st =>
  st.id.type === "Enemy" ? Math.max(1, CAT.indexOf(st.enemy.cat) + 1) : 1 + fl((st.lvl.level | 0) / 4);
function superEnd(st, o, why) {
  const n = st.cur.superTurns | 0;
  o.c[SUPER] = false;
  delete st.cur.superTurns;
  if (n > 0) {
    o.c[SUPER_AFT] = true;
    st.cur.superAft = n;
  }
  return "Super Mode ended (" + why + ")" + (n ? ": Aftermath for " + n + " turn" + (n > 1 ? "s" : "") : "");
}
REG("Super Mode Transformation", {
  order: 30,
  ability: {
    name: "Super Mode",
    toggle: () => {
      const o = recOf(ST, "Super Mode Transformation");
      return !!o && superOn(o);
    },
    ui: () =>
      `<span class="tiny muted">${(ST.cur.superUsed | 0) + " / " + superMax(ST)} uses this battle${ST.cur.superAft ? " · Aftermath " + ST.cur.superAft + " turn(s) left" : ""}</span>`,
    ok: () => {
      const o = recOf(ST, "Super Mode Transformation");
      return o && !superOn(o) && (ST.cur.superUsed | 0) >= superMax(ST) ? "No Super Mode uses left this battle" : "";
    },
    use: () => {
      const o = recOf(ST, "Super Mode Transformation");
      o.c = o.c || {};
      if (superOn(o)) return superEnd(ST, o, "by choice");
      o.c[SUPER] = true;
      o.c[SUPER_AFT] = false;
      delete ST.cur.superAft;
      ST.cur.superUsed = (ST.cur.superUsed | 0) + 1;
      ST.cur.superTurns = 1;
      const L = ST.status.map(x => x.name);
      ST.status = [];
      return (
        "Super Mode (use " +
        ST.cur.superUsed +
        " / " +
        superMax(ST) +
        ")" +
        (L.length ? ": " + L.join(", ") + " removed" : "")
      );
    }
  },
  // each further turn active is another use; out of uses it ends. The Aftermath counts down
  turnStart(st, o, notes) {
    o.c = o.c || {};
    if (superOn(o)) {
      if ((st.cur.superUsed | 0) >= superMax(st)) {
        notes.push(superEnd(st, o, "out of uses"));
        return;
      }
      st.cur.superUsed = (st.cur.superUsed | 0) + 1;
      st.cur.superTurns = (st.cur.superTurns | 0) + 1;
      notes.push("Super Mode: use " + st.cur.superUsed + " / " + superMax(st));
      return;
    }
    if (st.cur.superAft) {
      st.cur.superAft--;
      if (st.cur.superAft <= 0) {
        delete st.cur.superAft;
        o.c[SUPER_AFT] = false;
        notes.push("Super Mode Aftermath over");
      }
    }
  },
  damaged(st, o, r) {
    if (superOn(o) && r.d > 0) {
      r.d = fl(r.d / 2);
      r.txt += "Super Mode: halved · ";
    }
    return r;
  },
  immuneTest(st, o, n, b) {
    return superOn(o) && !!STATUS[b || n];
  },
  sensPre(st, o) {
    if (superOn(o)) {
      st.cur.manaX = 0;
      st.cur.sexDmgX = 0;
      st.cur.sensIgnore = 1;
    } else if (superAft(o)) {
      st.cur.manaX = (st.cur.manaX ?? 1) * 2;
      st.cur.sexDmgX = (st.cur.sexDmgX ?? 1) * 2;
      st.cur.barPenX = 1;
    }
  },
  battleEnd(st, o) {
    delete st.cur.superUsed;
    delete st.cur.superTurns;
    delete st.cur.superAft;
    if (o.c) {
      o.c[SUPER] = false;
      o.c[SUPER_AFT] = false;
    }
  }
});
// Chastity Barrier: rolled against a Violate or Curse Roll it always protects; equal or higher deals 5 True Damage to what made the
// Violate (the using part), lower degrades it one step (d100 → d75 → … → destroyed after five); repaired outside battle for 100 Mana a step
REG("Chastity Barrier", {
  order: 20,
  rules: { chastityBarrier: 1 },
  reaction: {
    when: p => ["VIO", "CUR"].includes(p.type) && chaDice() > 0,
    label: "Chastity Barrier",
    run: p => {
      const o = recOf(ST, "Chastity Barrier"),
        d = chaDice(),
        r = rnd(d);
      if (!o) return { txt: "" };
      if (ST.id.type === "Enemy" ? r > (p.total | 0) : r >= (p.total | 0)) {
        const A = tabOf(p.fromId);
        let x = "";
        if (A && p.type === "VIO") {
          trueHit(
            A,
            /Cock|Arm|Leg|Head|Tail|Tentacle/.test(p.using || "") ? p.using : "Main Body",
            5,
            "Chastity Barrier"
          );
          x = " · 5 True Damage to " + tabName(A) + "'s " + (p.using || "Main Body");
        }
        return { negate: 1, txt: "d" + d + " = " + r + " ≥ " + p.total + ": repelled" + x };
      }
      o.fails = (o.fails | 0) + 1;
      return {
        negate: 1,
        txt:
          "d" +
          d +
          " = " +
          r +
          " < " +
          p.total +
          ": repelled, but it degrades (" +
          (o.fails >= 5 ? "destroyed" : "now d" + [100, 75, 50, 25, 10][o.fails]) +
          ")"
      };
    }
  },
  ability: {
    name: "Repair Chastity Barrier",
    ok: () => {
      const o = recOf(ST, "Chastity Barrier"),
        f = o ? o.fails | 0 : 0;
      if (ST.cur.inBattle) return "Only outside battle";
      if (!f) return "Not degraded";
      if (f >= 5) return "Destroyed: it can't be repaired";
      return manaHave(ST) < f * 100 ? "Needs " + f * 100 + " Mana" : "";
    },
    use: () => {
      const o = recOf(ST, "Chastity Barrier"),
        f = o.fails | 0;
      manaSpend(ST, f * 100);
      o.fails = 0;
      return "Repaired for " + f * 100 + " Mana (back to d100)";
    }
  }
});
REG("Chosen Discipline", {
  order: 30,
  block(st, o) {
    const t = ST.roll.type || "";
    const ts = curTraitSpell(),
      sr = curSR();
    const phys = (t === "ATT" || (sr && !sr.spell && srKey(sr) === "ATT")) && !ts;
    if ((o.tier | 0) === 0 && rollIsSpell() && !mechPowered(st))
      return ["Chosen Discipline", "Physical: Spells are disabled"];
    /* Full Mech with a Power Source: Spells allowed */ if ((o.tier | 0) === 1 && phys)
      return ["Chosen Discipline", "Magic: Physical Attacks are disabled"];
  }
});
REG("Dedicated Warrior", {
  rules: { dwUpgrades: 1, gemTransfer: 1 },
  advanced: {
    init(o, e) {
      const k = o.k || {};
      const b = {};
      DW_BUY.forEach(([key], j) => {
        const idx = [0, 2, 3, 4][j];
        b[key] = { MM: k[idx] | 0, MR: k[idx + 5] | 0 };
      });
      o.adv.buy = b;
      o.adv.roll = { ATT: { MM: k[1] | 0, MR: k[6] | 0 } };
    },
    totals(A) {
      let mm = 0,
        mr = 0;
      DW_BUY.forEach(([key, , cm, cr]) => {
        const x = (A.buy || {})[key] || {};
        mm += (x.MM | 0) * cm;
        mr += (x.MR | 0) * cr;
      });
      for (const r in A.roll || {}) {
        const x = A.roll[r];
        mm += (x.MM | 0) * DW_ROLL[0];
        mr += (x.MR | 0) * DW_ROLL[1];
      }
      return { mm, mr };
    },
    contrib(o, e, X) {
      const A = advOf(o, e);
      DW_BUY.forEach(([key, lab]) => {
        const x = (A.buy || {})[key] || {};
        const n = (x.MM | 0) + (x.MR | 0);
        if (n) X.add(key, n, e.n + " · bought " + lab);
      });
      for (const r in A.roll || {}) {
        const x = A.roll[r];
        const n = (x.MM | 0) + (x.MR | 0);
        if (n) X.add(r, n, e.n + " · bought Roll Bonus");
      }
      const t = this.totals(A);
      if (t.mm) X.add("MM", -t.mm, e.n + " · exchanged Mana");
      if (t.mr) X.add("MR", -t.mr, e.n + " · exchanged MR");
    },
    chips(o, e) {
      const A = advOf(o, e),
        t = this.totals(A);
      return t.mm || t.mr
        ? `<span class="chip neg">MM −${t.mm}</span><span class="chip neg">MR −${t.mr}</span>`
        : `<span class="chip">Nothing bought yet</span>`;
    },
    raw(o, e) {
      const A = advOf(o, e),
        L = [];
      DW_BUY.forEach(([k, lab]) => {
        const x = (A.buy || {})[k] || {};
        const n = (x.MM | 0) + (x.MR | 0);
        if (n) L.push("   +" + n + " " + lab);
      });
      for (const r in A.roll || {}) {
        const n = (A.roll[r].MM | 0) + (A.roll[r].MR | 0);
        if (n) L.push("   +" + n + " " + RNAME[r]);
      }
      return L;
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      A.buy = A.buy || {};
      A.roll = A.roll || {};
      const t = this.totals(A);
      let h = `<div class="small muted" style="margin-bottom:6px">Exchange Max Mana (MM) or Mana Recovery (MR) for permanent bonuses. This character can't spend Mana.</div>
     <div class="grid g2"><div><div class="tw"><table><tr><th>Bonus</th><th class="num">Cost each</th><th class="num">With MM</th><th class="num">With MR</th><th class="num">Total</th></tr>
     ${DW_BUY.map(([k, lab, cm, cr, lim]) => {
       const x = A.buy[k] || {};
       return `<tr><td>+1 ${lab}</td><td class="num tiny">${cm} MM<br>${cr} MR</td><td class="num">${num(`chars.${i}.adv.buy.${k}.MM`, x.MM | 0, "s", `min="0" max="${lim}"`)}</td><td class="num">${num(`chars.${i}.adv.buy.${k}.MR`, x.MR | 0, "s", `min="0" max="${lim}"`)}</td><td class="num"><b>+${(x.MM | 0) + (x.MR | 0)}</b></td></tr>`;
     }).join("")}</table></div></div>
     <div><div class="tw"><table><tr><th>Roll Bonus <span class="tiny muted">(${DW_ROLL[0]} MM or ${DW_ROLL[1]} MR each)</span></th><th class="num">With MM</th><th class="num">With MR</th><th class="num">Total</th></tr>
     ${ADV_ROLLS.map(([r, lab]) => {
       const x = A.roll[r] || {};
       return `<tr><td>${lab}</td><td class="num">${num(`chars.${i}.adv.roll.${r}.MM`, x.MM | 0, "s", 'min="0"')}</td><td class="num">${num(`chars.${i}.adv.roll.${r}.MR`, x.MR | 0, "s", 'min="0"')}</td><td class="num"><b>+${(x.MM | 0) + (x.MR | 0)}</b></td></tr>`;
     }).join("")}</table></div></div></div>
     <div class="small" style="margin-top:6px">Spent: <b>${t.mm}</b> MM · <b>${t.mr}</b> MR → Max Mana now <b>${C.stats.MM}</b>, MR <b>${C.stats.MR}</b>${C.stats.MM < 0 || C.stats.MR < 0 ? ' <span class="warnline">⚠ spent more than the character has</span>' : ""}</div>`;
      return h;
    }
  }
});
function imbalanceOf(st) {
  const o = recOf(st, "Elemental Imbalance");
  const P = (o && o.pairs) || [];
  return { res: P.map(p => p.res), vul: P.map(p => p.vul) };
}
REG("Demonic", {
  order: 30,
  // Sacratus damage against them doubled, Curse Rolls against them halved
  elemTaken(st, o, el) {
    if (el === "Sacratus") return { x: 2, dmgOnly: 1, txt: "Demonic: Sacratus ×2" };
  },
  targeted(st, o, P) {
    if (P.type === "CUR") {
      P.total = fl((P.total | 0) / 2);
      P.label += " (½ against Demonic)";
    }
  },
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here)
  boosts: {
    grant: ["Malignus"],
    traits: {
      "Malignus": "Automatically given. Rolls with Malignus are doubled if taken again.",
      "Hypnotic Suggestion": "Suggestions can apply to all opponents within a group.",
      "Honeyed Words": "Can be applied to all opponents within a group.",
      "Hypnagogic Tone": "Can be applied to all opponents within a group.",
      "Help Me": "Can be applied to all opponents within a group.",
      "Hibernate": "Resistance Roll thresholds raised by 10.",
      "Heart Knight": "Spell Tier cost lowered to Major.",
      "Heartthrob": "Can affect Near and Far opponents.",
      "Heroine Fallen": "Mindbreak automatically converts Heroines.",
      "Curse Sight":
        "Trigger the Forced Activation Effect of one Curse for 0 AP with their gaze, once per character per turn. Opponents can prevent it with a Resistance Roll against the Curse's Strength.",
      "Malicious Gift": "Target an opponent's item with a Curse Roll and embed it with a Curse Trait.",
      "Twice Blight": "Can afflict a third Curse on the opponent or item.",
      "Clingy Miasma": "Opponents must make three simultaneous successful Resistance Rolls.",
      "Infection": "Affects all Near and Far opponents.",
      "Delayed Disaster": "Zero action cost.",
      "Pestilence": "Allies are not affected.",
      "Profane Article": "Decreased to −5 Corruption per use.",
      "A Little Beastly": "+2 Lewd & Violate per Bestial Characteristic gained by Animalistic.",
      "Mutual Feelings": "All rolls for Far and Distant opponents get −10 as long as they are not Near any opponents.",
      "Egg Nuke": "Damage is doubled.",
      "Autosuggestion": "Two Autosuggestions can be issued per turn.",
      "Glutton": "Halve all Cum penalties instead of doubling (rounded down).",
      "Mating Bond": "The affected opponent deals double damage.",
      "Desperate Strength": "Both Escape and Struggle Rolls are doubled.",
      "Cocky Bitch": "+1 Physical Attack or Spell AP with Cock. Disabled while the Cock is penetrating.",
      "Overflowing Confidence": "Double MR bonus.",
      "Flasher": "Can be used twice per Battle.",
      "Pitiable": "Can affect a group of opponents for 1 AP per turn.",
      "Milk Drink": "Removes one Status Effect per 80 HP or Mana gained.",
      "Rebellious Brat": "All penalties and bonuses from Lesser are doubled.",
      "Freedom": "Bonuses improved from +2 to +4.",
      "Spank Material": "Can compel all Near and Far opponents to masturbate.",
      "Positive Reinforcement": "+2 AP to all Near allies.",
      "Spaced Out":
        "Anything that triggers on an Orgasm can be ignored with a successful Resistance Roll against the attack's Strength.",
      "Charm": "Freely activate or deactivate the Pheromone Curse for 1 action.",
      "White Vampire": "All roll penalties related to Receptacle no longer apply.",
      "Alt-Ego": "Personality can be switched as a Reactionary action.",
      "Mana Overflow": "MR tripled with a successful Resistance Roll against Sensitivity.",
      "Reverse Flow": "All penalties and bonuses from Siphoning are doubled.",
      "Obedience Reward": "All penalties and bonuses from Slave are doubled.",
      "Fatal Obsession":
        "Can manifest a Cursed Chain to stop the opponent who activated Chained from becoming Far or Distant.",
      "Info Seducer": "Double damage and rolls.",
      "Hardcore Masochism": "All penalties and bonuses from Suffer are doubled.",
      "Premonition Of Perversion": "Roll penalties from Sway are reduced to −5.",
      "Compensation": "The opponent must pay 10 HP for every Task given to the character.",
      "Power Word": "All MR and MM bonuses are doubled.",
      "Slutty Upgrade":
        "Freely change Body Attributes afflicted by Vibrancy (General / Upper / Lower) for 0 AP. HP/MM changes affect the max; raising doesn't restore, lowering removes the excess.",
      "Feel The Love": "+50 MR per successful Resistance Roll against Violove.",
      "Blue Balled": "Can prevent any Near or Far opponent from ejaculating anywhere but inside her Pussy."
    },
    ban: [
      ["Sacratus", e => e.n === "Sacratus"],
      ["Sanitization Traits", e => e.g === "Sanitization"],
      ["Blessing Traits", e => e.g === "Blessing Traits"]
    ],
    banUnless: "Silver Heart"
  }
});
// Draconic Spirit: Breath (20 + 20 × AP spent, every character in a group, every body part, once per turn with a turn's cooldown,
// Malignus: the damage becomes a one-use Curse bonus), Debilitating Roar (the 4th talent), the weaknesses (tier2)
const DRAKE_TAL = [
  "Scaly Defense",
  "Reptilian Strength",
  "Mythical Might",
  "Debilitating Roar",
  "Rapid Breath",
  "Power Breath",
  "Long Distant"
];
const drakeTal = st => {
    const o = recOf(st, "Draconic Spirit");
    return o ? DRAKE_TAL[o.tier | 0] : "";
  },
  drakeWeak = st => {
    const o = recOf(st, "Draconic Spirit");
    return o ? o.tier2 | 0 : 0;
  };
const mouthShut = () => ((ST.pen.Oral | 0) > 0 ? "Mouth is penetrated" : "");
REG("Draconic Spirit", {
  order: 20,
  special: {
    roll: "ATT",
    label: "Breath",
    aoe: "group",
    anyRange: 1,
    noAP: 1,
    once: "turn",
    ok: () => {
      const m = mouthShut();
      if (m) return m;
      if (ST.cur.breathTurn | 0 && ST.cur.turn <= (ST.cur.breathTurn | 0) + 1)
        return "Breath is cooling down (again on turn " + ((ST.cur.breathTurn | 0) + 2) + ")";
      const g = ENC.groups.find(x => x.id === ST.roll.vsGroup);
      const far =
        g &&
        g.members
          .map(tabOf)
          .filter(Boolean)
          .find(t => rangeBetween(ST, t) === "Distant");
      return far && drakeTal(ST) !== "Long Distant" ? "Distant groups need the Long Distant talent" : "";
    },
    ui: () => `<div><label>AP into Breath</label>${num("roll.breathAP", ST.roll.breathAP | 0, "s", "min=0")}</div>`,
    dmg: () => {
      const n = Math.min(ST.roll.breathAP | 0, ST.cur.ap | 0);
      let d = 20 + 20 * n;
      if (drakeTal(ST) === "Rapid Breath") d = fl(d / 4);
      if (drakeTal(ST) === "Power Breath") d *= 3;
      return (ST.roll.imbue || []).includes("Malignus") ? 0 : d;
    },
    after: () => {
      const n = Math.min(ST.roll.breathAP | 0, ST.cur.ap | 0);
      if (auto("abilityCost")) ST.cur.ap -= n;
      ST.cur.breathTurn = ST.cur.turn;
      if ((ST.roll.imbue || []).includes("Malignus")) {
        const d = 20 + 20 * n;
        addEffect(ST, {
          name: "Malignus Breath",
          src: "Draconic Spirit",
          mods: { CUR: d },
          next: true,
          note: "+" + d + " to the next Curse Roll"
        });
      }
    }
  },
  // Breath reaches every body part; Rapid / Power Breath change the roll (twice / halved)
  send(st, o, P, t) {
    if ((o.tier2 | 0) === 3 && (st.lvl.level | 0) < 9 && P.bot && OFFR.concat(["SPELL"]).includes(P.type)) {
      P.total = 0;
      P.label += " (Inexperienced: a bottom-20% roll fails)";
    } // Inexperienced, Offensive side
    if (P.sr !== "Draconic Spirit" || !t) return;
    P.multiParts = computeFor(t).parts.map(x => x.n);
  },
  raw(st, o, r, dice, type) {
    if ((st.roll.type || "") !== "SR:Draconic Spirit") return;
    if (drakeTal(st) === "Power Breath") return [fl(r / 2), "Power Breath: roll halved"];
    if (drakeTal(st) === "Rapid Breath") {
      const r2 = rnd(dice);
      return [Math.max(r, r2), "Rapid Breath: rolled twice (" + r + ", " + r2 + ")"];
    }
  },
  // Debilitating Roar (0 AP, once per turn): an Attack Roll at every Near character; landed (not resisted with Struggle / Resistance), they can't spend AP for 1 turn
  ability: {
    name: "Debilitating Roar",
    once: "turn",
    ok: () => (drakeTal(ST) !== "Debilitating Roar" ? "Needs the Debilitating Roar talent" : mouthShut()),
    use: () => {
      const r = rollTotal(ST, "ATT"),
        L = TABS.filter(t => t !== ST && (megaphoneOn(ST) || rangeBetween(ST, t) === "Near"));
      L.forEach(t =>
        pushIncoming(t, ST, {
          type: "ATT",
          label: "Debilitating Roar",
          total: r.total,
          dmg: 0,
          def: ["STR", "RES"],
          landBy: "Draconic Spirit"
        })
      );
      return "Attack Roll " + r.total + " sent at " + (L.map(tabName).join(", ") || "no one");
    }
  },
  spellLand(p) {
    addEffect(ST, {
      name: "Debilitating Roar",
      src: p.from,
      turns: 1,
      dis: OFFR.concat(["EVA", "ESC", "STR", "BAR"]),
      note: "Can't spend AP for 1 turn"
    });
    return "Debilitating Roar: no AP for 1 turn";
  },
  // weaknesses: Western / Eastern Origins (damage from Blessed / Damned ×2), Weak Spot (damage ×2 from a top-20% roll), Inexperienced
  // (a bottom-20% roll fails, below Level 9), Hubris (EP halved)
  damaged(st, o, r, p) {
    const w = o.tier2 | 0,
      A = p && tabOf(p.fromId);
    if (!(r.d > 0)) return r;
    if ((w === 1 || w === 2) && A && computeFor(A).stage === (w === 1 ? "Blessed" : "Damned")) {
      r.d *= 2;
      r.txt += (w === 1 ? "Western" : "Eastern") + " Origins ×2 · ";
    }
    if (w === 5 && p.top) {
      r.d *= 2;
      r.txt += "Weak Spot ×2 · ";
    }
    return r;
  },
  defendResult(st, o, win, p, k, lc) {
    return (o.tier2 | 0) === 3 && (st.lvl.level | 0) < 9 && lc && lc.bot ? false : win;
  },
  epGain(st, o, n) {
    return (o.tier2 | 0) === 4 ? fl(n / 2) : n;
  },
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here)
  boosts: {
    traits: {
      "Wondrous Wings": "One additional Evasion Roll. Suffer −50 Evasion when the wings are lost.",
      "Prehensile Tail":
        "Physical: can inflict Knock Down with the Tail. Spell: +20% chance for Elemental Status Effects.",
      "Animal Ears": "Super heightened awareness: one additional Evasion Roll.",
      "Horny": "All Physical Attacks with their Horn deal double damage.",
      "Nosey Snout": "Avatar, Metallic Frame, R.A.P.E and Apparition characters are not immune to their nose.",
      "Beast Tongue": "All Elemental Combat Spells cast with their Tongue deal double damage.",
      "Sharp Fangs": "A Grapple with Fangs can't be freed with an Escape Roll.",
      "Dangerous Claws": "All Physical Attacks with their Claws deal double damage.",
      "Fuzzy Fluff": { t: "Can choose two effects (pick the second one below).", second: 1 },
      "Shiny Scales": { t: "Can choose two effects (pick the second one below).", second: 1 },
      "Plushy Plumage": { t: "Can choose two effects (pick the second one below).", second: 1 },
      "Slippery Slime": { t: "Can choose two effects (pick the second one below).", second: 1 },
      "Serpentine Creature": "Mana cost for Motokinesis Traits is lowered by one Spell Tier."
    }
  }
});
REG("Early Sacrifice Exchange", {
  rules: { earlySacrifice: 1 }
});
REG("Elemental Affinity", {
  order: 5,
  orders: { imbueCost: 5.01 },
  // only its own Elemental can be imbued
  imbueAllow(st, o, ok, n) {
    return ok && n.split(":")[0].trim() === IMB_ELEM[o.tier | 0];
  },
  // a Spell imbued with its Elemental costs half the Mana
  manaCost(st, o, v, c, spell) {
    const el = IMB_ELEM[o.tier | 0];
    return spell && el !== "Malignus" && (st.roll.imbue || []).some(n => n.split(":")[0].trim() === el) ? fl(v / 2) : v;
  },
  // imbuing its Elemental costs 1 AP
  imbueCost(st, o, c, n) {
    return IMB_ELEM[o.tier | 0] === n.split(":")[0] ? Math.min(c, 1) : c;
  },
  // double damage with their Elemental, immune to Offensive Rolls with it; Malignus instead: Curse Rolls with a d100
  damageX(st, o, imb) {
    const el = IMB_ELEM[o.tier | 0];
    if (el !== "Malignus" && (imb || []).some(n => n.split(":")[0].trim() === el))
      return { x: 2, txt: "Elemental Affinity: " + el + " ×2" };
  },
  elemTaken(st, o, el) {
    if (el === IMB_ELEM[o.tier | 0] && el !== "Malignus") return { x: 0, txt: "Elemental Affinity: " + el + " immune" };
  },
  dice(st, o, D) {
    if (IMB_ELEM[o.tier | 0] === "Malignus") D.CUR = 100;
  }
});
REG("Elemental Imbalance", {
  order: 30,
  // halves / doubles by its pairs, used by them and against them
  damageX(st, o, imb) {
    const els = [...new Set((imb || []).map(elemOf))];
    if (!els.length) return;
    const ib = imbalanceOf(st);
    let x = 1;
    const t = [];
    els.forEach(el => {
      if (ib.res.includes(el)) {
        x /= 2;
        t.push(el + " Resistance ½");
      }
      if (ib.vul.includes(el)) {
        x *= 2;
        t.push(el + " Vulnerability ×2");
      }
    });
    return t.length ? { x, txt: t.join(" · ") } : undefined;
  },
  damaged(st, o, r, p) {
    const els = [...new Set((p.imbue || []).map(elemOf))];
    if (els.length && r.d > 0) {
      const ib = imbalanceOf(st);
      els.forEach(el => {
        if (ib.res.includes(el)) {
          r.d = fl(r.d / 2);
          r.txt += el + " Resistance ½ · ";
        }
        if (ib.vul.includes(el)) {
          r.d *= 2;
          r.txt += el + " Vulnerability ×2 · ";
        }
      });
    }
    return r;
  },
  ability: {
    ui: () => {
      const o = recOf(ST, "Elemental Imbalance");
      const P = (o && o.pairs) || [];
      return (
        `<span class="tiny">${P.length ? esc(P.map(p => p.res + " ½ / " + p.vul + " ×2").join(" · ")) : "no pairs"}</span>` +
        sel(
          "",
          IMB_ELEM.map(e => [e, "Resist " + e]),
          "",
          'class="abil-in" data-in="k" style="width:auto"'
        ) +
        sel(
          "",
          IMB_ELEM.map(e => [e, "Vulnerable " + e]),
          IMB_ELEM[1],
          'class="abil-in" data-in="r" style="width:auto"'
        )
      );
    },
    use: i => {
      const o = recOf(ST, "Elemental Imbalance");
      if (!o) return false;
      o.pairs = o.pairs || [];
      const used = new Set(o.pairs.flatMap(p => [p.res, p.vul]));
      const ex = o.pairs.findIndex(p => p.res === i.k);
      if (ex >= 0) {
        o.pairs.splice(ex, 1);
        return i.k + " pair removed";
      }
      if (i.k === i.r || used.has(i.k) || used.has(i.r)) {
        note("Each Elemental can be in only one pair.");
        return false;
      }
      {
        const imm = [i.k, i.r].find(el => regFire("elemTaken", ST, el, {}).some(v => v && v.x === 0));
        if (imm) {
          note("They are immune to " + imm + ": it can't be a Resistance or Vulnerability.");
          return false;
        }
      }
      if (o.pairs.length >= 4) {
        note("Four pairs at most.");
        return false;
      }
      o.pairs.push({ res: i.k, vul: i.r });
      o.v = o.pairs.length;
      return "Resistant to " + i.k + " (½), Vulnerable to " + i.r + " (×2)";
    }
  }
});
// Energy Blast: a burst of raw Mana for 20 Mana, any range, 2 damage +2 for each compatible Trait / Characteristic they
// have, and each of them applies its own effect: their damage multipliers (Full Force, Prodigious Spellslinger, Super Mode
// …: × / ÷ on PD or SD from those entries, multipliers add), Armor Piercing Blow ×2 and Overcharged ×1.5 in the top 20%,
// Body Sacrifice's extra damage; roll effects (Feint, Lock On, No Need for Spells, Weapon Mastery, the imbues, Elemental
// Boost / Affinity, Anima) come through the Attack Roll itself. Left as rule text: the Charge / Rapid / Power / Dense
// casting modes (and Rapid Fire / Power Bomb / Whirlwind Dance with them)
const EB_COMPAT = [
  "Whirlwind Dance",
  "No Need for Spells",
  "Weapon Mastery",
  "Full Force",
  "Armor Piercing Blow",
  "Feint",
  "Quick Strike",
  "Lock On",
  "Body Sacrifice",
  "Rapid Fire",
  "Power Bomb",
  "Overcharged",
  "Fulgur: Pure",
  "Incendium: Pure",
  "Glacialis: Pure",
  "Terra: Pure",
  "Ventus: Pure",
  "Nympha: Pure",
  "Tri Elemental Mastery",
  "Sacratus",
  "Malignus",
  "Yin Yang Mastery",
  "True Elemental Mastery",
  "Elemental Boost",
  "Anima",
  "Prodigious Spellslinger",
  "Elemental Affinity",
  "Magical Girl Transformation",
  "Super Mode Transformation",
  "Transformative Mech Suit"
];
// casting modes: Mana and the roll / damage factors (Charge is the ability below)
const EB_MODES = { Normal: [1, 1, 1], Rapid: [0.5, 2, 0.25], Power: [2, 0.5, 3], Dense: [3, 1, 1] };
const ebMode = () => (EB_MODES[ST.roll.ebMode] ? ST.roll.ebMode : "Normal");
const ebCost = m => manaAdj(fl(20 * (m === "Charge" ? 0.25 : EB_MODES[m || ebMode()][0])), true);
function ebDamage(x) {
  const own = EB_COMPAT.filter(n => hasName(ST, n)),
    txt = [];
  let d = 2 + 2 * own.length;
  let mul = 0,
    div = 0;
  C.contrib
    .filter(
      c =>
        (c.k === "PD" || c.k === "SD") && (c.op === "*" || c.op === "/") && own.some(n => String(c.src).startsWith(n))
    )
    .forEach(c => {
      if (c.op === "*") mul += c.v;
      else div += c.v;
      txt.push(c.src + " " + (c.op === "*" ? "×" : "÷") + c.v);
    });
  const f = (mul || 1) / (div || 1);
  if (f !== 1) d = fl(d * f);
  if (auto("dmgRules") && x.top && own.includes("Armor Piercing Blow")) {
    d *= 2;
    txt.push("Armor Piercing Blow ×2");
  }
  const ocB = regBoost(ST, "overchargeTop40"),
    ocTop = ocB ? x.raw >= x.dice - fl(x.dice * 0.4) + 1 : x.top;
  if (auto("dmgRules") && ocTop && own.includes("Overcharged")) {
    d = Math.ceil(d * 1.5);
    txt.push("Overcharged ×1.5");
  }
  const sac = ST.cur.sacrifice | 0;
  if (sac && own.includes("Body Sacrifice")) {
    d += sac;
    txt.push("+" + sac + " Body Sacrifice");
    delete ST.cur.sacrifice;
  }
  {
    const m = x.mode || ebMode(),
      f = (EB_MODES[m] || EB_MODES.Normal)[2];
    if (f !== 1) {
      d = fl(d * f);
      txt.push(m + " ×" + (f < 1 ? "¼" : f));
    }
  }
  ST.cur.ebTxt =
    (own.length ? own.length + " compatible (+" + 2 * own.length + ")" : "no compatible entries") +
    (txt.length ? " · " + txt.join(" · ") : "");
  return d;
}
REG("Energy Blast", {
  magicPierce: true,
  order: 20,
  special: {
    roll: "ATT",
    anyRange: 1,
    ok: () => (manaHave(ST) < ebCost() ? "Needs " + ebCost() + " Mana" : ""),
    dmg: ebDamage,
    after: () => {
      const c = ebCost();
      manaSpend(ST, c);
      log("Energy Blast", ebMode() + " · " + (ST.cur.ebTxt || "") + " · −" + c + " Mana");
      delete ST.cur.ebTxt;
    },
    label: "Energy Blast",
    note: "20 Mana · 2 damage +2 per compatible Trait / Characteristic, with their effects"
  },
  rules: { gemTransfer: 1 },
  rollUI(st, o, rtype, ts, R) {
    if (rtype === "SR:Energy Blast")
      return `<div><label>Casting mode</label>${sel(
        "roll.ebMode",
        Object.keys(EB_MODES).map(m => [m, m + " (" + ebCost(m) + " Mana)"]),
        ebMode()
      )}</div>`;
  },
  // Rapid: roll ×2; Power: roll ÷2
  raw(st, o, r, dice, type) {
    if (st.roll.type !== "SR:Energy Blast") return;
    const m = ebMode(),
      f = EB_MODES[m][1];
    if (f !== 1) return [fl(r * f), m + ": roll " + (f > 1 ? "×2" : "÷2")];
  },
  // Dense: every body part with one roll against the Main Body (equipped Items' damage is by hand)
  send(st, o, P, t, info) {
    if (info.sr && info.sr.name === "Energy Blast" && ebMode() === "Dense" && t) {
      P.multiParts = computeFor(t).parts.map(x => x.n);
      P.label += " (Dense: every body part)";
    }
  },
  // Charge: 1 AP and a quarter of the Mana, the Blast's damage goes to the next Attack of them or an ally
  ability: {
    cost: { AP: 1 },
    ok: () => (manaHave(ST) < ebCost("Charge") ? "Needs " + ebCost("Charge") + " Mana" : ""),
    ui: () => pickTab([ST].concat(allies()), "who gets the Charge"),
    use: i => {
      const t = tabOf(i.t) || ST,
        d = ebDamage({ top: false, raw: 0, dice: 100, mode: "Normal" }),
        c = ebCost("Charge");
      delete ST.cur.ebTxt;
      const r = chargeAdd(t, d, "Energy Blast Charge (" + tabName(ST) + ")");
      if (!r) return false;
      manaSpend(ST, c);
      return r + " · −" + c + " Mana";
    }
  }
});
REG("Fundamental Force Imbalance", {
  advanced: {
    init(o, e) {
      const keys = ["PR", "MR", "VR", "PV", "MV", "VV"];
      o.adv.rows = keys.map((k, j) => ({ b: k, p: k, n: (o.k || {})[j] | 0 })).filter(r => r.n);
    },
    contrib(o, e, X) {
      (advOf(o, e).rows || []).forEach(r => {
        const n = r.n | 0;
        if (!n || !FFI[r.b] || !FFI[r.p]) return;
        for (const k in FFI[r.b][2])
          X.add(k, FFI[r.b][2][k] * n, e.n + " · " + ffiName(r.b) + " bonus (" + n + " pts)");
        for (const k in FFI[r.p][4])
          X.add(k, FFI[r.p][4][k] * n, e.n + " · " + ffiName(r.p) + " penalty (" + n + " pts)");
      });
    },
    chips(o, e) {
      const c = ffiCheck(ST, advOf(o, e).rows || []);
      return (
        `<span class="chip">${c.tot}/200 points</span>` +
        (c.w.length ? `<span class="chip neg">⚠ ${c.w.length} issue${c.w.length > 1 ? "s" : ""}</span>` : "")
      );
    },
    raw(o, e) {
      return (advOf(o, e).rows || [])
        .filter(r => r.n)
        .map(r => "   " + r.n + " pts: " + FFI[r.b][3] + " / " + FFI[r.p][5]);
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      const rows = A.rows || (A.rows = []);
      const c = ffiCheck(ST, rows);
      const bOpts = Object.keys(FFI).map(k => [k, ffiName(k) + ": " + FFI[k][3]]),
        pOpts = Object.keys(FFI).map(k => [k, ffiName(k) + ": " + FFI[k][5]]);
      return `<div class="small muted" style="margin-bottom:6px">Each point raises both the chosen Bonus and Penalty. They may come from different forces, but a force can't be both Resilient and Vulnerable. Max 200 points in total and 100 per force.</div>
     ${rows.length ? `<div class="tw"><table><tr><th>Bonus</th><th>Penalty</th><th class="num">Points</th><th>Effect</th><th></th></tr>${rows.map((r, j) => `<tr><td>${sel(`chars.${i}.adv.rows.${j}.b`, bOpts, r.b)}</td><td>${sel(`chars.${i}.adv.rows.${j}.p`, pOpts, r.p)}</td><td class="num">${num(`chars.${i}.adv.rows.${j}.n`, r.n | 0, "s", 'min="0" max="100"')}</td><td class="small">${chipsFor(Object.fromEntries(Object.entries(FFI[r.b][2]).map(([k, v]) => [k, v * (r.n | 0)])))}${chipsFor(Object.fromEntries(Object.entries(FFI[r.p][4]).map(([k, v]) => [k, v * (r.n | 0)])))}</td><td><button class="sm danger" data-a="ffiRm" data-i="${i}" data-j="${j}">✕</button></td></tr>`).join("")}</table></div>` : `<div class="muted small">No points spent yet.</div>`}
     <div class="flex small" style="margin-top:6px"><button class="sm" data-a="ffiAdd" data-i="${i}">+ Add a Bonus / Penalty pair</button><span><b>${c.tot}</b>/200 points</span>${Object.keys(
       c.force
     )
       .map(f => `<span>${f} ${c.force[f]}/100</span>`)
       .join("")}</div>
     ${c.w.map(w => `<div class="warnline">⚠ ${esc(w)}</div>`).join("")}
     <div class="small muted" style="margin-top:4px">Damage Negation and extra damage received show in the Combat Dashboard's Damage card.</div>`;
    }
  }
});
// Main Body HP is infinite (every part with Undead): damage is counted, not taken. Two of the six conditions knock them out.
const IMM_COND = {
  ap: "AP reduced to 0",
  pp: "1000 PP",
  org: "three Orgasms in one turn",
  head: "a successful Attack on the Head",
  conc: "Concussed",
  dmg: "damage of at least their Max Total HP to the Main Body / Head in one turn"
};
function immTurn(st) {
  const K = (st.cur.immK = st.cur.immK || { c: {} });
  if (K.turn !== st.cur.turn) {
    K.turn = st.cur.turn;
    K.dmg = 0;
    K.org = 0;
  }
  return K;
}
function immMark(st, c) {
  if (!hasName(st, "Immortal") || hasName(st, "Avatar") || !st.cur.inBattle) return "";
  const K = immTurn(st);
  if (K.c[c]) return "";
  K.c[c] = 1;
  const n = Object.keys(K.c);
  if (n.length >= 2 && !K.out) {
    K.out = 1;
    addEffect(st, {
      name: "Knocked Unconscious",
      src: "Immortal",
      dis: ALL_ROLLS.slice(),
      flags: { battleOnly: 1, unconscious: 1 },
      note: "Immortal knocked out: " + n.map(k => IMM_COND[k]).join(" + ")
    });
    (st.log = st.log || []).unshift({
      title: "Knocked Unconscious",
      body: n.map(k => IMM_COND[k]).join(" + "),
      turn: st.cur.turn,
      t: Date.now()
    });
    return " · " + tabName(st) + " is Knocked Unconscious";
  }
  (st.log = st.log || []).unshift({
    title: "Immortal",
    body: "Knock-out condition: " + IMM_COND[c] + " (" + n.length + " of 2)",
    turn: st.cur.turn,
    t: Date.now()
  });
  return "";
}
function immDamage(st, part, d) {
  if (!(part === "Main Body" || part === "Head") || d <= 0) return "";
  const K = immTurn(st);
  K.dmg += d;
  const c = computeFor(st),
    tot = c.parts.reduce((t, p) => t + (c.maxOf(p.n) | 0), 0);
  return K.dmg >= Math.max(1, tot) ? immMark(st, "dmg") : "";
} // Max Total HP with the Immutable parts at their battle-start Max
REG("Habitual Defense", {
  order: 20,
  rules: { armorLight: 1 },
  armorDN(st, o, d) {
    if (!d) return d;
    const t = armorTotal(st),
      m =
        (t >= 420 ? 1 : t >= 210 ? 2 : t >= 105 ? 3 : 4) +
        ["Chest", "Stomach", "Genitalia", "Ass"].filter(
          cp => !armorPieces(st).some(c => c.parts[cp] && effCd(c, cp) > 0)
        ).length;
    return d * m;
  },
  damaged(st, o, r, p, part) {
    const L = ARMOR_COVER[part] || [];
    if (r.d > 0 && armorPieces(st).some(c => L.some(cp => c.parts[cp] && effCd(c, cp) <= 0))) {
      r.d *= 2;
      r.txt += "Habitual Defense: destroyed armor ×2 · ";
    }
    return r;
  }
});
REG("Hard Worker", {
  rules: { halfTraits: 1, doubleEP: 1 }
});
REG("Henshin A Go Go Baby!", {
  rules: { henshin: 1 }
});
REG("Holy", {
  order: 30,
  // Sacratus damage against them halved, Curse Rolls against them doubled, positive Corruption gained doubled
  corrGainX(st, o, x) {
    return x * 2;
  },
  elemTaken(st, o, el) {
    if (el === "Sacratus") return { x: 0.5, dmgOnly: 1, txt: "Holy: Sacratus ½" };
  },
  targeted(st, o, P) {
    if (P.type === "CUR") {
      P.total = (P.total | 0) * 2;
      P.label += " (×2 against Holy)";
    }
  },
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here)
  boosts: {
    grant: ["Sacratus"],
    traits: {
      "Sacratus": "Automatically given. Additional damage from Sacratus is doubled if taken again.",
      "Cleanse": "No Mana cost.",
      "Purify": "Minor Mana cost.",
      "Stillness": "Moderate Mana cost.",
      "Purge": "Double Pleasure reduction.",
      "Exonerate": "Major Mana cost.",
      "Contraceptive Magic": "Protection against two Impregnations.",
      "Innocence": "Increased to −20 Corruption.",
      "Divine Healer": "Vitakinesis Spells are lowered by one tier; lowering a Minor Spell makes it cost 0 Mana.",
      "Truly Heavenly": "True Damage bonus increased from +2 to +4.",
      "Miraculous Gift": "Can target items outside those in their inventory.",
      "Generous Split": "Blessing Strength is not split between the two.",
      "Blissful Soul": "The original strength of the Chaste Blessing is completely restored.",
      "Radiance": "Affects all Near and Far allies.",
      "Forbearance": "Increased to 100 Blessing Strength.",
      "Brilliant Light": "Range increased to all Near and Far characters.",
      "Sanctified Article": "Decreased to +5 Corruption per use.",
      "Godly": "Immunity to True Damage.",
      "Soul Searching": "HP and Mana are restored by half (rounded down) of their max.",
      "Panacea": "Miracle Egg can remove one Curse. The character must be willing.",
      "Entwined Lives":
        "If only the character or partner has met their Defeat Condition and 3 turns pass without the other reaching theirs, all their HP is restored.",
      "Quick Prayer": "Long Rests reduce their CM by −10.",
      "Unsullied Body": "Protection extends to ingesting Semen or Milk.",
      "Refined Gold": "Soul Fragments created from them keep the Improved version of their Soul Characteristics.",
      "Adrenaline Rush": "Lasts 3 turns.",
      "Preserved Form": "Remove all Body Characteristic changes for 0 AP.",
      "The Power of Friendship":
        "Penalties from Surrounded are nullified for yourself and all allies if any allies are Near.",
      "Glitter Glue": "Can disable and enable the effect for 0 AP.",
      "Impeccable Timing":
        "Spend 20 SP to activate Imperious for 1 turn even with less than full HP or above 0 PP. 0 AP.",
      "All-Mother":
        "Remove all Curses with Strength equal to or less than the Lajja Blessing Strength. Only if the character is willing.",
      "Adaptive Immunity": "Affects both Direct and True Damage.",
      "Weaved Fate": "Loom Blessing Strength = added Max SP.",
      "Handholding": "Spells can be cast using their partner's Mana.",
      "Clairvoyance": "+1 additional Reroll.",
      "Mother of Learning": "Can reuse the result of any previous roll, even of a different roll type.",
      "Social Faux Pas": "SP reduction for opponents is doubled.",
      "Saintly Aura": "All Chaste Blessings with degraded Strength are restored by +2 per post.",
      "Ritual Channeling": "Up to six Special Attacks can be stored at once.",
      "Chi Block": "Works on covered body parts unless covered by an Armor piece.",
      "One-Man Army": "All Direct and True Damage on Hordes is doubled.",
      "Lesser Key": "+1 additional Reroll.",
      "Empyreal Plane": "Lasts 2 turns.",
      "Blaze of Glory": "Burning a Soul resets the roll needed to nullify their Defeat back to 10 or greater.",
      "Composure": "The max negative PP they can gain is increased to −2000.",
      "Sacred Ground": "Curse Rolls are disabled while on the same Position as Sacred Ground.",
      "Life Advice": "Can raise an ally's Level by +2 in exchange for lowering theirs by −2.",
      "Virgin Hope":
        "+4 to all Offensive and Reactionary Rolls (not Sensitivity) for every Battle finished with all Virginities intact. Removed on losing a Virginity or Resting.",
      "Justice Enforcer": "Can be triggered if the target is Sinful or higher.",
      "Yoni Worship": "Can remove Stunted."
    },
    ban: [
      ["Malignus", e => e.n === "Malignus"],
      ["Enthrallment Traits", e => e.g === "Enthrallment"],
      ["Curse Traits", e => e.g === "Curse Traits"]
    ],
    banUnless: "Tarnished Heart"
  }
});
REG("Immortal", {
  order: 40,
  rules: { doubleEPNeed: 1 },
  damaged(st, o, r, p, part) {
    if (r.d > 0) {
      const t = immDamage(st, part, r.d);
      if (t) r.txt += t.slice(3) + " · ";
    }
    if (isInf(st, part) && r.d > 0) {
      r.txt += "Immortal: " + r.d + " damage, no HP lost · ";
      r.d = 0;
    }
    return r;
  },
  sensResult(st, o, total, chart) {
    if (total >= 56 && chart !== "Cock") {
      const K = immTurn(st);
      K.org++;
      if (K.org >= 3) {
        const t = immMark(st, "org");
        if (t) return t.slice(3);
      }
    }
  },
  struck(st, o, A, p) {
    if (p.type === "ATT" && p.part === "Head") return immMark(st, "head");
  },
  turnStart(st, o, notes) {
    if (st.cur.ap <= 0) {
      const x = immMark(st, "ap").slice(3);
      if (x) notes.push(x);
    }
  },
  statusAdded(st, o, n) {
    if (n === "Severed") {
      st.prompts = st.prompts.filter(p => p.title !== "Cleave");
      (st.log = st.log || []).unshift({
        title: "Immortal",
        body: "Cleave can't Defeat an Immortal",
        turn: st.cur.turn,
        t: Date.now()
      });
    }
  },
  // Immutable HP: damage is counted, not taken; in battle the Max HP of the immutable parts stays what it was when the battle started
  caps(st, o, C0) {
    const k = infiniteParts(st);
    if (!k || entityOf(st)) return;
    C0.notes.push(
      "Immortal: " +
        (k === "all" ? "every body part has" : "the Main Body has") +
        " Immutable HP (damage is counted, not taken; Max HP changes only with Level Ups)"
    );
    const M = st.cur.inBattle && st.cur.immMax;
    if (M) {
      const mo = C0.maxOf,
        ho = C0.hpOf;
      C0.maxOf = n => (M[n] != null && isInf(st, n) ? M[n] : mo(n));
      C0.hpOf = n => (M[n] != null && isInf(st, n) ? Math.min(st.hp[n] ?? M[n], M[n]) : ho(n));
    }
  },
  noSacrifice() {
    return true;
  },
  // whatever HP was lost comes back and counts toward the Max-Total-HP damage condition; 1000 PP and Concussed are conditions too
  sync(st, o) {
    const sC = computeFor(st);
    if (infiniteParts(st))
      sC.parts.forEach(p => {
        if (!isInf(st, p.n)) return;
        const mx = sC.maxOf(p.n),
          cur = sC.hpOf(p.n);
        if (cur < mx) {
          if (st.cur.inBattle) immDamage(st, p.n, mx - cur);
          st.hp[p.n] = mx;
        }
      });
    if (st.cur.inBattle) {
      if ((st.cur.pp | 0) >= 1000) immMark(st, "pp");
      if (st.status.some(s => s.name === "Concussed")) immMark(st, "conc");
    }
  },
  always: {
    battleStart(st) {
      st.cur.immK = { c: {} };
      delete st.cur.immMax;
      if (infiniteParts(st) && !entityOf(st)) {
        const c = computeFor(st),
          M = {};
        c.parts.forEach(p => {
          if (isInf(st, p.n)) M[p.n] = c.maxOf(p.n);
        });
        if (Object.keys(M).length) st.cur.immMax = M;
      }
    },
    battleEnd(st) {
      delete st.cur.immMax;
      st.cur.immK = { c: {} };
    }
  }
});
REG("Inked", {
  advanced: {
    init(o, e) {
      const tat = {};
      let li = 0;
      ADV_ROLLS.forEach(([r], j) => {
        let n = (o.k || {})[j] | 0;
        while (n-- > 0 && li < INK_LOCS.length) tat[INK_LOCS[li++]] = r;
      });
      o.adv.tat = tat;
    },
    contrib(o, e, X) {
      const tat = advOf(o, e).tat || {};
      let n = 0;
      for (const loc in tat) {
        const r = tat[loc];
        if (!r) continue;
        n++;
        X.add(r, 2, e.n + " · " + loc + " tattoo");
      }
      if (n) {
        X.add("SEN", 2 * n, e.n + " (" + n + " tattoo" + (n > 1 ? "s" : "") + ")");
        X.add("CORR", 2 * n, e.n + " (" + n + " tattoo" + (n > 1 ? "s" : "") + ")");
      }
    },
    chips(o, e) {
      const tat = advOf(o, e).tat || {};
      const n = Object.values(tat).filter(Boolean).length;
      return n
        ? `<span class="chip">${n} tattoo${n > 1 ? "s" : ""}</span><span class="chip neg">Sensitivity +${2 * n}</span><span class="chip neg">Corruption +${2 * n}</span>`
        : `<span class="chip">No tattoos yet</span>`;
    },
    raw(o, e) {
      const tat = advOf(o, e).tat || {};
      return Object.keys(tat)
        .filter(k => tat[k])
        .map(k => "   " + k + ": +2 " + RNAME[tat[k]]);
    },
    ui(o, i, e) {
      const tat = advOf(o, e).tat || (o.adv.tat = {});
      const n = Object.values(tat).filter(Boolean).length;
      const per = {};
      Object.values(tat).forEach(r => {
        if (r) per[r] = (per[r] || 0) + 2;
      });
      return `<div class="small muted" style="margin-bottom:6px">One tattoo per body part. Each tattoo gives +2 to its roll, +2 to all Sensitivity Rolls and +2 Corruption.</div>
     <div class="grid g4">${INK_LOCS.map(loc => `<div><label>${loc}</label>${sel(`chars.${i}.adv.tat.${loc}`, [["", "— none —"]].concat(ADV_ROLLS.map(([r, l]) => [r, "+2 " + l])), tat[loc] || "")}</div>`).join("")}</div>
     <div class="small" style="margin-top:6px"><b>${n}</b> tattoo${n === 1 ? "" : "s"} · Sensitivity <b class="neg">+${2 * n}</b> · Corruption <b class="neg">+${2 * n}</b>${
       Object.keys(per).length
         ? " · " +
           Object.keys(per)
             .map(r => RNAME[r] + " +" + per[r])
             .join(", ")
         : ""
     }</div>`;
    }
  }
});
REG("Inner Confidence", {
  order: 30,
  sync(st, o) {
    o.v = clamp(st.cur.icNet | 0, -20, 20);
  },
  // everyone's landed and failed Offensive Rolls are counted, so the slider is right if the Characteristic is gained mid-battle
  always: {
    landed(A, T, p) {
      if (p && (OFFR.includes(p.type) || p.type === "SPELL")) A.cur.icNet = (A.cur.icNet | 0) + 1;
    },
    defended(st, p, k, A) {
      if (A && (OFFR.includes(p.type) || p.type === "SPELL")) A.cur.icNet = (A.cur.icNet | 0) - 1;
    },
    battleStart(st) {
      st.cur.icNet = 0;
    },
    battleEnd(st) {
      st.cur.icNet = 0;
    }
  }
});
// a roll that could place an equipped Pacification Equipment piece (its roll types)
const ipPE = st => {
  const t = st.roll.type || "";
  return (st.items || []).some(
    o => itemActive(o) && BYKEY[o.key].g === "Pacification Equipment" && peRolls(BYKEY[o.key]).includes(t)
  );
};
REG("Item Proficiency", {
  order: 20,
  // Pacification Equipment: proficient, double AP for a roll at the dice's maximum (roll.peMax); skill issue, the AP cost doubled
  apCost(st, o, w) {
    if (!ipPE(st)) return w;
    const s = ipState(st);
    if (s.bad.has("Pacification Equipment")) w *= 2;
    if (s.pro.has("Pacification Equipment") && st.roll.peMax) w *= 2;
    return w;
  },
  raw(st, o, r, dice) {
    if (st.roll.peMax && ipState(st).pro.has("Pacification Equipment") && ipPE(st) && r < dice)
      return [dice, "Pacification Equipment proficiency: maximum Strength (double AP)"];
  },
  rollUI(st) {
    return ipState(st).pro.has("Pacification Equipment") && ipPE(st)
      ? `<div class="shrink"><label>&nbsp;</label>${chk("roll.peMax", st.roll.peMax, "Max Strength (double AP)")}</div>`
      : "";
  },
  afterRoll(st) {
    if (st.roll.peMax) st.roll.peMax = false;
  },
  // High Tech proficient: opponents' Tech Savvy Traits don't reach them (their Tech Items, cybernetics, Metallic Frame …)
  immuneTest(st, o, n, b, e) {
    return !!(e && e.g === "Tech Savvy" && ipState(st).pro.has("High Tech"));
  },
  advanced: {
    init(o, e) {
      const pro = [],
        bad = [];
      (e.k || []).forEach((k, j) => {
        if (!((o.k || {})[j] | 0)) return;
        const m = k[0].match(/^(Proficient|Skill Issue): (.*)$/);
        if (m) (m[1] === "Proficient" ? pro : bad).push(m[2]);
      });
      o.adv.pairs = [0, 1, 2].map(j => ({ pro: pro[j] || "", bad: bad[j] || "" }));
    },
    contrib(o, e, X) {
      const s = ipState(X.st);
      const eqItems = X.st.items.filter(it => it.eq && !it.dropped && BYKEY[it.key]);
      const acc = eqItems.filter(it => /^Accessories/.test(BYKEY[it.key].s || "")).length;
      if (acc && s.pro.has("Accessory")) X.add("SP", 2 * acc, e.n + " · Accessory (" + acc + " worn)");
      if (acc && s.bad.has("Accessory")) X.add("SP", -2 * acc, e.n + " · Accessory skill issue (" + acc + " worn)");
      const sup = eqItems.filter(it => BYKEY[it.key].s === "Supernatural").length;
      for (let j = 0; j < sup; j++) {
        if (s.pro.has("Supernatural")) X.add("MR*", 2, e.n + " · Supernatural item held");
        if (s.bad.has("Supernatural")) X.add("MR/", 2, e.n + " · Supernatural item held (skill issue)");
      }
    },
    chips(o, e) {
      const P = advOf(o, e).pairs || [];
      return (
        P.filter(p => p.pro || p.bad)
          .map(
            p => `<span class="chip pos">${esc(p.pro || "?")}</span><span class="chip neg">${esc(p.bad || "?")}</span>`
          )
          .join("") || `<span class="chip">None chosen</span>`
      );
    },
    raw(o, e) {
      return (advOf(o, e).pairs || [])
        .filter(p => p.pro || p.bad)
        .map(p => "   Proficient: " + (p.pro || "—") + " · Skill Issue: " + (p.bad || "—"));
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      const P = A.pairs || (A.pairs = [{}, {}, {}]);
      while (P.length < 3) P.push({});
      const used = [];
      P.forEach(p => {
        if (p.pro) used.push(p.pro);
        if (p.bad) used.push(p.bad);
      });
      const dup = used.filter((c, j) => used.indexOf(c) !== j);
      const opts = [["", "— none —"]].concat(Object.keys(IP_CATS));
      return `<div class="small muted" style="margin-bottom:6px">Up to three Item Categories. Each Proficiency needs a different category where their skill falters.</div>
     <div class="tw"><table><tr><th>#</th><th>Proficient</th><th>Skill Issue</th></tr>${P.slice(0, 3)
       .map(
         (p, j) =>
           `<tr><td>${j + 1}</td><td>${sel(`chars.${i}.adv.pairs.${j}.pro`, opts, p.pro || "")}${p.pro ? `<div class="tiny">${esc(IP_CATS[p.pro][0])}</div>` : ""}</td><td>${sel(`chars.${i}.adv.pairs.${j}.bad`, opts, p.bad || "")}${p.bad ? `<div class="tiny">${esc(IP_CATS[p.bad][1])}</div>` : ""}${p.pro && !p.bad ? '<div class="warnline tiny">⚠ pick a Skill Issue for this Proficiency</div>' : ""}</td></tr>`
       )
       .join("")}</table></div>
     ${dup.length ? `<div class="warnline">⚠ Each category can only be used once (${esc([...new Set(dup)].join(", "))})</div>` : ""}`;
    }
  }
});
// Magic Null: Spells against them are nullified (incoming), their own Combat Spells and Magic Traits are disabled, and their
// rolls ignore Mana Barriers
REG("Magic Null", {
  order: 30,
  rules: { magicNull: 1, noCombatSpells: 1 },
  send(st, o, P) {
    P.noBar = 1;
  }
});
REG("Magic Resistant", {
  order: 30,
  // once per turn, a d2 for each active Sustained Spell on them: on a 1 it stops affecting them
  turnStart(st, o, notes) {
    fxList(st)
      .filter(e => e.sus)
      .forEach(e => {
        const r = rnd(2);
        if (r === 1) {
          removeEffect(st, e.id);
          notes.push("Magic Resistant: d2 = 1, " + e.name + " fizzles");
        } else notes.push("Magic Resistant: d2 = 2, " + e.name + " holds");
      });
  },
  // their own Mana costs are doubled
  manaCost(st, o, c) {
    return c * 2;
  },
  // Energy Blast and Anima still affect them
  reaction: {
    when: p => (p.type === "SPELL" || !!p.textSpell) && !/Energy Blast/.test(p.label || "") && !p.anima,
    label: "Magic Resistant (d2)",
    run: p => {
      const r = rnd(2);
      if (r !== 1) return { txt: "d2 = 2: the Spell proceeds" };
      const MD = hasName(ST, "Magic Devour") && REGS["Magic Devour"];
      return { negate: 1, txt: "d2 = 1: the Spell fizzles" + (MD ? " · Magic Devour: " + MD.reaction.run(p).txt : "") };
    }
  }
});
REG("Magical Girl Transformation", {
  rules: { magicalGirl: 1 }
});
// the Elementals a character has access to (owned imbue entries)
const mbGuard = st => {
  const g = groupOf(st);
  return g
    ? g.members
        .map(tabOf)
        .find(
          x =>
            x &&
            x !== st &&
            isAlly(x, st) &&
            wallSpec(x, "Barrier Guardian") &&
            (computeFor(x).dice.BAR | 0) > 0 &&
            x.cur.mm >= (wallSpec(x, "Energy Efficient Barrier") ? 50 : 100)
        ) || null
    : null;
};
const mbElems = st =>
  Object.keys(IMBUE)
    .filter(n => hasName(st, n))
    .map(n => n.split(":")[0]);
REG("Mana Barrier", {
  order: 5,
  // after their Barrier Roll: the Specialties (the Wall versions are in magic.js)
  barrierResult(st, o, res, p, t) {
    const has = n => wallSpec(st, n),
      A = tabOf(p.fromId),
      out = [],
      rolled = res.win;
    if (has("Elemental Absorption")) {
      const el = (p.imbue || []).map(n => n.split(":")[0]).find(e => mbElems(st).includes(e));
      if (el) {
        const g = manaGain(st, p.tier ? pkCost(p.tier, "Single", "Normal", 0) : p.dmgPotBase | 0);
        out.push("Elemental Absorption: " + el + " absorbed (+" + g.n + " Mana" + g.to + ")");
        res.win = true;
      }
    }
    if (!res.win && has("Barrier Refund") && LAST_BAR_COST) {
      const r = rollTotal(st, "BAR");
      if (r.total >= t) {
        st.cur.mm += LAST_BAR_COST;
        out.push("Barrier Refund: " + r.total + " ≥ " + t + ", " + LAST_BAR_COST + " Mana back");
      } else {
        manaSpend(st, LAST_BAR_COST);
        out.push("Barrier Refund: " + r.total + " < " + t + ", the cost doubles (−" + LAST_BAR_COST + " Mana)");
      }
    }
    if (!res.win && has("Shatter Resistant") && st.cur.shatterTurn !== st.cur.turn) {
      st.cur.shatterTurn = st.cur.turn;
      res.win = true;
      out.push("Shatter Resistant: the broken Barrier still protects (once per turn)");
    }
    if (rolled && A && A !== st) {
      // a successful Barrier Roll (not a Shatter Resistant save)
      // Counter Barrier: a Mana Blast back, Spell Damage = the Barrier Roll (Main Body; other parts by hand)
      if (has("Counter Barrier")) {
        pushIncoming(A, st, {
          type: "SPELL",
          label: "Counter Barrier (Mana Blast)",
          total: t,
          dmg: t,
          part: "Main Body"
        });
        out.push("Counter Barrier: a " + t + " Mana Blast at " + tabName(A));
      }
      // Bounce: Combat Spells back on a win, non-damaging Spells on a 50+
      if (has("Bounce") && p.type === "SPELL" && ((p.dmg | 0) > 0 || t >= 50)) {
        pushIncoming(A, st, {
          type: "SPELL",
          label: "Bounce (" + p.label + ")",
          total: t,
          dmg: p.dmg | 0,
          part: "Main Body",
          textSpell: p.textSpell || null
        });
        out.push("Bounce: " + p.label + " reflected at " + tabName(A));
      }
    }
    if (out.length) res.txt += " · " + out.join(" · ");
    return res;
  },
  // Heart Protection: a Barrier Roll after a failed Resistance Roll (not against Impregnation)
  chain(st, o, L, p) {
    if (wallSpec(st, "Heart Protection") && L.length && L[L.length - 1] === "RES") return L.concat(["BAR"]);
  },
  // Barrier Guardian: a Near ally with it can make the Barrier Roll for them
  reaction: {
    has: () => !!mbGuard(ST),
    when: p => (OFFR.includes(p.type) || p.type === "SPELL") && !p.noBar,
    label: "Barrier Guardian (an ally's Barrier)",
    run: p => {
      const G = mbGuard(ST),
        r = rollTotal(G, "BAR");
      const c = manaAdj(r.raw, false);
      manaSpend(G, c);
      if (r.total >= (p.total | 0))
        return {
          negate: 1,
          txt: tabName(G) + "'s Barrier " + r.total + " vs " + p.total + ": blocked (−" + c + " Mana)"
        };
      return { txt: tabName(G) + "'s Barrier " + r.total + " vs " + p.total + ": shattered (−" + c + " Mana)" };
    }
  },
  // Barrier dice d100 (d50 with the Energy Efficient Barrier specialisation)
  barrierDice(st) {
    return advHas(st, "Mana Barrier", A => (A.spec || []).includes("Energy Efficient Barrier")) ? 50 : 100;
  },
  advanced: {
    init(o, e) {
      const s = (e.k || []).filter((k, j) => (o.k || {})[j] | 0).map(k => k[0]);
      o.adv.spec = [s[0] || "", s[1] || ""];
    },
    contrib() {},
    chips(o, e) {
      const s = (advOf(o, e).spec || []).filter(Boolean);
      return s.length
        ? s.map(x => `<span class="chip">${esc(x)}</span>`).join("")
        : `<span class="chip">No Specialties chosen</span>`;
    },
    raw(o, e) {
      return (advOf(o, e).spec || []).filter(Boolean).map(s => "   Specialty: " + s);
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      const S = A.spec || (A.spec = ["", ""]);
      const ee = S.includes("Energy Efficient Barrier");
      const opts = [["", "— choose —"]].concat(Object.keys(MB_SPECS));
      const B = A.burst || {};
      const bs = boundSum(),
        es = peActive().reduce((s, r) => s + (r.str | 0), 0),
        vc = PEN_HOLES.filter(h => (ST.pen[h] | 0) > 0).length;
      const burst = bs + es + 5 * vc + (B.extra | 0);
      const bp = regFirst("burstPay", ST, burst, true);
      return `<div class="small muted" style="margin-bottom:6px">Barrier Rolls can follow a failed Evasion Roll or be made while Bound / Penetrated. They cost Mana equal to the number rolled, success or failure. A failed Barrier shatters: Physical / Spell damage ×2, Grapple roll ×2, Lewd Pleasure ×2, Violate Sensitivity penalties ×2, Curse Strength ×2.</div>
     <div class="row">${[0, 1].map(j => `<div><label>Specialty ${j + 1}</label>${sel(`chars.${i}.adv.spec.${j}`, opts, S[j] || "")}${S[j] ? `<div class="tiny">${esc(MB_SPECS[S[j]])}</div>` : ""}</div>`).join("")}</div>
     ${S[0] && S[0] === S[1] ? '<div class="warnline">⚠ Choose two different Specialties</div>' : ""}
     <div class="small" style="margin-top:6px">Barrier dice <b>d${ee ? 50 : 100}</b> · needs at least <b>${ee ? 50 : 100}</b> Mana to roll (current ${manaHave(ST)}${manaHave(ST) < (ee ? 50 : 100) ? ' <span class="warnline">⚠ not enough</span>' : ""}).</div>
     ${S.includes("Barrier Burst") ? `<div class="calcgrid"><div><label>Bound Roll Strength</label><input class="n" value="${bs}" disabled></div><div><label>Equipment Roll Strength</label><input class="n" value="${es}" disabled></div><div><label>Holes penetrated × 5</label><input class="n" value="${vc} × 5" disabled></div><div><label>Adjustment</label>${num(`chars.${i}.adv.burst.extra`, B.extra | 0)}</div><div><label>Barrier Burst cost</label><div class="flex" style="gap:6px;flex-wrap:nowrap"><input class="n" value="${burst}" disabled><button class="alt" data-a="mbBurst" data-c="${burst}" ${burst && (bp ? !bp.err : manaHave(ST) >= burst) ? "" : "disabled"} title="${esc(bp ? bp.err || bp.txt : "Costs " + burst + " Mana")}">Burst</button></div></div></div><div class="tiny muted" style="margin-top:2px">Bound limbs and applied equipment come from the Combat Dashboard.</div>` : ""}`;
    }
  }
});
REG("Miasma Immunity", {
  rules: { curseImmune: 1 }
});
REG("Minion Recruitment", {
  // the boost: HP spent ÷ 20 or Mana spent ÷ 100 multiplies the Minion's Max HP or MM (one of them)
  ability: {
    ui: () =>
      sel(
        "",
        MINION_CAT.map((c, j) => [j, c[0] + " (" + (j + 1) + " AP, " + c[1] + " HP, " + c[2] + " MM)"]),
        "0",
        'class="abil-in" data-in="k" style="width:auto"'
      ) +
      numIn("HP or Mana spent to boost (optional)", 0) +
      sel(
        "",
        [
          ["HP", "spend HP"],
          ["MM", "spend Mana"]
        ],
        "HP",
        'class="abil-in" data-in="s" style="width:auto"'
      ) +
      sel(
        "",
        [
          ["HP", "boost HP"],
          ["MM", "boost MM"]
        ],
        "HP",
        'class="abil-in" data-in="t" style="width:auto"'
      ),
    use: i => {
      const c = MINION_CAT[+i.k || 0];
      const ap = (+i.k || 0) + 1,
        src = i.s === "MM" ? "MM" : "HP";
      const spent = Math.max(0, +i.n || 0);
      if (spent && (src === "HP" ? C.hpOf("Main Body") - spent < 1 : manaHave(ST) < spent)) {
        note("Not enough " + (src === "HP" ? "HP" : "Mana") + ".");
        return false;
      }
      if (auto("abilityCost")) {
        if (ST.cur.ap < ap) {
          note("Needs " + ap + " AP.");
          return false;
        }
        ST.cur.ap -= ap;
      }
      let mult = 1;
      if (spent > 0) {
        if (src === "HP") ST.hp["Main Body"] = C.hpOf("Main Body") - spent;
        else manaSpend(ST, spent);
        mult = 1 + (src === "HP" ? fl(spent / 20) : fl(spent / 100));
      }
      const m = newState();
      m.id.name = c[0] + " Minion of " + tabName(ST);
      m.id.type = "Enemy";
      m.enemy.cat = c[0];
      const hp = c[1] * (i.t === "HP" ? mult : 1),
        mm = c[2] * (i.t === "MM" ? mult : 1);
      m.hpMax = { "Main Body": hp };
      m.hp = { "Main Body": hp };
      m.cur.mm = mm;
      m.cur.minionOf = TAB_ID(ST);
      spawnTab(m, ST, sideOf(ST));
      return c[0] + " Minion summoned (" + hp + " HP, " + mm + " MM, " + c[3] + " Traits to pick)";
    }
  }
});
// One Spell Pony: one Spell (Combat Spells, Mana Barrier or one Magic Trait Spell) for 0 Mana, no other Spells
const ospName = o => ["Combat Spells", "Mana Barrier", o.osp || "its chosen Magic Trait Spell"][o.tier | 0];
function ospAllowed() {
  const o = recOf(ST, "One Spell Pony");
  if (!o) return true;
  const t = ST.roll.type || "",
    ts = curTraitSpell();
  if ((o.tier | 0) === 0) return t.startsWith("SPELL:");
  if ((o.tier | 0) === 1) return t === "BAR";
  return !!ts && ts.name === o.osp;
}
// the Magic Trait Spells it can choose: the character's Active Magic Traits (Spell headers first)
const traitSpellNames = () => {
  const L = ST.traits
    .filter(o => o.on !== false)
    .map(o => BYKEY[o.key])
    .filter(e => e && e.b === "Magic" && /\b(Spell|Active)\b/.test(e.meta || ""));
  return [
    ...new Set(
      L.filter(e => /\bSpell\b/.test(e.meta))
        .concat(L)
        .map(e => e.n)
    )
  ];
};
// Combat Spells chosen: the Polemokinesis penalties taken (roll / HP / Sensitivity per tier) count twice; a tier with all three makes
// the Status Effects of its Combat Spells guaranteed (P.statusSure). Read from Polemokinesis's Advanced editor: [[tier, {roll, hp, sen}], …]
const ospPolemo = st => {
  const o = recOf(st, "Polemokinesis"),
    e = o && BYKEY[o.key];
  if (!o || !e) return [];
  const A = advOf(o, e);
  return PK_TIERS.filter(([n]) => pkPens(A, n)).map(([n]) => [n, A.t[n]]);
};
REG("One Spell Pony", {
  order: 30,
  mods(st, o) {
    if ((o.tier | 0) !== 0) return;
    const L = [];
    ospPolemo(st).forEach(([n, x]) => {
      const [, , r, hp, s] = PK_TIERS.find(t => t[0] === n),
        src = "One Spell Pony (doubled " + n + " ";
      if (x.roll) ["GRA", "ESC", "STR"].forEach(k => L.push([k, -r, src + "Roll penalty)"]));
      if (x.hp) L.push(["HP", -hp, src + "HP sacrifice)"]);
      if (x.sen) L.push(["SEN", s, src + "Sensitivity)"]);
    });
    return L;
  },
  send(st, o, P) {
    const t = st.roll.type || "";
    if ((o.tier | 0) !== 0 || P.type !== "SPELL" || !t.startsWith("SPELL:")) return;
    const x = (ospPolemo(st).find(([n]) => n === t.slice(6)) || [])[1];
    if (x && x.roll && x.hp && x.sen) {
      P.statusSure = 1;
      P.label += " (One Spell Pony: Status Effects guaranteed)";
    }
  },
  // Magic Trait Spell chosen: pick the Spell on the row, from the Magic Trait Spells the character has
  entryUI(st, o, list, i) {
    if ((o.tier | 0) !== 2) return "";
    const L = traitSpellNames();
    if (!L.length)
      return `<div style="margin-top:4px">${sel(`${list}.${i}.osp`, [["", "— no Magic Trait Spells taken —"]], "", "disabled")}<div class="tiny muted">Add an Active Magic Trait in Traits to choose it here.</div></div>`;
    return `<div style="margin-top:4px">${sel(`${list}.${i}.osp`, (L.includes(o.osp) ? [] : [["", "— choose the Magic Trait Spell —"]]).concat(L.map(n => [n, n])), L.includes(o.osp) ? o.osp : "")}</div>`;
  },
  block(st, o) {
    if (rollIsSpell() && !ospAllowed() && !mechPowered(st))
      return ["One Spell Pony", "Only " + ospName(o) + " can be cast"];
  }, // Full Mech with a Power Source: any Spell
  manaCost(st, o, v, c, spell) {
    const t = ST.roll.type || "";
    if (ospAllowed() && (spell || t === "BAR")) return 0;
  },
  rollUI(st, o, rtype, ts) {
    if (ts && ts.name && ospAllowed())
      return `<div class="small muted" style="flex-basis:100%">One Spell Pony: cast for 0 Mana.</div>`;
  },
  ability: {
    ui: () => {
      const o = recOf(ST, "One Spell Pony");
      if (!o || (o.tier | 0) !== 2) return `<span class="tiny muted">${esc(o ? ospName(o) : "")} for 0 Mana</span>`;
      const L = traitSpellNames();
      return L.length
        ? sel(
            "",
            (L.includes(o.osp) ? [] : [["", "— choose —"]]).concat(L.map(n => [n, n])),
            L.includes(o.osp) ? o.osp : "",
            'class="abil-in" data-in="k" style="width:auto"'
          )
        : '<span class="tiny muted">no Magic Trait Spells</span>';
    },
    use: i => {
      const o = recOf(ST, "One Spell Pony");
      if (!o) return false;
      if ((o.tier | 0) !== 2) return ospName(o) + " are cast for 0 Mana; every other Spell is blocked";
      if (!i.k) return false;
      o.osp = i.k;
      return i.k + " chosen: cast for 0 Mana, every other Spell blocked";
    }
  }
});
const entOf = st => TABS.find(t => entityOf(t) && t.cur.entity.by === TAB_ID(st) && !t.cur.entity.gone);
const soulCount = st => st.chars.filter(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].b === "Soul").length;
REG("Otherworldly Entity", {
  order: 40,
  orders: { "always.turnStart": 42 },
  sync(st, o) {
    setCond(o, "Entity summoned", !!entOf(st));
  },
  rest(st, o) {
    if (st.cur.entUses) {
      st.cur.entUses = 0;
      return "Otherworldly Entity: summons restored";
    }
  },
  // an Entity whose time is up (or that was dismissed) leaves the encounter
  commit() {
    const gone = TABS.filter(t => entityOf(t) && t.cur.entity.gone);
    gone.forEach(t => {
      const by = tabOf(t.cur.entity.by);
      removeTab(t);
      if (ST === t) ST = by || TABS[0];
      TABS.forEach(x => {
        x.incoming = (x.incoming || []).filter(p => p.fromId !== TAB_ID(t));
        if (x.roll.vs === TAB_ID(t)) x.roll.vs = "";
      });
      if (by) {
        const o = recOf(by, "Otherworldly Entity");
        if (o) setCond(o, "Entity summoned", false);
      }
    });
  },
  // the Entity itself (st.cur.entity): True Damage (Physical = summoner Max HP ÷ 10, Spell = Max MM ÷ 50), infinite HP and Mana, a turn limit
  always: {
    send(st, P) {
      const en = entityOf(st);
      if (en && (P.type === "ATT" || P.type === "SPELL") && !P.textSpell) {
        const sp = P.type === "SPELL" || !!st.roll.entSpell;
        P.trueDmg = sp ? en.spell : en.phys;
        P.dmg = 0;
        P.label += " (" + P.trueDmg + " " + (sp ? "Spell" : "Physical") + " True Damage)";
      }
    },
    manaCost(st) {
      if (entityOf(st)) return 0;
    },
    damaged(st, r, p, part) {
      if (entityOf(st) && isInf(st, part) && r.d > 0) {
        r.txt += "Entity: " + r.d + " damage, no HP lost · ";
        r.d = 0;
      }
      return r;
    },
    caps(st, C0) {
      if (entityOf(st)) C0.notes.push("Otherworldly Entity: infinite HP and Mana");
    },
    sync(st) {
      if (!entityOf(st)) return;
      const sC = computeFor(st);
      sC.parts.forEach(p => {
        const mx = sC.maxOf(p.n),
          cur = sC.hpOf(p.n);
        if (cur < mx) st.hp[p.n] = mx;
      });
      st.cur.mm = sC.stats.MM;
    },
    rollUI(st, rtype, ts, R) {
      if (entityOf(st) && (R.type === "ATT" || rtype.startsWith("SPELL:")))
        return `<div class="shrink"><label>&nbsp;</label>${chk("roll.entSpell", R.entSpell, "Deal Spell Damage instead")}</div>`;
    },
    turnStart(st, notes) {
      const en = entityOf(st);
      if (en && !en.gone) {
        en.turns--;
        if (en.turns <= 0) {
          en.gone = 1;
          notes.push("The Entity's time is up: it returns to its world");
        } else notes.push("Entity: " + en.turns + " turns left");
      }
    },
    battleEnd(st) {
      const en = entOf(st);
      if (en) en.cur.entity.gone = 1;
    }
  },
  ability: {
    toggle: () => !!entOf(ST),
    ui: () => {
      const e = entOf(ST);
      return `<span class="tiny muted">${e ? esc(e.cur.entity.turns + " turns left") : esc((ST.cur.entUses | 0) + " / " + soulCount(ST) + " summons used")}</span>`;
    },
    ok: () =>
      entOf(ST)
        ? ""
        : (ST.cur.entUses | 0) >= soulCount(ST)
          ? "Summon limit reached (a Rest restores it)"
          : auto("abilityCost") && ST.cur.ap < 1
            ? "Summoning costs all AP"
            : "",
    use: () => {
      const old = entOf(ST);
      if (old) {
        old.cur.entity.gone = 1;
        return "Entity dismissed (its unused turns are lost)";
      }
      const s = C.stats,
        ap = fl((s.AP | 0) / 2),
        turns = fl((s.SP | 0) / 10),
        phys = fl((C.totalHPmax | 0) / 10),
        spell = fl((s.MM | 0) / 50),
        traits = fl((s.TP | 0) / 2);
      if (turns < 1) {
        note("Max SP ÷ 10 is 0: the Entity would have no turns.");
        return false;
      }
      const e = newState();
      e.id.name = "Entity of " + tabName(ST);
      e.id.type = "Distinguished";
      e.base.AP = ap;
      e.base.TP = traits;
      e.cur.entity = { by: TAB_ID(ST), turns, phys, spell };
      e.cur.ap = ap;
      e.cur.inBattle = true;
      e.cur.turn = 1;
      const sx = sealSummon(ST, e);
      spawnTab(e, ST, sideOf(ST));
      const spent = auto("abilityCost") ? ST.cur.ap : 0;
      if (auto("abilityCost")) ST.cur.ap = 0;
      ST.cur.entUses = (ST.cur.entUses | 0) + 1;
      return (
        "Entity summoned Near them for " +
        turns +
        " turns: d200, infinite HP and Mana, " +
        ap +
        " AP, " +
        phys +
        " Physical / " +
        spell +
        " Spell True Damage, up to " +
        traits +
        " Traits (not Sensitivity, Style or Vehement)" +
        (spent ? " · −" + spent + " AP (all)" : "") +
        sx
      );
    }
  }
});
REG("Perfect Miasma Control", {
  order: 10,
  // a Curse only activates when allowed on its row
  resistCurse(st, o, row) {
    if (!bcS(row).allow) return { ok: true, total: "—", txt: "Perfect Miasma Control: not activated" };
  },
  curseControls(st, o, i, row) {
    return `<label class="tiny">${chk(`bc.${i}.s.allow`, !!(row.s || {}).allow, "allow")}</label>`;
  }
});
REG("Polemokinesis", {
  advanced: {
    init(o, e) {
      const t = {};
      PK_TIERS.forEach(([n], i) => {
        const k = o.k || {};
        t[n] = { roll: !!k[4 * i + 1], hp: !!k[4 * i + 2], sen: !!k[4 * i + 3] };
        if (k[4 * i] && !k[4 * i + 1] && !k[4 * i + 2] && !k[4 * i + 3]) t[n].roll = true;
      });
      o.adv.t = t;
    },
    contrib(o, e, X) {
      const A = advOf(o, e);
      PK_TIERS.forEach(([n, , r, hp, s, mm]) => {
        const x = (A.t || {})[n] || {};
        if (!pkPens(A, n)) return;
        const src = e.n + " · " + n;
        X.add("MM", mm, src + " unlocked");
        if (x.roll) {
          X.add("GRA", -r, src + " (Roll penalty)");
          X.add("ESC", -r, src + " (Roll penalty)");
          X.add("STR", -r, src + " (Roll penalty)");
        }
        if (x.hp) X.add("HP", -hp, src + " (HP sacrifice)");
        if (x.sen) X.add("SEN", s, src + " (Sensitivity)");
      });
    },
    spells(o, SS, g) {
      const A = advOf(o, BYKEY[o.key]);
      const sdF = (g("SD").mul || 1) / (g("SD").div || 1);
      return PK_TIERS.filter(([n]) => pkPens(A, n)).map(([n, base]) => {
        const p = pkPens(A, n);
        return { tier: n, base, pens: p, dmg: fl((base * (p >= 2 ? 2 : 1) + SS.SD) * sdF), cheap: p >= 3 };
      });
    },
    chips(o, e) {
      const A = advOf(o, e);
      const on = PK_TIERS.filter(([n]) => pkPens(A, n)).map(([n]) => n);
      return on.length
        ? on
            .map(
              n => `<span class="chip pos">${n}${pkPens(A, n) >= 2 ? " ×2" : ""}${pkPens(A, n) >= 3 ? " ½" : ""}</span>`
            )
            .join("")
        : `<span class="chip">No Spell Tiers unlocked</span>`;
    },
    raw(o, e) {
      const A = advOf(o, e);
      return PK_TIERS.filter(([n]) => pkPens(A, n)).map(([n]) => {
        const x = A.t[n];
        return (
          "   " +
          n +
          ": " +
          [x.roll && "Roll penalty", x.hp && "HP sacrifice", x.sen && "Sensitivity"].filter(Boolean).join(", ")
        );
      });
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      A.t = A.t || {};
      const R = ST.roll;
      const type = R.spType || "Single",
        mode = R.spMode || "Normal";
      const sp = C.spell || [];
      let h = `<div class="small muted" style="margin-bottom:6px">Tick at least one penalty to unlock a tier (+MM). Two penalties double that tier's Spell Damage; three also halve its Mana cost.</div>
     <div class="tw"><table class="pkt"><tr><th>Tier</th><th class="num">Base dmg</th><th>Roll penalty<div class="tiny muted">Grapple/Escape/Struggle</div></th><th>HP sacrifice<div class="tiny muted">Max HP</div></th><th>Sensitivity<div class="tiny muted">all Sensitivity Rolls</div></th><th class="num">MM</th><th class="num">Spell dmg</th><th class="num">Cost<div class="tiny muted">Single / AOE / Omni</div></th><th></th></tr>`;
      for (const [n, base, r, hp, s, mm] of PK_TIERS) {
        const p = pkPens(A, n),
          x = A.t[n] || {};
        const S = sp.find(z => z.tier === n);
        h += `<tr class="${p ? "" : "muted"}"><td><b>${n}</b>${p >= 3 ? ' <span class="chip pos">½ cost</span>' : p >= 2 ? ' <span class="chip pos">×2 dmg</span>' : ""}</td><td class="num">${base}</td>
       <td>${chk(`chars.${i}.adv.t.${n}.roll`, x.roll, "−" + r)}</td><td>${chk(`chars.${i}.adv.t.${n}.hp`, x.hp, "−" + hp + " HP")}</td><td>${chk(`chars.${i}.adv.t.${n}.sen`, x.sen, "+" + s)}</td>
       <td class="num">${p ? "+" + mm : "—"}</td><td class="num"><b>${S ? S.dmg : "—"}</b></td><td class="num">${p ? ["Single", "AOE", "Omni"].map(t => pkCost(n, t, "Normal", p)).join(" / ") : "—"}</td>
       <td>${p ? `<button class="sm alt" data-a="castSpell" data-t="${n}" title="Roll this spell in the Actions and Reactions with the casting options below">Cast</button>` : ""}</td></tr>`;
      }
      h += `</table></div>
     <div class="row" style="margin-top:8px"><div><label>Spell type</label>${sel(
       "roll.spType",
       Object.keys(PK_TYPES).map(k => [k, k === "AOE" ? "Area-of-Effect (AOE)" : k === "Single" ? "Single-Target" : k]),
       type
     )}<div class="tiny muted">${esc(PK_TYPES[type][1])}</div></div>
      <div><label>Casting mode</label>${sel(
        "roll.spMode",
        Object.keys(PK_MODES).map(k => [k, k + " (" + PK_MODES[k][0] + ")"]),
        mode
      )}<div class="tiny muted">${esc(PK_MODES[mode][1])}</div></div></div>
     ${sp.length ? `<div class="small" style="margin-top:6px">With these options: ${sp.map(z => `${z.tier} <b>${pkCost(z.tier, type, mode, z.pens)}</b> Mana`).join(" · ")} · current Mana ${ST.cur.mm}. All Combat Spells are Immediate. The Actions and Reactions uses the same type and mode.</div>` : ""}`;
      return h;
    }
  }
});
REG("Popularity Contest", {
  order: 30,
  // a roll of at least half the target's Max SP succeeds outright (while SP > 0)
  send(st, o, P, t, info) {
    const type = rollInfoType(info);
    if (st.cur.sp > 0 && OFFR.includes(type) && info.pct != null) {
      const raw = Math.round(info.pct * (C.dice[type] || 100)),
        need = fl((computeFor(t).stats.SP | 0) / 2);
      if (raw >= need) {
        P.def = [];
        P.label += " (Popularity Contest: " + raw + " ≥ " + need + ", succeeds)";
      }
      P.top = raw >= need;
      P.bot = raw < need;
    }
  }, // what the top / bottom 20% triggers follows success / failure
  // defending works the same way: the die (no modifiers) at least half the attacker's Max SP wins
  defendResult(st, o, win, p, k, lc) {
    const A = tabOf(p.fromId);
    if (!(st.cur.sp > 0) || !A || !lc || !["EVA", "ESC", "STR", "RES", "SHD", "BAR"].includes(k)) return win;
    if (win) {
      lc.top = true;
      lc.bot = false;
      return win;
    }
    const need = fl((computeFor(A).stats.SP | 0) / 2);
    if ((lc.raw | 0) >= need) {
      lc.top = true;
      lc.bot = false;
      log("Popularity Contest", "Roll " + lc.raw + " ≥ " + need + " (half " + tabName(A) + "'s Max SP): succeeds");
      return true;
    }
    lc.top = false;
    lc.bot = true;
    return win;
  },
  // at 0 SP: a penalty equal to Max SP
  mods(st, o) {
    const mx = st.cur._spMax | 0;
    if ((st.cur.sp | 0) <= 0 && mx)
      return ["ATT", "LEW", "GRA", "VIO", "CUR", "EVA", "ESC", "STR", "RES", "SHD", "BAR"].map(k => [
        k,
        -mx,
        "Popularity Contest (0 SP)"
      ]);
  },
  sync(st, o) {
    st.cur._spMax = computeFor(st).stats.SP | 0;
  }
});
// Righteous / Tainted: Branded Blessings and Curses (Tainted ones have Strength 50), disabled while their body part is at 0 HP
function brandSync(st, o, b) {
  const sC = computeFor(st);
  let k = 0;
  (st.bc || []).forEach(x => {
    const e = BYKEY[x.key];
    if (!e || e.b !== b || !x.branded) return;
    if (b === "Curse" && (x.str | 0) !== 50) {
      x.str = 50;
    }
    const dead = x.loc && sC.parts.some(p => p.n === x.loc) && sC.hpOf(x.loc) <= 0;
    if (dead && !x.dis) {
      x.dis = true;
      x.brandOff = 1;
    } else if (!dead && x.brandOff) {
      x.dis = false;
      delete x.brandOff;
    }
    if (!dead) k++;
  });
  o.v = k;
}
REG("Prodigious Spellslinger", {
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here)
  boosts: {
    traits: {
      "Overcharged": "Extra Damage if the number rolled is within the top 40%.",
      "Lock On": "AOE Spells can be made guaranteed for double the Mana.",
      "Double Cast": "Two additional Combat Spells for zero action on their next turn.",
      "Boom Expert": "AOE Spell cost is halved (rounded down).",
      "Omni-Directional": "Omni AP cost is lowered to 2 AP.",
      "Rune Trap": "All body parts are targeted.",
      "Magic Mimicry": "Can choose any Spell used by the last character from their previous turn.",
      "Copycat": "Can mimic and keep two Magic Traits.",
      "Charge Party": "Can Charge all allies.",
      "Careful Casting": "AOE and Omni Combat Spells never target allies.",
      "Selective Casting": "No additional AP cost.",
      "Rapid Fire": "Three Rapid Combat Spells can be cast back to back for 1 AP.",
      "Power Bomb": "Power AOE Combat Spells can target all characters.",
      "Dense Mix":
        "Combine Rapid, Power and Dense into one attack: roll doubled, damage tripled, all body parts targeted. Mana cost is tripled.",
      "Combo Spell":
        "Spend 1 TP to make a Combo Spell into a Magic Trait, permanently usable, regaining the Spells that made it.",
      "Mana Drip": "Increased to +½ (rounded down) of MR for every successful Offensive Roll.",
      "Sharing Is Caring": "Can transfer Mana to another Near or Far ally.",
      "Mana Aura": "Can transfer Mana to all Near or Far allies.",
      "Fatigue": "Can affect Near and Far opponents.",
      "Mana Cocoon": "Mana depleted is halved.",
      "Mana Loan": "Turns before receiving a penalty +5.",
      "Magic Devour": "Remove one Physical or Elemental Status Effect per Spell devoured.",
      "Anti-Magic": "Spell Tier is lowered to Moderate.",
      "Incorporeal": "Spell Tier is lowered to Moderate.",
      "Shift Phase": "Become invincible to everything for 1 turn. Once per Battle.",
      "Armory Creation": "Mana cost is halved (rounded down).",
      "Phantom Armor": "Mana cost is halved (rounded down)."
    }
  }
});
// Reserved Spirit: Combat Spells cost half the Mana, Mana Barrier double
REG("Reserved Spirit", {
  order: 30,
  manaCost(st, o, c, c0, spell) {
    return spell ? (st.roll.type.startsWith("SPELL:") ? fl(c / 2) : c) : c * 2;
  }
});
// Reckless Drive: Combat Spells cost double the Mana, Mana Barrier half
REG("Reckless Drive", {
  order: 30,
  manaCost(st, o, c, c0, spell) {
    return spell ? (st.roll.type.startsWith("SPELL:") ? c * 2 : c) : fl(c / 2);
  }
});
REG("Righteous", {
  order: 30,
  sync(st, o) {
    brandSync(st, o, "Blessing");
  },
  bcRowUI(st, o, i, row, e) {
    if (e.b === "Blessing")
      return `<div class="tiny" style="margin-top:3px">${chk("bc." + i + ".branded", !!row.branded, "Branded (Righteous)")}</div>`;
  }
});
const SIN = ["Pride", "Lust", "Gluttony", "Greed", "Sloth", "Wrath", "Envy"];
// Sloth: after an action (a roll or a Neutral Action Spell), repeat it once for 0 AP (Mana is still paid)
const slothOffer = () =>
  prompt_("Sloth", "Repeat the same action once more (no AP; Mana is still paid)?", [
    { label: "Repeat", fn: "slothRepeat", cls: "alt" },
    { label: "No", fn: "none" }
  ]);
const sinOf = st => {
  const o = recOf(st, "Sin Embodiment");
  return o ? o.tier | 0 : -1;
};
REG("Sharpshooter", {
  rules: { anyRange: 1, spellsNear: 1 }
});
// Shinobi No Jutsu: Specialized Equipment (Unique, Feathery, never equipped or aimed at). A Loadout of 3 kinds and 3 uses of each,
// refilled on a Rest (+1 to either every two Levels: o.upLoad / o.upUses; Enemies 3–7 by category). Traps are dropped on their
// Position and spring on everyone but the one who laid them who comes Near or leaves (an Evasion Roll of the number shown);
// Disruption is an Attack Roll at a whole Group (themselves included); Distraction costs 1 AP, Near.
// Left as rule text: aiming at a sprung Trap, Caltrops' Toxin below 50, restarting after a Pulse Grenade, the Sonic Grenade
// against Incendium Spells, Smoke Bomb's block on Neutral Spells / Physical Traits, changing Position while Threatened
const SHIN = {
  "Caltrops": { k: "trap", ev: 70 },
  "Ball Bearings": { k: "trap", ev: 30 },
  "Noise Maker": { k: "trap", ev: 80 },
  "Explosive Powder": { k: "trap", ev: 50 },
  "Flashbang": { k: "dis" },
  "Pulse Grenade": { k: "dis" },
  "Gooey Bomb": { k: "dis" },
  "Sonic Grenade": { k: "dis" },
  "Smoke Bomb": { k: "dist" },
  "Fake Threat": { k: "dist" },
  "Firecracker": { k: "dist" },
  "Glitter Bomb": { k: "dist" }
};
const shinMax = (st, o, up) => (st.id.type === "Enemy" ? CAT.indexOf(st.enemy.cat) + 3 : 3 + (up | 0));
const SHIN_TECH = [
  "Metallic Frame",
  "Refined Automatonic Pacification Equipment (R.A.P.E)",
  "Transformative Mech Suit"
];
function shinLegs(st, f) {
  return computeFor(st)
    .parts.filter(p => /Leg/.test(p.n))
    .map(p => f(p.n))
    .filter(Boolean)
    .join(", ");
}
REG("Shinobi No Jutsu", {
  order: 20,
  ability: {
    name: "Specialized Equipment",
    ui: () => {
      const o = recOf(ST, "Shinobi No Jutsu");
      if (!o) return "";
      const ix = ST.chars.indexOf(o),
        n = shinMax(ST, o, o.upLoad),
        L = (o.load = (o.load || []).slice(0, n));
      while (L.length < n) L.push("");
      let h =
        `<span class="tiny muted">Loadout</span>` +
        L.map((x, j) =>
          sel(`chars.${ix}.load.${j}`, [["", "—"]].concat(Object.keys(SHIN)), x, 'style="width:auto"')
        ).join("");
      const use = L.filter(Boolean);
      h += use.length
        ? sel(
            "",
            use.map(x => [x, x + " (" + (shinMax(ST, o, o.upUses) - ((o.used || {})[x] | 0)) + " left)"]),
            "",
            'class="abil-in" data-in="k" style="width:auto"'
          )
        : "";
      h +=
        pickTab(
          TABS.filter(t => t !== ST && rangeBetween(ST, t) === "Near"),
          "Firecracker target"
        ) +
        sel(
          "",
          ENC.groups.map(g => [g.id, groupLabel(g)]),
          (groupOf(ST) || {}).id || "",
          'class="abil-in" data-in="g" style="width:auto" title="Disruption: the Group"'
        );
      if (ST.id.type !== "Enemy")
        h += `<span class="tiny muted">Upgrades (${fl((ST.lvl.level | 0) / 2)})</span> Loadout ${num(`chars.${ix}.upLoad`, o.upLoad | 0, "s", "min=0")} Uses ${num(`chars.${ix}.upUses`, o.upUses | 0, "s", "min=0")}`;
      return h;
    },
    use: i => {
      const o = recOf(ST, "Shinobi No Jutsu"),
        n = i.k,
        S = SHIN[n];
      if (!o || !S) return false;
      o.used = o.used || {};
      if ((o.used[n] | 0) >= shinMax(ST, o, o.upUses)) {
        note("No " + n + " uses left (refilled on a Rest).");
        return false;
      }
      if (S.k !== "trap" && auto("abilityCost")) {
        if (ST.cur.ap < 1) {
          note("Needs 1 AP.");
          return false;
        }
      }
      if (n === "Fake Threat" && ST.cur.fakeThreat) {
        note("Fake Threat only works once a battle.");
        return false;
      }
      let out = "";
      if (S.k === "trap") {
        const ev = n === "Noise Maker" && hasName(ST, "Padded Paws") ? 40 : S.ev;
        placeTrap("Shinobi No Jutsu: " + n, { shin: n, ev, allies: 1, keep: 1 });
        out = n + " laid on " + groupLabel(groupOf(ST) || { id: "?" }) + " (Evasion " + ev + "+ to avoid)";
      } else if (S.k === "dis") {
        const g = ENC.groups.find(x => x.id === i.g) || groupOf(ST);
        const T = g ? g.members.map(tabOf).filter(Boolean) : [ST];
        const r = rollTotal(ST, "ATT");
        T.forEach(t =>
          pushIncoming(t, ST, { type: "ATT", label: n, total: r.total, dmg: 0, landBy: "Shinobi No Jutsu", shin: n })
        );
        out = n + ": Attack Roll " + r.total + " at " + T.map(tabName).join(", ");
      } else if (n === "Smoke Bomb") {
        const T = [ST].concat(TABS.filter(t => t !== ST && rangeBetween(ST, t) === "Near"));
        T.forEach(t =>
          addEffect(t, {
            name: "Smoke Bomb",
            src: tabName(ST),
            turns: 1,
            flags: { smoke: 1 },
            note: "Evasion and Offensive Rolls against them use a d10"
          })
        );
        out = "Smoke Bomb: " + T.map(tabName).join(", ") + " in the smoke (1 turn)";
      } else if (n === "Fake Threat") {
        ST.cur.fakeThreat = 1;
        const T = TABS.filter(t => t !== ST && !isAlly(t, ST) && rangeBetween(ST, t) === "Near");
        T.forEach(t => {
          t.cur.ap = fl((t.cur.ap | 0) / 2);
        });
        out = "Fake Threat: AP halved for " + (T.map(tabName).join(", ") || "no one");
      } else if (n === "Firecracker") {
        const t = tabOf(i.t);
        if (!t || rangeBetween(ST, t) !== "Near") {
          note("Pick a Near character.");
          return false;
        }
        pushIncoming(t, ST, {
          type: "ATT",
          label: "Firecracker",
          total: 0,
          dmg: 0,
          def: [],
          landBy: "Shinobi No Jutsu",
          shin: n
        });
        out = "Firecracker thrown at " + tabName(t);
      } else if (n === "Glitter Bomb") {
        const T = TABS.filter(t => t !== ST && !isAlly(t, ST) && rangeBetween(ST, t) === "Near");
        T.forEach(t =>
          addEffect(t, {
            name: "Glitter Bomb",
            src: tabName(ST),
            flags: { glitter: 1 },
            note: "Offensive Rolls in the top 20% fail (sneezing); 2 AP to remove"
          })
        );
        out = "Glitter Bomb: " + (T.map(tabName).join(", ") || "no one") + " covered";
      }
      if (S.k !== "trap" && auto("abilityCost")) ST.cur.ap -= 1;
      o.used[n] = (o.used[n] | 0) + 1;
      return out + " (" + (shinMax(ST, o, o.upUses) - o.used[n]) + " " + n + " left)";
    }
  },
  // what a Trap or a Disruption / Firecracker does when it lands (ST: whoever it hit)
  spellLand(p) {
    const n = p.shin,
      im = s => immuneTo(ST, s);
    if (n === "Caltrops")
      return (
        "Caltrops: " +
        (im("Bleed")
          ? "immune to Bleed"
          : shinLegs(ST, l => {
              if (ST.status.some(x => x.name === "Bleed" && x.part === l)) return "";
              ST.status.push({ name: "Bleed", turns: null, part: l, dmg: 2 });
              statusHook(ST, "Bleed");
              return l + " Bleed";
            }) || "no Legs")
      );
    if (n === "Ball Bearings") {
      if (im("Knock Down")) return "Ball Bearings: immune to Knock Down";
      if (!ST.status.some(x => x.name === "Knock Down")) {
        ST.status.push({ name: "Knock Down", turns: (STATUS["Knock Down"] || {}).turns ?? null });
        statusHook(ST, "Knock Down");
      }
      return "Ball Bearings: Knock Down";
    }
    if (n === "Noise Maker") {
      addEffect(ST, {
        name: "Noise Maker",
        src: p.from,
        turns: 1,
        flags: { gleamed: 1 },
        note: "Stealth / Invisibility don't hide them from Near characters"
      });
      return "Noise Maker: Stealth / Invisibility negated for 1 turn";
    }
    if (n === "Explosive Powder") {
      const c = computeFor(ST);
      return (
        "Explosive Powder: " +
        (shinLegs(ST, l => {
          const d = fl(c.maxOf(l) / 2);
          ST.hp[l] = Math.max(0, c.hpOf(l) - d);
          return l + " −" + d + " HP";
        }) || "no Legs")
      );
    }
    if (n === "Flashbang") {
      const OF = ["ATT", "LEW", "CUR", "GRA", "VIO"],
        RE = ["EVA", "BAR", "ESC", "STR", "RES"],
        a = rnd(5),
        b = rnd(5);
      addEffect(ST, {
        name: "Flashbang",
        src: p.from,
        turns: 1,
        dis: OF.filter((x, j) => j !== a - 1).concat(RE.filter((x, j) => j !== b - 1)),
        note:
          "Dazzled: only " +
          RNAME[OF[a - 1]] +
          " and " +
          RNAME[RE[b - 1]] +
          " (an impossible roll wastes the AP / fails)"
      });
      return (
        "Flashbang: d5 = " +
        a +
        ", d5 = " +
        b +
        ": only " +
        RNAME[OF[a - 1]] +
        " and " +
        RNAME[RE[b - 1]] +
        " for 1 turn"
      );
    }
    if (n === "Pulse Grenade") {
      const frame = SHIN_TECH.some(x => hasName(ST, x)) || ownsAny(ST, ["Tool Conversion: Robotification"]),
        cy = computeFor(ST).cyber && computeFor(ST).cyber.parts.size;
      if (!frame && !cy) return "Pulse Grenade: no Tech affected (Items: by hand)";
      addEffect(ST, {
        name: "Pulse Grenade",
        src: p.from,
        dis: frame ? ALL_ROLLS : [],
        flags: { pulse: 1 },
        note:
          (frame ? "No actions but Restarting" : "Cybernetic Mod Effects disabled") +
          " until Restarted (1 AP, then 1 turn of cooldown); High Tech Items stop too"
      });
      return "Pulse Grenade: " + (frame ? "Tech body shut down" : "Cybernetic Mods disabled") + " until Restarted";
    }
    if (n === "Gooey Bomb") {
      if (ST.traits.some(o => o.on !== false && BYKEY[o.key] && /^Glacialis/.test(BYKEY[o.key].n)))
        return "Gooey Bomb: Glacialis breaks it at once";
      const L = computeFor(ST)
        .parts.map(x => x.n)
        .filter(x => /Arm|Leg/.test(x));
      ST.boundStr = ST.boundStr || {};
      ST.boundBy = ST.boundBy || {};
      L.forEach(l => {
        ST.bound[l] = true;
        ST.boundStr[l] = 80;
        ST.boundBy[l] = { by: p.fromId, name: "Gooey Bomb" };
      });
      return "Gooey Bomb: " + (L.join(", ") || "nothing") + " Bound (Escape 80+ frees one limb)";
    }
    if (n === "Sonic Grenade") {
      if (!hasName(ST, "Animal Ears")) return "Sonic Grenade: no Animal Ears, no effect";
      addEffect(ST, {
        name: "Sonic Grenade",
        src: p.from,
        turns: 1,
        mods: { OFF: -100, REACT: -100 },
        note: "−100 to all rolls"
      });
      return "Sonic Grenade: −100 to all rolls for 1 turn";
    }
    if (n === "Firecracker") {
      ST.cur.ap = Math.max(0, (ST.cur.ap | 0) - 1);
      const c = computeFor(ST).cov.parts.Chest;
      if (!c || !c.covered) return "Firecracker: no clothing to burn, −1 AP";
      return (
        "Firecracker: " +
        clothAccept(
          Object.assign({}, p, {
            cloth: { part: "Chest", whole: false, simple: !!ST.simpleCloth, dress: false, name: "clothing" },
            dmg: 20
          })
        ) +
        " · −1 AP"
      );
    }
    return "";
  },
  // Glitter Bomb: an Offensive Roll in the top 20% fails
  always: {
    raw(st, r, dice, type) {
      const g = fxFlag(st, "glitter");
      if (g && OFFR.includes(type) && dice && r > 0.8 * dice)
        return [0, "Glitter Bomb: a top-20% roll, sneezing, it fails"];
    }
  },
  rest(st, o) {
    if (o.used && Object.keys(o.used).length) {
      o.used = {};
      return "Shinobi No Jutsu: Specialized Equipment uses refilled";
    }
  },
  battleEnd(st) {
    delete st.cur.fakeThreat;
  }
});
// Silver Heart: each use of Sacratus (2 per action imbued), a Sanitization Spell (by tier and type) or a Blessing Trait (Max Blessing
// Strength ÷ 5) costs that much True Damage (Main Body; spread it by hand) and the same penalty on a d6 roll on their next turn;
// passive Blessing Traits every turn while on (switch them off for 0 AP)
const SH_SAN = {
    Minor: [5, 10, 15],
    Moderate: [10, 20, 30],
    Major: [15, 30, 45],
    Monumental: [20, 40, 60],
    Magnificent: [25, 50, 75]
  },
  SH_ROLL = ["ATT", "GRA", "EVA", "ESC", "STR", "RES"];
const shBless = st =>
  fl(Math.max(0, ...st.bc.filter(o => BYKEY[o.key] && BYKEY[o.key].b === "Blessing").map(o => o.str | 0)) / 5);
function silverCost(st, n, why) {
  if (!(n > 0)) return "";
  trueHit(st, "Main Body", n, "Silver Heart");
  const d = rnd(6),
    k = SH_ROLL[d - 1];
  addEffect(st, {
    name: "Silver Heart (" + why + ")",
    src: "Silver Heart",
    turns: 2,
    mods: { [k]: -n },
    note: "−" + n + " " + RNAME[k] + " on their next turn"
  });
  return "Silver Heart (" + why + "): " + n + " True Damage, d6 = " + d + ": −" + n + " " + RNAME[k] + " next turn";
}
const shIsBless = e => !!e && e.b === "BCTrait" && e.g === "Blessing Traits";
REG("Silver Heart", {
  order: 20,
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here)
  boosts: { grant: ["Sacratus"], traits: {} },
  rules: { keepBlessings: 1 },
  afterRoll(st, o, res, sent) {
    if (!sent || !sent.length) return;
    const ts = curTraitSpell();
    let n = 0,
      why = "";
    if ((st.roll.imbue || []).includes("Sacratus")) {
      n += 2;
      why = "Sacratus";
    }
    if (ts && ts.e && ts.e.g === "Sanitization") {
      const v = (SH_SAN[tsTier(ts)] || [0, 0, 0])[["Single", "AOE", "Omni"].indexOf(tsType(ts))] | 0;
      n += v;
      why = (why ? why + ", " : "") + ts.name;
    }
    if (ts && shIsBless(ts.e)) {
      n += shBless(st);
      why = (why ? why + ", " : "") + ts.name;
    }
    const t = silverCost(st, n, why);
    if (t) log("Silver Heart", t);
  },
  abilityUsed(st, o, e) {
    if (shIsBless(e)) return silverCost(st, shBless(st), e.n);
  },
  turnStart(st, o, notes) {
    const L = st.traits.filter(
      x => x.on !== false && shIsBless(BYKEY[x.key]) && /Passive/.test(BYKEY[x.key].meta || "")
    );
    if (L.length) {
      const t = silverCost(st, shBless(st) * L.length, L.map(x => BYKEY[x.key].n).join(", "));
      if (t) notes.push(t);
    }
  }
});
REG("Sin Embodiment", {
  order: 40,
  // Pride: temporary roll modifiers don't apply in battle
  tempMods(st, o, m) {
    if (m && st.cur.inBattle && (o.tier | 0) === 0)
      return Object.fromEntries(Object.entries(m).filter(([k]) => !isRollMod(k)));
  },
  // Greed: unequipped items weigh nothing, equipped ones double
  itemWeightX(st, o, x, item) {
    if ((o.tier | 0) === 3) return item.eq ? 2 : 0;
  },
  // Sloth: AP costs double, and the same action can be repeated once for free
  apCost(st, o, w) {
    if ((o.tier | 0) === 4 && !st.roll._sloth) return w * 2;
  },
  // Wrath: Spell Damage doubles too (the data doubles Physical Damage)
  mods(st, o) {
    if ((o.tier | 0) === 5) return [["SD*", 2, "Sin Embodiment (Wrath)"]];
  },
  afterRoll(st, o, res) {
    const R = st.roll,
      type = R.type || "";
    const act = OFFR.includes(type) || /^(SPELL|TSPELL|SR):/.test(type);
    if (!act || R._sloth) return;
    if ((o.tier | 0) === 4) slothOffer();
    if ((o.tier | 0) === 5 && (res.dmg | 0) > 0)
      prompt_(
        "Wrath",
        res.dmg + " damage to one of their own body parts:",
        C.parts.filter(p => C.hpOf(p.n) > 0).map(p => ({ label: p.n, fn: "wrathSelf", arg: { part: p.n, d: res.dmg } }))
      );
  },
  prompts: {
    slothRepeat() {
      const R = ST.roll;
      R._sloth = 1;
      const keep = R.autoAP;
      R.autoAP = false;
      try {
        doCombatRoll();
      } finally {
        R.autoAP = keep;
        delete R._sloth;
      }
      log("Sloth", "Same action repeated (no AP)");
    },
    wrathSelf(a) {
      if (!a) return;
      const b = C.hpOf(a.part);
      ST.hp[a.part] = Math.max(0, b - a.d);
      log("Wrath", a.part + " −" + a.d + " HP (self-inflicted)");
    }
  },
  spellCast(st, o) {
    if ((o.tier | 0) === 4 && !st.roll._sloth) slothOffer();
  },
  // Lust: +40 PP each turn
  turnStart(st, o, notes) {
    if ((o.tier | 0) === 1) {
      const sC = computeFor(st);
      st.cur.pp = Math.min(sC.ppMax, st.cur.pp + 40);
      notes.push("Lust: +40 PP");
    }
  },
  // Envy: SP from damaging items, stealing and inflicting Curses; full SP for taking a Virginity or Defeating someone
  clothHitBy(A, o) {
    if ((o.tier | 0) === 6) addSP(A, 4, "Envy (damaged an item)");
  },
  onSpecialUsed: {
    "Sticky Fingers"(A, o, p, r) {
      if ((o.tier | 0) === 6 && !/nothing/.test(r)) addSP(A, 4, "Envy (took an item)");
      return r;
    }
  },
  curseInflicted(A, o) {
    if ((o.tier | 0) === 6) addSP(A, 4, "Envy (inflicted a Curse)");
  },
  curseOn(A, o) {
    if ((o.tier | 0) === 6) addSP(A, 4, "Envy (triggered a Curse)");
  },
  landed(A, o, T, p) {
    if ((o.tier | 0) !== 6 || !T || !p) return;
    const tC = computeFor(T);
    const h = p.type === "VIO" ? { P: "Pussy", A: "Ass", O: "Oral", CK: "Cock" }[p.zone] : null;
    const vir = { Pussy: "Untouched Flower", Ass: "Unstretched", Oral: "Oral Innocence", Cock: "Herbivore" }[h];
    if (tC.parts.some(x => x.n === "Main Body") && tC.hpOf("Main Body") <= 0)
      addSP(A, "max", "Envy (Defeated " + tabName(T) + ")");
    else if (vir && (T.pen[h] | 0) >= 5 && charNamed(T, vir))
      addSP(A, "max", "Envy (took " + tabName(T) + "'s Virginity)");
  },
  // Gluttony: devoured items' Traits fade with a Rest
  always: {
    rest(st) {
      const g = st.chars.concat(st.traits).filter(o => o.glut);
      if (g.length) {
        st.chars = st.chars.filter(o => !o.glut);
        st.traits = st.traits.filter(o => !o.glut);
        return "Gluttony: devoured Traits fade (" + g.map(o => BYKEY[o.key].n).join(", ") + ")";
      }
    }
  },
  ability: {
    cost: {},
    ui: () => {
      const s = sinOf(ST);
      if (s !== 2) return `<span class="tiny muted">${esc(SIN[s] || "")}</span>`;
      const L = ST.items.filter(o => o.eq && !o.dropped && BYKEY[o.key]);
      return L.length
        ? sel(
            "",
            L.map(o => [o.id, itemName(o) + " (ID " + (o.od | 0) + ")"]),
            "",
            'class="abil-in" data-in="k" style="width:auto"'
          )
        : '<span class="tiny muted">nothing equipped</span>';
    },
    ok: () => (sinOf(ST) === 2 ? "" : SIN[sinOf(ST)] + " has no action (it works by itself)"),
    use: i => {
      const o = ST.items.find(x => x.id === i.k);
      if (!o) return false;
      if (auto("abilityCost")) {
        if (ST.cur.ap < 1) {
          note("Gluttony needs 1 AP.");
          return false;
        }
        ST.cur.ap--;
      }
      const e = BYKEY[o.key],
        t1 = tierOf(e, o, 1),
        hp = o.od | 0,
        mm = (((t1 && t1[1]) || {}).MM | 0) + (o.mm | 0);
      ST.hp["Main Body"] = Math.min(C.maxOf("Main Body"), C.hpOf("Main Body") + hp);
      ST.cur.mm = Math.min(C.stats.MM, ST.cur.mm + mm);
      const keys = (o.mods || [])
        .filter(m => m && typeof m === "object" && !m.disabled)
        .flatMap(m => [m.trait, m.trait2, m.soul])
        .filter(k => k && BYKEY[k]);
      keys.forEach(k => {
        const x = BYKEY[k];
        const rec = { id: uid(), key: k, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true, glut: 1 };
        (["Body", "Soul"].includes(x.b) ? ST.chars : ST.traits).push(rec);
      });
      ST.items = ST.items.filter(x => x !== o);
      return (
        itemName(o) +
        " devoured (−1 AP): +" +
        hp +
        " HP, +" +
        mm +
        " Mana" +
        (keys.length ? " · usable until a Rest: " + keys.map(k => BYKEY[k].n).join(", ") : "")
      );
    }
  }
});
// Style Is Substance: roll the three Trending Categories (ability), then the worn clothing is checked against them
const AW_CD = [50, 100, 150, 200, 250, 300, 350, 400, 450, 500];
const STYLE16 = [
  "Practical",
  "Skimpy",
  "Comfy",
  "Form Fitting",
  "Classy",
  "Plain",
  "Cute",
  "Well-Worn",
  "Fortified",
  "Super",
  "Sexy",
  "Ugly",
  "Cool",
  "Passé",
  "Slutty",
  "Conservative"
];
function trendState(st) {
  const t = st.cur.trend;
  if (!t || !hasName(st, "Style Is Substance")) return null;
  const L = (st.simpleCloth ? [] : st.clothes).filter(c => c.eq !== false);
  const flip = !!computeFor(st).flags.contrarian;
  const cd = L.reduce((a, c) => a + Object.keys(c.parts).reduce((b, p) => b + effCd(c, p), 0), 0);
  const r = { outfit: L.length <= t.max, flavor: L.some(c => styleOf(c) === t.style), weight: cd <= t.cd };
  if (flip) for (const k in r) r[k] = !r[k];
  return r;
}
REG("Special", {
  rules: { doubleTraits: 1, doubleEP: 1 }
});
REG("Style Is Substance", {
  order: 30,
  // Outfit Composition met: Direct and Sexual damage hits SP first; not met: SP doesn't protect clothing
  damaged(st, o, r) {
    const s = trendState(st);
    if (s && s.outfit && r.d > 0 && st.cur.sp > 0) {
      const n = Math.min(st.cur.sp, r.d);
      st.cur.sp -= n;
      r.d -= n;
      r.txt += "Style Is Substance: SP absorbs " + n + " · ";
    }
    return r;
  },
  clothHitBefore(st, o) {
    const s = trendState(st);
    return !!(s && !s.outfit);
  },
  // Flavor of the Moment: SP gains doubled when met, none when not
  spGain(st, o, n) {
    const s = trendState(st);
    return s && n > 0 ? (s.flavor ? n * 2 : 0) : n;
  },
  // Aesthetic Weight: Max SP ×2 or ½
  sync(st, o) {
    const s = trendState(st);
    if (s) {
      setCond(o, "Aesthetic Weight bonus", s.weight);
      setCond(o, "Aesthetic Weight penalty", !s.weight);
    }
  },
  ability: {
    ui: () => {
      const t = ST.cur.trend;
      return t
        ? `<span class="tiny">${esc("Trend: ≤" + t.max + " pieces · " + t.style + " · ≤" + t.cd + " CD")}</span>`
        : "";
    },
    use: () => {
      ST.cur.trend = { max: rnd(6), style: STYLE16[rnd(16) - 1], cd: AW_CD[rnd(10) - 1] };
      const s = trendState(ST);
      return (
        "Outfit Composition ≤" +
        ST.cur.trend.max +
        " pieces (" +
        (s.outfit ? "met" : "not met") +
        ") · Flavor of the Moment: " +
        ST.cur.trend.style +
        " (" +
        (s.flavor ? "met: SP gains doubled" : "not met: no SP gains") +
        ") · Aesthetic Weight ≤" +
        ST.cur.trend.cd +
        " CD (" +
        (s.weight ? "met: Max SP ×2" : "not met: Max SP ½") +
        ")"
      );
    }
  }
});
REG("Tainted", {
  order: 30,
  sync(st, o) {
    brandSync(st, o, "Curse");
  },
  bcRowUI(st, o, i, row, e) {
    if (e.b === "Curse")
      return `<div class="tiny" style="margin-top:3px">${chk("bc." + i + ".branded", !!row.branded, "Branded (Tainted: Strength 50, permanent)")}</div>`;
  }
});
const VIRTUE = ["Humility", "Chastity", "Temperance", "Charity", "Diligence", "Patience", "Kindness"];
const virtueOf = st => {
  const o = recOf(st, "Virtue Embodiment");
  return o ? o.tier | 0 : -1;
};
const temperanceOn = () => TABS.some(t => virtueOf(t) === 2 && t.cur.inBattle);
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
  const o = recOf(st, "Toxicology");
  return o ? o.tier | 0 : -1;
};
const toxMax = st =>
  st.id.type === "Enemy" ? TOX_ENEMY[st.enemy.cat] || 3 : (TOX_MAX[toxOf(st)] || 1) + fl(((st.lvl.level | 0) - 1) / 2);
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
  return st.id.type === "Enemy"
    ? TAL_BASE[j] * (TAL_CAT[st.enemy.cat] || 1)
    : TAL_BASE[j] + TAL_UP[j] * Math.max(0, (st.lvl.level | 0) - 1);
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
REG("Talisman User", {
  order: 5,
  orders: { rest: 5 },
  // Spells and Barriers need Talismans of that tier (2 for AOE, 4 for Omni; doubled for a longer Sustained Spell); they don't cost Mana
  castBlock(st, o, tier) {
    const n = talNeed(st) * (st.roll.talExtend ? 2 : 1);
    return trkGet(st, "tal_" + tier) >= n
      ? ""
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
    trkAdd(st, "tal_" + tier, -n);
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
    return (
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
    trkAdd(st, "tal_" + s.tier, -n);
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
    const L = TAL_T.filter(t => trkGet(st, "tal_" + t) > 0).map(t => ({
      id: "tal:" + t,
      label: t + " Talisman (" + trkGet(st, "tal_" + t) + ")",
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
      trkAdd(st, "tal_" + t, -1);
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
        c = trk(ST).chast;
      return (
        `<span class="tiny muted">Barrier set</span>` +
        sel("cur.talBar.tier", TAL_T, B.tier || "Minor") +
        num("cur.talBar.n", B.n || 1, "s", 'min="1"') +
        chk("cur.talBar.dbl", !!B.dbl, "Pay Mana (×2)") +
        (hasName(ST, "Chastity Barrier")
          ? `<span class="tiny muted">· Chastity Talisman${c ? " " + c.str + (c.half ? " (half off)" : "") : ""}</span>` +
            sel(
              "",
              TAL_T.map(t => [t, t]),
              "Minor",
              'class="abil-in" data-in="k" style="width:auto"'
            ) +
            sel(
              "",
              [
                ["Genitalia", "Genitalia"],
                ["Nipples", "Nipples"]
              ],
              (c && c.loc) || "Genitalia",
              'class="abil-in" data-in="r" style="width:auto"'
            ) +
            numIn("n", 1)
          : "")
      );
    },
    ok: () => "",
    use: i => {
      const c = trk(ST).chast;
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
      trkAdd(ST, "tal_" + t, -n);
      const per = [2, 4, 6, 8, 10][TAL_T.indexOf(t)];
      const C2 = (trk(ST).chast = c || { str: 0, loc: i.r || "Genitalia", half: 0 });
      C2.str = Math.min(200, C2.str + per * n);
      return "Chastity Talisman (" + C2.loc + "): Strength " + C2.str + " (−" + n + " " + t + ")";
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
    if (trkGet(st, "tal_" + t) < n) return { err: "needs " + n + " " + t + " Barrier Talisman" + (n > 1 ? "s" : "") };
    if (str < cost)
      return { err: n + " " + t + " Barrier Talisman" + (n > 1 ? "s" : "") + ": Strength " + str + " < " + cost };
    if (mm && auto("spellMana") && manaHave(st) < mm) return { err: "needs " + mm + " Mana to double" };
    if (!dry) {
      trkAdd(st, "tal_" + t, -n);
      if (mm && auto("spellMana")) manaSpend(st, mm);
    }
    return { txt: n + " " + t + " Barrier Talisman" + (n > 1 ? "s" : "") + " (Strength " + str + " ≥ " + cost + ")" };
  },
  reaction: {
    has: () => hasName(ST, "Mana Barrier"),
    when: p => OFFR.includes(p.type) || p.type === "SPELL",
    label: "Barrier Talismans",
    run: p => {
      const B = ST.cur.talBar || {},
        t = B.tier || "Minor",
        n = Math.max(1, B.n | 0 || 1);
      if (trkGet(ST, "tal_" + t) < n) return { txt: "needs " + n + " " + t + " Talisman" + (n > 1 ? "s" : "") };
      const mm = B.dbl ? n * talMana(t) : 0;
      if (mm && auto("spellMana") && manaHave(ST) < mm) return { txt: "needs " + mm + " Mana to double" };
      trkAdd(ST, "tal_" + t, -n);
      if (mm && auto("spellMana")) manaSpend(ST, mm);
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
              ", blocked"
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
  apCost(st, o, w, spell, ts) {
    return ts && ts.e && ["Enthrallment", "Curse Traits"].includes(ts.e.g) ? w + 1 : w;
  },
  imbueCost(st, o, c, n) {
    return n === "Malignus" ? c + 1 : c;
  },
  afterRoll(st, o, res, sent) {
    if (!tarnishedUse(st)) return;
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
    toxBone(a) {
      if (a) {
        addStatus(a);
        log("Bone Brittle", a + " applied");
      }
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
      if (T && p && p.toxin) return " · " + toxApply(T, A, p.toxin.n, p.total);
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
            k = e.stack | 1;
          if (n === "Toxic Trip") {
            const d = Math.ceil(sC.totalHPmax * 0.1) * k;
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
                btns: [
                  { label: "Broken", fn: "toxBone", arg: "Broken", cls: "primary" },
                  { label: "Concussed", fn: "toxBone", arg: "Concussed" }
                ]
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
    mechSync(st, o);
  },
  // Full Mech: Damage Negation dice = installed Cybernetics × 5; battery Mana for every roll and change of Position; a Rest recharges it
  mods(st, o) {
    if ((o.tier | 0) !== 1) return;
    const L = [],
      n = mechCyb(st);
    if (n) L.push(["DNEG", 5 * n, "Full Mech Mode (Cybernetics ×" + n + " × 5)"]);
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
  afterRoll(st, o, res, sent) {
    if ((o.tier | 0) !== 1 || !(sent && sent.length)) return;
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
        (to ? "the Special Gemstone (" + mechBat(ST) + " Mana)" : "the Internal Battery (" + mechBat(ST) + ")") +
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
    has: () => techOn(ST) && ST.coc === "auto",
    when: p => OFFR.includes(p.type) || /SPELL/.test(p.type || ""),
    label: "C.O.C.B.L.O.C (block)",
    run: p => {
      const n = (p.total | 0) + 25;
      if (!techSpend(ST, n, "C.O.C.B.L.O.C")) return { txt: "C.O.C.B.L.O.C: not enough battery Mana (" + n + ")" };
      return { negate: 1, txt: "C.O.C.B.L.O.C blocked it (−" + Math.ceil(n * techX(ST)) + " battery Mana)" };
    }
  },
  always: {
    // Power Armor: 5 battery Mana a roll; recharged on a Rest; battery Mana Recovery +5 per Integrated Magic Trait × batteries
    afterRoll(st, res, sent) {
      if (mechFull(st) || !paOn(st) || !(sent && sent.length)) return;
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
      const B = paBatteries(st);
      if (!B.length || st.cur.paOff) return;
      const m = B.reduce((a, o) => a + (paOf(o).intM | 0), 0) * 5 * B.length;
      if (!m) return;
      B.forEach(c => (c.gemMM = Math.min(paCap(c), paMM(c) + fl(m / B.length))));
      notes.push("Power Armor batteries +" + m + " Mana");
    },
    // C.O.C.B.L.O.C Assisted: a failed Barrier Roll still protects, for 100 battery Mana
    barrierResult(st, res, p) {
      if (res.win || !techOn(st) || st.coc !== "assist") return;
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
      const on = techOn(st) && st.coc === "auto",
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
    if (!OFFR.includes(type) || R._sloth || (o.tier | 0) !== 4) return;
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
    if ((o.tier | 0) !== 1) return;
    const nearL = TABS.filter(t => t !== st && rangeBetween(st, t) === "Near");
    if (nearL.length) {
      nearL.forEach(t => (t.cur.pp = Math.max(0, (t.cur.pp | 0) - 40)));
      notes.push("Chastity: −40 PP to " + nearL.map(tabName).join(", "));
    }
  },
  aura: {
    // Humility: +5 to anyone above their Level / Category (once, whoever has it)
    mods(owner, o, st) {
      if (TABS.find(t => t !== st && virtueOf(t) === 0 && aboveOf(st, t)) === owner)
        return ["OFF", "EVA", "ESC", "STR", "RES"].map(k => [k, 5, "Humility (respected)"]);
    },
    // Patience: allies Near them gain +2 BPD (cumulative) and +2 SP each turn
    turnStart(owner, o, st, notes) {
      const nearL = TABS.filter(t => t !== st && rangeBetween(st, t) === "Near");
      if (nearL.find(t => isAlly(t, st) && virtueOf(t) === 5) !== owner) return;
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
      const own = virtueOf(st) === 6,
        kind = TABS.find(x => x !== st && isAlly(x, st) && virtueOf(x) === 6);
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
        if (e && !TABS.some(x => x !== t && isAlly(x, t) && virtueOf(x) === 5 && rangeBetween(x, t) === "Near"))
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
      if (v !== 3) return `<span class="tiny muted">${esc(VIRTUE[v] || "")}</span>`;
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
    ok: () => (virtueOf(ST) === 3 ? "" : VIRTUE[virtueOf(ST)] + " has no action (it works by itself)"),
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
