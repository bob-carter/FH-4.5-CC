// ======================= COMPACT SIDE-BY-SIDE VIEW =======================
// Panes default to a Combat view (Actions and Reactions + Combat Dashboard only), with a sticky header (HP / AP / PP, jump links),
// a one-line resource strip, the reference tables in one tabbed card and one-line clothing rows.
// Sections remember their open / closed state separately for the single sheet (ui.open) and side by side (ui.openSplit).
function openOf(st) {
  if (!layoutOn()) return st.ui.open;
  return st.ui.openSplit || (st.ui.openSplit = { s2: true, s3: true });
}
function openSec(st, id) {
  st.ui.open[id] = true;
  (st.ui.openSplit = st.ui.openSplit || { s2: true, s3: true })[id] = true;
}
// panes default to Combat view, the single sheet to Full sheet (it is also the character creator); remembered separately
const paneView = st =>
  layoutOn() ? (st.ui.view === "full" ? "full" : "combat") : st.ui.view1 === "combat" ? "combat" : "full";
function combatHiddenNote() {
  return `<div class="hidenote tiny muted">Combat view: Identity, Items &amp; Clothing, Pleasure &amp; Penetration, Characteristics, Traits, Blessings &amp; Curses and the Raw Sheet are hidden. <button class="sm" data-a="paneView" data-v="full">Full sheet</button></div>`;
}

// one-line resources (replaces the stat cards in side-by-side panes)
function apSpecInline() {
  const L = C.apSpec || [];
  if (!L.length) return "";
  return `<span class="sub" title="AP usable by one body part only">(${L.map(x => esc(x.label) + " " + (x.lost ? `<s title="${esc(x.lost)}">${x.ap}</s>` : x.ap)).join(", ")})</span>`;
}
function resStrip() {
  const s = C.stats;
  const it = (k, v, max, extra, cls) =>
    `<span class="it ${cls || ""}"><span class="k">${k}</span><b>${v}</b>${max != null ? `<span class="sub">/${max}</span>` : ""}${extra || ""}</span>`;
  const dIn = (id, k) =>
    `<input type="number" class="n xs" id="${id}" placeholder="±"><button class="sm" data-a="delta" data-k="${k}" data-src="${id}" title="Apply">✓</button>`;
  return `<div class="card resstrip"><div class="res">
   ${it("MM", ST.cur.mm, statSpan("MM", s.MM), dIn("mmDelta", "mm") + `<button class="sm" data-a="addMR" title="Add Mana Recovery">+MR</button>`)}
   ${s.HAIRMM ? it("Hair MM", num("cur.hair", ST.cur.hair, "s"), s.HAIRMM) : ""}${
     s.ACCMM
       ? it(
           "Item MM",
           gemItems(ST).reduce((a, o) => a + (o.gemMM | 0), 0),
           s.ACCMM
         )
       : ""
   }
   ${it("MR", statSpan("MR", sgn(s.MR)))}
   ${it("SP", ST.cur.sp, statSpan("SP", s.SP), dIn("spDelta", "sp"))}
   ${it("AP", ST.cur.ap, statSpan("AP", s.AP), apSpecInline() + `<button class="sm" data-a="apSpend">−1</button><button class="sm" data-a="apReset" title="Reset AP">↺</button>`)}
   ${it("PP", ST.cur.pp, C.ppMax, dIn("ppDelta", "pp") + `<button class="sm primary" data-a="climax">Climax</button>`)}
   ${it("WC", C.weight, statSpan("WC", s.WC), C.over ? `<span class="sub bad">−${2 * C.over} to rolls</span>` : "", C.over ? "badit" : "")}
   ${ST.id.type !== "Enemy" ? it("Corr", statSpan("CORR", C.corr), null, `<span class="sub">${esc(C.stage)} · spent ${ST.cur.corrSpent}/${Math.abs(C.corr)} · ±</span>${num("cur.corrAdj", ST.cur.corrAdj, "s")}`) : ""}
  </div><div class="flex" style="margin-top:5px"><button class="sm alt" data-a="endTurn">End Turn ▸</button><button class="sm" data-a="startBattleAsk">Start Battle</button><button class="sm" data-a="endBattle">End Battle</button><button class="sm" data-a="shortRest">Short Rest…</button><button class="sm" data-a="longRest">Long Rest</button></div></div>`;
}

