// ======================= POSITIONS & GROUPS (Base Mechanics: Relative Character Position) =======================
// Characters Near each other form a Group; groups are Far (default) or Distant from each other. Stored for the whole
// encounter (not per character) in ENC = {groups:[{id,members:[tab uid]}], rel:{"gA|gB":"Far"|"Distant"}}.
// Dropped items lie at a Position: ENC.piles = {group id: [{o: the item, owner: tab uid, why}]}. A Position everyone left that still has
// items stays (an items-only Position, its ranges kept) until someone moves Near to it or Regroup sends each item to its owner's Position.
let ENC = { groups: [], rel: {} };
const relKey = (a, b) => (a < b ? a + "|" + b : b + "|" + a);
function encNormalize() {
  ENC.groups = ENC.groups || [];
  ENC.rel = ENC.rel || {};
  const ids = new Set(TABS.map(TAB_ID)),
    seen = new Set();
  ENC.groups.forEach(g => {
    g.members = (g.members || []).filter(m => ids.has(m) && !seen.has(m) && seen.add(m));
  });
  if (ENC.terrain)
    ENC.groups.forEach(g => {
      // an items-only Position stays at its Terrain (reg/terrain.js)
      if (!g.members.length && g.at) (ENC.spotAt = ENC.spotAt || {})[g.id] = { at: g.at, dep: g.dep || "Near" };
    });
  ENC.groups = ENC.groups.filter(g => g.members.length || g.keep);
  TABS.forEach(s => {
    if (!seen.has(TAB_ID(s))) ENC.groups.push({ id: uid(), members: [TAB_ID(s)] });
  });
  ENC.piles = ENC.piles || {};
  for (const k in ENC.piles) if (!(ENC.piles[k] || []).length) delete ENC.piles[k];
  TABS.forEach(s => (s.items || []).filter(o => o.dropped).forEach(o => pileDrop(s, o, "dropped")));
  if (!Object.keys(ENC.piles).length) delete ENC.piles; // marked dropped before piles (an older save, or one sheet)
  const gids = new Set(
    ENC.groups
      .map(g => g.id)
      .concat(
        pileSpots(),
        (ENC.terrain || []).map(t => t.id)
      )
  );
  for (const k in ENC.rel) {
    const [a, b] = k.split("|");
    if (!gids.has(a) || !gids.has(b)) delete ENC.rel[k];
  }
  if (ENC.spotAt) for (const k in ENC.spotAt) if (!pileSpots().includes(k)) delete ENC.spotAt[k];
  if (ENC.terrain && ENC.terrain.length) terrNormalize();
}
function groupOf(st) {
  return ENC.groups.find(g => g.members.includes(TAB_ID(st)));
}
// items-only Positions are numbered after the occupied groups
function groupLabel(g) {
  if (!g) return "—";
  if (g.cat && g.size) return g.name; // a Terrain
  const i = ENC.groups.indexOf(g);
  if (i >= 0) return "Group " + (i + 1);
  const j = pileSpots().indexOf(g.id);
  return "Group " + (j >= 0 ? ENC.groups.length + j + 1 : 0);
}
function relOf(ga, gb) {
  if (!ga || !gb) return "Far";
  if (ga === gb || ga.id === gb.id) return "Near";
  return ENC.terrain && ENC.terrain.length ? terrRel(ga, gb) : ENC.rel[relKey(ga.id, gb.id)] || "Far";
}
// ---- item piles
const pileOf = id => (id ? (ENC.piles = ENC.piles || {})[id] || (ENC.piles[id] = []) : null);
// Positions only items are in (no member left)
const pileSpots = () =>
  Object.keys(ENC.piles || {}).filter(id => (ENC.piles[id] || []).length && !ENC.groups.some(g => g.id === id));
// o leaves st's inventory for the ground at st's Position (the group, or null when st has none: one sheet keeps o marked dropped)
function pileDrop(st, o, why) {
  const g = TABS.includes(st) && groupOf(st),
    i = g ? st.items.indexOf(o) : -1;
  if (i < 0 || isInteg(o)) return null; // an Integrated Item (reg/integ.js, reg/tech.js): never dropped
  artifactLeaves(st, o);
  st.items.splice(i, 1);
  o.eq = false;
  delete o.dropped;
  delete o.slot;
  // "Dropped Items will become Grounded if Dropped from Any Elevation above Subsurface. They are considered Subsurface when Dropped by
  // a Subsurface Character and are Hidden if the Character was Submerged when they Dropped it" (the Doc of 2026-12-12)
  const sub = typeof elevOf === "function" && elevOf(st) === "Subsurface";
  // (Grounded is the default: only a Subsurface drop records elev / hidden)
  pileOf(g.id).push(
    Object.assign(
      { o, owner: TAB_ID(st), why: why || "" },
      sub ? { elev: "Subsurface", hidden: submerged(st) ? 1 : 0 } : {},
      terrOn() && terrSunk(st) ? { sunk: 1 } : {}
    )
  );
  return g;
}
// an item on the ground: Subsurface (dropped by a Subsurface Character) and Hidden (they were Submerged: Hidden can't be Targeted by
// Opponents or Allies, so only the one who dropped it can pick it up)
const pileHiddenFrom = (x, st) => !!x.hidden && x.owner !== TAB_ID(st) && !(seisOn(st) && regRule(st, "unseenCarry")); // Seismic Sense: Unseen Hand reaches it
const pileElevChip = x =>
  x.sky
    ? '<span class="chip neg" title="Teleported into the sky: 20 Physical Direct Damage when it lands, at the end of the following Character\'s Turn, unless caught">Falling</span>'
    : x.elev === "Subsurface"
      ? `<span class="chip" title="Dropped by a Subsurface Character${x.hidden ? " while Submerged: Hidden (can't be Targeted by Opponents or Allies)" : ""}">${x.hidden ? "Subsurface · Hidden" : "Subsurface"}</span>`
      : "";
