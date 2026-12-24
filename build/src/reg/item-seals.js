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
// Balam: Authorities from Opponents are "Reflected back at both the Demon and their Summoner" (owner's Authority, while an Opponent of
// theirs has Balam): sealBack: st is one of the two; sealTo: who a targeted Authority really strikes
const sealBack = (owner, st) =>
  (st === owner || st === entOf(owner)) && TABS.some(t => foeOf(t, owner) && demonOf(t) === sealFull("Balam"));
const sealTo = (owner, t, o) =>
  sealHits(t, o)
    ? [t]
    : foeOf(t, owner) && demonOf(t) === sealFull("Balam")
      ? [owner, entOf(owner)].filter(Boolean)
      : [];
const sealToTxt = (T, t) => (T[0] !== t ? tabName(t) + "'s Balam reflects it: " : "");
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
  dice(st, o, D) {
    if (sealOn(st, o) && sealBack(st, st) && D.RES) {
      D.RES = 50;
      D.why.paimon = "Paimon reflected by Balam: Resistance on a d50";
    }
  },
  aura: {
    dice(owner, o, st, D) {
      if (
        sealOn(owner, o) &&
        ((foeOf(st, owner) && sealHits(st, o)) || sealBack(owner, st)) &&
        demonOf(st) !== sealFull("Buer") &&
        D.RES
      ) {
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
// who Beleth's Authority reaches: everyone but those immune to it (its own Summoner too)
const belethOn = st => {
  const B = anySeal("Beleth");
  return !!B && (st === B || !(hasItem(st, sealFull("Beleth")) || immuneTo(st, sealFull("Beleth"))));
};
const belethEnd = (st, why) => {
  if (!st.cur.inBattle || st.cur.madeLove || !belethOn(st)) return;
  st.cur.madeLove = 1;
  bcLog(st, "Make Love Not War", tabName(st) + " is Defeated by " + why);
  return "Make Love Not War: Defeated by " + why;
};
REG("Seal: Beleth (Make Love Not War)", {
  order: 5,
  orders: { "always.sensResult": 25 },
  // Make Love Not War: nobody can make Offensive Rolls other than Lewd and Violate; "Any Character who has an Orgasm (Any Roll 56 Or
  // Higher) or Ejaculation will be Defeated" (cur.madeLove, until the Battle ends or a Rest)
  always: {
    sensResult(st, total) {
      if (total >= 56) return belethEnd(st, "an Orgasm (" + total + ")");
    },
    ejac(st) {
      return belethEnd(st, "an Ejaculation");
    },
    defeatAt: st => (st.cur.madeLove ? "yes" : undefined),
    battleEnd(st) {
      delete st.cur.madeLove;
    },
    rest(st) {
      delete st.cur.madeLove;
    },
    block(st) {
      if (!belethOn(st)) return;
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
      if (noEvil(st, "Hearing")) {
        note("Enochian: Disabled without Hearing (Shan: No Evil).");
        return false;
      }
      if ((st.pen.Oral | 0) > 0 || fxFlag(st, "silenced") || mouthItem(st)) {
        note("Enochian: not with the Mouth penetrated, an Item held in the Mouth, or Silenced.");
        return false;
      }
      const t = tabOf(o.to) || TABS.find(x => foeOf(x, st) && rangeBetween(st, x) === "Near"),
        T = t ? sealTo(st, t, o) : [];
      if (!T.length) return false;
      st.cur.pursonTurn = st.cur.turn;
      const d = Math.min(200, 10 * (st.id.type === "Enemy" ? PURSON_CAT[st.enemy.cat] || 10 : st.lvl.level | 0 || 1));
      T.forEach(y => {
        trueAll(y, d);
        y.items
          .filter(x => x.eq)
          .forEach(x => {
            const mx = itemProps(BYKEY[x.key], x).od;
            if (mx) x.od = Math.max(0, (x.od ?? mx) - d);
          });
      });
      return (
        "Enochian: " +
        sealToTxt(T, t) +
        d +
        " damage to every body part and equipped Item of " +
        T.map(tabName).join(" and ")
      );
    }
  }
});
REG("Seal: Astaroth (Lethargy)", {
  order: 5,
  // Lethargy: opponents' actions cost double AP (0 becomes 1)
  apCost(st, o, w) {
    if (sealOn(st, o) && sealBack(st, st)) return Math.max(1, (w | 0) * 2);
  },
  aura: {
    apCost(owner, o, st, w) {
      if (sealOn(owner, o) && ((foeOf(st, owner) && sealHits(st, o)) || sealBack(owner, st)))
        return Math.max(1, (w | 0) * 2);
    }
  }
});
const tempestFree = st =>
  ["Lead Weight", "Apparition", "Ventus: Pure", "Ventus: Corrupted"].some(n => hasName(st, n)) ||
  (st.items || []).some(x => x.charged === "Ventus");
// "the same properties as Fulgur: Pure": an Immunity or resistance to Fulgur counts, no Damage Reduction does
const boltHit = (st, y) =>
  asTab(y, () => {
    const q = { type: "ATT", imbue: ["Fulgur: Pure"], dmg: 200, label: "", from: tabName(st), fromId: TAB_ID(st) };
    elemTakenApply(q);
    return q.dmg > 0 ? hitTab(y, "Main Body", q.dmg) + q.label : tabName(y) + " takes nothing" + q.label;
  });
const boltFoes = st => TABS.filter(t => foeOf(t, st) && ["Far", "Distant"].includes(rangeBetween(st, t)));
REG("Seal: Furfur (Tempest)", {
  order: 5,
  // Tempest: Far or Distant characters have their Evasion halved (Lead Weight, Apparition, Ventus are immune); the Lightning Bolt (1 AP):
  // 200 Direct Damage to the Main Body of One Far or Distant Opponent, neither Physical nor Magical, Evaded on 80 or more
  mods(st, o) {
    if (sealOn(st, o) && sealBack(st, st) && !tempestFree(st)) return [["EVA/", 2, "Furfur: Tempest (Balam)"]];
  },
  aura: {
    mods(owner, o, st) {
      if (
        sealOn(owner, o) &&
        ((rangeBetween(owner, st) !== "Near" && sealHits(st, o)) || sealBack(owner, st)) &&
        !tempestFree(st)
      )
        return [["EVA/", 2, "Furfur: Tempest"]];
    }
  },
  itemUI: (st, o, i) => {
    const L = boltFoes(st);
    return L.length
      ? `<label class="inline">Lightning Bolt on ${sel(
          `items.${i}.to`,
          L.map(t => [TAB_ID(t), tabName(t)]),
          o.to || TAB_ID(L[0]),
          'style="width:auto"'
        )}</label>`
      : "";
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if (!sealOn(st, o)) {
        note("Furfur isn't summoned.");
        return false;
      }
      const L = boltFoes(st),
        t = L.find(x => TAB_ID(x) === o.to) || L[0],
        T = t ? sealTo(st, t, o) : [];
      if (!T.length) {
        note("Lightning Bolt: one Far or Distant Opponent only.");
        return false;
      }
      return (
        "Lightning Bolt: " +
        sealToTxt(T, t) +
        T.map(y => {
          const D = computeFor(y).dice;
          if (D.EVA && !D.disabled.has("EVA") && rollCheck(y, "EVA", 80, "Lightning Bolt"))
            return tabName(y) + " Evades it";
          return boltHit(st, y);
        }).join(" · ")
      );
    }
  }
});
// Submerged's two immunity lists, as the rulebook gives them (an option of an entry counts only with that option); a Nympha-charged
// item stands for a Charged Aquamarine. Power Armor (Requires Enclosed Helmet), drowning only: Power Armor running with an
// Enclosed Armor piece on the Head (item-apparel.js headEnclosed)
const focalorPA = st => typeof paOn === "function" && paOn(st) && headEnclosed(st);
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
      const T = t ? sealTo(st, t, o) : [];
      if (!T.length) return false;
      T.forEach(y => (y.cur.bellToll = { at: (y.cur.turn | 0) + 3, by: TAB_ID(st) }));
      return (
        "Bell Toll: " +
        sealToTxt(T, t) +
        T.map(tabName).join(" and ") +
        " fall" +
        (T.length > 1 ? "" : "s") +
        " in 3 turns"
      );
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
      if (!sealOn(owner, o) || !((rangeBetween(owner, st) === "Near" && sealHits(st, o)) || sealBack(owner, st)))
        return;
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
      const t = tabOf(o.to) || st,
        T = t === st ? [t] : sealTo(st, t, o);
      if (!T.length) return false;
      return (
        "Judgment: " +
        sealToTxt(T, t) +
        T.map(y => {
          const c = computeFor(y),
            v = (c.corr | 0) * 2;
          if (!v) return tabName(y) + ": Corruption 0, nothing happens";
          c.parts.forEach(p => {
            y.hp[p.n] = Math.max(0, Math.min(c.maxOf(p.n), c.hpOf(p.n) - v));
          });
          return tabName(y) + ": " + (v > 0 ? v + " True Damage" : -v + " HP healed") + " on every body part";
        }).join(" · ")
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
// Shan, No Evil: "steal away the Sight, Hearing, or Understanding of One Character for 1 AP … Lasts until Shan is no longer present".
// Each is an effect (flags.noEvil) on the one it is stolen from. Hearing: the listed abilities neither used nor heard (immune, and
// reg/shared.js silenceBlock), Voice actions Disabled, Animal Ears off (offNames). Understanding: activated Traits off (shared.js knowOff), no Items
const NO_EVIL = {
  Sight: {
    note: "Offensive and Evasion Rolls on a d10"
  },
  Hearing: {
    flags: { offNames: ["Animal Ears"] },
    immune: SHAN_HEAR.slice(),
    note: "Animal Ears Disabled; can't use, and isn't affected by, what must be heard; no Voice actions"
  },
  Understanding: { note: "Can't use Items or activated Traits; Passive Traits still work" }
};
const SHAN_SEES = ["Blind Savant", "Animal Ears", "Nosey Snout"];
const shanTo = st => TABS.filter(t => t !== st);
REG("Seal: Shan (No Evil)", {
  order: 5,
  orders: { "always.dice": 92.5 },
  itemUI: (st, o, i) => {
    const L = shanTo(st);
    return L.length
      ? `<label class="inline">Steal the ${sel(
          `items.${i}.sense`,
          Object.keys(NO_EVIL).map(k => [k, k]),
          o.sense || "Sight",
          'style="width:auto"'
        )}</label><label class="inline">of ${sel(
          `items.${i}.to`,
          L.map(t => [TAB_ID(t), tabName(t)]),
          o.to || TAB_ID(L[0]),
          'style="width:auto"'
        )}</label>`
      : "";
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if (!sealOn(st, o)) {
        note("Shan isn't summoned.");
        return false;
      }
      const t = shanTo(st).find(x => TAB_ID(x) === o.to) || shanTo(st)[0],
        k = NO_EVIL[o.sense] ? o.sense : "Sight";
      if (!t) return false;
      const T = sealTo(st, t, o);
      if (!T.length) return "No Evil: " + tabName(t) + " is immune";
      return (
        "No Evil: " +
        sealToTxt(T, t) +
        T.map(y => {
          const im = k === "Sight" && SHAN_SEES.find(n => hasName(y, n));
          if (im) return tabName(y) + " is Immune to losing their Sight (" + im + ")";
          if (noEvil(y, k)) return tabName(y) + " has already lost their " + k;
          const N = NO_EVIL[k];
          addEffect(y, {
            name: "Shan: No Evil (" + k + ")",
            src: tabName(st),
            flags: Object.assign({ noEvil: k, shanBy: TAB_ID(st) }, N.flags || {}),
            immune: (N.immune || []).slice(),
            note: N.note
          });
          return tabName(y) + " loses their " + k;
        }).join(" · ")
      );
    }
  },
  always: {
    // a Trait's own Spell (abilities and specials: metaBlock)
    castBlock(st) {
      const ts = curTraitSpell();
      return ts ? traitBlock(st, BYKEY[ts.o.key]) : "";
    },
    // nor a reaction made with an activated Trait or an Item
    rxBlock(st, n) {
      const L = E.filter(e => e.n === n);
      if (noEvil(st, "Understanding") && L.some(e => e.b === "Item")) return "no Understanding";
      return L.map(e => traitBlock(st, e)).find(Boolean) || "";
    },
    dice(st, D) {
      if (!noEvil(st, "Sight")) return;
      let n = 0;
      for (const k of OFFR.concat("EVA"))
        if (D[k] > 10) {
          D[k] = 10;
          n++;
        }
      if (n) D.why.shan = "Shan, No Evil (Sight): Offensive and Evasion Rolls on a d10";
    },
    // no Understanding: no Offensive Roll with an Item either (a Weapon, Pacification Equipment, an Item's own special Roll)
    block(st) {
      if (!noEvil(st, "Understanding")) return;
      const R = st.roll,
        k = R.type || "",
        sr = k.startsWith("SR:") && E.find(e => e.n === k.slice(3) && e.b === "Item");
      if ((k === "ATT" && R.weapon) || peUsing() || (k === "GRA" && R.placeId) || k === "SHD" || sr)
        return ["Shan: No Evil", "no Understanding: they can't use Items"];
    },
    sync(st) {
      fxList(st)
        .filter(e => e.flags && e.flags.noEvil)
        .forEach(e => {
          const by = tabOf(e.flags.shanBy);
          if (!by || demonOf(by) !== sealFull("Shan")) removeEffect(st, e.id);
        });
    }
  }
});
// Ronove, Dictate: "Allows Any Character to speak to Magic as long as they are Near Ronove … invoke a Number of Different Effects for
// 0 AP. These Effects last 1 Turn and can be used Once per Turn. Only Spells Cast or present Near the Summoner are Affected"
//   cur.dictate {k, of: the Summoner's tab}: what this character dictated, until their next Turn · cur.dictT the Turn they last did
const DICTATE = [
  ["Cease", "All Sustained Spells are Canceled"],
  ["Aim True", "Spells using Offensive Rolls gain +100"],
  ["Falter", "Spells using Offensive Rolls gain −100"],
  ["Do No Harm", "Damaging Spells inflict Zero Damage"],
  ["Boast", "Spell Damage is Doubled"],
  ["Protect", "Mana Barrier Spells Automatically Succeed"],
  ["To Me", "Spells Targeting Characters Near the Summoner Target you instead"]
];
// the Authority reaches st: its own Summoner, or a character Near them without the same Seal or a Cross
const ronReach = (S, st) => {
  const n = sealFull("Ronove");
  return S === st || (rangeBetween(S, st) === "Near" && !hasItem(st, n) && !immuneTo(st, n) && !cySealBlock(st, n));
};
const dictated = (k, ...L) =>
  TABS.some(u => {
    const d = u.cur.dictate,
      S = d && d.k === k && tabOf(d.of);
    return !!S && L.some(t => t && ronReach(S, t));
  });
// why st can't Dictate now ("" = they can). S: Ronove's Summoner
function dictateNo(st, S) {
  const e = S && entOf(S);
  if (!e) return "Ronove isn't summoned";
  if (rangeBetween(st, e) !== "Near" && !voiceFar(st)) return "they must be Near Ronove";
  if (st.cur.inBattle && st.cur.dictT === st.cur.turn) return "once per Turn";
  const v = silenceBlock(st, "Ronove: Dictate");
  if (v) return v;
  return (st.pen.Oral | 0) > 0 || mouthItem(st) ? "not with the Mouth penetrated or an Item held in it" : "";
}
function dictate(st, k) {
  const S = anySeal("Ronove"),
    no = dictateNo(st, S);
  if (no) return (note("Dictate: " + no + "."), "");
  st.cur.dictT = st.cur.turn;
  if (k === "Cease") {
    const out = TABS.filter(t => ronReach(S, t) && (t.cur.sustain || []).length).map(t => {
      const n = t.cur.sustain.map(s => s.name).join(", ");
      sustainCancel(t, null, "Ronove: Cease");
      return tabName(t) + "'s " + n;
    });
    return "Cease: " + (out.length ? out.join(" · ") + " Canceled" : "no Sustained Spell Near the Summoner");
  }
  st.cur.dictate = { k, of: TAB_ID(S) };
  return k + ": " + (DICTATE.find(x => x[0] === k) || [])[1] + " (1 Turn)";
}
ENC_ACT.dictate = function () {
  const w = ((ST.ui || {}).dict || {}).k || "Cease",
    t = dictate(ST, w);
  if (t) log("Ronove: Dictate", t);
  commit();
};
REG("Seal: Ronove (Dictate)", {
  order: 5,
  orders: { "always.send": 45, "always.targets": 60, "always.barrierResult": 60 },
  always: {
    trackerUI(st) {
      const S = anySeal("Ronove");
      if (!S) return "";
      const no = dictateNo(st, S),
        d = st.cur.dictate;
      return `<div class="flex" style="flex-wrap:wrap;gap:6px"><b>Ronove: Dictate</b>${sel(
        "ui.dict.k",
        DICTATE.map(([k, t]) => [k, k + ": " + t]),
        ((st.ui || {}).dict || {}).k || "Cease",
        'style="width:auto"'
      )}<button class="sm primary" data-a="dictate" ${no ? "disabled" : ""}>Dictate (0 AP)</button><span class="tiny muted">${esc(
        no || (d ? d.k + " is in effect" : "")
      )}</span></div>`;
    },
    turnStart(st) {
      delete st.cur.dictate;
    },
    battleEnd(st) {
      delete st.cur.dictate;
      delete st.cur.dictT;
    },
    send(st, P, t) {
      if (!(P.type === "SPELL" || P.textSpell || P.magic)) return;
      const on = k => dictated(k, st, t),
        n = (on("Aim True") ? 100 : 0) - (on("Falter") ? 100 : 0);
      if (n) {
        P.total = Math.max(1, (P.total | 0) + n);
        P.label += " (Ronove: " + (n > 0 ? "Aim True +100)" : "Falter −100)");
      }
      if ((P.dmg | 0) > 0 && on("Do No Harm")) {
        P.dmg = 0;
        P.label += " (Ronove: Do No Harm)";
      } else if ((P.dmg | 0) > 0 && on("Boast")) {
        P.dmg *= 2;
        P.label += " (Ronove: Boast ×2)";
      }
    },
    targets(st, L) {
      if (!isSpellRoll()) return;
      const u = TABS.find(x => {
        const d = x.cur.dictate,
          S = d && d.k === "To Me" && tabOf(d.of);
        return !!S && L.some(t => t !== x && ronReach(S, t));
      });
      if (!u) return;
      const S = tabOf(u.cur.dictate.of);
      return [...new Set(L.map(t => (ronReach(S, t) ? u : t)))];
    },
    barrierResult(st, res) {
      if (!res.win && dictated("Protect", st))
        return { win: true, txt: (res.txt || "") + " · Ronove, Protect: the Mana Barrier Automatically Succeeds" };
    }
  }
});

// Sabnock, Strange Illness: "5 True Damage to All Body Parts for Every 1 AP they use", until the End of Battle, the Summoner's Defeat,
// or the Seal Destroyed or taken. cur.sabAP {ap, t}: the AP they had at the last commit of Turn t
const SAB_ILL = "Sabnock: Strange Illness",
  SAB_IMM = [
    "Undead",
    "Avatar",
    "Metallic Frame",
    "Refined Automatonic Pacification Equipment (R.A.P.E)",
    "Apparition"
  ];
const sabIll = st => fxList(st).find(e => e.name === SAB_ILL);
REG("Seal: Sabnock (Strange Illness)", {
  order: 5,
  summoned(st, o) {
    const out = TABS.filter(t => foeOf(t, st)).flatMap(t => sealTo(st, t, o));
    return [...new Set(out)]
      .map(y => {
        const im = SAB_IMM.find(n => hasName(y, n)) || (stillOn(y) && "Stillness");
        if (im) return tabName(y) + " is Immune (" + im + ")";
        if (sabIll(y)) return "";
        addEffect(y, {
          name: SAB_ILL,
          src: tabName(st),
          flags: { sabBy: TAB_ID(st) },
          note: "5 True Damage to All Body Parts for Every 1 AP they use"
        });
        y.cur.sabAP = { ap: y.cur.ap | 0, t: y.cur.turn };
        return tabName(y) + " is infected";
      })
      .filter(Boolean)
      .join(" · ");
  },
  always: {
    sync(st) {
      const e = sabIll(st);
      if (!e) {
        delete st.cur.sabAP;
        return;
      }
      const S = tabOf((e.flags || {}).sabBy),
        n = sealFull("Sabnock");
      if (!S || defeatedNow(S) || !hasItem(S, n) || hasItem(st, n)) {
        removeEffect(st, e.id);
        delete st.cur.sabAP;
        bcLog(st, SAB_ILL, "Canceled");
        return;
      }
      const w = st.cur.sabAP,
        ap = st.cur.ap | 0,
        used = w && w.t === st.cur.turn ? w.ap - ap : 0;
      st.cur.sabAP = { ap, t: st.cur.turn };
      if (!(used > 0)) return;
      const c = symC(st);
      c.parts.forEach(p => (st.hp[p.n] = Math.max(0, c.hpOf(p.n) - 5 * used)));
      bcLog(st, SAB_ILL, used + " AP used: " + 5 * used + " True Damage to All Body Parts");
    },
    battleEnd(st) {
      const e = sabIll(st);
      if (e) removeEffect(st, e.id);
      delete st.cur.sabAP;
    }
  }
});

// Berith, All That Glitters: a character's Items turned into Gold (o.gold: the OD it had, {od, now}) until the End of Battle: Quadruple Weight and
// Quarter OD (at least 1; engine.js itemProps), All Item Abilities Disabled (itemActive). Disenchant undoes it (goldOff)
function goldOn(o) {
  if (o.gold) return false;
  const od = o.od ?? itemProps(BYKEY[o.key], o).od,
    now = od > 0 ? Math.max(1, fl(od / 4)) : od;
  o.gold = { od, now };
  if (od != null) o.od = now;
  return true;
}
// back to what it was, less the OD it lost as Gold
function goldOff(o) {
  if (!o || !o.gold) return false;
  const g = o.gold;
  delete o.gold;
  if (g.od != null && !((o.od ?? g.now) <= 0 && g.now > 0))
    o.od = Math.max(1, g.od - Math.max(0, g.now - (o.od ?? g.now)));
  if (g.od === 0) o.od = 0;
  return true;
}
REG("Seal: Berith (All That Glitters)", {
  order: 5,
  itemUI: (st, o, i) =>
    `<label class="inline">Turn to Gold: ${sel(
      `items.${i}.to`,
      TABS.map(t => [TAB_ID(t), tabName(t) + "'s Items"]),
      o.to || TAB_ID(TABS.find(t => foeOf(t, st)) || st),
      'style="width:auto"'
    )}</label>`,
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if (!sealOn(st, o)) {
        note("Berith isn't summoned.");
        return false;
      }
      const t = tabOf(o.to) || TABS.find(x => foeOf(x, st)) || st,
        T = t === st ? [st] : sealTo(st, t, o);
      const out = T.map(y => {
        const ids = itemAimList(y)
          .filter(q => !q.dropped)
          .map(q => q.id);
        const n = (y.items || []).filter(x => ids.includes(x.id) && goldOn(x)).length;
        return n ? n + " of " + tabName(y) + "'s Items turned into Gold" : "";
      }).filter(Boolean);
      if (!out.length) {
        note("All That Glitters: no Item of theirs can be Targeted.");
        return false;
      }
      return "All That Glitters: " + sealToTxt(T, t) + out.join(" · ");
    }
  },
  always: {
    battleEnd(st) {
      const L = (st.items || []).filter(goldOff);
      if (L.length) bcLog(st, "Berith: All That Glitters", L.map(itemName).join(", ") + ": no longer Gold");
    }
  }
});
