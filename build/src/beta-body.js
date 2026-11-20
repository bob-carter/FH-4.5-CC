// ======================= BETA · Body & Pleasure (the Sheet page's third tab) =======================
// The classic Combat Dashboard and Pleasure sections, rebuilt as folding cards: Body (the figure, each part's HP, Max and
// binding, a hit or heal by hand), Penetration (a stage picker per hole), Pleasure (PP, the pleasure table by zone, Sensitivity
// buffs), Effects (statuses and temporary effects, adding one), then the trackers, Ejaculation & Pregnancy and the reference
// tables. Every field and button is the classic one (same bind paths and actions), so the rules are unchanged.

// a card that folds and remembers it (the Build page's toggle listener stores ST.ui.bbOpen); def: open the first time
function bxCard(id, title, sub, body, def) {
  const O = ST.ui.bbOpen || {},
    open = id in O ? !!O[id] : !!def;
  return `<details class="bbsec bxsec" id="bb-${id}" data-a="bbSec" data-k="${id}" ${open ? "open" : ""}><summary class="bbsh"><h3 class="bdisp">${esc(title)}</h3>${sub ? `<span class="muted small">${sub}</span>` : ""}<span class="bbcar" aria-hidden="true"></span></summary><div class="bbsb">${body}</div></details>`;
}
function bxPage() {
  const L = [bxBody(), bxPen(), bxPleasure(), bxEffects(), bxCounters(), bxTrack(), bxRef(), bxChart()].filter(Boolean);
  return `<div class="bxpage">${L.join("")}</div>`;
}

// each part on one line: name, HP bar, HP / Max, Bound; a Bound part adds its Roll Strength and Escape (Body & Pleasure, Play › Details)
function bxPartRows() {
  const cap = C.hpCap;
  const rows = C.parts
    .map(p => {
      const mx = C.maxOf(p.n),
        cu = C.hpOf(p.n),
        b = !!ST.bound[p.n],
        by = (ST.boundBy || {})[p.n];
      const tc = /^Tentacle( \d+)?$/.test(p.n) ? tentChip(ST, p.n) : "";
      const tags =
        (tc || p.src ? `<span class="bptag">${esc(tc || p.src)}</span>` : "") +
        (C.cyber.parts.has(p.n)
          ? `<span class="bptag" title="Cybernetic: damage halved (not Sensitivity), not restored by rests or healing">⚙ cyber</span>`
          : "") +
        peActive()
          .filter(r => r.part === p.n && BYKEY[r.key].s === "Restraints")
          .map(
            r =>
              `<span class="bptag bad" title="Restraint, Roll Strength ${r.str | 0}">${esc(BYKEY[r.key].n)} ${r.str | 0}</span>`
          )
          .join("");
      const pct = mx ? Math.max(0, Math.min(100, (cu / mx) * 100)) : 0;
      return `<div class="bxrow${b ? " bound" : ""}${mx && cu <= 0 ? " down" : ""}">
       <div class="bxr1"><span class="bxnm"><b class="bxn">${esc(bpName(ST, p.n))}</b>${tags}</span><span class="bxbar"><i style="width:${pct}%"></i></span><span class="bxhp">${num("hp." + p.n, cu, "xs", `aria-label="${esc(p.n)} HP"`)}<span class="muted">/</span>${cap ? `<span class="num" title="Set by ${esc(cap.why)}">${mx}</span>` : num("hpMax." + p.n, ST.hpMax[p.n] ?? p.def, "xs", `aria-label="${esc(p.n)} Max HP" title="Max HP"`)}</span><span class="bxbs">${p.n === "Main Body" ? "" : bgSw("bound." + p.n, b, "Bound", "Bound: this part can't act")}</span></div>
       ${b ? `<div class="bxr3"><span class="tiny muted">Roll Strength</span>${num("boundStr." + p.n, (ST.boundStr || {})[p.n] ?? "", "xs", 'placeholder="str" title="Bound Roll Strength: Escape Rolls for this limb must reach this"')}${by ? `<span class="tiny muted">by ${esc(by.name)}</span>` : ""}<button class="sm" data-a="escBound" data-p="${esc(p.n)}" title="Escape Roll for this limb">Escape</button></div>` : ""}</div>`;
    })
    .join("");
  const hair = hasHair(ST)
    ? `<div class="bxrow${ST.bound.Hair ? " bound" : ""}"><div class="bxr1"><span class="bxnm"><b class="bxn">Hair</b>${ST.bound.Hair && ST.boundStr && ST.boundStr.Hair ? `<span class="tiny muted">Roll Strength ${ST.boundStr.Hair}${ST.boundBy && ST.boundBy.Hair ? " · by " + esc(ST.boundBy.Hair.name) : ""}</span>` : ""}</span><span></span><span></span><span class="bxbs">${bgSw("bound.Hair", ST.bound.Hair, "Bound")}</span></div></div>`
    : "";
  return rows + hair;
}
// the HP pool: how much of it the parts' Max HP uses and what to do when it doesn't add up (added parts count against it)
function bxAlloc() {
  const cap = C.hpCap;
  if (cap)
    return `<div class="bxalloc muted">Total ${cap.total} HP <span class="tiny">(${esc(cap.why)}: each part's Max is set by the sheet)</span></div>`;
  // the pool is the HP stat: added parts don't grow it (user ruling 2026-11-20)
  const alloc = C.parts.reduce((a, p) => a + (ST.hpMax[p.n] ?? p.def), 0),
    total = C.stats.HP,
    d = alloc - total;
  const added = C.parts.filter(p => p.src && (ST.hpMax[p.n] ?? p.def) > 0).map(p => bpName(ST, p.n));
  const msg = !d
    ? ""
    : d > 0
      ? ` · <b>${d} over the pool</b>: lower some parts' Max HP`
      : ` · <b>${-d} left to give out</b>: raise some parts' Max HP`;
  return `<div class="bxalloc ${d ? "warnline" : "muted"}">Max HP ${alloc} / ${total} pool${msg}</div>${d > 0 && added.length ? `<div class="bxalloc warnline small">Added parts take their Max HP from the pool too: ${esc(added.join(", "))}.</div>` : ""}`;
}
// a hit or heal by hand, and Damage Negation
function bxHit() {
  const hit = `<div class="bxhit"><span class="bplbl">A hit or heal by hand</span><span class="bpbtns">${sel(
    "",
    C.parts.map(p => p.n),
    "Main Body",
    'id="dmgPart" style="width:auto" aria-label="Body part"'
  )}<input type="number" class="n s" id="dmgAmt" placeholder="amount" aria-label="Amount"><button class="sm" data-a="damagePart">Damage</button><button class="sm" data-a="healPart">Heal</button>${C.stats.DNEG ? `<button class="sm" data-a="rollDN" title="Damage Negation d${C.stats.DNEG}">Roll Damage Negation d${C.stats.DNEG}</button>` : ""}</span></div>`;
  return hit;
}
// ---- Body: the figure (tap a part for its card) beside each part's HP / Max, Bound with its Roll Strength and Escape
function bxBody() {
  const cap = C.hpCap;
  const alloc = cap ? cap.total : C.parts.reduce((a, p) => a + (ST.hpMax[p.n] ?? p.def), 0),
    total = cap ? cap.total : C.stats.HP;
  const fig = bpFigure(
    ST,
    C,
    C.parts.map(p => p.n),
    {
      box: n => ({
        attrs: `data-a="bpAdj" data-k="hp:${esc(n)}" data-w="body"`,
        on: BP_ADJ && BP_ADJ.uid === TAB_ID(ST) && BP_ADJ.k === "hp:" + n
      }),
      extraLabel: "Other parts",
      after: bpAdjBox(ST, "body")
    }
  );
  const rows = bxPartRows(),
    hair = "",
    hit = bxHit();
  const helper = boundCalcHTML();
  const body = `<div class="bxbody"><div class="bxfig">${fig}<div class="tiny muted">Tap a part for its card: HP, Escape, what it holds and wears. Clothing and Armor pieces are on <button class="bplink" data-a="bSheetTab" data-v="gear">Gear ▸</button></div></div>
   <div class="bxlist">${bxAlloc()}${rows}${hair}${zeroHpNotes()}${hit}${helper ? `<details class="bxmore"><summary>Roll Strength helper</summary>${helper}</details>` : ""}</div></div>`;
  const down = C.parts.filter(p => C.maxOf(p.n) && C.hpOf(p.n) <= 0).length,
    nb = C.parts.filter(p => ST.bound[p.n]).length;
  return bxCard(
    "bx_hp",
    "Body",
    `${C.parts.length} parts${nb ? " · " + nb + " Bound" : ""}${down ? " · " + down + " at 0 HP" : ""}`,
    body,
    true
  );
}

