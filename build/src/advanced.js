// ======================= ADVANCED CHARACTERISTICS =======================
// Structured editors for characteristics whose options don't fit a flat counter list.
// Each handler: init(o,e) migrates legacy o.k counters into o.adv · contrib(o,e,X) adds modifiers during compute()
// · ui(o,i,e) renders the editor · chips(o,e) summarises it · raw(o,e) lines for the Raw Sheet.
const ADV = {};
function advOf(o, e) {
  if (!o.adv) {
    o.adv = {};
    const h = ADV[e.n];
    if (h && h.init) h.init(o, e);
  }
  return o.adv;
}
const ADV_ROLLS = [
  ["ATT", "Attack"],
  ["GRA", "Grapple"],
  ["LEW", "Lewd"],
  ["CUR", "Curse"],
  ["VIO", "Violate"],
  ["EVA", "Evasion"],
  ["ESC", "Escape"],
  ["STR", "Struggle"],
  ["RES", "Resistance"]
];
const advChar = (st, n) => st.chars.find(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === n);
function advHas(st, n, pred) {
  const o = advChar(st, n);
  return !!(o && pred(advOf(o, BYKEY[o.key])));
}
const advInfo = (title, text) =>
  `<span class="ainfo" data-tip="${tip(`<h5>${esc(title)}</h5><div style="max-width:320px">${esc(text)}</div>`)}">ⓘ</span>`;

