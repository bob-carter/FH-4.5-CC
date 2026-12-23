// ======================= FOLLOW-UPS (after the Item plan: open Items and partial effects) =======================
const clawFeet = st => {
  const o = recOf(st, "Dangerous Claws");
  return !!(o && /Feet/.test((tierOf(BYKEY[o.key], o, 1) || [""])[0])) || hasName(st, "Padded Paws");
};
const airborne = st => st.status.some(s => s.name === "Airborne");
REG("Animal Gear", {
  order: 5,
  // on a leg it doesn't stop them moving, but changing position costs +1 AP
  applied: {
    moveCost(w, r, by, c) {
      return /Leg/.test(r.part || r.slot || "") ? c + 1 : c;
    }
  }
});
REG("Jetpack", {
  order: 5,
  // +2 AP for changing position while Airborne (read as the move costing 2 AP less); not for Winged characters
  equipBlock(st, o) {
    return hasName(st, "Wondrous Wings") ? "A Jetpack can't be worn by Winged characters" : liftEquipBlock(st, o);
  },
  use: LIFT_USE,
  moveCost(st, o, c) {
    return airborne(st) ? Math.max(0, c - 2) : c;
  }
});
REG("Lube", {
  order: 5,
  // stacks up to three times: +10 Violate per application while it is used (the first is its toggle)
  itemUI: (st, o, i) =>
    `<label class="inline">Applications ${sel(
      `items.${i}.stk`,
      [
        [1, "1"],
        [2, "2"],
        [3, "3"]
      ],
      Math.max(1, o.stk | 0),
      'style="width:auto"'
    )}</label>`,
  mods(st, o) {
    const k = Math.max(1, o.stk | 0);
    if (k > 1 && usingIt(o)) return [["VIO", 10 * (k - 1), "Lube ×" + k]];
  }
});
const PLUG_SIZE = { Feathery: 1, Light: 2, Medium: 4, Heavy: 8, Cumbersome: 16, Leaden: 32 };
// its size's Violate Penalty (on the Violate Roll that inserts it) and OD
const PLUG_VIO = { Feathery: 0, Light: 4, Medium: 8, Heavy: 12, Cumbersome: 16, Leaden: 20 },
  PLUG_OD = { Feathery: 5, Light: 10, Medium: 15, Heavy: 20, Cumbersome: 25, Leaden: 30 };
REG("Silicone Butt Plug", {
  order: 5,
  // inserting or pulling it out: an Ass Sensitivity Roll with its size's modifier; the Violate Roll inserting it takes the size's
  // Violate Penalty; its OD is the size's (the size is picked on the held item and kept once placed)
  itemUI: (st, o, i) =>
    `<label class="inline">Size ${sel(`items.${i}.size`, Object.keys(PLUG_SIZE), o.size || "Feathery", 'style="width:auto"')}</label>`,
  mods(st, o) {
    const v = PLUG_VIO[o.size || "Feathery"];
    if (v && st.roll && st.roll.peUse === o.id && st.roll.type === "VIO")
      return [["VIO", -v, "Silicone Butt Plug (" + (o.size || "Feathery") + "): Violate Penalty"]];
  },
  peUI: (st, r, j) =>
    `<label class="inline">Size ${sel(`peApplied.${j}.size`, Object.keys(PLUG_SIZE), r.size || "Feathery", 'style="width:auto"')}</label>`,
  applied: {
    placed(w, r) {
      if (!r.size && r.src && r.src.size) r.size = r.src.size;
      r.od = r.odMax = PLUG_OD[r.size || "Feathery"];
      return "inserted: " + sensAs(w, "A", PLUG_SIZE[r.size || "Feathery"], "Silicone Butt Plug");
    },
    removed(w, r) {
      return "pulled out: " + sensAs(w, "A", PLUG_SIZE[r.size || "Feathery"], "Silicone Butt Plug");
    }
  }
});
REG("Cufflink", {
  order: 5,
  // can't be aimed at with Attacks (it can still be taken)
  item: { noAim: 1 },
  // attached to a coat or jacket (an Outerwear / Overwear piece with Lower Arms, one Cufflink per piece): that piece's Max Lower Arm CD is doubled (effMax)
  itemUI: (st, o, i) => {
    const L = (st.clothes || []).filter(
      c =>
        /Outerwear|Overwear/.test(c.layer || "") &&
        Object.keys(c.parts || {}).some(p => /Lower Arm/.test(p)) &&
        (!c.cuffed || c.cuffed === o.id)
    );
    return L.length
      ? `<label class="inline">On ${sel(`items.${i}.cuffFor`, [["", "—"]].concat(L.map(c => [c.id, c.name])), o.cuffFor || "", 'style="width:auto"')}</label>`
      : '<span class="muted">no clothing with Lower Arms</span>';
  },
  sync(st, o) {
    (st.clothes || []).forEach(c => {
      if (c.cuffed === o.id && c.id !== o.cuffFor) delete c.cuffed;
      if (c.id === o.cuffFor) c.cuffed = o.id;
    });
  },
  unequip(st, o) {
    (st.clothes || []).forEach(c => {
      if (c.cuffed === o.id) delete c.cuffed;
    });
  },
  dropped(st, o) {
    REGS.Cufflink.unequip(st, o);
  }
});
// Belt: "Equip it to Clothing to prevent it from being Taken" (o.beltFor: the piece; clothTakeWhy in take.js)
REG("Belt", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = st.clothes || [];
    return L.length
      ? `<label class="inline">On ${sel(`items.${i}.beltFor`, [["", "—"]].concat(L.map(c => [c.id, c.name])), o.beltFor || "", 'style="width:auto"')}</label>`
      : '<span class="muted">no clothing</span>';
  }
});
// the limbs the beam of st holds: [tab, part]
const beamHeld = st =>
  TABS.flatMap(t =>
    Object.entries(t.boundBy || {})
      .filter(([p, b]) => b && b.beam && b.by === TAB_ID(st) && (t.bound || {})[p])
      .map(([p]) => [t, p])
  );
