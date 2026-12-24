// ======================= COMBO SPELL (Magic Trait: Mana Manipulation) =======================
// Two Spells combined during a Successful Short or Long Rest. The Combo is a Trait record like a Custom Spell's (reg/custom.js):
//   {key: "Magic|<name>", cdef: {kind: "combo", name, base, craft}, free: true, uses: casts left, perm: 1 once a Trait Point made it permanent}
//   base / craft: {key: "Magic|Heal", tier, id: the Trait record it was made from, cdef: a Custom Spell's definition}
//              or {c: "Major", el: ["Incendium: Pure"]} (a Polemokinesis Combat Spell with its pre-Imbued Elementals)
// The Base gives the Target Range (and the Roll when both need one); both Spells' effects land. Each one runs through its own record
// (cboApply), then cboSettle makes what was left behind last as long as the Combo does.
const CBO_USES = { Minor: 2, Moderate: 4, Major: 6, Monumental: 8, Magnificent: 10 };
const cboIs = D => !!D && D.kind === "combo";
const cboParts = D => [D.base, D.craft];
const cboName = q => (q.c ? q.c + " Combat Spell" + (q.el.length ? " (" + q.el.join(", ") + ")" : "") : BYKEY[q.key].n);
const cboTierOf = q => q.c || q.tier;
const cboBig = q => PK_NAMES.indexOf(cboTierOf(q));
const cboUses = D => CBO_USES[cboTierOf(D.base)] + CBO_USES[cboTierOf(D.craft)];
const cboSusQ = q => !q.c && /Sustained Spell/.test(BYKEY[q.key].meta || "");
// Base Immediate, Craft Sustained: the Turns bought at its Casting
const cboBuys = D => !cboSusQ(D.base) && cboSusQ(D.craft);
const cboN = D => (cboBuys(D) ? Math.max(1, Math.min(5, ST.roll.cboN | 0 || 1)) : 1);
const cboTypes = D => (D.base.c ? ["Single", "AOE", "Omni"] : traitSpell({ key: D.base.key }).types);
const cboSpec = q => (q.c ? null : SR[BYKEY[q.key].n] && SR[BYKEY[q.key].n].spell ? SR[BYKEY[q.key].n] : null);
// the roll a Spell is made with ("" for a Neutral Action)
function cboKeyQ(q) {
  if (q.c) return "ATT";
  const e = BYKEY[q.key],
    S = cboSpec(q);
  if (e.cdef) return cxFriendly(e.cdef) ? "" : e.cdef.off;
  if (!S && SPELL_FX[e.n]) return "";
  const m = Object.keys(TS_ROLL).find(k => (e.meta || "").includes(k));
  return (m && TS_ROLL[m]) || (S && S.roll) || "";
}
const cboRoller = D => cboParts(D).find(cboKeyQ) || null;
function cboClean(x) {
  const part = q => {
    q = q && typeof q === "object" ? q : {};
    if (PK_NAMES.includes(q.c))
      return { c: q.c, el: (Array.isArray(q.el) ? q.el : []).filter(n => IMBUE[n]).slice(0, 4) };
    let key = String(q.key || ""),
      cdef = null;
    if (q.cdef && !cboIs(q.cdef) && !cxpIs(q.cdef)) {
      const o = { cdef: q.cdef };
      cxReg(o);
      key = o.key;
      cdef = o.cdef;
    }
    const t = BYKEY[key] && !cboIs(BYKEY[key].cdef) ? traitSpell({ key }) : null;
    if (!t) return null;
    const p = { key, tier: t.tiers.includes(q.tier) ? q.tier : t.tiers[0] };
    if (q.id) p.id = String(q.id).slice(0, 40);
    if (cdef) p.cdef = JSON.parse(JSON.stringify(cdef));
    return p;
  };
  const base = part(x.base) || { c: "Minor", el: [] },
    craft = part(x.craft) || { c: "Minor", el: [] };
  return { kind: "combo", cat: "Combo", name: cxNameOf(x.name) || cboName(base) + " + " + cboName(craft), base, craft };
}
const cboMeta = D => {
  const r = cboRoller(D);
  return [
    "Combo",
    r ? RNAME[cboKeyQ(r)] + " Roll" : "Neutral Action",
    (cboSusQ(D.base) ? "Sustained" : "Immediate") + " Spell",
    cboTypes(D)
      .map(k => CX_RANGE.find(q => q[0] === k)[2])
      .join(" / "),
    "Tier: " + cboTierOf(D.base)
  ].join(" | ");
};
const cboTxt = D =>
  [
    "Base Spell: " + cboName(D.base) + (D.base.c ? "" : " (" + D.base.tier + ")"),
    "Craft Spell: " + cboName(D.craft) + (D.craft.c ? "" : " (" + D.craft.tier + ")"),
    cboBuys(D)
      ? "Lasts the Turns bought at its Casting (up to 5); the Base Spell only Triggers on the First Turn"
      : cboSusQ(D.base) && !cboSusQ(D.craft)
        ? "Sustained; the Base Spell Triggers Once Per Turn"
        : ""
  ].filter(Boolean);
