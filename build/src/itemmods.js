// ======================= ITEM MODIFICATIONS =======================
// Modifications are stored on items/clothing as objects: {n: name, …options}; what each one does is its record in reg/mods.js
const RNAME10 = [
  ["ATT", "Attack"],
  ["GRA", "Grapple"],
  ["EVA", "Evasion"],
  ["BAR", "Barrier"],
  ["ESC", "Escape"],
  ["STR", "Struggle"],
  ["RES", "Resistance"],
  ["CHA", "Chastity Barrier"],
  ["SHD", "Shield"],
  ["DNEG", "Damage Negation"]
];
const SENZ10 = [
  ["SEN_NE", "Non-Erotic"],
  ["SEN_O", "Oral"],
  ["SEN_A", "Ass"],
  ["SEN_B", "Breast"],
  ["SEN_N", "Nipples"],
  ["SEN_P", "Pussy"],
  ["SEN_CT", "Clit"],
  ["SEN_CK", "Cock"],
  ["SEN_TAIL", "Tail"],
  ["SEN_EARS", "Ears"],
  ["SEN_SNAKE", "Snake Body"],
  ["SEN_TENT", "Tentacle"]
];
const STATUS_ELIG = [
  "Mana Burn",
  "Paralyzed",
  "Frigid",
  "Brittle",
  "Lightheaded",
  "Wet",
  "Dazzled",
  "Flushed",
  "Ahegao",
  "Chilled",
  "Petrified",
  "Airhead",
  "Thirsty",
  "Mindbreak",
  "Heartache",
  "Stunted",
  "Vulnerable",
  "Weakness"
];
const PROFANE = [].concat(
  [
    ["Stuck", "Cannot be Unequipped by the Wearer."],
    [
      "Mutual Destruction",
      "All Damage inflicted on the Item also deals the Same Amount to the Body Part it is Equipped to (cannot be reduced)."
    ],
    ["Cursed", "Wearer is inflicted with One Curse with a Strength of 100."],
    ["Truly Damned", "Wearer is considered Damned regardless of Corruption.", {}, { trulyDamned: 1 }],
    ["Leech", "The Body Part it is Equipped to loses 20% of its Max HP per Turn. Cannot be Stacked."],
    ["Mana Sink", "Wearer loses Mana equal to 20% of their MM per Turn. Cannot be Stacked."],
    ["Body Shame", "All Body Characteristics are Disabled.", {}, { bodyOff: 1 }],
    ["Soul Suppression", "All Soul Characteristics are Disabled.", {}, { soulOff: 1 }]
  ].map(x => ({ g: "General (only one)", n: x[0], d: x[1], m: x[2] || {}, fl: x[3] })),
  [
    ["Pained Existence", "All HP Damage is Doubled."],
    ["Cracked Basin", "All Mana Spent or Lost is Doubled."],
    ["Unwanted Pleasure", "All PP gained is Doubled.", { "PP*": 2 }],
    ["To Shreds", "All Clothing Damage is Doubled."],
    ["Exhausting Offensive", "+1 AP Cost to All Offensive Rolls."],
    ["Tiring Defense", "+1 AP Cost to All Reactionary Rolls."],
    ["Strenuous Effort", "+1 AP Cost to All Neutral Actions."],
    ["Pressing Burden", "The Weight of All Items is Doubled.", {}, { weightX: 2 }],
    ["Corrupting Influence", "All Positive Corruption gained during the game is Doubled."]
  ].map(x => ({ g: "Main Stats", n: x[0], d: x[1], m: x[2] || {}, fl: x[3] })),
  STATUS_ELIG.map(s => ({
    g: "Status Effect (inflicted)",
    n: "Inflicts " + s,
    d:
      "Places " +
      s +
      " on the Wearer while equipped to a body part it can influence (Challenging Roll of 50+ removes it for 3 turns, once per turn).",
    status: s
  })),
  RNAME10.map(([k, n]) => ({ g: "Negative Roll −10", n: "−10 " + n, d: "−10 to " + n + ".", m: { [k]: -10 } })),
  [
    ["LEW", "Lewd"],
    ["CUR", "Curse"],
    ["VIO", "Violate"]
  ].map(([k, n]) => ({
    g: "Positive Roll +10",
    n: "+10 " + n,
    d: "+10 to " + n + " (as written in the rules).",
    m: { [k]: 10 }
  })),
  SENZ10.map(([k, n]) => ({
    g: "Positive Sensitivity +10",
    n: "+10 " + n + " Sensitivity",
    d: "+10 to " + n + " Sensitivity Rolls.",
    m: { [k]: 10 }
  }))
);
const SANCT = [].concat(
  [
    ["Indelible", "Cannot be Taken from the Character it's Equipped to without their permission."],
    ["Noble Sacrifice", "All Direct and Sexual Damage to the Body Part it's Equipped to is dealt to the Item instead."],
    ["Sealed Miasma", "Prevents Curses on the Body Part it's Equipped to (or on itself) from being Triggered."],
    ["Truly Blessed", "Character is considered Blessed regardless of Corruption.", {}, { trulyBlessed: 1 }],
    ["Twin Soul", "Tsukumogami Items can be given a Second Soul."],
    ["Divine Knowledge", "Mastery Tsukumogami can be used without the matching Soul."],
    ["Shared Ego", "The effects of an Ideal Tsukumogami can be given to Any Equipped Item."],
    ["Image Preservation", "Prevents the Body Part it's Equipped to from being changed against the Wearer's will."]
  ].map(x => ({ g: "General (only one)", n: x[0], d: x[1], m: x[2] || {}, fl: x[3] })),
  [
    ["Loved Existence", "All HP Recovered is Doubled."],
    ["Overflowing Fountain", "All Mana gained is Doubled."],
    ["Controlled Feeling", "All PP gained is Halved (Rounded Down).", { "PP/": 2 }],
    ["Protected Dignity", "All Clothing Damage is Halved (Rounded Down)."],
    ["Exhilarating Offensive", "−1 AP Cost to Any Offensive Roll Once per Turn."],
    ["Vigilant Defense", "Can reroll One Reactionary Roll Once per Turn."],
    ["Worthwhile Effort", "−1 AP Cost to Any Neutral Action Once per Turn."],
    ["Uplifting Burden", "The Weight of All Items is Halved (Rounded Down).", {}, { weightX: 0.5 }],
    ["Cleansing Influence", "All Negative Corruption gained during the game is Doubled."]
  ].map(x => ({ g: "Main Stats", n: x[0], d: x[1], m: x[2] || {}, fl: x[3] })),
  STATUS_ELIG.map(s => ({
    g: "Status Effect (immunity)",
    n: "Prevents " + s,
    d:
      "Prevents the Wearer from being afflicted with " + s + " (on the body part it's equipped to). Does not remove it."
  })),
  RNAME10.map(([k, n]) => ({ g: "Positive Roll +10", n: "+10 " + n, d: "+10 to " + n + ".", m: { [k]: 10 } })),
  SENZ10.map(([k, n]) => ({
    g: "Negative Sensitivity −10",
    n: "−10 " + n + " Sensitivity",
    d: "−10 to " + n + " Sensitivity Rolls.",
    m: { [k]: -10 }
  }))
);
const GEMS = [
  ["Feathery", 0, 100],
  ["Light", 1, 200],
  ["Medium", 2, 400],
  ["Heavy", 4, 600],
  ["Cumbersome", 8, 800],
  ["Leaden", 16, 1000]
];
const BATTERIES = [
  ["Feathery", 0, 500, 5],
  ["Light", 1, 1000, 10],
  ["Medium", 2, 2000, 15],
  ["Heavy", 4, 3000, 20],
  ["Cumbersome", 8, 4000, 25],
  ["Leaden", 16, 5000, 30]
];
const MATERIALS = {
  Wood: { w: 0.25, id: 0.5, epd: 0.5, d: "¼ Weight · ½ ID · ½ EPD" },
  Metal: { w: 2, id: 3, epd: 3, d: "×2 Weight · ×3 ID · ×3 EPD" },
  Plastic: { w: 0.5, id: 2, epd: 0.25, d: "½ Weight · ×2 ID · ¼ EPD" },
  Exotic: { w: 0.5, id: 0.25, epd: 2, d: "½ Weight · ¼ ID · ×2 EPD" }
};
const RELOAD_LIM = [
  "Slow Loader",
  "Limited Ammo Capacity",
  "Overheated",
  "No Traits",
  "Limited Attacks",
  "Restricted Range",
  "One of a Kind"
];
const TSUKU_IDIOS = [
  ["Bestow", "Equipping grants the Soul's properties (applied to the sheet)."],
  ["Resonate", "Heightens the Soul if the wearer already has the same Soul."],
  ["Ideal", "Affects the Item itself, equipped or not."]
];
const TSUKU_KOINOS = [
  ["Mastery", "Improves the Soul if the wearer already has the same Soul."],
  ["Endow", "Equipping grants the Soul's properties (applied to the sheet)."],
  ["Gift", "Toggle the Soul's effects On/Off for 1 AP while in the Inventory (applied when On)."]
];

