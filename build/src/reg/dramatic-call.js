// ======================= DRAMATIC CALL (Soul Characteristic: Koinos Kosmos) =======================
// Energized Actions: a Chosen Action (rolls and / or one Trait), Extra Effects (up to 100 Points) and a Technique Name.
//   st.cur.dc    [{id, name, on: 1 on the Call List, rolls: ["ATT", …], trait: Trait key, hp, mm, pp, ap, mods: {EVA: -2},
//                 mana, cd (Magic Trait), phys: "pose" | "ded", noPose, curse: "nb" | "again"}]
//   st.cur.dcOn  {id, until}: the announced Passive Trait · st.cur.dcLock: a Battle was fought since the last Rest
// A roll is Energized with a pick beside it (roll.dc), a Reactionary Roll with its button on the incoming roll, a Trait by itself:
// "said Trait must be used in place of its Non-Energized Version". A Passive Energized Trait is switched off (o.on, o.dcZ) until announced.
const DC_ROLLS = [
  ["ATT", "Attack", 0],
  ["LEW", "Lewd", 0],
  ["CUR", "Curse", 0],
  ["GRA", "Grapple", 0],
  ["VIO", "Violate", 0],
  ["EVA", "Evasion", 1],
  ["ESC", "Escape", 1],
  ["STR", "Struggle", 1],
  ["RES", "Resistance", 1],
  ["SHD", "Shield", 1],
  ["DNEG", "Damage Negation", 1]
];
const DC_MAIN = [
  ["hp", "Damage", "1 HP & CD", 5, 0],
  ["mm", "Mana Damage", "10 Mana", 5, 0],
  ["pp", "PP", "±10", 5, 1],
  ["ap", "AP (1 Turn)", "±1", 75, 1]
];
const DC_MODS = [
  ["ATT", "Attack", 10],
  ["LEW", "Lewd", 10],
  ["CUR", "Curse", 10],
  ["GRA", "Grapple", 10],
  ["VIO", "Violate", 10],
  ["EVA", "Evasion", 10],
  ["BAR", "Barrier", 10],
  ["ESC", "Escape", 10],
  ["STR", "Struggle", 10],
  ["RES", "Resistance", 10],
  ["SEN", "Sensitivity", 10],
  ["CHA", "Chastity Barrier", 5],
  ["SHD", "Shield", 5],
  ["DNEG", "Damage Negation", 5]
];
const DC_MAX = 100;
const DC_CAT = { Lowly: 3, Monstrous: 4, Devil: 5, Fiend: 6, Lord: 7 };
// the kinds of Trait that can be Energized: Magic, Physical, Curse
const dcKind = e =>
  !e ? "" : e.b === "Magic" || e.b === "Physical" ? e.b : e.b === "BCTrait" && e.g === "Curse Traits" ? "Curse" : "";
// a Trait with nothing to use: its powers have to be announced
const dcPassive = e => {
  const m = (e && e.meta) || "";
  return !!e && (/\bPassive\b/.test(m) ? !/\b[1-9]\d* AP\b/.test(m) : !/\b(Active|Action|Spell)\b/.test(m));
};
function dcClean(x) {
  const e = BYKEY[x.trait],
    k = dcKind(e),
    n = (v, lo, hi) => Math.max(lo, Math.min(hi, v | 0)),
    a = {
      id: x.id || uid(),
      name: String(x.name || "")
        .replace(/[<>]/g, "")
        .trim()
        .slice(0, 60),
      rolls: DC_ROLLS.map(r => r[0]).filter(r => (Array.isArray(x.rolls) ? x.rolls.includes(r) : (x.rolls || {})[r])),
      trait: k ? x.trait : "",
      mods: {}
    };
  DC_MAIN.forEach(([q, , , , neg]) => (a[q] = n(x[q], neg ? -20 : 0, 20)));
  DC_MODS.forEach(([q]) => {
    const v = n((x.mods || {})[q], -20, 20);
    if (v) a.mods[q] = v;
  });
  if (x.on) a.on = 1;
  if (k === "Magic") {
    a.mana = n(x.mana, 0, 5);
    a.cd = n(x.cd, 0, 2);
  }
  if (k === "Physical" && ["pose", "ded"].includes(x.phys)) a.phys = x.phys;
  if (k === "Curse" && ["nb", "again"].includes(x.curse)) a.curse = x.curse;
  if (x.noPose) a.noPose = 1;
  return a;
}
const dcPoints = a =>
  DC_MAIN.reduce((s, [q, , , c]) => s + Math.abs(a[q] | 0) * c, 0) +
  DC_MODS.reduce((s, [q, , c]) => s + Math.abs((a.mods || {})[q] | 0) * c, 0) +
  (a.mana | 0) * 20 +
  (a.cd | 0) * 40 +
  ({ pose: 20, ded: 40 }[a.phys] || 0) +
  ({ nb: 20, again: 40 }[a.curse] || 0);
