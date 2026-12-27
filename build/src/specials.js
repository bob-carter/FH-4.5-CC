// ======================= SPECIAL ROLLS & REACTIONS =======================
// SR: Characteristics / Traits that are rolls of their own ("SR:<name>" in the Roll type list) or that change how a Magic
// Trait Spell resolves (spell:1). Fields: roll (or rolls to choose from), cost {AP,SP}, noAP, once, ok() → reason,
// part / zone (forced target), noPartPen, aoe ("near" = everyone Near, "nearOpp" = Near opponents), anyRange,
// def (the target's defence chain, [] = can't be defended), dmg(ctx {tier, sdF, top, raw, dice}) → damage, noDmg, trueDmg, land(p) → text
// (runs on Accept with ST = the target), replace (skip the normal Accept effect), ui() → extra inputs, info() → data sent along,
// avail() → true when anyone may make the roll without owning the entry.
const PK_BASE = n => (PK_TIERS.find(t => t[0] === n) || PK_TIERS[0])[1];
// an item held in the Mouth (Mouthful: slot "Head (Mouthful)") also blocks voice actions
const mouthItem = st => (st.items || []).some(o => o.eq && !o.dropped && o.slot === "Head (Mouthful)");
// in a Magical Bond (Wordless Connection, reg/telepathy.js) the words go mind to mind
const voiceBlock = () =>
  telepathic(ST)
    ? ""
    : fxFlag(ST, "silenced")
      ? "Silenced"
      : noEvil(ST, "Hearing")
        ? "No Hearing (Shan: No Evil)"
        : (ST.pen.Oral | 0) > 0
          ? "Mouth is penetrated"
          : mouthItem(ST)
            ? "An item is held in their Mouth"
            : gagged(ST)
              ? "Gagged (" + gagged(ST) + ")"
              : animalBabble();