function itemKind(o, isCloth) {
  if (isCloth) return { cloth: 1, apparel: 1, armor: o.layer === "Armor", name: o.name };
  const e = BYKEY[o.key] || {};
  const t2 = tierOf(e, o, 2);
  const I = itemRec(e);
  return {
    weapon: !!I.weapon,
    shield: !!I.shield,
    apparel: e.g === "Apparel",
    utility: e.g === "Utility",
    pac: e.g === "Pacification Equipment",
    something: !!I.mode,
    ranged: !!I.weapon && t2 && /^Ranged/.test(t2[0]),
    name: e.n
  };
}
// two Modifications that can't be on the same item (a record's excl list, either way: Profane with Miracle Infused / Sanctified)
function modExcl(a, b) {
  const A = MODS[a],
    B = MODS[b];
  return !!((A && (A.excl || []).includes(b)) || (B && (B.excl || []).includes(a)));
}
function modEligible(name, it) {
  const R = MODS[name];
  return R && R.eligible
    ? !!R.eligible(it)
    : !!(it.weapon || it.shield || it.apparel || it.utility || it.pac || it.something || it.cloth);
}
function normMods(o) {
  // migrate legacy string mods ("Name:value") and a plain o.style
  o.mods = (o.mods || []).map(m => {
    if (typeof m !== "string") return m;
    const n = Object.keys(MODS).find(k => MODS[k].legacy && m.startsWith(k));
    if (n) return { n, [MODS[n].legacy]: m.split(":")[1] || MODS[n].legacyDefault };
    return { n: m };
  });
  const sm = styleModName();
  if (o.style && sm && !o.mods.some(m => m.n === sm)) o.mods.push({ n: sm, style: o.style });
  return o.mods;
}
function styleOf(c) {
  const m = (c.mods || []).find(m => m && modRec(m.n).style);
  return m ? m.style || "" : c.style || "";
}
function cdFactor(c) {
  const s = STYLES[styleOf(c)];
  return (s && s.cdx) || 1;
}
function effMax(c, p) {
  // Well-Worn: every Body Part's CD is the piece's universal value
  const W = STYLES[styleOf(c)];
  if (W && W.cdSet) return c.parts[p].max | 0 ? W.cdSet(c) * (c.cuffed && /Lower Arm/.test(p) ? 2 : 1) : 0;
  return Math.max(0, Math.floor((c.parts[p].max | 0) * cdFactor(c) * (c.cuffed && /Lower Arm/.test(p) ? 2 : 1)));
}
function effCd(c, p) {
  return Math.min(c.parts[p].cd | 0, effMax(c, p));
}
function pickOf(list, name) {
  return list.find(x => x.n === name);
}
// trait/soul/curse/blessing entries granted by modifications
// only: "Gift" for an unequipped item (only a Gift Soul reaches the character); st: its owner (Bestow checks their Characteristics)
function modVirtuals(o, label, only, st) {
  const out = [];
  let soulMod = false; // a Tsukumogami Soul (soulKey): its records apply Mastery / Endow / Gift themselves
  const v = (key, tier, via, c, rec) => {
    if (rec && BYKEY[key]) {
      rec._via = via;
      out.push([rec, BYKEY[key], "virt"]);
    } else if (key && BYKEY[key])
      out.push([
        {
          id: "v" + uid(),
          key,
          tier: tier | 0,
          tier2: 0,
          v: BYKEY[key].v ? BYKEY[key].v[1] : 0,
          k: {},
          c: c || {},
          on: true,
          _via: via,
          _item: soulMod ? undefined : 1 // granted by an item's modification (recOf / recsOf read it, reg/shared.js)
        },
        BYKEY[key],
        "virt"
      ]);
  };
  for (const m of o.mods || []) {
    if (!m || typeof m === "string" || m.supp) continue;
    const R = MODS[m.n];
    soulMod = !!(R && R.soulKey);
    if (R && R.grants && (!only || R.soulKey)) R.grants.call(R, o, m, v, label, only, st);
  }
  return out;
}
// numeric/flag effects of modifications
function modEffects(o, label, isCloth, add, addMods, F) {
  const e = isCloth ? null : BYKEY[o.key];
  for (const m of o.mods || []) {
    if (!m || typeof m === "string" || m.disabled || m.supp) continue;
    const R = MODS[m.n];
    if (R && R.effects) R.effects.call(R, { o, m, e, label, src: label + " · " + m.n, isCloth, add, addMods, F });
  }
}
function modWeight(o, w, isCloth) {
  for (const m of o.mods || []) {
    if (!m || typeof m === "string") continue;
    const R = MODS[m.n];
    if (R && R.weight) w = R.weight(o, m, w, isCloth);
  }
  return isCloth ? w : idealWeight(o, w); // Tsukumogami · Ideal, after the other modifications (reg/mods-tsuku.js)
}
function modOD(o, od) {
  for (const m of o.mods || []) {
    const R = m && MODS[m.n];
    if (R && R.od) od = R.od(o, m, od);
  }
  return idealODAll(o, od); // Tsukumogami · Ideal, after the other modifications (reg/mods-tsuku.js)
}
function modCost(o) {
  return (o.mods || []).reduce((a, m) => {
    const d = ITEMMODS.find(x => x.n === (m && m.n));
    return a + (d ? d.cost : 0);
  }, 0);
}

