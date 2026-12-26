// ======================= NEW LAYOUT: TEXT SHEET AND DIALOGS (v0.7.33.0) =======================
// The Sheet's Text sheet tab and the Import, Automation, Characters and Rewind dialogs in the new style. Every button runs the
// same action as the classic one (copySheet, importAnyText, autoSet, compAdd, rewindGo…), so what they do is unchanged; the
// classic layout keeps its versions (each override falls back to it when betaOn() is false).

// a switch made from a checkbox, for the dialogs (they sit outside #app, where the control kit doesn't reach)
const bSwitch = (attrs, on, label, sub) =>
  `<label class="bbswr"><span class="bpsw"><input type="checkbox" ${attrs} ${on ? "checked" : ""}><span></span></span><span>${label}${sub ? `<span class="tiny muted"> · ${sub}</span>` : ""}</span></label>`;

// ---------------------------------------------------------------- TEXT SHEET
// a toolbar (view, Copy, Download, Import, Print), the sheet in a readable panel, Read / Edit; an edit is applied through the
// character import (which asks whether to replace the character or add a copy) after a summary of what changes
const TX_DRAFT = {};
function txPage() {
  const v = sheetView(),
    id = TAB_ID(ST),
    edit = v === "text" && !!ST.ui.txEdit,
    txt = sheetViewText(),
    draft = TX_DRAFT[id];
  const seg = (a, cur, L) =>
    `<span class="bseg">${L.map(([k, l]) => `<button class="${cur === k ? "on" : ""}" data-a="${a}" data-v="${k}" aria-pressed="${cur === k}">${l}</button>`).join("")}</span>`;
  const dl = `<details class="bbmenu txdl"><summary class="sm" title="Download">Download ▾</summary><div class="bbmenup"><button class="sm" data-a="dlSheet">Text (.txt)</button><button class="sm" data-a="exportJSON">Character file (.json)</button><button class="sm" data-a="dlCard" title="A PNG with this character inside. Send it as a file: sites and chat apps that recompress pictures remove the character">Picture card (.png)</button></div></details>`;
  const bar = `<div class="txbar">${seg("sheetView", v, [
    ["text", "Importable"],
    ["read", "Readable"]
  ])}${
    v === "text"
      ? seg("txEdit", edit ? "1" : "0", [
          ["0", "Read"],
          ["1", "Edit"]
        ])
      : ""
  }<span class="bxbtns txacts"><button class="sm primary" data-a="copySheet">Copy</button>${dl}<button class="sm" data-a="importAny" title="A .json character or encounter, a Text Sheet (.txt) or a PNG card">Import…</button><button class="sm" data-a="printSheet">Print</button></span></div>`;
  const info = `<div class="txinfo tiny muted">${esc(tabName(ST))} · ${ST.chars.length} Characteristic${ST.chars.length === 1 ? "" : "s"} · ${ST.traits.length} Trait${ST.traits.length === 1 ? "" : "s"} · ${ST.items.length} item${ST.items.length === 1 ? "" : "s"} · ${ST.clothes.length} clothing piece${ST.clothes.length === 1 ? "" : "s"} · ${txt.split("\n").length} lines</div>`;
  const body = edit
    ? `<textarea id="txEdit" class="txarea" spellcheck="false" data-u="${esc(id)}" aria-label="Edit the Text Sheet">${esc(draft ?? txt)}</textarea>
      <div class="bxbtns"><button class="primary" data-a="txApply">Apply changes…</button><button data-a="txDiscard">Discard changes</button>${draft != null && draft !== txt ? '<span class="tiny warnline">edited, not applied</span>' : ""}</div>
      <div class="tiny muted">Lines after <code>#</code> are notes the sheet works out and are never read back. Applying shows what changes first.</div>`
    : `<textarea id="rawOut" class="txarea ro" readonly aria-label="${v === "read" ? "Readable sheet" : "Text Sheet"}">${esc(txt)}</textarea>
      <div class="tiny muted">${v === "read" ? "The Readable view is the computed printout, for reading or playing by hand; it can't be imported." : "Copy or download it, edit a copy anywhere, and Import… it back. A .png card keeps the character only when sent as a file."}</div>`;
  return `<div class="bxpage"><section class="bbsec txsec"><div class="bbsh"><span class="bbic" aria-hidden="true">✎</span><h3 class="bdisp">Text sheet</h3><span class="muted small">plain text you can copy, edit and import</span></div><div class="bbsb">${bar}${info}${body}</div></section></div>`;
}
document.addEventListener("input", ev => {
  if (ev.target && ev.target.id === "txEdit") TX_DRAFT[ev.target.dataset.u] = ev.target.value;
});
// what an edited sheet changes, in short lines (identity, level, the lists)
function txDiff(cur, nu) {
  const out = [];
  const nm = (L, k) =>
    (L || [])
      .filter(Boolean)
      .map(o => (k === "clothes" ? o.name : k === "items" ? itemName(o) : (BYKEY[o.key] || {}).n || "?"))
      .sort();
  if ((nu.id.name || "") !== (cur.id.name || "")) out.push(`Name: ${cur.id.name || "—"} → ${nu.id.name || "—"}`);
  if (nu.id.type !== cur.id.type) out.push(`Type: ${cur.id.type} → ${nu.id.type}`);
  if (nu.lvl && cur.lvl && (nu.lvl.level !== cur.lvl.level || nu.lvl.ep !== cur.lvl.ep))
    out.push(`Level ${cur.lvl.level} (EP ${cur.lvl.ep}) → ${nu.lvl.level} (EP ${nu.lvl.ep})`);
  [
    ["chars", "Characteristics"],
    ["traits", "Traits"],
    ["items", "Items"],
    ["clothes", "Clothing"],
    ["bc", "Blessings & Curses"]
  ].forEach(([k, l]) => {
    const a = nm(cur[k], k),
      b = nm(nu[k], k);
    const add = b.filter((x, i) => b.indexOf(x) === i && b.filter(y => y === x).length > a.filter(y => y === x).length),
      rem = a.filter((x, i) => a.indexOf(x) === i && a.filter(y => y === x).length > b.filter(y => y === x).length);
    if (add.length) out.push(`${l} added: ${add.join(", ")}`);
    if (rem.length) out.push(`${l} removed: ${rem.join(", ")}`);
  });
  return out;
}
Object.assign(ACT, {
  txEdit(el) {
    ST.ui.txEdit = el.dataset.v === "1";
    commit();
  },
  txDiscard() {
    delete TX_DRAFT[TAB_ID(ST)];
    ST.ui.txEdit = false;
    commit();
  },
  txApply() {
    const id = TAB_ID(ST),
      t = TX_DRAFT[id] ?? (($("#txEdit") || {}).value || "");
    let parsed;
    try {
      parsed = parseSheet(t);
    } catch (e) {
      return note("Could not read the edited sheet: " + e.message);
    }
    const D = txDiff(ST, parsed.st),
      P = parsed.problems || [];
    $("#modal").innerHTML =
      `<div class="box bdlg" role="dialog" aria-modal="true" aria-label="Apply changes"><h3 style="margin-top:0">Apply changes to ${esc(tabName(ST))}?</h3>
      ${D.length ? `<ul class="bdiff">${D.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : '<p class="small muted">No change to the name, level or lists; other values (HP, stats, notes…) are read as written.</p>'}
      ${P.length ? `<p class="small warnline">${P.length} line${P.length === 1 ? "" : "s"} need a look: you'll choose what to do with ${P.length === 1 ? "it" : "them"} next.</p>` : ""}
      <p class="tiny muted">The sheet then asks whether to replace ${esc(tabName(ST))} with this version or add it as a copy.</p>
      <div class="flex" style="justify-content:flex-end;margin-top:12px"><button data-a="closeModal">Back</button><button class="primary" data-a="txApplyGo">Apply</button></div></div>`;
    $("#modal").hidden = false;
  },
  async txApplyGo() {
    const id = TAB_ID(ST),
      t = TX_DRAFT[id] ?? "";
    $("#modal").hidden = true;
    await importCharText(t);
    delete TX_DRAFT[id];
    const s = tabOf(id);
    if (s) s.ui.txEdit = false;
    commit();
  }
});

// ---------------------------------------------------------------- IMPORT, WITH A PREVIEW
// paste, drop or pick a file; the preview says what the sheet recognised and where it goes before anything is imported
const BIMP = { t: "", to: "" };
async function bImpPreview(t) {
  t = String(t || "");
  if (!t.trim())
    return { ok: false, html: `<div class="small muted">Paste or drop something to see what it is.</div>` };
  const k = importKind(t);
  const card = (title, lines, warn) =>
    `<div class="bimpc"><b>${title}</b>${lines.length ? `<ul>${lines.map(x => `<li>${x}</li>`).join("")}</ul>` : ""}${(warn || []).map(w => `<div class="small warnline">⚠ ${w}</div>`).join("")}</div>`;
  if (k === "roll") {
    const d = decCode(t);
    const warn = [];
    if (SETTINGS.importDupBlock && (ENC.importedIds || []).includes(codeHash(d.key || "")))
      warn.push(
        "This code was already imported in this encounter; it will be refused (Automation settings can allow repeats)."
      );
    if (d.kind === "fx")
      return {
        ok: true,
        html: card(
          `Effects from ${esc(d.from || "another sheet")}`,
          [`Applied to <b>${esc(tabName(ST))}</b> (the active character).`],
          warn
        )
      };
    const R = d.rolls || [];
    const several = R.length > 1,
      anyOpen = several && R.some(r => tabNamed(r.target));
    let fallback = false;
    const lines = R.map(r => {
      const t2 = tabNamed(r.target);
      if (!t2 && several && anyOpen)
        return `${esc(r.p.label || "Roll")} ${r.p.total ?? ""} → <span class="muted">${esc(r.target || "no one")} isn't open here: skipped</span>`;
      if (!t2) fallback = true;
      return `${esc(r.p.label || "Roll")} <b>${r.p.total ?? ""}</b> → <b>${esc(t2 ? tabName(t2) : "the character picked below")}</b>${r.target && !t2 ? ` <span class="tiny muted">(meant for ${esc(r.target)}, not open here)</span>` : ""}`;
    });
    const pick = fallback
      ? `<label class="bxtile bimpto"><span class="bprtk">Send it to</span><select data-a="bImpTo" data-ev="change">${TABS.map(x => `<option value="${esc(TAB_ID(x))}" ${(BIMP.to || TAB_ID(ST)) === TAB_ID(x) ? "selected" : ""}>${esc(tabName(x))}</option>`).join("")}</select></label>`
      : "";
    return {
      ok: true,
      html:
        card(`${R.length === 1 ? "A roll" : R.length + " rolls"} from ${esc(d.from || "another sheet")}`, lines, warn) +
        pick
    };
  }
  if (k === "state") {
    try {
      const o = await stateRead(t);
      const names = (o.chars || []).map(c => c.name);
      const open = names.filter(n => tabNamed(n));
      return {
        ok: true,
        html: card(
          `A state from ${esc((o.from && o.from.name) || "another sheet")}${o.b ? " · in battle" : ""}`,
          [`${names.length} character${names.length === 1 ? "" : "s"}: ${esc(names.join(", ") || "none")}`]
            .concat(o.enc ? ["Encounter positions included"] : [])
            .concat(
              o.rolls && o.rolls.length ? [o.rolls.length + " waiting roll" + (o.rolls.length === 1 ? "" : "s")] : []
            ),
          names.length > open.length
            ? [
                `Not open here: ${esc(names.filter(n => !tabNamed(n)).join(", "))} (they'll be offered as new tabs or skipped)`
              ]
            : []
        )
      };
    } catch (e) {
      return { ok: false, html: card("A state from another sheet", [], ["It can't be read: " + esc(e.message)]) };
    }
  }
  if (k === "char") {
    const known = n => TABS.some(x => (x.id.name || "").toLowerCase() === String(n || "").toLowerCase());
    if (/^\s*[[{]/.test(t)) {
      try {
        const d = readImport(t).data;
        const L = (Array.isArray(d) ? d : d && Array.isArray(d.tabs) ? d.tabs : [d]).filter(
          s => s && typeof s === "object" && s.id
        );
        if (!L.length) throw new Error("there are no characters in it");
        const lines = L.slice(0, 12).map(
          s =>
            `<b>${esc(s.id.name || "Unnamed")}</b> · ${esc(s.id.type || "?")}${s.id.type === "Enemy" ? " · " + esc((s.enemy || {}).cat || "") : s.lvl ? " · Level " + s.lvl.level : ""}${known(s.id.name) ? ' <span class="tiny warnline">already open: you\'ll choose replace or copy</span>' : ""}`
        );
        if (L.length > 12) lines.push(`… and ${L.length - 12} more`);
        return {
          ok: true,
          html: card(L.length > 1 ? `An encounter file: ${L.length} characters` : "A character file (.json)", lines)
        };
      } catch (e) {
        return { ok: false, html: card("A character file (.json)", [], ["It can't be read: " + esc(e.message)]) };
      }
    }
    try {
      const p = parseSheet(t),
        s = p.st;
      const P = p.problems || [];
      return {
        ok: true,
        html: card(
          "A Text Sheet",
          [
            `<b>${esc(s.id.name || "Unnamed")}</b> · ${esc(s.id.type)}${s.id.type === "Enemy" ? "" : " · Level " + s.lvl.level} · ${s.chars.filter(Boolean).length} Characteristics · ${s.traits.filter(Boolean).length} Traits · ${s.items.filter(Boolean).length} items`
          ],
          (P.length ? [`${P.length} line${P.length === 1 ? "" : "s"} need a look: you'll choose next`] : []).concat(
            known(s.id.name) ? ["Already open: you'll choose replace or copy"] : []
          )
        )
      };
    } catch (e) {
      return { ok: false, html: card("A Text Sheet", [], ["It can't be read: " + esc(e.message)]) };
    }
  }
  return {
    ok: false,
    html: card(
      "Not recognised",
      [],
      [
        /^\s*FH (ROLL|EFFECTS)\b/m.test(t)
          ? "That summary can't be read: it needs at least a Roll: line and a Result: line with a number."
          : "This isn't a roll or effects code, a Roll Summary, a state, a Text Sheet or a character's .json."
      ]
    )
  };
}
async function bImpRefresh() {
  const box = $("#bimpPrev"),
    go = $("#bimpGo");
  if (!box) return;
  const r = await bImpPreview(BIMP.t);
  if (!$("#bimpPrev")) return;
  box.innerHTML = r.html;
  if (go) go.disabled = !r.ok;
}
function bImportOpen() {
  $("#modal").innerHTML =
    `<div class="box bdlg bimp" role="dialog" aria-modal="true" aria-label="Import"><h3 style="margin-top:0">Import</h3>
    <div class="bimpdrop" id="bimpDrop"><textarea id="bimpBox" rows="6" placeholder="Paste a roll or effects code, a Roll Summary, a combat-log line, a state, a Text Sheet or a character's .json — or drop a file here" aria-label="What to import">${esc(BIMP.t)}</textarea>
    <div class="bxbtns"><button class="sm" data-a="bImpClip">Paste from clipboard</button><button class="sm" data-a="bImpFile" title="A .json, a Text Sheet (.txt), a saved state or a PNG card">From a file…</button><span class="tiny muted">You can also paste anywhere on the sheet, or drop a file on the window.</span></div></div>
    <div class="bplbl" style="margin-top:10px">What it is</div><div id="bimpPrev" class="bimpprev"></div>
    <div class="flex" style="justify-content:flex-end;margin-top:12px"><button data-a="bImpClose">Cancel</button><button class="primary" id="bimpGo" data-a="bImpGo" disabled>Import</button></div></div>`;
  $("#modal").hidden = false;
  const ta = $("#bimpBox"),
    dz = $("#bimpDrop");
  ta.oninput = () => {
    BIMP.t = ta.value;
    bImpRefresh();
  };
  dz.addEventListener("dragover", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    dz.classList.add("over");
  });
  dz.addEventListener("dragleave", () => dz.classList.remove("over"));
  dz.addEventListener("drop", async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    dz.classList.remove("over");
    document.body.classList.remove("dropping");
    const f = ev.dataTransfer && ev.dataTransfer.files[0];
    if (f) bImpTakeFile(f);
  });
  ta.focus();
  bImpRefresh();
}
// a picture card imports straight away (it has no text to preview); anything else is read into the box and previewed
async function bImpTakeFile(f) {
  if (f.size > IMPORT_MAX_BYTES) return note("Could not read " + f.name + ": the file is over 20 MB");
  const u = new Uint8Array(await f.arrayBuffer());
  if (isPng(u)) {
    $("#modal").hidden = true;
    BIMP.t = "";
    return importPng(u);
  }
  BIMP.t = new TextDecoder().decode(u);
  const ta = $("#bimpBox");
  if (ta) ta.value = BIMP.t;
  bImpRefresh();
}
{
  const io = ACT.importOpen;
  Object.assign(ACT, {
    importOpen(el) {
      if (!betaOn()) return io.call(this, el);
      BIMP.to = "";
      bImportOpen();
    },
    async bImpClip() {
      try {
        BIMP.t = await navigator.clipboard.readText();
        $("#bimpBox").value = BIMP.t;
        bImpRefresh();
      } catch (e) {
        note("The browser didn't allow reading the clipboard: paste with Ctrl+V instead.");
      }
    },
    bImpFile() {
      const inp = document.createElement("input");
      inp.type = "file";
      inp.accept = ".json,.txt,.png,application/json,text/plain,image/png";
      inp.onchange = () => inp.files[0] && bImpTakeFile(inp.files[0]);
      inp.click();
    },
    bImpTo(el) {
      BIMP.to = el.value;
    },
    bImpClose() {
      BIMP.t = "";
      $("#modal").hidden = true;
    },
    bImpGo() {
      const t = BIMP.t;
      // a roll with no open target goes to the active character: the one picked becomes active first
      if (BIMP.to && BIMP.to !== TAB_ID(ST) && tabOf(BIMP.to)) {
        ST = tabOf(BIMP.to);
        C = compute(ST);
      }
      BIMP.t = "";
      BIMP.to = "";
      $("#modal").hidden = true;
      importAnyText(t);
    }
  });
}