// ---- Penetration: each hole as a tile with its stage (0 – the maximum), what it means, and the PP multiplier
function bxPen() {
  const H = bxHoles(),
    on = H.filter(k => ST.pen[k]);
  return bxCard(
    "bx_pen",
    "Penetration",
    on.length ? on.map(k => k + " " + ST.pen[k]).join(" · ") : "none",
    bxPenBody(),
    on.length > 0
  );
}
const bxHoles = () =>
  Object.keys(ST.pen)
    .filter(k => k !== "Nipples" || regRule(ST, "nipplePen"))
    .filter(k => !(k === "Cock" && ST.id.genitals === "Pussy") && !(k === "Pussy" && ST.id.genitals === "Cock"));
function bxPenBody() {
  const max = ST.penMax ?? 6;
  const H = bxHoles();
  const tiles = H.map(k => {
    const st = ST.pen[k] | 0,
      mult = (k === "Nipples" ? NIP_PEN_MULT : PEN_MULT)[st],
      by = (ST.penBy || {})[k];
    return `<div class="bxhole${st ? " on" : ""}"><div class="bxhh"><b>${esc(k)}</b>${by && st ? `<span class="tiny muted">by ${esc(by.name || by)}</span>` : ""}<span class="bxmult" title="PP multiplier at this stage">×${mult}</span></div>
     <div class="bseg bxstages" role="group" aria-label="${esc(k)} stage">${Array.from({ length: max + 1 }, (_, n) => `<button class="${st === n ? "on" : ""}" data-a="bxPen" data-k="${esc(k)}" data-v="${n}" title="${n ? "Stage " + n : "Not penetrated"}">${n || "—"}</button>`).join("")}</div>
     <div class="small ${st ? "" : "muted"}">${esc(st ? (PEN_DESC[k] || [])[st] || "Stage " + st : "Not penetrated.")}</div></div>`;
  }).join("");
  return `<div class="bxrowh"><label class="inline small" title="The character's limit: penetration never goes past this stage">Maximum stage ${sel(
    "penMax",
    [6, 5, 4, 3, 2, 1].map(n => [n, "Stage " + n]),
    max,
    'style="width:auto"'
  )}</label><span class="tiny muted">Stage 5+: Struggle no longer possible. Each extra Cock or Tentacle in the same hole: −20 Violate.</span></div>
   <div class="bxholes">${tiles}</div>${holdsHTML()}<details class="bxmore bxpe"${peActive().length ? " open" : ""}><summary>Pacification Equipment applied${peActive().length ? " · " + peActive().length : ""}</summary>${peAppliedHTML()}</details>`;
}