// the Trait Spell being cast is n, or a Combo made with it
const castsNow = n => {
  const ts = curTraitSpell(),
    D = ts && ts.e.cdef;
  return !!ts && (cboIs(D) ? cboParts(D).some(q => !q.c && BYKEY[q.key].n === n) : ts.name === n);
};
// ---- the Spells used can't be cast by themselves until the Combo is split
const cboHeld = st => (st.traits || []).filter(o => cboIs(o.cdef) && !o.perm);
const cboLockT = (st, o) => cboHeld(st).find(c => cboParts(c.cdef).some(q => q.id && q.id === o.id));
const cboLockC = (st, tier) => cboHeld(st).find(c => cboParts(c.cdef).some(q => q.c === tier));
const cboLockTxt = c => "Combined into " + BYKEY[c.key].n + " (split it to use it by itself)";
let CBO_ON = 0; // a Combo is using its Spells: they aren't locked for it
function cboLockE(st, e) {
  if (CBO_ON || !e || e.b !== "Magic" || !st || !st.traits) return "";
  const L = st.traits.filter(o => o.key === e.key && o.on !== false);
  const c = L.length && L.every(o => cboLockT(st, o)) ? cboLockT(st, L[0]) : null;
  return c ? cboLockTxt(c) : "";
}
// ---- casting
let CBO_T = null, // the one Character a landed Spell's effects go to (effects.js fxTargets, abilities.js spellFx)
  CBO_CAST = null;