const dcLive = st => !!(st && st.cur && regRule(st, "dramatic"));
function dcMax(st) {
  if (endowOn(st, "Dramatic Call")) return Infinity; // Endow: "No Call List limit"
  return (
    (st.id.type === "Enemy" ? DC_CAT[st.enemy.cat] || 3 : 3 + fl((st.lvl | 0) / 3)) +
    (masteryOn(st, "Dramatic Call") ? 1 : 0)
  );
}
const dcAll = st => (st && st.cur && st.cur.dc) || [];
const dcList = st =>
  dcAll(st).length && dcLive(st)
    ? dcAll(st)
        .filter(a => a.on)
        .slice(0, dcMax(st))
    : [];
const dcTrait = (st, e) => (e && dcAll(st).length ? dcList(st).find(a => a.trait && a.trait === e.key) || null : null);
const dcTraitN = (st, n) => dcList(st).find(a => a.trait && BYKEY[a.trait] && BYKEY[a.trait].n === n) || null;
const dcRollsFor = (st, k) => dcList(st).filter(a => a.rolls.includes(k));
const dcAwake = (st, a) => !!st.cur.dcOn && st.cur.dcOn.id === a.id && st.cur.dcOn.until > st.cur.turn;
// the Technique Name has to be shouted
function dcMute(st) {
  return (st.pen.Oral | 0) > 0
    ? "their Mouth is being Penetrated"
    : gagged(st)
      ? "gagged"
      : fxFlag(st, "silenced")
        ? "under Silence"
        : "";
}
const dcMuteTxt = (st, a) => (dcMute(st) ? "“" + a.name + "” can't be shouted: " + dcMute(st) : "");
// why an Energized Trait can't be used now (reg/shared.js metaBlock)
const dcStop = (st, e) => {
  const a = dcTrait(st, e);
  return a ? dcMuteTxt(st, a) : "";
};
// Dedicated: "use the upgraded Dedicated Warrior Version of Trait without the need of the Characteristic" (reg/styles.js formTraits)
const dcDed = st =>
  dcList(st)
    .filter(a => a.phys === "ded" && a.trait && BYKEY[a.trait])
    .map(a => BYKEY[a.trait]);
