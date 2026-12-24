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
    if (malphasOn(y) && armorCovers(y, "Main Body")) return tabName(y) + "'s Armor takes it all (Malphas)";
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
// ======================= THE SMALL AUTHORITIES (v0.7.291.0) =======================
// sealOver: the Summoner whose Demon n reaches st as an Opponent (Balam's reflection included); sealWith: whose Demon n is on st's side
// (st itself, or an Ally the Authority reaches)
const sealKey = n => {
  const e = E.find(x => x.n === sealFull(n));
  return e ? { key: e.key } : null;
};
const sealOver = (n, st) => {
  if (!anySeal(n)) return null;
  const k = sealKey(n);
  return TABS.find(w => demonOf(w) === sealFull(n) && ((foeOf(st, w) && sealHits(st, k)) || sealBack(w, st))) || null;
};
const sealWith = (n, st) => {
  if (!anySeal(n)) return null;
  const k = sealKey(n);
  return TABS.find(w => demonOf(w) === sealFull(n) && (w === st || (isAlly(w, st) && sealHits(st, k)))) || null;
};
// Agares, Tower of Babylon: Opponents' Harmonized and Outnumber Bonuses become Penalties, and these can't be used. Amon, Dream Team:
// those Bonuses are Doubled for the Summoner and their Allies, and Agares doesn't reach them
const BABYLON = [
  "Sticks & Stones",
  "Come Get Some",
  "Incantation",
  "Ventriloquist",
  "Attack Order",
  "Hypnotic Suggestion",
  "Honeyed Words",
  "Hypnagogic Tone",
  "Help Me",
  "Command",
  "Task",
  "Triggered"
];
const babylon = st => (sealWith("Amon", st) ? null : sealOver("Agares", st));
const sealMute = (st, n) => (BABYLON.includes(n) && babylon(st) ? n + " can't be used (Agares: Tower of Babylon)" : "");
const dynX = st => (sealWith("Amon", st) ? 2 : babylon(st) ? -1 : 1);
const DYN_SRC =
  /^(Harmonized|Outnumber) group|^Horde (Harmonized|Outnumber)|^The Power of Friendship \(doubled|^Lost In The Crowd: no Out/;
// the Group Modifiers with those Bonuses Doubled or flipped (positions.js encMods)
function dynMods(st, L) {
  const x = dynX(st);
  if (x === 1) return L;
  const n = L.filter(m => m[0] === "OFF" && DYN_SRC.test(m[2])).reduce((a, m) => a + m[1], 0);
  return n > 0
    ? L.concat([
        ["OFF", (x - 1) * n, x > 1 ? "Amon: Dream Team (doubled)" : "Agares: Tower of Babylon (Bonus flipped)"]
      ])
    : L;
}
REG("Seal: Agares (Tower of Babylon)", { order: 5 });
REG("Seal: Amon (Dream Team)", { order: 5 });
// Caim, Zoolingualism: an Opponent with a Bestial Characteristic Automatically Fails against these (used by the Summoner or their Allies)
const CAIM = [
  "Sticks & Stones",
  "Come Get Some",
  "High-Pitched Shriek",
  "Ventriloquist",
  "Debilitating Roar",
  "Hypnotic Suggestion",
  "Honeyed Words",
  "Hypnagogic Tone",
  "Help Me",
  "Command",
  "Task",
  "Triggered"
];
const bestialOn = t => t.chars.some(x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].s === "Bestial");
function caimFail(t, n, by) {
  if (!by || !anySeal("Caim")) return "";
  const b = String(n || "").replace("Draconic Spirit: ", "");
  const w = sealWith("Caim", by);
  return w && CAIM.includes(b) && foeOf(t, w) && bestialOn(t) && sealHits(t, sealKey("Caim"))
    ? "Caim: Zoolingualism, Automatically Fails"
    : "";
}
REG("Seal: Caim (Zoolingualism)", {
  order: 5,
  always: {
    send(st, P, t) {
      if (t && caimFail(t, P.sr || P.textSpell, st)) {
        P.def = [];
        P.undodge = 1;
        P.label += " (Caim: Automatically Fails)";
      }
    },
    // the Resistance Rolls against a standing Order
    resistCurse(st, row) {
      const n = BYKEY[row.key].n,
        by = ((row.s || {}).cmd || {}).by;
      const f = by ? caimFail(st, n, tabOf(by)) : "";
      if (f) return { ok: false, total: 0, txt: f };
    }
  }
});
// Ipos, Silver Tongue: the Summoner can use each of these twice as often per Turn
const IPOS = [
  "Incantation",
  "Beast Tongue",
  "Ventriloquist",
  "Attack Order",
  "Hypnotic Suggestion",
  "Honeyed Words",
  "Hypnagogic Tone",
  "Help Me",
  "Command",
  "Task",
  "Triggered"
];
const iposX = (st, n) => (IPOS.includes(n) && demonOf(st) === sealFull("Ipos") ? 1 : 0);
REG("Seal: Ipos (Silver Tongue)", { order: 5 });
// Gusion, Rising Star: an Opponent Defeated while it is present gives Double EP (cur.epX2, read by awardEP)
REG("Seal: Gusion (Rising Star)", {
  order: 5,
  always: {
    sync(st) {
      if (!st.cur.inBattle || !anySeal("Gusion")) return;
      const w = sealOver("Gusion", st);
      if (!w || w.id.type === "Enemy" || entityOf(st)) return;
      if (defeatedNow(st)) st.cur.epX2 = 1;
      else delete st.cur.epX2;
    },
    battleStart(st) {
      delete st.cur.epX2;
    }
  }
});
// Haagenti, Epiphany: EP for Every Successful Roll, 5% of what the next Level needs (a roll at several Targets counts once)
function epiphany(st, rid) {
  if (!st || demonOf(st) !== sealFull("Haagenti") || st.id.type === "Enemy") return "";
  if (rid) {
    const L = st.cur.epiR || [];
    if (L.includes(rid)) return "";
    st.cur.epiR = L.concat(rid).slice(-12);
  }
  const g = regReduce("epGain", st, fl((computeFor(st).epNeed * 5) / 100));
  st.lvl.ep = (st.lvl.ep | 0) + g;
  return " · Haagenti: +" + g + " EP";
}
let EPI_ROLL = 0;
REG("Seal: Haagenti (Epiphany)", {
  order: 5,
  preRoll() {
    EPI_ROLL++;
  },
  send(st, o, P) {
    if (sealOn(st, o)) P.epiR = TAB_ID(st) + ":" + st.cur.turn + ":" + EPI_ROLL;
  },
  landed(A, o, T, p) {
    if (p && ["ATT", "GRA", "LEW", "VIO", "CUR", "SPELL"].includes(p.type)) return epiphany(A, p.epiR || uid());
  },
  defended(st) {
    return epiphany(st);
  }
});
// Marax, Polished Gemstone: a Spell whose whole Mana cost came from a Gemstone Accessory can't be Challenged with a Roll
let GEM_PAID = null;
const gemPaid = (st, o, all) => {
  GEM_PAID = all && (o.mods || []).some(m => m && m.n === "Gemstone Accessory") ? TAB_ID(st) : null;
};
REG("Seal: Marax (Polished Gemstone)", {
  order: 5,
  orders: { send: 90 },
  always: {
    preRoll() {
      GEM_PAID = null;
    }
  },
  send(st, o, P, t) {
    if (!sealOn(st, o) || GEM_PAID !== TAB_ID(st) || !(P.type === "SPELL" || P.textSpell) || (t && !sealHits(t, o)))
      return;
    P.def = [];
    P.undodge = 1;
    P.noBar = 1;
    P.bypass = [...new Set((P.bypass || []).concat(["Mana Barrier", "Talisman User", "Portal Creation"]))];
    P.noShield = 1;
    P.label += " (Marax: can't be Challenged)";
  }
});
// Murmur, Blazing Soul: the Damage of Anima Imbued Actions Tripled, "both directly from Attacks and Sensitivity Rolls" (Anima)
REG("Seal: Murmur (Blazing Soul)", {
  order: 5,
  orders: { send: 90 },
  send(st, o, P, t) {
    if (!sealOn(st, o) || !P.anima || (t && !sealHits(t, o))) return;
    if (P.dmg) P.dmg *= 3;
    if (P.trueDmg) P.trueDmg *= 3;
    P.animaX = 3;
    P.label += " (Murmur: Damage ×3)";
  }
});
// Raum, Empty Room: an Opponent who Fails a Resistance Roll against the Summoner can't make any more while Raum is present: their
// Resistance dice are Disabled and every Resistance check fails (sealFail)
const RAUM = "Raum: Empty Room";
function raumHit(st, by) {
  if (!by || by === st || demonOf(by) !== sealFull("Raum") || !foeOf(st, by)) return "";
  const T = sealTo(by, st, sealKey("Raum")).filter(y => !fxNamed(y, RAUM));
  T.forEach(y =>
    addEffect(y, {
      name: RAUM,
      src: tabName(by),
      dis: ["RES"],
      flags: { resShut: TAB_ID(by) },
      note: "Failed a Resistance Roll against " + tabName(by) + ": no more Resistance Rolls until Raum is gone"
    })
  );
  return T.length ? " · Raum: " + T.map(tabName).join(" and ") + " can't make Resistance Rolls any more" : "";
}
// who a Resistance Roll outside the roll chain is against: whoever is acting, else whoever's roll is being accepted
const resBy = st => (ST !== st ? ST : HIT_FROM ? tabOf(HIT_FROM.fromId) : null);
// a Resistance (or other) check that fails without a roll
const sealFail = (st, k, label, by) =>
  (k === "RES" && fxNamed(st, RAUM) ? RAUM + ", no Resistance Roll" : "") || caimFail(st, label, by || resBy(st));
REG("Seal: Raum (Empty Room)", {
  order: 5,
  always: {
    defendLost(st, p, k) {
      if (k === "RES") return raumHit(st, tabOf(p.fromId));
    },
    sync(st) {
      const e = fxNamed(st, RAUM);
      if (!e) return;
      const w = tabOf(e.flags.resShut);
      if (!w || demonOf(w) !== sealFull("Raum")) removeEffect(st, e.id);
    }
  }
});
// Eligos, Persistence: the Summoner's Allies roll everything twice and keep the better one (a Sensitivity Roll: the lower)
const eliFor = st => {
  const w = anySeal("Eligos") && sealWith("Eligos", st);
  return w && w !== st ? w : null;
};
function eliBest(st, r, d, low) {
  if (!eliFor(st)) return r;
  const b = rnd(d);
  return low ? Math.min(r, b) : Math.max(r, b);
}
REG("Seal: Eligos (Persistence)", {
  order: 5,
  aura: {
    raw(w, o, st, r, d) {
      if (!sealOn(w, o) || eliFor(st) !== w) return;
      const b = eliBest(st, r, d);
      return [b, "Eligos: an Additional Roll" + (b > r ? ", " + b + " kept over " + r : ", " + r + " kept")];
    }
  }
});
// Forneus, Fluid Defense: Every Specialty of Mana Barrier (wallSpec), and no limit of Two per Turn for Barrier Talismans
const forneusOn = st => demonOf(st) === sealFull("Forneus") && hasName(st, "Mana Barrier");
REG("Seal: Forneus (Fluid Defense)", { order: 5 });
// Sallos, Love Bond: +2 per time an Ally had Consensual Sex with the Summoner outside of Battle, counted once between Battles
// (cur.loveN on the Ally: {the Summoner's id: times}; cur.loveB: who already counted since the last Battle)
REG("Seal: Sallos (Love Bond)", {
  order: 5,
  itemUI(st) {
    const L = TABS.filter(t => t !== st && isAlly(t, st) && !entityOf(t));
    return L.length
      ? '<span class="small">Consensual Sex with ' +
          L.map(t => {
            const n = (t.cur.loveN || {})[TAB_ID(st)] | 0,
              no = st.cur.inBattle || (t.cur.loveB || []).includes(TAB_ID(st));
            return `${esc(tabName(t))}: ${n} <button class="sm" data-a="sallosSex" data-t="${TAB_ID(t)}" ${no ? "disabled" : ""} title="${st.cur.inBattle ? "Only outside of Battle" : no ? "Already counted: once per Completed Battle" : "They had Consensual Sex outside of Battle"}">+1</button>`;
          }).join(" · ") +
          "</span>"
      : "";
  },
  actions: {
    sallosSex(el) {
      const t = tabOf(el.dataset.t),
        me = TAB_ID(ST);
      if (!t || ST.cur.inBattle || (t.cur.loveB || []).includes(me)) return;
      (t.cur.loveN = t.cur.loveN || {})[me] = (t.cur.loveN[me] | 0) + 1;
      t.cur.loveB = (t.cur.loveB || []).concat(me);
      log(
        "Sallos: Love Bond",
        tabName(t) + ": " + t.cur.loveN[me] + " in all, +" + 2 * t.cur.loveN[me] + " while Sallos is present"
      );
      commit();
    }
  },
  aura: {
    mods(w, o, st) {
      const n = sealOn(w, o) && isAlly(w, st) && sealHits(st, o) ? (st.cur.loveN || {})[TAB_ID(w)] | 0 : 0;
      if (n) return ["OFF", "EVA", "ESC", "STR", "PDN", "SDN"].map(k => [k, 2 * n, "Sallos: Love Bond"]);
    }
  },
  always: {
    battleEnd(st) {
      delete st.cur.loveB;
    }
  }
});
// Valac, Snake Bane: "Characters with the following Characteristics will be unable to be Near the Summoner or Effect them in Any Way"
const VALAC = ["Shiny Scales", "Serpentine Creature", "Draconic Spirit"];
const valacBars = (st, w) =>
  !!st &&
  !!w &&
  st !== w &&
  demonOf(w) === sealFull("Valac") &&
  VALAC.some(n => hasName(st, n)) &&
  sealHits(st, sealKey("Valac"));
