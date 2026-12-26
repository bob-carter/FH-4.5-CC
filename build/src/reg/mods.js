// ======================= REGISTRY: ITEM / CLOTHING MODIFICATIONS (Item registry plan, phase 7) =======================
// One record per modification (DB.itemMods, plus the Replica and Item Flux variants that Spells place). A modification
// is stored on the item or clothing piece as {n: name, …options}. Slots, called by itemmods.js / actions.js / ui_items.js:
//   eligible(it)                 may it go on this kind of item (it = itemKind); default: any item or clothing
//   defaults                     fields set when it is added;  removed(o, m): clean-up when it is taken off
//   effects(x)                   its modifiers: x = {o, m, e, label, src, isCloth, add, addMods, F}
//   grants(o, m, v, label)       entries it grants (v(key, tier, via)); grantKeys(m) → keys for hasName (itemGrantedKeys)
//   weight(o, m, w) / od(o, m, od) / epd(o, m, base) → new weight / OD / extra EPD on the weapon
//   ui(x)                        its options in the modification panel: x = {b (bind path), m, o, isCloth, desc}
//   style: 1                     the modification that holds a clothing piece's style (reg/styles.js)
//   legacy: field                old string form "Name:value" migrates to {n, [field]: value}
const MODS = {};
function MOD(name, rec) {
  if (MODS[name]) throw new Error("MOD: " + name + " registered twice");
  MODS[name] = Object.assign({ name }, rec);
  return MODS[name];
}
const modRec = n => MODS[n] || {};
const styleModName = () => Object.keys(MODS).find(n => MODS[n].style) || "";
const tierEPD = (e, o) => {
  const t1 = tierOf(e, o, 1);
  return t1 ? (t1[1] || {}).EPD || 0 : 0;
};
const traitGrant = m => [m.trait, m.trait2].filter(Boolean);

