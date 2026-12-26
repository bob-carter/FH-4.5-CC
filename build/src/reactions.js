// ======================= REACTIONS & TRAIT SPELLS =======================
// Swift Form (Attack rolled with Evasion), Don't Think, Feel (1 AP perfect evade), Counter Dodge (free undodgeable follow-up
// after any dodge), Parry (Attack / Grapple instead of Evasion; a win hits back), and Magic Trait Spells in the Combat Roll list.
const DTF = "Don’t Think, Feel";
const DTF_PIERCE = ["Lock On", "Autosuggestion", "Quick Strike"]; // Lock On / Quick Strike only on the roll that used them (p.pierce)
// Swift Form (rule swiftForm): a roll on the Attack dice (Attacks, Attack specials and Trait Spells, Combat Spells) against Near opponents
// is rolled with Evasion's dice and modifiers. On unless unticked (roll.swift false); not while Evasion is disabled or a target isn't Near
function swiftKind() {
  const R = ST.roll,
    t = R.type || "";
  if (t === "ATT" || t.startsWith("SPELL:")) return true;
  const ts = curTraitSpell();
  if (ts) return ts.key === "ATT";
  const sr = t.startsWith("SR:") ? curSR() : null;
  return !!(sr && !sr.spell && srKey(sr) === "ATT");
}
function swiftWhyNot() {
  if (!regRule(ST, "swiftForm") || !swiftKind()) return "n/a";
  if (C.dice.disabled.has("EVA") || !(C.dice.EVA | 0)) return "Evasion is disabled";
  if (rollTargets().some(t => t !== ST && rangeBetween(ST, t) !== "Near")) return "only against Near opponents";
  return "";
}
const swiftOn = () => ST.roll.swift !== false && swiftWhyNot() === "";

// ---- Magic Trait Spells: roll type, tiers and targeting read from the trait header ("Active | Attack Roll | Immediate Spell | Single-Target / AOE | Tier: Any")
const TS_ROLL = {
  "Attack Roll": "ATT",
  "Grapple Roll": "GRA",
  "Lewd Roll": "LEW",
  "Curse Roll": "CUR",
  "Violate Roll": "VIO"
};
const PK_NAMES = PK_TIERS.map(t => t[0]);
function traitSpell(o) {
  const e = o && BYKEY[o.key];
  if (!e || e.b !== "Magic" || (REGS[e.n] || {}).notSpell || !/\bSpell\b/.test(e.meta || "")) return null;
  const m = e.meta;
  const rk = Object.keys(TS_ROLL).find(k => m.includes(k));
  const key = rk ? TS_ROLL[rk] : null;
  const tm = m.match(/Tier: ([^|]+)/);
  let tiers = tm ? (/Any/.test(tm[1]) ? PK_NAMES : PK_NAMES.filter(n => tm[1].includes(n))) : PK_NAMES;
  if (!tiers.length) tiers = PK_NAMES;
  const types = ["Single", "AOE", "Omni"].filter(t => m.includes(t === "Single" ? "Single-Target" : t));
  return { o, e, name: e.n, key: e.cdef ? cxKey(e.cdef, key) : key, tiers, types: types.length ? types : ["Single"] };
}
// Combat Spell forms (record slot spellForm): a Magic Trait that is cast as a Polemokinesis Combat Spell with its own dice / damage rules
function spellForms(st) {
  return REG_N
    ? regOwned(st)
        .filter(x => x[2].spellForm)
        .map(x => x[2].name)
    : [];
}
function spellFormOn(st) {
  const n = st.roll.spForm;
  if (!n || !spellForms(st).includes(n)) return null;
  return Object.assign({ name: n }, REGS[n].spellForm);
}
function ownedTraitSpells(st) {
  return st.traits
    .filter(o => o.on !== false)
    .concat(itemTraitRecs(st)) // an equipped Enhanced Armory item's Traits (reg/mods-tsuku.js)
    .concat(grantedTraitRecs(st)) // Traits a characteristic gives (Maternal Symbol: Dribble; boosts.js)
    .concat(tcWTRecs(st)) // a War Trophy's Spells it was made to cast, up to the Tier reached (reg/toolconv.js)
    .concat(rapeSpellRecs(st)) // an Equipped R.A.P.E's Traits, with its Mana (reg/body-m-r.js)
    .map(o => tcWTLimit(oseTier(st, traitSpell(o))))
    .filter(Boolean);
}
const curTraitSpell = () => {
  const t = ST.roll.type;
  if (!t.startsWith("TSPELL:")) return null;
  const id = t.slice(7);
  return tcWTLimit(
    oseTier(
      ST,
      traitSpell(
        ST.traits.find(o => o.id === id) ||
          itemTraitRecs(ST).find(o => o.id === id) ||
          grantedTraitRecs(ST).find(o => o.id === id) ||
          tcWTRecs(ST).find(o => o.id === id) || // a War Trophy's Spell (reg/toolconv.js)
          rapeSpellRecs(ST).find(o => o.id === id)
      )
    )
  );
};
function tsTier(ts) {
  if (CX_TIER) return CX_TIER; // a Modified Spell: the Tier of the Spell it uses (reg/custom.js)
  const R = ST.roll;
  return ts.tiers.includes(R.spTier) ? R.spTier : ts.tiers[0];
}
function tsType(ts) {
  const R = ST.roll;
  return ts.types.includes(R.spType) ? R.spType : ts.types[0];
}
function tsControls(ts) {
  return `<div><label>Spell Tier</label>${sel("roll.spTier", ts.tiers, tsTier(ts), ts.tiers.length < 2 ? "disabled" : "")}</div><div><label>Spell type</label>${sel(
    "roll.spType",
    ts.types.map(t => [t, t === "Single" ? "Single-Target" : t]),
    tsType(ts),
    ts.types.length < 2 ? "disabled" : ""
  )}</div><div class="shrink"><label>Mana</label><input class="n s" value="${ts.e.cdef ? tsMana(ts) : pkCost(tsTier(ts), tsType(ts), "Normal", 0)}" disabled></div>`;
}

