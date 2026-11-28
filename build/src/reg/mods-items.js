// ======================= ITEM MODIFICATIONS, phase 2: Sentimental Memento, Magick Foci, Artifact of Power, Reload, Size Matters =====
// (ITEM-MODS-PROPOSAL.md). An item's original owner: o.owner is set to the character it came from when someone else takes it or picks
// it up (take.js, a pile); an item without one belongs to whoever has it. Magick Foci and Artifact of Power "Only affect the Original
// Owner"; a Sentimental Memento "can only be used by the Character themselves".
const modOn = (o, n) => (o && (o.mods || []).find(m => m && m.n === n && !m.supp)) || null; // m.supp: suppressed (itemModSync)
const isOwnerOf = (st, o) => !o.owner || o.owner === TAB_ID(st);
const ownMods = (st, n) => (st.items || []).filter(o => modOn(o, n) && isOwnerOf(st, o));

// ---- Sentimental Memento: nobody but its owner can equip it
REG("Sentimental Memento", {
  order: 30,
  always: {
    equipDeny(st, o) {
      return modOn(o, "Sentimental Memento") && !isOwnerOf(st, o)
        ? itemName(o) + " is a Sentimental Memento: only its owner can use it"
        : "";
    }
  }
});

// ---- Magick Foci: equipped, every Spell's Tier is one lower for its Mana cost (Minor: 0 Mana); owned but not equipped, one higher
// (Magnificent can't be cast). The cost only: the Spell works at its own Tier (user ruling 2026-10-30). tsMana and the Combat Spell
// costs (fociCost) read it.
function fociShift(st) {
  const L = ownMods(st, "Magick Foci");
  return !L.length ? 0 : L.some(itemActive) ? -1 : 1;
}
// the Tier its cost uses: a Tier name, "free" (Minor while equipped) or null (Magnificent while not: it can't be cast)
function fociTier(st, tier) {
  const f = fociShift(st);
  if (!f) return tier;
  const i = PK_NAMES.indexOf(tier) + f;
  return i < 0 ? "free" : i >= PK_NAMES.length ? null : PK_NAMES[i];
}
function fociCost(st, tier, tp, md, pens) {
  const t = fociTier(st, tier);
  return t === "free" ? 0 : pkCost(t || tier, tp, md, pens);
}
// the Tier of the Spell this roll casts ("" for no Spell)
function rollSpellTier(st) {
  const t = (st.roll && st.roll.type) || "";
  if (t.startsWith("SPELL:")) return t.slice(6);
  const ts = st === ST ? curTraitSpell() : null;
  return ts ? tsTier(ts) : "";
}
REG("Magick Foci", {
  order: 30,
  always: {
    block(st) {
      if (fociShift(st) > 0 && rollSpellTier(st) === "Magnificent")
        return ["Magick Foci", "A Magnificent Spell can't be cast while their Magick Foci isn't equipped"];
    }
  }
});

// ---- Artifact of Power: while equipped, Attack / Evasion / Grapple / Escape / Struggle stay d100 (F.artifact, engine.js). Lost (the
// original owner's Artifact unequipped, dropped, destroyed or taken; st.artAway keeps the id of one that left their inventory): Spells,
// Traits, Idios Kosmos Soul Characteristics and Level Up bonuses disabled, Offensive / Evasion / Escape / Struggle on d10 (engine.js).
// Magical Girl: 0 Mana doesn't revert her, losing it does; Full Mech / Power Armor: 0 Mana doesn't shut them down and rolls cost no
// battery Mana while it is equipped, losing it does; Mundane: the default MM / MR (and MM / MR Level Ups) while they own one, no Mana
// spending once it is lost.
const artifactItems = st => ownMods(st, "Artifact of Power");
const artifactOwned = st => artifactItems(st).length > 0 || (st.artAway || []).length > 0;
const artifactHeld = st => artifactItems(st).some(itemActive);
const artifactLost = st => artifactOwned(st) && !artifactHeld(st);
// an item leaving its original owner's inventory (taken, dropped on the ground): an Artifact is away until it comes back
function artifactLeaves(st, o) {
  if (modOn(o, "Artifact of Power") && isOwnerOf(st, o)) (st.artAway = st.artAway || []).push(o.id);
}
REG("Artifact of Power", {
  order: 30,
  always: {
    sync(st) {
      if (st.artAway) {
        st.artAway = st.artAway.filter(id => !(st.items || []).some(o => o.id === id));
        if (!st.artAway.length) delete st.artAway;
      }
      if (!artifactLost(st)) return;
      // the raw rule: Magical Girl Transformation (Idios Kosmos) is itself Disabled while the Artifact is lost (C2)
      if (regRuleRaw(st, "magicalGirl") && isTransformed(st)) formSwitch(st, "base", "Artifact of Power lost");
      if (mechFull(st)) {
        mechRec(st).tier = 0;
        mechSync(st, mechRec(st));
      }
      if (paPieces(st).length && !st.cur.paOff) st.cur.paOff = 1;
    },
    block(st) {
      if (artifactLost(st) && rollSpellTier(st))
        return ["Artifact of Power", "Spells are disabled while their Artifact of Power isn't equipped"];
    }
  }
});

