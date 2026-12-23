// ======================= REGISTRY: TABLE VIEWS (registry plan, phase 2) =======================
// The rest of the code still reads the per-entry tables (ABIL, SR, SPELL_FX, FX_DEFS, RX, CURSE, BC_MANUAL, AP_ONLY, ADV,
// BOOST_TIER, IMBUE, and TRAIT_BOOSTS by source).
// They are filled here from the table slots of the records, and each table is put back in the key order it had before the move (REG_ORDER:
// UI lists such as the reaction buttons follow it), and wrapped values are copied back into the records. Also here:
// the immunity wrappers on every special roll / Spell effect / ability, the records' onSpecial / onSpecialUsed / onSpell /
// onSpellCast hooks, and their prompt handlers, trackers and button actions.
const REG_TABLES = [
  ["ABIL", "ability"],
  ["SR", "special"],
  ["SPELL_FX", "spell"],
  ["FX_DEFS", "spellFx"],
  ["RX", "reaction"],
  ["CURSE", "curse"],
  ["BC_MANUAL", "manual"],
  ["AP_ONLY", "apOnly"],
  ["ADV", "advanced"],
  ["BOOST_TIER", "boostTier"],
  ["IMBUE", "imbue"]
];
const REG_TABLE_OBJ = { ABIL, SR, SPELL_FX, FX_DEFS, RX, CURSE, BC_MANUAL, AP_ONLY, ADV, BOOST_TIER, IMBUE };
const REG_ORDER = {
  "IMBUE": [
    "Incendium: Pure",
    "Fulgur: Pure",
    "Glacialis: Pure",
    "Terra: Pure",
    "Ventus: Pure",
    "Nympha: Pure",
    "Incendium: Corrupted",
    "Fulgur: Corrupted",
    "Glacialis: Corrupted",
    "Terra: Corrupted",
    "Ventus: Corrupted",
    "Nympha: Corrupted",
    "Sacratus",
    "Malignus"
  ],
  "BOOST_TIER": ["Anti-Magic", "Incorporeal", "Purify", "Stillness", "Exonerate", "Heart Knight"],
  "ABIL": [
    "Slow Breathing",
    "Work Up",
    "Striking Pose",
    "Sick Maneuvering",
    "Relaxing Massage",
    "Sharing Is Caring",
    "Mana Aura",
    "Focused Release",
    "Body Sacrifice",
    "Audacious",
    "Disposable Weapon",
    "Motionless Casting",
    "Incantation",
    "Cock Metamorphose",
    "Overflow",
    "Ambush",
    "Emergency Fix",
    "Soul Searching",
    "Shove!",
    "Jump!",
    "Alt-Ego",
    "Repair",
    "Blacksmith",
    "Handyman",
    "Tinker",
    "Stealth",
    "Pin Down",
    "Takedown Flip",
    "Vacuum Jump!",
    "Hypnagogic Tone",
    "Afterimage",
    "Adoptive Muscle Memory",
    "Copycat",
    "Devious Trap",
    "Sticky Goop",
    "White Armoury",
    "Brown Bagger",
    "Explosive Cook",
    "Prepared Aid",
    "Ammo Run",
    "Come Get Some",
    "Charm",
    "Attack Order",
    "Lust Aura",
    "Heartthrob",
    "Pestilence",
    "Spank Material",
    "Clench",
    "Glutton",
    "Blue Balled",
    "Full Nelson / Mating Press",
    "Ventriloquist",
    "Comakinetic Generation",
    "Spiral Pupils",
    "Vacuum Sealed",
    "Reverse Pickpocketing",
    "Lift",
    "Spaghettification",
    "Final Rites",
    "Meditation",
    "Nurse",
    "Pasteurization",
    "Mother of Learning",
    "Autosuggestion",
    "Compensation",
    "Curse Sight",
    "Delayed Disaster",
    "Flasher",
    "Pitiable",
    "Milk Drink",
    "Blaze of Glory",
    "Sacred Ground",
    "Yoni Worship",
    "Empyreal Plane",
    "Handholding",
    "Life Advice",
    "Mating Bond",
    "Mana Cocoon",
    "Wall",
    "Stop",
    "Shift Phase",
    "Hostage",
    "Follow!",
    "Carry!",
    "Border Crossing",
    "Schrödinger",
    "Polarity Scatter",
    "Environment Charge",
    "Magic Mimicry",
    "Anima",
    "Code Swap",
    "Dressed For The Occasion",
    "Hidden Compartment",
    "Scavenger",
    "Combo Craft",
    "Item Charge",
    "Gemstone Encrustment",
    "Miraculous Gift",
    "Malicious Gift",
    "Sanctified Article",
    "Profane Article",
    "Gremlin",
    "Virtual Illness",
    "Nitro Charge",
    "Energy Conserver",
    "True Shapeshifter",
    "False Shapeshifter",
    "Tentacle Polymorphism",
    "Grower, Not A Shower",
    "Divide & Conquer",
    "Minion Recruitment",
    "Astral Projection",
    "Meld",
    "Reverse Shadow Puppetry",
    "Detachable",
    "Breathless Succession",
    "Lesser Key",
    "Virgin Hope",
    "Refined Gold",
    "Apothecary",
    "Event Horizon",
    "Singularity",
    "Advanced Puppetry",
    "Twilight",
    "Adrenaline Rush",
    "Impeccable Timing",
    "Preserved Form",
    "Glitter Glue",
    "Spindly Tentacle",
    "Slutty Upgrade",
    "Squeeze",
    "Natural Lube",
    "Femininity Symbol",
    "Masculinity Symbol",
    "Disarming Smile",
    "Perverse Sacrifice",
    "Through The Veil",
    "Stance Change",
    "One Spell Pony",
    "Elemental Imbalance",
    "Style Is Substance",
    "Otherworldly Entity",
    "Sin Embodiment",
    "Virtue Embodiment"
  ],
  "SR": [
    "Sticks & Stones",
    "High-Pitched Shriek",
    "Frizzled",
    "Beaming Gaze",
    "Lip Lock",
    "Kiss Addiction",
    "Sneak Peek Distraction",
    "Sweet Suffocation",
    "Modification Tentacle",
    "Stalker Tentacle",
    "Toss!",
    "Slam!",
    "Sticky Fingers",
    "How Dare You",
    "Waist Grab",
    "Slap",
    "Breath Play",
    "Think Fast",
    "Combat Pragmatist",
    "Chi Block",
    "Hypnotic Suggestion",
    "Honeyed Words",
    "Help Me",
    "Heroine Fallen",
    "Heroic Brainwashing",
    "Unseen Hand",
    "Sonic Boom",
    "Love Bomb",
    "Lacerate",
    "Harm",
    "Orgasmic Gasp",
    "Soul Rend",
    "Lipstick Marking",
    "Aphrodisiac Breath",
    "Rune Trap",
    "Quick Strike",
    "Space Lock",
    "Fabricated Threat",
    "Phantom Pain",
    "Creampuff",
    "Aphrodisiac Fluid",
    "Time Shift",
    "Baleful Transformation",
    "Possession",
    "Unbirth Reincarnation",
    "Vore-ior",
    "Weapon Of Ass Destruction",
    "White Projectile"
  ],
  "SPELL_FX": [
    "Purge",
    "Cleanse",
    "Purify",
    "Detox",
    "Innocence",
    "Revive",
    "Polarity Charge",
    "Armory Creation",
    "Phantom Armor",
    "True Doll",
    "Shadow Puppetry",
    "False Doll",
    "Suckle",
    "Inter-Dimensional Storage",
    "Earthquake",
    "Leave Luck To The Heavens",
    "Exonerate",
    "Gravity Shift",
    "Shadowless",
    "Fetish Fuel",
    "Ideal Self",
    "Embiggen",
    "Miniaturize",
    "Push & Pull",
    "Fling",
    "Teleportation",
    "Exchange",
    "Darkness Dive",
    "Intertwined Stars",
    "Item Flux",
    "Material Alteration",
    "Perfect Fit",
    "Weapon Alteration",
    "Item Shift",
    "Replicate",
    "Enhancement",
    "Disenchant",
    "Fashionista",
    "Living Item",
    "Forge",
    "False Shapeshifter",
    "Necromancy",
    "Animate Object",
    "Ego Swap",
    "Rewind"
  ],
  "FX_DEFS": [
    "Anti-Magic",
    "Incorporeal",
    "Jinx",
    "Lucky",
    "Beyond The Impossible",
    "Rigged",
    "Fixed",
    "Hope",
    "Despair",
    "Fate Defiance",
    "Reversed Fortune",
    "Accelerate",
    "Haste",
    "Decelerate",
    "Overwhelming Force",
    "Weightless",
    "Immoveable",
    "Ethereal",
    "Gravity Well",
    "Void",
    "Black Box",
    "Marked",
    "Invisibility",
    "Unseen Danger",
    "Hibernate",
    "Heart Knight",
    "Eyes On Me",
    "Don’t Feel A Thing",
    "Silence",
    "Clot",
    "Chronic Wound",
    "Red Strings",
    "Moovement",
    "Empower",
    "Depower",
    "Auto-Revive",
    "Slow Heal",
    "Soothing Aura",
    "Stillness",
    "Locked Potential",
    "Fertilization Mark",
    "Contraceptive Magic",
    "Dribble",
    "Hold",
    "Heated"
  ],
  "RX": [
    "Bite Down",
    "Kegel Expert",
    "Gut Smasher",
    "Magic Resistant",
    "Premonition Of Perversion",
    "Hold Back The Moan",
    "Faith",
    "Clairvoyance",
    "Indomitable",
    "Brace Yourself",
    "Block",
    "Magic Devour",
    "Wall",
    "Reverse",
    "Portal Creation",
    "Teleportation",
    "Darkness Dive",
    "Second Evasion (Draconic)",
    "Possessive"
  ],
  "CURSE": [
    "Animalistic",
    "Attraction",
    "Breedgasm",
    "Chained",
    "Command",
    "Cumdiction",
    "Deep Focus",
    "Forlorn",
    "Futafication",
    "Gaze",
    "Glow",
    "Inferiority",
    "Lactation",
    "Lesser",
    "Liberated",
    "Libido",
    "Messaging",
    "Mindmelt",
    "Pheromone",
    "Receptacle",
    "Reprogram",
    "Siphoning",
    "Slave",
    "Statistics",
    "Suffer",
    "Sway",
    "Task",
    "Triggered",
    "Vibrancy",
    "Violove",
    "Wombgasm"
  ],
  "BC_MANUAL": [
    "Command",
    "Task",
    "Lesser",
    "Reprogram",
    "Breedgasm",
    "Bountiful",
    "Love",
    "Conduct",
    "Rite",
    "Deep Focus",
    "Liberated",
    "Gaze",
    "Glow",
    "Pheromone",
    "Mindmelt",
    "Inferiority",
    "Chained",
    "Siphoning",
    "Cumdiction",
    "Suffer",
    "Violove",
    "Wombgasm",
    "Attraction",
    "Messaging",
    "Libido",
    "Receptacle",
    "Futafication",
    "Vibrancy",
    "Forlorn"
  ],
  "AP_ONLY": [
    "Battle Dancer",
    "Prehensile Ponytail",
    "Prehensile Twintail",
    "Sharp Fangs",
    "Prehensile Tail",
    "Horny",
    "Beast Tongue",
    "Lean",
    "Loving",
    "Flexible",
    "Aggressive",
    "Barded",
    "Twitchy",
    "Malicious"
  ],
  "ADV": [
    "Cybernetics",
    "Polemokinesis",
    "Dedicated Warrior",
    "Inked",
    "Fundamental Force Imbalance",
    "Item Proficiency",
    "Mana Barrier",
    "Gemstone Host",
    "Refined Automatonic Pacification Equipment (R.A.P.E)"
  ]
};
// Item Proficiency: the Item rows from the records, in their old order, in front of the other categories
(function () {
  const L = Object.entries(IP_CATS);
  for (const k in IP_CATS) delete IP_CATS[k];
  ["Weapon User", "Shield Bearer", "Consumable Connoisseur", "Explosive Crash", "Medical Mending", "Special Ammo"]
    .concat(Object.keys(REGS).filter(n => REGS[n].proficiency))
    .forEach(n => {
      if (REGS[n] && REGS[n].proficiency && !IP_CATS[n]) IP_CATS[n] = REGS[n].proficiency;
    });
  L.forEach(([k, v]) => (IP_CATS[k] = v));
})();
(function regViews() {
  for (const n in REGS) {
    const R = REGS[n];
    for (const [t, slot] of REG_TABLES) if (R[slot] !== undefined) REG_TABLE_OBJ[t][n] = R[slot];
  }
  // Trait boosts by source (a record's boostKey when the source isn't named after it: Singular Type)
  {
    const O = [
      "Prodigious Spellslinger",
      "Holy",
      "Demonic",
      "Silver Heart",
      "Draconic Spirit",
      "Singular Type",
      "Maternal Symbol"
    ];
    const L = Object.values(REGS)
      .filter(R => R.boosts)
      .map(R => [R.boostKey || R.name, R.boosts]);
    L.sort((a, b) => (O.indexOf(a[0]) + 1 || 1e9) - (O.indexOf(b[0]) + 1 || 1e9)).forEach(
      ([k, v]) => (TRAIT_BOOSTS[k] = v)
    );
  }
  // special rolls, Spell effects and abilities aimed at an immune character do nothing
  for (const n in SR) {
    const S = SR[n];
    if (S.land) {
      const l = S.land;
      S.land = function (p) {
        const src = immuneTo(ST, n);
        if (src && !wcHears(src, tabOf(p && p.fromId), ST, n)) return immuneTxt(ST, n, src);
        return src ? wcRun(() => l.apply(this, arguments)) : l.apply(this, arguments);
      };
    }
  }
  for (const n in SPELL_FX) {
    const f = SPELL_FX[n];
    SPELL_FX[n] = function (t) {
      const src = immuneTo(t, n);
      if (src && !wcHears(src, ST, t, n)) return immuneTxt(t, n, src);
      return src ? wcRun(() => f.apply(this, arguments)) : f.apply(this, arguments);
    };
  }
  for (const n in ABIL) {
    const A = ABIL[n];
    if (!A.use) continue;
    const u = A.use;
    A.use = function (i) {
      const t = i && i.t && tabOf(i.t);
      const src = t && t !== ST ? immuneTo(t, n) : "";
      if (src && !wcHears(src, ST, t, n)) {
        note(immuneTxt(t, n, src) + ".");
        return false;
      }
      const dop = t ? dopStop(ST, t) : "";
      if (dop) {
        if (dop.never) {
          note(dop.txt + ".");
          return false;
        }
        return dop.txt; // the d2 lost it: the use is spent
      }
      return src ? wcRun(() => u.apply(this, arguments)) : u.apply(this, arguments);
    };
  }
  // records reacting to another entry's special roll (onSpecial: on the target, onSpecialUsed: on the user) or Spell effect (onSpell: on the target)
  const named = k => [...new Set(Object.values(REGS).flatMap(R => Object.keys(R[k] || {})))];
  new Set(named("onSpecial").concat(named("onSpecialUsed"))).forEach(n => {
    const S = SR[n];
    if (!S || !S.land) return;
    const l = S.land;
    S.land = function (p) {
      let r = l.apply(this, arguments);
      for (const [o, , R] of regOwned(ST))
        if (R.onSpecial && R.onSpecial[n]) r = regSafe(R, "onSpecial", () => R.onSpecial[n].call(R, ST, o, p, r)) ?? r;
      const A = tabOf(p.fromId);
      if (A)
        for (const [o, , R] of regOwned(A))
          if (R.onSpecialUsed && R.onSpecialUsed[n])
            r = regSafe(R, "onSpecialUsed", () => R.onSpecialUsed[n].call(R, A, o, p, r)) ?? r;
      return r;
    };
  });
  // abilities: the user's onAbility hooks, by order (before: runs first and hands its answer to after)
  named("onAbility").forEach(n => {
    const A = ABIL[n];
    if (!A || !A.use) return;
    const u = A.use;
    A.use = function (i) {
      const L = regOwned(ST)
        .filter(([, , R]) => R.onAbility && R.onAbility[n])
        .sort((a, b) => regOrd(a[2], "onAbility") - regOrd(b[2], "onAbility"));
      const pre = L.map(([o, , R]) => {
        const h = R.onAbility[n];
        return h.before ? regSafe(R, "onAbility", () => h.before.call(R, ST, o, i)) : undefined;
      });
      let r = u.apply(this, arguments);
      if (r === false) return r;
      L.forEach(([o, , R], j) => {
        const h = R.onAbility[n],
          f = typeof h === "function" ? h : h.after;
        if (f) r = regSafe(R, "onAbility", () => f.call(R, ST, o, i, r, pre[j])) ?? r;
      });
      return r;
    };
  });
  // Spell effects: the caster's onSpellCast, then the target's onSpell (neither when the target is immune)
  new Set(named("onSpellCast").concat(named("onSpell"))).forEach(n => {
    const f = SPELL_FX[n];
    if (!f) return;
    SPELL_FX[n] = function (t) {
      let r = f.apply(this, arguments);
      if (immuneTo(t, n)) return r;
      for (const [o, , R] of regOwned(ST))
        if (R.onSpellCast && R.onSpellCast[n])
          r = regSafe(R, "onSpellCast", () => R.onSpellCast[n].call(R, ST, o, t, r)) ?? r;
      for (const [o, , R] of regOwned(t))
        if (R.onSpell && R.onSpell[n]) r = regSafe(R, "onSpell", () => R.onSpell[n].call(R, t, o, ST, r)) ?? r;
      return r;
    };
  });
  for (const R of Object.values(REGS)) {
    if (R.prompts) Object.assign(EXTRA_PROMPT, R.prompts);
    if (R.trackers) TRK_DEF.push(...R.trackers);
    if (R.actions) Object.assign(BC_ACT, R.actions);
  }
  for (const [t, slot] of REG_TABLES) {
    const T = REG_TABLE_OBJ[t],
      O = REG_ORDER[t] || [],
      ix = k => {
        const i = O.indexOf(k);
        return i < 0 ? 1e9 : i;
      };
    const keys = Object.keys(T),
      sorted = keys
        .map((k, i) => [k, i])
        .sort((a, b) => ix(a[0]) - ix(b[0]) || a[1] - b[1])
        .map(x => x[0]);
    const vals = Object.fromEntries(keys.map(k => [k, T[k]]));
    keys.forEach(k => delete T[k]);
    sorted.forEach(k => {
      T[k] = vals[k];
      if (REGS[k] && REGS[k][slot] !== undefined) REGS[k][slot] = vals[k];
    });
  }
})();
