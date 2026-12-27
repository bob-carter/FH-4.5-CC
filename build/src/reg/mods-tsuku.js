// ======================= TSUKUMOGAMI, phase 3: Idios Kosmos Resonate and Ideal, Sanctified's Twin Soul and Shared Ego ==============
// (ITEM-MODS-PROPOSAL.md; the per-Soul readings are user rulings 2026-10-30). An item's Souls: its Soul (m.soul, m.mode) and, with
// Sanctified's Twin Soul, a second one (m.soul2, m.mode2).
// Resonate: an equipped item whose Soul matches one the wearer has themselves (not one given by an item) heightens it (resOn).
// Ideal: the item itself, equipped or not (idealOn); Sanctified's Shared Ego gives the Ideal effects of that item to other equipped
// items the wearer picks (m.ego: {item id: true}).
function tsukuSouls(o) {
  const m = modOn(o, "Tsukumogami");
  if (!m) return [];
  const L = [];
  const add = (k, mode, second) => k && BYKEY[k] && L.push({ key: k, n: BYKEY[k].n, mode: mode || "", m, second });
  add(m.soul, m.mode, 0);
  if (blessedHas(o, "Twin Soul")) add(m.soul2, m.mode2, 1);
  return L;
}
const tsukuHas = (o, n, mode) => tsukuSouls(o).some(s => s.n === n && s.mode === mode);
// the character holding an item (whoever has it in their inventory)
const holderOf = o => (typeof TABS !== "undefined" ? TABS.find(t => (t.items || []).includes(o)) : null) || null;
// an item with Shared Ego whose Ideal effects reach o (o equipped, picked on that item)
function egoSource(o, n) {
  if (!o || !itemActive(o)) return null;
  const st = holderOf(o);
  return (
    ((st && st.items) || []).find(
      x =>
        x !== o && blessedHas(x, "Shared Ego") && tsukuHas(x, n, "Ideal") && (modOn(x, "Tsukumogami").ego || {})[o.id]
    ) || null
  );
}
const idealOn = (o, n) => !!o && (tsukuHas(o, n, "Ideal") || !!egoSource(o, n));
// the Ideal's own settings (an Elemental, Imbalance pairs, Force rows) live on the item that has the Soul
function idealM(o, n) {
  if (!o) return {};
  const s = tsukuSouls(o).find(x => x.n === n && x.mode === "Ideal");
  if (s) return s.second ? s.m.i2 || (s.m.i2 = {}) : s.m.i1 || (s.m.i1 = {});
  const src = egoSource(o, n);
  return src ? idealM(src, n) : {};
}
// Resonate: the wearer's own Soul (recOf: their Characteristics, not one an item gives) and an equipped item with it Resonating
function resItem(st, n) {
  if (!st || !st.chars || !recOf(st, n)) return null;
  const worn = (st.items || [])
    .filter(itemActive)
    .concat(st.simpleCloth ? [] : (st.clothes || []).filter(c => c.eq !== false));
  // a Soul from a Refined Gold (Holy) character's Soul Fragment keeps its Improved Version, whatever the item's mode (m.soulImp)
  return (
    worn.find(o => tsukuHas(o, n, "Resonate") || tsukuSouls(o).some(s => s.n === n && !s.second && s.m.soulImp)) || null
  );
}
// Refined Gold (the Blessing Trait of Deliberation): All Soul Characteristics they possess have been Improved; the Improved table is
// the Resonate table, and they do not stack (resOn is a yes / no)
const refinedOn = st => !!(st && st.chars && hasName(st, "Refined Gold") && bOn(st, "Deliberation"));
function refinedHas(st, n) {
  if (!refinedOn(st)) return false;
  const r = recOf(st, n),
    e = r && BYKEY[r.key];
  return !!(e && e.b === "Soul");
}
// the same test read straight from the character's own lists and items (no name lookups), for code that runs inside those lookups
// (regOffTest, boost grants, the second-tier picker): refinedHas there recurses
function refinedRaw(st, n) {
  const own = (L, x) => (L || []).some(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === x);
  // the Trait: their own, or an equipped item's (Miracle Infused); itemGrantedKeys reads the items without a name lookup
  const gold = () =>
    own(st.traits, "Refined Gold") || itemGrantedKeys(st).some(k => BYKEY[k] && BYKEY[k].n === "Refined Gold");
  return !!st && own(st.chars, n) && !!bOn(st, "Deliberation") && gold();
}
const resOn = (st, n) => !!resItem(st, n) || refinedHas(st, n);
// the Improved Effects with no Tsukumogami match (Refined Gold only)
REGS["Prodigious Spellslinger"].boostScale = st =>
  refinedHas(st, "Prodigious Spellslinger") ? (k, v) => (k === "SD*" && v === 2 ? 3 : v) : null; // Spell Damage ×3