// t can't be affected by `by` at all: Valac's Summoner by the barred ones, Bathin's Body by anyone (why, or "")
const sealShut = (t, by) =>
  valacBars(by, t)
    ? "Valac: " + VALAC.find(n => hasName(by, n)) + " can't affect them"
    : t !== by && bodyOwner(t) && bathinOn(bodyOwner(t))
      ? "Bathin: Invulnerable to All Actions"
      : "";
REG("Seal: Valac (Snake Bane)", {
  order: 5,
  orders: { "always.sync": 40 },
  always: {
    block(st) {
      const L = rollTargets(),
        w = L.length && L.every(t => sealShut(t, st)) ? sealShut(L[0], st) : "";
      if (w) return ["Can't affect " + tabName(L[0]), w];
    },
    curseIgnore(st, n, by) {
      if (valacBars(by, st)) return n + ": no effect (" + sealShut(st, by) + ")";
    },
    moveStop(st, tg, to) {
      const w = to === "Near" && tg && (tg.members || []).map(tabOf).find(t => valacBars(st, t));
      if (w) return "Valac: " + tabName(st) + " can't be Near " + tabName(w);
    },
    // whoever ends up Near the Summoner is kept away, at Far
    sync(st) {
      const g = groupOf(st),
        w = g && g.members.map(tabOf).find(t => valacBars(st, t));
      if (!w) return;
      const n = splitOff(st);
      if (!n || n === g) return;
      ENC.rel[relKey(n.id, g.id)] = "Far";
      bcLog(st, "Snake Bane", tabName(st) + " can't be Near " + tabName(w) + ": moved to Far (Valac)");
    }
  }
});
// Belial, Broken Chains: freed from every Bind, Immune to Curse Effects and Enthrallment Traits
const belialOn = st => !!st && demonOf(st) === sealFull("Belial");
REG("Seal: Belial (Broken Chains)", {
  order: 5,
  rules: { curseImmune: belialOn },
  bindBlock(st, o) {
    if (sealOn(st, o)) return "Belial: " + tabName(st) + " can't be Bound";
  },
  immuneTest: (st, o, n, b, e) => sealOn(st, o) && !!e && e.b === "Magic" && e.g === "Enthrallment",
  sync(st, o) {
    if (!sealOn(st, o)) return;
    const L = Object.keys(st.bound || {}).filter(p => st.bound[p]);
    if (!L.length) return;
    L.forEach(p => {
      st.bound[p] = false;
      delete (st.boundStr || {})[p];
      delete (st.boundBy || {})[p];
    });
    delete st.tendrilB;
    bcLog(st, "Broken Chains", L.join(", ") + " freed (Belial)");
  }
});
// Bathin, Soul Cradle: Anima costs no Max HP; Animakinesis Traits by Opponents don't Affect the Summoner; the Body left behind by
// Astral Projection can't be touched
const bathinOn = st => demonOf(st) === sealFull("Bathin");
const bodyOwner = t => (t && t.cur.bodyOf ? tabOf(t.cur.bodyOf) : null);
REG("Seal: Bathin (Soul Cradle)", {
  order: 5,
  orders: { animaPay: 30 }, // before another way of paying (Blessing)
  animaPay(st, o) {
    if (sealOn(st, o)) return "Bathin";
  },
  immuneTest: (st, o, n, b, e) => sealOn(st, o) && foeOf(st, ST) && !!e && e.b === "Magic" && e.g === "Animakinesis",
  aura: {
    // an Opponent's Anima Imbuement doesn't Affect them: the roll is an ordinary one
    send(w, o, st, P, t) {
      if (t !== w || !P.anima || !sealOn(w, o) || !foeOf(st, w)) return;
      delete P.anima;
      delete P.animaX;
      P.label += " (Bathin: no Anima effects)";
    }
  }
});
// Naberius, Preserved Honour: the Summoner's Clothing Fully Restored when he is Summoned, then nothing damages or tampers with it
const naberiusOn = st => !!st && demonOf(st) === sealFull("Naberius");
const clothMend = st =>
  (st.clothes || []).filter(c => {
    let k = 0;
    for (const p in c.parts || {}) {
      const m = effMax(c, p);
      if (effCd(c, p) < m) {
        c.parts[p].cd = m;
        k = 1;
      }
    }
    return k;
  });
REG("Seal: Naberius (Preserved Honour)", {
  order: 5,
  summoned: st => {
    const L = clothMend(st);
    return "Clothing Fully Restored" + (L.length ? " (" + L.map(c => c.name).join(", ") + ")" : "");
  },
  sync(st, o) {
    if (sealOn(st, o)) clothMend(st);
  }
});
// Asmoday, King of Lust: "The PP for All Characters cannot be lowered by any means" (cur.ppKeep: the highest PP since he was Summoned)
REG("Seal: Asmoday (King of Lust)", {
  order: 5,
  orders: { "always.sync": 30 },
  always: {
    sync(st) {
      const w = anySeal("Asmoday");
      if (!w || (st !== w && !sealHits(st, sealKey("Asmoday")))) {
        delete st.cur.ppKeep;
        return;
      }
      const k = st.cur.ppKeep | 0,
        p = st.cur.pp | 0;
      if (p < k) {
        st.cur.pp = k;
        bcLog(st, "King of Lust", "PP can't be lowered: " + p + " back to " + k + " (Asmoday)");
      } else st.cur.ppKeep = p;
    }
  }
});
// Andrealphus, Distorted Rainbow: 1 AP: One Guaranteed Elemental Status Effect on an Opponent, not one they are Immune to
const ELEM_STATUS = Object.keys(STATUS).filter(n => / Elemental$/.test(STATUS[n].t));
const andreWhy = (st, o, t, n) =>
  !t || !foeOf(st, t)
    ? "Pick an Opponent"
    : !ELEM_STATUS.includes(n)
      ? "Pick a Status Effect"
      : !sealTo(st, t, o).length
        ? tabName(t) + " isn't Affected by the Seal"
        : t.status.some(x => x.name === n)
          ? tabName(t) + " already has " + n
          : immuneAt(t, n, "Main Body")
            ? tabName(t) + " is Immune to " + n + " (" + immuneAt(t, n, "Main Body") + ")"
            : "";
REG("Seal: Andrealphus (Distorted Rainbow)", {
  order: 5,
  itemUI(st, o, i) {
    if (!sealOn(st, o)) return "";
    const L = TABS.filter(t => foeOf(st, t));
    return `<label class="inline">Opponent ${sel(`items.${i}.to`, [["", "—"]].concat(L.map(t => [TAB_ID(t), tabName(t)])), o.to || "", 'style="width:auto"')}</label> <label class="inline">Status Effect ${sel(
      `items.${i}.elemSt`,
      [["", "—"]].concat(ELEM_STATUS.map(n => [n, n])),
      o.elemSt || "",
      'style="width:auto"'
    )}</label>`;
  },
  use: {
    avail: o => sealOn(ST, o),
    cost: { AP: 1 },
    run(st, o) {
      const t = tabOf(o.to),
        n = o.elemSt,
        why = andreWhy(st, o, t, n);
      if (why) {
        note(why + ".");
        return false;
      }
      const T = sealTo(st, t, o);
      T.forEach(y => {
        statusOn(y, n);
        const s = y.status.find(x => x.name === n);
        if (s && ["Brittle", "Petrified"].includes(n) && s.part == null) s.part = "Main Body";
      });
      return "Distorted Rainbow: " + sealToTxt(T, t) + T.map(tabName).join(" and ") + ": " + n + " (guaranteed)";
    }
  }
});
// Bune, Wealth Transfer: 1 AP: any of a character's Items that can be Targeted go into the Summoner's Inventory, their pick (o.buneL)
const buneList = (st, t) =>
  itemAimList(t)
    .map(x => (t.items || []).find(o => o.id === x.id))
    .filter(o => o && !takeBlock(t, o));
REG("Seal: Bune (Wealth Transfer)", {
  order: 5,
  itemUI(st, o, i) {
    if (!sealOn(st, o)) return "";
    const L = TABS.filter(t => t !== st && t !== entOf(st)),
      t = tabOf(o.to);
    return (
      `<label class="inline">From ${sel(`items.${i}.to`, [["", "—"]].concat(L.map(x => [TAB_ID(x), tabName(x)])), o.to || "", 'style="width:auto"')}</label>` +
      (t
        ? buneList(st, t)
            .map(
              x =>
                `<label class="inline small"><input type="checkbox" data-a="bunePick" data-i="${i}" data-id="${esc(x.id)}" ${(o.buneL || []).includes(x.id) ? "checked" : ""}> ${esc(itemName(x))}</label>`
            )
            .join("") || '<span class="tiny muted">no Item that can be Targeted</span>'
        : "")
    );
  },
  actions: {
    bunePick(el) {
      const o = ST.items[+el.dataset.i],
        id = el.dataset.id;
      if (!o) return;
      const L = o.buneL || [];
      o.buneL = L.includes(id) ? L.filter(x => x !== id) : L.concat(id);
      commit();
    }
  },
  use: {
    avail: o => sealOn(ST, o),
    cost: { AP: 1 },
    run(st, o) {
      const t = tabOf(o.to),
        L = t ? buneList(st, t).filter(x => (o.buneL || []).includes(x.id)) : [];
      if (!L.length) {
        note("Pick a Character and at least one of their Items.");
        return false;
      }
      if (!sealHits(t, o)) {
        note(tabName(t) + " isn't Affected by the Seal.");
        return false;
      }
      L.forEach(x => {
        if (t.items.includes(x)) takeItem(t, st, x, "Bune: Wealth Transfer");
      });
      o.buneL = [];
      return "Wealth Transfer: " + L.map(itemName).join(", ") + " from " + tabName(t);
    }
  }
});
// Alloces, Vapula, Seere: "The Same Supernatural / High Tech / Ordinary Item can be used Twice in a Row for No Extra AP Cost": the
// second use in a row of the same Item, in the same Turn, costs no AP (cur.itemRow: [Item, Turn, uses in a row])
const TWICE = { "Supernatural": "Alloces", "High Tech": "Vapula", "Ordinary": "Seere" };
const twiceFree = (st, o) => {
  const e = BYKEY[o.key],
    s = e && TWICE[e.s],
    r = st.cur.itemRow;
  return !!s &&
    !/^Seal: /.test(e.n) &&
    demonOf(st) === sealFull(s) &&
    !!r &&
    r[0] === o.id &&
    r[1] === st.cur.turn &&
    r[2] % 2 === 1
    ? s
    : "";
};
const twiceUsed = (st, o) => {
  // only kept while one of the three is present
  if (!Object.values(TWICE).some(n => demonOf(st) === sealFull(n))) {
    delete st.cur.itemRow;
    return;
  }
  const r = st.cur.itemRow;
  st.cur.itemRow = [o.id, st.cur.turn, r && r[0] === o.id && r[1] === st.cur.turn ? r[2] + 1 : 1];
};
REG("Seal: Alloces (Scholarly Warrior)", { order: 5 });
REG("Seal: Vapula (Engineer)", { order: 5 });
REG("Seal: Seere (Practical Solution)", { order: 5 });
// ---- the Seals that change a character, a roll or a Spell (v0.7.299.0)
// who an Authority for 1 AP reaches: the Summoner themself always, the rest as sealTo
const sealReach = (st, t, o) => (t === st ? [st] : sealTo(st, t, o));
const sealTabSel = (st, o, i, label) =>
  `<label class="inline">${label} ${sel(`items.${i}.to`, [["", "—"]].concat(TABS.map(t => [TAB_ID(t), tabName(t)])), o.to || "", 'style="width:auto"')}</label>`;
