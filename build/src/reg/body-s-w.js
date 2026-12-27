REG("Sadist", {
  rules: { sadist: 1 }
});
REG("Scrubber Tentacle", {
  order: 5,
  orders: { send: 5.05 },
  send(st, o, P) {
    if ((P.type === "LEW" || P.type === "VIO") && tentWith(st, "Scrubber Tentacle", st.roll.part)) {
      P.sensBonus = (P.sensBonus | 0) + 10;
      if (P.type === "LEW" && boosted(st, "Scrubber Tentacle")) P.ppX = 2;
    }
  },
  // incapable of making Violate Rolls (and of Ejaculation: willingChance, encounter.js)
  block(st) {
    if (st.roll.type === "VIO" && tentWith(st, "Scrubber Tentacle", st.roll.part))
      return ["Scrubber Tentacle", "A Scrubber Tentacle can't make Violate Rolls"];
  }
});
REG("Seductive Whisper", {
  order: 5,
  // voice actions make everyone in the target's group roll a Non-Erotic Sensitivity Roll
  voiced(st, o, targets) {
    if (voiceBlockNS()) return;
    const out = new Set();
    targets.forEach(t => {
      const g = groupOf(t);
      (g ? g.members.map(tabOf) : [t]).filter(x => x && x !== st).forEach(x => out.add(x));
    });
    // Codependency: Seductive Whisper gives them Two Sensitivity Rolls
    out.forEach(x => {
      const n = hasName(x, "Codependency") ? 2 : 1;
      for (let k = 0; k < n; k++)
        x.prompts.push({
          id: uid(),
          title: "Seductive Whisper" + (n > 1 ? " (Codependency " + (k + 1) + " of 2)" : ""),
          text: tabName(st) + "'s voice: make a Non-Erotic Sensitivity Roll.",
          btns: [
            { label: "Roll Non-Erotic Sensitivity", fn: "sensNE", cls: "primary" },
            { label: "Done by hand", fn: "none" }
          ]
        });
    });
    if (out.size) return " · Seductive Whisper: " + [...out].map(tabName).join(", ") + " roll Non-Erotic Sensitivity";
  },
  onAbility: {
    "Come Get Some": (st, o, i, r) => r + whisperAt(whisperTargets(i)),
    "Hypnagogic Tone": (st, o, i, r) => r + whisperAt(whisperTargets(i))
  },
  prompts: {
    sensNE() {
      const R = ST.roll,
        keep = { zone: R.zone, src: R.src, cloth: R.cloth };
      R.zone = "NE";
      R.src = "Other / forced";
      R.cloth = "0";
      doSensRoll(0, "Seductive Whisper");
      Object.assign(R, keep);
    }
  }
});
REG("Sensational Dancer", {
  order: 30,
  orders: { "always.turnStart": 30.05 },
  // riding / grinding an opponent with Evasion disabled
  send(st, o, P, t, info) {
    const type = rollInfoType(info);
    if ((type === "VIO" || type === "LEW") && computeFor(t).dice.disabled.has("EVA")) P.dancer = 1;
  },
  always: {
    landed(A, T, p) {
      let x = "";
      if (A && T && p.dancer) {
        addEffect(T, {
          name: "Sensational Dancer",
          src: tabName(A),
          unique: 1,
          mods: { "ATT/": 2, "LEW/": 2, "STR/": 2, "ESC/": 2, "VIO/": 2 },
          flags: { dancer: TAB_ID(A), battleOnly: 1 },
          note: tabName(A) + " is on top: Attack, Lewd, Struggle, Escape and Violate halved"
        });
        x = " · " + tabName(T) + " is ridden (rolls halved)";
      }
      if (A && T && ["ATT", "LEW", "STR", "ESC", "VIO"].includes(p.type)) {
        const d = fxNamed(A, "Sensational Dancer");
        if (d && d.flags.dancer === TAB_ID(T) && !musicOn(T)) x += dancerBroken(T, A);
      }
      return x;
    },
    defended(st, p, k, A) {
      if (A && ["STR", "ESC"].includes(k)) {
        const d = fxNamed(st, "Sensational Dancer");
        if (d && d.flags.dancer === TAB_ID(A)) return dancerBroken(A, st);
      }
    },
    // "While she is on top": it ends at the start of a turn once neither is Penetrating the other (riding stopped; a Lewd
    // grind lasts until the next turn unless renewed)
    turnStart(st, notes) {
      const e = fxNamed(st, "Sensational Dancer");
      if (!e || !e.flags || !e.flags.dancer) return;
      const her = tabOf(e.flags.dancer),
        id = TAB_ID(st),
        rides =
          her &&
          (Object.values(her.penBy || {}).some(b => b && b.by === id) ||
            Object.values(st.penBy || {}).some(b => b && b.by === e.flags.dancer));
      if (!rides) {
        removeEffect(st, e.id);
        notes.push("Sensational Dancer: " + (her ? tabName(her) : "she") + " is no longer on top");
      }
    },
    battleEnd(st) {
      st.temps = fxList(st).filter(e => e.name !== "Rhythm broken");
      TABS.forEach(t => {
        t.temps = fxList(t).filter(e => !(e.flags && e.flags.dancer === TAB_ID(st)));
      });
    }
  }
});
// Serpentine Creature: the coil, a Grapple with the Snake Body: the first lands on the Legs / Snake Body, a second (later) on the Main
// Body Binds every remaining limb, then four Escapes in one turn against that roll are needed. No Snake Body Escapes while Penetrated
REG("Serpentine Creature", {
  order: 20,
  boostRules: { motoTierDown: 1 },
  rules: { hugAllLimbs: 1 }, // Squeezing Hug binds All Limbs with the Snake Body (encounter.js)
  // "Snake Body can only be Bound by Traits, Characteristics, or Certain Restraint Pacification Equipment": Rope, Steel Chains,
  // Titanium Carbon Fiber Net. A Grapple made with a Characteristic's part (a Tail, Tentacle, Snake Body …) or a special counts
  bindBlock(st, o, p) {
    if (p.part !== "Snake Body") return;
    if (p.pe) {
      const n = (BYKEY[p.pe.key] || {}).n;
      return ["Rope", "Steel Chains", "Titanium Carbon Fiber Net"].includes(n)
        ? ""
        : "The Snake Body can only be Bound by Traits, Characteristics, Rope, Steel Chains or a Titanium Carbon Fiber Net";
    }
    if (p.sr || p.ts || p.textSpell || /Tail|Tentacle|Snake|Hair|Tongue|Wing/.test(p.using || "")) return;
    return "The Snake Body can only be Bound by Traits, Characteristics, Rope, Steel Chains or a Titanium Carbon Fiber Net";
  },
  special: {
    roll: "GRA",
    part: "Main Body",
    label: "Coil (Snake Body)",
    info: () => ({ chain: cyMod(ST, "Snake", "Living Chain") ? 1 : 0 }),
    ok: () => (C.parts.some(p => p.n === "Snake Body") && !ST.bound["Snake Body"] ? "" : "The Snake Body must be free"),
    land: p => {
      const by = p.fromId,
        c = ST.cur.coil,
        str = p.total | 0,
        bind = re =>
          computeFor(ST)
            .parts.map(x => x.n)
            .filter(n => re.test(n) && !ST.bound[n])
            .map(n => {
              ST.bound[n] = true;
              (ST.boundStr = ST.boundStr || {})[n] = str;
              (ST.boundBy = ST.boundBy || {})[n] = { by, name: p.from };
              return n;
            });
      // Living Chain (Cybernetics): all Limbs within 1 Turn
      if (p.chain || (c && c.by === by && c.turn !== ST.cur.turn)) {
        const L = bind(/Arm|Leg|Snake|Tail|Wing|Tentacle|Head/);
        ST.cur.simEsc = { by, need: 4, one: 1, label: "Coil" };
        delete ST.cur.coil;
        return (
          "Coiled completely: " +
          (L.join(", ") || "nothing more") +
          " Bound (one Escape Action with four rolls, each against " +
          str +
          ")"
        );
      }
      const L = bind(/Leg|Snake/);
      ST.cur.coil = { by, turn: ST.cur.turn };
      return "Coil begins: " + (L.join(", ") || "nothing") + " Bound (next turn: the rest)";
    }
  },
  block(st, o) {
    if ((st.roll.type || "") === "ESC" && st.roll.part === "Snake Body" && Object.values(st.pen || {}).some(v => v > 0))
      return ["Serpentine Creature", "No Escape for the Snake Body during Penetration"];
  }
});
REG("Sharp Fangs", {
  order: 30,
  // a Grapple with the Mouth: Evasion disabled for both while they hold on (sync clears it when the hold ends)
  send(st, o, P, t) {
    if (P.type === "GRA" && t && /Head|Mouth/.test(usingPart(st))) st.cur.mouthHold = TAB_ID(t);
  },
  sync(st) {
    const t = st.cur.mouthHold && tabOf(st.cur.mouthHold),
      held = t && Object.entries(t.boundBy || {}).some(([l, b]) => b && t.bound[l] && b.by === TAB_ID(st));
    const set = (x, on) => {
      const e = fxNamed(x, "Mouth Grapple");
      if (on && !e)
        addEffect(x, {
          name: "Mouth Grapple",
          src: "Sharp Fangs",
          unique: 1,
          dis: ["EVA"],
          note: "Evasion disabled while " + tabName(st) + " holds on with their Mouth"
        });
      if (!on && e) removeEffect(x, e.id);
    };
    if (t && held) {
      set(st, true);
      set(t, true);
    } else if (st.cur.mouthHold != null) {
      if (t) set(t, false);
      set(st, false);
      delete st.cur.mouthHold;
    }
  },
  physStatus(st, o, L, key) {
    if ((key === "ATT" || key === "GRA") && /Head|Mouth/.test(usingPart(st)))
      return L.concat([{ n: "Bleed", src: "Sharp Fangs" }]);
  },
  boostRules: { fangHold: 1 },
  rules: { fangs: 1 },
  apOnly: {
    label: "Mouth",
    re: /^Head$/,
    extra: (o, st, h) => mhMore(st, "Sharp Fangs", h),
    lost: (st, P, h) => (P.length && h("Head") <= 0 ? "Head at 0 HP" : "")
  }
});
REG("Slick Walls", {
  order: 30,
  chain(st, o, L, p) {
    if ((p.type === "VIO" || p.type === "LEW") && p.zone === "P") return noStrChain(L);
  }
});
REG("Slurp", {
  order: 30,
  chain(st, o, L, p) {
    if ((p.type === "VIO" || p.type === "LEW") && p.zone === "O") return noStrChain(L);
  }
});
const peekSeen = t => {
  if (fxNamed(t, "Seen it before")) return "";
  addEffect(t, {
    name: "Seen it before",
    src: "Sneak Peek Distraction",
    mods: { LEW: 10 },
    flags: { battleOnly: 1 },
    note: "+10 Lewd; ignores further Sneak Peek distractions this battle"
  });
  return tabName(t) + " +10 Lewd, ignores further distractions";
};
REG("Sneak Peek Distraction", {
  // either way the opponent gets +10 Lewd and ignores later distractions for the battle; not with the Breasts Exposed
  order: 20,
  // used this turn: No Attack Rolls During Turn
  block(st) {
    if (st.roll.type === "ATT" && st.cur.peekTurn === st.cur.turn)
      return ["Attack", "No Attack Rolls this turn (Sneak Peek Distraction)"];
  },
  missed(A, o, p, k, T) {
    if (p.sr === "Sneak Peek Distraction") return " · " + peekSeen(T);
  },
  special: {
    roll: "LEW",
    cost: { AP: 1 },
    aoe: "nearOpp",
    def: ["RES"],
    zone: "NE",
    replace: 1,
    // No Attack Rolls During Turn: not after one this turn either (user 2026-11-24)
    ok: () =>
      isExposed(ST, "Chest")
        ? "Breasts are Exposed"
        : ST.cur.atkTurn === ST.cur.turn
          ? "an Attack Roll was already made this turn"
          : "",
    after: () => {
      ST.cur.peekTurn = ST.cur.turn;
    },
    land: p => {
      if (fxNamed(ST, "Seen it before")) return "ignores the distraction (seen it before)";
      const A = tabOf(p.fromId);
      if (A) A.cur.unavoidNext = 1;
      return "Distracted: " + p.from + "'s next Offensive Roll is Unavoidable · " + peekSeen(ST);
    }
  }
});
REG("Spindly Tentacle", {
  ability: {
    ok: () => "",
    ui: () =>
      pickTab(
        TABS.filter(
          t =>
            !isAlly(t, ST) &&
            rangeBetween(ST, t) === "Far" &&
            ((boosted(ST, "Spindly Tentacle") && t.id.type !== "Enemy") ||
              Object.values(t.boundBy || {}).some(b => b && b.by === TAB_ID(ST)))
        ),
        "Far opponent"
      ),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      const free = boosted(ST, "Spindly Tentacle") && t.id.type !== "Enemy";
      if (!free && auto("abilityCost")) {
        if (ST.cur.ap < 1) {
          note("Needs 1 AP.");
          return false;
        }
        ST.cur.ap--;
      }
      placeIn(t, (groupOf(ST) || {}).id);
      return tabName(t) + " pulled Near" + (free ? " (0 actions)" : " (1 AP)");
    }
  }
});
// The Look / Unnerving Stare: a Near character who can see them (Headless and Blind Savant are immune); no damaging actions this turn
// both must be able to see each other (no Blindfold or other noSight, neither hidden); Headless and Blind Savant are immune
const gazeOk = t =>
  !hasName(t, "Headless") &&
  !hasName(t, "Blind Savant") &&
  !sightless(t) &&
  !sightless(ST) &&
  !hiddenFrom(t, ST) &&
  !hiddenFrom(ST, t);