// ---------------------------------------------------------------- CYBERNETICS
// host: regex of body-part names the group attaches to · per: one row per matching part (limit applies per part)
// local: bonuses only apply to rolls made with that part · multi: one mod covering all matching parts
// mod tuple: [name, mods, limit, text, requirement, global (ignores local)]
const CY_GROUPS = [
  {
    id: "Mind",
    cat: "Head",
    label: "Mind Mods",
    host: /^(Head|Extra Head)/,
    mods: [
      [
        "Antivirus",
        {},
        5,
        "Block one instance of Glasya-Labolas: Mutiny, Enthrallment or Virtual Illness for 0 AP. Uses per turn = number of these Mods."
      ],
      [
        "Firewall",
        {},
        5,
        "Block one instance of Dantalion: Pathokinesis, Telepathy or Gremlin for 0 AP. Uses per turn = number of these Mods."
      ],
      [
        "Encryption",
        {},
        5,
        "Block one instance of Paimon: Subliminal Messaging, Gremory: Captivated or Curse Activation for 0 AP. Uses per turn = number of these Mods."
      ]
    ]
  },
  {
    id: "Eye",
    cat: "Head",
    label: "Eye Mods",
    host: /^(Head|Extra Head)/,
    per: true,
    mods: [
      ["Calibration", { ATT: 2 }, 2, "+2 Attack."],
      ["LCD Color Shift", {}, 1, "Change Main Eye for 0 AP. Only affects the head the Mod was applied to."],
      ["Light Filter", {}, 1, "Immunity to Shinobi No Jutsu: Flashbang, Flasher & Dazzled."]
    ]
  },
  {
    id: "Lip",
    cat: "Head",
    label: "Lip Mods",
    host: /^(Head|Extra Head)/,
    per: true,
    mods: [
      ["Softness", { "LEW@O": 4 }, 5, "+4 Oral Lewd."],
      ["Suction", { "VIO@O": 4 }, 5, "+4 Oral Violate."],
      ["Hold", { "STR@O": 4 }, 5, "+4 Oral Struggle."]
    ]
  },
  {
    id: "Arm",
    cat: "Arms & Legs",
    label: "Arm Mods",
    host: /Arm/,
    per: true,
    local: true,
    mods: [
      ["Boost", { EPD: 4 }, 15, "+4 Extra Physical Damage with this arm."],
      ["Precision", { ATT: 2, LEW: 2 }, 2, "+2 Attack / Lewd with this arm."],
      ["Tension", { GRA: 2, ESC: 2 }, 2, "+2 Grapple / Escape with this arm."]
    ]
  },
  {
    id: "Leg",
    cat: "Arms & Legs",
    label: "Leg Mods",
    host: /Leg/,
    per: true,
    local: true,
    mods: [
      ["Boost", { EPD: 4 }, 15, "+4 Extra Physical Damage with this leg. Requires Battle Dancer.", "Battle Dancer"],
      ["Speed", { EVA: 2 }, 2, "+2 Evasion. Applies to all body parts.", null, true],
      ["Coiled", { ESC: 2, ATT: 2 }, 2, "+2 Escape / Attack with this leg."]
    ]
  },
  {
    id: "External",
    cat: "Main Body",
    label: "External Mods",
    host: /^Main Body$/,
    mods: [
      ["Strength", { BPD: 2 }, 30, "+2 Base Physical Damage."],
      ["Reinforced", { WC: 4 }, 15, "+4 Weight Capacity."],
      ["Balance", { ATT: 2 }, 5, "+2 Attack."]
    ]
  },
  {
    id: "Internal",
    cat: "Main Body",
    label: "Internal Mods",
    host: /^Main Body$/,
    mods: [
      ["Resilient", { STR: 2 }, 5, "+2 Struggle."],
      ["Heart", {}, 1, "Immunity to Toxic Trip, Mana Madness, Anticoagulant Agent, Heartache & Vulnerable."],
      ["Spine", {}, 1, "Immunity to Numbed Nerves, Bone Brittle, Simulated Slumber, Weakness & Stunted."]
    ]
  },
  {
    id: "Magicktech",
    cat: "Main Body",
    label: "Magicktech Mods",
    host: /^Main Body$/,
    mods: [
      [
        "Overclock",
        {},
        1,
        "Once per Battle for 3 Turns (0 AP): +10 MR × total number of Mods. Afterwards MR drops to 0 for the rest of the Battle. Set its state below."
      ],
      [
        "Absorber",
        {},
        10,
        "Passively absorb 10% (rounded down) of the Mana cost of all Spells cast near or at them, +10% per extra Mod. Not their own Spells."
      ],
      [
        "Soul Lifter",
        {},
        1,
        "Transfer the Cybernetics Resistance penalty to a different Reactionary Roll for 1 AP (and back for 1 AP). Not Sensitivity. Pick the roll below."
      ]
    ]
  },
  {
    id: "Ass",
    cat: "Chest & Genitals",
    label: "Ass Mods",
    host: /^Main Body$/,
    cyb: false,
    mods: [
      ["Mana Tank", { MM: 100 }, 10, "+100 MM."],
      ["Stretchable", { "VIO@A": 4 }, 5, "+4 Ass Violate."],
      ["Squeeze", { "STR@A": 4 }, 5, "+4 Ass Struggle."]
    ]
  },
  {
    id: "Breast",
    cat: "Chest & Genitals",
    label: "Breast Mods",
    host: /^Main Body$/,
    cyb: false,
    req: "breast",
    pairs: true,
    mods: [
      ["Mana Tank", { MM: 100 }, 10, "+100 MM. Limit 10 per pair of breasts."],
      ["Milk Tap", {}, 10, "+10 MJ, added before multipliers. Limit 10 per pair of breasts."],
      ["Dispenser", {}, 1, "Lactate."]
    ]
  },
  {
    id: "Nipple",
    cat: "Chest & Genitals",
    label: "Nipple Mods",
    host: /^Main Body$/,
    cyb: false,
    req: "breast",
    pairs: true,
    mods: [
      [
        "Double Barrel",
        {},
        1,
        "Attack Roll to shoot opponents with their nipples for 0 AP once per turn: Base Physical Damage × number of Nipple Mods. All nipples must be exposed. 1 per pair of breasts."
      ],
      [
        "Lightning Rod",
        {},
        1,
        "All Fulgur-imbued actions against Near characters target them instead. Pure targets their Main Body, Corrupted their Nipples."
      ],
      ["Auto-Stimulate", {}, 1, "Nipple Sensitivity Roll for 0 AP once per turn."]
    ]
  },
  {
    id: "Pussy",
    cat: "Chest & Genitals",
    label: "Pussy Mods",
    host: /^Main Body$/,
    cyb: false,
    req: "pussy",
    mods: [
      ["Slick", { "LEW@P": 4 }, 5, "+4 Pussy Lewd."],
      ["Velvet", { "VIO@P": 4 }, 5, "+4 Pussy Violate."],
      ["Tight", { "STR@P": 4 }, 5, "+4 Pussy Struggle."]
    ]
  },
  {
    id: "Clit",
    cat: "Chest & Genitals",
    label: "Clit Mods",
    host: /^Main Body$/,
    cyb: false,
    req: "pussy",
    mods: [
      [
        "Mini Barrier",
        {},
        1,
        "Prevent actions that use a Lewd Roll against their Clit with Chastity Barrier. Requires Chastity Barrier.",
        "Chastity Barrier"
      ],
      [
        "Magic Button",
        {},
        1,
        "+1 AP for Spells while the Clit is erect and exposed. The extra AP must be performed with the Clit."
      ],
      ["Auto-Stimulate", {}, 1, "Clit Sensitivity Roll for 0 AP once per turn."]
    ]
  },
  {
    id: "Womb",
    cat: "Chest & Genitals",
    label: "Womb Mods",
    host: /^Main Body$/,
    cyb: false,
    req: "pussy",
    mods: [
      ["Mana Circuit", {}, 1, "MR penalty from Unfruitful, Nearly Barren or Desert is removed."],
      ["Incubator", {}, 1, "May choose not to give birth during a Short Rest."],
      ["Item Factory", {}, 1, "When giving birth, may instead birth an unmodified Item (not Unique)."]
    ]
  },
  {
    id: "Cock",
    cat: "Chest & Genitals",
    label: "Cock Mods",
    host: /^Main Body$/,
    cyb: false,
    req: "cock",
    mods: [
      ["Control", {}, 5, "+1 Ejaculation Delay."],
      ["Solid", { "VIO@CK": 4 }, 5, "+4 Cock Violate."],
      ["Width", { "STR@CK": 4 }, 5, "+4 Cock Struggle."]
    ]
  },
  {
    id: "Balls",
    cat: "Chest & Genitals",
    label: "Balls Mods",
    host: /^Main Body$/,
    cyb: false,
    req: "cock",
    mods: [
      [
        "Cannon Blast",
        {},
        1,
        "White Projectile can inflict Extra Physical Damage equal to half (rounded down) its CD damage. Requires White Projectile.",
        "White Projectile"
      ],
      ["Semen Tank", { MM: 200 }, 10, "+200 MM."],
      ["Energized", { IMPR: 4 }, 5, "+4 Impregnation."]
    ]
  },
  {
    id: "Wings",
    cat: "Non-Human",
    label: "Wondrous Wings",
    host: /^Wings/,
    req: "Wondrous Wings",
    mods: [
      ["Steel Flight", {}, 5, "Can withstand additional Extra Hits equal to the number of Wing Mods taken, per Battle."]
    ]
  },
  {
    id: "Ears",
    cat: "Non-Human",
    label: "Animal Ears",
    host: /^Head$/,
    cyb: false,
    req: "Animal Ears",
    mods: [["Sound Damper", {}, 1, "Penalty against loud sounds is halved."]]
  },
  {
    id: "Horns",
    cat: "Non-Human",
    label: "Horny",
    host: /^Horns/,
    req: "Horny",
    mods: [
      [
        "Devil Horns",
        {},
        2,
        "All non-Spell voice- or sound-based Characteristics and Traits can be performed with their Horns. Limit 1 per horn."
      ]
    ]
  },
  {
    id: "Antennae",
    cat: "Non-Human",
    label: "Twitchy Antennae",
    host: /^Head$/,
    cyb: false,
    req: "Twitchy Antennae",
    mods: [["Frequency Dial", {}, 1, "Antennae can be activated and deactivated for 1 AP."]]
  },
  {
    id: "Tail",
    cat: "Non-Human",
    label: "Prehensile Tail",
    host: /^Tail/,
    per: true,
    req: "Prehensile Tail",
    mods: [
      [
        "Metal Aliment",
        {},
        1,
        "Physical: can inflict Severed. Spell: +20% chance for Elemental Status Effects. Limit 1 per tail."
      ]
    ]
  },
  {
    id: "MTail",
    cat: "Multi",
    label: "Multi-Tailed",
    host: /^Tail/,
    multi: true,
    req: "Multi-Tailed",
    mods: [["Hydra", {}, 1, "Binding a cybernetic tail only disables that specific tail."]]
  },
  {
    id: "Snout",
    cat: "Non-Human",
    label: "Nosey Snout",
    host: /^Head$/,
    cyb: false,
    req: "Nosey Snout",
    mods: [["Scent Dial", {}, 1, "Snout can be activated and deactivated for 1 AP."]]
  },
  {
    id: "Tongue",
    cat: "Non-Human",
    label: "Beast Tongue",
    host: /^Tongue|^Head$/,
    req: "Beast Tongue",
    mods: [["Metal Twister", { "OFF@TONGUE": 1 }, 5, "+1 Offensive Rolls with the tongue. Limit 5 per tongue."]]
  },
  {
    id: "Fangs",
    cat: "Non-Human",
    label: "Sharp Fangs",
    host: /^Head$/,
    cyb: false,
    req: "Sharp Fangs",
    mods: [["Razor Edge", {}, 1, "Can inflict Severed."]]
  },
  {
    id: "Claws",
    cat: "Non-Human",
    label: "Dangerous Claws",
    host: /^Main Body$/,
    cyb: false,
    req: "Dangerous Claws",
    mods: [["Sharpen", { EPD: 2 }, 30, "+2 Extra Physical Damage."]]
  },
  {
    id: "Paws",
    cat: "Non-Human",
    label: "Padded Paws",
    host: /^Main Body$/,
    cyb: false,
    req: "Padded Paws",
    mods: [
      [
        "Synthetic Step",
        {},
        1,
        "Opponents with Blind Savant or Animal Ears can't target them with Offensive Rolls or dodge with Evasion while they use Shinobi No Jutsu: Smoke Bomb, Stealth, Bael: True Invisibility or Invisibility."
      ]
    ]
  },
  {
    id: "Snake",
    cat: "Non-Human",
    label: "Serpentine Creature",
    host: /^Snake Body/,
    req: "Serpentine Creature",
    mods: [["Living Chain", {}, 1, "Can Bind all limbs within 1 Turn."]]
  },
  {
    id: "Meat",
    cat: "Non-Human",
    label: "Exotic Meat",
    host: /^Main Body$/,
    cyb: false,
    req: "Exotic Meat",
    mods: [["Double Pounder", {}, 1, "Can choose a second Exotic Meat effect."]]
  },
  {
    id: "Tentacle",
    cat: "Non-Human",
    label: "Tentacle",
    host: /^Tentacle/,
    per: true,
    mods: [
      [
        "Malleable",
        { "GRA@TENT": 1, "LEW@TENT": 1, "VIO@TENT": 1 },
        10,
        "+1 Grapple / Lewd / Violate with Tentacle. Limit 10 per tentacle."
      ]
    ]
  },
  {
    id: "MArm",
    cat: "Multi",
    label: "Multi-Armed",
    host: /Arm/,
    multi: true,
    req: "Multi-Armed",
    mods: [
      [
        "Coordination",
        {},
        1,
        "Offensive Roll penalty reduced to −2 for each cybernetic arm (applied automatically for cybernetic extra arms)."
      ]
    ]
  },
  {
    id: "MLeg",
    cat: "Multi",
    label: "Multi-Legged",
    host: /Leg/,
    multi: true,
    req: "Multi-Legged",
    mods: [
      [
        "Stabilizer",
        {},
        1,
        "Zero HP penalty reduced to −5 instead of −10 for each cybernetic leg at 0 HP (applied automatically)."
      ]
    ]
  },
  {
    id: "MHead",
    cat: "Multi",
    label: "Multi-Headed",
    host: /Head/,
    multi: true,
    req: "Multi-Headed",
    mods: [
      [
        "Hard Headed",
        {},
        1,
        "Zero HP penalty reduced to −5 instead of −10 for each cybernetic head at 0 HP (applied automatically)."
      ]
    ]
  },
  {
    id: "MBreast",
    cat: "Multi",
    label: "Multi-Breasted",
    host: /^Main Body$/,
    cyb: false,
    req: "Multi-Breasted",
    mods: [["Back Support", {}, 1, "Multi-Breasted Evasion penalty is halved."]]
  },
  {
    id: "MTent",
    cat: "Multi",
    label: "Multi-Tentacled",
    host: /^Tentacle/,
    multi: true,
    req: "Multi-Tentacled",
    mods: [["Unnerved", {}, 1, "Damage inflicted on their Tentacles will not damage the Main Body."]]
  }
];
const CY_BY = {};
CY_GROUPS.forEach(g => (CY_BY[g.id] = g));
const CY_CATS = ["Head", "Arms & Legs", "Main Body", "Chest & Genitals", "Non-Human", "Multi"];
// the Elemental Status Effects a Cybernetic body part is Immune to (besides every Physical one)
const CY_ELEM_IMM = ["Mana Burn", "Flushed", "Brittle", "Frigid", "Chilled", "Petrified"];
const CY_HALVE =
  /^(Head|Extra Head|Main Body|Left Arm|Right Arm|Extra Arm|Left Leg|Right Leg|Extra Leg|Tail|Tongue|Snake Body|Tentacle)/;