// st's own items lying at st's Position (they can still be aimed at: hit without a roll)
function pileOwn(st) {
  const g = TABS.includes(st) && groupOf(st);
  return g ? ((ENC.piles || {})[g.id] || []).filter(x => x.owner === TAB_ID(st)).map(x => x.o) : [];
}
function pileFind(st, id) {
  return pileOwn(st).find(o => o.id === id) || null;
}
// Pick up / Take: 1 AP in battle (none with Quick Retrieval or Quick Draw); free outside battle
// Gooey Trap: Any Dropped Items on the Same Position as the Trap are sticky and require Double AP to pick up
const pileCost = (st, x) =>
  (x && x.sunk && st.cur.inBattle && auto("equipAP") ? 1 : 0) + // Sink Below, Buried Surprise (reg/terrain.js)
  (st.cur.inBattle && auto("equipAP") && !regRule(st, "quickRetrieval") && !regRule(st, "quickDraw") ? 1 : 0) *
    (typeof gooeyAt === "function" && gooeyAt(st) ? 2 : 1);
// a battle ends for st: their items on the ground come back (unequipped); items whose owner left the encounter are gone
function pileBattleEnd(st) {
  const back = [];
  for (const k in ENC.piles || {}) {
    ENC.piles[k] = ENC.piles[k].filter(x => {
      if (x.owner === TAB_ID(st)) {
        st.items.push(x.o);
        back.push(itemName(x.o));
        return false;
      }
      return !!tabOf(x.owner);
    });
  }
  encNormalize();
  if (back.length)
    st.log.unshift({ title: "Items back from the ground", body: back.join(", "), turn: st.cur.turn, t: Date.now() });
}
const pileWho = x => {
  const t = tabOf(x.owner);
  return t ? tabName(t) + "'s" : "no owner";
};
const pileChip = o =>
  BYKEY[o.key] && BYKEY[o.key].g === "Pacification Equipment" ? '<span class="chip">PE</span>' : "";
function rangeBetween(a, b) {
  if (a !== b && PP_FEED && (a === PP_FEED || b === PP_FEED)) return "Near"; // through a Poppet
  if (a !== b && terrCanopy(a, b)) return "Far"; // Tall Canopy
  return a === b ? "Self" : relOf(groupOf(a), groupOf(b));
}
function sideOf(st) {
  const s = st.side || (st.id.type === "Enemy" ? "Enemies" : "Heroes");
  return teamList().includes(s) ? s : st.id.type === "Enemy" ? "Enemies" : "Heroes";
}
// Teams: Heroes / Enemies / Neutral plus any added in Encounter & Positions (ENC.teams). Neutral is everybody's opponent, other Neutrals included.
const BASE_TEAMS = ["Heroes", "Enemies", "Neutral"];
function teamList() {
  return BASE_TEAMS.concat((ENC.teams || []).filter(t => !BASE_TEAMS.includes(t)));
}
function isAlly(a, b) {
  const s = sideOf(a);
  return s !== "Neutral" && s === sideOf(b);
}
// an Enemy Horde counts as its members for who outnumbers whom; its Unit Size sets the group modifiers (Base Mechanics p.92–94)
const isHorde = s => !!s && s.id.type === "Enemy" && !!(s.enemy && s.enemy.horde);
const hordeW = s => (isHorde(s) ? Math.max(1, s.enemy.members | 0) : 1);
function groupDyn(st) {
  const g = groupOf(st);
  if (!g) return { dyn: "Solo", allies: 0, opps: 0 };
  // a Symbiont is part of its Host: it doesn't count in the group, and the Group Modifiers don't reach it
  if (st.cur.symOf) return { dyn: "Solo", allies: 0, opps: 0 };
  const mem = g.members.map(tabOf).filter(s => s && s !== st && !s.cur.symOf);
  const allies = mem.filter(s => isAlly(s, st)).length,
    opps = mem.length - allies;
  const aw = mem.filter(s => isAlly(s, st)).reduce((a, s) => a + hordeW(s), 0) + hordeW(st),
    ow = mem.filter(s => !isAlly(s, st)).reduce((a, s) => a + hordeW(s), 0);
  const dyn = !mem.length
    ? "Solo"
    : !opps
      ? "Harmonized"
      : aw === ow
        ? "Threatened"
        : aw > ow
          ? "Outnumber"
          : "Surrounded";
  return { dyn, allies, opps, g, aw, ow, hordeOpp: mem.filter(s => !isAlly(s, st) && isHorde(s)) };
}
// Group Modifiers: Harmonized / Outnumber +1 Offensive per ally; Surrounded −1 Evasion & Barrier per opponent
function encMods(st) {
  return dynMods(st, encModsBase(st).concat(TABS.includes(st) && TABS.length > 1 ? auraMods(st) : [])); // Agares, Amon (reg/item-seals.js)
}
function encModsBase(st) {
  if (!TABS.includes(st) || TABS.length < 2) return [];
  const d = groupDyn(st);
  if (isHorde(st) && (d.dyn === "Harmonized" || d.dyn === "Outnumber") && (d.allies || d.opps)) {
    const u = computeFor(st).horde || hordeUnit(st.enemy.members);
    return [["OFF", u.idx, "Horde " + d.dyn + " (" + u.name + ")"]];
  }
  if ((d.dyn === "Harmonized" || d.dyn === "Outnumber") && d.allies)
    return [["OFF", d.allies, d.dyn + " group (+1 per ally)"]];
  if (d.dyn === "Surrounded" && d.hordeOpp.length && st.id.type !== "Enemy") {
    const u = Math.max(...d.hordeOpp.map(h => (computeFor(h).horde || hordeUnit(h.enemy.members)).idx));
    return [
      ["EVA", -u, "Surrounded by a Horde (Unit Size)"],
      ["BAR", -u, "Surrounded by a Horde (Unit Size)"],
      ["SHD", -u, "Surrounded by a Horde (Unit Size)"] // Evasion, Mana Barrier and Shield (Enemy Horde Management)
    ];
  }
  if (d.dyn === "Surrounded")
    return [
      ["EVA", -d.opps, "Surrounded (−1 per opponent)"],
      ["BAR", -d.opps, "Surrounded (−1 per opponent)"]
    ];
  return [];
}
const MOVE_COST = {
  "Near>Far": 1,
  "Distant>Far": 1,
  "Near>Distant": 2,
  "Far>Distant": 1,
  "Far>Near": 1,
  "Distant>Near": 2
};
const DYN_NOTE = {
  Solo: "Moves freely.",
  Harmonized: "Allies only: moves freely; +1 Offensive per ally.",
  Threatened: "Equal sides: moving ends the turn and must win an Escape Roll against a Near opponent's Offensive Roll.",
  Outnumber: "Outnumbering: moves freely; +1 Offensive per ally.",
  Surrounded:
    "Outnumbered: moving ends the turn and must win an Escape Roll against one Offensive Roll per extra opponent (max 6); −1 Evasion & Barrier per opponent."
};

