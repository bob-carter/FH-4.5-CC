// ======================= S9 TEXT SHEET =======================
// the editable plain-text character (charfile.js textSheet / parseSheet); it replaced the computed Raw Sheet printout
function renderS9() {
  return sec(
    "s9",
    "10 · Text Sheet",
    "plain text you can edit and import · .json · Import… reads .json, .txt and .png",
    `<div class="flex" style="margin-bottom:8px"><span class="seg" title="Importable: the Text Sheet another sheet reads back. Readable: the computed printout for reading or manual play">${["text", "read"].map(v => `<button class="${sheetView() === v ? "on" : ""}" data-a="sheetView" data-v="${v}">${v === "text" ? "Importable" : "Readable"}</button>`).join("")}</span><button class="alt" data-a="copySheet">Copy</button><button data-a="dlSheet">Download .txt</button><button data-a="exportJSON">Download .json</button><button data-a="dlCard" title="A PNG with this character inside: the picture, or this Text Sheet drawn out. Send it as a file: sites and chat apps that recompress pictures remove the character from it">Download .png</button><button data-a="importAny" title="A .json character or encounter, a Text Sheet (.txt) or a PNG card">Import…</button><button data-a="pasteSheet">Paste…</button><button data-a="printSheet">Print</button></div><textarea id="rawOut" readonly rows="24" style="font-family:ui-monospace,Consolas,monospace;font-size:12px">${esc(sheetViewText())}</textarea><div class="tiny muted" style="margin-top:4px">Edit a copy in any text editor, then Import… or Paste a sheet…: lines after <code>#</code> are notes the sheet works out and are never read back. A .png card keeps the character only when sent as a file: sites and chat apps that recompress pictures remove it.</div>`
  );
}