// legacy flat counter names → [group, mod]
const CY_LEGACY = {
  "Head": "Mind",
  "Eye": "Eye",
  "Lip": "Lip",
  "Arm": "Arm",
  "Leg": "Leg",
  "Main Body": null,
  "Magicktech": "Magicktech",
  "Ass": "Ass",
  "Breast": "Breast",
  "Nipple": "Nipple",
  "Pussy": "Pussy",
  "Clit": "Clit",
  "Womb": "Womb",
  "Cock": "Cock",
  "Balls": "Balls",
  "Wings": "Wings",
  "Ears": "Ears",
  "Horns": "Horns",
  "Antennae": "Antennae",
  "Tail": "Tail",
  "Multi-Tailed": "MTail",
  "Snout": "Snout",
  "Tongue": "Tongue",
  "Fangs": "Fangs",
  "Claws": "Claws",
  "Paws": "Paws",
  "Serpentine": "Snake",
  "Exotic Meat": "Meat",
  "Multi-Armed": "MArm",
  "Multi-Legged": "MLeg",
  "Multi-Headed": "MHead",
  "Multi-Breasted": "MBreast",
  "Tentacle": "Tentacle",
  "Multi-Tentacled": "MTent"
};
function cyReqOK(st, g) {
  if (!g.req) return true;
  const gen = st.id.genitals;
  if (g.req === "pussy") return gen === "Pussy" || gen === "Both";
  if (g.req === "cock") return gen === "Cock" || gen === "Both";
  // Disabled Breast picks don't meet a Breast requirement. GK
  if (g.req === "breast")
    return !st.id.noBreasts && st.chars.some(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].g === "Breast");
  return hasName(st, g.req);
}
function cyHosts(g, parts) {
  const m = parts.filter(p => g.host.test(p.n));
  if (g.multi) return m.length ? ["*"] : [];
  if (g.per) return m.map(p => p.n);
  return m.length ? [m[0].n] : [];
}
function cyBreastPairs(st) {
  const mb = advChar(st, "Multi-Breasted");
  return 1 + (mb ? mb.v | 0 : 0);
}
function cyLimit(st, g, m) {
  return m[2] * (g.pairs && /per pair/i.test(m[3]) ? cyBreastPairs(st) : 1);
}
// whether a Mod's Body Part is there: its own part, or (a Multi Mod) any of its parts. One Removed (True / False Shapeshifter, Baleful
// Transformation) takes its Mods with it until it is back
function cyThere(key, parts) {
  const [part, gid] = key.split("|"),
    g = CY_BY[gid];
  return !g || (part === "*" ? parts.some(p => g.host.test(p.n)) : parts.some(p => p.n === part));
}
// which body parts count as cybernetic, given the current mod table
function cyParts(cy, parts) {
  const out = new Set();
  for (const key in cy) {
    if (!(cy[key] | 0)) continue;
    const [part, gid] = key.split("|");
    const g = CY_BY[gid];
    if (!g || g.cyb === false) continue;
    if (part === "*") parts.filter(p => g.host.test(p.n)).forEach(p => out.add(p.n));
    else if (cyThere(key, parts)) out.add(part);
  }
  return out;
}