REG("Mundane", {
  order: 30,
  mods: st => (refinedHas(st, "Mundane") ? [["EPD*", 2, "Mundane (Refined Gold): All EPD Doubled"]] : [])
});
REGS.Special.epGain = (st, o, n) => (refinedHas(st, "Special") ? n * 2 : n); // EP Earned is Doubled
const resTxt = (st, n) => {
  const o = resItem(st, n);
  return o ? n + " (Resonate: " + (o.name || itemName(o)) + ")" : refinedHas(st, n) ? n + " (Refined Gold)" : n;
};

// ---- the item a roll is made with: the Attack's weapon, or the Shield of a Shield Roll (the one shieldFor picks)
function rollItem(st, key) {
  if (key === "SHD") return st === ST ? shieldFor(null) || null : null;
  // a Curse Roll made with an item (the composer's "Curse with": roll.curseItem)
  if (key === "CUR")
    return (
      (st.roll && st.roll.curseItem && (st.items || []).find(o => o.id === st.roll.curseItem && itemActive(o))) || null
    );
  return key === "ATT" ? rollWeapon(st) : null;
}

// ---- Ideal: Mundane (ID and Extra Physical Damage ×2), Extra Extraordinary (item Mana ×2, ID 1), Immortal (indestructible),
// Apparition (Weight 0): MOD("Tsukumogami") od / epd / weight read these (reg/mods.js)
const idealOD = (o, od) =>
  idealOn(o, "Extra Extraordinary") ? (od > 0 ? 1 : od) : idealOn(o, "Mundane") ? od * 2 : od;
const idealEPD = (o, base) => (idealOn(o, "Mundane") ? base : 0) + ffiItem(o).BPD;
const idealODAll = (o, od) => {
  const f = ffiItem(o).HP;
  return idealOD(o, f && od > 0 ? Math.max(1, od + f) : od);
};
const idealWeight = (o, w) => (idealOn(o, "Apparition") ? 0 : w);

