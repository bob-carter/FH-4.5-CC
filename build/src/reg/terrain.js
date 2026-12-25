// ======================= TERRAIN (Base Mechanics, optional GM rules) =======================
// ENC.terrain = [{ id, cat, name, size, type, props: [], hp, hpMax, at, dep, in }] (absent: nothing here runs and ranges are as before).
// A Terrain other than All-Encompassing has a Position: it is a node in ENC.rel beside the groups. at = the Terrain a group or a
// smaller Terrain is at ("Near a Terrain" = at its Edge), dep = how far from its Edge ("Near" / "Far" / "Distant"), in = a smaller
// Terrain placed inside (0: beside it, outside). ENC.occ = { uid: Terrain id }: who Occupies which one, per character, since Entering
// changes nobody's Position. relOf (positions.js) reads terrRel; moveTo / moveApply / splitOff call the terr* steps below.
// Effects: terrOf(st) = the one Terrain whose Effects reach st; terrMods = its roll modifiers after their Traits.
const TERR_SIZES = ["Tiny", "Small", "Medium", "Massive", "All-Encompassing"];
const TERR_MAX = { Tiny: 0, Small: 0, Medium: 1, Massive: 2 }; // Max Position from the Edge & other Characters / Items
const TERR_R = ["Near", "Far", "Distant"];
const TERR_PEN = [0, -50, -90]; // to and from anyone outside, by how Deep they are
// the choices: mods = roll modifiers [[key, value]], txt = what it does, sizes / types = where it can be chosen
const TERR_CAT = {
  Water: {
    color: "#3b7fb5",
    kind: "Depth",
    types: {
      Shallow: { mods: [["OFF", -2], ["EVA", -2]] }, // prettier-ignore
      "Somewhat Shallow": { mods: [["OFF", -5], ["EVA", -5]] }, // prettier-ignore
      "Somewhat Deep": { mods: [["OFF", -10], ["EVA", -10]], noTrap: 1, txt: "no Rune, Gooey or Devious Traps, or Caltrops" }, // prettier-ignore
      Deep: { mods: [["OFF", -20], ["EVA", -20]], noTrap: 1, txt: "no Rune, Gooey or Devious Traps, or Caltrops" }, // prettier-ignore
      Ice: {}
    },
    // prettier-ignore
    props: {
      Splash: { types: ["Shallow", "Somewhat Shallow", "Somewhat Deep", "Deep"], sizes: ["Small", "Medium", "Massive"], txt: "Splash: Near it, a bottom 20% Offensive or Evasion Roll puts them in" },
      Dive: { types: ["Somewhat Shallow", "Somewhat Deep", "Deep"], txt: "Dive: Stealth for up to 2 Turns" },
      "Sink Below": { types: ["Somewhat Deep", "Deep"], sunk: 1, txt: "Dropped Items take 1 more AP to retrieve" },
      Slippery: { types: ["Ice"], mods: [["OFF", -10], ["EVA", -10]] },
      Trip: { types: ["Ice"], txt: "Trip: a bottom 20% Attack or Evasion Roll costs them their next Turn's Offensive Rolls, Evasion and moving" }
    }
  },
  Land: {
    color: "#a07a45",
    kind: "Type",
    types: {
      Flat: { mods: [["OFF", 2], ["EVA", 2]] }, // prettier-ignore
      Loose: { mods: [["OFF", -2], ["EVA", -2]] }, // prettier-ignore
      Squishy: { mods: [["OFF", -5], ["EVA", -5]] }, // prettier-ignore
      Unstable: { txt: "a bottom 20% Evasion Roll Disables their next one" },
      Pit: { sizes: ["Small", "Medium", "Massive"], pit: 1 }
    },
    // prettier-ignore
    props: {
      "Buried Surprise": { sunk: 1, txt: "the Rolls of Rune, Gooey and Devious Traps doubled, Caltrops need 100 · Dropped Items take 1 more AP to retrieve" },
      "Hard Climb": { sizes: ["Small", "Medium", "Massive"], txt: "whoever was made to Occupy it spends a whole Turn to Leave" },
      "Rock Formation": { sizes: ["Tiny"], hp: 1, cover: 1, txt: "Far and Distant Opponents' Attacks on anyone Near it hit it instead" },
      "Concentrated Miasma": { less: "Sacratus", txt: "Sacratus Damage and Rolls halved" },
      "Concentrated Holiness": { less: "Malignus", txt: "Malignus Damage and Rolls halved" },
      "Tentacle Maw": { txt: "Tentacle AP doubled" }
    }
  },
  Vegetation: {
    color: "#4f8a4a",
    kind: "Type",
    types: {
      Grassland: { mods: [["OFF", 2], ["EVA", 2]] }, // prettier-ignore
      Overgrown: { txt: "Hide: Stealth, once per Battle" },
      Dense: { mods: [["OFF/", 2], ["EVA/", 2]] }, // prettier-ignore
      "Tall Canopy": { txt: "Climb for 1 AP: Far from Everyone and Attack doubled" }
    },
    // prettier-ignore
    props: {
      Edible: { txt: "Eat for 2 AP, once per Battle: half of Max Mana or Max HP" },
      Magical: { mods: [["BAR*", 2]], txt: "Spell Rolls doubled" },
      Lost: { txt: "moving to Near only works on a 1 of a d2" },
      Tree: { sizes: ["Tiny"], hp: 1, cover: 1, txt: "Far and Distant Opponents' Attacks on anyone Near it hit it instead" }
    }
  },
  Artificial: {
    color: "#7a7f8c",
    kind: "Flooring",
    types: {
      "Fine Wood": { ap: ["Sanitization", "Vitakinesis"] },
      "Polished Stone": { ap: ["Manakinesis", "Gyrokinesis"] },
      "Hard Concrete": { ap: ["Telekinesis", "Acoustikinesis"] },
      "Cold Metal": { ap: ["Magnokinesis", "Transmutation"] }
    },
    // Entrances (Medium and Massive): how many Positions there are Near it
    ents: { "Open Floor Plan": 4, "Three Way": 3, "Back Entrance": 2, "One Exit": 1 },
    // prettier-ignore
    props: {
      Smog: { each: -2, txt: "−2 to All Rolls for every Bestial Characteristic" },
      "Noise Pollution": { txt: "Animal Ears Disabled" },
      Destructible: { hp: 1, txt: "can be Attacked and Destroyed" },
      Cramped: { sizes: ["Small"], mods: [["OFF*", 2], ["EVA/", 2]] },
      "Urban Obstruction": { sizes: ["Tiny"], hp: 1, cover: 1, txt: "Far and Distant Opponents' Attacks on anyone Near it hit it instead" }
    }
  }
};
const terrList = () => ENC.terrain || [];
const terrOn = () => terrList().length > 0;
const terrBy = id => (id && terrList().find(t => t.id === id)) || null;
const terrAll = () => terrList().find(t => t.size === "All-Encompassing") || null;
const terrOpts = T => {
  const K = TERR_CAT[T.cat];
  return [K.types[T.type]].concat((T.props || []).map(p => K.props[p])).filter(Boolean);
};
const terrHas = (T, p) => !!T && (T.props || []).includes(p);

// ---- Positions
// a group, a Terrain or an items-only Position ({id}), with what it is at
const terrReal = x =>
  ENC.groups.find(g => g.id === x.id) || terrBy(x.id) || Object.assign({ id: x.id }, (ENC.spotAt || {})[x.id]);
