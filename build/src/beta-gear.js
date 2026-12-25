// ======================= NEW LAYOUT: GEAR PAGE (beta) =======================
// The Sheet page's Gear tab, from the mockup: four meters (creation budget, weight, Item Mana, equipped), the Add buttons,
// Items grouped by where they are (equipped, carried, stored, on the ground) and Clothing & Armor: what covers each body part
// (outermost layer, CD, displaced) with Repair all, then each piece. Every item and piece is one line with its quick actions;
// it opens to its full card (the classic card: label, quantity, OD, where it is held, controls, modifications, rule text).
const BG_IC = {
  Warfare: "⚔\uFE0E",
  Apparel: "✧",
  Expendable: "⚗\uFE0E",
  Utility: "⚙\uFE0E",
  "Pacification Equipment": "⛓\uFE0E",
  Narrative: "✎",
  Underwear: "◡",
  Outerwear: "▤",
  Overwear: "◫",
  Armor: "⛨\uFE0E"
};
const bgSlug = s =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "-");
const BG_MIC = { "Creation budget": "◈", Weight: "◍", "Item Mana": "◆", Equipped: "✓" };
function bgMeter(lab, v, max, sub, cls) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0;
  return `<div class="bgm bgm-${bgSlug(lab)} ${cls || ""}"><div class="bgml"><span class="bgmi" aria-hidden="true">${BG_MIC[lab] || ""}</span>${esc(lab)}</div><div class="bgmv"><b class="num">${v}</b><span class="muted"> / ${max}</span></div><span class="bphp"><i style="width:${pct}%"></i></span>${sub ? `<div class="tiny muted">${sub}</div>` : ""}</div>`;
}
function bgPage() {
  if (!BB_BASE[TAB_ID(ST)]) BB_BASE[TAB_ID(ST)] = bbVals(C);
  const spent = gearSpent(),
    mana = gemItems(ST).reduce((a, o) => a + (o.gemMM | 0), 0),
    eqN = ST.items.filter(o => o.eq && !o.dropped && !o.adPart).length + ST.clothes.filter(c => c.eq !== false).length,
    all = ST.items.filter(o => !o.adPart).length + ST.clothes.length;
  const bud = gearBudget();
  const meters = `<div class="bgms">${bgMeter("Creation budget", spent, bud, spent < bud ? `${bud - spent} points left (convertible to EP)${gearEPBtn(bud - spent)}` : spent > bud ? '<span class="badline">Over budget</span>' : "all spent", spent > bud ? "bad" : "")}${bgMeter("Weight", C.weight, C.stats.WC, C.over ? `<span class="badline">Encumbered: −${2 * C.over} to rolls</span>` : "Over Weight Capacity gives penalties", C.over ? "bad" : "")}${bgMeter("Item Mana", mana, C.stats.ACCMM | 0, "Stored in Gemstones, jewelry, piercings, batteries")}${bgMeter("Equipped", eqN, all, all - eqN ? all - eqN + " not equipped" : "")}</div>`;
  // each section: its own list and everything there is to add, by category (beta-browse.js)
  const head = (cls, ic, t, sub, right) =>
    `<section class="bbsec ${cls}"><div class="bbsh"><span class="bbic" aria-hidden="true">${ic}</span><h3 class="bdisp">${t}</h3><span class="muted small">${sub}</span>${right || ""}</div>`;
  const items = `${head("bgs-items", BG_IC.Warfare, "Items", `${ST.items.length} item${ST.items.length === 1 ? "" : "s"} · modifiers apply while equipped`)}${bwBrowser("items")}</section>`,
    cloth = `${head("bgs-cloth", BG_IC.Apparel, "Clothing &amp; Armor", `${ST.clothes.length} piece${ST.clothes.length === 1 ? "" : "s"} · ${ITEM_COST.Apparel} points each`, '<span class="bgr"><button class="sm" data-a="repairAllCloth">Repair all</button></span>')}${bwBrowser("cloth")}</section>`;
  return `<div class="bgwrap"><div class="bgear">${meters}${gearWarnHTML()}${items}${cloth}</div>${bbAside(true)}</div>`;
}