// ---------------------------------------------------------------- POLEMOKINESIS
const PK_TIERS = [
  ["Minor", 4, 2, 10, 1, 50, 40],
  ["Moderate", 8, 4, 20, 2, 100, 80],
  ["Major", 16, 6, 30, 3, 150, 120],
  ["Monumental", 32, 8, 40, 4, 200, 160],
  ["Magnificent", 64, 10, 50, 5, 250, 200]
]; // name, dmg, roll, hp, sen, MM, single cost
const PK_TYPES = {
  Single: [1, "Single-Target: one body part or item"],
  AOE: [3, "Area-of-Effect: Main Body of every character (or Main Body items) in a group; allies included"],
  Omni: [5, "Omni: every character and item regardless of position, except the caster; Main Body only"]
};
const PK_MODES = {
  Normal: ["No change", "No change"],
  Charge: [
    "Cost ÷4",
    "Spend 1 AP to add this tier's Spell Damage to the next Attack you or an ally make (max 3 charges; lost if you're hit or the roll fails)"
  ],
  Rapid: ["Cost ÷2", "Roll ×2, damage ÷4"],
  Power: ["Cost ×2", "Damage ×3, roll ÷2"],
  Dense: ["Cost ×3", "Targets every body part and equipped item with one roll against the Main Body"],
  "Rapid+Dense": ["Cost ×1.5", "Dense Mix: Rapid and Dense together"],
  "Power+Dense": ["Cost ×6", "Dense Mix: Power and Dense together"],
  "Rapid+Power+Dense": ["Cost ×9", "Dense Mix (Prodigious Spellslinger): roll ×2, damage ×3, every body part"]
};
function pkPens(A, t) {
  const x = (A.t || {})[t] || {};
  return (x.roll ? 1 : 0) + (x.hp ? 1 : 0) + (x.sen ? 1 : 0);
}
function pkCost(tier, type, mode, pens) {
  const T = PK_TIERS.find(x => x[0] === tier);
  let c = T[6] * (PK_TYPES[type] || PK_TYPES.Single)[0];
  if (pens >= 3) c = fl(c / 2);
  if (mode === "Charge") c = fl(c / 4);
  if (mode === "Rapid") c = fl(c / 2);
  if (mode === "Power") c *= 2;
  if (mode === "Dense") c *= 3;
  if (mode === "Rapid+Dense") c = fl(c * 1.5);
  if (mode === "Power+Dense") c *= 6;
  if (mode === "Rapid+Power+Dense") c *= 9;
  if (/Power/.test(mode) && expOn()) c = fl(c * 1.5); // Explosive Power: Triple instead of Double
  return c;
}

