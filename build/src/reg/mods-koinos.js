// ======================= TSUKUMOGAMI, phase 4: Koinos Kosmos Mastery, Endow and Gift ==============
// (ITEM-MODS-PROPOSAL.md; the readings are user rulings 2026-10-31).
// Mastery: an equipped item whose Soul the wearer has themselves (or anyone, with the item's Divine Knowledge) improves it.
// Endow: an equipped item lends its Soul (the Tsukumogami MOD grants it) with small differences; not to someone who has it.
// Gift: from anywhere in the inventory (not dropped) while toggled On (1 AP in battle); lends the Soul like Endow.
const koinosWorn = st =>
  (st.items || []).filter(itemActive).concat(st.simpleCloth ? [] : (st.clothes || []).filter(c => c.eq !== false));
function masteryItem(st, n) {
  if (!st || !st.chars) return null;
  return (
    koinosWorn(st).find(o => tsukuHas(o, n, "Mastery") && (recOf(st, n) || blessedHas(o, "Divine Knowledge"))) || null
  );
}
// Refined Gold improves every Soul Characteristic the character has: the Koinos Kosmos half of its table is the Mastery table
const masteryOn = (st, n) => !!masteryItem(st, n) || refinedHas(st, n);
// Endow Battle Dancer: the item must be equipped to the Legs to lend it
const koinosGrantOK = (o, n, mode) => !(mode === "Endow" && n === "Battle Dancer" && !/Leg/.test(o.slot || ""));
function endowItem(st, n) {
  if (!st || !st.chars || recOf(st, n)) return null;
  return koinosWorn(st).find(o => tsukuHas(o, n, "Endow") && koinosGrantOK(o, n, "Endow")) || null;
}
const endowOn = (st, n) => !!endowItem(st, n);
// a Soul's record: the character's own, or the item's (Endow / Bestow / Gift lend it; its tier is picked on the item)
function soulRec(st, n) {
  const o = recOf(st, n);
  if (o || !st || !st.items) return o || null;
  const L = st.items
    .filter(x => !x.dropped)
    .map(x => [x, itemActive(x)])
    .concat((st.simpleCloth ? [] : st.clothes || []).map(c => [c, c.eq !== false]));
  for (const [it, worn] of L)
    for (const s of tsukuSouls(it)) {
      if (s.n !== n || !["Bestow", "Endow", "Gift"].includes(s.mode)) continue;
      if (s.mode === "Gift" ? !(s.second ? s.m.giftOn2 : s.m.giftOn) : !worn) continue;
      return { key: s.key, on: true, k: {}, c: {}, tier: s.m[s.second ? "soul2Tier" : "soulTier"] | 0 };
    }
  return null;
}
// Sharpshooter: Spells limited to Near (Mastery and Endow lift it); Physical reach (Endow on a weapon: that weapon only)
const spellsNearOn = st =>
  !!regRule(st, "spellsNear") && !masteryOn(st, "Sharpshooter") && !endowOn(st, "Sharpshooter");
function anyRangeOn(st) {
  if (!regRule(st, "anyRange")) return false;
  const o = endowItem(st, "Sharpshooter");
  return !o || !itemIs(o, "weapon") || rollWeapon(st) === o;
}
// Righteous / Tainted: Branded Blessings / Curses whose body part has HP (brandSync)
const brandCount = (st, b) =>
  (st.bc || []).filter(x => BYKEY[x.key] && BYKEY[x.key].b === b && x.branded && !x.dis).length;