// Magic: Reduced Mana Cost, −20% each · Sustained Cooldown Reduced
const dcManaCut = (st, e, v) => {
  const a = v > 0 && dcTrait(st, e);
  return a && a.mana ? fl((v * (5 - a.mana)) / 5) : v;
};
const dcCD = (st, n) => (dcTraitN(st, n) || {}).cd | 0;
// Curse: Once More, "Can be used twice in a row in the Same Turn"
const dcAgain = (st, e) => (dcTrait(st, e) || {}).curse === "again";
const dcAgainN = (st, n) => (dcTraitN(st, n) || {}).curse === "again";
// ---- letting it loose
// the shout: Stealth and Invisibility end; Pose costs 1 AP and doubles the Universal Effects; No Backlash. → the multiplier
function dcShout(st, a, turns, xap) {
  const e = BYKEY[a.trait],
    out = [];
  fxList(st)
    .filter(q => q.flags && (q.flags.stealth || q.flags.invisible))
    .forEach(q => {
      fxEnd(st, q, "the shout gives them away");
      out.push(q.name + " ends");
    });
  let x = 1;
  if (a.phys === "pose" && !a.noPose && e) {
    if (!auto("actAP") || (st.cur.ap | 0) > 0) {
      if (auto("actAP")) st.cur.ap--;
      x = 2;
      out.push("an awesome pose (−1 AP): Universal Effects ×2");
    } else out.push("no AP left to pose");
  }
  if (a.curse === "nb" && e) {
    const L = st.bc.filter(o => {
      const c = BYKEY[o.key];
      return c && c.b === "Curse" && !o.dis && (e.meta || "").split("|").some(t => t.trim() === c.n);
    });
    L.forEach(o => {
      o.dis = true;
      bcS(o).allMother = st.cur.turn + (turns || 1); // given back at that Turn's start (bc.js bcTurnStart)
    });
    if (L.length) out.push(L.map(o => BYKEY[o.key].n).join(", ") + " Disabled");
  }
  st.log.unshift({
    title: "“" + a.name.toUpperCase() + "!”",
    body:
      "Dramatic Call: " +
      dcWhat(a) +
      (dcFxTxt(a).length ? " · " + dcFxTxt(a).join(", ") : "") +
      (xap ? " · −1 Extra AP" : "") +
      (out.length ? " · " + out.join(" · ") : ""),
    turn: st.cur.turn,
    t: Date.now()
  });
  return x;
}
const dcWhat = a =>
  a.rolls
    .map(r => DC_ROLLS.find(q => q[0] === r)[1])
    .concat(a.trait && BYKEY[a.trait] ? [BYKEY[a.trait].n] : [])
    .join(", ");
const dcFxTxt = a =>
  DC_MAIN.filter(([q]) => a[q])
    .map(([q, l]) => {
      const v = a[q] * (q === "mm" || q === "pp" ? 10 : 1);
      return q === "hp"
        ? v + " Damage"
        : q === "mm"
          ? "−" + v + " Mana"
          : (v > 0 ? "+" : "") + v + " " + (q === "ap" ? "AP" : "PP");
    })
    .concat(
      DC_MODS.filter(([q]) => (a.mods || {})[q]).map(([q, l]) => {
        const v = a.mods[q] * (q === "DNEG" ? 5 : 1);
        return (v > 0 ? "+" : "") + v + " " + l;
      })
    )
    .concat(
      a.mana ? ["Mana Cost −" + 20 * a.mana + "%"] : [],
      a.cd ? ["Cooldown −" + a.cd] : [],
      { pose: ["Pose"], ded: ["Dedicated"] }[a.phys] || [],
      { nb: ["No Backlash"], again: ["Once More"] }[a.curse] || []
    );