const sealPickSel = (i, k, label, L, v) =>
  `<label class="inline">${label} ${sel(`items.${i}.${k}`, [["", "—"]].concat(L), v || "", 'style="width:auto"')}</label>`;
// the target of such an Authority, or a note why there is none
const sealAim = (st, o) => {
  const t = tabOf(o.to),
    T = t ? sealReach(st, t, o) : [];
  if (!t) note("Pick a Character: tap the Seal to open its choices.");
  else if (!T.length) note(tabName(t) + " isn't Affected by the Seal.");
  return T;
};
// Amy, Divine Prank: 1 AP: Holy or Demonic until the End of Battle (effect grant). What the one given can't be used with (its
// incompatible list: the other one, its Elemental and its Trait groups) is Disabled meanwhile
const AMY = ["Holy", "Demonic"],
  AMY_FX = "Amy: Divine Prank";
const amyOff = n => {
  const L = ((E.find(e => e.n === n && e.b === "Soul") || {}).inc || "").split(",").map(s => s.trim());
  return E.filter(e => L.includes(e.n) || (e.g && L.includes("group:" + e.g))).map(e => e.n);
};
REG("Seal: Amy (Divine Prank)", {
  order: 5,
  itemUI: (st, o, i) =>
    sealOn(st, o)
      ? sealTabSel(st, o, i, "Character") +
        " " +
        sealPickSel(
          i,
          "amy",
          "becomes",
          AMY.map(n => [n, n]),
          o.amy
        )
      : "",
  use: {
    avail: o => sealOn(ST, o),
    cost: { AP: 1 },
    run(st, o) {
      const T = sealAim(st, o),
        n = o.amy;
      if (!T.length) return false;
      if (!AMY.includes(n)) {
        note("Pick Holy or Demonic.");
        return false;
      }
      if (T.every(t => hasName(t, n))) {
        note(T.map(tabName).join(" and ") + (T.length > 1 ? " are" : " is") + " already " + n + ".");
        return false;
      }
      T.forEach(t =>
        addEffect(t, {
          name: AMY_FX,
          src: tabName(st),
          unique: 1,
          grant: [n],
          flags: { battleOnly: 1, offNames: amyOff(n) },
          note:
            n +
            " until the End of Battle, " +
            (n === "Holy" ? "Sacratus" : "Malignus") +
            " with it. Disabled meanwhile: " +
            (n === "Holy" ? "Demonic, Malignus and Curse Traits" : "Holy, Sacratus, Sanitization and Blessing Traits")
        })
      );
      return "Divine Prank: " + sealToTxt(T, tabOf(o.to)) + T.map(tabName).join(" and ") + " → " + n;
    }
  }
});
// Foras, To Live Is To Eat: a Consumable or Concoction held by the Summoner or an Ally: ×2 (its Effects and Turn Duration)
const forasX = st => (sealWith("Foras", st) ? 2 : 1);
const foraTurns = (n, F) => {
  const t = (STATUS[n] || {}).turns ?? null;
  return t == null ? null : t * (F || 1);
};
REG("Seal: Foras (To Live Is To Eat)", { order: 5 });
// Orias, Favorable Circumstances: 1 AP: the Strength of a character's next Roll of one kind (effect flags.orias {k, v}, used up by it)
const ORIAS_K = () => Object.keys(RNAME).concat("SEN");
const oriasCap = t => {
  const D = computeFor(t).dice;
  return D.cap || 100;
};
function oriasTake(st, k) {
  if (!k) return 0;
  const e = fxList(st).find(x => x.flags && x.flags.orias && x.flags.orias.k === k);
  if (!e) return 0;
  removeEffect(st, e.id);
  bcLog(st, "Favorable Circumstances", (RNAME[k] || "Sensitivity") + " Roll: " + e.flags.orias.v + " (Orias)");
  return e.flags.orias.v;
}
REG("Seal: Orias (Favorable Circumstances)", {
  order: 5,
  itemUI(st, o, i) {
    if (!sealOn(st, o)) return "";
    const t = tabOf(o.to),
      cap = t ? oriasCap(t) : 100;
    return (
      sealTabSel(st, o, i, "Character") +
      " " +
      sealPickSel(
        i,
        "orK",
        "next Roll",
        ORIAS_K().map(k => [k, RNAME[k] ? RNAME[k] + (k === "ATT" ? " (or Combat Spell)" : "") : "Sensitivity"]),
        o.orK
      ) +
      ` <label class="inline">Strength <input class="n s" type="number" min="1" max="${cap}" data-bind="items.${i}.orV" value="${esc(o.orV ?? cap)}"> / ${cap}</label>`
    );
  },
  use: {
    avail: o => sealOn(ST, o),
    cost: { AP: 1 },
    run(st, o) {
      const T = sealAim(st, o),
        k = o.orK;
      if (!T.length) return false;
      if (!ORIAS_K().includes(k)) {
        note("Pick a Roll.");
        return false;
      }
      const n = RNAME[k] || "Sensitivity";
      return (
        "Favorable Circumstances: " +
        sealToTxt(T, tabOf(o.to)) +
        T.map(t => {
          const cap = oriasCap(t),
            v = clamp(o.orV === "" || o.orV == null ? cap : +o.orV | 0, 1, cap);
          addEffect(t, {
            name: "Orias: " + n,
            src: tabName(st),
            unique: 1,
            flags: { battleOnly: 1, orias: { k, v } },
            note: "Their next " + n + " Roll has a Strength of " + v
          });
          return tabName(t) + "'s next " + n + " Roll is " + v;
        }).join(" and ")
      );
    }
  }
});
// Dantalion, Pathokinesis: 1 AP: one Emotion on a character (effect flags.emo), replacing the one before, while he is present
const EMO_FX = "Dantalion: Pathokinesis";
const EMOS = {
  Gleeful: { note: "Every AP used Recovers 5% of their Max Total HP, for Any Body Part" },
  Depressed: { flags: { dmgTakenX: 0.5, dmgDealtX: 0.5 }, note: "Damage dealt and taken Halved" },
  Pissed: { flags: { dmgTakenX: 2, dmgDealtX: 2 }, note: "Damage dealt and taken Doubled" },
  Lustful: { note: "Every AP used: +50 PP" },
  Terrified: {
    mods: { "EVA*": 2, "SHD*": 2, "BAR*": 2 },
    dis: OFFR.slice(),
    note: "Evasion, Shield and Barrier Doubled; Offensive Rolls and Actions that can cause Damage Disabled"
  },
  Maleficent: { mods: { "CUR*": 2 }, note: "Curse Rolls Doubled, and Opponents' against them" },
  Disgusted: { note: "Changes Position whenever Near Any Character, if possible" }
};
const emoFx = st => fxList(st).find(e => e.flags && e.flags.emo);
const emoIs = (st, n) => (emoFx(st) || { flags: {} }).flags.emo === n;
// Gleeful: which Body Part gets it (asked when more than one is hurt)
const gleeParts = st => {
  const c = symC(st);
  return c.parts.filter(p => c.hpOf(p.n) < c.maxOf(p.n) && !cyPart(st, p.n)).map(p => p.n);
};
function gleeHeal(st, ap) {
  const c = symC(st),
    n = fl(ap * Math.ceil((c.totalHPmax || c.stats.HP) * 0.05) * blessedF(st, "Loved Existence")),
    L = gleeParts(st);
  if (!L.length) return "";
  if (L.length === 1) return healPart(st, L[0], n);
  (st.prompts = st.prompts || []).push({
    id: uid(),
    title: "Gleeful",
    text: ap + " AP used: recover " + n + " HP. Which Body Part?",
    btns: L.map(p => ({ label: p, fn: "gleePart", arg: n + "|" + p }))
  });
  return "";
}
// Disgusted: away from everyone Near, for the usual AP; Threatened or Surrounded: Challenged as any move is
function emoFlee(st) {
  const g = groupOf(st);
  if (!st.cur.inBattle || st.moveChal || !g || g.members.length < 2) return;
  if (defeatGate(st) || neutralOff(st) || noMoveFx(st) || moveHeld(st).length || detStuck(st)) return;
  if (st.status.some(s => s.name === "Knock Down" || s.name === "Paralyzed")) return;
  const cost = regReduce("moveCost", st, MOVE_COST["Near>Far"] || 1, "Near", "Far");
  if ((st.cur.ap | 0) < cost) return;
  const d = groupDyn(st),
    hz = hordeEscapes(st),
    free = !!fxFlag(st, "freeMove") || elevFreeMove(st) || !!regRule(st, "freeMove");
  st.cur.ap = Math.max(0, st.cur.ap - neutralAP(st, cost)[0]);
  if (((!free && (d.dyn === "Threatened" || d.dyn === "Surrounded")) || hz) && moveChalStart(st, g, g, "Far", d, hz))
    return;
  moveApply(st, g, g, "Far");
  bcLog(st, "Disgusted", "Moved Far from everyone Near (−" + cost + " AP)");
}
REG("Seal: Dantalion (Pathokinesis)", {
  order: 5,
  itemUI: (st, o, i) =>
    sealOn(st, o)
      ? sealTabSel(st, o, i, "Character") +
        " " +
        sealPickSel(
          i,
          "emo",
          "Emotion",
          Object.keys(EMOS).map(n => [n, n]),
          o.emo
        ) +
        (EMOS[o.emo] ? ` <span class="tiny muted">${esc(EMOS[o.emo].note)}</span>` : "")
      : "",
  use: {
    avail: o => sealOn(ST, o),
    cost: { AP: 1 },
    run(st, o) {
      const T = sealAim(st, o),
        M = EMOS[o.emo];
      if (!T.length) return false;
      if (!M) {
        note("Pick an Emotion.");
        return false;
      }
      T.forEach(t => {
        const old = emoFx(t);
        if (old) removeEffect(t, old.id);
        addEffect(t, {
          name: "Dantalion: " + o.emo,
          src: tabName(st),
          mods: Object.assign({}, M.mods),
          dis: (M.dis || []).slice(),
          flags: Object.assign({ battleOnly: 1, emo: o.emo, emoBy: TAB_ID(st) }, M.flags),
          note: M.note
        });
        delete t.cur.emoAP;
      });
      return "Pathokinesis: " + sealToTxt(T, tabOf(o.to)) + T.map(tabName).join(" and ") + " → " + o.emo;
    }
  },
  prompts: {
    gleePart(a) {
      const [n, p] = String(a).split("|");
      log("Gleeful", healPart(ST, p, +n));
    }
  },
  always: {
    // Terrified: "Actions that can cause Damage Disabled": Combat Spells and the Traits rolled as an Offensive Roll too
    block(st) {
      if (!emoIs(st, "Terrified")) return;
      const k = st.roll.type || "",
        ts = curTraitSpell(),
        sr = curSR(),
        x = ts ? ts.key : sr ? srKey(sr) : k;
      if (/^SPELL/.test(k) || OFFR.includes(x))
        return ["Terrified", "Offensive Rolls and damaging Actions are Disabled"];
    },
    targeted(st, P, A) {
      if (P.type !== "CUR" || !A || !emoIs(st, "Maleficent") || !foeOf(A, st)) return;
      P.total = (P.total | 0) * 2;
      P.label += " (×2: Maleficent)";
    },
    sync(st) {
      const e = emoFx(st);
      if (!e) {
        delete st.cur.emoAP;
        return;
      }
      const w = tabOf(e.flags.emoBy);
      if (!w || demonOf(w) !== sealFull("Dantalion")) {
        removeEffect(st, e.id);
        delete st.cur.emoAP;
        bcLog(st, e.name, "ends: he is gone");
        return;
      }
      if (e.flags.emo === "Disgusted") return emoFlee(st);
      if (e.flags.emo !== "Gleeful" && e.flags.emo !== "Lustful") return;
      const a = st.cur.emoAP,
        ap = st.cur.ap | 0,
        used = a && a.t === st.cur.turn ? a.ap - ap : 0;
      st.cur.emoAP = { ap, t: st.cur.turn };
      if (!(used > 0)) return;
      if (e.flags.emo === "Gleeful") {
        const t = gleeHeal(st, used);
        if (t) bcLog(st, "Gleeful", used + " AP used: " + t);
      } else if (!fxFlag(st, "noPPGain")) {
        st.cur.pp = Math.min(symC(st).ppMax, (st.cur.pp | 0) + 50 * used);
        bcLog(st, "Lustful", used + " AP used: +" + 50 * used + " PP");
      }
    }
  }
});
// Amdusias, Musical Discord: Sticks & Stones ×2, Incantation without its delay, High-Pitched Shriek Disables Evasion, Beast Tongue
// Spells ×2, Debilitating Roar only at Opponents (each read where that entry works)
const amdusiasOn = st => demonOf(st) === sealFull("Amdusias");
REG("Seal: Amdusias (Musical Discord)", { order: 5 });
// Ose, Master Illusionist: the Summoner's Hallucikinesis Spells (each read where that Spell is cast; what it gave stays on the effect)
const oseOn = st => !!st && demonOf(st) === sealFull("Ose");
const OSE_TIER = ["Highlight", "Invisibility", "Unseen Danger"]; // Spell Tier lowered to Moderate
const oseTier = (st, ts) =>
  ts && ((OSE_TIER.includes(ts.name) && oseOn(st)) || (TRIA_TIER.includes(ts.name) && triaOn(st)))
    ? Object.assign(ts, { tiers: ["Moderate"] })
    : ts;