// ---- damage an item takes (aimed at, Blocking, a Shield): the Ideal Souls that protect it. Returns {d, txt}
function idealItemHit(o, d, p) {
  p = p || {};
  const txt = [];
  if (!o || !(d > 0)) return { d, txt: "" };
  if (idealOn(o, "Immortal")) return { d: 0, txt: "Immortal: " + itemName(o) + " is indestructible" };
  const spell = p.type === "SPELL" || !!p.textSpell;
  if (spell && idealOn(o, "Magic Null")) return { d: 0, txt: "Magic Null: Spells don't affect " + itemName(o) };
  if (spell && idealOn(o, "Magic Resistant")) {
    const r = rnd(2);
    if (r === 1) return { d: 0, txt: "Magic Resistant: d2 = 1, the Spell fizzles on " + itemName(o) };
    txt.push("Magic Resistant: d2 = 2");
  }
  const els = [...new Set((p.imbue || []).map(elemOf))];
  if (idealOn(o, "Elemental Affinity")) {
    const el = idealM(o, "Elemental Affinity").el;
    if (el && el !== "Malignus" && els.includes(el))
      return { d: 0, txt: "Elemental Affinity: " + itemName(o) + " is immune to " + el };
  }
  if (idealOn(o, "Elemental Imbalance")) {
    (idealM(o, "Elemental Imbalance").pairs || []).forEach(pr => {
      if (els.includes(pr.res)) {
        d = fl(d / 2);
        txt.push(pr.res + " Resistance ½");
      }
      if (els.includes(pr.vul)) {
        d *= 2;
        txt.push(pr.vul + " Vulnerability ×2");
      }
    });
  }
  if (idealOn(o, "Fundamental Force Imbalance")) {
    const f = ffiItem(o),
      phys = p.type === "ATT" && !spell;
    const neg0 = o.dnOff ? 0 : phys ? f.PDN : spell ? f.SDN : 0,
      neg = dsNoDN(p) ? 0 : neg0,
      more = phys ? f.PDR : spell ? f.SDR : 0;
    if (neg0) dsMeet(p, { o }); // Deadly Shape (reg/mods-items.js)
    dsClash(p, neg);
    if (neg || more) {
      const was = d;
      d = Math.max(0, d - neg + more);
      txt.push("Fundamental Force Imbalance " + was + " → " + d);
    }
  }
  return { d, txt: txt.join(" · ") };
}
// Fundamental Force Imbalance on an item: the same rows as the Soul (advanced.js FFI); for an item the Physical / Spell Damage
// Negation and the extra damage received apply to the damage it takes, BPD is Extra Physical Damage for Attacks with it, Max Total
// HP is its ID and Max MM its Mana; SD (no Spell is made with an item), Corruption and Resistance have nothing to act on
// The item's own Vehement and Magic rows (Phase 3, C1): CSTR, the Strength of Any Curse placed on it (Resilience bonus −1, Vulnerability
// penalty +1 per point); CROLL, Curse Rolls made with it (Resilience penalty −1, Vulnerability bonus +1); SDC, Spell Damage for Spells
// cast with it (Magic Vulnerability bonus +1: its Enhanced Armory Trait Spells and Spells paid with its Mana; user 2026-11-28)
function ffiItem(o) {
  const X = { PDN: 0, SDN: 0, PDR: 0, SDR: 0, BPD: 0, SD: 0, HP: 0, MM: 0, CSTR: 0, CROLL: 0, SDC: 0 };
  if (!idealOn(o, "Fundamental Force Imbalance")) return X;
  (idealM(o, "Fundamental Force Imbalance").rows || []).forEach(r => {
    const n = r.n | 0;
    if (!n || !FFI[r.b] || !FFI[r.p]) return;
    if (r.b === "VR") X.CSTR -= n;
    if (r.p === "VV") X.CSTR += n;
    if (r.p === "VR") X.CROLL -= n;
    if (r.b === "VV") X.CROLL += n;
    if (r.b === "MV") X.SDC += n;
    for (const k in FFI[r.b][2]) if (k in X) X[k] += FFI[r.b][2][k] * n;
    // the Ideal Tsukumogami Item's own penalties: −1 Max Total ID (not −2 HP) and −5 Max Total MM (not −10) per point
    for (const k in FFI[r.p][4]) if (k in X) X[k] += (k === "HP" ? -1 : k === "MM" ? -5 : FFI[r.p][4][k]) * n;
  });
  return X;
}

// ---- Ideal on rolls made with the item
// Mana Powered: the Soul's Mana dice table, read with the item's own Mana (Gemstone Accessory, Enhanced Armory, battery)
const idealManaDice = mm => (mm >= 800 ? 10 : mm >= 600 ? 25 : mm >= 400 ? 50 : mm >= 200 ? 75 : 100);
function idealDice(st, key, d) {
  const o = rollItem(st, key);
  if (!o || !idealOn(o, "Mana Powered")) return null;
  const mm = Math.max(0, o.gemMM | 0);
  return [idealManaDice(mm), "Mana Powered (" + itemName(o) + ": " + mm + " Mana) → d" + idealManaDice(mm)];
}
// Master Of None: every action made with the item has a fixed Roll Strength of 50
const idealStatic50 = (st, key) => {
  const o = rollItem(st, key);
  return !!o && idealOn(o, "Master Of None");
};

