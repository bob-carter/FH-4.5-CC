// ======================= SIDE-BY-SIDE VIEW =======================
// LAYOUT.n panes show different characters at once. ST is always the character of the pane last clicked / focused;
// PANE_ROOT scopes $() lookups to that pane so element ids repeated in every pane resolve to the right one.
let LAYOUT = { n: 1, panes: [], anchor: false, follow: false, focus: 0, next: 1 };
let PANE_ROOT = null,
  PANE_ID = null;
function paneRoot() {
  if (PANE_ROOT && !PANE_ROOT.isConnected)
    PANE_ROOT = PANE_ID ? document.querySelector('.pane[data-pane="' + PANE_ID + '"]') : null;
  return PANE_ROOT;
}
// the beta layout (beta.js, BETA_MODE): its Play columns always draw like side-by-side panes, its Sheet page like the single sheet
const layoutOn = () => BETA_MODE === "play" || (BETA_MODE !== "sheet" && LAYOUT.n > 1 && TABS.length > 1);
const paneCount = () => Math.min(LAYOUT.n, TABS.length);
function paneList() {
  const n = paneCount(),
    ids = TABS.map(TAB_ID);
  let P = [...new Set((LAYOUT.panes || []).filter(id => ids.includes(id)))];
  for (const id of ids) {
    if (P.length >= n) break;
    if (!P.includes(id)) P.push(id);
  }
  P = P.slice(0, n);
  if (!P.includes(TAB_ID(ST))) {
    let slot = Math.min(LAYOUT.focus | 0, n - 1);
    if (LAYOUT.anchor && slot === 0 && n > 1) slot = 1;
    P[slot] = TAB_ID(ST);
  }
  LAYOUT.panes = P;
  return P.map(tabOf);
}
// show characters that were just rolled against in the non-anchored panes (not the attacker's)
function layoutFollow(targets) {
  if (!layoutOn() || !LAYOUT.follow) return;
  const P = paneList().map(TAB_ID);
  const n = P.length,
    me = TAB_ID(ST);
  const slots = [...Array(n).keys()].filter(i => !(LAYOUT.anchor && i === 0) && P[i] !== me);
  if (!slots.length) return;
  for (const t of targets) {
    const id = TAB_ID(t);
    if (P.includes(id)) continue;
    const k = slots[(LAYOUT.next | 0) % slots.length];
    LAYOUT.next = (LAYOUT.next | 0) + 1;
    P[k] = id;
  }
  LAYOUT.panes = P;
}
// sticky pane header: who, Combat / Full sheet, Main Body HP, AP, PP and jump links within the pane
function paneHead(s, i, isAct) {
  const sC = s === ST ? C : computeFor(s);
  return `<div class="panehead"><div class="ph1">${i === 0 && LAYOUT.anchor ? '<span title="Anchored: never replaced automatically">📌</span>' : ""}<select data-a="paneSet" data-ev="change" data-i="${i}">${TABS.map(t => `<option value="${TAB_ID(t)}" ${t === s ? "selected" : ""}>${esc(tabName(t))}</option>`).join("")}</select><span class="chip">${esc(s.id.type === "Enemy" ? s.enemy.cat : s.id.type + " · Lv " + s.lvl.level)}</span><span class="chip">Turn ${s.cur.turn}</span><span class="tiny muted act">${isAct ? "active" : "click to make active"}</span>
   ${viewSeg(s)}</div>${headStats(s, sC)}</div>`;
}
// single sheet: the same strip under the top bar (name, type and turn are already in the top bar)
function sheetHead() {
  return `<div class="panehead sheethead"><div class="ph1">${headStats(ST, C, true)}${viewSeg(ST)}</div></div>`;
}
function viewSeg(s) {
  const v = paneView(s);
  return `<span class="seg" title="Combat view shows only the Actions and Reactions and Combat Dashboard"><button class="${v === "combat" ? "on" : ""}" data-a="paneView" data-v="combat">Combat</button><button class="${v === "full" ? "on" : ""}" data-a="paneView" data-v="full">Full sheet</button></span>`;
}
function headStats(s, sC, inline) {
  const n = (s.incoming || []).length;
  const mb = sC.parts.find(p => p.n === "Main Body") || sC.parts[0];
  const mx = mb ? sC.maxOf(mb.n) : 0,
    cu = mb ? sC.hpOf(mb.n) : 0;
  const J = [
    ["roll", "Roll"],
    ["hp", "HP"],
    ["status", "Status"],
    ["cloth", "Clothing"],
    ["ref", "Modifiers"]
  ];
  const stats = `<span class="muted">${esc(mb ? mb.n : "HP")}</span>${bar(cu, mx, "hp")}<b>${cu}/${mx}</b><span class="muted">AP</span><b>${s.cur.ap}/${sC.stats.AP}</b><span class="muted">PP</span><b>${s.cur.pp}/${sC.ppMax}</b><span class="muted">Mana</span><b class="${sC.stats.MM < 0 || s.cur.mm < 0 ? "neg" : ""}"${sC.stats.MM < 0 ? ' title="Max Mana is below 0"' : ""}>${s.cur.mm}/${sC.stats.MM}</b><span class="muted">MR</span><b class="${sC.stats.MR < 0 ? "neg" : ""}" title="Mana Recovery per Post${sC.stats.MR < 0 ? ": below 0" : ""}">${sgn(sC.stats.MR)}</b>`;
  const jump = `<nav class="jump">${n ? `<a data-a="paneJump" data-k="inc" class="inc">⚔ ${n} incoming</a>` : ""}${J.map(([k, l]) => `<a data-a="paneJump" data-k="${k}">${l}</a>`).join("")}</nav>`;
  return inline ? `<span class="ph2">${stats}</span>${jump}` : `<div class="ph2">${stats}</div>${jump}`;
}
function layoutControls() {
  if (TABS.length < 2) return "";
  return `<span class="layoutctl"><select data-a="layoutN" data-ev="change" title="Show several characters side by side">${[1, 2, 3, 4].map(k => `<option value="${k}" ${LAYOUT.n === k ? "selected" : ""}>${k === 1 ? "Single sheet" : k + " side by side"}</option>`).join("")}</select>${LAYOUT.n > 1 ? `<label class="inline small"><input type="checkbox" data-a="layoutAnchor" data-ev="change" ${LAYOUT.anchor ? "checked" : ""}>Anchor left</label><label class="inline small" title="Panes switch to characters receiving incoming rolls"><input type="checkbox" data-a="layoutFollow" data-ev="change" ${LAYOUT.follow ? "checked" : ""}>Follow incoming rolls</label>` : ""}</span>`;
}
// focus a pane on click / focus without re-rendering the sheets (keeps the input being clicked)
// Corruption spent on a roll counts with the character's own sign (Base Mechanics: "-20 Corruption. They use -10 on the 50
// Sensitivity Roll they make, bringing it down to 40"; "+20 Corruption. They use +10 on their 50 Attack Roll, bringing it up
// to 60"): the amount entered is how much is spent; negative Corruption lowers the roll, positive raises it
function corrSpend(R) {
  if (ST.id.type === "Enemy") return 0;
  const a = Math.abs(+R.corr || 0);
  return (C.corr < 0 ? -1 : 1) * a;
}
// Corruption spent on a Sensitivity Roll (roll.corr2), at most what is left this battle (Base Mechanics: "use -10 on the 50
// Sensitivity Roll they make, bringing it down to 40")
function sensCorr(R) {
  const left = Math.max(0, Math.abs(C.corr | 0) - (ST.cur.corrSpent | 0));
  return corrSpend({ corr: Math.min(Math.abs(+R.corr2 || 0), left) });
}
function paneFocus(ev) {
  const p = ev.target && ev.target.closest && ev.target.closest(".pane[data-pane]");
  if (!p) {
    if (!ev.target.closest || !ev.target.closest("#modal,#dlg,.dlg")) {
      PANE_ROOT = null;
    }
    return;
  }
  PANE_ROOT = p;
  PANE_ID = p.dataset.pane;
  LAYOUT.focus = [...p.parentElement.children].indexOf(p);
  const s = tabOf(p.dataset.pane);
  if (s && s !== ST) {
    ST = s;
    C = compute(ST);
    $("#topbar").innerHTML = BETA_MODE ? betaTop() : renderTop();
    const pb = document.querySelector("#app .posbar");
    if (pb) pb.innerHTML = renderPositions();
    document.querySelectorAll("#app .pane").forEach(x => {
      x.classList.toggle("active", x === p);
      const t = x.querySelector(".panehead .act");
      if (t) t.textContent = x === p ? "active" : "click to make active";
    });
    document.title = (ST.id.name || "Character") + " · " + APP.name + " v" + APP.version;
  }
}
["click", "change", "focusin"].forEach(t => document.addEventListener(t, paneFocus, true));
const LAYOUT_ACT = {
  layoutN(el) {
    LAYOUT.n = +el.value || 1;
    if (LAYOUT.n > 1 && !LAYOUT.panes.includes(TAB_ID(ST))) LAYOUT.panes.unshift(TAB_ID(ST));
    commit();
  },
  layoutAnchor(el) {
    LAYOUT.anchor = el.checked;
    commit();
  },
  layoutFollow(el) {
    LAYOUT.follow = el.checked;
    commit();
  },
  paneSet(el) {
    const i = +el.dataset.i,
      id = el.value;
    const P = paneList().map(TAB_ID);
    const j = P.indexOf(id);
    if (j >= 0) P[j] = P[i];
    P[i] = id;
    LAYOUT.panes = P;
    ST = tabOf(id) || ST;
    LAYOUT.focus = i;
    commit();
  }
};
// tooltip breakdowns for the Roll buttons (what the next roll would use)
// the next Combat Roll's numbers: its die, every modifier (L), the flat total, the multiplier, the result range, a range block
function combatCalc() {
  const R = ST.roll,
    d = C.dice,
    type = R.type,
    spell = type.startsWith("SPELL:");
  const key = ROLLS.includes(type) ? type : spell ? "ATT" : null;
  let dice = R.override
    ? +R.ovr || 1
    : type === "SHD"
      ? 100
      : type === "CHA"
        ? chaDice()
        : type === "CUSTOM"
          ? 100
          : key
            ? d[key]
            : 0;
  if (type === "BAR") dice = R.override ? +R.ovr || 1 : d.BAR;
  const L = [];
  let mul = 0,
    div = 0,
    add = 0;
  const use = l =>
    l.forEach(c => {
      L.push(c);
      if (c.op === "+") add += c.v;
      else if (c.op === "*") mul += c.v;
      else div += c.v;
    });
  if (key) {
    use(C.g(key).list);
    if (R.zone2) use(C.g(key, R.zone2).list);
    if (R.part) use(C.g(key, "PART:" + R.part).list);
    {
      const uz = useZone(R.part);
      if (uz && R.zone2 !== uz) use(C.g(key, uz).list);
    }
    if (spell && R.spMode === "Rapid") use([{ src: "Rapid casting", op: "*", v: 2 }]);
    if (spell && R.spMode === "Power") use([{ src: "Power casting", op: "/", v: 2 }]);
    if (OFFR.includes(key) && /Arm/.test(R.part) && C.hpOf(R.part) <= 0 && !(key === "GRA" && regRule(ST, "deathGrip")))
      use([{ src: R.part + " at 0 HP", op: "/", v: 2 }]);
  }
  const corr = corrSpend(R),
    sit = +R.sit || 0;
  const vp = vsPenalty();
  const tgt = vp !== null ? vp : R.target === "" ? 0 : +R.target;
  const rp = rangePenalty(spell, terrOn() && OFFR.includes(key), key);
  const extra = [
    ["Corruption spent", corr],
    ["Situational", sit],
    ["Focused Release", ST.cur.focus ? 5 * (dwFocus(ST) ? 2 : 1) * (ST.cur.focus | 0) : 0],
    [tgtLabel(), tgt],
    [terrOn() && rp !== -10 ? "Range and Terrain" : "Distant target", rp],
    ["Combined ×" + cmbN(ST), (key === "GRA" || key === "CUR") && !spell ? 4 * (cmbN(ST) - 1) : 0]
  ]
    .filter(x => x[1])
    .map(([s, v]) => ({ src: s, op: "+", v }));
  use(extra);
  const f = key && C.g(key).zero ? 0 : factorOf(mul, div);
  const cap = d.cap || 100;
  const blk = key ? rangeBlock(key, spell) : "";
  const lo = clamp(fl(1 * f) + add, 1, cap),
    hi = clamp(fl(dice * f) + add, 1, cap);
  return { R, d, type, spell, key, dice, L, add, f, lo, hi, blk, rp, tgt, cap };
}
function combatPreview() {
  const { d, type, spell, dice, L, add, f, lo, hi, blk } = combatCalc();
  return (
    srcTable(L, (spell ? "Combat Spell " + type.slice(6) : RNAME[type] || type) + " · d" + (dice || "—")) +
    `<div class="small" style="margin-top:4px">Flat <b>${sgn(add)}</b> · Multiplier <b>${factorTxt(f)}</b> · Result range <b>${dice ? lo + "–" + hi : "disabled"}</b></div><div class="tiny muted">${esc(Object.values(d.why).join("; "))}</div>${blk ? `<div class="badline small">${esc(blk)}</div>` : ""}`
  );
}
// the next Sensitivity Roll's numbers
function sensCalc() {
  const R = ST.roll,
    zone = R.zone || "P",
    dice = R.sovr ? +R.sovrD || 1 : C.dice.SEN;
  const sa = C.sen.SEN,
    sz = C.sen[SENKEY[zone]] || { add: 0, list: [], factor: 1 };
  const cp = R.cloth === "auto" ? clothPenaltyFor(C, zone) : { v: +R.cloth, txt: "manual" };
  const sit = (+R.sit2 || 0) + sensCorr(R),
    corr = sensCorr(R);
  const hole = holeFor(zone),
    stg = hole ? ST.pen[hole] : 0,
    pm = hole === "Nipples" ? NIP_PEN_MULT[stg] : PEN_MULT[stg];
  const L = sa.list
    .concat(sz.list)
    .concat(cp.v ? [{ src: "Clothing: " + cp.txt, op: "+", v: cp.v }] : [])
    .concat(sit - corr ? [{ src: "Situational", op: "+", v: sit - corr }] : [])
    .concat(corr ? [{ src: "Corruption spent", op: "+", v: corr }] : []);
  const add = sa.add + sz.add + cp.v + sit;
  const lo = Math.max(1, fl(1 * sa.factor) + add),
    hi = Math.max(1, fl(dice * sa.factor) + add);
  return { R, zone, dice, sa, cp, sit, hole, stg, pm, L, add, lo, hi };
}
function sensPreview() {
  const { R, zone, dice, sa, hole, stg, pm, L, add, lo, hi } = sensCalc();
  return (
    srcTable(L, "Sensitivity · " + (ZONENAME[zone] || zone) + " · d" + dice) +
    `<div class="small" style="margin-top:4px">Flat <b>${sgn(add)}</b> · Multiplier <b>${factorTxt(sa.factor)}</b> · Result range <b>${lo}–${hi}</b></div><div class="tiny muted">PP ×${(C.pp[zone] || { f: 1 }).f} (modifiers)${pm !== 1 ? " · ×" + pm + " " + hole + " stage " + stg : ""}${(+R.ppMult || 1) !== 1 ? " · ×" + R.ppMult + " roll multiplier" : ""}</div>`
  );
}
