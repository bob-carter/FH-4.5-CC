REG("Immortal", {
  order: 40,
  rules: { doubleEPNeed: 1 },
  // Knocked Unconscious (two of the conditions) is how an Immortal is Defeated
  defeatAt(st) {
    if (fxFlag(st, "unconscious")) return "yes";
  },
  damaged(st, o, r, p, part) {
    if (r.d > 0) {
      const t = immDamage(st, part, r.d);
      if (t) r.txt += t.slice(3) + " · ";
    }
    if (isInf(st, part) && r.d > 0) {
      r.txt += "Immortal: " + r.d + " damage, no HP lost · ";
      r.d = 0;
    }
    return r;
  },
  sensResult(st, o, total, chart) {
    if (total >= 56 && chart !== "Cock") {
      const K = immTurn(st);
      K.org++;
      if (K.org >= 3) {
        const t = immMark(st, "org");
        if (t) return t.slice(3);
      }
    }
  },
  struck(st, o, A, p) {
    if (p.type === "ATT" && p.part === "Head") return immMark(st, "head");
    if (["ATT", "SPELL"].includes(p.type) && p.part === "Mushroom Cap" && fgHost(st)) return immMark(st, "cap");
  },
  turnStart(st, o, notes) {
    if (st.cur.ap <= 0) {
      const x = immMark(st, "ap").slice(3);
      if (x) notes.push(x);
    }
  },
  statusAdded(st, o, n) {
    if (n === "Severed") {
      st.prompts = st.prompts.filter(p => p.title !== "Cleave");
      (st.log = st.log || []).unshift({
        title: "Immortal",
        body: "Cleave can't Defeat an Immortal",
        turn: st.cur.turn,
        t: Date.now()
      });
    }
  },
  // Immutable HP: damage is counted, not taken; in battle the Max HP of the immutable parts stays what it was when the battle started
  caps(st, o, C0) {
    const k = infiniteParts(st);
    if (!k || entityOf(st)) return;
    C0.notes.push(
      "Immortal: " +
        (k === "all" ? "every body part has" : "the Main Body has") +
        " Immutable HP (damage is counted, not taken; Max HP changes only with Level Ups)"
    );
    const M = st.cur.inBattle && st.cur.immMax;
    if (M) {
      const mo = C0.maxOf,
        ho = C0.hpOf;
      C0.maxOf = n => (M[n] != null && isInf(st, n) ? M[n] : mo(n));
      C0.hpOf = n => (M[n] != null && isInf(st, n) ? Math.min(st.hp[n] ?? M[n], M[n]) : ho(n));
    }
  },
  noSacrifice() {
    return true;
  },
  // whatever HP was lost comes back and counts toward the Max-Total-HP damage condition; 1000 PP and Concussed are conditions too
  sync(st, o) {
    const sC = computeFor(st);
    if (infiniteParts(st))
      sC.parts.forEach(p => {
        if (!isInf(st, p.n)) return;
        const mx = sC.maxOf(p.n),
          cur = sC.hpOf(p.n);
        if (cur < mx) {
          if (st.cur.inBattle) immDamage(st, p.n, mx - cur);
          st.hp[p.n] = mx;
        }
      });
    if (st.cur.inBattle) {
      if ((st.cur.pp | 0) >= 1000) immMark(st, "pp");
      if (st.status.some(s => s.name === "Concussed")) immMark(st, "conc");
    }
  },
  always: {
    battleStart(st) {
      st.cur.immK = { c: {} };
      delete st.cur.immMax;
      if (infiniteParts(st) && !entityOf(st)) {
        const c = computeFor(st),
          M = {};
        c.parts.forEach(p => {
          if (isInf(st, p.n)) M[p.n] = c.maxOf(p.n);
        });
        if (Object.keys(M).length) st.cur.immMax = M;
      }
    },
    battleEnd(st) {
      delete st.cur.immMax;
      st.cur.immK = { c: {} };
    }
  }
});
REG("Inked", {
  advanced: {
    init(o, e) {
      const tat = {};
      let li = 0;
      ADV_ROLLS.forEach(([r], j) => {
        let n = (o.k || {})[j] | 0;
        while (n-- > 0 && li < INK_LOCS.length) tat[INK_LOCS[li++]] = r;
      });
      o.adv.tat = tat;
    },
    contrib(o, e, X) {
      const tat = advOf(o, e).tat || {};
      let n = 0;
      for (const loc in tat) {
        const r = tat[loc];
        if (!r) continue;
        n++;
        X.add(r, 2, e.n + " · " + loc + " tattoo");
      }
      if (n) {
        X.add("SEN", 2 * n, e.n + " (" + n + " tattoo" + (n > 1 ? "s" : "") + ")");
        X.add("CORR", 2 * n, e.n + " (" + n + " tattoo" + (n > 1 ? "s" : "") + ")");
      }
    },
    chips(o, e) {
      const tat = advOf(o, e).tat || {};
      const n = Object.values(tat).filter(Boolean).length;
      return n
        ? `<span class="chip">${n} tattoo${n > 1 ? "s" : ""}</span><span class="chip neg">Sensitivity +${2 * n}</span><span class="chip neg">Corruption +${2 * n}</span>`
        : `<span class="chip">No tattoos yet</span>`;
    },
    raw(o, e) {
      const tat = advOf(o, e).tat || {};
      return Object.keys(tat)
        .filter(k => tat[k])
        .map(k => "   " + k + ": +2 " + RNAME[tat[k]]);
    },
    // the new layout (v0.7.36.0): the totals as tiles, then one tile per body part showing its tattoo, with its picker
    bui(o, i, e) {
      const tat = advOf(o, e).tat || (o.adv.tat = {});
      const n = Object.values(tat).filter(Boolean).length;
      const per = {};
      Object.values(tat).forEach(r => {
        if (r) per[r] = (per[r] || 0) + 2;
      });
      return `<div class="small muted">One tattoo per body part. Each gives +2 to its roll, +2 to all Sensitivity Rolls and +2 Corruption.</div>
     <div class="cytot"><span class="bprt"><span class="bprtk">Tattoos</span><b class="num">${n}</b></span><span class="bprt"><span class="bprtk">Sensitivity</span><b class="num neg">+${2 * n}</b></span><span class="bprt"><span class="bprtk">Corruption</span><b class="num neg">+${2 * n}</b></span><span class="bprt cytotp"><span class="bprtk">Roll bonuses</span><span class="small">${
       Object.keys(per).length
         ? Object.keys(per)
             .map(r => esc(RNAME[r]) + " +" + per[r])
             .join(" · ")
         : '<span class="muted">none</span>'
     }</span></span></div>
     <div class="inkg">${INK_LOCS.map(loc => `<label class="inkt${tat[loc] ? " on" : ""}"><span class="bprtk">${esc(loc)}</span><b>${tat[loc] ? "+2 " + esc(RNAME[tat[loc]]) : '<span class="muted">+ tattoo</span>'}</b>${sel(`chars.${i}.adv.tat.${loc}`, [["", "— none —"]].concat(ADV_ROLLS.map(([r, l]) => [r, "+2 " + l])), tat[loc] || "", `aria-label="${esc(loc)} tattoo"`)}</label>`).join("")}</div>`;
    },
    ui(o, i, e) {
      const tat = advOf(o, e).tat || (o.adv.tat = {});
      const n = Object.values(tat).filter(Boolean).length;
      const per = {};
      Object.values(tat).forEach(r => {
        if (r) per[r] = (per[r] || 0) + 2;
      });
      return `<div class="small muted" style="margin-bottom:6px">One tattoo per body part. Each tattoo gives +2 to its roll, +2 to all Sensitivity Rolls and +2 Corruption.</div>
     <div class="grid g4">${INK_LOCS.map(loc => `<div><label>${loc}</label>${sel(`chars.${i}.adv.tat.${loc}`, [["", "— none —"]].concat(ADV_ROLLS.map(([r, l]) => [r, "+2 " + l])), tat[loc] || "")}</div>`).join("")}</div>
     <div class="small" style="margin-top:6px"><b>${n}</b> tattoo${n === 1 ? "" : "s"} · Sensitivity <b class="neg">+${2 * n}</b> · Corruption <b class="neg">+${2 * n}</b>${
       Object.keys(per).length
         ? " · " +
           Object.keys(per)
             .map(r => RNAME[r] + " +" + per[r])
             .join(", ")
         : ""
     }</div>`;
    }
  }
});
REG("Inner Confidence", {
  order: 30,
  sync(st, o) {
    o.v = clamp(st.cur.icNet | 0, -99, 99); // no limit in the rule text; the slider's range
  },
  // everyone's landed and failed Offensive Rolls are counted, so the slider is right if the Characteristic is gained mid-battle
  always: {
    landed(A, T, p) {
      if (p && (OFFR.includes(p.type) || p.type === "SPELL")) A.cur.icNet = (A.cur.icNet | 0) + 1;
    },
    defended(st, p, k, A) {
      if (A && (OFFR.includes(p.type) || p.type === "SPELL")) A.cur.icNet = (A.cur.icNet | 0) - 1;
    },
    battleStart(st) {
      st.cur.icNet = 0;
    },
    battleEnd(st) {
      st.cur.icNet = 0;
    }
  }
});
// a roll that could place an equipped Pacification Equipment piece (its roll types)
const ipPE = st => {
  const t = st.roll.type || "";
  return (st.items || []).find(
    o => itemActive(o) && BYKEY[o.key].g === "Pacification Equipment" && peRolls(BYKEY[o.key]).includes(t)
  );
};
REG("Item Proficiency", {
  order: 20,
  // Pacification Equipment: proficient, double AP for a roll at the dice's maximum (roll.peMax); skill issue, the AP cost doubled
  apCost(st, o, w) {
    if (!ipPE(st)) return w;
    const s = ipState(st, ipPE(st));
    if (s.bad.has("Pacification Equipment")) w *= 2;
    if (s.pro.has("Pacification Equipment") && st.roll.peMax) w *= 2;
    return w;
  },
  raw(st, o, r, dice) {
    if (st.roll.peMax && ipState(st, ipPE(st)).pro.has("Pacification Equipment") && ipPE(st) && r < dice)
      return [dice, "Pacification Equipment proficiency: maximum Strength (double AP)"];
  },
  rollUI(st) {
    return ipPE(st) && ipState(st, ipPE(st)).pro.has("Pacification Equipment")
      ? `<div class="shrink"><label>&nbsp;</label>${chk("roll.peMax", st.roll.peMax, "Max Strength (double AP)")}</div>`
      : "";
  },
  afterRoll(st) {
    if (st.roll.peMax) st.roll.peMax = false;
  },
  // High Tech proficient: opponents' Tech Savvy Traits don't reach them (their Tech Items, cybernetics, Metallic Frame …)
  immuneTest(st, o, n, b, e) {
    return !!(e && e.g === "Tech Savvy" && ipState(st).pro.has("High Tech"));
  },
  advanced: {
    init(o, e) {
      const pro = [],
        bad = [];
      (e.k || []).forEach((k, j) => {
        if (!((o.k || {})[j] | 0)) return;
        const m = k[0].match(/^(Proficient|Skill Issue): (.*)$/);
        if (m) (m[1] === "Proficient" ? pro : bad).push(m[2]);
      });
      o.adv.pairs = [0, 1, 2].map(j => ({ pro: pro[j] || "", bad: bad[j] || "" }));
    },
    contrib(o, e, X) {
      ipState(X.st); // sets up their own picks
      const S = it => ipState(X.st, it),
        eqItems = X.st.items.filter(it => it.eq && !it.dropped && BYKEY[it.key]);
      const acc = eqItems.filter(it => /^Accessories/.test(BYKEY[it.key].s || "")),
        ap = acc.filter(it => S(it).pro.has("Accessory")).length,
        ab = acc.filter(it => S(it).bad.has("Accessory")).length;
      if (ap) X.add("SP", 2 * ap, e.n + " · Accessory (" + ap + " worn)");
      if (ab) X.add("SP", -2 * ab, e.n + " · Accessory skill issue (" + ab + " worn)");
      eqItems
        .filter(it => BYKEY[it.key].s === "Supernatural")
        .forEach(it => {
          if (S(it).pro.has("Supernatural")) X.add("MR*", 2, e.n + " · Supernatural item held");
          if (S(it).bad.has("Supernatural")) X.add("MR/", 2, e.n + " · Supernatural item held (skill issue)");
        });
    },
    chips(o, e) {
      const P = advOf(o, e).pairs || [];
      return (
        P.filter(p => p.pro || p.bad)
          .map(
            p => `<span class="chip pos">${esc(p.pro || "?")}</span><span class="chip neg">${esc(p.bad || "?")}</span>`
          )
          .join("") || `<span class="chip">None chosen</span>`
      );
    },
    raw(o, e) {
      return (advOf(o, e).pairs || [])
        .filter(p => p.pro || p.bad)
        .map(p => "   Proficient: " + (p.pro || "—") + " · Skill Issue: " + (p.bad || "—"));
    },
    // the new layout (v0.7.36.0): one card per Proficiency, Proficient and Skill issue side by side with what each does
    bui(o, i, e) {
      const A = advOf(o, e);
      const P = A.pairs || (A.pairs = [{}, {}, {}]);
      while (P.length < 3) P.push({});
      const used = [];
      P.forEach(p => {
        if (p.pro) used.push(p.pro);
        if (p.bad) used.push(p.bad);
      });
      const dup = used.filter((c, j) => used.indexOf(c) !== j);
      const opts = [["", "— none —"]].concat(Object.keys(IP_CATS));
      return `<div class="small muted">Up to three Item Categories. Each Proficiency needs a different category where their skill falters.</div>
     <div class="ipcs">${P.slice(0, 3)
       .map(
         (p, j) =>
           `<div class="ipc${p.pro ? " on" : ""}"><span class="bptag">${j + 1}</span><label class="bxtile"><span class="bprtk">Proficient</span>${sel(`chars.${i}.adv.pairs.${j}.pro`, opts, p.pro || "")}${p.pro ? `<span class="tiny">${esc(IP_CATS[p.pro][0])}</span>` : ""}</label><label class="bxtile"><span class="bprtk">Skill issue</span>${sel(`chars.${i}.adv.pairs.${j}.bad`, opts, p.bad || "")}${p.bad ? `<span class="tiny">${esc(IP_CATS[p.bad][1])}</span>` : ""}${p.pro && !p.bad ? '<span class="tiny warnline">⚠ pick a Skill issue for this Proficiency</span>' : ""}</label></div>`
       )
       .join("")}</div>
     ${dup.length ? `<div class="warnline small">⚠ Each category can only be used once (${esc([...new Set(dup)].join(", "))})</div>` : ""}`;
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      const P = A.pairs || (A.pairs = [{}, {}, {}]);
      while (P.length < 3) P.push({});
      const used = [];
      P.forEach(p => {
        if (p.pro) used.push(p.pro);
        if (p.bad) used.push(p.bad);
      });
      const dup = used.filter((c, j) => used.indexOf(c) !== j);
      const opts = [["", "— none —"]].concat(Object.keys(IP_CATS));
      return `<div class="small muted" style="margin-bottom:6px">Up to three Item Categories. Each Proficiency needs a different category where their skill falters.</div>
     <div class="tw"><table><tr><th>#</th><th>Proficient</th><th>Skill Issue</th></tr>${P.slice(0, 3)
       .map(
         (p, j) =>
           `<tr><td>${j + 1}</td><td>${sel(`chars.${i}.adv.pairs.${j}.pro`, opts, p.pro || "")}${p.pro ? `<div class="tiny">${esc(IP_CATS[p.pro][0])}</div>` : ""}</td><td>${sel(`chars.${i}.adv.pairs.${j}.bad`, opts, p.bad || "")}${p.bad ? `<div class="tiny">${esc(IP_CATS[p.bad][1])}</div>` : ""}${p.pro && !p.bad ? '<div class="warnline tiny">⚠ pick a Skill Issue for this Proficiency</div>' : ""}</td></tr>`
       )
       .join("")}</table></div>
     ${dup.length ? `<div class="warnline">⚠ Each category can only be used once (${esc([...new Set(dup)].join(", "))})</div>` : ""}`;
    }
  }
});
// Magic Null: Spells against them are nullified (incoming), their own Combat Spells and Magic Traits are disabled, and their
// rolls ignore Mana Barriers
// "Mana Barrier, Chastity Barrier, Items from Armory Creation or White Armory, and Phantom Armor are ignored as if they don't exist",
// and "Supernatural Item Effects harmlessly disperse": an Item that does nothing to a Character with Magic Null
const nullItem = o => !!o && !!BYKEY[o.key] && (!!o.vanish || !!o.milkMade || BYKEY[o.key].s === "Supernatural");
// why this Item does nothing here ("": it works): its user or the Character it is used on has Magic Null
const nullUse = (st, o, t) => {
  if (!nullItem(o)) return "";
  const w = [st, t].find(x => x && regRule(x, "magicNull"));
  return w ? itemName(o) + ": no effect (" + tabName(w) + "'s Magic Null)" : "";
};
let NULL_HIT = false; // the roll being accepted comes from a Character with Magic Null: Phantom Armor doesn't exist for it
const nullHit = (p, f) => {
  const was = NULL_HIT;
  NULL_HIT = !!(p && p.magNull);
  try {
    return f();
  } finally {
    NULL_HIT = was;
  }
};
REG("Magic Null", {
  order: 30,
  rules: { magicNull: 1, noCombatSpells: 1 },
  // Refined Gold (Improved): "Can allow Spells to affect them if they wish" (o.mnLet; magicImmune lets Spells through)
  entryUI(st, o, list, i) {
    if (typeof refinedHas !== "function" || !refinedHas(st, "Magic Null")) return "";
    return `<label class="inline small" style="margin-top:4px" title="Refined Gold: Can allow Spells to affect them if they wish (their own Magic Traits and Combat Spells stay Disabled)"><input type="checkbox" data-bind="${list}.${i}.mnLet" ${o.mnLet ? "checked" : ""}>Let Spells affect them (Refined Gold)</label>`;
  },
  send(st, o, P) {
    P.noBar = 1;
    P.magNull = 1;
  }
});
// Magic Resistant's d2; Refined Gold (Improved): +1 Additional Reroll when it comes up 2
function magicResD2(st) {
  const r = rnd(2);
  return r !== 1 && typeof refinedHas === "function" && refinedHas(st, "Magic Resistant") ? rnd(2) : r;
}
REG("Magic Resistant", {
  order: 30,
  // once per turn, a d2 for each active Sustained Spell on them: on a 1 it stops affecting them
  turnStart(st, o, notes) {
    fxList(st)
      .filter(e => e.sus)
      .forEach(e => {
        const r = magicResD2(st);
        if (r === 1) {
          removeEffect(st, e.id);
          notes.push("Magic Resistant: d2 = 1, " + e.name + " fizzles");
        } else notes.push("Magic Resistant: d2 = 2, " + e.name + " holds");
      });
  },
  // their own Mana costs are doubled
  manaCost(st, o, c) {
    return c * 2;
  },
  // Energy Blast and Anima still affect them
  reaction: {
    when: p => (p.type === "SPELL" || !!p.textSpell) && !/Energy Blast/.test(p.label || "") && !p.anima,
    label: "Magic Resistant (d2)",
    run: p => {
      const r = magicResD2(ST);
      if (r !== 1) return { txt: "d2 = 2: the Spell proceeds" };
      const MD = hasName(ST, "Magic Devour") && REGS["Magic Devour"];
      return { negate: 1, txt: "d2 = 1: the Spell fizzles" + (MD ? " · Magic Devour: " + MD.reaction.run(p).txt : "") };
    }
  }
});
// the Relic (o.relic, an Item of hers): "Any Item except Consumable or Unique … This Modification can only be given to One Item"
const mgRelics = st =>
  (st.items || []).filter(o => BYKEY[o.key] && BYKEY[o.key].s !== "Consumable" && !o.unique && !o.ppProxy);