REG("T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)", {
  order: 5,
  // the beam: a Grapple of 70 at any range, Bound Roll Strength 70 (pulling closer is rule text)
  // the beam binds One Limb; "If the Character wishes to Target a Different Limb, they must first Disengage the Beam and Fire
  // again" (its Use, Disengage); "capable of even Binding Apparitions and Characters under the effects of Incorporeal" (ghost)
  special: {
    roll: "GRA",
    anyRange: 1,
    noMods: 1,
    ghost: 1,
    label: "T.I.E.D.U.P beam",
    ok: () => (beamHeld(ST).length ? "Disengage the Beam first (its Use) to Target a Different Limb" : ""),
    info: () => ({ bstr: 70, beam: 1 })
  },
  itemUI: (st, o, i) =>
    beamHeld(st).length
      ? `<label class="inline">Use ${sel(
          `items.${i}.act`,
          [
            ["pull", "Pull them closer"],
            ["off", "Disengage the Beam"]
          ],
          o.act || "pull",
          'style="width:auto"'
        )}</label>`
      : "",
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if (o.act === "off") {
        const L = beamHeld(st);
        if (!L.length) return "the Beam isn't holding anyone";
        L.forEach(([t, part]) => {
          delete t.bound[part];
          if (t.boundStr) delete t.boundStr[part];
          delete t.boundBy[part];
        });
        o.act = "";
        return "Beam disengaged: " + L.map(([t, part]) => tabName(t) + "'s " + part).join(", ") + " freed";
      }
      const L = TABS.filter(
        t =>
          t !== st &&
          Object.values(t.boundBy || {}).some(b => b && b.by === TAB_ID(st)) &&
          rangeBetween(st, t) !== "Near"
      );
      const t = L[0];
      if (!t) return "no one held by the beam at range";
      return clawAnchor(t, "T.I.E.D.U.P", st) || tabName(t) + " pulled to " + pullStep(st, t);
    }
  },
  raw(st, o, r, dice, type) {
    if (st.roll.type === "SR:" + BYKEY[o.key].n) return [70, "T.I.E.D.U.P beam: Grapple 70"];
  }
});
REG("D.R.A.I.N (Detain Remove Analyze Isolate Negate)", {
  order: 5,
  // the ray (2 AP, Roll Strength 70): unless they resist with Resistance 70+, the Opponent starts Lactating and is drained
  // for the rest of the battle: a Breast Sensitivity Roll (−10) after each physical Attack, a Nipple one (−10) after each
  // Spell. The random Special Status Effects on low rolls are rule text.
  itemUI: (st, o, i) => {
    const L = TABS.filter(t => t !== st && !isAlly(t, st));
    return L.length
      ? `<label class="inline">At ${sel(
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
      const t = tabOf(o.to) || TABS.find(x => x !== st && !isAlly(x, st));
      if (!t) return false;
      if (hasName(t, "Mundane")) return tabName(t) + " is immune (Mundane)";
      if (t.id.noBreasts) return tabName(t) + " is immune (no Breasts)";
      const r = rollTotal(t, "RES");
      if (r.total >= 70) return tabName(t) + " resists (Resistance " + r.total + ")";
      // Additional Hits From DRAIN: a Breast Sensitivity Roll with a −10 Modifier
      if (fxNamed(t, "D.R.A.I.N"))
        return tabName(t) + " is hit again (Resistance " + r.total + "): " + sensAs(t, "B", -10, "D.R.A.I.N");
      lactCause(t, "D.R.A.I.N");
      addEffect(t, {
        name: "D.R.A.I.N",
        src: tabName(st),
        unique: 1,
        turns: null,
        flags: { drain: 1 },
        note: "Milk sprays after every Attack and Spell until the battle ends"
      });
      return tabName(t) + " is drained (Resistance " + r.total + ")";
    }
  },
  always: {
    afterRoll(st, res) {
      if (!fxNamed(st, "D.R.A.I.N")) return;
      const t = st.roll.type || "";
      // Every Offensive, Evasion, Struggle, Barrier and Shield Roll within the Bottom Sixty Percent of their Dice: a Random Special
      // Status Effect on themselves (d4: Heartache, Stunted, Vulnerable, Weakness; one they have goes back to 3 Turns)
      if (OFFR.concat(["EVA", "STR", "BAR", "SHD"]).includes(t) && res && res.raw != null) {
        const d = computeFor(st).dice[t] || 100;
        if (res.raw <= fl(d * 0.6)) {
          const k = rnd(4);
          log("D.R.A.I.N", "d4 = " + k + ": " + specialSet(st, SPECIAL_FOUR[k - 1]));
        }
      }
      if (t.startsWith("SPELL") || t.startsWith("TSPELL")) log("D.R.A.I.N", sensAs(st, "N", -10, "D.R.A.I.N"));
      else if (["ATT", "GRA", "LEW", "VIO"].includes(t)) log("D.R.A.I.N", sensAs(st, "B", -10, "D.R.A.I.N"));
    },
    // Orgasm: Any Sensitivity Roll, both Natural and Modified, 51 or Higher sprays Milk (a Breast / Nipple one already sprays)
    sensPost(st, res) {
      if (!fxNamed(st, "D.R.A.I.N") || !res || /^(B|N)$/.test(st.roll.zone || "")) return;
      if ((res.total | 0) >= 51 || (res.raw | 0) >= 51) {
        const x = lactSpray(st, computeFor(st));
        if (x) log("D.R.A.I.N", "Orgasm (51+): " + x);
      }
    },
    battleEnd(st) {
      const e = fxNamed(st, "D.R.A.I.N");
      if (e) removeEffect(st, e.id);
    }
  }
});

REG("Pom Pom", {
  order: 5,
  ...CHEER,
  // with a Pom Pom on every Arm and Tentacle, the same Sustained Spell can be cast twice (effects.js fxCastBlock)
  rules: { sustainTwice: 1 }
});
function sustainTwiceReady(st) {
  const limbs = computeFor(st).parts.filter(p => /Arm|Tentacle/.test(p.n)).length;
  return limbs > 0 && itemCount(st, "Pom Pom") >= limbs;
}
REG("Cursed Dildo", {
  order: 5,
  // on penetration: a random Curse from the wearer's wish-list (Favored Curses) at a d100 Strength, or that Curse's Forced
  // Activation if they already have it; their other Curses +5. The new Curse goes with the dildo unless they Orgasm or Ejaculate.
  applied: {
    placed(w, r) {
      const all = E.filter(e => e.b === "Curse");
      const fav = (w.favored || "")
        .split(/\n/)
        .map(s => s.trim().toLowerCase())
        .filter(Boolean)
        .map(n => all.find(e => e.n.toLowerCase() === n))
        .filter(Boolean);
      w.bc
        .filter(o => BYKEY[o.key] && BYKEY[o.key].b === "Curse")
        .forEach(o => {
          o.str = Math.min(100, (o.str | 0) + 5);
        });
      if (!fav.length) return "no Favored Curses listed: pick the Curse by hand (other Curses +5)";
      const e = fav[rnd(fav.length) - 1];
      if (w.bc.some(o => o.key === e.key))
        return e.n + ": Forced Activation · " + (curseForced(w, e.n, {}) || "apply it by hand");
      const s = rnd(100);
      w.bc.push({
        id: uid(),
        key: e.key,
        tier: 0,
        tier2: 0,
        v: 0,
        k: {},
        c: {},
        on: true,
        str: s,
        s: {},
        loc: "Main Body",
        cursedDildo: r.id
      });
      r.keep = 0;
      return e.n + " at Strength " + s + " (other Curses +5)";
    },
    orgasm(w, r) {
      r.keep = 1;
    },
    ejac(w, r) {
      r.keep = 1;
    },
    removed(w, r) {
      if (r.keep) {
        w.bc.forEach(o => {
          if (o.cursedDildo === r.id) delete o.cursedDildo;
        });
        return "the Curse stays (they climaxed)";
      }
      const n = w.bc.length;
      w.bc = w.bc.filter(o => o.cursedDildo !== r.id);
      return n > w.bc.length ? "its Curse leaves with it" : "";
    }
  }
});
// several body parts bound by one piece: placing binds them (Bound Roll Strength = its Roll Strength), removing frees them
function peBindParts(w, r, re) {
  const L = computeFor(w)
    .parts.map(p => p.n)
    .filter(n => re.test(n));
  w.boundStr = w.boundStr || {};
  L.forEach(p => {
    w.bound[p] = true;
    w.boundStr[p] = peStr(r);
  });
  r.boundParts = L;
  return L.length ? L.join(", ") + " Bound" : "nothing to bind";
}
function peFreeParts(w, r) {
  (r.boundParts || []).forEach(p => {
    // Layering: All Escape Rolls for each layered Restraint must be Successful to free the Limb
    if ((w.peApplied || []).some(y => y !== r && !y.dis && (y.boundParts || []).includes(p))) return;
    delete w.bound[p];
    if (w.boundStr) delete w.boundStr[p];
  });
  return (r.boundParts || []).length ? "freed: " + r.boundParts.join(", ") : "";
}
// N.U.L.L: placed on a body part (a Grapple), it sends the part to Interdimensional Space: it can't be used or aimed at. A Head sent
// there can't change Position, Target anyone, or Evade. Paired (2 AP) with a NULL they hold and switched on (1 AP), the part comes out
// of that NULL: its holder and whoever is Near them can reach it at any range. A NULL in the inventory is Held; one placed on someone is worn:
// "A Paired NULL in use cannot be Equipped as a Wearable nor can it be Activated if Both Paired NULLs are currently being Worn"
const nullFx = (st, part) => fxList(st).find(e => e.flags && e.flags.nullPart === part);
// the transported part a Lewd / Violate Zone lands on (Oral: the Head or Mouth; Pussy / Clit / Cock: the Genitalia; …)
const NULL_ZONE = {
  O: /Head|Mouth|Lips/,
  P: /Pussy|Genital|Clit/,
  CT: /Clit|Pussy|Genital/,
  CK: /Cock|Genital/,
  A: /Ass/,
  B: /Breast|Chest/,
  N: /Nipple|Breast|Chest/
};
const nullZone = (st, z) =>
  fxList(st).find(e => e.flags && e.flags.nullPart && NULL_ZONE[z] && NULL_ZONE[z].test(e.flags.nullPart));
const isNull = o => !!BYKEY[o.key] && BYKEY[o.key].n === "N.U.L.L (Non-Euclidean Universal Limb Link)";
const nullOut = H => (H.items || []).filter(o => isNull(o) && itemActive(o) && o.nullOn && o.nullPair);
const nullHeld = (A, T, part) =>
  TABS.some(
    H =>
      (H === A || rangeBetween(A, H) === "Near") &&
      nullOut(H).some(o => (T.peApplied || []).some(r => r.id === o.nullPair && r.part === part))
  );
REG("N.U.L.L (Non-Euclidean Universal Limb Link)", {
  order: 5,
  applied: {
    placed(w, r) {
      const head = /Head/.test(r.part || "");
      addEffect(w, {
        name: "N.U.L.L: " + (r.part || "body part"),
        src: "N.U.L.L",
        flags: Object.assign({ nullPart: r.part || "", nullRec: r.id }, head ? { noMove: 1, noTarget: 1 } : {}),
        dis: head ? ["EVA"] : [],
        note:
          (r.part || "The part") +
          " is in Interdimensional Space" +
          (head ? ": no changing Position, Targeting or Evasion" : "")
      });
      return (r.part || "the part") + " sent to Interdimensional Space";
    },
    removed(w, r) {
      w.temps = fxList(w).filter(e => !(e.flags && e.flags.nullRec === r.id));
      return (r.part || "the part") + " is back";
    }
  },
  always: {
    // the part that comes out of a NULL Held by them or by someone Near them: at any range
    rangeOK(st, key) {
      const R = st.roll;
      return rollTargets().some(t => {
        const e = ["LEW", "VIO"].includes(key) ? nullZone(t, R.vsZone) : R.vsPart && nullFx(t, R.vsPart);
        return !!e && nullHeld(st, t, e.flags.nullPart);
      });
    },
    // aiming at a part in Interdimensional Space (not through a paired NULL), or using one of their own
    block(st) {
      const R = st.roll;
      if (R.peUse && nullOut(st).some(o => o.id === R.peUse))
        return ["N.U.L.L", "This Paired NULL is in use: it can't be placed on anyone"];
      if (R.part && nullFx(st, R.part)) return ["N.U.L.L", R.part + " is in Interdimensional Space"];
      const T = rollTargets().filter(t => t !== st);
      const t = T.find(x => R.vsPart && nullFx(x, R.vsPart) && !nullHeld(st, x, R.vsPart));
      if (t) return ["N.U.L.L", tabName(t) + "'s " + R.vsPart + " is in Interdimensional Space"];
      if (["LEW", "VIO"].includes(R.type) && R.vsZone) {
        const z = T.find(x => {
          const e = nullZone(x, R.vsZone);
          return e && !nullHeld(st, x, e.flags.nullPart);
        });
        if (z)
          return [
            "N.U.L.L",
            tabName(z) + "'s " + nullZone(z, R.vsZone).flags.nullPart + " is in Interdimensional Space"
          ];
      }
    }
  },
  itemUI: (st, o, i) => {
    const L = [];
    TABS.forEach(t =>
      (t.peApplied || []).forEach(
        r =>
          BYKEY[r.key] &&
          BYKEY[r.key].n === "N.U.L.L (Non-Euclidean Universal Limb Link)" &&
          r.by === TAB_ID(st) &&
          L.push([r.id, tabName(t) + ": " + (r.part || "?")])
      )
    );
    return L.length
      ? `<label class="inline">Paired with ${sel(`items.${i}.nullPick`, L, o.nullPick || L[0][0], 'style="width:auto"')}</label>` +
          (o.nullPair ? `<span class="muted">${o.nullOn ? "On" : "Off"}</span>` : "")
      : '<span class="muted">no NULL of yours placed</span>';
  },
  use: {
    cost: o => ({ AP: o.nullPair && o.nullPair === o.nullPick ? 1 : 2 }),
    run(st, o) {
      const pick =
        o.nullPick ||
        (() => {
          let id = "";
          TABS.forEach(t =>
            (t.peApplied || []).forEach(r => {
              if (
                !id &&
                BYKEY[r.key] &&
                BYKEY[r.key].n === "N.U.L.L (Non-Euclidean Universal Limb Link)" &&
                r.by === TAB_ID(st)
              )
                id = r.id;
            })
          );
          return id;
        })();
      if (!pick) {
        note("Place a NULL on someone first.");
        return false;
      }
      if (o.nullPair !== pick) {
        o.nullPair = pick;
        o.nullPick = pick;
        o.nullOn = 0;
        return "paired (the previous pairing is desynced)";
      }
      o.nullOn = o.nullOn ? 0 : 1;
      return "Paired NULL " + (o.nullOn ? "On: the part comes out of it" : "Off");
    }
  }
});
REG("Titanium Carbon Fiber Net", {
  order: 5,
  burstCost: 200, // The Mana Cost with Barrier Burst would be 200

  // every limb at once, Non-Human ones too (four simultaneous Escape Rolls are rule text)
  applied: {
    placed(w, r) {
      return peBindParts(w, r, /Arm|Leg|Tail|Tentacle|Wing|Snake/);
    },
    removed(w, r) {
      return peFreeParts(w, r);
    },
    escNeed() {
      return 4;
    }
  }
});
REG("Bodysack", {
  order: 5,
  burstCost: r => (r.full ? 200 : 100), // The Mana Cost with Barrier Burst would be 100 at Half and 200 when Equipped
  // over the top half (Head, Arms, Wings, Horns) or the bottom half (Legs, Snake Body, Tails); stuffing them in fully is rule text
  peUI: (st, r, j) =>
    `<label class="inline">Half ${sel(
      `peApplied.${j}.half`,
      [
        ["Top", "Top half"],
        ["Bottom", "Bottom half"]
      ],
      r.half || "Top",
      'style="width:auto"'
    )}</label>`,
  applied: {
    placed(w, r) {
      return peBindParts(w, r, (r.half || "Top") === "Top" ? /Head|Arm|Wing|Horn/ : /Leg|Snake|Tail/);
    },
    removed(w, r) {
      return peFreeParts(w, r);
    },
    escNeed(w, r) {
      return r.full ? 4 : 2;
    }
  },
  // the one who placed it spends 2 AP to stuff them in fully: every body part Bound
  peActions: {
    "Stuff in fully (2 AP)": (w, r) => {
      if (r.full) return "already stuffed in fully";
      const A = r.by && tabOf(r.by);
      if (A && auto("abilityCost")) {
        if ((A.cur.ap | 0) < 2) {
          note(tabName(A) + " needs 2 AP.");
          return "";
        }
        A.cur.ap -= 2;
      }
      r.full = 1;
      peFreeParts(w, r);
      return "stuffed in fully: " + peBindParts(w, r, /./) + " (four Escapes in one turn to get out)";
    }
  }
});
// Rope and Steel Chains: with any Arm or Leg already Bound, or with Evasion disabled, they restrain every Arm and Leg (Evasion
// disabled); otherwise the limb they are placed on. The lasso (Use, 1 AP): bind one limb of a Near character, or pull a Far one
// Near with Knock Down (not Lead Weight). Rope and Steel Chains (pullBack): a Target whose BPD is Equal or Greater chooses to be
// pulled or to pull them instead for 1 AP (t.pullBack, pullChoice). tether: the piece attached to the Bound character can be
// Targeted (clothaccess.js itemAimList, tetherHit)
const ROPE_LIMB = /Arm|Leg/;
const ropeApplied = nm => ({
  // Steel Chains on a character whose Evasion is Disabled: All Limbs (Tails, Tentacles, Wings, a Snake Body too), not only Arms and Legs
  placed(w, r) {
    const eva = computeFor(w).dice.disabled.has("EVA"),
      all = Object.keys(w.bound || {}).some(p => w.bound[p] && ROPE_LIMB.test(p)) || eva;
    const re = eva && nm === "Steel Chains" ? /Arm|Leg|Tail|Tentacle|Wing|Snake/ : ROPE_LIMB;
    return all
      ? peBindParts(w, r, re) + (eva ? " (Evasion disabled)" : "")
      : peBindParts(w, r, { test: p => p === r.part });
  },
  removed(w, r) {
    return peFreeParts(w, r);
  },
  dice(w, r, by, D) {
    if ((r.boundParts || []).length > 1 && D.EVA) {
      D.disabled.add("EVA");
      D.why.rope = nm + ": every limb restrained, Evasion disabled";
    }
  }
});
const lassoUI = (st, o, i) => {
  const L = TABS.filter(t => foeOf(t, st) && rangeBetween(st, t) !== "Distant");
  return L.length
    ? `<label class="inline">Lasso ${sel(
        `items.${i}.to`,
        L.map(t => [TAB_ID(t), tabName(t) + " (" + rangeBetween(st, t) + ")"]),
        o.to || TAB_ID(L[0]),
        'style="width:auto"'
      )}</label>`
    : "";
};
function lassoUse(st, o) {
  const t = o.to && tabOf(o.to);
  if (!t || t === st) {
    note("Pick who to lasso.");
    return false;
  }
  const rg = rangeBetween(st, t);
  if (rg === "Near") {
    const c = computeFor(t),
      part = c.parts.find(p => ROPE_LIMB.test(p.n) && !t.bound[p.n]);
    if (!part) return tabName(t) + " has no free limb to bind";
    return pePlaceOn(st, t, o, { type: "GRA", at: part.n, zone: "" });
  }
  if (rg !== "Far") return tabName(t) + " is too far";
  if (hasName(t, "Lead Weight")) return tabName(t) + " (Lead Weight) can't be pulled";
  {
    const an = clawAnchor(t, itemName(o), st);
    if (an) return an;
  }
  const R = REGS[BYKEY[o.key].n];
  if (
    R &&
    R.pullBack &&
    !hasName(st, "Lead Weight") &&
    (computeFor(t).stats.BPD | 0) >= (computeFor(st).stats.BPD | 0)
  ) {
    t.pullBack = { by: TAB_ID(st), n: BYKEY[o.key].n };
    return (
      tabName(t) +
      "'s BPD is Equal or Greater: they choose to be pulled Near or to pull " +
      tabName(st) +
      " instead (1 AP)"
    );
  }
  return lassoPull(st, t);
}
// the pull: t is moved to by's Position, Knock Down unless Immune
function lassoPull(by, t) {
  const g = groupOf(by);
  if (g) placeIn(t, g.id);
  let kd = "";
  if (!immuneTo(t, "Knock Down") && !t.status.some(s => s.name === "Knock Down")) {
    t.status.push({ name: "Knock Down", turns: (STATUS["Knock Down"] || {}).turns ?? null });
    statusHook(t, "Knock Down");
    kd = ", Knock Down";
  }
  return tabName(t) + " pulled Near" + kd;
}
// the Target of a Far lasso with BPD Equal or Greater: be pulled (back false) or pull the lasso's user instead (1 AP)
function pullChoice(st, back) {
  const pb = st.pullBack,
    A = pb && tabOf(pb.by);
  if (!pb) return "";
  if (!A || rangeBetween(st, A) !== (pb.from || "Far")) {
    delete st.pullBack;
    commit();
    return "";
  }
  if (back) {
    if ((st.cur.ap | 0) < 1) {
      note(tabName(st) + " needs 1 AP.");
      return "";
    }
    st.cur.ap -= 1;
  }
  delete st.pullBack;
  const pull = pb.from === "Distant" ? goopPullFar : lassoPull, // Sticky Rope from Distant: to Far
    t = back ? (pb.n !== "Sticky Rope" && clawAnchor(A, pb.n, st)) || pull(st, A) : pull(A, st);
  (st.log = st.log || []).unshift({
    title: pb.n + (back ? ": pulled back" : ": pulled"),
    body: t + (back ? " (instead, −1 AP)" : ""),
    turn: st.cur.turn,
    t: Date.now()
  });
  commit();
  return t;
}
function pullBackHTML() {
  const pb = ST.pullBack,
    A = pb && tabOf(pb.by);
  if (!A || rangeBetween(ST, A) !== (pb.from || "Far")) return "";
  const to = pb.from === "Distant" ? "Far" : "Near";
  return `<div class="prompt"><b>${esc(tabName(A))}</b>'s <b>${esc(pb.n)}</b> caught you from ${pb.from === "Distant" ? "Distant" : "Far"} away. Your BPD is Equal or Greater than theirs: be pulled ${to}, or pull them instead (1 AP).<div class="flex" style="margin-top:6px"><button class="sm primary" data-a="pullLet">Be pulled ${to}</button><button class="sm" data-a="pullBack">Pull ${esc(tabName(A))} instead (1 AP)</button></div></div>`;
}
REG("Rope", {
  order: 5,
  pullBack: true,
  tether: true,
  itemUI: lassoUI,
  use: { cost: { AP: 1 }, run: (st, o) => lassoUse(st, o) },
  applied: ropeApplied("Rope")
});
REG("Steel Chains", {
  order: 5,
  pullBack: true,
  tether: true,
  mods(st, o) {
    return [["GRA", -20, "Steel Chains (unwieldy)"]];
  },
  itemUI: lassoUI,
  use: { cost: { AP: 1 }, run: (st, o) => lassoUse(st, o) },
  applied: ropeApplied("Steel Chains")
});
