REG("Sharpshooter", {
  rules: { anyRange: 1, spellsNear: 1 }
});
// Shinobi No Jutsu: Specialized Equipment (Unique, Feathery, never equipped or aimed at). A Loadout of 3 kinds and 3 uses of each,
// refilled on a Rest (+1 to either every two Levels: o.upLoad / o.upUses; Enemies 3–7 by category). Traps are dropped on their
// Position and spring on everyone but the one who laid them who comes Near or leaves (an Evasion Roll of the number shown);
// Disruption is an Attack Roll at a whole Group (themselves included); Distraction costs 1 AP, Near.
// A laid Trap keeps its OD (Caltrops 4, Ball Bearings 10, Noise Maker 1, Explosive Powder 1): once sprung it can be Targeted with AOE and
// Omni Actions (shinTrapsHit, from encounter.js sendIncoming): the damage comes off its OD, and at 0 it is gone.
// A Distraction lets them freely Change Position while Threatened or Surrounded (flags.freeMove for the Turn); while Smoke Bomb is on
// them, Characters can't be Targeted by Neutral Action Spells or Physical Traits (smokeBlock); the Sonic Grenade Negates an Incendium
// Spell for 1 AP, no Roll (a reaction, using one up). Caltrops' Toxin below 50 (p.evaT); restarting after a Pulse Grenade (techRestart)
const SHIN = {
  "Caltrops": { k: "trap", ev: 70, od: 4 },
  "Ball Bearings": { k: "trap", ev: 30, od: 10 },
  "Noise Maker": { k: "trap", ev: 80, od: 1 },
  "Explosive Powder": { k: "trap", ev: 50, od: 1 },
  "Flashbang": { k: "dis" },
  "Pulse Grenade": { k: "dis" },
  "Gooey Bomb": { k: "dis" },
  "Sonic Grenade": { k: "dis" },
  "Smoke Bomb": { k: "dist" },
  "Fake Threat": { k: "dist" },
  "Firecracker": { k: "dist" },
  "Glitter Bomb": { k: "dist" }
};
// "Traps cannot be Targeted until they have been Triggered at least Once. Afterwards, they can be Targeted as normal with AOE and
// Omni Actions": an AOE / Omni roll with damage at the characters of a Position (T) hits the sprung Traps there
function shinTrapsHit(T, dmg) {
  if (!(dmg > 0) || !ENC.traps) return "";
  const gs = new Set(T.map(t => (groupOf(t) || {}).id).filter(Boolean)),
    out = [];
  ENC.traps.slice().forEach(tr => {
    if (tr.devious && tr.sprung && gs.has(tr.group)) return out.push(dtDmg(tr, dmg));
    if (!(tr.shin || tr.prison) || !tr.sprung || tr.od == null || !gs.has(tr.group)) return;
    if (tr.prison) return out.push(prisonDmg(tr, dmg)); // P.R.I.S.O.N: Targeted after it has been Triggered at least Once
    tr.od = Math.max(0, tr.od - dmg);
    if (!tr.od) ENC.traps = ENC.traps.filter(x => x !== tr);
    out.push(tr.shin + (tr.od ? " OD " + tr.od : " destroyed"));
  });
  return out.length ? " · Traps hit: " + out.join(", ") : "";
}
// Every Two Levels: +1 to either the Loadout or the Uses (the Loadout's upgrades are counted first)
const shinUp = (st, o, k) => {
  const n = fl(charLv(st, "Shinobi No Jutsu") / 2),
    load = Math.min(o.upLoad | 0, n);
  return k === "load" ? load : Math.min(o.upUses | 0, n - load);
};
// Heroines, Villains and Distinguished: the Loadout is set once it has gone into a Battle (o.loadSet) and changes only during a Long
// Rest (cur.repaired._long, until the next Battle); Enemies aren't limited
const shinLocked = (st, o) => st.id.type !== "Enemy" && !!o.loadSet && !(st.cur.repaired || {})._long;
const shinMax = (st, o, k) =>
  rankOf(st).id.type === "Enemy" ? CAT.indexOf(rankOf(st).enemy.cat) + 3 : 3 + shinUp(st, o, k);