// ---------------------------------------------------------------- AUTOMATION SETTINGS
// the classic dialog's rows (and the sharing rows another file adds), regrouped: the groups down the side with how many are on,
// one group at a time, a search across all, switches, a mark on what differs from the default, all on / off per group, Reset
let BAUTO_G = 0;
function bAutoDress() {
  const box = document.querySelector("#modal .autoset");
  if (!box) return;
  box.classList.add("bdlg", "bauto");
  const groups = [];
  let g = null;
  [...box.children].forEach(n => {
    if (n.tagName === "H4") groups.push((g = { name: n.textContent.trim(), rows: [], head: n }));
    else if (
      g &&
      (n.classList.contains("autorow") || n.tagName === "LABEL" || n.tagName === "DIV") &&
      !n.classList.contains("flex")
    )
      g.rows.push(n);
  });
  // a div that holds several rows (the sharing settings come in one div): its h4s start groups too
  groups.slice().forEach(G => {
    G.rows.slice().forEach(r => {
      if (r.tagName === "DIV" && r.querySelector("h4")) {
        G.rows.splice(G.rows.indexOf(r), 1);
        let cur = null;
        [...r.children].forEach(n => {
          if (n.tagName === "H4") groups.push((cur = { name: n.textContent.trim(), rows: [], head: n }));
          else if (cur) cur.rows.push(n);
        });
      }
    });
  });
  if (!groups.length) return;
  BAUTO_G = Math.min(BAUTO_G, groups.length - 1);
  const intro = box.querySelector("p");
  const foot = [...box.children].find(n => n.classList.contains("flex"));
  const nav = document.createElement("nav"),
    pane = document.createElement("div"),
    wrap = document.createElement("div");
  nav.className = "bauton";
  pane.className = "bautop";
  wrap.className = "bautob";
  groups.forEach((G, i) => {
    const p = document.createElement("div");
    p.className = "bautog" + (i === BAUTO_G ? " on" : "");
    p.dataset.g = i;
    const keys = G.rows.map(r => r.querySelector('[data-a="autoSet"]')).filter(Boolean);
    p.innerHTML = `<div class="bautogh"><b>${esc(G.name)}</b>${keys.length ? `<span class="bxbtns"><button class="sm" data-a="bAutoGrp" data-g="${i}" data-v="1">All on</button><button class="sm" data-a="bAutoGrp" data-g="${i}" data-v="0">All off</button></span>` : ""}</div>`;
    G.rows.forEach(r => {
      r.classList.add("bautor");
      const cb = r.querySelector('input[type="checkbox"]');
      if (cb && !cb.closest(".bpsw")) {
        const sw = document.createElement("span");
        sw.className = "bpsw";
        cb.replaceWith(sw);
        sw.appendChild(cb);
        sw.appendChild(document.createElement("span"));
      }
      const k = (r.querySelector('[data-a="autoSet"],[data-a="autoPick"]') || {}).dataset;
      if (
        k &&
        k.k &&
        k.k in AUTO_DEF &&
        AUTO[k.k] !== AUTO_DEF[k.k] &&
        !(AUTO[k.k] === undefined && AUTO_DEF[k.k] === true)
      ) {
        r.classList.add("chg");
        r.title = "Changed from the default";
      }
      p.appendChild(r);
    });
    pane.appendChild(p);
    const b = document.createElement("button");
    b.dataset.a = "bAutoTab";
    b.dataset.g = i;
    b.className = i === BAUTO_G ? "on" : "";
    nav.appendChild(b);
    G.head.remove();
  });
  [...box.children].forEach(n => {
    if (n !== intro && n !== foot && n.tagName !== "H3") n.remove();
  });
  const tools = document.createElement("div");
  tools.className = "bautot";
  tools.innerHTML = `<input id="bAutoQ" type="search" placeholder="Search the settings" aria-label="Search the settings"><button class="sm" data-a="bAutoReset" title="Every switch back to how the sheet comes">Reset to defaults</button>`;
  wrap.appendChild(nav);
  wrap.appendChild(pane);
  box.insertBefore(tools, foot);
  box.insertBefore(wrap, foot);
  bAutoCounts();
  box.addEventListener("change", bAutoCounts);
  $("#bAutoQ").oninput = ev => {
    const q = ev.target.value.trim().toLowerCase();
    box.classList.toggle("searching", !!q);
    pane
      .querySelectorAll(".bautor")
      .forEach(r => r.classList.toggle("hit", !!q && r.textContent.toLowerCase().includes(q)));
    pane.querySelectorAll(".bautog").forEach(p => p.classList.toggle("has", !!p.querySelector(".bautor.hit")));
  };
}
// each group's tab says how many of its switches are on
function bAutoCounts() {
  const box = document.querySelector("#modal .bauto");
  if (!box) return;
  // what differs from the default, kept up to date as switches change
  box.querySelectorAll(".bautor").forEach(r => {
    const k = (r.querySelector('[data-a="autoSet"],[data-a="autoPick"]') || {}).dataset;
    if (!k || !k.k || !(k.k in AUTO_DEF)) return;
    const c = r.querySelector('[data-a="autoSet"]'),
      v = c ? c.checked : r.querySelector("select").value,
      d = c ? AUTO_DEF[k.k] !== false : AUTO_DEF[k.k];
    r.classList.toggle("chg", v !== d);
    r.title = v !== d ? "Changed from the default" : "";
  });
  box.querySelectorAll(".bautog").forEach(p => {
    const cbs = [...p.querySelectorAll('input[type="checkbox"]')],
      on = cbs.filter(c => c.checked).length,
      b = box.querySelector(`.bauton [data-g="${p.dataset.g}"]`);
    if (b)
      b.innerHTML = `<span>${esc(p.querySelector(".bautogh b").textContent)}</span>${cbs.length ? `<span class="tiny muted">${on} / ${cbs.length} on</span>` : ""}${p.querySelector(".chg") ? '<i class="bautodot" title="Something here differs from the default"></i>' : ""}`;
  });
}
Object.assign(ACT, {
  bAutoTab(el) {
    BAUTO_G = +el.dataset.g | 0;
    document.querySelectorAll("#modal .bauton button").forEach(b => b.classList.toggle("on", b === el));
    document.querySelectorAll("#modal .bautog").forEach(p => p.classList.toggle("on", +p.dataset.g === BAUTO_G));
  },
  bAutoGrp(el) {
    const p = document.querySelector(`#modal .bautog[data-g="${el.dataset.g}"]`);
    if (!p) return;
    const v = el.dataset.v === "1";
    p.querySelectorAll('[data-a="autoSet"]').forEach(c => {
      if (!(v && AUTO_OPT.includes(c.dataset.k))) AUTO[c.dataset.k] = v;
    });
    persist();
    render();
    openAutoSettings();
  },
  async bAutoReset() {
    if (!(await ask("Put every automation switch back to how the sheet comes?", "Reset"))) return openAutoSettings();
    Object.keys(AUTO).forEach(k => delete AUTO[k]);
    Object.assign(AUTO, AUTO_DEF);
    persist();
    render();
    openAutoSettings();
  }
});