// [itself, what it is at, what that is at …]
function terrChain(x) {
  const out = [];
  for (let n = x && terrReal(x); n && !out.includes(n); n = terrBy(n.at)) out.push(n);
  return out;
}
const terrPair = (x, y, T) => {
  const mx = T ? TERR_MAX[T.size] : 2,
    s = TERR_R.indexOf(ENC.rel[relKey(x.id, y.id)]);
  if (!T) return s > 0 ? TERR_R[s] : "Far";
  const a = TERR_R.indexOf(x.dep || "Near"),
    b = TERR_R.indexOf(y.dep || "Near");
  return TERR_R[Math.min(mx, Math.max(Math.abs(a - b), s > 0 ? s : 1))];
};
function terrRel(a, b) {
  const A = terrChain(a),
    B = terrChain(b);
  let i = A.findIndex(x => x.id === b.id);
  if (i > 0) return A[i - 1].dep || "Near";
  i = B.findIndex(x => x.id === a.id);
  if (i > 0) return B[i - 1].dep || "Near";
  for (i = 1; i < A.length; i++) {
    const j = B.indexOf(A[i]);
    if (j > 0) return terrPair(A[i - 1], B[j - 1], A[i]);
  }
  return terrPair(A[A.length - 1], B[B.length - 1], null);
}
// how far from T's Edge x is ("" = not at T)
function terrDep(x, T) {
  const L = terrChain(x),
    i = L.indexOf(T);
  return i > 0 ? L[i - 1].dep || "Near" : "";
}
const terrSetRel = (a, b, v) => {
  if (a.id !== b.id && v !== "Near") ENC.rel[relKey(a.id, b.id)] = v;
};
const terrNodes = () => ENC.groups.concat(terrList().filter(t => t.size !== "All-Encompassing"));
// the Terrain st Occupies ("" none), and whether they Occupy T (or one inside it)
const terrIn = st => terrBy((ENC.occ || {})[TAB_ID(st)]);
const terrOcc = (st, T) => {
  const o = terrIn(st);
  return !!o && (o === T || terrChain(o).includes(T));
};
// what st is Near and could Occupy
const terrNear = st => {
  const g = groupOf(st);
  return g
    ? terrChain(g)
        .slice(1)
        .filter(T => T.size !== "Tiny" && !terrOcc(st, T) && terrDep(g, T) === "Near")
    : [];
};
// after every change (encNormalize): places that are gone, depths past the Size, groups Near a Tiny or Small Terrain joined into one,
// and who Occupies what (anyone Far or Distant from an Edge is inside; leaving a Terrain ends Occupying it)
// somebody up in the Canopy (Tall Canopy): a Position of their own
const terrUp = g => (g.members || []).some(m => tabOf(m) && fxFlag(tabOf(m), "canopy"));
function terrNormalize() {
  const ok = x => {
    const T = terrBy(x.at);
    if (!T || T === x) {
      delete x.at;
      delete x.dep;
      delete x.in;
      return;
    }
    if (TERR_R.indexOf(x.dep || "Near") > TERR_MAX[T.size]) x.dep = TERR_R[TERR_MAX[T.size]];
  };
  ENC.groups.concat(terrList()).forEach(ok);
  terrList()
    .filter(T => TERR_MAX[T.size] === 0)
    .forEach(T => {
      const L = ENC.groups.filter(g => g.at === T.id && !terrUp(g));
      L.slice(1).forEach(g => {
        L[0].members.push(...g.members);
        g.members = [];
        if ((ENC.piles || {})[g.id]) {
          pileOf(L[0].id).push(...ENC.piles[g.id]);
          delete ENC.piles[g.id];
        }
      });
      if (L.length > 1) ENC.groups = ENC.groups.filter(g => g.members.length || g.keep);
    });
  // Entrances: past the limit, whoever came last joins the smallest Position there
  terrList()
    .filter(T => T.ent)
    .forEach(T => {
      const n = (TERR_CAT[T.cat].ents || {})[T.ent] || 99,
        at = () =>
          ENC.groups.filter(g => g.at === T.id && (g.dep || "Near") === "Near" && g.members.length && !terrUp(g));
      for (let L = at(); L.length > n; L = at()) {
        const x = L.find(g => ST && g.members.includes(TAB_ID(ST)) && g.members.length === 1) || L[L.length - 1],
          y = L.filter(g => g !== x).sort((a, b) => a.members.length - b.members.length)[0];
        y.members.push(...x.members);
        x.members = [];
        if ((ENC.piles || {})[x.id]) {
          pileOf(y.id).push(...ENC.piles[x.id]);
          delete ENC.piles[x.id];
        }
        ENC.groups = ENC.groups.filter(g => g.members.length || g.keep);
      }
    });
  const O = (ENC.occ = ENC.occ || {});
  ENC.groups.forEach(g => {
    const L = terrChain(g);
    g.members.forEach(m => {
      if (O[m] && !L.slice(1).some(T => T.id === O[m])) {
        const up = terrChain({ id: O[m] }).find(T => L.indexOf(T) > 0);
        if (up) O[m] = up.id;
        else delete O[m];
      }
      for (let i = 1; i < L.length; i++) {
        const c = L[i - 1];
        if (L[i].size === "Tiny" || !((c.dep || "Near") !== "Near" || (c !== g && c.in))) continue;
        const o = terrBy(O[m]);
        if (!o || !(o === L[i] || terrChain(o).includes(L[i]))) O[m] = L[i].id;
        break;
      }
    });
  });
  const ids = new Set([].concat(...ENC.groups.map(g => g.members)));
  for (const k in O) if (!ids.has(k)) delete O[k];
}
// st's new group n, split from g: the same place (a Tiny or Small Terrain only holds one group: it is now Far from it)
function terrSplit(g, n) {
  if (g.at) {
    n.at = g.at;
    n.dep = g.dep || "Near";
  }
  for (let T = terrBy(n.at); T && TERR_MAX[T.size] === 0; T = terrBy(n.at)) {
    if (T.at) {
      n.at = T.at;
      n.dep = T.dep || "Near";
    } else {
      delete n.at;
      delete n.dep;
    }
    ENC.rel[relKey(n.id, T.id)] = "Far";
  }
  const up = new Set(terrChain(n));
  terrList().forEach(T => {
    if (T.size !== "All-Encompassing" && !up.has(T) && !ENC.rel[relKey(n.id, T.id)]) terrSetRel(n, T, relOf(g, T));
  });
}
const terrPutAt = (n, T, dep) => {
  terrNodes().forEach(o => delete ENC.rel[relKey(n.id, o.id)]);
  if (T) {
    n.at = T.id;
    n.dep = dep || "Near";
  } else {
    delete n.at;
    delete n.dep;
  }
};
// the move itself (positions.js moveApply): Near / Far / Distant relative to a Terrain, or to a group with Terrain on the table
function terrMoveApply(st, g, tg, to) {
  const T = terrBy(tg.id),
    dep = T && terrDep(g, T);
  if (to === "Near" && !T) {
    g.members = g.members.filter(m => m !== TAB_ID(st));
    tg.members.push(TAB_ID(st));
    return;
  }
  const inside = T && dep && terrOcc(st, T),
    was = new Map(terrNodes().map(o => [o.id, relOf(g, o)])),
    n = splitOff(st);
  if (T && (to === "Near" || inside)) return terrPutAt(n, T, to);
  // away from tg: out of every Terrain tg isn't at too, that far from the outermost thing they don't share
  const L = terrChain(tg);
  let at = terrBy(n.at);
  while (at && (at === T || !L.includes(at) || (TERR_R.indexOf(to) > TERR_MAX[at.size] && !terrOcc(st, at))))
    at = terrBy(at.at);
  const y = at ? L[L.indexOf(at) - 1] : L[L.length - 1],
    d = at ? terrDep(g, at) || y.dep || "Near" : "";
  terrPutAt(n, at, d);
  const up = new Set(terrChain(n));
  terrNodes().forEach(o => {
    if (o !== n && !up.has(o) && (o.at || "") === (n.at || "") && was.has(o.id)) terrSetRel(n, o, was.get(o.id));
  });
  if (y !== n) ENC.rel[relKey(n.id, y.id)] = to;
}
// why st can't go there: they must be Near the Edge to Leave, and Occupy a Terrain to go further in
function terrMoveWhy(st, tg, to) {
  const g = groupOf(st),
    T = terrBy(tg.id),
    L = terrChain(tg),
    o = terrIn(st);
  if (fxFlag(st, "canopy")) return "is up in the Canopy: they climb down first (no AP)";
  if (to === "Near" && tg !== g && tg.members && terrUp(tg))
    return "can't reach someone up in the Canopy (they can climb it themselves)";
  if (o && st.cur.climb === o.id && !L.includes(o)) return "must Leave " + o.name + " first (Hard Climb: a whole Turn)";
  for (const O of o ? terrChain(o) : []) {
    if (!terrOcc(st, O) || terrDep(g, O) === "Near" || terrDep(g, O) === "" || L.includes(O)) continue;
    return "must be Near the Edge of " + O.name + " to Leave it";
  }
  if (T && terrOcc(st, T) && TERR_R.indexOf(to) > TERR_MAX[T.size])
    return T.name + " (" + T.size + ") only goes " + TERR_R[TERR_MAX[T.size]] + " from its Edge";
  if (to === "Near")
    for (let i = 1; i < L.length; i++) {
      const c = L[i - 1];
      if (L[i].size !== "Tiny" && ((c.dep || "Near") !== "Near" || (terrBy(c.id) && c.in)) && !terrOcc(st, L[i]))
        return "must Occupy " + L[i].name + " first (from its Edge, no AP)";
    }
  return "";
}
// ---- Occupying: free, at any time during their Turn, Near the Terrain
const terrLog = (st, t, b) => (st.log = st.log || []).unshift({ title: t, body: b, turn: st.cur.turn, t: Date.now() });
const terrHeld = st => {
  const s = (st.status || []).find(x => x.name === "Knock Down" || x.name === "Paralyzed");
  return (
    defeatGate(st) ||
    (s ? "can't change Position (" + s.name + ")" : noMoveFx(st) ? "can't move (" + noMoveFx(st).name + ")" : "")
  );
};
function terrPutIn(st, T) {
  (ENC.occ = ENC.occ || {})[TAB_ID(st)] = T.id;
  encNormalize();
}
function terrEnter(st, T) {
  const w = terrHeld(st);
  if (w) return (note(tabName(st) + ": " + w + "."), false);
  if (!terrNear(st).includes(T)) return (note(tabName(st) + " must be Near " + T.name + " to Occupy it."), false);
  terrPutIn(st, T);
  terrLog(st, "Terrain", "Occupies " + T.name + " (no AP)");
  // Carry! and Drag!: whoever they Carry or Drag comes along
  TABS.forEach(t => {
    const c = t !== st && fxNamed(t, "Carried"),
      car = c && c.flags && c.flags.carriedBy === TAB_ID(st),
      drg =
        t !== st &&
        hasName(st, "Drag!") &&
        groupOf(t) === groupOf(st) &&
        Object.entries(t.boundBy || {}).some(([l, b]) => b && t.bound[l] && b.by === TAB_ID(st));
    if ((car || drg) && !terrOcc(t, T)) {
      terrPutIn(t, T);
      terrLog(t, car ? "Carry!" : "Drag!", "brought into " + T.name + " by " + tabName(st));
    }
  });
  return true;
}
// Hard Climb: made to Occupy it, in a battle
const terrStuck = st => {
  const T = terrIn(st);
  return !!T && inBattle() && st.cur.climb === T.id && terrHas(terrFx(st), "Hard Climb");
};
function terrLeave(st) {
  const T = terrIn(st),
    g = groupOf(st),
    w = terrHeld(st),
    terrWas = T && terrStuck(st);
  if (!T) return false;
  if (w) return (note(tabName(st) + ": " + w + "."), false);
  if (terrDep(g, T) !== "Near")
    return (note(tabName(st) + " must be Near the Edge of " + T.name + " to Leave it."), false);
  if (terrStuck(st)) {
    if ((st.cur.ap | 0) < (computeFor(st).stats.AP | 0))
      return (
        note(tabName(st) + ": climbing out of " + T.name + " takes a whole Turn (Hard Climb): no AP spent before it."),
        false
      );
    st.cur.ap = 0;
  }
  delete st.cur.climb;
  const up = T.in && terrBy(T.at);
  if (up) ENC.occ[TAB_ID(st)] = up.id;
  else delete ENC.occ[TAB_ID(st)];
  encNormalize();
  terrLog(st, "Terrain", "Leaves " + T.name + (terrWas ? " (Hard Climb: their whole Turn)" : " (no AP)"));
  return true;
}
// forced to Occupy by Another Character: these offer it for whoever they reached (or moved) Near a Terrain
const TERR_FORCE = ["Push & Pull", "Fling", "Polarity Charge", "Teleportation", "Exchange", "Border Crossing", "Gravity Well", "Carry!", "Shove!", "Toss!", "Slam!", "Drag!"]; // prettier-ignore
let TERR_WAS = {}; // uid → the Terrain they were Near before a forced move
function terrOffer(t, name, by) {
  if (!terrOn() || !t) return;
  by = by || ST;
  const w = TERR_WAS[TAB_ID(t)] || [],
    L = [...new Set(terrNear(t).concat(w.filter(T => terrBy(T.id) && !terrOcc(t, T))))];
  delete TERR_WAS[TAB_ID(t)];
  if (t === by || !L.length) return;
  (by.prompts = by.prompts || []).push({
    id: uid(),
    title: name + ": Terrain",
    text: name + " can force " + tabName(t) + " to Occupy a Terrain they are Near.",
    btns: L.map(T => ({
      label: "Into " + T.name,
      fn: "terrForce",
      arg: TAB_ID(t) + "|" + T.id + "|" + name,
      cls: "primary"
    })).concat([{ label: "No", fn: "none" }])
  });
}
function terrForceIn(t, T, name) {
  if (terrDep(groupOf(t), T) !== "Near") {
    terrPutAt(splitOff(t), T, "Near");
    encNormalize();
  }
  terrPutIn(t, T);
  if (terrHas(T, "Hard Climb")) t.cur.climb = T.id;
  terrLog(t, name, "forced to Occupy " + T.name);
}
// st makes f() with name: whoever it targeted or moved is offered (spells: abilities.js spellFx)
function terrForceBy(name, t, f) {
  if (!terrOn() || !TERR_FORCE.includes(name)) return f();
  const was = new Map(TABS.map(x => [x, (groupOf(x) || {}).id])),
    r = f();
  TABS.forEach(x => {
    if (x === t || was.get(x) !== (groupOf(x) || {}).id) terrOffer(x, name);
  });
  return r;
}

