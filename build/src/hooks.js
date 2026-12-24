// ======================= GROUP AURAS, SENSITIVITY & PENETRATION HOOKS =======================
const HEIGHTS = ["Mini", "Shorty", "Petite", "Standard", "Lanky", "Statuesque", "Giant"];
const heightTier = st => {
  const o = st.chars.find(
    o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].g === "Height" && BYKEY[o.key].s === "Main"
  );
  const s = fxFlag(st, "heightShift");
  return clamp((o ? HEIGHTS.indexOf(BYKEY[o.key].n) : 3) + (s ? s.flags.heightShift | 0 : 0), 0, 6);
};
const nearOf = st => TABS.filter(t => t !== st && rangeBetween(st, t) === "Near");
// Near, plus Far when the boost on Trait n raises its range to "Near and Far"
const reachOf = (st, n) =>
  TABS.filter(t => t !== st && (rangeBetween(st, t) === "Near" || (rangeBetween(st, t) === "Far" && boosted(st, n))));
const blessingOn = (st, n) => st.bc.some(o => BYKEY[o.key] && BYKEY[o.key].n === n && !o.dis && bLive(st, o));
// a character's Resistance Roll against a fixed number (On Your Knees, Heartthrob, Pheromone Attraction, Fatigue…)
// "Has a Chance to inflict" a Special Status Effect: it lands when the Reactionary Roll against the Trait (the last resCheck) failed
// in the bottom 20% of its dice (Base Mechanics, Special Status Effects). Returns the note, or ""
let RES_LAST = null; // the last resCheck (not saved with the character)
function specialChance(st, n, src) {
  const L = RES_LAST && RES_LAST.st === st ? RES_LAST : null;
  RES_LAST = null;
  if (!L || L.ok || !L.bot || st.status.some(s => s.name === n)) return "";
  if (immuneTo(st, n)) return "";
  statusOn(st, n);
  const t = n + " (" + src + ": failed in the bottom 20%)";
  st.log.unshift({ title: "Status Effect", body: t, turn: st.cur.turn, t: Date.now() });
  return t;
}
// the same for a roll that landed after its target failed to contest it: p.defBot is set when the last failed Reactionary Roll
// was in the bottom 20% of its dice (encounter.js incDefend); a roll accepted without contest has no Reactionary Roll
// Level Drain (a Successful Drain) and Anima (a Top 20% roll): the attacker A picks One Special Status Effect to inflict on T
const SPECIAL_FOUR = ["Heartache", "Stunted", "Vulnerable", "Weakness"];
function specialPick(A, T, src) {
  if (!A || !T) return "";
  const L = SPECIAL_FOUR.filter(n => !immuneTo(T, n));
  if (!L.length) return "";
  (A.prompts = A.prompts || []).push({
    id: uid(),
    title: src,
    text: src + ": inflict One Special Status Effect of your choice on " + tabName(T) + " (3 Turns).",
    btns: L.map(n => ({ label: n, fn: "specPick", arg: TAB_ID(T) + "|" + n + "|" + src })).concat([
      { label: "None", fn: "none" }
    ])
  });
  return src + ": a Special Status Effect for " + tabName(T) + " to pick";
}
// a Special Status Effect put on (or back to 3 Turns if they already have it)
function specialSet(t, n) {
  if (immuneTo(t, n)) return tabName(t) + " is immune to " + n;
  const s = t.status.find(x => x.name === n);
  if (s) s.turns = 3;
  else statusOn(t, n);
  return tabName(t) + ": " + n + (s ? " (back to 3 Turns)" : " (3 Turns)");
}
function specialOnHit(st, n, src, p) {
  if (!p || !p.defBot || st.status.some(s => s.name === n) || immuneTo(st, n)) return "";
  statusOn(st, n);
  const t = n + " (" + src + ": the Reactionary Roll failed in the bottom 20%)";
  st.log.unshift({ title: "Status Effect", body: t, turn: st.cur.turn, t: Date.now() });
  return t;
}
// need: the number to reach; one the action doesn't state is 50 (user ruling 2026-11-24, Lofty)
function resCheck(st, need, label) {
  if (need == null) need = 50;
  const pre = REG_N ? regFirst("resPre", st, need, label) : "";
  if (pre) {
    RES_LAST = { st, ok: true, bot: false };
    st.log.unshift({ title: label + ": resisted", body: pre, turn: st.cur.turn, t: Date.now() });
    return true;
  }
  const sf = sealFail(st, "RES", label); // Raum, Caim
  if (sf) {
    RES_LAST = { st, ok: false, bot: false };
    st.log.unshift({ title: label + ": Resistance failed", body: sf, turn: st.cur.turn, t: Date.now() });
    return false;
  }
  const sC = computeFor(st);
  const d = sC.dice.RES || 100,
    r = eliBest(st, rnd(d), d);
  const t = oriasTake(st, "RES") || fl(r * (sC.rolls.RES.factor || 1)) + (sC.rolls.RES.add | 0);
  const ok = t >= need;
  RES_LAST = { st, ok, bot: r <= fl(d * 0.2) };
  if (REG_N) regFire("resDone", st, need, label, ok);
  st.log.unshift({
    title: label + ": Resistance " + t + " vs " + need,
    body: ok ? "resisted" + epiphany(st) : "failed" + raumHit(st, resBy(st)),
    turn: st.cur.turn,
    t: Date.now()
  });
  return ok;
}

// ---- extra group modifiers (added to encMods): the records' groupMods
function auraMods(st) {
  const d = groupDyn(st);
  const mem = d.g ? d.g.members.map(tabOf).filter(s => s && s !== st) : [];
  return regFire("groupMods", st, d, mem).flat();
}

// ---- checks before acting against / moving / casting (run in doCombatRoll and moveTo): the records' actGate
// (text = the action is lost or changed, "fatigue" = the Spell costs double Mana)
function actGate(key, spell, ts) {
  return regFirst("actGate", ST, key, spell, ts, rollTargets()) || "";
}

// ---- start of a character's turn (from End Turn), before the Blessing & Curse band: turnStart orders 0–10
function auraTurnStart(st, notes) {
  regFire("turnStart@0-10", st, notes);
}

// ---- Sensitivity hooks (doSensRoll reads ST.cur.sensMul / ST.cur.lewdHeal for this roll)
function sensOrgasm(total) {
  return regFire("orgasm", ST, total)
    .filter(x => typeof x === "string")
    .join(" · ");
}

// ---- penetration hooks: a hold that can't be released (the held one's records, then the penetrator's)
function releaseBlocked(t, hole, by) {
  const A = tabOf(by);
  return regFirst("releaseBlock", t, hole, A) || (A ? regFirst("releaseBlockBy", A, t, hole) : "") || "";
}

const HOOK_ACT = {};