// ---------------------------------------------------------------- TABLE SETUP
// the modes as cards (tap one), the options as switches, one row per character (colour, who plays them with suggestions, the team
// as buttons, Controlled here as a switch), the teams as chips; the same fields as before
const TABLE_IC = { gm: "♛", players: "⚇", solo: "◉" };
function betaTableOpen() {
  const T = tableOf(),
    players = tblPlayers();
  const modeCard = k =>
    `<button class="bmodecard ${T.mode === k ? "on" : ""}" data-a="bModeSet" data-v="${k}" aria-pressed="${T.mode === k}"><span class="bmodeic" aria-hidden="true">${TABLE_IC[k]}</span><b>${TABLE_MODES[k][0]}</b><span class="small muted">${TABLE_MODES[k][1]}</span></button>`;
  const teams = teamList();
  const rows = TABS.map(t => {
    const id = TAB_ID(t),
      side = sideOf(t);
    return `<div class="btrow"><span class="btdot" style="background:${sideColor(side)}"></span><span class="btn2"><b>${esc(tabName(t))}</b><span class="tiny muted">${esc(t.id.type === "Enemy" ? t.enemy.cat : t.id.type)}</span></span>
      <label class="btf"><span class="bprtk">Played by</span>${t.id.type === "Enemy" ? '<span class="small muted">the GM</span>' : `<input class="bplayer" list="bPlayersList" data-a="bPlayer" data-ev="change" data-id="${id}" value="${esc(t.id.player || "")}" placeholder="GM">`}</label>
      <span class="btf"><span class="bprtk">Team</span><span class="bseg btteams">${teams.map(x => `<button class="${side === x ? "on" : ""}" data-a="bTeamPick" data-id="${id}" data-v="${esc(x)}">${esc(x)}</button>`).join("")}</span></span>
      <span class="btf"><span class="bprtk" title="Controlled here: this sheet's version wins when another sheet's state is pasted">Controlled here</span>${bSwitch(`data-a="syncCtl" data-ev="change" data-id="${id}" aria-label="${esc(tabName(t))} controlled here"`, !!t.ctl, "")}</span></div>`;
  }).join("");
  $("#modal").innerHTML =
    `<div class="box btable bdlg" role="dialog" aria-modal="true" aria-label="Table setup"><h3 style="margin-top:0">Table setup</h3>
   <div class="bmodes">${modeCard("gm")}${modeCard("players")}${modeCard("solo")}</div>
   <div class="btopts">${
     T.mode === "players"
       ? `<label class="btf"><span class="bprtk">This sheet belongs to</span><select data-a="bMe" data-ev="change" style="width:auto">${[
           "GM"
         ]
           .concat(players)
           .map(
             p => `<option value="${esc(p)}" ${T.me === p ? "selected" : ""}>${p === "GM" ? "the GM" : esc(p)}</option>`
           )
           .join("")}</select><span class="tiny muted">Give each Player Character a player below first.</span></label>`
       : ""
   }${T.mode === "gm" ? bSwitch('data-a="bAsk" data-ev="change"', T.ask, "Ask the player first", "rolls against a player's character are marked so you ask them before rolling their reactions") : ""}${T.mode === "solo" ? bSwitch('data-a="bAutoEnemy" data-ev="change"', T.autoEnemy, "Enemies react on their own", "they roll their reactions in order as soon as a roll reaches them") : ""}</div>
   <div class="bthead"><span class="bplbl">Characters</span><button class="bplink" data-a="bPreset" title="Set Controlled here for every character from the mode and who plays them">Set Controlled here from the mode</button></div>
   <div class="btrows">${rows}</div><datalist id="bPlayersList">${players.map(p => `<option value="${esc(p)}"></option>`).join("")}</datalist>
   <div class="btteamsrow"><span class="bplbl">Teams</span>${teams.map(x => `<span class="btchip"><i style="background:${sideColor(x)}"></i>${esc(x)}${BASE_TEAMS.includes(x) ? "" : `<button class="ghost" data-a="bTeamDel" data-k="${esc(x)}" title="Remove this team (its members go back to Heroes / Enemies)" aria-label="Remove ${esc(x)}">✕</button>`}</span>`).join("")}<span class="btadd"><input id="bTeamNew" placeholder="New team" aria-label="New team name"><button class="sm" data-a="bTeamAdd">+ Team</button></span></div>
   <div class="flex" style="margin-top:14px;justify-content:flex-end"><button class="primary" data-a="closeModal">Done</button></div></div>`;
  $("#modal").hidden = false;
}
Object.assign(ACT, {
  bModeSet(el) {
    ACT.bMode({ value: el.dataset.v });
  },
  bTeamPick(el) {
    ACT.bTeamSet({ dataset: { id: el.dataset.id }, value: el.dataset.v });
    betaTableOpen();
  }
});

