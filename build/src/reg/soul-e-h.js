REG("Early Sacrifice Exchange", {
  rules: { earlySacrifice: 1 }
});
// "The Chosen Elemental will be Automatically given to them": the player picks the Pure or Corrupted version (o.affVer;
// Sacratus and Malignus have one); its bonuses apply to both versions of the Elemental (user ruling 2026-11-15)
const AFF_ONE = ["Sacratus", "Malignus"];
const affGift = o => {
  const el = IMB_ELEM[o.tier | 0];
  return AFF_ONE.includes(el) ? el : el + ": " + (o.affVer === "Corrupted" ? "Corrupted" : "Pure");
};
// Refined Gold's Improved Elemental Affinity: "Automatically given World Flow. +1 TP for Elemental if they already possess World Flow"
// (the +1 is a Magic-only Trait Point, TPM, labelled for an Elemental: the sheet has no Elemental-only Trait Point)
// read from the character's own lists, not refinedHas: the boost grant runs inside the name lookups refinedHas uses (it recursed)
const affGold = st => refinedRaw(st, "Elemental Affinity");
const affOwnFlow = st => (st.traits || []).some(o => BYKEY[o.key] && BYKEY[o.key].n === "World Flow");
REG("Elemental Affinity", {
  order: 5,
  mods: st =>
    affGold(st) && affOwnFlow(st)
      ? [["TPM", 1, "Elemental Affinity (Refined Gold): +1 TP for an Elemental (they already possess World Flow)"]]
      : [],
  boosts: {
    grant: st => {
      const o = (st.chars || []).find(x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].n === "Elemental Affinity");
      // Refined Gold (Improved): "Automatically given World Flow"
      return o ? [affGift(o)].concat(affGold(st) ? ["World Flow"] : []) : [];
    },
    traits: {}
  },
  entryUI(st, o, list, i) {
    const el = IMB_ELEM[o.tier | 0];
    return AFF_ONE.includes(el)
      ? `<div class="tiny muted" style="margin-top:4px">Gives ${esc(el)}</div>`
      : `<div class="small" style="margin-top:4px">Gives ${sel(
          `${list}.${i}.affVer`,
          [
            ["Pure", el + ": Pure"],
            ["Corrupted", el + ": Corrupted"]
          ],
          o.affVer === "Corrupted" ? "Corrupted" : "Pure",
          'style="width:auto"'
        )} <span class="tiny muted">its bonuses also apply to the other version</span></div>`;
  },
  orders: { imbueCost: 5.01 },
  // only its own Elemental can be imbued
  imbueAllow(st, o, ok, n) {
    return ok && n.split(":")[0].trim() === IMB_ELEM[o.tier | 0];
  },
  // a Spell imbued with its Elemental costs half the Mana
  manaCost(st, o, v, c, spell) {
    const el = IMB_ELEM[o.tier | 0];
    return spell && el !== "Malignus" && (st.roll.imbue || []).some(n => n.split(":")[0].trim() === el) ? fl(v / 2) : v;
  },
  // imbuing its Elemental costs 1 AP
  imbueCost(st, o, c, n) {
    return IMB_ELEM[o.tier | 0] === n.split(":")[0] ? Math.min(c, 1) : c;
  },
  // double damage with their Elemental, immune to Offensive Rolls with it; Malignus instead: Curse Rolls with a d100
  damageX(st, o, imb) {
    const el = IMB_ELEM[o.tier | 0];
    if (el !== "Malignus" && (imb || []).some(n => n.split(":")[0].trim() === el))
      return { x: 2, txt: "Elemental Affinity: " + el + " ×2" };
  },
  elemTaken(st, o, el) {
    if (el === IMB_ELEM[o.tier | 0] && el !== "Malignus") return { x: 0, txt: "Elemental Affinity: " + el + " immune" };
  },
  dice(st, o, D) {
    if (IMB_ELEM[o.tier | 0] === "Malignus") D.CUR = 100;
  }
});
REG("Elemental Imbalance", {
  order: 30,
  // halves / doubles by its pairs, used by them and against them
  damageX(st, o, imb) {
    const els = [...new Set((imb || []).map(elemOf))];
    if (!els.length) return;
    const ib = imbalanceOf(st);
    let x = 1;
    const t = [];
    els.forEach(el => {
      if (ib.res.includes(el)) {
        x /= 2;
        t.push(el + " Resistance ½");
      }
      if (ib.vul.includes(el)) {
        x *= 2;
        t.push(el + " Vulnerability ×2");
      }
    });
    return t.length ? { x, txt: t.join(" · ") } : undefined;
  },
  damaged(st, o, r, p) {
    const els = [...new Set((p.imbue || []).map(elemOf))];
    if (els.length && r.d > 0) {
      const ib = imbalanceOf(st);
      els.forEach(el => {
        // Elemental Break ignores anything that reduces an Elemental's damage
        if (ib.res.includes(el) && !p.elemBreak) {
          r.d = fl(r.d / 2);
          r.txt += el + " Resistance ½ · ";
        }
        // Elemental Immunity to it cancels the Vulnerability (user ruling 2026-12-01)
        if (ib.vul.includes(el) && !elemPicked(st, "Elemental Immunity", el)) {
          r.d *= 2;
          r.txt += el + " Vulnerability ×2 · ";
        }
      });
    }
    return r;
  },
  ability: {
    ui: () => {
      const o = recOf(ST, "Elemental Imbalance");
      const P = (o && o.pairs) || [];
      return (
        `<span class="tiny">${P.length ? esc(P.map(p => p.res + " ½ / " + p.vul + " ×2").join(" · ")) : "no pairs"}</span>` +
        sel(
          "",
          IMB_ELEM.map(e => [e, "Resist " + e]),
          "",
          'class="abil-in" data-in="k" style="width:auto"'
        ) +
        sel(
          "",
          IMB_ELEM.map(e => [e, "Vulnerable " + e]),
          IMB_ELEM[1],
          'class="abil-in" data-in="r" style="width:auto"'
        )
      );
    },
    use: i => {
      const o = recOf(ST, "Elemental Imbalance");
      if (!o) return false;
      o.pairs = o.pairs || [];
      const used = new Set(o.pairs.flatMap(p => [p.res, p.vul]));
      const ex = o.pairs.findIndex(p => p.res === i.k);
      if (ex >= 0) {
        o.pairs.splice(ex, 1);
        return i.k + " pair removed";
      }
      if (i.k === i.r || used.has(i.k) || used.has(i.r)) {
        note("Each Elemental can be in only one pair.");
        return false;
      }
      {
        // immune: a coat's x 0, or Elemental Immunity upgrading a reduction (elemCombine, encounter.js)
        const imm = [i.k, i.r].find(el => {
          const L = regFire("elemTaken", ST, el, {}).filter(v => v && (v.x != null || v.up));
          return L.length > 0 && elemCombine(L, false).f === 0;
        });
        if (imm) {
          note("They are immune to " + imm + ": it can't be a Resistance or Vulnerability.");
          return false;
        }
      }
      if (o.pairs.length >= 4) {
        note("Four pairs at most.");
        return false;
      }
      o.pairs.push({ res: i.k, vul: i.r });
      o.v = o.pairs.length;
      return "Resistant to " + i.k + " (½), Vulnerable to " + i.r + " (×2)";
    }
  }
});
// Energy Blast: a burst of raw Mana for 20 Mana, any range, 2 damage +2 for each compatible Trait / Characteristic they
// have, and each of them applies its own effect: their damage multipliers (Full Force, Prodigious Spellslinger, Super Mode
// …: × / ÷ on PD or SD from those entries, multipliers add), Armor Piercing Blow ×2 and Overcharged ×1.5 in the top 20%,
// Body Sacrifice's extra damage; roll effects (Feint, Lock On, No Need for Spells, Weapon Mastery, the imbues, Elemental
// Boost / Affinity, Anima) come through the Attack Roll itself. Left as rule text: the Charge / Rapid / Power / Dense
// casting modes (and Rapid Fire / Power Bomb / Whirlwind Dance with them)
const EB_COMPAT = [
  "Whirlwind Dance",
  "No Need for Spells",
  "Weapon Mastery",
  "Full Force",
  "Armor Piercing Blow",
  "Feint",
  "Quick Strike",
  "Lock On",
  "Body Sacrifice",
  "Rapid Fire",
  "Power Bomb",
  "Overcharged",
  "Fulgur: Pure",
  "Incendium: Pure",
  "Glacialis: Pure",
  "Terra: Pure",
  "Ventus: Pure",
  "Nympha: Pure",
  "Tri Elemental Mastery",
  "Sacratus",
  "Malignus",
  "Yin Yang Mastery",
  "True Elemental Mastery",
  "Elemental Boost",
  "Anima",
  "Prodigious Spellslinger",
  "Elemental Affinity",
  "Magical Girl Transformation",
  "Super Mode Transformation",
  "Transformative Mech Suit"
];
// casting modes: Mana and the roll / damage factors (Charge is the ability below)
const EB_MODES = { Normal: [1, 1, 1], Rapid: [0.5, 2, 0.25], Power: [2, 0.5, 3], Dense: [3, 1, 1] };
const ebMode = () => (EB_MODES[ST.roll.ebMode] ? ST.roll.ebMode : "Normal");
// an Energy Blast cast in Rapid mode (Rapid Fire repeats it like a Rapid Combat Spell; user ruling 2026-11-20)
const ebRapidNow = () => ST.roll.type === "SR:Energy Blast" && ebMode() === "Rapid";
const ebCost = m =>
  manaAdj(
    fl(20 * (m === "Charge" ? 0.25 : EB_MODES[m || ebMode()][0]) * ((m || ebMode()) === "Power" && expOn() ? 1.5 : 1)),
    true
  );
