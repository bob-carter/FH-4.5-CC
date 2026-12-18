// ======================= TOOL CONVERSION (Soul) =======================
// "Characters can transform captured Opponents into powerful living Tools": the converter owns the Characteristic (its tier is the
// Method); the Opponent being converted carries the state, st.cur.conv = {m: Method, s: Stage 1–6 (6 = a Tool), by: the converter's
// tab, forms: [Tool Forms], hold: Medication's recovery (no advance until the Conversion is gone)}. Each Stage's Penalty (the lower
// ones persist) is one effect on them, rebuilt by tcSync; a Tool has All Offensive, Barrier and Escape Rolls Disabled instead.
// Cures (Heat, Medication, Sanitize; Light, Exonerate, Form Transfer; Electricity, Degaussing, Hacking) are a row under Abilities
// for whoever can perform them; Short Rests lower an Incomplete Conversion one Stage, Long Rests remove it.
const TC_M = ["Parasitization", "Objectification", "Robotification"];
const TC_FORMS = {
  Parasitization: ["Healslut", "Perverse Palladium", "Seedbed"],
  Objectification: ["Healslut", "War Trophy", "Sentient Sex Doll"],
  Robotification: ["War Trophy", "Perverse Palladium", "Battery Bitch"]
};
const TC_ALL = ["Healslut", "War Trophy", "Perverse Palladium", "Seedbed", "Sentient Sex Doll", "Battery Bitch"];
const tcOf = st => (st && st.cur && st.cur.conv) || null;
const tcTool = st => !!tcOf(st) && tcOf(st).s >= 6;
const tcForm = (st, f) => tcTool(st) && (tcOf(st).forms || []).includes(f);
// the converter's Method (the Characteristic's tier)
const tcMethod = st => {
  const o = recOf(st, "Tool Conversion");
  return o && BYKEY[o.key] && BYKEY[o.key].n === "Tool Conversion" ? TC_M[o.tier | 0] || TC_M[0] : "";
};
// the Stage Penalties, the lower Stages' included
function tcFx(c) {
  const s = c.s,
    fx = { mods: {}, dice: {}, dis: [], flags: { tcFx: 1 } },
    say = [];
  if (s >= 6) {
    fx.dis = OFFR.concat(["ESC"]);
    fx.flags.tcTool = 1;
    say.push("a Tool: All Offensive, Barrier and Escape Rolls Disabled");
    if ((c.forms || []).length) say.push("Form: " + c.forms.join(" + "));
    return [fx, say];
  }
  if (c.m === "Parasitization") {
    if (s >= 1) ((fx.flags.tcSens = 1), say.push("Sensitivity Damage and Mana Loss doubled"));
    if (s >= 2) ((fx.mods["PD/"] = 2), (fx.mods["SD/"] = 2), say.push("Physical and Spell Damage halved"));
    if (s >= 3)
      (["EVA", "ESC", "STR"].forEach(k => (fx.dice[k] = 10)), say.push("Evasion, Escape and Struggle on d10"));
    if (s >= 4) ((fx.dice.OFF = 10), say.push("Offensive Rolls on d10"));
    if (s >= 5) ((fx.flags.tcAP1 = 1), say.push("AP reduced to 1"));
  } else if (c.m === "Objectification") {
    if (s >= 1) ((fx.flags.tcMove = 1), say.push("Movement AP doubled"));
    if (s >= 2) ((fx.flags.tcOffAP = 1), say.push("Offensive Roll AP doubled"));
    if (s >= 3) ((fx.flags.tcTraitAP = 1), say.push("1 AP to use a Trait"));
    if (s >= 4) ((fx.flags.rxAP = ["EVA", "ESC"]), say.push("1 AP for Evasion and Escape Rolls"));
    if (s >= 5) ((fx.flags.rxAP = ["EVA", "ESC", "STR", "RES"]), say.push("and for Struggle and Resistance Rolls"));
  } else {
    const f = Math.max(0, 1 - 0.2 * s);
    fx.mods["MM*"] = f;
    fx.mods["MR*"] = f;
    say.push("Max MM and MR −" + 20 * s + "%");
  }
  return [fx, say];
}
function tcSync(st) {
  const c = tcOf(st),
    old = fxList(st).find(e => e.flags && e.flags.tcFx);
  if (!c) {
    if (old) removeEffect(st, old.id);
    return;
  }
  const [fx, say] = tcFx(c),
    name = c.s >= 6 ? "Tool (" + c.m + ")" : c.m + ": Stage " + c.s,
    note = say.join(" · ") + (c.hold ? " · recovering: can't advance" : "");
  if (old) Object.assign(old, fx, { name, note });
  else addEffect(st, Object.assign({ name, src: "Tool Conversion", note }, fx));
}
// Robotification: "Characters with Dedicated Warrior or Mundane are Immune. Likewise, Characters with 0 or Negative MR are Immune."
const tcImmune = (t, m) =>
  m === "Robotification" &&
  (hasName(t, "Dedicated Warrior") || hasName(t, "Mundane") || (computeFor(t).stats.MR | 0) <= 0);