// ---- Items, grouped by where they are
function bgItems() {
  const G = [
    ["Equipped", o => o.eq && !o.dropped && !o.stored],
    ["Carried", o => !o.eq && !o.dropped && !o.stored],
    ["Stored", o => o.stored && !o.dropped],
    ["Dropped", o => o.dropped]
  ];
  const groups = G.map(([lab, f]) => {
    const L = ST.items.map((o, i) => [o, i]).filter(([o]) => BYKEY[o.key] && f(o));
    return L.length
      ? `<div class="bblbl">${lab} · ${L.length}</div>${L.map(([o, i]) => bgItemRow(o, i)).join("")}`
      : "";
  }).join("");
  const gem = hostGemRow();
  return `${gem ? `<div class="bgrow bgplain">${gem}</div>` : ""}${groups || `<div class="small muted">No items yet: pick a category to add some.</div>`}${pileReachHTML()}`;
}
function bgItemRow(o, i) {
  const e = BYKEY[o.key],
    ip = itemProps(e, o),
    open = !!(ST.ui.bgOpen || {})["i:" + (o.id || i)];
  const where = o.adPart
    ? "their " + o.adPart + (o.paStop ? " · not working now" : "")
    : isInteg(o)
      ? "Integrated" + (o.bpIn ? " · " + o.bpIn : "") + (o.eq ? " · On" : " · Off")
      : o.dropped
        ? "on the ground"
        : o.stored
          ? "stored"
          : o.eq
            ? ip.held
              ? "held · " + (o.slot || "no free limb")
              : ip.ins
                ? "inserted · " + (o.slot || "Pussy")
                : "worn"
            : "carried";
  const q = o.qty || 1;
  const quick = [
    !o.dropped && !o.stored && !o.adPart
      ? o.paIn
        ? `<button class="sm" data-a="paItemTog" data-id="${o.id}">${o.eq ? "Toggle Off" : "Toggle On"}</button>`
        : `<button class="sm" data-a="bgEq" data-i="${i}">${o.bpIn ? (o.eq ? "Toggle Off" : "Toggle On") : o.eq ? "Unequip" : "Equip"}</button>`
      : "",
    o.dropped ? `<button class="sm" data-a="pickUp" data-i="${i}">Pick up</button>` : "",
    itemUseBtn(o, i),
    !o.dropped && !isInteg(o) && !(o.eq && e.g === "Apparel")
      ? `<button class="sm" data-a="dropOwn" data-i="${i}" title="Put it on the ground at your Position (0 AP)">Drop</button>`
      : "",
    o.adPart
      ? ""
      : `<button class="sm danger" data-a="rmEntry" data-k="items" data-i="${i}" aria-label="Remove ${esc(itemName(o))}">✕</button>`
  ].join("");
  return `<details class="bgrow ig-${bgSlug(e.g)} ${o.dropped ? "off" : ""}" data-a="bgOpen" data-k="i:${esc(o.id || i)}" ${open ? "open" : ""}><summary><span class="bgnw"><span class="bgic" aria-hidden="true" title="${esc(e.g)}">${BG_IC[e.g] || "•"}</span><span class="bgn"><b>${esc(itemName(o))}</b>${implChip(e, 1)}<span class="tiny muted">${o.adPart ? "Soul · Koinos Kosmos" : `${itemName(o) !== e.n ? esc(e.n) + " · " : ""}${esc(e.g)}${e.s ? " · " + esc(e.s) : ""}`}</span></span></span><span class="bgtags"><span class="bptag ${o.eq && !o.dropped ? "on" : ""}">${esc(where)}</span>${q > 1 ? `<span class="bptag">×${q}</span>` : ""}<span class="bptag">W ${ip.w * q}</span>${ip.od && !o.adPart ? `<span class="bptag">OD ${o.od ?? ip.od}/${ip.od}</span>` : ""}${ip.dn ? `<span class="bptag">DN d${ip.dn}</span>` : ""}${o.gold ? `<span class="bptag" title="Berith, All That Glitters: Quadruple Weight, Quarter OD, its Abilities are Disabled">Gold</span>` : ""}</span><span class="bgq">${quick}</span></summary><div class="bgbody">${bgItemDetail(o, i)}</div></details>`;
}

