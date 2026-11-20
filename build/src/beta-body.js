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

// ---- the rest keep their classic contents inside the new cards
function bxCounters() {
  const h = s4CountersHTML();
  return h ? bxCard("bx_ej", "Ejaculation & pregnancy", "", `<div class="bxclassic">${h}</div>`, false) : "";
}
function bxTrack() {
  const h = [trackersHTML(), telepathyHTML(), itemsDashHTML()].filter(Boolean).join("");
  return h
    ? bxCard(
        "bx_tr",
        "Trackers & items",
        "trackers, Telepathy, items in use",
        `<div class="bxclassic">${h}</div>`,
        false
      )
    : "";
}
function bxRef() {
  return bxCard(
    "bx_ref",
    "Dice & modifiers",
    "dice sizes, damage, roll and Sensitivity modifiers",
    `<div class="bxclassic">${refTabs(s3RefHTML())}</div>`,
    false
  );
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