const mgRelic = st => {
  const o = recOf(st, "Magical Girl Transformation");
  return (o && o.relic && (st.items || []).find(x => x.id === o.relic)) || null;
};
// why her Relic can't be used now ("" when it can)
const mgRelicBlock = st => {
  const x = mgRelic(st);
  if (!x) return "A Magical Girl transforms with her Relic: pick the Item on her Magical Girl Transformation entry.";
  if (x.dropped || x.stored) return "Her Relic (" + itemName(x) + ") isn't in her hands.";
  if (x.broken || (x.od != null && x.od <= 0)) return "Her Relic (" + itemName(x) + ") is destroyed until she Rests.";
  return "";
};
REG("Magical Girl Transformation", {
  order: 34,
  rules: { magicalGirl: 1 },
  entryUI(st, o, list, i) {
    return `<label class="inline small" style="margin-top:4px" title="Magical Transformation Relic: she transforms with it. Any Item except a Consumable or Unique one">Relic ${sel(`${list}.${i}.relic`, [["", "— none —"]].concat(mgRelics(st).map(x => [x.id, itemName(x)])), o.relic || "", 'style="width:auto"')}</label>`;
  },
  // "She will become Fallen upon reaching Damned"
  sync(st, o) {
    if ((o.tier | 0) !== 0 || st.id.type === "Enemy" || computeFor(st).stage !== "Damned") return;
    o.tier = 1;
    bcLog(st, "Magical Girl Transformation", "She reached Damned: she is now a Fallen Magical Girl");
  },
  // "If Damaged, the Relic will Completely Restore its ID during a Successful Short Rest or Long Rest"
  rest(st) {
    const x = mgRelic(st),
      mx = x && itemProps(BYKEY[x.key], x).od;
    if (!x || mx == null || (!x.broken && (x.od ?? mx) >= mx)) return "";
    x.od = mx;
    delete x.broken;
    return "her Relic (" + itemName(x) + ") is restored";
  },
  // Fallen: "All Rolls against Pure Magical Girls are Doubled"
  send(st, o, P, t) {
    if (!fallenVsPure(st, t)) return;
    sendX2(P, "against a Pure Magical Girl");
  },
  defendResult(st, o, win, p, k, lc) {
    if (!p || !fallenVsPure(st, tabOf(p.fromId))) return win;
    return defendX2(st, win, p, k, lc, "Fallen Magical Girl", "against a Pure Magical Girl");
  }
});
// the Elementals a character has access to (owned imbue entries)
const mbGuard = st => {
  const g = groupOf(st);
  return g
    ? g.members
        .map(tabOf)
        .find(
          x =>
            x &&
            x !== st &&
            isAlly(x, st) &&
            wallSpec(x, "Barrier Guardian") &&
            (computeFor(x).dice.BAR | 0) > 0 &&
            x.cur.mm >= (wallSpec(x, "Energy Efficient Barrier") ? 50 : 100)
        ) || null
    : null;
};
// the Mana a Barrier Roll needs to start: 100, or 50 with Energy Efficient Barrier
const mbMin = st => (wallSpec(st, "Energy Efficient Barrier") ? 50 : 100);
// Counter Barrier: the Body Part its Mana Blast Targets (chosen on the sheet; Main Body when the attacker has no such part)
const cbPartOf = (st, A) => {
  const o = advChar(st, "Mana Barrier"),
    want = (o && advOf(o, BYKEY[o.key]).cbPart) || "Main Body";
  return A && computeFor(A).parts.some(x => x.n === want) ? want : "Main Body";
};
const mbElems = st =>
  Object.keys(IMBUE)
    .filter(n => hasName(st, n))
    .map(n => n.split(":")[0]);