REG("Seal: Ose (Master Illusionist)", { order: 5 });
// ---- the Seals that change what a character has (v0.7.300.0)
// Valefor, Phantom Thief: 1 AP: 20% (Rounded Down) of the Original Max of HP, MM, MR, CD or PP, from a Near Character, until the End of
// Battle. cur.vale {MM, MR, PP: the change of the Max, hp: {part: change}, cd: [[piece id, part, change]]}
const VALE = [
  ["HP", "HP"],
  ["MM", "MM"],
  ["MR", "MR"],
  ["CD", "CD"],
  ["PP", "PP"]
];
const valeOf = st => (st.cur.vale = st.cur.vale || { hp: {}, cd: [] });
const valeSum = L => L.reduce((a, b) => a + b, 0);
const valePieces = st =>
  st.simpleCloth
    ? []
    : (st.clothes || []).filter(c => c.eq !== false).flatMap(c => Object.keys(c.parts || {}).map(p => [c, p]));
function valeMax(st, k) {
  const v = st.cur.vale || { hp: {}, cd: [] },
    c = computeFor(st);
  if (k === "HP") return valeSum(c.parts.map(p => c.maxOf(p.n) | 0)) - valeSum(Object.values(v.hp));
  if (k === "CD") return valeSum(valePieces(st).map(([x, p]) => effMax(x, p))) - valeSum(v.cd.map(x => x[2]));
  if (k === "PP") return (c.ppMax | 0) - (v.PP | 0);
  return (c.stats[k] | 0) - (v[k] | 0);
}
// the Max HP of a Body Part changed by n (its current HP with it, when gained)
function valeHP(st, part, n) {
  const c = computeFor(st),
    P = c.parts.find(p => p.n === part),
    was = c.hpOf(part),
    mx = c.maxOf(part); // read first: both follow st.hpMax
  st.hpMax[part] = (st.hpMax[part] ?? P.def) + n;
  st.hp[part] = n > 0 ? was + n : Math.min(was, mx + n);
}
// n taken from (or given to) the picked place first, then the biggest of the others: [[place, amount]]
function valeSpread(L, pick, n) {
  const out = [];
  L.slice()
    .sort((a, b) => (b[0] === pick) - (a[0] === pick) || b[1] - a[1])
    .forEach(([x, room]) => {
      const d = Math.min(n, room);
      if (d > 0) out.push([x, d]);
      n -= Math.max(0, d);
    });
  return out;
}
const valeCd = ([c, p]) => c.id + "|" + p;
function valeTake(st, k, n, pick) {
  const v = valeOf(st);
  if (k === "HP") {
    const c = computeFor(st);
    valeSpread(
      c.parts.map(p => [p.n, (c.maxOf(p.n) | 0) - 1]),
      pick || "Main Body",
      n
    ).forEach(([p, d]) => {
      valeHP(st, p, -d);
      v.hp[p] = (v.hp[p] | 0) - d;
    });
  } else if (k === "CD") {
    const L = valePieces(st);
    valeSpread(
      L.map(x => [valeCd(x), effMax(x[0], x[1])]),
      pick,
      n
    ).forEach(([id, d]) => {
      const [c, p] = L.find(x => valeCd(x) === id);
      c.parts[p].max -= d;
      c.parts[p].cd = Math.min(c.parts[p].cd, c.parts[p].max);
      v.cd.push([c.id, p, -d]);
    });
  } else {
    v[k] = (v[k] | 0) - n;
    const c = computeFor(st);
    if (k === "MM") st.cur.mm = Math.min(st.cur.mm | 0, c.stats.MM | 0);
    if (k === "PP") st.cur.pp = Math.min(st.cur.pp | 0, c.ppMax);
  }
}
function valeGive(st, k, n, pick) {
  const v = valeOf(st);
  if (k === "HP") {
    const c = computeFor(st),
      p = c.parts.some(x => x.n === pick) ? pick : "Main Body";
    valeHP(st, p, n);
    v.hp[p] = (v.hp[p] | 0) + n;
    return " to their " + p;
  }
  if (k === "CD") {
    const L = valePieces(st),
      x = L.find(y => valeCd(y) === pick) || L[0];
    if (!x) return " (they wear nothing to add it to)";
    x[0].parts[x[1]].max += n;
    x[0].parts[x[1]].cd += n;
    v.cd.push([x[0].id, x[1], n]);
    return " to " + x[0].name + " (" + x[1] + ")";
  }
  v[k] = (v[k] | 0) + n;
  if (k === "MM") st.cur.mm = (st.cur.mm | 0) + n;
  if (k === "PP") st.cur.pp = (st.cur.pp | 0) + n;
  return "";
}
function valeBack(st) {
  const v = st.cur.vale;
  if (!v) return;
  delete st.cur.vale;
  Object.entries(v.hp).forEach(([p, n]) => {
    const c = computeFor(st);
    if (!n || !c.parts.some(x => x.n === p)) return;
    valeHP(st, p, 0);
    const was = c.hpOf(p),
      mx = c.maxOf(p) - n;
    st.hpMax[p] -= n;
    st.hp[p] = Math.min(was, mx);
  });
  v.cd.forEach(([id, p, n]) => {
    const c = (st.clothes || []).find(x => x.id === id);
    if (!c || !c.parts[p]) return;
    c.parts[p].max -= n;
    c.parts[p].cd = Math.min(c.parts[p].cd, c.parts[p].max);
  });
  const c = computeFor(st);
  st.cur.mm = Math.min(st.cur.mm | 0, c.stats.MM | 0);
  st.cur.pp = Math.min(st.cur.pp | 0, c.ppMax);
}
const valePlaces = (t, k) =>
  k === "HP"
    ? computeFor(t).parts.map(p => [p.n, p.n])
    : k === "CD"
      ? valePieces(t).map(x => [valeCd(x), x[0].name + " (" + x[1] + ")"])
      : [];
REG("Seal: Valefor (Phantom Thief)", {
  order: 5,
  orders: { "always.caps": 90 },
  itemUI(st, o, i) {
    if (!sealOn(st, o)) return "";
    const L = TABS.filter(t => t !== st && t !== entOf(st) && rangeBetween(st, t) === "Near"),
      t = tabOf(o.to),
      k = o.vStat || "HP",
      F = t ? valePlaces(t, k) : [],
      G = valePlaces(st, k);
    return [
      sealPickSel(
        i,
        "to",
        "Steal from",
        L.map(x => [TAB_ID(x), tabName(x)]),
        o.to
      ),
      sel(`items.${i}.vStat`, VALE, k, 'style="width:auto"'),
      F.length ? sealPickSel(i, "vFrom", "taken from their", F, o.vFrom) : "",
      G.length ? sealPickSel(i, "vTo", "added to your", G, o.vTo) : ""
    ].join(" ");
  },
  use: {
    avail: o => sealOn(ST, o),
    cost: { AP: 1 },
    run(st, o) {
      const t = tabOf(o.to),
        k = o.vStat || "HP",
        T = sealAim(st, o);
      if (!T.length) return false;
      if (t === st || rangeBetween(st, t) !== "Near") {
        note("Phantom Thief: a Near Character only.");
        return false;
      }
      const out = T.filter(y => y !== st).map(y => {
        const n = fl(valeMax(y, k) * 0.2);
        if (n <= 0) return tabName(y) + " has no " + k + " to Steal";
        valeTake(y, k, n, o.vFrom);
        const w = T.includes(t) ? valeGive(st, k, n, o.vTo) : "";
        return n + " Max " + k + " Stolen from " + tabName(y) + w;
      });
      return "Phantom Thief: " + sealToTxt(T, t) + out.join(" · ");
    }
  },
  always: {
    caps(st, C) {
      const v = st.cur && st.cur.vale;
      if (!v) return;
      ["MM", "MR"].forEach(k => {
        if (v[k]) C.stats[k] = Math.max(0, (C.stats[k] | 0) + v[k]);
      });
      if (v.PP) C.ppMax = Math.max(1, C.ppMax + v.PP);
    },
    battleEnd: valeBack
  }
});
// Botis, Anew: "Upon being Summoned, the Summoner can swap out Any Traits they possess with Different Traits": on the Turn he is
// Summoned (o.botT), each for 0 AP. The new Trait takes the old one's place in the list (o.botWas: the old one), and gives it back
// once Botis is no longer present
const botisOwn = st => (st.traits || []).filter(x => x.on !== false && BYKEY[x.key] && !x.botWas && !x.reqBy);
const botisNew = st =>
  E.filter(e => (e.b === "Magic" || e.b === "Physical") && !st.traits.some(x => x.key === e.key)).map(e => [
    e.key,
    e.n + " (" + e.g + ")"
  ]);