// one exchange (A converting t with Method m): t advances a Stage
function tcAdvance(A, t, m, how) {
  if (!t || t === A || isAlly(t, A) || !m) return "";
  const c = tcOf(t);
  if (c && c.m !== m) return ""; // "Once Conversation has been started by one, the Opponent becomes Immune to the remaining two"
  if (!c && tcImmune(t, m)) return " · " + tabName(t) + " is immune to Robotification";
  // Ivermectin "Prevents and Removes Parasitization" (the Effect Chart): no advance while its effect lasts
  if (m === "Parasitization" && fxFlag(t, "paraBlock"))
    return " · " + tabName(t) + ": Ivermectin, the Parasitization can't advance";
  if (c && (c.s >= 6 || c.hold))
    return c.hold ? " · " + tabName(t) + ": recovering, the Parasitization can't advance" : "";
  const n = c ? c.s + 1 : 1;
  t.cur.conv = Object.assign(c || { m, by: TAB_ID(A), forms: [] }, { s: n });
  tcSync(t);
  if (n >= 6) {
    tcFormAsk(A, t);
    return " · " + m + " (" + how + "): " + tabName(t) + " is Converted into a Tool";
  }
  return " · " + m + " (" + how + "): " + tabName(t) + " to Stage " + n;
}
// the Forms the converter can give: the Method's (Refined Gold / Resonate: Any Tool Form regardless of the Method). Up to Two,
// "as long as Both Forms can be achieved with the Same Method"
const tcFormsFor = (A, m) => (resOn(A, "Tool Conversion") ? TC_ALL : TC_FORMS[m] || []);
function tcCombos(A, t) {
  const c = tcOf(t),
    L = tcFormsFor(A, c.m),
    out = L.map(f => [f]);
  L.forEach((a, i) =>
    L.slice(i + 1).forEach(b => {
      if (resOn(A, "Tool Conversion") || TC_M.some(m => TC_FORMS[m].includes(a) && TC_FORMS[m].includes(b)))
        out.push([a, b]);
    })
  );
  return out;
}
function tcFormAsk(A, t) {
  if (A !== ST && !TABS.includes(A)) return;
  (A.prompts = A.prompts || []).push({
    id: uid(),
    title: "Tool Conversion: " + tabName(t),
    text: "Pick their Tool Form (up to Two Forms of the same Method).",
    btns: tcCombos(A, t)
      .map(f => ({ label: f.join(" + "), fn: "tcForms", arg: TAB_ID(t) + "|" + f.join("|") }))
      .concat([{ label: "Later (the Abilities row)", fn: "none" }])
  });
}
// ---- the converter's exchanges
function tcLanded(st, o, T, p) {
  const m = tcMethod(st);
  if (!T || !p) return "";
  if (
    m === "Robotification" &&
    ((p.type === "ATT" && !/^SPELL/.test(p.type) && !p.spell) || ["LEW", "VIO"].includes(p.type))
  )
    return tcAdvance(st, T, m, "Nanomachines");
  if (m === "Objectification" && p.type === "CUR") return tcAdvance(st, T, m, "Curse Roll");
  return "";
}
// Parasitization: "Having their Pussy Juices swallowed when making a Lewd Roll against Oral during an Orgasm" (their own Lewd
// Roll with the Pussy at the Oral zone) and "Orgasming while having a Cock or Tentacle inside their Pussy" (whoever is inside)
function tcOrgasm(st) {
  if (tcMethod(st) !== "Parasitization") return "";
  const out = [];
  const b = (st.penBy || {}).Pussy;
  if (b && (st.pen.Pussy | 0) > 0) out.push(tcAdvance(st, tabOf(b.by), "Parasitization", "Orgasm with them inside"));
  const R = st.roll || {};
  if (R.type === "LEW" && R.using === "Pussy" && /^O/.test(R.vsZone || ""))
    (typeof rollTargets === "function" ? rollTargets() : []).forEach(t =>
      out.push(tcAdvance(st, t, "Parasitization", "Pussy Juices swallowed"))
    );
  return out.join("");
}
// ---- Rests: "A Successful Short Rest will Lower them by One Stage. If done on Stage 1, this will Cancel the Conversion. A Long
// Rest will Completely Remove the Conversion." (an Incomplete one only)
function tcRest(st, kind) {
  const c = tcOf(st);
  if (!c || c.s >= 6) return "";
  if (/Long/i.test(kind) || c.s <= 1) {
    delete st.cur.conv;
    tcSync(st);
    return c.m + " removed";
  }
  c.s--;
  tcSync(st);
  return c.m + " lowered to Stage " + c.s;
}
// ---- the cures ("These cures can be used during an Incomplete Conversion as well")
function tcClear(t, how) {
  const c = tcOf(t);
  if (!c) return "";
  delete t.cur.conv;
  tcSync(t);
  return tabName(t) + ": " + (c.s >= 6 ? "Tool Form" : c.m) + " removed (" + how + ")";
}
// Medication (Ivermectin, the Anti-Parasite Concoction): a Tool goes back to Stage 4 and recovers (can't advance); an Incomplete
// Conversion drops Two Stages
function tcMedicate(t, how) {
  const c = tcOf(t);
  if (!c || c.m !== "Parasitization") return "";
  if (c.s >= 6) {
    Object.assign(c, { s: 4, hold: 1, forms: [] });
    tcSync(t);
    return " · " + tabName(t) + ": back to Stage 4 Parasitization, recovering (" + how + ")";
  }
  if (c.s <= 2) return " · " + tcClear(t, how);
  c.s -= 2;
  tcSync(t);
  return " · " + tabName(t) + ": Parasitization down to Stage " + c.s + " (" + how + ")";
}
// Elemental Immunity or Absorption against el
const tcElemSafe = (t, el) => {
  const L = regFire("elemTaken", t, el, { imbue: [el] }).filter(v => v && (v.x != null || v.up));
  return L.length > 0 && elemCombine(L).f === 0;
};
// owning an Elemental (Pure or Corrupted; Sacratus and Malignus have one form)
const tcElem = (st, el) => hasName(st, el) || hasName(st, el + ": Pure") || hasName(st, el + ": Corrupted");
const tcOwnsTrait = (st, g) => st.traits.some(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].g === g);
// [key, label, AP, need a Method, fn(t)]
const TC_CURES = [
  [
    "heat",
    "Heat (Incendium, d100)",
    2,
    "Parasitization",
    st => tcElem(st, "Incendium"),
    t => {
      if (ST.cur.tcHeat === ST.cur.turn) return "Heat: once per Turn";
      ST.cur.tcHeat = ST.cur.turn;
      const r = rnd(100);
      if (r <= 40) return "Heat d100 = " + r + ": the Parasites survive";
      let x = "Heat d100 = " + r + ": " + tcClear(t, "Heat");
      if (r > 60) {
        if (tcElemSafe(t, "Incendium")) x += " · no Damage (Incendium Immunity / Absorption)";
        else {
          const tC = computeFor(t),
            d = fl(tC.maxOf("Main Body") / 2);
          t.hp["Main Body"] = Math.max(0, tC.hpOf("Main Body") - d);
          x += " · Main Body −" + d;
        }
      }
      return x;
    }
  ],
  [
    "conc",
    "Anti-Parasite Concoction (Apothecary; the Host just Orgasmed)",
    0,
    "Parasitization",
    st => hasName(st, "Apothecary"),
    t => {
      if (!t.cur.orgFresh) return "Needs fresh Sexual Fluids: the Host must have Orgasmed just now";
      delete t.cur.orgFresh;
      return tcMedicate(t, "Anti-Parasite Concoction").replace(/^ · /, "");
    }
  ],
  [
    "san",
    "Sanitize (a Sanitization Trait)",
    1,
    "Parasitization",
    st => tcOwnsTrait(st, "Sanitization"),
    t => {
      let x = tcClear(t, "Sanitize");
      if (t.cur.ate || unholy(t)) {
        addEffect(t, {
          name: "Nausea (Sanitize)",
          src: "Sanitize",
          turns: 5,
          mods: { "ALL/": 2 },
          note: "Extreme nausea and dizziness: All Rolls Halved"
        });
        x += " · nausea for 5 Turns (All Rolls Halved)";
      }
      return x;
    }
  ],
  [
    "light",
    "Light (Sacratus)",
    2,
    "Objectification",
    st => tcElem(st, "Sacratus"),
    t => {
      let x = tcClear(t, "Light");
      const k = computeFor(t).corr | 0;
      if (k > 0) {
        const tC = computeFor(t);
        tC.parts.forEach(p => (t.hp[p.n] = Math.max(0, tC.hpOf(p.n) - k)));
        x += " · burning: −" + k + " HP to All Body Parts (Positive Corruption)";
      }
      return x;
    }
  ],
  [
    "xfer",
    "Form Transfer (Malignus): onto the Target, after 1 Turn without Damage",
    1,
    "Objectification",
    st => tcElem(st, "Malignus"),
    (t, u) => {
      if (!u || u === t || tcOf(u)) return "Pick someone else to receive it (with no Conversion of their own)";
      ST.cur.tcXfer = { from: TAB_ID(t), to: TAB_ID(u), turn: ST.cur.turn };
      return (
        "Form Transfer begun: " +
        tabName(t) +
        " → " +
        tabName(u) +
        " (complete if " +
        tabName(ST) +
        " lasts 1 Turn without Damage)"
      );
    }
  ],
  [
    "zap",
    "Electricity (Fulgur, d100 against their Struggle)",
    2,
    "Robotification",
    st => tcElem(st, "Fulgur"),
    t => {
      if (tcElemSafe(t, "Fulgur")) return tcClear(t, "Electricity; no Roll: Fulgur Immunity / Absorption");
      const tC = computeFor(t),
        r = rnd(100),
        d = tC.dice.STR | 0,
        s = d && !tC.dice.disabled.has("STR") ? rnd(d) + ((tC.rolls.STR || {}).add | 0) : 0;
      let x = "Electricity d100 = " + r + " vs Struggle " + s + ": " + tcClear(t, "Electricity");
      if (s < r) {
        t.hp.Head = 0;
        if (!immuneTo(t, "Paralyzed"))
          t.status.push({ name: "Paralyzed", turns: (STATUS.Paralyzed || {}).turns ?? null });
        x += " · Paralyzed, Head to 0 HP";
      }
      return x;
    }
  ],
  [
    "hack",
    "Hacking (a Tech Savvy Trait): Shut Down for 1 Turn",
    1,
    "Robotification",
    st => tcOwnsTrait(st, "Tech Savvy"),
    t => {
      addEffect(t, {
        name: "Shut Down (Hacking)",
        src: "Hacking",
        turns: 1,
        dis: ROLLS.slice(),
        flags: { noAct: 1 },
        note: "No Actions for 1 Turn"
      });
      return tcClear(t, "Hacking") + " · Shut Down for 1 Turn";
    }
  ]
];
// the converted characters within reach of a cure, and what ST can do now: [key, label, AP, fn]
function tcActs(st) {
  const out = [],
    conv = TABS.filter(t => tcOf(t));
  if (!conv.length) return out;
  TC_CURES.forEach(([k, l, ap, m, can, fn]) => {
    if (!can(st)) return;
    conv
      .filter(t => tcOf(t).m === m)
      .forEach(t =>
        out.push([
          k + ":" + TAB_ID(t),
          l.replace(/^(\w+( \w+)?)/, "$1 on " + tabName(t)),
          ap,
          u => fn(t, u),
          k === "xfer"
        ])
      );
  });
  // the converter: choosing the Form of a Tool of theirs
  conv
    .filter(t => tcTool(t) && tcOf(t).by === TAB_ID(st) && !(tcOf(t).forms || []).length)
    .forEach(t =>
      tcCombos(st, t).forEach(f =>
        out.push([
          "form:" + TAB_ID(t) + ":" + f.join("+"),
          tabName(t) + "'s Tool Form: " + f.join(" + "),
          0,
          () => tcSetForms(t, f)
        ])
      )
    );
  return out;
}
function tcSetForms(t, f) {
  const c = tcOf(t);
  if (!c || c.s < 6) return "";
  c.forms = f.slice(0, 2);
  tcSync(t);
  return tabName(t) + " becomes a " + c.forms.join(" + ");
}
const TC_ABILITY = {
  name: "Tool Conversion",
  open: () => tcActs(ST).length > 0,
  shown: () => tcActs(ST).length > 0,
  ui: () => {
    const L = tcActs(ST),
      xf = L.some(x => x[4]);
    return (
      sel(
        "",
        L.map(x => [x[0], x[1] + " (" + x[2] + " AP)"]),
        "",
        'class="abil-in" data-in="k" style="width:auto"'
      ) +
      (xf
        ? pickTab(
            TABS.filter(t => t !== ST),
            "who receives a Form Transfer"
          )
        : "")
    );
  },
  use: i => {
    const x = tcActs(ST).find(a => a[0] === i.k);
    if (!x) return false;
    const ap = inBattle() && auto("abilityCost") ? x[2] : 0;
    if (ST.cur.ap < ap) {
      note("Needs " + ap + " AP.");
      return false;
    }
    if (ap) ST.cur.ap -= ap;
    return x[3](tabOf(i.t)) + (ap ? " (" + ap + " AP)" : "");
  }
};
// Form Transfer: completes at the start of the initiator's next Turn unless they took Damage (a hurt call ends it)
function tcTurnStart(st, notes) {
  const x = st.cur.tcXfer;
  if (x && x.turn !== st.cur.turn) {
    delete st.cur.tcXfer;
    const t = tabOf(x.from),
      u = tabOf(x.to);
    if (t && u && tcOf(t) && !tcOf(u)) {
      u.cur.conv = tcOf(t);
      delete t.cur.conv;
      tcSync(t);
      tcSync(u);
      notes.push("Form Transfer: " + tabName(t) + "'s Conversion is now on " + tabName(u));
    }
  }
  // Degaussing: "A Charge must be placed onto the Tool and allowed to Remain for 3 Consecutive Turns without being Removed"
  const c = tcOf(st);
  if (c && c.m === "Robotification") {
    if (charged(st)) {
      st.cur.tcDeg = (st.cur.tcDeg | 0) + 1;
      if (st.cur.tcDeg >= 3) {
        delete st.cur.tcDeg;
        notes.push(tcClear(st, "Degaussing: a Charge for 3 Consecutive Turns"));
      }
    } else delete st.cur.tcDeg;
  }
}
function tcHurt(st, p, part, d) {
  if (st.cur.tcXfer && d > 0) {
    delete st.cur.tcXfer;
    return "Form Transfer broken (Damage taken)";
  }
}
// the AP the Stage Penalties add
function tcAPCost(st, w, spell, ts) {
  if (fxFlag(st, "tcOffAP") && !spell && OFFR.includes(st.roll.type)) w *= 2;
  if (fxFlag(st, "tcTraitAP") && ts && ts.e && ["Physical", "Magic", "BCTrait"].includes(ts.e.b)) w = Math.max(w, 1);
  return w;
}
REG("Tool Conversion", {
  order: 40,
  orders: { "always.sync": 40, "always.turnStart": 40 },
  ability: TC_ABILITY,
  landed: tcLanded,
  cumInto: (st, o, t, hole) =>
    tcMethod(st) === "Parasitization"
      ? tcAdvance(st, t, "Parasitization", "Ejaculation, " + hole).replace(/^ · /, "")
      : "",
  feedMilk: (st, o, t) =>
    tcMethod(st) === "Parasitization" ? tcAdvance(st, t, "Parasitization", "Milk").replace(/^ · /, "") : "",
  orgasmed: st => tcOrgasm(st).replace(/^ · /, ""),
  prompts: {
    tcForms(a) {
      const [tid, ...f] = String(a).split("|"),
        t = tabOf(tid);
      if (t) log("Tool Conversion", tcSetForms(t, f));
      commit();
    }
  },
  always: {
    sync: tcSync,
    turnStart: tcTurnStart,
    hurt: tcHurt,
    rest: (st, kind) => {
      delete st.cur.ate;
      return tcRest(st, kind) || undefined;
    },
    orgasmed: st => {
      if (tcOf(st) && tcOf(st).m === "Parasitization") st.cur.orgFresh = 1; // fresh Sexual Fluids until their Turn ends (the Anti-Parasite Concoction)
    },
    turnEnd: st => {
      if (st.cur.orgFresh) delete st.cur.orgFresh;
    },
    apCost: tcAPCost,
    moveCost: (st, w) => (fxFlag(st, "tcMove") ? w * 2 : w),
    caps: (st, C0) => {
      if (fxFlag(st, "tcAP1")) C0.stats.AP = Math.min(C0.stats.AP | 0, 1);
    },
    dice: (st, D) => {
      if (fxFlag(st, "tcTool") && D.BAR) {
        D.BAR = 0;
        D.why.tcTool = "a Tool: Barrier Rolls Disabled";
      }
    }
  }
});
