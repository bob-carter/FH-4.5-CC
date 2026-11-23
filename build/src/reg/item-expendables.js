// ======================= EXPENDABLES (Item registry plan, phase 3) =======================
// Used up by their Use button: `use.cost` / `use.consume` can depend on the copy (o); a copy with several uses keeps
// `o.left`. A target picker (itemUI) lets them be given to a willing ally; force-feeding an Opponent (Violate / Attack Roll,
// challenged with an Oral Struggle) is applied by hand.
const useTarget = (st, o) => (o.to && tabOf(o.to)) || st;
const targetPick = (st, o, i, label) => {
  const L = TABS.filter(t => t !== st && isAlly(t, st));
  return L.length
    ? `<label class="inline">${esc(label || "On")} ${sel(`items.${i}.to`, [["", "themself"]].concat(L.map(t => [TAB_ID(t), tabName(t)])), o.to || "", 'style="width:auto"')}</label>`
    : "";
};
// uses left on this copy; the copy is used up when they run out
const usesOf = (o, n) => {
  if (o.left == null) o.left = sizeUses(ST, o, n); // Size Matters on a character it doesn't suit
  return o.left;
};
const spendUse = o => {
  o.left = Math.max(0, (o.left | 0) - sizeUseCost(ST, o)); // Size Matters: an Enlarged Consumable on a character it doesn't suit takes 5 a use
  if (o.left > 0) return false;
  delete o.left;
  return true;
};
const healPart = (t, part, amt) => {
  const c = computeFor(t),
    p = c.parts.some(x => x.n === part) ? part : "Main Body";
  t.hp[p] = Math.max(0, Math.min(c.maxOf(p), c.hpOf(p) + amt));
  return p + " " + (amt >= 0 ? "+" : "") + amt + " HP";
};
const dropStatus = (t, names) => {
  const had = t.status.filter(s => names.includes(s.name)).map(s => s.name);
  t.status = t.status.filter(s => !names.includes(s.name));
  return had;
};

// ---- Consumables: the tier is Solid / Liquid × weight (uses, Lingering turns); the effect is picked on the item
const CONS_FX = [
  ["HP", "HP (20% of Max Total HP)"],
  ["MM", "Mana (20% of Max Mana)"],
  ["PP", "PP (50)"],
  ["status", "A Status Effect"],
  ["WC", "Weight Capacity (6)"],
  ["CORR", "Corruption (5)"],
  ["BPD", "Base Physical Damage (4)"],
  ["SD", "Spell Damage (4)"],
  ["PDR", "Physical Damage Received (10)"],
  ["SDR", "Spell Damage Received (10)"],
  ["roll", "One roll (4)"],
  ["other", "Other (rule text)"]
];
const CONS_AMT = { WC: 6, CORR: 5, BPD: 4, SD: 4, PDR: 10, SDR: 10, roll: 4 };
const consTier = o => {
  const t = tierOf(BYKEY[o.key], o, 1) || [""];
  const m = t[0].match(/^(\w+).*?(\d+) uses?, (\d+) turns?/) || [];
  return { solid: m[1] !== "Liquid", uses: +m[2] || 1, turns: +m[3] || 1 };
};
// lt: the Lingering turns when they don't come from the item's tier (Apothecary)
// o.x multiplies every amount (Apothecary's Milk); o.apo: from an Apothecary Concoction (consumed Status Effects behave differently)
const APO_STATUS = {
  Frigid: { "ATT/": 2, "GRA/": 2, "LEW/": 2, "CUR/": 2, "VIO/": 2 },
  Chilled: { "EVA/": 2, "ESC/": 2, "STR/": 2, "RES/": 2, "BAR/": 2 }
};
function apoStatus(t, n) {
  const c = computeFor(t),
    turns = (STATUS[n] || {}).turns ?? null;
  if (APO_STATUS[n]) {
    addEffect(t, {
      name: n + " (consumed)",
      src: "Apothecary",
      mods: APO_STATUS[n],
      turns: turns || 3,
      note: n === "Frigid" ? "All Offensive Rolls halved" : "All Reactionary Rolls halved"
    });
    return n + " (consumed): all " + (n === "Frigid" ? "Offensive" : "Reactionary") + " Rolls halved";
  }
  const P =
    n === "Bleed" || n === "Brittle"
      ? c.parts
      : n === "Petrified"
        ? c.parts.filter(p => p.n !== "Head")
        : n === "Broken"
          ? c.parts.filter(p => /Arm|Leg/.test(p.n))
          : n === "Severed"
            ? c.parts.filter(p => /Tail|Tentacle|Tongue/.test(p.n))
            : null;
  if (!P) return null;
  P.forEach(p => {
    if (t.status.some(x => x.name === n && x.part === p.n)) return;
    t.status.push(Object.assign({ name: n, turns, part: p.n }, n === "Bleed" ? { dmg: 2 } : {}));
    if (n === "Severed") t.hp[p.n] = 0;
  });
  statusHook(t, n);
  return n + " on " + (P.length ? P.map(p => p.n).join(", ") : "no body part");
}
function consApply(st, o, t, lt) {
  const fx = o.fx || "HP",
    up = (o.sign || "+") === "+",
    c = computeFor(t),
    s = (up ? 1 : -1) * (o.x || 1);
  if (fxFlag(t, "noConsume")) return "it does nothing (" + fxFlag(t, "noConsume").name + ")";
  if (fx === "HP") {
    const a = fl(((c.totalHPmax || c.stats.HP) / (isHordeT(t) ? Math.max(1, t.enemy.members | 0) : 1)) * 0.2);
    return healPart(t, "Main Body", s * a);
  } // a Horde recovers by one member's stats from a Consumable
  if (fx === "MM") {
    const a = fl((c.stats.MM | 0) * 0.2);
    t.cur.mm = Math.max(0, Math.min(c.stats.MM, t.cur.mm + s * a));
    return (up ? "+" : "−") + Math.abs(s * a) + " Mana";
  }
  if (fx === "PP") {
    t.cur.pp = Math.max(0, Math.min(c.ppMax, t.cur.pp + s * 50));
    return (up ? "+" : "−") + Math.abs(s * 50) + " PP";
  }
  if (fx === "status") {
    const n = o.fxArg || "Bleed";
    if (up && o.apo && !immuneTo(t, n)) {
      const r = apoStatus(t, n);
      if (r) return r;
    }
    if (up) {
      if (!t.status.some(x => x.name === n)) t.status.push({ name: n, turns: (STATUS[n] || {}).turns ?? null });
      return n + " inflicted";
    }
    return dropStatus(t, [n]).length ? n + " removed" : "no " + n + " to remove";
  }
  if (fx === "other") return "apply its effect from the rule text";
  const k = fx === "roll" ? o.fxArg || "ATT" : fx,
    turns = lt || consTier(o).turns;
  fxList(t)
    .filter(x => x.src === "Consumable")
    .forEach(x => (x.turns = turns));
  rollFx(
    t,
    "Consumable: " + (fx === "roll" ? RNAME[k] : k) + " " + (up ? "+" : "−") + Math.abs(s * CONS_AMT[fx]),
    { [k]: s * CONS_AMT[fx] },
    turns
  ).src = "Consumable";
  return (
    (fx === "roll" ? RNAME[k] : k) +
    " " +
    (up ? "+" : "−") +
    Math.abs(s * CONS_AMT[fx]) +
    " for " +
    turns +
    " turn" +
    (turns > 1 ? "s" : "") +
    " (every Lingering Consumable now lasts " +
    turns +
    ")"
  );
}
REG("Consumable Connoisseur", {
  proficiency: ["AP cost to eat or drink Consumables −1.", "AP cost to eat or drink Consumables +1."],
  itemUI: (st, o, i) => {
    const fx = o.fx || "HP";
    return `<label class="inline">Effect ${sel(`items.${i}.fx`, CONS_FX, fx, 'style="width:auto"')}</label>${
      fx !== "other"
        ? sel(
            `items.${i}.sign`,
            [
              ["+", fx === "status" ? "inflict" : "+"],
              ["-", fx === "status" ? "remove" : "−"]
            ],
            o.sign || "+",
            'style="width:auto"'
          )
        : ""
    }${
      fx === "roll"
        ? sel(
            `items.${i}.fxArg`,
            ROLLS.slice(0, 9).map(r => [r, RNAME[r]]),
            o.fxArg || "ATT",
            'style="width:auto"'
          )
        : fx === "status"
          ? sel(`items.${i}.fxArg`, Object.keys(STATUS), o.fxArg || "Bleed", 'style="width:auto"')
          : ""
    }<span class="muted">${usesOf(o, consTier(o).uses)} use(s) left</span>${targetPick(st, o, i, "Feed")}`;
  },
  use: {
    cost: o => {
      const pf = ipState(ST);
      return {
        AP: Math.max(
          0,
          (consTier(o).solid ? 2 : 1) -
            (pf.pro.has("Consumable Connoisseur") ? 1 : 0) +
            (pf.bad.has("Consumable Connoisseur") ? 1 : 0)
        )
      };
    },
    consume: o => spendUse(o),
    run(st, o) {
      const t = useTarget(st, o),
        T = consTier(o);
      usesOf(o, T.uses);
      const g = wornRule(t, "noConsumables") || (T.solid && wornRule(t, "noSolid"));
      if (g) {
        note(tabName(t) + " can't eat or drink it (" + g + ").");
        return false;
      }
      return (t !== st ? "fed to " + tabName(t) + ": " : "") + consApply(st, o, t);
    }
  }
});