const gazeNoDmg = (n, txt) => {
  if (!fxNamed(ST, n)) addEffect(ST, { name: n, src: n, turns: 1, note: txt });
};
REG("The Look", {
  ability: {
    once: "turn",
    ui: () => {
      // Offer only zones present on at least one eligible target. GK
      const targets = nearOf(ST).filter(gazeOk),
        zones = ["NE", "O", "B", "N", "A", "P", "CT", "CK"].filter(
          z => !targets.length || targets.some(t => zoneAvailable(t, z))
        );
      return (
        pickTab(targets, "Near character who can see them") +
        " " +
        sel(
          "",
          zones.map(z => [z, ZONENAME[z]]),
          "NE",
          'class="abil-in" data-in="z" style="width:auto"'
        )
      );
    },
    use: i => {
      const t = tabOf(i.t),
        z = i.z || "NE";
      if (!t) return false;
      if (!gazeOk(t)) {
        note(tabName(t) + " is immune (Headless or Blind Savant).");
        return false;
      }
      // Do not prompt for an unavailable Breast or Nipple zone. GK
      if (!zoneAvailable(t, z)) {
        note(tabName(t) + " has no Breasts.");
        return false;
      }
      if (z !== "NE" && zoneCovered(t, z)) {
        note(ZONENAME[z] + " isn't Exposed.");
        return false;
      }
      t.prompts.push({
        id: uid(),
        title: "The Look",
        text: "Make a " + ZONENAME[z] + " Sensitivity Roll with a 10-sided dice (" + tabName(ST) + "'s gaze).",
        btns: [{ label: "OK", fn: "none" }]
      });
      gazeNoDmg("The Look", "No actions that inflict Direct or True Damage this turn");
      return tabName(t) + ": " + ZONENAME[z] + " Sensitivity Roll (d10) prompted";
    }
  }
});
REG("Unnerving Stare", {
  // −2 to all Offensive and Reactionary Rolls for 1 turn, doubled for every consecutive turn on the same character
  ability: {
    once: "turn",
    ui: () => pickTab(nearOf(ST).filter(gazeOk), "Near character who can see them"),
    use: i => {
      const t = tabOf(i.t);
      if (!t) return false;
      const s = ST.cur.stare,
        pen = s && s.t === i.t && s.turn === ST.cur.turn - 1 ? s.pen * 2 : 2;
      ST.cur.stare = { t: i.t, turn: ST.cur.turn, pen };
      addEffect(t, {
        name: "Unnerved",
        src: tabName(ST),
        unique: 1,
        turns: 1,
        mods: { OFF: -pen, REACT: -pen },
        note: "Unnerving Stare: −" + pen + " to All Offensive and Reactionary Rolls"
      });
      gazeNoDmg("Unnerving Stare", "No actions that inflict Damage this turn");
      return tabName(t) + " unnerved: −" + pen + " Offensive and Reactionary Rolls for 1 turn";
    }
  }
});
REG("Spiral Pupils", {
  order: 30,
  // anything that makes the opponent defend with Evasion, a Shield or a Barrier ends it
  send(st, o, P) {
    const e = fxNamed(st, "Spiral Pupils");
    if (!e) return;
    const sr = P.sr && SR[P.sr];
    const def = sr ? sr.def || [] : P.type === "CUR" ? ["RES"] : ["EVA"];
    if (def.some(k => ["EVA", "SHD", "BAR"].includes(k))) {
      removeEffect(st, e.id);
      P.label += " (Spiral Pupils ends)";
    }
  },
  ability: {
    toggle: () => !!fxNamed(ST, "Spiral Pupils"),
    use: () => {
      const o = fxNamed(ST, "Spiral Pupils");
      if (o) {
        removeEffect(ST, o.id);
        return "Spiral Pupils off";
      }
      addEffect(ST, {
        name: "Spiral Pupils",
        src: "Spiral Pupils",
        flags: { spiral: 1 },
        note: "No actions that inflict Direct or True Damage this turn. Works while both characters can see each other (not Blindfolded or hidden; Headless and Blind Savant are immune). Improves Hypnotic Suggestion (+1 AP to resist), Honeyed Words (stay Near 3 turns), Hypnagogic Tone (−10, applied), Help Me (two Spells), Hibernate (+1 stage below 50, applied), Command (Resistance halved), Task, Triggered. Ends if the target defends with Evasion, Shield or Barrier."
      });
      return "Spiral Pupils on";
    }
  }
});
REG("Squeeze", {
  order: 30,
  // the Cock held back by her Pussy doesn't get an Ejaculation check
  always: {
    sensPost(st) {
      const pr = st.prompts.find(p => /^Ejaculation check/.test(p.title));
      if (!pr) return;
      const sq = fxNamed(st, "Squeezed");
      if (sq) {
        st.prompts = st.prompts.filter(p => p !== pr);
        log("Squeezed", sq.src + " holds the Ejaculation back");
      }
    }
  },
  ability: {
    cost: { AP: 1 },
    ok: () =>
      (ST.pen.Pussy | 0) > 0 && (ST.penBy || {}).Pussy && tabOf(ST.penBy.Pussy.by) ? "" : "Nothing is inside her Pussy",
    use: () => {
      const t = tabOf(ST.penBy.Pussy.by);
      addEffect(t, {
        name: "Squeezed",
        src: tabName(ST),
        unique: 1,
        turns: 1,
        note: "Ejaculation is held back by " + tabName(ST) + "'s Pussy"
      });
      return tabName(t) + "'s Ejaculation is delayed";
    }
  }
});
REG("Stalker Tentacle", {
  boostRules: { stalkerUnavoid: 1 },
  special: { roll: "GRA", once: "battle", defDice: { EVA: 10 }, label: "Stalker Tentacle (Grapple)" }
});
REG("Stallion", {
  order: 30,
  send(st, o, P, t, info) {
    mainCockOppSen(st, P, t, info);
  }
});
REG("Starry", {
  order: 30,
  sync(st) {
    if (st.cur.inBattle && defeatedNow(st)) swapChar(st, "Starry", "Jaded", "Defeated");
  }
});
// Sterile: "It is impossible for the Character to Impregnate anyone" (impregWhy)
REG("Sterile", {
  rules: { sterile: 1 }
});
REG("Sticks & Stones", {
  order: 20,
  // resisted: the target picks +5 Attack, Lewd or Curse for the rest of the battle
  missed(A, o, p, k, T) {
    if (p.sr !== "Sticks & Stones") return;
    T.prompts.push({
      id: uid(),
      title: "Sticks & Stones",
      text: "You shrugged off " + tabName(A) + "'s insults. Take +5 to which roll for the rest of the battle?",
      btns: ["ATT", "LEW", "CUR"].map(r => ({ label: "+5 " + RNAME[r], fn: "sticksBonus", arg: r }))
    });
    return " · Sticks & Stones: emboldened (+5, their choice)";
  },
  prompts: {
    sticksBonus(r) {
      addEffect(ST, {
        name: "Emboldened (" + RNAME[r] + ")",
        src: "Sticks & Stones",
        mods: { [r]: 5 },
        flags: { battleOnly: 1 },
        note: "+5 " + RNAME[r] + " for the rest of the battle"
      });
      log("Sticks & Stones", "+5 " + RNAME[r] + " for the battle");
    }
  },
  special: {
    rolls: ["ATT", "LEW", "CUR"],
    noAP: 1,
    once: "target",
    ok: voiceBlockNS,
    def: ["RES"],
    noDmg: 1,
    replace: 1,
    info: () => (amdusiasOn(ST) ? { amd: 1 } : {}), // Amdusias: "True Damage is Doubled"
    land: p => {
      const b = C.hpOf("Main Body"),
        d = (hasName(ST, "Codependency") ? 10 : 5) * (p.amp ? 2 : 1) * (p.amd ? 2 : 1);
      ST.hp["Main Body"] = Math.max(0, b - d);
      return d + " True Damage to the Main Body (ignores Damage Negation)";
    }
  }
});
// Supercharged: a Physical Attack or a position change while the Nipples (Clit) are covered
function superchargedRoll(st, z) {
  const n = z === "N" ? "Supercharged: Nipples" : "Supercharged: Clit";
  if (!hasName(st, n) || !zoneCovered(st, z)) return "";
  const t = sensAs(st, z, 0, n);
  if (st === ST) log(n, "Covered while moving: " + t);
  return t;
}
REG("Stout Strength", {
  rules: { keepBaseBPD: 1 }
});
REG("Stubborn Teats", {
  order: 20,
  // forced Lactation: Struggle 50+ (+10 per earlier success) resists it; failing doubles it
  lactResist(st) {
    const need = 50 + 10 * (st.cur.teats | 0);
    if (rollCheck(st, "STR", need, "Stubborn Teats")) {
      st.cur.teats = (st.cur.teats | 0) + 1;
      return true;
    }
    st.cur.lactX = 2;
    return false;
  }
});
// ---- Super Giant and Super Mini against Characters of another size ("Interaction With Characters Or Items Smaller / Bigger Than Them")
const LEG_AIM = /Leg|Foot|Feet|Snake/;
const isGiant = st => !!st && hasName(st, "Super Giant");
const isMini = st => !!st && hasName(st, "Super Mini");
const giantOver = (A, T) => A !== T && isGiant(A) && !isGiant(T); // T is smaller than the Super Giant A
const miniUnder = (A, T) => A !== T && isMini(A) && !isMini(T); // T is bigger than the Super Mini A
// "They can, however, be grown … with a Embiggen of at least Moderate Tier. This will Disable Super Mini" (and Miniaturize, Super Giant)
function sizeOff(st, e) {
  if (!e || (e.n !== "Super Giant" && e.n !== "Super Mini")) return false;
  const s = e.n === "Super Giant" ? -1 : 1;
  return (st.temps || []).some(t => t.flags && (t.flags.heightShift | 0) * s >= 2);
}
// who can Target more than the Legs / Snake Body of someone that much bigger: their Evasion Disabled, or one of these
const LEG_FREE = [
  "Wondrous Wings",
  "Sharpshooter",
  "Flight",
  "Teleportation",
  "Border Crossing",
  "Jump!",
  "Vacuum Jump!",
  "Think Fast"
];
const legsOnly = (A, T) =>
  (giantOver(T, A) || miniUnder(A, T)) &&
  !computeFor(T).dice.disabled.has("EVA") &&
  !LEG_FREE.some(n => hasName(A, n)) &&
  !rangedWeapons(A).length;