// the Universal Effects on t: "Only Affects The Character Being Targeted"
const dcPack = (a, x) => ({
  name: a.name,
  hp: (a.hp | 0) * x,
  mm: 10 * (a.mm | 0) * x,
  pp: 10 * (a.pp | 0) * x,
  ap: (a.ap | 0) * x,
  mods: Object.fromEntries(Object.entries(a.mods || {}).map(([k, v]) => [k, v * x * (k === "DNEG" ? 5 : 1)]))
});
function dcApply(t, k, from, p) {
  const out = [];
  if (k.hp > 0)
    out.push(
      cxHurt(
        t,
        p ? (["LEW", "VIO"].includes(p.type) ? ZONE_PART[p.zone] : p.part) || "Main Body" : "Main Body",
        k.hp,
        p
      )
    );
  if (k.mm > 0) {
    const n = Math.min(manaHave(t), k.mm);
    manaSpend(t, n);
    out.push("−" + n + " Mana");
  }
  if (k.pp) {
    const b = t.cur.pp | 0;
    t.cur.pp = Math.max(0, Math.min(computeFor(t).ppMax, b + k.pp));
    out.push("PP " + b + "→" + t.cur.pp);
  }
  const m = Object.assign({}, k.mods, k.ap ? { AP: k.ap } : {});
  if (Object.keys(m).length) {
    asTab(t, () => addEffect(t, { name: k.name, src: from + " · Dramatic Call", turns: 1, mods: m }));
    out.push(
      Object.entries(m)
        .map(([q, v]) => (v > 0 ? "+" : "") + v + " " + (q === "AP" ? "AP" : (DC_MODS.find(z => z[0] === q) || [])[1]))
        .join(", ")
    );
  }
  const txt = out.filter(Boolean).join(" · ");
  if (txt) t.log.unshift({ title: "“" + k.name + "”: Extra Effects", body: txt, turn: t.cur.turn, t: Date.now() });
  return txt;
}
// the Energized Action the roll set up now is made with: {a, trait: 1 when it is the Trait's own}
let DC_RUN = null;
function dcUsing(st) {
  if (!dcAll(st).length) return null;
  const R = st.roll,
    t = R.type || "";
  if (!R._rx) {
    const sr = curSR(),
      ts = curTraitSpell(),
      a = ts ? dcTrait(st, ts.e) : sr ? dcTraitN(st, sr.name) : null;
    if (a) return { a, trait: 1 };
    if (!R.dc) return null;
    const k =
        ROLLS.includes(t) || t === "SHD"
          ? t
          : t.startsWith("SPELL:")
            ? "ATT"
            : sr && !sr.spell
              ? srKey(sr)
              : ts
                ? ts.key
                : "",
      b = k && dcRollsFor(st, k).find(q => q.id === R.dc);
    return b ? { a: b } : null;
  }
  const c = R.dcRx && dcList(st).find(q => q.id === R.dcRx);
  return c ? { a: c } : null;
}
// "Energized Rolls Cost an Extra 1 AP" (the cost shown beside the roll)
const dcExtra = st => {
  const u = dcUsing(st);
  return !u ? 0 : (u.trait ? 0 : 1) + (u.trait && u.a.phys === "pose" && !u.a.noPose ? 1 : 0);
};
// a Trait used another way (an ability, a reaction): reg/… callers give whom it was used on
function dcUsed(st, a, L) {
  const x = dcShout(st, a),
    k = dcPack(a, x);
  L.forEach(t => dcApply(t, k, tabName(st)));
}
// the Passive Traits on the Call List sleep until they are announced
function dcSync(st) {
  if (!dcAll(st).length && !(st.traits || []).some(o => o.dcZ)) return;
  const L = dcList(st);
  st.traits.forEach(o => {
    const a = L.find(q => q.trait === o.key),
      sleep = !!a && dcPassive(BYKEY[o.key]) && !dcAwake(st, a);
    if (sleep && o.on !== false) {
      o.on = false;
      o.dcZ = 1;
    } else if (!sleep && o.dcZ) {
      o.on = true;
      delete o.dcZ;
    }
  });
}
const dcSleepers = st => dcList(st).filter(a => a.trait && dcPassive(BYKEY[a.trait]) && !dcAwake(st, a));
const dcBtnRx = (p, k, a) =>
  `<button class="sm alt" data-a="dcRx" data-id="${esc(p.id)}" data-k="${k}" data-dc="${esc(a.id)}" title="Dramatic Call: 1 AP · ${esc(dcFxTxt(a).join(", ") || "no Extra Effects")} (on you)">📣 ${esc(a.name)} · ${esc(DC_ROLLS.find(q => q[0] === k)[1])}</button>`;