function ebDamage(x) {
  // Power Bomb counts only with Whirlwind Dance ("Power Bomb: Whirlwind Dance Required")
  const own = EB_COMPAT.filter(n => hasName(ST, n) && (n !== "Power Bomb" || hasName(ST, "Whirlwind Dance"))),
    txt = [];
  let d = 2 + 2 * own.length;
  let mul = 0,
    div = 0;
  C.contrib
    .filter(
      c =>
        (c.k === "PD" || c.k === "SD") && (c.op === "*" || c.op === "/") && own.some(n => String(c.src).startsWith(n))
    )
    .forEach(c => {
      if (c.op === "*") mul += c.v;
      else div += c.v;
      txt.push(c.src + " " + (c.op === "*" ? "×" : "÷") + c.v);
    });
  const f = (mul || 1) / (div || 1);
  if (f !== 1) d = fl(d * f);
  if (auto("dmgRules") && x.top && own.includes("Armor Piercing Blow")) {
    d *= 2;
    txt.push("Armor Piercing Blow ×2");
  }
  const ocB = regBoost(ST, "overchargeTop40"),
    ocTop = ocB ? x.raw >= x.dice - fl(x.dice * 0.4) + 1 : x.top;
  if (auto("dmgRules") && ocTop && own.includes("Overcharged")) {
    d = Math.ceil(d * 1.5);
    txt.push("Overcharged ×1.5");
  }
  const sac = ST.cur.sacrifice | 0;
  if (sac && own.includes("Body Sacrifice")) {
    d += sac;
    txt.push("+" + sac + " Body Sacrifice");
    delete ST.cur.sacrifice;
  }
  {
    const m = x.mode || ebMode(),
      f = (EB_MODES[m] || EB_MODES.Normal)[2] * (m === "Power" && expOn() ? 2 : 1); // Explosive Power
    if (f !== 1) {
      d = fl(d * f);
      txt.push(m + " ×" + (f < 1 ? "¼" : f));
    }
  }
  if (typeof refinedHas === "function" && refinedHas(ST, "Energy Blast")) {
    d *= 2;
    txt.push("Refined Gold ×2");
  }
  ST.cur.ebTxt =
    (own.length ? own.length + " compatible (+" + 2 * own.length + ")" : "no compatible entries") +
    (txt.length ? " · " + txt.join(" · ") : "");
  return d;
}
REG("Energy Blast", {
  magicPierce: true,
  notPhys: true, // raw Mana, not a Physical Offensive Roll: no Life Drain (user ruling 2026-12-26; hitIsPhys, reg/shared.js)
  order: 20,
  special: {
    roll: "ATT",
    anyRange: 1,
    ok: () => ebIdealBlock(ST) || (manaHave(ST) < ebCost() ? "Needs " + ebCost() + " Mana" : ""),
    avail: () => !!ebIdealItem(ST), // an Energy Blast · Ideal Tsukumogami item (reg/mods-tsuku.js)
    dmg: ebDamage,
    after: () => {
      const c = ebCost();
      manaSpend(ST, c);
      log("Energy Blast", ebMode() + " · " + (ST.cur.ebTxt || "") + " · −" + c + " Mana");
      delete ST.cur.ebTxt;
    },
    label: "Energy Blast",
    note: "20 Mana · 2 damage +2 per compatible Trait / Characteristic, with their effects"
  },
  rules: { gemTransfer: 1 },
  rollUI(st, o, rtype, ts, R) {
    if (rtype === "SR:Energy Blast")
      return `<div><label>Casting mode</label>${sel(
        "roll.ebMode",
        Object.keys(EB_MODES).map(m => [m, m + " (" + ebCost(m) + " Mana)"]),
        ebMode()
      )}</div>`;
  },
  // Rapid: roll ×2; Power: roll ÷2
  raw(st, o, r, dice, type) {
    if (st.roll.type !== "SR:Energy Blast") return;
    const m = ebMode(),
      f = EB_MODES[m][1];
    if (f !== 1) return [fl(r * f), m + ": roll " + (f > 1 ? "×2" : "÷2")];
  },
  // Dense: every body part with one roll against the Main Body, and Equipped Items take the same damage (P.dense: denseItems)
  send(st, o, P, t, info) {
    if (info.sr && info.sr.name === "Energy Blast" && ebMode() === "Dense" && t) {
      P.multiParts = computeFor(t).parts.map(x => x.n);
      P.dense = 1;
      P.label += " (Dense: every body part)";
    }
  },
  // Charge: 1 AP and a quarter of the Mana, the Blast's damage goes to the next Attack of them or an ally
  ability: {
    cost: { AP: 1 },
    ok: () => (manaHave(ST) < ebCost("Charge") ? "Needs " + ebCost("Charge") + " Mana" : ""),
    ui: () => pickTab([ST].concat(allies()), "who gets the Charge"),
    use: i => {
      const t = tabOf(i.t) || ST,
        d = ebDamage({ top: false, raw: 0, dice: 100, mode: "Normal" }),
        c = ebCost("Charge");
      delete ST.cur.ebTxt;
      const r = chargeAdd(t, d, "Energy Blast Charge (" + tabName(ST) + ")");
      if (!r) return false;
      manaSpend(ST, c);
      return r + " · −" + c + " Mana";
    }
  }
});
REG("Fundamental Force Imbalance", {
  advanced: {
    init(o, e) {
      const keys = ["PR", "MR", "VR", "PV", "MV", "VV"];
      o.adv.rows = keys.map((k, j) => ({ b: k, p: k, n: (o.k || {})[j] | 0 })).filter(r => r.n);
    },
    contrib(o, e, X) {
      (advOf(o, e).rows || []).forEach(r => {
        const n = r.n | 0;
        if (!n || !FFI[r.b] || !FFI[r.p]) return;
        for (const k in FFI[r.b][2])
          X.add(k, FFI[r.b][2][k] * n, e.n + " · " + ffiName(r.b) + " bonus (" + n + " pts)");
        for (const k in FFI[r.p][4])
          X.add(k, FFI[r.p][4][k] * n, e.n + " · " + ffiName(r.p) + " penalty (" + n + " pts)");
      });
    },
    chips(o, e) {
      const c = ffiCheck(ST, advOf(o, e).rows || []);
      return (
        `<span class="chip">${c.tot}/200 points</span>` +
        (c.w.length ? `<span class="chip neg">⚠ ${c.w.length} issue${c.w.length > 1 ? "s" : ""}</span>` : "")
      );
    },
    raw(o, e) {
      return (advOf(o, e).rows || [])
        .filter(r => r.n)
        .map(r => "   " + r.n + " pts: " + FFI[r.b][3] + " / " + FFI[r.p][5]);
    },
    // the new layout (v0.7.36.0): a points meter (200 in total, 100 per force), then each pair as a row: Bonus ↔ Penalty, its
    // points stepper and what it does, with remove
    bui(o, i, e) {
      const A = advOf(o, e);
      const rows = A.rows || (A.rows = []);
      const c = ffiCheck(ST, rows);
      const bOpts = Object.keys(FFI).map(k => [k, ffiName(k) + ": " + FFI[k][3]]),
        pOpts = Object.keys(FFI).map(k => [k, ffiName(k) + ": " + FFI[k][5]]);
      const pct = Math.min(100, (c.tot / 200) * 100);
      return `<div class="small muted">Each point raises both the chosen Bonus and Penalty. They may come from different forces, but a force can't be both Resilient and Vulnerable. Max 200 points in total and 100 per force.</div>
     <div class="ffim"><span class="bprtk">Points</span><span class="bxbar"><i style="width:${pct}%"></i></span><b class="num">${c.tot}</b><span class="muted small">/ 200</span>${Object.keys(
       c.force
     )
       .map(f => `<span class="bptag${c.force[f] > 100 ? " warn" : ""}">${esc(f)} ${c.force[f]}/100</span>`)
       .join("")}</div>
     ${rows.length ? `<div class="ffirs">${rows.map((r, j) => `<div class="ffir"><label class="bxtile"><span class="bprtk">Bonus</span>${sel(`chars.${i}.adv.rows.${j}.b`, bOpts, r.b)}</label><span class="ffiarr" aria-hidden="true">↔</span><label class="bxtile"><span class="bprtk">Penalty</span>${sel(`chars.${i}.adv.rows.${j}.p`, pOpts, r.p)}</label><label class="bxtile ffin"><span class="bprtk">Points</span>${num(`chars.${i}.adv.rows.${j}.n`, r.n | 0, "xs", 'min="0" max="100"')}</label><span class="ffie">${chipsFor(Object.fromEntries(Object.entries(FFI[r.b][2]).map(([k, v]) => [k, v * (r.n | 0)])))}${chipsFor(Object.fromEntries(Object.entries(FFI[r.p][4]).map(([k, v]) => [k, v * (r.n | 0)])))}</span><button class="sm danger" data-a="ffiRm" data-i="${i}" data-j="${j}" aria-label="Remove this pair">✕</button></div>`).join("")}</div>` : '<div class="small muted">No points spent yet.</div>'}
     <div class="bxbtns"><button class="sm" data-a="ffiAdd" data-i="${i}">+ Add a Bonus / Penalty pair</button></div>
     ${c.w.map(w => `<div class="warnline small">⚠ ${esc(w)}</div>`).join("")}
     <div class="tiny muted">Damage Negation and extra damage received show in Dice & modifiers › Damage.</div>`;
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      const rows = A.rows || (A.rows = []);
      const c = ffiCheck(ST, rows);
      const bOpts = Object.keys(FFI).map(k => [k, ffiName(k) + ": " + FFI[k][3]]),
        pOpts = Object.keys(FFI).map(k => [k, ffiName(k) + ": " + FFI[k][5]]);
      return `<div class="small muted" style="margin-bottom:6px">Each point raises both the chosen Bonus and Penalty. They may come from different forces, but a force can't be both Resilient and Vulnerable. Max 200 points in total and 100 per force.</div>
     ${rows.length ? `<div class="tw"><table><tr><th>Bonus</th><th>Penalty</th><th class="num">Points</th><th>Effect</th><th></th></tr>${rows.map((r, j) => `<tr><td>${sel(`chars.${i}.adv.rows.${j}.b`, bOpts, r.b)}</td><td>${sel(`chars.${i}.adv.rows.${j}.p`, pOpts, r.p)}</td><td class="num">${num(`chars.${i}.adv.rows.${j}.n`, r.n | 0, "s", 'min="0" max="100"')}</td><td class="small">${chipsFor(Object.fromEntries(Object.entries(FFI[r.b][2]).map(([k, v]) => [k, v * (r.n | 0)])))}${chipsFor(Object.fromEntries(Object.entries(FFI[r.p][4]).map(([k, v]) => [k, v * (r.n | 0)])))}</td><td><button class="sm danger" data-a="ffiRm" data-i="${i}" data-j="${j}">✕</button></td></tr>`).join("")}</table></div>` : `<div class="muted small">No points spent yet.</div>`}
     <div class="flex small" style="margin-top:6px"><button class="sm" data-a="ffiAdd" data-i="${i}">+ Add a Bonus / Penalty pair</button><span><b>${c.tot}</b>/200 points</span>${Object.keys(
       c.force
     )
       .map(f => `<span>${f} ${c.force[f]}/100</span>`)
       .join("")}</div>
     ${c.w.map(w => `<div class="warnline">⚠ ${esc(w)}</div>`).join("")}
     <div class="small muted" style="margin-top:4px">Damage Negation and extra damage received show in the Combat Dashboard's Damage card.</div>`;
    }
  }
});
// Main Body HP is infinite (every part with Undead): damage is counted, not taken. Two of the six conditions knock them out.
const IMM_COND = {
  ap: "AP reduced to 0",
  pp: "1000 PP",
  org: "three Orgasms in one turn",
  head: "a successful Attack on the Head",
  cap: "a successful Attack on the Mushroom Cap",
  conc: "Concussed",
  dmg: "damage of at least their Max Total HP to the Main Body / Head in one turn"
};
function immTurn(st) {
  const K = (st.cur.immK = st.cur.immK || { c: {} });
  if (K.turn !== st.cur.turn) {
    K.turn = st.cur.turn;
    K.dmg = 0;
    K.org = 0;
  }
  return K;
}
function immMark(st, c) {
  if (!hasName(st, "Immortal") || hasName(st, "Avatar") || !st.cur.inBattle) return "";
  const K = immTurn(st);
  if (K.c[c]) return "";
  K.c[c] = 1;
  const n = Object.keys(K.c);
  if (n.length >= (refinedHas(st, "Immortal") ? 3 : 2) && !K.out) {
    K.out = 1;
    addEffect(st, {
      name: "Knocked Unconscious",
      src: "Immortal",
      dis: ALL_ROLLS.slice(),
      flags: { battleOnly: 1, unconscious: 1 },
      note: "Immortal knocked out: " + n.map(k => IMM_COND[k]).join(" + ")
    });
    (st.log = st.log || []).unshift({
      title: "Knocked Unconscious",
      body: n.map(k => IMM_COND[k]).join(" + "),
      turn: st.cur.turn,
      t: Date.now()
    });
    return " · " + tabName(st) + " is Knocked Unconscious";
  }
  (st.log = st.log || []).unshift({
    title: "Immortal",
    body: "Knock-out condition: " + IMM_COND[c] + " (" + n.length + " of 2)",
    turn: st.cur.turn,
    t: Date.now()
  });
  return "";
}
function immDamage(st, part, d) {
  if (!(part === "Main Body" || part === "Head" || (part === "Mushroom Cap" && fgHost(st))) || d <= 0) return "";
  const K = immTurn(st);
  K.dmg += d;
  const c = computeFor(st),
    tot = hpSum(c);
  return K.dmg >= Math.max(1, tot) ? immMark(st, "dmg") : "";
} // Max Total HP with the Immutable parts at their battle-start Max
// Habitual Defense: the Body Part wears a Destroyed Armor Piece
const hdBroken = (st, part) => {
  const L = ARMOR_COVER[part] || [];
  return armorPieces(st).some(c => L.some(cp => c.parts[cp] && effCd(c, cp) <= 0));
};
REG("Habitual Defense", {
  order: 20,
  rules: { armorLight: 1 },
  armorDN(st, o, d) {
    if (!d) return d;
    const t = armorTotal(st),
      m =
        (t >= 420 ? 1 : t >= 210 ? 2 : t >= 105 ? 3 : 4) +
        ["Chest", "Stomach", "Genitalia", "Ass"].filter(
          cp => !armorPieces(st).some(c => c.parts[cp] && effCd(c, cp) > 0)
        ).length;
    return d * m;
  },
  damaged(st, o, r, p, part) {
    if (r.d > 0 && hdBroken(st, part)) {
      r.d *= 2;
      r.txt += "Habitual Defense: destroyed armor ×2 · ";
    }
    return r;
  },
  // "… and ensure Any Actions that can inflict Status Effects will be Guaranteed unless they are Immune": aimed at a Body Part
  // wearing a Destroyed Armor Piece, its Status Effects are guaranteed (P.statusSure; immunities still apply)
  targeted(st, o, P) {
    if (P && hdBroken(st, P.part || "Main Body")) {
      P.statusSure = 1;
      P.label += " (Habitual Defense: destroyed armor, Status Effects guaranteed)";
    }
  }
});
REG("Hard Worker", {
  // Soul Rend: "Roll Bonus is Disabled" (the TP it costs stays)
  boostScale(st) {
    if (rentKept(st, "Hard Worker")) return (k, v) => (/\*$/.test(k) ? 1 : v);
  },
  rules: { halfTraits: 1, doubleEP: 1 }
});
// Refined Gold (Improved): "The limitations of their Unpowered State are Removed" (Spells, Traits Disabled, Full Mech Mode)
const henshinFree = st => refinedRaw(st, "Henshin A Go Go Baby!");
REG("Henshin A Go Go Baby!", {
  order: 5,
  rules: { henshin: 1 },
  // the Unpowered State: no Mana or Spells (Spells and Barrier Rolls are refused until they Transform)
  block(st) {
    if (!isTransformed(st) && rollIsSpell() && !henshinFree(st))
      return ["Henshin A Go Go Baby!", "Unpowered State: no Mana or Spells (Transform first)"];
  }
});
REG("Holy", {
  order: 30,
  immune: ["Stop"], // Characters can be Immune to Stop with Holy (Magic, Stop)
  // Sacratus damage against them halved, Curse Rolls against them doubled, positive Corruption gained doubled
  corrGainX(st, o, x) {
    return x * 2;
  },
  elemTaken(st, o, el) {
    if (el === "Sacratus") return { x: 0.5, dmgOnly: 1, txt: "Holy: Sacratus ½" };
  },
  targeted(st, o, P) {
    if (P.type === "CUR") {
      P.total = (P.total | 0) * 2;
      P.label += " (×2 against Holy)";
    }
  },
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here)
  boosts: {
    grant: ["Sacratus"],
    traits: {
      "Sacratus": "Automatically given. Additional damage from Sacratus is doubled if taken again.",
      "Cleanse": "No Mana cost.",
      "Purify": "Minor Mana cost.",
      "Stillness": "Moderate Mana cost.",
      "Purge": "Double Pleasure reduction.",
      "Exonerate": "Major Mana cost.",
      "Contraceptive Magic": "Protection against two Impregnations.",
      "Innocence": "Increased to −20 Corruption.",
      "Divine Healer": "Vitakinesis Spells are lowered by one tier; lowering a Minor Spell makes it cost 0 Mana.",
      "Truly Heavenly": "True Damage bonus increased from +2 to +4.",
      "Miraculous Gift": "Can target items outside those in their inventory.",
      "Generous Split": "Blessing Strength is not split between the two.",
      "Blissful Soul": "The original strength of the Chaste Blessing is completely restored.",
      "Radiance": "Affects all Near and Far allies.",
      "Forbearance": "Increased to 100 Blessing Strength.",
      "Brilliant Light": "Range increased to all Near and Far characters.",
      "Sanctified Article": "Decreased to +5 Corruption per use.",
      "Godly": "Immunity to True Damage.",
      "Soul Searching": "HP and Mana are restored by half (rounded down) of their max.",
      "Panacea": "Miracle Egg can remove one Curse. The character must be willing.",
      "Entwined Lives":
        "If only the character or partner has met their Defeat Condition and 3 turns pass without the other reaching theirs, all their HP is restored.",
      "Quick Prayer": "Long Rests reduce their CM by −10.",
      "Unsullied Body": "Protection extends to ingesting Semen or Milk.",
      "Refined Gold": "Soul Fragments created from them keep the Improved version of their Soul Characteristics.",
      "Adrenaline Rush": "Lasts 3 turns.",
      "Preserved Form": "Remove all Body Characteristic changes for 0 AP.",
      "The Power of Friendship":
        "Penalties from Surrounded are nullified for yourself and all allies if any allies are Near.",
      "Glitter Glue": "Can disable and enable the effect for 0 AP.",
      "Impeccable Timing":
        "Spend 20 SP to activate Imperious for 1 turn even with less than full HP or above 0 PP. 0 AP.",
      "All-Mother":
        "Remove all Curses with Strength equal to or less than the Lajja Blessing Strength. Only if the character is willing.",
      "Adaptive Immunity": "Affects both Direct and True Damage.",
      "Weaved Fate": "Loom Blessing Strength = added Max SP.",
      "Handholding": "Spells can be cast using their partner's Mana.",
      "Clairvoyance": "+1 additional Reroll.",
      "Mother of Learning": "Can reuse the result of any previous roll, even of a different roll type.",
      "Social Faux Pas": "SP reduction for opponents is doubled.",
      "Saintly Aura": "All Chaste Blessings with degraded Strength are restored by +2 per post.",
      "Ritual Channeling": "Up to six Special Attacks can be stored at once.",
      "Chi Block": "Works on covered body parts unless covered by an Armor piece.",
      "One-Man Army": "All Direct and True Damage on Hordes is doubled.",
      "Lesser Key": "+1 additional Reroll.",
      "Empyreal Plane": "Lasts 2 turns.",
      "Blaze of Glory": "Burning a Soul resets the roll needed to nullify their Defeat back to 10 or greater.",
      "Composure": "The max negative PP they can gain is increased to −2000.",
      "Sacred Ground": "Curse Rolls are disabled while on the same Position as Sacred Ground.",
      "Life Advice": "Can raise an ally's Level by +2 in exchange for lowering theirs by −2.",
      "Virgin Hope":
        "+4 to all Offensive and Reactionary Rolls (not Sensitivity) for every Battle finished with all Virginities intact. Removed on losing a Virginity or Resting.",
      "Justice Enforcer": "Can be triggered if the target is Sinful or higher.",
      "Yoni Worship": "Can remove Stunted."
    },
    ban: [
      ["Malignus", e => e.n === "Malignus"],
      ["Enthrallment Traits", e => e.g === "Enthrallment"],
      ["Curse Traits", e => e.g === "Curse Traits"]
    ],
    banUnless: "Tarnished Heart"
  }
});
// Faithful Companion: an Ally with its own Character Sheet (o.comp: its tab; the Companion: cur.compOf, its owner's). Made here with the
// Companions' Default Stats, or an Ally's sheet picked. "Main Stats are Doubled" when Improved (Mastery, Refined Gold)
const FC = "Faithful Companion";
const FC_UP = { HP: 25, MM: 250, MR: 5, BPD: 2, AP: 1, TP: 1 }; // each Permanent Upgrade
// a Level Up "will Restore their Mana and HP to Full"
const compFull = t => {
  const c = symC(t);
  c.parts.forEach(p => (t.hp[p.n] = c.maxOf(p.n)));
  t.cur.mm = c.stats.MM;
};
// "All EP must be split between the Character and their Companion"
ENC_ACT.compEP = function () {
  const o = recOf(ST, FC),
    t = compTab(o),
    n = Math.min(Math.max(0, (o || {}).epTo | 0), ST.lvl.ep | 0);
  if (!t || !n) return;
  ST.lvl.ep -= n;
  t.lvl.ep = (t.lvl.ep | 0) + n;
  o.epTo = 0;
  log(FC, n + " EP to " + tabName(t) + " (" + t.lvl.ep + ")");
  commit();
};
const FC_BASE = { HP: 25, MM: 250, MR: 5, BPD: 2, AP: 1, TP: 1, SP: 0 };
const FC_SOUL_NO = new Set([
  "Prodigious Spellslinger",
  "Miasma Immunity",
  "Perfect Miasma Control",
  "Magical Girl Transformation",
  "Silver Heart",
  "Tarnished Heart",
  "Special",
  "Early Sacrifice Exchange",
  "Inked",
  "Tainted",
  "Tool Conversion",
  "Minion Recruitment",
  "Otherworldly Entity",
  FC,
  "Hard Worker"
]);
const compTab = o => (o && o.comp && tabOf(o.comp)) || null;
const compLock = (st, e) =>
  !(st.cur && st.cur.compOf)
    ? ""
    : e.b === "Soul" && FC_SOUL_NO.has(e.n)
      ? "A Companion cannot be given " + e.n
      : e.b === "Body" && e.g !== "Non-Human"
        ? "Non-Human is the only Body Characteristic a Companion can be given"
        : "";
