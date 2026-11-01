// ======================= TAKING ITEMS (Base Mechanics; ITEM-MODS-PROPOSAL.md phase 2, user ruling 2026-10-30) =======================
// A character takes an item from another: "Items can be freely taken from Defeated Characters for 1 AP per Item" (a Take button for
// each item of a Defeated character at their Position, in the Positions card), and "If a Wearable Item has 0 ID, it can be taken from
// them by Opponents with a Grapple Roll" (a Grapple aimed at the item, clothaccess.js itemAccept). Sanctified: Indelible: it can't be
// taken from the character it's equipped to unless they allow it (a tick on the item). The item keeps its original owner (o.owner,
// reg/mods-items.js); an Artifact of Power counts as away from them.
const indelible = o => blessedHas(o, "Indelible"); // a Sanctified pick (reg/mods-blessed.js)
// why o can't be taken from st now ("" = it can)
function takeBlock(st, o) {
  if (o.paIn) return itemName(o) + " is integrated into Power Armor: it can't be taken";
  if (o.eq && indelible(o) && !o.allowTake)
    return itemName(o) + " is Indelible: it can't be taken without " + tabName(st) + "'s permission";
  return "";
}
function takeItem(from, to, o, why) {
  const i = (from.items || []).indexOf(o);
  if (i < 0) return "";
  if (o.eq) {
    o.eq = false;
    itemEvent(from, o, "unequip");
  }
  delete o.slot;
  delete o.dropped;
  delete o.allowTake;
  artifactLeaves(from, o);
  from.items.splice(i, 1);
  if (!o.owner) o.owner = TAB_ID(from);
  to.items.push(o);
  const n = itemName(o);
  from.log.unshift({
    title: "Taken: " + n,
    body: tabName(to) + " took it (" + why + ")",
    turn: from.cur.turn,
    t: Date.now()
  });
  return tabName(to) + " took " + n + " from " + tabName(from) + " (" + why + ")";
}
// the Defeated characters at the active character's Position, with their items
function takeFromDefeated() {
  const g = groupOf(ST);
  if (!g) return [];
  return g.members.map(tabOf).filter(t => t && t !== ST && defeatedNow(t) && (t.items || []).length);
}
function takeCardHTML() {
  const L = takeFromDefeated();
  if (!L.length) return "";
  const c = ST.cur.inBattle ? 1 : 0;
  return `<div class="ppile"><div class="tiny muted">Defeated: their items can be taken (${c} AP each)</div>${L.map(t =>
    t.items
      .map(o => {
        const b = takeBlock(t, o);
        return `<div class="flex small prow"><span>${esc(tabName(t))}: ${esc(itemName(o))}</span>${b ? `<span class="tiny muted">${esc(b)}</span>` : `<button class="sm" data-a="takeItem" data-t="${esc(TAB_ID(t))}" data-id="${esc(o.id)}" title="Take it (${c} AP)">Take</button>`}</div>`;
      })
      .join("")
  ).join("")}</div>`;
}
// the Take button: 1 AP in battle (a Neutral Action)
function takeAct(tid, id) {
  const t = tabOf(tid),
    o = t && (t.items || []).find(x => x.id === id);
  if (!t || !o || !defeatedNow(t)) return;
  const b = takeBlock(t, o);
  if (b) return note(b);
  const c = ST.cur.inBattle ? 1 : 0;
  if (c && ST.cur.ap < c) return note("Taking an item costs " + c + " AP.");
  if (c) ST.cur.ap = Math.max(0, ST.cur.ap - neutralAP(ST, c)[0]);
  log("Took " + itemName(o), takeItem(t, ST, o, "Defeated" + (c ? ", " + c + " AP" : "")));
}
// a Grapple aimed at a 0 ID Wearable item takes it (clothaccess.js itemAccept; ST is the item's holder, A the Grappler)
function takeByGrapple(st, A, o) {
  if (!A || A === st || isAlly(A, st)) return "";
  const e = BYKEY[o.key],
    ip = e && itemProps(e, o);
  if (!ip || !ip.wear || ip.od == null || !ip.od || (o.od ?? ip.od) > 0) return "";
  const b = takeBlock(st, o);
  if (b) return b;
  return takeItem(st, A, o, "a Grapple on a Wearable item at 0 ID");
}