REG("Dramatic Call", {
  order: 20,
  orders: { send: 5.2 },
  rules: { dramatic: 1 },
  entryUI: (st, o, list) => (list === "chars" ? dcEditor(st) : ""),
  // announcing a Passive Energized Trait
  ability: {
    name: "Dramatic Call: announce",
    shown: () => dcSleepers(ST).length > 0,
    cost: () => ({ AP: 1 }),
    ok: () => {
      const a = dcSleepers(ST)[0];
      return a ? dcMuteTxt(ST, a) : "";
    },
    ui: () =>
      `<select data-in="a" aria-label="Energized Trait">${dcSleepers(ST)
        .map(a => `<option value="${esc(a.id)}">${esc(a.name)} (${esc(BYKEY[a.trait].n)})</option>`)
        .join("")}</select>`,
    use: i => {
      const L = dcSleepers(ST),
        a = L.find(q => q.id === (i || {}).a) || L[0];
      if (!a) return false;
      ST.cur.dcOn = { id: a.id, until: ST.cur.turn + 3 };
      const x = dcShout(ST, a, 3);
      dcApply(ST, dcPack(a, x), tabName(ST));
      return BYKEY[a.trait].n + " is awake for 3 Turns";
    }
  },
  rollUI(st, o, rtype, ts, R) {
    const u = dcUsing(st);
    if (u && u.trait)
      return `<div class="shrink"><label>Dramatic Call</label><span class="small">📣 “${esc(u.a.name)}”${dcMute(st) ? ` <span class="badline">✕ ${esc(dcMute(st))}</span>` : ""}</span></div>`;
    const sr = curSR(),
      k = rtype.startsWith("SPELL:")
        ? "ATT"
        : ROLLS.includes(rtype) || rtype === "SHD"
          ? rtype
          : sr && !sr.spell
            ? srKey(sr)
            : ts
              ? ts.key
              : "",
      L = k ? dcRollsFor(st, k) : [];
    return L.length
      ? `<div><label>Dramatic Call (+1 AP)</label>${sel("roll.dc", [["", "—"]].concat(L.map(a => [a.id, a.name])), L.some(a => a.id === R.dc) ? R.dc : "")}</div>`
      : "";
  },
  rxButtons(st, o, p) {
    if (dcMute(st)) return "";
    const step = defenseChain(p, C, st)[0] || [],
      keys = contestKeys(p, step).map(q => q[0]);
    return keys
      .concat(!p.dcDN && dnPlan(p).length ? ["DNEG"] : [])
      .flatMap(k => dcRollsFor(st, k).map(a => dcBtnRx(p, k, a)))
      .join("");
  },
  block(st) {
    const u = dcUsing(st);
    if (!u) return "";
    const m = dcMuteTxt(st, u.a);
    if (m) return ["Dramatic Call", m];
    const R = st.roll;
    if (u.trait || !auto("actAP") || R._rf || R._reroll) return "";
    const type = R.type || "",
      sr = curSR(),
      ts = curTraitSpell(),
      sp = type.startsWith("SPELL:"),
      paid = !R._rx && (sp || ts || sr || OFFR.includes(type)) && R.autoAP !== false,
      need = 1 + (paid ? rollAPBase(sr, sp ? C.spell.find(s => s.tier === type.slice(6)) : null, ts) * cmbN(st) : 0);
    if ((st.cur.ap | 0) < need) return ["Dramatic Call", "an Energized Roll needs " + need + " AP (1 Extra)"];
  },
  preRoll(st) {
    DC_RUN = null;
    const u = dcUsing(st),
      R = st.roll;
    if (!u) return;
    const again = R._rf || R._reroll;
    DC_RUN = { a: u.a, ap: st.cur.ap, mm: st.cur.mm, pp: st.cur.pp, temps: st.temps.slice(), log: st.log.slice() };
    const xap = !u.trait && !again && auto("actAP");
    DC_RUN.x = again ? 1 : dcShout(st, u.a, 0, xap);
    if (xap) st.cur.ap--;
    // a Reactionary Roll: the Character being targeted is the one rolling it, and the effects are there for the roll
    if (R._rx || DC_ROLLS.some(q => q[2] && q[0] === R.type)) {
      dcApply(st, dcPack(u.a, DC_RUN.x), tabName(st));
      DC_RUN.self = 1;
      if (st === ST) C = compute(st);
    }
  },
  send(st, o, P, t) {
    if (!DC_RUN || DC_RUN.self) return;
    const k = dcPack(DC_RUN.a, DC_RUN.x),
      sr = curSR();
    if (k.hp && P.type === "ATT" && (P.dmg | 0) > 0 && !(sr && sr.replace)) {
      P.dmg += k.hp; // with the Attack's own Damage: one Damage Negation, and CD
      k.hp = 0;
    }
    P.dcx = k;
  },
  afterRoll() {
    DC_RUN = null;
  },
  spellCast(st) {
    if (!DC_RUN) return;
    const k = dcPack(DC_RUN.a, DC_RUN.x);
    fxTargets(curTraitSpell()).forEach(t => dcApply(t, k, tabName(st)));
    DC_RUN = null;
  },
  // the roll didn't happen: nothing was shouted
  rollAborted(st) {
    if (!DC_RUN) return;
    const why = st.log.filter(l => !DC_RUN.log.includes(l) && !/^“/.test(l.title));
    ["ap", "mm", "pp"].forEach(k => (st.cur[k] = DC_RUN[k]));
    st.temps = DC_RUN.temps;
    st.log = why.concat(DC_RUN.log);
    DC_RUN = null;
  },
  abilityUsed(st, o, e, res, i) {
    const a = dcTrait(st, e);
    if (!a) return;
    const t = i && i.t && tabOf(i.t);
    dcUsed(st, a, [t || st]);
  },
  battleStart(st) {
    if (dcAll(st).length) st.cur.dcLock = 1;
  },
  rest(st) {
    delete st.cur.dcLock;
  },
  always: {
    accepted(st, p) {
      if (!p.dcx || (st.incoming || []).includes(p)) return;
      const k = p.dcx;
      delete p.dcx;
      dcApply(st, k, p.from, p);
    },
    sync: dcSync,
    turnStart(st, notes) {
      const d = st.cur.dcOn;
      if (d && d.until <= st.cur.turn) {
        const a = dcAll(st).find(q => q.id === d.id);
        delete st.cur.dcOn;
        if (a && BYKEY[a.trait]) notes.push(BYKEY[a.trait].n + " is dormant until “" + a.name + "” is announced again");
        dcSync(st);
      }
    },
    battleEnd(st) {
      delete st.cur.dcOn;
    }
  }
});
// ---- the builder, in the Characteristic's row
const dcLocked = st => (st.cur.inBattle ? "not during a Battle" : st.cur.dcLock ? "after a Rest" : "");
function dcErrors(st, a) {
  const L = [];
  if (!a.name) L.push("Give it a Technique Name");
  else if (dcAll(st).some(q => q.id !== a.id && q.name.toLowerCase() === a.name.toLowerCase()))
    L.push("Another Energized Action has that Technique Name");
  if (!a.rolls.length && !a.trait) L.push("Pick what to Energize");
  if (a.trait && !st.traits.some(o => o.key === a.trait)) L.push("They don't have that Trait");
  if (a.trait && dcAll(st).some(q => q.id !== a.id && q.trait === a.trait))
    L.push(BYKEY[a.trait].n + " is already Energized");
  if (dcPoints(a) > DC_MAX) L.push(dcPoints(a) + " Points: the Max is " + DC_MAX);
  return L;
}
function dcEditor(st) {
  const x = st.ui.dc,
    all = dcAll(st),
    on = all.filter(a => a.on),
    max = dcMax(st),
    lock = dcLocked(st);
  const row = a => {
    const out = a.on && on.indexOf(a) >= max;
    return `<div class="cxrow"><span><b>“${esc(a.name)}”</b> <span class="tiny muted">${esc(dcWhat(a))} · ${esc(dcFxTxt(a).join(", ") || "no Extra Effects")}${a.trait && dcPassive(BYKEY[a.trait]) ? (dcAwake(st, a) ? " · awake" : " · Passive: 1 AP to announce") : ""}${out ? " · over the Max: not usable" : ""}</span></span><span>${
      a.phys === "pose"
        ? `<button class="sm" data-a="dcPose" data-id="${esc(a.id)}" title="Spend an Extra AP to double the Universal Effects">Pose: ${a.noPose ? "off" : "on"}</button>`
        : ""
    }<button class="sm" data-a="dcCall" data-id="${esc(a.id)}" ${lock || (!a.on && on.length >= max) ? `disabled title="${esc(lock ? "The Call List changes " + lock : "The Call List is full")}"` : ""}>${a.on ? "Take off" : "Put on"} the Call List</button><button class="sm" data-a="dcEdit" data-id="${esc(a.id)}" ${a.on && lock ? "disabled" : ""}>Edit</button><button class="sm danger" data-a="dcDel" data-id="${esc(a.id)}" ${a.on && lock ? "disabled" : ""}>Remove</button></span></div>`;
  };
  const list = `<div class="bprtk">Call List ${on.length} / ${max === Infinity ? "no limit" : max}${lock ? ` <span class="tiny muted">(changes ${esc(lock)})</span>` : ""}</div>${all.map(row).join("")}`;
  if (!x)
    return `<div class="cx">${list}<button class="sm primary" data-a="dcNew">Create an Energized Action</button></div>`;
  const a = dcClean(x),
    err = dcErrors(st, a),
    pts = dcPoints(a),
    k = dcKind(BYKEY[a.trait]);
  const traits = st.traits.map(o => BYKEY[o.key]).filter(dcKind);
  const opt = L => L.map(([v, l]) => [v, l]);
  return `<div class="cx">${list}<div class="cxed">
    <div class="cxtop"><label class="bxtile"><span class="bprtk">Technique Name</span>${txt("ui.dc.name", x.name || "", 'maxlength="60" aria-label="Technique Name"')}</label><div class="cxsum"><b class="num">${pts}</b><span class="tiny muted">of ${DC_MAX} Points</span></div></div>
    <div class="cxrg"><span class="bprtk">Chosen Action: rolls (1 Extra AP)</span>${DC_ROLLS.map(([r, l]) => chk("ui.dc.rolls." + r, a.rolls.includes(r), l)).join("")}</div>
    <label class="bxtile"><span class="bprtk">Chosen Action: one Trait</span>${sel("ui.dc.trait", [["", "— none —"]].concat(traits.map(e => [e.key, e.n + " (" + dcKind(e) + (dcPassive(e) ? ", Passive" : "") + ")"])), a.trait)}</label>
    ${cxFold(
      "Universal: Main Stats",
      DC_MAIN.filter(m => a[m[0]]).length,
      DC_MAIN.map(m => cxNum("ui.dc." + m[0], a[m[0]], m[1], m[2] + " · " + m[3] + " Points", m[4] ? -20 : 0, 20)).join(
        ""
      )
    )}
    ${cxFold(
      "Universal: rolls (1 Turn)",
      cxCount(a.mods),
      DC_MODS.map(m =>
        cxNum(
          "ui.dc.mods." + m[0],
          a.mods[m[0]],
          m[1],
          (m[0] === "DNEG" ? "±5" : "±1") + " · " + m[2] + " Points",
          -20,
          20
        )
      ).join("")
    )}
    ${
      k === "Magic"
        ? cxFold(
            "Magic",
            (a.mana ? 1 : 0) + (a.cd ? 1 : 0) || 1,
            cxNum("ui.dc.mana", a.mana, "Reduced Mana Cost", "−20% · 20 Points", 0, 5) +
              cxNum("ui.dc.cd", a.cd, "Sustained Cooldown Reduced", "−1 Turn · 40 Points", 0, 2)
          )
        : k === "Physical"
          ? `<label class="bxtile"><span class="bprtk">Physical</span>${sel(
              "ui.dc.phys",
              opt([
                ["", "—"],
                ["pose", "Pose (20)"],
                ["ded", "Dedicated (40)"]
              ]),
              a.phys || ""
            )}</label>`
          : k === "Curse"
            ? `<label class="bxtile"><span class="bprtk">Curse</span>${sel(
                "ui.dc.curse",
                opt([
                  ["", "—"],
                  ["nb", "No Backlash (20)"],
                  ["again", "Once More (40)"]
                ]),
                a.curse || ""
              )}</label>`
            : ""
    }
    ${err.map(t => `<div class="bbwarn">⚠ ${esc(t)}</div>`).join("")}
    <div class="cxbtn"><button class="primary" data-a="dcSave" ${err.length ? "disabled" : ""}>${x.id ? "Save the changes" : "Create it"}</button><button data-a="dcCancel">Cancel</button></div></div></div>`;
}
// lent by an Item: no row of its own, so the builder is in the Physical Traits card
const dcLentUI = (st, tab) =>
  tab === "Physical" && dcLive(st) && !st.chars.some(o => BYKEY[o.key] && BYKEY[o.key].n === "Dramatic Call")
    ? `<div class="bbopt bbreg">${dcEditor(st)}</div>`
    : "";