// Dice Sizes, Damage, Roll Modifiers and Sensitivity Modifiers as tabs of one card
const REF_TABS = ["Dice", "Damage", "Roll mods", "Sensitivity"];
function refTabs(html) {
  const t = document.createElement("template");
  t.innerHTML = html;
  const cards = [...t.content.querySelectorAll(".grid > .card")];
  if (cards.length < 2) return html;
  const k = Math.min(ST.ui.refTab | 0, cards.length - 1);
  return `<div class="card reftabs" data-j="ref" style="margin-top:12px"><div class="rtabs">${cards.map((c, i) => `<button class="${i === k ? "on" : ""}" data-a="refTab" data-k="${i}">${esc(REF_TABS[i] || "Tab " + (i + 1))}</button>`).join("")}</div>${cards
    .map((c, i) => {
      const h = c.querySelector(":scope > h4");
      const r = h && h.querySelector(".r");
      if (h) h.remove();
      return `<div class="rpanel ${i === k ? "on" : ""}">${r ? `<div class="tiny muted">${r.innerHTML}</div>` : ""}${c.innerHTML}</div>`;
    })
    .join("")}</div>`;
}

// one line per clothing piece; the full card opens underneath
function clLine(c, card, cu, mx) {
  const id = c.id || c.name;
  const open = (ST.ui.clLine || {})[id];
  const parts = Object.keys(c.parts)
    .map(p => {
      const s = partStatus(ST, c, p);
      return `<span class="cp ${s === "outermost" ? "top" : s === "displaced" ? "disp" : s === "destroyed" ? "dead" : "under"}" title="${esc(p + ": " + s)}">${esc(p)} ${effCd(c, p)}/${effMax(c, p)}</span>`;
    })
    .join(" ");
  return `<details class="cline ${c.eq === false ? "off" : ""}" data-a="clLine" data-id="${esc(id)}" ${open ? "open" : ""}><summary><b>${esc(c.name)}</b><span class="chip">${esc(c.layer)}</span><span class="cdtot">${cu}/${mx}</span>${c.eq === false ? '<span class="muted small">not worn</span>' : ""}<span class="cps">${parts}</span></summary>${card}</details>`;
}

const COMPACT_ACT = {
  paneView(el) {
    const p = el.closest(".pane[data-pane]");
    const s = (p && tabOf(p.dataset.pane)) || ST;
    s.ui[layoutOn() ? "view" : "view1"] = el.dataset.v === "full" ? "full" : "combat";
    commit();
  },
  refTab(el) {
    const card = el.closest(".reftabs"),
      k = +el.dataset.k;
    ST.ui.refTab = k;
    card.querySelectorAll(".rtabs button").forEach((b, i) => b.classList.toggle("on", i === k));
    card.querySelectorAll(".rpanel").forEach((p, i) => p.classList.toggle("on", i === k));
    persist();
  },
  // the Sensitivity tab's link: the Combat Dashboard's Sensitivity Modifiers tab
  sensMods(el) {
    ST.ui.refTab = REF_TABS.indexOf("Sensitivity");
    const root = el.closest(".pane[data-pane]") || document.querySelector("#app"),
      card = root.querySelector(".reftabs");
    if (card) {
      card.querySelectorAll(".rtabs button").forEach((b, i) => b.classList.toggle("on", i === ST.ui.refTab));
      card.querySelectorAll(".rpanel").forEach((p, i) => p.classList.toggle("on", i === ST.ui.refTab));
    }
    persist();
    COMPACT_ACT.paneJump(el);
  },
  paneJump(el) {
    const pane = el.closest(".pane[data-pane]");
    const root = pane || document.querySelector("#app");
    const t = root.querySelector('[data-j="' + el.dataset.k + '"]');
    if (!t) return;
    const d = t.closest("details.sec");
    if (d && !d.open) d.open = true;
    if (t.classList.contains("collapsed")) t.classList.remove("collapsed");
    const head = root.querySelector(".panehead"),
      hh = head ? head.offsetHeight : 0;
    if (pane) pane.scrollTop += t.getBoundingClientRect().top - pane.getBoundingClientRect().top - hh - 6;
    else {
      const tb = document.querySelector("#topbar"),
        tbh = getComputedStyle(tb).position === "sticky" ? tb.offsetHeight : 0;
      window.scrollBy(0, t.getBoundingClientRect().top - tbh - hh - 6);
    }
  }
};
