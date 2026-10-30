// ======================= REGISTRY: ITEMS (Item registry plan, phases 1–6, and follow-ups) =======================
// One record per Item, like the other books. Item records run once per equipped copy (o = that copy); Pacification
// Equipment placed on someone runs its `applied` slots on the wearer. Slots only Items have:
//   item: {weapon, shield, mode, found}  what the shared code asks about an Item (instead of its name)
//   proficiency: [proficient, skill issue]  its row in Item Proficiency (advanced.js IP_CATS is filled from these)
//   use: {cost, consume, run(st, o, i)}  an Active Item's Use button;  equip / unequip / dropped (st, o): state changes
//   itemUI (st, o, i): extra controls on its card and in the Items widget;  applied: {slot(wearer, r, placer, …)}
REG("Medical Mending", {
  proficiency: [
    "Medical Supplies they apply also restore 5% of the recipient's Max Total HP to that body part (Main Body for Pills).",
    "Medical Supplies they apply inflict True Damage equal to 5% of the recipient's Max Total HP instead."
  ]
});
// Roller Skates: not with Footwear or Jet Boots; hit by an Attack after an Evasion Roll in the bottom 20%: Knock Down
REG("Roller Skates", {
  order: 30,
  equipBlock(st) {
    return itemsNamed(st, "Footwear").length || itemsNamed(st, "Jet Boots").length
      ? "Roller Skates can't be worn with Footwear or Jet Boots"
      : "";
  },
  struck(T, o, A, p, dealt) {
    if (p.type !== "ATT" || !p.evaBot || immuneTo(T, "Knock Down") || T.status.some(s => s.name === "Knock Down"))
      return;
    T.status.push({ name: "Knock Down", turns: (STATUS["Knock Down"] || {}).turns ?? null });
    statusHook(T, "Knock Down");
    return "Roller Skates: a bottom-20% Evasion and hit: Knock Down";
  }
});
// a Shield takes a hit (a won Shield Roll, or Block redirecting to it): its Damage Negation dice (Weight × 12; Fulgur bypasses it) come off,
// the rest wears its OD down (Attacks and Spells only), its limb takes a quarter, and past its OD it breaks but still protects
// its Damage Negation die (Weight × 12; Item Proficiency doubles or halves it)
function shieldDie(o) {
  const ip = itemProps(BYKEY[o.key], o),
    pf = ipState(ST);
  let dnD = ip.dn | 0;
  if (pf.pro.has("Shield Bearer")) dnD *= 2;
  if (pf.bad.has("Shield Bearer")) dnD = fl(dnD / 2);
  return dnD;
}
function shieldTake(o, p) {
  const ip = itemProps(BYKEY[o.key], o);
  const dnD = shieldDie(o);
  // Shield Mastery: an attacker's roll in the bottom 20% does no damage to the Shield
  if (hasName(ST, "Shield Mastery") && (p.bot || pctOf(p) <= 0.2))
    return "blocked with " + itemName(o) + " (Shield Mastery: their bottom-20% roll does no damage)";
  const fulgur = (p.imbue || []).some(n => /^Fulgur/.test(n));
  const dn = dnD && !fulgur && dnOn() ? dnRoll("shield", dnD) : 0,
    d = Math.max(0, (p.dmg | 0) - dn),
    out = [];
  dnNote(itemName(o), Math.min(dn, p.dmg | 0));
  if (dn) out.push("Damage Negation d" + dnD + " = " + dn + dnTag("shield"));
  if (fulgur && dnD) out.push("Fulgur bypasses its Damage Negation");
  if (d > 0 && (p.type === "ATT" || p.type === "SPELL")) {
    const mx = ip.od || 0,
      cur = o.od ?? mx,
      idl = idealItemHit(o, d, p); // Tsukumogami · Ideal (reg/mods-tsuku.js)
    if (idl.txt) out.push(idl.txt);
    o.od = Math.max(0, cur - idl.d);
    out.push("Shield OD " + cur + " → " + o.od);
    if (mx && o.od <= 0) {
      ST.items.splice(ST.items.indexOf(o), 1);
      out.push("the Shield breaks (it still protects this time)");
    }
  }
  // the limb takes a quarter (Fulgur: the full damage); on an Arm, Lower Arm Armor absorbs it instead (and the Shield stays held)
  const c = computeFor(ST);
  if (!o.slot) heldAssign(ST, o, c);
  const limb =
      slotParts(o.slot).find(x => c.parts.some(q => q.n === x)) || (c.parts.find(x => /Arm/.test(x.n)) || {}).n,
    q = fulgur ? d : fl(d / 4);
  const lap = limb && /Arm/.test(limb) ? (/Left/.test(limb) ? "L" : "R") + " Lower Arm" : "",
    arm =
      lap && !ST.simpleCloth
        ? (ST.clothes || []).find(x => x.eq !== false && x.layer === "Armor" && x.parts[lap] && effCd(x, lap) > 0)
        : null;
  if (arm && q > 0) {
    const was = effCd(arm, lap);
    arm.parts[lap].cd = Math.max(0, was - q);
    out.push(
      arm.name + " (" + lap + ") absorbs " + q + (fulgur ? "" : " (¼)") + ": CD " + was + " → " + arm.parts[lap].cd
    );
  } else if (limb && q > 0) {
    ST.hp[limb] = Math.max(0, c.hpOf(limb) - q);
    out.push(limb + " −" + q + (fulgur ? " (Fulgur: full damage)" : " (¼)"));
    if (c.hpOf(limb) - q <= 0 && ST.items.includes(o)) {
      o.dropped = true;
      o.eq = false;
      itemEvent(ST, o, "dropped");
      out.push("the Shield is dropped");
    }
  }
  return "blocked with " + itemName(o) + (out.length ? ": " + out.join(", ") : "");
}
// the Shield that meets a roll: the one held on the body part it aims at, else the first
const shieldFor = p => {
  const L = ST.items.filter(x => itemActive(x) && itemIs(x, "shield") && heldReady(x));
  return L.find(x => slotParts(x.slot).includes(p && p.part)) || L[0];
};
REG("Shield Bearer", {
  order: 5,
  // equipped, it adds the Shield roll (d100) to the roll types; Block can send a hit to it (blockTake)
  item: {
    shield: 1,
    blockTake: (o, p) => shieldTake(o, p),
    blockDie: (o, p) =>
      (p.imbue || []).some(n => /^Fulgur/.test(n)) || (hasName(ST, "Shield Mastery") && (p.bot || pctOf(p) <= 0.2))
        ? 0
        : shieldDie(o)
  },
  proficiency: ["Shield Damage Negation is doubled.", "Shield Damage Negation is halved (rounded down)."],
  // against any Offensive Roll (not Rune Trap / Devious Trap): a Shield Roll (d100). Won, the Shield takes the hit (shieldTake)
  // once per attack (p.tried)
  reaction: {
    has: () => ST.items.some(o => o.eq && !o.dropped && itemIs(o, "shield") && heldReady(o)),
    when: p =>
      (OFFR.includes(p.type) || p.type === "SPELL") &&
      !["Rune Trap", "Devious Trap"].includes(p.sr) &&
      !(p.pierce && p.pierce.length) &&
      !(p.tried || []).some(x => /^Shield/.test(x)),
    roll: "SHD",
    label: "Shield (d100)",
    win: p => {
      const o = shieldFor(p);
      return o ? shieldTake(o, p) : "";
    }
  }
});
REG("Something of Note", {
  // its owner picks how it is equipped (Held / Wearable / Insertable, sonControls); a worn one shows up as a linked
  // clothing piece (sonSync); Scavenge hands out found things as one
  item: { mode: 1, found: "other" }
});
// Weapon User's Era / Effective Distance (t2: Melee · Antiquated, Modern, Energy, then Ranged ·): Antiquated +2 SP per Attack
// that deals damage, Modern ignores 5 Damage Negation, Energy +5 Attack (data); Ranged reaches any range, −10 against Near,
// and against Distant unless the Character has Sharpshooter, which instead gives +10 against Far and Distant. A copy counts
// when it is the Attack's weapon, or for "Unarmed / all EPD" (every equipped weapon adds its EPD then).
const wpnOn = (st, o, key) =>
  key === "ATT" && !st.roll.type.startsWith("SPELL:") && (!st.roll.weapon || st.roll.weapon === o.id);