// ---- Reload (a Ranged Weapon): each limitation picked doubles the Ammo's Extra Damage when it fires from this weapon (Ammo stays
// optional: user ruling 2026-10-30), and the limitation applies. RELOAD_LIM (itemmods.js) holds them in order.
const reloadHas = (w, n) => {
  const m = modOn(w, "Reload");
  return !!m && !!(m.lim || {})[RELOAD_LIM.indexOf(n)];
};
const reloadCount = w => {
  const m = modOn(w, "Reload");
  return m ? Object.values(m.lim || {}).filter(Boolean).length : 0;
};
const ammoLoaded = st => (st.items || []).filter(o => itemActive(o) && (BYKEY[o.key] || {}).n === "Special Ammo");
const AMMO_EPD = o => [2, 4, 8, 16, 32][o.tier | 0] || 2;
const rollWeapon = st => (st.roll && st.roll.weapon && (st.items || []).find(o => o.id === st.roll.weapon)) || null;
let RELOAD_FIRED = null;
REG("Reload", {
  order: 30,
  always: {
    block(st) {
      if ((st.roll || {}).type !== "ATT") return;
      const w = rollWeapon(st);
      if (!w || !modOn(w, "Reload")) return;
      const A = ammoLoaded(st),
        mine = A.filter(o => isOwnerOf(st, o));
      if (reloadHas(w, "Limited Attacks") && !A.length)
        return ["Reload: Limited Attacks", "Every Attack with " + itemName(w) + " must use Ammo"];
      if (reloadHas(w, "One of a Kind") && A.length && !mine.length)
        return ["Reload: One of a Kind", itemName(w) + " only fires Ammo they earned at creation or made themselves"];
      if (reloadHas(w, "Restricted Range")) {
        const T = rollTargets()[0];
        if (T && rangeBetween(st, T) === "Near")
          return ["Reload: Restricted Range", itemName(w) + " only makes Far or Distant Attacks"];
      }
      if (reloadHas(w, "Overheated") && wpnEra(w) === "Energy" && w.heat && w.heat.cool >= st.cur.turn)
        return ["Reload: Overheated", itemName(w) + " is cooling down (1 turn after 10 Ammo)"];
    },
    // the Ammo's Extra Damage doubled per limitation (×2, ×4, …), for this Attack
    preRoll(st) {
      RELOAD_FIRED = null;
      st.temps = st.temps.filter(t => t.name !== "Reload");
      if ((st.roll || {}).type !== "ATT") return;
      const w = rollWeapon(st),
        k = w ? reloadCount(w) : 0,
        A = ammoLoaded(st).filter(o => !reloadHas(w, "One of a Kind") || isOwnerOf(st, o));
      if (!w || !A.length) return;
      RELOAD_FIRED = { w, a: A[0] };
      if (!k) return;
      st.temps.push({
        id: uid(),
        name: "Reload",
        src: itemName(w),
        mods: { EPD: AMMO_EPD(A[0]) * (2 ** k - 1) },
        next: true
      });
      C = compute(st);
    },
    afterRoll(st) {
      const F = RELOAD_FIRED;
      RELOAD_FIRED = null;
      if (!F || (st.roll || {}).type !== "ATT") return;
      const w = F.w;
      // Overheated: an Energy weapon needs a turn to cool after 10 Ammo in a battle
      if (reloadHas(w, "Overheated") && wpnEra(w) === "Energy") {
        w.heat = w.heat || { n: 0, cool: 0 };
        if (++w.heat.n >= 10) {
          w.heat = { n: 0, cool: st.cur.turn + 1 };
          log("Reload: Overheated", itemName(w) + " used 10 Ammo: it cools down next turn");
        }
      }
      // Limited Ammo Capacity: a Modern weapon holds one Ammo, so the rest has to be loaded again
      if (reloadHas(w, "Limited Ammo Capacity") && wpnEra(w) === "Modern")
        ammoLoaded(st).forEach(o => {
          o.eq = false;
          itemEvent(st, o, "unequip");
        });
    },
    battleEnd(st) {
      (st.items || []).forEach(o => o.heat && delete o.heat);
    }
  }
});
// Slow Loader: equipping Ammo while an Antiquated weapon with it is held costs 1 AP more (actions.js, the equip AP)
const slowLoader = (st, o) =>
  (BYKEY[o.key] || {}).n === "Special Ammo" &&
  (st.items || []).some(w => itemActive(w) && w !== o && wpnEra(w) === "Antiquated" && reloadHas(w, "Slow Loader"));