REG("Tsukumogami", {
  order: 30,
  always: {
    // Elemental Affinity (Ideal): only its chosen Elemental can be imbued on rolls with it
    imbueAllow(st, ok, n) {
      const o = rollItem(st, st.roll && st.roll.type);
      if (!ok || !o || !idealOn(o, "Elemental Affinity")) return ok;
      const el = idealM(o, "Elemental Affinity").el;
      return !el || n.split(":")[0].trim() === el;
    },
    // its Elemental costs 1 AP to imbue on rolls with it
    imbueCost(st, c, n) {
      const o = rollItem(st, st.roll && st.roll.type);
      return o && idealOn(o, "Elemental Affinity") && idealM(o, "Elemental Affinity").el === n.split(":")[0]
        ? Math.min(c, 1)
        : c;
    },
    // damage dealt with the item: Elemental Affinity ×2 with its Elemental, Elemental Imbalance's pairs, Prodigious Spellslinger
    damageX(st, imb) {
      const o = rollItem(st, st.roll && st.roll.type),
        out = [];
      let x = 1;
      if (o && idealOn(o, "Elemental Affinity")) {
        const el = idealM(o, "Elemental Affinity").el;
        if (el && el !== "Malignus" && (imb || []).some(n => n.split(":")[0].trim() === el)) {
          x *= 2;
          out.push("Elemental Affinity (" + itemName(o) + "): " + el + " ×2");
        }
      }
      if (o && idealOn(o, "Elemental Imbalance")) {
        const els = [...new Set((imb || []).map(elemOf))];
        (idealM(o, "Elemental Imbalance").pairs || []).forEach(pr => {
          if (els.includes(pr.res)) {
            x /= 2;
            out.push(pr.res + " Resistance ½ (" + itemName(o) + ")");
          }
          if (els.includes(pr.vul)) {
            x *= 2;
            out.push(pr.vul + " Vulnerability ×2 (" + itemName(o) + ")");
          }
        });
      }
      // Prodigious Spellslinger: a Combat Spell paid with the Mana stored in the item (its Draw source) deals double damage
      const t = (st.roll && st.roll.type) || "",
        s = drawSrc(st);
      if (t.startsWith("SPELL:") && s && s.kind === "item" && idealOn(s.o, "Prodigious Spellslinger")) {
        x *= 2;
        out.push("Prodigious Spellslinger (" + itemName(s.o) + "'s Mana) ×2");
      }
      if (out.length) return { x, txt: out.join(" · ") };
    },
    // Magic Null (Ideal): rolls made with the item can't be met with a Barrier
    send(st, P) {
      const o = rollItem(st, P && P.type);
      if (o && idealOn(o, "Magic Null")) P.noBar = 1;
      // Fundamental Force Imbalance (Ideal): Vehement on Curse Rolls with the item; Magic Vulnerability's SD for Spells cast with it
      if (P && P.type === "CUR" && o) {
        const c = ffiItem(o).CROLL;
        if (c) {
          P.total = Math.max(0, (P.total | 0) + c);
          P.label += " (" + itemName(o) + " " + (c > 0 ? "+" : "") + c + ")";
        }
      }
      if (P && (P.type === "SPELL" || P.textSpell) && P.dmg != null) {
        const ts = typeof curTraitSpell === "function" ? curTraitSpell() : null,
          s = drawSrc(st),
          it = (ts && ts.o && ts.o.item) || (s && s.kind === "item" ? s.o : null);
        const sd = it ? ffiItem(it).SDC : 0;
        if (sd) {
          P.dmg = (P.dmg | 0) + sd;
          P.label += " (" + itemName(it) + " +" + sd + " SD)";
        }
      }
    },
    // Virtue / Sin Embodiment: only a Blessed / Damned character can equip or carry it
    equipDeny(st, o) {
      return embodyDeny(st, o);
    },
    sync(st) {
      (st.items || []).forEach(o => {
        if (o.dropped || o.stored || !embodyDeny(st, o)) return;
        log("Tsukumogami", itemName(o) + ": " + embodyDeny(st, o) + ": dropped" + itemDrop(st, o, "can't carry it"));
      });
      pinvTrack(st);
    },
    turnStart(st) {
      PINV.delete(st);
      // Perfect Miasma Control (Resonate): the disabled Curse Trait comes back after 2 turns (Refined Gold too)
      TABS.forEach(t =>
        (t.traits || []).forEach(o => {
          if (o.refined && (t.cur.turn | 0) >= o.refined) {
            o.on = true;
            delete o.refined;
          }
        })
      );
    },
    battleEnd(st) {
      PINV.delete(st);
    }
  }
});
const isBlessed = st => computeFor(st).stage === "Blessed",
  isDamned = st => computeFor(st).stage === "Damned";