// ---- Effects
// "All-Encompassing … unless they are within a different Terrain. Only the Effects of One can be used at any given time": the one they
// Occupy, else a Tiny one they are Near, else the All-Encompassing one
function terrOf(st) {
  if (!terrOn() || !TABS.includes(st)) return null;
  const o = terrIn(st);
  if (o) return o;
  const g = groupOf(st);
  return (g && terrList().find(T => T.size === "Tiny" && relOf(g, T) === "Near")) || terrAll();
}
const zoomOn = st => {
  if (!hasName(st, "Zoom!") || elevOf(st) !== "Grounded") return false;
  return (
    !Object.entries(st.bound || {}).some(([p, b]) => b && /Leg/.test(p)) &&
    !Object.entries(st.hp || {}).some(([p, v]) => /Leg/.test(p) && v != null && v <= 0)
  );
};
// Traits and Characteristics with their own answer to Terrain: ["all" (every Effect ignored) or "mods" (roll modifiers ignored), its name]
function terrIgnore(st) {
  const fx = n => fxLive(st).some(e => e.name === n);
  const a = ["Accelerate", "Haste"].find(fx) || (zoomOn(st) ? "Zoom!" : "");
  if (a) return ["all", a];
  const m =
    ["Levitation", "Flight"].find(fx) ||
    (fx("Airborne (Vacuum Jump!)") ? "Vacuum Jump!" : wingsWork(st) ? "Wondrous Wings" : "");
  return m ? ["mods", m] : ["", ""];
}
// the Terrain whose Effects other than roll modifiers reach st now (null: ignored)
const terrFx = st => (terrOn() && terrIgnore(st)[0] !== "all" ? terrOf(st) : null);
// "Ignore all Negative": Feather Weight (once it Dives, not until it Leaves) and Shinobi No Jutsu, the tables' Kunoichi / Ninja (not
// while in a Dive)
const terrDiving = st => st.temps.some(e => e.name === "Dive" && e.flags && e.flags.terrDive);
const terrNegOff = st =>
  (hasName(st, "Feather Weight") && !(st.cur.diveNeg && st.cur.diveNeg === (terrOf(st) || {}).id)) ||
  (hasName(st, "Shinobi No Jutsu") && !terrDiving(st));
// one roll modifier after their Traits: [key, value, why] or null
function terrMod(st, k, v) {
  const op = /[*/]$/.test(k) ? k.slice(-1) : "",
    neg = op ? op === "/" : v < 0,
    fx = n => fxLive(st).some(e => e.name === n),
    why = [];
  let key = k,
    x = v,
    bad = neg;
  if (neg && hasName(st, "Amorphous Blob")) {
    if (op) key = k.slice(0, -1) + "*";
    else x = -v;
    bad = false;
    why.push("Amorphous Blob");
  } else if (neg && terrNegOff(st)) return null;
  const D = bad
    ? ["Decelerate", "Slow"].filter(fx).concat(["Lead Weight", "Undead"].filter(n => hasName(st, n)))
    : ["Dedicated Warrior", "Shinobi No Jutsu"].filter(n => hasName(st, n));
  if (D.length) {
    x *= 2 * D.length;
    why.push(...D);
  }
  return [key, x, why.join(", ")];
}
function terrMods(st) {
  const T = terrOf(st);
  if (!T) return [];
  const [ig] = terrIgnore(st),
    out = [];
  if (ig === "all") return out;
  terrOpts(T).forEach(o => {
    if (!ig)
      (o.mods || []).forEach(([k, v]) => {
        const r = terrMod(st, k, v);
        if (r) out.push([r[0], r[1], T.name + " (Terrain" + (r[2] ? ": " + r[2] : "") + ")"]);
      });
    if (o.each && !ig) {
      const n = (st.chars || []).filter(
          c => BYKEY[c.key] && BYKEY[c.key].g === "Non-Human" && BYKEY[c.key].s === "Bestial"
        ).length,
        r = n && terrMod(st, "ALL", o.each * n);
      if (r) out.push([r[0], r[1], T.name + " (Terrain: " + n + " Bestial" + (r[2] ? ", " + r[2] : "") + ")"]);
    }
    // Flooring: not for whoever is off the floor
    if (o.ap && !ig && (st.traits || []).some(t => BYKEY[t.key] && o.ap.includes(BYKEY[t.key].g)))
      out.push(["AP", 1, T.name + " (Terrain)"]);
  });
  return out;
}
// the Offensive Roll Penalty between a (rolling) and b: for each of them inside a Terrain the other is neither in nor Near, by how
// Deep they are now
function terrPen(a, b) {
  const one = (x, y) => {
    const g = groupOf(x),
      o = groupOf(y);
    if (!g || !o || g === o) return 0;
    const L = terrChain(o);
    return Math.min(0, ...terrChain(g).slice(1).filter(T => terrOcc(x, T) && !L.includes(T)).map(T => TERR_PEN[TERR_R.indexOf(terrDep(g, T))])); // prettier-ignore
  };
  return terrOn() && a !== b ? one(a, b) + one(b, a) : 0;
}