// a part as a Spell being cast without a roll
const cboTS = (D, q, st) => {
  const e = BYKEY[q.key];
  return {
    o: ((st && st.traits) || []).find(o => o.id === q.id) || null,
    e,
    name: e.n,
    key: null,
    tiers: [q.tier],
    types: cboTypes(D)
  };
};
function cboTier(q, f) {
  const was = CX_TIER,
    on = CBO_ON;
  CX_TIER = q.c || q.tier;
  CBO_ON = 1;
  try {
    return f();
  } finally {
    CX_TIER = was;
    CBO_ON = on;
  }
}
// "a combination of both the Base and Craft Spell"; Turns bought multiply it ("Combo Spell Cost x Number of Turns Wanted = New Mana Cost")
function cboMana(ts) {
  const D = ts.e.cdef,
    tp = tsType(ts);
  return (
    cboParts(D).reduce(
      (a, q) =>
        a +
        cboTier(q, () =>
          q.c
            ? boostAOE(fociCost(ST, q.c, tp, "Normal", (C.spell.find(s => s.tier === q.c) || {}).pens | 0), tp)
            : tsMana(cboTS(D, q, ST)) * (BYKEY[q.key].n === "Phantom Armor" ? paPicked(ST).length : 1)
        ),
      0
    ) * cboN(D)
  );
}
// why it can't be cast now: what stops either Spell
function cboOk(D) {
  for (const q of cboParts(D)) {
    const w = cboTier(q, () => {
      if (q.c) return regRule(ST, "noCombatSpells") ? "No Combat Spells" : "";
      const e = BYKEY[q.key],
        S = cboSpec(q);
      if (e.cdef) return cxCreateBlock(ST) || cxGag(e.cdef);
      const R0 = REGS[e.n];
      return (
        metaBlock(ST, e) ||
        (S && S.ok ? S.ok() : "") ||
        (!S && R0 && typeof R0.spellOk === "function" ? R0.spellOk((ST.roll.vs && tabOf(ST.roll.vs)) || ST) : "") ||
        ""
      );
    });
    if (w) return cboName(q) + ": " + w;
  }
  return "";
}
// what a part left behind (new Sustained Spells of A, new effects) is made to last as long as the Combo
const cboMark = A => ({
  sus: new Set(((A && A.cur.sustain) || []).map(s => s.link)),
  fx: new Set(TABS.flatMap(t => fxList(t).map(e => e.id)))
});
function cboSettle(D, q, A, cast, was) {
  const S = A && A.cur.sustain ? A.cur.sustain : [],
    nu = S.filter(s => !was.sus.has(s.link)),
    links = new Set(nu.map(s => s.link)),
    hit = [];
  if (A) A.cur.sustain = S.filter(s => !links.has(s.link));
  TABS.forEach(t =>
    fxList(t).forEach(e => {
      const mine = !was.fx.has(e.id) || (e.sus && links.has(e.sus.link));
      if (!mine) return;
      if (cboSusQ(D.base)) {
        // Sustained as a whole: the Craft's effects last with it
        if (!A) return;
        if (e.sus && t.boundBy) Object.values(t.boundBy).forEach(b => b && b.cx === e.sus.link && (b.cx = cast.link));
        e.turns = null;
        e.sus = {
          link: cast.link,
          by: TAB_ID(A),
          byName: tabName(A),
          spell: D.name,
          tier: cast.tier,
          cost: nu.length ? nu[0].cost : cast.cost
        };
        hit.push(TAB_ID(t));
      } else if (e.sus) {
        // Immediate, with a Sustained Craft: the Turns bought
        e.cxl = e.sus.link;
        delete e.sus;
        e.turns = cast.n || 1;
      }
    })
  );
  if (A && A.cur.sustain && !A.cur.sustain.length) delete A.cur.sustain;
  if (!A || !hit.length) return;
  let s = (A.cur.sustain = A.cur.sustain || []).find(x => x.link === cast.link);
  if (!s) {
    s = Object.assign({}, nu[0] || {}, {
      link: cast.link,
      name: D.name,
      tier: cast.tier,
      cost: nu.length ? nu[0].cost : cast.cost,
      targets: []
    });
    if (D.base.cdef) s.cbo = D.base.key; // its Main Stats Trigger again each Turn
    A.cur.sustain.push(s);
  }
  s.targets = [...new Set((s.targets || []).concat(hit))];
}
// what the log says about a Sustained Craft on an Immediate Base: the Turns bought, not an upkeep
const cboSay = (D, t, n) =>
  cboBuys(D) ? String(t || "").replace(/ \(sustained: [^)]*\)/g, " (" + n + (n > 1 ? " turns)" : " turn)")) : t;