function embodyDeny(st, o) {
  if (idealOn(o, "Virtue Embodiment") && !isBlessed(st))
    return itemName(o) + " (Virtue Embodiment) can only be equipped or carried by a Blessed character";
  if (idealOn(o, "Sin Embodiment") && !isDamned(st))
    return itemName(o) + " (Sin Embodiment) can only be equipped or carried by a Damned character";
  return "";
}

// ---- Ideal: One Spell Pony: an Enhanced Armory item's Spell for 0 Mana (boosts.js tsMana); Special: two Traits (MOD Enhanced Armory)
// The Spells of the Magic Traits an equipped Enhanced Armory item grants are cast like the character's own (ownedTraitSpells)
function itemTraitRecs(st) {
  const out = [];
  const worn = st.simpleCloth ? [] : (st.clothes || []).filter(c => c.eq !== false && c.id && !clothSpent(c)); // Clothing houses Traits too
  (st.items || [])
    .filter(itemActive)
    .concat(worn)
    .forEach(o => {
      const m = modOn(o, "Enhanced Armory");
      if (!m) return;
      [
        [m.trait, m.traitTier],
        [m.tria || idealOn(o, "Special") ? m.trait2 : "", m.trait2Tier]
      ].forEach(([k, t], j) => {
        if (k && BYKEY[k] && styleTraitOK(o, k))
          out.push({ id: "ea." + o.id + "." + j, key: k, tier: t | 0, tier2: 0, k: {}, c: {}, on: true, item: o });
      });
    });
  return out;
}

// ---- Ideal: Energy Blast: an item with a Gemstone Accessory, or Power Armor (Integrated), lets its wielder use Energy Blast without
// losing Combat Spells; it is cast with the item's Mana (its Draw source) or the Power Armor's Mana Battery
function ebIdealItem(st) {
  const it = (st.items || []).find(o => itemActive(o) && idealOn(o, "Energy Blast") && modOn(o, "Gemstone Accessory"));
  if (it) return it;
  return st.simpleCloth
    ? null
    : (st.clothes || []).find(
        c => c.eq !== false && modOn(c, "Power Armor Upgrade") && tsukuHas(c, "Energy Blast", "Ideal")
      ) || null;
}
function ebIdealBlock(st) {
  if (hasName(st, "Energy Blast")) return "";
  const o = ebIdealItem(st),
    s = drawSrc(st);
  if (!o || (st.clothes || []).includes(o)) return ""; // Power Armor: its battery pays (reg/tech.js)
  return s && s.kind === "item" && s.o === o ? "" : "Cast it with " + itemName(o) + "'s Mana (Draw from it)";
}

