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
  st.clothes.push({
    id: uid(),
    name: c.n,
    layer: c.layer,
    style: "",
    w: WEIGHTS[c.w] || 0,
    parts,
    eq: true,
    desc: c.d,
    mods: []
  });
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

// a Blessing or Curse placed at a Strength and a body location
function exBC(st, n, str, loc) {
  const e = E.find(x => x.n === n && (x.b === "Blessing" || x.b === "Curse"));
  if (!e) throw new Error("Example uses an unknown Blessing / Curse: " + n);
  st.bc.push({ id: uid(), key: e.key, str, temp: str, loc, tier: 0, c: {}, k: {}, v: e.v ? e.v[1] : 0 });
}
// one Armor Piece on each of these clothing parts (Items: an Armor Piece covers one part; a limb needs Upper and Lower, the Main
// Body Chest and Stomach)
function exArmor(st, w, parts) {
  parts.forEach(p =>
    st.clothes.push({
      id: uid(),
      name: w + " Armor (" + p + ")",
      layer: "Armor",
      style: "",
      w: WEIGHTS[w],
      parts: { [p]: { cd: ARMOR_CD[w], max: ARMOR_CD[w] } },
      eq: true,
      mods: []
    })
  );
}
const EX_ARMS_BODY = ["R Upper Arm", "R Lower Arm", "L Upper Arm", "L Lower Arm", "Chest", "Stomach"];
const exLast = st => st.items[st.items.length - 1];