REG("Seal: Botis (Anew)", {
  order: 5,
  summoned(st, o) {
    o.botT = st.cur.turn | 0;
    return "the Traits can be swapped on the Seal this Turn";
  },
  itemUI: (st, o, i) =>
    sealOn(st, o) && o.botT === (st.cur.turn | 0)
      ? sealPickSel(
          i,
          "botA",
          "Swap out",
          botisOwn(st).map(x => [x.id, BYKEY[x.key].n]),
          o.botA
        ) +
        " " +
        sealPickSel(i, "botB", "for", botisNew(st), o.botB)
      : "",
  use: {
    avail: o => sealOn(ST, o) && o.botT === (ST.cur.turn | 0),
    cost: {},
    run(st, o) {
      const i = st.traits.findIndex(x => x.id === o.botA && !x.botWas),
        e = BYKEY[o.botB];
      if (i < 0 || !e || st.traits.some(x => x.key === e.key)) {
        note("Pick one of your Traits and the Trait to swap it for: tap the Seal to open its choices.");
        return false;
      }
      const w = st.traits[i];
      st.traits[i] = { id: uid(), key: e.key, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true, by: "Botis", botWas: w };
      if (w.free) st.traits[i].free = w.free;
      o.botA = o.botB = "";
      return "Anew: " + BYKEY[w.key].n + " swapped for " + e.n;
    }
  },
  always: {
    sync(st) {
      if (!(st.traits || []).some(x => x.botWas) || demonOf(st) === sealFull("Botis")) return;
      const L = [];
      st.traits = st.traits.map(x => {
        if (!x.botWas) return x;
        L.push(BYKEY[x.botWas.key].n);
        return x.botWas;
      });
      bcLog(st, "Botis: Anew", L.join(", ") + " back to normal");
    }
  }
});
// Samigina, Spirit Whisper: "given the Traits of One Character who they have Killed during the course of the Game". The Seal keeps those
// Characters (o.souls [{id, n, traits}]); the one picked (o.soul) gives their Traits for free while she is present (x.sami)
const samiOff = st => {
  const n = st.traits.length;
  st.traits = st.traits.filter(x => !x.sami);
  return n - st.traits.length;
};
function samiTake(st, o) {
  const s = (o.souls || []).find(x => x.id === o.soul);
  if (!s) return "";
  const L = s.traits.filter(x => BYKEY[x.key] && !st.traits.some(y => y.key === x.key));
  L.forEach(x =>
    st.traits.push(Object.assign(JSON.parse(JSON.stringify(x)), { id: uid(), free: true, sami: s.id, by: "Samigina" }))
  );
  return "the Traits of " + s.n + ": " + (L.map(x => BYKEY[x.key].n).join(", ") || "none they don't have already");
}
REG("Seal: Samigina (Spirit Whisper)", {
  order: 5,
  summoned: (st, o) => samiTake(st, o),
  itemUI(st, o, i) {
    const L = TABS.filter(
      t => t !== st && !entityOf(t) && defeatedNow(t) && !(o.souls || []).some(s => s.id === TAB_ID(t))
    );
    return (
      ((o.souls || []).length
        ? sealPickSel(
            i,
            "soul",
            "Traits of",
            o.souls.map(s => [s.id, s.n + " (" + s.traits.length + ")"]),
            o.soul
          )
        : '<span class="tiny muted">No Killed Character recorded yet</span>') +
      L.map(
        t =>
          ` <button class="sm" data-a="samiKill" data-i="${i}" data-t="${esc(TAB_ID(t))}" title="Their Traits can be given by Samigina">${esc(tabName(t))} was Killed</button>`
      ).join("")
    );
  },
  actions: {
    samiKill(el) {
      const o = ST.items[+el.dataset.i],
        t = tabOf(el.dataset.t);
      if (!o || !t) return;
      o.souls = (o.souls || []).concat({
        id: TAB_ID(t),
        n: tabName(t),
        traits: JSON.parse(JSON.stringify(t.traits.filter(x => x.on !== false && !x.sami && !x.botWas && BYKEY[x.key])))
      });
      o.soul = o.soul || TAB_ID(t);
      log("Samigina: Spirit Whisper", tabName(t) + " was Killed: their Traits are kept with the Seal");
      commit();
    }
  },
  use: {
    avail: o => sealOn(ST, o) && !ST.traits.some(x => x.sami),
    cost: {},
    run(st, o) {
      const t = samiTake(st, o);
      if (t) return "Spirit Whisper: " + t;
      note("Pick a Character they have Killed: tap the Seal to open its choices.");
      return false;
    }
  },
  always: {
    sync(st) {
      if (!(st.traits || []).some(x => x.sami) || demonOf(st) === sealFull("Samigina")) return;
      bcLog(st, "Samigina: Spirit Whisper", samiOff(st) + " Trait(s) gone");
    }
  }
});
// Halphas, Men of War: Weapons, Shields, Ammo and Explosions in the Inventory of the Summoner or an Ally for 0 AP (o.halp: the
// Summoner); gone once Halphas is no longer present
const HALPHAS = {
  Weapon: "Weapon User",
  Shield: "Shield Bearer",
  Ammo: "Special Ammo",
  Explosion: "Explosive Crash"
};
const halEntry = k => E.find(e => e.b === "Item" && e.n === HALPHAS[k]);
REG("Seal: Halphas (Men of War)", {
  order: 5,
  itemUI(st, o, i) {
    if (!sealOn(st, o)) return "";
    const k = HALPHAS[o.halK] ? o.halK : "Weapon",
      e = halEntry(k),
      T = (L, f, v) =>
        L && L.length
          ? sel(
              `items.${i}.${f}`,
              L.map((x, j) => [String(j), x[0]]),
              String(v | 0),
              'style="width:auto"'
            )
          : "";
    return [
      sel(`items.${i}.halK`, Object.keys(HALPHAS), k, 'style="width:auto"'),
      T(e.t, "halA", o.halA),
      T(e.t2, "halB", o.halB),
      `<label class="inline">×${num(`items.${i}.halN`, Math.max(1, o.halN | 0), "s", 'min="1"')}</label>`,
      `<label class="inline">for ${sel(
        `items.${i}.to`,
        TABS.filter(t => t === st || (isAlly(t, st) && !entityOf(t))).map(t => [TAB_ID(t), tabName(t)]),
        o.to || TAB_ID(st),
        'style="width:auto"'
      )}</label>`
    ].join(" ");
  },
  use: {
    avail: o => sealOn(ST, o),
    cost: {},
    run(st, o) {
      const t = tabOf(o.to) || st,
        k = HALPHAS[o.halK] ? o.halK : "Weapon",
        e = halEntry(k),
        ix = (L, v) => Math.min(Math.max(0, v | 0), Math.max(0, (L || []).length - 1)),
        a = ix(e.t, o.halA),
        b = ix(e.t2, o.halB),
        n = Math.max(1, o.halN | 0);
      if (t !== st && !isAlly(t, st)) {
        note("Men of War: the Summoner and their Allies only.");
        return false;
      }
      if (t !== st && !sealHits(t, o)) {
        note(tabName(t) + " isn't Affected by the Seal.");
        return false;
      }
      const nm = [e.t && e.t[a] && e.t[a][0], e.t2 && e.t2[b] && e.t2[b][0]].filter(Boolean).join(", ") || k;
      giveItem(t, e.n, "", { tier: a, tier2: b, eq: false, qty: n, noCost: true, halp: TAB_ID(st), unique: undefined });
      return "Men of War: " + k + " (" + nm + ")" + (n > 1 ? " ×" + n : "") + " for " + tabName(t);
    }
  },
  always: {
    sync(st) {
      const gone = x => x.halp && !(tabOf(x.halp) && demonOf(tabOf(x.halp)) === sealFull("Halphas"));
      if (!(st.items || []).some(gone)) return;
      const L = st.items.filter(gone);
      st.items = st.items.filter(x => !L.includes(x));
      bcLog(st, "Halphas: Men of War", L.map(itemName).join(", ") + " gone");
    }
  }
});
// Haures, Vengeance: "All HP and CD Damage the Summoner's Allies have suffered during their Current Battle is inflicted on All
// Opponents. The Total Damage can be spread however the Summoner likes. This Damage can be inflicted on both HP and CD".
// cur.hurtT {hp, cd: as of the last commit, n: suffered so far this Battle}, kept while anyone has the Seal; cur.hauPool: what is left to inflict
const hauSnap = st => ({
  hp: Object.fromEntries(computeFor(st).parts.map(p => [p.n, computeFor(st).hpOf(p.n)])),
  cd: Object.fromEntries(
    (st.simpleCloth ? [] : st.clothes || []).flatMap(c =>
      Object.keys(c.parts || {}).map(p => [c.id + "|" + p, effCd(c, p)])
    )
  )
});
const hauPlaces = t =>
  computeFor(t)
    .parts.map(p => [p.n, p.n + " (" + computeFor(t).hpOf(p.n) + " HP)"])
    .concat(
      valePieces(t)
        .filter(([c, p]) => effCd(c, p) > 0)
        .map(x => [valeCd(x), x[0].name + ", " + x[1] + " (" + effCd(x[0], x[1]) + " CD)"])
    );