// ---- Ideal: Henshin A Go Go Baby!: a second form (another item, not Expendable or Unique) switched for 0 AP; every modification but
// Tsukumogami belongs to the form (user ruling 2026-10-30: two forms in all)
const henshinOK = e => !!e && e.b === "Item" && e.g !== "Expendable" && !/\bUnique\b/.test(e.meta || "");
function henshinSwap(st, o) {
  const m = modOn(o, "Tsukumogami");
  if (!m || !idealOn(o, "Henshin A Go Go Baby!")) return "";
  const alt = m.alt;
  if (!alt || !henshinOK(BYKEY[alt.key])) return "";
  const keep = (o.mods || []).filter(x => x && x.n === "Tsukumogami");
  const now = {
    key: o.key,
    tier: o.tier,
    tier2: o.tier2,
    od: o.od,
    mods: (o.mods || []).filter(x => x && x.n !== "Tsukumogami")
  };
  const was = itemName(o);
  o.key = alt.key;
  o.tier = alt.tier | 0;
  o.tier2 = alt.tier2 | 0;
  if (alt.od != null) o.od = alt.od;
  else delete o.od;
  o.mods = (alt.mods || []).concat(keep);
  m.alt = now;
  delete o.slot;
  return was + " transforms into " + itemName(o) + " (0 AP)";
}

// ---- Resonate: Power Inverter: 1 AP, one change of HP, Mana, PP or CD from the current turn of a Near character (or themselves) is
// reversed and applied the other way (a 20 HP loss becomes a 20 HP gain). Each character's changes this turn are found
// by comparing with the last commit; kept beside the state (PINV), not in it, as they only last the turn
function pinvNow(st) {
  const c = computeFor(st),
    S = { hp: {}, mm: st.cur.mm | 0, pp: st.cur.pp | 0, cd: {} };
  c.parts.forEach(p => (S.hp[p.n] = c.hpOf(p.n)));
  if (!st.simpleCloth)
    (st.clothes || []).forEach(x => {
      if (x.eq === false) return;
      Object.keys(x.parts || {}).forEach(p => (S.cd[x.id + "|" + p] = effCd(x, p)));
    });
  return S;
}
const PINV = new WeakMap(); // character → {snap, list}
const pinvList = st => (PINV.get(st) || {}).list || [];
function pinvTrack(st) {
  if (!st.cur || !st.cur.inBattle) return;
  const R = PINV.get(st) || { list: [] };
  PINV.set(st, R);
  const S = pinvNow(st),
    P = R.snap,
    L = R.list;
  if (P) {
    for (const p in S.hp)
      if (P.hp[p] != null && S.hp[p] !== P.hp[p]) L.push({ k: "HP", part: p, d: S.hp[p] - P.hp[p] });
    if (S.mm !== P.mm) L.push({ k: "Mana", d: S.mm - P.mm });
    if (S.pp !== P.pp) L.push({ k: "PP", d: S.pp - P.pp });
    for (const c in S.cd)
      if (P.cd[c] != null && S.cd[c] !== P.cd[c]) L.push({ k: "CD", part: c, d: S.cd[c] - P.cd[c] });
    if (L.length > 30) L.splice(0, L.length - 30);
  }
  R.snap = S;
}
const pinvLabel = x =>
  (x.d > 0 ? "+" : "−") +
  Math.abs(x.d) +
  " " +
  x.k +
  (x.part ? " (" + (x.k === "CD" ? x.part.split("|")[1] : x.part) + ")" : "");
