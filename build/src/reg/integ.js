// ======================= INTEGRATED ITEMS (BODY PARTS) =======================
// Cybernetics and Metallic Frame: "Weapon, Shield, High Tech, & Something Integration". An item Assigned to a Body Part (o.bpIn = the
// part) can't be Dropped or Taken and keeps its Weight; instead of Equipping it is Toggled On / Off (o.eq, through the same path as Equip:
// 1 AP in battle, Quick Draw and Swift Withdraw lower it), one On per part. It works while the part has HP and holds no Held Item, and the
// item has OD (o.paStop marks one that can't now; itemActive reads it, as for Power Armor's o.paIn in reg/tech.js). Enhanced / Malice
// Infused Traits work On or Off; a Tsukumogami Soul has its own 1 AP switch (m.paSoulOff). Metallic Frame: any part, no limit;
// Cybernetics: the cybernetic parts, as many as its Mods
const isInteg = o => !!o && !!(o.paIn || o.bpIn || o.adPart); // adPart: a limb with Armed & Dangerous (reg/soul-a-d.js)
const integChar = st =>
  (st.chars || []).find(o => o.on !== false && BYKEY[o.key] && (REGS[BYKEY[o.key].n] || {}).integrates) || null;
const integRec = st => {
  const o = integChar(st);
  return o ? REGS[BYKEY[o.key].n].integrates : null;
};
// the parts that can house one now, and how many items fit in all (Infinity: no limit)
const integParts = st => {
  const R = integRec(st);
  return R ? R.parts(st, computeFor(st)) : [];
};
const integMax = st => {
  const R = integRec(st);
  return R ? R.max(st, computeFor(st)) : 0;
};
const integItems = (st, part) => (st.items || []).filter(o => o.bpIn && (!part || o.bpIn === part));
const integOn = (st, part) => integItems(st, part).filter(o => o.eq);
// "The Item can only be Integrated into a Body Part that it can be Equipped to": a Held item to the limbs that hold items, a Wearable to
// where it is worn (its record's item.on; the Main Body otherwise), Something (Held, Wearable, or Insertable) to any
function integFits(st, o, part) {
  const e = BYKEY[o.key];
  if (!paItemOK(e)) return false;
  if (e.s === "Something") return true;
  if (paHeld(e))
    return heldLimbs(st)
      .filter(s => !extraOf(st, s))
      .some(s => slotParts(s).includes(part));
  return (itemRec(e).on || /^Main Body$/).test(part);
}
// why o can't be Integrated into part ("" = it can)
function integBlock(st, o, part) {
  if (o.ppTab) return "A Perverse Palladium cannot be Integrated";
  if (!paItemOK(BYKEY[o.key])) return "Only Weapons, Shields, High Tech and Something Items can be Integrated";
  if (o.paIn) return itemName(o) + " is integrated into Power Armor";
  if (!integParts(st).includes(part)) return part + " can't house an Integrated Item";
  if (!integFits(st, o, part)) return itemName(o) + " can't be Equipped to the " + part;
  if (!o.bpIn && integItems(st).length >= integMax(st))
    return "Only " + integMax(st) + " Items can be Integrated (the Number of Mods)";
  return "";
}
function integFree(o) {
  delete o.bpIn;
  delete o.paStop;
  delete o.slot;
  o.eq = false;
}
function integSync(st) {
  // saves from before v0.7.257.0 kept the assignment on the Characteristic (adv.integ[item id] = {part, on})
  (st.chars || []).forEach(c => {
    const G = c.adv && c.adv.integ;
    if (!G || Array.isArray(G)) return;
    Object.keys(G).forEach(id => {
      const o = (st.items || []).find(x => x.id === id);
      if (!o || !G[id] || !G[id].part || isInteg(o)) return;
      o.bpIn = G[id].part;
      o.eq = !!G[id].on;
    });
    delete c.adv.integ;
  });
  const L = integItems(st);
  if (!L.length) return;
  if (!integRec(st)) return L.forEach(integFree);
  const c = computeFor(st),
    P = integParts(st),
    seen = new Set();
  L.forEach(o => {
    if (o.dropped) delete o.dropped;
    if (o.eq && seen.has(o.bpIn)) o.eq = false; // "Only One Item can be Toggled On per Body Part"
    if (o.eq) seen.add(o.bpIn);
    if (o.eq && isHeldItem(o)) o.slot = o.bpIn;
    else delete o.slot;
    const stop =
      !P.includes(o.bpIn) ||
      !c.parts.some(p => p.n === o.bpIn) ||
      c.hpOf(o.bpIn) <= 0 ||
      (o.od != null && o.od <= 0) ||
      heldOn(st, o.bpIn).length > 0;
    if (stop) o.paStop = 1;
    else delete o.paStop;
  });
}
// Toggling: "Toggling Cost 1 AP"; "Toggling Integrated Items On requires One Less AP" (Quick Draw), Off (Swift Withdraw)
const integCost = (st, to) => (st.cur.inBattle && !regRule(st, to ? "quickDraw" : "swiftWithdraw") ? 1 : 0);
// before the shared Equip path (actions.js afterBind): the AP it needs, and the other item of that part Toggled Off
function integToggle(st, o, to) {
  if (auto("equipAP") && (st.cur.ap | 0) < integCost(st, to)) return "Toggling an Integrated Item costs 1 AP.";
  if (to) integOn(st, o.bpIn).forEach(x => x !== o && (x.eq = false));
  return "";
}
// "Successful Rolls that inflict Damage within the Top Twenty Percent of their Dice will Damage the Integrated Item along with the Body Part"
function integHit(st, part, p, d) {
  if (!p || !p.top || !(d > 0)) return "";
  return integOn(st, part)
    .map(o => {
      const mx = itemProps(BYKEY[o.key], o).od | 0,
        was = o.od ?? mx;
      if (!(was > 0)) return "";
      o.od = Math.max(0, was - d);
      let t = " · " + itemName(o) + " (Integrated) OD " + was + "→" + o.od;
      if (!o.od && !o.broken) {
        o.broken = 1;
        const dx = itemEvent(st, o, "destroyed");
        t += " · unusable until repaired" + (dx ? " · " + dx : "");
      }
      return t;
    })
    .join("");
}
// "HP / ID can be Restored using anything that Affects Items or Cybernetics (Themselves)": what each one misses
const integLost = st =>
  integItems(st)
    .map(o => {
      const mx = itemProps(BYKEY[o.key], o).od | 0;
      return [o, Math.max(0, mx - (o.od ?? mx)), mx];
    })
    .filter(x => x[1] > 0);