// ---- Clothing & Armor: what covers each body part, then each piece
function bgClothing() {
  const clash = [];
  ST.clothes.forEach((c, j) => {
    const k = clothConflict(c, ST.clothes.slice(j + 1));
    const no = c.eq !== false && clothDeny(ST, c);
    if (no) clash.push(c.name + ": " + no);
    if (k)
      clash.push(
        c.name +
          " and " +
          k.other.name +
          " both occupy " +
          clothSlotName(c, k.parts) +
          ". Only one piece can be worn per slot."
      );
  });
  const rows = Object.entries(CLOTH_SECTIONS)
    .map(
      ([sec, parts]) =>
        `<tr class="bgsec"><td colspan="4">${esc(sec)}</td></tr>` +
        parts
          .map(p => {
            if (ST.simpleCloth) {
              const L = simpleTop(ST, p);
              return `<tr><td>${esc(p)}</td><td>${L ? esc(L) : '<span class="muted">bare</span>'}</td><td class="num">—</td><td></td></tr>`;
            }
            const P = ST.clothes
              .map((c, i) => [c, i])
              .filter(([c]) => c.eq !== false && c.parts[p])
              .sort(([a], [b]) => (LAYER_RANK[b.layer] | 0) - (LAYER_RANK[a.layer] | 0));
            const live = P.filter(([c]) => effCd(c, p) > 0);
            if (!live.length)
              return `<tr><td>${esc(p)}</td><td><span class="muted">bare</span></td><td class="num">—</td><td></td></tr>`;
            const [c, i] = live.find(([x]) => !clothDisp(x, p)) || live[0];
            const disp = live.filter(([x]) => clothDisp(x, p));
            const under = live.filter(([x]) => x !== c).map(([x]) => x.name);
            return `<tr><td>${esc(p)}</td><td><i class="bglay ly-${bgSlug(c.layer)}" aria-hidden="true"></i><b>${esc(c.name)}</b> <span class="muted small">${esc(c.layer)}${c.layer === "Armor" ? " · DN d" + armorDie(ST, p) : ""}</span>${under.length ? `<div class="tiny muted">under it: ${esc(under.join(", "))}</div>` : ""}</td><td class="num">${effCd(c, p)} / ${effMax(c, p)}${effCd(c, p) < effMax(c, p) ? ` <button class="sm" data-a="clothRepair" data-i="${i}" title="Repair ${esc(c.name)}">Repair</button>` : ""}</td><td>${disp.length ? `<span class="warnline small">${esc(disp.map(([x]) => x.name).join(", "))} displaced</span> ${disp.map(([, j]) => `<button class="sm" data-a="fixDisplaced" data-i="${j}">Fix (1 AP)</button>`).join("")}` : ""}</td></tr>`;
          })
          .join("")
    )
    .join("");
  const pieces = ST.clothes.map((c, i) => bgClothRow(c, i)).join("");
  return `
   ${clash.map(t => `<div class="warnline small">⚠ ${esc(t)}</div>`).join("")}${ST.simpleCloth ? `<div class="note small">Simplified Clothing rules are on: CD, styles, modifications, weight and the Lewd / Violate penalty are ignored.</div>` : ""}
   <div class="tw"><table class="bgcov"><tr><th>Part</th><th>Outermost layer</th><th class="num">CD</th><th>Displaced</th></tr>${rows}</table></div>
   <div class="bblbl">Pieces</div>${pieces || `<div class="small muted">No clothing: characters are Nude by default. Pick a category to add some.</div>`}`;
}
function bgClothRow(c, i) {
  let mx = 0,
    cu = 0;
  for (const p in c.parts) {
    mx += effMax(c, p);
    cu += effCd(c, p);
  }
  const open = !!(ST.ui.bgOpen || {})["c:" + (c.id || i)],
    disp = c.displaced || Object.values(c.parts).some(x => x.disp);
  const quick = [
    cu < mx ? `<button class="sm" data-a="clothRepair" data-i="${i}">Repair</button>` : "",
    disp && c.layer !== "Armor" ? `<button class="sm" data-a="fixDisplaced" data-i="${i}">Fix (1 AP)</button>` : "",
    classyBtn(c, i),
    `<button class="sm danger" data-a="rmCloth" data-i="${i}" aria-label="Remove ${esc(c.name)}">✕</button>`
  ].join("");
  const pct = mx ? Math.round((cu / mx) * 100) : 0;
  return `<details class="bgrow ly-${bgSlug(c.layer)} ${c.eq === false ? "off" : ""}" data-a="bgOpen" data-k="c:${esc(c.id || i)}" ${open ? "open" : ""}><summary><span class="bgnw"><span class="bgic" aria-hidden="true" title="${esc(c.layer)}">${BG_IC[c.layer] || "•"}</span><span class="bgn"><b>${esc(c.name)}</b><span class="tiny muted">${esc(c.layer)} · ${esc(Object.keys(c.parts).join(", "))}</span></span></span><span class="bgtags"><span class="bptag ${c.eq !== false ? "on" : ""}">${c.eq === false ? "not worn" : "worn"}</span><span class="bptag">CD ${cu}/${mx}</span>${disp ? `<span class="bptag warn">displaced</span>` : ""}<span class="bphp bgcd"><i style="width:${pct}%"></i></span></span><span class="bgq">${quick}</span></summary><div class="bgbody">${bgClothDetail(c, i)}</div></details>`;
}