// ---- Size Matters, on a character it doesn't suit (Enlarged: not Super Giant or under a Monumental Embiggen; Shrunken: not Super
// Mini or under a Monumental Miniaturize). Enlarged: can't be carried unequipped (it is dropped), held only with every limb free,
// Weight ×5 while equipped, each use of a Consumable takes 5 of its uses (user ruling 2026-10-30), Pacification Equipment only on Super Giant
// characters; Super Mini characters can't equip it. Shrunken: rolls with it halved, Weight Feathery, it can't be aimed at, a Consumable
// used once, Pacification Equipment only on Super Mini characters; Super Giant characters can't equip it. Shrunken on anyone: no
// body-part targeting penalty for Offensive Rolls made with it.
const sizeOf = o => (modOn(o, "Size Matters") || {}).size || "";
const hShift = st => {
  const e = fxFlag(st, "heightShift");
  return (e && e.flags && e.flags.heightShift) | 0;
};
const sizeGiant = st => hasName(st, "Super Giant") || hShift(st) >= 4;
const sizeMini = st => hasName(st, "Super Mini") || hShift(st) <= -4;
const sizeUnsuit = (st, o) => {
  const s = sizeOf(o);
  return s === "Enlarged" ? !sizeGiant(st) : s === "Shrunken" ? !sizeMini(st) : false;
};
// the carried weight factor (engine.js, next to greedX)
function sizeWeightX(st, o) {
  if (!sizeUnsuit(st, o)) return 1;
  return sizeOf(o) === "Shrunken" ? 0 : o.eq ? 5 : 1;
}
// a Consumable's uses (reg/item-expendables.js usesOf): Shrunken, only one
function sizeUses(st, o, n) {
  return st && sizeUnsuit(st, o) && sizeOf(o) === "Shrunken" ? 1 : n;
}
// the uses one use takes (spendUse): Enlarged, 5
const sizeUseCost = (st, o) => (st && sizeUnsuit(st, o) && sizeOf(o) === "Enlarged" ? 5 : 1);
// Pacification Equipment from an unsuitable Size Matters item only works on a Super Giant / Super Mini target (advanced2.js pePlaceOn)
function sizePEBlock(A, T, o) {
  if (!sizeUnsuit(A, o)) return "";
  const big = sizeOf(o) === "Enlarged";
  if (big ? sizeGiant(T) : sizeMini(T)) return "";
  return (
    itemName(o) + " (" + sizeOf(o) + ") can only be used on " + (big ? "Super Giant" : "Super Mini") + " characters"
  );
}
const sizeNoAim = (st, o) => sizeOf(o) === "Shrunken" && sizeUnsuit(st, o);
const heldEnlarged = st =>
  (st.items || []).find(o => itemActive(o) && isHeldItem(o) && sizeOf(o) === "Enlarged" && sizeUnsuit(st, o));
REG("Size Matters", {
  order: 30,
  always: {
    equipDeny(st, o) {
      const s = sizeOf(o);
      if (s === "Enlarged" && hasName(st, "Super Mini")) return "A Super Mini character can't equip an Enlarged item";
      if (s === "Shrunken" && hasName(st, "Super Giant")) return "A Super Giant character can't equip a Shrunken item";
      // held Enlarged on an unsuitable character: every limb, so nothing else is held with it
      if (isHeldItem(o)) {
        const big = heldEnlarged(st);
        if (big && big !== o) return itemName(big) + " (Enlarged) needs every limb to hold";
        if (s === "Enlarged" && sizeUnsuit(st, o) && heldNow(st).some(x => x !== o))
          return itemName(o) + " (Enlarged) needs every limb free to hold";
      }
      return "";
    },
    // an unsuitable Enlarged item can't be carried unequipped: it is dropped
    sync(st) {
      (st.items || []).forEach(o => {
        if (sizeOf(o) === "Enlarged" && sizeUnsuit(st, o) && !o.eq && !o.dropped && !o.stored)
          log(
            "Size Matters",
            itemName(o) + " is too big to carry unequipped: dropped" + itemDrop(st, o, "too big to carry")
          );
      });
    },
    // rolls with an unsuitable Shrunken item are halved (Rounded Down)
    raw(st, raw) {
      const w = rollWeapon(st);
      if (w && sizeOf(w) === "Shrunken" && sizeUnsuit(st, w)) return [fl(raw / 2), "Size Matters: Shrunken item ÷2"];
    },
    // a Shrunken item ignores the Offensive Roll penalty for targeting body parts (st is the target here; ST the roller)
    targetPen(st, v) {
      const w = rollWeapon(ST);
      return w && sizeOf(w) === "Shrunken" && v < 0 ? 0 : v;
    }
  }
});
