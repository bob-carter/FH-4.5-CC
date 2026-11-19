// ======================= NEW LAYOUT: GEAR PAGE (beta) =======================
// The Sheet page's Gear tab, from the mockup: four meters (creation budget, weight, Item Mana, equipped), the Add buttons,
// Items grouped by where they are (equipped, carried, stored, on the ground) and Clothing & Armor: what covers each body part
// (outermost layer, CD, displaced) with Repair all, then each piece. Every item and piece is one line with its quick actions;
// it opens to its full card (the classic card: label, quantity, OD, where it is held, controls, modifications, rule text).
function bgMeter(lab, v, max, sub, cls) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0;
  return `<div class="bgm ${cls || ""}"><div class="bgml">${esc(lab)}</div><div class="bgmv"><b class="num">${v}</b><span class="muted"> / ${max}</span></div><span class="bphp"><i style="width:${pct}%"></i></span>${sub ? `<div class="tiny muted">${sub}</div>` : ""}</div>`;
}
function bgPage() {
  const spent = gearSpent(),
    mana = gemItems(ST).reduce((a, o) => a + (o.gemMM | 0), 0),
    eqN = ST.items.filter(o => o.eq && !o.dropped).length + ST.clothes.filter(c => c.eq !== false).length,
    all = ST.items.length + ST.clothes.length;
  const meters = `<div class="bgms">${bgMeter("Creation budget", spent, 100, spent < 100 ? `${100 - spent} points left (convertible to EP)` : spent > 100 ? '<span class="badline">Over budget</span>' : "all spent", spent > 100 ? "bad" : "")}${bgMeter("Weight", C.weight, C.stats.WC, C.over ? `<span class="badline">Encumbered: −${2 * C.over} to rolls</span>` : "Over Weight Capacity gives penalties", C.over ? "bad" : "")}${bgMeter("Item Mana", mana, C.stats.ACCMM | 0, "Stored in Gemstones, jewelry, piercings, batteries")}${bgMeter("Equipped", eqN, all, all - eqN ? all - eqN + " not equipped" : "")}</div>`;
  const add = ST.ui.bgAdd || "";
  const btn = (v, l) =>
    `<button class="${add === v ? "primary" : ""}" data-a="bgAdd" data-v="${v}" aria-expanded="${add === v}">${l}</button>`;
  const addBar = `<div class="bgadd">${btn("item", "+ Add Item")}${btn("cloth", "+ Add Clothing or Armor")}<span class="tiny muted">Costs: Warfare 10 · Expendable 2 · Apparel / Clothing 2 · Utility 20 · Pacification 10 · Narrative 1 · plus modifications</span></div>${add ? `<div class="bgaddp">${gearAddBody(add)}</div>` : ""}`;
  return `<div class="bgear">${meters}${addBar}${bgItems()}${bgClothing()}</div>`;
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
  return `<section class="bbsec"><div class="bbsh"><h3 class="bdisp">Items</h3><span class="muted small">${ST.items.length} item${ST.items.length === 1 ? "" : "s"} · modifiers apply while equipped</span></div>${gem ? `<div class="bgrow bgplain">${gem}</div>` : ""}${groups || `<div class="small muted">No items. + Add Item above.</div>`}${pileReachHTML()}</section>`;
}
function bgItemRow(o, i) {
  const e = BYKEY[o.key],
    ip = itemProps(e, o),
    open = !!(ST.ui.bgOpen || {})["i:" + (o.id || i)];
  const where = o.dropped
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
    !o.dropped && !o.stored
      ? `<button class="sm" data-a="bgEq" data-i="${i}">${o.eq ? "Unequip" : "Equip"}</button>`
      : "",
    o.dropped ? `<button class="sm" data-a="pickUp" data-i="${i}">Pick up</button>` : "",
    itemUseBtn(o, i),
    !o.dropped && !(o.eq && e.g === "Apparel")
      ? `<button class="sm" data-a="dropOwn" data-i="${i}" title="Put it on the ground at your Position (0 AP)">Drop</button>`
      : "",
    `<button class="sm danger" data-a="rmEntry" data-k="items" data-i="${i}" aria-label="Remove ${esc(itemName(o))}">✕</button>`
  ].join("");
  return `<details class="bgrow ${o.dropped ? "off" : ""}" data-a="bgOpen" data-k="i:${esc(o.id || i)}" ${open ? "open" : ""}><summary><span class="bgn"><b>${esc(itemName(o))}</b>${implChip(e, 1)}<span class="tiny muted">${itemName(o) !== e.n ? esc(e.n) + " · " : ""}${esc(e.g)}${e.s ? " · " + esc(e.s) : ""}</span></span><span class="bgtags"><span class="bptag ${o.eq && !o.dropped ? "on" : ""}">${esc(where)}</span>${q > 1 ? `<span class="bptag">×${q}</span>` : ""}<span class="bptag">W ${ip.w * q}</span>${ip.od ? `<span class="bptag">OD ${o.od ?? ip.od}/${ip.od}</span>` : ""}${ip.dn ? `<span class="bptag">DN d${ip.dn}</span>` : ""}</span><span class="bgq">${quick}</span></summary><div class="bgbody">${itemCardHTML(o, i)}</div></details>`;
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
            return `<tr><td>${esc(p)}</td><td><b>${esc(c.name)}</b> <span class="muted small">${esc(c.layer)}${c.layer === "Armor" ? " · DN d" + armorDie(ST, p) : ""}</span>${under.length ? `<div class="tiny muted">under it: ${esc(under.join(", "))}</div>` : ""}</td><td class="num">${effCd(c, p)} / ${effMax(c, p)}${effCd(c, p) < effMax(c, p) ? ` <button class="sm" data-a="clothRepair" data-i="${i}" title="Repair ${esc(c.name)}">Repair</button>` : ""}</td><td>${disp.length ? `<span class="warnline small">${esc(disp.map(([x]) => x.name).join(", "))} displaced</span> ${disp.map(([, j]) => `<button class="sm" data-a="fixDisplaced" data-i="${j}">Fix (1 AP)</button>`).join("")}` : ""}</td></tr>`;
          })
          .join("")
    )
    .join("");
  const pieces = ST.clothes.map((c, i) => bgClothRow(c, i)).join("");
  return `<section class="bbsec"><div class="bbsh"><h3 class="bdisp">Clothing &amp; Armor</h3><span class="muted small">${ST.clothes.length} piece${ST.clothes.length === 1 ? "" : "s"}</span><span class="bgr"><button class="sm" data-a="repairAllCloth">Repair all</button></span></div>
   ${clash.map(t => `<div class="warnline small">⚠ ${esc(t)}</div>`).join("")}${ST.simpleCloth ? `<div class="note small">Simplified Clothing rules are on: CD, styles, modifications, weight and the Lewd / Violate penalty are ignored.</div>` : ""}
   <div class="tw"><table class="bgcov"><tr><th>Part</th><th>Outermost layer</th><th class="num">CD</th><th>Displaced</th></tr>${rows}</table></div>
   <div class="bblbl">Pieces</div>${pieces || `<div class="small muted">No clothing: characters are Nude by default. + Add Clothing or Armor above.</div>`}</section>`;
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
  return `<details class="bgrow ${c.eq === false ? "off" : ""}" data-a="bgOpen" data-k="c:${esc(c.id || i)}" ${open ? "open" : ""}><summary><span class="bgn"><b>${esc(c.name)}</b><span class="tiny muted">${esc(c.layer)} · ${esc(Object.keys(c.parts).join(", "))}</span></span><span class="bgtags"><span class="bptag ${c.eq !== false ? "on" : ""}">${c.eq === false ? "not worn" : "worn"}</span><span class="bptag">CD ${cu}/${mx}</span>${disp ? `<span class="bptag warn">displaced</span>` : ""}<span class="bphp bgcd"><i style="width:${pct}%"></i></span></span><span class="bgq">${quick}</span></summary><div class="bgbody">${clothCardHTML(c, i)}</div></details>`;
}

const BG_ACT = {
  bgAdd(el) {
    const v = el.dataset.v;
    ST.ui.bgAdd = ST.ui.bgAdd === v ? "" : v;
    if (ST.ui.bgAdd) ST.ui.addTab = v;
    commit();
  },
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
    if (!(d instanceof HTMLDetailsElement) || d.dataset.a !== "bgOpen") return;
    (ST.ui.bgOpen = ST.ui.bgOpen || {})[d.dataset.k] = d.open;
    persist();
  },
  true
);