// ---- one clothing piece per slot: two worn pieces of the same layer may not cover the same body part
function clothConflict(c, list) {
  if (!c || c.eq === false) return null;
  const L = c.layer;
  const mine = Object.keys(c.parts || {});
  for (const d of list) {
    if (d === c || d.eq === false || d.layer !== L || clothShare(c, d)) continue;
    const both = mine.filter(p => d.parts && d.parts[p]);
    if (both.length) return { other: d, parts: both };
  }
  return null;
}
// Base Mechanics, Body Adornments: a piece can't be put on under an equipped Overwear / Outerwear piece covering the same body
// part (take that one off first); putting one on over it is fine. Armor is left out. Returns {other, parts} or null
const CLOTH_UNDER = { Overwear: 1, Outerwear: 2, Underwear: 3 };
function clothUnder(c, list) {
  if (!c || c.eq === false || !CLOTH_UNDER[c.layer]) return null;
  const mine = Object.keys(c.parts || {});
  for (const d of list) {
    if (d === c || d.eq === false || !CLOTH_UNDER[d.layer] || CLOTH_UNDER[d.layer] >= CLOTH_UNDER[c.layer]) continue;
    if (clothShare(c, d)) continue;
    const both = mine.filter(p => d.parts && d.parts[p]);
    if (both.length) return { other: d, parts: both };
  }
  return null;
}
// (its modifications stay on the first piece only: copying them would double their bonuses and point cost)
function armorSplit(st) {
  if (
    !st ||
    st.simpleCloth ||
    !(st.clothes || []).some(c => c.layer === "Armor" && Object.keys(c.parts || {}).length > 1)
  )
    return;
  const out = [];
  st.clothes.forEach(c => {
    const P = Object.keys(c.parts || {});
    if (c.layer !== "Armor" || P.length < 2) {
      out.push(c);
      return;
    }
    P.forEach((p, i) =>
      out.push(
        Object.assign(
          JSON.parse(JSON.stringify(c)),
          { id: i ? uid() : c.id, name: c.name + " (" + p + ")", parts: { [p]: c.parts[p] } },
          i ? { mods: [] } : {}
        )
      )
    );
  });
  st.clothes = out;
}
function clothSlotName(c, parts) {
  const secs = Object.keys(CLOTH_SECTIONS).filter(s => CLOTH_SECTIONS[s].some(p => parts.includes(p)));
  return secs.join(" / ") + " " + (c.layer === "Armor" ? "Armor" : c.layer) + " (" + parts.join(", ") + ")";
}

