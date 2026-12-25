// ======================= ELEVATION LEVELS =======================
// Base Mechanics, Positions, Group Dynamics, & Hordes: Elevation Levels (the Doc of 2026-12-08; the user's rulings of 2026-12-08 in
// RULES-FOR-CLARIFICATION.md). Four levels: Airborne, Floating, Grounded (the default) and Subsurface, kept as statuses (Airborne /
// Floating / Subsurface; none of them = Grounded). Characters of different Elevations can share a Group; only Near-Ranged Actions
// (anything melee and anything that needs Near; an Attack / Lewd / Grapple / Penetration a Trait or Item lets work at Range isn't
// one) are blocked between the levels the table says No to. Group-wide effects, Threatened / Surrounded and AOE apply to the whole
// Group whatever the Elevation.
//   What keeps a character at a level (elevMeans): an effect (flags.airborne: Flight, Vacuum Jump!; flags.floating: Levitation;
// flags.liftUp: Artificial Lift, either level), working Wondrous Wings, a staysAirborne record (the Umbrella's float), the grip on an
// Airborne character (Special Note For Airborne Characters), a Carry! by someone at that level, or the GM (cur.elevGM).
//   Freefall: an Airborne character with no means left (or made Airborne without one) goes into Freefall (cur.ff, the Freefall status)
// and lands at the start of their next Turn: Physical Direct Damage to All Body Parts of 20% of their Max Total HP (rounded up) and
// Knock Down, unless they can Land Safely then (safeLand). Teleportation up: 1 Turn Airborne first (cur.ffGrace). Forced groundings
// (flags.ground: Gravity Well, Overwhelming Force, Weightless) deal no Freefall damage. A Floating character doesn't fall, except
// when someone else ends their Levitation (ruling).
//   Subsurface: Hidden while Submerged (the Hidden status, src Subsurface); Surface / Submerge for 1 AP each, Submerging at least 1
// Turn after Surfacing (cur.surfT: the turn they Surfaced); Surfacing and becoming Grounded for an Additional 1 AP (2 AP Submerged,
// 1 AP Surfaced; the Doc of 2026-12-11); Direct Damage to the Earth adds up within 1 Turn (cur.earthDmg, reset at the start of
// their Turn): 360 forces them to
// Surface, 720 Grounds them, and the hit that brings them out deals its damage to All Body Parts; Surfaced, only the top half can
// be Targeted (no Legs, Snake Body, Stomach, genitals, Ass or Tails).
const ELEVS = ["Airborne", "Floating", "Grounded", "Subsurface"];
const ELEV_NEAR = {
  Airborne: ["Airborne", "Floating"],
  Floating: ["Airborne", "Floating", "Grounded"],
  Grounded: ["Floating", "Grounded", "Subsurface"],
  Subsurface: ["Grounded", "Subsurface"]
};
const ELEV_ST = ["Airborne", "Floating", "Subsurface"];
// Floating & Airborne: Immunity to the following (Subsurface: the same list without Earthquake)
const ELEV_IMMUNE = [
  "Knock Down",
  "P.R.I.S.O.N",
  "PRISON",
  "Shinobi No Jutsu: Traps",
  "Rune Trap",
  "Sticky Goop: Gooey Trap",
  "Devious Trap",
  "Earthquake"
];
const elevHas = (st, n) => !!st && (st.status || []).some(s => s.name === n);
function elevOf(st) {
  if (!st || !st.status) return "Grounded";
  if (elevHas(st, "Subsurface")) return "Subsurface";
  if (elevHas(st, "Airborne")) return "Airborne";
  if (elevHas(st, "Floating")) return "Floating";
  return "Grounded";
}
const aloft = st => ["Airborne", "Floating"].includes(elevOf(st));
const submerged = st => elevOf(st) === "Subsurface" && (st.cur || {}).surfT == null;
// forcibly Grounded by gravity (flags.ground: Gravity Well, Overwhelming Force, Weightless)
const elevPinned = st => !!(st && st.temps && st.temps.some(e => e.flags && e.flags.ground));
// White Projectile on the Wings: no Airborne extra Evasion Roll, and Near-Ranged Actions reach them whatever the Elevation (ruling)
const wingsGlued = st => !!st && !!fxNamed(st, "White Projectile (Wings)");
// a and b can use Near-Ranged Actions on each other (the Near-Ranged Interaction table); a Submerged character reaches nobody else
function elevReach(a, b) {
  if (!a || !b || a === b) return true;
  if (submerged(a)) return false;
  if (wingsGlued(a) || wingsGlued(b)) return true;
  return ELEV_NEAR[elevOf(a)].includes(elevOf(b));
}
const nearReach = (a, b) => a === b || (rangeBetween(a, b) === "Near" && elevReach(a, b));
// the level's Immunities (immuneTo): the name of the level, or ""
function elevImmune(st, n, b) {
  const l = elevOf(st);
  if (l === "Grounded") return "";
  if (l === "Subsurface" && (n === "Earthquake" || b === "Earthquake")) return "";
  return ELEV_IMMUNE.includes(n) || ELEV_IMMUNE.includes(b) || ["Shinobi No Jutsu", "Sticky Goop"].includes(b) ? l : "";
}
// Floating & Airborne: Restraint Pacification Equipment doesn't Disable Evasion or Physically Changing Position (engine restraintFree)
const elevRestraintFree = st => aloft(st);
// Floating & Airborne: Can freely Change Position while Threatened or Surrounded
const elevFreeMove = st => aloft(st);
// Wondrous Wings that work: not broken, Bound or damaged, and not Disabled (forcibly Grounded)
function wingsWork(st) {
  const o = recOf(st, "Wondrous Wings");
  if (!o || !hasName(st, "Wondrous Wings")) return false;
  const wHP = st.hp && st.hp.Wings,
    wMax = (st.hpMax && st.hpMax.Wings) ?? 1;
  return !(o.c || {})["Wings broken (−20 EVA)"] && !(wHP != null && wHP < wMax) && !(st.bound || {}).Wings;
}
const liftOn = st => typeof liftWorks === "function" && liftWorks(st);
// the Airborne character st holds by a Bound part (Special Note For Airborne Characters: the grip keeps them up)
const elevGrip = st =>
  TABS.find(
    t =>
      t !== st &&
      elevOf(t) === "Airborne" &&
      Object.entries(t.boundBy || {}).some(([l, b]) => b && t.bound[l] && b.by === TAB_ID(st))
  );