const wpnEra = o => ["Antiquated", "Modern", "Energy"][(o.tier2 | 0) % 3],
  wpnRanged = o => (o.tier2 | 0) >= 3;
// a Weapon's chosen Physical Status Effect (Knock Down needs a Two-Handed one); proficient: any; skill issue: none
const wpnTwoHanded = o => /^Two-Handed/.test((tierOf(BYKEY[o.key], o, 1) || [""])[0] || "");
REG("Weapon User", {
  order: 30,
  itemUI: (st, o, i) =>
    `<label class="inline">Status Effect ${sel(`items.${i}.pstat`, [["", "— none —"]].concat(PHYS_ST.filter(n => n !== "Knock Down" || wpnTwoHanded(o)).map(n => [n, n])), o.pstat || "", 'style="width:auto"')}</label>`,
  physStatus(st, o, L, key) {
    if (!o.eq || !wpnOn(st, o, key) || (st.roll.weapon && st.roll.weapon !== o.id)) return;
    const pf = ipState(st);
    if (pf.bad.has("Weapon User")) return;
    if (o.armory && !pf.pro.has("Weapon User")) return;
    const ok = n => n !== "Knock Down" || wpnTwoHanded(o);
    const L2 = (pf.pro.has("Weapon User") ? PHYS_ST : o.pstat ? [o.pstat] : []).filter(ok);
    return L.concat(L2.map(n => ({ n, src: itemName(o) })));
  },
  // equipped, it is a weapon for Attacks (EPD, the Weapon picker, Disposable Weapon); Scavenge's Dubious Weapon is one
  item: { weapon: 1, found: "weapon" },
  rangeOK(st, o, key) {
    return wpnOn(st, o, key) && wpnRanged(o);
  },
  rangeMod(st, o, v, key, T) {
    if (!wpnOn(st, o, key) || !wpnRanged(o)) return;
    const at = r => T.some(t => rangeBetween(st, t) === r),
      ss = regRule(st, "anyRange");
    if (at("Near")) return v - 10;
    if (at("Distant") && !ss) return v - 10;
    if (ss && (at("Far") || at("Distant"))) return v + 10;
  },
  send(st, o, P) {
    if (P.type !== "ATT" || !wpnOn(st, o, "ATT")) return;
    const era = wpnEra(o);
    if (era === "Modern") P.dnPierce = 5;
    if (era === "Antiquated" && !P.antiq) P.antiq = o.id;
  },
  landed(A, o, T, p, dealt) {
    if (p.antiq !== o.id || !(dealt > 0)) return;
    const mx = computeFor(A).stats.SP,
      b = A.cur.sp | 0;
    A.cur.sp = Math.min(mx, b + 2);
    return A.cur.sp > b ? "Antiquated weapon: +2 SP" : "";
  },
  proficiency: [
    "Weapons (including Armory Creation / White Armoury) can inflict any Physical Status Effect. Knock Down is still two-handed only.",
    "Weapons can't inflict any Physical Status Effects."
  ]
});