const SR = {};
// Chi Block pressure points (Seal): body part → disabled action
const CHI = {
  Head: { txt: "Resistance Rolls", dis: ["RES"] },
  Shoulders: { txt: "SP Recovery", flags: { noSPRec: 1 } },
  Chest: { txt: "Struggle Rolls", dis: ["STR"] },
  Stomach: { txt: "HP Recovery", flags: { noHeal: 1 } },
  Genitalia: { txt: "Mana Recovery", flags: { noMR: 1 } },
  Ass: { txt: "Lewd Rolls", dis: ["LEW"] },
  Hips: { txt: "Violate Rolls", dis: ["VIO"] },
  Leg: { txt: "Evasion Rolls", dis: ["EVA"] },
  Wings: { txt: "Airborne (Wings only)", flags: { noFly: 1 } },
  // these points stop that Body Part making Any Actions (flags.chiPart, the Chi Block record's block)
  Arm: { txt: "Actions with that Arm", part: /Arm/ },
  Tail: { txt: "Actions with that Tail", part: /Tail/ },
  "Long Tongue": { txt: "Actions with the Tongue", part: /Tongue/ },
  Tentacle: { txt: "Actions with that Tentacle", part: /Tentacle/ }
};
// they own the entry or hold the item, or the roll's avail() says anyone may make it (ordering a Collared opponent)
const srHas = n => hasName(ST, n) || hasItem(ST, n) || !!(SR[n] && SR[n].avail && SR[n].avail());
function ownedSR() {
  return Object.keys(SR).filter(n => !SR[n].spell && srHas(n) && !(SR[n].hide && SR[n].hide()));
}
const curSR = () => {
  const t = ST.roll.type;
  if (t.startsWith("SR:")) {
    const n = t.slice(3);
    return SR[n] && srHas(n)
      ? Object.assign(
          { name: n },
          SR[n],
          SR[n].boostAoe && boosted(ST, n) ? { aoe: SR[n].boostAoe } : {},
          SR[n].setup ? SR[n].setup() : {}
        )
      : null;
  }
  const ts = curTraitSpell();
  return ts && SR[ts.name] && SR[ts.name].spell ? Object.assign({ name: ts.name }, SR[ts.name]) : null;
};
// a special roll that can be made as a Whirlwind Dance (sr.whirlOK)
const srWhirl = () => {
  const s = curSR();
  return !!(s && s.whirlOK && s.whirlOK());
};
const srKey = sr => (sr.rolls ? (sr.rolls.includes(ST.roll.srRoll) ? ST.roll.srRoll : sr.rolls[0]) : sr.roll);
// once: "battle", "turn", or "target" (once per opponent per turn)
const srUseKey = sr => (sr.once === "target" ? sr.name + "@" + (ST.roll.vs || "") : sr.name);
const srUsed = sr => {
  const u = (ST.cur.srUsed || {})[srUseKey(sr)];
  if (sr.once && againOk(ST, "s:" + srUseKey(sr))) return false; // Another One (reg/physical.js)
  // Ipos: twice the uses a Turn
  if (sr.once && sr.once !== "battle" && u === ST.cur.turn && iposX(ST, sr.name))
    return Math.max(1, (ST.cur.srTwice || {})[srUseKey(sr)] | 0) >= (dcAgainN(ST, sr.name) ? 3 : 2);
  // a special that Dedicated Warrior lets them use twice a turn (sr.dwTwice): used up after the second
  if (
    (sr.dwTwice && sr.once === "turn" && dwFor(ST, sr.name)) ||
    (sr.once && u === ST.cur.turn && dcAgainN(ST, sr.name))
  )
    return u === ST.cur.turn && ((ST.cur.srTwice || {})[srUseKey(sr)] | 0) >= 2;
  return sr.once === "battle" ? !!u : sr.once === "turn" || sr.once === "target" ? u === ST.cur.turn : false;
};
function srBlock(sr) {
  if (!sr) return "";
  {
    const mb = metaBlock(
      ST,
      E.find(e => e.n === sr.name)
    );
    if (mb) return mb;
  }
  if (srUsed(sr))
    return (
      sr.name + " was already used " + (sr.once === "target" ? "on them this turn" : "this " + (sr.once || "turn"))
    );
  if (sr.cost && sr.cost.SP && ST.cur.sp < spCut(ST, sr.cost.SP)) return "Needs " + spCut(ST, sr.cost.SP) + " SP";
  return sr.ok ? sr.ok() : "";
}
function srControls(sr) {
  let h = "";
  if (sr.rolls)
    h += `<div><label>Rolled with</label>${sel(
      "roll.srRoll",
      sr.rolls.map(r => [r, RNAME[r]]),
      srKey(sr)
    )}</div>`;
  if (sr.ui) h += sr.ui();
  if (sr.zoneSel) {
    // Hide unavailable zones and replace a saved one. GK
    const zones = [
      ["B", "Breasts"],
      ["A", "Ass"],
      ["P", "Pussy"],
      ["CK", "Cock"],
      ["N", "Nipples"],
      ["CT", "Clit"],
      ["NE", "Non-Erotic"]
    ].filter(([z]) => zoneAvailable(ST, z));
    if (!zoneAvailable(ST, ST.roll.vsZone)) ST.roll.vsZone = "A";
    h += `<div><label>Their body part</label>${sel("roll.vsZone", zones, ST.roll.vsZone || "B")}</div>`;
  }
  const b = srBlock(sr);
  const facts = [
    sr.def ? (sr.def.length ? "defended with " + sr.def.map(k => RNAME[k]).join(" or ") : "can't be defended") : "",
    sr.aoe
      ? sr.aoe === "near"
        ? "everyone Near"
        : sr.aoe === "nearFar"
          ? "everyone Near and Far"
          : sr.aoe === "all"
            ? "everyone"
            : sr.aoe === "allOpp"
              ? "all opponents"
              : "all Near opponents"
      : "",
    sr.part ? "targets the " + sr.part : "",
    sr.noAP ? "0 AP" : "",
    sr.cost
      ? Object.entries(sr.cost)
          .map(([k, v]) => v + " " + k)
          .join(", ")
      : "",
    sr.once ? "once per " + sr.once : "",
    sr.note || ""
  ].filter(Boolean);
  return (
    h +
    (facts.length
      ? `<div class="small muted" style="flex-basis:100%">${esc(sr.name)}: ${esc(facts.join(" · "))}</div>`
      : "") +
    `${b ? `<div class="small badline" style="flex-basis:100%">✕ ${esc(b)}</div>` : ""}`
  );
}