// leave the current group (if shared) into a new solo group that keeps the old group's ranges
function splitOff(st) {
  const g = groupOf(st);
  if (!g || g.members.length === 1) return g;
  g.members = g.members.filter(m => m !== TAB_ID(st));
  const n = { id: uid(), members: [TAB_ID(st)] };
  ENC.groups.push(n);
  ENC.groups.forEach(o => {
    if (o !== n && o !== g) ENC.rel[relKey(n.id, o.id)] = relOf(g, o);
  });
  pileSpots().forEach(id => {
    ENC.rel[relKey(n.id, id)] = relOf(g, { id });
  });
  if (terrOn()) terrSplit(g, n);
  return n;
}
function placeIn(st, gid) {
  if (terrOn()) TERR_WAS[TAB_ID(st)] = terrNear(st);
  const bcx = REG_N ? bcRedirect(st, gid) : null; // forced through an open Portal (reg/magic-a-e.js)
  if (bcx) {
    placeIn0(st, bcx[1]);
    encNormalize();
    return bcThrown(st, bcx);
  }
  const from = (groupOf(st) || {}).id;
  placeIn0(st, gid);
  const to = (groupOf(st) || {}).id;
  if (from !== to && ENC.traps && ENC.traps.length) {
    const L = trapCheck(st, from, to);
    if (L.length) st.log.unshift({ title: "Trap!", body: L.join(" · "), turn: st.cur.turn, t: Date.now() });
  }
}
function placeIn0(st, gid) {
  const g = groupOf(st);
  if (gid === "new") {
    splitOff(st);
    return;
  }
  const t = ENC.groups.find(x => x.id === gid);
  if (!t || t === g) return;
  {
    const rp = repelPartner(st, t);
    if (envRepels(st, t)) {
      (st.log = st.log || []).unshift({
        title: "Polarity Charge",
        body: "Repelled: " + tabName(st) + " can't join the Environment Charge's Position (same Charge)",
        turn: st.cur.turn,
        t: Date.now()
      });
      return;
    }
    if (rp) {
      (st.log = st.log || []).unshift({
        title: "Polarity Charge",
        body: "Repelled: " + tabName(st) + " can't join " + tabName(rp) + "'s group (same Charge)",
        turn: st.cur.turn,
        t: Date.now()
      });
      return;
    }
  }
  if (g) g.members = g.members.filter(m => m !== TAB_ID(st));
  t.members.push(TAB_ID(st));
  encNormalize();
}
// allies of one group who move to the same Position (Base Mechanics, Harmonized): each gets +2 per ally who moved with them on their
// next Attack (an effect flagged nextAttack, gone after it). Moves are remembered for the turn (MOVE_LOG, not saved)
let MOVE_LOG = [];
function movedTogether(st, g, tg, to) {
  const dest = to + ":" + tg.id,
    from = g && g.id,
    me = TAB_ID(st);
  MOVE_LOG = MOVE_LOG.filter(m => m.who !== me && tabOf(m.who) && tabOf(m.who).cur.turn === st.cur.turn);
  const mates = MOVE_LOG.filter(m => m.from === from && m.dest === dest)
    .map(m => tabOf(m.who))
    .filter(t => isAlly(t, st) && (to === "Near" ? groupOf(t) === groupOf(st) : relOf(groupOf(t), tg) === to));
  MOVE_LOG.push({ who: me, from, dest });
  if (isHorde(st) && !mates.length) {
    const u = computeFor(st).horde || hordeUnit(st.enemy.members),
      v = 2 * (u.idx | 0) * dynX(st);
    const e = fxNamed(st, "Moved together");
    if (e) removeEffect(st, e.id);
    if (v)
      addEffect(st, {
        name: "Moved together",
        src: "Group movement",
        mods: { ATT: v },
        flags: { nextAttack: 1 },
        note: sgn(v) + " to the next Attack (Harmonized Movement: " + u.name + ")"
      });
    return v ? " · Harmonized Movement (" + u.name + "): " + sgn(v) + " to the next Attack" : "";
  }
  if (!mates.length) return "";
  const k = mates.length;
  [st].concat(mates).forEach(t => {
    const e = fxNamed(t, "Moved together");
    if (e) removeEffect(t, e.id);
    addEffect(t, {
      name: "Moved together",
      src: "Group movement",
      mods: { ATT: 2 * k * dynX(t) }, // Agares flips it, Amon doubles it
      flags: { nextAttack: 1 },
      note: sgn(2 * k * dynX(t)) + " to the next Attack (moved together with " + k + (k > 1 ? " allies" : " ally") + ")"
    });
  });
  return (
    " · moved together with " +
    mates.map(tabName).join(", ") +
    ": " +
    sgn(2 * k * dynX(st)) +
    " to each one's next Attack"
  );
}
// moving away while Near an Enemy Horde (Base Mechanics): an Escape Roll against 2 / 4 / 6 Offensive Rolls by its Unit Size; 0 when none
function hordeEscapes(st) {
  if (st.id.type === "Enemy") return 0;
  const d = groupDyn(st);
  return d.hordeOpp.length
    ? Math.max(...d.hordeOpp.map(h => ({ Small: 2, Medium: 4, Large: 6 })[(computeFor(h).horde || {}).size] || 2))
    : 0;
}
// an effect that stops them moving (Immoveable / Overwhelming Force lets a big enough BPD move anyway)
function noMoveFx(st) {
  const nm = fxFlag(st, "noMove");
  return nm && !(nm.flags.moveBpd && (computeFor(st).stats.BPD | 0) >= nm.flags.moveBpd) ? nm : null;
}
// Base Mechanics: Bound or Penetrated characters, and those Binding or Penetrating someone, can't change their Position. Items,
// Restraints: they can still Physically Change Position if the Restraint is only Placed or Equipped to their Arms
function moveHeld(st) {
  const why = [];
  const armRestraint = p =>
    /Arm/.test(p) &&
    (st.peApplied || []).some(
      r =>
        (r.part === p || (r.boundParts || []).includes(p)) && !r.dis && BYKEY[r.key] && BYKEY[r.key].s === "Restraints"
    );
  if (Object.entries(st.bound || {}).some(([p, b]) => b && !boundFree(st, p) && !armRestraint(p)))
    why.push("it is Bound");
  if (Object.values(st.pen || {}).some(v => v > 0)) why.push("it is being Penetrated");
  if ((st.peApplied || []).some(r => r.env && !r.dis)) why.push("it is shackled to the Environment");
  if (typeof succHolds === "function" && succHolds(st)) why.push("the S.U.C.C holds it in place");
  if (holdsAny(st) && !isHordeT(st) && !tcBBCarry(st)) why.push("it is Binding or Penetrating someone"); // an Enemy Horde continues unhindered
  return why;
}
// a costed move by st relative to target group tg
async function moveTo(st, tg, to) {
  if (defeatGate(st) && !ruleFree()) {
    note(defeatGate(st) + ".");
    return;
  }
  if (gaapOn(st)) return gaapMove(st, tg, to); // Gaap, Chasm: 0 AP, whatever holds them
  if (st.cur.inBattle && neutralOff(st)) {
    note(tabName(st) + ": " + neutralOff(st) + ".");
    return;
  }
  // Knock Down / Paralyzed: no Physically Changing Positions (Base Mechanics, Status Effects; Paralyzed: not Without Magic)
  {
    const ps = (st.status || []).find(s => s.name === "Knock Down" || s.name === "Paralyzed");
    if (ps) {
      note(tabName(st) + " can't change Position (" + ps.name + ").");
      return;
    }
  }
  {
    const nm = noMoveFx(st);
    if (nm) {
      note(tabName(st) + " can't move (" + nm.name + ").");
      return;
    }
  }
  {
    const ph = TABS.find(
      t =>
        t !== st &&
        !isAlly(t, st) &&
        !bubbleOn(st) && // Purified Bubble
        regRule(t, "pheromoneAttraction") &&
        // Dedicated Warrior (~Perversion~): Affects Both Near and Far Opponents
        (rangeBetween(st, t) === "Near" || (rangeBetween(st, t) === "Far" && dwFor(t, "pheromoneAttraction")))
    );
    if (ph && !resCheck(st, typeof noseyOn === "function" && noseyOn(st) ? 70 : 50, "Pheromone Attraction")) {
      specialChance(st, "Vulnerable", "Pheromone Attraction");
      note(
        tabName(st) +
          " can't bring themselves to leave " +
          tabName(ph) +
          " (Pheromone Attraction: Resistance below 50)."
      );
      commit();
      return;
    }
  }
  const g = groupOf(st);
  const from = relOf(g, tg);
  if (from === to || (from === "Near" && to === "Near")) return;
  if (terrOn() && terrMoveWhy(st, tg, to)) {
    note(tabName(st) + " " + terrMoveWhy(st, tg, to) + ".");
    return;
  }
  const why = moveHeld(st).concat(detStuck(st) || []);
  const d = groupDyn(st);
  let fm = regRule(st, "freeMove");
  if (typeof fm === "function") fm = fm(st);
  if (!fm && fxFlag(st, "freeMove")) fm = 1;
  if (!fm && dopFreeMove(st)) fm = 1; // Doppelganger: against Oblivious Opponents (reg/magic-a-e.js)
  if (!fm && elevFreeMove(st)) fm = 1; // Floating & Airborne: Can freely Change Position while Threatened or Surrounded
  if (!fm && typeof slowedFree === "function" && slowedFree(st)) fm = 1; // Decelerate / Slow on every Opponent in the Group
  const free =
    fm &&
    !(
      fm === "legs" &&
      (() => {
        const s = computeFor(st).S;
        return s.legBound || s.legDown;
      })()
    ) &&
    !(fm === "surrounded" && d.dyn !== "Surrounded"); // rule freeMove (or an effect's freeMove flag): moves freely while Threatened / Surrounded ("legs": not with a leg Bound or at 0 HP; "surrounded": only while Surrounded)
  const challenged =
    !free && (d.dyn === "Threatened" || d.dyn === "Surrounded") && (from === "Near" || g.members.length > 1);
  if (to === "Near") {
    const rp = repelPartner(st, tg);
    if (rp) {
      note(
        tabName(st) +
          " and " +
          tabName(rp) +
          " have the same Polarity Charge: they repel and can't be in the same group."
      );
      return;
    }
    if (envRepels(st, tg)) {
      note(tabName(st) + " has the same Charge as the Environment Charge there: repelled.");
      return;
    }
  }
  const cost0 = REG_N
      ? regReduce("moveCost", st, MOVE_COST[from + ">" + to] || 1, from, to)
      : MOVE_COST[from + ">" + to] || 1,
    cost = Math.max(0, cost0 - (st.cur.inBattle ? windAP(st) : 0)); // Favorable Wind: an AP only for this
  const hz = from === "Near" ? hordeEscapes(st) : 0;
  const msg = [
    why.length ? "Can't normally move: " + why.join(" and ") + "." : "",
    challenged ? DYN_NOTE[d.dyn] : "",
    hz
      ? "Near a Horde: an Escape Roll against " +
        hz +
        " Offensive Rolls of their choice; failing any keeps them here and that roll lands."
      : "",
    st.cur.ap < cost ? "Needs " + cost + " AP (has " + st.cur.ap + ")." : ""
  ].filter(Boolean);
  if (
    msg.length &&
    !(await ask(
      tabName(st) +
        ": " +
        from +
        " → " +
        to +
        " relative to " +
        groupLabel(tg) +
        " (" +
        cost +
        " AP).\n\n" +
        msg.join("\n") +
        "\n\nMove anyway?",
      "Move"
    ))
  )
    return;
  if (st.cur.inBattle) windUse(st, cost0);
  st.cur.ap = Math.max(0, st.cur.ap - (cost ? neutralAP(st, cost)[0] : 0)); // Neutral Action: Strenuous / Worthwhile Effort
  {
    const dny = denyNow(st, "Neutral"); // Denied (reg/physical.js)
    if (dny) {
      st.log.unshift({ title: "Move " + to, body: dny + " · −" + cost + " AP", turn: st.cur.turn, t: Date.now() });
      commit();
      return;
    }
  }
  if (to === "Near" && terrLost(st)) {
    st.log.unshift({
      title: "Move Near",
      body: "Lost: a 2 on the 2 Sided Dice, they stay where they are · −" + cost + " AP",
      turn: st.cur.turn,
      t: Date.now()
    });
    commit();
    return;
  }
  if ((challenged || hz) && st.cur.inBattle && moveChalStart(st, g, tg, to, d, hz)) {
    commit();
    return;
  }
  moveApply(st, g, tg, to);
  const mt = movedTogether(st, g, tg, to) + tcBBMoved(st); // a Battery Bitch at Stage 5 comes along
  st.log.unshift({
    title: "Moved " + to,
    body:
      "relative to " +
      (tg === g ? "its old group" : groupLabel(tg)) +
      " · −" +
      cost +
      " AP" +
      (challenged ? " · " + d.dyn + ": challenged" : "") +
      mt,
    turn: st.cur.turn,
    t: Date.now()
  });
  commit();
}
// the move itself: Near joins tg; Far / Distant leaves into a group of its own at that range
function moveApply(st, g, tg, to) {
  if (terrOn()) {
    terrMoveApply(st, g, tg, to);
    encNormalize();
    return;
  }
  if (to === "Near") {
    if (g) g.members = g.members.filter(m => m !== TAB_ID(st));
    tg.members.push(TAB_ID(st));
  } else {
    const n = splitOff(st);
    if (tg !== g) ENC.rel[relKey(n.id, tg.id)] = to;
    else ENC.rel[relKey(n.id, g.id)] = to;
  }
  encNormalize();
}
// Threatened / Surrounded (Base Mechanics, Group Dynamics): any attempt to Change Positions Ends Their Turn and is Challenged. The
// Moving Character makes an Escape Roll before they move; Near Opponents can Challenge it with Any Offensive Roll of their choosing
// (Threatened: one; Surrounded: the Number Difference between the sides, up to Six; near a Horde: 2 / 4 / 6 by its Unit Size). A
// Challenge that beats the Escape Roll lands as Successfully Targeted (no defence) and the Character remains where they are; with
// none beating it, they move. st.moveChal = {gid, to, esc, n, asked, made, beat}; the Challenges are prompts (moveChal / moveChalNo)
function moveChalStart(st, g, tg, to, d, hz) {
  const asked = (g ? g.members.map(tabOf) : []).filter(
    t => t && t !== st && !isAlly(t, st) && dopAware(t, st) !== "Oblivious" && !bridlePair(t, st)
  );
  if (!asked.length) return false;
  const n = hz || (d.dyn === "Threatened" ? 1 : Math.min(6, Math.max(1, (d.ow | 0) - (d.aw | 0))));
  const esc = rollTotal(st, "ESC").total;
  st.cur.ap = 0; // Any attempt to Change Positions will End Their Turn
  st.moveChal = { id: uid(), gid: tg.id, to, esc, n, asked: asked.map(TAB_ID), made: 0, done: [], beat: [] };
  asked.forEach(t =>
    (t.prompts = t.prompts || []).push({
      id: uid(),
      chal: st.moveChal.id,
      title: "Challenge " + tabName(st) + "'s move",
      text:
        tabName(st) +
        " is trying to Change Position (" +
        to +
        ") with an Escape Roll of " +
        esc +
        ". Challenge it with an Offensive Roll of your choosing (" +
        n +
        " Challenge" +
        (n > 1 ? "s" : "") +
        " allowed): beating it keeps them there and the roll lands.",
      btns: OFFR.map(k => ({ label: RNAME[k] || k, fn: "moveChal", arg: TAB_ID(st) + "|" + k, cls: "primary" })).concat(
        [{ label: "Let them go", fn: "moveChalNo", arg: TAB_ID(st) }]
      )
    })
  );
  st.log.unshift({
    title: "Move challenged",
    body:
      d.dyn +
      (hz ? " (a Horde)" : "") +
      ": Escape Roll " +
      esc +
      " · up to " +
      n +
      " Challenge" +
      (n > 1 ? "s" : "") +
      " from " +
      asked.map(tabName).join(", ") +
      " · the turn ends",
    turn: st.cur.turn,
    t: Date.now()
  });
  return true;
}
// a Challenge answered (by ST, an Opponent of mover m): resolved once every one asked has answered or the Challenges allowed are made
function moveChalEnd(m) {
  const C = m.moveChal;
  if (!C) return "";
  const drop = () => TABS.forEach(t => (t.prompts = (t.prompts || []).filter(q => q.chal !== C.id)));
  if (C.beat.length) {
    delete m.moveChal;
    drop();
    const t =
      tabName(m) +
      " remains where they are (" +
      C.beat.map(id => tabName(tabOf(id))).join(", ") +
      " beat the Escape Roll " +
      C.esc +
      ")";
    m.log.unshift({ title: "Move failed", body: t, turn: m.cur.turn, t: Date.now() });
    return t;
  }
  if (C.made < C.n && C.done.length < C.asked.length) return "";
  delete m.moveChal;
  drop();
  const tg = ENC.groups.find(x => x.id === C.gid) || terrBy(C.gid);
  if (!tg) return tabName(m) + ": the Position they were moving to is gone";
  moveApply(m, groupOf(m), tg, C.to);
  const t = tabName(m) + " moved " + C.to + " (Escape Roll " + C.esc + " held)";
  m.log.unshift({ title: "Moved " + C.to, body: "challenged: " + t, turn: m.cur.turn, t: Date.now() });
  return t;
}
// a group's pile: the active character's group lists each item with Pick up / Take; other groups one line
function pileCardHTML(g) {
  const L = (ENC.piles || {})[g.id] || [];
  if (!L.length) return "";
  const c = pileCost(ST);
  if (groupOf(ST) !== g)
    return `<div class="tiny muted" style="margin-top:6px">On the ground: ${L.map(x => esc(itemName(x.o))).join(", ")}</div>`;
  return `<div class="ppile"><div class="tiny muted">On the ground (${L.length})</div>${L.map(x => {
    const own = x.owner === TAB_ID(ST);
    return `<div class="flex small prow"><span>${esc(itemName(x.o))}</span>${pileChip(x.o)}${pileElevChip(x)}<span class="tiny muted">${own ? "yours" : esc(pileWho(x))}</span>${pileHiddenFrom(x, ST) ? `<span class="tiny muted" style="margin-left:auto">Hidden: can't be Targeted</span>` : `<button class="sm" data-a="pileTake" data-id="${x.o.id}" style="margin-left:auto">${own ? "Pick up" : "Take"}${c ? " · " + c + " AP" : ""}</button>`}</div>`;
  }).join("")}</div>`;
}
// Positions only items are in: one line each (opened: the items, where Regroup sends them, the ranges), Near and Regroup on the line
function pileSpotsHTML() {
  const S = pileSpots();
  if (!S.length) return "";
  const mine = groupOf(ST),
    open = ST.ui.pileOpen || {},
    n = S.reduce((a, id) => a + ENC.piles[id].length, 0);
  return `<div class="card ponly" style="margin-top:10px"><h4>Items only <span class="r small muted">${S.length} position${S.length > 1 ? "s" : ""} · ${n} item${n > 1 ? "s" : ""}</span></h4>${S.map(
    id => {
      const L = ENC.piles[id],
        r = relOf(mine, { id }),
        on = !!open[id];
      const rows = on
        ? L.map(x => {
            const t = tabOf(x.owner),
              tg = t && groupOf(t);
            return `<div class="flex small prow"><span>${esc(itemName(x.o))}</span>${pileChip(x.o)}<span class="tiny muted">${esc(pileWho(x))} → ${tg ? groupLabel(tg) : "deleted"}</span></div>`;
          }).join("") +
          `<div class="tiny" style="margin-top:4px">Ranges: ${ENC.groups
            .concat(S.filter(o => o !== id).map(o => ({ id: o })))
            .map(
              o =>
                `<label class="inline">${groupLabel(o)} <select data-a="setRel" data-ev="change" data-k="${relKey(id, o.id)}" style="width:auto">${["Far", "Distant"].map(v => `<option ${relOf({ id }, o) === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>`
            )
            .join(" ")}</div>`
        : "";
      return `<div class="pspot"><div class="flex small"><button class="sm ghost" data-a="pileOpen" data-g="${id}" title="${on ? "Hide" : "Show"} the items">${on ? "▾" : "▸"}</button><b>${groupLabel({ id })}</b><span class="muted">${L.length} item${L.length > 1 ? "s" : ""} · ${r} from you</span><span style="margin-left:auto" class="flex"><button class="sm alt" data-a="pileGo" data-g="${id}">Near (${MOVE_COST[r + ">Near"] || 1} AP)</button><button class="sm" data-a="pileRegroup" data-g="${id}" title="Free (GM tidy-up): each item goes to the Position its owner is at now; items whose owner left the encounter are deleted">Regroup</button></span></div>${on ? `<div class="psub">${rows}</div>` : ""}</div>`;
    }
  ).join("")}</div>`;
}
function posLine(g) {
  return ENC.groups
    .filter(o => o !== g)
    .map(o => `${relOf(g, o)} · ${groupLabel(o)}`)
    .join(" | ");
}
function renderPositions() {
  if (TABS.length < 2) return "";
  encNormalize();
  const dynChip = s => {
    const d = groupDyn(s);
    return `<span class="chip ${d.dyn === "Surrounded" ? "neg" : d.dyn === "Harmonized" || d.dyn === "Outnumber" ? "pos" : ""}" title="${esc(DYN_NOTE[d.dyn])}">${d.dyn}</span>`;
  };
  const gOpts = [["new", "New group"]].concat(ENC.groups.map(g => [g.id, groupLabel(g)]));
  let h = `<div class="grid g2">`;
  ENC.groups.forEach(g => {
    const mem = g.members.map(tabOf).filter(Boolean);
    h += `<div class="card pgroup ${groupOf(ST) === g ? "mine" : ""}"><h4>${groupLabel(g)}${
      ENC.groups.length > 1
        ? `<span class="prel small">${ENC.groups
            .filter(o => o !== g)
            .map(
              o =>
                `<label class="inline">${groupLabel(o)} <select data-a="setRel" data-ev="change" data-k="${relKey(g.id, o.id)}" style="width:auto">${["Far", "Distant"].map(x => `<option ${relOf(g, o) === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>`
            )
            .join("")}</span>`
        : ""
    } <span class="r small muted" title="${mem.length} member${mem.length > 1 ? "s" : ""}">${mem.length}</span></h4>
     ${mem
       .map(
         s =>
           `<div class="flex small prow">${ctlTick(s)}<b class="${s === ST ? "accent" : ""}">● ${esc(tabName(s))}</b>${dynChip(s)}${elevOf(s) !== "Grounded" ? `<span class="chip" title="Elevation Level">${esc(elevOf(s))}</span>` : ""}<select data-a="setSide" data-ev="change" data-id="${TAB_ID(s)}" style="width:auto">${teamList()
             .map(x => `<option ${sideOf(s) === x ? "selected" : ""}>${esc(x)}</option>`)
             .join(
               ""
             )}</select><select data-a="placeIn" data-ev="change" data-id="${TAB_ID(s)}" style="width:auto;margin-left:auto">${gOpts.map(([v, l]) => `<option value="${v}" ${v === g.id ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>`
       )
       .join("")}
     ${pileCardHTML(g)}${g === groupOf(ST) ? takeCardHTML() : ""}</div>`;
  });
  h += `</div>${pileSpotsHTML()}<div class="flex small" style="margin-top:8px"><span class="muted">Teams:</span>${teamList()
    .map(
      t =>
        `<span class="chip">${esc(t)}${BASE_TEAMS.includes(t) ? "" : ` <button class="sm danger" data-a="teamDel" data-k="${esc(t)}" title="Remove this team (its members go back to Heroes / Enemies)">✕</button>`}</span>`
    )
    .join(
      ""
    )}<button class="sm" data-a="teamAdd">+ Team</button><details class="encinfo"><summary title="About groups and teams">ⓘ</summary><div class="tiny muted">Characters in the same Group are Near each other. Groups are Far (no Physical attacks unless Sharpshooter) or Distant (also −10 to Spells). AOE Combat Spells hit a whole Group (allies too); Omni hits everyone but the caster. Placing characters here is free (GM setup); the Move buttons below charge AP and follow the movement rules. Same team = allies; Neutral counts as everyone's opponent.</div></details></div>`;
  const mine = groupOf(ST);
  h += `<div class="card" style="margin-top:10px"><h4>Move ${esc(tabName(ST))} <span class="r small muted">${ST.cur.ap} AP · ${groupDyn(ST).dyn}</span></h4><div class="flex small">${ENC.groups
    .filter(o => o !== mine)
    .map(o => {
      const r = relOf(mine, o);
      return `<span class="pmove">${groupLabel(o)} <span class="muted">(${r})</span>: ${r !== "Near" ? `<button class="sm alt" data-a="moveTo" data-g="${o.id}" data-to="Near">Near (${MOVE_COST[r + ">Near"]} AP)</button>` : ""}${r !== "Far" ? `<button class="sm" data-a="moveTo" data-g="${o.id}" data-to="Far">Far (${MOVE_COST[r + ">Far"]} AP)</button>` : ""}${r !== "Distant" ? `<button class="sm" data-a="moveTo" data-g="${o.id}" data-to="Distant">Distant (${MOVE_COST[r + ">Distant"]} AP)</button>` : ""}</span>`;
    })
    .join("")}
   ${mine && mine.members.length > 1 ? `<span class="pmove">Leave ${groupLabel(mine)}: <button class="sm" data-a="moveTo" data-g="${mine.id}" data-to="Far">Far (1 AP)</button><button class="sm" data-a="moveTo" data-g="${mine.id}" data-to="Distant">Distant (2 AP)</button></span>` : ""}${elevBarHTML()}<details class="encinfo"><summary title="About moving">ⓘ</summary><div class="tiny muted">${esc(DYN_NOTE[groupDyn(ST).dyn])} Bound or Penetrated characters (and those Binding or Penetrating) can't move.</div><div class="tiny" style="margin-top:4px">Terrain (optional GM rules) is added and moved in from the new layout's Encounter panel; its Effects apply here too.</div></details></div></div>`;
  return sec(
    "s0",
    "Encounter & Positions",
    (TABS.length > 1 ? esc(tabName(ST)) + ": " + groupDyn(ST).dyn + " · " : "") +
      ENC.groups
        .map(g => groupLabel(g) + ": " + g.members.map(m => esc(tabName(tabOf(m) || { id: { name: "?" } }))).join(", "))
        .join(" · ") +
      (pileSpots().length ? " · +" + pileSpots().length + " item pile" + (pileSpots().length > 1 ? "s" : "") : ""),
    h
  );
}
const POS_ACT = {
  setSide(el) {
    const s = tabOf(el.dataset.id);
    if (s) {
      s.side = el.value;
      commit();
    }
  },
  async teamAdd() {
    const n = ((await askText("Name of the new team:", "Team " + (teamList().length + 1))) || "").trim();
    if (!n) return;
    if (teamList().includes(n)) {
      note("There is already a team called " + n + ".");
      return;
    }
    (ENC.teams = ENC.teams || []).push(n);
    commit();
  },
  async teamDel(el) {
    const n = el.dataset.k;
    if (!(await ask("Remove the team " + n + "? Its members go back to Heroes / Enemies.", "Remove"))) return;
    ENC.teams = (ENC.teams || []).filter(t => t !== n);
    TABS.forEach(s => {
      if (s.side === n) delete s.side;
    });
    commit();
  },
  placeIn(el) {
    const s = tabOf(el.dataset.id);
    if (s) {
      placeIn(s, el.value);
      commit();
    }
  },
  setRel(el) {
    ENC.rel[el.dataset.k] = el.value;
    commit();
  },
  moveTo(el) {
    const g = ENC.groups.find(x => x.id === el.dataset.g);
    if (g) moveTo(ST, g, el.dataset.to);
  },
  pileOpen(el) {
    const o = (ST.ui.pileOpen = ST.ui.pileOpen || {});
    if (o[el.dataset.g]) delete o[el.dataset.g];
    else o[el.dataset.g] = 1;
    commit();
  },
  // moving Near to an items-only Position makes it a group again (same id, ranges kept); a cancelled move leaves it as it was
  async pileGo(el) {
    const id = el.dataset.g;
    let g = ENC.groups.find(x => x.id === id);
    if (!g) {
      g = Object.assign({ id, members: [], keep: 1 }, (ENC.spotAt || {})[id]);
      ENC.groups.push(g);
    }
    try {
      await moveTo(ST, g, "Near");
    } finally {
      delete g.keep;
      encNormalize();
      commit();
    }
  },
  pileTake(el) {
    const g = el.dataset.g && regRule(ST, "unseenCarry") ? { id: el.dataset.g } : groupOf(ST), // at any range: magic-r-y.js
      L = g && (ENC.piles || {})[g.id],
      i = L ? L.findIndex(x => x.o.id === el.dataset.id) : -1;
    if (i < 0) return;
    if (ST.cur.inBattle && neutralOff(ST)) return note(neutralOff(ST) + ".");
    if (pileHiddenFrom(L[i], ST))
      return note(
        itemName(L[i].o) + " is Hidden (dropped while Submerged): it can't be Targeted by Opponents or Allies."
      );
    const c = pileCost(ST, L[i]);
    if (c && ST.cur.ap < c) {
      note("Needs " + c + " AP.");
      return;
    }
    const x = L.splice(i, 1)[0],
      o = x.o,
      own = x.owner === TAB_ID(ST);
    ST.items.push(o);
    if (!own && ST.id.type === "Enemy" && ST.enemy && ST.enemy.horde) o.hordeGained = 1; // a Horde's gained items weigh nothing and can't be Equipped
    if (!own && !o.owner) o.owner = x.owner; // its original owner (reg/mods-items.js)
    o.eq = !o.hordeGained && !(REG_N && regFirst("equipDeny", ST, o));
    const why = o.hordeGained || !o.eq ? "" : heldAssign(ST, o);
    if (why) {
      o.eq = false;
      delete o.slot;
    } else itemEvent(ST, o, "equip");
    ST.cur.ap -= c ? neutralAP(ST, c)[0] : 0;
    log(
      (own ? "Picked up " : "Took ") + itemName(o) + (own ? "" : " (" + pileWho(x) + ")"),
      [c ? "−" + c + " AP" : "", why ? "carried: " + why : ""].filter(Boolean).join(" · ") || "no AP"
    );
    commit();
  },
  pileRegroup(el) {
    const id = el.dataset.g,
      L = (ENC.piles || {})[id];
    if (!L || ENC.groups.some(g => g.id === id)) return;
    const lbl = groupLabel({ id }),
      moved = [],
      gone = [];
    L.forEach(x => {
      const t = tabOf(x.owner),
        g = t && groupOf(t);
      if (g) {
        pileOf(g.id).push(x);
        moved.push(itemName(x.o) + " → " + groupLabel(g));
      } else gone.push(itemName(x.o));
    });
    delete ENC.piles[id];
    encNormalize();
    log("Regrouped " + lbl, moved.concat(gone.length ? ["deleted (owner left): " + gone.join(", ")] : []).join(" · "));
    commit();
  }
};