// ---- making, changing and removing one
const terrRank = T => TERR_SIZES.indexOf(T.size);
const terrSnap = () => {
  const N = terrNodes(),
    M = new Map();
  N.forEach((a, i) => N.slice(i + 1).forEach(b => M.set(relKey(a.id, b.id), relOf(a, b))));
  return M;
};
// T placed: w = "near|group", "far|group", "distant|group" or "in|Terrain|depth"; returns why not, or ""
function terrPlace(T, w) {
  if (T.size === "All-Encompassing") {
    ["at", "dep", "in"].forEach(k => delete T[k]);
    return terrList().some(x => x !== T && x.size === T.size) ? "There can only be one All-Encompassing Terrain." : "";
  }
  const [k, id, d] = (w || "").split("|");
  if (k === "in") {
    const P = terrBy(id);
    if (!P || P === T || terrChain(P).includes(T) || terrRank(P) <= terrRank(T))
      return "A Terrain can only be placed inside a bigger one.";
    terrPutAt(T, P, d || "Near");
    T.in = 1;
    return "";
  }
  const g = ENC.groups.find(x => x.id === id);
  if (!g) return "";
  if (k !== "near") {
    const L = terrChain(g),
      y = L[L.length - 1];
    if (y === T) return "They are at " + T.name + " already.";
    terrPutAt(T, null);
    delete T.in;
    terrNodes().forEach(o => o !== T && o !== y && !o.at && terrSetRel(T, o, relOf(y, o)));
    ENC.rel[relKey(T.id, y.id)] = k === "distant" ? "Distant" : "Far";
    return "";
  }
  // Near that group: beside what they are Near already when that is smaller, else inside it
  const X = terrBy(g.at);
  if (X === T) return "";
  if (X && terrRank(X) === terrRank(T) && T.size !== "Tiny")
    return groupLabel(g) + " is already Near " + X.name + ", a Terrain of the same Size.";
  if (X && terrRank(X) >= terrRank(T)) {
    terrPutAt(T, X, g.dep);
    T.in = terrRank(X) > terrRank(T) && (g.dep !== "Near" || g.members.every(m => terrOcc(tabOf(m), X))) ? 1 : 0;
    if (terrRank(X) > terrRank(T)) terrPutAt(g, T, "Near");
    return "";
  }
  const y = X || g,
    M = terrNodes().filter(o => o !== T && o !== y).map(o => [o, relOf(y, o)]); // prettier-ignore
  terrPutAt(T, terrBy(y.at), y.dep);
  T.in = y.in ? 1 : 0;
  M.forEach(([o, r]) => (o.at || "") === (T.at || "") && terrSetRel(T, o, r));
  terrPutAt(y, T, "Near");
  if (X) X.in = 0;
  return "";
}
function terrAdd(d, w) {
  const T = Object.assign({ id: uid(), cat: "Land", name: "", size: "Small", type: "", props: [] }, d);
  T.name = (T.name || "").trim() || T.type;
  ENC.terrain = terrList().concat(T);
  const why = terrPlace(T, w);
  if (why) {
    ENC.terrain = terrList().filter(x => x !== T);
    if (!ENC.terrain.length) delete ENC.terrain;
    return why;
  }
  encNormalize();
  return "";
}
// gone: whatever was at it stays where it was
function terrRemove(T) {
  terrThaw(T);
  const M = terrSnap(),
    kids = ENC.groups.concat(terrList()).filter(x => x.at === T.id);
  ENC.terrain = terrList().filter(x => x !== T);
  for (const k in ENC.occ || {}) if (ENC.occ[k] === T.id) (T.in && T.at ? (ENC.occ[k] = T.at) : delete ENC.occ[k]); // prettier-ignore
  kids.forEach(x => {
    if (T.at) {
      x.at = T.at;
      x.dep = T.dep || "Near";
      if (terrBy(x.id)) x.in = T.in;
    } else ["at", "dep", "in"].forEach(k => delete x[k]);
  });
  const tiny = kids.find(x => x.size === "Tiny");
  if (tiny && TERR_MAX[T.size] === 0) kids.filter(x => x.members).forEach(g => ((g.at = tiny.id), (g.dep = "Near")));
  const N = terrNodes();
  N.forEach((a, i) =>
    N.slice(i + 1).forEach(b => {
      if ((a.at || "") !== (b.at || "") || !(kids.includes(a) || kids.includes(b))) return;
      terrSetRel(a, b, M.get(relKey(a.id, b.id)) || M.get(relKey(a.id, T.id)) || M.get(relKey(b.id, T.id)) || "Far");
    })
  );
  if (!ENC.terrain.length) ["terrain", "occ", "spotAt"].forEach(k => delete ENC[k]);
  encNormalize();
}

// ---- in words
const TERR_KEY = { OFF: "Offensive", EVA: "Evasion", AP: "AP", BAR: "Mana Barrier", ALL: "All Rolls" };
const terrModTxt = L => {
  const by = {};
  L.forEach(([k, v]) => {
    const op = /[*/]$/.test(k) ? k.slice(-1) : "",
      t = op ? (op === "*" ? "×" : "÷") + v : sgn(v).replace("-", "−");
    (by[t] = by[t] || []).push(TERR_KEY[op ? k.slice(0, -1) : k] || k);
  });
  return Object.entries(by).map(([t, K]) => t + " " + [...new Set(K)].join(" / "));
};
function terrTexts(T) {
  const out = [];
  terrOpts(T).forEach(o => {
    out.push(...terrModTxt(o.mods || []));
    if (o.ap) out.push("+1 AP with any " + o.ap.join(" or ") + " Trait");
    if (o.txt) out.push(o.txt);
    if (o.pit) out.push(TERR_PIT[T.size] + " Physical Damage to All Body Parts when they fall in");
  });
  const n = T.ent && TERR_CAT[T.cat].ents[T.ent];
  if (n) out.push(n === 1 ? "everyone Near its Edge is Near each other" : "at most " + n + " Positions Near its Edge");
  return out;
}
const terrKind = T => (T.size === "All-Encompassing" ? T.size : T.cat + " · " + T.size);
const terrPenTxt = T => (TERR_MAX[T.size] ? "Deep inside, to and from anyone neither in nor Near it: " + (TERR_MAX[T.size] > 1 ? "−50 Far from the Edge, −90 Distant" : "−50") + " to Offensive Rolls" : ""); // prettier-ignore

// ---- the Encounter panel
const terrChip = T => `<div class="ttag" style="--tc:${TERR_CAT[T.cat].color}"><i></i><span><b>${esc(T.name)}</b> · Tiny${T.hpMax ? " · " + (T.hp ?? T.hpMax) + "/" + T.hpMax + " HP" : ""}${terrTexts(T).length ? " · " + esc(terrTexts(T).join(" · ")) : ""}</span><button class="sm ghost" data-a="terrEdit" data-id="${T.id}">Edit</button></div>`; // prettier-ignore
const terrStrip = () => {
  const T = terrAll();
  return T
    ? `<div class="tall" style="--tc:${TERR_CAT[T.cat].color}"><b>${esc(T.name)}</b><span class="chip">All-Encompassing</span><span>${esc(terrTexts(T).join(" · ") || T.type)}</span><span class="tiny muted">everyone not in another Terrain</span><button class="sm" data-a="terrEdit" data-id="${T.id}">Edit</button></div>`
    : "";
};
// where a group is drawn: the outermost thing it is at (a Tiny Terrain is only a tag on its group)
const terrRoot = x => {
  const L = terrChain(x);
  return L[L.length - 1];
};
const terrZones = T =>
  [["out", "Near the Edge", "outside"], ["in", "Inside", TERR_MAX[T.size] ? "by the Edge" : ""]] // prettier-ignore
    .concat(TERR_MAX[T.size] > 0 ? [["Far", "Deep inside", "Far from the Edge"]] : [])
    .concat(TERR_MAX[T.size] > 1 ? [["Distant", "Deepest", "Distant from the Edge"]] : []);