// ---- Elemental imbues: chosen per roll, applied when the roll lands
const IMBUE = {}; // the imbue slot of the Elemental records (reg/views.js)
const imbueMax = () => regReduce("imbueMax", ST, 1);
// which Elementals may share one roll: a single one always; a combination needs a Combination Trait that allows it
const imbueComboOk = L => L.length <= 1 || !!regReduce("imbueCombo", ST, false, L);
const imbueFit = L => L.reduce((a, n) => (imbueComboOk(a.concat(n)) ? a.concat(n) : a), []);
const imbueStageOk = I => {
  if (ST.id.type === "Enemy") return true;
  if (ST.cur.compOf) return true; // a Faithful Companion: "All Traits that require a Specific Stage of Corruption can be used"
  const i = STAGE_ORDER.indexOf(C.stage),
    lo = I.minStage || (I.corrupt ? "Sinful" : "");
  return !(lo && i < STAGE_ORDER.indexOf(lo)) && !(I.maxStage && i > STAGE_ORDER.indexOf(I.maxStage));
};
// "For Heroines / Villains / Distinguished, Corrupted Elementals will be Automatically given if they have the corresponding Pure Version
// and the appropriate Stage of Corruption" (the Stage: imbueStageOk). Enemies choose their own
const corrGiven = (st, n) =>
  st.id.type !== "Enemy" && /: Corrupted$/.test(n) && hasName(st, n.replace(/: Corrupted$/, ": Pure"));
// spellOnly: an imbue whose Attack key means Combat Spells only (not Physical Attacks)
const imbueSpellRoll = () => {
  const t = (ST.roll && ST.roll.type) || "";
  return t.startsWith("SPELL:") || !!curTraitSpell();
};
function imbueOptions(key) {
  {
    const sr = ST.roll && curSR();
    if (sr && sr.noImbue) return []; // a special that takes no Elemental Magic (Unseen Hand)
  }
  const own = ST.roll ? enhElems(actItem(imbueActionKey(key))) : []; // an Enhanced Item with an Elemental: only that one
  return Object.keys(IMBUE).filter(
    n =>
      (!own.length || own.includes(n)) &&
      (hasName(ST, n) || corrGiven(ST, n)) &&
      (imbueNative(n, key) || imbueExtra(n, key)) &&
      (imbueStageOk(IMBUE[n]) || (REG_N && regReduce("imbueAnyStage", ST, false, n))) &&
      (!REG_N || regReduce("imbueAllow", ST, true, n))
  );
}
// an Elemental's own rolls (spellOnly: on Attack only for Combat Spells)
const imbueNative = (n, key) =>
  IMBUE[n].rolls.includes(key) && !(IMBUE[n].spellOnly && key === "ATT" && !imbueSpellRoll());