// ---- an Armor Piece (one part, by weight) and a custom piece, for the clothing browser
function bgClothForm(which) {
  if (which === "custom")
    return `<div class="bwsh"><b>Custom clothing piece</b></div><div class="bgcustom">${customClothForm()}</div>`;
  return `<div class="bwsh"><b>Armor Piece</b><span class="tiny muted">one part, by weight</span></div><div class="bgaddrow"><label class="bxtile"><span class="bprtk">Weight</span>${sel(
    "",
    Object.keys(ARMOR_CD).map(k => [k, k]),
    "Medium",
    'id="armorW" aria-label="Armor weight"'
  )}<span class="tiny muted">${Object.keys(ARMOR_CD)
    .map(k => k + " " + ARMOR_CD[k] + " CD")
    .join(
      " · "
    )}</span></label><label class="bxtile"><span class="bprtk">Covers</span>${sel("", CLOTH_PARTS, "Chest", 'id="armorPart" aria-label="Part it covers"')}</label><button data-a="addArmor">Add Armor Piece</button></div>`;
}
const BG_ACT = {
  // Equip / Unequip from an item's line: the same field and follow-ups as its Equipped tick
  bgEq(el) {
    const i = +el.dataset.i,
      o = ST.items[i];
    if (!o) return;
    setPath("items." + i + ".eq", !o.eq);
    afterBind("items." + i + ".eq", o.eq);
    commit();
  }
};
Object.assign(ACT, BG_ACT);
// an item or piece remembers whether its card is open
document.addEventListener(
  "toggle",
  ev => {
    const d = ev.target;
    if (!(d instanceof HTMLDetailsElement)) return;
    if (d.dataset.a !== "bgOpen") return;
    (ST.ui.bgOpen = ST.ui.bgOpen || {})[d.dataset.k] = d.open;
    persist();
  },
  true
);

// ---- v0.7.12: the details an item or piece opens to, without what its line already has (name, Equip, Use, Drop, remove)
const bgSw = (bind, on, lab, title) =>
  `<label class="bbswl" ${title ? `title="${esc(title)}"` : ""}><span class="bpsw"><input type="checkbox" data-bind="${bind}" ${on ? "checked" : ""}><span></span></span>${esc(lab)}</label>`;