REG("Seal: Haures (Vengeance)", {
  order: 5,
  orders: { "always.sync": 90 },
  summoned(st) {
    const L = TABS.filter(t => t !== st && isAlly(t, st) && !entityOf(t) && ((t.cur.hurtT || {}).n | 0) > 0);
    st.cur.hauPool = valeSum(L.map(t => t.cur.hurtT.n | 0));
    return st.cur.hauPool + " Damage suffered by Allies to spread among the Opponents, on the Seal";
  },
  itemUI(st, o, i) {
    const n = st.cur.hauPool | 0;
    if (!sealOn(st, o) || !n) return "";
    const L = TABS.filter(t => foeOf(t, st)),
      t = L.find(x => TAB_ID(x) === o.to);
    return [
      `<b>${n} Damage left</b>`,
      sealPickSel(
        i,
        "to",
        "On",
        L.map(x => [TAB_ID(x), tabName(x)]),
        o.to
      ),
      t ? sealPickSel(i, "hauP", "their", hauPlaces(t), o.hauP) : "",
      `<label class="inline">Damage ${num(`items.${i}.hauN`, Math.min(n, o.hauN | 0 || n), "s", `min="1" max="${n}"`)}</label>`
    ].join(" ");
  },
  use: {
    avail: o => sealOn(ST, o) && (ST.cur.hauPool | 0) > 0,
    cost: {},
    run(st, o) {
      const t = tabOf(o.to),
        left = st.cur.hauPool | 0,
        n = Math.max(1, Math.min(left, o.hauN | 0 || left));
      if (!t || !foeOf(t, st)) {
        note("Pick an Opponent: tap the Seal to open its choices.");
        return false;
      }
      const T = sealAim(st, o);
      if (!T.length) return false;
      st.cur.hauPool = left - n;
      return (
        "Vengeance: " +
        sealToTxt(T, t) +
        T.map(y => {
          const x = valePieces(y).find(z => valeCd(z) === o.hauP);
          return asTab(y, () => {
            if (!x) return hitTab(y, o.hauP || "Main Body", n);
            hitCloth(x[0], x[1], n);
            return tabName(y) + "'s " + ST.ui.lastHit;
          });
        }).join(" · ") +
        " · " +
        st.cur.hauPool +
        " left"
      );
    }
  },
  always: {
    sync(st) {
      if (
        !st.cur.inBattle ||
        !TABS.some(t => (t.items || []).some(x => BYKEY[x.key] && BYKEY[x.key].n === sealFull("Haures")))
      ) {
        if (st.cur.hurtT) delete st.cur.hurtT;
        return;
      }
      const w = st.cur.hurtT,
        s = hauSnap(st),
        lost = (a, b) => valeSum(Object.keys(a).map(k => Math.max(0, a[k] - (b[k] ?? a[k]))));
      st.cur.hurtT = Object.assign(s, { n: w ? (w.n | 0) + lost(w.hp, s.hp) + lost(w.cd, s.cd) : 0 });
    },
    battleStart(st) {
      delete st.cur.hurtT;
    },
    battleEnd(st) {
      delete st.cur.hurtT;
      delete st.cur.hauPool;
    }
  }
});
// Malphas, Impregnable: the Summoner's Mana Barrier (Roll Still Required), Chastity Barrier, Armor Pieces, Shields and Wall can't be
// Bypassed or Damaged. A roll that skips them is met by them as any other (targeted); each then takes nothing (armorHit, hitCloth,
// shieldTake, the Wall, the Chastity Barrier's d100)
const malphasOn = st => !!st && demonOf(st) === sealFull("Malphas");
const MALPHAS = /^(Mana Barrier|Chastity Barrier|Shield|Shield Bearer|Wall|Block|Brace Yourself)$/;
REG("Seal: Malphas (Impregnable)", {
  order: 5,
  orders: { targeted: 95 },
  targeted(st, o, P) {
    if (!sealOn(st, o)) return;
    const was = !!(P.noBar || P.noShield || P.noArmor || (P.bypass || []).some(n => MALPHAS.test(n)));
    delete P.noBar;
    delete P.noShield;
    delete P.noArmor;
    if (P.bypass) P.bypass = P.bypass.filter(n => !MALPHAS.test(n));
    if (was) P.label += " (Malphas: no Bypass)";
  }
});
// Vine, Mobile Castle: with one of these Characteristics, the Summoner's Body can't be Bypassed or Damaged, True Damage included
const VINE = ["Metallic Frame", "Cybernetics", "Shiny Scales", "Draconic Spirit"];
const vineOn = st => !!st && demonOf(st) === sealFull("Vine") && VINE.some(n => hasName(st, n));
REG("Seal: Vine (Mobile Castle)", {
  order: 5,
  orders: { damaged: 99, sync: 80 },
  damaged(st, o, r) {
    if (sealOn(st, o) && vineOn(st) && r.d > 0) {
      r.d = 0;
      r.txt += "Vine: Impossible to Damage · ";
    }
    return r;
  },
  trueImmune: (st, o) => (sealOn(st, o) && vineOn(st) ? " · no True Damage (Vine)" : ""),
  // what a new Turn did to the Body (cur.vineHp {t, hp}: the last Turn's) is undone
  sync(st, o) {
    if (!sealOn(st, o) || !vineOn(st)) {
      delete st.cur.vineHp;
      return;
    }
    const c = computeFor(st),
      w = st.cur.vineHp;
    if (w && w.t !== st.cur.turn)
      c.parts.forEach(p => {
        if (w.hp[p.n] > c.hpOf(p.n)) st.hp[p.n] = Math.min(w.hp[p.n], c.maxOf(p.n));
      });
    st.cur.vineHp = { t: st.cur.turn, hp: Object.fromEntries(c.parts.map(p => [p.n, st.hp[p.n] ?? c.hpOf(p.n)])) };
  }
});
// Crocell, Flow: Evasion Rolls against Spells Doubled; the Summoner's Manakinesis Traits work as with Prodigious Spellslinger (its Trait
// boosts are exactly that category)
const crocellOn = st => !!st && demonOf(st) === sealFull("Crocell");
const slinger = st => hasName(st, "Prodigious Spellslinger") || crocellOn(st);
REG("Seal: Crocell (Flow)", { order: 5 });
// ---- the Seals that move, hunt and turn characters (v0.7.301.0)
// whose Authority n reaches st: the Summoner it belongs to, or anyone not immune to it
const sealFrom = (n, st) => {
  const f = sealFull(n);
  return TABS.find(
    t =>
      demonOf(t) === f &&
      (t === st || !(hasItem(st, f) || immuneTo(st, f) || (typeof cySealBlock === "function" && cySealBlock(st, f))))
  );
};
const sealNow = (n, st) => demonOf(st) === sealFull(n);
// Furcas, Fate In Hand: 2 AP, Near: an Opponent's palm is read. For the Next 2 Turns the reader Perfectly Evades anything of theirs
// while Evasion isn't Disabled, and the reader's Rolls against them Always Succeed (effect flag fate: whose palm)
const LOWER_ARM = /Lower Arm/;
const freeArm = t => {
  const arms = computeFor(t)
    .parts.map(p => p.n)
    .filter(n => /Arm/.test(n));
  if (!arms.length) return tabName(t) + " has no Arms";
  if (itemsNamed(t, "Gloves").length) return tabName(t) + " wears Gloves";
  const armored = p =>
    !t.simpleCloth &&
    (t.clothes || []).some(
      c =>
        c.eq !== false &&
        c.layer === "Armor" &&
        Object.keys(c.parts || {}).some(k => LOWER_ARM.test(k) && k[0] === p[0] && effCd(c, k) > 0)
    );
  const held = p => (t.items || []).some(o => o.eq && !o.dropped && (o.slot === p || o.slot2 === p));
  return arms.some(p => !held(p) && !armored(p))
    ? ""
    : tabName(t) + " has no Arm free of a Held Item or Lower Arm Armor";
};
const fateOn = (st, id) => fxList(st).some(e => e.flags && e.flags.fate && e.flags.fate === id);
const canEvade = st => {
  const D = computeFor(st).dice;
  return !!D.EVA && !D.disabled.has("EVA");
};
const fateRead = (st, t) => {
  fxList(st)
    .filter(e => e.flags && e.flags.fate === TAB_ID(t))
    .forEach(e => removeEffect(st, e.id));
  addEffect(st, {
    name: "Furcas: Fate In Hand (" + tabName(t) + ")",
    src: "Furcas",
    turns: 2,
    flags: { fate: TAB_ID(t), battleOnly: 1 },
    note:
      "Perfectly Evades anything from " +
      tabName(t) +
      " while Evasion isn't Disabled; every Roll against them Always Succeeds"
  });
};
REG("Seal: Furcas (Fate In Hand)", {
  order: 5,
  orders: { "always.send": 90 },
  itemUI: (st, o, i) => (sealOn(st, o) ? sealTabSel(st, o, i, "Read the palm of") : ""),
  use: {
    avail: o => sealOn(ST, o),
    cost: { AP: 2 },
    run(st, o) {
      const t = tabOf(o.to),
        T = sealAim(st, o);
      if (!T.length) return false;
      const why = !foeOf(t, st) ? "an Opponent only" : rangeBetween(st, t) !== "Near" ? "only Near them" : freeArm(t);
      if (why) {
        note("Fate In Hand: " + why + ".");
        return false;
      }
      if (T[0] === t) fateRead(st, t);
      else T.forEach(y => fateRead(t, y));
      return (
        "Fate In Hand: " +
        sealToTxt(T, t) +
        (T[0] === t ? tabName(t) : T.map(tabName).join(" and ")) +
        "'s palm read for 2 Turns"
      );
    }
  },
  always: {
    autoReact(st, p) {
      if (fateOn(st, p.fromId) && canEvade(st)) return { negate: 1, name: "Fate In Hand", txt: "Perfectly Evaded" };
    },
    send(st, P, t) {
      if (!t || !fateOn(st, TAB_ID(t))) return;
      P.def = [];
      P.undodge = 1;
      P.noBar = 1;
      P.bypass = [...new Set((P.bypass || []).concat(["Mana Barrier", "Talisman User", "Portal Creation"]))];
      P.noShield = 1;
      P.label += " (Fate In Hand: Always Succeeds)";
    }
  }
});
// Gaap, Chasm: any Position for 0 AP, Bound or Penetrated or not, as often as they please (positions.js moveTo); and every Offensive
// Roll an Evasion Roll can challenge is Evaded, but for the Top 20%: failing against one stops that for the rest of the Turn
// (cur.gaapOut)
const gaapOn = st => sealNow("Gaap", st);
function gaapMove(st, tg, to) {
  const g = groupOf(st),
    from = relOf(g, tg);
  if (from === to || (from === "Near" && to === "Near")) return;
  moveApply(st, g, tg, to);
  const n = leaveHolds(st); // reg/item-followups.js
  bcLog(
    st,
    "Chasm",
    "Moved " +
      to +
      " relative to " +
      (tg === g ? "their old group" : groupLabel(tg)) +
      " · 0 AP" +
      (n ? " · out of " + n + " hold" + (n > 1 ? "s" : "") : "")
  );
  commit();
}
const gaapCan = (st, p) => {
  if (p.undodge || (p.noDef || []).includes("EVA")) return false;
  if (p.def) return p.def.some(g => String(g).split("|").includes("EVA"));
  return ["ATT", "SPELL", "LEW", "GRA"].includes(p.type) || (p.type === "VIO" && !((st.pen[holeFor(p.zone)] | 0) > 0));
};
REG("Seal: Gaap (Chasm)", {
  order: 5,
  always: {
    autoReact(st, p) {
      if (gaapOn(st) && !p.top && st.cur.gaapOut !== st.cur.turn && gaapCan(st, p))
        return { negate: 1, name: "Chasm", txt: "Evaded through a Chasm" };
    },
    accepted(st, p) {
      if (!gaapOn(st) || !p.top || st.cur.gaapOut === st.cur.turn || !gaapCan(st, p)) return;
      st.cur.gaapOut = st.cur.turn;
      bcLog(st, "Chasm", "Failed against a Top Twenty Percent Roll: no more Evading with Chasm this Turn");
    },
    battleEnd(st) {
      delete st.cur.gaapOut;
      delete st.cur.rain;
      delete st.cur.mutOk;
    }
  }
});
// Aim, Unwarranted Destruction: the Rain of Hellfire on every Character once per Turn, at the start of their own: 100 True Damage to
// every Body Part, 500 MM, 100 to every Item; Evaded or Defended with 80 or more (Evasion, then Shield or Mana Barrier)
const RAIN = "Rain of Hellfire";
const rainHit = st => {
  trueAll(st, 100);
  st.cur.mm = Math.max(0, (st.cur.mm | 0) - 500);
  let n = 0;
  (st.items || []).forEach(x => {
    const mx = !x.dropped && BYKEY[x.key] && itemProps(BYKEY[x.key], x).od;
    if (!mx || (malphasOn(st) && BYKEY[x.key].n === "Shield Bearer")) return;
    x.od = Math.max(0, (x.od ?? mx) - 100);
    n++;
  });
  return (
    "100 True Damage to every Body Part, −500 MM" + (n ? ", 100 to each of " + n + " Item" + (n > 1 ? "s" : "") : "")
  );
};
function rainAsk(st, done) {
  const c = computeFor(st),
    has = k => (c.dice[k] | 0) > 0 && !c.dice.disabled.has(k) && !done.includes(k);
  const L = [];
  if (!done.length && has("EVA")) L.push(["EVA", "Evasion Roll"]);
  if (has("SHD") && itemsNamed(st, "Shield Bearer").some(itemActive)) L.push(["SHD", "Shield Roll"]);
  if (has("BAR") && !(st.cur.wall || fxFlag(st, "noSpells"))) L.push(["BAR", "Mana Barrier"]);
  (st.prompts = st.prompts || []).push({
    id: uid(),
    title: RAIN,
    text:
      "Aim: 100 True Damage to every Body Part and Item and 500 to MM. " +
      (L.length ? "A Roll of 80 or more avoids it." : "Nothing left to meet it with."),
    btns: L.map(([k, n], i) => ({
      label: n,
      fn: "aimRain",
      arg: done.concat(k).join("|"),
      cls: i ? "" : "primary"
    })).concat([{ label: "Take it", fn: "aimRain", arg: done.concat("no").join("|") }])
  });
}
REG("Seal: Aim (Unwarranted Destruction)", {
  order: 5,
  prompts: {
    aimRain(a) {
      const done = String(a).split("|"),
        k = done[done.length - 1];
      if (k !== "no") {
        if (k === "BAR") {
          const c = computeFor(ST),
            raw = rnd(c.dice.BAR || 100),
            tot = fl(raw * ((c.rolls.BAR || {}).factor || 1)) + ((c.rolls.BAR || {}).add | 0),
            m = auto("barrierMana") ? manaAdj(raw, false) : 0;
          if (m) payMana(m);
          log(RAIN, "Mana Barrier " + tot + " vs 80 (−" + m + " Mana): " + (tot >= 80 ? "Defended" : "failed"));
          if (tot >= 80) return;
        } else if (rollCheck(ST, k, 80, RAIN)) return;
        return rainAsk(ST, done);
      }
      log(RAIN, rainHit(ST));
    }
  },
  always: {
    turnStart(st, notes) {
      const O = sealFrom("Aim", st);
      if (!O || st === entOf(O) || st.cur.rain === st.cur.turn) return;
      st.cur.rain = st.cur.turn;
      rainAsk(st, []);
      notes.push(RAIN + " (Aim): a Roll of 80 or more avoids it");
    }
  }
});
// Zepar, Reproductive Cycle: Heightened or Lowered Fertility for All Characters, picked as he is Summoned (the Demon's
// entity.fert), switched for 1 AP of the Summoner's or of Zepar's. fertX: ×2, ×½ or 1 on what reaches st
const FERT = [
  ["hi", "Heightened Fertility"],
  ["lo", "Lowered Fertility"]
];
const fertX = st => {
  const O = st && sealFrom("Zepar", st),
    d = O && entOf(O);
  return d ? (d.cur.entity.fert === "lo" ? 0.5 : 2) : 1;
};
REG("Seal: Zepar (Reproductive Cycle)", {
  order: 5,
  summoned(st, o, e) {
    e.cur.entity.fert = o.fert || "hi";
    return FERT.find(x => x[0] === e.cur.entity.fert)[1] + " for All Characters";
  },
  itemUI: (st, o, i) => {
    if (!sealOn(st, o))
      return `<label class="inline">On Summoning ${sel(`items.${i}.fert`, FERT, o.fert || "hi", 'style="width:auto"')}</label>`;
    const d = entOf(st);
    return (
      `<span class="chip">${FERT.find(x => x[0] === (d.cur.entity.fert || "hi"))[1]}</span> ` +
      sealPickSel(i, "fertBy", "Changed by", [["z", tabName(d)]], o.fertBy).replace(">—<", ">the Summoner<")
    );
  },
  use: {
    avail: o => sealOn(ST, o),
    cost: o => (o.fertBy === "z" ? {} : { AP: 1 }),
    run(st, o) {
      const d = entOf(st);
      if (o.fertBy === "z") {
        if ((d.cur.ap | 0) < 1) {
          note(tabName(d) + " needs 1 AP.");
          return false;
        }
        d.cur.ap--;
      }
      const n = (d.cur.entity.fert = d.cur.entity.fert === "lo" ? "hi" : "lo");
      return (
        "Reproductive Cycle: " +
        FERT.find(x => x[0] === n)[1] +
        (o.fertBy === "z" ? " (−1 AP: " + tabName(d) + ")" : "")
      );
    }
  }
});
// Glasya-Labolas, Mutiny: Opponents with an Ally still standing can only Attack each other. A Resistance Roll of 50 or more at the
// Beginning of their Turn ignores it for that Turn (cur.mutOk)
const mutineer = st => {
  const f = sealFull("Glasya-Labolas");
  const O = TABS.find(
    t =>
      demonOf(t) === f &&
      ((foeOf(t, st) && sealFrom("Glasya-Labolas", st) === t) || (sealBack(t, st) && !immuneTo(st, f)))
  );
  return O && st.cur.inBattle && TABS.some(t => t !== st && isAlly(t, st) && !defeatedNow(t)) ? O : null;
};
REG("Seal: Glasya-Labolas (Mutiny)", {
  order: 5,
  always: {
    turnStart(st, notes) {
      if (!mutineer(st)) return;
      const off = computeFor(st).dice.disabled.has("RES"),
        n = off ? 0 : rollTotal(st, "RES").total;
      if (n >= 50) st.cur.mutOk = st.cur.turn;
      notes.push(
        "Mutiny: " +
          (off ? "Resistance is Disabled" : "Resistance " + n) +
          (n >= 50 ? " ≥ 50: ignored this Turn" : " < 50: only Attacks, only at their own Allies")
      );
    },
    block(st) {
      const R = st.roll;
      if (R._rx || st.cur.mutOk === st.cur.turn || !mutineer(st)) return;
      const act = OFFR.includes(R.type) || /^SPELL|^SR:/.test(R.type);
      if (!act) return;
      const k = R.type.startsWith("SR:")
        ? R.srRoll || (SR[R.type.slice(3)] || {}).roll
        : R.type.startsWith("SPELL")
          ? "ATT"
          : R.type;
      if (k !== "ATT") return ["Mutiny", "Every Action must be an Attack (Glasya-Labolas)"];
      const T = rollTargets().filter(t => t === st || !isAlly(t, st));
      if (T.length)
        return [
          "Mutiny",
          "Attacks can Target only their own Allies (Glasya-Labolas), not " + T.map(tabName).join(", ")
        ];
    }
  }
});
// Bifrons, Graverobber: One Undead Opponent under the Summoner's control (effect flag grave: whose). No Physical Offensive Rolls,
// Evasion or Position changes unless the Summoner wills it (grave.will); Resistance 80 at the start of each Turn frees them for it
const GRAVE = "Bifrons: Graverobber";
const graveSet = (e, on) => {
  e.dis = on ? RED_DIS.slice() : [];
  e.flags.noMove = on ? 1 : 0;
};
const graveOf = st => TABS.map(t => [t, fxList(t).find(e => e.flags && e.flags.grave === TAB_ID(st))]).find(x => x[1]);
const undeadFoes = st => TABS.filter(t => foeOf(t, st) && hasName(t, "Undead"));
REG("Seal: Bifrons (Graverobber)", {
  order: 5,
  summoned(st, o) {
    const L = undeadFoes(st),
      t = L.find(x => TAB_ID(x) === o.to) || L[0],
      T = t ? sealTo(st, t, o).filter(y => hasName(y, "Undead")) : [];
    if (!T.length) return "no Undead Opponent to control";
    T.forEach(y => {
      const e = addEffect(y, {
        name: GRAVE,
        src: tabName(st),
        unique: 1,
        flags: { grave: TAB_ID(st), battleOnly: 1 },
        note:
          tabName(st) +
          " decides their Actions; no Physical Offensive Rolls, Evasion, Spells with their Limbs or Position changes unless willed. Resistance 80 at the Beginning of each Turn: in control for that Turn"
      });
      if (e) graveSet(e, true);
    });
    return sealToTxt(T, t) + T.map(tabName).join(" and ") + " is under their control";
  },
  itemUI: (st, o, i) => {
    if (!sealOn(st, o))
      return undeadFoes(st).length
        ? sealPickSel(
            i,
            "to",
            "Undead Opponent",
            undeadFoes(st).map(t => [TAB_ID(t), tabName(t)]),
            o.to
          )
        : "";
    const g = graveOf(st);
    return g
      ? `<span class="chip">${esc(tabName(g[0]))}: ${g[1].flags.free ? "in control this Turn" : g[1].flags.will ? "acts as willed" : "held still"}</span>`
      : "";
  },
  use: {
    avail: o => sealOn(ST, o) && !!graveOf(ST),
    cost: {},
    run(st) {
      const [t, e] = graveOf(st);
      e.flags.will = e.flags.will ? 0 : 1;
      if (!e.flags.free) graveSet(e, !e.flags.will);
      return (
        "Graverobber: " + tabName(t) + (e.flags.will ? " can Act, as the Summoner wills" : " can't Act unless willed")
      );
    }
  },
  always: {
    turnStart(st, notes) {
      fxList(st)
        .filter(e => e.flags && e.flags.grave)
        .forEach(e => {
          const off = computeFor(st).dice.disabled.has("RES"),
            n = off ? 0 : rollTotal(st, "RES").total;
          e.flags.free = n >= 80 ? 1 : 0;
          graveSet(e, !(e.flags.free || e.flags.will));
          notes.push(
            GRAVE +
              ": Resistance " +
              n +
              (n >= 80 ? " ≥ 80: in control of their Body this Turn" : " < 80: under " + e.src + "'s control")
          );
        });
    },
    sync(st) {
      const L = (st.temps || []).filter(
        e => e.flags && e.flags.grave && !(tabOf(e.flags.grave) && sealNow("Bifrons", tabOf(e.flags.grave)))
      );
      if (L.length) st.temps = st.temps.filter(e => !L.includes(e));
    }
  }
});
// Stolas, Starlight (only at Night: ticked on the Seal): the Gemstone Accessories of the Summoner and their Allies are kept full, and an
// Unrefined Gemstone empty of Elementals holds an Otherworldly Energy: 1 AP to release, as often as they please; carried, it halves
// Pure Elementals' Damage and the Damage Potential of Corrupted ones (its record: reg/item-combat.js)
const STAR = "Seal: Stolas (Starlight)";
const starOn = st =>
  TABS.some(
    t =>
      demonOf(t) === STAR &&
      (t === st || (isAlly(t, st) && !hasItem(st, STAR) && !immuneTo(st, STAR))) &&
      (t.items || []).some(o => BYKEY[o.key] && BYKEY[o.key].n === STAR && o.night)
  );