function pinvApply(t, x) {
  const c = computeFor(t),
    v = -2 * x.d; // undo it, then the same amount the other way
  if (x.k === "HP") t.hp[x.part] = clamp(c.hpOf(x.part) + v, 0, c.maxOf(x.part));
  else if (x.k === "Mana") t.cur.mm = clamp((t.cur.mm | 0) + v, 0, Math.max(c.stats.MM | 0, t.cur.mm | 0));
  else if (x.k === "PP") t.cur.pp = clamp((t.cur.pp | 0) + v, 0, c.ppMax);
  else if (x.k === "CD") {
    const [id, p] = x.part.split("|"),
      w = (t.clothes || []).find(y => y.id === id);
    if (w && w.parts[p]) w.parts[p].cd = clamp(effCd(w, p) + v, 0, effMax(w, p));
  }
  x.done = 1;
  (PINV.get(t) || PINV.set(t, { list: [] }).get(t)).snap = pinvNow(t);
  return tabName(t) + ": " + pinvLabel(x) + " inverted (" + pinvLabel({ k: x.k, part: x.part, d: -x.d }) + ")";
}
REG("Power Inverter", {
  ability: {
    name: "Power Inverter (Resonate)",
    cost: { AP: 1 },
    shown: () => resOn(ST, "Power Inverter"),
    ui: () => {
      const T = [ST].concat(nearOf(ST));
      return (
        pickTab(T, "whose change") +
        sel(
          "",
          T.flatMap(t =>
            pinvList(t)
              .map((x, j) => (x.done ? null : [TAB_ID(t) + ":" + j, tabName(t) + ": " + pinvLabel(x)]))
              .filter(Boolean)
          ),
          "",
          'class="abil-in" data-in="k" style="width:auto"'
        )
      );
    },
    ok: () =>
      resOn(ST, "Power Inverter") ? "" : "Needs a Resonate Tsukumogami of Power Inverter equipped, or Refined Gold",
    use: i => {
      const [id, j] = String(i.k || "").split(":"),
        t = tabOf(id),
        x = t && pinvList(t)[+j];
      if (!t || !x || x.done) {
        note("Pick one change from this turn.");
        return false;
      }
      if (t !== ST && !nearOf(ST).includes(t)) {
        note(tabName(t) + " isn't Near.");
        return false;
      }
      return pinvApply(t, x);
    }
  }
});

// ---- Resonate: Miasma Immunity: 1 AP, a Near character is immune to Curses for 2 turns. Perfect Miasma Control: 1 AP, one Curse Trait
// on a Near character is disabled for 2 turns
const curseTraitOf = t =>
  (t.traits || []).find(
    x =>
      x.on !== false &&
      BYKEY[x.key] &&
      BYKEY[x.key].b === "BCTrait" &&
      E.some(e => e.b === "Curse" && e.trait === BYKEY[x.key].n)
  );
REGS["Miasma Immunity"].ability = {
  name: "Miasma Immunity (Resonate)",
  cost: { AP: 1 },
  shown: () => resOn(ST, "Miasma Immunity"),
  ui: () => pickTab(nearOf(ST), "Near character"),
  ok: () =>
    resOn(ST, "Miasma Immunity") ? "" : "Needs a Resonate Tsukumogami of Miasma Immunity equipped, or Refined Gold",
  use: i => {
    const t = tabOf(i.t);
    if (!t) return false;
    addEffect(t, { name: "Curse immunity", src: resTxt(ST, "Miasma Immunity"), turns: 2, flags: { curseImmune: 1 } });
    return tabName(t) + " immune to Curses for 2 turns";
  }
};
REGS["Perfect Miasma Control"].ability = {
  name: "Perfect Miasma Control (Resonate)",
  cost: { AP: 1 },
  shown: () => resOn(ST, "Perfect Miasma Control"),
  ui: () => pickTab(nearOf(ST), "Near character"),
  ok: () =>
    resOn(ST, "Perfect Miasma Control")
      ? ""
      : "Needs a Resonate Tsukumogami of Perfect Miasma Control equipped, or Refined Gold",
  use: i => {
    const t = tabOf(i.t),
      o = t && curseTraitOf(t);
    if (!t) return false;
    if (!o) return tabName(t) + " has no Curse Trait on";
    o.on = false;
    o.refined = (t.cur.turn | 0) + 2;
    return tabName(t) + "'s " + BYKEY[o.key].n + " disabled for 2 turns";
  }
};
// curse immunity: the rule (Miasma Immunity) or an effect that gives it (Miasma Immunity's Resonate, Refined Gold)
const curseImmune = t => !!(regRule(t, "curseImmune") || fxFlag(t, "curseImmune"));