// ---- Pills & Injectables: Benefits, then Side Effects (Pill: from next turn, 5 turns each; Injectable: both now, 3 turns).
// Overdosed after more than Max Total HP ÷ 40 doses between rests; a dose while Overdosed defeats them.
const PILLS = {
  "Acetaminophen": [
    { note: "Zero HP penalties of Arms, Legs and Head negated (apply by hand)" },
    { flags: { noConsume: 1 }, note: "Consumables and Concoctions do nothing" }
  ],
  "Ashwagandha": [
    { mods: { "MR*": 2 }, note: "MR doubled" },
    { note: "Casting a Spell: 5 True Damage to the Main Body (apply by hand)" }
  ],
  "Aspirin": [{ note: "Immune to Hemokinesis (apply by hand)" }, { mods: { OFF: -10, REACT: -10 } }],
  "Caffeine": [{ mods: { RES: 50, STR: 50 } }, { note: "Every action costs +1 AP (apply by hand)" }],
  "Epimedium": [
    { note: "PP gained doubled (apply by hand)" },
    { note: "Lewd or Violate Rolls: 5 True Damage to the Main Body (apply by hand)" }
  ],
  "Ferrous Sulfate": [
    { note: "HP recovered doubled (apply by hand)" },
    { note: "Changing position: 5 True Damage to the Main Body (apply by hand)" }
  ],
  "Gabapentin": [{ clear: ["Paralyzed"], note: "Paralyzed prevented" }, { note: "Can't roll against Ahegao" }],
  "Haloperidol": [
    { note: "Immune to Hallucikinesis (apply by hand)" },
    { note: "Double damage from Elemental-imbued actions (apply by hand)" }
  ],
  "Ivermectin": [{ note: "Parasitization prevented and removed (apply by hand)" }, { status: "Weakness" }],
  "Medroxyprogesterone": [{ note: "Can't be impregnated" }, { status: "Stunted" }],
  "Morphine": [
    {
      flags: { noDefeat: 1, noPhysStatus: 1 },
      clearPhys: 1,
      note: "Can't be defeated; Physical Status Effects negated"
    },
    { flags: { dmgTakenX: 2 }, note: "All damage taken doubled" }
  ],
  "Paroxetine": [
    { note: "No PP gained, Mindbreak prevented (apply by hand)" },
    { dice: { SEN: 100 }, note: "Sensitivity Rolls on a d100" }
  ]
};
function pillPart(t, name, def, turns, next, side) {
  const d = Object.assign({}, def);
  if (d.clear) {
    dropStatus(t, d.clear);
    delete d.clear;
  }
  if (d.clearPhys) {
    dropStatus(
      t,
      Object.keys(STATUS).filter(n => STATUS[n].t === "Physical")
    );
    delete d.clearPhys;
  }
  const st = d.status;
  delete d.status;
  const e = addEffect(
    t,
    Object.assign({ name: name + (side ? " (side effect)" : ""), src: "Pills & Injectables", turns }, d)
  );
  if (next && e) e.next = 1;
  if (st && !t.status.some(s => s.name === st)) t.status.push({ name: st, turns, src: name });
  return e;
}
REG("Pills & Injectables", {
  order: 5,
  itemUI: (st, o, i) =>
    `<label class="inline">As ${sel(
      `items.${i}.form`,
      [
        ["Pill", "Pill (from next turn, 5 turns)"],
        ["Injectable", "Injectable (now, 3 turns)"]
      ],
      o.form || "Pill",
      'style="width:auto"'
    )}</label>${targetPick(st, o, i, "Give to")}`,
  use: {
    cost: { AP: 1 },
    consume: 1,
    run(st, o) {
      const t = useTarget(st, o),
        name = (tierOf(BYKEY[o.key], o, 1) || ["?"])[0],
        P = PILLS[name],
        inj = o.form === "Injectable";
      if (!inj) {
        const g = wornRule(t, "noConsumables") || wornRule(t, "noSolid");
        if (g) {
          note(tabName(t) + " can't swallow it (" + g + ").");
          return false;
        }
      }
      if (t.status.some(s => s.name === "Overdosed")) {
        t.hp["Main Body"] = 0;
        return name + ": " + tabName(t) + " was Overdosed and is Instantly Defeated (Main Body 0 HP)";
      }
      const c = computeFor(t),
        lim = Math.max(1, fl((c.totalHPmax || c.stats.HP) / 40));
      t.cur.doses = (t.cur.doses | 0) + 1;
      if (P) {
        if (inj) {
          pillPart(t, name, P[0], 3);
          pillPart(t, name, P[1], 3, false, true);
        } else {
          pillPart(t, name, P[0], 5, true);
          (t.cur.pillQ = t.cur.pillQ || []).push({ name, at: (t.cur.turn | 0) + 6 });
        }
      }
      let x =
        name +
        (inj ? " injected" : " swallowed") +
        (t !== st ? " (" + tabName(t) + ")" : "") +
        " · dose " +
        t.cur.doses +
        " of " +
        lim;
      // Item Proficiency (Medical Mending): 5% of the recipient's Max Total HP healed / True Damage to the Main Body
      {
        const pf = ipState(st),
          mh = fl((c.totalHPmax || c.stats.HP) * 0.05);
        if (mh && pf.pro.has("Medical Mending")) x += " · Medical Mending: " + healPart(t, "Main Body", mh);
        else if (mh && pf.bad.has("Medical Mending")) {
          trueHit(t, "Main Body", mh, "Medical Mending (skill issue)");
          x += " · Medical Mending skill issue: " + mh + " True Damage";
        }
      }
      if (t.cur.doses > lim && !t.status.some(s => s.name === "Overdosed")) {
        t.status.push({ name: "Overdosed", turns: null });
        x += " · Overdosed";
      }
      return x;
    }
  },
  // a swallowed Pill's Side Effects follow its Benefits; doses and Overdosed reset on a rest
  always: {
    turnStart(st, notes) {
      const Q = st.cur.pillQ || [];
      if (!Q.length) return;
      st.cur.pillQ = Q.filter(q => {
        if ((st.cur.turn | 0) < q.at) return true;
        const P = PILLS[q.name];
        if (P) pillPart(st, q.name, P[1], 5, false, true);
        notes.push(q.name + ": side effects for 5 turns");
        return false;
      });
    },
    rest(st) {
      if (!(st.cur.doses | 0) && !st.status.some(s => s.name === "Overdosed")) return;
      st.cur.doses = 0;
      dropStatus(st, ["Overdosed"]);
      return "Pills & Injectables: dose count reset";
    }
  }
});