// Polemokinesis Endow: every Spell Tier, no penalties or bonuses (one penalty each, as far as damage and cost go; no MM bonus)
const pkEndowRec = () => ({
  key: (DB.entries.find(e => e.n === "Polemokinesis" && e.b === "Soul") || {}).key,
  adv: { t: Object.fromEntries(PK_TIERS.map(([n]) => [n, { roll: true }])) }
});
// Hard Worker Endow: half their Traits (rounded down) must be turned off
function hwEndowWarn(st) {
  if (!endowOn(st, "Hard Worker")) return "";
  const L = st.traits.filter(o => BYKEY[o.key]),
    need = fl(L.length / 2),
    off = L.filter(o => o.on === false).length;
  return off < need
    ? "Endowed Hard Worker: turn off " + need + " of your " + L.length + " Traits (" + off + " off now)."
    : "";
}
// Early Sacrifice Exchange Mastery: changing the exchange in battle costs 2 AP (module memory, not saved state)
const EARLY_SAC = new WeakMap();
REG("Koinos Kosmos", {
  order: 30,
  always: {
    mods(st) {
      const L = [];
      const ap = (k, v, s) => L.push([k, v, s]);
      // Mastery
      if (masteryOn(st, "Dedicated Warrior")) {
        const n = st.traits.filter(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].b === "Physical").length;
        if (n) ap("BPD", 2 * n, "Dedicated Warrior (Mastery): +2 per Physical Trait");
      }
      if (masteryOn(st, "Chosen Discipline")) ap("AP", 1, "Chosen Discipline (Mastery): +2 AP in all");
      if ((masteryOn(st, "Shinobi No Jutsu") || endowOn(st, "Shinobi No Jutsu")) && hasName(st, "Shinobi No Jutsu"))
        ["ATT", "GRA"].forEach(k =>
          ap(k, 20, "Shinobi No Jutsu (" + (endowOn(st, "Shinobi No Jutsu") ? "Endow" : "Mastery") + "): no −20")
        );
      if (masteryOn(st, "Inked")) {
        const o = recOf(st, "Inked"),
          tat = o ? advOf(o, BYKEY[o.key]).tat || {} : {};
        for (const loc in tat) if (tat[loc]) ap(tat[loc], 2, "Inked (Mastery): " + loc + " tattoo doubled");
      }
      const bl = brandCount(st, "Blessing"),
        cu = brandCount(st, "Curse");
      if (bl && masteryOn(st, "Righteous"))
        ["OFF", "REACT"].forEach(k => ap(k, bl, "Righteous (Mastery): −1 per Branded Blessing"));
      if (bl && endowOn(st, "Righteous"))
        ["OFF", "REACT"].forEach(k => ap(k, -4 * bl, "Righteous (Endow): −4 per Branded Blessing"));
      if (cu && masteryOn(st, "Tainted")) ap("CUR", 2 * cu, "Tainted (Mastery): +4 per Branded Curse");
      if (masteryOn(st, "Otherworldly Entity")) {
        const o = recOf(st, "Otherworldly Entity");
        if (o && (o.c || {})["Entity summoned (rolls & damage ½, AP ½)"])
          ["OFF*", "REACT*"].forEach(k => ap(k, 2, "Otherworldly Entity (Mastery): rolls not halved"));
      }
      // Popularity Contest: Mastery has no 0 SP penalty (lifted below); Endow gives it from half the SP down
      if (endowOn(st, "Popularity Contest")) {
        const mx = st.cur._spMax | 0;
        if (mx && (st.cur.sp | 0) > 0 && (st.cur.sp | 0) <= fl(mx / 2))
          ["ATT", "LEW", "GRA", "VIO", "CUR", "EVA", "ESC", "STR", "RES", "SHD", "BAR"].forEach(k =>
            ap(k, -mx, "Popularity Contest (Endow): SP at half or lower")
          );
      }
      if (masteryOn(st, "Popularity Contest")) {
        const mx = st.cur._spMax | 0;
        if ((st.cur.sp | 0) <= 0 && mx)
          ["ATT", "LEW", "GRA", "VIO", "CUR", "EVA", "ESC", "STR", "RES", "SHD", "BAR"].forEach(k =>
            ap(k, mx, "Popularity Contest (Mastery): no 0 SP penalty")
          );
      }
      return L;
    },
    // Vitality / Clothing Powered Mastery: their dice never go below d25
    dice(st, D, C0) {
      const F = (C0 && C0.flags) || {};
      const m =
        (F.dice === "HP" && masteryOn(st, "Vitality Powered")) ||
        (F.dice === "CD" && masteryOn(st, "Clothing Powered"));
      // Mana Powered (Refined Gold): Dice Size cannot fall below 25, every roll its Mana sets
      if (F.dice === "MM" && refinedHas(st, "Mana Powered")) for (const r in D) if (D[r] && D[r] < 25) D[r] = 25;
      if (m)
        ["ATT", "GRA", "EVA", "ESC", "STR"].forEach(r => {
          if (D[r] && D[r] < 25) D[r] = 25;
        });
    },
    // Hard Worker Mastery: EP gain doubled
    epGain(st, n) {
      return masteryOn(st, "Hard Worker") ? n * 2 : n;
    },
    sync(st) {
      // Early Sacrifice Exchange Mastery: the exchange can change in battle for 2 AP
      if (st.lvl && st.lvl.sac) {
        const s = JSON.stringify(st.lvl.sac[1] || {}),
          was = EARLY_SAC.get(st);
        EARLY_SAC.set(st, s);
        if (
          was !== undefined &&
          was !== s &&
          inBattle() &&
          masteryOn(st, "Early Sacrifice Exchange") &&
          auto("abilityCost")
        )
          st.cur.ap = Math.max(0, st.cur.ap - 2);
      }
      // Gift Minion Recruitment: its Minions disappear for good once the Soul is gone (toggled Off, destroyed, out of the inventory)
      const mine = TABS.filter(t => t.cur && t.cur.minionOf === TAB_ID(st) && t.cur.minionGift);
      if (mine.length && !hasName(st, "Minion Recruitment")) mine.forEach(removeTab);
    },
    // Toxicology Endow: 3 uses, refilled after each battle
    battleEnd(st) {
      if (endowOn(st, "Toxicology")) trk(st).tox = 3;
    },
    // the extra buttons Mastery gives (on the Trackers card)
    trackerUI(st) {
      let h = "";
      if (masteryOn(st, "Apothecary") && inBattle())
        h += `<button class="sm" data-a="koVial" title="Apothecary (Mastery)">Refill a Vial (2 AP)</button>`;
      if (masteryOn(st, "Talisman User"))
        h += `<select id="koTal" style="width:auto">${TAL_T.map(t => `<option>${t}</option>`).join("")}</select><button class="sm" data-a="koTal" title="Talisman User (Mastery): half the tier's max, rounded up; uses up their turn">Refill Talismans (their turn)</button>`;
      if (masteryOn(st, "Style Is Substance") && st.cur.trend) {
        const u = st.cur.trendRe || {};
        [
          ["max", "Outfit"],
          ["style", "Flavor"],
          ["cd", "Weight"]
        ].forEach(([k, l]) => {
          if (!u[k])
            h += `<button class="sm" data-a="koTrend" data-k="${k}" title="Style Is Substance (Mastery)">Reroll ${l}</button>`;
        });
      }
      return h;
    }
  },
  actions: {
    koVial() {
      const o = recOf(ST, "Apothecary") || {};
      const n = apoN(ST, 3, o.vialUp);
      if (trkGet(ST, "vials") >= n) return note("The Vials are full (" + n + ").");
      if (auto("abilityCost")) {
        if (ST.cur.ap < 2) return note("Needs 2 AP.");
        ST.cur.ap -= 2;
      }
      // the last Vial used up comes back with its Concoction; with none used yet, an empty Vial
      if (o.lastVial) vialMake(ST, o.lastVial);
      else trkAdd(ST, "vials", 1);
      log(
        "Apothecary (Mastery)",
        o.lastVial
          ? "Refilled a Vial: " + vialLabel(o.lastVial)
          : "Refilled a Vial (" + trkGet(ST, "vials") + "/" + n + ")"
      );
      commit();
    },
    koTal() {
      const t = ($("#koTal") || {}).value || "Minor",
        mx = talMax(ST, t),
        add = Math.min(Math.ceil(mx / 2), mx - trkGet(ST, "tal_" + t));
      trkAdd(ST, "tal_" + t, Math.max(0, add));
      if (auto("abilityCost")) ST.cur.ap = 0;
      log(
        "Talisman User (Mastery)",
        "+" +
          Math.max(0, add) +
          " " +
          t +
          " Talismans (" +
          trkGet(ST, "tal_" + t) +
          "/" +
          mx +
          ") · their turn is spent"
      );
      commit();
    },
    koTrend(el) {
      const k = el.dataset.k,
        t = ST.cur.trend;
      if (!t) return;
      if (k === "max") t.max = rnd(6);
      if (k === "style") t.style = STYLE16[rnd(16) - 1];
      if (k === "cd") t.cd = AW_CD[rnd(10) - 1];
      (ST.cur.trendRe = ST.cur.trendRe || {})[k] = 1;
      log("Style Is Substance (Mastery)", "Rerolled: ≤" + t.max + " pieces · " + t.style + " · ≤" + t.cd + " CD");
      commit();
    },
    // Gift: toggled On or Off for 1 AP in battle (the path is the Tsukumogami data on the item)
    giftToggle(el) {
      const m = getPath(el.dataset.b),
        k = el.dataset.k;
      if (!m) return;
      if (inBattle() && auto("abilityCost")) {
        if (ST.cur.ap < 1) return note("Needs 1 AP.");
        ST.cur.ap -= 1;
      }
      m[k] = !m[k];
      log("Gift", (m[k] ? "On" : "Off") + (inBattle() ? " (1 AP)" : ""));
      commit();
    }
  }
});
// Mastery and Endow on existing records
// Habitual Defense: Mastery doubles the armor's Damage Negation; Endow keeps the Armor weight and drops the destroyed-armor ×2
{
  const R = REGS["Habitual Defense"],
    dn = R.armorDN,
    dm = R.damaged;
  R.armorDN = function (st, o, d) {
    const v = dn.apply(this, arguments);
    return v && masteryOn(st, "Habitual Defense") ? v * 2 : v;
  };
  R.damaged = function (st, o, r) {
    return endowOn(st, "Habitual Defense") ? r : dm.apply(this, arguments);
  };
}
// Battle Dancer Mastery: a bottom-20% Leg Attack no longer gets the Leg caught
{
  const R = REGS["Battle Dancer"],
    ms = R.missed;
  R.missed = function (A) {
    return masteryOn(A, "Battle Dancer") ? undefined : ms.apply(this, arguments);
  };
}