const starGem = (st, o) => !o.charged && !o.abs && starOn(st);
const STAR_ELEMS = ["Incendium", "Glacialis", "Fulgur", "Terra", "Ventus", "Nympha"].map(n => n + ": Pure");
// 60 Damage at a Roll Strength of 80, as an Action Imbued with Arc-en-Ciel; neither Physical nor Magical (neither: no Damage Negation)
const starRay = (st, t) =>
  pushIncoming(t, st, {
    type: "ATT",
    label: "Starlight (Unrefined Gemstone)",
    total: 80,
    dmg: 60,
    dmgPot: 60,
    dmgPotBase: 60,
    part: "Main Body",
    imbue: STAR_ELEMS.slice(),
    ignoreDN: 1,
    armorFull: 1
  });
REG(STAR, {
  order: 5,
  itemUI: (st, o, i) => chk(`items.${i}.night`, o.night, "It is Night"),
  always: {
    sync(st) {
      if (!starOn(st)) return;
      (st.items || []).forEach(o => {
        if (!(o.mods || []).some(m => m && m.n === "Gemstone Accessory" && !m.disabled)) return;
        const n = gemCap(st, o);
        if (n > 0 && (o.gemMM | 0) !== n) o.gemMM = n;
      });
    }
  }
});
// Vual, Gift of Love: Items given to or by Allies they had Consensual Sex with (o.gift: who gave it, set as it is given or on the Seal;
// Sallos' count, or ticked on the Seal: o.loved): their Extra Physical Damage Doubled, Spells on their Gemstone's Mana at half, Rolls
// made with them Doubled, until the End of Battle (o.vual)
const VUAL = "Seal: Vual (Gift of Love)";
const vualLoved = (O, t) =>
  t !== O &&
  isAlly(O, t) &&
  (((t.cur.loveN || {})[TAB_ID(O)] | 0) > 0 ||
    (O.items || []).some(o => BYKEY[o.key] && BYKEY[o.key].n === VUAL && (o.loved || []).includes(TAB_ID(t))));
const vualPair = (O, st, o) => {
  const g = o.gift && tabOf(o.gift);
  return !!g && ((st === O && vualLoved(O, g)) || (g === O && vualLoved(O, st)));
};
// every Item that could be marked as a gift between them: [[tab|item, label]]
const vualList = O =>
  [O]
    .concat(TABS.filter(t => vualLoved(O, t)))
    .flatMap((t, i, L) =>
      L.length < 2
        ? []
        : (t.items || [])
            .filter(o => !o.gift && !/^Seal: /.test(BYKEY[o.key].n))
            .map(o => [TAB_ID(t) + "|" + o.id, tabName(t) + ": " + itemName(o)])
    );