const sizeRestraint = o => !!o && !!BYKEY[o.key] && BYKEY[o.key].s === "Restraints";
// the way an Attack is made (roll.szAtk): a Super Giant's on someone smaller (all / power / group), or on a Super Mini (all / items)
function sizeAtk(st) {
  const R = st.roll || {},
    k = R.szAtk || "";
  if (!k || R.type !== "ATT") return "";
  if (k === "group") return isGiant(st) ? k : "";
  if (R.whirl && regRule(st, "whirlwind")) return "";
  const T = R.vs && tabOf(R.vs);
  if (!T || T === st) return "";
  return sizeAtkOpts(st, T).some(o => o[0] === k) ? k : "";
}
function sizeAtkOpts(st, T) {
  const L = [];
  if (giantOver(st, T) || miniUnder(T, st)) L.push(["all", "All Body Parts (1 AP)"]);
  if (giantOver(st, T)) L.push(["power", "Power Attack on the Main Body (2 AP)"]);
  if (miniUnder(T, st)) L.push(["items", "All Equipped Items (1 AP)"]);
  if (isGiant(st)) L.push(["group", "The Main Body of a Group (1 AP)"]);
  return L;
}
// why st can't make the roll being set up at T, or ""
function sizeRollWhy(st, T, key) {
  const R = st.roll,
    sr = curSR();
  if (key === "GRA") {
    const o = R.peUse && (st.items || []).find(x => x.id === R.peUse);
    if (R.placeId) return "";
    if (giantOver(T, st) && !(o && sizeOf(o) === "Enlarged"))
      return tabName(T) + " is a Super Giant: immune to Grapples";
    return o ? sizePEBlock(st, T, o) : "";
  }
  if (!["ATT", "LEW", "VIO"].includes(key) || !legsOnly(st, T)) return "";
  if (R.type.startsWith("TSPELL:") || R.type.startsWith("SPELL:")) return ""; // Combat Spells aren't limited
  const it = R.vsAim === "item" && (T.items || []).find(x => x.id === R.vsItem);
  const ok =
    key === "ATT"
      ? it
        ? slotParts(it.slot).some(p => LEG_AIM.test(p))
        : LEG_AIM.test((sr && sr.part) || (R.vsAim === "cloth" && R.vsClothPart) || R.vsPart || "Main Body")
      : ["SNAKE", "NE"].includes((sr && sr.zone) || R.vsZone || "P"); // Non-Erotic: the Legs themselves
  return ok
    ? ""
    : "Only the Legs or Snake Body of " +
        tabName(T) +
        " can be Targeted (too big): needs their Evasion Disabled, a Ranged Weapon, Flight, Jump! or the like";
}
// a Violate or Struggle Roll and the part it is made with or for: the Orifices one way, the Cock the other
const SIZE_HOLE = /^(Pussy|Ass|Head|Mouth|Oral|Tongue)$/;
function sizeStruggle(st, p, t) {
  const A = p && p.type === "VIO" && tabOf(p.fromId);
  if (!A || !["P", "A", "O", "CK"].includes(p.zone)) return t;
  const ck = p.zone === "CK",
    x = giantOver(st, A) ? (ck ? 2 : 0.5) : miniUnder(st, A) ? (ck ? 0.5 : 2) : 1;
  if (x === 1) return t;
  const v = fl(t * x);
  log(isGiant(st) ? "Super Giant" : "Super Mini", "Struggle " + (x > 1 ? "Doubled" : "Halved") + ": " + t + " → " + v);
  return v;
}
// "because of the size difference, Penetration of their Orifices is limited to Stage 2" (not by an Enlarged Item)
function penSizeMax(st, by) {
  const A = by && tabOf(by);
  return A && giantOver(st, A) ? 2 : 9;
}
const sizeKeepItem = (st, o) =>
  isInteg(o) || o.unique || o.rpOf || o.rpIn || o.rpTab || o.prosOf || /Enchanted/.test((BYKEY[o.key] || {}).n || "");
// "Only Enlarged Items can be Equipped" / "Only Shrunken Items can be Equipped or Carried in their Inventory"
function sizeItemDeny(st, o) {
  if (!BYKEY[o.key] || sizeKeepItem(st, o)) return "";
  if (isGiant(st) && sizeOf(o) !== "Enlarged") return "A Super Giant character can only Equip Enlarged Items";
  if (isMini(st) && sizeOf(o) !== "Shrunken") return "A Super Mini character can only Equip or Carry Shrunken Items";
  return "";
}
// Super Giant: can't grow further; moving costs 2 AP less (read like Jetpack's "+2 AP"); no Distant penalty against them. Its
// always slots carry what holds for both sizes against anyone of another size
REG("Super Giant", {
  order: 5,
  immune: ["Embiggen"],
  rules: { seenFar: 1 },
  moveCost(st, o, c) {
    return Math.max(0, c - 2);
  },
  apCost(st, o, w) {
    return sizeAtk(st) === "power" ? w + 1 : w;
  },
  sync(st) {
    (st.items || []).forEach(o => {
      if (!o.eq || o.dropped || o.stored || !sizeItemDeny(st, o)) return;
      o.eq = false;
      itemEvent(st, o, "unequip");
      sizeLog(st, itemName(o) + " is too small for a Super Giant: Unequipped");
    });
    for (const h in st.pen || {}) {
      const b = (st.penBy || {})[h];
      if (b && (st.pen[h] | 0) > 2 && penSizeMax(st, b.by) === 2) st.pen[h] = 2;
    }
  },
  always: {
    block(st) {
      const R = st.roll,
        sr = curSR(),
        key = sr ? (sr.spell ? "" : srKey(sr)) : R.type,
        T = rollTargets();
      if (T.length !== 1 || T[0] === st || rollMode() !== "single") return;
      const why = sizeRollWhy(st, T[0], key);
      if (why) return [isGiant(T[0]) || isGiant(st) ? "Super Giant" : "Super Mini", why];
    },
    rollUI(st, rtype, ts, R) {
      if (R.type !== "ATT") return;
      const T = R.vs && tabOf(R.vs),
        L = T && T !== st ? sizeAtkOpts(st, T) : isGiant(st) ? [["group", "The Main Body of a Group (1 AP)"]] : [];
      if (!L.length) return;
      return `<div><label>Size</label>${sel("roll.szAtk", [["", "One Body Part"]].concat(L), R.szAtk || "")}</div>`;
    },
    raw(st, r, dice, type) {
      if (type !== "VIO") return;
      const T = rollTargets().filter(t => t !== st);
      if (T.length !== 1) return;
      const part = st.roll.part || "Cock",
        ck = /^Cock/.test(part);
      if (!ck && !SIZE_HOLE.test(part)) return;
      const x = giantOver(st, T[0]) ? (ck ? 0.5 : 2) : miniUnder(st, T[0]) ? (ck ? 2 : 0.5) : 1;
      if (x !== 1)
        return [fl(r * x), (isGiant(st) ? "Super Giant" : "Super Mini") + ": " + part + " " + (x > 1 ? "×2" : "÷2")];
    },
    send(st, P, t, info) {
      if (!t || t === st || !P) return;
      const big = giantOver(st, t),
        tiny = miniUnder(t, st),
        all = () => computeFor(t).parts.map(x => x.n);
      if (P.multi && ["ATT", "LEW", "VIO"].includes(P.type) && !P.textSpell && legsOnly(st, t)) {
        const L = all().filter(n => LEG_AIM.test(n));
        if (P.type !== "ATT" || !L.length) P.blockedBy = "only their Legs or Snake Body can be Targeted";
        else P.part = L[0];
      }
      if (P.type === "GRA" && giantOver(t, st) && !P.place && !P.pe && P.multi)
        P.blockedBy = "Super Giant: immune to Grapples";
      if (P.type === "ATT" && !P.sr && !P.textSpell) {
        const k = sizeAtk(st);
        if (k === "group" && !big) P.blockedBy = "not smaller than a Super Giant";
        if (k === "all") {
          P.item = P.cloth = null;
          P.multiParts = all();
          P.label += " (all Body Parts)";
        }
        if (k === "power") {
          P.item = P.cloth = null;
          P.part = "Main Body";
          P.dmg = (P.dmg | 0) * all().length;
          P.label += " (Power Attack ×" + all().length + ")";
        }
        if (k === "items") {
          const L = (t.items || [])
            .filter(o => itemActive(o) && itemProps(BYKEY[o.key], o).od != null)
            .map(o => ({ id: o.id, name: itemName(o), dropped: false }));
          if (!L.length) P.blockedBy = "no Equipped Items";
          else {
            P.cloth = null;
            P.item = Object.assign({}, L[0], { name: L.map(x => x.name).join(", ") });
            P.itemsMore = L.slice(1);
          }
        }
      }
      // "All Grapple Rolls … can Bind All Body Parts at Once" (the Main Body can't be Bound)
      if (P.type === "GRA" && !P.pe && !P.place && (big || tiny)) {
        P.bindMore = all().filter(n => n !== P.part && n !== "Main Body");
        P.szGrip = 1;
        P.label += " (Binds every Body Part)";
      }
      // Combat Spells (Energy Blasts too against a Super Mini): every Body Part and Equipped Item; Dense ×6
      const eb = !!(info && info.sr && info.sr.name === "Energy Blast"),
        cs = !!(info && info.spell) && P.type === "SPELL";
      if ((cs && (big || tiny)) || (eb && tiny)) {
        const dn = eb ? ebMode() === "Dense" : /Dense/.test(st.roll.spMode || "");
        P.item = null;
        P.multiParts = all();
        P.dense = 1;
        if (dn) P.dmg = (P.dmg | 0) * 6;
        P.label += " (size: every Body Part and Equipped Item" + (dn ? ", Dense ×6" : "") + ")";
      }
    },
    // "Requires Four Simultaneous Successful Escape Rolls"
    landed(A, T, p) {
      if (p && p.type === "GRA" && p.szGrip && T.bound && T.bound[p.part])
        T.cur.simEsc = {
          by: TAB_ID(A),
          need: 4,
          one: 1,
          label: isGiant(A) ? "Super Giant's grasp" : "Held whole (Super Mini)"
        };
    },
    // whoever they hold goes where they go
    companions(st) {
      const out = [];
      new Set(holdsOf(st).bind.map(b => b.t)).forEach(t => {
        if (!(giantOver(st, t) || miniUnder(t, st)) || isAlly(t, st) || groupOf(t) === groupOf(st)) return;
        BC_VOLUNTARY++;
        try {
          placeInRaw(t, (groupOf(st) || {}).id);
        } finally {
          BC_VOLUNTARY--;
        }
        out.push(tabName(t) + " is taken along (Bound)");
      });
      return out;
    }
  }
});
const sizeLog = (st, body) =>
  (st.log = st.log || []).unshift({ title: "Size", body, turn: st.cur.turn, t: Date.now() });