// a Combination Trait lets it go on another roll, but only combined with another Elemental (activeImbues)
const imbueExtra = (n, key) => !!REG_N && !!regReduce("imbueRollOk", ST, false, n, key);
// a record that allows it on this roll by itself (imbueRollOk returns "solo": a Rune Trap's Corrupted Elementals)
const imbueSolo = (n, key) => !!REG_N && regReduce("imbueRollOk", ST, false, n, key) === "solo";
function imbueControls(key) {
  const L = imbueOptions(key);
  if (!L.length) return "";
  const act = imbueActionKey(key),
    have = imbuedOn(act);
  const cur = [...new Set(have.concat(ST.roll.imbue || []))].filter(n => L.includes(n)),
    max = imbueMax();
  const due = imbueDue(key);
  const costTxt = have.length ? " · already imbued: " + have.join(", ") : "";
  const dueTxt = due.L.length
    ? due.ap
      ? " · imbuing costs " + due.ap + " AP"
      : " · imbuing is free" + (imbueCharged() ? "" : " outside battle")
    : "";
  return `<div style="flex-basis:100%"><label>Imbue (${cur.length}/${max})${esc(costTxt + dueTxt)}</label><div class="flex small">${L.map(n => `<label class="inline"><input type="checkbox" data-a="imbueTog" data-ev="change" data-n="${esc(n)}" ${cur.includes(n) ? "checked" : ""} ${!cur.includes(n) && (cur.length >= max || !imbueComboOk(cur.concat(n))) ? "disabled" : ""} ${have.includes(n) ? 'title="Imbued for this battle"' : ""}>${esc(n.replace(": Pure", "").replace(": Corrupted", " (C)"))}</label>`).join("")}${
    cur.includes("Glacialis: Pure") && key === "ATT"
      ? sel(
          "roll.iceRoll",
          ["EVA", "ATT", "GRA", "ESC", "STR", "RES"].map(r => [r, "Glacialis −5 to " + RNAME[r]]),
          ST.roll.iceRoll || "EVA",
          'style="width:auto"'
        )
      : ""
  }</div>${
    ["LEW", "VIO", "CUR"].includes(key) &&
    ST.roll.type === key &&
    cur.some(n => IMBUE[n].corrupt) &&
    corrCastOpts().length
      ? `<div class="flex small" style="margin-top:4px">${sel("roll.corrAs", [["", "as a Physical Action"]].concat(corrCastOpts().map(([k, l]) => [k, "as " + l])), ST.roll.corrAs || "", 'style="width:auto" aria-label="Made as"')}${
          /^S:/.test(ST.roll.corrAs || "")
            ? sel(
                "roll.spMode",
                Object.keys(PK_MODES)
                  .filter(k => k !== "Charge")
                  .map(k => [k, k + " (" + PK_MODES[k][0] + ")"]),
                ST.roll.spMode || "Normal",
                'style="width:auto" aria-label="Casting mode"'
              )
            : ST.roll.corrAs === "B"
              ? `<label class="inline">AP into Breath ${num("roll.breathAP", ST.roll.breathAP | 0, "s", "min=0")}</label>`
              : ""
        }</div>`
      : ""
  }</div>`;
}
// ---- Imbuing costs AP the first time per action or item per battle; after that the action stays Imbued for the battle.
// An "action" is the item used, or else the roll (every Polemokinesis Combat Spell counts as one action).
const IMB_ELEM = ["Incendium", "Fulgur", "Glacialis", "Terra", "Ventus", "Nympha", "Sacratus", "Malignus"];
function imbueActionKey(key) {
  const R = ST.roll;
  if (R.weapon && key === "ATT" && !R.type.startsWith("SPELL:")) return "ITEM:" + R.weapon;
  if (R.type.startsWith("SPELL:")) return "SPELL";
  const ts = curTraitSpell();
  if (ts) return "TS:" + ts.name;
  if (R.type.startsWith("SR:")) return R.type;
  return key;
}
const imbuedOn = act => (ST.cur.imbued || {})[act] || [];
const actItem = act => /^ITEM:/.test(act) && (ST.items || []).find(o => "ITEM:" + o.id === act);
// "Imbued Items will become Immune to Any Damage from the Same Elemental. Attacks Imbued with Multiple Elementals will still be able to
// inflict Damage unless" all of them are Imbued onto the Item too: text, or ""
function itemElemProof(st, o, p) {
  const L = (p.imbue || []).map(elemOf);
  if (!o || !L.length) return "";
  const H = (((st.cur || {}).imbued || {})["ITEM:" + o.id] || []).map(elemOf).concat(o.armEl || []);
  if (o.superI) H.push("Incendium"); // Superionic Ice
  return L.every(n => H.includes(n))
    ? "Imbued with " + [...new Set(L)].join(", ") + ": Immune, its Damage is Negated"
    : "";
}
// Imbuing an Item by itself (a button on its row): for the rest of the battle
const itemImbOpts = o => {
  const A = enhElems(o),
    L = Object.keys(IMBUE).filter(
      n => (hasName(ST, n) || corrGiven(ST, n)) && (imbueStageOk(IMBUE[n]) || regReduce("imbueAnyStage", ST, false, n))
    );
  return A.length ? L.filter(n => A.includes(n)) : L;
};
const itemImbAP = (o, n) => (enhElems(o).includes(n) || !imbueCharged() ? 0 : imbueCostOf(n));
function itemImbUI(o, i) {
  const e = BYKEY[o.key] || {};
  if (
    !ST.cur.inBattle ||
    !o.eq ||
    !(itemIs(o, "weapon") || itemIs(o, "shield") || e.g === "Pacification Equipment" || e.g === "Apparel")
  )
    return "";
  const have = imbuedOn("ITEM:" + o.id),
    L = itemImbOpts(o).filter(n => !have.includes(n));
  return (
    (have.length ? `<span class="chip">Imbued: ${esc(have.join(", "))}</span>` : "") +
    (L.length && have.length < imbueMax()
      ? sel(
          `items.${i}.imbPick`,
          L,
          L.includes(o.imbPick) ? o.imbPick : L[0],
          'style="width:auto" aria-label="Elemental"'
        ) +
        `<button class="sm" data-a="itemImbue" data-i="${i}" title="Imbue the Item for the rest of the battle: its Actions are Imbued for free, and it is Immune to that Elemental's Damage">Imbue (${itemImbAP(o, L.includes(o.imbPick) ? o.imbPick : L[0])} AP)</button>`
      : "")
  );
}
function itemImbue(o) {
  const act = "ITEM:" + o.id,
    have = imbuedOn(act),
    L = itemImbOpts(o).filter(n => !have.includes(n)),
    n = L.includes(o.imbPick) ? o.imbPick : L[0];
  if (!n || have.length >= imbueMax()) return;
  if (!imbueComboOk(have.concat(n))) return note("These Elementals can't be combined.");
  const ap = itemImbAP(o, n);
  if ((ST.cur.ap | 0) < ap) return note("Imbuing costs " + ap + " AP.");
  log(itemName(o), imbuePay({ act, L: [n], ap }));
}
// AP for one Elemental: 2, or 1 for the Elemental Affinity Elemental / an Apparition, then −1 for World Flow
function imbueCostOf(n) {
  return Math.max(0, regReduce("imbueCost", ST, 2, n));
}
const imbueCharged = () => ST.cur.inBattle && auto("actAP");
// several Elementals imbued at the same time (a Combination Trait) cost one imbue's AP, not one each
function imbueDue(key) {
  const act = imbueActionKey(key),
    have = imbuedOn(act);
  const L = activeImbues(key).filter(n => !have.includes(n));
  const own = enhElems(actItem(act)); // an Enhanced Item with its own Elemental: 0 AP
  return {
    act,
    L,
    ap: imbueCharged() && L.length ? Math.max(...L.map(n => (own.includes(n) ? 0 : imbueCostOf(n)))) : 0
  };
}
function imbuePay(due) {
  if (!due.L.length) return "";
  if (due.ap) ST.cur.ap = Math.max(0, ST.cur.ap - due.ap);
  if (ST.cur.inBattle) {
    const I = (ST.cur.imbued = ST.cur.imbued || {});
    I[due.act] = [...new Set((I[due.act] || []).concat(due.L))];
  }
  const sup = ST.cur.inBattle ? superImbue(ST, due.act, due.L) : "";
  return (
    due.L.join(", ") +
    " imbued" +
    (due.ap ? " (−" + due.ap + " AP)" : "") +
    (ST.cur.inBattle ? " for the rest of the battle" : "") +
    sup
  );
}
// an Elemental carried by what the roll is made with (Ammo, Imbued Milk, a Spiritual Object) and not by the Character's own imbue: no AP
function imbueCarry(P, n) {
  if (!IMBUE[n] || (P.imbue || []).includes(n)) return;
  P.imbue = (P.imbue || []).concat(n);
  if (IMBUE[n].send) Object.assign(P, IMBUE[n].send);
  if (n === "Glacialis: Pure" && !P.iceRoll) P.iceRoll = ST.roll.iceRoll || "EVA";
  if (P.dmgPot == null) P.dmgPot = P.dmgPotBase = P.dmg | 0;
}
// the roll currently set up in Actions and Reactions (for End Turn)
function imbueRollKey() {
  const R = ST.roll,
    t = R.type || "";
  if (ROLLS.includes(t)) return t;
  if (t.startsWith("SPELL:")) return "ATT";
  const ts = curTraitSpell();
  if (ts) return ts.key;
  if (t.startsWith("SR:")) {
    const sr = curSR();
    return sr ? srKey(sr) : null;
  }
  return null;
}
// "These Rolls can be done as a Combat Spell or Physical Action" (Corrupted): a Lewd, Violate or Curse Roll with a Corrupted
// Elemental cast as a Combat Spell of a Tier ("S:Minor", with the Casting mode) or as Breath ("B", reg/soul-a-d.js breathCorr).
// {spell, breath, dmg: the Damage Potential, dense: it Targets All Exposed Body Parts, name, why: it can't be used now}, or null
const corrCastOpts = () =>
  C.spell.map(s => ["S:" + s.tier, "a Combat Spell (" + s.tier + ")"]).concat(breathCorr() ? [["B", "Breath"]] : []);