// ---- Pleasure: PP, the counters, the last Sensitivity roll, the pleasure table by zone and the Sensitivity buffs
function bxPleasure() {
  const last = ST.roll.lastS,
    lb = last ? band(last.total) : -1,
    lz = last ? last.zone : "";
  const zones = [
    ["NE", "Non-Erotic"],
    ["O", "Oral"],
    ["A", "Ass"],
    ["B", "Breast"],
    ["N", "Nipples"],
    ["P", "Pussy"],
    ["CT", "Clit"],
    ["CK", "Cock"]
  ];
  if (C.parts.some(p => /Tail/.test(p.n))) zones.push(["TAIL", "Tail"]);
  if (C.flags.earZone) zones.push(["EARS", "Ears"]);
  if (C.parts.some(p => p.n === "Snake Body")) zones.push(["SNAKE", "Snake Body"]);
  if (C.parts.some(p => /Tentacle/.test(p.n))) zones.push(["TENT", "Tentacle"]);
  const pp = C.ppMax ? Math.max(0, Math.min(100, (ST.cur.pp / C.ppMax) * 100)) : 0;
  const bands = ["1–10", "11–25", "26–50", "51–75", "76+"];
  const table = `<div class="bxpt"><div class="bxptr bxpth"><span>Zone</span>${bands.map(b => `<span class="num">${b}</span>`).join("")}<span class="num">PP ×</span></div>${zones
    .map(
      ([z, n]) =>
        `<div class="bxptr${z === lz ? " last" : ""}"><span>${esc(n)}</span>${PLEASURE[z].map((v, i) => `<span class="num${z === lz && i === lb ? " hl" : ""}">${v}</span>`).join("")}<span class="num">${modFactorSpan(C.pp[z].f, C.pp[z].list, "Pleasure multipliers")}</span></div>`
    )
    .join("")}</div>`;
  const sensT = ST.temps.filter(t => t.fromSens);
  const body = `<div class="bxpp"><div class="bxppbar"><span class="bplbl">PP</span><span class="bphp"><i style="width:${pp}%;background:var(--pp,var(--accent))"></i></span><b class="num">${ST.cur.pp}<span class="muted">/${C.ppMax}</span></b></div>
   <div class="bxstats"><span class="bpill">Orgasms this battle <b>${ST.orgasms}</b></span><span class="bpill">Sensitivity rolls this turn <b>${ST.cur.sensThisTurn}</b></span>${last ? `<span class="bpill">Last Sensitivity roll <b>${last.total}</b> on ${esc(ZONENAME[last.zone] || last.zone || "")}</span>` : ""}</div></div>
   <div class="bplbl">Pleasure table <span class="tiny muted">PP gained by zone and result; the last roll's cell is marked</span></div>${table}
   <div class="tiny muted">Clit and Cock become targetable at 150 PP (Characteristics may change this). PP gain = table × PP multipliers × penetration multiplier × the roll's PP multiplier.</div>
   <div class="bplbl">Sensitivity buffs and debuffs</div>${sensT.length ? `<div class="bxfxs">${sensT.map(t => `<span class="bxfx"><b>${esc(t.name)}</b>${chipsFor(t.mods)}<span class="tiny muted">${t.next ? "next Sensitivity roll" : t.turns + " turn" + (t.turns === 1 ? "" : "s")}</span></span>`).join("")}</div>` : `<div class="small muted">None active.</div>`}`;
  return bxCard(
    "bx_pp",
    "Pleasure",
    `${ST.cur.pp} / ${C.ppMax} PP · ${ST.orgasms} orgasm${ST.orgasms === 1 ? "" : "s"}`,
    body,
    true
  );
}