// the Readable view: the computed Raw Sheet printout (as before v0.5.30.0), read-only; Copy / Download .txt follow the view
const sheetView = () => (ST.ui.sheetView === "read" ? "read" : "text");
const sheetViewText = () => (sheetView() === "read" ? rawSheet() : textSheet(ST));
function rawSheet() {
  const s = C.stats,
    L = [],
    H = t => {
      L.push("====================");
      L.push("==[ " + t + " ]==");
      L.push("====================");
    };
  const isE = ST.id.type === "Enemy";
  L.push(ST.id.name + (ST.id.player ? " (" + ST.id.player + ")" : "") + " — " + ST.id.type);
  H("COMBAT");
  if (!isE) {
    L.push("Lv: " + ST.lvl.level);
    L.push("EP: " + ST.lvl.ep + "/" + C.epNeed);
  } else
    L.push(
      "Category: " +
        ST.enemy.cat +
        (ST.enemy.horde ? " · Horde of " + ST.enemy.members + " (" + hordeUnit(ST.enemy.members).name + ")" : "")
    );
  L.push("Health Points [HP]");
  C.parts.forEach(p =>
    L.push("➢ " + p.n + ": " + C.hpOf(p.n) + "/" + C.maxOf(p.n) + (ST.bound[p.n] ? " (Bound)" : ""))
  );
  L.push("Mana Meter [MM] : " + ST.cur.mm + "/" + s.MM);
  if (s.HAIRMM) L.push("Hair [MP] : " + ST.cur.hair + "/" + s.HAIRMM);
  // "place the additional Mana in its own section below their Main Mana Meter": Accessory [Name of Body Part its Equipped To] [MP] : X/X
  if (s.ACCMM)
    gemItems(ST).forEach(o =>
      L.push("Accessory [" + gemPlace(ST, o) + "] [MP] : " + (o.gemMM | 0) + "/" + gemCap(ST, o))
    );
  L.push("Mana Recover [MR]: " + sgn(s.MR) + " per Post");
  L.push("Style Points [SP]: " + ST.cur.sp + "/" + s.SP);
  L.push("Weight Capacity [WC]: " + C.weight + "/" + s.WC);
  L.push("Action Points [AP]: " + s.AP);
  if (!isE) L.push("Corruption: " + C.corr + " (" + C.stage + ") · spent " + ST.cur.corrSpent);
  const rm = r => {
    const R = C.rolls[r];
    return sgn(R.add) + (R.factor !== 1 ? " (" + factorTxt(R.factor) + ")" : "");
  };
  L.push("Offensive Roll Modifiers");
  ["ATT", "GRA", "LEW", "CUR", "VIO"].forEach(r =>
    L.push("➢ " + RNAME[r] + " [" + r + "] : " + rm(r) + " (d" + (C.dice[r] || "—") + ")")
  );
  L.push("Reactionary Roll Modifiers");
  ["EVA", "ESC", "STR", "RES"].forEach(r =>
    L.push("➢ " + RNAME[r] + " [" + r + "] : " + rm(r) + " (d" + (C.dice[r] || "—") + ")")
  );
  if (C.dice.BAR) L.push("➢ Mana Barrier : " + rm("BAR") + " (d" + C.dice.BAR + ")");
  const zs = C.zoneMods.filter(m => !m.id.startsWith("PP_"));
  if (zs.length) {
    L.push("Situational Roll Modifiers");
    zs.forEach(m => {
      const [k, z] = m.id.split("@");
      L.push(
        "➢ " +
          keyLabel(k, z) +
          " : " +
          sgn(m.add) +
          (factorOf(m.mul, m.div) !== 1 ? " (" + factorTxt(factorOf(m.mul, m.div)) + ")" : "")
      );
    });
  }
  L.push("General Damage Formula: (Additive + Additive) x (Multiplier + Multiplier) / (Divider + Divider)");
  L.push("Physical Damage [PD]");
  L.push("➢ Base Physical [BPD] : (" + s.BPD + ") " + factorTxt(C.pdFactor));
  L.push("➢ Extra Physical [EPD]: (" + s.EPD + ") " + factorTxt(C.pdFactor));
  L.push("Spell Damage [SD]");
  if (C.spell.length) C.spell.forEach(x => L.push("➢ " + x.tier + " : " + x.dmg));
  else L.push("➢ (none) SD bonus " + sgn(s.SD));
  L.push("Damage Modifiers");
  L.push("➢ Physical : " + (C.pdList.map(c => c.src + " " + (c.op === "*" ? "x" : "÷") + c.v).join("; ") || "—"));
  if (s.DNEG) L.push("➢ Damage Negation : d" + s.DNEG);
  H("CLOTHING");
  if (ST.clothes.length) {
    L.push("Max Total CD: " + C.cd.max + " → Lewd & Violate Penalty -" + C.cd.pen);
    ST.clothes.forEach(c => {
      let mx = 0,
        cu = 0;
      for (const p in c.parts) {
        mx += effMax(c, p);
        cu += effCd(c, p);
      }
      L.push(
        c.name +
          " | " +
          (c.layer === "Armor" ? "Overwear: Armor" : c.layer) +
          (styleOf(c) ? " (" + styleOf(c) + ")" : "") +
          (c.eq === false ? " [unequipped]" : "") +
          ": Total Clothing Durability [CD]: " +
          cu +
          "/" +
          mx
      );
      for (const p in c.parts) L.push("➢ " + p + ": " + effCd(c, p) + "/" + effMax(c, p));
      (c.mods || []).filter(m => !modRec(m.n).style).forEach(m => L.push("   Mod: " + modLabel(m)));
    });
  } else L.push("Nude.");
  H("PLEASURE");
  L.push("Pleasure Points [PP] : " + ST.cur.pp + " (D" + C.dice.SEN + ")");
  L.push(
    "Roll Modifiers ALL [SEN] : " +
      sgn(C.sen.SEN.add) +
      (C.sen.SEN.factor !== 1 ? " (" + factorTxt(C.sen.SEN.factor) + ")" : "")
  );
  L.push("—---------");
  SENZ.slice(1).forEach(([k, z, n]) => {
    if (
      ["SEN_TAIL", "SEN_EARS", "SEN_SNAKE", "SEN_TENT"].includes(k) &&
      !C.sen[k].list.length &&
      !C.parts.some(p => (SENZ.find(x => x[0] === k) || [])[2] && p.sen === k)
    )
      return;
    L.push(n + " [" + k.replace("_", "-") + "] : " + sgn(C.sen[k].add));
  });
  H("PENETRATION");
  ["Oral", "Ass", "Pussy", "Cock"].forEach(k => L.push(k + " : Stage " + ST.pen[k]));
  H("PASSIVE BONUSES/PENALTIES");
  const seen = new Set();
  C.contrib
    .filter(c => !c.temp && c.src !== "Base" && c.src !== "Manual")
    .forEach(c => {
      const t = c.src + ": " + keyLabel(c.k, c.z) + " " + (c.op === "+" ? sgn(c.v) : (c.op === "*" ? "x" : "÷") + c.v);
      if (!seen.has(t)) {
        seen.add(t);
        L.push("- " + t);
      }
    });
  H("TEMPORARY BONUSES/PENALTIES");
  ST.status.forEach(s => L.push("- Status: " + s.name + (s.turns != null ? " (" + s.turns + " turns)" : "")));
  ST.temps.forEach(t =>
    L.push(
      "- " +
        t.name +
        ": " +
        Object.keys(t.mods || {})
          .map(k => modTxt(k, t.mods[k]))
          .join(", ") +
        (t.next ? " (next roll)" : t.turns != null ? " (" + t.turns + " turns)" : "")
    )
  );
  H("CHARACTERISTICS");
  ST.chars.forEach((o, i) => {
    const e = BYKEY[o.key];
    if (!e) return;
    const t1 = tierOf(e, o, 1);
    L.push(
      i +
        1 +
        ". " +
        e.n +
        (t1 ? " [" + t1[0] + "]" : "") +
        (e.v ? " (" + e.v[0] + ": " + (o.v ?? e.v[1]) + ")" : "") +
        " — " +
        e.b +
        " / " +
        e.g +
        (e.s ? " / " + e.s : "") +
        (o.on === false ? " (disabled)" : "")
    );
    if (ADV[e.n]) L.push(...ADV[e.n].raw(o, e));
    L.push(...boostRaw(o, e));
  });
  H("TRAITS");
  if (!isE)
    L.push(
      "Trait Points [TP] : " +
        C.tpUsed +
        "/" +
        s.TP +
        (s.TPM ? " (+" + s.TPM + " Magic)" : "") +
        (s.TPP ? " (+" + s.TPP + " Physical)" : "")
    );
  else L.push("Traits : " + C.tpUsed + "/" + C.traitLimit);
  ST.traits.forEach((o, i) => {
    const e = BYKEY[o.key];
    if (!e) return;
    const t1 = tierOf(e, o, 1);
    L.push(i + 1 + ". " + e.n + (t1 ? " [" + t1[0] + "]" : "") + " — " + e.b + (e.meta ? " (" + e.meta + ")" : ""));
    L.push(...boostRaw(o, e));
  });
  grantedTraits(ST)
    .filter(([k]) => !ST.traits.some(o => o.key === k))
    .forEach(([k, s]) => L.push("+ " + BYKEY[k].n + " (granted by " + boostLabel(s) + ")"));
  itemTraitList(ST).forEach(([n, l]) => L.push("+ " + n + " (from item: " + l + ")"));
  H("ITEMS");
  ST.items.forEach(o => {
    const e = BYKEY[o.key];
    if (!e) return;
    const ip = itemProps(e, o);
    const t1 = tierOf(e, o, 1);
    L.push(
      "- " +
        e.n +
        (t1 ? " [" + t1[0] + "]" : "") +
        (o.label ? " (" + o.label + ")" : "") +
        " | Weight " +
        ip.w * (o.qty || 1) +
        (ip.od ? " | OD " + (o.od ?? ip.od) + "/" + ip.od : "") +
        (o.qty > 1 ? " | x" + o.qty : "") +
        (o.eq ? " | Equipped" + (o.slot ? " (" + o.slot + ")" : "") : "") +
        (o.dropped ? " | Dropped" : "") +
        ((o.mods || []).length ? " | Mods: " + o.mods.map(modLabel).join(", ") : "")
    );
  });
  H("KINKS & LIMITS");
  L.push(ST.id.kinks || "");
  H("ACTIVE BLESSINGS & CURSES");
  ST.bc.forEach((o, i) => {
    const e = BYKEY[o.key];
    if (!e) return;
    L.push(
      i +
        1 +
        ". " +
        e.b +
        ": " +
        e.n +
        " | Strength " +
        (o.temp ?? o.str) +
        (o.temp != null && o.temp !== o.str ? "/" + o.str : "") +
        " | " +
        o.loc +
        (o.dis ? " (disabled)" : "")
    );
  });
  H("BLESSING & CURSE EFFECTS");
  ST.bc.forEach(o => {
    const e = BYKEY[o.key];
    if (!e) return;
    L.push(e.n + (e.act ? " — Activation: " + e.act : ""));
    if (e.trait) L.push("  Trait: " + e.trait);
  });
  H("FAVORED CURSES");
  (ST.favored || "")
    .split("\n")
    .filter(Boolean)
    .forEach((l, i) => L.push(i + 1 + ". " + l));
  H("OTHER");
  L.push(ST.id.other || "");
  L.push("");
  L.push("Generated by " + APP.name + " v" + APP.version);
  return L.join("\n");
}

// ======================= RENDER =======================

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
  // colour-blind safe colours (blue / orange for good / bad), on top of any theme
  if (ST.ui.cb) document.documentElement.dataset.cb = "1";
  else delete document.documentElement.dataset.cb;
  document.body.classList.toggle("dense", (ST.ui.density || "compact") === "compact");
  const y = window.scrollY;
  encNormalize();
  const app = document.querySelector("#app");
  const kept = keepCapture(app);
  // the new layout (beta.js), unless More › Classic layout
  if (BETA_READY && betaOn()) {
    betaRender();
    keepRestore(app, kept);
    document.title = (ST.id.name || "Character") + " · " + APP.name + " v" + APP.version;
    return;
  }
  document.body.classList.remove("beta");
  BETA_MODE = "";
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