function bgItemDetail(o, i) {
  if (o.adPart) return adCard(o, i);
  const e = BYKEY[o.key];
  if (!e) return "";
  normMods(o);
  const ip = itemProps(e, o),
    q = o.qty || 1;
  const where =
    o.eq && !o.dropped && !o.stored && ip.held && !o.bpIn
      ? (() => {
          const L = heldPicker(ST, o, C);
          return L.length
            ? `<label>Held in ${sel(`items.${i}.slot`, L, o.slot || L[0][0])}</label>`
            : `<label>Held in <span class="warnline small">no free limb</span></label>`;
        })()
      : o.eq && !o.dropped && ip.ins
        ? `<label>Inserted in ${sel(`items.${i}.slot`, ["Pussy", "Ass", "Oral"], o.slot || "Pussy")}</label>`
        : "";
  const flags = [
    hasHenshin(ST) ? bgSw(`items.${i}.formOnly`, o.formOnly, "Only in this state") : "",
    regRule(ST, "mechSuit") ? bgSw(`items.${i}.mechOnly`, o.mechOnly, "Only in this Mech Mode") : "",
    bgSw(`items.${i}.noCost`, o.noCost, "No point cost", "Doesn't count against the creation budget"),
    handChk("items", i, o, e)
  ].join("");
  const extra = [
    o.stored ? storedHTML(o, i) : "",
    itemRec(e).mode ? sonControls(i, o) : "",
    itemUIHTML(o, i),
    gemCtl(o) || "",
    itemCursesHTML(o),
    entryControls("items", i, o, e)
  ]
    .filter(x => x && x.replace(/<[^>]+>|\s/g, ""))
    .join("");
  return `<div class="bgd"><div class="bbfields bbf3"><label>Label ${txt(`items.${i}.label`, o.label, 'placeholder="e.g. Longsword"')}</label><label>Quantity ${num(`items.${i}.qty`, q, "s", "min=1")}</label>${ip.od ? `<label>OD ${num(`items.${i}.od`, o.od ?? ip.od, "s", `min="0" max="${ip.od}"`)} <span class="tiny muted">of ${ip.od}</span> ${manaFixBtn(o, i)}</label>` : ""}${where}</div>
   <div class="bgflags">${flags}<span class="tiny muted">${ip.held ? "Held" : ip.ins ? "Insertable" : "Wearable"} · weight ${ip.w * q}${ip.dn ? " · Damage Negation d" + ip.dn : ""}</span></div>
   ${extra ? `<div class="bgx">${extra}</div>` : ""}
   <div class="bbmods">${entryModChips(e, o)}</div><div class="small">${esc(entrySummary(e))}</div>
   <details class="bbtext"><summary>Rule text</summary><div class="entry-text">${esc(((e.d ? e.d + "\n\n" : "") + (e.x || "")).trim())}</div>${e.note ? `<div class="note">${esc(e.note)}</div>` : ""}</details>
   ${modPanel("items", i, o, false)}</div>`;
}
function bgClothDetail(c, i) {
  normMods(c);
  const w = modWeight(c, c.w || 0, true);
  const armor = c.layer === "Armor";
  const rows = Object.keys(c.parts)
    .map(p => {
      const st = partStatus(ST, c, p);
      return `<div class="bgcp"><span class="bgcpn">${esc(p)}<span class="tiny ${st === "outermost" ? "pos" : st === "displaced" ? "warnline" : "muted"}">${esc(st)}</span></span><span class="bgcpv">${num(`clothes.${i}.parts.${p}.cd`, effCd(c, p), "xs", `min="0" max="${effMax(c, p)}" aria-label="${esc(p)} CD"`)}<span class="muted">/${effMax(c, p)}</span></span>${armor ? "" : `<label class="bbswl" title="Pulled aside: keeps its CD but stops covering"><span class="bpsw"><input type="checkbox" data-bind="clothes.${i}.parts.${p}.disp" ${c.parts[p].disp ? "checked" : ""} aria-label="${esc(p)} displaced"><span></span></span>displaced</label>`}</div>`;
    })
    .join("");
  const acc = accessibleParts(ST, c);
  const flags = [
    bgSw(`clothes.${i}.eq`, c.eq !== false, "Worn"),
    hasHenshin(ST) ? bgSw(`clothes.${i}.formOnly`, c.formOnly, "Only in this state") : "",
    regRule(ST, "mechSuit") && armor && !ST.simpleCloth
      ? bgSw(`clothes.${i}.integ`, !!c.integ, "Integrated (Full Mech only)")
      : "",
    regRule(ST, "mechSuit") && !c.integ ? bgSw(`clothes.${i}.mechOnly`, c.mechOnly, "Only in this Mech Mode") : "",
    bgSw(`clothes.${i}.noCost`, c.noCost, "No point cost"),
    armor && c.parts.Head
      ? bgSw(
          `clothes.${i}.open`,
          !!c.open,
          "Open (Oral uncovered)",
          "Open doesn't Cover Oral; Enclosed does, and stops Beast Tongue and Mouthful"
        )
      : "",
    armor
      ? ""
      : `<label class="bbswl" title="Dress Malfunction: pulled aside. Keeps its CD but stops covering, exposing what is under it."><span class="bpsw"><input type="checkbox" data-a="dispAll" data-ev="change" data-i="${i}" ${Object.values(c.parts).length && Object.values(c.parts).every(x => x.disp) ? "checked" : ""}><span></span></span>Displaced (whole piece)</label>`
  ].join("");
  const fitUI = clothFitUI(ST, c, i);
  return `<div class="bgd"><div class="bbfields bbf3"><label>Name ${txt(`clothes.${i}.name`, c.name)}</label><label>Layer ${sel(`clothes.${i}.layer`, ["Underwear", "Outerwear", "Overwear", "Armor"], c.layer)}</label><label>Weight ${clothWSel(c, i)}${w !== (c.w || 0) ? ` <span class="tiny muted">→ ${w} with modifications</span>` : ""}</label></div>
   <div class="bgflags">${flags}</div>
   <div class="bblbl">CD by part</div>${fitUI}<div class="bgcps">${rows}</div>
   <div class="bgflags"><span class="small">A hit</span>${acc.length ? sel("", acc, acc[0], `id="cdPart-${i}" style="width:auto" aria-label="Part hit"`) : `<span class="muted small">nothing reachable</span>`}<input type="number" class="n s" id="cdAmt-${i}" placeholder="damage" aria-label="Damage"><button class="sm" data-a="clothDmg" data-i="${i}">Apply</button></div>
   ${clothStoreUI(ST, c, i)}${c.desc ? `<div class="tiny muted">${esc(c.desc)}</div>` : ""}
   ${modPanel("clothes", i, c, true)}</div>`;
}