// ---- Effects: statuses and temporary effects as rows (what it does, its modifiers, how long, its buttons), adding one
function bxEffectsBody() {
  const groups = {};
  Object.keys(STATUS).forEach(n => (groups[STATUS[n].t] = groups[STATUS[n].t] || []).push(n));
  let o = `<option value="" selected>+ Add a status…</option>`;
  for (const g in groups)
    o += `<optgroup label="${esc(g)}">${groups[g].map(n => `<option value="${esc(n)}">${esc(n)}${STATUS[n].turns ? " · " + STATUS[n].turns + "t" : ""}</option>`).join("")}</optgroup>`;
  const rows = [];
  ST.status.forEach((s, i) => {
    const d = STATUS[s.name] || {};
    rows.push(
      `<div class="bxfxr"><div class="bxfxh"><b>${esc(s.name)}</b><span class="bptag">${esc(d.t || "Status")}</span><span class="bxfxd">${s.turns == null ? '<span class="tiny muted">until removed</span>' : num(`status.${i}.turns`, s.turns, "xs", 'aria-label="Turns left"') + '<span class="tiny muted">turns</span>'}</span><span class="bxfxb">${regRule(ST, "shakeOff") ? `<button class="sm alt" data-a="shakeOff" data-i="${i}" title="Shake It Off: remove for 2 AP">Shake off</button>` : ""}${s.profane ? profChallengeBtn(ST, s, i) : ""}<button class="sm ghost" data-a="rmStatus" data-i="${i}" title="Remove" aria-label="Remove ${esc(s.name)}">✕</button></span></div>${d.d || d.m ? `<div class="small">${esc(d.d || "")}${d.m ? " " + chipsFor(d.m) : ""}</div>` : ""}</div>`
    );
  });
  ST.temps.forEach((t, i) => {
    rows.push(
      `<div class="bxfxr${t.sus ? " sus" : ""}"><div class="bxfxh"><b>${esc(t.name)}</b><span class="bptag">${esc(t.src || "Temporary")}</span><span class="bxfxd">${fxDuration(t, i)}</span><span class="bxfxb">${fxButtons(t, i)}</span></div><div class="small">${fxDetail(t)}</div></div>`
    );
  });
  const keys = [
    ["ATT", "Attack"],
    ["GRA", "Grapple"],
    ["LEW", "Lewd"],
    ["CUR", "Curse"],
    ["VIO", "Violate"],
    ["EVA", "Evasion"],
    ["ESC", "Escape"],
    ["STR", "Struggle"],
    ["RES", "Resistance"],
    ["OFF", "All Offensive"],
    ["REACT", "All Reactionary"],
    ["C5", "ATT/EVA/RES/ESC/STR"]
  ].concat(
    SENZ.map(z => [z[0], z[2]]),
    [
      ["BPD", "Base Physical Dmg"],
      ["EPD", "Extra Physical Dmg"],
      ["SD", "Spell Damage"],
      ["MR", "Mana Recovery"],
      ["AP", "AP"],
      ["SP", "Max SP"],
      ["WC", "WC"]
    ]
  );
  const add = `<div class="bxadd"><select id="addStatusSel" data-a="addStatus" data-ev="change" style="width:auto" aria-label="Add a status">${o}</select>
   <details class="bxmore"><summary>Add a manual effect</summary><div class="bxman"><label>Name <input id="tName" placeholder="e.g. Conserve bonus"></label><label>Applies to ${sel("", keys, "EVA", 'id="tKey"')}</label><label>Value <input type="number" class="n s" id="tVal" value="0"></label><label>Turns <input type="number" class="n s" id="tTurns" value="1" title="Blank: until removed"></label>${`<label class="bbswl"><span class="bpsw"><input type="checkbox" id="tNext"><span></span></span>next roll only</label>`}<button class="sm primary" data-a="addTemp">Add</button></div></details></div>`;
  return `${add}<div class="bxfxl">${rows.join("") || `<div class="small muted">No active effects. Statuses, Sensitivity results, Spells cast on this character and manual effects appear here.</div>`}</div>${sustainingHTML()}`;
}
function bxEffects() {
  const n = ST.status.length + ST.temps.length;
  return bxCard("bx_fx", "Effects", n ? n + " active" : "none active", bxEffectsBody(), n > 0);
}

// ---- Ejaculation & pregnancy (v0.7.25.0): tiles with steppers, a Willing-chance meter, a stage track; the same fields as the classic cards
const bxHasEjac = () =>
  ST.id.genitals === "Cock" || ST.id.genitals === "Both" || C.parts.some(p => /Tentacle/.test(p.n));
const bxHasPreg = () => ST.id.genitals !== "Cock";
// a labelled tile holding one field (the control kit adds − / + to the number)
const bxTile = (k, inner, hint) =>
  `<div class="bxtile"><span class="bprtk">${esc(k)}</span>${inner}${hint ? `<span class="tiny muted">${hint}</span>` : ""}</div>`;