// Special Note For Airborne Characters: kept up only by the grip (a Jump! / Toss! character Grappling an Airborne one), and the one
// held by such a grip: Evasion Disabled for both (engine compute)
function gripOnly(st) {
  if (elevOf(st) !== "Airborne") return false;
  const m = elevMeans(st, "Airborne");
  return m.length > 0 && m.every(x => /^grip on /.test(x));
}
const elevGripLock = st => gripOnly(st) || TABS.some(h => h !== st && elevGrip(h) === st && gripOnly(h));
// what keeps st at the level lvl now: a list of sources ([] = nothing)
function elevMeans(st, lvl, src) {
  const out = [];
  if (!st || lvl === "Grounded") return ["Grounded"];
  if (buoyLock(st) && elevOf(st) === lvl) return ["Buoyancy Lock"];
  if (elevPinned(st)) return out;
  if (typeof appGhost === "function" && appGhost(st)) out.push("Apparition"); // "Not even gravity can affect them"
  if (st.cur && st.cur.elevGM === lvl) out.push("GM");
  if (lvl === "Subsurface") return out.concat(elevHas(st, "Subsurface") ? ["Subsurface"] : []);
  for (const e of fxLive(st)) {
    const f = e.flags || {};
    if (f.liftUp || (lvl === "Airborne" && f.airborne) || (lvl === "Floating" && f.floating)) out.push(e.name);
  }
  if (wingsWork(st)) out.push("Wondrous Wings");
  if (lvl === "Airborne" && elevGrip(st)) out.push("grip on " + tabName(elevGrip(st)));
  {
    const c = fxNamed(st, "Carried"),
      by = c && c.flags && tabOf(c.flags.carriedBy);
    if (by && by !== st && elevOf(by) === lvl) out.push("Carry!");
  }
  if (REG_N) {
    const r = regFirst("staysAirborne", st, src || "");
    if (r) out.push(typeof r === "string" ? r : "staysAirborne");
  }
  return out;
}
// the means to Land Safely now (Wondrous Wings, Jump! / Vacuum Jump! with no Leg or Snake Body Bound or at 0 HP, Flight, the Umbrella,
// Teleportation, being Carried): its name, or ""
function safeLand(st) {
  if (wingsWork(st)) return "Wondrous Wings";
  if (fxLive(st).some(e => e.name === "Flight")) return "Flight";
  if (regRule(st, "safeLanding")) {
    const c = computeFor(st);
    if (!c.parts.some(p => /Leg|Snake/.test(p.n) && (c.hpOf(p.n) <= 0 || st.bound[p.n]))) return "Jump!";
  }
  if ((st.items || []).some(o => o.eq && !o.dropped && BYKEY[o.key] && BYKEY[o.key].n === "Umbrella"))
    return "Umbrella";
  if (hasName(st, "Teleportation")) return "Teleportation";
  {
    const c = fxNamed(st, "Carried"),
      by = c && c.flags && tabOf(c.flags.carriedBy);
    if (by && by !== st) return "Carry!";
  }
  return "";
}
// out of Freefall / off the level, no damage
function elevClear(st) {
  if (buoyLock(st)) return; // can't be Removed or Changed (reg/elemental-tech.js)
  st.status = st.status.filter(
    s => !ELEV_ST.includes(s.name) && s.name !== "Freefall" && !(s.name === "Hidden" && s.src === "Subsurface")
  );
  delete st.cur.ff;
  delete st.cur.ffGrace;
  delete st.cur.surfT;
  delete st.cur.earthDmg;
}
// st is now at lvl (from src); "Subsurface" starts Submerged
function elevSet(st, lvl, src) {
  const had = elevOf(st);
  if (buoyLock(st)) return had;
  elevClear(st);
  if (lvl !== "Grounded") st.status.push({ name: lvl, turns: null, src: src || "" });
  if (lvl === "Subsurface") st.status.push({ name: "Hidden", turns: null, src: "Subsurface" });
  if (had !== lvl) elevCarry(st, lvl, src);
  return lvl;
}
// a character who changes Elevation brings their Carried Allies and the Opponents they Drag along (Carry!, Drag!)
function elevCarry(st, lvl, src) {
  TABS.forEach(t => {
    if (t === st) return;
    const c = fxNamed(t, "Carried");
    const carried = c && c.flags && c.flags.carriedBy === TAB_ID(st);
    const dragged =
      hasName(st, "Drag!") &&
      !isAlly(t, st) &&
      !computeFor(st).dice.disabled.has("EVA") &&
      (computeFor(t).stats.BPD | 0) <= (computeFor(st).stats.BPD | 0) &&
      (Object.entries(t.boundBy || {}).some(([l, b]) => b && t.bound[l] && b.by === TAB_ID(st)) ||
        Object.entries(st.boundBy || {}).some(([l, b]) => b && st.bound[l] && b.by === TAB_ID(t)));
    // Follow!: only to an Elevation they can reach (ruling 2026-12-08), for free with the one they follow
    const f = fxNamed(t, "Following");
    if (!carried && !dragged && f && f.flags && f.flags.follow === TAB_ID(st) && elevOf(t) !== lvl) {
      const w = elevWays(t)[lvl];
      if (w) {
        elevSet(t, lvl, w.src);
        if (w.src === "Artificial Lift" && lvl !== "Grounded") elevLiftFx(t);
        (t.log = t.log || []).unshift({
          title: "Follow!",
          body: "follows " + tabName(st) + " to " + lvl,
          turn: t.cur.turn,
          t: Date.now()
        });
      }
      return;
    }
    if (!carried && !dragged) return;
    if (elevOf(t) === lvl) return;
    const x = elevForce(t, lvl, carried ? "Carry!" : "Drag!");
    if (x)
      (t.log = t.log || []).unshift({ title: carried ? "Carry!" : "Drag!", body: x, turn: t.cur.turn, t: Date.now() });
  });
}
// Freefall starts: they land at the start of their next Turn (kind "jump": Jump!'s own landing, no Freefall status)
function freefallStart(st, src, kind) {
  if (st.cur.ff || buoyLock(st)) return "";
  st.cur.ff = { src: src || "", kind: kind || "fall" };
  if (kind !== "jump" && !elevHas(st, "Freefall")) st.status.push({ name: "Freefall", turns: null, src: src || "" });
  return kind === "jump" ? "" : (src ? src + ": " : "") + "Freefall (lands at the start of their next Turn)";
}
// the landing: Grounded; damage and Knock Down unless they can Land Safely (or the landing is forced by gravity)
function freefallLand(st, forced) {
  const src = (st.cur.ff || {}).src || "",
    kind = (st.cur.ff || {}).kind;
  const was = elevOf(st);
  elevClear(st);
  if (was === "Grounded" && !kind) return "";
  const safe = forced ? "forcibly Grounded" : kind === "float" ? "Floating" : safeLand(st);
  if (safe) return (src ? src + ": " : "") + "lands safely (" + safe + ")";
  const c = computeFor(st);
  const d = Math.ceil(c.totalHPmax * 0.2);
  c.parts.forEach(p => {
    st.hp[p.n] = Math.max(0, c.hpOf(p.n) - d);
  });
  let kd = "";
  if (!immuneTo(st, "Knock Down") && !st.status.some(s => s.name === "Knock Down")) {
    st.status.push({
      name: "Knock Down",
      turns: STATUS["Knock Down"] && STATUS["Knock Down"].turns != null ? STATUS["Knock Down"].turns : null
    });
    statusHook(st, "Knock Down");
    kd = ", Knock Down";
  }
  return (src ? src + ": " : "") + "Freefall landing, −" + d + " HP to every body part" + kd;
}
// st forced to the level lvl (Push & Pull, Polarity Charge, Honeyed Words, Drag!, Carry!, Exchange, Toss!, Teleportation): only the
// move, nothing keeps them there. Airborne with no means: Freefall (opt.grace: 1 Turn Airborne first, Teleportation). Floating with no
// means: down at the start of their next Turn, no damage. Grounded from the air: a forced grounding, no damage. Returns the text
function elevForce(st, lvl, src, opt) {
  const was = elevOf(st);
  if (was === lvl) return "";
  if (buoyLock(st)) return tabName(st) + " stays " + was + " (Buoyancy Lock)";
  if (lvl !== "Grounded" && !elevOk(lvl)) return tabName(st) + " can't be made " + lvl + " here (Environment)";
  elevSet(st, lvl, src);
  if (lvl === "Grounded")
    return tabName(st) + " " + (was === "Subsurface" ? "brought up" : "brought down") + " (Grounded)";
  if (lvl === "Subsurface") {
    st.cur.surfT = st.cur.turn;
    st.status = st.status.filter(s => !(s.name === "Hidden" && s.src === "Subsurface"));
    return tabName(st) + " made Subsurface (Surfaced)";
  }
  if (elevMeans(st, lvl, src).length) return tabName(st) + " made " + lvl;
  if (lvl === "Floating") {
    st.cur.ff = { src, kind: "float" };
    return tabName(st) + " made Floating (down at the start of their next Turn)";
  }
  if (opt && opt.grace) {
    st.cur.ffGrace = { src };
    return tabName(st) + " made Airborne for 1 Turn, then Freefall";
  }
  return tabName(st) + " made Airborne · " + freefallStart(st, src);
}
// Environmental Circumstances: the levels the GM made Unavailable here (ENC.elevOff)
const elevOk = lvl => !((ENC.elevOff || {})[lvl] && lvl !== "Grounded");
// the voluntary ways st can change level now: {level: {ap, src, cancel}} (the cheapest for each)
function elevWays(st) {
  const W = {},
    add = (lvl, ap, src, cancel) => {
      if (!elevOk(lvl) || elevOf(st) === lvl) return;
      if (!W[lvl] || W[lvl].ap > ap) W[lvl] = { ap, src, cancel: cancel || "" };
    };
  if (elevPinned(st) || buoyLock(st)) return W;
  // Apparition: "They can freely change to Any Elevation Level for 1 AP" (while a ghost, not Made Physical)
  if (typeof appGhost === "function" && appGhost(st)) ELEVS.forEach(l => add(l, 1, "Apparition"));
  if (elevOf(st) === "Subsurface") {
    // Surfacing is its own action; "or become Grounded by spending an Additional 1 AP": 2 AP Submerged, 1 AP once Surfaced; any
    // other level is the GM's (or a 1 AP change the Environment allows)
    add("Grounded", submerged(st) ? 2 : 1, submerged(st) ? "Surfacing" : "Surfaced");
    if (st.cur.elevEnv) ["Airborne", "Floating", "Grounded"].forEach(l => add(l, 1, "Environment"));
    return W;
  }
  // Incorporeal: "granting them the ability to sink into the ground below. Can change their Elevation Level to Subsurface for 1 AP"
  if (fxLive(st).some(e => e.name === "Incorporeal")) add("Subsurface", 1, "Incorporeal");
  if ((st.items || []).some(o => itemActive(o) && drillOn(o))) add("Subsurface", 1, "S.C.R.E.W");
  if (hasName(st, "Burrow!") && elevOf(st) === "Grounded" && !neutralOff(st))
    add("Subsurface", burrowCost(st), "Burrow!");
  if (wingsWork(st)) ["Grounded", "Floating", "Airborne"].forEach(l => add(l, 0, "Wondrous Wings"));
  if (liftOn(st)) ["Grounded", "Floating", "Airborne"].forEach(l => add(l, 1, "Artificial Lift"));
  const fl = fxLive(st).find(e => e.name === "Flight"),
    lv = fxLive(st).find(e => e.name === "Levitation");
  if (fl) {
    add("Airborne", 0, "Flight");
    add("Grounded", 1, "Flight", "Flight");
  }
  if (lv) {
    add("Floating", 0, "Levitation");
    add("Grounded", 1, "Levitation", "Levitation");
  }
  if (st.cur.elevEnv) ELEVS.forEach(l => add(l, 1, "Environment"));
  return W;
}
// a voluntary change of level (the Elevation buttons)
function elevChange(st, lvl) {
  const w = elevWays(st)[lvl];
  if (!w) return note(tabName(st) + " can't become " + lvl + " now.");
  if (st.cur.inBattle && w.ap && st.cur.ap < w.ap) return note("Needs " + w.ap + " AP (has " + st.cur.ap + ").");
  if (st.cur.inBattle && w.ap) st.cur.ap -= w.ap;
  let x = "";
  if (w.cancel) {
    const e = fxNamed(st, w.cancel);
    if (e) {
      const s = e.sus && tabOf(e.sus.by);
      if (s && e.sus.link) sustainCancel(s, e.sus.link, "became Grounded");
      else removeEffect(st, e.id);
      x = " · " + w.cancel + " Cancelled";
    }
  }
  elevSet(st, lvl, w.src);
  // the S.C.R.E.W and Burrow! carve their way down: Submerged at once. Others come up Surfaced; Submerging is its own 1 AP
  if (lvl === "Subsurface" && w.src !== "S.C.R.E.W" && w.src !== "Burrow!") {
    st.status = st.status.filter(s => !(s.name === "Hidden" && s.src === "Subsurface"));
    st.cur.surfT = st.cur.turn;
  }
  if (w.src === "Artificial Lift" && lvl !== "Grounded") elevLiftFx(st);
  if (w.src === "Artificial Lift" && lvl === "Grounded") {
    const e = fxNamed(st, LIFT_FX);
    if (e) removeEffect(st, e.id);
  }
  log("Elevation", tabName(st) + " → " + lvl + " (" + w.src + (w.ap ? ", " + w.ap + " AP" : ", 0 AP") + ")" + x);
  commit();
}
// the Artificial Lift's effect (it keeps them at either level while the item works)
function elevLiftFx(st) {
  if (fxNamed(st, LIFT_FX)) return;
  addEffect(st, {
    name: LIFT_FX,
    src: "Artificial Lift",
    flags: { liftUp: 1 },
    note: "Kept Floating or Airborne by the Artificial Lift; the item Destroyed or Disabled while up: Freefall (turned off: lands safely)"
  });
}
// ---- Subsurface actions
function elevSurface(st) {
  if (!submerged(st)) return;
  if (st.cur.inBattle && st.cur.ap < 1) return note("Needs 1 AP.");
  if (st.cur.inBattle) st.cur.ap--;
  st.cur.surfT = st.cur.turn;
  st.status = st.status.filter(s => !(s.name === "Hidden" && s.src === "Subsurface"));
  log("Surfaced", tabName(st) + " Surfaces (1 AP): no longer Hidden; only their top half can be Targeted");
  commit();
}
const submergeBlock = st =>
  elevOf(st) !== "Subsurface" || submerged(st)
    ? "not Surfaced"
    : (st.cur.turn | 0) <= (st.cur.surfT | 0)
      ? "they must wait at least 1 Turn after Surfacing"
      : "";
