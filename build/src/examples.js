// ======================= EXAMPLE ENCOUNTERS =======================
// Built at runtime from the rulebook data so they always use real entries. Each builder returns new character states.
function exFind(n, books) {
  const e = E.find(x => x.n === n && books.includes(x.b));
  if (!e) throw new Error("Example uses an unknown entry: " + n);
  return e;
}
const exTier = (e, t) => {
  if (t == null) return 0;
  if (typeof t === "number") return t;
  const i = (e.t || []).findIndex(x => x[0].startsWith(t));
  if (i < 0) throw new Error("Unknown option " + t + " for " + e.n);
  return i;
};
function exChar(st, n, o = {}) {
  const e = exFind(n, ["Body", "Soul"]);
  st.chars.push(
    Object.assign(
      {
        id: uid(),
        key: e.key,
        tier: exTier(e, o.tier),
        tier2: 0,
        v: o.v ?? (e.v ? e.v[1] : 0),
        k: {},
        c: {},
        on: true
      },
      o.adv ? { adv: o.adv } : {}
    )
  );
}
function exTrait(st, n) {
  const e = exFind(n, ["Physical", "Magic", "BCTrait"]);
  st.traits.push({ id: uid(), key: e.key, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
}
function exItem(st, n, t, label) {
  const e = exFind(n, ["Item"]);
  st.items.push(
    Object.assign(
      { id: uid(), key: e.key, tier: exTier(e, t), tier2: 0, v: 0, k: {}, c: {}, on: true, eq: true, qty: 1, mods: [] },
      label ? { label } : {}
    )
  );
}
function exCloth(st, n) {
  const c = CLOTHES.find(x => x.n === n);
  if (!c) throw new Error("Unknown clothing " + n);
  const parts = {};
  for (const p in c.parts) parts[p] = { cd: c.parts[p], max: c.parts[p] };
  st.clothes.push({ id: uid(), name: c.n, layer: c.layer, w: WEIGHTS[c.w] || 0, parts, eq: true, desc: c.d, mods: [] });
}
function exEnemy(name, hp, notes) {
  const st = newState();
  st.id.name = name;
  st.id.type = "Enemy";
  st.id.genitals = "Cock";
  st.enemy.cat = "Monstrous";
  st.enemy.hp = hp;
  st.id.notes = notes;
  // split the GM-set total like a Heroine: half on the Main Body, a tenth on the Head and each limb
  st.hpMax = {
    "Main Body": hp / 2,
    "Head": hp / 10,
    "Left Arm": hp / 10,
    "Right Arm": hp / 10,
    "Left Leg": hp / 10,
    "Right Leg": hp / 10
  };
  return st;
}
// fill current Mana / SP / AP from the finished build
function exTopUp(st) {
  const c = computeFor(st);
  st.cur.mm = c.stats.MM;
  st.cur.sp = c.stats.SP;
  st.cur.ap = c.stats.AP;
  return st;
}

const EXAMPLES = {
  "Batgirl vs. Goblins & Orcs": () => {
    // ---- Heroine: an agile, gadget-driven vigilante who wins by evasion, precision and escapes
    const b = newState();
    b.id.name = "Batgirl";
    b.id.player = "Example";
    b.id.genitals = "Pussy";
    b.penMax = 5;
    b.id.kinks = "Limit: no penetration past Stage 5.";
    b.id.notes =
      "Gotham's acrobatic vigilante. Fights with Batarangs (thrown with Sharpshooter), Quick Strikes that can't be dodged, and slips free of grabs with Escape Artist. Audacious lets her gamble on doubling a roll or damage.";
    [
      ["Athletic"],
      ["Standard"],
      ["Studious"],
      ["Modulated"],
      ["Assertive"],
      ["Shoulder Length"],
      ["Green"],
      ["Round"],
      ["Perfect Pear"],
      ["Lovely Teat"],
      ["Simply Tight"],
      ["Cute Button"],
      ["Firm Glutes"],
      ["Fertile"],
      ["Side Step", { tier: "I" }],
      ["Audacious"],
      ["Gritted Defiance"]
    ].forEach(([n, o]) => exChar(b, n, o));
    exChar(b, "Item Proficiency", {
      adv: {
        pairs: [
          { pro: "Weapon User", bad: "Supernatural" },
          { pro: "", bad: "" },
          { pro: "", bad: "" }
        ]
      }
    });
    exChar(b, "Sharpshooter");
    exTrait(b, "Quick Strike");
    exTrait(b, "Escape Artist");
    exItem(b, "Weapon User", "One-Handed · Light", "Batarangs");
    exItem(b, "Explosive Crash", "Light", "Smoke pellets");
    exItem(b, "Zip Tie", null, "Bat-cuffs");
    exItem(b, "Augmented Reality Visor", null, "Cowl HUD");
    exItem(b, "Gloves", "Leather");
    exItem(b, "Cape");
    exItem(b, "Mask");
    exItem(b, "Extra Storage", "Pouch", "Utility belt");
    exItem(b, "Adhesive Bandages");
    ["Sports Bra", "Boyshorts Panties", "Unitard"].forEach(n => exCloth(b, n));

    // ---- Goblin Cutthroat: Attack. Small, quick, stabs first and twice.
    const g1 = exEnemy(
      "Goblin Cutthroat",
      100,
      "ATTACK focus. Darts in low, Feints and Quick Strikes for undodgeable stabs, then Weapon Mastery for a free follow-up. Full Force doubles the damage while it's unbound."
    );
    [
      ["Healthy"],
      ["Shorty"],
      ["Ankle Biter"],
      ["Assertive"],
      ["Red"],
      ["Sharp Fangs"],
      ["Animal Ears"],
      ["Lil’ Guy"],
      ["Peanuts"]
    ].forEach(([n, o]) => exChar(g1, n, o));
    ["Fiery", "Quick Strike", "Feint", "Weapon Mastery", "Full Force", "Armor Piercing Blow"].forEach(n =>
      exTrait(g1, n)
    );
    exItem(g1, "Weapon User", "One-Handed · Light", "Rusty shiv");
    exCloth(g1, "Trunks");

    // ---- Goblin Snatcher: Grapple. Pincer claws, sticky hands, drags prey away.
    const g2 = exEnemy(
      "Goblin Snatcher",
      100,
      "GRAPPLE focus. Pincer claws (+10 Grapple) and Clingy; Waist Grab disables Evasion, Tight Hold forces an extra Escape, Death Grip keeps grabbing at 0 HP and Drag! hauls the victim off. Ties limbs with Zip Ties and Tape."
    );
    [
      ["Healthy"],
      ["Shorty"],
      ["Lost In The Crowd"],
      ["Balanced"],
      ["Blue"],
      ["Dangerous Claws", { tier: "Hands: Pincers" }],
      ["Animal Ears"],
      ["Shy Snake"],
      ["Peanuts"]
    ].forEach(([n, o]) => exChar(g2, n, o));
    ["Clingy", "Waist Grab", "Tight Hold", "Death Grip", "Drag!", "Sticky Fingers"].forEach(n => exTrait(g2, n));
    exItem(g2, "Zip Tie");
    exItem(g2, "Tape");
    exCloth(g2, "Trunks");

    // ---- Orc Bruiser: Attack + Grapple. Huge, hits like a truck, then crushes and lifts.
    const o1 = exEnemy(
      "Orc Bruiser",
      240,
      "ATTACK + GRAPPLE focus. Giant and Swole with a two-handed maul (Professional Warrior + Flex for tripled blows). Squeezing Hug binds all arms or legs at once; Lift and Takedown Flip follow up."
    );
    [
      ["Swole"],
      ["Giant"],
      ["Intimidation"],
      ["Powerhouse"],
      ["Alpha"],
      ["Gruff"],
      ["Red"],
      ["Sharp Fangs"],
      ["Packing Heat"],
      ["Sizeable Package"]
    ].forEach(([n, o]) => exChar(o1, n, o));
    ["Professional Warrior", "Flex", "Squeezing Hug", "Lift", "Takedown Flip", "Clingy"].forEach(n => exTrait(o1, n));
    exItem(o1, "Weapon User", "Two-Handed · Medium", "Orcish maul");
    exCloth(o1, "Leather Pants");

    // ---- Orc Ravager: Violate. Pins prey and breeds them.
    const o2 = exEnemy(
      "Orc Ravager",
      200,
      "VIOLATE focus. Waist Grab to pin, then Full Nelson / Mating Press. Forceful, Mindless Fulfillment: Forceful Entry and Gut Smasher power its Violate Rolls; Beastly Desire chains extra Violates, Fist Deep works both holes. Rough Master lets it use the Ball Gag with Attack."
    );
    [
      ["Athletic"],
      ["Statuesque"],
      ["Long Reach"],
      ["Powerhouse"],
      ["Alpha"],
      ["Rough Master"],
      ["Gruff"],
      ["Black"],
      ["Packing Heat"],
      ["Gut Smasher"],
      ["Mindless Fulfillment: Forceful Entry"],
      ["Stud"],
      ["Massive Gonads"],
      ["Hyperspermia", { tier: "I" }]
    ].forEach(([n, o]) => exChar(o2, n, o));
    [
      "Forceful",
      "Waist Grab",
      "Full Nelson / Mating Press",
      "Beastly Desire",
      "Fist Deep",
      "Up Close & Personal"
    ].forEach(n => exTrait(o2, n));
    exItem(o2, "Ball Gag");
    exCloth(o2, "Leather Pants");

    const L = [b, g1, g2, o1, o2].map(exTopUp);
    L.layout = {
      groups: [
        [0, 1, 2],
        [3, 4]
      ]
    };
    return L;
  }
};
function examplesHTML() {
  return `<div style="margin-top:12px"><b class="small">Example encounters</b><div class="flex" style="margin-top:4px">${Object.keys(
    EXAMPLES
  )
    .map(n => `<button class="sm alt" data-a="loadExample" data-n="${esc(n)}">Open “${esc(n)}”</button>`)
    .join("")}</div><div class="tiny muted">Opens every character of the encounter in new tabs.</div></div>`;
}
const EX_ACT = {
  loadExample(el) {
    let L;
    try {
      L = EXAMPLES[el.dataset.n]();
    } catch (err) {
      note("Couldn't build the example: " + err.message);
      return;
    }
    const first = L[0];
    L.forEach(s => openTab(s, true));
    if (L.layout) {
      encNormalize();
      const ids = L.map(s => s.uid);
      ENC.groups = ENC.groups.filter(g => !g.members.some(m => ids.includes(m)));
      const gs = L.layout.groups.map(ix => ({ id: uid(), members: ix.map(i => ids[i]) }));
      ENC.groups.push(...gs);
      for (let a = 0; a < gs.length; a++)
        for (let c = a + 1; c < gs.length; c++) ENC.rel[relKey(gs[a].id, gs[c].id)] = "Far";
    }
    ST = TABS.find(s => s.uid === first.uid) || ST;
    $("#modal").hidden = true;
    window.scrollTo(0, 0);
    log("Example encounter opened", el.dataset.n);
    commit();
  },
  exportEncounter() {
    download(
      "encounter.json",
      JSON.stringify({ encounter: true, cc: APP.name + " v" + APP.version, tabs: TABS, enc: ENC }, null, 1),
      "application/json"
    );
  }
};