// from effects.js castFx: one cast. A rolled Combo's effects come when it lands (cboLand)
function cboCast(ts, cost) {
  const D = ts.e.cdef;
  CBO_CAST = { link: uid(), cost, tier: cboTierOf(D.base), n: cboN(D) };
  if (ts.o && !ts.o.perm) ts.o.uses = Math.max(0, (ts.o.uses ?? cboUses(D)) - 1);
  if (ts.key) return "";
  return cboParts(D)
    .map(q => {
      const was = cboMark(ST),
        p = cboTS(D, q, ST),
        t = cboTier(q, () => spellFx(p) + castFx(p, cost));
      cboSettle(D, q, ST, CBO_CAST, was);
      return cboSay(D, t, CBO_CAST.n) || " · " + p.name + ": apply its effect from its rule text";
    })
    .join("");
}
// one Spell's effects on ST, whom the Combo hit (A: the caster; null when the roll came from another sheet)
function cboApply(D, q, A, p) {
  if (q.c) return ""; // its Damage and Elementals are the roll's own
  const e = BYKEY[q.key],
    S = cboSpec(q),
    T = ST;
  if (e.cdef && cboKeyQ(q)) return cxLand(Object.assign({}, p, { cdef: e.cdef, cxDmg: 0, cxCast: p.cboCast }), e.cdef);
  if (cboKeyQ(q) && !(S && !S.land && FX_DEFS[e.n])) return S && S.land && !S.trap ? S.land(p) || "" : "";
  return asTab(A || T, () => {
    CBO_T = T;
    try {
      const x = cboTS(D, q, ST);
      return (
        (spellFx(x) + castFx(x, (p.cboCast || {}).cost | 0)).replace(/^ · /, "") ||
        e.n + ": apply it from its rule text"
      );
    } finally {
      CBO_T = null;
    }
  });
}
function cboLand(p, D) {
  const A = tabOf(p.fromId),
    cast = p.cboCast || { link: uid(), cost: 0, tier: cboTierOf(D.base), n: 1 },
    out = [];
  if ((p.cboDmg | 0) > 0)
    out.push(cxHurt(ST, (["LEW", "VIO"].includes(p.type) ? ZONE_PART[p.zone] : p.part) || "Main Body", p.cboDmg, p));
  cboParts(D).forEach(q => {
    const was = cboMark(A),
      t = cboTier(q, () => cboApply(D, q, A, p));
    cboSettle(D, q, A, cast, was);
    if (t) out.push(cboSay(D, t, cast.n || 1));
  });
  return out.filter(Boolean).join(" · ");
}
// the Damage one Spell deals (a Custom Spell's own scaling against t comes in send)
function cboDmgQ(q, x) {
  const own = tier => (C.spell.find(s => s.tier === tier) || { dmg: PK_BASE(tier) + (C.stats.SD | 0) }).dmg;
  if (q.c) return own(q.c);
  const n = BYKEY[q.key].n,
    S = cboSpec(q),
    F = (REGS[n] || {}).spellForm;
  if (F) return own(q.tier) * (F.dmgX ? F.dmgX(ST) : 1);
  return S && S.dmg ? cboTier(q, () => S.dmg(Object.assign({}, x, { tier: q.tier }))) | 0 : 0;
}
function cboSR(D) {
  const r = cboRoller(D),
    O = cboSpec(r) || {},
    P = cboParts(D),
    L = P.map(cboSpec).filter(Boolean);
  const S = {
    spell: 1,
    cbo: D,
    roll: cboKeyQ(r),
    audible: P.some(q => !q.c && BYKEY[q.key].cdef && cxAud(BYKEY[q.key].cdef)) || L.some(s => s.audible) ? 1 : 0,
    info: () => {
      const f = {};
      P.slice()
        .reverse()
        .forEach(q => {
          const s = cboSpec(q),
            F = !q.c && (REGS[BYKEY[q.key].n] || {}).spellForm;
          if (s && s.info)
            Object.assign(
              f,
              cboTier(q, () => s.info())
            );
          if (F && F.info) Object.assign(f, F.info());
        });
      return Object.assign(f, { cdef: D });
    },
    dmg: x => P.reduce((a, q) => a + cboDmgQ(q, x), 0),
    land: p => cboLand(p, D),
    after: () =>
      P.forEach(q => {
        const s = cboSpec(q);
        if (s && s.after) cboTier(q, () => s.after());
        // a Rune Trap crafted into another roll: set on the caster's Position
        if (s && s.trap && q !== r)
          placeTrap("Rune Trap", {
            tier: q.tier,
            dmg: PK_BASE(q.tier) + (C.stats.SD | 0),
            total: CBO_CAST && CBO_CAST.total
          });
      }),
    noPenAt: part => L.some(s => s.noPenAt && s.noPenAt(part))
  };
  ["dice", "def", "defDice", "zone", "replace", "aimItem", "gate", "trap", "immuneWhy", "noImbue", "ghost"].forEach(
    k => O[k] !== undefined && (S[k] = O[k])
  );
  if (O.gate) S.gate = (raw, dice) => O.gate(raw, dice, r.tier); // Fabricated Threat: by its own Tier
  if (S.trap) S.trapName = "Rune Trap";
  if (S.replace && P.some(q => q.c)) S.replace = 0; // a Combat Spell's Damage still lands
  return S;
}
// the choices either Spell needs, and the Turns bought
function cboUI(D) {
  const R = ST.roll;
  let h = "";
  if (cboBuys(D))
    h += `<div><label>Turns (cost × Turns)</label>${sel(
      "roll.cboN",
      [1, 2, 3, 4, 5].map(n => [n, n + (n > 1 ? " Turns" : " Turn")]),
      cboN(D)
    )}</div>`;
  cboParts(D).forEach(q => {
    if (q.c) return;
    const e = BYKEY[q.key],
      S = cboSpec(q);
    if (e.cdef) h += cxUI(e.cdef);
    else if (S && S.ui) h += cboTier(q, () => S.ui());
    const R0 = REGS[e.n];
    if (R0 && R0.rollUI) h += R0.rollUI(ST, null, R.type, cboTS(D, q, ST), R) || "";
    if (e.n === "Empower" || e.n === "Depower")
      h += `<div><label>${esc(e.n)} roll</label>${sel(
        "roll.fxRoll",
        OFFR.map(r => [r, RNAME[r]]),
        R.fxRoll || "ATT"
      )}</div>`;
  });
  return h;
}
// ---- the builder, in the Trait's row
// the Spells that can be combined: [value, name, tiers]
function cboFrom(st) {
  const L = st.traits
    .filter(o => o.on !== false && !cboIs(o.cdef) && !cboLockT(st, o) && traitSpell(o))
    .map(o => {
      const t = traitSpell(o);
      return ["T:" + o.id, t.name, t.tiers];
    });
  return L.concat(
    (st === ST && !regRule(st, "noCombatSpells") ? C.spell : [])
      .filter(s => !s.wtBy && !cboLockC(st, s.tier))
      .map(s => ["C:" + s.tier, "Combat Spell · " + s.tier, [s.tier]])
  );
}
function cboElems(tier) {
  const R = ST.roll,
    was = R.type;
  R.type = "SPELL:" + tier;
  try {
    return imbueOptions("ATT");
  } finally {
    R.type = was;
  }
}
function cboDraft(st) {
  const x = st.ui.cbo || {},
    L = cboFrom(st);
  const part = k => {
    const f = L.find(q => q[0] === x[k]);
    if (!f) return null;
    if (f[0].startsWith("C:")) {
      const T = f[0].slice(2),
        ok = cboElems(T);
      return { c: T, el: Object.keys((x.el || {})[k] || {}).filter(n => x.el[k][n] && ok.includes(n)) };
    }
    const o = st.traits.find(q => q.id === f[0].slice(2)),
      q = { key: o.key, tier: f[2].includes(x[k + "T"]) ? x[k + "T"] : f[2][0], id: o.id };
    if (o.cdef) q.cdef = o.cdef;
    return q;
  };
  return { name: x.name, base: part("base"), craft: part("craft") };
}
function cboErrors(st, d) {
  const L = [];
  if (inBattle() || !st.cur.repaired) L.push("Only during a Successful Short Rest or Long Rest");
  if (!d.base || !d.craft) return L.concat("Pick a Base Spell and a Craft Spell");
  if ((st.ui.cbo || {}).base === st.ui.cbo.craft) L.push("Pick Two Spells");
  if (cboBig(d.base) < cboBig(d.craft))
    L.push("The Spell Tier of the Base Spell must be Equal or Greater than the Craft Spell");
  [d.base, d.craft].forEach(q => {
    if (q.c && (q.el.length > imbueMax() || !imbueComboOk(q.el))) L.push("Those Elementals can't be Imbued together");
  });
  return L;
}
const cboLeft = o => (o.perm ? "permanent" : (o.uses ?? cboUses(o.cdef)) + " use(s) left");
function cboRowUI(st) {
  if (st !== ST) return "";
  const x = st.ui.cbo,
    can = boosted(st, "Combo Spell");
  const made = st.traits
    .filter(o => cboIs(o.cdef))
    .map(
      o =>
        `<div class="cxrow"><span><b>${esc(BYKEY[o.key].n)}</b> <span class="tiny muted">${esc(cboName(o.cdef.base))} + ${esc(cboName(o.cdef.craft))} · ${esc(cboLeft(o))}</span></span><span>${
          can && !o.perm
            ? `<button class="sm" data-a="cboPerm" data-id="${esc(o.id)}" title="Prodigious Spellslinger">Keep it (1 TP)</button>`
            : ""
        }<button class="sm danger" data-a="cboSplit" data-id="${esc(o.id)}">${o.perm ? "Remove" : "Split"}</button></span></div>`
    )
    .join("");
  if (!x)
    return `<div class="cx">${made}<button class="sm primary" data-a="cboNew">Combine Two Spells</button><span class="tiny muted">During a Successful Short Rest or Long Rest.</span></div>`;
  const L = cboFrom(st),
    d = cboDraft(st),
    err = cboErrors(st, d),
    D = d.base && d.craft ? cboClean(d) : null;
  const pick = (k, lab) => {
    const f = L.find(q => q[0] === x[k]),
      q = d[k];
    return `<div class="bxtile"><span class="bprtk">${lab}</span>${sel("ui.cbo." + k, [["", "— pick a Spell —"]].concat(L.map(z => [z[0], z[1] + " (" + (z[2].length > 1 ? "Variable" : z[2][0]) + ")"])), x[k] || "", `aria-label="${lab}"`)}${
      f && f[2].length > 1 ? sel("ui.cbo." + k + "T", f[2], q.tier, `aria-label="${lab} Tier"`) : ""
    }${
      q && q.c
        ? cboElems(q.c)
            .map(n => chk("ui.cbo.el." + k + "." + n, q.el.includes(n), n.replace(": Pure", "")))
            .join("")
        : ""
    }</div>`;
  };
  const cost = D
    ? cboTypes(D)
        .map(
          k =>
            CX_RANGE.find(q => q[0] === k)[2] +
            " " +
            (pkCost(cboTierOf(D.base), k, "Normal", 0) + pkCost(cboTierOf(D.craft), k, "Normal", 0)) +
            " Mana"
        )
        .join(" · ")
    : "";
  return `<div class="cx">${made}<div class="cxed">
    <label class="bxtile"><span class="bprtk">Name</span>${txt("ui.cbo.name", x.name || "", `maxlength="60" aria-label="Name" placeholder="${esc(D ? D.name : "")}"`)}</label>
    <div class="cxgrid">${pick("base", "Base Spell")}${pick("craft", "Craft Spell")}</div>
    ${D ? `<div class="small">${esc(cboMeta(D).replace(/^Combo \| /, ""))}</div><div class="small muted">${esc(cost)} · ${cboUses(D)} uses</div><div class="tiny muted">${esc(cboTxt(D).slice(2).join(" "))}</div>` : ""}
    ${err.map(t => `<div class="bbwarn">⚠ ${esc(t)}</div>`).join("")}
    <div class="cxbtn"><button class="primary" data-a="cboSave" ${err.length ? "disabled" : ""}>Combine</button><button data-a="cboCancel">Cancel</button></div></div></div>`;
}
function cboAdd(st, d) {
  const o = {
    id: uid(),
    key: "",
    tier: 0,
    tier2: 0,
    v: 0,
    k: {},
    c: {},
    on: true,
    free: true,
    cdef: cxClean(Object.assign({}, d, { kind: "combo" }))
  };
  o.uses = cboUses(o.cdef);
  st.traits.push(o);
  cxReg(o);
  return o;
}
function cboEnd(st, o, why) {
  st.traits = st.traits.filter(x => x !== o);
  if (st.roll.type === "TSPELL:" + o.id) st.roll.type = "ATT";
  st.log.unshift({
    title: BYKEY[o.key].n + (why ? " unravels" : " split"),
    body: (why ? why + ": " : "") + cboParts(o.cdef).map(cboName).join(" and ") + " can be cast by themselves again",
    turn: st.cur.turn,
    t: Date.now()
  });
}
Object.assign(ENC_ACT, {
  cboNew() {
    ST.ui.cbo = { name: "", base: "", craft: "", el: { base: {}, craft: {} } };
    commit();
  },
  cboCancel() {
    delete ST.ui.cbo;
    commit();
  },
  cboSave() {
    const d = cboDraft(ST);
    if (cboErrors(ST, d).length) return;
    const o = cboAdd(ST, d);
    delete ST.ui.cbo;
    log("Combo Spell: " + BYKEY[o.key].n, cboTxt(o.cdef).join(" · ") + " · " + o.uses + " uses");
    commit();
  },
  cboSplit(el) {
    const o = ST.traits.find(x => x.id === el.dataset.id);
    if (o) cboEnd(ST, o, "");
    commit();
  },
  // Prodigious Spellslinger: "Spend 1 TP to make a Combo Spell into a Magic Trait"
  cboPerm(el) {
    const o = ST.traits.find(x => x.id === el.dataset.id);
    if (!o || !boosted(ST, "Combo Spell")) return;
    o.perm = 1;
    delete o.free;
    delete o.uses;
    log(
      BYKEY[o.key].n + " is a Magic Trait",
      "1 Trait Point · " + cboParts(o.cdef).map(cboName).join(" and ") + " can be cast by themselves again"
    );
    commit();
  }
});
REG("Combo Spell", {
  order: 20,
  orders: { "always.send": 5.08 },
  entryUI: (st, o, list) => (list === "traits" ? cboRowUI(st) : ""),
  always: {
    // the Spells inside a Combo aren't cast by themselves
    block(st) {
      const t = st.roll.type || "";
      const o = t.startsWith("TSPELL:") && st.traits.find(x => x.id === t.slice(7)),
        c = t.startsWith("SPELL:") ? cboLockC(st, t.slice(6)) : o && cboLockT(st, o);
      return c ? ["Combo Spell", cboLockTxt(c)] : "";
    },
    send(st, P, t, info) {
      const D = info && info.sr && info.sr.cbo;
      if (!D) return;
      P.cdef = D;
      P.cboCast = CBO_CAST;
      if (CBO_CAST) CBO_CAST.total = P.total;
      P.cxRaw = info.rawRoll;
      P.cxDice = info.rawDice;
      P.cxF = info.sep ? info.sep.factor : 1;
      cboParts(D).forEach(q => {
        if (q.c) {
          P.magDmg = 1;
          if (q.el.length) {
            P.imbue = [...new Set((P.imbue || []).concat(q.el))];
            q.el.forEach(n => IMBUE[n].send && Object.assign(P, IMBUE[n].send));
            if (q.el.includes("Glacialis: Pure")) P.iceRoll = st.roll.iceRoll || "EVA";
            P.dmgPot = P.dmgPotBase = Math.max(P.dmgPot | 0, cboDmgQ(q, {}));
          }
          return;
        }
        const d = BYKEY[q.key].cdef,
          n = BYKEY[q.key].n,
          R0 = REGS[n] || {};
        // a Spell that sets its own roll for each target (Harm: a share of their Max HP)
        if (!d && t && R0.special && R0.send) {
          const own = cboDmgQ(q, {}),
            Z = Object.assign({}, P, { dmg: own });
          R0.send(st, null, Z, t, Object.assign({}, info, { sr: Object.assign({}, info.sr, { name: n }) }));
          Z.dmg = (P.dmg | 0) - own + (Z.dmg | 0);
          Object.assign(P, Z);
        }
        if (!d) return;
        if (t) {
          const X = cxScale(d, t, st),
            own = cboDmgQ(q, {});
          P.dmg = (P.dmg | 0) + own * (X.x * X.s - 1);
        }
        // what a Custom Spell's Category puts on the roll
        const Z = Object.assign({}, P, { cdef: d, dmg: 0 });
        REGS[CX_SOUL].always.send(st, Z, t, Object.assign({}, info, { sr: { cx: 1 } }));
        ["cdef", "dmg", "cxDmg", "cxCast"].forEach(k => delete Z[k]);
        Object.assign(P, Z);
      });
      if (P.type !== "ATT" || info.sr.replace || P.dmg < 0) {
        P.cboDmg = P.dmg | 0;
        P.dmg = 0;
      }
    },
    // Base Sustained: "The Effect of the Base Spell will Trigger Once Per Turn" (a Custom Spell's Main Stats; every other
    // Sustained Spell's own effect already works each Turn)
    turnStart(st, notes) {
      (st.cur.sustain || [])
        .filter(s => s.cbo && BYKEY[s.cbo] && BYKEY[s.cbo].cdef)
        .forEach(s =>
          (s.targets || [])
            .map(tabOf)
            .filter(t => t && fxList(t).some(e => e.sus && e.sus.link === s.link))
            .forEach(t => {
              const D = BYKEY[s.cbo].cdef,
                L = asTab(st, () => cxInstant(D, t, st, null)).filter(Boolean);
              if (L.length) notes.push(s.name + ": " + BYKEY[s.cbo].n + " on " + tabName(t) + ": " + L.join(", "));
            })
        );
    },
    // out of uses, or a Spell it was made from is gone
    sync(st) {
      cboHeld(st).forEach(o => {
        if (o.uses != null && o.uses <= 0) cboEnd(st, o, "Its uses are spent");
        else if (cboParts(o.cdef).some(q => q.id && !st.traits.some(x => x.id === q.id)))
          cboEnd(st, o, "A Spell it was made from is gone");
      });
    }
  }
});