// ---- incoming-roll reaction buttons (rendered beside Accept / Negate / Contest)
function reactButtons(p, next) {
  let b = "";
  const evaOK = (C.dice.EVA | 0) > 0 && !C.dice.disabled.has("EVA");
  if (p.undodge)
    return (
      `<span class="small warnline">Undodgeable (${esc(p.pierce && p.pierce.length ? p.pierce.join(", ") + ": no Mana Barrier, Shields, Block or Parry" + ((p.bypass || []).includes("Portal Creation") ? " or Portal Creation" : "") : p.stopped ? "held by Stop: no Evasion or Shield" : "Counter Dodge")})</span>` +
      (hasName(ST, DTF) && evaOK ? dtfBtn(p) : "")
    );
  if (p.parry) b += `<span class="small muted">Parry counter</span>`;
  if (hasName(ST, DTF) && evaOK) b += dtfBtn(p);
  if (regRule(ST, "parry") && next.includes("EVA") && !regFirst("rxBlock", ST, "Parry", p))
    b += ["ATT", "GRA"]
      .filter(k => (C.dice[k] | 0) > 0 && !C.dice.disabled.has(k))
      .map(
        k =>
          `<button class="sm alt" data-a="incParry" data-id="${p.id}" data-k="${k}" title="Parry: roll ${RNAME[k]} instead of Evasion (no AP). Win: the roll is negated and you get a free ${RNAME[k]} back. Lose: no Mana Barrier or Shield against it.">Parry: ${RNAME[k]} (d${C.dice[k]} ${sgn(C.rolls[k] ? C.rolls[k].add : 0)})</button>`
      )
      .join("");
  if (regRule(ST, "counterDodge"))
    b += `<button class="sm" data-a="incDodgedOther" data-id="${p.id}" title="Dodged it another way (Autosuggestion, Teleportation, …): the roll is negated and Counter Dodge is offered">Dodged another way</button>`;
  return b + rxAnyway(p);
}
// a Disabled reaction rolled anyway (the Automation setting): beside the answers the rules allow, never in their order
const rxAnyway = p =>
  !ruleFree()
    ? ""
    : [...new Set(defenseChain(p, C, ST, true, true).flat())]
        .filter(k => C.dice.disabled.has(k) && !(p.done || []).includes(k))
        .map(
          k =>
            `<button class="sm" data-a="incDefend" data-id="${p.id}" data-k="${k}" title="${esc(RNAME[k])} is disabled by a status effect: the Automation setting lets you roll it">${esc(RNAME[k])} anyway (disabled)</button>`
        )
        .join("");