MOD("Material Means", {
  legacy: "material",
  legacyDefault: "Metal",
  eligible: it => it.weapon || it.shield || it.armor || it.something,
  effects(x) {
    const mat = MATERIALS[x.m.material];
    if (!x.e || !mat) return;
    const ep = tierEPD(x.e, x.o);
    if (ep) x.add("EPD", Math.floor(ep * mat.epd) - ep, x.src + " (" + x.m.material + ")");
  },
  // Quarter / Halve Weight: the Item Modification keeps the fraction (its Easy Weight Reference: Light Wood 0.25); Material
  // Alteration's casting (m.spell) rounds down, as its own text says
  weight(o, m, w) {
    if (!MATERIALS[m.material]) return w;
    const v = w * MATERIALS[m.material].w;
    return m.spell ? fl(v) : v;
  },
  od(o, m, od) {
    return MATERIALS[m.material] ? Math.max(1, Math.floor(od * MATERIALS[m.material].id)) : od;
  },
  epd(o, m, base) {
    return MATERIALS[m.material] ? Math.floor(base * MATERIALS[m.material].epd) - base : 0;
  },
  ui: x =>
    sel(
      x.b + ".material",
      [["", "— material —"]].concat(Object.keys(MATERIALS).map(k => [k, k + " (" + MATERIALS[k].d + ")"])),
      x.m.material || ""
    )
});
MOD("Stunning Style", {
  style: 1,
  // "Requires Any Clothing": Armor Pieces are Clothes too (the style's CD factor applies on top of the Weight's CD)
  eligible: it => it.cloth,
  removed(o) {
    delete o.style;
  },
  weight(o, m, w) {
    return w + (styleRec(m.style).w || 0);
  },
  ui: x => {
    const s = STYLES[x.m.style];
    return (
      sel(x.b + ".style", [["", "— style —"]].concat(Object.keys(STYLES).map(k => [k, k])), x.m.style || "") +
      (x.m.style && s
        ? x.desc(
            s.d +
              (Object.keys(s.m).length
                ? " Applied: " +
                  Object.keys(s.m)
                    .map(k => modTxt(k, s.m[k]))
                    .join(", ")
                : "")
          )
        : "")
    );
  }
});
MOD("Size Matters", {
  eligible: () => true,
  effects(x) {
    if (!x.e || x.m.size !== "Enlarged") return;
    const ep = tierEPD(x.e, x.o);
    if (ep) x.add("EPD", ep * 4, x.src + " (Enlarged ×5 damage)");
  },
  od(o, m, od) {
    return m.size === "Enlarged" ? od * 5 : od;
  },
  epd(o, m, base) {
    return m.size === "Enlarged" ? base * 4 : 0;
  },
  ui: x =>
    sel(
      x.b + ".size",
      [
        ["", "— size —"],
        ["Enlarged", "Enlarged (ID & damage ×5)"],
        ["Shrunken", "Shrunken (ignore body-part targeting penalties)"]
      ],
      x.m.size || ""
    )
});
MOD("Gemstone Accessory", {
  defaults: { gem: "Feathery" },
  effects(x) {
    const g = GEMS.find(y => y[0] === x.m.gem) || GEMS[0];
    x.add("ACCMM", fl(g[2] / (x.m.cut || 1)), x.src + " (" + g[0] + (x.m.cut ? ", split" : "") + ")");
  },
  weight(o, m, w) {
    const g = GEMS.find(x => x[0] === m.gem) || GEMS[0];
    return w + fl(g[1] / (m.cut || 1));
  },
  ui: x =>
    sel(
      x.b + ".gem",
      GEMS.map(g => [g[0], g[0] + " (+" + g[1] + " W, " + g[2] + " Mana)"]),
      x.m.gem || "Feathery"
    ) + x.desc("Stored Mana adds to the Item Mana pool in the Combat Dashboard; it does not affect Mana Powered dice.")
});
// Enhanced Armory: "Traits from Items cannot be used to fulfil the prerequisite of Traits earned from Character Creation or Level
// Ups": true when name n comes only from an Enhanced Armory item's Trait (reqUnmet, locks.js)
function reqItemOnly(st, n) {
  const M = [];
  (st.items || []).forEach(o =>
    (o.mods || []).forEach(m => m && m.n === "Enhanced Armory" && !m.disabled && M.push(m))
  );
  if (!M.length || !M.some(m => [m.trait, m.trait2].some(k => BYKEY[k] && BYKEY[k].n === n))) return false;
  M.forEach(m => (m.disabled = 1));
  try {
    return !hasName(st, n);
  } finally {
    M.forEach(m => delete m.disabled);
  }
}
MOD("Enhanced Armory", {
  grants(o, m, v, label) {
    if (styleTraitOK(o, m.trait)) v(m.trait, m.traitTier, label + " (Enhanced Armory)");
    if ((m.tria || idealOn(o, "Special")) && styleTraitOK(o, m.trait2))
      v(m.trait2, m.trait2Tier, label + " (Enhanced Armory · Special)");
  },
  grantKeys: (m, o) => traitGrant(m).filter(k => !o || styleTraitOK(o, k)), // a Comfy or Form Fitting piece: only its kind
  ui: x => `${[x.m.trait, x.m.trait2].some(k => k && !styleTraitOK(x.o, k)) ? `<div class="badline">✕ ${esc(styleOf(x.o))}: can only be Enhanced or Integrated with ${styleOf(x.o) === "Comfy" ? "Spells" : "Physical Traits from Technique and Deception"}.</div>` : ""}<label>Granted trait</label>${entryGroupSelect(x.b + ".trait", e => e.b === "Physical" || e.b === "Magic", x.m.trait || "", "— choose a Magic or Physical Trait —")}${x.m.trait ? grantedEntryHTML(x.m.trait, x.m.traitTier, x.b + ".traitTier") : ""}
        <label style="margin-top:6px">Second trait (only with a Special · Ideal Tsukumogami)</label>${entryGroupSelect(x.b + ".trait2", e => e.b === "Physical" || e.b === "Magic", x.m.trait2 || "", "— none —")}${x.m.trait2 ? grantedEntryHTML(x.m.trait2, x.m.trait2Tier, x.b + ".trait2Tier") : ""}`
});
// Malice / Miracle Infused: a Curse / Blessing Trait, plus its Curse / Blessing at Strength 50
const infused = (book, group, what) => ({
  grants(o, m, v, label) {
    if (!m.trait) return;
    v(m.trait, m.traitTier, label + " (" + this.n + ")");
    // the associated Curse / Blessing at Strength 50 is placed on the character while equipped (itemModSync)
  },
  grantKeys: traitGrant,
  ui(x) {
    let h = `<label>${what} Trait</label>${entryGroupSelect(x.b + ".trait", e => e.b === "BCTrait" && e.g === group, x.m.trait || "", "— choose a " + what + " Trait —")}`;
    if (x.m.trait) {
      const y = E.find(e => e.b === book && e.trait === BYKEY[x.m.trait].n);
      h +=
        grantedEntryHTML(x.m.trait, x.m.traitTier, x.b + ".traitTier") +
        (y
          ? x.desc(
              book === "Curse"
                ? "Also inflicts the " + y.n + " Curse at Strength 50 while equipped (visible to everyone)."
                : "Also imparts the " + y.n + " Blessing at Strength 50 while equipped."
            )
          : "");
    }
    return h;
  }
});
MOD(
  "Malice Infused",
  Object.assign(infused("Curse", "Curse Traits", "Curse"), {
    n: "Malice Infused",
    excl: ["Miracle Infused", "Sanctified"] // Incompatible With Miracle Infused and Sanctified (modExcl)
  })
);
MOD("Miracle Infused", Object.assign(infused("Blessing", "Blessing Traits", "Blessing"), { n: "Miracle Infused" }));
// Profane / Sanctified: two effects from their lists
const blessed = (L, note) => ({
  effects(x) {
    [x.m.e1, x.m.e2].forEach(n => {
      const p = pickOf(L(), n);
      if (!p) return;
      if (p.m) x.addMods(p.m, x.src + ": " + p.n);
      if (p.fl)
        for (const k in p.fl) {
          if (k === "weightX") x.F.weightX = (x.F.weightX || 1) * p.fl[k];
          else x.F[k] = x.label;
        }
    });
  },
  grantKeys: traitGrant,
  ui(x) {
    const Ls = L();
    let h = `<div class="row"><div><label>Effect 1</label>${listGroupSelect(x.b + ".e1", Ls, x.m.e1 || "")}</div><div><label>Effect 2</label>${listGroupSelect(x.b + ".e2", Ls, x.m.e2 || "")}</div></div>`;
    [x.m.e1, x.m.e2].forEach(n => {
      const p = pickOf(Ls, n);
      if (p)
        h += `<div class="small" style="margin-top:4px"><b>${esc(p.n)}:</b> ${esc(p.d)} ${chipsFor(p.m || {})}</div>`;
    });
    if (x.m.e1 && x.m.e2 && x.m.e1 === x.m.e2 && /General/.test((pickOf(Ls, x.m.e1) || {}).g || ""))
      h += `<div class="warnline">Only one General effect can be chosen.</div>`;
    // an item that can go on different body parts (ITEM_SPOT "pick", reg/mods-blessed.js): which one it is on
    if (!x.isCloth && x.o && !x.o.slot && itemSpot(x.o) === "pick")
      h += `<div class="row" style="margin-top:4px"><div><label>Worn on</label>${sel(
        x.list + "." + x.i + ".wornOn",
        computeFor(ST).parts.map(p => [p.n, p.n]),
        x.o.wornOn || "Main Body"
      )}</div></div>`;
    // Sanctified: Indelible: the wearer can allow it to be taken (take.js)
    if (!x.isCloth && [x.m.e1, x.m.e2].includes("Indelible"))
      h += `<div style="margin-top:4px">${chk(x.list + "." + x.i + ".allowTake", x.o.allowTake, "Allow it to be taken (Indelible)")}</div>`;
    // Profane: Cursed: the Curse and where it sits (Strength 100 on the wearer while equipped; user ruling 2026-10-30)
    if ([x.m.e1, x.m.e2].includes("Cursed"))
      h += `<div class="row" style="margin-top:4px"><div style="flex:2"><label>Curse (Strength 100)</label>${entryGroupSelect(x.b + ".curse", e => e.b === "Curse", x.m.curse || "", "— choose a Curse —")}</div><div><label>Location</label>${sel(
        x.b + ".curseLoc",
        BC_LOCS.map(l => [l[0], l[0]]),
        x.m.curseLoc || blessedLoc(x.o, x.isCloth)
      )}</div></div>`;
    return h + x.desc(note);
  }
});
MOD(
  "Profane",
  Object.assign(
    blessed(
      () => PROFANE,
      "Two detrimental effects. Roll and Main Stat effects can be taken twice. Incompatible with Miracle Infused and Sanctified."
    ),
    { excl: ["Miracle Infused", "Sanctified"] } // read by the Modifications picker (modExcl)
  )
);
MOD(
  "Sanctified",
  blessed(
    () => SANCT,
    "Two beneficial effects. Roll and Main Stat effects can be taken twice. Only one item may be Sanctified at creation, and not if any item has Enhanced Armory."
  )
);
// Bestow: a Character can't receive a Bestowed Soul incompatible with any of their Characteristics (either side's Incompatible
// list, by name or group; their own Characteristics only, so it doesn't loop through hasName)
function bestowBlocked(st, k) {
  const e = BYKEY[k];
  if (!st || !e || !st.chars) return false;
  const list = x =>
      (x.inc || "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean),
    names = x => [x.n, x.g, "group:" + x.g];
  return st.chars
    .filter(o => o.on !== false && BYKEY[o.key] && o.key !== k)
    .map(o => BYKEY[o.key])
    .some(x => list(e).some(n => names(x).includes(n)) || list(x).some(n => names(e).includes(n)));
}
// the record of a Soul an item lends, kept with the item's Tsukumogami (m.own1; the Twin Soul: m.own2): what is chosen or counted on it
// (tattoos, the Mech's Mode and battery, an Entity's Traits) stays with the item
function lentRec(m, second, key, tier) {
  const f = second ? "own2" : "own1";
  let P = m[f];
  if (!P || P.key !== key)
    P = m[f] = {
      id: "l" + uid(),
      key,
      tier: tier | 0,
      tier2: 0,
      v: BYKEY[key].v ? BYKEY[key].v[1] : 0,
      k: {},
      c: {},
      on: true
    };
  // the picker on the item and the record follow each other (the Mech changes its own Mode when it shuts down)
  const s = second ? "soul2Tier" : "soulTier";
  if (P.was == null || P.was !== (tier | 0)) P.tier = tier | 0;
  else if ((P.tier | 0) !== (tier | 0)) m[s] = P.tier | 0;
  P.was = m[s] | 0;
  return P;
}
MOD("Tsukumogami", {
  defaults: { mode: "" },
  // a Weapon, Shield, Accessory, Utility, Pacification Equipment or Something (not clothing)
  eligible: it => !it.cloth && !!(it.weapon || it.shield || it.apparel || it.utility || it.pac || it.something),
  // a Soul in the item (and a second one with Sanctified's Twin Soul): Bestow / Endow (or Gift while On) grant it
  grants(o, m, v, label, only, st) {
    const twin = blessedHas(o, "Twin Soul");
    if (isInteg(o) && m.paSoulOff) return; // an Integrated Item: its Soul switched off (1 AP)
    [
      [m.soul, m.mode, m.soulTier],
      [twin ? m.soul2 : "", m.mode2, m.soul2Tier]
    ].forEach(([k, mode, t], j) => {
      mode = mode || "";
      if (only && mode !== only) return;
      if (k && BYKEY[k] && !koinosGrantOK(o, BYKEY[k].n, mode)) return; // Endow Battle Dancer: on the Legs only
      if ((mode === "Bestow" || mode === "Endow") && bestowBlocked(st, k)) return;
      if (k && (mode === "Bestow" || mode === "Endow" || (mode === "Gift" && (j ? m.giftOn2 : m.giftOn))))
        v(k, t, label + " (Tsukumogami · " + mode + ")", null, BYKEY[k] && lentRec(m, j, k, t));
    });
  },
  soulKey(m, o, only, st) {
    if (
      ((m.mode === "Bestow" || m.mode === "Endow") && bestowBlocked(st, m.soul)) ||
      (isInteg(o) && m.paSoulOff) ||
      !m.soul ||
      (only && m.mode !== only) ||
      (o && BYKEY[m.soul] && !koinosGrantOK(o, BYKEY[m.soul].n, m.mode))
    )
      return "";
    return m.mode === "Bestow" || m.mode === "Endow" || (m.mode === "Gift" && m.giftOn) ? m.soul : "";
  },
  // Ideal's ID / EPD / Weight (reg/mods-tsuku.js) apply after every modification: modOD, itemEPD, modWeight; the EPD is in the
  // wielder's total too, as every other modification's is
  effects(x) {
    const ep = x.e && itemIs(x.o, "weapon") ? idealEPD(x.o, tierEPD(x.e, x.o)) : 0;
    if (ep) x.add("EPD", ep, x.src + " (Ideal)");
  },
  ui(x) {
    const m = x.m,
      b = x.b;
    const one = (sk, mk, tk, gk, ik, lab) => {
      const soul = BYKEY[m[sk]];
      const koinos = soul && soul.g === "Koinos Kosmos";
      const modes = koinos ? TSUKU_KOINOS : TSUKU_IDIOS;
      let h = `<div class="row"><div style="flex:2"><label>${lab}</label>${entryGroupSelect(b + "." + sk, e => e.b === "Soul", m[sk] || "", "— choose a Soul Characteristic —")}</div><div><label>Type</label>${sel(b + "." + mk, [["", "— type —"]].concat(modes.map(y => [y[0], y[0]])), m[mk] || "")}</div></div>`;
      const md = modes.find(y => y[0] === m[mk]);
      if (md) h += x.desc(md[1]);
      if (m[mk] === "Gift")
        h += `<div style="margin-top:4px"><button class="sm" data-a="giftToggle" data-b="${b}" data-k="${gk}">${m[gk] ? "Gift is On: turn Off" : "Gift is Off: turn On"}${inBattle() ? " (1 AP)" : ""}</button> <span class="tiny muted">works from anywhere in the inventory</span></div>`;
      if (soul && m[mk] === "Endow" && soul.n === "Battle Dancer" && !/Leg/.test(x.o.slot || ""))
        h += `<div class="warnline">Endowed Battle Dancer only works with the item equipped to the Legs.</div>`;
      if (soul && soul.n === AD)
        h += m[mk] === "Mastery" ? (adWearable(x.o) ? "" : adLentUI(ST, x.o, m, b)) : adLentUI(ST, x.o, m, b);
      if (soul && m[mk] === "Endow" && soul.n === "Hard Worker") {
        const w = hwEndowWarn(ST);
        if (w) h += `<div class="warnline">${esc(w)}</div>`;
      }
      const has = soul && ST.chars.some(y => y.on !== false && y.key === soul.key);
      // Divine Knowledge (Sanctified) lets Mastery work without the matching Soul; Resonate always needs it
      const knows =
        m[mk] === "Mastery" &&
        (x.o.mods || []).some(y => modRec(y.n).knowledge && [y.e1, y.e2].includes("Divine Knowledge"));
      if (soul && (m[mk] === "Resonate" || m[mk] === "Mastery") && !has && !knows)
        h += `<div class="warnline">You don't have ${esc(soul.n)}, so ${esc(m[mk])} has no effect.</div>`;
      if (soul && (m[mk] === "Bestow" || m[mk] === "Endow") && has)
        h += `<div class="warnline">You already have ${esc(soul.n)}: ${m[mk] === "Endow" ? "Endow can't be used with a matching Soul." : "properties are not stacked."}</div>`;
      if (soul && m[mk] === "Ideal") h += tsukuIdealUI(x, soul.n, b + "." + ik, m[ik] || {});
      if (soul) h += grantedEntryHTML(m[sk], m[tk], b + "." + tk);
      return h;
    };
    let h = one("soul", "mode", "soulTier", "giftOn", "i1", "Soul inhabiting the item");
    if (blessedHas(x.o, "Twin Soul"))
      h += `<div style="margin-top:8px">${one("soul2", "mode2", "soul2Tier", "giftOn2", "i2", "Second Soul (Twin Soul)")}</div>`;
    // Shared Ego (Sanctified): the Ideal effects reach the equipped items the wearer picks
    if (blessedHas(x.o, "Shared Ego") && tsukuSouls(x.o).some(s => s.mode === "Ideal")) {
      const L = ST.items.filter(o => o !== x.o && itemActive(o));
      h += `<div style="margin-top:6px"><label>Shared Ego: its Ideal effects also on</label>${L.length ? `<div class="kgrid" style="max-height:none">${L.map(o => `<label><span>${esc(itemName(o))}</span><input type="checkbox" data-bind="${b}.ego.${o.id}" ${(m.ego || {})[o.id] ? "checked" : ""}></label>`).join("")}</div>` : '<div class="tiny muted">no other equipped item</div>'}</div>`;
    }
    return h;
  }
});
// an Ideal Soul's own settings on the item (reg/mods-tsuku.js): Elemental Affinity's Elemental, Elemental Imbalance's pairs,
// Fundamental Force Imbalance's rows, Henshin A Go Go Baby!'s second form
function tsukuIdealUI(x, n, b, I) {
  if (n === "Elemental Affinity")
    return `<div><label>Its Elemental (the only one it can be imbued with)</label>${sel(b + ".el", [["", "— Elemental —"]].concat(IMB_ELEM.map(e => [e, e])), I.el || "")}</div>`;
  if (n === "Elemental Imbalance")
    return `<div class="small muted" style="margin-top:4px">Resistance / Vulnerability pairs (up to four): damage dealt with it and to it is halved / doubled</div>${[
      0, 1, 2, 3
    ]
      .map(
        j =>
          `<div class="row">${sel(b + ".pairs." + j + ".res", [["", "— Resistant —"]].concat(IMB_ELEM.map(e => [e, "Resist " + e])), ((I.pairs || [])[j] || {}).res || "")}${sel(b + ".pairs." + j + ".vul", [["", "— Vulnerable —"]].concat(IMB_ELEM.map(e => [e, "Vulnerable " + e])), ((I.pairs || [])[j] || {}).vul || "")}</div>`
      )
      .join("")}`;
  if (n === "Fundamental Force Imbalance") {
    const bO = [["", "— Bonus —"]].concat(Object.keys(FFI).map(k => [k, ffiName(k) + ": " + FFI[k][3]])),
      pO = [["", "— Penalty —"]].concat(Object.keys(FFI).map(k => [k, ffiName(k) + ": " + FFI[k][5]]));
    const rows = (I.rows || []).filter(Boolean),
      c = ffiCheck(
        ST,
        rows.filter(r => r.b && r.p)
      );
    return `<div class="small muted" style="margin-top:4px">On the item: Damage Negation and extra damage received act on damage it takes, BPD is Extra Physical Damage for Attacks with it, Max Total HP is its ID and Max MM its Mana</div>${[
      0, 1, 2
    ]
      .map(
        j =>
          `<div class="row">${sel(b + ".rows." + j + ".b", bO, ((I.rows || [])[j] || {}).b || "")}${sel(b + ".rows." + j + ".p", pO, ((I.rows || [])[j] || {}).p || "")}${num(b + ".rows." + j + ".n", ((I.rows || [])[j] || {}).n | 0, "s", "min=0")}</div>`
      )
      .join("")}${c.w.map(w => `<div class="warnline">⚠ ${esc(w)}</div>`).join("")}`;
  }
  if (n === "Henshin A Go Go Baby!") {
    const m = x.m,
      alt = m.alt || {};
    return `<div class="row"><div style="flex:2"><label>Second form (not Expendable or Unique)</label>${entryGroupSelect(x.b + ".alt.key", henshinOK, alt.key || "", "— choose an item —")}</div><div class="shrink"><label>&nbsp;</label><button class="sm alt" data-a="henshinSwap" data-id="${x.o.id}" ${alt.key && henshinOK(BYKEY[alt.key]) ? "" : "disabled"}>Transform (0 AP)</button></div></div><div class="tiny muted">Every modification but Tsukumogami belongs to the form it was given in.</div>`;
  }
  return "";
}
MODS.Sanctified.knowledge = 1; // its "Divine Knowledge" effect lets Resonate / Mastery work without the Soul
MOD("Deadly Shape", {
  eligible: it => it.weapon && !it.ranged,
  ui: x =>
    sel(
      x.b + ".shape",
      [["", "— shape —"]].concat(Object.keys(DS_NEEDS).map(s => [s, s + " (needs " + DS_NEEDS[s].join(", ") + ")"])),
      x.m.shape || ""
    ) +
    (x.m.shape && !dsShape(ST, x.o)
      ? `<div class="warnline small">⚠ ${x.m.shape} requires ${x.o.adPart ? "a limb" : "a Melee Weapon"} capable of ${DS_NEEDS[x.m.shape].join(", ").replace(/, ([^,]*)$/, " or $1")}: pick that Status Effect on the Weapon</div>`
      : "") +
    x.desc(
      {
        Flat: "Ignores Damage Negation; a Mana Barrier against it costs your PD more. Most Clothing can't be Damaged (only Protective Gear Helmets, the Gas Mask, the Atmospheric Diver Suit and Armor).",
        Edged:
          "Ignores SP; Bleed and Severed are guaranteed against a Target without Damage Negation. Damage Negation results wear the Weapon's OD down.",
        Pointed:
          "Damage past the SP goes on. Top 20%: the Damage Negation of what it hits is Disabled until fully Healed or Repaired. Bottom 20% against Damage Negation: the Weapon's OD goes to Zero."
      }[x.m.shape] || "Pick what the Weapon specializes in."
    )
});
MOD("Reload", {
  eligible: it => it.ranged,
  ui: x =>
    `<div class="kgrid" style="max-height:none">${RELOAD_LIM.map((n, k) => `<label><span>${esc(n)}</span><input type="checkbox" data-bind="${x.b}.lim.${k}" ${(x.m.lim || {})[k] ? "checked" : ""}></label>`).join("")}</div>` +
    x.desc(
      "Each limitation doubles the Extra Damage from Ammo: ×" +
        Math.pow(2, Object.values(x.m.lim || {}).filter(Boolean).length) +
        " currently."
    )
});
MOD("Power Armor Upgrade", {
  eligible: it => it.armor,
  effects(x) {
    const m = x.m,
      b = BATTERIES.find(y => y[0] === m.battery);
    if (b) x.add("ACCMM", b[2], x.src + " battery (" + b[0] + ")");
  }, // the Integrated Trait bonuses and the deactivated penalty: reg/soul-t-v.js (always.mods), while the armor runs or not
  weight(o, m, w) {
    w *= 2;
    const b = BATTERIES.find(x => x[0] === m.battery);
    return b ? w + b[1] : w;
  },
  ui(x) {
    const m = x.m,
      b = x.b,
      c = x.o,
      bt = BATTERIES.find(y => y[0] === m.battery);
    return (
      `<div class="row"><div><label>Mana Battery</label>${sel(b + ".battery", [["", "No battery"]].concat(BATTERIES.map(y => [y[0], y[0] + " (+" + y[1] + " W, " + y[2] + " Mana, DN +" + y[3] + ")"])), m.battery || "")}</div><div><label>Power Source</label>${sel(b + ".source", [["", "—"]].concat(ELEMENTS), m.source || "")}</div></div>` +
      (x.isCloth ? paPanel(c, m) : "") +
      x.desc(
        "Weight ×2. Every Offensive and Reactionary Roll costs 5 Mana from the batteries (one pool). With no Mana, or no battery equipped (a Gemstone Host's Special Gemstone can power it instead), the armor deactivates: its benefits stop and each equipped piece gives −10 Attack / Evasion / Escape. An equipped Artifact of Power keeps it running regardless." +
          (bt
            ? " Battery Damage Negation +" +
              bt[3] +
              " on this piece; destroyed, the battery drops to 0 and every other battery piece takes " +
              bt[3] +
              " × batteries equipped True Damage."
            : "") +
          " The Power Source halves its two Kinesis groups' costs when casting from the batteries (Draw)."
      )
    );
  }
});
// the Power Armor panel on a piece: status, Integrated Traits, power source, C.O.C.B.L.O.C and Draw (reg/tech.js, reg/soul-t-v.js)
function paPanel(c, m) {
  const on = paOn(ST),
    used = new Set(paPieces(ST).flatMap(paTraits)),
    mine = paTraits(c),
    seen = new Set(),
    opts = [];
  for (const [o, e, kind] of ownedEntries(ST)) {
    if ((kind !== "trait" && kind !== "virt") || o.on === false || !PA_CAT(e) || used.has(o.key) || seen.has(o.key))
      continue;
    seen.add(o.key);
    opts.push([o.key, e.n + " (" + { M: "Magic", P: "Physical", C: "Curse" }[PA_CAT(e)] + ")"]);
  }
  const CAT = { M: "+5 battery MR", P: "+4 BPD", C: "+2 Curse" },
    g = typeof gemState === "function" && gemState(ST),
    gem = paGem(ST),
    bb = tcBBFor(ST),
    dead = paDead(c);
  const chip = k =>
    `<span class="chip">${esc((BYKEY[k] || {}).n || k)} · ${CAT[PA_CAT(BYKEY[k])]}<button class="sm" data-a="paTraitX" data-id="${c.id}" data-k="${esc(k)}" title="Take it out of the armor">✕</button></span>`;
  const old = ["P", "M", "C"].filter(k => m["int" + k] | 0);
  // integrated items: each with its Toggle (and a Tsukumogami Soul's switch); the ones that fit this piece to add
  const its = paItems(ST, c),
    iopt = (ST.items || []).filter(o => !isInteg(o) && !o.dropped && paItemOK(BYKEY[o.key]) && paFits(BYKEY[o.key], c));
  const irow = o =>
    `<span class="chip">${esc(itemName(o))}${o.paStop ? ' <span class="tiny warnline">unusable now</span>' : ""}<button class="sm ${o.eq ? "primary" : ""}" data-a="paItemTog" data-id="${o.id}" title="Toggle it On or Off (1 AP in battle; one On per piece)">${o.eq ? "On" : "Off"}</button>${modOn(o, "Tsukumogami") ? `<button class="sm" data-a="paSoul" data-id="${o.id}" title="Enable or Disable its Soul (1 AP in battle)">Soul ${modOn(o, "Tsukumogami").paSoulOff ? "off" : "on"}</button>` : ""}<button class="sm" data-a="paItemX" data-id="${o.id}" title="Take it out of the armor">✕</button></span>`;
  const items = `<div class="row" style="margin-top:6px"><div style="flex:2"><label>Integrated items (Weapons, Shields, High Tech, Something: never Dropped or Taken)</label><div class="flex">${its.map(irow).join("") || '<span class="tiny muted">none</span>'}${iopt.length ? `<select data-a="paItem" data-ev="change" data-id="${c.id}"><option value="">+ integrate an item</option>${iopt.map(o => `<option value="${o.id}">${esc(itemName(o))}</option>`).join("")}</select>` : ""}</div></div></div>`;
  return `<div class="small" style="margin-top:6px">Power Armor: <b>${on ? "running" : "deactivated"}</b> · ${paPowMM(ST)} / ${paPowCap(ST)} Mana${gem ? (gem.bb ? " (Battery Bitch: " + esc(tabName(gem.bb)) + ")" : " (Special Gemstone)") : ""}${dead ? ' · <span class="warnline">this piece is at 0 CD: its battery and Integrated Traits are off</span>' : ""}</div>
    <div class="row" style="margin-top:6px"><div style="flex:2"><label>Integrated Traits (Magic +5 battery MR × batteries, Physical +4 BPD, Curse +2 Curse)</label><div class="flex">${mine.map(chip).join("") || '<span class="tiny muted">none</span>'}${opts.length ? `<select data-a="paTrait" data-ev="change" data-id="${c.id}"><option value="">+ integrate a Trait</option>${opts.map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join("")}</select>` : ""}</div></div></div>
    ${items}
    ${old.length ? `<div class="tiny muted">Counted from an older save: ${old.map(k => (m["int" + k] | 0) + " " + { P: "Physical", M: "Magic", C: "Curse" }[k]).join(", ")} <button class="sm" data-a="paOldX" data-id="${c.id}">Clear</button></div>` : ""}
    <div class="row" style="margin-top:6px">${g || bb ? `<div class="shrink"><label>Power from</label><div class="flex"><button class="sm ${gem ? "" : "primary"}" data-a="paPwr" data-id="" ${paBatAll(ST).length ? "" : 'disabled title="No piece houses a Mana Battery"'}>Batteries</button>${g ? `<button class="sm ${gem && !gem.bb ? "primary" : ""}" data-a="paPwr" data-id="gem" ${g.A.od > 0 ? "" : "disabled"}>Special Gemstone (${Math.max(0, g.A.mm | 0)})</button>` : ""}${bb ? `<button class="sm ${gem && gem.bb ? "primary" : ""}" data-a="paPwr" data-id="bb">Battery Bitch (${bb.cur.mm | 0})</button>` : ""}</div></div>` : ""}
    ${hasName(ST, "Mana Barrier") ? `<div><label>C.O.C.B.L.O.C</label><select data-a="cocSet" data-ev="change">${COC_MODES.map(([v, l]) => `<option value="${v}" ${(ST.coc || "") === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>` : ""}
    <div class="shrink"><label>&nbsp;</label><label class="inline" title="Draw: Mana costs are paid from the armor's power first (the Power Source's halving needs it)"><input type="checkbox" data-a="gemDraw" data-ev="change" data-id="pa" ${ST.cur.draw === "pa" ? "checked" : ""} ${on && paPowMM(ST) > 0 ? "" : "disabled"}>Draw from the batteries</label></div></div>`;
}
MOD("Artifact of Power", {
  // Requires Any Weapon, Shield, Apparel, Utility, Pacification Equipment, or Something Item: Clothing is Apparel (Items: the Apparel section), so the default eligibility
  effects(x) {
    x.F.artifact = x.label;
  },
  ui: x =>
    x.desc(
      "While equipped: Attack, Evasion, Grapple, Escape and Struggle dice stay at d100 (applied). If unequipped or destroyed: Spells, Traits, Idios Kosmos and Level Up bonuses are disabled and those rolls drop to d10."
    )
});
MOD("Magick Foci", {
  ui: x =>
    x.desc(
      "Equipped: all Spell tiers lowered by one (Minor costs 0 Mana). Not equipped: tiers raised by one (Magnificent can't be cast)."
    )
});
MOD("Sentimental Memento", { ui: x => x.desc("Only this character can use the item.") });
// Character Creation limits (Items): Only One Item can be Profane, Sanctified, a Sentimental Memento or given Artifact of Power
// during Character Creation; Sanctified cannot be chosen if Any Item has been given Enhanced Armory. modCreationBlock: why a
// modification can't be added to o (the Modifications list leaves it out); creationWarn: the limits a sheet breaks (Gear warnings)
const MOD_ONE = {
  "Profane": "Profane",
  "Sanctified": "Sanctified",
  "Sentimental Memento": "a Sentimental Memento",
  "Artifact of Power": "given Artifact of Power"
};
const gearAll = st => (st.items || []).filter(o => !o.adPart).concat(st.clothes || []); // not Armed & Dangerous's limbs
// a Curse Roll that lands on an Item (Phase 3, C1; user 2026-11-28): a Curse picked as for a character (the owner's Favored list,
// else every Curse) at the roll's Strength, ± Fundamental Force Imbalance's Vehement rows on the item, kept in o.curses
// [{key, str, by}] (a stronger roll raises it). A Miracle Item's Blessing in the way (the Blessing that counters the Curse) is
// Degraded as a character's is (−10; it holds while its Strength is still greater than the Curse's); Corrupted, the item becomes a
// Malice Item with that Curse's Curse Trait
function itemCurseOn(st, o, p) {
  const all = E.filter(e => e.b === "Curse");
  const fav = (st.favored || "")
    .split(/\n/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(n => all.find(e => e.n.toLowerCase() === n.toLowerCase()))
    .filter(Boolean);
  const list = fav.length ? fav : all;
  const e = list[rnd(list.length) - 1];
  const str = Math.max(0, (p.total | 0) + (typeof ffiItem === "function" ? ffiItem(o).CSTR : 0));
  const mm = (o.mods || []).find(m => m && m.n === "Miracle Infused" && m.trait && BYKEY[m.trait]),
    bl = mm && E.find(b => b.b === "Blessing" && b.trait === BYKEY[mm.trait].n);
  if (bl && blessingOf(e.n) === bl.n) {
    const r = st.bc.find(x => x.fromItem === o.id && x.key === bl.key);
    const cur = r ? bStr(r) : (mm.temp ?? 50);
    const left = Math.max(0, cur - regReduce("blessingDrop", st, 10, r || { key: bl.key, str: 50, temp: cur }));
    if (r) r.temp = left;
    mm.temp = left;
    if (left > str)
      return (
        itemName(o) +
        ": " +
        e.n +
        " (" +
        str +
        ") hits its " +
        bl.n +
        ": Blessing Strength " +
        left +
        " (still above the Curse's)"
      );
    const tr = E.find(x => x.b === "BCTrait" && x.n === e.trait);
    mm.n = "Malice Infused";
    if (tr) mm.trait = tr.key;
    delete mm.temp;
    return itemName(o) + ": its " + bl.n + " is Corrupted into " + e.n + ": it is now a Malice Item";
  }
  o.curses = o.curses || [];
  const old = o.curses.find(c => c.key === e.key);
  if (old) {
    if (str > old.str) old.str = str;
    return itemName(o) + ": " + e.n + (str > old.str ? "" : " (Strength " + old.str + ")") + " on the Item";
  }
  o.curses.push({ key: e.key, str, by: p.fromId || "" });
  return itemName(o) + " Cursed with " + e.n + " (Strength " + str + ")";
}
// the Curses on an Item, for its card
const itemCursesHTML = o =>
  (o.curses || []).length
    ? `<div class="small warnline">Cursed: ${o.curses
        .filter(c => BYKEY[c.key])
        .map(c => esc(BYKEY[c.key].n) + " (" + c.str + ")")
        .join(", ")}</div>`
    : "";
// On every commit (reg/core.js), for each character (Phase 3, C1):
//   Enhanced Armory: a Sustained Spell cast from an item's Trait is Canceled when the Character Drops the Item (or loses it) or
//   its ID reaches Zero (not enough Mana: the usual upkeep; the Trait Disabled waits on Disabled entries, C2)
//   Malice / Miracle Infused: while equipped, the associated Curse / Blessing is on the character at Strength 50 (a st.bc
//   record with fromItem). The Malice Item's Strength takes precedence over the Character's own same Curse (it is held at 50,
//   itemLock, and restored when the item comes off); for the same Blessing the Character's own takes precedence (no copy)
function itemModSync(st) {
  if (!st || !st.chars || !st.bc) return;
  for (const s of (st.cur.sustain || []).slice()) {
    if (!s.item) continue;
    const it = (st.items || []).find(x => x.id === s.item);
    const why =
      !it || it.dropped
        ? "its Item was Dropped"
        : it.broken || (it.od != null && it.od <= 0)
          ? "its Item's ID reached Zero"
          : "";
    if (why) sustainCancel(st, s.link, why);
  }
  // Brilliant Light: Near them, Miasma Infused (Malice Infused) and Damned (Profane) Items are suppressed; an active Pestilence:
  // Miracle Infused and Blessed (Sanctified) Items (user 2026-11-28). m.supp: the modification's effects are Negated
  const near = t => t === st || rangeBetween(st, t) === "Near";
  const lit = TABS.some(t => near(t) && hasName(t, "Brilliant Light")),
    plague = TABS.some(t => near(t) && fxNamed(t, "Pestilence"));
  // Cleanse / Purify: One / All Equipped Profane Items Negated for 1 / 3 Turns (flags.profNeg: item ids or "all"); Stillness: Immune
  // to the Effects of Profane Items
  const neg = fxList(st).filter(e => e.flags && e.flags.profNeg),
    still = typeof stillOn === "function" && stillOn(st);
  const profNeg = o => still || neg.some(e => e.flags.profNeg === "all" || [].concat(e.flags.profNeg).includes(o.id));
  gearAll(st).forEach(o =>
    (o.mods || []).forEach(m => {
      if (!m || typeof m !== "object") return;
      const s =
        (lit && (m.n === "Malice Infused" || m.n === "Profane")) ||
        (plague && (m.n === "Miracle Infused" || m.n === "Sanctified")) ||
        (m.n === "Profane" && profNeg(o));
      if (s) m.supp = 1;
      else delete m.supp;
    })
  );
  const want = [];
  const scan = (o, label) =>
    (o.mods || []).forEach(m => {
      if (!m || m.supp || !m.trait || !BYKEY[m.trait] || (m.n !== "Malice Infused" && m.n !== "Miracle Infused"))
        return;
      const book = m.n === "Malice Infused" ? "Curse" : "Blessing",
        x = E.find(e => e.b === book && e.trait === BYKEY[m.trait].n);
      if (x) want.push({ key: x.key, from: o.id, book, label, m });
    });
  (st.items || []).filter(itemActive).forEach(o => scan(o, itemName(o)));
  if (!st.simpleCloth) (st.clothes || []).filter(c => c.eq !== false).forEach(c => scan(c, c.name));
  const keep = new Set();
  for (const w of want) {
    const own = st.bc.find(o => o.key === w.key && !o.fromItem);
    if (own && w.book === "Blessing") continue; // the Character's own Blessing takes precedence
    if (own) {
      if (!own.itemLock) own.preItem = { str: own.str, temp: own.temp };
      own.itemLock = w.from;
      own.str = 50;
      own.temp = 50;
      keep.add(own);
      continue;
    }
    let r = st.bc.find(o => o.key === w.key && o.fromItem === w.from);
    if (!r) {
      const e = BYKEY[w.key];
      r = {
        id: uid(),
        key: w.key,
        str: 50,
        temp: w.book === "Blessing" && w.m.temp != null ? w.m.temp : 50,
        loc: "",
        tier: 0,
        c: {},
        k: {},
        v: e.v ? e.v[1] : 0,
        fromItem: w.from,
        fromLabel: w.label
      };
      st.bc.push(r);
    }
    r.str = 50;
    if (w.book === "Curse") r.temp = 50;
    else if (r.temp != null && r.temp < 50)
      w.m.temp = r.temp; // a Miracle Item's Blessing keeps its Temporary loss (it can be Degraded)
    else delete w.m.temp;
    keep.add(r);
  }
  st.bc = st.bc.filter(o => !o.fromItem || keep.has(o));
  for (const o of st.bc)
    if (o.itemLock && !keep.has(o)) {
      if (o.preItem) Object.assign(o, o.preItem);
      delete o.itemLock;
      delete o.preItem;
    }
}
const hasModN = (o, n) => (o.mods || []).some(m => m && (m === n || m.n === n));
function modCreationBlock(st, o, n) {
  if (MOD_ONE[n] && gearAll(st).some(x => x !== o && hasModN(x, n)))
    return "Only One Item can be " + MOD_ONE[n] + " during Character Creation";
  if (n === "Sanctified" && gearAll(st).some(x => hasModN(x, "Enhanced Armory")))
    return "Sanctified cannot be chosen if Any Item has been given Enhanced Armory";
  return "";
}
function creationWarn(st) {
  const out = Object.keys(MOD_ONE)
    .map(n => [n, gearAll(st).filter(x => hasModN(x, n)).length])
    .filter(([, k]) => k > 1)
    .map(([n, k]) => "Only One Item can be " + MOD_ONE[n] + " during Character Creation (" + k + " are)");
  if (gearAll(st).some(x => hasModN(x, "Sanctified")) && gearAll(st).some(x => hasModN(x, "Enhanced Armory")))
    out.push("Sanctified cannot be chosen if Any Item has been given Enhanced Armory");
  return out;
}
// variants placed by Spells (not in the modification list)
MOD("Replica", {
  effects(x) {
    if (!x.e) return;
    const ep = tierEPD(x.e, x.o);
    if (ep) x.add("EPD", -Math.ceil(ep / 2), x.src + " (halved)");
  },
  weight(o, m, w) {
    return fl(w / 2);
  },
  od(o, m, od) {
    return Math.max(1, fl(od / 2));
  }
});
MOD("Item Flux", {
  weight(o, m, w) {
    return o.od === 0 ? w : Math.max(0, w + (m.delta | 0)); // Destroyed: its Original Weight
  }
});
