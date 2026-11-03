// ======================= S9 TEXT SHEET =======================
// the editable plain-text character (charfile.js textSheet / parseSheet); it replaced the computed Raw Sheet printout
function renderS9() {
  return sec(
    "s9",
    "10 · Text Sheet",
    "plain text you can edit and import · .json · Import… reads .json, .txt and .png",
    `<div class="flex" style="margin-bottom:8px"><button class="alt" data-a="copySheet">Copy</button><button data-a="dlSheet">Download .txt</button><button data-a="exportJSON">Download .json</button><button data-a="dlCard" title="A PNG with this character inside: the picture, or this Text Sheet drawn out. Send it as a file: sites and chat apps that recompress pictures remove the character from it">Download .png</button><button data-a="importAny" title="A .json character or encounter, a Text Sheet (.txt) or a PNG card">Import…</button><button data-a="pasteSheet">Paste a sheet…</button><button data-a="printSheet">Print</button></div><textarea id="rawOut" readonly rows="24" style="font-family:ui-monospace,Consolas,monospace;font-size:12px">${esc(textSheet(ST))}</textarea><div class="tiny muted" style="margin-top:4px">Edit a copy in any text editor, then Import… or Paste a sheet…: lines after <code>#</code> are notes the sheet works out and are never read back. A .png card keeps the character only when sent as a file: sites and chat apps that recompress pictures remove it.</div>`
  );
}

// ======================= RENDER =======================
function sheetBody(noPos) {
  if (paneView(ST) === "combat")
    return (
      renderForms() + renderMech() + (noPos ? "" : renderPositions()) + renderS2() + renderS3() + combatHiddenNote()
    );
  return (
    renderForms() +
    renderMech() +
    (noPos ? "" : renderPositions()) +
    renderS1() +
    renderS2() +
    renderS3() +
    renderS7() +
    renderS4() +
    renderS5() +
    renderS5a() +
    renderS6() +
    renderS8() +
    renderS9()
  );
}
function render() {
  for (const k in TIPS) delete TIPS[k];
  tipN = 0;
  C = compute(ST);
  document.documentElement.dataset.theme = ST.ui.theme === "auto" ? "" : ST.ui.theme;
  if (ST.ui.theme === "auto") delete document.documentElement.dataset.theme;
  document.body.classList.toggle("dense", (ST.ui.density || "compact") === "compact");
  const y = window.scrollY;
  encNormalize();
  const app = document.querySelector("#app");
  const kept = keepCapture(app);
  if (layoutOn()) {
    const act = ST,
      actC = C,
      keep = {};
    app.querySelectorAll(".pane").forEach(p => (keep[p.dataset.pane] = p.scrollTop));
    const panes = paneList();
    let h = "";
    panes.forEach((s, i) => {
      ST = s;
      C = s === act ? actC : compute(s);
      h += `<div class="pane ${s === act ? "active" : ""}" data-pane="${TAB_ID(s)}">${paneHead(s, i, s === act)}${sheetBody(true)}</div>`;
    });
    ST = act;
    C = actC;
    document.body.classList.add("split");
    $("#topbar").innerHTML = renderTop();
    app.innerHTML = `<div class="posbar">${renderPositions()}</div><div class="panes" style="--n:${panes.length}">${h}</div>`;
    document.documentElement.style.setProperty("--hdr", (document.querySelector("#topbar").offsetHeight | 0) + "px");
    app.querySelectorAll(".pane").forEach(p => {
      const s = tabOf(p.dataset.pane),
        prev = ST;
      ST = s;
      enhanceCollapsibles(p);
      ST = prev;
      if (keep[p.dataset.pane]) p.scrollTop = keep[p.dataset.pane];
    });
    keepRestore(app, kept);
  } else {
    document.body.classList.remove("split");
    $("#topbar").innerHTML = renderTop();
    app.innerHTML = sheetHead() + sheetBody();
    document.documentElement.style.setProperty("--hdr", (document.querySelector("#topbar").offsetHeight | 0) + "px");
    enhanceCollapsibles(app);
    keepRestore(app, kept);
    window.scrollTo(0, y);
  }
  document.title = (ST.id.name || "Character") + " · " + APP.name + " v" + APP.version;
}

function modLabel(m) {
  if (!m) return "";
  const bits = [];
  for (const k of ["material", "style", "size", "gem", "battery", "source", "mode"]) if (m[k]) bits.push(m[k]);
  for (const k of ["trait", "trait2", "soul"]) if (m[k] && BYKEY[m[k]]) bits.push(BYKEY[m[k]].n);
  if (m.e1) bits.push(m.e1);
  if (m.e2) bits.push(m.e2);
  return m.n + (bits.length ? " (" + bits.join(", ") + ")" : "");
}

// ---- collapsible subsection cards ----
function enhanceCollapsibles(root) {
  const counts = {};
  ST.ui.cc = ST.ui.cc || {};
  (root || document.querySelector("#app")).querySelectorAll(".card").forEach(card => {
    const h = card.querySelector(":scope > h4");
    if (!h) return;
    const sec = card.closest("details.sec");
    const sid = sec ? sec.dataset.sec : "x";
    const t = (h.firstChild && h.firstChild.nodeType === 3 ? h.firstChild.textContent : h.textContent).trim();
    let key = sid + ":" + t;
    counts[key] = (counts[key] || 0) + 1;
    if (counts[key] > 1) key += "#" + counts[key];
    card.dataset.ckey = key;
    h.classList.add("ctitle");
    h.title = "Click to collapse or expand";
    if (ST.ui.cc[key]) card.classList.add("collapsed");
  });
}