const integFix = (o, n) => {
  o.od = (o.od ?? itemProps(BYKEY[o.key], o).od | 0) + n;
  if (o.od > 0) delete o.broken;
};
// the Toggle, the Soul's switch and the part of each Integrated Item, and what can still be Integrated
function integUI(st) {
  const P = integParts(st),
    mx = integMax(st),
    L = integItems(st),
    can = (st.items || []).filter(o => !isInteg(o) && !o.dropped && !o.stored && paItemOK(BYKEY[o.key])),
    opts = o => P.filter(p => integFits(st, o, p));
  const row = o => {
    const i = st.items.indexOf(o),
      S = modOn(o, "Tsukumogami"),
      od = itemProps(BYKEY[o.key], o).od | 0,
      Q = opts(o);
    return `<div class="flex small" style="margin-top:4px"><b>${esc(itemName(o))}</b><span class="tiny muted">in the</span>${sel(
      "",
      (Q.includes(o.bpIn) ? Q : [o.bpIn].concat(Q)).map(p => [p, p]),
      o.bpIn,
      `data-a="bpItem" data-ev="change" data-id="${o.id}" class="xs" style="width:auto" aria-label="Integrated into"`
    )}<button class="sm ${o.eq ? "primary" : ""}" data-a="bgEq" data-i="${i}" title="Toggle it On or Off (1 AP in battle; one On per Body Part)">${o.eq ? "On" : "Off"}</button>${S ? `<button class="sm" data-a="paSoul" data-id="${o.id}" title="Enable or Disable its Soul (1 AP in battle)">Soul ${S.paSoulOff ? "off" : "on"}</button>` : ""}<span class="tiny muted">OD ${o.od ?? od}/${od}</span>${o.paStop ? `<span class="tiny warnline">${esc(integWhy(st, o))}</span>` : ""}<button class="sm" data-a="bpItemX" data-id="${o.id}" title="Take it out of the body" aria-label="Take out ${esc(itemName(o))}">✕</button></div>`;
  };
  const add = can
    .filter(o => opts(o).length)
    .map(o => `<option value="${o.id}">${esc(itemName(o))}</option>`)
    .join("");
  return `<details class="more" style="margin-top:10px" ${L.length || add ? "open" : ""}><summary>Weapon, Shield, High Tech & Something Integration <span class="muted small">· ${L.length}${mx === Infinity ? "" : "/" + mx}</span></summary>
    <div class="small muted" style="margin:4px 0">Integrated Items can't be Dropped or Taken and keep their Weight. Toggle them On or Off for 1 AP in place of Equipping: one On per Body Part, and only usable while that part has HP and holds no Held Item.${mx === Infinity ? "" : " As many as the Number of Mods."} Power Armor Pieces can't be Integrated.</div>
    ${L.map(row).join("")}${L.length > mx ? `<div class="warnline small">⚠ ${L.length} Items Integrated, but only ${mx} Mods</div>` : ""}
    ${add ? `<div class="flex small" style="margin-top:6px"><select data-a="bpItem" data-ev="change" data-new="1" style="width:auto" aria-label="Integrate an Item"><option value="">+ integrate an item</option>${add}</select></div>` : L.length ? "" : `<div class="muted small">${can.length ? "No carried Item fits a Body Part that can house it." : "No Weapons, Shields, High Tech or Something Items in the inventory."}</div>`}</details>`;
}
// why an Integrated Item can't be used now (the row's warning)
function integWhy(st, o) {
  const c = computeFor(st),
    h = heldOn(st, o.bpIn)[0];
  return !c.parts.some(p => p.n === o.bpIn)
    ? "its Body Part is Removed"
    : !integParts(st).includes(o.bpIn)
      ? "that part can't house it any more"
      : c.hpOf(o.bpIn) <= 0
        ? "its Body Part is at 0 HP"
        : o.od != null && o.od <= 0
          ? "0 OD"
          : h
            ? "that part holds " + itemName(h)
            : "unusable now";
}