// ---- Medical supplies (10 = 1 Weight). Dressings are worn; cleansers and treatments are used up.
const MED = { w: 0.1 };
// Suction Cups: attached (2 AP, Nipples Exposed) they collect the Milk Lactation releases; a Grapple aimed at them detaches them and
// forces a Nipple Sensitivity Roll
const STORE_MAX = [4, 8, 16, 32];
REG("Extra Storage", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = st.items.filter(
      x => x !== o && !x.stored && !x.dropped && BYKEY[x.key] && BYKEY[x.key].n !== "Extra Storage"
    );
    const inside = st.items.filter(x => x.stored === o.id);
    return (
      `<span class="tiny muted">${inside.length ? "holds " + inside.map(x => `${esc(itemName(x))} <button class="sm" data-a="itemOut" data-id="${x.id}" title="Take it out (1 AP in battle)">out</button>`).join(", ") : "empty"} · max ${STORE_MAX[o.tier | 0]} W</span>` +
      (L.length
        ? sel(
            `items.${i}.put`,
            [["", "— put in —"]].concat(L.map(x => [x.id, itemName(x)])),
            o.put || "",
            'style="width:auto"'
          )
        : "")
    );
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const x = st.items.find(y => y.id === o.put);
      if (!x) {
        note("Pick the item to put in.");
        return false;
      }
      const w =
        st.items
          .filter(y => y.stored === o.id)
          .reduce((a, y) => a + (itemProps(BYKEY[y.key], y).w || 0) * (y.qty || 1), 0) +
        (itemProps(BYKEY[x.key], x).w || 0) * (x.qty || 1);
      if (w > STORE_MAX[o.tier | 0]) {
        note("Too heavy: " + w + " > " + STORE_MAX[o.tier | 0] + " W.");
        return false;
      }
      x.stored = o.id;
      x.eq = false;
      o.put = "";
      return itemName(x) + " put in (contents " + w + " W, the " + itemName(o) + " weighs " + fl(w / 2) + ")";
    }
  },
  sync(st, o) {
    o.wPlus = fl(
      st.items
        .filter(y => y.stored === o.id)
        .reduce((a, y) => a + (itemProps(BYKEY[y.key], y).w || 0) * (y.qty || 1), 0) / 2
    );
  },
  destroyed(st, o) {
    const L = st.items.filter(y => y.stored === o.id);
    L.forEach(y => {
      delete y.stored;
      y.dropped = true;
    });
    return L.length ? L.map(itemName).join(", ") + " spill out (dropped)" : "";
  }
});
// Hyperspace Cube: like Extra Storage, with no limit: stored Items weigh nothing and can't be Targeted; 1 AP to put one in or take
// it out (itemOut); destroyed, what is inside is trapped until it is repaired
const REPAIR_TOOL = {
  "Sewing Kit": { trait: "Handyman", cloth: c => !/Armor|Environmental/.test((c.layer || "") + " " + (c.name || "")) },
  "Crazy Glue": {
    trait: "Handyman",
    item: e => /^Accessories|Ordinary|Something/.test(e.s || "") || e.g === "Pacification Equipment"
  },
  "Machinist’s Hammer": {
    trait: "Blacksmith",
    cloth: c => /Armor|Environmental/.test((c.layer || "") + " " + (c.name || "")),
    item: e => /Shields|Weapons/.test(e.s || "")
  },
  "Universal Screwdriver": { trait: "Tinker", item: e => /High Tech/.test(e.s || "") }
};
const repairTargets = (st, n) => {
  const R = REPAIR_TOOL[n],
    L = [];
  if (R.item)
    st.items.forEach(x => {
      const e = BYKEY[x.key],
        mx = e && itemProps(e, x).od;
      if (e && mx && R.item(e) && (x.od ?? mx) < mx)
        L.push(["i:" + x.id, itemName(x) + " " + (x.od ?? mx) + "/" + mx, mx - (x.od ?? mx)]);
    });
  if (R.cloth)
    (st.clothes || []).forEach(c => {
      if (!R.cloth(c)) return;
      const lost = Object.keys(c.parts || {}).reduce((a, p) => a + Math.max(0, effMax(c, p) - effCd(c, p)), 0);
      if (lost > 0) L.push(["c:" + c.id, c.name + " (−" + lost + " CD)", lost]);
    });
  return L;
};
const repairRec = n => ({
  order: 5,
  itemUI: (st, o, i) => {
    const L = repairTargets(st, n);
    return L.length
      ? `<label class="inline">Repair ${sel(`items.${i}.fix`, [["", "—"]].concat(L.map(([v, l, d]) => [v, l + " · " + fl(d / 2) + " Mana"])), o.fix || "", 'style="width:auto"')}</label>`
      : '<span class="tiny muted">nothing it can repair</span>';
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if (inBattle()) {
        note("Repairing with Mana is done during a rest.");
        return false;
      }
      const t = repairTargets(st, n).find(x => x[0] === o.fix);
      if (!t) {
        note("Pick what to repair.");
        return false;
      }
      const cost = fl(t[2] / 2),
        dbl = hasName(st, REPAIR_TOOL[n].trait);
      if (manaHave(st) < cost) {
        note("Needs " + cost + " Mana.");
        return false;
      }
      manaSpend(st, cost);
      if (t[0][0] === "i") {
        const x = st.items.find(y => "i:" + y.id === t[0]),
          mx = itemProps(BYKEY[x.key], x).od;
        x.od = (x.od ?? mx) + t[2] * (dbl ? 2 : 1);
        if (x.broken && x.od > 0) delete x.broken;
      } else {
        const c = st.clothes.find(y => "c:" + y.id === t[0]);
        for (const p in c.parts) {
          const d = Math.max(0, effMax(c, p) - effCd(c, p));
          c.parts[p].cd = effCd(c, p) + d * (dbl ? 2 : 1);
        }
      }
      o.fix = "";
      return (
        n +
        ": " +
        t[1].replace(/ \(.*$/, "") +
        " repaired for " +
        cost +
        " Mana (half)" +
        (dbl ? " · " + REPAIR_TOOL[n].trait + ": restored doubled, past the Max" : "")
      );
    }
  }
});
Object.keys(REPAIR_TOOL).forEach(n => REG(n, repairRec(n)));
REG("Hyperspace Cube", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = st.items.filter(
      x => x !== o && !x.stored && !x.dropped && BYKEY[x.key] && BYKEY[x.key].n !== "Hyperspace Cube"
    );
    const inside = st.items.filter(x => x.stored === o.id);
    const broken = (o.od ?? itemProps(BYKEY[o.key], o).od) <= 0;
    return (
      `<span class="tiny muted">${inside.length ? "holds " + inside.map(x => esc(itemName(x)) + (broken ? "" : ` <button class="sm" data-a="itemOut" data-id="${x.id}" title="Take it out (1 AP in battle)">out</button>`)).join(", ") + (broken ? " (trapped until it is repaired)" : "") : "empty"}</span>` +
      (L.length && !broken
        ? sel(
            `items.${i}.put`,
            [["", "— put in —"]].concat(L.map(x => [x.id, itemName(x)])),
            o.put || "",
            'style="width:auto"'
          )
        : "")
    );
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      if ((o.od ?? itemProps(BYKEY[o.key], o).od) <= 0) {
        note("The Hyperspace Cube is destroyed: repair it first.");
        return false;
      }
      const x = st.items.find(y => y.id === o.put);
      if (!x) {
        note("Pick the item to put in.");
        return false;
      }
      x.stored = o.id;
      x.eq = false;
      o.put = "";
      return itemName(x) + " put in the Hyperspace Cube (weightless, can't be Targeted)";
    }
  },
  sync(st, o) {
    o.wPlus = 0;
  },
  destroyed(st, o) {
    const n = st.items.filter(y => y.stored === o.id).length;
    return n ? n + " item(s) trapped inside until it is repaired" : "";
  }
});
// Dryer: removes Wet
REG("Dryer", {
  order: 5,
  itemUI: (st, o, i) => targetPick(st, o, i),
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const t = useTarget(st, o),
        had = dropStatus(t, ["Wet"]);
      return (had.length ? "Wet removed" : "not Wet") + (t !== st ? " (" + tabName(t) + ")" : "");
    }
  }
});
// Mimikaki: on a willing ally or an opponent whose Evasion is disabled: a Non-Erotic (Animal Ears: Ear) Sensitivity Roll and −10
// Resistance for 1 turn, stacking
const earPickTargets = st =>
  TABS.filter(
    t => t !== st && (isAlly(t, st) || computeFor(t).dice.disabled.has("EVA")) && rangeBetween(st, t) === "Near"
  );