REG("Super Mini", {
  order: 5,
  immune: ["Miniaturize"],
  block(st) {
    if (st.roll.type === "GRA") return ["Super Mini", "Grapple Rolls are disabled"];
  },
  // whatever isn't Shrunken can't be Equipped or Carried: it is dropped
  sync(st) {
    (st.items || []).slice().forEach(o => {
      if (o.dropped || o.stored || !sizeItemDeny(st, o)) return;
      sizeLog(st, itemName(o) + " is too big for a Super Mini: dropped" + itemDrop(st, o, "too big to carry"));
    });
  },
  moveCost(st, o, c) {
    return c * 2;
  },
  // tiny and hard to see: −10 Offensive for whoever targets them from Far, −50 from Distant
  targetPen(st, o, v) {
    const rg = rangeBetween(ST, st);
    return rg === "Far" ? v - 10 : rg === "Distant" ? v - 50 : v;
  }
});
REG("Super Soaker", {
  order: 5,
  orders: { orgasm: 5.01 },
  orgasm(st, o, total) {
    if (total < 56) return;
    const r = rnd(100);
    st.cur.mm = Math.max(0, st.cur.mm - r);
    st.cur.pp = Math.max(0, st.cur.pp - r);
    addEffect(st, {
      name: "Super Soaker",
      src: "Super Soaker",
      mods: { RES: r },
      turns: 1,
      note: "+" + r + " Resistance after squirting"
    });
    return "Super Soaker: d100 = " + r + " (−" + r + " Mana, −" + r + " PP, +" + r + " Resistance for 1 turn)";
  }
});
REG("Supercharged: Clit", {
  order: 30,
  afterRoll(st, o) {
    if (physAttack() && hasName(st, "Battle Dancer") && /Leg/.test(st.roll.part || "")) superchargedRoll(st, "CT");
  },
  moved(st, o, voluntary) {
    if (voluntary) superchargedRoll(st, "CT");
  }
});
REG("Supercharged: Nipples", {
  order: 30,
  afterRoll(st, o) {
    if (physAttack()) superchargedRoll(st, "N");
  },
  moved(st, o, voluntary) {
    if (voluntary) superchargedRoll(st, "N");
  }
});
REG("Sweet Suffocation", {
  order: 30,
  // smothered: no Evasion (both), a Non-Erotic Sensitivity Roll at the end of every turn, −10 Offensive / Resistance per turn after the first, Defeated after 3 turns
  special: {
    roll: "GRA",
    part: "Head",
    land: p => {
      const A = tabOf(p.fromId);
      if (["Undead", "Avatar", "Metallic Frame"].some(n => hasName(ST, n))) return "no effect on " + tabName(ST);
      addEffect(ST, {
        name: "Sweet Suffocation",
        src: p.from,
        dis: ["EVA"],
        mods: {},
        flags: { smother: A ? TAB_ID(A) : "", battleOnly: 1 },
        note: "Head buried: Non-Erotic Sensitivity Roll each turn; −10 Offensive / Resistance per turn after the first; Defeated after 3 turns without Escaping"
      });
      if (A) addEffect(A, { name: "Smothering", src: tabName(ST), dis: ["EVA"], flags: { battleOnly: 1 } });
      return "Smothered (both lose Evasion)";
    }
  },
  always: {
    turnStart(st, notes) {
      const e = fxNamed(st, "Sweet Suffocation");
      if (!e) return;
      // freed (the Head no longer Bound): Evasion back, the penalty fades 10 a turn
      if (!e.freed && !(st.bound && st.bound.Head)) {
        e.freed = 1;
        e.dis = [];
        const A = tabOf(e.flags.smother),
          s2 = A && fxNamed(A, "Smothering");
        if (s2) removeEffect(A, s2.id);
        e.note = "Freed: the penalty fades by 10 a turn";
      }
      if (e.freed) {
        const x = Math.min(0, ((e.mods && e.mods.OFF) | 0) + 10);
        if (x >= 0) {
          removeEffect(st, e.id);
          notes.push("Sweet Suffocation: penalty gone");
        } else {
          e.mods = { OFF: x, RES: x };
          notes.push("Sweet Suffocation fading: " + x + " Offensive / Resistance");
        }
        return;
      }
      e.n = (e.n | 0) + 1;
      if (e.n > 3) {
        st.hp["Main Body"] = 0;
        removeEffect(st, e.id);
        const A = tabOf(e.flags.smother),
          s2 = A && fxNamed(A, "Smothering");
        if (s2) removeEffect(A, s2.id);
        notes.push("Sweet Suffocation: passed out after 3 turns (Defeated)");
        return;
      }
      if (e.n >= 2) {
        const x = -10 * (e.n - 1);
        e.mods = { OFF: x, RES: x };
        notes.push("Sweet Suffocation: " + x + " Offensive / Resistance");
      }
    },
    // the Non-Erotic Sensitivity Roll comes at the End of their Every Turn while smothered (user ruling 2026-11-24)
    turnEnd(st) {
      const e = fxNamed(st, "Sweet Suffocation");
      if (!e || e.freed || !(st.bound && st.bound.Head)) return;
      st.prompts.push({
        id: uid(),
        title: "Sweet Suffocation",
        text: "Smothered: make a Non-Erotic Sensitivity Roll (end of turn).",
        btns: [
          { label: "Roll Non-Erotic Sensitivity", fn: "sensNE", cls: "primary" },
          { label: "Done by hand", fn: "none" }
        ]
      });
    }
  }
});

REG("Swift Form", {
  rules: { swiftForm: 1 }
});
REG("Tangled", {
  order: 5,
  // a bound Hair only disables that tendril: Evasion stays (a roll aimed at a Bound Hair Tendril can't be Evaded: defenseChain)
  rules: { tangledHair: 1 },
  orders: { damaged: 30 },
  // Only the Hair Tendrils can be Bound: a Grapple on the Bound "Hair Tendrils" binds one more of them (st.tendrilB, −1 AP each:
  // the AP formula's TENDB), up to the Tendrils their Hair Mana gives (One per 250)
  bindBlock(st, o, p) {
    if (p.part === "Hair") return "Tangled: only the Hair Tendrils can be Bound";
    if (p.part !== "Hair Tendrils") return;
    if (p._tend) return p._tend; // asked again for the same roll (incAccept checks, then reads the text)
    if (!st.bound["Hair Tendrils"]) {
      delete st.tendrilB;
      return;
    }
    const n = fl((st.cur.hair | 0) / 250),
      b = tendrilsBound(st);
    if (b >= n) return "every Hair Tendril is already Bound (" + b + ")";
    st.tendrilB = b + 1;
    return (p._tend = "another Hair Tendril Bound (" + st.tendrilB + " of " + n + ", −1 AP each)");
  },
  // Tangled Hair can be Targeted with Attacks: its Mana is Reduced by Double the Damage inflicted on it
  damaged(st, o, r, p, part) {
    if (part !== "Hair Tendrils" || !(r.d > 0) || (p.type !== "ATT" && p.type !== "SPELL")) return r;
    const was = st.cur.hair | 0;
    st.cur.hair = Math.max(0, was - 2 * r.d);
    return { d: 0, txt: r.txt + "Tangled Hair: Mana −" + (was - st.cur.hair) + " (Double the " + r.d + " Damage) · " };
  }
});
// Internal Organ Type: endless Tentacles of 1 HP each. st.cur.tentAct: {Tentacle: the turn it last made an Action}
const organRec = st => {
  const o = recOf(st, "Tentacle Abomination");
  return o && (o.tier | 0) === 2 ? o : null;
};
const TENT_RE = /^Tentacle( \d+)?$/;
// "Only the Tentacles making Actions or Equipped with a Held Item can be Targeted" (an Action: since their last turn began)
const tentAimable = (t, part) =>
  heldOn(t, part).length > 0 || (((t.cur.tentAct || {})[part] ?? -9) | 0) >= (t.cur.turn | 0) - 1;
const inOrgan = (t, by) => {
  const e = t && fxNamed(t, "Inside");
  return !!e && e.by === TAB_ID(by);
};
const organPrey = st =>
  TABS.filter(
    t =>
      t !== st &&
      t.chars &&
      rangeBetween(st, t) === "Near" &&
      !fxNamed(t, "Inside") &&
      computeFor(t).dice.disabled.has("EVA")
  );