// ---------------------------------------------------------------- CHARACTERS (THE COMPENDIUM)
// saved characters as cards (picture or initials, type, level or category, a few entries), + Encounter and Open on the card and the
// rest in a ⋯ menu; the type as buttons; Files & examples on its own tab
let BCOMP_TAB = "chars";
const COMP_COL = {
  Heroine: "var(--accent)",
  Villain: "var(--rk-vio)",
  Distinguished: "var(--rk-cur)",
  Enemy: "var(--bad)"
};
function bCompList() {
  const all = loadAll(),
    meta = compMeta(all),
    U = compUi(),
    q = tsNorm(COMP.q || "");
  const names = Object.keys(all.slots || {}).filter(n => {
    if (!q) return true;
    const s = meta[n].sum;
    return [n, s.player].concat(s.traits, s.ents).some(x => tsNorm(x).includes(q));
  });
  const by =
    {
      name: (a, b) => a.localeCompare(b),
      level: (a, b) =>
        meta[a].sum.type === "Enemy"
          ? Object.keys(ENEMY).indexOf(meta[b].sum.cat) - Object.keys(ENEMY).indexOf(meta[a].sum.cat) ||
            a.localeCompare(b)
          : meta[b].sum.level - meta[a].sum.level || a.localeCompare(b),
      saved: (a, b) => (meta[b].savedAt || 0) - (meta[a].savedAt || 0) || a.localeCompare(b),
      hp: (a, b) => meta[b].sum.hp - meta[a].sum.hp || a.localeCompare(b)
    }[U.sort] || ((a, b) => a.localeCompare(b));
  const typeOf = n => (COMP_TYPES.includes(meta[n].sum.type) ? meta[n].sum.type : "Heroine");
  const card = n => {
    const m = meta[n],
      t = typeOf(n),
      en = esc(n),
      s = all.slots[n] || {},
      img = s.id && s.id.img,
      open = COMP.open.has(n);
    const tags = (m.sum.ents || [])
      .concat(m.sum.traits || [])
      .filter(Boolean)
      .slice(0, 5);
    const ini = n
      .split(/\s+/)
      .map(w => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    const menu = [
      ["rename", "Rename…"],
      ["update", "Update from the current tab…"],
      ["txt", "Export .txt"],
      ["json", "Export .json"],
      ["png", "Export .png"],
      ["delete", "Delete…"]
    ]
      .map(
        ([v, l]) =>
          `<button class="sm ${v === "delete" ? "danger" : ""}" data-a="bCompMenu" data-n="${en}" data-v="${v}">${l}</button>`
      )
      .join("");
    return `<div class="bcc${open ? " open" : ""}" style="--c:${COMP_COL[t] || "var(--accent)"}"><div class="bcch">${img ? `<img src="${esc(img)}" alt="">` : `<span class="bcci" aria-hidden="true">${esc(ini)}</span>`}<span class="bccn"><b>${en}</b><span class="tiny muted">${esc(t)} · ${esc(compShort(m))}${m.sum.player ? " · " + esc(m.sum.player) : ""}</span></span><details class="bbmenu"><summary class="sm" aria-label="More for ${en}">⋯</summary><div class="bbmenup">${menu}</div></details></div>
      ${tags.length ? `<div class="bcct">${tags.map(x => `<span class="bptag">${esc(x)}</span>`).join("")}</div>` : ""}
      <div class="bccb">${t === "Enemy" ? `<label class="tiny muted bccn2">×<input type="number" class="n xs" id="compN-${en}" value="1" min="1" max="20" title="How many copies" aria-label="How many copies"></label>` : ""}<button class="sm primary" data-a="compAdd" data-n="${en}" title="Add a copy to this encounter">+ Encounter</button><button class="sm" data-a="compOpen" data-n="${en}" title="Add a copy and go to it">Open</button><button class="bplink" data-a="compToggle" data-n="${en}" aria-expanded="${open}">${open ? "Less" : "Details"}</button></div>${open ? compDetail(n, all.slots[n], m) : ""}</div>`;
  };
  const types = COMP_TYPES.filter(t => !U.show || U.show === t);
  const out = types
    .map(t => {
      const L = names.filter(n => typeOf(n) === t).sort(by);
      if (U.show)
        return L.length
          ? `<div class="bccs">${L.map(card).join("")}</div>`
          : `<div class="small muted">${q ? "None match." : "None saved."}</div>`;
      return L.length
        ? `<div class="bplbl">${COMP_PLURAL[t]} <span class="bcount">${L.length}</span></div><div class="bccs">${L.map(card).join("")}</div>`
        : "";
    })
    .join("");
  return (
    out ||
    `<div class="small muted bccempty">${q ? "No saved character matches." : "No saved characters yet. Save current as… keeps this character here; every open tab also saves itself."}</div>`
  );
}
function bCompOpen() {
  const U = compUi(),
    m = $("#modal");
  const tab = (k, l) => `<button class="${BCOMP_TAB === k ? "on" : ""}" data-a="bCompTab" data-v="${k}">${l}</button>`;
  const body =
    BCOMP_TAB === "files"
      ? `<div class="bxbtns" style="margin-top:4px"><button class="sm" data-a="dupOnce" title="Open one copy of the current character in a new tab">Add a copy of ${esc(tabName(ST) || "this character")}</button><button class="sm" data-a="exportJSON">Export character</button><button class="sm" data-a="dlEncCard" title="Every open tab in one PNG card">Export all tabs as a card</button><button class="sm" data-a="exportEncounter" title="Every open tab in one file; Import opens them all again">Export all tabs</button><button class="sm" data-a="clOpen">Export combat log</button></div>${examplesHTML()}`
      : `<div class="bccbar"><input id="compQ" type="search" placeholder="Search names, players, entries…" value="${esc(COMP.q)}" aria-label="Search saved characters"><span class="bseg">${[
          ["", "All"]
        ]
          .concat(COMP_TYPES.map(t => [t, COMP_PLURAL[t]]))
          .map(
            ([v, l]) =>
              `<button class="${(U.show || "") === v ? "on" : ""}" data-a="bCompShow" data-v="${v}">${esc(l)}</button>`
          )
          .join("")}</span><label class="tiny muted">Sort ${sel(
          "",
          [
            ["name", "Name"],
            ["level", "Level / Category"],
            ["saved", "Last saved"],
            ["hp", "Total HP"]
          ],
          U.sort,
          'data-a="compSort" data-ev="change" class="xs" style="width:auto"'
        )}</label></div><div class="tiny accent" id="compNote" style="min-height:1.2em;margin:4px 0">${esc(COMP.note)}</div><div id="compList">${bCompList()}</div>`;
  m.innerHTML = `<div class="box compbox bdlg bcomp" role="dialog" aria-modal="true" aria-label="Characters"><div class="bcomph"><h3 style="margin:0">Characters</h3><span class="bxbtns"><button class="primary" data-a="saveAs">Save current as…</button><button data-a="newChar">New</button><button data-a="importJSON" title="A .json character or encounter, a Text Sheet (.txt) or a PNG card">Import…</button><button data-a="closeModal">Close</button></span></div>
   <div class="bcompt"><span class="bseg">${tab("chars", "Saved characters")}${tab("files", "Files & examples")}</span></div>${body}</div>`;
  m.hidden = false;
  const qi = $("#compQ");
  if (qi)
    qi.oninput = () => {
      COMP.q = qi.value;
      $("#compList").innerHTML = compListHTML();
    };
}
Object.assign(ACT, {
  bCompTab(el) {
    BCOMP_TAB = el.dataset.v;
    bCompOpen();
  },
  bCompShow(el) {
    compUiSet({ show: el.dataset.v });
    bCompOpen();
  },
  bCompMenu(el) {
    return ACT.compMenu({ dataset: { n: el.dataset.n }, value: el.dataset.v });
  }
});

// ---------------------------------------------------------------- REWIND
// the character as buttons, the snapshots as a timeline (newest first) with what each would change as "now → then" chips, and
// Rewind asks in the dialog before it replaces the sheet
let BRW_ASK = null;
{
  const rwo = ACT.rewindOpen;
  ACT.rewindOpen = function (el) {
    if (!betaOn()) return rwo.call(this, el);
    const st = (el && el.dataset.u && TABS.find(t => t.uid === el.dataset.u)) || ST;
    const L = (rwLoad()[st.uid] || []).slice().reverse();
    const pick = Math.min(+((el && el.dataset.i) || 0), Math.max(0, L.length - 1));
    if (!el || !el.dataset.keep) BRW_ASK = null;
    const who = `<div class="bseg brwwho">${TABS.map(t => `<button class="${t === st ? "on" : ""}" data-a="rewindOpen" data-u="${esc(t.uid)}" data-i="0">${esc(tabName(t))}</button>`).join("")}</div>`;
    let body;
    if (!L.length)
      body = `<div class="small muted brwnone">No snapshots yet: one is saved each time ${esc(tabName(st))} ends a turn (the last ${RW_MAX} are kept).</div>`;
    else {
      const s = L[pick],
        old = JSON.parse(s.data),
        D = rwDiff(st, old),
        K = rwLinks(st, s);
      const line = L.map((x, i) => {
        const sum = rwSum(JSON.parse(x.data)).split(" · ");
        return `<button class="brwt${i === pick ? " on" : ""}" data-a="rewindOpen" data-u="${esc(st.uid)}" data-i="${i}" aria-pressed="${i === pick}"><span class="brwdot" aria-hidden="true"></span><span class="brwtb"><b>End of turn ${x.turn}</b><span class="tiny muted">${new Date(x.t).toLocaleTimeString()}</span><span class="brwts">${sum.map(y => `<span class="bptag">${esc(y)}</span>`).join("")}</span></span></button>`;
      }).join("");
      const ask = BRW_ASK && BRW_ASK.u === st.uid && BRW_ASK.i === pick;
      body = `<div class="brwg"><div class="brwl" role="list">${line}</div><div class="brwd"><div class="bplbl">Rewinding to the end of turn ${s.turn} changes</div>${D.length ? `<div class="brwch">${D.map(x => `<span class="brwc">${esc(x)}</span>`).join("")}</div>` : '<div class="small muted">Nothing on this sheet differs.</div>'}
        ${K.length ? `<div class="bplbl">Links to other sheets (reported only)</div><ul class="small warnline brwk">${K.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${ask ? `<div class="brwask"><b>Replace ${esc(tabName(st))}'s whole sheet with the end of turn ${s.turn}?</b><span class="small muted">Other sheets aren't changed; the log notes the rewind.</span><span class="bxbtns"><button data-a="bRwAsk" data-u="${esc(st.uid)}" data-i="${pick}" data-v="0">Cancel</button><button class="brwgo" data-a="rewindGo" data-u="${esc(st.uid)}" data-i="${pick}">Rewind</button></span></div>` : `<button class="primary" data-a="bRwAsk" data-u="${esc(st.uid)}" data-i="${pick}" data-v="1">Rewind to here…</button>`}</div></div>`;
    }
    $("#modal").innerHTML =
      `<div class="box bdlg brw" role="dialog" aria-modal="true" aria-label="Rewind"><h3 style="margin-top:0">Rewind</h3><p class="small muted">A snapshot is taken at the end of each of the character's turns. Rewinding restores this character's sheet as it was then; links between sheets that no longer match are reported.</p>${who}${body}<div class="flex" style="margin-top:12px;justify-content:flex-end"><button data-a="closeModal">Close</button></div></div>`;
    $("#modal").hidden = false;
  };
}
ACT.bRwAsk = el => {
  BRW_ASK = el.dataset.v === "1" ? { u: el.dataset.u, i: +el.dataset.i } : null;
  ACT.rewindOpen({ dataset: { u: el.dataset.u, i: el.dataset.i, keep: "1" } });
};