// ---------------------------------------------------------------- DEDICATED WARRIOR
const DW_BUY = [
  ["TPP", "Physical Trait", 500, 20, 20],
  ["BPD", "BPD", 125, 5, 100],
  ["SP", "SP", 50, 2, 100],
  ["HP", "HP", 25, 1, 200]
]; // key, label, MM cost, MR cost, limit
const DW_ROLL = [250, 10];

// ---------------------------------------------------------------- INKED
const INK_LOCS = [
  "Head",
  "Shoulders",
  "Upper Arm",
  "Lower Arm",
  "Chest",
  "Breast",
  "Stomach",
  "Pussy",
  "Cock",
  "Balls",
  "Ass",
  "Hips",
  "Upper Leg",
  "Lower Leg"
];

// ---------------------------------------------------------------- FUNDAMENTAL FORCE IMBALANCE
const FFI = {
  PR: ["Physical", "Resilience", { PDN: 1 }, "+1 Physical Damage Negation", { HP: -2 }, "−2 Max Total HP (min 1)"],
  MR: ["Magic", "Resilience", { SDN: 1 }, "+1 Spell Damage Negation", { MM: -10 }, "−10 Max Total MM (min 0)"],
  VR: ["Vehement", "Resilience", { "RES@CUR": 1 }, "+1 Resistance vs Curse", { CORR: 1 }, "+1 Corruption (max 200)"],
  PV: ["Physical", "Vulnerability", { BPD: 1 }, "+1 BPD", { PDR: 1 }, "+1 to all Physical Damage received"],
  MV: ["Magic", "Vulnerability", { SD: 1 }, "+1 SD", { SDR: 1 }, "+1 to all Spell Damage received"],
  VV: [
    "Vehement",
    "Vulnerability",
    { CORR: -1 },
    "−1 Corruption (min −200)",
    { "RES@CUR": -1 },
    "−1 Resistance vs Curse"
  ]
};
const ffiName = k => FFI[k][0] + " " + FFI[k][1];
function ffiCheck(st, rows) {
  const force = {},
    kinds = {};
  let tot = 0;
  const w = [];
  rows.forEach(r => {
    const n = Math.max(0, r.n | 0);
    tot += n;
    const fs = new Set([FFI[r.b][0], FFI[r.p][0]]);
    fs.forEach(f => (force[f] = (force[f] || 0) + n));
    [r.b, r.p].forEach(k => {
      (kinds[FFI[k][0]] = kinds[FFI[k][0]] || new Set()).add(FFI[k][1]);
    });
  });
  if (tot > 200) w.push(tot + " points spent; the maximum is 200");
  for (const f in force) if (force[f] > 100) w.push(f + " has " + force[f] + " points; each force is capped at 100");
  for (const f in kinds) if (kinds[f].size > 1) w.push(f + ": Resilience and Vulnerability can't both be chosen");
  if (regRule(st, "magicNull") && kinds.Magic) w.push("Magic can't be chosen with Magic Null");
  return { tot, force, w };
}