const dtfBtn = p =>
  p.dtf
    ? `<span class="small muted">${esc(DTF)}: already tried on this roll</span>`
    : !apAhead(ST)
      ? `<span class="small muted">${esc(DTF)}: no AP left this turn or next</span>`
      : `<button class="sm alt" data-a="incDTF" data-id="${p.id}" title="${esc(DTF)}: spend 1 AP (this turn, or next turn's if none left) to perfectly evade. Attackers with ${DTF_PIERCE.join(" / ")} still hit on a 1 (d2).">${esc(DTF)} (1 AP)</button>`;
// "1 AP from either their Current Turn or Future Next Turn": as many as the next turn will have, no more (user ruling 2026-12-26)
const apAhead = st =>
  (st.cur.ap | 0) > 0 || (st.cur.apDebt | 0) < ((st === ST ? C : computeFor(st)).stats.AP | 0) + (st.cur.carry | 0);
function spendDTF() {
  if (ST.cur.ap > 0) {
    ST.cur.ap--;
    return "−1 AP";
  }
  ST.cur.apDebt = (ST.cur.apDebt | 0) + 1;
  return "−1 AP from next turn";
}

// ---- Counter Dodge: offer a free, undodgeable Physical Offensive Roll or Single-Target Minor Spell at the attacker
function offerCounter(p) {
  if (!regRule(ST, "counterDodge")) return;
  const A = tabOf(p.fromId);
  if (!A || A === ST) return;
  if (rangeBetween(ST, A) !== "Near") return; // Opponent must be Near
  const opts = ["ATT", "GRA", "LEW", "VIO"]
    .filter(k => (C.dice[k] | 0) > 0 && !C.dice.disabled.has(k))
    .map(k => ({ label: RNAME[k], fn: "counterGo", arg: { k, vs: p.fromId, kind: "dodge" }, cls: "primary" }));
  if (C.spell.some(s => s.tier === "Minor"))
    opts.push({
      label: "Minor Spell",
      fn: "counterGo",
      arg: { k: "SPELL:Minor", vs: p.fromId, kind: "dodge" },
      cls: "alt"
    });
  opts.push({ label: "No counter", fn: "none" });
  prompt_(
    "Counter Dodge",
    "Dodged " +
      p.from +
      "'s " +
      p.label +
      ". Follow up with an undodgeable Physical Offensive Roll or Single-Target Minor Spell against " +
      p.from +
      " (no AP; no Whirlwind Dance, Double Cast or Weapon Mastery). Pick it, choose their body part in the Actions and Reactions, then Roll.",
    opts
  );
}
// Dedicated Warrior (~Technique~) on Parry / Counter Dodge: One AOE can be used per Turn (cur.cntAOE: the turn it was used)
function counterAoeOK() {
  const c = ST.roll.counter;
  return !!(
    c &&
    dwFor(ST, c.kind === "parry" ? "parry" : "counterDodge") &&
    regRule(ST, c.kind === "parry" ? "parry" : "counterDodge") &&
    ST.cur.cntAOE !== ST.cur.turn
  );
}
// ---- Parry: after a successful Parry, a free follow-up with the roll used to parry (they can still defend against it)
function offerParry(p, k) {
  const A = tabOf(p.fromId);
  if (!A || A === ST) return;
  prompt_("Parry", "Free " + RNAME[k] + " vs " + p.from + " (0 AP).", [
    { label: RNAME[k] + " " + p.from, fn: "counterGo", arg: { k, vs: p.fromId, kind: "parry" }, cls: "primary" },
    { label: "Skip", fn: "none" }
  ]);
}
// a Counter Dodge roll lands automatically unless the target has Don't Think, Feel (then it waits for their answer)
// a reaction the rules make automatic (autoReact slot, e.g. Wall): run as the target when the roll arrives; negated, it's taken off
function autoReact(t, p) {
  if (!REG_N || !auto("autoReact")) return false;
  const prev = ST;
  ST = t;
  C = compute(ST);
  try {
    const r = regFirst("autoReact", ST, p);
    if (!r) return false;
    if (r.negate) {
      takeIncoming(p.id);
      tellAttacker(p, r.txt);
    }
    log(r.name || "Reaction", p.from + "'s " + p.label + ": " + r.txt);
    commit();
    return true;
  } finally {
    ST = prev;
    C = compute(ST);
  }
}
function autoHit(t, p) {
  if (!auto("counterAuto") || hasName(t, DTF)) return false;
  const prev = ST;
  ST = t;
  C = compute(ST);
  try {
    ENC_ACT.incAccept({ dataset: { id: p.id } });
  } finally {
    ST = prev;
    C = compute(ST);
  }
  return true;
}

