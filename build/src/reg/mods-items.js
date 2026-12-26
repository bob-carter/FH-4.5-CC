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
// a piece's own Extra Damage: a materialized one carries it (o.tierSet)
const AMMO_EPD = o => (((BYKEY[o.key] && tierOf(BYKEY[o.key], o, 1)) || [])[1] || {}).EPD || 2;
// Ammo is Equipped to one Weapon (o.load): what the Weapon with this id can fire
const ammoIn = (st, id) => ammoLoaded(st).filter(o => !o.load || o.load === id);
// the Extra Damage in the total from Ammo loaded in another Weapon than the one the Attack is made with
const ammoElsewhere = (st, id) =>
  ammoLoaded(st)
    .filter(o => o.load && o.load !== id && !tierGate(st, BYKEY[o.key], o))
    .reduce((a, o) => a + AMMO_EPD(o), 0);
const rollWeapon = st => (st.roll && st.roll.weapon && (st.items || []).find(o => o.id === st.roll.weapon)) || null;
let RELOAD_FIRED = null;
REG("Reload", {
  order: 30,
  always: {
    block(st) {
      if ((st.roll || {}).type !== "ATT") return;
      const w = rollWeapon(st);
      if (!w || !modOn(w, "Reload")) return;
      const A = ammoIn(st, w.id),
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
        A = w ? ammoIn(st, w.id).filter(o => !reloadHas(w, "One of a Kind") || isOwnerOf(st, o)) : [];
      if (!w || !A.length) return;
      RELOAD_FIRED = { w, a: A[0] };
      if (!k) return;
      st.temps.push({
        id: uid(),
        name: "Reload",
        src: itemName(w),
        mods: { EPD: AMMO_EPD(A[0]) * ammoShots(st, A[0]) * (2 ** k - 1) },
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

// ---- Deadly Shape (a Melee Weapon), the Doc of 2026-12-07: Flat, Edged or Pointed, each needing a Physical Status Effect the Weapon is
// capable of. The Attack carries p.ds (the Shape), p.dsW (the Weapon) and p.dsPD (the Attacker's PD). On Accept:
//   Flat     Damage Negation is ignored; a Mana Barrier Roll against it, won or lost, costs the PD more; most Clothing takes nothing
//   Edged    SP is ignored; Bleed / Severed are guaranteed on a Target without Damage Negation; each DN result wears the Weapon's OD down
//   Pointed  Damage past the SP goes on; Top 20%: the DN of what it hits is Disabled until fully Healed / Repaired; Bottom 20% against
//            anything with DN: the Weapon's OD goes to Zero
const DS_NEEDS = {
  Flat: ["Broken", "Concussed", "Knock Down"],
  Edged: ["Bleed", "Severed"],
  Pointed: ["Bleed"]
};
// the Physical Status Effects a Weapon is capable of (Weapon User: its chosen one; Item Proficiency: any)
function dsStats(st, o) {
  if (o.adPart) return [adStat(st, o.adPart)].filter(Boolean); // Armed & Dangerous: the limb's own
  if ((BYKEY[o.key] || {}).n !== "Weapon User") return [];
  const pf = ipState(st, o);
  if (pf.bad.has("Weapon User")) return [];
  return (pf.pro.has("Weapon User") ? PHYS_ST : o.pstat ? [o.pstat] : []).filter(
    n => n !== "Knock Down" || wpnTwoHanded(o)
  );
}
const dsAble = (st, o, s) => (DS_NEEDS[s] || []).some(n => dsStats(st, o).includes(n));
// the Shape at work: "" on a Ranged Weapon, or when the Weapon isn't capable of what the Shape needs
function dsShape(st, o) {
  const m = modOn(o, "Deadly Shape");
  return m && !m.disabled && m.shape && !wpnRanged(o) && dsAble(st, o, m.shape) ? m.shape : "";
}
// this Attack meets no Damage Negation: Flat, or Pointed in the Top 20%
const dsNoDN = p => !!p && (!!p.drill || p.ds === "Flat" || (p.ds === "Pointed" && !!p.top));
// the DN of a body part Disabled by a Pointed Weapon (cur.dnOffP); an Item's or Clothing piece's: dnOff on it
const dsPartOff = (st, part) => !!(st.cur.dnOffP || {})[part];
const dsPartOf = p => p._dsPart || (C.parts.some(x => x.n === p.part) ? p.part : "Main Body");
// wear on the attacker's Weapon (d: null = its OD to Zero)
function dsWear(p, d, why) {
  if (p.dsHot) return; // Super Heated: it never Falters
  const A = tabOf(p.fromId),
    o = A && (A.items || []).find(x => x.id === p.dsW);
  if (!o || idealOn(o, "Immortal")) return;
  if (o.adPart) {
    const t = why + ": " + adWear(A, o.adPart, d);
    A.log.unshift({ title: "Deadly Shape: " + p.ds, body: t, turn: A.cur.turn, t: Date.now() });
    p._dsTxt = (p._dsTxt ? p._dsTxt + " · " : "") + t;
    return;
  }
  const mx = itemProps(BYKEY[o.key], o).od | 0,
    was = o.od ?? mx;
  if (was <= 0) return;
  o.od = d == null ? 0 : Math.max(0, was - d);
  let t = why + ": " + itemName(o) + " OD " + was + " → " + o.od;
  if (o.od <= 0 && !o.broken) {
    o.broken = 1;
    itemEvent(A, o, "destroyed");
    if (o.eq && !isInteg(o)) {
      o.eq = false;
      itemEvent(A, o, "unequip");
    }
    t += " · Destroyed (unusable until repaired)";
  }
  A.log.unshift({ title: "Deadly Shape: " + p.ds, body: t, turn: A.cur.turn, t: Date.now() });
  p._dsTxt = (p._dsTxt ? p._dsTxt + " · " : "") + t;
}
// the Attack meets something with Damage Negation on ST ({o}: an Item or Clothing piece, {part}: a body part)
function dsMeet(p, x) {
  if (!p || !(p.ds || p.drill)) return;
  p._dsDN = 1;
  if (p.ds !== "Pointed" && !p.drill) return;
  if (p.top || p.drill) {
    if (x.o) x.o.dnOff = 1;
    else (ST.cur.dnOffP = ST.cur.dnOffP || {})[x.part] = 1;
    const t = (x.o ? itemName(x.o) : x.part) + "'s Damage Negation is Disabled";
    p._dsTxt = (p._dsTxt ? p._dsTxt + " · " : "") + t + (x.o ? " until fully Repaired" : " until fully Healed");
  } else if (p.bot) dsWear(p, null, "Bottom 20% against Damage Negation");
}
// Edged: a Damage Negation result wears the Weapon down by as much
const dsClash = (p, n) => {
  if (p && p.ds === "Edged" && n > 0) dsWear(p, n, "Damage Negation " + n);
};
// what the Shape did, for the Accept message (read once)
function dsText(p) {
  const t = p._dsTxt ? " · " + (p.ds ? "Deadly Shape (" + p.ds + ")" : "S.C.R.E.W") + ": " + p._dsTxt : "";
  delete p._dsTxt;
  return t;
}
// Flat: "Only the following Clothing can be Damaged": Protective Gear Helmets, Gas Mask, Atmospheric Diver Suit, Armor Pieces
const dsFlatHits = c =>
  c.layer === "Armor" ||
  /^(Gas Mask|Atmospheric Diver (Suit|Helmet)|Fire Proximity Helmet|Hazmat Helmet)/.test(c.name || "");
const dsFull = (st, o) =>
  o.parts
    ? Object.keys(o.parts).every(p => effCd(o, p) >= effMax(o, p))
    : (o.od ?? Infinity) >= (itemProps(BYKEY[o.key] || {}, o).od | 0);
REG("Deadly Shape", {
  order: 20,
  always: {
    send(st, P) {
      if (P.type !== "ATT" || P.textSpell) return;
      const w = (st.items || []).find(
        o =>
          itemActive(o) &&
          modOn(o, "Deadly Shape") &&
          (o.adPart ? adAtk(st, "ATT") === o.adPart : wpnOn(st, o, "ATT")) &&
          dsShape(st, o)
      );
      if (!w) return;
      P.ds = dsShape(st, w);
      P.dsW = w.id;
      if (P.ds === "Flat") P.dsPD = ATK_PD;
    },
    // Flat: "Any Attack against a Mana Barrier, regardless if it Successes or Fails, will add the PD of the Attacker to the Mana Cost"
    barrierResult(st, br, p) {
      if (!p || p.ds !== "Flat" || !(p.dsPD > 0) || !auto("barrierMana")) return;
      manaSpend(st, p.dsPD);
      LAST_BAR_COST += p.dsPD;
      return { win: br.win, txt: (br.txt || "") + " · Deadly Shape (Flat): the Barrier costs " + p.dsPD + " more" };
    },
    // Pointed: "This Effect is Removed upon the Body Part or Item being Fully Healed or Repaired"
    sync(st) {
      const D = st.cur.dnOffP;
      if (D) {
        const c = computeFor(st);
        Object.keys(D).forEach(p => {
          if (!c.parts.some(x => x.n === p) || c.hpOf(p) >= c.maxOf(p)) delete D[p];
        });
        if (!Object.keys(D).length) delete st.cur.dnOffP;
      }
      (st.items || []).concat(st.clothes || []).forEach(o => {
        if (o.dnOff && dsFull(st, o)) delete o.dnOff;
      });
    }
  }
});
// Weapon Alteration: what the Weapon becomes. Melee: a Shape with a Status Effect it needs ("Shape|Status"), or none; Ranged: Reload with
// the Limitations ticked (roll.waLim), or none
const waWeapon = o => !!o && !o.parts && (BYKEY[o.key] || {}).n === "Weapon User";
function waOpts(o) {
  if (!waWeapon(o)) return [["", "— choose a Weapon first —"]];
  if (wpnRanged(o))
    return [["reload", "Reload (the Limitations ticked)"]].concat(modOn(o, "Reload") ? [["-", "Remove Reload"]] : []);
  const L = [];
  Object.entries(DS_NEEDS).forEach(([s, N]) =>
    N.filter(n => n !== "Knock Down" || wpnTwoHanded(o)).forEach(n =>
      L.push([s + "|" + n, "Deadly Shape: " + s + " (" + n + ")"])
    )
  );
  return L.concat(modOn(o, "Deadly Shape") ? [["-", "Remove Deadly Shape"]] : []);
}
const waPick = o => {
  const L = waOpts(o).map(x => x[0]);
  return L.includes(ST.roll.itemOpt) ? ST.roll.itemOpt : L[0];
};
REG("Weapon Alteration", {
  order: 20,
  spellOk: () => {
    const { o } = pickItem();
    if (!waWeapon(o)) return "choose a Weapon";
    if (waPick(o) === "reload" && !Object.values(ST.roll.waLim || {}).some(Boolean))
      return "tick at least one Limitation";
    return "";
  },
  rollUI(st, o, rtype, ts) {
    if (!ts || ts.name !== "Weapon Alteration") return "";
    const w = pickItem().o;
    if (!waWeapon(w) || waPick(w) !== "reload") return "";
    const L = st.roll.waLim || {};
    return `<div style="flex-basis:100%"><label>Limitations</label><div class="flex small" style="flex-wrap:wrap;gap:4px 10px">${RELOAD_LIM.map((n, k) => chk("roll.waLim." + k, !!L[k], n)).join("")}</div></div>`;
  },
  spell: () => {
    const { o } = pickItem();
    if (!waWeapon(o)) return "choose a Weapon";
    const v = waPick(o),
      mod = wpnRanged(o) ? "Reload" : "Deadly Shape";
    if (v === "-") {
      formChange(o, mod, null);
      return itemName(o) + ": " + mod + " removed until the End of Battle";
    }
    if (v === "reload") {
      const lim = {};
      RELOAD_LIM.forEach((n, k) => {
        if ((ST.roll.waLim || {})[k]) lim[k] = 1;
      });
      formChange(o, "Reload", { lim });
      return itemName(o) + ": Reload (" + RELOAD_LIM.filter((n, k) => lim[k]).join(", ") + ") until the End of Battle";
    }
    const [shape, stat] = v.split("|");
    formChange(o, "Deadly Shape", { shape });
    if (o.pstatWas == null) o.pstatWas = o.pstat || "";
    o.pstat = stat;
    return itemName(o) + ": " + shape + ", capable of " + stat + ", until the End of Battle";
  }
});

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
  if (hasName(st, "Super Giant") && sizeOf(o) !== "Enlarged") return 0; // "The Weight of All Non-Enlarged Items will not affect them"
  if (!sizeUnsuit(st, o) || modOn(o, "Size Matters").sameW) return 1;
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
  if (sizeRestraint(o)) {
    if (giantOver(A, T)) return "A Super Giant can't use Restraint Pacification Equipment on " + tabName(T);
    if (isMini(T) && !isMini(A) && sizeOf(o) !== "Shrunken")
      return tabName(T) + " is a Super Mini: immune to Restraints that aren't Shrunken";
  }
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
      const sd = sizeItemDeny(st, o);
      if (sd) return sd;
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