const SHIN_TECH = [
  "Metallic Frame",
  "Refined Automatonic Pacification Equipment (R.A.P.E)",
  "Transformative Mech Suit"
];
// Pulse Grenade: the items it shuts down (Power Armor, a Cellphone, an Audio Recorder, All High Tech Items)
const pulseTech = o => {
  const e = BYKEY[o.key];
  return !!e && (e.s === "High Tech" || /^(Cellphone|Audio Recorder)/.test(e.n) || /Power Armor/.test(itemName(o)));
};
// Restarting (1 AP; the Restart button on the effect): the Tech comes back after a 1 Turn Cooldown; a Metallic Frame, R.A.P.E,
// Transformative Mech Suit or Tool Character makes no Actions for that Turn, Cybernetics only lose their Mod Effects during it
function techRestart(st, i) {
  const e = st.temps[i];
  if (!e || !(e.flags && e.flags.restart)) return;
  if (st.cur.inBattle && auto("abilityCost")) {
    if ((st.cur.ap | 0) < 1) {
      log(e.name, "Restarting needs 1 AP");
      return;
    }
    st.cur.ap -= 1;
  }
  const ht = e.flags.hackStr ? e.flags.tech || "body" : "", // a hack: only the Tech it is on (reg/physical.js, Gremlin)
    hi = ht && (st.items || []).find(o => o.id === ht);
  if (hi) {
    st.temps.splice(i, 1);
    delete hi.pulseOff;
    delete hi.hackOff;
    hi.empOff = st.cur.turn | 0;
    log(e.name, itemName(hi) + " Restarted" + (st.cur.inBattle ? " (−1 AP)" : "") + ": 1 Turn of Cooldown");
    return;
  }
  const frame = (e.dis || []).length > 0 || (ht === "body" && techBody(st)),
    pa = !!e.flags.techOff || ht === "pa";
  st.temps.splice(i, 1);
  (st.items || []).forEach(o => {
    if (!o.pulseOff || o.hackOff || ht) return;
    delete o.pulseOff;
    o.empOff = st.cur.turn | 0; // usable again once this Turn has passed (EMP Ray's turnStart clears it)
  });
  addEffect(st, {
    name: "Restarting",
    src: e.name,
    turns: 1,
    dis: frame ? ALL_ROLLS : [],
    flags: Object.assign({ pulse: 1 }, pa ? { techOff: 1 } : {}),
    note: frame ? "Restarted: no Actions for 1 Turn" : "Restarted: the Tech is back after a 1 Turn Cooldown"
  });
  log(e.name, "Restarted" + (st.cur.inBattle ? " (−1 AP)" : "") + ": 1 Turn of Cooldown");
}
// Specialized Equipment is Held: using one needs an Arm (or Tentacle) that isn't Bound
const shinHand = st => {
  const L = computeFor(st).parts.filter(p => /Arm|Tentacle/.test(p.n));
  return !L.length || L.some(p => !st.bound[p.n]);
};
function shinLegs(st, f) {
  return computeFor(st)
    .parts.filter(p => /Leg/.test(p.n))
    .map(p => f(p.n))
    .filter(Boolean)
    .join(", ");
}
// Smoke Bomb on t: the Physical Trait or Neutral Action Spell named n can't Target them (the reason, or "")
function smokeBlock(t, n) {
  if (!n || !fxFlag(t, "smoke")) return "";
  const e = E.find(x => x.n === n && x.b !== "Item");
  return e && (e.b === "Physical" || (e.b === "Magic" && /Neutral Action/.test(e.meta || ""))) ? "Smoke Bomb" : "";
}
// a Sonic Grenade in the Loadout with a use left, and an Arm to throw it
const shinCan = (st, n) => {
  const o = recOf(st, "Shinobi No Jutsu");
  return !!o && (o.load || []).includes(n) && ((o.used || {})[n] | 0) < shinMax(st, o, "uses") && shinHand(st);
};
const incendiumSpell = p => p.type === "SPELL" && (p.imbue || []).some(n => /^Incendium/.test(n));
REG("Shinobi No Jutsu", {
  order: 20,
  // the Sonic Grenade deployed defensively against an Incendium Spell: Negated for 1 AP, without the need to Roll
  reaction: {
    has: () => shinCan(ST, "Sonic Grenade"),
    when: incendiumSpell,
    label: "Sonic Grenade (Negate the Incendium Spell, 1 AP)",
    run: p => {
      if (auto("abilityCost") && (ST.cur.ap | 0) < 1) return { txt: "the Sonic Grenade needs 1 AP" };
      if (auto("abilityCost")) ST.cur.ap -= 1;
      const o = recOf(ST, "Shinobi No Jutsu");
      o.used = o.used || {};
      o.used["Sonic Grenade"] = (o.used["Sonic Grenade"] | 0) + 1;
      return { negate: 1, txt: "Sonic Grenade: the Incendium Spell is Negated (−1 AP, no Roll)" };
    }
  },
  ability: {
    name: "Specialized Equipment",
    ui: () => {
      const o = recOf(ST, "Shinobi No Jutsu");
      if (!o) return "";
      const ix = ST.chars.indexOf(o),
        n = shinMax(ST, o, "load"),
        L = (o.load = (o.load || []).slice(0, n)),
        lock = shinLocked(ST, o);
      while (L.length < n) L.push("");
      let h =
        `<span class="tiny muted">Loadout${lock ? " (changed at a Long Rest)" : ""}</span>` +
        L.map((x, j) =>
          sel(
            `chars.${ix}.load.${j}`,
            [["", "—"]].concat(Object.keys(SHIN)),
            x,
            'style="width:auto"' + (lock ? " disabled" : "")
          )
        ).join("");
      const use = L.filter(Boolean);
      h += use.length
        ? sel(
            "",
            use.map(x => [x, x + " (" + (shinMax(ST, o, "uses") - ((o.used || {})[x] | 0)) + " left)"]),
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
        h += `<span class="tiny muted">Upgrades (${fl(charLv(ST, "Shinobi No Jutsu") / 2)})</span> Loadout ${num(`chars.${ix}.upLoad`, o.upLoad | 0, "s", "min=0")} Uses ${num(`chars.${ix}.upUses`, o.upUses | 0, "s", "min=0")}`;
      return h;
    },
    use: i => {
      const o = recOf(ST, "Shinobi No Jutsu"),
        n = i.k,
        S = SHIN[n];
      if (!o || !S) return false;
      if (!shinHand(ST)) {
        note("Specialized Equipment is Held: it needs an Arm that isn't Bound.");
        return false;
      }
      o.used = o.used || {};
      if ((o.used[n] | 0) >= shinMax(ST, o, "uses")) {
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
      if (n === "Caltrops" && terrNoTrap(ST)) {
        note(terrNoTrap(ST) + ".");
        return false;
      }
      let out = "";
      if (S.k === "trap") {
        const ev = n === "Noise Maker" && hasName(ST, "Padded Paws") ? 40 : S.ev;
        placeTrap("Shinobi No Jutsu: " + n, { shin: n, ev, allies: 1, keep: 1, od: S.od });
        out =
          n +
          " laid on " +
          groupLabel(groupOf(ST) || { id: "?" }) +
          " (Evasion " +
          ENC.traps[ENC.traps.length - 1].ev +
          "+ to avoid)";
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
        const T = TABS.filter(
          t => t !== ST && !isAlly(t, ST) && rangeBetween(ST, t) === "Near" && !immuneTo(t, "Fake Threat") // Blind Savant: Immune
        );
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
            rmAP: 2, // The glitter can be Removed for 2 AP
            note: "Offensive Rolls in the top 20% fail (sneezing); 2 AP to remove"
          })
        );
        out = "Glitter Bomb: " + (T.map(tabName).join(", ") || "no one") + " covered";
      }
      if (S.k !== "trap" && auto("abilityCost")) ST.cur.ap -= 1;
      o.used[n] = (o.used[n] | 0) + 1;
      // Distraction: All will allow them to freely Change Position while Threatened or Surrounded (this Turn)
      if (S.k === "dist") {
        addEffect(ST, {
          name: "Distraction",
          src: n,
          unique: 1,
          turns: 1,
          flags: { freeMove: 1 },
          note: "Can freely Change Position while Threatened or Surrounded"
        });
        out += " · free to Change Position while Threatened or Surrounded";
      }
      return out + " (" + (shinMax(ST, o, "uses") - o.used[n]) + " " + n + " left)";
    }
  },
  // what a Trap or a Disruption / Firecracker does when it lands (ST: whoever it hit)
  spellLand(p) {
    const n = p.shin,
      im = s => immuneTo(ST, s);
    if (n && im(n)) return n + ": " + tabName(ST) + " is immune"; // Blind Savant: Flashbang (and any listed by name)
    if (n === "Caltrops") {
      // "Can be used in conjunction with Toxicology to inflict a Toxin if the Character Rolls below a 50": the setter's Toxin when
      // the Evasion Roll against them was below 50
      const O = tabOf(p.fromId),
        tox =
          O && hasName(O, "Toxicology") && p.evaT != null && p.evaT < 50
            ? " · " + (toxApply(ST, O, TOX[toxOf(O)], p.total) || "no Toxin")
            : "";
      return (
        "Caltrops: " +
        (im("Bleed")
          ? "immune to Bleed"
          : shinLegs(ST, l => {
              if (ST.status.some(x => x.name === "Bleed" && x.part === l)) return "";
              ST.status.push({ name: "Bleed", turns: null, part: l, dmg: 2 });
              statusHook(ST, "Bleed");
              return l + " Bleed";
            }) || "no Legs") +
        tox
      );
    }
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
        flags: { noise: 1 }, // seesThrough: Near characters only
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
      // Tool Conversion: a War Trophy, Perverse Palladium (Robotification) or Battery Bitch is a Tech body too
      const frame = SHIN_TECH.some(x => hasName(ST, x)) || !!tcTechForm(ST),
        pa = paPieces(ST).length > 0,
        cy = computeFor(ST).cyber && computeFor(ST).cyber.parts.size,
        its = (ST.items || []).filter(o => pulseTech(o) && !o.pulseOff);
      if (!frame && !pa && !cy && !its.length) return "Pulse Grenade: no Tech affected";
      its.forEach(o => (o.pulseOff = 1));
      addEffect(ST, {
        name: "Pulse Grenade",
        src: p.from,
        dis: frame ? ALL_ROLLS : [],
        flags: Object.assign({ pulse: 1, restart: 1 }, frame || pa ? { techOff: 1 } : {}),
        note:
          (frame ? "No actions but Restarting" : cy ? "Cybernetic Mod Effects disabled" : "Tech disabled") +
          (pa ? ", Power Armor deactivated" : "") +
          (its.length ? ", " + its.map(itemName).join(", ") + " off" : "") +
          " until Restarted (1 AP, then 1 Turn of cooldown)"
      });
      return (
        "Pulse Grenade: " +
        [
          frame ? "Tech body shut down" : cy ? "Cybernetic Mods disabled" : "",
          pa ? "Power Armor deactivated" : "",
          its.length ? its.map(itemName).join(", ") + " shut down" : ""
        ]
          .filter(Boolean)
          .join(", ") +
        " until Restarted"
      );
    }
    if (n === "Gooey Bomb") {
      if (ST.traits.some(o => o.on !== false && BYKEY[o.key] && /^Glacialis/.test(BYKEY[o.key].n)))
        return "Gooey Bomb: Glacialis breaks it at once";
      const L = computeFor(ST)
        .parts.map(x => x.n)
        .filter(x => LIMB_RE.test(x));
      ST.boundStr = ST.boundStr || {};
      ST.boundBy = ST.boundBy || {};
      L.forEach(l => {
        ST.bound[l] = true;
        ST.boundStr[l] = 80;
        ST.boundBy[l] = { by: p.fromId, name: "Gooey Bomb", od: 100, odMax: 100, brittle: 1 }; // OD 100/100 For Each Bound Limb (a Target: gooHit)
      });
      return (
        "Gooey Bomb: " + (L.join(", ") || "nothing") + " Bound (Escape 80+ frees one limb; the goo has 100 OD on each)"
      );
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
      // Negated if they have Zero CD; it Cannot Damage Armor Pieces
      const c = computeFor(ST).cov.parts.Chest;
      if (!c || !c.covered) return "Firecracker: no clothing to burn, negated";
      if (c.top && c.top.layer === "Armor") return "Firecracker: can't damage Armor Pieces, negated";
      ST.cur.ap = Math.max(0, (ST.cur.ap | 0) - 1);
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
  // Caltrops with Toxicology: the Evasion Roll made against them (p.evaT), read when they land
  always: {
    defendResult(st, win, p, k, c) {
      if (p && p.shin === "Caltrops" && k === "EVA" && c) p.evaT = c.total | 0;
      return win;
    },
    // Glitter Bomb: an Offensive Roll in the top 20% fails
    raw(st, r, dice, type) {
      const g = fxFlag(st, "glitter");
      if (g && OFFR.includes(type) && dice && noseyOn(st))
        return [0, "Glitter Bomb on a Nosey Snout: All Offensive Rolls Will Fail"];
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
  battleStart(st, o) {
    if ((o.load || []).some(Boolean)) o.loadSet = 1;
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
  if (!(n > 0) || resOn(st, "Silver Heart")) return ""; // Resonate: the negative consequences are removed
  // "inflict True Damage on themselves": on the Body Part they picked, or spread evenly over All of them (o.shPart)
  const shP = (recOf(st, "Silver Heart") || {}).shPart || "Main Body",
    shL = computeFor(st).parts.map(p => p.n);
  if (shP === "all")
    shL.forEach((p, i) => {
      const v = fl(n / shL.length) + (i < n % shL.length ? 1 : 0);
      if (v) trueHit(st, p, v, "Silver Heart");
    });
  else trueHit(st, shP, n, "Silver Heart");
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
  boosts: { grant: ["Sacratus", "Yin Yang Mastery"], traits: {} },
  rules: { keepBlessings: 1 },
  entryUI(st, o, list, i) {
    const L = computeFor(st).parts.map(p => p.n);
    return `<label class="inline small" style="margin-top:4px">True Damage goes to ${sel(
      `${list}.${i}.shPart`,
      [["", "the Main Body"]].concat(
        L.filter(n => n !== "Main Body").map(n => [n, "the " + n]),
        [["all", "all Body Parts, spread evenly"]]
      ),
      o.shPart || "",
      'style="width:auto"'
    )}</label>`;
  },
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
    if (m && st.cur.inBattle && embHas(st, o, 0))
      return Object.fromEntries(Object.entries(m).filter(([k]) => !isRollMod(k)));
  },
  // Greed: unequipped items weigh nothing, equipped ones double
  itemWeightX(st, o, x, item) {
    if (embHas(st, o, 3)) return item.eq ? 2 : 0;
  },
  // Sloth: AP costs double, and the same action can be repeated once for free
  apCost(st, o, w) {
    if (embHas(st, o, 4) && !st.roll._sloth) return w * 2;
  },
  // Wrath: Spell Damage doubles too (the data doubles Physical Damage)
  mods(st, o) {
    if (embHas(st, o, 5)) return [["SD*", 2, "Sin Embodiment (Wrath)"]];
  },
  afterRoll(st, o, res) {
    const R = st.roll,
      type = R.type || "";
    const act = OFFR.includes(type) || /^(SPELL|TSPELL|SR):/.test(type);
    if (!act || R._sloth) return;
    if (embHas(st, o, 4)) slothOffer();
    if (embHas(st, o, 5) && (res.dmg | 0) > 0)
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
    if (embHas(st, o, 4) && !st.roll._sloth) slothOffer();
  },
  // Lust: +40 PP each turn
  turnStart(st, o, notes) {
    if (embHas(st, o, 1)) {
      const sC = computeFor(st);
      st.cur.pp = Math.min(sC.ppMax, st.cur.pp + 40);
      notes.push("Lust: +40 PP");
    }
  },
  // Envy: The Default methods for gaining SP do not apply (spRegain: dealing damage, dodging, a top-20 % roll)
  spDefaultOff(st, o) {
    return embHas(st, o, 6);
  },
  // Envy: SP from damaging items, stealing and inflicting Curses; full SP for taking a Virginity or Defeating someone
  clothHitBy(A, o) {
    if (embHas(A, o, 6)) addSP(A, 4, "Envy (damaged an item)");
  },
  onSpecialUsed: {
    "Sticky Fingers"(A, o, p, r) {
      if (embHas(A, o, 6) && !/nothing/.test(r)) addSP(A, 4, "Envy (took an item)");
      return r;
    }
  },
  curseInflicted(A, o) {
    if (embHas(A, o, 6)) addSP(A, 4, "Envy (inflicted a Curse)");
  },
  curseOn(A, o) {
    if (embHas(A, o, 6)) addSP(A, 4, "Envy (triggered a Curse)");
  },
  landed(A, o, T, p) {
    if (!embHas(A, o, 6) || !T || !p) return;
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
      if (!sinHas(ST, 2)) return `<span class="tiny muted">${esc(SIN[s] || "")}</span>`;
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
    ok: () => (sinHas(ST, 2) ? "" : SIN[sinOf(ST)] + " has no action (it works by itself)"),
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
      ST.hp["Main Body"] = Math.min(
        C.maxOf("Main Body"),
        C.hpOf("Main Body") + fl(hp * blessedF(ST, "Loved Existence"))
      );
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
  r.bonus = !endowOn(st, "Style Is Substance") || (r.outfit && r.flavor && r.weight); // Endow: bonuses only with all three met
  return r;
}
REG("Special", {
  rules: { doubleTraits: 1, doubleEP: 1 }
});
// Refined Gold (Improved): "Canceling a Sustained Spell from a Character will instead give it to them. Spell must be Canceled again
// to truly Remove its Effects": a Sustained Spell Canceled (the Cancel button, or a Spell that cancels it) from a character Near
// them stays on as theirs, no longer sustained; removing it from them ends it (assumption: Near, as Spellbound's own range)
function spellboundTake(t, gone, why) {
  if (!gone.length || !(why === "cancelled" || FX_CANCEL_BY)) return "";
  const S = TABS.find(
    x => x !== t && regRule(x, "spellbound") && refinedRaw(x, "Spellbound") && rangeBetween(x, t) === "Near"
  );
  if (!S) return "";
  gone.forEach(e =>
    addEffect(
      S,
      Object.assign(JSON.parse(JSON.stringify(e)), {
        id: undefined,
        sus: undefined,
        src: (e.src || "") + " · Spellbound",
        note: "Spellbound (Refined Gold): Canceled from " + tabName(t) + "; remove it to Cancel it again"
      })
    )
  );
  return "Spellbound: " + gone.map(e => e.name).join(", ") + " goes to " + tabName(S);
}
REG("Spellbound", {
  // Spells Cast Near them or at Near characters are pulled to them, every Tier (reg/magic-r-y.js spellAttract; a Spell Magnet first)
  rules: { spellbound: 1 }
});
// Flavor of the Moment: "All SP gained during Battle and Level Up is Doubled" / "SP cannot be gained during Battle and Level Up": an
// SP Level Up's multiplier is fixed by the Trend when it's picked (lvl.upsX[L]: 2, 1 with Endow's bonus not met, or 0)
function lvlSPMark(st, L) {
  const s = st.lvl.ups[L] === "SP" ? trendState(st) : null;
  if (!s) {
    if (st.lvl.upsX) delete st.lvl.upsX[L];
    return;
  }
  (st.lvl.upsX = st.lvl.upsX || {})[L] = s.flavor ? (s.bonus ? 2 : 1) : 0;
}
REG("Style Is Substance", {
  order: 30,
  // Outfit Composition met: Direct and Sexual damage hits SP first; not met: SP doesn't protect clothing
  damaged(st, o, r) {
    const s = trendState(st);
    if (s && s.outfit && s.bonus && r.d > 0 && st.cur.sp > 0) {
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
    return s && n > 0 ? (s.flavor ? (s.bonus ? n * 2 : n) : 0) : n;
  },
  // Aesthetic Weight: Max SP ×2 or ½
  sync(st, o) {
    const s = trendState(st);
    if (s) {
      setCond(o, "Aesthetic Weight bonus", s.weight && s.bonus);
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
      delete ST.cur.trendRe; // Mastery rerolls are available again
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