REG("Mana Barrier", {
  order: 5,
  // after their Barrier Roll: the Specialties (the Wall versions are in magic.js)
  barrierResult(st, o, res, p, t) {
    const has = n => wallSpec(st, n),
      A = tabOf(p.fromId),
      out = [],
      rolled = res.win;
    if (has("Elemental Absorption")) {
      const el = (p.imbue || []).map(n => n.split(":")[0]).find(e => mbElems(st).includes(e));
      if (el) {
        const g = manaGain(
          st,
          p.tier ? pkCost(p.tier, "Single", "Normal", 0) : p.dmgPotBase | 0,
          undefined,
          "Elemental Absorption"
        );
        out.push("Elemental Absorption: " + el + " absorbed (+" + g.n + " Mana" + g.to + ")");
        res.win = true;
      }
    }
    if (!res.win && has("Barrier Refund") && LAST_BAR_COST) {
      const r = rollTotal(st, "BAR");
      if (r.total >= t) {
        st.cur.mm += LAST_BAR_COST;
        out.push("Barrier Refund: " + r.total + " ≥ " + t + ", " + LAST_BAR_COST + " Mana back");
      } else {
        manaSpend(st, LAST_BAR_COST);
        out.push("Barrier Refund: " + r.total + " < " + t + ", the cost doubles (−" + LAST_BAR_COST + " Mana)");
      }
    }
    if (!res.win && has("Shatter Resistant") && st.cur.shatterTurn !== st.cur.turn) {
      st.cur.shatterTurn = st.cur.turn;
      res.win = true;
      out.push("Shatter Resistant: the broken Barrier still protects (once per turn)");
    }
    if (rolled && A && A !== st) {
      // a successful Barrier Roll (not a Shatter Resistant save)
      // Counter Barrier: a Mana Blast back, Spell Damage = the Barrier Roll, at the Body Part they chose
      if (has("Counter Barrier")) {
        pushIncoming(A, st, {
          type: "SPELL",
          label: "Counter Barrier (Mana Blast)",
          total: t,
          dmg: t,
          part: cbPartOf(st, A)
        });
        out.push("Counter Barrier: a " + t + " Mana Blast at " + tabName(A));
      }
      // Bounce: Combat Spells back on a win, non-damaging Spells on a 50+
      if (has("Bounce") && p.type === "SPELL" && ((p.dmg | 0) > 0 || t >= 50)) {
        pushIncoming(A, st, {
          type: "SPELL",
          label: "Bounce (" + p.label + ")",
          total: t,
          dmg: p.dmg | 0,
          part: "Main Body",
          textSpell: p.textSpell || null
        });
        out.push("Bounce: " + p.label + " reflected at " + tabName(A));
      }
    }
    // Bounce: a Non-Damaging Spell is reflected by Any Barrier Roll of 50 or more, failed ones too, and that protects them (user
    // ruling 2026-11-26)
    if (!rolled && A && A !== st && has("Bounce") && p.type === "SPELL" && !((p.dmg | 0) > 0) && t >= 50) {
      pushIncoming(A, st, {
        type: "SPELL",
        label: "Bounce (" + p.label + ")",
        total: t,
        dmg: 0,
        part: "Main Body",
        textSpell: p.textSpell || null
      });
      res.win = true;
      out.push("Bounce: " + p.label + " reflected at " + tabName(A) + " (Barrier Roll " + t + ")");
    }
    if (out.length) res.txt += " · " + out.join(" · ");
    return res;
  },
  // Heart Protection: a Barrier Roll after a failed Resistance Roll (not against Impregnation)
  // the Mana threshold for initiating a Barrier Roll (100; Energy Efficient Barrier: 50): below it, no Barrier Roll is offered
  chain(st, o, L0, p) {
    let L = L0;
    const low = manaHave(st) < mbMin(st);
    if (low)
      L = L.map(g =>
        Array.isArray(g)
          ? g.filter(k => k !== "BAR")
          : String(g)
              .split("|")
              .filter(k => k !== "BAR")
              .join("|")
      ).filter(g => (Array.isArray(g) ? g.length : g));
    // the chain is a list of groups (arrays of roll keys, encounter.js defenseChain): a Barrier group after a last Resistance group
    if (!low && wallSpec(st, "Heart Protection") && L.length) {
      const last = L[L.length - 1],
        res = Array.isArray(last) ? last.includes("RES") : last === "RES";
      const d = computeFor(st).dice;
      if (res && (d.BAR | 0) > 0 && !d.disabled.has("BAR")) return L.concat([Array.isArray(last) ? ["BAR"] : "BAR"]);
    }
    return L === L0 ? undefined : L;
  },
  // Barrier Guardian: a Near ally with it can make the Barrier Roll for them
  reaction: {
    has: () => !!mbGuard(ST),
    when: p => (OFFR.includes(p.type) || p.type === "SPELL") && !p.noBar,
    label: "Barrier Guardian (an ally's Barrier)",
    run: p => {
      const G = mbGuard(ST),
        r = rollTotal(G, "BAR");
      const c = manaAdj(r.raw, false);
      manaSpend(G, c);
      if (r.total >= (p.total | 0))
        return {
          negate: 1,
          txt: tabName(G) + "'s Barrier " + r.total + " vs " + p.total + ": blocked (−" + c + " Mana)"
        };
      return { txt: tabName(G) + "'s Barrier " + r.total + " vs " + p.total + ": shattered (−" + c + " Mana)" };
    }
  },
  // Barrier dice d100; Energy Efficient Barrier: they can choose a d50 in its place (the default; A.eeD100 keeps the d100)
  barrierDice(st) {
    return advHas(st, "Mana Barrier", A => (A.spec || []).includes("Energy Efficient Barrier") && !A.eeD100) ? 50 : 100;
  },
  advanced: {
    init(o, e) {
      const s = (e.k || []).filter((k, j) => (o.k || {})[j] | 0).map(k => k[0]);
      o.adv.spec = [s[0] || "", s[1] || ""];
    },
    contrib() {},
    chips(o, e) {
      const s = (advOf(o, e).spec || []).filter(Boolean);
      return s.length
        ? s.map(x => `<span class="chip">${esc(x)}</span>`).join("")
        : `<span class="chip">No Specialties chosen</span>`;
    },
    raw(o, e) {
      return (advOf(o, e).spec || []).filter(Boolean).map(s => "   Specialty: " + s);
    },
    // the new layout (v0.7.36.0): the two Specialties as tiles, then the Barrier die and the Mana it needs as tiles (Barrier Burst
    // keeps the classic calculator under them)
    bui(o, i, e) {
      const A = advOf(o, e);
      const S = A.spec || (A.spec = ["", ""]);
      const ee = S.includes("Energy Efficient Barrier");
      const opts = [["", "— choose —"]].concat(Object.keys(MB_SPECS));
      const need = ee ? 50 : 100,
        have = manaHave(ST);
      const classic = this.ui(o, i, e);
      const burst = classic.indexOf('<div class="calcgrid">');
      return `<div class="small muted">Barrier Rolls can follow a failed Evasion Roll or be made while Bound / Penetrated. They cost Mana equal to the number rolled. A failed Barrier shatters: Physical / Spell damage ×2, Grapple roll ×2, Lewd Pleasure ×2, Violate Sensitivity penalties ×2, Curse Strength ×2.</div>
     <div class="bxtiles">${[0, 1].map(j => `<label class="bxtile"><span class="bprtk">Specialty ${j + 1}</span>${sel(`chars.${i}.adv.spec.${j}`, opts, S[j] || "")}${S[j] ? `<span class="tiny">${esc(MB_SPECS[S[j]])}</span>` : ""}</label>`).join("")}</div>
     ${S[0] && S[0] === S[1] ? '<div class="warnline small">⚠ Choose two different Specialties</div>' : ""}
     <div class="cytot"><span class="bprt"><span class="bprtk">Barrier die</span><b class="num">d${need}</b></span><span class="bprt${have < need ? " bad" : ""}"><span class="bprtk">Mana needed to roll</span><b class="num">${need}</b><span class="tiny muted">you have ${have}${have < need ? " · not enough" : ""}</span></span></div>
     ${burst >= 0 ? classic.slice(burst) : ""}`;
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      const S = A.spec || (A.spec = ["", ""]);
      const ee = S.includes("Energy Efficient Barrier");
      const opts = [["", "— choose —"]].concat(Object.keys(MB_SPECS));
      const B = A.burst || {};
      const bs = boundSum(),
        es = peActive().reduce((s, r) => s + peBurstCost(r), 0),
        vc = PEN_HOLES.filter(h => (ST.pen[h] | 0) > 0).length;
      const burst = bs + es + 5 * vc + (B.extra | 0);
      const bp = regFirst("burstPay", ST, burst, true);
      return `<div class="small muted" style="margin-bottom:6px">Barrier Rolls can follow a failed Evasion Roll or be made while Bound / Penetrated. They cost Mana equal to the number rolled, success or failure. A failed Barrier shatters: Physical / Spell damage ×2, Grapple roll ×2, Lewd Pleasure ×2, Violate Sensitivity penalties ×2, Curse Strength ×2.</div>
     <div class="row">${[0, 1].map(j => `<div><label>Specialty ${j + 1}</label>${sel(`chars.${i}.adv.spec.${j}`, opts, S[j] || "")}${S[j] ? `<div class="tiny">${esc(MB_SPECS[S[j]])}</div>` : ""}</div>`).join("")}</div>
     ${S[0] && S[0] === S[1] ? '<div class="warnline">⚠ Choose two different Specialties</div>' : ""}
     ${ee ? `<div class="small">${chk(`chars.${i}.adv.eeD100`, !!A.eeD100, "Energy Efficient Barrier: roll the d100 instead of the d50")}</div>` : ""}
     ${
       S.includes("Counter Barrier")
         ? `<div class="small"><label class="inline">Counter Barrier aims at ${sel(
             `chars.${i}.adv.cbPart`,
             ["Main Body", "Head", "Left Arm", "Right Arm", "Left Leg", "Right Leg"].map(x => [x, x]),
             A.cbPart || "Main Body",
             'style="width:auto"'
           )}</label></div>`
         : ""
     }
     <div class="small" style="margin-top:6px">Barrier dice <b>d${ee && !A.eeD100 ? 50 : 100}</b> · needs at least <b>${ee ? 50 : 100}</b> Mana to roll (current ${manaHave(ST)}${manaHave(ST) < (ee ? 50 : 100) ? ' <span class="warnline">⚠ not enough</span>' : ""}).</div>
     ${S.includes("Barrier Burst") ? `<div class="calcgrid"><div><label>Bound Roll Strength</label><input class="n" value="${bs}" disabled></div><div><label>Equipment Roll Strength</label><input class="n" value="${es}" disabled></div><div><label>Holes penetrated × 5</label><input class="n" value="${vc} × 5" disabled></div><div><label>Adjustment</label>${num(`chars.${i}.adv.burst.extra`, B.extra | 0)}</div><div><label>Barrier Burst cost</label><div class="flex" style="gap:6px;flex-wrap:nowrap"><input class="n" value="${burst}" disabled><button class="alt" data-a="mbBurst" data-c="${burst}" ${burst && (bp ? !bp.err : manaHave(ST) >= burst) ? "" : "disabled"} title="${esc(bp ? bp.err || bp.txt : "Costs " + burst + " Mana")}">Burst</button></div></div></div><div class="tiny muted" style="margin-top:2px">Bound limbs and applied equipment come from the Combat Dashboard.</div>` : ""}`;
    }
  }
});
REG("Miasma Immunity", {
  rules: { curseImmune: 1 }
});
const MINION_TRAIT_NO = new Set([
  "Heroine Fallen",
  "Heroic Brainwashing",
  "Life Devour",
  "Level Drain",
  "Idealized Form"
]);
// what a Minion's Stats cost: [field, label, amount per step, cost per step, spent from]
const MINION_BUY = [
  ["tp", "+1 TP", 1, 4, "SP"],
  ["hp", "Main Body HP", 1, 2, "HP"],
  ["lh", "HP in each other Body Part", 1, 2, "HP"],
  ["mm", "+1 MM", 1, 5, "Mana"],
  ["ap", "+1 AP", 1, 8, "SP"],
  ["bpd", "+2 BPD", 2, 10, "HP"],
  ["dice", "+10 Dice Size", 10, 200, "Mana"]
];
// "The Stats of Any Minion is Determined by what the Creator is willing to Spend": from their Current SP, HP and Mana (a Rest restores
// them); the number of Minions, Created and Stored: their Max Total TP
function minionMake(i) {
  const n = {},
    c = { SP: 0, HP: 0, Mana: 0 };
  MINION_BUY.forEach(([k, , , cost, src]) => {
    n[k] = Math.max(0, Math.floor(+i[k] || 0));
    if (k === "dice") n[k] = Math.min(20, n[k]); // Max: 200
    if (k !== "lh") c[src] += n[k] * cost;
  });
  // "Minions possess the Same Number of Body Parts as a Regular Character. Any HP Spent on them can be freely distributed to Any Body Part"
  // (their own sheet's Max HP column moves it further)
  const m = newState(),
    P = computeFor(m)
      .parts.map(p => p.n)
      .filter(p => p !== "Main Body");
  c.HP += n.lh * 2 * P.length;
  c.SP = spCut(ST, c.SP);
  const out = TABS.filter(t => t.cur && t.cur.minionOf === TAB_ID(ST)).length + ST.cur.minionBox.length;
  const no = t => (note(t), false);
  if (out >= (C.stats.TP | 0))
    return no("Only " + (C.stats.TP | 0) + " Minions can be Created and Stored (their Max Total TP).");
  if (!n.hp || !n.dice) return no("A Minion needs HP and a Dice Size.");
  const spare = C.parts.reduce((a, p) => a + Math.max(0, C.hpOf(p.n) - 1), 0);
  if (c.SP > (ST.cur.sp | 0) || c.HP > spare || c.Mana > manaHave(ST))
    return no("Needs " + c.SP + " SP, " + c.HP + " HP and " + c.Mana + " Mana.");
  ST.cur.sp -= c.SP;
  let h = c.HP;
  ["Main Body"].concat(C.parts.map(p => p.n)).forEach(p => {
    const k = Math.min(h, Math.max(0, C.hpOf(p) - 1));
    if (k > 0) ST.hp[p] = C.hpOf(p) - k;
    h -= k;
  });
  if (c.Mana) manaSpend(ST, c.Mana);
  const x = masteryOn(ST, "Minion Recruitment") ? 2 : 1; // Mastery: "Main Stats are Doubled"
  m.uid = uid();
  m.id.name = "Minion " + (out + 1) + " of " + tabName(ST);
  m.id.type = "Distinguished";
  m.base = Object.assign(m.base, {
    HP: n.hp * x,
    MM: n.mm * x,
    MR: 0,
    SP: 0,
    AP: n.ap * x,
    TP: n.tp * x,
    BPD: 2 * n.bpd * x
  });
  m.hpMax = { "Main Body": n.hp * x };
  P.forEach(p => (m.hpMax[p] = n.lh * x));
  m.cur.mm = n.mm * x;
  m.cur.sp = 0;
  m.cur.ap = n.ap * x;
  m.cur.minionOf = TAB_ID(ST);
  m.cur.minionDice = 10 * n.dice;
  if (!recOf(ST, "Minion Recruitment")) m.cur.minionGift = 1; // lent by an item: gone with it
  ST.cur.minionBox.push(m);
  return (
    m.id.name +
    " Created and Stored: " +
    m.base.TP +
    " TP, " +
    m.base.HP +
    " HP, " +
    m.base.MM +
    " MM, " +
    m.base.AP +
    " AP, " +
    m.base.BPD +
    " BPD, d" +
    m.cur.minionDice +
    " · −" +
    c.SP +
    " SP, −" +
    c.HP +
    " HP, −" +
    c.Mana +
    " Mana"
  );
}
REG("Minion Recruitment", {
  order: 40,
  always: {
    // "Their Dice Size affects All Offensive and Reactionary Rolls with the exception of Sensitivity"
    dice(st, D) {
      const n = st.cur && st.cur.minionDice;
      if (n) ["ATT", "GRA", "LEW", "VIO", "CUR", "EVA", "ESC", "STR", "RES"].forEach(k => (D[k] ? (D[k] = n) : 0));
    }
  },
  // the Traits a Minion cannot be given (shown as a ban on the Minion's sheet)
  boosts: {
    on: st => !!(st.cur && st.cur.minionOf),
    traits: {},
    ban: [
      [
        "Heroine Fallen, Heroic Brainwashing, Life Devour, Level Drain or Idealized Form as a Minion",
        e => MINION_TRAIT_NO.has(e.n)
      ],
      // "Vehement Traits" are the Blessing and Curse Traits (user ruling 2026-12-16)
      ["Vehement (Blessing and Curse) Traits as a Minion", e => e.b === "BCTrait"]
    ]
  },
  // "A Character can Create or Remove Minions during a Successful Short Rest or Long Rest. A Minion can be Summoned or Stored for 1 AP":
  // the Stored ones, with the Items they carry, wait in cur.minionBox
  ability: {
    ui: () => {
      const B = ST.cur.minionBox || [],
        out = TABS.filter(t => t.cur && t.cur.minionOf === TAB_ID(ST)),
        rest = !ST.cur.inBattle;
      return (
        sel(
          "",
          (rest ? [["new", "Create a Minion"]] : [])
            .concat(B.map((m, j) => ["s" + j, "Summon " + m.id.name + " (1 AP)"]))
            .concat(out.map(t => ["p" + TAB_ID(t), "Store " + tabName(t) + " (1 AP)"]))
            .concat(rest ? B.map((m, j) => ["x" + j, "Remove " + m.id.name]) : []),
          "",
          'class="abil-in" data-in="m" style="width:auto"'
        ) +
        `<span class="tiny muted">${B.length + out.length} of ${C.stats.TP | 0} Minions</span>` +
        (rest
          ? MINION_BUY.map(
              ([k, lab, , cost, src]) =>
                `<label class="inline tiny">${lab} (${cost} ${src}) <input type="number" class="n s abil-in" data-in="${k}" min="0" value="0"></label>`
            ).join("")
          : "")
      );
    },
    ok: () =>
      ST.cur.inBattle && !(ST.cur.minionBox || []).length && !TABS.some(t => t.cur && t.cur.minionOf === TAB_ID(ST))
        ? "No Minions yet: they are Created during a Short or Long Rest"
        : "",
    use: i => {
      const B = (ST.cur.minionBox = ST.cur.minionBox || []),
        m = i.m || "new",
        pay = ST.cur.inBattle && auto("abilityCost");
      if (m !== "new" && m[0] !== "x") {
        if (pay && ST.cur.ap < 1) return (note("Needs 1 AP."), false);
        if (m[0] === "s") {
          const s = B[+m.slice(1)];
          if (!s) return false;
          B.splice(+m.slice(1), 1);
          s.cur.inBattle = ST.cur.inBattle;
          const t = spawnTab(s, ST, sideOf(ST));
          t.cur.minionOf = TAB_ID(ST);
          if (pay) ST.cur.ap--;
          return s.id.name + " Summoned Near them" + (pay ? " (1 AP)" : "");
        }
        const t = tabOf(m.slice(1));
        if (!t || t.cur.minionOf !== TAB_ID(ST)) return false;
        if (pay) ST.cur.ap--;
        B.push(JSON.parse(JSON.stringify(t)));
        removeTab(t);
        return tabName(t) + " Stored, with the Items in their Inventory" + (pay ? " (1 AP)" : "");
      }
      if (ST.cur.inBattle) return (note("Minions are Created or Removed during a Short or Long Rest."), false);
      if (m[0] === "x") {
        const s = B.splice(+m.slice(1), 1)[0];
        return s ? s.id.name + " Removed" : false;
      }
      return minionMake(i);
    }
  }
});
// One Spell Pony: one Spell (Combat Spells, Mana Barrier or one Magic Trait Spell) for 0 Mana, no other Spells
const ospName = o => ["Combat Spells", "Mana Barrier", o.osp || "its chosen Magic Trait Spell"][o.tier | 0];
function ospAllowed() {
  const o = recOf(ST, "One Spell Pony");
  if (!o) return true;
  const t = ST.roll.type || "",
    ts = curTraitSpell();
  if ((o.tier | 0) === 0) return t.startsWith("SPELL:");
  if ((o.tier | 0) === 1) return t === "BAR";
  return !!ts && ts.name === o.osp;
}
// the Magic Trait Spells it can choose: the character's Active Magic Traits (Spell headers first)
const traitSpellNames = () => {
  const L = ST.traits
    .filter(o => o.on !== false)
    .map(o => BYKEY[o.key])
    .filter(e => e && e.b === "Magic" && /\b(Spell|Active)\b/.test(e.meta || "") && !/AOE|Omni/.test(e.meta || ""));
  return [
    ...new Set(
      L.filter(e => /\bSpell\b/.test(e.meta))
        .concat(L)
        .map(e => e.n)
    )
  ];
};
// Combat Spells chosen: the Polemokinesis penalties taken (roll / HP / Sensitivity per tier) count twice; a tier with all three makes
// the Status Effects of its Combat Spells guaranteed (P.statusSure). Read from Polemokinesis's Advanced editor: [[tier, {roll, hp, sen}], …]
const ospPolemo = st => {
  const o = recOf(st, "Polemokinesis"),
    e = o && BYKEY[o.key];
  if (!o || !e) return [];
  const A = advOf(o, e);
  return PK_TIERS.filter(([n]) => pkPens(A, n)).map(([n]) => [n, A.t[n]]);
};
// Refined Gold (Improved): "Allows Any Equipped Enhanced Item to use its Spell for Zero Mana" (boosts.js tsMana)
const ospGoldFree = (st, it) => !!(it && it.eq) && refinedRaw(st, "One Spell Pony");
REG("One Spell Pony", {
  order: 30,
  mods(st, o) {
    if ((o.tier | 0) !== 0) return;
    const L = [];
    ospPolemo(st).forEach(([n, x]) => {
      const [, , r, hp, s] = PK_TIERS.find(t => t[0] === n),
        src = "One Spell Pony (doubled " + n + " ";
      if (x.roll) ["GRA", "ESC", "STR"].forEach(k => L.push([k, -r, src + "Roll penalty)"]));
      if (x.hp) L.push(["HP", -hp, src + "HP sacrifice)"]);
      if (x.sen) L.push(["SEN", s, src + "Sensitivity)"]);
    });
    return L;
  },
  send(st, o, P) {
    const t = st.roll.type || "";
    if ((o.tier | 0) !== 0 || P.type !== "SPELL" || !t.startsWith("SPELL:")) return;
    const x = (ospPolemo(st).find(([n]) => n === t.slice(6)) || [])[1];
    if (x && x.roll && x.hp && x.sen) {
      P.statusSure = 1;
      P.label += " (One Spell Pony: Status Effects guaranteed)";
    }
  },
  // Magic Trait Spell chosen: pick the Spell on the row, from the Magic Trait Spells the character has
  entryUI(st, o, list, i) {
    if ((o.tier | 0) !== 2) return "";
    const L = traitSpellNames();
    if (!L.length)
      return `<div style="margin-top:4px">${sel(`${list}.${i}.osp`, [["", "— no Magic Trait Spells taken —"]], "", "disabled")}<div class="tiny muted">Add an Active Magic Trait in Traits to choose it here.</div></div>`;
    return `<div style="margin-top:4px">${sel(`${list}.${i}.osp`, (L.includes(o.osp) ? [] : [["", "— choose the Magic Trait Spell —"]]).concat(L.map(n => [n, n])), L.includes(o.osp) ? o.osp : "")}</div>`;
  },
  block(st, o) {
    const ts = curTraitSpell();
    if (ts && ts.o && ts.o.item) return; // a Spell from an Enhanced Item
    if (rollIsSpell() && !ospAllowed() && !techPowered(st))
      return ["One Spell Pony", "Only " + ospName(o) + " can be cast"];
  }, // Full Mech with a Power Source, or Power Armor running: any Spell
  manaCost(st, o, v, c, spell) {
    const t = ST.roll.type || "";
    if (ospAllowed() && (spell || t === "BAR")) return 0;
  },
  rollUI(st, o, rtype, ts) {
    if (ts && ts.name && ospAllowed())
      return `<div class="small muted" style="flex-basis:100%">One Spell Pony: cast for 0 Mana.</div>`;
  },
  ability: {
    ui: () => {
      const o = recOf(ST, "One Spell Pony");
      if (!o || (o.tier | 0) !== 2) return `<span class="tiny muted">${esc(o ? ospName(o) : "")} for 0 Mana</span>`;
      const L = traitSpellNames();
      return L.length
        ? sel(
            "",
            (L.includes(o.osp) ? [] : [["", "— choose —"]]).concat(L.map(n => [n, n])),
            L.includes(o.osp) ? o.osp : "",
            'class="abil-in" data-in="k" style="width:auto"'
          )
        : '<span class="tiny muted">no Magic Trait Spells</span>';
    },
    use: i => {
      const o = recOf(ST, "One Spell Pony");
      if (!o) return false;
      if ((o.tier | 0) !== 2) return ospName(o) + " are cast for 0 Mana; every other Spell is blocked";
      if (!i.k) return false;
      o.osp = i.k;
      return i.k + " chosen: cast for 0 Mana, every other Spell blocked";
    }
  }
});
const entOf = st => TABS.find(t => entityOf(t) && t.cur.entity.by === TAB_ID(st) && !t.cur.entity.gone);
const soulCount = st => st.chars.filter(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].b === "Soul").length;
// Endow: "Number of Uses scale with Level or Category" (the Level, or Lowly 1 … Lord 5) in place of the number of Soul Characteristics
const entMax = st =>
  endowOn(st, "Otherworldly Entity")
    ? st.id.type === "Enemy"
      ? 1 + Math.max(0, ["Lowly", "Monstrous", "Devil", "Fiend", "Lord"].indexOf(st.enemy.cat))
      : Math.max(1, (st.lvl || {}).level | 0)
    : soulCount(st);