const REACT_FN = {
  counterGo(a) {
    const R = ST.roll;
    R.type = a.k;
    R.vs = a.vs;
    R.counter = { vs: a.vs, kind: a.kind || "dodge" };
    R.whirl = false;
    // an AOE counter (Dedicated Warrior) aims at the attacker's group
    if (counterAoeOK() && tabOf(a.vs) && groupOf(tabOf(a.vs))) R.vsGroup = groupOf(tabOf(a.vs)).id;
    if (a.k.startsWith("SPELL:")) {
      R.spType = "Single";
      R.spMode = "Normal";
    }
    openSec(ST, "s2");
  },
  none() {}
};
const REACT_ACT = {
  incDTF(el) {
    const q = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (!q || q.dtf || !apAhead(ST)) return;
    const p = takeIncoming(el.dataset.id);
    if (!p) return;
    const A = tabOf(p.fromId);
    const ap = spendDTF();
    const pierce = A
      ? DTF_PIERCE.filter(n => (n === "Autosuggestion" ? hasName(A, n) : (p.pierce || []).includes(n)))
      : [];
    if (pierce.length) {
      const r = rnd(2);
      if (r === 1) {
        (ST.incoming = ST.incoming || []).push(p);
        delete p.undodge;
        p.dtf = 1; // one try per Offensive Roll (user ruling 2026-12-26)
        p.tried.push(DTF + " (d2 = 1: " + pierce.join("/") + " lands)");
        (p.done = p.done || []).push("EVA");
        log(DTF + " failed", ap + " · " + p.from + " has " + pierce.join(", ") + ": d2 = 1, the roll still lands");
        commit();
        return;
      }
      log(DTF, ap + " · perfectly evaded " + p.from + "'s " + p.label + " (d2 = 2 vs " + pierce.join("/") + ")");
    } else log(DTF, ap + " · perfectly evaded " + p.from + "'s " + p.label);
    tellAttacker(p, "Evaded with " + DTF);
    offerCounter(p);
    commit();
  },
  incDodgedOther(el) {
    const p = takeIncoming(el.dataset.id);
    if (!p) return;
    log("Dodged " + p.from + "'s " + p.label, "another way");
    tellAttacker(p, "Dodged");
    offerCounter(p);
    commit();
  },
  incParry(el) {
    const L = ST.incoming || [];
    const p = L.find(x => x.id === el.dataset.id);
    if (!p) return;
    const k = el.dataset.k;
    const R = ST.roll;
    const keep = {
      type: R.type,
      vs: R.vs,
      vsPart: R.vsPart,
      vsAim: R.vsAim,
      autoAP: R.autoAP,
      whirl: R.whirl,
      counter: R.counter
    };
    R.type = k;
    R.vs = "";
    R.autoAP = false;
    R.whirl = false;
    R.counter = null;
    const prev = R.lastC;
    doCombatRoll();
    const res = R.lastC;
    Object.assign(R, keep);
    if (res === prev) {
      commit();
      return;
    }
    const t = res.total;
    const win = ST.id.type === "Enemy" ? t > p.total : t >= p.total;
    if (win) {
      takeIncoming(p.id);
      log("Parried " + p.from + "'s " + p.label, RNAME[k] + " " + t + " vs " + p.total + ": negated");
      tellAttacker(p, "Parried with " + RNAME[k] + " " + t + ": negated");
      const A = tabOf(p.fromId);
      if (A && regRule(ST, "deflect") && (p.type === "SPELL" || p.textSpell)) {
        const back = Object.assign({}, p, {
          id: uid(),
          fromId: TAB_ID(ST),
          from: tabName(ST),
          label: p.label + " (Deflected)",
          undodge: dwFor(ST, "deflect") ? true : p.undodge, // Dedicated Warrior (~Defense~): Redirected Attacks are Unavoidable
          done: [],
          tried: [],
          part: "Main Body",
          cloth: null
        });
        (A.incoming = A.incoming || []).push(back);
        log("Deflect", p.label + " sent back at " + p.from + " (" + p.total + ")");
      } else offerParry(p, k);
    } else {
      p.tried.push("Parry " + RNAME[k] + " " + t);
      (p.done = p.done || []).push("EVA");
      p.noBar = true;
      log(
        "Parry failed vs " + p.from + "'s " + p.label,
        RNAME[k] + " " + t + " vs " + p.total + " · Mana Barrier and Shields can't be used against it"
      );
    }
    commit();
  }
};
REACT_ACT.counterCancel = () => {
  ST.roll.counter = null;
  commit();
};