ENC_ACT.compNew = function () {
  const o = recOf(ST, FC);
  if (!o || compTab(o)) return;
  const m = newState();
  m.id.name = "Companion of " + tabName(ST);
  m.id.type = ST.id.type === "Enemy" ? "Distinguished" : ST.id.type;
  Object.assign(m.base, FC_BASE);
  // 25 HP over the Body Parts in the usual proportions (a Heroine's 200: 100 and five of 20); it can be moved around on the Build page
  m.hpMax = { "Main Body": 10, "Head": 3, "Left Arm": 3, "Right Arm": 3, "Left Leg": 3, "Right Leg": 3 };
  m.cur.compOf = TAB_ID(ST);
  Object.assign(m.cur, { mm: FC_BASE.MM, sp: 0, ap: FC_BASE.AP, turn: ST.cur.turn });
  const t = spawnTab(m, ST, sideOf(ST));
  o.comp = TAB_ID(t);
  log(FC, tabName(t) + " stands beside " + tabName(ST));
  commit();
};
REG("Faithful Companion", {
  order: 20,
  entryUI(st, o, list, i) {
    const L = TABS.filter(t => t !== st && isAlly(t, st));
    return `<div class="flex"><label class="inline">Companion ${sel(
      `${list}.${i}.comp`,
      [["", "— pick their sheet —"]].concat(L.map(t => [TAB_ID(t), tabName(t)])),
      compTab(o) ? o.comp : "",
      'style="width:auto"'
    )}</label>${
      compTab(o)
        ? `<label class="inline">EP to them ${num(`${list}.${i}.epTo`, o.epTo | 0, "xs", 'min="0" max="' + (st.lvl.ep | 0) + '"')}</label><button class="sm" data-a="compEP">Give EP</button>`
        : '<button class="sm" data-a="compNew">Create their sheet</button>'
    }</div>`;
  },
  sync(st, o) {
    const t = compTab(o);
    if (t && !t.cur.compOf) t.cur.compOf = TAB_ID(st);
  },
  aura: {
    mods(owner, o, st) {
      if (o.comp && o.comp === TAB_ID(st) && masteryOn(owner, "Faithful Companion"))
        return ["HP", "MM", "MR", "SP", "AP", "TP", "BPD"].map(k => [k + "*", 2, "Faithful Companion (Improved)"]);
    }
  },
  // "All Traits that require a Specific Stage of Corruption can be used": cur.compOf in the Traits' Corruption Stage checks (ui-sheet.js,
  // specials.js, Trait records)
  always: {
    noSacrifice: st => !!st.cur.compOf || undefined,
    // "All Offensive, Evasion, Escape, Struggle, and Resistance Rolls are done with a 100 Sided Dice"
    dice(st, D) {
      if (st.cur && st.cur.compOf)
        ["ATT", "GRA", "LEW", "VIO", "CUR", "EVA", "ESC", "STR", "RES"].forEach(k => D[k] && (D[k] = 100));
    },
    // "Their HP will be Fully Restored after the Battle has Ended"
    battleEnd(st) {
      if (!st.cur.compOf) return;
      const c = computeFor(st);
      c.parts.forEach(p => (st.hp[p.n] = c.maxOf(p.n)));
    }
  },
  // "They are Incompatible with the following Traits: All Sensitivity Traits, All Style Traits, All Curse Traits"
  boosts: {
    on: st => !!(st.cur && st.cur.compOf),
    traits: {},
    ban: [
      ["Sensitivity or Style Traits as a Companion", e => e.b === "Physical" && ["Sensitivity", "Style"].includes(e.g)],
      ["Curse Traits as a Companion", e => e.b === "BCTrait" && e.g === "Curse Traits"]
    ]
  }
});