REG("Otherworldly Entity", {
  order: 40,
  // an Entity can't take Sensitivity, Style or Vehement Traits (shown as a ban on the Entity's sheet)
  boosts: {
    on: st => !!entityOf(st),
    traits: {},
    ban: [
      [
        "Sensitivity, Style or Vehement (Blessing and Curse) Traits",
        e => ["Sensitivity", "Style"].includes(e.g) || e.b === "BCTrait"
      ]
    ]
  },
  orders: { "always.turnStart": 42 },
  sync(st, o) {
    const en = entOf(st);
    setCond(o, "Entity summoned", !!en && !en.cur.entity.partial); // a Partial Summon: "the Summoner will not suffer Any Penalties"
  },
  rest(st, o) {
    if (st.cur.entUses) {
      st.cur.entUses = 0;
      return "Otherworldly Entity: summons restored";
    }
  },
  // an Entity whose time is up (or that was dismissed) leaves the encounter
  commit() {
    const gone = TABS.filter(t => entityOf(t) && t.cur.entity.gone);
    gone.forEach(t => {
      const by = tabOf(t.cur.entity.by);
      removeTab(t);
      if (ST === t) ST = by || TABS[0];
      TABS.forEach(x => {
        x.incoming = (x.incoming || []).filter(p => p.fromId !== TAB_ID(t));
        if (x.roll.vs === TAB_ID(t)) x.roll.vs = "";
      });
      if (by) {
        const o = soulRec(by, "Otherworldly Entity"),
          it = endowItem(by, "Otherworldly Entity");
        if (it) it.od = 0; // Endow: "Item HP is Reduced to Zero once Entity has been dismissed"
        if (o) {
          setCond(o, "Entity summoned", false);
          o.entTraits = JSON.parse(JSON.stringify(t.traits || [])); // the next one starts with them ("can be freely changed")
        }
      }
    });
  },
  // the Entity itself (st.cur.entity): True Damage (Physical = summoner Max HP ÷ 10, Spell = Max MM ÷ 50), infinite HP and Mana, a turn limit
  always: {
    // a Partial Summon: "Only their Authority will be usable" (unless the Seal lets it act: entity.acts)
    block(st) {
      const en = entityOf(st);
      if (en && en.partial && !en.acts) return ["Partial Summon", "only the Demon's Authority is usable"];
    },
    send(st, P) {
      const en = entityOf(st);
      if (en && (P.type === "ATT" || P.type === "SPELL") && !P.textSpell) {
        const sp = P.type === "SPELL" || !!st.roll.entSpell;
        P.trueDmg = sp ? en.spell : en.phys;
        P.dmg = 0;
        P.label += " (" + P.trueDmg + " " + (sp ? "Spell" : "Physical") + " True Damage)";
      }
    },
    manaCost(st) {
      if (entityOf(st)) return 0;
    },
    damaged(st, r, p, part) {
      if (entityOf(st) && isInf(st, part) && r.d > 0) {
        r.txt += "Entity: " + r.d + " damage, no HP lost · ";
        r.d = 0;
      }
      return r;
    },
    caps(st, C0) {
      if (entityOf(st)) C0.notes.push("Otherworldly Entity: infinite HP and Mana");
    },
    sync(st) {
      if (!entityOf(st)) return;
      const sC = computeFor(st);
      sC.parts.forEach(p => {
        const mx = sC.maxOf(p.n),
          cur = sC.hpOf(p.n);
        if (cur < mx) st.hp[p.n] = mx;
      });
      st.cur.mm = sC.stats.MM;
    },
    rollUI(st, rtype, ts, R) {
      if (entityOf(st) && (R.type === "ATT" || rtype.startsWith("SPELL:")))
        return `<div class="shrink"><label>&nbsp;</label>${chk("roll.entSpell", R.entSpell, "Deal Spell Damage instead")}</div>`;
    },
    turnStart(st, notes) {
      const en = entityOf(st);
      if (en && !en.gone) {
        en.turns--;
        if (en.turns <= 0) {
          en.gone = 1;
          notes.push("The Entity's time is up: it returns to its world");
        } else notes.push("Entity: " + en.turns + " turns left");
      }
    },
    battleEnd(st) {
      const en = entOf(st);
      if (en) en.cur.entity.gone = 1;
    }
  },
  ability: {
    toggle: () => !!entOf(ST),
    ui: () => {
      const e = entOf(ST);
      return `<span class="tiny muted">${e ? esc(e.cur.entity.turns + " turns left") : esc((ST.cur.entUses | 0) + " / " + entMax(ST) + " summons used")}</span>${
        !e && sealHeld(ST)
          ? sel(
              "",
              [
                ["", "Complete Summon"],
                ["half", "Partial Summon (" + fl((C.stats.AP | 0) / 2) + " AP)"]
              ],
              "",
              'class="abil-in" data-in="m" style="width:auto"'
            )
          : ""
      }`;
    },
    ok: () =>
      entOf(ST)
        ? ""
        : (ST.cur.entUses | 0) >= entMax(ST)
          ? "Summon limit reached (a Rest restores it)"
          : auto("abilityCost") && ST.cur.ap < 1
            ? "Summoning costs all AP"
            : "",
    use: i => {
      const old = entOf(ST);
      if (old) {
        old.cur.entity.gone = 1;
        return "Entity dismissed (its unused turns are lost)";
      }
      const s = C.stats,
        partial = !!(i && i.m === "half" && sealHeld(ST)), // "Summoned for Half (Rounded Down) the Summoner's Total AP"
        cost = fl((s.AP | 0) / 2),
        ap = fl((s.AP | 0) / 2),
        turns = fl((s.SP | 0) / 10),
        phys = fl((s.HP | 0) / 10), // Max Total HP: the HP stat
        spell = fl((s.MM | 0) / 50),
        traits = fl((s.TP | 0) / 2);
      if (turns < 1) {
        note("Max SP ÷ 10 is 0: the Entity would have no turns.");
        return false;
      }
      if (partial && auto("abilityCost") && ST.cur.ap < cost) {
        note("A Partial Summon needs " + cost + " AP.");
        return false;
      }
      const e = newState();
      e.id.name = "Entity of " + tabName(ST);
      e.id.type = "Distinguished";
      e.base.AP = ap;
      e.base.TP = traits;
      e.cur.entity = { by: TAB_ID(ST), turns, phys, spell };
      if (partial) e.cur.entity.partial = 1;
      e.traits = ((soulRec(ST, "Otherworldly Entity") || {}).entTraits || [])
        .slice(0, traits)
        .map(o => Object.assign(JSON.parse(JSON.stringify(o)), { id: uid() }));
      e.cur.ap = ap;
      e.cur.inBattle = true;
      e.cur.turn = 1;
      const sx = sealSummon(ST, e);
      e.cur.ap = e.base.AP;
      e.traits = e.traits.slice(0, e.base.TP);
      const en = e.cur.entity;
      spawnTab(e, ST, sideOf(ST));
      const spent = !auto("abilityCost") ? 0 : partial ? cost : ST.cur.ap;
      ST.cur.ap -= spent;
      if (partial)
        return finish(
          "Partial Summon, " +
            en.turns +
            " turns, no Penalties: " +
            (en.acts
              ? e.base.AP +
                " AP, " +
                en.phys +
                " Physical / " +
                en.spell +
                " Spell True Damage, up to " +
                e.base.TP +
                " Traits"
              : "only the Demon's Authority is usable") +
            " · −" +
            spent +
            " AP" +
            sx
        );
      return finish(
        "Entity summoned Near them for " +
          turns +
          " turns: d200, infinite HP and Mana, " +
          ap +
          " AP, " +
          phys +
          " Physical / " +
          spell +
          " Spell True Damage, up to " +
          traits +
          " Traits (not Sensitivity, Style or Vehement)" +
          (spent ? " · −" + spent + " AP (all)" : "") +
          sx
      );
      function finish(t) {
        ST.cur.entUses = (ST.cur.entUses | 0) + 1;
        return t;
      }
    }
  }
});
REG("Perfect Miasma Control", {
  order: 10,
  // a Curse only activates when allowed on its row
  resistCurse(st, o, row) {
    if (!bcS(row).allow) return { ok: true, total: "—", txt: "Perfect Miasma Control: not activated" };
  },
  curseControls(st, o, i, row) {
    return `<label class="tiny">${chk(`bc.${i}.s.allow`, !!(row.s || {}).allow, "allow")}</label>`;
  }
});
REG("Polemokinesis", {
  advanced: {
    init(o, e) {
      const t = {};
      PK_TIERS.forEach(([n], i) => {
        const k = o.k || {};
        t[n] = { roll: !!k[4 * i + 1], hp: !!k[4 * i + 2], sen: !!k[4 * i + 3] };
        if (k[4 * i] && !k[4 * i + 1] && !k[4 * i + 2] && !k[4 * i + 3]) t[n].roll = true;
      });
      o.adv.t = t;
    },
    contrib(o, e, X) {
      const A = advOf(o, e),
        mast = masteryOn(X.st, "Polemokinesis"); // Mastery: the penalties are lifted, the tiers and bonuses stay
      PK_TIERS.forEach(([n, , r, hp, s, mm]) => {
        const x = (A.t || {})[n] || {};
        if (!pkPens(A, n)) return;
        const src = e.n + " · " + n;
        X.add("MM", mm, src + " unlocked");
        if (mast) return;
        if (x.roll) {
          X.add("GRA", -r, src + " (Roll penalty)");
          X.add("ESC", -r, src + " (Roll penalty)");
          X.add("STR", -r, src + " (Roll penalty)");
        }
        if (x.hp) X.add("HP", -hp, src + " (HP sacrifice)");
        if (x.sen) X.add("SEN", s, src + " (Sensitivity)");
      });
    },
    spells(o, SS, g) {
      const A = advOf(o, BYKEY[o.key]);
      const sdF = (g("SD").mul || 1) / (g("SD").div || 1);
      return PK_TIERS.filter(([n]) => pkPens(A, n)).map(([n, base]) => {
        const p = o.rentK ? 1 : pkPens(A, n); // Soul Rend: "Bonuses from taking Multiple Penalties are Disabled"
        return { tier: n, base, pens: p, dmg: fl((base * (p >= 2 ? 2 : 1) + SS.SD) * sdF), cheap: p >= 3 };
      });
    },
    chips(o, e) {
      const A = advOf(o, e);
      const on = PK_TIERS.filter(([n]) => pkPens(A, n)).map(([n]) => n);
      return on.length
        ? on
            .map(
              n => `<span class="chip pos">${n}${pkPens(A, n) >= 2 ? " ×2" : ""}${pkPens(A, n) >= 3 ? " ½" : ""}</span>`
            )
            .join("")
        : `<span class="chip">No Spell Tiers unlocked</span>`;
    },
    raw(o, e) {
      const A = advOf(o, e);
      return PK_TIERS.filter(([n]) => pkPens(A, n)).map(([n]) => {
        const x = A.t[n];
        return (
          "   " +
          n +
          ": " +
          [x.roll && "Roll penalty", x.hp && "HP sacrifice", x.sen && "Sensitivity"].filter(Boolean).join(", ")
        );
      });
    },
    // the new layout (v0.7.36.0): one card per tier with its base damage, the three penalty switches and what they unlock (Mana,
    // Spell damage, cost for Single / AOE / Omni, Cast); Spell type as buttons and the Casting mode below
    bui(o, i, e) {
      const A = advOf(o, e);
      A.t = A.t || {};
      const R = ST.roll;
      const type = R.spType || "Single",
        mode = R.spMode || "Normal";
      const sp = C.spell || [];
      const cards = PK_TIERS.map(([n, base, r, hp, s, mm]) => {
        const p = pkPens(A, n),
          x = A.t[n] || {},
          S = sp.find(z => z.tier === n);
        return `<div class="pkc${p ? " on" : ""}"><div class="pkch"><b>${esc(n)}</b>${p >= 3 ? '<span class="bptag on">½ cost</span>' : p >= 2 ? '<span class="bptag on">×2 dmg</span>' : ""}<span class="tiny muted">base ${base}</span></div>
          <div class="pkcs">${chk(`chars.${i}.adv.t.${n}.roll`, x.roll, "Roll penalty −" + r)}${chk(`chars.${i}.adv.t.${n}.hp`, x.hp, "Max HP −" + hp)}${chk(`chars.${i}.adv.t.${n}.sen`, x.sen, "Sensitivity +" + s)}</div>
          ${p ? `<div class="pkco"><span><span class="bprtk">MM</span><b>+${mm}</b></span><span><span class="bprtk">Spell dmg</span><b>${S ? S.dmg : "—"}</b></span><span><span class="bprtk">Cost S / A / O</span><b>${["Single", "AOE", "Omni"].map(t => pkCost(n, t, "Normal", p)).join(" / ")}</b></span></div><button class="sm alt" data-a="castSpell" data-t="${esc(n)}">Cast</button>` : '<div class="tiny muted">Switch on a penalty to unlock this tier.</div>'}</div>`;
      }).join("");
      return `<div class="small muted">Switch on at least one penalty to unlock a tier (+MM). Two penalties double that tier's Spell Damage; three also halve its Mana cost.</div>
     <div class="pkcards">${cards}</div>
     <div class="bxtiles"><label class="bxtile"><span class="bprtk">Spell type</span>${sel(
       "roll.spType",
       Object.keys(PK_TYPES).map(k => [k, k]),
       type
     )}<span class="tiny muted">${esc(PK_TYPES[type][1])}</span></label><label class="bxtile"><span class="bprtk">Casting mode</span>${sel(
       "roll.spMode",
       Object.keys(PK_MODES).map(k => [k, k + " (" + PK_MODES[k][0] + ")"]),
       mode
     )}<span class="tiny muted">${esc(PK_MODES[mode][1])}</span></label></div>
     ${sp.length ? `<div class="small">With these options: ${sp.map(z => `${esc(z.tier)} <b>${pkCost(z.tier, type, mode, z.pens)}</b> Mana`).join(" · ")} · current Mana ${ST.cur.mm}. All Combat Spells are Immediate; the Act composer uses the same type and mode.</div>` : ""}`;
    },
    ui(o, i, e) {
      const A = advOf(o, e);
      A.t = A.t || {};
      const R = ST.roll;
      const type = R.spType || "Single",
        mode = R.spMode || "Normal";
      const sp = C.spell || [];
      let h = `<div class="small muted" style="margin-bottom:6px">Tick at least one penalty to unlock a tier (+MM). Two penalties double that tier's Spell Damage; three also halve its Mana cost.</div>
     <div class="tw"><table class="pkt"><tr><th>Tier</th><th class="num">Base dmg</th><th>Roll penalty<div class="tiny muted">Grapple/Escape/Struggle</div></th><th>HP sacrifice<div class="tiny muted">Max HP</div></th><th>Sensitivity<div class="tiny muted">all Sensitivity Rolls</div></th><th class="num">MM</th><th class="num">Spell dmg</th><th class="num">Cost<div class="tiny muted">Single / AOE / Omni</div></th><th></th></tr>`;
      for (const [n, base, r, hp, s, mm] of PK_TIERS) {
        const p = pkPens(A, n),
          x = A.t[n] || {};
        const S = sp.find(z => z.tier === n);
        h += `<tr class="${p ? "" : "muted"}"><td><b>${n}</b>${p >= 3 ? ' <span class="chip pos">½ cost</span>' : p >= 2 ? ' <span class="chip pos">×2 dmg</span>' : ""}</td><td class="num">${base}</td>
       <td>${chk(`chars.${i}.adv.t.${n}.roll`, x.roll, "−" + r)}</td><td>${chk(`chars.${i}.adv.t.${n}.hp`, x.hp, "−" + hp + " HP")}</td><td>${chk(`chars.${i}.adv.t.${n}.sen`, x.sen, "+" + s)}</td>
       <td class="num">${p ? "+" + mm : "—"}</td><td class="num"><b>${S ? S.dmg : "—"}</b></td><td class="num">${p ? ["Single", "AOE", "Omni"].map(t => pkCost(n, t, "Normal", p)).join(" / ") : "—"}</td>
       <td>${p ? `<button class="sm alt" data-a="castSpell" data-t="${n}" title="Roll this spell in the Actions and Reactions with the casting options below">Cast</button>` : ""}</td></tr>`;
      }
      h += `</table></div>
     <div class="row" style="margin-top:8px"><div><label>Spell type</label>${sel(
       "roll.spType",
       Object.keys(PK_TYPES).map(k => [k, k === "AOE" ? "Area-of-Effect (AOE)" : k === "Single" ? "Single-Target" : k]),
       type
     )}<div class="tiny muted">${esc(PK_TYPES[type][1])}</div></div>
      <div><label>Casting mode</label>${sel(
        "roll.spMode",
        Object.keys(PK_MODES).map(k => [k, k + " (" + PK_MODES[k][0] + ")"]),
        mode
      )}<div class="tiny muted">${esc(PK_MODES[mode][1])}</div></div></div>
     ${sp.length ? `<div class="small" style="margin-top:6px">With these options: ${sp.map(z => `${z.tier} <b>${pkCost(z.tier, type, mode, z.pens)}</b> Mana`).join(" · ")} · current Mana ${ST.cur.mm}. All Combat Spells are Immediate. The Actions and Reactions uses the same type and mode.</div>` : ""}`;
      return h;
    }
  }
});
REG("Popularity Contest", {
  order: 30,
  // a roll of at least half the target's Max SP succeeds outright (while SP > 0)
  send(st, o, P, t, info) {
    const type = rollInfoType(info);
    if (st.cur.sp > 0 && OFFR.includes(type) && info.pct != null) {
      const raw = Math.round(info.pct * (C.dice[type] || 100)),
        need = fl((computeFor(t).stats.SP | 0) / 2);
      if (raw >= need) {
        P.def = [];
        P.label += " (Popularity Contest: " + raw + " ≥ " + need + ", succeeds)";
      }
      P.top = raw >= need;
      P.bot = raw < need;
    }
  }, // what the top / bottom 20% triggers follows success / failure
  // defending works the same way: the die (no modifiers) at least half the attacker's Max SP wins
  defendResult(st, o, win, p, k, lc) {
    const A = tabOf(p.fromId);
    if (!(st.cur.sp > 0) || !A || !lc || !["EVA", "ESC", "STR", "RES", "SHD", "BAR"].includes(k)) return win;
    if (win) {
      lc.top = true;
      lc.bot = false;
      return win;
    }
    const need = fl((computeFor(A).stats.SP | 0) / 2);
    if ((lc.raw | 0) >= need) {
      lc.top = true;
      lc.bot = false;
      log("Popularity Contest", "Roll " + lc.raw + " ≥ " + need + " (half " + tabName(A) + "'s Max SP): succeeds");
      return true;
    }
    lc.top = false;
    lc.bot = true;
    return win;
  },
  // at 0 SP: a penalty equal to Max SP
  mods(st, o) {
    const mx = st.cur._spMax | 0;
    if ((st.cur.sp | 0) <= 0 && mx)
      return ["ATT", "LEW", "GRA", "VIO", "CUR", "EVA", "ESC", "STR", "RES", "SHD", "BAR"].map(k => [
        k,
        -mx,
        "Popularity Contest (0 SP)"
      ]);
  },
  sync(st, o) {
    st.cur._spMax = computeFor(st).stats.SP | 0;
  }
});
// Righteous / Tainted: Branded Blessings and Curses (Tainted ones have Strength 50), disabled while their body part is at 0 HP
function brandSync(st, o, b) {
  const sC = computeFor(st);
  let k = 0;
  (st.bc || []).forEach(x => {
    const e = BYKEY[x.key];
    if (!e || e.b !== b || !x.branded) return;
    if (b === "Curse" && (x.str | 0) !== 50) {
      x.str = 50;
    }
    const dead = x.loc && sC.parts.some(p => p.n === x.loc) && sC.hpOf(x.loc) <= 0;
    if (dead && !x.dis) {
      x.dis = true;
      x.brandOff = 1;
    } else if (!dead && x.brandOff) {
      x.dis = false;
      delete x.brandOff;
    }
    if (!dead) k++;
  });
  o.v = o._via ? 0 : k; // lent by an item: Righteous' Doubled Penalty comes from mods-koinos.js, Tainted has "No Bonuses"
}
REG("Prodigious Spellslinger", {
  // Trait boosts while it's active (boosts.js reads TRAIT_BOOSTS, filled from here), or while Crocell is summoned
  boosts: {
    on: st => charOn(st, "Prodigious Spellslinger") || crocellOn(st),
    traits: {
      "Overcharged": "Extra Damage if the number rolled is within the top 40%.",
      "Lock On": "AOE Spells can be made guaranteed for double the Mana.",
      "Spell Magnet": "Dispelled upon two Spells.",
      "Double Cast": "Two additional Combat Spells for zero action on their next turn.",
      "Boom Expert": "AOE Spell cost is halved (rounded down).",
      "Omni-Directional": "Omni AP cost is lowered to 2 AP.",
      "Rune Trap": "All body parts are targeted.",
      "Magic Mimicry": "Can choose any Spell used by the last character from their previous turn.",
      "Copycat": "Can mimic and keep two Magic Traits.",
      "Charge Party": "Can Charge all allies.",
      "Careful Casting": "AOE and Omni Combat Spells never target allies.",
      "Selective Casting": "No additional AP cost.",
      "Rapid Fire": "Three Rapid Combat Spells can be cast back to back for 1 AP.",
      "Power Bomb": "Power AOE Combat Spells can target all characters.",
      "Dense Mix":
        "Combine Rapid, Power and Dense into one attack: roll doubled, damage tripled, all body parts targeted. Mana cost is tripled.",
      "Combo Spell":
        "Spend 1 TP to make a Combo Spell into a Magic Trait, permanently usable, regaining the Spells that made it.",
      "Mana Drip": "Increased to +½ (rounded down) of MR for every successful Offensive Roll.",
      "Sharing Is Caring": "Can transfer Mana to another Near or Far ally.",
      "Mana Aura": "Can transfer Mana to all Near or Far allies.",
      "Fatigue": "Can affect Near and Far opponents.",
      "Mana Cocoon": "Mana depleted is halved.",
      "Mana Loan": "Turns before receiving a penalty +5.",
      "Magic Devour": "Remove one Physical or Elemental Status Effect per Spell devoured.",
      "Anti-Magic": "Spell Tier is lowered to Moderate.",
      "Incorporeal": "Spell Tier is lowered to Moderate.",
      "Shift Phase": "Become invincible to everything for 1 turn. Once per Battle.",
      "Armory Creation":
        "Mana cost is halved (rounded down). Materialized Weapon and Ammo Damage and Shield OD are doubled (applied).",
      "Phantom Armor": "Mana cost is halved (rounded down)."
    }
  }
});
// Reserved Spirit: Combat Spells cost half the Mana, Mana Barrier double
REG("Reserved Spirit", {
  order: 30,
  manaCost(st, o, c, c0, spell) {
    return spell ? (st.roll.type.startsWith("SPELL:") ? fl(c / 2) : c) : resOn(st, "Reserved Spirit") ? c : c * 2; // Resonate
  }
});
// Reckless Drive: Combat Spells cost double the Mana, Mana Barrier half
REG("Reckless Drive", {
  order: 30,
  manaCost(st, o, c, c0, spell) {
    return spell ? (st.roll.type.startsWith("SPELL:") && !resOn(st, "Reckless Drive") ? c * 2 : c) : fl(c / 2); // Resonate
  }
});
REG("Righteous", {
  order: 30,
  sync(st, o) {
    brandSync(st, o, "Blessing");
  },
  bcRowUI(st, o, i, row, e) {
    if (e.b === "Blessing")
      return `<div class="tiny" style="margin-top:3px">${chk("bc." + i + ".branded", !!row.branded, "Branded (Righteous)")}</div>`;
  }
});
const SIN = ["Pride", "Lust", "Gluttony", "Greed", "Sloth", "Wrath", "Envy"];
// Sloth: after an action (a roll or a Neutral Action Spell), repeat it once for 0 AP (Mana is still paid)
const slothOffer = () =>
  prompt_("Sloth", "Repeat the same action once more (no AP; Mana is still paid)?", [
    { label: "Repeat", fn: "slothRepeat", cls: "alt" },
    { label: "No", fn: "none" }
  ]);
const sinOf = st => {
  const o = recOf(st, "Sin Embodiment");
  return o ? o.tier | 0 : -1;
};