function bxEjacBody() {
  const E2 = ST.ejac,
    noDelay = regRule(ST, "noEjacDelay"),
    maxDelay = noDelay ? 0 : regRule(ST, "longEjacDelay") ? 6 : 3;
  const c = E2.consec | 0,
    pct = c >= 9 ? 100 : c >= 7 ? 80 : c >= 5 ? 60 : c >= 3 ? 40 : c >= 1 ? 20 : 0;
  const steps = [20, 40, 60, 80, 100]
    .map(p => `<i class="${pct >= p ? "on" : ""}" title="${p === 100 ? "9 rolls: 100%" : "top " + p + "%"}"></i>`)
    .join("");
  const ref = E2.refractory | 0;
  const head = `<div class="bxejh"><span class="bptag ${ref ? "warn" : ""}">${ref ? `Refractory · ${ref} turn${ref === 1 ? "" : "s"}` : "Ready"}</span><span class="bxwill"><span class="tiny muted">Willing chance</span><span class="bxmeter">${steps}</span><b class="small">${pct ? (pct === 100 ? "100%" : "top " + pct + "%") : "none yet"}</b></span></div>`;
  const tiles = `<div class="bxtiles">${bxTile("Delays used", num("ejac.delays", E2.delays, "xs", `min="0" max="${maxDelay}" aria-label="Delays used"`), noDelay ? "can't be delayed" : "of " + maxDelay)}${bxTile("Consecutive Willing rolls", num("ejac.consec", E2.consec, "xs", 'min="0" aria-label="Consecutive Willing rolls"'))}${bxTile("Forced Direct bonus %", num("ejac.bonus", E2.bonus, "xs", 'min="0" aria-label="Forced Direct chance bonus"'))}${bxTile("Refractory turns", num("ejac.refractory", E2.refractory, "xs", 'min="0" aria-label="Refractory turns left"'))}</div>`;
  const btns = `<div class="bxbtns"><button class="sm primary" data-a="ejaculate" data-k="Willing">Willing Ejaculation</button><button class="sm" data-a="ejaculate" data-k="Forced">Forced Ejaculation</button>${noDelay ? "" : `<button class="sm alt" data-a="delayEjac" ${(E2.delays | 0) >= maxDelay ? "disabled" : ""}>Delay (0 AP)</button>`}</div>`;
  const help = `<details class="bxmore"><summary>How it works</summary><div class="small muted">Willing chance by consecutive rolls: 1–2 top 20% · 3–4 top 40% · 5–6 top 60% · 7–8 top 80% · 9 = 100%. Ejaculation: PP −800, Refractory 1 turn per Cock / Tentacle. Willing Ejaculation Mana loss to the opponent: Outside −25 · Oral −50 · Ass −100 · Pussy −200.</div></details>`;
  return `<div class="bxsect"><div class="bplbl">Ejaculation</div>${head}${tiles}${btns}${help}</div>`;
}
function bxPregBody() {
  if (C.flags.noPreg && !ST.preg.stage)
    return `<div class="bxsect"><div class="bplbl">Pregnancy</div><div class="small muted">Can't be impregnated (infertile Womb).</div></div>`;
  const cur = ST.preg.stage || 0;
  const track = [
    [0, "None"],
    [1, "1"],
    [2, "2"],
    [3, "3"],
    [4, "4"],
    [5, "5"],
    ["B", "After birth"]
  ]
    .map(([v, l], i, L) => {
      const ci = L.findIndex(x => x[0] == cur),
        st = v == cur ? "on" : i && i < ci ? "past" : "";
      return `<button class="${st}" data-a="bxPreg" data-v="${v}" aria-pressed="${v == cur}" title="${v === 0 ? "Not pregnant" : v === "B" ? "After birth (5 turns)" : "Stage " + v}">${l}</button>`;
    })
    .join("");
  const tiles = `<div class="bxtiles">${bxTile("Speed", sel("preg.mode", ["Fast", "Slow"], ST.preg.mode, 'aria-label="Pregnancy speed"'), ST.preg.mode === "Slow" ? "20 turns a stage" : "2 turns a stage")}${bxTile("Turns pregnant", num("preg.turn", ST.preg.turn, "xs", 'min="0" aria-label="Turns pregnant"'))}</div>`;
  const fx = cur
    ? `<div class="bxfxs">${pregText()
        .split(" · ")
        .map(t => `<span class="bxfx small">${t}</span>`)
        .join("")}</div>`
    : `<div class="small muted">Impregnation resist: Resistance ≥ the opponent's Lewd / Violate dice + 10 × consecutive creampies. Stages advance with turns (Fast: 2 turns a stage, Slow: 20), starting 5 turns after impregnation.</div>`;
  return `<div class="bxsect"><div class="bplbl">Pregnancy</div><div class="bxpgs" role="group" aria-label="Pregnancy stage">${track}</div>${tiles}${fx}</div>`;
}
function bxCountersBody() {
  return [bxHasEjac() ? bxEjacBody() : "", bxHasPreg() ? bxPregBody() : ""].filter(Boolean).join("");
}
function bxCounters() {
  const h = bxCountersBody();
  if (!h) return "";
  const sub = [
    bxHasEjac() ? (ST.ejac.refractory | 0 ? "refractory" : "ready") : "",
    bxHasPreg()
      ? ST.preg.stage
        ? ST.preg.stage === "B"
          ? "after birth"
          : "pregnant · stage " + ST.preg.stage
        : "not pregnant"
      : ""
  ]
    .filter(Boolean)
    .join(" · ");
  return bxCard("bx_ej", "Ejaculation & pregnancy", sub, h, !!(ST.preg.stage || ST.ejac.refractory));
}
// ---- Trackers (v0.7.25.0): one row per tracker with its stepper and a bar when it has a maximum; free actions, traps and
// Polarity Charge as chips; the trackers' own buttons in a row. Telepathy and items keep their own controls below.
function bxTrackersBody() {
  const rows = TRK_DEF.filter(([k, , need]) => need.some(n => hasName(ST, n)) || trkGet(ST, k)).map(
    ([k, l, need, mx]) => {
      const v = trkGet(ST, k) | 0,
        src = need.filter(n => hasName(ST, n)).join(", ");
      return `<div class="bxfxr"><div class="bxfxh"><b>${esc(l)}</b>${src ? `<span class="bptag">${esc(src)}</span>` : ""}<span class="bxfxd">${num("trk." + k, v, "xs", 'min="0"' + (mx ? ' max="' + mx + '"' : "") + ` aria-label="${esc(l)}"`)}${mx ? `<span class="tiny muted">/ ${mx}</span>` : ""}</span></div>${mx ? `<span class="bxbar"><i style="width:${Math.min(100, (v / mx) * 100)}%"></i></span>` : ""}</div>`;
    }
  );
  const acts = regFire("trackerUI", ST).filter(x => typeof x === "string");
  const F = ST.cur.free || {},
    N = ST.cur.freeNext || {};
  const chips = Object.entries(F)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => n + " free " + (RNAME[k] || "Spell") + " this turn")
    .concat(
      Object.entries(N)
        .filter(([, n]) => n > 0)
        .map(([k, n]) => n + " free " + (RNAME[k] || "Spell") + " next turn")
    )
    .map(t => `<span class="bxfx small">${esc(t)}</span>`)
    .concat(
      (ENC.traps || [])
        .filter(t => t.owner === TAB_ID(ST))
        .map(
          t =>
            `<span class="bxfx small">Trap: ${esc(t.kind)} on ${esc(groupLabel(ENC.groups.find(g => g.id === t.group) || { id: "?" }))}</span>`
        )
    );
  const ch = charged(ST);
  if (ch)
    chips.push(
      `<span class="bxfx small">Polarity Charge <b>${esc(ch.sign)}</b><button class="sm ghost" data-a="chargeClear">Clear</button></span>`
    );
  if (!rows.length && !chips.length && !acts.length) return "";
  return `<div class="bxsect"><div class="bplbl">Trackers</div>${rows.length ? `<div class="bxfxl">${rows.join("")}</div>` : ""}${chips.length ? `<div class="bxfxs">${chips.join("")}</div>` : ""}${acts.length ? `<div class="bxbtns">${acts.join("")}</div>` : ""}</div>`;
}
function bxTrack() {
  const t = bxTrackersBody(),
    tp = telepathyHTML(),
    it = itemsDashHTML();
  if (!t && !tp && !it) return "";
  const body = `${t}${tp ? `<div class="bxsect"><div class="bplbl">Telepathy</div><div class="bxclassic">${tp}</div></div>` : ""}${it ? `<div class="bxsect"><div class="bxclassic">${it}</div></div>` : ""}`;
  const n = TRK_DEF.filter(([k, , need]) => need.some(x => hasName(ST, x)) || trkGet(ST, k)).length;
  return bxCard(
    "bx_tr",
    "Trackers & items",
    [
      n ? n + " tracker" + (n === 1 ? "" : "s") : "",
      ST.items.length ? ST.items.length + " item" + (ST.items.length === 1 ? "" : "s") : ""
    ]
      .filter(Boolean)
      .join(" · ") || "Telepathy",
    body,
    false
  );
}
// ---- Dice & modifiers (v0.7.31.0): four tabs. Rolls and Sensitivity: one row per roll / zone with its die, what the sheet adds,
// the manual modifier (a stepper on the same manual.* field), multipliers and the total (hover a value for its sources).
// Damage: the totals as tiles, the Combat Spells as rows, the manual damage modifiers as labelled fields. Dice: one tile per roll
// and why a die changed. The same fields and numbers as the classic tables (s3RefHTML), which the classic layout keeps.
const BXR_TABS = [
  ["rolls", "Rolls"],
  ["sen", "Sensitivity"],
  ["dmg", "Damage"],
  ["dice", "Dice"]
];
const bxrCell = (lab, inner, cls) => `<span class="bxmc ${cls || ""}"><span class="bxml">${lab}</span>${inner}</span>`;
function bxRefRolls() {
  const d = C.dice;
  const rows = ROLLS.filter(r => r !== "BAR" || d.BAR)
    .map(r => {
      const R = C.rolls[r],
        man = +(ST.manual[r] || 0),
        off = d.disabled.has(r) || !d[r];
      return `<div class="bxmr${man ? " man" : ""}${off ? " off" : ""}"><span class="bxmn"><b>${esc(RNAME[r])}</b><span class="tiny muted">${off ? "disabled" : "d" + d[r]}</span></span>${bxrCell("Auto", `<span class="num">${sgn(R.add - man)}</span>`)}${bxrCell("Manual", num("manual." + r, ST.manual[r] || 0, "xs", `aria-label="${esc(RNAME[r])} manual modifier"`))}${bxrCell(
        "× / ÷",
        modFactorSpan(
          R.factor,
          R.list.filter(c => c.op !== "+"),
          RNAME[r] + " multipliers"
        )
      )}${bxrCell(
        "Total",
        `<b class="num">${modSpan(
          R.add,
          R.list.filter(c => c.op === "+"),
          RNAME[r]
        )}</b>`,
        "tot"
      )}</div>`;
    })
    .join("");
  const z = zoneModsHTML(false);
  return `<div class="bxmh"><span>Roll</span><span>Auto</span><span>Manual</span><span>× / ÷</span><span>Total</span></div><div class="bxms">${rows}</div>${z ? `<div class="bxzm">${z}</div>` : ""}<div class="tiny muted">Hover a total or a multiplier for its sources. Manual modifiers are yours to set (GM rulings, situational bonuses).</div>`;
}
function bxRefSen() {
  const rows = SENZ.filter(([k]) => {
    if (k === "SEN_TAIL") return C.parts.some(p => /Tail/.test(p.n));
    if (k === "SEN_EARS") return !!C.flags.earZone;
    if (k === "SEN_SNAKE") return C.parts.some(p => p.n === "Snake Body");
    if (k === "SEN_TENT") return C.parts.some(p => /Tentacle/.test(p.n));
    if (k === "SEN_CK") return ST.id.genitals !== "Pussy" && ST.id.genitals !== "None";
    if (k === "SEN_P" || k === "SEN_CT") return ST.id.genitals !== "Cock" && ST.id.genitals !== "None";
    return true;
  })
    .map(([k, z, nm]) => {
      const R = C.sen[k],
        man = +(ST.manual[k] || 0),
        all = k === "SEN",
        tot = all ? R.add : R.add + C.sen.SEN.add,
        ppz = C.pp[z];
      return `<div class="bxmr sen${man ? " man" : ""}${all ? " all" : ""}"><span class="bxmn"><b>${esc(nm)}</b>${all ? '<span class="tiny muted">added to every zone</span>' : `<span class="bxmcl">${zoneCoverChip(z)}</span>`}</span>${bxrCell("Auto", `<span class="num">${sgn(R.add - man)}</span>`)}${bxrCell("Manual", num("manual." + k, ST.manual[k] || 0, "xs", `aria-label="${esc(nm)} manual modifier"`))}${bxrCell(
        "× / ÷",
        modFactorSpan(
          all ? R.factor : C.sen.SEN.factor,
          (all ? R.list : C.sen.SEN.list).filter(c => c.op !== "+"),
          "Sensitivity multipliers"
        )
      )}${bxrCell(
        "Total",
        `<b class="num">${modSpan(tot, (all ? [] : C.sen.SEN.list.filter(c => c.op === "+")).concat(R.list.filter(c => c.op === "+")), nm + " Sensitivity", { invert: true })}</b>`,
        "tot"
      )}${bxrCell("PP ×", ppz ? modFactorSpan(ppz.f, ppz.list, "Pleasure multipliers") : '<span class="muted">—</span>')}</div>`;
    })
    .join("");
  return `<div class="bxmh sen"><span>Zone</span><span>Auto</span><span>Manual</span><span>× / ÷</span><span>Total</span><span>PP ×</span></div><div class="bxms">${rows}</div><div class="tiny muted">Higher is more sensitive. Zone totals include the All modifier; a clothing penalty is added at roll time from the zone's outermost intact layer.</div>`;
}
function bxRefDmg() {
  const s = C.stats,
    pdF = C.pdFactor,
    m = ST.manual || {};
  const tile = (k, v, sub, cls) =>
    `<div class="bprt ${cls || ""}"><span class="bprtk">${k}</span><b class="num">${v}</b>${sub ? `<span class="tiny muted">${sub}</span>` : ""}</div>`;
  const tiles =
    tile(
      "Physical Attack",
      fl((s.BPD + s.EPD) * pdF),
      `BPD ${statSpan("BPD", s.BPD)} + EPD ${statSpan("EPD", s.EPD)}${pdF !== 1 ? " " + modFactorSpan(pdF, C.pdList, "Physical damage multipliers") : ""}`
    ) +
    tile("Base Physical", fl(s.BPD * pdF), pdF !== 1 ? factorTxt(pdF) : "BPD") +
    tile("Extra Physical", fl(s.EPD * pdF), pdF !== 1 ? factorTxt(pdF) : "EPD") +
    tile("Spell Damage", statSpan("SD", sgn(s.SD)), "added to Combat Spells") +
    (s.DNEG ? tile("Damage Negation", "d" + s.DNEG, "") : "") +
    [
      ["PDN", "Physical Negation"],
      ["SDN", "Spell Negation"],
      ["PDR", "Extra Physical taken"],
      ["SDR", "Extra Spell taken"]
    ]
      .filter(([k]) => s[k])
      .map(([k, l]) => tile(l, statSpan(k, (s[k] > 0 ? "+" : "") + s[k]), ""))
      .join("");
  const spells = C.spell.length
    ? `<div class="bxms">${C.spell.map(x => `<div class="bxmr sp"><span class="bxmn"><b>${esc(x.tier)}</b><span class="tiny muted">Combat Spell${x.pens >= 2 ? " · ×2" : ""}${x.cheap ? " · ½ Mana" : ""}</span></span>${bxrCell("Base", `<span class="num">${x.base}</span>`)}${bxrCell("Damage", `<b class="num">${x.dmg}</b>`, "tot")}</div>`).join("")}</div>`
    : `<div class="small muted">No Combat Spells (they come with Polemokinesis).</div>`;
  const f = (k, lab, t) =>
    `<label class="bxtile bxdm"><span class="bprtk">${lab}</span><input type="number" class="n xs" data-bind="manual.${k}" value="${esc(m[k] ?? "")}" placeholder="${/[*/]/.test(k) ? "—" : "0"}" title="${esc(t)}" step="${/[*/]/.test(k) ? "0.5" : "1"}" aria-label="${esc(t)}"></label>`;
  const any = DMG_MAN.some(k => +m[k]);
  const man = `<div class="bplbl">Manual damage modifiers <span class="tiny muted" style="text-transform:none;letter-spacing:0">situational, e.g. Static Charge ×3 against Charged opponents</span></div>
   <div class="bxdmr"><span class="bxdmk">Physical</span>${f("EPD", "± flat", "Flat Extra Physical Damage")}${f("PD*", "× multiply", "Physical damage multiplier (stacks with other multipliers: ×2 + ×3 = ×5)")}${f("PD/", "÷ divide", "Physical damage divider")}</div>
   <div class="bxdmr"><span class="bxdmk">Spell</span>${f("SD", "± flat", "Flat Spell Damage")}${f("SD*", "× multiply", "Spell damage multiplier (stacks with other multipliers: ×2 + ×3 = ×5)")}${f("SD/", "÷ divide", "Spell damage divider")}</div>
   <div class="bxbtns"><label class="bbswr"><span class="bpsw"><input type="checkbox" data-bind="dmgOnce" ${ST.dmgOnce ? "checked" : ""}><span></span></span><span>Only for the next damaging roll, then clear</span></label>${any ? `<button class="sm" data-a="clearDmgMan">Clear</button>` : ""}</div>`;
  return `<div class="bprts">${tiles}</div><div class="bplbl">Combat Spells</div>${spells}${man}`;
}
function bxRefDice() {
  const d = C.dice;
  const tile = (k, v, sub, off) =>
    `<div class="bprt${off ? " off" : ""}"><span class="bprtk">${esc(k)}</span><b class="num">${v}</b>${sub ? `<span class="tiny muted">${sub}</span>` : ""}</div>`;
  const tiles =
    ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "STR", "RES"]
      .map(r => {
        const off = d.disabled.has(r) || !d[r];
        return tile(
          RNAME[r],
          off ? "✕" : "d" + d[r],
          off ? "disabled" : r === "EVA" && d.EVAraw ? "from d" + d.EVAraw : "",
          off
        );
      })
      .join("") +
    tile("Sensitivity", "d" + d.SEN, "") +
    (d.BAR ? tile("Mana Barrier", "d" + d.BAR, "") : "") +
    (regRule(ST, "chastityBarrier")
      ? tile("Chastity Barrier", chaDice() ? "d" + chaDice() : "✕", chaDice() ? "" : "destroyed", !chaDice())
      : "");
  const why = Object.values(d.why || {});
  return `<div class="bprts">${tiles}</div>${why.length ? `<div class="bplbl">Why a die changed</div><ul class="bxwhy">${why.map(w => `<li>${esc(w)}</li>`).join("")}</ul>` : `<div class="tiny muted">Dice sizes come from the character type, Level and entries; nothing is changing them now.</div>`}`;
}
function bxRefBody() {
  const k = BXR_TABS.some(t => t[0] === ST.ui.bxRef) ? ST.ui.bxRef : "rolls";
  const nMan = ROLLS.concat(SENZ.map(z => z[0])).filter(r => +(ST.manual[r] || 0)).length;
  const tabs = BXR_TABS.map(
    ([v, l]) =>
      `<button class="${k === v ? "on" : ""}" data-a="bxRefTab" data-v="${v}" aria-pressed="${k === v}">${l}</button>`
  ).join("");
  const body = k === "rolls" ? bxRefRolls() : k === "sen" ? bxRefSen() : k === "dmg" ? bxRefDmg() : bxRefDice();
  return `<div class="bxref"><div class="bxrefh"><span class="bseg" role="group" aria-label="Table">${tabs}</span>${nMan ? `<span class="bptag on">${nMan} manual modifier${nMan === 1 ? "" : "s"}</span>` : ""}</div>${body}</div>`;
}
function bxRef() {
  return bxCard("bx_ref", "Dice & modifiers", "roll and Sensitivity modifiers, damage, dice sizes", bxRefBody(), false);
}
function bxChart() {
  const last = ST.roll.lastS;
  const row = (r, i, L, lo, hl) =>
    `<tr class="${hl ? "hl" : ""}"><td class="num">${i ? L[i - 1][0] + 1 : lo}${r[0] < 1e8 ? "–" + r[0] : "+"}</td><td>${r[1]}</td>`;
  const body = `<div class="bxcharts">
   <div><div class="bplbl">General (1–50)</div><div class="tw"><table>${GEN_CHART.map((r, i) => row(r, i, GEN_CHART, 1, last && last.total <= r[0] && (i === 0 || last.total > GEN_CHART[i - 1][0])) + `<td class="num">−${r[2]}</td><td class="small">${r[3]}</td></tr>`).join("")}</table></div></div>
   <div><div class="bplbl">Pussy (51–100)</div><div class="tw"><table>${PUSSY_CHART.map((r, i) => row(r, i, PUSSY_CHART, 51, last && last.total > 50 && last.total <= r[0] && (i === 0 || last.total > PUSSY_CHART[i - 1][0])) + `<td class="num">−${r[2]}</td><td class="small">${r[3]}</td></tr>`).join("")}</table></div></div>
   <div><div class="bplbl">Cock / Tentacle (51–100, PP ≥ 400)</div><div class="tw"><table>${COCK_CHART.map((r, i) => row(r, i, COCK_CHART, 51, false) + `<td class="small">${r[3]} · Mana −${r[2]} · ${r[4]}</td></tr>`).join("")}</table></div>
   <div class="tiny muted">Forced Indirect: any 51+ result not on the Cock ejaculates if the triggering roll was top 20% (−100 Mana, −15 to rolls next turn). Natural 100: Surrender (−9999 Mana). Orgasm at 1000 PP with a 61+ result: PP −800.</div></div></div>`;
  return bxCard("bx_chart", "Sensitivity chart", "what each Sensitivity result does", body, false);
}

Object.assign(ACT, {
  // Dice & modifiers: which table is shown (Body & Pleasure and Play › Details share it)
  bxRefTab(el) {
    ST.ui.bxRef = el.dataset.v;
    commit();
  },
  // the pregnancy stage track: the same path and checks as the classic drop-down (afterBind adds / removes Pregnant)
  bxPreg(el) {
    const v = el.dataset.v === "B" ? "B" : +el.dataset.v | 0;
    setPath("preg.stage", v);
    afterBind("preg.stage", v);
    commit();
  },
  // a hole's stage (the same path and checks as the classic drop-down)
  bxPen(el) {
    const k = el.dataset.k,
      v = +el.dataset.v | 0;
    if (!(k in ST.pen)) return;
    setPath("pen." + k, v);
    afterBind("pen." + k, v);
    commit();
  }
});