const anyBound = t => Object.values(t.bound || {}).some(v => v);
function organFree(t, why) {
  const e = fxNamed(t, "Inside");
  if (!e) return;
  removeEffect(t, e.id);
  bcLog(t, "Inside", tabName(t) + " is released from " + (e.src || "their prison") + ": " + why);
}
REG("Tentacle Abomination", {
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  // "because of their never ending numbers, this makes it impossible to destroy all of them": another takes a Destroyed one's place
  sync(st, o) {
    if ((o.tier | 0) !== 2) return;
    computeFor(st)
      .parts.filter(p => TENT_RE.test(p.n) && st.hp[p.n] != null && st.hp[p.n] <= 0)
      .forEach(p => {
        st.hp[p.n] = 1;
        bcLog(st, "Endless Tentacles", p.n + " is Destroyed: another one takes its place");
      });
  },
  afterRoll(st, o) {
    const p = st.roll.part || "";
    if ((o.tier | 0) === 2 && inBattle() && TENT_RE.test(p))
      (st.cur.tentAct = st.cur.tentAct || {})[p] = st.cur.turn | 0;
  },
  // "Once Inside, All Rolls against them by the Enemy are Doubled"
  send(st, o, P, t) {
    if (inOrgan(t, st)) sendX2(P, "Inside");
  },
  defendResult(st, o, win, p, k, lc) {
    return p && inOrgan(tabOf(p.fromId), st)
      ? defendX2(st, win, p, k, lc, "Inside", "against " + p.from + ", Inside")
      : win;
  },
  // "If a Character has their Evasion Disabled, it can pull them Inside its Main Body for 1 AP"
  ability: {
    name: "Pull Inside",
    cost: { AP: 1 },
    shown: () => !!organRec(ST),
    ok: () =>
      !organRec(ST)
        ? "Internal Organ Type only"
        : organPrey(ST).length
          ? ""
          : "Nobody Near with their Evasion Disabled",
    skipOnce: () => true,
    ui: () =>
      sel(
        "",
        organPrey(ST).map(t => [TAB_ID(t), tabName(t)]),
        "",
        'class="abil-in" data-in="t" style="width:auto"'
      ),
    use: i => {
      const L = organPrey(ST),
        t = L.find(x => TAB_ID(x) === i.t) || L[0];
      if (!t || !organRec(ST)) return false;
      addEffect(t, {
        name: "Inside",
        src: tabName(ST),
        by: TAB_ID(ST),
        unique: 1,
        flags: { insideFrom: t.cur.turn | 0, battleOnly: 1 },
        note:
          "Inside " +
          tabName(ST) +
          "'s Main Body: its Rolls against them are Doubled, until no Body Part of theirs is Bound"
      });
      return tabName(t) + " is pulled Inside its Main Body";
    }
  },
  always: {
    block(st) {
      const t = rollTargets()[0],
        p = st.roll.vsPart || "";
      if (!t || t === st || !organRec(t) || !TENT_RE.test(p) || !OFFR.includes(st.roll.type)) return;
      if (["LEW", "VIO"].includes(st.roll.type) || st.roll.vsAim === "cloth" || st.roll.vsAim === "item") return;
      if (!tentAimable(t, p))
        return ["Endless Tentacles", "Only a Tentacle making Actions or holding an Item can be Targeted"];
    },
    // "They must completely free All Bound Limbs … They will remain Inside as long as at least One Body Part is Bound"
    sync(st) {
      const e = fxNamed(st, "Inside");
      if (!e) return;
      const A = tabOf(e.by);
      if (!A || !organRec(A)) return organFree(st, "it is gone");
      if (anyBound(st)) e.flags.held = 1;
      else if (e.flags.held) organFree(st, "all their Bound Limbs are free");
    },
    // never Bound at all: out at the start of their next turn
    turnStart(st) {
      const e = fxNamed(st, "Inside");
      if (e && !anyBound(st) && (st.cur.turn | 0) > (e.flags.insideFrom | 0)) organFree(st, "no Body Part is Bound");
    },
    battleStart(st) {
      delete st.cur.tentAct;
    },
    battleEnd(st) {
      delete st.cur.tentAct;
    }
  },
  // Singular and Hydra Types: Require Armless, Legless and Headless; Incompatible with All Koinos Kosmos and Humanoid Body
  // Characteristics (the Humanoid Attributes groups, as R.A.P.E's list)
  ownWarn(st, o) {
    if ((o.tier | 0) > 1) return [];
    const w = [],
      need = ["Armless", "Legless", "Headless"].filter(n => !hasName(st, n));
    if (need.length) w.push("Singular / Hydra Type: Requires " + need.join(", "));
    const bad = ["Koinos Kosmos"].concat(HUMANOID_G).filter(g => incHas(st, "group:" + g));
    if (bad.length) w.push("Singular / Hydra Type: Incompatible with " + bad.join(", ") + " Characteristics");
    return w;
  },
  // Singular: its one Tentacle at 0 HP Defeats them; Hydra: every Tentacle at 0 HP (Internal Organ: the usual rule)
  defeatAt(st, o, sC) {
    const t = o.tier | 0;
    if (t > 1) return;
    const T = sC.parts.filter(p => /Tentacle/.test(p.n));
    if (!T.length) return;
    return (t === 0 ? T.some(p => sC.hpOf(p.n) <= 0) : T.every(p => sC.hpOf(p.n) <= 0)) ? "yes" : "no";
  },
  boostKey: "Singular Type",
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here)
  boosts: {
    label: "Singular Type (Tentacle Abomination)",
    on: st =>
      st.chars.some(
        o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === "Tentacle Abomination" && (o.tier | 0) === 0
      ),
    traits: {
      "Modification Tentacle": "All effects are doubled.",
      "Scrubber Tentacle": "All Pleasure gained from Lewd Rolls is doubled.",
      "Milker Tentacle": "Lewd Rolls force the Heroine to Lactate; she rolls a d25 for the Mana lost.",
      "Bloom Tentacle": "All Nipple or Clit Sensitivity Roll penalty results are doubled.",
      "Roper Tentacle": "Can target all limbs with one Grapple Attack.",
      "Stalker Tentacle": "The first Grapple Attack in Battle is unavoidable.",
      "Spindly Tentacle": "Can forcibly pull Far Heroines to Near for 0 actions.",
      "Knotty Tentacle": "Violate Attacks can't be interrupted once Stage 3 of Ass or Pussy Penetration is reached.",
      "Bumpy Tentacle": "+20 to the Sensitivity Roll on every Violate Attack.",
      "Girthy Tentacle": "All Violate Attacks used to interrupt the Heroine's attacks are doubled.",
      "Slippery Tentacle": {
        t: "Raised to +20 Violate / −20 Grapple (applied).",
        m: { "VIO@TENT": 10, "GRA@TENT": -10 }
      }
    }
  }
});
REG("Tentacle Polymorphism", {
  ability: {
    cost: { AP: 1 },
    ui: () =>
      sel(
        "",
        E.filter(e => e.b === "Body" && e.g === "Tentacle" && e.s === "Main").map(e => [e.key, e.n]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ),
    use: i => {
      if (!i.k) return false;
      ST.chars = ST.chars.filter(c => !(BYKEY[c.key] && BYKEY[c.key].g === "Tentacle" && BYKEY[c.key].s === "Main"));
      ST.chars.push({ id: uid(), key: i.k, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
      return "Tentacle becomes " + BYKEY[i.k].n + " (pick its Secondary set on the sheet)";
    }
  }
});
const veilOn = st => !!(st && st.cur && st.cur.veil && hasName(st, "Through The Veil"));
REG("Thicker Than Oatmeal", {
  rules: { thickCheeks: 1, ejacHole: { hole: "Ass", stage: 2, pct: 20, why: "Thicker Than Oatmeal" } }
});
REG("Through The Veil", {
  order: 30,
  // while Active: immune to Hallucikinesis, Offensive Rolls ignore Mana Barrier, the Head and Main Body lose 5 HP each turn
  immuneTest(st, o, n, b, e) {
    return !!(veilOn(st) && e && e.g === "Hallucikinesis");
  },
  send(st, o, P, t, info) {
    if (veilOn(st) && OFFR.includes(rollInfoType(info))) P.noBar = 1;
  },
  turnStart(st, o, notes) {
    if (!veilOn(st)) return;
    const sC = computeFor(st);
    ["Head", "Main Body"].forEach(p => {
      if (sC.parts.some(x => x.n === p)) st.hp[p] = Math.max(0, sC.hpOf(p) - 5);
    });
    notes.push("Through The Veil: −5 HP to the Head and Main Body");
  },
  sync(st, o) {
    setCond(o, "Active", veilOn(st));
  },
  always: {
    battleEnd(st) {
      st.cur.veil = false;
      const o = recOf(st, "Through The Veil");
      if (o) setCond(o, "Active", false);
    }
  },
  ability: {
    once: "turn",
    skipOnce: i => !!(i && i.k),
    toggle: () => veilOn(ST),
    ui: () => {
      const L = TABS.flatMap(t =>
        fxList(t)
          .filter(e => e.sus)
          .map(e => [TAB_ID(t) + "|" + e.id, tabName(t) + ": " + e.name])
      );
      return veilOn(ST) && L.length
        ? sel(
            "",
            [["", "Switch off"]].concat(L.map(([v, l]) => [v, "Destroy " + l])),
            "",
            'class="abil-in" data-in="k" style="width:auto"'
          )
        : "";
    },
    use: i => {
      if (veilOn(ST) && i.k) {
        const [tid, id] = i.k.split("|"),
          t = tabOf(tid),
          e = t && fxList(t).find(x => x.id === id);
        if (!e) return false;
        if (auto("abilityCost")) {
          if (ST.cur.ap < 1) {
            note("Needs 1 AP.");
            return false;
          }
          ST.cur.ap--;
        }
        fxEnd(t, e, "destroyed (Through The Veil)");
        delete (ST.cur.abilUsed || {})["Through The Veil"];
        return e.name + " on " + tabName(t) + " destroyed (−1 AP)";
      }
      ST.cur.veil = !veilOn(ST);
      const o = recOf(ST, "Through The Veil");
      if (o) setCond(o, "Active", ST.cur.veil);
      return ST.cur.veil ? "Active: −5 Resistance, −5 HP to the Head and Main Body each turn" : "Switched off";
    }
  }
});
// Morphed Weapons and Shields (cur.morph: {part: {k: "W" | "S", fx}}): "Only Body Parts capable of Equipping Weapons or Shields can
// Transform into one. This cannot be used if the Eligible Body Part has Items Equipped to it or Armor CD above Zero"
const morphOf = (st, k) => {
  const M = st.cur.morph || {},
    L = Object.keys(M).filter(n => M[n].k === k);
  return L.length ? L.filter(n => computeFor(st).parts.some(p => p.n === n)) : L;
};
const morphEPD = (st, part) => (part && morphOf(st, "W").includes(part) ? computeFor(st).hpOf(part) * 2 : 0);
const morphLimbs = st => {
  const c = computeFor(st),
    L = heldLimbs(st, c);
  return c.parts.map(p => p.n).filter(n => L.includes(n) && !heldOn(st, n).length && !armorAt(st, n));
};
const morphName = (n, m) => n + ": Morphed " + (m.k === "W" ? "Weapon" + (m.fx ? " (" + m.fx + ")" : "") : "Shield");
const morphDie = (st, n) => fl(computeFor(st).maxOf(n) / 5); // Max HP of Body Part ÷ 5 (Rounded Down)
function morphTake(st, n, p) {
  const c = computeFor(st),
    D = morphDie(st, n),
    hp = c.hpOf(n),
    neg = D > 0 && dnOn() ? rnd(D) : 0,
    d = p.shatter ? hp : Math.max(0, (p.dmg | 0) - neg);
  p.shieldNeg = 1; // its Status Effects the Shield Negates, as with a Shield
  if (p.type !== "ATT" && p.type !== "SPELL") return "blocked with the Morphed Shield (" + n + ")";
  st.hp[n] = Math.max(0, hp - d);
  let t =
    "blocked with the Morphed Shield (" +
    n +
    "): " +
    (D > 0 ? "Damage Negation d" + D + " = " + neg + ", " : "") +
    n +
    " −" +
    (hp - st.hp[n]);
  if (d > hp || st.hp[n] <= 0) {
    delete st.cur.morph[n];
    t += ", it breaks (it still protects this time)";
  }
  return t;
}
function morphUI(st) {
  const M = st.cur.morph || {},
    L = morphLimbs(st).flatMap(n =>
      [[n + "|W", n + ": Weapon, no Status Effect"]]
        .concat(PHYS_ST.map(s => [n + "|W|" + s, n + ": Weapon (" + s + ")"]))
        .concat([[n + "|S", n + ": Shield (Damage Negation d" + morphDie(st, n) + ")"]])
    ),
    back = Object.keys(M).map(n => [n + "|x", morphName(n, M[n]) + ": back to normal"]);
  return back.concat(L).length
    ? sel("", back.concat(L), "", 'class="abil-in" data-in="k" style="width:auto" aria-label="Morph"')
    : '<span class="small muted">No free Body Part that can hold a Weapon or Shield</span>';
}
function morphSet(st, v) {
  const [n, k, fx] = v.split("|"),
    M = (st.cur.morph = st.cur.morph || {});
  if (k === "x") {
    if (!M[n]) return "";
    delete M[n];
    return n + " back to normal";
  }
  M[n] = fx ? { k, fx } : { k };
  return morphName(n, M[n]);
}
REG("True Shapeshifter", {
  order: 30,
  physStatus(st, o, L, key) {
    const m = key === "ATT" && !st.roll.weapon && morphOf(st, "W").includes(st.roll.part) && st.cur.morph[st.roll.part];
    if (m && m.fx) return L.concat([{ n: m.fx, src: "Morphed Weapon" }]);
  },
  // "Against Any Offensive Roll … An Additional Roll for their Shield … always be done with a 100 Sided Dice"
  reaction: {
    has: () => morphOf(ST, "S").some(n => !ST.bound[n] && C.hpOf(n) > 0),
    when: p => REGS["Shield Bearer"].reaction.when(p),
    roll: "SHD",
    label: "Shield (Morphed, d100)",
    win: p => {
      const L = morphOf(ST, "S").filter(n => !ST.bound[n] && C.hpOf(n) > 0);
      return L.length ? morphTake(ST, L.includes(p.part) ? p.part : L[0], p) : "";
    }
  },
  ability: {
    ok: () => (hasName(ST, "Preserved Form") && bOn(ST, "Figuration") ? "Preserved Form: your body can't change" : ""),
    // Slow Transformation also lets them "freely adjust the HP of Any Body Part to Another Body Part for 1 AP or Remove All
    // Physical Status Effects for 2 AP"
    ui: () => {
      const extra = [
        ["hp", "Move Max HP (Slow, 1 AP)"],
        ["phys", "Remove Physical Status Effects (Slow, 2 AP)"],
        ["morph", "Morph a Body Part into a Weapon or Shield (Slow, 1 AP)"]
      ];
      const cat = ST.ui.tsCat;
      return (
        sel(
          "",
          [
            ["slow", "Slow (1 AP)"],
            ["fast", "Fast (0 AP, 10 HP)"]
          ],
          "slow",
          'class="abil-in" data-in="n" style="width:auto" aria-label="Speed"'
        ) +
        shapeUI(ST, extra) +
        (cat === "hp" ? shapeMoveUI(ST) : "") +
        (cat === "morph" ? morphUI(ST) : "")
      );
    },
    use: i => {
      const slowOnly = i.c === "hp" || i.c === "phys" || i.c === "morph"; // morphing is a Slow Transformation (ruling)
      if (slowOnly && i.n === "fast") {
        note("Only a Slow Transformation can move HP, remove Physical Status Effects or morph a Body Part.");
        return false;
      }
      if (i.c === "morph" && i.k) {
        const [n, k] = i.k.split("|");
        if (k !== "x" && !morphLimbs(ST).includes(n)) {
          note(n + " has an Item Equipped or Armor CD above Zero.");
          return false;
        }
      }
      if (i.c !== "hp" && i.c !== "phys" && !i.k) {
        note("Pick what to change.");
        return false;
      }
      const cost = i.c === "phys" ? 2 : i.n === "fast" ? 0 : 1;
      if (i.c === "phys" && !ST.status.some(s => STATUS[s.name] && STATUS[s.name].t === "Physical")) {
        note("No Physical Status Effects to remove.");
        return false;
      }
      const to = i.t2 || i.t;
      if (i.c === "hp") {
        const why = shapeMoveBlock(ST, i.f, to, Math.floor(+i.a || 0));
        if (why) {
          note(why);
          return false;
        }
      }
      if (cost && auto("abilityCost")) {
        if (ST.cur.ap < cost) {
          note("Needs " + cost + " AP.");
          return false;
        }
        ST.cur.ap -= cost;
      }
      if (i.c === "phys") {
        const L = ST.status.filter(s => STATUS[s.name] && STATUS[s.name].t === "Physical").map(s => s.name);
        ST.status = ST.status.filter(s => !(STATUS[s.name] && STATUS[s.name].t === "Physical"));
        return "Slow Transformation (−2 AP): removed " + L.join(", ");
      }
      if (i.c === "hp") {
        return "Slow Transformation (−1 AP): " + shapeMove(ST, i.f, to, Math.floor(+i.a));
      }
      const t = i.c === "morph" ? morphSet(ST, i.k) : shapeApply(ST, i.k);
      if (!t) return false;
      if (i.n === "fast" && !hasName(ST, "Extreme Stretchiness") && !hasName(ST, "Amorphous Blob"))
        ST.hp["Main Body"] = Math.max(0, C.hpOf("Main Body") - 10);
      return "Shapeshift (" + (i.n === "fast" ? "fast, −10 HP" : "slow") + "): " + t;
    }
  }
});
REG("Twitchy", {
  apOnly: { label: "Tentacle", re: /^Tentacle$/, lost: apPartLost }
});
// Twitchy Antennae: 1 AP (this turn's, or next turn's) to perfectly evade a Spell while Evasion works
REG("Twitchy Antennae", {
  reaction: {
    dodge: 1,
    has: () => hasName(ST, "Twitchy Antennae") && !C.dice.disabled.has("EVA") && apAhead(ST),
    when: p => p.type === "SPELL",
    label: "Twitchy Antennae (1 AP)",
    run: () => ({ negate: 1, txt: "sensed and evaded (" + spendDTF() + ")" })
  }
});
const DEVOUR_BY = { "Vore-ior": "Vore", "Unbirth Reincarnation": "Unbirth" };
// ---- after Stage 6: "they are Defeated and are transformed into her 'Child'. She will behave as if Pregnant and go through the Stages as
// normal. At the end of her Pregnancy, the Opponent will be reborn as her Child" (preg.child: who; actions-sens.js birth calls unbirthBorn)
function unbirthFull(A, V) {
  if (!A) return "";
  statPreg(A);
  delete A.preg.due;
  Object.assign(A.preg, { stage: 1, turn: 0, child: TAB_ID(V) });
  if (!A.status.some(s => s.name === "Pregnant")) A.status.push({ name: "Pregnant", turns: null });
  return " · " + tabName(V) + " becomes " + tabName(A) + "'s Child: the pregnancy begins (stage 1)";
}
const unbirthMods = [
  "Material Means",
  "Size Matters",
  "Gemstone Accessory",
  "Enhanced Armory",
  "Malice Infused",
  "Sentimental Memento",
  "Magick Foci",
  "Artifact of Power"
];
// the Birth: they "retain All Stats, Traits, Body Characteristics, and Idios Kosmos Characteristics"; with Item Factory she can make them
// a Living Doll instead. Returns the log text, or "" when the Child isn't one of these
function unbirthBorn(A) {
  const V = A.preg.child && tabOf(A.preg.child);
  delete A.preg.child;
  if (!V) return "";
  const e = fxNamed(V, "Devoured (Unbirth)");
  if (e) removeEffect(V, e.id);
  const c = computeFor(V);
  c.parts.forEach(p => (V.hp[p.n] = c.maxOf(p.n)));
  V.cur.pp = 0;
  V.side = sideOf(A);
  V.cur.child = TAB_ID(A);
  const g = groupOf(A);
  if (g) placeIn(V, g.id);
  addEffect(V, {
    name: "Reborn Child",
    src: tabName(A),
    unique: 1,
    note: hasName(A, "Unconditional Love")
      ? "Recognizes " +
        tabName(A) +
        " as their Mother and follows her commands without question; played by the Player or the GM"
      : "Reborn as the Child of " + tabName(A)
  });
  if (cyMod(A, "Womb", "Item Factory"))
    (A.prompts = A.prompts || []).push({
      id: uid(),
      title: "Item Factory",
      text: tabName(V) + " is born. Transform them into a Living Doll?",
      btns: [
        { label: "Living Doll", fn: "unbirthDoll", arg: TAB_ID(V), cls: "primary" },
        { label: "No", fn: "none" }
      ]
    });
  return tabName(V) + " is reborn as " + tabName(A) + "'s Child";
}
// General / Upper / Lower: every Body Characteristic but the Form, Non-Human and Tentacle ones
const dollOff = e => !!e && e.b === "Body" && !["Form", "Non-Human", "Tentacle"].includes(e.g);
const dollItem = V =>
  TABS.reduce(
    (r, t) =>
      r ||
      ((t.items || []).some(o => o.dollTab === TAB_ID(V)) ? [t, t.items.find(o => o.dollTab === TAB_ID(V))] : null),
    null
  );
// the Living Doll each Item someone has Equipped is
const dollsOn = st =>
  (st.items || []).filter(o => o.dollTab && o.eq && !o.dropped && tabOf(o.dollTab)).map(o => tabOf(o.dollTab));
REG("Unbirth Reincarnation", {
  order: 30,
  special: {
    roll: "VIO",
    ok: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      if (!hasName(ST, "Super Giant")) return "Requires Super Giant";
      if (ST.preg && (ST.preg.stage || ST.preg.due)) return "She is already Pregnant";
      if (t && voreGiant(t)) return "Can't be used on a Super Giant or under a Monumental / Magnificent Embiggen";
      return t && !computeFor(t).dice.disabled.has("EVA") ? "Their Evasion must be Disabled" : "";
    },
    label: "Unbirth (Pussy)",
    replace: 1,
    land: p => devour(p, "Unbirth")
  },
  prompts: {
    unbirthDoll(id) {
      const V = tabOf(id);
      if (!V) return;
      V.chars.forEach(o => {
        if (dollOff(BYKEY[o.key]) && o.on !== false) {
          o.on = false;
          o.dollOff = 1;
        }
      });
      V.cur.livingDoll = TAB_ID(ST);
      giveItem(ST, "Something of Note", "Living Doll (" + tabName(V) + ")", {
        eq: false,
        dollTab: id,
        dollW: fl(computeFor(V).stats.WC / 2)
      });
      log(
        "Living Doll",
        tabName(V) +
          " is a Unique Held Item now (Weight " +
          fl(computeFor(V).stats.WC / 2) +
          "); its General, Upper and Lower Characteristics are Disabled"
      );
      unbirthAsk(ST, id, 2);
    },
    unbirthMod(a) {
      const o = ST.items.find(x => x.dollTab === a.id);
      if (!o) return;
      o.mods.push({ n: a.n });
      log("Living Doll", a.n + " given (set it up on the Item's row)");
      if (a.left > 1) unbirthAsk(ST, a.id, a.left - 1);
    }
  },
  always: {
    // Equipping one: 2 AP in Battle; "The Living Doll will have its Evasion Disabled While Equipped"
    sync(st) {
      (st.items || []).forEach(o => {
        if (!o.dollTab) return;
        const V = tabOf(o.dollTab);
        if (!V) return;
        const on = !!(o.eq && !o.dropped),
          e = fxNamed(V, "Equipped (Living Doll)");
        if (on && !e) {
          addEffect(V, {
            name: "Equipped (Living Doll)",
            src: tabName(st),
            unique: 1,
            dis: ["EVA"],
            note: "Evasion Disabled while Equipped"
          });
          const g = groupOf(st);
          if (g && groupOf(V) !== g) placeIn(V, g.id);
        }
        if (!on && e) removeEffect(V, e.id);
      });
    },
    equipDeny(st, o) {
      if (o && o.dollTab && !o.eq && st.cur.inBattle && auto("equipAP") && (st.cur.ap | 0) < 2)
        return "Equipping a Living Doll costs 2 AP";
    }
  }
});
// Undead: immunities (Malignus only without Holy, which instead makes them immune to the healing Spells); the defeat rule
// and the Trait interactions live in holds.js / more.js and those Traits' records
const UNDEAD_HOLY = ["Heal", "Slow Heal", "Revive", "Harm", "Soothing Aura", "Cleanse", "Purify", "Exonerate"];
function unbirthAsk(st, id, left) {
  const o = st.items.find(x => x.dollTab === id);
  (st.prompts = st.prompts || []).push({
    id: uid(),
    title: "Living Doll",
    text: "Give it an Item Modification (" + left + " left of Any Two).",
    btns: unbirthMods
      .filter(n => o && !o.mods.some(m => m.n === n))
      .map(n => ({ label: n, fn: "unbirthMod", arg: { id, n, left } }))
      .concat([{ label: "No more", fn: "none" }])
  });
}
// ---- Unconditional Love: "she can give them any Traits, Body Characteristics, and Idios Kosmos Characteristics that match hers"
const loveKids = A => TABS.filter(t => t.cur && t.cur.child === TAB_ID(A));
const loveOf = (A, V) =>
  A.traits
    .concat(A.chars)
    .filter(o => o.on !== false && !o.head && BYKEY[o.key] && BYKEY[o.key].b !== "Item")
    .filter(o => BYKEY[o.key].b !== "Soul" || !/Koinos/.test((BYKEY[o.key].g || "") + (BYKEY[o.key].s || "")))
    .filter(o => !V.traits.concat(V.chars).some(x => x.key === o.key));
REG("Unconditional Love", {
  order: 30,
  ability: {
    name: "Unconditional Love",
    cost: {},
    ok: () => (loveKids(ST).length ? "" : "She has no Child"),
    ui: () => {
      const V = loveKids(ST)[0];
      return V
        ? sel(
            "",
            loveKids(ST).map(t => [TAB_ID(t), tabName(t)]),
            "",
            'class="abil-in" data-in="t" style="width:auto"'
          ) +
            sel(
              "",
              loveOf(ST, V).map(o => [o.key, BYKEY[o.key].b + ": " + BYKEY[o.key].n]),
              "",
              'class="abil-in" data-in="k" style="width:auto"'
            )
        : "";
    },
    use: i => {
      const V = tabOf(i.t) || loveKids(ST)[0],
        o = V && loveOf(ST, V).find(x => x.key === i.k);
      if (!o) return false;
      const e = BYKEY[o.key];
      (["Body", "Soul"].includes(e.b) ? V.chars : V.traits).push(
        Object.assign(JSON.parse(JSON.stringify(o)), { id: uid() })
      );
      return e.n + " given to " + tabName(V);
    }
  }
});

REG("Undead", {
  order: 30,
  // Defeated only when every body part but the Main Body is at 0 HP; the Main Body at 0 HP only disables their Traits
  defeatAt(st, o, sC) {
    const L = sC.parts.filter(p => p.n !== "Main Body");
    if (!L.length) return;
    return L.every(p => sC.hpOf(p.n) <= 0) ? "yes" : "no";
  },
  rules: { downTraitsOff: 1, noZeroPen: 1, incendiumMax: 1 }, // noZeroPen: no 0 HP penalties but the Main Body's (engine.js); incendiumMax: Incendium: Pure's Mana roll maxed
  // Defeated: every body part but the Main Body is left with 1 HP after the battle
  battleEnd(st) {
    if (!defeatedNow(st)) return;
    const sC = computeFor(st);
    sC.parts.forEach(p => {
      if (p.n !== "Main Body" && sC.hpOf(p.n) <= 0) st.hp[p.n] = 1;
    });
  },
  immune: [
    "Bleed",
    "Concussed",
    "Broken",
    "Sweet Suffocation",
    "Lightheaded",
    "Airhead",
    "Focalor: Drowning Effect Only"
  ].concat(["Mana Void", "Toxicology", "Hibernate", "Breath Play"]),
  immuneTest(st, o, n, b, e) {
    const holy = hasName(st, "Holy");
    return (
      (b === "Malignus" && !holy) ||
      (holy && UNDEAD_HOLY.includes(b)) ||
      !!(e && e.g === "Hemokinesis" && e.b === "Magic")
    );
  },
  elemTaken(st, o, el) {
    if (el === "Malignus" && !hasName(st, "Holy")) return { x: 0, txt: "Undead: Malignus immune" };
  }
});
REG("Vacuum Sealed", {
  ability: {
    cost: { AP: 1 },
    toggle: () => !!fxNamed(ST, "Vacuum Sealed"),
    use: () => {
      const o = fxNamed(ST, "Vacuum Sealed");
      if (o) {
        removeEffect(ST, o.id);
        return "Vacuum Sealed off";
      }
      addEffect(ST, {
        name: "Vacuum Sealed",
        src: "Vacuum Sealed",
        flags: { vacuum: 1 },
        note: "Anything in their Mouth has its Violate and Struggle Rolls halved; their own Oral Violate can't advance Penetration"
      });
      return "Vacuum Sealed on";
    }
  }
});
REG("Ventriloquist", {
  order: 5,
  // the thrown voice makes their next Offensive Roll Unavoidable
  always: {
    offensiveRoll(st) {
      const vo = fxNamed(st, "Ventriloquist");
      if (vo) {
        st.cur.unavoidNext = 1;
        removeEffect(st, vo.id);
        return " · Ventriloquist: Unavoidable";
      }
    }
  },
  ability: {
    once: "turn",
    ok: voiceBlockNS,
    use: () => {
      const used = ST.cur.ventUsed || (ST.cur.ventUsed = []);
      // Projection: Far and Distant opponents too
      const O = (hasName(ST, "Projection") ? TABS.filter(t => t !== ST) : nearOf(ST)).filter(
        t => !isAlly(t, ST) && !used.includes(TAB_ID(t))
      );
      if (!O.length) {
        note("Every Near opponent has already been distracted this battle.");
        return false;
      }
      O.forEach(t => used.push(TAB_ID(t)));
      [ST].concat(nearOf(ST).filter(t => isAlly(t, ST))).forEach(t =>
        addEffect(t, {
          name: "Ventriloquist",
          src: tabName(ST),
          unique: 1,
          turns: 1,
          flags: { unavoidOne: 1 },
          note: "Next Offensive Roll is Unavoidable"
        })
      );
      return "Distracted " + O.map(tabName).join(", ") + ": you and Near allies get one Unavoidable Offensive Roll";
    }
  }
});
REG("Vice Grip", {
  order: 30,
  aura: {
    sensPost(host, o, st) {
      ejacTighten(host, st, 40, "Vice Grip");
    }
  }
});
// Embiggen (Magic): "If the Character has Vore-ior and is in the process of Swallowing an Opponent, the Opponent is immediately spat
// out if the Magnificent Embiggen Spell is canceled before they reach Stage 6": a Devoured (Vore) effect made under it (emb) ends
// when its swallower no longer has a Magnificent Embiggen
const voreEmbig = A => {
  const e = fxNamed(A, "Embiggen");
  return !!e && e.tier === "Magnificent";
};
// Super Giant / Super Mini, or under a Monumental or Magnificent Embiggen / Miniaturize
const voreBig = (x, n) => {
  const e = fxNamed(x, n);
  return !!e && ["Monumental", "Magnificent"].includes(e.tier);
};
const voreGiant = st => hasName(st, "Super Giant") || voreBig(st, "Embiggen"),
  voreMini = st => hasName(st, "Super Mini") || voreBig(st, "Miniaturize");
// the Offensive Roll Penalty of a swallowed Opponent by their Height (Mini … Giant)
const VORE_PEN = [10, 15, 20, 25, 30, 35, 40];
const VORE_FULL = "Full Stomach";
// "Once they completely devour someone, the extra pounds on their stomach will take their toll": AP for Physically Changing Position
// Doubled, Evasion Halved, Offensive Rolls −10 to −40 each (Cumulative, till the End of Battle)
function voreFull(A, V) {
  if (!A || voreGiant(A) || voreMini(V)) return "";
  const pen = VORE_PEN[heightTier(V)],
    old = fxNamed(A, VORE_FULL),
    n = pen + (old ? old.pen | 0 : 0);
  if (old) removeEffect(A, old.id);
  addEffect(A, {
    name: VORE_FULL,
    src: "Swallowed Opponents",
    pen: n,
    mods: { OFF: -n, "EVA/": 2 },
    flags: { moveX2: 1, battleOnly: 1 },
    note: "Evasion Halved, AP for Physically Changing Position Doubled, Offensive Rolls −" + n
  });
  return " · " + tabName(A) + ": Full Stomach (−" + n + " Offensive Rolls)";
}
// "If the Character has the right conditions to trigger an Oral Sensitivity Roll they will be forced to make the Roll regardless of if
// the Opponent Success or Fails their Escape Rolls"
const voreSens = A => (A && oralSensOk(A) ? " · " + sensAs(A, "O", 0, "Swallowing (Oral)") : "");
const vorePrey = A => TABS.filter(t => t !== A && (fxNamed(t, "Devoured (Vore)") || {}).by === TAB_ID(A));
// release one: an Opponent not yet fully Swallowed is free; one at Stage 6 is out but stays Defeated
function voreFree(V) {
  const e = fxNamed(V, "Devoured (Vore)");
  if (!e) return;
  if ((e.stage | 0) < 6) return removeEffect(V, e.id);
  e.flags = {};
  e.by = "";
  e.note = "Released after being Swallowed: Defeated";
}
function voreRelease(A, why) {
  const L = vorePrey(A);
  if (!L.length) return "";
  L.forEach(voreFree);
  const f = fxNamed(A, VORE_FULL);
  if (f) removeEffect(A, f.id);
  const b =
    why + ": " + L.map(tabName).join(", ") + " released" + (f ? " · the Full Stomach Penalties are Removed" : "");
  (A.log = A.log || []).unshift({ title: "Swallowed Opponents released", body: b, turn: A.cur.turn, t: Date.now() });
  return b;
}
REG("Vore-ior", {
  order: 30,
  // "Swallowed Opponents can be released either voluntarily or by them being Defeated"
  ability: {
    ok: () => (vorePrey(ST).length ? "" : "Nobody is being Swallowed"),
    label: () => "Release All Swallowed Opponents",
    use: () => voreRelease(ST, "Released voluntarily") || false
  },
  always: {
    // "it is impossible for the Opponent to Challenge them with their own Violate Roll. Instead, they can Challenge with Escape Rolls"
    chain(st, L, p) {
      const kind = DEVOUR_BY[p.sr];
      if (!kind || !((fxNamed(st, "Devoured (" + kind + ")") || {}).by === p.fromId)) return;
      const d = computeFor(st).dice;
      return (p.done || []).includes("ESC") || d.disabled.has("ESC") || !((d.ESC | 0) > 0) ? [] : [["ESC"]];
    },
    // "A Successful Escape Roll will put them down One Stage"
    defended(st, p, k, A) {
      const kind = DEVOUR_BY[p.sr],
        e = k === "ESC" && kind && fxNamed(st, "Devoured (" + kind + ")");
      if (!e) return;
      const s = (e.stage | 0) - 1;
      removeEffect(st, e.id);
      if (s > 0)
        addEffect(
          st,
          Object.assign({}, e, {
            id: uid(),
            stage: s,
            dis: s >= 3 ? ["ATT"] : [],
            note: "Stage " + s + ": " + DEVOUR[s]
          })
        );
      if (kind === "Unbirth")
        return (
          " · " +
          (s > 0 ? "down to Unbirth Stage " + s : "out of her Pussy") +
          (A ? " · " + sensAs(A, "P", 0, "Unbirth (Pussy)") : "")
        );
      return " · " + (s > 0 ? "down to Vore Stage " + s : "out of their mouth") + voreSens(A);
    },
    moveCost: (st, c) => (fxFlag(st, "moveX2") ? c * 2 : undefined),
    // the Opponent is Defeated at Stage 6 (Vore-ior and Unbirth Reincarnation)
    defeatAt: st =>
      ["Vore", "Unbirth"].some(k => ((fxNamed(st, "Devoured (" + k + ")") || {}).stage | 0) >= 6) ? "yes" : undefined,
    sync() {
      TABS.forEach(A => {
        if (vorePrey(A).length && defeatedNow(A)) voreRelease(A, "Defeated");
      });
      TABS.forEach(V => {
        const e = fxNamed(V, "Devoured (Vore)");
        if (!e || !e.emb || (e.stage | 0) >= 6) return;
        const A = tabOf(e.by);
        if (A && voreEmbig(A)) return;
        removeEffect(V, e.id);
        (V.log = V.log || []).unshift({
          title: "Spat out",
          body:
            "Magnificent Embiggen ended before Stage 6: " +
            tabName(V) +
            " is spat out" +
            (A ? " by " + tabName(A) : ""),
          turn: V.cur.turn,
          t: Date.now()
        });
      });
    }
  },
  special: {
    roll: "VIO",
    ok: () => {
      const t = ST.roll.vs && tabOf(ST.roll.vs);
      if (!t) return "Choose the opponent";
      let n = 0;
      if (heightTier(t) < heightTier(ST)) n++;
      if (heightTier(t) < 4 && heightTier(ST) >= 4) n++;
      if (voreGiant(ST)) n++;
      if (voreMini(t)) n++;
      if (computeFor(t).dice.disabled.has("EVA")) n++;
      return n >= 2 ? "" : "Needs two of the listed conditions";
    },
    label: "Swallow (Vore)",
    replace: 1,
    land: p => devour(p, "Vore")
  }
});
// its Extra Damage by size (0 without it); Mindless Fulfillment: Hip Breaker and Piledrive add it in their formula (engine.js WAD)
function wadDmg(st) {
  const o = recOf(st, "Weapon Of Ass Destruction");
  return o ? [10, 20, 30][o.tier | 0] | 0 : 0;
}
REG("Weapon Of Ass Destruction", {
  special: {
    roll: "ATT",
    part: "Main Body",
    noPartPen: 1,
    ok: () => (C.dice.disabled.has("EVA") ? "Can't be used while Evasion is disabled" : ""),
    dmg: () => {
      return fl(((C.stats.BPD | 0) + (C.stats.EPD | 0)) * C.pdFactor) + (wadDmg(ST) || 10);
    },
    note: "Ass attack: BPD + EPD plus +10 / 20 / 30 by size",
    label: "Weapon Of Ass Destruction (Attack)"
  }
});
REG("White Fountain", {
  order: 30,
  // permanently Lactating
  sync(st) {
    lactCause(st, "White Fountain");
  }
});
// Masochist / Sadist: their Willing Ejaculation can Activate White Projectile for 0 AP (until the end of the turn, used once)
function wpFreeGrant(st, why) {
  if (!hasName(st, "White Projectile")) return "";
  addEffect(st, {
    name: "White Projectile for 0 AP (" + why + ")",
    src: why,
    turns: 1,
    unique: 1,
    flags: { wpFree: 1 },
    note: "The Willing Ejaculation can Activate White Projectile for 0 AP"
  });
  return " It can Activate White Projectile for 0 AP.";
}
REG("White Projectile", {
  special: {
    roll: "ATT",
    anyRange: 1,
    noDmg: 1,
    replace: 1,
    cost: {
      get AP() {
        return fxFlag(ST, "wpFree") ? 0 : 1;
      }
    },
    ok: () =>
      ST.cur.pp < 100
        ? "Needs 100 PP"
        : Object.values(ST.pen || {}).some(v => v > 0) ||
            TABS.some(t => t !== ST && Object.values(t.penBy || {}).some(b => b && b.by === TAB_ID(ST)))
          ? "Not during Penetration"
          : "",
    ui: () => `<div><label>PP to spend</label>${num("roll.wpPP", ST.roll.wpPP || 100, "s")}</div>`,
    info: () => ({
      wpPP: Math.max(0, Math.min(+ST.roll.wpPP || 100, ST.cur.pp)),
      wpCannon: cyMod(ST, "Balls", "Cannon Blast") ? 1 : 0
    }),
    after: () => {
      const n = Math.max(0, Math.min(+ST.roll.wpPP || 100, ST.cur.pp));
      ST.cur.pp -= n;
      const fr = fxFlag(ST, "wpFree");
      if (fr) removeEffect(ST, fr.id);
    },
    land: p => {
      const n = p.wpPP | 0,
        out = [];
      const part = p.cloth
        ? p.cloth.part
        : { "Main Body": "Chest", Head: "Head" }[p.part] ||
          (/Arm/.test(p.part) ? "Lower Arm" : /Leg/.test(p.part) ? "Upper Leg" : "Chest");
      const c = outerPieceAt(ST, part, 1);
      if (c && n) {
        hitCloth(c, part, n * 2);
        out.push(ST.ui.lastHit || c.name + " −" + n * 2 + " CD");
      } else if (n) {
        const b = ST.cur.mm;
        ST.cur.mm = Math.max(0, b - n);
        out.push(part + " Exposed: Mana −" + (b - ST.cur.mm));
      }
      // Cannon Blast (Cybernetics): Extra Physical Damage, Half (Rounded Down) its CD Damage; an Exposed part too (user 2026-12-17)
      if (p.wpCannon && n) out.push("Cannon Blast: " + hitTab(ST, p.part || "Main Body", fl((n * 2) / 2)));
      if (/Wing/.test(p.part || "")) {
        addEffect(ST, {
          name: "White Projectile (Wings)",
          src: p.from,
          turns: 3,
          note: "Wings glued: no Airborne extra Evasion Roll, and Near-Ranged Actions reach them whatever the Elevation (Cleanse / Purify remove it)"
        });
        out.push("Wings glued for 3 turns");
      }
      return "White Projectile (" + n + " PP): " + (out.join(" · ") || "no effect");
    }
  }
});
// Wondrous Wings (Doc of 2026-12-07): switch between Grounded, Floating and Airborne for 0 AP (the Elevation buttons, any number of
// times a Turn: ruling 2026-12-08), and Land Safely (reg/elevation.js wingsWork / elevWays / safeLand). The Elevation Levels give the
// Immunities, the Restraint rule, free movement and the Airborne extra Evasion Roll. A single damaging hit breaks them (−20 Evasion for
// the Battle); a Grapple or Restraint on them Disables them; either while up: no means left, Freefall (the Elevation sync)
REG("Wondrous Wings", {
  order: 30,
  damaged(st, o, r, p, part) {
    if (part !== "Wings" || !(r.d > 0)) return r;
    // Steel Flight (Cybernetics): Extra Hits withstood Per Battle
    const sf = cyMod(st, "Wings", "Steel Flight");
    if (sf > (st.cur.wingHits | 0)) {
      st.cur.wingHits = (st.cur.wingHits | 0) + 1;
      r.d = 0;
      r.txt =
        (r.txt || "") +
        "Steel Flight: the Wings withstand the Hit (" +
        st.cur.wingHits +
        " of " +
        sf +
        " this Battle) · ";
      return r;
    }
    (o.c = o.c || {})["Wings broken (−20 EVA)"] = true;
    r.txt = (r.txt || "") + "Wings broken (−20 Evasion for the battle) · ";
    if (!grounded(st)) {
      const f = fallDown(st, "Wondrous Wings");
      if (f) r.txt += f + " · ";
    }
    return r;
  },
  boostRules: { secondEvasion: 1 }
});