function elevSubmerge(st) {
  const b = submergeBlock(st);
  if (b) return note(tabName(st) + " can't Submerge: " + b + ".");
  if (st.cur.inBattle && st.cur.ap < 1) return note("Needs 1 AP.");
  if (st.cur.inBattle) st.cur.ap--;
  delete st.cur.surfT;
  if (!elevHas(st, "Hidden")) st.status.push({ name: "Hidden", turns: null, src: "Subsurface" });
  log("Submerged", tabName(st) + " Submerges (1 AP): Hidden");
  commit();
}
// Direct Damage to the Earth above a Submerged character (it adds up within 1 Turn: reset at the start of their Turn): 360 forces
// them to Surface, 720 Grounds them; the hit that brings them out deals its damage to All Body Parts
function earthHit(t, d) {
  d = Math.max(0, d | 0);
  if (!d || elevOf(t) !== "Subsurface" || !submerged(t)) return "";
  const n = (t.cur.earthDmg | 0) + d;
  t.cur.earthDmg = n;
  if (n < 360) return "the Earth above " + tabName(t) + " takes " + d + " (" + n + " / 360)";
  const c = computeFor(t);
  c.parts.forEach(p => {
    t.hp[p.n] = Math.max(0, c.hpOf(p.n) - d);
  });
  if (n >= 720) {
    elevSet(t, "Grounded", "Earth destroyed");
    return (
      "the Earth above " + tabName(t) + " is destroyed (" + n + "): forcibly Grounded, −" + d + " HP to every body part"
    );
  }
  delete t.cur.earthDmg;
  t.cur.surfT = t.cur.turn;
  t.status = t.status.filter(s => !(s.name === "Hidden" && s.src === "Subsurface"));
  return (
    "the Earth above " + tabName(t) + " gives way (" + n + "): forcibly Surfaced, −" + d + " HP to every body part"
  );
}
// Surfaced: only the top half can be Targeted (ruling 2026-12-08)
const SURF_PARTS = /Leg|Foot|Feet|Snake Body|Tail|Stomach|Hips|Ass|Genital|Pussy|Cock|Balls|Clit/;
const SURF_ZONES = ["A", "P", "CT", "CK", "TAIL", "SNAKE", "NE"];
function surfBlock(t, part, zone) {
  if (!t || elevOf(t) !== "Subsurface" || t === ST) return "";
  if ((part && SURF_PARTS.test(part)) || (zone && SURF_ZONES.includes(zone)))
    return "Surfaced: only the top half of " + tabName(t) + " can be Targeted";
  return "";
}
// a Near-Ranged Action (Physical Offensive Rolls with no Range, Spells that only reach Near) against targets at an Elevation the
// table says No to; a Submerged character can only Target themselves or their Items
function elevBlock(T, nearOnly) {
  if (submerged(ST) && T.some(t => t !== ST && !reachPast(ST, t)))
    return tabName(ST) + " is Submerged (Subsurface): they can only Target themselves or their Items";
  if (!nearOnly) return "";
  const far = T.filter(t => t !== ST && rangeBetween(ST, t) === "Near" && !elevReach(ST, t) && !reachPast(ST, t));
  return far.length
    ? "Near-Ranged Actions can't reach " +
        far.map(t => tabName(t) + " (" + elevOf(t) + ")").join(", ") +
        " from " +
        elevOf(ST)
    : "";
}
// ---- every commit (Flight's always.sync): the levels follow their means
function elevSync(st) {
  if (!st || !st.status || !st.cur) return;
  if (elevPinned(st) && !buoyLock(st)) {
    if (aloft(st) || st.cur.ff) {
      const x = freefallLand(st, true);
      if (x) (st.log = st.log || []).unshift({ title: "Grounded", body: x, turn: st.cur.turn, t: Date.now() });
    }
    return;
  }
  const l = elevOf(st);
  if (l === "Airborne" && !st.cur.ff && !st.cur.ffGrace) {
    const s = st.status.find(x => x.name === "Airborne") || {};
    if (!elevMeans(st, "Airborne", s.src).length) {
      const x = freefallStart(st, s.src || "lost the means to stay Airborne");
      if (x) (st.log = st.log || []).unshift({ title: "Freefall", body: x, turn: st.cur.turn, t: Date.now() });
    }
  }
  if (l === "Floating" && !st.cur.ff) {
    const s = st.status.find(x => x.name === "Floating") || {};
    if (!elevMeans(st, "Floating", s.src).length) {
      // Levitation ended by someone else: Freefall (ruling 2026-12-08); otherwise they settle down Grounded
      if (s.src === "Levitation") {
        const x = freefallStart(st, "Levitation");
        if (x) (st.log = st.log || []).unshift({ title: "Freefall", body: x, turn: st.cur.turn, t: Date.now() });
      } else elevClear(st);
    }
  }
  if (l === "Subsurface" && st.cur.surfT == null && !elevHas(st, "Hidden"))
    st.status.push({ name: "Hidden", turns: null, src: "Subsurface" });
  if (l !== "Subsurface") st.status = st.status.filter(x => !(x.name === "Hidden" && x.src === "Subsurface"));
  if (!st.cur.ff && elevHas(st, "Freefall")) st.status = st.status.filter(x => x.name !== "Freefall");
}
// ---- the start of their Turn: Teleportation's grace Turn ends; a Freefall lands
function elevTurnStart(st, notes) {
  delete st.cur.earthDmg; // "within 1 Turn": the damage to the Earth above them starts again
  if (st.cur.ffGrace) {
    const g = st.cur.ffGrace;
    delete st.cur.ffGrace;
    if (elevOf(st) === "Airborne" && !elevMeans(st, "Airborne", g.src).length) {
      const x = freefallStart(st, g.src);
      if (x) notes.push(x);
    }
    return;
  }
  if (!st.cur.ff) return;
  const l = elevOf(st);
  if (l !== "Grounded" && elevMeans(st, l, st.cur.ff.src).length) {
    delete st.cur.ff;
    st.status = st.status.filter(x => x.name !== "Freefall");
    notes.push("Freefall: caught (" + elevMeans(st, l).join(", ") + ")");
    return;
  }
  const x = freefallLand(st);
  if (x) notes.push(x);
}
// ---- the Airborne extra Evasion Roll: One Additional Evasion Roll after a Failed Roll, once per Failed Roll with no limit per Turn
// (ruling 2026-12-08); Jet Boots give one while Floating; White Projectile on the Wings takes the Airborne one away
const elevExtraEva = st =>
  (elevOf(st) === "Airborne" && !wingsGlued(st)) ||
  (elevOf(st) === "Floating" && (st.items || []).some(o => itemActive(o) && BYKEY[o.key].n === "Jet Boots"));
