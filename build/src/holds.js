// ======================= WHO HOLDS WHOM (penetration & binding) =======================
// The character being held stores it: st.penBy[hole]={by,name,with}, st.boundBy[limb]={by,name}.
// Rules (Base Mechanics): a character penetrating with a Cock has Evasion disabled; penetration ends when the penetrated
// character lands a Moderate+ Combat Spell or a Physical Attack dealing at least half the penetrator's BPD.
// "Defense While Grabbing & Penetrating An Opponent": Release / Interrupt / Endure / Defend, offered on incoming rolls.
const ENDURE_SRC = [
  "Indomitable",
  "Amorphous Blob",
  "Draconic Spirit",
  "Undead",
  "Super Mode Transformation",
  "Lead Weight",
  "Metallic Frame",
  "Hardened Body",
  "Regeneration",
  "Determined",
  "Brace Yourself",
  "Block"
];
const DEFEND_SRC = [
  "Mana Barrier",
  "Mana Cocoon",
  "Shift Phase",
  "Magic Devour",
  "Wall",
  "Reverse",
  "Stop",
  "Portal Creation"
];
const TIER_RANK = { Minor: 1, Moderate: 2, Major: 3, Monumental: 4, Magnificent: 5 };
const STAGE_BONUS = [0, 25, 20, 15, 10, 5, 0];
function holdsOf(st) {
  const id = TAB_ID(st),
    out = { pen: [], bind: [] };
  TABS.forEach(t => {
    if (t === st) return;
    for (const h in t.penBy || {})
      if (t.penBy[h] && t.penBy[h].by === id && (t.pen[h] | 0) > 0)
        out.pen.push({ t, hole: h, with: t.penBy[h].with, stage: t.pen[h] | 0 });
    for (const l in t.boundBy || {})
      if (t.boundBy[l] && t.boundBy[l].by === id && t.bound[l]) out.bind.push({ t, limb: l });
  });
  return out;
}
// Ejaculation chance added by the holes they're penetrating (rule ejacHole on the penetrated: Thicker Than Oatmeal, Beast Tongue)
function ejacHoleNote(st) {
  const L = holdsOf(st)
    .pen.flatMap(x => {
      const r = regRule(x.t, "ejacHole"),
        s = x.t.cur.assShock;
      return [
        r && r.hole === x.hole && x.stage >= r.stage ? "+" + r.pct + "% (" + r.why + ")" : "",
        s && x.hole === "Ass" && x.t.cur.turn <= s.turn + 1 ? "+" + s.pct + "% (Shock Collar)" : ""
      ];
    })
    .filter(Boolean);
  // a worn piece that lowers the threshold (worn.ejacPlus: Adjustable Suckage)
  for (const [r, R] of typeof wornList === "function" ? wornList(st) : []) {
    const w = typeof R.worn === "function" ? R.worn(r) : R.worn;
    if (w && w.ejacPlus) L.push("+" + w.ejacPlus + "% (" + R.name + ")");
  }
  return L.length ? " " + L.join(", ") : "";
}
const holdsAny = st => {
  const h = holdsOf(st);
  return h.pen.length + h.bind.length > 0;
};
function cockPenetrating(st) {
  return holdsOf(st).pen.filter(x => !/Tentacle|Arm|Hand|Tongue|Tail|^Spell/i.test(x.with || "Cock"));
}
function endPen(t, h, why) {
  if (!t || !(h in t.pen)) return;
  t.pen[h] = 0;
  if (t.penBy) delete t.penBy[h];
  t.log.unshift({ title: "Penetration ended", body: h + (why ? ": " + why : ""), turn: t.cur.turn, t: Date.now() });
}
function freeLimb(t, l) {
  t.bound[l] = false;
  if (t.boundStr) delete t.boundStr[l];
  if (t.boundBy) delete t.boundBy[l];
  const pr = t.boundPair && t.boundPair[l];
  if (pr) {
    delete t.boundPair[l];
    delete t.boundPair[pr];
    if (t.bound[pr]) freeLimb(t, pr);
  }
} // bound together: both go
function releaseAll(st, onlyTarget) {
  const h = holdsOf(st);
  let n = 0;
  h.pen.forEach(x => {
    if (!onlyTarget || x.t === onlyTarget) {
      endPen(x.t, x.hole, "released by " + tabName(st));
      n++;
    }
  });
  h.bind.forEach(x => {
    if (!onlyTarget || x.t === onlyTarget) {
      freeLimb(x.t, x.limb);
      n++;
    }
  });
  return n;
}
// Release bonus: limbs bound (+5 each, max +25) and the deepest penetration stage reached
function releaseBonus(st) {
  const h = holdsOf(st);
  const limbs = Math.min(25, 5 * h.bind.length);
  const stage = h.pen.reduce((a, x) => Math.max(a, STAGE_BONUS[x.stage] || 0), 0);
  return limbs + stage;
}
const hasAnyName = (st, L) =>
  L.filter(
    n => hasName(st, n) || (n === "Armor Piece" && (st.clothes || []).some(c => c.eq !== false && c.layer === "Armor"))
  );