// ---------------------------------------------------------------- ITEM PROFICIENCY
// the Item rows (Weapon User, Shield Bearer, …) are added in front from the Item records' proficiency slot (reg/views.js)
const IP_CATS = {
  "Clothing": [
    "All damage to their equipped Clothes is halved (applied by the Hit widgets).",
    "All damage to their equipped Clothes is doubled (applied by the Hit widgets)."
  ],
  "Accessory": [
    "Max SP +2 per Accessory worn (applied automatically).",
    "Max SP −2 per Accessory worn (applied automatically)."
  ],
  "Ordinary": [
    "+2 SP with every successful use of an Ordinary Item.",
    "Roll a d2 when using an Ordinary Item: a 2 reduces its ID to 0."
  ],
  "Supernatural": [
    "MR ×2 while holding a Supernatural Item; stacks per item (applied for equipped Supernatural Items).",
    "MR halved while holding a Supernatural Item; stacks per item (applied for equipped Supernatural Items)."
  ],
  "High Tech": [
    "Opponents can't interfere with their Tech Items (or cybernetic parts, Metallic Frame, R.A.P.E, Mech Suit…) using Tech Savvy Traits.",
    "Can't reverse Tech Savvy effects or repair Tech Items."
  ],
  "Pacification Equipment": [
    "Spend double AP for a roll at max strength for their dice size with Pacification Equipment.",
    "AP cost of using Pacification Equipment is doubled."
  ],
  "Something": [
    "All actions with a Something Item can be performed again for 0 AP.",
    "All actions with a Something Item cost double AP."
  ],
  "Unique": [
    "Opponents aiming at their equipped Unique Item (one given by a Characteristic or Trait, the Gemstone) take −½ their Max SP.",
    "Opponents aiming at their equipped Unique Item get +½ the opponent's Max SP."
  ]
};
// it: the Item in question (an Endowed Item Proficiency only helps the Item it inhabits: mods-koinos.js ipEndow)
function ipState(st, it) {
  const o = advChar(st, "Item Proficiency");
  const r = { pro: new Set(), bad: new Set() };
  if (!o) {
    const L = ipEndow(st),
      c = it ? ipCatOf(it) : "";
    if (L.length && it) {
      if (L.includes(it)) r.pro.add(c);
      else if (c && L.some(x => ipCatOf(x) === c)) r.bad.add(c);
    } else if (L.some(x => ipCatOf(x) === "High Tech")) r.pro.add("High Tech"); // asked about the Character: Tech Savvy Traits
    return r;
  }
  const mast = masteryOn(st, "Item Proficiency"); // Mastery: no Skill Issue penalties
  (advOf(o, BYKEY[o.key]).pairs || []).forEach(p => {
    if (p.pro) r.pro.add(p.pro);
    if (p.bad && !mast) r.bad.add(p.bad);
  });
  return r;
}