// the lanes with Terrain: what each draws. U = { card(g, tags), tok, F, me, sel, badge }
function terrUnit(x, U) {
  if (x.members) return U.card(x, "");
  if (x.size === "Tiny") {
    const g = ENC.groups.find(y => y.at === x.id),
      tags = terrList().filter(T => T.size === "Tiny" && (T === x || T.at === x.id)).map(terrChip).join(""); // prettier-ignore
    return g ? U.card(g, tags) : `<div class="pgc tlone">${tags}<div class="tiny muted">Nobody Near it</div></div>`;
  }
  const T = x,
    zone = (g, m) => {
      const d = terrDep(g, T);
      return d !== "Near" ? d : terrOcc(tabOf(m), T) ? "in" : "out";
    },
    // groups drawn in T itself (not in a smaller Terrain's own card)
    G = ENC.groups.filter(g => terrChain(g).find(y => y !== g && y.size !== "Tiny") === T),
    kids = terrList().filter(y => y.at === T.id && y.size !== "Tiny"),
    lone = terrList().filter(y => y.size === "Tiny" && terrChain(y).slice(1).find(z => z.size !== "Tiny") === T && !ENC.groups.some(g => relOf(g, y) === "Near")); // prettier-ignore
  const row = ([z, lab, sub]) => {
    const cl = G.map(g => {
      const M = g.members.filter(m => tabOf(m) && zone(g, m) === z);
      if (!M.length) return "";
      const tags = terrList().filter(y => y.size === "Tiny" && relOf(g, y) === "Near").map(terrChip).join(""), // prettier-ignore
        v = T.id + "|" + z + "|" + g.id,
        first = !g.members.some(m => zone(g, m) === "out") || z === "out";
      return `<div class="tcl${g === U.F ? " focus" : ""}" data-pterr="${v}" ${U.sel ? `data-a="bEncTap" data-k="pterr" data-v="${v}"` : ""}><span class="tiny muted">${esc(groupLabel(g))}${g === U.me ? " · you" : ""}${g !== U.F ? " · " + relOf(U.F, g) : ""}</span>${M.map(m => U.tok(tabOf(m))).join("")}${first ? tags + bPileStrip(g) + (g === U.me ? takeCardHTML() : "") : ""}</div>`;
    }).join("");
    const nest = kids.concat(lone).filter(y => (y.dep && y.dep !== "Near" ? y.dep : y.in ? "in" : "out") === z).map(y => terrUnit(y, U)).join(""), // prettier-ignore
      v = T.id + "|" + z;
    return `<div class="tz ${z}${U.sel ? " ptarget" : ""}" data-pterr="${v}" ${U.sel ? `data-a="bEncTap" data-k="pterr" data-v="${v}"` : ""}><span class="tzl"><b>${lab}</b> <span class="muted">${sub}</span>${U.badge({ pterr: v })}</span><div class="tzc">${cl}${nest}</div></div>`;
  };
  return `<div class="tcard" style="--tc:${TERR_CAT[T.cat].color}"><div class="thd"><i></i><b>${esc(T.name)}</b><span class="chip">${esc(terrKind(T))}</span><span class="chip">${esc(T.type)}</span>${T.hpMax ? `<span class="chip">${T.hp ?? T.hpMax}/${T.hpMax} HP</span>` : ""}<button class="sm" data-a="terrEdit" data-id="${T.id}">Edit</button></div>
    ${terrTexts(T).length ? `<div class="tfx">Inside: ${esc(terrTexts(T).join(" · "))}</div>` : ""}${terrZones(T).map(row).join("")}${terrPenTxt(T) ? `<div class="tfx">${terrPenTxt(T)}</div>` : ""}</div>`;
}
// s dropped (or tapped) onto a part of a Terrain card: "Terrain|zone|group"
function terrDropAt(s, v) {
  const [id, z, gid] = v.split("|"),
    T = terrBy(id),
    g = groupOf(s),
    tg = gid && ENC.groups.find(x => x.id === gid);
  if (!T || !g) return null;
  const d = terrDep(g, T),
    want = z === "out" || z === "in" ? "Near" : z,
    occ = terrOcc(s, T),
    join = !!tg && tg !== g,
    here = d === want && !join,
    from = join ? relOf(g, tg) : d || relOf(g, T);
  return { T, z, tg: join ? tg : null, d, want, occ, here, cost: here || from === want ? (join ? MOVE_COST[from + ">Near"] | 0 : 0) : MOVE_COST[from + ">" + (join ? "Near" : want)] || 0 }; // prettier-ignore
}
function terrDropLabel(s, v, free) {
  const P = terrDropAt(s, v);
  if (!P) return "";
  if (P.here && (P.z === "out" ? !P.occ : P.occ)) return "already here";
  if (free) return "place · free";
  if (!P.d && P.want !== "Near") return "Near the Edge first";
  const w = terrHeld(s);
  if (w) return "⚠ " + w;
  return (P.z === "out" ? (P.occ ? "Leave" : "Near") : P.z === "in" ? (P.occ ? "to the Edge" : "Enter") : P.z) + " · " + P.cost + " AP" + (s.cur.ap < P.cost ? " (has " + s.cur.ap + ")" : ""); // prettier-ignore
}
async function terrDrop(s, v, free) {
  const P = terrDropAt(s, v);
  if (!P || (P.here && (P.z === "out" ? !P.occ : P.occ))) return;
  const { T, z, tg, want } = P;
  if (free) {
    if (tg) placeIn0(s, tg.id);
    else if (!P.here) terrPutAt(splitOff(s), T, want);
    encNormalize();
    if (z === "out") delete ENC.occ[TAB_ID(s)];
    else (ENC.occ = ENC.occ || {})[TAB_ID(s)] = T.id;
    encNormalize();
    terrLog(
      s,
      "Placed (Free Move)",
      (z === "out" ? "Near the Edge of " : "in ") + T.name + (want !== "Near" ? ", " + want + " from its Edge" : "")
    );
    return commit();
  }
  if (!P.d && want !== "Near")
    return note(tabName(s) + " must be Near " + T.name + " and Occupy it before going further in.");
  if (want !== "Near" && !P.occ && !terrEnter(s, T)) return;
  if (!P.here) await moveTo(s, tg || T, tg ? "Near" : want);
  if (terrDep(groupOf(s), T) === "Near" && want === "Near") {
    if (z === "in" && !terrOcc(s, T)) terrEnter(s, T);
    if (z === "out" && terrOcc(s, T)) terrLeave(s);
  }
  commit();
}
// ---- the card under a character's name: the Terrain that reaches them, or one they could Occupy
function terrMeHTML(st) {
  if (!terrOn() || !TABS.includes(st)) return "";
  const T = terrIn(st),
    g = groupOf(st),
    A = terrOf(st),
    near = terrNear(st),
    ig = terrIgnore(st);
  if (!T && !A && !near.length) return "";
  const X = T || A || near[0],
    d = T ? terrDep(g, T) : "",
    i = TERR_R.indexOf(d),
    btn = (a, id, lab, pri, x) => `<button class="sm${pri ? " primary" : ""}" data-a="${a}" data-id="${id}" ${x || ""}>${esc(lab)}</button>`, // prettier-ignore
    B = [];
  if (T && d === "Near")
    B.push(
      btn(
        "terrLeave",
        T.id,
        terrStuck(st) ? "Climb out (a whole Turn)" : "Leave",
        !terrHeld(st),
        terrHeld(st) ? `disabled title="${esc(terrHeld(st))}"` : ""
      )
    );
  if (T && i > 0) B.push(btn("terrGo", T.id, "Toward the Edge (1 AP)", 1, `data-to="${TERR_R[i - 1]}"`));
  if (T && i < TERR_MAX[T.size]) B.push(btn("terrGo", T.id, "Go deeper (1 AP)", 0, `data-to="${TERR_R[i + 1]}"`));
  if (terrDiveIn(st)) {
    const w = terrDiveWhy(st);
    B.push(btn("terrDive", X.id, "Dive" + (w ? " (" + w + ")" : ": Stealth, 2 Turns"), 0, w ? "disabled" : ""));
  }
  if (fxFlag(st, "canopy")) B.push(btn("terrDown", X.id, "Climb down", 1));
  else if (terrType(st, "Tall Canopy")) B.push(btn("terrClimb", X.id, "Climb the Canopy (1 AP)", 0));
  if (terrType(st, "Overgrown") && !fxFlag(st, "terrDive"))
    B.push(
      btn(
        "terrHide",
        X.id,
        "Hide: Stealth" + (st.cur.grown ? " (used)" : ""),
        0,
        st.cur.grown || !inBattle() ? "disabled" : ""
      )
    );
  if (terrHas(terrFx(st), "Edible") && inBattle() && !st.cur.ate)
    B.push(btn("terrEat", "mm", "Eat: Mana (2 AP)", 0), btn("terrEat", "hp", "Eat: HP (2 AP)", 0));
  if (fxFlag(st, "iceT"))
    B.push(btn("terrIceEsc", X.id, "Break free: Escape Roll vs " + fxFlag(st, "iceT").flags.iceStr, 1));
  near.forEach(N => B.push(btn("terrEnter", N.id, "Enter " + N.name, !T)));
  const act = A
    ? (ig[0] === "all"
        ? ["ignored: " + ig[1]]
        : terrModTxt(terrMods(st)).concat(ig[0] ? ["roll modifiers ignored: " + ig[1]] : [], terrOpts(A).map(o => o.txt))) // prettier-ignore
        .filter(Boolean)
    : [];
  if (st.cur.unstab) act.push("their next Evasion Roll is Disabled (Unstable)");
  const pen = T && TERR_PEN[i] ? "−" + -TERR_PEN[i] + " Offensive to and from anyone neither in nor Near it" : "";
  const head = T
    ? `<b>In ${esc(T.name)}</b> · ${i > 0 ? d + " from the Edge" : "by the Edge"} · ${esc(T.type)}`
    : A
      ? `<b>${esc(A.name)}</b> · ${A.size === "Tiny" ? "Near" : A.size} · ${esc(A.type)}${near.length ? " · at the Edge of " + esc(near.map(N => N.name).join(", ")) : ""}`
      : `At the Edge of <b>${esc(near.map(N => N.name).join(", "))}</b>`;
  return `<div class="tme" style="--tc:${TERR_CAT[X.cat].color}"><div>${head}</div>${act.length || pen ? `<div>${esc(act.concat(pen || []).join(" · "))}</div>` : ""}${B.length ? `<div class="flex">${B.join("")}</div>` : ""}</div>`;
}
// ---- the Add / Edit dialog: only what the rules allow for the Category and Size can be picked
let TERR_D = null;
const terrTypes = d => Object.entries(TERR_CAT[d.cat].types).filter(([, o]) => !o.sizes || o.sizes.includes(d.size)).map(x => x[0]); // prettier-ignore
const terrProps = d => Object.entries(TERR_CAT[d.cat].props).filter(([, o]) => (!o.sizes || o.sizes.includes(d.size)) && (!o.types || o.types.includes(d.type))).map(x => x[0]); // prettier-ignore
// Entrances (Choose One | Medium or Massive Terrain Only)
const terrEnts = d => (["Medium", "Massive"].includes(d.size) ? Object.keys(TERR_CAT[d.cat].ents || {}) : []);
function terrFit(d) {
  if (!terrTypes(d).includes(d.type)) d.type = terrTypes(d)[0];
  d.props = (d.props || []).filter(p => terrProps(d).includes(p));
  if (!terrEnts(d).includes(d.ent)) d.ent = "";
}
const terrHpWanted = d => terrOpts(d).some(o => o.hp);
function terrWheres(d) {
  const T = terrBy(d.id),
    L = T ? [["", "where it is now"]] : [];
  ENC.groups.forEach(g => {
    if (T && terrChain(g).includes(T)) return;
    const n = groupLabel(g) + " (" + g.members.map(m => tabName(tabOf(m))).join(", ") + ")";
    L.push(["far|" + g.id, "Far from " + n], ["near|" + g.id, "Near " + n], ["distant|" + g.id, "Distant from " + n]);
  });
  terrList().forEach(P => {
    if (P === T || P.size === "All-Encompassing" || terrRank(P) <= terrRank(d) || (T && terrChain(P).includes(T)))
      return;
    TERR_R.slice(0, TERR_MAX[P.size] + 1).forEach(r => L.push(["in|" + P.id + "|" + r, "Inside " + P.name + (r === "Near" ? ", by the Edge" : ", " + r + " from the Edge")])); // prettier-ignore
  });
  return L;
}
function terrDlg() {
  const d = TERR_D,
    m = $("#modal");
  terrFit(d);
  const seg = (k, L, on) => `<div class="tseg">${L.map(x => `<button data-a="terrSet" data-k="${k}" data-v="${esc(x)}" aria-pressed="${on(x)}" class="${on(x) ? "on" : ""}">${esc(x)}</button>`).join("")}</div>`, // prettier-ignore
    row = (l, h) => `<div class="tdr"><div class="tiny muted">${l}</div>${h}</div>`,
    W = terrWheres(d),
    P = terrProps(d),
    tx = terrTexts(d);
  if (!W.some(w => w[0] === d.where)) d.where = (W[0] || [""])[0];
  m.innerHTML = `<div class="box tdlg" role="dialog" aria-modal="true" aria-label="${d.id ? "Edit" : "Add"} Terrain"><h3 class="bdisp">${d.id ? "Edit" : "Add"} Terrain</h3>${row(
    "Category",
    seg("cat", Object.keys(TERR_CAT), x => x === d.cat)
  )}${row("Name", `<input id="terrName" value="${esc(d.name || "")}" placeholder="${esc(d.type)}">`)}${row(
    "Size",
    seg("size", TERR_SIZES, x => x === d.size)
  )}${row(
    TERR_CAT[d.cat].kind,
    seg("type", terrTypes(d), x => x === d.type)
  )}${
    P.length
      ? row(
          "Special Properties",
          seg("prop", P, x => d.props.includes(x))
        )
      : ""
  }${
    terrEnts(d).length
      ? row(
          "Entrances",
          seg("ent", terrEnts(d), x => x === d.ent)
        )
      : ""
  }${terrHpWanted(d) ? row("HP (decided by the GM)", `<input id="terrHp" type="number" min="1" value="${d.hpMax || 20}">`) : ""}${d.size === "All-Encompassing" ? "" : row("Where", `<select id="terrWhere">${W.map(([v, l]) => `<option value="${v}" ${v === d.where ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`)}
    <div class="tprev"><b>What it does</b><div>${d.size === "Tiny" ? "Anyone Near it" : d.size === "All-Encompassing" ? "Everyone not in another Terrain" : "Anyone Occupying it"}: ${esc(tx.join(" · ") || "no Effect")}</div>${terrPenTxt(d) ? `<div>${terrPenTxt(d)}</div>` : ""}</div>
    <div class="flex tdb">${d.id ? `<button class="danger" data-a="terrDel">Remove</button>` : ""}<button data-a="terrCancel" style="margin-left:auto">Cancel</button><button class="primary" data-a="terrOk">${d.id ? "Save" : "Add"}</button></div></div>`;
  m.hidden = false;
}
const terrRead = () => {
  const v = id => (document.querySelector(id) || {}).value;
  if (v("#terrName") !== undefined) TERR_D.name = v("#terrName");
  if (v("#terrHp") !== undefined) TERR_D.hpMax = Math.max(1, v("#terrHp") | 0);
  if (v("#terrWhere") !== undefined) TERR_D.where = v("#terrWhere");
};
const terrClose = () => {
  TERR_D = null;
  const m = $("#modal");
  m.hidden = true;
  m.innerHTML = "";
};
// a draft saved: why not, or ""
function terrSave(d) {
  terrFit(d);
  const f = {
    cat: d.cat,
    name: (d.name || "").trim() || d.type,
    size: d.size,
    type: d.type,
    props: d.props.slice(),
    ent: d.ent || ""
  };
  if (terrHpWanted(d)) f.hpMax = Math.max(1, d.hpMax | 0 || 20);
  const T = terrBy(d.id);
  if (!T) return terrAdd(Object.assign(f, f.hpMax ? { hp: f.hpMax } : {}), d.where);
  const r = TERR_SIZES.indexOf(d.size);
  if (
    (T.at && terrRank(terrBy(T.at)) <= r && T.in) ||
    (r < 4 && terrList().some(x => x.at === T.id && x.in && terrRank(x) >= r))
  )
    return "A Terrain can only be placed inside a bigger one.";
  if (r === 4 && T.size !== d.size && terrList().some(x => x.at === T.id || ENC.groups.some(g => g.at === T.id)))
    return "Someone or something is at " + T.name + ": remove it and add the All-Encompassing one.";
  const old = Object.assign({}, T);
  if (T.type !== f.type) {
    delete T.was;
    terrThaw(T);
  }
  Object.assign(T, f);
  if (f.hpMax) T.hp = Math.min(f.hpMax, old.hpMax === f.hpMax ? (old.hp ?? f.hpMax) : f.hpMax);
  else ["hp", "hpMax"].forEach(k => delete T[k]);
  const why = d.where || r === 4 ? terrPlace(T, d.where) : "";
  if (why) Object.assign(T, old);
  encNormalize();
  return why;
}
const TERR_ACT = {
  terrNew() {
    const g = groupOf(ST);
    TERR_D = { cat: "Water", size: "Medium", type: "", props: [], where: g ? "far|" + g.id : "" };
    terrDlg();
  },
  terrEdit(el) {
    const T = terrBy(el.dataset.id);
    if (!T) return;
    TERR_D = Object.assign(JSON.parse(JSON.stringify(T)), { where: "" });
    terrDlg();
  },
  terrSet(el) {
    if (!TERR_D) return;
    terrRead();
    const { k, v } = el.dataset,
      d = TERR_D;
    if (k === "ent" && d.ent === v) d.ent = "";
    else if (k === "prop") d.props = d.props.includes(v) ? d.props.filter(x => x !== v) : d.props.concat(v);
    else d[k] = v;
    terrDlg();
  },
  terrCancel() {
    terrClose();
  },
  async terrOk() {
    if (!TERR_D) return;
    terrRead();
    const d = TERR_D,
      why = terrSave(d);
    if (why) {
      await note(why);
      TERR_D = d;
      return terrDlg();
    }
    log("Terrain", (d.id ? "Changed: " : "Added: ") + ((d.name || "").trim() || d.type) + " (" + terrKind(d) + ")");
    terrClose();
    commit();
  },
  terrDel() {
    const T = TERR_D && terrBy(TERR_D.id);
    if (!T) return;
    terrRemove(T);
    log("Terrain", "Removed: " + T.name);
    terrClose();
    commit();
  },
  terrEnter(el) {
    const T = terrBy(el.dataset.id);
    if (T) terrEnter(ST, T);
    commit();
  },
  terrLeave() {
    terrLeave(ST);
    commit();
  },
  terrGo(el) {
    const T = terrBy(el.dataset.id);
    if (T) return moveTo(ST, T, el.dataset.to);
  }
};
// Zoom! hosts what Terrain does to everyone
REG("Zoom!", {
  order: 30,
  orders: { "always.turnStart": 5 },
  rules: { freeMove: "legs" },
  always: {
    mods: st => (terrOn() ? terrMods(st) : []),
    sync: st => terrSync(st),
    afterRoll(st, L) {
      if (!terrOn()) return;
      if (st.roll.terrE) {
        const F = terrWayNow("Freeze"),
          M = terrWayNow("Melt"),
          x = F ? terrFreeze(F, L.total | 0) : M ? terrMelt(M) : "";
        if (x) terrLog(st, "Terrain", x);
        st.roll.terrE = "";
      }
      terrRolled(st, L);
    },
    turnStart(st, notes) {
      const e = fxNamed(st, "Tripped");
      if (e) removeEffect(st, e.id);
      if (!st.cur.tripT) return;
      delete st.cur.tripT;
      addEffect(st, {
        name: "Tripped",
        src: "Terrain",
        dis: ["EVA"].concat(OFFR),
        flags: { noMove: 1, battleOnly: 1 },
        note: "Fell over on the Ice: Offensive Rolls, Evasion and Changing Position Without Magic Disabled this Turn"
      });
      notes.push("Trip: fell over on the Ice, no Offensive Rolls, Evasion or moving this Turn");
    },
    battleEnd(st) {
      ["tripT", "diveT", "diveNeg", "iceEsc", "climb", "unstab", "grown", "ate"].forEach(k => delete st.cur[k]);
    },
    // Unstable: a bottom 20% Evasion Roll Disables Evasion on the next one
    defendResult(st, win, p, k, L) {
      if (k !== "EVA" || !terrOn()) return win;
      if (st.cur.unstab) {
        delete st.cur.unstab;
        terrLog(st, "Unstable", "Evasion Disabled for this Roll");
        return false;
      }
      if (L && L.bot && terrType(st, "Unstable")) {
        st.cur.unstab = 1;
        terrLog(st, "Unstable", "a bottom 20% Evasion Roll: Evasion Disabled on their next one");
      }
      return win;
    },
    // Terrain with HP: whoever is at it can have it Targeted instead of them
    itemTargets: t =>
      !terrOn()
        ? []
        : [...new Set([terrOf(t), terrIn(t)].concat(terrNear(t)))]
            .filter(T => T && T.hpMax)
            .map(T => ({
              id: "terr:" + T.id,
              label: T.name + " (" + T.hp + "/" + T.hpMax + " HP) · Terrain",
              pen: 0,
              dropped: true
            })),
    itemTargetHit(st, p) {
      const m = String((p.item || {}).id || "").match(/^terr:(.*)$/);
      if (!m) return;
      const T = terrBy(m[1]);
      if (!T) return (p.item.name || "The Terrain") + " is already gone";
      if (p.type !== "ATT" && p.type !== "SPELL") return T.name + ": no effect";
      return terrHurt(T, p.dmg | 0);
    },
    rollUI: () => terrRollUI(),
    actGate(st) {
      const s = curSR();
      return s && s.trap && (s.trapName || s.name) === "Rune Trap" ? terrNoTrap(st) || undefined : undefined;
    },
    // Nympha Near or in Water: the Cost by its Depth, the Damage by its Size
    manaCost(st, c, c0, spell) {
      const T = spell !== false && terrOn() && isSpellRoll() && terrElems().includes("Nympha") && terrNym(st);
      return T && NYM_COST[T.type] !== undefined ? fl(c * NYM_COST[T.type]) : c;
    },
    send(st, P, t) {
      if (!terrOn()) return;
      const V = terrLess(st, P.imbue || []);
      if (V) {
        P.dmg = fl((P.dmg | 0) / 2);
        if (P.dmgPot) P.dmgPot = fl(P.dmgPot / 2);
        P.label += " (" + V + ")";
      }
      terrCover(st, P, t);
      if (!isSpellRoll()) return;
      const I = P.imbue || [],
        E = terrElec(),
        N = I.some(n => elemOf(n) === "Nympha") && terrNym(st);
      if (N && terrRank(N)) {
        P.dmg = (P.dmg | 0) * (terrRank(N) + 1);
        P.label += " (" + N.name + ": Damage ×" + (terrRank(N) + 1) + ")";
      }
      if (!E) return;
      if (I.includes("Fulgur: Pure")) {
        P.dmg = (P.dmg | 0) * 2;
        P.multiParts = computeFor(t).parts.map(x => x.n);
      }
      if (I.includes("Fulgur: Corrupted")) P.elecAll = 1;
      P.label += " (electrified Water)";
    }
  },
  prompts: {
    terrForce(arg) {
      const [u, id, name] = arg.split("|"),
        t = tabOf(u),
        T = terrBy(id);
      if (t && T && !terrOcc(t, T)) terrForceIn(t, T, name);
    }
  }
});
// ======================= WATER =======================
const terrWater = T => !!T && T.cat === "Water";
const terrIce = T => terrWater(T) && T.type === "Ice";
// whoever a Terrain reaches by where they are: inside it, Near a Tiny one, everyone in no other for an All-Encompassing one
const terrThose = T =>
  TABS.filter(t =>
    T.size === "All-Encompassing"
      ? terrOf(t) === T
      : T.size === "Tiny"
        ? !!groupOf(t) && relOf(groupOf(t), T) === "Near"
        : terrOcc(t, T)
  );
// Splash, Dive and Trip: who can Ignore them
const terrSkips = (st, L) => L.some(n => hasName(st, n));
const SPLASH_SKIP = ["Amorphous Blob", "Lead Weight", "Dedicated Warrior", "Shinobi No Jutsu"];
// "Triggered if they Roll within the Bottom Twenty Percent of their Dice": Splash (Offensive or Evasion, Near the Water) and Trip
// (Attack or Evasion, on the Ice)
function terrRolled(st, L) {
  const k = L.key || (/^SPELL:/.test(st.roll.type || "") ? "ATT" : st.roll.type);
  if (!terrOn() || !L.bot || !(OFFR.includes(k) || k === "EVA") || !TABS.includes(st)) return;
  if (terrIgnore(st)[0] === "all" || terrSkips(st, SPLASH_SKIP)) return;
  const A = terrOf(st);
  if (terrHas(A, "Trip") && (k === "ATT" || k === "EVA")) {
    st.cur.tripT = 1;
    terrLog(
      st,
      "Trip",
      "fell over on " + A.name + ": Offensive, Evasion and Changing Position Disabled on their Next Turn"
    );
  }
  const S = terrNear(st).find(T => terrHas(T, "Splash"));
  if (S) {
    terrPutIn(st, S);
    if (terrHas(S, "Hard Climb")) st.cur.climb = S.id;
    terrLog(st, "Splash", "a bottom 20% Roll: falls into " + S.name);
  }
}
// a Water Terrain by Elemental: the Spell Tier needed is its Size
const terrTierOk = T => tierN(spellTierNow()) >= terrRank(T);
const terrElems = () => {
  const act = imbueActionKey("ATT");
  return [...new Set(imbuedOn(act).concat(ST.roll.imbue || []))].map(elemOf);
};
// what the Combat Spell being made could do to each Water Terrain: [[Terrain, "Electrify" / "Freeze" / "Melt", Tier needed or ""]]
function terrWays() {
  if (!terrOn() || !isSpellRoll()) return [];
  const E = terrElems(),
    out = [];
  terrList()
    .filter(terrWater)
    .forEach(T => {
      const need = terrTierOk(T) ? "" : TIERS5[terrRank(T)];
      if (E.includes("Fulgur") && !terrIce(T) && rollMode() === "single") out.push([T, "Electrify", need]);
      if (E.includes("Glacialis") && !terrIce(T)) out.push([T, "Freeze", need]);
      if (E.includes("Incendium") && terrIce(T)) out.push([T, "Melt", need]);
    });
  return out;
}
const terrWayNow = k => (terrWays().find(([T, w, need]) => !need && w === k && ST.roll.terrE === w + "|" + T.id) || [])[0] || null; // prettier-ignore
// Fulgur: a Single-Target Spell at everyone inside (encounter.js rollTargetsAll)
function terrElec() {
  if (!ST.roll || !/^Electrify/.test(ST.roll.terrE || "")) return null;
  const T = terrWayNow("Electrify"),
    v = ST.roll.vs && tabOf(ST.roll.vs),
    L = T ? terrThose(T) : [];
  return T && L.length && (!v || L.includes(v)) ? L : null;
}
function terrRollUI() {
  const W = terrWays();
  if (!W.length) return "";
  return `<div><label>Water</label>${sel("roll.terrE", [["", "leave it alone"]].concat(W.map(([T, w, need]) => [w + "|" + T.id, w + " " + T.name + (need ? " (needs a " + need + " Spell)" : w === "Electrify" ? " (hits everyone in it)" : "")])), ST.roll.terrE || "")}</div>`; // prettier-ignore
}
// frozen with someone inside: stuck, by the Depth before it froze
const ICE_STUCK = {
  Shallow: { mods: { "EVA/": 2 }, dis: [], txt: "Evasion Halved" },
  "Somewhat Shallow": { mods: {}, dis: ["EVA"], txt: "Evasion Disabled" },
  "Somewhat Deep": { mods: { "OFF/": 2 }, dis: ["EVA"], txt: "Offensive Rolls Halved, Evasion Disabled" },
  Deep: {
    mods: {},
    dis: ["EVA"].concat(["ATT", "GRA", "LEW", "VIO", "CUR"]),
    txt: "Offensive Rolls and Evasion Disabled"
  }
};
function terrFreeze(T, str) {
  const who = T.size === "Tiny" ? [] : terrThose(T).filter(t => terrIgnore(t)[0] !== "all"),
    was = T.type;
  T.was = { type: T.type, props: T.props };
  T.type = "Ice";
  T.props = ["Slippery", "Trip"];
  const D = ICE_STUCK[was];
  who.forEach(t =>
    addEffect(t, {
      name: "Frozen In",
      src: T.name,
      unique: 1,
      mods: Object.assign({}, D.mods),
      dis: D.dis.slice(),
      flags: { noMove: 1, iceT: T.id, iceStr: str },
      note: D.txt + "; can't Change Position Without Magic; an Escape Roll of " + str + " frees them"
    })
  );
  return (
    T.name +
    " froze into Ice" +
    (who.length ? ": " + who.map(tabName).join(", ") + " stuck (Escape Roll " + str + ")" : "")
  );
}
const terrThaw = T => TABS.forEach(t => fxList(t).filter(e => e.flags && e.flags.iceT === T.id).forEach(e => removeEffect(t, e.id))); // prettier-ignore
function terrMelt(T) {
  const w = T.was || { type: "Shallow", props: [] };
  T.type = w.type;
  T.props = w.props;
  delete T.was;
  terrThaw(T);
  return T.name + " melted into Water (" + T.type + ")";
}
function terrIceEsc(st) {
  const e = fxFlag(st, "iceT");
  if (!e) return;
  if (inBattle() && st.cur.iceEsc === st.cur.turn) return note("Escape can be Rolled Once per Turn.");
  st.cur.iceEsc = st.cur.turn;
  const r = escapeRoll();
  if (r == null) return;
  if (r >= e.flags.iceStr) removeEffect(st, e.id);
  log(
    "Frozen In",
    "Escape Roll " + r + " vs " + e.flags.iceStr + ": " + (r >= e.flags.iceStr ? "free" : "still stuck")
  );
}
// Nympha: the best Water Terrain st Occupies or is Near (none of it with Ice)
function terrNym(st) {
  if (!terrOn() || !TABS.includes(st) || terrIgnore(st)[0] === "all") return null;
  const o = terrIn(st);
  if (o) return terrWater(o) && !terrIce(o) ? o : null;
  const L = terrNear(st)
    .concat(terrOf(st) || [])
    .filter(T => terrWater(T) && !terrIce(T));
  return L.sort((a, b) => terrRank(b) - terrRank(a))[0] || null;
}
const NYM_COST = { "Somewhat Shallow": 0.5, "Somewhat Deep": 0.25, Deep: 0 };
// Dive: Stealth in the Water, 2 Turns, again 3 Turns after it ended (no limit on the 2 Turns for some). cur.diveT: the Turn it
// ended, -1 while hidden
const terrDiveIn = st => {
  const T = terrFx(st);
  return terrHas(T, "Dive") ? T : null;
};
function terrDiveWhy(st) {
  if (fxFlag(st, "terrDive")) return "already hidden";
  if (fxFlag(st, "glow") || fxFlag(st, "gleamed")) return "can't hide (Glow / Gleam)";
  const n = st.cur.diveT == null ? 0 : st.cur.diveT < 0 ? 3 : st.cur.diveT + 3 - (st.cur.turn | 0);
  return n > 0 ? "again in " + n + " Turn" + (n > 1 ? "s" : "") : "";
}
function terrHide(st, name, T, turns) {
  addEffect(
    st,
    Object.assign(
      {
        name,
        src: T.name,
        unique: 1,
        flags: { stealth: 1, endOnAttack: 1, endOnHit: 1, freeMove: 1, battleOnly: 1, terrDive: T.id },
        note:
          "Stealth: Opponents use d10 for Offensive and Evasion against them; ends when hit, after an Offensive Roll or out of " +
          T.name
      },
      turns ? { turns } : {}
    )
  );
}
function terrDive(st) {
  const T = terrDiveIn(st),
    w = T ? terrDiveWhy(st) : "not in Water they can Dive in";
  if (w) return note("Dive: " + w + ".");
  terrHide(st, "Dive", T, terrSkips(st, ["Amorphous Blob", "Undead"]) ? 0 : 2);
  st.cur.diveT = -1;
  if (hasName(st, "Feather Weight")) st.cur.diveNeg = T.id; // its negative roll modifiers reach them until they Leave
  terrLog(st, "Dive", "hides in " + T.name);
}
// every commit: hidden or marked by a Terrain they are no longer in; stuck in Ice that is gone
function terrSync(st) {
  if (!st.cur || !st.temps) return;
  const T = terrOf(st),
    id = (T || {}).id;
  if (st.cur.diveNeg && st.cur.diveNeg !== id) delete st.cur.diveNeg;
  if (st.cur.climb && !(terrIn(st) && terrOcc(st, terrBy(st.cur.climb) || {}))) delete st.cur.climb;
  if (st.cur.unstab && !terrType(st, "Unstable")) delete st.cur.unstab;
  if (terrHas(terrFx(st), "Noise Pollution")) st.cur.noNoise = 1;
  else delete st.cur.noNoise;
  terrPit(st);
  st.temps.filter(e => e.flags && e.flags.canopy && e.flags.canopy !== id).forEach(e => removeEffect(st, e.id));
  st.temps.filter(e => e.flags && ((e.flags.terrDive && e.flags.terrDive !== id) || (e.flags.iceT && !terrIce(terrBy(e.flags.iceT))))).forEach(e => removeEffect(st, e.id)); // prettier-ignore
  if (st.cur.diveT < 0 && !terrDiving(st)) st.cur.diveT = st.cur.turn | 0;
}
// the traps Water (Somewhat Deep, Deep) has no use for: why, or ""
const terrNoTrap = st => {
  const T = terrFx(st);
  return T && terrOpts(T).some(o => o.noTrap)
    ? T.name + " (" + T.type + "): Rune Traps, Gooey Traps, Devious Traps and Caltrops cannot be used"
    : "";
};
// something Dropped where it Sinks Below: 1 more AP to retrieve
const terrSunk = st => {
  const T = terrFx(st);
  return !!T && terrOpts(T).some(o => o.sunk);
};
Object.assign(TERR_ACT, {
  terrDive() {
    terrDive(ST);
    commit();
  },
  terrIceEsc() {
    terrIceEsc(ST);
    commit();
  }
});
// ======================= LAND, VEGETATION, ARTIFICIAL =======================
const TERR_PIT = { Small: 5, Medium: 20, Massive: 60 };
// st's Terrain when it is of that Type (null while they ignore everything)
const terrType = (st, y) => {
  const T = terrFx(st);
  return T && T.type === y ? T : null;
};
// Pit: whoever comes to Occupy it takes Physical Damage to All Body Parts, once per fall (cur.pit: the one they are in)
function terrPit(st) {
  const T = terrIn(st),
    id = T && T.type === "Pit" ? T.id : "";
  if ((st.cur.pit || "") === id) return;
  if (!id) return void delete st.cur.pit;
  st.cur.pit = id;
  if (terrIgnore(st)[0] === "all") return;
  const c = computeFor(st),
    d = TERR_PIT[T.size] | 0;
  c.parts.forEach(p => (st.hp[p.n] = Math.max(0, c.hpOf(p.n) - d)));
  terrLog(st, "Pit", "falls into " + T.name + ": −" + d + " HP to every Body Part");
}
// Concentrated Miasma / Holiness: why this Imbued roll is halved, or ""
function terrLess(st, L) {
  const T = terrFx(st),
    o = T && terrOpts(T).find(x => x.less && L.some(n => elemOf(n) === x.less));
  return o ? T.name + ": " + o.less + " halved" : "";
}
// a roll's factors that go by the action, not by the roll: [[×, ÷, why]] (actions.js)
function terrRollX(st, key, spell) {
  if (!terrOn() || !TABS.includes(st)) return [];
  const T = terrFx(st),
    ig = terrIgnore(st)[0],
    v = key && terrLess(st, activeImbues(key)),
    out = v ? [[0, 2, v]] : [];
  if (T && !ig && spell && key !== "BAR" && terrHas(T, "Magical"))
    out.push([terrMod(st, "ATT*", 2)[1], 0, T.name + " (Terrain: Magical)"]);
  return out;
}
// Rock Formation, Tree, Urban Obstruction: a Far or Distant Opponent's Attack hits it instead of whoever is Near it
function terrCover(st, P, t) {
  if (!["ATT", "SPELL"].includes(P.type) || !t || !TABS.includes(t) || isAlly(st, t)) return;
  if (!["Far", "Distant"].includes(rangeBetween(st, t))) return;
  const T = terrFx(t);
  if (!T || !T.hpMax || !terrOpts(T).some(o => o.cover)) return;
  P.item = { id: "terr:" + T.id, name: T.name, dropped: true };
  P.itemsMore = null;
  P.cloth = null;
  P.multiParts = null;
  P.def = [];
  P.label += " (hits " + T.name + " instead)";
}
// a roll at a Terrain (its HP), not at an Item
const terrItem = p => !!p.item && /^terr:/.test(p.item.id || "");
function terrHurt(T, d) {
  T.hp = Math.max(0, (T.hp ?? T.hpMax) - d);
  const s = T.name + " −" + d + " HP (" + T.hp + "/" + T.hpMax + ")";
  if (T.hp > 0) return s;
  terrRemove(T);
  return s + " · Destroyed";
}
// Tentacle Maw (engine.js: the AP the Tentacles give, once more)
const terrMaw = st => terrOn() && TABS.includes(st) && terrHas(terrFx(st), "Tentacle Maw");
// Buried Surprise: a Trap's Rolls doubled; Caltrops have none, so avoiding them takes 100 instead of 70 (trackers.js placeTrap, Devious Trap's acts)
const terrBuried = st => (terrOn() && terrHas(terrFx(st), "Buried Surprise") ? 2 : 1);
// Lost: an attempt to move to Near only works on a 1 of a 2 Sided Dice
const terrLost = st => terrOn() && terrHas(terrFx(st), "Lost") && rnd(2) !== 1;
// Tall Canopy: Far from Everyone, Attack doubled (positions.js rangeBetween)
const terrCanopy = (a, b) => terrOn() && !!(fxFlag(a, "canopy") || fxFlag(b, "canopy"));
function terrClimb(st) {
  const T = terrType(st, "Tall Canopy"),
    w = terrHeld(st);
  if (!T || fxFlag(st, "canopy")) return;
  if (w) return note(tabName(st) + ": " + w + ".");
  if (inBattle()) {
    if ((st.cur.ap | 0) < 1) return note("Climbing the Canopy needs 1 AP.");
    st.cur.ap--;
  }
  const g = groupOf(st);
  addEffect(st, {
    name: "Up in the Canopy",
    src: T.name,
    unique: 1,
    mods: { "ATT*": 2 },
    flags: { canopy: T.id, from: g && g.members.length > 1 ? g.id : "" },
    note: "Far from Everyone, Attack doubled; climbing down costs no AP"
  });
  const at = g.at,
    dep = g.dep,
    occ = (ENC.occ || {})[TAB_ID(st)],
    n = splitOff(st);
  if (at) Object.assign(n, { at, dep: dep || "Near" }); // still at the same Terrain
  if (occ) ENC.occ[TAB_ID(st)] = occ;
  encNormalize();
  terrLog(st, "Tall Canopy", "climbs up: Far from Everyone, Attack doubled");
}
function terrDown(st) {
  const e = fxFlag(st, "canopy"),
    g = e && ENC.groups.find(x => x.id === e.flags.from);
  if (!e) return;
  removeEffect(st, e.id);
  if (g && g !== groupOf(st)) {
    const o = groupOf(st);
    o.members = o.members.filter(m => m !== TAB_ID(st));
    g.members.push(TAB_ID(st));
  }
  encNormalize();
  terrLog(st, "Tall Canopy", "climbs down");
}
// Edible: half of Max Mana, or half of every Body Part's Max HP
function terrEat(st, k) {
  const T = terrFx(st);
  if (!terrHas(T, "Edible") || !inBattle() || st.cur.ate) return;
  if ((st.cur.ap | 0) < 2) return note("Eating the Vegetation needs 2 AP.");
  st.cur.ap -= 2;
  st.cur.ate = 1;
  const c = computeFor(st);
  if (k === "mm") {
    const n = manaGain(st, fl(c.stats.MM / 2), c.stats.MM).n;
    return terrLog(st, "Edible", "eats from " + T.name + ": +" + n + " Mana");
  }
  c.parts.forEach(p => (st.hp[p.n] = Math.min(c.maxOf(p.n), c.hpOf(p.n) + fl(c.maxOf(p.n) / 2))));
  terrLog(st, "Edible", "eats from " + T.name + ": half of the Max HP of every Body Part back");
}
Object.assign(TERR_ACT, {
  terrHide() {
    const T = terrType(ST, "Overgrown");
    if (T && inBattle() && !ST.cur.grown) {
      if (fxFlag(ST, "glow") || fxFlag(ST, "gleamed")) note("Can't hide (Glow / Gleam).");
      else {
        terrHide(ST, "Hidden in the Vegetation", T, 0);
        ST.cur.grown = 1;
        terrLog(ST, "Overgrown", "hides in " + T.name);
      }
    }
    commit();
  },
  terrClimb() {
    terrClimb(ST);
    commit();
  },
  terrDown() {
    terrDown(ST);
    commit();
  },
  terrEat(el) {
    terrEat(ST, el.dataset.id);
    commit();
  }
});