// ---- Resonate: Sexual Learning: EP earned is doubled
REG("Sexual Learning", {
  order: 0, // explicit since v0.7.41.0: the default it always ran at
  epGain(st, o, n) {
    return resOn(st, "Sexual Learning") ? n * 2 : n;
  }
});
// ---- Resonate: Inner Confidence / Idol Love: their Resistance bonuses and penalties are doubled
const resDouble = n => st => (resOn(st, n) ? (k, v) => (k === "RES" ? v * 2 : v) : null);
REG("Idol Love", { boostScale: resDouble("Idol Love") });
REGS["Inner Confidence"].boostScale = resDouble("Inner Confidence");

// ---- Resonate on the Souls' own records
// Holy / Demonic: immune to Enthrallment / Sanitization Spells
REGS.Holy.immuneTest = (st, o, n, b, e) => !!e && e.b === "Magic" && e.g === "Enthrallment" && resOn(st, "Holy");
REGS.Demonic.immuneTest = (st, o, n, b, e) => !!e && e.b === "Magic" && e.g === "Sanitization" && resOn(st, "Demonic");
// Magical Girl Transformation: +1000 Max MM and +20 MR in the Magical Girl State
REGS["Magical Girl Transformation"].mods = (st, o) =>
  isTransformed(st) && resOn(st, "Magical Girl Transformation")
    ? [
        ["MM", 1000, resTxt(st, "Magical Girl Transformation")],
        ["MR", 20, resTxt(st, "Magical Girl Transformation")]
      ]
    : undefined;
// Mana Barrier: immune to Sacratus and Armor Piercing Blow
REGS["Mana Barrier"].elemTaken = (st, o, el) =>
  el === "Sacratus" && resOn(st, "Mana Barrier")
    ? { x: 0, txt: "Mana Barrier (Resonate): Sacratus immune" }
    : undefined;
REGS["Mana Barrier"].orders = Object.assign({}, REGS["Mana Barrier"].orders, { targeted: 20.5 }); // just after the Trait's own send (order 20)
REGS["Mana Barrier"].targeted = (st, o, P) => {
  if (!P.apb || !resOn(st, "Mana Barrier")) return;
  const was = P.apbWas || { bar: false, by: [] };
  delete P.apb;
  delete P.apbWas;
  delete P.apbCloth;
  delete P.apbPart;
  if (!was.bar) delete P.noBar;
  P.bypass = was.by;
  if (P.apbX) P.dmg = fl((P.dmg | 0) / 2); // its doubled damage (actions.js)
  delete P.apbX;
  P.label =
    String(P.label || "").replace(" (Armor Piercing)", "") + " (Armor Piercing Blow: immune, Mana Barrier Resonate)";
};
// Super Mode Transformation: +1 turn of Super Mode for each Opponent Defeated while it is active (whoever Defeated them). The
// Opponents already Defeated when it starts don't count (st.cur.superDef)
REGS["Super Mode Transformation"].sync = (st, o) => {
  if (!resOn(st, "Super Mode Transformation")) return;
  const opp = TABS.filter(t => t !== st && !isAlly(t, st) && defeatedNow(t)).map(TAB_ID);
  if (!superOn(o)) {
    st.cur.superDef = opp;
    return;
  }
  const was = st.cur.superDef || [],
    nw = opp.filter(id => !was.includes(id));
  if (!nw.length) return;
  st.cur.superBonus = (st.cur.superBonus | 0) + nw.length;
  st.cur.superDef = was.concat(nw);
  (st.log = st.log || []).unshift({
    title: "Super Mode (Resonate)",
    body:
      "+" +
      nw.length +
      " turn" +
      (nw.length > 1 ? "s" : "") +
      ": " +
      nw.map(id => tabName(tabOf(id))).join(", ") +
      " Defeated",
    turn: st.cur.turn,
    t: Date.now()
  });
};
{
  const be = REGS["Super Mode Transformation"].battleEnd;
  REGS["Super Mode Transformation"].battleEnd = function (st, o) {
    delete st.cur.superBonus;
    delete st.cur.superDef;
    return be.call(this, st, o);
  };
}