function corrCast(key) {
  const v = ST.roll.corrAs || "";
  if (!v || !["LEW", "VIO", "CUR"].includes(key) || ST.roll.type !== key) return null;
  if (!activeImbues(key).some(n => IMBUE[n].corrupt)) return null;
  if (v === "B") return breathCorr();
  const s = C.spell.find(x => "S:" + x.tier === v);
  if (!s) return null;
  const md = ST.roll.spMode || "Normal";
  if (md === "Charge" || (/\+/.test(md) && !regRule(ST, "denseMix")))
    return { spell: s, name: "Combat Spell", why: md + " can't be used here" };
  return {
    spell: s,
    md,
    dmg: /Power/.test(md) ? s.dmg * 3 : /Rapid/.test(md) ? fl(s.dmg / 4) : s.dmg,
    dense: /Dense/.test(md),
    name: "Combat Spell " + s.tier + (md === "Normal" ? "" : ", " + md)
  };
}
// the Zones of t an Offensive Roll reaches when it Targets All Exposed Body Parts (Oral, Breast, Nipples, Ass, Pussy, Clit, Cock)
const exposedZones = (t, type) =>
  ["O", "B", "N", "A", "P", "CT", "CK"].filter(z => {
    // Multi-zone effects skip Breast and Nipple zones the target does not have. GK
    if (!zoneAvailable(t, z)) return false;
    const g = t.id.genitals;
    if ("P CT CK".split(" ").includes(z) && g === "None") return false;
    if ((z === "P" || z === "CT") && g === "Cock") return false;
    if (z === "CK" && g === "Pussy") return false;
    return !zoneBlock(t, type, z) && !zoneCovered(t, z);
  });