// Inputs that aren't bound to the character (damage / heal amounts, part pickers, ± boxes) keep their values across re-renders
function keepKey(el) {
  const p = el.closest(".pane[data-pane]");
  return (p ? p.dataset.pane : "") + "|" + el.id;
}
function keepCapture(app) {
  const m = {};
  app.querySelectorAll("input[id]:not([data-bind]):not([type=checkbox]),select[id]:not([data-bind])").forEach(el => {
    m[keepKey(el)] = el.value;
  });
  return m;
}
function keepRestore(app, m) {
  app.querySelectorAll("input[id]:not([data-bind]):not([type=checkbox]),select[id]:not([data-bind])").forEach(el => {
    const v = m[keepKey(el)];
    if (v === undefined) return;
    if (el.tagName === "SELECT") {
      if ([...el.options].some(o => o.value === v)) el.value = v;
    } else el.value = v;
  });
}

// Covered / Exposed label for a Sensitivity zone (same source as the roll-time clothing penalty)
function zoneCoverChip(z) {
  if (z === "All") return '<span class="muted tiny">—</span>';
  if (z === "TENT") return '<span class="chip neg" title="Tentacles are always Exposed">Exposed</span>';
  const part = ZONE_PART[z];
  if (!part) return '<span class="muted tiny" title="Not covered by clothing">—</span>';
  const cp = clothPenaltyFor(C, z);
  if (cp.txt === "Exposed")
    return `<span class="chip neg" title="${esc(part)}: nothing intact covers it">Exposed</span>`;
  return `<span class="chip pos" title="${esc(part)}: ${esc(cp.txt)}${cp.v ? " · " + cp.v + " Sensitivity" : ""}">Covered</span> <span class="tiny muted">${esc(cp.armor ? "Armor" : (C.cov.parts[part].top || {}).layer || "")}</span>`;
}

// manual damage modifiers (situational effects such as Static Charge); keys go through the normal modifier pipeline
const DMG_MAN = ["EPD", "PD*", "PD/", "SD", "SD*", "SD/"];
function dmgManualHTML() {
  const m = ST.manual || {};
  const f = (k, ph, t) =>
    `<input type="number" class="n s" data-bind="manual.${k}" value="${esc(m[k] ?? "")}" placeholder="${ph}" title="${t}" step="${/[*/]/.test(k) ? "0.5" : "1"}">`;
  const any = DMG_MAN.some(k => +m[k]);
  return `<div class="dmgman"><div class="small"><b>Manual damage modifiers</b> <span class="muted">(situational, e.g. Static Charge ×3 vs Charged opponents)</span></div>
   <div class="flex small"><span class="lbl">Physical</span>± ${f("EPD", "flat", "Flat Extra Physical Damage")} × ${f("PD*", "×", "Physical damage multiplier (stacks with other multipliers: ×2 + ×3 = ×5)")} ÷ ${f("PD/", "÷", "Physical damage divider")}</div>
   <div class="flex small"><span class="lbl">Spell</span>± ${f("SD", "flat", "Flat Spell Damage")} × ${f("SD*", "×", "Spell damage multiplier (stacks with other multipliers: ×2 + ×3 = ×5)")} ÷ ${f("SD/", "÷", "Spell damage divider")}</div>
   <div class="flex small">${chk("dmgOnce", ST.dmgOnce, "Only for the next damaging roll (then clear)")}${any ? `<button class="sm" data-a="clearDmgMan">Clear</button>` : ""}</div></div>`;
}
// every situational toggle from owned entries in one place (same switches as on the entry cards); shown in the Abilities card
function activeToggleRows() {
  const rows = [];
  [
    ["chars", "Characteristic"],
    ["traits", "Trait"],
    ["items", "Item"],
    ["bc", "Blessing / Curse"]
  ].forEach(([list, lab]) =>
    (ST[list] || []).forEach((o, i) => {
      const e = BYKEY[o.key];
      if (!e || o.on === false || (list === "items" && (!o.eq || o.dropped))) return;
      const t = condToggles(list, i, o, e);
      if (t)
        rows.push(
          `<div class="flex small togrow"><b class="abil-n" data-tip="${tip(`<h5>${esc(e.n)}</h5><div style="max-width:340px">${esc(entrySummary(e))}</div>`)}">${esc(e.n)}${list === "items" && o.label ? " (" + esc(o.label) + ")" : ""}</b><span class="tiny muted">${lab}</span>${t}</div>`
        );
    })
  );
  return rows;
}
// AP box: which AP is general and which is tied to one body part (one shared counter)
function apSpecHTML() {
  const L = C.apSpec || [];
  if (!L.length) return "";
  const live = L.filter(x => !x.lost),
    gen = C.stats.AP - live.reduce((a, x) => a + x.ap, 0);
  return `<div class="small" style="margin-top:4px">General ${Math.max(0, gen)}${L.map(x => ` · <span class="${x.lost ? "warnline" : ""}" title="${esc(x.src)}">${esc(x.label)} only ${x.lost ? "<s>" + x.ap + "</s> (" + esc(x.lost) + ")" : x.ap}</span>`).join("")}</div>`;
}