// ---- Something of Note: Held / Wearable / Insertable (o.mode). Worn as Underclothes / Outerwear / Overwear it sits in the
// clothing layer order as a linked piece (c.link = item id; its CD is the item's OD). Adornments stay plain worn items.
const SON_TYPES = [
  ["Body Adornment", ""],
  ["Underclothes", "Underwear"],
  ["Outerwear", "Outerwear"],
  ["Overwear", "Overwear"],
  ["Over Adornment", ""]
];
function sonLayer(o) {
  const t = SON_TYPES.find(x => x[0] === (o.wtype || "Underclothes"));
  return t ? t[1] : "";
}
function sonSync(st) {
  const want = new Map();
  for (const o of st.items) {
    const e = BYKEY[o.key];
    if (!e || !itemRec(e).mode || o.mode !== "Wearable" || !o.eq || o.dropped) continue;
    const L = sonLayer(o);
    if (L) want.set(o.id, [o, L]);
  }
  st.clothes = st.clothes.filter(c => {
    if (!c.link) return true;
    const w = want.get(c.link);
    if (!w) return false;
    const [o, L] = w,
      p = o.wpart || "Chest",
      od = itemProps(BYKEY[o.key], o).od;
    if (c.layer !== L || !c.parts[p]) return false;
    c.parts[p].max = od;
    o.od = c.parts[p].cd;
    c.name = o.label || BYKEY[o.key].n;
    if (c.blocked && !clothConflict(Object.assign({}, c, { eq: true }), st.clothes)) {
      c.eq = true;
      delete c.blocked;
    }
    return true;
  });
  for (const [id, [o, L]] of want) {
    if (st.clothes.some(c => c.link === id)) continue;
    const p = o.wpart || "Chest",
      od = itemProps(BYKEY[o.key], o).od;
    const c = {
      id: uid(),
      link: id,
      name: o.label || BYKEY[o.key].n,
      layer: L,
      style: "",
      w: 0,
      parts: { [p]: { cd: Math.min(o.od ?? od, od), max: od } },
      eq: true,
      mods: []
    };
    if (clothConflict(c, st.clothes)) {
      c.eq = false;
      c.blocked = 1;
    }
    st.clothes.push(c);
  }
}