REG("Mimikaki", {
  order: 5,
  itemUI: (st, o, i) => {
    const L = earPickTargets(st);
    return `<label class="inline">On ${sel(`items.${i}.to`, [["", "themself"]].concat(L.map(t => [TAB_ID(t), tabName(t)])), o.to || "", 'style="width:auto"')}</label>`;
  },
  use: {
    cost: { AP: 1 },
    run(st, o) {
      const t = useTarget(st, o);
      if (t !== st && !earPickTargets(st).includes(t)) {
        note("A willing ally, or an opponent whose Evasion is disabled, Near.");
        return false;
      }
      const e = stackFx(
        t,
        "Mimikaki",
        tabName(st),
        "RES",
        -10,
        x => "Resistance " + x.mods.RES + " (Mimikaki, 1 turn)"
      );
      if (e) e.turns = 1;
      const ears = lewdZonesOf(t).some(([k]) => k === "EARS");
      return (
        "Mimikaki: " +
        sensAs(t, ears ? "EARS" : "NE", 0, "Mimikaki") +
        " · Resistance −10 for 1 turn" +
        (t !== st ? " (" + tabName(t) + ")" : "")
      );
    }
  }
});
// Heavy Duty Duct Tape: in battle, 1 ID back on an Item at 0 ID (not a Consumable), or 1 HP on a body part at 0 HP
REG("Heavy Duty Duct Tape", {
  order: 5,
  itemUI: (st, o, i) => {
    const c = computeFor(st),
      L = st.items
        .filter(
          x =>
            x !== o &&
            BYKEY[x.key] &&
            BYKEY[x.key].s !== "Consumable" &&
            itemProps(BYKEY[x.key], x).od &&
            (x.od ?? 1) <= 0
        )
        .map(x => [x.id, itemName(x) + " (0 ID)"])
        .concat(c.parts.filter(p => c.hpOf(p.n) <= 0).map(p => ["part:" + p.n, p.n + " (0 HP)"]));
    return L.length
      ? `<label class="inline">Fix ${sel(`items.${i}.fix`, [["", "—"]].concat(L), o.fix || "", 'style="width:auto"')}</label>`
      : '<span class="tiny muted">nothing at 0</span>';
  },
  use: {
    cost: { AP: 2 },
    run(st, o) {
      const f = o.fix || "";
      if (/^part:/.test(f)) {
        const p = f.slice(5);
        if (computeFor(st).hpOf(p) > 0) return false;
        st.hp[p] = 1;
        o.fix = "";
        return p + " back to 1 HP";
      }
      const x = st.items.find(y => y.id === f);
      if (!x || (x.od ?? 1) > 0) {
        note("Pick something at 0.");
        return false;
      }
      x.od = 1;
      if (x.broken) delete x.broken;
      o.fix = "";
      return itemName(x) + " back to 1 ID";
    }
  }
});
// Brush (2 AP, on themself or an ally): removes Frizzled; Mana Porosity and Fluffy MR doubled for 20 turns; brushing Animal Ears and
// Tails brings their Sensitivity Rolls
REG("Brush", {
  order: 5,
  itemUI: (st, o, i) => targetPick(st, o, i),
  use: {
    cost: { AP: 2 },
    run(st, o) {
      const t = useTarget(st, o),
        out = [];
      const fz = fxNamed(t, "Frizzled");
      if (fz) {
        fxEnd(t, fz, "Brush");
        out.push("Frizzled removed");
      }
      // Mana Porosity (Hair MR) and Fluffy (Prehensile Tail, MR): their MR added again for 20 turns
      const tc = computeFor(t),
        mods = {};
      ["MR", "HAIRMR"].forEach(k => {
        const v = (tc.g(k).list || [])
          .filter(c => c.op === "+" && /Mana Porosity|Fluffy/.test(c.src || ""))
          .reduce((a, c) => a + (+c.v || 0), 0);
        if (v) mods[k] = v;
      });
      if (Object.keys(mods).length) {
        addEffect(t, {
          name: "Brushed",
          src: tabName(st),
          unique: 1,
          turns: 20,
          mods,
          note: "Mana Porosity / Fluffy MR doubled"
        });
        out.push("Mana Porosity / Fluffy MR doubled for 20 turns");
      }
      const Z = lewdZonesOf(t).map(([k]) => k);
      if (Z.includes("EARS")) out.push(sensAs(t, "EARS", 0, "Brush"));
      if (Z.includes("TAIL")) out.push(sensAs(t, "TAIL", 0, "Brush"));
      return (
        "Brush" + (t !== st ? " (" + tabName(t) + ")" : "") + ": " + (out.length ? out.join(" · ") : "nothing to fix")
      );
    }
  }
});
// Yoni Egg: inserted (equipped) in the Pussy, MR doubled; dropped on an Orgasm or Ejaculation while the Pussy is Exposed
REG("Yoni Egg", {
  order: 5,
  mods(st, o) {
    if (o.eq && !o.dropped && /Pussy|Both/.test(st.id.genitals || "")) return [["MR*", 2, "Yoni Egg"]];
  },
  sensResult(st, o, total) {
    if (!o.eq || o.dropped || total < 56 || zoneCovered(st, "P")) return;
    o.eq = false;
    o.dropped = true;
    return "Yoni Egg dropped (Orgasm with the Pussy Exposed)";
  }
});
// Onaholes (held, Initiated By Violate; Using on the roll panel): the model chosen on the item changes the Violate it makes
const ONA_MODELS = {
  "Pussy Onahole": ["Tight", "Adjustable Suckage", "Pleasure Bumps", "Soft"],
  "Mouth Onahole": ["Living Tongue", "Super Suckage", "Warm", "Lubricated"],
  "Ass Onahole": ["Extra Thick", "Fuckable Cheeks", "Gripping", "Irresistibly Tight"]
};
const onaRec = n => ({
  order: 5,
  itemUI: (st, o, i) =>
    `<label class="inline">Model ${sel(
      `items.${i}.model`,
      ONA_MODELS[n].map(m => [m, m]),
      o.model || ONA_MODELS[n][0],
      'style="width:auto"'
    )}</label>`,
  sync(st, o) {
    if (n === "Ass Onahole") o.odMax = (o.model || ONA_MODELS[n][0]) === "Extra Thick" ? 30 : undefined;
  },
  send(st, o, P) {
    if (!(P.pe && P.pe.id === o.id && P.type === "VIO")) return;
    const m = o.model || ONA_MODELS[n][0];
    if (m === "Tight") P.sensBonus = (P.sensBonus | 0) + 10;
    else if (m === "Pleasure Bumps" || m === "Warm" || m === "Gripping") P.ppX = (P.ppX || 1) * 2;
    else if (m === "Soft") {
      P.manaX = 2;
      P.noSexDmg = 1;
    } else if (m === "Living Tongue") P.doubleSens = 1;
    else if (m === "Super Suckage") P.noRefr = 1;
    P.label += " (" + m + ")";
  }
});
Object.keys(ONA_MODELS).forEach(n => REG(n, onaRec(n)));
REG("Suction Cups", {
  order: 5,
  itemUI: (st, o, i) => `<span class="tiny muted">${o.attached ? "attached" : "detached"}</span>`,
  use: {
    cost: { AP: 2 },
    run(st, o) {
      if (o.attached) {
        o.attached = 0;
        return "Suction Cups detached";
      }
      if (zoneCovered(st, "N")) {
        note("The Nipples must be Exposed.");
        return false;
      }
      o.attached = 1;
      return "Suction Cups attached: Milk is collected";
    }
  },
  milkStore(st, o, n, src) {
    if (!o.attached || !itemActive(o)) return;
    mjGain(st, n, src);
    return n + " MJ through the Suction Cups";
  },
  itemHit(T, o, A, p) {
    if (p.type !== "GRA" || !o.attached) return;
    o.attached = 0;
    const pS = ST,
      pC = C;
    ST = T;
    C = compute(T);
    const s = sensAs(T, "N", 0, "Suction Cups pulled off");
    ST = pS;
    C = pC;
    return { done: 1, txt: "Suction Cups detached · " + s };
  }
});
REG("Adhesive Bandages", {
  order: 5,
  item: MED,
  // worn on a body part: its Bleed is negated if it does 10 or less (it can be inflicted again)
  equip(st, o) {
    const b = st.status.find(s => s.name === "Bleed" && (!o.slot || !s.part || s.part === o.slot));
    if (!b) return "";
    if ((b.dmg | 0) > 10) return "Bleed too heavy (" + b.dmg + " > 10): not negated";
    st.status = st.status.filter(s => s !== b);
    return "Bleed" + (b.part ? " on " + b.part : "") + " negated";
  }
});
REG("Adhesive Surgical Tape", {
  item: MED,
  note: "Worn: Compression Wrap and Rolled Gauze last through Short Rests (their records check for it); protecting dressings from being removed or targeted is rule text."
});
REG("Compression Wrap", {
  order: 5,
  item: MED,
  // worn: Broken is negated while it is on (unusable after the next rest)
  equip(st, o) {
    return dropStatus(st, ["Broken"]).length ? "Broken negated" : "";
  },
  turnStart(st, o, notes) {
    if (dropStatus(st, ["Broken"]).length) notes.push("Compression Wrap: Broken negated");
  },
  rest(st, o, kind) {
    if (kind === "short" && hasItem(st, "Adhesive Surgical Tape"))
      return "Compression Wrap kept (Adhesive Surgical Tape)";
    const i = st.items.indexOf(o);
    if (i >= 0) st.items.splice(i, 1);
    return "Compression Wrap: used up (rest)";
  }
});
REG("Rolled Gauze", {
  order: 5,
  orders: { damaged: 20.03 },
  item: MED,
  // worn: Bleed negated; lost after three Direct Damage hits on its body part or any rest (HP doubling is rule text)
  equip(st, o) {
    o.hits = 0;
    return dropStatus(st, ["Bleed"]).length ? "Bleed negated" : "";
  },
  damaged(st, o, r, p, part) {
    if (o.slot && part !== o.slot) return r;
    o.hits = (o.hits | 0) + 1;
    if (o.hits >= 3) {
      const i = st.items.indexOf(o);
      if (i >= 0) st.items.splice(i, 1);
      r.txt = (r.txt || "") + " · Rolled Gauze falls off (3 hits)";
    }
    return r;
  },
  rest(st, o, kind) {
    if (kind === "short" && hasItem(st, "Adhesive Surgical Tape")) return "Rolled Gauze kept (Adhesive Surgical Tape)";
    const i = st.items.indexOf(o);
    if (i >= 0) st.items.splice(i, 1);
    return "Rolled Gauze: used up (rest)";
  }
});
REG("Povidone-Iodine Wipe", {
  item: MED,
  use: {
    cost: { AP: 1 },
    consume: 1,
    run(st, o) {
      const t = useTarget(st, o);
      const b = t.status.filter(s => s.name === "Bleed").sort((x, y) => (y.dmg | 0) - (x.dmg | 0))[0];
      if (!b) return "no Bleed to clean";
      b.dmg = Math.min(b.dmg | 0 || 2, 2);
      return tabName(t) + "'s Bleed" + (b.part ? " on " + b.part : "") + " reduced to 2 damage";
    }
  },
  itemUI: (st, o, i) => targetPick(st, o, i)
});
REG("Saline Solution Spray", {
  item: MED,
  // 5 uses: ends one Sustained Spell on the target (any character)
  itemUI: (st, o, i) => {
    const L = TABS.map(t => [t, fxList(t).filter(x => x.sus)]).filter(([, L]) => L.length);
    return (
      `<span class="muted">${usesOf(o, 5)} use(s) left</span>` +
      (L.length
        ? `<label class="inline">End ${sel(
            `items.${i}.spellFx`,
            L.flatMap(([t, F]) => F.map(x => [x.id, x.name + " on " + tabName(t)])),
            o.spellFx || "",
            'style="width:auto"'
          )}</label>`
        : '<span class="muted">no Sustained Spells</span>')
    );
  },
  use: {
    cost: { AP: 1 },
    consume: o => spendUse(o),
    run(st, o) {
      usesOf(o, 5);
      for (const t of TABS) {
        const x = fxList(t).find(f => f.sus && (!o.spellFx || f.id === o.spellFx));
        if (x) {
          fxEnd(t, x, "Saline Solution Spray");
          return x.name + " on " + tabName(t) + " ended";
        }
      }
      note("No Sustained Spell to end.");
      return false;
    }
  }
});
REG("Chlorhexidine Solution Spray", {
  item: MED,
  // 3 uses: removes temporary roll penalties from battle (not Curses') and prevents new ones for 3 turns
  itemUI: (st, o, i) => `<span class="muted">${usesOf(o, 3)} use(s) left</span>` + targetPick(st, o, i),
  use: {
    cost: { AP: 1 },
    consume: o => spendUse(o),
    run(st, o) {
      usesOf(o, 3);
      const t = useTarget(st, o);
      const L = fxList(t).filter(x => NEG_TEMP(x) && !/Curse/i.test(x.src || "") && !x.sus);
      L.forEach(x => removeEffect(t, x.id));
      addEffect(t, {
        name: "Chlorhexidine",
        src: "Chlorhexidine Solution Spray",
        turns: 3,
        flags: { stillness: 1 },
        note: "No new temporary roll penalties"
      });
      return (
        (L.length ? L.length + " penalt" + (L.length > 1 ? "ies" : "y") + " removed" : "nothing to remove") +
        "; no new ones for 3 turns"
      );
    }
  }
});
const QUICK = {
  "Instant Cold Pack": [["Mana Burn", "Flushed"], 0],
  "Instant Heat Pack": [["Frigid", "Chilled"], 0],
  "Lubricating Eye Drops": [["Dazzled"], 3],
  "Oral Rehydration Salts": [["Thirsty"], 1],
  "Petroleum Jelly": [["Brittle", "Petrified"], 5]
};
REG("Quick Treatments", {
  item: MED,
  itemUI: (st, o, i) => {
    const k = o.kind || "Instant Cold Pack",
      n = QUICK[k][1];
    return `<label class="inline">${sel(`items.${i}.kind`, Object.keys(QUICK), k, 'style="width:auto"')}</label>${n ? `<span class="muted">${usesOf(o, n)} use(s) left</span>` : ""}${targetPick(st, o, i)}`;
  },
  use: {
    cost: { AP: 1 },
    consume: o => {
      const n = QUICK[o.kind || "Instant Cold Pack"][1];
      return n ? spendUse(o) : false;
    },
    run(st, o) {
      const k = o.kind || "Instant Cold Pack",
        t = useTarget(st, o);
      if (QUICK[k][1]) usesOf(o, QUICK[k][1]);
      const had = dropStatus(t, QUICK[k][0]);
      return (
        k +
        ": " +
        (had.length ? had.join(", ") + " removed" : "nothing to remove") +
        (t !== st ? " (" + tabName(t) + ")" : "")
      );
    }
  }
});