const dcById = el => dcAll(ST).find(a => a.id === el.dataset.id);
Object.assign(ENC_ACT, {
  dcNew() {
    ST.ui.dc = { name: "", rolls: {}, trait: "", mods: {} };
    commit();
  },
  dcCancel() {
    delete ST.ui.dc;
    commit();
  },
  dcEdit(el) {
    const a = dcById(el);
    if (!a || (a.on && dcLocked(ST))) return;
    ST.ui.dc = Object.assign(JSON.parse(JSON.stringify(a)), { rolls: Object.fromEntries(a.rolls.map(r => [r, true])) });
    commit();
  },
  dcSave() {
    const x = ST.ui.dc,
      a = x && dcClean(x);
    if (!a || dcErrors(ST, a).length) return;
    const L = (ST.cur.dc = ST.cur.dc || []),
      i = L.findIndex(q => q.id === a.id);
    if (i >= 0) L[i] = a;
    else {
      if (!dcLocked(ST) && L.filter(q => q.on).length < dcMax(ST)) a.on = 1;
      L.push(a);
    }
    delete ST.ui.dc;
    log("Energized Action: “" + a.name + "”", dcWhat(a) + " · " + (dcFxTxt(a).join(", ") || "no Extra Effects"));
    commit();
  },
  dcCall(el) {
    const a = dcById(el);
    if (!a || dcLocked(ST)) return;
    if (a.on) delete a.on;
    else if (dcAll(ST).filter(q => q.on).length < dcMax(ST)) a.on = 1;
    commit();
  },
  dcPose(el) {
    const a = dcById(el);
    if (!a) return;
    if (a.noPose) delete a.noPose;
    else a.noPose = 1;
    commit();
  },
  dcDel(el) {
    const a = dcById(el);
    if (!a || (a.on && dcLocked(ST))) return;
    ST.cur.dc = dcAll(ST).filter(q => q !== a);
    if (!ST.cur.dc.length) delete ST.cur.dc;
    commit();
  },
  // an Energized Reactionary Roll, or Damage Negation, against an incoming roll
  dcRx(el) {
    const p = (ST.incoming || []).find(q => q.id === el.dataset.id),
      a = dcList(ST).find(q => q.id === el.dataset.dc),
      k = el.dataset.k;
    if (!p || !a || !a.rolls.includes(k)) return;
    if (dcMute(ST)) return note(dcMuteTxt(ST, a));
    if (auto("actAP") && (ST.cur.ap | 0) < 1) return note("Dramatic Call: an Energized Roll costs 1 AP.");
    if (k === "DNEG") {
      const x = dcShout(ST, a);
      if (auto("actAP")) ST.cur.ap--;
      dcApply(ST, dcPack(a, x), tabName(ST));
      p.dcDN = 1;
      commit();
      return;
    }
    ST.roll.dcRx = a.id;
    try {
      ENC_ACT.incDefend({ dataset: { id: p.id, k } });
    } finally {
      delete ST.roll.dcRx;
    }
  }
});
