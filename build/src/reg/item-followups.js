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
  equipBlock(st) {
    return hasName(st, "Wondrous Wings") ? "A Jetpack can't be worn by Winged characters" : "";
  },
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
REG("Silicone Butt Plug", {
  order: 5,
  // inserting or pulling it out: an Ass Sensitivity Roll with its size's modifier (the Violate penalty is rule text)
  peUI: (st, r, j) =>
    `<label class="inline">Size ${sel(`peApplied.${j}.size`, Object.keys(PLUG_SIZE), r.size || "Feathery", 'style="width:auto"')}</label>`,
  applied: {
    placed(w, r) {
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
REG("T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)", {
  order: 5,
  // the beam: a Grapple of 70 at any range, Bound Roll Strength 70 (pulling closer is rule text)
  special: { roll: "GRA", anyRange: 1, noMods: 1, label: "T.I.E.D.U.P beam", info: () => ({ bstr: 70, beam: 1 }) },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const L = TABS.filter(
        t =>
          t !== st &&
          Object.values(t.boundBy || {}).some(b => b && b.by === TAB_ID(st)) &&
          rangeBetween(st, t) !== "Near"
      );
      const t = L[0];
      if (!t) return "no one held by the beam at range";
      return tabName(t) + " pulled to " + pullStep(st, t);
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
      const r = rollTotal(t, "RES");
      if (r.total >= 70) return tabName(t) + " resists (Resistance " + r.total + ")";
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
      if (t.startsWith("SPELL") || t.startsWith("TSPELL")) log("D.R.A.I.N", sensAs(st, "N", -10, "D.R.A.I.N"));
      else if (["ATT", "GRA", "LEW", "VIO"].includes(t)) log("D.R.A.I.N", sensAs(st, "B", -10, "D.R.A.I.N"));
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
    delete w.bound[p];
    if (w.boundStr) delete w.boundStr[p];
  });
  return (r.boundParts || []).length ? "freed: " + r.boundParts.join(", ") : "";
}
REG("Titanium Carbon Fiber Net", {
  order: 5,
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
// Near with Knock Down (not Lead Weight; one with BPD at least theirs may pull back instead)
const ROPE_LIMB = /Arm|Leg/;
const ropeApplied = nm => ({
  placed(w, r) {
    const all =
      Object.keys(w.bound || {}).some(p => w.bound[p] && ROPE_LIMB.test(p)) || computeFor(w).dice.disabled.has("EVA");
    return all ? peBindParts(w, r, ROPE_LIMB) + " (Evasion disabled)" : peBindParts(w, r, { test: p => p === r.part });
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
  if ((computeFor(t).stats.BPD | 0) >= (computeFor(st).stats.BPD | 0))
    note(tabName(t) + "'s BPD is at least theirs: they may pull " + tabName(st) + " instead (1 AP).");
  const g = groupOf(st);
  if (g) placeIn(t, g.id);
  let kd = "";
  if (!immuneTo(t, "Knock Down") && !t.status.some(s => s.name === "Knock Down")) {
    t.status.push({ name: "Knock Down", turns: (STATUS["Knock Down"] || {}).turns ?? null });
    statusHook(t, "Knock Down");
    kd = ", Knock Down";
  }
  return tabName(t) + " pulled Near" + kd;
}
REG("Rope", {
  order: 5,
  itemUI: lassoUI,
  use: { cost: { AP: 1 }, run: (st, o) => lassoUse(st, o) },
  applied: ropeApplied("Rope")
});
REG("Steel Chains", {
  order: 5,
  mods(st, o) {
    return [["GRA", -20, "Steel Chains (unwieldy)"]];
  },
  itemUI: lassoUI,
  use: { cost: { AP: 1 }, run: (st, o) => lassoUse(st, o) },
  applied: ropeApplied("Steel Chains")
});