// ---- Explosives: an Attack special roll with fixed damage by weight; set off early when its carrier takes damage
// the Explosive the roll uses: the one picked on the roll panel (roll.boomId), else the first one carried
const boomOf = st => {
  const L = itemsNamed(st, "Explosive Crash");
  return L.find(o => o.id === st.roll.boomId) || L[0];
};
// Blast Radius (Items, Explosive Crash): Tiny one body part; Small every body part of one character; Medium every character in a
// group, every body part; Large the group and the characters Far from it; Massive everyone
const boomRadius = o =>
  ((tierOf(BYKEY[o.key], o, 2) || [""])[0].match(/^(Tiny|Small|Medium|Large|Massive)/) || [, "Tiny"])[1];
const boomLabel = o =>
  itemName(o) +
  " · " +
  (tierOf(BYKEY[o.key], o, 1) || ["Light"])[0].replace(/ \(.*$/, "") +
  " " +
  boomDmg(o) +
  " · " +
  boomRadius(o) +
  " · " +
  (o.boomKind === "Magical"
    ? "Magical" + (o.boomEl ? " (" + o.boomEl + ")" : "")
    : "Physical" + (o.fxArg ? " (" + o.fxArg + ")" : "")) +
  ((o.qty || 1) > 1 ? " ×" + o.qty : "");
const boomDmg = o => {
  const t = tierOf(BYKEY[o.key], o, 1) || ["(10 dmg)"];
  return +((t[0].match(/(\d+) dmg/) || [])[1] || 10);
};
const boomWide = o => /Medium|Large|Massive/.test((tierOf(BYKEY[o.key], o, 2) || [""])[0]);
REG("Explosive Crash", {
  order: 5,
  proficiency: ["Unaffected by their own Explosives.", "Any Explosive they equip explodes after 1 Turn."],
  // Damage: Physical (one guaranteed Physical Status Effect of choice) or Magical (one Pure or Corrupted Elemental imbued)
  itemUI: (st, o, i) =>
    `<label class="inline">Damage ${sel(
      `items.${i}.boomKind`,
      [
        ["Physical", "Physical"],
        ["Magical", "Magical"]
      ],
      o.boomKind || "Physical",
      'style="width:auto"'
    )}</label>${
      o.boomKind === "Magical"
        ? `<label class="inline">Elemental ${sel(`items.${i}.boomEl`, [["", "— none —"]].concat(Object.keys(IMBUE).map(n => [n, n])), o.boomEl || "", 'style="width:auto"')}</label>`
        : `<label class="inline">Status ${sel(`items.${i}.fxArg`, [["", "— none —"]].concat(Object.keys(STATUS).filter(n => STATUS[n].t === "Physical")), o.fxArg || "", 'style="width:auto"')}</label>`
    }`,
  // the roll panel: which Explosive to throw, when more than one is carried
  orders: { rollUI: 20.01 },
  rollUI(st, o, rtype) {
    const L = itemsNamed(st, "Explosive Crash");
    if (rtype !== "SR:Explosive Crash" || L[0] !== o) return;
    const cur = boomOf(st);
    return `<div><label>Explosive</label>${
      L.length > 1
        ? sel(
            "roll.boomId",
            L.map(x => [x.id, boomLabel(x)]),
            cur ? cur.id : ""
          )
        : `<span class="small">${esc(cur ? boomLabel(cur) : "none carried")}</span>`
    }</div>`;
  },
  // every body part of each character it reaches (Small and bigger)
  send(st, o, P, t, info) {
    if (!(info && info.sr && info.sr.name === "Explosive Crash") || o !== boomOf(st) || !t) return;
    if (boomRadius(o) !== "Tiny") P.multiParts = computeFor(t).parts.map(x => x.n);
  },
  special: {
    roll: "ATT",
    label: "Explosive Crash",
    get aoe() {
      const o = ST && boomOf(ST);
      if (!o) return undefined;
      return { Medium: "group", Large: "groupFar", Massive: "all" }[boomRadius(o)];
    },
    dmg: () => {
      const o = boomOf(ST);
      return o ? boomDmg(o) : 0;
    },
    land: p => {
      const n = p.boomFx;
      if (n && immuneTo(ST, n)) return immuneTxt(ST, n, immuneTo(ST, n));
      if (n && !ST.status.some(s => s.name === n)) {
        ST.status.push({ name: n, turns: (STATUS[n] || {}).turns ?? null });
        return "Explosive: " + n;
      }
    },
    info: () => {
      const o = boomOf(ST) || {};
      return o.boomKind === "Magical"
        ? Object.assign({ boomFx: "", magDmg: 1 }, o.boomEl ? { imbue: [o.boomEl] } : {})
        : { boomFx: o.fxArg || "" };
    },
    after: () => {
      const o = boomOf(ST);
      if (!o) return;
      if ((o.qty || 1) > 1) o.qty--;
      else ST.items.splice(ST.items.indexOf(o), 1);
    }
  },
  // damage to its carrier sets it off: its damage to the carrier (the body part hit, or all of them for the wider blasts);
  // Item Proficiency: proficient, unaffected by their own Explosives; skill issue, an equipped one goes off after 1 turn
  equip(st, o) {
    if (ipState(st).bad.has("Explosive Crash")) o.armed = st.cur.turn;
  },
  turnStart(st, o, notes) {
    if (o.armed == null || st.cur.turn <= o.armed) return;
    delete o.armed;
    const t = REGS["Explosive Crash"].struck(st, o, null, { part: "Main Body" }, 1);
    if (t) notes.push("Skill issue: " + t);
  },
  struck(T, o, A, p, dealt) {
    if (!(dealt > 0)) return;
    const d = ipState(T).pro.has("Explosive Crash") ? 0 : boomDmg(o);
    const i = T.items.indexOf(o);
    if (i >= 0) {
      if ((o.qty || 1) > 1) o.qty--;
      else T.items.splice(i, 1);
    }
    const part = p.part || "Main Body",
      c = computeFor(T);
    if (boomWide(o) || /Small/.test((tierOf(BYKEY[o.key], o, 2) || [""])[0]))
      c.parts.forEach(x => {
        T.hp[x.n] = Math.max(0, c.hpOf(x.n) - d);
      });
    else T.hp[part] = Math.max(0, c.hpOf(part) - d);
    return (
      "Explosive set off early: " +
      d +
      " damage" +
      (boomWide(o)
        ? " to " + tabName(T) + " and everyone in its blast (apply to the others by hand)"
        : " to " + tabName(T))
    );
  }
});

// ---- Special Ammo: its EPD counts only while a Ranged Weapon is equipped; one is used up with each ranged Attack
const rangedHeld = st =>
  (st.items || []).some(
    o => itemActive(o) && itemIs(o, "weapon") && /^Ranged/.test((tierOf(BYKEY[o.key], o, 2) || [""])[0])
  );
REG("Special Ammo", {
  order: 5,
  // loaded into a Ranged Weapon (equipped), it can't be aimed at
  item: { noAim: (st, o) => !!o.eq, loaded: 1 }, // loaded: Equipped to a Ranged Weapon, not held (more.js isAmmo)
  proficiency: [
    "Can unload multiple Ammo equipped to a Weapon from a single Attack.",
    "Each use damages the Weapon by the Ammo's Extra Physical Damage."
  ],
  // its EPD counts while it is loaded in an equipped Ranged Weapon (o.load, more.js ammoLoad)
  tierGate(st, o) {
    return !rangedHeld(st) || !(o.eq && (!o.load || rangedWeapons(st).some(w => w.id === o.load)));
  },
  // proficient: a volley (o.volley Ammo) from one Attack, each adding its EPD
  itemUI: (st, o, i) =>
    ipState(st).pro.has("Special Ammo")
      ? `<label class="inline">Per Attack ${num(`items.${i}.volley`, o.volley || 1, "s", 'min="1"')}</label>`
      : "",
  preRoll(st, o) {
    const n = Math.min(o.volley | 0, o.qty || 1);
    st.temps = st.temps.filter(t => t.name !== "Special Ammo volley");
    if (n > 1 && ipState(st).pro.has("Special Ammo") && (st.roll.type || "") === "ATT" && rangedHeld(st)) {
      st.temps.push({
        id: uid(),
        name: "Special Ammo volley",
        src: "Special Ammo",
        mods: { EPD: ([2, 4, 8, 16, 32][o.tier | 0] || 2) * (n - 1) },
        next: true
      });
      C = compute(st);
    }
  },
  offensiveRoll(st, o, key) {
    if (key !== "ATT" || !rangedHeld(st) || !st.roll.weapon) return;
    const w = st.items.find(x => x.id === st.roll.weapon);
    if (!w || !/^Ranged/.test((tierOf(BYKEY[w.key], w, 2) || [""])[0])) return;
    if (o.load && o.load !== w.id) return; // loaded in another weapon
    const vol = st.temps.some(t => t.name === "Special Ammo volley") ? Math.min(o.volley | 0, o.qty || 1) : 1;
    st.temps = st.temps.filter(t => t.name !== "Special Ammo volley");
    for (let k = 0; k < vol; k++) {
      if ((o.qty || 1) > 1) o.qty--;
      else {
        st.items.splice(st.items.indexOf(o), 1);
        break;
      }
    }
    // Item Proficiency skill issue: the Weapon takes the Ammo's EPD as damage
    let x = "";
    if (ipState(st).bad.has("Special Ammo")) {
      const d = [2, 4, 8, 16, 32][o.tier | 0] || 2,
        mx = itemProps(BYKEY[w.key], w).od;
      if (mx) {
        w.od = Math.max(0, (w.od ?? mx) - d);
        x = " (skill issue: the Weapon −" + d + " OD)";
      }
    }
    return " · Special Ammo used" + (vol > 1 ? " ×" + vol + " (volley)" : "") + x;
  }
});