// ---- the Encounter panel: the active character's level, the ways to change it, Subsurface actions, the GM's Environment
function elevBarHTML() {
  if (!TABS.length) return "";
  const st = ST,
    l = elevOf(st),
    W = elevWays(st);
  const btn = (a, lab, t, x) =>
    `<button class="sm" data-a="${a}" ${x ? `data-k="${esc(x)}"` : ""} title="${esc(t)}">${esc(lab)}</button>`;
  const ways = Object.entries(W)
    .map(([lvl, w]) =>
      btn(
        "elevGo",
        lvl + " (" + w.ap + " AP)",
        "Become " + lvl + " with " + w.src + (w.cancel ? " (Cancels " + w.cancel + ")" : ""),
        lvl
      )
    )
    .join("");
  const sub =
    l === "Subsurface"
      ? submerged(st)
        ? btn("elevSurface", "Surface (1 AP)", "Come up to Target outside their Inventory: no longer Hidden")
        : btn(
            "elevSubmerge",
            "Submerge (1 AP)",
            submergeBlock(st) || "Back underground: Hidden, can only Target themselves or their Items"
          )
      : "";
  const ff = st.cur.ff
    ? ` <span class="chip neg" title="Lands at the start of their next Turn">${st.cur.ff.kind === "jump" ? "Jump!: lands next Turn" : st.cur.ff.kind === "float" ? "settles next Turn" : "Freefall"}</span>`
    : st.cur.ffGrace
      ? ' <span class="chip neg" title="Teleported up: 1 Turn Airborne, then Freefall">Airborne for 1 Turn</span>'
      : "";
  const digL = TABS.filter(t => t !== st && submerged(t));
  const dig = digL.length
    ? `<span class="pmove small">Earth above ${digL
        .map(
          t =>
            `${esc(tabName(t))} (${t.cur.earthDmg | 0} / 360) <button class="sm" data-a="elevDig" data-k="${TAB_ID(t)}" title="Direct Damage dealt to the Earth above them: it adds up within 1 Turn (360: forced to Surface; 720: Grounded); the hit that brings them out deals its damage to All Body Parts. AOE doesn't hit the Earth.">Damage the Earth</button>`
        )
        .join(" ")}</span>`
    : "";
  const gm = `<details class="encinfo"><summary title="GM: Environmental Circumstances">GM</summary><div class="flex small" style="flex-wrap:wrap;gap:6px"><label class="inline">Set ${esc(tabName(st))} to <select data-a="elevGM" data-ev="change" style="width:auto">${ELEVS.map(x => `<option ${x === l ? "selected" : ""}>${x}</option>`).join("")}</select></label><label class="inline"><input type="checkbox" data-a="elevEnv" data-ev="change" ${st.cur.elevEnv ? "checked" : ""}> may change Elevation for 1 AP</label><span class="muted">Unavailable here:</span>${ELEVS.filter(
    x => x !== "Grounded"
  )
    .map(
      x =>
        `<label class="inline"><input type="checkbox" data-a="elevOff" data-k="${x}" data-ev="change" ${(ENC.elevOff || {})[x] ? "checked" : ""}> ${x}</label>`
    )
    .join(
      ""
    )}</div><div class="tiny muted">Environmental Circumstances: a level can be Unavailable, assigned by the GM (it holds them there), or reachable for 1 AP when the setting allows it.</div></details>`;
  return `<div class="pelev flex small" style="flex-wrap:wrap;gap:6px;margin:6px 0"><span>Elevation: <b>${esc(l)}</b>${l === "Subsurface" ? (submerged(st) ? " (Submerged: Hidden)" : " (Surfaced)") : ""}</span>${ff}${ways}${sub}${dig}${gm}</div>`;
}
const ELEV_ACT = {
  elevGo(el) {
    elevChange(ST, el.dataset.k);
  },
  elevSurface() {
    elevSurface(ST);
  },
  elevSubmerge() {
    elevSubmerge(ST);
  },
  async elevDig(el) {
    const t = tabOf(el.dataset.k);
    if (!t) return;
    const v = await askText("Direct Damage dealt to the Earth above " + tabName(t) + ":", "");
    if (v == null || !(+v > 0)) return;
    log("Earth", earthHit(t, +v));
    commit();
  },
  elevGM(el) {
    const lvl = el.value;
    if (lvl === "Grounded") {
      delete ST.cur.elevGM;
      elevSet(ST, "Grounded", "GM");
    } else {
      elevSet(ST, lvl, "GM");
      ST.cur.elevGM = lvl;
    }
    log("Elevation", tabName(ST) + " set to " + lvl + " by the GM");
    commit();
  },
  elevEnv(el) {
    if (el.checked) ST.cur.elevEnv = 1;
    else delete ST.cur.elevEnv;
    commit();
  },
  elevOff(el) {
    ENC.elevOff = ENC.elevOff || {};
    if (el.checked) ENC.elevOff[el.dataset.k] = 1;
    else delete ENC.elevOff[el.dataset.k];
    commit();
  }
};