const activeImbues = key => {
  const ok = imbueOptions(key),
    act = ST.roll ? imbueActionKey(key) : key;
  const L = [...new Set(imbuedOn(act).concat(ST.roll.imbue || []))].filter(n => ok.includes(n));
  const F = imbueFit(L).slice(0, regReduce("imbueCap", ST, imbueMax()));
  return F.length > 1 ? F : F.filter(n => imbueNative(n, key) || imbueSolo(n, key)); // alone, only on its own rolls
};

// ---- reactions on incoming rolls (shown beside Accept / Negate / Contest)
const penetrator = p => (p.using === "Cock" || !p.using ? "Main Body" : p.using);
function hitTab(t, part, d) {
  if (vineOn(t)) return tabName(t) + ": Impossible to Damage (Vine)";
  const tC = computeFor(t);
  const P = tC.parts.some(x => x.n === part) ? part : "Main Body";
  t.hp[P] = Math.max(0, tC.hpOf(P) - d);
  return tabName(t) + " " + P + " −" + d + " HP";
}
const RX = {};
function rxButtons(p) {
  let b = "";
  for (const n in RX) {
    const r = RX[n];
    if (
      !(r.has ? r.has() : hasName(ST, n)) ||
      !r.when(p) ||
      (p.bypass || []).includes(n) ||
      (REG_N && regFirst("rxBlock", ST, n, p)) ||
      (dcTraitN(ST, n) && dcMute(ST)) // an Energized reaction has to be shouted
    )
      continue;
    b += `<button class="sm alt" data-a="incRx" data-id="${p.id}" data-n="${esc(n)}">${esc(r.label)}</button>`;
  }
  // the records' buttons (Protector, Coward: a redirect to a Near ally, incMove); Protectors come back as {protect: tab},
  // one button for one Protector, a dropdown to pick from several
  const F = regFire("rxButtons", ST, p),
    P = F.filter(x => x && x.protect).map(x => x.protect);
  const all = p.multi ? " all Near allies" : "";
  if (P.length === 1)
    b += `<button class="sm" data-a="incMove" data-id="${p.id}" data-to="${TAB_ID(P[0])}" data-k="protect">${esc(tabName(P[0]))} protects${all}</button>`;
  else if (P.length > 1)
    b += `<select class="sm" data-a="incMove" data-ev="change" data-id="${p.id}" data-k="protect"><option value="">Protector steps in${all ? " for" + all : ""}…</option>${P.map(t => `<option value="${TAB_ID(t)}">${esc(tabName(t))}</option>`).join("")}</select>`;
  return b + F.filter(x => typeof x === "string").join("");
}
function rxContest(p, k) {
  const R = ST.roll;
  const keep = { type: R.type, vs: R.vs, autoAP: R.autoAP };
  R.type = k;
  R.vs = "";
  R.autoAP = false;
  const prev = R.lastC;
  doCombatRoll();
  const res = R.lastC;
  Object.assign(R, keep);
  return res === prev ? null : res;
}
const SPEC_ACT = {
  imbueTog(el) {
    const n = el.dataset.n;
    const L = (ST.roll.imbue = (ST.roll.imbue || []).filter(x => x !== n));
    if (el.checked) L.push(n);
    else {
      const act = imbueActionKey(imbueRollKey() || "ATT"),
        I = ST.cur.imbued || {};
      if ((I[act] || []).includes(n)) {
        I[act] = I[act].filter(x => x !== n);
        log("Imbuement removed", n + " removed from this action (free; imbuing it again costs AP)");
      }
    }
    commit();
  },
  incRx(el) {
    const L = ST.incoming || [];
    const p = L.find(x => x.id === el.dataset.id);
    const r = RX[el.dataset.n];
    if (!p || !r) return;
    if (dcTraitN(ST, el.dataset.n)) dcUsed(ST, dcTraitN(ST, el.dataset.n), [ST]);
    // a reaction that dodges (r.dodge: Twitchy Antennae, Teleportation, Darkness Dive, a second Evasion) offers Counter Dodge like a won Evasion
    if (r.run) {
      const o = r.run(p);
      if (o.negate) {
        takeIncoming(p.id);
        tellAttacker(p, el.dataset.n + ": negated");
      }
      log(el.dataset.n, p.from + "'s " + p.label + ": " + o.txt);
      if (o.negate && r.dodge) offerCounter(p);
      commit();
      return;
    }
    const res = rxContest(p, r.roll);
    if (!res) {
      commit();
      return;
    }
    const win = res.total >= p.total - (r.roll === "STR" ? 0 : 0) - 0;
    const pen = el.dataset.n === "Hold Back The Moan" ? ST.cur.moanPen | 0 : 0;
    const ok = res.total - pen >= p.total;
    if (ok) {
      takeIncoming(p.id);
      const t = r.win(p);
      log(
        el.dataset.n,
        RNAME[r.roll] +
          " " +
          res.total +
          (pen ? " −" + pen : "") +
          " vs " +
          p.total +
          ": " +
          (r.keep ? "held back" : "negated") +
          (t ? " · " + t : "")
      );
      tellAttacker(p, el.dataset.n + ": " + (r.keep ? "held back" : "negated") + (t ? " · " + t : ""));
      if (r.dodge) offerCounter(p);
    } else {
      if (r.loseFx) r.loseFx(p);
      p.tried.push(el.dataset.n + " " + res.total);
      log(
        el.dataset.n + " failed",
        RNAME[r.roll] + " " + res.total + (pen ? " −" + pen : "") + " vs " + p.total + (r.lose ? " · " + r.lose : "")
      );
    }
    commit();
  },
  incMove(el) {
    const to = el.dataset.to || el.value;
    if (!to) return;
    const p = takeIncoming(el.dataset.id);
    const t = tabOf(to);
    if (!p || !t) return;
    // Coward: 2 AP, 1 AP with Dedicated Warrior
    const cost = dwFor(ST, "coward") ? 1 : 2;
    if (el.dataset.k === "coward" && auto("abilityCost")) {
      if (ST.cur.ap < cost) {
        (ST.incoming = ST.incoming || []).push(p);
        note("Coward needs " + cost + " AP.");
        return;
      }
      ST.cur.ap -= cost;
    }
    // Protector with Dedicated Warrior on an AOE / Omni roll: the copies aimed at every other Near ally come too (not one
    // held by that attacker); the Protector takes one hit per ally, each on the Main Body
    const moved = [[p, ST]];
    if (el.dataset.k === "protect" && p.multi && p.grp)
      TABS.forEach(a => {
        if (a === t || a === ST || !isAlly(a, t) || rangeBetween(a, t) !== "Near" || heldBy(a, p.fromId)) return;
        (a.incoming || []).filter(q => q.grp === p.grp).forEach(q => moved.push([q, a]));
        a.incoming = (a.incoming || []).filter(q => q.grp !== p.grp);
      });
    t.incoming = t.incoming || [];
    moved.forEach(([q, a]) => {
      q.part = "Main Body";
      q.cloth = null;
      q.label += " (redirected from " + tabName(a) + ")";
      t.incoming.push(q);
    });
    const all = moved.length > 1 ? " " + moved.map(([, a]) => tabName(a)).join(", ") : "";
    log(
      el.dataset.k === "protect" ? tabName(t) + " protects" + all : "Hid behind " + tabName(t),
      p.from +
        "'s " +
        p.label +
        " now targets " +
        tabName(t) +
        "'s Main Body" +
        (all ? " (" + moved.length + " hits, one per ally)" : "")
    );
    tellAttacker(p, "Redirected to " + tabName(t));
    commit();
  }
};