// ---------------------------------------------------------------- MANA BARRIER
const MB_SPECS = {
  "Shatter Resistant": "A failed Barrier Roll still protects the character. Once per turn.",
  "Elemental Absorption":
    "Imbue the Barrier with an Elemental they have: blocks any attack or roll using it regardless of the Barrier Roll, and gains Mana equal to the absorbed Spell's cost.",
  "Counter Barrier":
    "A successful Barrier Roll lets them retaliate with a Mana Blast at a chosen body part; Spell Damage = the Barrier Roll. Avoidable with a Reactionary Roll against it.",
  "Energy Efficient Barrier":
    "May roll d50 instead of d100 for Barrier Rolls, and the Mana needed to start one drops from 100 to 50 (applied to the Barrier dice).",
  "Barrier Refund":
    "After a failed Barrier Roll, roll again; equal or higher avoids wasting the Mana, failing doubles the cost.",
  "Bounce":
    "A successful Barrier Roll reflects Combat Spells back; non-damaging Spells reflect on any Barrier Roll of 50+.",
  "Barrier Guardian": "Can make a Barrier Roll to protect an ally.",
  "Heart Protection":
    "Can make a Barrier Roll after a failed Resistance Roll against intangible influence. Not against Impregnation.",
  "Barrier Burst":
    "Blast off everything Binding or Penetrating them, even when unable to cast. Cost = (Bound Roll Strength per bound part + Equipment Roll Strength) + (Body Parts Violated × 5)."
};

// ---------------------------------------------------------------- SECTION
const ADV_ORDER = [
  "Cybernetics",
  "Polemokinesis",
  "Dedicated Warrior",
  "Inked",
  "Fundamental Force Imbalance",
  "Item Proficiency",
  "Mana Barrier"
];
// ---------------------------------------------------------------- TENTACLES
// one row per Tentacle: the Main Tentacle's Main and Non-Unique Secondaries are ordinary Characteristics (edited here, added
// or removed in the Characteristics list); Tentacle 2, 3 … (Multi-Tentacled) each pick a Main and one Secondary
const TENT_MAINS = () => E.filter(e => e.b === "Body" && e.g === "Tentacle" && e.s === "Main");
const TENT_SECS = () =>
  E.filter(e => e.b === "Body" && e.g === "Tentacle" && e.s !== "Main" && !TENT_UNIQUE.includes(e.n));
