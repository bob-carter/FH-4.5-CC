// ======================= TAKING ITEMS (Base Mechanics; ITEM-MODS-PROPOSAL.md phase 2, user ruling 2026-10-30) =======================
// A character takes an item from another: "Items can be freely taken from Defeated Characters for 1 AP per Item" (a Take button for
// each item of a Defeated character at their Position, in the Positions card), and "If a Wearable Item has 0 ID, it can be taken from
// them by Opponents with a Grapple Roll" (a Grapple aimed at the item, clothaccess.js itemAccept). Sanctified: Indelible: it can't be
// taken from the character it's equipped to unless they allow it (a tick on the item). The item keeps its original owner (o.owner,
// reg/mods-items.js); an Artifact of Power counts as away from them.
const indelible = o => blessedHas(o, "Indelible"); // a Sanctified pick (reg/mods-blessed.js)
// why o can't be taken from st now ("" = it can)
function takeBlock(st, o) {
  if (itemIs(o, "fixed")) return itemName(o) + " can't be Dropped, Taken or Given"; // item.fixed: Fake Nails
  if (o.eq && isBadge(o)) return "A Challenge Badge can't be interacted with once Equipped";
  if (o.paIn) return itemName(o) + " is integrated into Power Armor: it can't be taken";
  if (typeof tapeGuards === "function" && tapeGuards(st, o))
    return itemName(o) + " is held by Adhesive Surgical Tape: it can't be Removed";
  if (typeof itemIntegrated === "function" && itemIntegrated(st, o))
    return itemName(o) + " is integrated into a Cybernetic Body Part: it can't be taken";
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
// Item actions at the active character's Position (General Item Mechanics, 1 AP each in Battle): Take from a Defeated character or an
// Opponent whose Evasion is Disabled (Hidden Items cost Double AP), Place an Item on an Opponent whose Evasion is Disabled (Equipped if
// it is Wearable), Give an Item to an Ally (into their Inventory)
const evaOff = t => computeFor(t).dice.disabled.has("EVA");
const nearHere = () => {
  const g = groupOf(ST);
  return g ? g.members.map(tabOf).filter(t => t && t !== ST) : [];
};
function takeFromDefeated() {
  return nearHere().filter(t => (defeatedNow(t) || (!isAlly(t, ST) && evaOff(t))) && (t.items || []).length);
}
const placeTargets = () => nearHere().filter(t => !isAlly(t, ST) && !defeatedNow(t) && evaOff(t));
const giveTargets = () => nearHere().filter(t => isAlly(t, ST));
const takeCost = o => (ST.cur.inBattle ? 1 : 0) * (o && o.hidden ? 2 : 1);
function takeCardHTML() {
  const L = takeFromDefeated(),
    P = placeTargets(),
    G = giveTargets();
  const mine = (ST.items || []).filter(o => BYKEY[o.key] && !o.paIn);
  const c = ST.cur.inBattle ? 1 : 0;
  let h = "";
  if (L.length)
    h += `<div class="tiny muted">Defeated or Evasion Disabled: their items can be taken (${c} AP each, Hidden Items double)</div>${L.map(
      t =>
        t.items
          .map(o => {
            const b = takeBlock(t, o);
            return `<div class="flex small prow"><span>${esc(tabName(t))}: ${esc(itemName(o))}</span>${b ? `<span class="tiny muted">${esc(b)}</span>` : `<button class="sm" data-a="takeItem" data-t="${esc(TAB_ID(t))}" data-id="${esc(o.id)}" title="Take it (${takeCost(o)} AP)">Take</button>`}</div>`;
          })
          .join("")
    ).join("")}`;
  const row = (L2, act, lab, why) =>
    L2.length && mine.length
      ? `<div class="tiny muted">${why}</div>${L2.map(
          t =>
            `<div class="flex small prow"><span>${esc(tabName(t))}</span>${sel(
              "",
              mine.map(o => [o.id, itemName(o)]),
              "",
              'class="abil-in" data-in="' + act + '" style="width:auto"'
            )}<button class="sm" data-a="${act}" data-t="${esc(TAB_ID(t))}" title="${lab} (${c} AP)">${lab}</button></div>`
        ).join("")}`
      : "";
  h += row(P, "placeItem", "Place", "Evasion Disabled: an Item can be Placed on them (Equipped if it is Wearable)");
  h += row(G, "giveItem", "Give", "Allies here: Give an Item into their Inventory");
  return h ? `<div class="ppile">${h}</div>` : "";
}
// the Take button: 1 AP in battle (a Neutral Action); Double for a Hidden Item
function takeAct(tid, id) {
  const t = tabOf(tid),
    o = t && (t.items || []).find(x => x.id === id);
  if (!t || !o || !(defeatedNow(t) || (!isAlly(t, ST) && evaOff(t)))) return;
  if (ST.cur.inBattle && neutralOff(ST)) return note(neutralOff(ST) + ".");
  const b = takeBlock(t, o);
  if (b) return note(b);
  const c = takeCost(o);
  if (c && ST.cur.ap < c) return note("Taking " + (o.hidden ? "a Hidden item" : "an item") + " costs " + c + " AP.");
  if (c) ST.cur.ap = Math.max(0, ST.cur.ap - neutralAP(ST, c)[0]);
  delete o.hidden;
  log(
    "Took " + itemName(o),
    takeItem(t, ST, o, (defeatedNow(t) ? "Defeated" : "Evasion Disabled") + (c ? ", " + c + " AP" : ""))
  );
}
// Place (an Opponent with Evasion Disabled: Equipped if Wearable) or Give (an Ally: into their Inventory): 1 AP in battle
function handAct(kind, tid, id) {
  const t = tabOf(tid),
    o = (ST.items || []).find(x => x.id === id);
  if (!t || !o) return;
  if (kind === "place" ? isAlly(t, ST) || !evaOff(t) : !isAlly(t, ST)) return;
  if (ST.cur.inBattle && neutralOff(ST)) return note(neutralOff(ST) + ".");
  const b = takeBlock(ST, o);
  if (b) return note(b);
  const c = ST.cur.inBattle ? 1 : 0;
  if (c && ST.cur.ap < c) return note((kind === "place" ? "Placing" : "Giving") + " an item costs " + c + " AP.");
  if (c) ST.cur.ap = Math.max(0, ST.cur.ap - neutralAP(ST, c)[0]);
  takeItem(ST, t, o, kind === "place" ? "Placed" : "Given");
  const ip = BYKEY[o.key] && itemProps(BYKEY[o.key], o);
  if (kind === "place" && ip && ip.wear) {
    o.eq = true;
    itemEvent(t, o, "equip");
  }
  log(
    (kind === "place" ? "Placed " : "Gave ") + itemName(o),
    tabName(t) + (kind === "place" && o.eq ? " (Equipped: Wearable)" : "") + (c ? " · " + c + " AP" : "")
  );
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