// Endure sources: the listed names (an entry with endureWhen counts only while it holds: Super Mode Transformation while it is
// active), an effect flagged endure (Heart Knight's target), an Armor Piece
function endureOf(st) {
  const L = hasAnyName(st, ENDURE_SRC.concat(["Armor Piece"])).filter(n => {
    const R = REGS[n];
    return (
      !(R && typeof R.endureWhen === "function") || !!regSafe(R, "endureWhen", () => R.endureWhen(st, recOf(st, n)))
    );
  });
  const f = fxFlag(st, "endure");
  if (f) L.unshift(f.name);
  return L;
}
// attacker A hit defender D: does it end D's penetration of A?
function penInterruptCheck(D, A, p, dmg) {
  const mine = holdsOf(D).pen.filter(x => x.t === A && !releaseBlocked(A, x.hole, TAB_ID(D)));
  if (!mine.length) return "";
  if (p.defended) return " · penetration kept (Defend)";
  if (carnalNow(D)) return " · penetration kept (Carnal Mode: it can't be interrupted by Attacks)";
  const dC = computeFor(D);
  const half = fl((dC.stats.BPD | 0) / 2);
  const tier = p.type === "SPELL" ? TIER_RANK[(p.label.match(/Combat Spell (\w+)/) || [])[1]] || 0 : 0;
  const endure = endureOf(D);
  let ends;
  if (endure.length) {
    D.cur.endureMod = (D.cur.endureMod | 0) + (tier === 2 ? 1 : 0);
    ends = tier >= 3 || D.cur.endureMod >= 2 || (p.type !== "SPELL" && dmg >= (dC.stats.BPD | 0));
    if (!ends) return " · penetration kept (Endure: " + endure[0] + ")";
  } else ends = tier >= 2 || (p.type !== "SPELL" && dmg >= half);
  if (!ends)
    return " · penetration continues (needs " + (p.type === "SPELL" ? "a Moderate+ Spell" : half + "+ damage") + ")";
  mine.forEach(x => endPen(A, x.hole, "interrupted by an attack on " + tabName(D)));
  D.cur.endureMod = 0;
  return " · " + tabName(D) + "'s penetration of " + tabName(A) + " ended";
}
// the Offensive Rolls an Interrupt can be made with: Attack, Grapple, and Lewd / Violate at each zone of theirs it can reach
function interruptOpts(att) {
  return ["ATT", "GRA", "LEW", "VIO"]
    .filter(k => k === "ATT" || k === "GRA" || interruptZones(att, k).length)
    .map(k => [k, RNAME[k]]);
}
// the zones of theirs a Lewd / Violate Interrupt can aim at
function interruptZones(att, k) {
  const zs = ["O", "P", "A", "CK", "B", "N", "CT"].concat(att ? lewdZonesOf(att).map(([z]) => z) : []);
  return zs
    .filter(z => !(k === "VIO" && !["O", "P", "A", "CK", "N"].includes(z)))
    .filter(z => !(att && (zoneBlock(att, k, z) || !bpHasZone(att, z))))
    .map(z => [z, ZONENAME[z] || z]);
}
// the body parts the interrupter can make a Lewd / Violate with (as the roll panel's Using: limbs, Tentacles, the Cock, the erogenous
// zones, and for a Violate the items Wrongful Insertion allows)
function interruptUsing(st, k) {
  const c = computeFor(st),
    g = st.id.genitals;
  return c.parts
    .filter(p => p.n !== "Main Body")
    .map(p => [
      p.n,
      (/^Tentacle/.test(p.n) ? tentLabel(st, p.n) : p.n) +
        (st.bound[p.n] ? " (bound)" : "") +
        (c.hpOf(p.n) <= 0 ? " (0 HP)" : "")
    ])
    .concat(g === "Cock" || g === "Both" ? [["Cock", "Cock"]] : [], zoneUseParts(st, c))
    .concat(
      k === "VIO" && regRule(st, "itemViolate")
        ? st.items
            .filter(o => BYKEY[o.key] && itemProps(BYKEY[o.key], o).w <= (regRule(st, "dwUpgrades") ? 2 : 1))
            .map(o => ["Item: " + itemName(o), "Item: " + itemName(o)])
        : []
    );
}
// the pop-up in the reaction card: Using and Their zone for a Lewd / Violate Interrupt
function interruptPop(p) {
  const att = tabOf(p.fromId),
    k = p.intPick,
    U = interruptUsing(ST, k),
    Z = interruptZones(att, k);
  const use = U.some(([v]) => v === p.intUse)
    ? p.intUse
    : (U.find(([v]) => v === (k === "VIO" ? "Cock" : ST.roll.part)) ||
        U.find(([v]) => /Arm/.test(v)) ||
        U[0] || [""])[0];
  const zone = Z.some(([v]) => v === p.intZone) ? p.intZone : (Z.find(([v]) => v === "P") || Z[0] || [""])[0];
  const opt = (L, cur) =>
    L.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(l)}</option>`).join("");
  return `<div class="intpop" role="dialog" aria-label="Interrupt with ${RNAME[k]}"><b class="small">Interrupt with ${RNAME[k]}</b><label class="small">Using <select class="sm" data-a="intSet" data-ev="change" data-k="intUse" data-id="${p.id}">${opt(U, use)}</select></label><label class="small">Their zone <select class="sm" data-a="intSet" data-ev="change" data-k="intZone" data-id="${p.id}">${opt(Z, zone)}</select></label><span class="intpopb"><button class="sm primary" data-a="incInterrupt" data-go="1" data-id="${p.id}" data-use="${esc(use)}" data-zone="${esc(zone)}">Interrupt</button><button class="sm" data-a="intCancel" data-id="${p.id}">Cancel</button></span></div>`;
}
// land a roll on t at once, as t (an Interrupt that won: no reactions to it)
function landOn(t, p) {
  const prev = ST;
  ST = t;
  C = compute(ST);
  try {
    ENC_ACT.incAccept({ dataset: { id: p.id } });
  } finally {
    ST = prev;
    C = compute(ST);
  }
}
// defender-side option buttons for an incoming roll
function holdOptions(p) {
  if (!holdsAny(ST)) return "";
  const h = holdsOf(ST);
  const fromHeld = h.pen.concat(h.bind).some(x => TAB_ID(x.t) === p.fromId);
  const bonus = releaseBonus(ST);
  const end = endureOf(ST),
    def = hasAnyName(ST, DEFEND_SRC);
  let b = `<span class="hopt"><b class="tiny">While holding:</b> <button class="sm" data-a="incRelease" data-id="${p.id}" title="Let go of everyone you are binding or penetrating, regain Evasion and roll it with +${bonus}">Release + Evasion (+${bonus})</button>`;
  if (fromHeld && !p.interrupted) {
    const opts = interruptOpts(tabOf(p.fromId)),
      cur = opts.some(([v]) => v === p.intPick) ? p.intPick : opts[0][0];
    if (p.intOpen && (p.intPick === "LEW" || p.intPick === "VIO")) b += interruptPop(p);
    else
      b += `<span class="intpick"><select class="sm" data-a="intPick" data-ev="change" data-id="${p.id}" aria-label="Interrupt with" title="The Offensive Roll to Interrupt with">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? " selected" : ""}>${esc(l)}</option>`).join("")}</select><button class="sm" data-a="incInterrupt" data-id="${p.id}" title="Interrupt with the chosen Offensive Roll (costs AP); success stops their action. Grapple: Binds the limb they used; Lewd / Violate: choose the body part and their zone, then it lands on them (their Sensitivity Roll${auto("intPen") ? "; a Violate penetrates: Stage 1, or a Struggle Roll for the next stage" : ""})">Interrupt</button></span>`;
  }
  if ((p.type === "ATT" || p.type === "SPELL") && def.length && !p.defended)
    b += `<button class="sm" data-a="incDefendHold" data-id="${p.id}" title="${esc(def.join(", "))}: take it without the penetration ending">Defend (${esc(def[0])})</button>`;
  if ((p.type === "ATT" || p.type === "SPELL") && end.length)
    b += `<span class="tiny muted" title="Endure: penetration only ends to two Moderate Spells, one Major+ Spell, or Physical damage ≥ your BPD">Endure (${esc(end[0])}) applies automatically</span>`;
  return b + `</span>`;
}
function holdsHTML() {
  const h = holdsOf(ST);
  const by = Object.keys(ST.penBy || {}).filter(k => ST.penBy[k] && (ST.pen[k] | 0) > 0),
    bb = Object.keys(ST.boundBy || {}).filter(k => ST.boundBy[k] && ST.bound[k]);
  if (!h.pen.length && !h.bind.length && !by.length && !bb.length && !(ST.cur.bank | 0)) return "";
  return `<div class="small" style="margin-top:6px">${by.map(k => `<div>🔻 <b>${esc(k)}</b> penetrated by <b>${esc(ST.penBy[k].name)}</b> (${esc(ST.penBy[k].with || "Cock")}), Stage ${ST.pen[k]}</div>`).join("")}${bb.map(k => `<div>🔻 <b>${esc(k)}</b> bound by <b>${esc(ST.boundBy[k].name)}</b></div>`).join("")}
    ${h.pen.map(x => `<div>▶ Penetrating <b>${esc(tabName(x.t))}</b>'s ${esc(x.hole)} with ${esc(x.with || "Cock")} (Stage ${x.stage}) <button class="sm" data-a="releaseHold" data-id="${TAB_ID(x.t)}" data-k="pen:${esc(x.hole)}">Release</button></div>`).join("")}${h.bind.map(x => `<div>▶ Binding <b>${esc(tabName(x.t))}</b>'s ${esc(x.limb)} <button class="sm" data-a="releaseHold" data-id="${TAB_ID(x.t)}" data-k="bind:${esc(x.limb)}">Release</button></div>`).join("")}
    ${tieUpHTML(ST)}
    ${bindPairs(ST)
      .map(
        ([t, a, b]) =>
          `<div><button class="sm" data-a="bindTogether" data-id="${TAB_ID(t)}" data-k="${esc(a)}|${esc(b)}" title="Hold both with one appendage: one successful Escape frees both">Bind ${esc(tabName(t))}'s ${esc(a)} and ${esc(b)} together</button></div>`
      )
      .join("")}
    ${cockPenetrating(ST).length ? '<div class="warnline">Evasion disabled while penetrating with a Cock.</div>' : ""}${boundPanel()}</div>`;
}
// "Defense While Bound Or Penetrated" (Base Mechanics): one option a turn, in place of a Reactionary Roll. Conserve and Wiggle
// bank a bonus (cur.bank) spent later on one Attack, Escape or Struggle Roll (an effect flagged nextRoll, gone after that roll)
const boundCount = st =>
  Object.keys(st.bound || {}).filter(k => st.bound[k]).length +
  ["Oral", "Ass", "Pussy"].filter(h => (st.pen[h] | 0) > 0).length;
const boundOptUsed = st => st.cur.boundOpt === st.cur.turn;
const penetratedNow = st => Object.keys(st.pen || {}).some(h => (st.pen[h] | 0) > 0);
// a Grapple at a Covered body part (not under Armor or Protective Gear): the clothing pieces that would take the CD
function ripPieces(st, part) {
  const cps = ARMOR_COVER[part] || [part],
    cov = computeFor(st).cov.parts;
  if (!cps.every(cp => cov[cp] && cov[cp].covered)) return null;
  const L = cps.map(cp => {
    const top = cov[cp].top;
    const c = top && st.clothes.find(x => x.name === top.name && x.eq !== false && x.parts && x.parts[cp]);
    return c && [c, cp];
  });
  return L.every(
    x => x && x[0].layer !== "Armor" && (CLOTHES.find(y => y.n === x[0].name) || {}).group !== "Protective Gear"
  )
    ? L
    : null;
}
function boundOptions(p) {
  let b = "";
  if (p.type === "GRA" && !p.pe && ripPieces(ST, p.part))
    b += `<button class="sm" data-a="incRip" data-id="${p.id}" title="Rip the clothing apart: it loses CD equal to the opponent's BPD, and the limb isn't Bound">Rip clothing to slip it</button>`;
  if (boundCount(ST) && !boundOptUsed(ST)) {
    if (p.type === "LEW" && !p.wiggled)
      b += `<button class="sm" data-a="incWiggle" data-id="${p.id}" title="Struggle against it: it still lands; a success banks +10, a failure adds +10 to the Sensitivity Roll">Wiggle (Struggle)</button>`;
    if (p.type === "VIO" && penetratedNow(ST) && !p.challenged && !p.noChallenge)
      b += `<button class="sm" data-a="incChallenge" data-id="${p.id}" title="Counter with your own Violate Roll: success makes them roll Sensitivity instead of you, failure means two Sensitivity Rolls; both go to Stage 5">Challenge (Violate)</button>`;
  }
  return b ? `<span class="hopt"><b class="tiny">While bound:</b> ${b}</span>` : "";
}
// Conserve / Rampage and the banked bonus, beside who holds them
function boundPanel() {
  const n = boundCount(ST),
    bank = ST.cur.bank | 0;
  if (!n && !bank) return "";
  let h = "";
  if (n && !boundOptUsed(ST)) {
    h += `<button class="sm" data-a="boundConserve" title="Make no Attack, Escape or Struggle Roll this turn: bank +5 for each Bound limb and Penetrated hole">Conserve (+${5 * n})</button>`;
    h +=
      (ST.cur.rampageCD | 0) > ST.cur.turn
        ? `<span class="tiny muted">Rampage disabled until turn ${ST.cur.rampageCD}</span>`
        : `<button class="sm" data-a="boundRampage" title="Escape and Struggle doubled this turn; halved next turn; disabled for 3 turns">Rampage</button>`;
  } else if (n) h += `<span class="tiny muted">Defence option used this turn</span>`;
  if (bank)
    h += ` <span class="tiny">Banked +${bank}:</span> <input type="number" class="n s" id="bankAmt" min="1" max="${bank}" value="${bank}"> ${sel(
      "",
      [
        ["ATT", "Attack"],
        ["ESC", "Escape"],
        ["STR", "Struggle"]
      ],
      "ESC",
      'id="bankK" style="width:auto"'
    )}<button class="sm" data-a="bankUse" title="Add it to the next roll of that kind (used once)">Use</button>`;
  return `<div class="flex small" style="margin-top:4px;gap:6px">${h}</div>`;
}
// a holder with two Arms, Legs or Tentacles of one character bound can bind them with a single appendage (one Escape frees both)
function bindPairs(st) {
  const out = [];
  const byT = new Map();
  holdsOf(st).bind.forEach(x => {
    const k = (x.limb.match(/Arm|Leg|Tentacle/) || [])[0];
    if (!k || (x.t.boundPair || {})[x.limb]) return;
    const key = TAB_ID(x.t) + "|" + k;
    (byT.get(key) || byT.set(key, []).get(key)).push(x);
  });
  byT.forEach(L => {
    if (L.length >= 2) out.push([L[0].t, L[0].limb, L[1].limb]);
  });
  return out;
}
// Tie Up (Extreme Stretchiness): a holder Binding a limb of such a character can Tie it Up for 1 AP (as is, to the Environment,
// or together with Another Bound Limb), so they no longer hold it; the Tied limb needs an Escape Roll of 50, +10 per extra AP
// spent, and Limbs Tied together share One Escape Roll per Turn (boundPair: one Escape frees both)
function tieUpHTML(st) {
  const L = holdsOf(st).bind.filter(x => regRule(x.t, "tieUp"));
  if (!L.length) return "";
  return (
    `<div class="tiny">Tie Up: extra AP <input type="number" class="n xs" id="tieAP" min="0" value="0" title="+10 to the Escape needed per extra AP"></div>` +
    L.map(x => {
      const other = L.filter(y => y.t === x.t && y.limb !== x.limb);
      return (
        `<div><button class="sm" data-a="tieUp" data-id="${TAB_ID(x.t)}" data-k="${esc(x.limb)}" title="1 AP (+1 per extra AP): Tied as is or to the Environment; Escape 50 (+10 per extra AP); you no longer hold it">Tie Up ${esc(tabName(x.t))}'s ${esc(x.limb)}</button>` +
        other
          .map(
            y =>
              ` <button class="sm" data-a="tieUp" data-id="${TAB_ID(x.t)}" data-k="${esc(x.limb)}|${esc(y.limb)}" title="Tied together: One Escape Roll per Turn frees both">… together with ${esc(y.limb)}</button>`
          )
          .join("") +
        "</div>"
      );
    }).join("")
  );
}
function tieUpDo(st, t, limbs, extra) {
  const cost = 1 + Math.max(0, extra | 0);
  if (auto("abilityCost") && st.cur.ap < cost) return (note("Tying Up costs " + cost + " AP."), false);
  if (!limbs.every(l => t.bound[l] && (t.boundBy || {})[l] && t.boundBy[l].by === TAB_ID(st))) return false;
  if (auto("abilityCost")) st.cur.ap -= cost;
  const str = 50 + 10 * Math.max(0, extra | 0);
  limbs.forEach(l => {
    t.boundBy[l] = { by: "", name: "Tied Up (by " + tabName(st) + ")", tied: TAB_ID(st) };
    (t.boundStr = t.boundStr || {})[l] = str;
  });
  if (limbs.length === 2) {
    t.boundPair = t.boundPair || {};
    t.boundPair[limbs[0]] = limbs[1];
    t.boundPair[limbs[1]] = limbs[0];
  }
  return (
    tabName(t) +
    "'s " +
    limbs.join(" and ") +
    " Tied Up" +
    (limbs.length === 2 ? " together (One Escape Roll per Turn)" : "") +
    ": Escape " +
    str +
    " to get free · −" +
    cost +
    " AP"
  );
}
const HOLD_ACT = {
  tieUp(el) {
    const t = tabOf(el.dataset.id),
      L = (el.dataset.k || "").split("|").filter(Boolean),
      x = Math.max(0, +(($("#tieAP") || {}).value || 0) | 0);
    if (!t || !L.length) return;
    const r = tieUpDo(ST, t, L, x);
    if (r) log("Tie Up", r);
    commit();
  },
  boundConserve() {
    if (boundOptUsed(ST)) return;
    const n = 5 * boundCount(ST);
    ST.cur.bank = (ST.cur.bank | 0) + n;
    ST.cur.boundOpt = ST.cur.turn;
    ST.cur.conserveTurn = ST.cur.turn;
    log("Conserve", "+" + n + " banked (no Attack, Escape or Struggle Rolls this turn; banked " + ST.cur.bank + ")");
    commit();
  },
  boundRampage() {
    if (boundOptUsed(ST) || (ST.cur.rampageCD | 0) > ST.cur.turn) return;
    addEffect(ST, {
      name: "Rampage",
      src: "Rampage",
      turns: 1,
      mods: { "ESC*": 2, "STR*": 2 },
      note: "Escape and Struggle doubled this turn"
    });
    ST.cur.rampage = ST.cur.turn;
    ST.cur.rampageCD = ST.cur.turn + 3;
    ST.cur.boundOpt = ST.cur.turn;
    log("Rampage", "Escape and Struggle doubled this turn; halved next turn; disabled for 3 turns");
    commit();
  },
  bankUse() {
    const amt = Math.min(ST.cur.bank | 0, Math.max(0, +($("#bankAmt") || {}).value || 0)),
      k = ($("#bankK") || {}).value || "ESC";
    if (!amt) return;
    ST.cur.bank -= amt;
    addEffect(ST, {
      name: "Banked bonus (" + RNAME[k] + ")",
      src: "Conserve / Wiggle",
      mods: { [k]: amt },
      flags: { nextRoll: k },
      note: "+" + amt + " to the next " + RNAME[k] + " Roll"
    });
    log("Banked bonus", "+" + amt + " on the next " + RNAME[k] + " Roll (" + ST.cur.bank + " left)");
    commit();
  },
  bindTogether(el) {
    const t = tabOf(el.dataset.id),
      [a, b] = (el.dataset.k || "").split("|");
    if (!t || !t.bound[a] || !t.bound[b]) return;
    t.boundPair = t.boundPair || {};
    t.boundPair[a] = b;
    t.boundPair[b] = a;
    log(
      "Bound together",
      tabName(t) + "'s " + a + " and " + b + " are held with one appendage (one successful Escape frees both)"
    );
    commit();
  },
  incWiggle(el) {
    const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (!p || boundOptUsed(ST)) return;
    const R = ST.roll,
      keep = { type: R.type, vs: R.vs },
      prev = R.lastC;
    R.type = "STR";
    R.vs = "";
    doCombatRoll();
    Object.assign(R, keep);
    if (R.lastC === prev) {
      commit();
      return;
    }
    const t = R.lastC.total,
      win = ST.id.type === "Enemy" ? t > p.total : t >= p.total;
    p.wiggled = 1;
    ST.cur.boundOpt = ST.cur.turn;
    if (win) {
      ST.cur.bank = (ST.cur.bank | 0) + 10;
      log(
        "Wiggle",
        "Struggle " + t + " vs " + p.total + ": the Lewd Roll still lands; +10 banked (" + ST.cur.bank + ")"
      );
    } else {
      p.sensBonus = (p.sensBonus | 0) + 10;
      log("Wiggle failed", "Struggle " + t + " vs " + p.total + ": +10 to the Sensitivity Roll");
    }
    commit();
  },
  incChallenge(el) {
    const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (!p || boundOptUsed(ST) || p.noChallenge) return;
    const R = ST.roll,
      keep = { type: R.type, vs: R.vs },
      prev = R.lastC;
    R.type = "VIO";
    R.vs = "";
    R._rx = 1; // in place of a Reactionary Roll: not counted towards the Offensive Roll Limit
    try {
      doCombatRoll();
    } finally {
      delete R._rx;
    }
    Object.assign(R, keep);
    if (R.lastC === prev) {
      commit();
      return;
    }
    const t = R.lastC.total,
      win = ST.id.type === "Enemy" ? t > p.total : t >= p.total,
      h = holeFor(p.zone),
      A = tabOf(p.fromId);
    p.challenged = 1;
    ST.cur.boundOpt = ST.cur.turn;
    if (win) {
      takeIncoming(p.id);
      if (h && h in ST.pen) {
        ST.pen[h] = Math.max(ST.pen[h] | 0, 5);
        ST.penBy = ST.penBy || {};
        ST.penBy[h] = { by: p.fromId, name: p.from, with: p.using || "Cock" };
      }
      const s = A ? sensAs(A, /Tentacle/.test(p.using || "") ? "TENT" : "CK", 0, "Challenged by " + tabName(ST)) : "";
      log(
        "Challenge",
        "Violate " + t + " vs " + p.total + ": you don't roll; " + (s || "they make a Sensitivity Roll") + "; Stage 5"
      );
      tellAttacker(p, "Challenged by " + tabName(ST) + " (Violate " + t + "): make a Sensitivity Roll; Stage 5");
    } else {
      p.doubleSens = 1;
      if (h && h in ST.pen) ST.pen[h] = Math.max(ST.pen[h] | 0, 4);
      p.oneStage = 1; // answered with a Challenge: Accept adds the one Stage to 5 (not the two of no Struggle Roll)
      log("Challenge failed", "Violate " + t + " vs " + p.total + ": accept it for two Sensitivity Rolls and Stage 5");
    }
    commit();
  },
  incRip(el) {
    const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (!p) return;
    const L = ripPieces(ST, p.part),
      A = tabOf(p.fromId);
    if (!L) return;
    let left = A ? computeFor(A).stats.BPD | 0 : 0;
    const lost = left;
    for (const [c, cp] of L) {
      if (left <= 0) break;
      const v = effCd(c, cp),
        d = Math.min(v, left);
      c.parts[cp].cd = v - d;
      left -= d;
    }
    takeIncoming(p.id);
    log(
      "Clothing ripped",
      p.part +
        ": " +
        L.map(x => x[0].name)
          .filter((n, i, a) => a.indexOf(n) === i)
          .join(", ") +
        " lose " +
        lost +
        " CD (the opponent's BPD); not Bound"
    );
    tellAttacker(p, tabName(ST) + " ripped their clothing to slip the Grapple");
    commit();
  },
  releaseHold(el) {
    const t = tabOf(el.dataset.id);
    if (!t) return;
    const [kind, k] = el.dataset.k.split(":");
    if (kind === "pen") {
      const rb = releaseBlocked(t, k, TAB_ID(ST));
      if (rb) {
        note(rb);
        return;
      }
    }
    if (kind === "pen") endPen(t, k, "released by " + tabName(ST));
    else freeLimb(t, k);
    log("Released", tabName(t) + "'s " + k);
    commit();
  },
  incRelease(el) {
    const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (!p) return;
    const bonus = releaseBonus(ST);
    const n = releaseAll(ST);
    log("Released " + n + " hold" + (n > 1 ? "s" : ""), "Evasion regained · +" + bonus + " to this Evasion Roll");
    C = compute(ST);
    const R = ST.roll,
      keepSit = R.sit;
    R.sit = (+R.sit || 0) + bonus;
    ENC_ACT.incDefend({ dataset: { id: p.id, k: "EVA" } });
    R.sit = keepSit;
  },
  incDefendHold(el) {
    const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (!p) return;
    p.defended = true;
    ENC_ACT.incAccept(el);
  },
  intPick(el) {
    const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (p) p.intPick = el.value;
  },
  intSet(el) {
    const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (!p) return;
    p[el.dataset.k] = el.value;
    commit();
  },
  intCancel(el) {
    const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (!p) return;
    delete p.intOpen;
    commit();
  },
  // Interrupt (Defense While Grabbing & Penetrating): an Offensive Roll in place of a reaction; a Successful Roll stops their
  // Action. A Grapple Binds the limb they used; a Lewd / Violate lands on them (their Additional Sensitivity Roll, the on-hit
  // Traits such as Beastly Desire / Molester, and, for a Violate, a penetration stage unless the intPen automation is off)
  incInterrupt(el) {
    const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
    if (!p) return;
    const att = tabOf(p.fromId),
      pick = el.dataset.k || p.intPick || interruptOpts(att)[0][0],
      R = ST.roll;
    let [k, z] = pick.split(":");
    // Lewd / Violate from the drop-down: the pop-up first (the body part used and their zone), then the roll
    if ((k === "LEW" || k === "VIO") && !z && !el.dataset.go) {
      p.intPick = k;
      p.intOpen = 1;
      commit();
      return;
    }
    if (el.dataset.go) z = el.dataset.zone || z;
    const use = el.dataset.go ? el.dataset.use || "" : null;
    delete p.intOpen;
    const lands = !!att && (k === "LEW" || k === "VIO") && att !== ST;
    const keep = { type: R.type, vs: R.vs, part: R.part, vsZone: R.vsZone, vsPart: R.vsPart };
    R.type = k;
    R.vs = lands ? TAB_ID(att) : "";
    if (z) R.vsZone = z;
    if (use != null) R.part = use;
    const prev = R.lastC,
      n0 = lands ? (att.incoming || []).length : 0;
    R._interrupt = 1; // its success is known here: no "Did it land?" question
    try {
      doCombatRoll();
    } finally {
      delete R._interrupt;
    }
    const sent = lands ? (att.incoming || []).slice(n0).filter(q => q.fromId === TAB_ID(ST)) : [];
    Object.assign(R, keep);
    const drop = () => sent.length && (att.incoming = att.incoming.filter(q => !sent.includes(q)));
    if (R.lastC === prev) {
      drop();
      commit();
      return;
    }
    p.interrupted = true;
    let t = R.lastC.total;
    if (k === "VIO" && regBoost(ST, "girthyInterrupt")) t *= 2;
    const win = ST.id.type === "Enemy" ? t > p.total : t >= p.total;
    if (!win) {
      drop();
      log(
        "Interrupt failed",
        RNAME[k] + " " + t + " vs " + p.total + ": you can still Endure, Defend, contest or accept"
      );
      commit();
      return;
    }
    takeIncoming(p.id);
    let extra = "";
    if (att && k === "GRA") {
      const limb =
        att && computeFor(att).parts.some(x => x.n === p.using)
          ? p.using
          : (computeFor(att).parts.find(x => /Arm/.test(x.n)) || {}).n;
      if (limb) {
        att.bound[limb] = true;
        att.boundStr = att.boundStr || {};
        att.boundStr[limb] = regReduce("bindBase", att, 50, ST) + ((C.stats.BPD | 0) - (computeFor(att).stats.BPD | 0));
        att.boundBy = att.boundBy || {};
        att.boundBy[limb] = { by: TAB_ID(ST), name: tabName(ST) };
        extra = " · " + tabName(att) + "'s " + limb + " Bound";
      }
    }
    if (lands && sent.length) {
      const q = sent[0];
      drop();
      att.incoming.push(q);
      q.interrupt = 1;
      if (k === "VIO" && !auto("intPen")) q.noPen = 1;
      const hole = k === "VIO" && holeFor(q.zone),
        stg = hole ? (att.pen || {})[hole] | 0 : 0;
      if (k === "VIO" && !q.noPen && stg > 0) {
        q.def = ["STR"];
        q.intVio = 1;
        extra =
          " · " +
          tabName(att) +
          " Struggles against it: a failed Struggle advances their " +
          (holeFor(q.zone) || ZONENAME[q.zone]) +
          " one penetration stage (the Sensitivity Roll is made either way)";
      } else {
        landOn(att, q);
        extra =
          " · it lands on " +
          tabName(att) +
          " at their " +
          (ZONENAME[q.zone] || q.zone) +
          " (their Sensitivity Roll" +
          (k === "VIO" && !q.noPen && hole ? ", " + hole + " Penetration Stage 1" : "") +
          ")";
      }
    } else if (att && (k === "LEW" || k === "VIO")) {
      att.prompts = att.prompts || [];
      att.prompts.push({
        id: uid(),
        title: "Interrupted by " + tabName(ST),
        text:
          "Your action was interrupted with a " +
          RNAME[k] +
          " Roll at your " +
          (ZONENAME[z] || z || "body") +
          ": make an Additional Sensitivity Roll.",
        btns: [{ label: "Roll Sensitivity", fn: "intSens", arg: { zone: z || "P", by: tabName(ST) }, cls: "alt" }]
      });
      extra = " · " + tabName(att) + " must make an Additional Sensitivity Roll";
    }
    if (!lands || !sent.length)
      extra += landedHooks(
        ST,
        att || null,
        { type: k, label: "Interrupt (" + RNAME[k] + ")", total: t, dmg: 0, zone: z || "" },
        0
      );
    log("Interrupted " + p.from + "'s " + p.label, RNAME[k] + " " + t + " vs " + p.total + ": action stopped" + extra);
    tellAttacker(p, "Interrupted by " + tabName(ST) + " (" + RNAME[k] + " " + t + ")" + extra);
    commit();
  }
};