const EXAMPLES = {
  "Recluse & Aurora Frost vs. the Slaver Crew": () => {
    // ---- Recluse (Heroine): a spy and grappler. Stealth and Ambush, holds, weapons hidden on her, pistols, a voice that unsettles a
    // whole group, an Apparel item with a Trait in it, and a Curse from her training
    const r = newState();
    r.id.name = "Recluse";
    r.id.player = "Example";
    r.id.genitals = "Pussy";
    r.lvl.level = 8;
    r.id.notes =
      "A spy who works alone. Opens from Stealth with an Ambush, takes people down with Takedown Flip, and keeps her stinger gauntlets in a Hidden Stash until Concealed Surprise doubles the roll they come out on. Her Leather Gloves carry Escape Artist (Enhanced Armory). Seductive Whisper makes everyone in the target's group roll Sensitivity when she taunts.\nCurse: Command, a mark of the conditioning she escaped.";
    [
      ["Athletic"],
      ["Professional Wrestler"],
      ["Standard"],
      ["Studious"],
      ["Emotional Intelligence"],
      ["Honeyed"],
      ["Seductive Whisper"],
      ["Assertive"],
      ["Audacious"],
      ["Shoulder Length"],
      ["Green"],
      ["Full"],
      ["Perfect Pear"],
      ["Lovely Teat"],
      ["Simply Tight"],
      ["Cute Button"],
      ["Firm Glutes"],
      ["Fertile"],
      ["Shinobi No Jutsu"],
      ["Sharpshooter"]
    ].forEach(([n, o]) => exChar(r, n, o));
    exChar(r, "Item Proficiency", {
      adv: {
        pairs: [
          { pro: "Weapon User", bad: "Supernatural" },
          { pro: "", bad: "" },
          { pro: "", bad: "" }
        ]
      }
    });
    ["Stealth", "Ambush", "Takedown Flip", "Hidden Stash", "Concealed Surprise"].forEach(n => exTrait(r, n));
    exItem(r, "Weapon User", "One-Handed · Light", "Stinger gauntlets");
    exItem(r, "Weapon User", "One-Handed · Light", "Pistols");
    exLast(r).tier2 = 4; // Ranged · Modern
    exItem(r, "Augmented Reality Visor");
    exItem(r, "Zip Tie");
    exItem(r, "Adhesive Bandages");
    exItem(r, "Gloves", "Leather");
    exLast(r).mods = [{ n: "Enhanced Armory", trait: "Physical|Escape Artist" }];
    ["Sports Bra", "Boyshorts Panties", "Unitard"].forEach(n => exCloth(r, n));
    exBC(r, "Command", 1, "Head");

    // ---- Aurora Frost (Heroine): an ice-powered idol and Magical Girl. Henshin's Civilian and Magical Girl States (she starts
    // transformed: the rules only let her transform during a Rest), Glacialis Imbuement, Telepathy as the Idol, Style and SP
    const a = newState();
    a.id.name = "Aurora Frost";
    a.id.player = "Example";
    a.id.genitals = "Pussy";
    a.lvl.level = 8;
    a.id.notes =
      "An idol singer whose voice carries ice. Starts in her Magical Girl State (100 Mana per turn; at 0 Mana she reverts to her Civilian State, where Level Up bonuses are off and Offensive, Evasion, Escape and Struggle rolls use a d10, and she can only transform again during a successful Short or Long Rest).\nTry first: cast Wordless Connection on Recluse, make Aurora the Idol on the Telepathy card, and switch Idol Theory and Share on. Glacialis: Pure imbues her attacks with ice; Striking Pose runs on Style Points (Popularity Contest: no penalties at 0 SP).";
    [
      ["Healthy"],
      ["Standard"],
      ["Studious"],
      ["Singsong"],
      ["Vocalist"],
      ["Pitch Control"],
      ["Balanced"],
      ["Hip Length"],
      ["Blue"],
      ["Bow"],
      ["Perfect Pear"],
      ["Lovely Teat"],
      ["Simply Tight"],
      ["Delicate Button"],
      ["Plump Rump"],
      ["Fertile"],
      ["Henshin A Go Go Baby!"],
      ["Magical Girl Transformation"],
      ["Popularity Contest"]
    ].forEach(([n, o]) => exChar(a, n, o));
    ["Wordless Connection", "Idol Theory", "Share", "Striking Pose", "Glacialis: Pure"].forEach(n => exTrait(a, n));
    exItem(a, "Photoacoustic Microphone");
    exItem(a, "Pills & Injectables");
    ["Bralette", "Hipster Panties", "Sweater", "Skinny Pants"].forEach(n => exCloth(a, n));
    a.clothes.forEach(c => (c.formOnly = true)); // the Civilian outfit stays with the Civilian State
    exBC(a, "Gleam", 1, "Chest");
    {
      // the Magical Girl State: her Characteristics and Traits, and a stage outfit of its own
      const F = formsOf(a),
        id = uid();
      F.list.push({ id, name: "Magical Girl" });
      const stage = newState();
      ["Push Up Bra", "Thong", "Skater Dress"].forEach(n => exCloth(stage, n));
      stage.clothes.forEach(c => (c.formOnly = true));
      const own = (f, L) => freshCopy(L.filter(o => !formShared(f, o)));
      F.snap[id] = {
        hpMax: {},
        chars: own("chars", a.chars),
        traits: own("traits", a.traits),
        bc: [],
        items: [],
        clothes: stage.clothes
      };
      formSwitch(a, id, "Example: starts transformed");
    }

    // ---- the Slaver crew, loosely after the Slaver Triad import sheets: one of each role, trimmed, and three plain Thugs
    const lt = newState();
    lt.id.name = "Slaver Lieutenant";
    lt.id.type = "Villain";
    lt.side = "Enemies"; // a Villain would default to the Heroes team
    lt.id.genitals = "Cock";
    lt.lvl.level = 8;
    lt.id.notes =
      "The crew's leader (Villain: d100 dice, Corruption from 40). Holds the line with Shield Bearer and Block, guards a Thug with Protector, closes the distance with Charge!, and lifts what he has pinned. Armor Pieces cover both arms and the Main Body, so those parts can't be Attacked directly.";
    [
      ["Swole"],
      ["Hidden Strength", { tier: 2 }],
      ["Powerhouse"],
      ["Statuesque"],
      ["Gruff"],
      ["Alpha"],
      ["Rough Master"],
      ["Indomitable"],
      ["Dedicated Warrior"],
      ["Minion Recruitment"]
    ].forEach(([n, o]) => exChar(lt, n, o));
    ["Protector", "Block", "Charge!", "Lift", "Quick Draw"].forEach(n => exTrait(lt, n));
    exItem(lt, "Weapon User", "One-Handed · Cumbersome", "Stun Baton");
    exItem(lt, "Shield Bearer", "Cumbersome");
    exItem(lt, "Steel Chains");
    ["Boxer Briefs", "Cargo Pants", "Athletic (With Lower Arm)"].forEach(n => exCloth(lt, n));
    exArmor(lt, "Light", EX_ARMS_BODY);

    const sk = exEnemy(
      "Slaver Stalker",
      180,
      "AMBUSH. Starts hidden (Stealth), opens with Ambush and Quick Strike, holds with Tight Hold and puts Restraints on what it has Bound: Handcuffs, Tape, Steel Chains."
    );
    [
      ["Athletic"],
      ["Hidden Strength"],
      ["Professional Wrestler"],
      ["Lanky"],
      ["Contortionist"],
      ["Long Reach"],
      ["Husky"],
      ["Commanding"],
      ["Sharpshooter"]
    ].forEach(([n, o]) => exChar(sk, n, o));
    ["Stealth", "Ambush", "Tight Hold", "Quick Strike", "Observant", "Quick Draw"].forEach(n => exTrait(sk, n));
    exItem(sk, "Weapon User", "One-Handed · Medium", "Dart gun");
    exLast(sk).tier2 = 4;
    exItem(sk, "Handcuffs");
    exItem(sk, "Tape");
    ["Trunks", "Leather Pants", "Long-Sleeved"].forEach(n => exCloth(sk, n));

    const ct = exEnemy(
      "Slaver Controller",
      180,
      "CASTER. Stays back (Distant) behind a Mana Barrier: Silence stops Voice actions, Hypnotic Suggestion and Orgasmic Gasp soften targets, Lock On and Highlight set them up, and the T.I.E.D.U.P. beam Binds a limb at any distance and pulls the victim closer. Hidden Strength and Stout Strength let it carry the Leaden T.I.E.D.U.P."
    );
    ct.enemy.cat = "Devil";
    [
      ["Athletic"],
      ["Hidden Strength"],
      ["Stout Strength"],
      ["Standard"],
      ["Intellectualist"],
      ["Husky"],
      ["Attack Order"],
      ["Ventriloquist"],
      ["Apothecary"],
      ["Mana Barrier"]
    ].forEach(([n, o]) => exChar(ct, n, o));
    ["Silence", "Hypnotic Suggestion", "Orgasmic Gasp", "Lock On", "Highlight"].forEach(n => exTrait(ct, n));
    exItem(ct, "T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)");
    exItem(ct, "Hardening Glue");
    ["Briefs", "Dress Pants", "Dress Shirt"].forEach(n => exCloth(ct, n));

    const dm = exEnemy(
      "Slaver Dominator",
      180,
      "LEWD / VIOLATE. Dress Malfunction pulls clothing aside, Professional Dom and Aphrodisiac Fluid work on Sensitivity, Beastly Desire chains Violates, and the Leather Bullwhip lands Lewd and Attack Rolls alike."
    );
    [
      ["Athletic"],
      ["Powerhouse"],
      ["Statuesque"],
      ["Intimidation"],
      ["Gruff"],
      ["Alpha"],
      ["Nymphomaniac"],
      ["Rough Master"],
      ["Sadist"],
      ["Aphrodisiac Cum"]
    ].forEach(([n, o]) => exChar(dm, n, o));
    ["Dress Malfunction", "Professional Dom", "Aphrodisiac Fluid", "Beastly Desire", "Massage Therapist"].forEach(n =>
      exTrait(dm, n)
    );
    exItem(dm, "Leather Bullwhip");
    exItem(dm, "Anal Beads");
    exItem(dm, "Tape");
    ["Briefs", "Leather Pants", "Tank Top"].forEach(n => exCloth(dm, n));

    const thug = k => {
      const t = exEnemy(
        "Slaver Thug" + (k > 1 ? " " + k : ""),
        100,
        "RANK AND FILE. Three copies of one build: grabs with Clingy and Waist Grab, clubs what it holds. Armor Pieces cover both arms and the Main Body."
      );
      t.enemy.cat = "Lowly";
      [["Athletic"], ["Hidden Strength"], ["Standard"], ["Gruff"], ["Assertive"]].forEach(([n, o]) => exChar(t, n, o));
      ["Clingy", "Waist Grab", "Charge!"].forEach(n => exTrait(t, n));
      exItem(t, "Weapon User", "One-Handed · Medium", "Club");
      exItem(t, "Tape");
      ["Boxers", "Cargo Pants", "Tank Top"].forEach(n => exCloth(t, n));
      exArmor(t, "Light", EX_ARMS_BODY);
      return t;
    };

    const L = [r, a, sk, dm, lt, thug(1), thug(2), thug(3), ct].map(exTopUp);
    // Group 1: the heroines with the Stalker and the Dominator already Near (the ambush); Group 2: the Lieutenant and the Thugs, Far;
    // Group 3: the Controller, Far from Group 2 and Distant from Group 1
    L.layout = {
      groups: [[0, 1, 2, 3], [4, 5, 6, 7], [8]],
      rel: { "0|2": "Distant" }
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
        for (let c = a + 1; c < gs.length; c++)
          ENC.rel[relKey(gs[a].id, gs[c].id)] = (L.layout.rel || {})[a + "|" + c] || "Far";
    }
    ST = TABS.find(s => s.uid === first.uid) || ST;
    $("#modal").hidden = true;
    window.scrollTo(0, 0);
    log("Example encounter opened", el.dataset.n);
    commit();
  },
  exportEncounter() {
    download(
      "encounter" + verTag() + ".json",
      JSON.stringify({ encounter: true, cc: APP.name + " v" + APP.version, tabs: TABS, enc: ENC }, null, 1),
      "application/json"
    );
  }
};