const vualWeapons = st => {
  const L = (st.items || []).filter(o => o.vual && o.eq && !o.dropped);
  return st.roll.weapon ? L.filter(o => o.id === st.roll.weapon) : L.filter(o => itemIs(o, "weapon"));
};
REG(VUAL, {
  order: 5,
  orders: { "always.manaCost": 90 },
  itemUI(st, o, i) {
    const L = TABS.filter(t => t !== st && isAlly(t, st) && !entityOf(t));
    if (!L.length) return "";
    return (
      '<span class="small">Consensual Sex with ' +
      L.map(
        t =>
          `<label class="inline"><input type="checkbox" data-a="vualLove" data-i="${i}" data-t="${TAB_ID(t)}" ${vualLoved(st, t) ? "checked" : ""}>${esc(tabName(t))}</label>`
      ).join(" ") +
      "</span> " +
      (vualList(st).length ? sealPickSel(i, "giftIt", "A gift between them", vualList(st), o.giftIt) : "")
    );
  },
  actions: {
    vualLove(el) {
      const o = ST.items[+el.dataset.i],
        id = el.dataset.t,
        t = tabOf(id);
      if (!o || !t) return;
      const on = vualLoved(ST, t);
      o.loved = (o.loved || []).filter(x => x !== id).concat(on ? [] : [id]);
      if (on && t.cur.loveN) delete t.cur.loveN[TAB_ID(ST)];
      commit();
    }
  },
  use: {
    avail: o => vualList(ST).length > 0,
    cost: {},
    run(st, o) {
      const [a, b] = String(o.giftIt || "").split("|"),
        t = tabOf(a),
        x = t && t.items.find(y => y.id === b);
      if (!x) {
        note("Pick the Item that was given: tap the Seal to open its choices.");
        return false;
      }
      const L = TABS.filter(y => vualLoved(st, y));
      x.gift = TAB_ID(t === st ? L[0] : st);
      o.giftIt = "";
      return "Gift of Love: " + itemName(x) + " (" + tabName(t) + ") was a gift from " + tabName(tabOf(x.gift));
    }
  },
  always: {
    sync(st) {
      if (!st.cur.inBattle) return;
      const O = TABS.filter(t => demonOf(t) === VUAL);
      if (O.length) (st.items || []).forEach(o => !o.vual && O.some(t => vualPair(t, st, o)) && (o.vual = 1));
    },
    mods(st) {
      const L = (st.items || []).some(o => o.vual) ? vualWeapons(st) : [];
      const out = L.filter(o => itemIs(o, "weapon") && itemEPD(o) > 0).map(o => [
        "EPD",
        itemEPD(o),
        "Vual: " + itemName(o)
      ]);
      if (st.roll.weapon && L.length && OFFR.includes(st.roll.type))
        out.push([st.roll.type + "*", 2, "Vual: " + itemName(L[0])]);
      if ((st.items || []).some(o => o.vual && itemActive(o) && BYKEY[o.key].n === "Shield Bearer"))
        out.push(["SHD*", 2, "Vual"]);
      return out.length ? out : undefined;
    },
    manaCost(st, v, c, spell) {
      const s = drawSrc(st);
      if (
        spell &&
        v > 0 &&
        s &&
        s.kind === "item" &&
        s.o.vual &&
        (s.o.mods || []).some(m => m && m.n === "Gemstone Accessory") &&
        srcMM(s) >= fl(v / 2)
      )
        return fl(v / 2);
    },
    battleEnd(st) {
      (st.items || []).forEach(o => delete o.vual);
    }
  }
});
// Zagan, Miracle Liquid: every Successful Nympha Action makes its Target Drunk (STATUS): +10 Offensive Rolls, Double Damage, −20
// Evasion and Resistance, and a d6 at the start of their Turn for that Turn's focus (cur.drunk)
const DRUNK = [
  "State of Mind remains Normal",
  "Target Allies with Lewd or Violate Rolls",
  "Target Allies with Attack Rolls",
  "Damage themselves with One Physical Attack",
  "Damage themselves with One Combat Spell, the strongest available",
  "Masturbate"
];
const isDrunk = st => (st.status || []).some(s => s.name === "Drunk");
const drunkMates = st => TABS.filter(t => t !== st && isAlly(t, st) && !defeatedNow(t));
const drunkSpell = st =>
  PK_TIERS.slice()
    .reverse()
    .find(T => !infTierOver(st, T[0]) && manaHave(st) >= pkCost(T[0], "Single", "Normal", 0));
const drunkWaste = (st, why) => {
  st.cur.ap = 0;
  st.cur.drunk = 0;
  return "Drunk: " + why + ": the Turn is Wasted";
};
REG("Seal: Zagan (Miracle Liquid)", {
  order: 5,
  orders: { "always.send": 60 },
  prompts: {
    drunkDo(n) {
      if (n === "no") return log("Drunk", drunkWaste(ST, "incapable"));
      const c = computeFor(ST);
      if (+n === 6) return ACT.masturbate();
      if ((ST.cur.ap | 0) < 1) return log("Drunk", drunkWaste(ST, "no AP"));
      ST.cur.ap--;
      let d;
      if (+n === 4) d = fl((c.stats.BPD + c.stats.EPD) * c.pdFactor);
      else {
        const T = drunkSpell(ST);
        if (!T) return log("Drunk", drunkWaste(ST, "no Mana for a Combat Spell"));
        payMana(pkCost(T[0], "Single", "Normal", 0));
        d = (c.spell.find(s => s.tier === T[0]) || { dmg: T[1] + (c.stats.SD | 0) }).dmg;
      }
      log("Drunk", DRUNK[n - 1] + ": " + hitTab(ST, "Main Body", 2 * d) + " · −1 AP");
    }
  },
  always: {
    struck(T, A, p) {
      if (!(p.imbue || []).some(n => /^Nympha: /.test(n)) || isDrunk(T) || !sealFrom("Zagan", T)) return;
      if (immuneTo(T, "Drunk") || (p.imbue || []).every(n => /^Nympha: /.test(n) && immuneTo(T, n))) return;
      if (T === ST) addStatus("Drunk");
      else T.status.push({ name: "Drunk", turns: null });
      return "Drunk (Zagan)";
    },
    send(st, P) {
      if (!isDrunk(st) || !P.dmg) return;
      P.dmg *= 2;
      if (P.dmgPot) P.dmgPot *= 2;
      P.label += " (Drunk: Damage ×2)";
    },
    turnStart(st, notes) {
      delete st.cur.drunk;
      if (!isDrunk(st)) return;
      const n = rnd(6);
      st.cur.drunk = n;
      notes.push("Drunk: d6 = " + n + ": " + DRUNK[n - 1]);
      if ((n === 2 || n === 3) && !drunkMates(st).length) notes.push(drunkWaste(st, "no Allies to Target"));
      if (n > 3)
        (st.prompts = st.prompts || []).push({
          id: uid(),
          title: "Drunk",
          text: "d6 = " + n + ": " + DRUNK[n - 1] + ".",
          btns: [
            {
              label: n === 6 ? "Masturbate" : n === 5 ? "Cast it" : "Attack",
              fn: "drunkDo",
              arg: String(n),
              cls: "primary"
            },
            { label: "Incapable: Waste the Turn", fn: "drunkDo", arg: "no" }
          ]
        });
    },
    block(st) {
      const n = st.cur.drunk | 0,
        R = st.roll;
      if (n < 2 || R._rx || !isDrunk(st) || !(OFFR.includes(R.type) || /^SPELL|^SR:/.test(R.type))) return;
      if (n > 3) return ["Drunk", DRUNK[n - 1] + " (d6 = " + n + ")"];
      if (!(n === 2 ? ["LEW", "VIO"] : ["ATT"]).includes(R.type)) return ["Drunk", DRUNK[n - 1] + " (d6 = " + n + ")"];
      if (rollTargets().some(t => t === st || !isAlly(t, st))) return ["Drunk", DRUNK[n - 1] + " (d6 = " + n + ")"];
    },
    battleEnd(st) {
      delete st.cur.drunk;
      if (isDrunk(st)) st.status = st.status.filter(s => s.name !== "Drunk");
    }
  }
});
// ---- Decarabia, Blurred Horizon (v0.7.304.0): 1 AP: Any Two of HP, MM, MR, SP and PP Switch their Effects and Mechanics on a Character.
// Every part of the sheet reads a stat for what it does (Damage: HP, a Spell's cost: Mana …), so the two stats change places: what does
// the work of the one then holds the current and Max value of the other. cur.blur {by, who: {the mechanics: the stat that has them},
// d: {MM, MR, SP, PP: what is added to that Max}, hpMax: the Max of the stat with HP's mechanics (one pool: every Body Part's Damage comes
// off it, engine.js), limb: the Body Parts' own HP meanwhile, mrCur: the current value of the stat used as MR, z: it had 0 already when
// it got HP's mechanics, so it wasn't "Reduced to Zero"}. The same two again switch back; it ends with the Battle or with Decarabia gone
const BLUR = ["HP", "MM", "MR", "SP", "PP"];
const blurTag = (st, k) => {
  const w = st.cur.blur && st.cur.blur.who[k];
  return w && w !== k ? " (" + w + ")" : "";
};
const blurGet = (st, k) => {
  const c = computeFor(st),
    b = st.cur.blur;
  if (k === "HP") return { cur: c.hpOf("Main Body"), max: c.maxOf("Main Body") };
  if (k === "MR") return { cur: b.mrCur ?? c.stats.MR, max: c.stats.MR };
  return { cur: st.cur[k.toLowerCase()] | 0, max: k === "PP" ? c.ppMax : c.stats[k] | 0 };
};
function blurSet(st, k, v, was) {
  const b = st.cur.blur,
    home = b.who[k] === k;
  if (k === "HP") {
    if (home) {
      delete b.hpMax;
      delete b.z;
      st.hp = Object.assign({}, b.limb, { "Main Body": v.cur });
      delete b.limb;
      delete st.cur._dupHp;
      return;
    }
    b.limb = b.limb || Object.assign({}, st.hp);
    b.hpMax = Math.max(1, v.max);
    st.hp = { "Main Body": Math.max(0, v.cur) };
    st.cur._dupHp = st.hp["Main Body"];
    if (v.cur > 0) delete b.z;
    else b.z = 1;
    return;
  }
  b.d[k] = home ? 0 : (b.d[k] | 0) + v.max - was.max;
  if (k !== "MR") st.cur[k.toLowerCase()] = v.cur;
  else if (home) delete b.mrCur;
  else b.mrCur = v.cur;
}
function blurSwap(st, x, y) {
  const b = st.cur.blur,
    X = blurGet(st, x),
    Y = blurGet(st, y);
  [b.who[x], b.who[y]] = [b.who[y], b.who[x]];
  blurSet(st, x, Y, X);
  blurSet(st, y, X, Y);
  if (BLUR.every(k => b.who[k] === k)) delete st.cur.blur;
}
// every stat back to its own Mechanics, with what is left of it
function blurEnd(st) {
  for (let i = 0; i < 5 && st.cur.blur; i++) {
    const w = st.cur.blur.who,
      k = BLUR.find(x => w[x] !== x);
    if (!k) delete st.cur.blur;
    else
      blurSwap(
        st,
        k,
        BLUR.find(x => w[x] === k)
      );
  }
}
REG("Seal: Decarabia (Blurred Horizon)", {
  order: 5,
  orders: { "always.caps": 95, "always.sync": 1, "always.battleEnd": 10, "always.defeatAt": 1 },
  itemUI(st, o, i) {
    if (!sealOn(st, o)) return "";
    const L = TABS.filter(t => !entityOf(t));
    return (
      sealPickSel(
        i,
        "to",
        "On",
        L.map(t => [TAB_ID(t), tabName(t)]),
        o.to
      ) +
      " Switch " +
      sel(`items.${i}.bA`, BLUR, o.bA || "HP", 'style="width:auto"') +
      " and " +
      sel(`items.${i}.bB`, BLUR, o.bB || "MM", 'style="width:auto"')
    );
  },
  use: {
    avail: o => sealOn(ST, o),
    cost: { AP: 1 },
    run(st, o) {
      const x = o.bA || "HP",
        y = o.bB || "MM",
        T = sealAim(st, o).filter(t => !entityOf(t));
      if (!T.length) return false;
      if (x === y) {
        note("Blurred Horizon: Two different Main Stats.");
        return false;
      }
      const t0 = tabOf(o.to);
      T.forEach(t => {
        const b = (t.cur.blur = t.cur.blur || { who: Object.fromEntries(BLUR.map(k => [k, k])), d: {} }),
          at = k => BLUR.find(m => b.who[m] === k); // the stats are named by what they are: find what each does now
        b.by = TAB_ID(st);
        blurSwap(t, at(x), at(y));
      });
      const b = T[0].cur.blur;
      return (
        "Blurred Horizon: " +
        sealToTxt(T, t0) +
        x +
        " and " +
        y +
        " of " +
        T.map(tabName).join(", ") +
        " Switched" +
        (b
          ? " (" +
            BLUR.filter(k => b.who[k] !== k)
              .map(k => b.who[k] + " works as " + k)
              .join(", ") +
            ")"
          : " back")
      );
    }
  },
  always: {
    caps(st, C) {
      const b = st.cur && st.cur.blur;
      if (!b) return;
      ["MM", "MR", "SP"].forEach(k => {
        if (b.d[k]) C.stats[k] = (C.stats[k] | 0) + b.d[k];
      });
      if (b.d.PP) C.ppMax = Math.max(1, C.ppMax + b.d.PP);
    },
    sync(st) {
      const b = st.cur.blur;
      if (!b) return;
      if (b.hpMax) {
        dupPoolSync(st, 1);
        if (st.hp["Main Body"] > 0) delete b.z;
      }
      const A = tabOf(b.by);
      if (!A || !sealNow("Decarabia", A)) {
        blurEnd(st);
        bcLog(st, "Blurred Horizon", "Decarabia is gone: every Main Stat has its own Mechanics again");
      }
    },
    hurt(st, p, part, d) {
      if (d > 0 && st.cur.blur) delete st.cur.blur.z;
    },
    defeatAt: (st, sC) => (st.cur.blur && st.cur.blur.z && sC.hpOf("Main Body") <= 0 ? "no" : undefined),
    battleEnd: blurEnd
  }
});