function tentAdvHTML() {
  const slots = tentSlots(ST);
  if (!C.parts.some(p => /^Tentacle/.test(p.n)) && !ST.chars.some(o => tentE(o))) return "";
  const io = ST.chars.some(
    o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === "Tentacle Abomination" && (o.tier | 0) === 2
  );
  const opt = (L, v, t, f) =>
    sel(
      "",
      [["", "—"]].concat(L.map(e => [e.key, e.n])),
      v || "",
      `data-a="tentSet" data-ev="change" data-t="${t}" data-f="${f}" style="width:auto"`
    );
  const rows = slots.map((s, t) => {
    const n = t === 0 ? Math.max(2, s.secs.length) : 1;
    const secs = [];
    for (let j = 0; j < n; j++) secs.push(opt(TENT_SECS(), s.secs[j], t, "sec" + j));
    const name =
      t === 0 ? (io ? "All Tentacles (Internal Organ Type)" : slots.length > 1 ? "Main Tentacle" : "Tentacle") : s.part;
    return `<tr><td><b>${esc(name)}</b><div class="tiny muted">${esc(tentLabel(ST, s.part))}</div></td><td>${opt(TENT_MAINS(), s.main, t, "main")}</td><td><div class="flex" style="gap:4px">${secs.join("")}</div></td></tr>`;
  });
  return `<div class="card adv" style="margin-top:12px" id="adv-tent"><h4>Tentacles <span class="r small muted">${slots.length > 1 ? slots.length + " Tentacles · the Main Tentacle up to two Secondaries, the others one" : "one Main, up to two Secondaries"}</span></h4>
   <div class="small muted">Each Tentacle's modifiers and Secondary effects apply to rolls made with it, or aimed at it. The Main Tentacle's picks are its Characteristics; Unique Secondaries (Multi-Tentacled, Tentacle Polymorphism, Tentacle Abomination) don't take a slot.</div>
   <div class="tw"><table><tr><th>Tentacle</th><th>Main</th><th>Secondary</th></tr>${rows.join("")}</table></div></div>`;
}
const TENT_ACT = {
  tentSet(el) {
    const t = +el.dataset.t,
      f = el.dataset.f,
      k = el.value;
    if (t === 0) {
      const ch = ST.chars.filter(o => tentE(o));
      const cur =
        f === "main"
          ? ch.find(o => BYKEY[o.key].s === "Main")
          : ch.filter(o => BYKEY[o.key].s !== "Main" && !TENT_UNIQUE.includes(BYKEY[o.key].n))[+f.slice(3)];
      if (cur && k) cur.key = k;
      else if (cur) ST.chars = ST.chars.filter(o => o !== cur);
      else if (k) ST.chars.push({ id: uid(), key: k, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
    } else {
      const m = tentMulti(ST);
      if (!m) return;
      m.adv = m.adv || {};
      const T = (m.adv.tents = m.adv.tents || []);
      T[t - 1] = Object.assign(T[t - 1] || {}, { [f === "main" ? "main" : "sec"]: k });
    }
    log("Tentacle " + (t ? t + 1 : "(Main)") + " set", tentLabel(ST, t ? "Tentacle " + (t + 1) : "Tentacle"));
    commit();
  }
};
function renderS5a() {
  const own = ST.chars.map((o, i) => [o, i, BYKEY[o.key]]).filter(([o, i, e]) => e && ADV[e.n]);
  const missing = ADV_ORDER.filter(n => !own.some(([o, i, e]) => e.n === n));
  let h = `<div class="small muted">Detailed editors for characteristics with many interacting options. Their modifiers apply automatically. ${missing.length ? "Add one:" : ""} ${missing.map(n => `<button class="sm" data-a="addAdv" data-n="${esc(n)}">+ ${esc(n)}</button>`).join(" ")}</div>`;
  const tent = tentAdvHTML();
  h += tent;
  if (!own.length && !tent)
    h += `<div class="muted small" style="margin-top:8px">None of this character's Characteristics need an advanced editor yet.</div>`;
  own.forEach(([o, i, e]) => {
    const w = reqCheck(e);
    h += `<div class="card adv" style="margin-top:12px" id="adv-${i}"><h4>${esc(e.n)} <span class="r small">${ADV[e.n].chips(o, e)}${o.on === false ? ' <span class="chip neg">turned off</span>' : ""}</span></h4>${w.map(x => `<div class="warnline tiny">⚠ ${esc(x)}</div>`).join("")}${ADV[e.n].ui(o, i, e)}
     <details class="more" style="margin-top:8px"><summary>Rule text ▾</summary><div class="entry-text">${esc(((e.d ? e.d + "\n\n" : "") + (e.x || "")).trim())}</div></details></div>`;
  });
  return sec(
    "s5a",
    "7 · Characteristics - Advanced",
    own.length || tent
      ? (tent ? ["Tentacles"] : []).concat(own.map(([o, i, e]) => e.n)).join(", ")
      : "Cybernetics, Polemokinesis & other complex characteristics",
    h
  );
}
