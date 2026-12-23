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
const sealHits = (t, o) =>
  !hasItem(t, BYKEY[o.key].n) && !immuneTo(t, BYKEY[o.key].n) && !cySealBlock(t, BYKEY[o.key].n);
const anySeal = s => TABS.find(t => demonOf(t) === sealFull(s));
const foeOf = (a, b) => a !== b && !isAlly(a, b);
// the Demon's own events on summoning (Otherworldly Entity calls these): change the Entity, then act on the battle
const sealHeld = st => (st.items || []).find(x => itemActive(x) && /^Seal: /.test(BYKEY[x.key].n));
function sealSummon(st, e) {
  const o = sealHeld(st);
  if (!o) return "";
  const R = REGS[BYKEY[o.key].n];
  e.cur.entity.seal = BYKEY[o.key].n;
  if (R && typeof R.summon === "function") regSafe(R, "summon", () => R.summon(st, o, e));
  const t = R && typeof R.summoned === "function" ? regSafe(R, "summoned", () => R.summoned(st, o, e)) : "";
  const fm = fragrantBefore(st); // Fragrant Mixture used on the Turn before: the Turn Limit doubled
  if (fm) e.cur.entity.turns *= 2;
  return (
    " · " +
    BYKEY[o.key].n.replace("Seal: ", "") +
    " answers" +
    (t ? ": " + t : "") +
    (fm ? " · Fragrant Mixture: Turn Limit doubled (" + e.cur.entity.turns + ")" : "")
  );
}

REG("Seal: Bael (True Invisibility)", {
  order: 5,
  rules: { freeMove: st => demonOf(st) === sealFull("Bael") }, // moves freely while Threatened / Surrounded
  // opponents the summoner targets defend with Evasion / Shield / Barrier on a d10
  send(st, o, P, t) {
    if (sealOn(st, o) && t && sealHits(t, o) && !immuneTo(t, "Bael"))
      P.defDice = Object.assign({}, P.defDice, { EVA: 10, SHD: 10, BAR: 10 }); // Blind Savant's immunity names "Bael"
  },
  // True Invisibility: nobody can target the summoner
  always: {
    block(st) {
      const T = rollTargets().find(
        t =>
          t !== st &&
          !litAll() &&
          !bellOn(t) &&
          demonOf(t) === sealFull("Bael") &&
          !hasItem(st, sealFull("Bael")) &&
          !immuneTo(st, sealFull("Bael")) &&
          !immuneTo(st, "Bael") && // Blind Savant: Immune to Bael: True Invisibility
          !cursedSeen(st, t)
      );
      if (T) return ["True Invisibility", tabName(T) + " can't be targeted (Bael)"];
    }
  }
});
REG("Seal: Vassago (Truth Seeker)", {
  order: 5,
  // the hidden and stored Items can be Targeted (clothaccess.js itemAimList, itemNoAim)
  rules: { truthSeer: st => demonOf(st) === sealFull("Vassago") },
  // Rune Trap, Devious Trap, PRISON and Shinobi No Jutsu's Traps don't trigger on the Summoner
  trapImmune: (st, o) => sealOn(st, o),
  immuneTest(st, o, n) {
    return (
      sealOn(st, o) &&
      /^(Bael|Void|False Doll|Rune Trap|Invisib|Unseen Danger|Doppelganger|Stealth|Devious Trap|Stalker Tentacle|Ambush|Concealed Surprise|Afterimage|P\.R\.I\.S\.O\.N|Shinobi No Jutsu: Traps)/.test(
        n
      )
    );
  }
});
// Marbas, Phenex: "PP is either Reduced to Zero or Completely Filled depending on the preference of the Player or GM playing the
// Character" (the choice on the Seal: o.ppSet)
const sealPPUI = (st, o, i) =>
  `<label class="inline">PP on Summoning ${sel(
    `items.${i}.ppSet`,
    [
      ["0", "Reduced to Zero"],
      ["full", "Completely Filled"]
    ],
    o.ppSet || "0",
    'style="width:auto"'
  )}</label>`;
const sealPP = (t, o) => {
  o = o || {};
  t.cur.pp = o.ppSet === "full" ? computeFor(t).ppMax | 0 : 0;
  return "PP " + (o.ppSet === "full" ? "Completely Filled" : "Reduced to Zero");
};
REG("Seal: Marbas (Reconstruction)", {
  order: 5,
  itemUI: sealPPUI,
  // Reconstruction: HP, CD and Items fully restored; Status Effects and roll penalties (not from Curses) removed; PP to zero or full
  summoned(st, o) {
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
    st.temps = fxList(st).filter(x => !(x.flags && x.flags.toxin) && !(NEG_TEMP(x) && !/Curse/i.test(x.src || ""))); // Toxicology too
    return "HP, CD and Items restored; Status Effects and penalties removed; " + sealPP(st, o);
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
      if ((st.pen.Oral | 0) > 0 || fxFlag(st, "silenced") || mouthItem(st)) {
        note("Enochian: not with the Mouth penetrated, an Item held in the Mouth, or Silenced.");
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
// item stands for a Charged Aquamarine. Power Armor (Requires Enclosed Helmet), drowning only: Power Armor running with an Armor
// piece covering the Head (the sheet reads any Armor on the Head as an Enclosed Helmet, as Eyewear does)
const focalorPA = st =>
  typeof paOn === "function" &&
  paOn(st) &&
  !st.simpleCloth &&
  (st.clothes || []).some(c => c.eq !== false && c.layer === "Armor" && c.parts && c.parts.Head);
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
  if (ownsAny(st, FOCALOR_AIR) || focalorAqua(st) || focalorPA(st)) return;
  if (immuneTo(st, "Focalor: Drowning Effect Only")) return; // O.R.A.L.
  const c = computeFor(st),
    d = fl((c.stats.HP || c.totalHPmax) * 0.2); // Twenty Percent of their Total Max HP: the HP stat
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
  itemUI: sealPPUI,
  // Once More: defeated allies get their HP back in full, their PP to zero or full
  summoned(st, o) {
    const L = TABS.filter(t => t !== st && isAlly(t, st) && computeFor(t).hpOf("Main Body") <= 0);
    L.forEach(t => {
      const c = computeFor(t);
      c.parts.forEach(p => {
        t.hp[p.n] = c.maxOf(p.n);
      });
      sealPP(t, o);
    });
    return L.length
      ? L.map(tabName).join(", ") +
          " restored (" +
          ((o || {}).ppSet === "full" ? "PP Completely Filled" : "PP Reduced to Zero") +
          ")"
      : "no defeated ally";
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
    const en = e.cur.entity;
    en.phys *= 2;
    en.spell *= 2;
    // "During a Partial Summon they are still able to act … Their Damage, AP, and Number of Traits they would normally have during a
    // Complete Summon are Halved (Rounded Down)": half of the Doubled Damage
    if (en.partial) {
      en.acts = 1;
      en.phys = fl(en.phys / 2);
      en.spell = fl(en.spell / 2);
      e.base.AP = fl(e.base.AP / 2);
      e.base.TP = fl(e.base.TP / 2);
    }
  }
});
