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
  weight(o, m, w) {
    return MATERIALS[m.material] ? w * MATERIALS[m.material].w : w;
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
  eligible: it => it.cloth && !it.armor,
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
    x.add("ACCMM", g[2], x.src + " (" + g[0] + ")");
  },
  weight(o, m, w) {
    const g = GEMS.find(x => x[0] === m.gem) || GEMS[0];
    return w + g[1];
  },
  ui: x =>
    sel(
      x.b + ".gem",
      GEMS.map(g => [g[0], g[0] + " (+" + g[1] + " W, " + g[2] + " Mana)"]),
      x.m.gem || "Feathery"
    ) + x.desc("Stored Mana adds to the Item Mana pool in the Combat Dashboard; it does not affect Mana Powered dice.")
});
MOD("Enhanced Armory", {
  grants(o, m, v, label) {
    v(m.trait, m.traitTier, label + " (Enhanced Armory)");
    v(m.trait2, m.trait2Tier, label + " (Enhanced Armory)");
  },
  grantKeys: traitGrant,
  ui: x => `<label>Granted trait</label>${entryGroupSelect(x.b + ".trait", e => e.b === "Physical" || e.b === "Magic", x.m.trait || "", "— choose a Magic or Physical Trait —")}${x.m.trait ? grantedEntryHTML(x.m.trait, x.m.traitTier, x.b + ".traitTier") : ""}
        <label style="margin-top:6px">Second trait (only with a Special · Ideal Tsukumogami)</label>${entryGroupSelect(x.b + ".trait2", e => e.b === "Physical" || e.b === "Magic", x.m.trait2 || "", "— none —")}${x.m.trait2 ? grantedEntryHTML(x.m.trait2, x.m.trait2Tier, x.b + ".trait2Tier") : ""}`
});
// Malice / Miracle Infused: a Curse / Blessing Trait, plus its Curse / Blessing at Strength 50
const infused = (book, group, what) => ({
  grants(o, m, v, label) {
    if (!m.trait) return;
    v(m.trait, m.traitTier, label + " (" + this.n + ")");
    const x = E.find(e => e.b === book && e.trait === BYKEY[m.trait]?.n);
    if (x) v(x.key, 0, label + " (" + this.n + " · Strength 50)");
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
MOD("Malice Infused", Object.assign(infused("Curse", "Curse Traits", "Curse"), { n: "Malice Infused" }));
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
  blessed(
    () => PROFANE,
    "Two detrimental effects. Roll and Main Stat effects can be taken twice. Incompatible with Miracle Infused and Sanctified."
  )
);
MOD(
  "Sanctified",
  blessed(
    () => SANCT,
    "Two beneficial effects. Roll and Main Stat effects can be taken twice. Only one item may be Sanctified at creation, and not if any item has Enhanced Armory."
  )
);
MOD("Tsukumogami", {
  defaults: { mode: "" },
  // a Soul in the item: Bestow / Endow (or Gift while On) grant it
  grants(o, m, v, label) {
    if (!m.soul) return;
    const mode = m.mode || "";
    if (mode === "Bestow" || mode === "Endow" || (mode === "Gift" && m.giftOn))
      v(m.soul, m.soulTier, label + " (Tsukumogami · " + mode + ")");
  },
  soulKey(m) {
    return m.soul && (m.mode === "Bestow" || m.mode === "Endow" || (m.mode === "Gift" && m.giftOn)) ? m.soul : "";
  },
  ui(x) {
    const m = x.m,
      b = x.b,
      soul = BYKEY[m.soul];
    const koinos = soul && soul.g === "Koinos Kosmos";
    const modes = koinos ? TSUKU_KOINOS : TSUKU_IDIOS;
    let h = `<div class="row"><div style="flex:2"><label>Soul inhabiting the item</label>${entryGroupSelect(b + ".soul", e => e.b === "Soul", m.soul || "", "— choose a Soul Characteristic —")}</div><div><label>Type</label>${sel(b + ".mode", [["", "— type —"]].concat(modes.map(y => [y[0], y[0]])), m.mode || "")}</div></div>`;
    const md = modes.find(y => y[0] === m.mode);
    if (md) h += x.desc(md[1]);
    if (m.mode === "Gift")
      h += `<div style="margin-top:4px">${chk(b + ".giftOn", m.giftOn, "Gift toggled On (1 AP)")}</div>`;
    const has = soul && ST.chars.some(y => y.on !== false && y.key === soul.key);
    if (
      soul &&
      (m.mode === "Resonate" || m.mode === "Mastery") &&
      !has &&
      !(x.o.mods || []).some(y => modRec(y.n).knowledge && [y.e1, y.e2].includes("Divine Knowledge"))
    )
      h += `<div class="warnline">You don't have ${esc(soul.n)}, so ${esc(m.mode)} has no effect.</div>`;
    if (soul && (m.mode === "Bestow" || m.mode === "Endow") && has)
      h += `<div class="warnline">You already have ${esc(soul.n)}: ${m.mode === "Endow" ? "Endow can't be used with a matching Soul." : "properties are not stacked."}</div>`;
    if (soul) h += grantedEntryHTML(m.soul, m.soulTier, b + ".soulTier");
    return h;
  }
});
MODS.Sanctified.knowledge = 1; // its "Divine Knowledge" effect lets Resonate / Mastery work without the Soul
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
    if (m.intP) x.add("BPD", 4 * m.intP, x.src + " (integrated Physical ×" + m.intP + ")");
    if (m.intC) x.add("CUR", 2 * m.intC, x.src + " (integrated Curse ×" + m.intC + ")");
  },
  weight(o, m, w) {
    w *= 2;
    const b = BATTERIES.find(x => x[0] === m.battery);
    return b ? w + b[1] : w;
  },
  ui(x) {
    const m = x.m,
      b = x.b,
      bt = BATTERIES.find(y => y[0] === m.battery);
    return (
      `<div class="row"><div><label>Mana Battery</label>${sel(b + ".battery", [["", "No battery"]].concat(BATTERIES.map(y => [y[0], y[0] + " (+" + y[1] + " W, " + y[2] + " Mana, DN +" + y[3] + ")"])), m.battery || "")}</div><div><label>Power Source</label>${sel(b + ".source", [["", "—"]].concat(ELEMENTS), m.source || "")}</div></div>
       <div class="row" style="margin-top:6px"><div><label>Integrated Physical Traits (+4 BPD each)</label>${num(b + ".intP", m.intP || 0, "s", "min=0")}</div><div><label>Integrated Magic Traits (+5 battery MR each)</label>${num(b + ".intM", m.intM || 0, "s", "min=0")}</div><div><label>Integrated Curse Traits (+2 Curse each)</label>${num(b + ".intC", m.intC || 0, "s", "min=0")}</div></div>` +
      x.desc(
        "Weight ×2. Every roll costs 5 battery Mana; at 0 Mana each piece gives −10 Attack/Evasion/Escape." +
          (bt ? " Battery DN bonus +" + bt[3] + " on this piece." : "") +
          (m.intM ? " Battery MR +" + 5 * m.intM + "." : "")
      )
    );
  }
});
MOD("Artifact of Power", {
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
    return Math.max(0, w + (m.delta | 0));
  }
});
