// ======================= ACTIONS =======================
const rnd = n => 1 + Math.floor((window.__testRand ? window.__testRand() : Math.random()) * Math.max(1, n));
const AP_SEEN = new WeakMap();
// only a change of the character's entries (added, removed, switched, a count or option changed) moves current AP; Max AP changes from
// binding, effects or statuses don't
const apSig = st =>
  [st.chars, st.traits, st.bc]
    .map(L =>
      (L || [])
        .map(o => o.key + ":" + (o.v ?? "") + ":" + (o.tier | 0) + ":" + (o.tier2 | 0) + ":" + (o.on === false ? 0 : 1))
        .join(",")
    )
    .join("|");
function apFollow(st) {
  const mx = compute(st).stats.AP | 0,
    sig = apSig(st),
    was = AP_SEEN.get(st);
  AP_SEEN.set(st, { mx, sig });
  if (!was || was.sig === sig || was.mx === mx) return;
  st.cur.ap = mx > was.mx ? (st.cur.ap | 0) + (mx - was.mx) : Math.min(st.cur.ap | 0, mx);
}
// the first drawing of a character records its Max AP, so the next change can be followed
{
  const rd = render;
  render = function () {
    TABS.forEach(t => {
      if (!AP_SEEN.has(t)) AP_SEEN.set(t, { mx: compute(t).stats.AP | 0, sig: apSig(t) });
    });
    return rd.apply(this, arguments);
  };
}
function commit() {
  advHooks();
  sonSync(ST);
  TABS.forEach(armorSplit);
  TABS.forEach(heldSweep);
  TABS.forEach(gemSweep);
  TABS.forEach(apFollow);
  TABS.forEach(bcWatch);
  TABS.forEach(virginWatch);
  persist();
  render();
}
function log(title, body, mods, cls) {
  ST.log.unshift({ title, body, mods, cls, turn: ST.cur.turn, t: Date.now() });
  if (ST.log.length > 500) ST.log.length = 500;
}
function prompt_(title, text, btns) {
  ST.prompts = ST.prompts.filter(p => p.title !== title);
  ST.prompts.push({ id: uid(), title, text, btns });
  if (ST.prompts.length > 8) ST.prompts.shift();
}
function setPath(path, val) {
  const ks = path.split(".");
  let o = ST;
  for (let i = 0; i < ks.length - 1; i++) {
    const k = ks[i];
    if (o[k] === undefined || o[k] === null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {};
    o = o[k];
  }
  o[ks[ks.length - 1]] = val;
}
function getPath(path) {
  return path.split(".").reduce((o, k) => (o == null ? o : o[k]), ST);
}
function parseVal(el) {
  if (el.type === "checkbox") return el.checked;
  if (el.type === "number") return el.value === "" ? 0 : Number(el.value);
  const v = el.value;
  return /^-?\d+(\.\d+)?$/.test(v) &&
    !/^ui\.pick_.*\.(q|sel)$/.test(el.dataset.bind) &&
    !/\.(name|label|loc|style|layer|slot)$/.test(el.dataset.bind)
    ? Number(v)
    : v;
}
function afterBind(path, val) {
  if (path === "id.type") {
    if (val !== "Enemy") {
      ST.cur.corrAdj = ST.cur.corrAdj || 0;
    }
  }
  if (path.startsWith("bound.") && !val) {
    if (ST.boundStr) delete ST.boundStr[path.slice(6)];
    if (ST.boundBy) delete ST.boundBy[path.slice(6)];
  }
  if (/^pen\./.test(path) && !val && ST.penBy) delete ST.penBy[path.slice(4)];
  {
    const m = path.match(/^peApplied\.(\d+)\.stage$/);
    if (m) {
      const r = ST.peApplied[+m[1]];
      const h = r && (r.part === "Mouth" ? "Oral" : r.part);
      if (h && h in ST.pen) ST.pen[h] = Math.min(+val || 0, ST.penMax ?? 6);
    }
  }
  if (/^pen\./.test(path) || path === "penMax") {
    const L = ST.penMax ?? 6;
    for (const k in ST.pen) if (ST.pen[k] > L) ST.pen[k] = L;
  }
  {
    const m = path.match(/^clothes\.(\d+)\.(eq|layer)$/);
    if (m) clothEnforce(+m[1], m[2] === "eq" ? "wear" : "change");
  }
  if (path.startsWith("hpMax.")) {
    const p = path.slice(6);
    if (ST.hp[p] !== undefined && ST.hp[p] > val) ST.hp[p] = val;
  }
  if (path === "lvl.level" && val < 1) ST.lvl.level = 1;
  {
    const m = path.match(/^bc\.(\d+)\.by$/);
    if (m && val === "self") {
      const o = ST.bc[+m[1]];
      if (o && !o.corrSelf) {
        o.corrSelf = 1;
        const c = corrEvent(ST, -4, "blessed a character (themselves)");
        if (c) log("Corruption", c.slice(3));
      }
    }
  }
  if (path === "lvl.surcharge") {
    const prev = ST.cur.surSeen | 0,
      v = +val || 0;
    if (v > prev) {
      const c = corrEvent(ST, -4, "blessed another character");
      if (c) log("Corruption", c.slice(3));
    }
    ST.cur.surSeen = v;
  }
  if (path === "roll.vs" && ST.roll.counter && val !== ST.roll.counter.vs) ST.roll.counter = null;
  if (path === "roll.weapon" && val) {
    const w = ST.items.find(o => o.id === val),
      lp = w && slotParts(w.slot).find(x => C.parts.some(q => q.n === x));
    if (lp) ST.roll.part = lp;
  }
  if (path === "roll.part" && val) {
    const w = heldNow(ST).find(o => itemIs(o, "weapon") && slotParts(o.slot).includes(val));
    if (w) ST.roll.weapon = w.id;
  }
  {
    const m = path.match(/^items\.(\d+)\.eq$/);
    if (m && val) {
      const o = ST.items[+m[1]],
        R = o && REGS[(BYKEY[o.key] || {}).n];
      const why =
        (R && typeof R.equipBlock === "function" ? regSafe(R, "equipBlock", () => R.equipBlock(ST, o)) : "") ||
        (REG_N && o ? regFirst("equipDeny", ST, o) : "");
      if (why) {
        o.eq = false;
        note(why);
        return;
      }
      if (o) {
        const h = heldAssign(ST, o);
        if (h) {
          o.eq = false;
          note(h + ".");
          return;
        }
      }
    }
  } // equipDeny: the character can't equip it (Handicapped); twoArms: held in both Arms
  {
    const m = path.match(/^items\.(\d+)\.slot$/);
    if (m) heldSwap(ST, ST.items[+m[1]]);
  }
  {
    const m = path.match(/^items\.(\d+)\.eq$/);
    if (m) itemEvent(ST, ST.items[+m[1]], val ? "equip" : "unequip");
  }
  {
    const m = path.match(/^items\.(\d+)\.eq$/);
    if (m && val && ST.items[+m[1]] && ST.items[+m[1]].hordeGained) {
      ST.items[+m[1]].eq = false;
      note("An Enemy Horde can't Equip items it gained from other characters.");
    }
  }
  {
    const m = path.match(/^(items|clothes)\.(\d+)\.eq$/);
    if (m && auto("equipAP") && ST.cur.inBattle) {
      const cl = m[1] === "clothes";
      let c = cl ? ((clothR(ST.clothes[+m[2]]) || {}).eqAP ?? 2) : 1;
      if (!cl && val) {
        const it = ST.items[+m[2]];
        it.eqTurn = ST.cur.turn;
        if (regRule(ST, "hiddenStash") && BYKEY[it.key] && itemProps(BYKEY[it.key], it).w <= 1) it.wasHidden = 1;
      }
      if (!cl && val && regRule(ST, "blindingDraw") && !(ST.cur.bdraw && ST.cur.bdraw.turn === ST.cur.turn))
        ST.cur.bdraw = { id: ST.items[+m[2]].id, turn: ST.cur.turn };
      if (!cl && val && regRule(ST, "quickDraw")) c--;
      if (!cl && !val && regRule(ST, "swiftWithdraw")) c--;
      if (cl && regRule(ST, "quickChange")) c--;
      c = Math.max(0, c);
      if (c) {
        ST.cur.ap = Math.max(0, ST.cur.ap - c);
        log(
          (val ? "Equipped " : "Unequipped ") +
            (cl ? ST.clothes[+m[2]].name : ST.items[+m[2]].label || BYKEY[ST.items[+m[2]].key].n),
          "−" + c + " AP"
        );
      }
    }
  }
  if (path === "id.genitals") setTimeout(() => lockSweep("Genitals changed to " + val + "."), 0);
  if (/^chars\.\d+\.on$/.test(path) && !val) setTimeout(() => lockSweep(), 0);
  if (path === "preg.stage" && val && !ST.status.some(s => s.name === "Pregnant"))
    ST.status.push({ name: "Pregnant", turns: null });
  if (path === "preg.stage" && !val) ST.status = ST.status.filter(s => s.name !== "Pregnant");
  if (/^bc\.\d+\.str$/.test(path)) {
    const o = getPath(path.replace(/\.str$/, ""));
    if (o.temp == null || o.temp > val) o.temp = val;
  }
}
function curMaxClamp() {
  const s = C.stats;
  ST.cur.mm = clamp(ST.cur.mm, 0, Math.max(s.MM, ST.cur.mm > s.MM ? s.MM : ST.cur.mm));
}

// a weapon's Extra Physical Damage including its modifications (Material Means, Size Matters: Enlarged)
function itemEPD(o) {
  const e = BYKEY[o.key];
  if (!e) return 0;
  const t = tierOf(e, o, 1);
  const base = ((t && t[1]) || {}).EPD || 0;
  let ep = base;
  for (const m of o.mods || []) {
    if (!m || typeof m === "string") continue;
    const R = MODS[m.n];
    if (R && R.epd) ep += R.epd(o, m, base);
  }
  return ep;
}
function rollBreakdown(list) {
  return list
    .filter(c => c.v !== 0 || c.op !== "+")
    .map(c => (c.op === "+" ? sgn(c.v) : c.op === "*" ? "×" + c.v : "÷" + c.v) + " " + c.src)
    .join(" · ");
}

// Charge (Polemokinesis, Energy Blast): damage held for the holder's next Attack, up to 3, lost when an Offensive Roll lands on them
let LAST_BAR_COST = 0; // the Mana the last Barrier Roll cost (Barrier Refund)
function chargeAdd(t, v, src) {
  const L = (t.cur.charged = t.cur.charged || []);
  if (L.length >= 3) {
    note(tabName(t) + " already holds 3 Charges.");
    return "";
  }
  L.push({ v, src });
  return "+" + v + " damage held for " + tabName(t) + "'s next Attack (" + L.length + " of 3)";
}
function doCombatRoll() {
  HID_E = null;
  SENT_LAST = [];
  // a Combat Spell form picked as its own Spell (an older roll setting): cast as the Combat Spell of its tier in that form
  {
    const t0 = curTraitSpell();
    if (t0 && spellForms(ST).includes(t0.name)) {
      const sp = C.spell.find(s => s.tier === tsTier(t0)) || C.spell[0];
      if (!sp) {
        log("✕ " + t0.name, "Cast as a Polemokinesis Combat Spell: no Combat Spell Tier unlocked");
        commit();
        return;
      }
      ST.roll.type = "SPELL:" + sp.tier;
      ST.roll.spForm = t0.name;
    }
  }
  const R = ST.roll,
    d = C.dice;
  let type = R.type,
    key = null,
    spell = null;
  if (ROLLS.includes(type)) key = type;
  else if (type.startsWith("SPELL:")) {
    key = "ATT";
    spell = C.spell.find(s => s.tier === type.slice(6));
  }
  const ts = curTraitSpell();
  if (type.startsWith("TSPELL:") && !ts) {
    log("✕ Spell not found", "Pick the Spell again");
    commit();
    return;
  }
  if (ts) key = ts.key;
  if (ts && !key && SR[ts.name] && SR[ts.name].spell && SR[ts.name].roll) key = SR[ts.name].roll;
  const sr = curSR();
  if (type.startsWith("SR:") && !sr) {
    log("✕ Not available", type.slice(3));
    commit();
    return;
  }
  if (sr && !sr.spell) key = srKey(sr);
  {
    const b = srBlock(sr);
    if (b) {
      log("✕ " + sr.name, b);
      commit();
      return;
    }
    if (sr)
      metaUsed(
        ST,
        E.find(e => e.n === sr.name)
      );
  }
  // spiral (Spiral Pupils): no roll that inflicts Direct or True Damage this turn: Attacks, damaging specials and Trait Spells, Combat Spells
  if (fxFlag(ST, "spiral") && (key === "ATT" || spell)) {
    log("✕ " + fxFlag(ST, "spiral").name, "No actions that inflict Direct or True Damage this turn");
    commit();
    return;
  }
  {
    const xq =
      OFFR.includes(key) &&
      rollTargets().find(
        t => t !== ST && quietOn(t) && (fxFlag(t, "stealth") || fxFlag(t, "invisible") || fxFlag(t, "smoke"))
      );
    if (xq) {
      log("✕ Extra Quiet", tabName(xq) + " is hidden: Offensive Rolls against them are disabled");
      commit();
      return;
    }
  }
  if (ST.cur.conserveTurn === ST.cur.turn && ["ATT", "ESC", "STR"].includes(key) && !spell) {
    log("✕ Conserve", "No Attack, Escape or Struggle Rolls this turn (Conserve)");
    commit();
    return;
  }
  if ((key === "LEW" || key === "VIO") && !spell && /^(Cock|Pussy|Ass)$/.test(R.part || "")) {
    const z = { Cock: "CK", Pussy: "P", Ass: "A" }[R.part];
    if (zoneCovered(ST, z)) {
      log("✕ " + RNAME[key], "Their " + R.part + " must be Exposed to Lewd or Violate with it");
      commit();
      return;
    }
  }
  delete R._slipN;
  if (key === "LEW" && R.slip && !spell) {
    const t = rollTargets().find(x => x !== ST);
    const cp = t && ZONE_PART[R.vsZone || "P"],
      L = cp ? slipLayers(t, cp) : 0;
    if (L < 0) {
      log("✕ Lewd", "Armor can't be slipped inside");
      commit();
      return;
    }
    if (L && ST.cur.ap < L + 1) {
      log("✕ Lewd", "Slipping inside " + L + " layer" + (L > 1 ? "s" : "") + " needs " + (L + 1) + " AP");
      commit();
      return;
    }
    if (L) {
      ST.cur.ap -= L;
      R._slipN = L;
    }
  }
  if (graRollNow()) {
    const n = graSlots(ST);
    if (n && graCount(ST) >= n) {
      log(
        "✕ Grapple",
        "No more Grapple Rolls this turn: " + n + " free body part" + (n > 1 ? "s" : "") + " that can Grapple"
      );
      commit();
      return;
    }
  }
  {
    const T = rollTargets().filter(t => t !== ST);
    if (!spell && !ts && T.length && T.every(t => coveredTarget(t, key))) {
      log(
        "✕ " + RNAME[key],
        "Curse and Violate can't target a Covered body part (" +
          T.map(t => tabName(t) + ": " + coveredTarget(t, key)).join(", ") +
          ")"
      );
      commit();
      return;
    }
  }
  const swift = swiftOn(),
    sk = swift ? "EVA" : key,
    counter = !!(R.counter && R.vs && R.vs === R.counter.vs);
  if ((spell || ts) && fxFlag(ST, "noSpells") && !(ts && ts.name === "Anti-Magic")) {
    log("✕ Anti-Magic", "Spells can't be cast or maintained under Anti-Magic");
    commit();
    return;
  }
  if (ts) {
    const blk = fxCastBlock(ts);
    if (blk) {
      log("✕ " + ts.name, blk);
      commit();
      return;
    }
  }
  if (spell || ts) {
    const tb = talismanBlock(spell ? spell.tier : tsTier(ts));
    if (tb) {
      log("✕ Talisman User", tb);
      commit();
      return;
    }
  }
  // Infinite Mana limits an Enemy to its Category's Spell Tier (Lowly Minor … Lord Magnificent)
  if ((spell || ts) && infTierOver(ST, spell ? spell.tier : tsTier(ts))) {
    const cap = (ENEMY[ST.enemy.cat] || {}).tier;
    {
      log("✕ Infinite Mana", ST.enemy.cat + " Enemies with Infinite Mana cast up to " + cap + " Spells");
      commit();
      return;
    }
  }
  if (ST.cur.anima && (spell || ts || OFFR.includes(key))) {
    const mc =
      spell || ts
        ? Math.max(
            0,
            fl(
              (spell ? pkCost(spell.tier, R.spType || "Single", "Normal", spell.pens) : tsMana(ts)) /
                (regRule(ST, "animaHalf") ? 2 : 1)
            )
          )
        : 10;
    if (spell || ts) ST.cur.freeMana = 1;
    if (regFirst("animaPay", ST, mc)) {
    } else {
      const e = fxNamed(ST, "Anima cost");
      if (e) e.mods.HP = (e.mods.HP | 0) - mc;
      else
        addEffect(ST, {
          name: "Anima cost",
          src: "Anima",
          mods: { HP: -mc },
          note: "Max HP spent on Anima (restored when the battle ends)"
        });
      log("Anima", "Max HP −" + mc);
    }
  }
  if ((spell || ts) && R.womb && womanhoodOK()) {
    ST.cur.freeMana = 1;
    ST.cur.wombCast = 1;
    const tier = spell ? spell.tier : tsTier(ts),
      tp = ts ? tsType(ts) : R.spType || "Single";
    const v = (WOMB_COST[tier] || [0, 0, 0])[["Single", "AOE", "Omni"].indexOf(tp)] | 0;
    ST.cur.mrDebtNext = (ST.cur.mrDebtNext | 0) + v;
    log("Womanhood", "Cast with the Womb: 0 AP, 0 Mana · MR −" + v + " next turn");
  }
  {
    const g = actGate(key, spell, ts);
    if (g === "fatigue") {
      ST.cur.fatigue = 1;
      log("Fatigue", "Failed Resistance: this Spell costs double Mana");
    } else if (g) {
      log("✕ Action lost", g);
      if (OFFR.includes(key) && auto("actAP") && ST.cur.ap > 0) ST.cur.ap--;
      commit();
      return;
    }
  }
  if (ts && !key) {
    const c = manaAdj(tsMana(ts), true);
    if (auto("spellMana") && !canPay(c)) {
      log("✕ Not enough " + (payWith() === "MM" ? "Mana" : payWith()), ts.name + " costs " + c);
      commit();
      return;
    }
    if (ST.status.some(s => s.name === "Heartache")) {
      log("✕ Heartache", "Can't use Mana: Spells are unavailable");
      commit();
      return;
    }
    if (auto("spellMana")) payMana(c);
    const w = ST.cur.wombCast ? 0 : apCostOf(null, ts);
    delete ST.cur.wombCast;
    let apT = "";
    if (ST.roll.autoAP !== false && auto("actAP") && w && ST.cur.ap > 0) {
      ST.cur.ap = Math.max(0, ST.cur.ap - w);
      apT = " · −" + w + " AP";
      ST.cur.discount = 0;
    }
    const fx = spellFx(ts) + castFx(ts, c);
    talismanUse(tsTier(ts));
    clearSpellFlags();
    ST.cur.actedTurn = ST.cur.turn;
    log(
      "Spell: " + ts.name,
      tsTier(ts) +
        " " +
        tsType(ts) +
        " (Neutral Action) · −" +
        c +
        " " +
        (payWith() === "MM" ? "Mana" : payWith()) +
        apT +
        (fx || " · apply its effect from the rule text")
    );
    if (REG_N) regFire("spellCast", ST, ts.name);
    commit();
    return;
  }
  let dice = R.override
    ? +R.ovr || 1
    : type === "SHD"
      ? 100
      : type === "CHA"
        ? chaDice()
        : type === "CUSTOM"
          ? 100
          : sk
            ? d[sk]
            : 0;
  if (type === "BAR") dice = R.override ? +R.ovr || 1 : d.BAR;
  if (ST.cur.anima && OFFR.includes(key) && !R.override) dice = d.RES || dice;
  if ((spell || ts) && altPay() && !R.override) dice = 100;
  const imperious =
    ["BAR", "SHD", "CHA"].includes(type) &&
    regRule(ST, "imperiousBarrier") &&
    (ST.bc.some(o => BYKEY[o.key] && BYKEY[o.key].n === "Imperious" && !o.dis && ((o.temp ?? o.str) | 0) > 0) ||
      !!fxNamed(ST, "Imperious (Impeccable Timing)"));
  if (imperious && !R.override) dice = 200;
  const sf = spell ? spellFormOn(ST) : null;
  if (sf && sf.dice && !R.override) dice = sf.dice; // a Combat Spell form's own dice (before the target's Smoke / unseen dice)
  if (!dice) {
    log("✕ " + (RNAME[type] || type) + " disabled", d.why.bound || "dice size 0");
    return;
  }
  if (sk && d.disabled.has(sk) && !R.override) {
    log("✕ " + RNAME[sk] + " disabled by a status effect", "");
    return;
  }
  if (fxFlag(ST, "noTarget") && R.vs && tabOf(R.vs)) {
    log("✕ Can't target anyone", "Void / Black Box: targeting is disabled");
    return;
  }
  if (key) {
    const [dv, dn] = fxDiceVs(key, dice);
    if (dn && !R.override) {
      dice = dv;
      if (!dice) {
        log("✕ " + (RNAME[key] || key) + " disabled", dn);
        return;
      }
    }
  } // a dice size taken below d10 (Inferiority): Disabled
  if (sr && sr.dice && !R.override) {
    const d = typeof sr.dice === "function" ? sr.dice() : sr.dice;
    if (d) dice = d;
  }
  if (R.charge && regRule(ST, "charge") && OFFR.includes(key)) {
    const T = rollTargets();
    if (T.length === 1 && rangeBetween(ST, T[0]) !== "Near" && groupOf(T[0])) {
      placeIn(ST, groupOf(T[0]).id);
      R.charge = false;
      log("Charge!", "Moved Near " + tabName(T[0]));
    }
  }
  {
    const blk = sr && sr.anyRange ? "" : rangeBlock(key, spell || ts);
    if (blk) {
      log("✕ " + blk, "Move Near first (Encounter & Positions), or use Sharpshooter / a Spell.");
      return;
    }
  }
  if ((spell || ts) && ST.status.some(s => s.name === "Heartache")) {
    log(
      "✕ Heartache",
      "Can't use Mana: Combat Spells are unavailable until it ends (Resistance or Struggle above 50, once per turn)"
    );
    return;
  }
  let spCost = 0;
  if (spell) {
    const md = R.spMode || "Normal",
      tp = R.spType || "Single";
    spCost = manaAdj(boostAOE(pkCost(spell.tier, tp, md, spell.pens), tp), true);
    if (/\+/.test(md) && (!regRule(ST, "denseMix") || (md === "Rapid+Power+Dense" && !regBoost(ST, "tripleMix")))) {
      log("✕ Dense Mix", "Combining modes needs Dense Mix");
      commit();
      return;
    }
    spCost = castExtras(spCost, tp);
    if (auto("spellMana") && !canPay(spCost)) {
      log(
        "✕ Not enough " + (payWith() === "MM" ? "Mana" : payWith()),
        spell.tier + " " + tp + " (" + md + ") costs " + spCost
      );
      commit();
      return;
    }
    if (md === "Charge" && counter) {
      log("✕ Counter Dodge", "Charge can't be used for a Counter Dodge");
      commit();
      return;
    }
    if (md === "Charge") {
      const ct = R.vs && tabOf(R.vs) && isAlly(tabOf(R.vs), ST) ? tabOf(R.vs) : ST;
      const cr = chargeAdd(ct, spell.dmg, "Charge · " + spell.tier + " (" + tabName(ST) + ")");
      if (!cr) {
        commit();
        return;
      }
      if (auto("spellMana")) payMana(spCost);
      if (auto("actAP") && ST.cur.ap > 0) ST.cur.ap--;
      clearSpellFlags();
      log(
        "Charge · " + spell.tier,
        cr +
          " · −" +
          spCost +
          " Mana · −1 AP. Lost if " +
          tabName(ct) +
          " is hit; used up by the next Attack." +
          regText(regFire("chargeSpell", ST, spell))
      );
      commit();
      return;
    }
  }
  if (ts) {
    spCost = castExtras(manaAdj(tsMana(ts), true), tsType(ts));
    if (auto("spellMana") && !canPay(spCost)) {
      log("✕ Not enough " + (payWith() === "MM" ? "Mana" : payWith()), ts.name + " costs " + spCost);
      commit();
      return;
    }
  }
  const flatL = [],
    mulL = [];
  const use = l =>
    l.forEach(c => {
      if (c.op === "+") {
        if (c.v) flatL.push(c);
      } else mulL.push(c);
    });
  let [raw, fxRawNotes] = fxRaw(type, rnd(dice), dice);
  let add = 0,
    mul = 0,
    div = 0,
    lines = fxRawNotes.slice();
  if (R.feint && regRule(ST, "feint") && ["ATT", "GRA", "LEW", "VIO"].includes(key)) {
    const r2 = rnd(dice);
    lines.push("Feint: rolled " + raw + " and " + r2 + ", higher kept");
    raw = Math.max(raw, r2);
    R.feint = false;
  }
  if (key) {
    const dn = fxDiceVs(key, dice)[1];
    if (dn) lines.push(dn);
  }
  let total;
  if (sk) {
    const tt = C.g(sk);
    add = tt.add;
    mul = tt.mul;
    div = tt.div;
    if (tt.zero) mul = 0;
    lines.push(rollBreakdown(tt.list));
    use(tt.list);
    if (R.zone2) {
      const z = C.g(sk, R.zone2);
      add += z.add;
      mul += z.mul;
      div += z.div;
      if (z.list.length) {
        lines.push("zone " + ZONENAME[R.zone2] + ": " + rollBreakdown(z.list));
        use(z.list);
      }
    }
    // defending an incoming roll: its "vs" mods (vs Curse, vs Violate, vs Enthrallment), set by incDefend
    (R.vsKind || [])
      .filter(k => k !== R.zone2)
      .forEach(k => {
        const z = C.g(sk, k);
        if (z.list.length) {
          add += z.add;
          mul += z.mul;
          div += z.div;
          lines.push(ZONENAME[k] + ": " + rollBreakdown(z.list));
          use(z.list);
        }
      });
    if (R.part) {
      const z = C.g(sk, "PART:" + R.part);
      if (z.list.length) {
        add += z.add;
        mul += z.mul;
        div += z.div;
        lines.push(R.part + ": " + rollBreakdown(z.list));
        use(z.list);
      }
    }
    if (ST.cur.persona && regRule(ST, "persona")) {
      add = -add;
      lines.push("Alt-Ego persona: modifiers flipped");
    }
    {
      const uz = USE_ZONE[R.part];
      if (uz && R.zone2 !== uz) {
        const z = C.g(sk, uz);
        if (z.list.length) {
          add += z.add;
          mul += z.mul;
          div += z.div;
          lines.push(R.part + ": " + rollBreakdown(z.list));
          use(z.list);
        }
      }
    }
    if (spell) {
      const md = R.spMode || "Normal";
      if ((/Rapid/.test(md) && md !== "Rapid+Power+Dense") || md === "Rapid+Power+Dense") {
        mul += 2;
        lines.push("×2 Rapid casting");
        mulL.push({ src: "Rapid casting", op: "*", v: 2 });
      }
      if (/Power/.test(md) && md !== "Rapid+Power+Dense") {
        div += 2;
        lines.push("÷2 Power casting");
        mulL.push({ src: "Power casting", op: "/", v: 2 });
      }
    }
    if (
      OFFR.includes(key) &&
      /Arm/.test(R.part) &&
      C.hpOf(R.part) <= 0 &&
      !(key === "GRA" && regRule(ST, "deathGrip"))
    ) {
      div += 2;
      lines.push("÷2 " + R.part + " at 0 HP");
      mulL.push({ src: R.part + " at 0 HP", op: "/", v: 2 });
    }
  }
  const mo = ST.chars.find(o => BYKEY[o.key] && BYKEY[o.key].n === "Master of One" && o.on !== false);
  if (swift) lines.push("Swift Form: rolled with Evasion dice & modifiers");
  let factor = factorOf(mul, div);
  if (sk && C.g(sk).zero) factor = 0;
  if (mo && key) {
    const r = (tierOf(BYKEY[mo.key], mo, 1)[5] || {}).static100;
    if (r && r !== key) {
      factor = factorOf(mul, div + 2);
      lines.push("÷2 Master of One (not chosen roll)");
      mulL.push({ src: "Master of One (not chosen roll)", op: "/", v: 2 });
    }
  }
  if ((sr && sr.noMods) || (sf && sf.noMods)) {
    add = 0;
    factor = 1;
    lines.push((sf || sr).name + ": dice modifiers don't apply");
  }
  if (R.noBonus) {
    if (add > 0) {
      lines.push("Sacratus: Evasion bonuses ignored (" + sgn(add) + ")");
      add = 0;
    }
    if (factor > 1) {
      lines.push("Sacratus: Evasion multipliers ignored");
      factor = 1;
    }
  }
  const imbDue = key && !(sf && sf.noImbue) ? imbueDue(key) : { L: [], ap: 0 };
  if (imbDue.ap && ST.cur.ap < imbDue.ap) {
    log(
      "✕ Not enough AP to Imbue",
      imbDue.L.join(", ") + " costs " + imbDue.ap + " AP the first time on this action (have " + ST.cur.ap + ")"
    );
    commit();
    return;
  }
  const imb = key && !(sf && sf.noImbue) ? activeImbues(key) : [];
  if (imb.length) lines.push("Imbued: " + imb.join(", "));
  {
    const ip = imbuePay(imbDue);
    if (ip) lines.push(ip);
  }
  const corr = ST.id.type === "Enemy" ? 0 : +R.corr || 0,
    sit = +R.sit || 0,
    tgt = (() => {
      let v = vsPenalty();
      if (v === null) v = R.target === "" ? 0 : +R.target;
      if (imb.some(n => IMBUE[n].flipPen) && v < 0) {
        lines.push("Ventus: " + v + " → +" + -v);
        v = -v;
      }
      return v;
    })(),
    rp = rangePenalty(!!(spell || ts), !!(spell || ts) || OFFR.includes(key), key);
  const foc = ST.cur.focus | 0;
  if (foc) lines.push("+" + 5 * foc + " Focused Release (" + foc + " AP)");
  // a Marked target: Offensive Rolls against it ignore negative modifiers
  const mk =
      OFFR.includes(key) &&
      (() => {
        const T0 = rollTargets();
        return T0.length === 1 && !!fxFlag(T0[0], "marked");
      })(),
    pos = v => (mk ? Math.max(0, v) : v);
  if (mk) {
    const neg = flatL.filter(c => c.v < 0).reduce((a, c) => a + c.v, 0);
    add -= neg;
    if (factor < 1) factor = 1;
    if (neg || corr < 0 || sit < 0 || tgt < 0 || rp < 0) lines.push("Marked target: negative modifiers ignored");
  }
  total = fl(raw * factor) + add + pos(corr) + pos(sit) + pos(tgt) + pos(rp) + 5 * foc;
  const cap = imperious ? 200 : Math.max(d.cap || 100, (sf && sf.dice) || 0);
  let staticNote = "";
  if (C.flags.static50 && key && (OFFR.includes(key) || ["EVA", "BAR", "RES", "SHD", "CHA"].includes(key))) {
    total = 50;
    staticNote = "Master of None: static 50";
  }
  if (mo && key && (tierOf(BYKEY[mo.key], mo, 1)[5] || {}).static100 === key) {
    total = d.cap === 200 ? 200 : 100;
    staticNote = "Master of One: static " + total;
  }
  {
    const w0 = R.weapon && ST.items.find(o => o.id === R.weapon),
      vs0 = R.vs || "";
    if (
      w0 &&
      regRule(ST, "concealedSurprise") &&
      w0.wasHidden &&
      w0.eqTurn === ST.cur.turn &&
      ((w0.csUsed || {})[vs0] | 0) < (regRule(ST, "dwUpgrades") ? 2 : 1)
    ) {
      total *= 2;
      (w0.csUsed = w0.csUsed || {})[vs0] = (w0.csUsed[vs0] | 0) + 1;
      staticNote = (staticNote ? staticNote + "; " : "") + "Concealed Surprise ×2";
    }
  }
  if (imb && imb.includes("Malignus") && regBoost(ST, "malignusAgain")) {
    total *= 2;
    staticNote = (staticNote ? staticNote + "; " : "") + "Malignus taken again ×2";
  }
  if (!fxFlag(ST, "noClamp")) total = clamp(total, 1, d.noCap && d.noCap.has(key) ? Infinity : cap); // dice noCap: those rolls can pass the cap
  {
    const T0 = rollTargets()[0],
      sn = t => {
        staticNote = (staticNote ? staticNote + "; " : "") + t;
      };
    if (key === "VIO" && T0 && R.vsZone === "O" && fxFlag(T0, "vacuum")) {
      total = fl(total / 2);
      sn("Vacuum Sealed ½");
    }
    if (key === "STR" && holdsOf(ST).pen.some(x => x.hole === "Oral" && fxFlag(x.t, "vacuum"))) {
      total = fl(total / 2);
      sn("Vacuum Sealed ½");
    }
    if (key && ST.cur.reuse && (ST.cur.reuse.any || ST.cur.reuse.type === key)) {
      total = ST.cur.reuse.total;
      sn("Mother of Learning: reused " + total);
      delete ST.cur.reuse;
    }
    if (key) rollHistAdd(key, total);
  }
  {
    const [ft, fn] = fxResult(raw, dice, total, cap);
    if (fn) {
      total = ft;
      staticNote = (staticNote ? staticNote + "; " : "") + fn;
    }
  }
  let aud = 1;
  if (ST.cur.audacious) {
    const r2 = rnd(2);
    aud = r2 === 1 ? 2 : 0;
    total = aud ? total * 2 : 0;
    staticNote = (staticNote ? staticNote + "; " : "") + "Audacious d2 = " + r2 + (aud ? ": ×2" : ": 0");
    delete ST.cur.audacious;
  }
  const top = raw >= dice - fl(dice * 0.2) + 1,
    bot = raw <= fl(dice * 0.2);
  if (corr) {
    ST.cur.corrSpent += Math.abs(corr);
    R.corr = 0;
  }
  let dmgTxt = "",
    outDmg = 0;
  if (type === "ATT" || spell || (sr && !sr.spell && key === "ATT" && !sr.noDmg && !sr.dmg)) {
    const s = C.stats;
    let epd = s.EPD;
    const weps = ST.items.filter(i => i.eq && itemIs(i, "weapon"));
    if (R.weapon && !R.breathless) {
      const all = weps.reduce((a, o) => a + itemEPD(o), 0);
      const w = weps.find(o => o.id === R.weapon);
      epd = s.EPD - all + (w ? itemEPD(w) : 0);
      if (w && ST.cur.dispose === w.id) {
        epd += itemEPD(w) * 2;
        w.od = 0;
        w.eq = false;
        w.label = (w.label || "Weapon") + " (broken)";
        delete ST.cur.dispose;
        lines.push("Disposable Weapon: EPD ×3, weapon broken");
      }
    }
    const pe = R.part ? C.g("EPD", "PART:" + R.part).add : 0;
    if (pe) epd += pe;
    let dmg = spell ? spell.dmg : fl((s.BPD + epd) * C.pdFactor);
    const md = R.spMode || "Normal";
    if (spell && /Rapid/.test(md)) dmg = fl(dmg / 4);
    if (spell && /Power/.test(md)) dmg *= 3;
    if (spell && md === "Rapid+Power+Dense") dmg = spell.dmg * 3;
    const extra = [];
    if (sf && sf.dmgX) {
      const x = sf.dmgX(ST);
      if (x && x !== 1) {
        dmg *= x;
        extra.push(sf.name + " ×" + x);
      }
    }
    {
      const ch = type === "ATT" ? ST.cur.charged : null;
      if (ch && ch.length) {
        const v = ch.reduce((a, c) => a + (c.v | 0), 0);
        dmg += v;
        extra.push("+" + v + " Charge");
        delete ST.cur.charged;
      }
    }
    const sac = type === "ATT" ? ST.cur.sacrifice | 0 : 0;
    if (sac) {
      dmg += sac;
      extra.push("+" + sac + " Body Sacrifice");
      delete ST.cur.sacrifice;
    }
    if (foc) {
      dmg += 10 * foc;
      extra.push("+" + 10 * foc + " Focused Release");
    }
    {
      const xb = type === "ATT" && !spell ? ST.cur.xDmg : null;
      if (xb && xb.v) {
        dmg += xb.v;
        extra.push("+" + xb.v + " " + xb.src);
      }
    }
    const apb = auto("dmgRules") && top && !spell && regRule(ST, "armorPiercing");
    if (apb) dmg *= 2;
    {
      const ocB = regBoost(ST, "overchargeTop40"),
        ocTop = ocB ? raw >= dice - fl(dice * 0.4) + 1 : top;
      if (auto("dmgRules") && spell && ocTop && regRule(ST, "overcharged")) {
        dmg = Math.ceil(dmg * 1.5);
        extra.push("Overcharged ×1.5 (top " + (ocB ? 40 : 20) + "%)");
      }
    }
    if (auto("dmgRules") && !spell && type === "ATT") {
      const pt = R.part || "";
      const cl = ST.chars.find(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === "Dangerous Claws"),
        cn = cl && BYKEY[cl.key].t ? (BYKEY[cl.key].t[cl.tier | 0] || [""])[0] : "";
      if (/Horn/.test(pt) && regBoost(ST, "hornDouble")) {
        dmg *= 2;
        extra.push("Horns ×2 (Draconic Spirit)");
      } else if (
        !R.weapon &&
        cl &&
        regBoost(ST, "clawDouble") &&
        ((/Hands/.test(cn) && /Arm/.test(pt)) || (/Feet/.test(cn) && /Leg/.test(pt)))
      ) {
        dmg *= 2;
        extra.push("Claws ×2 (Draconic Spirit)");
      }
    }
    if (auto("dmgRules") && spell && imb.length && /Tongue/.test(R.part || "") && regBoost(ST, "tongueDouble")) {
      dmg *= 2;
      extra.push("Tongue ×2 (Draconic Spirit)");
    }
    if (sr && sr.halfDmg) {
      dmg = fl(dmg / 2);
      extra.push(sr.name + " ½");
    }
    if (C.horde && C.horde.idx > 1 && key === "ATT") {
      dmg *= C.horde.idx;
      extra.push("Horde (" + C.horde.name + ") ×" + C.horde.idx);
    } // Direct Damage by Unit Size (Spells too, key ATT: ruling)
    {
      const T0 = rollTargets()[0];
      if (T0 && T0.enemy && T0.enemy.horde && regBoost(ST, "hordeDouble")) {
        dmg *= 2;
        extra.push("One-Man Army ×2 vs a Horde");
      }
      if (T0 && (ENC.infoSeduced || []).some(x => x.t === TAB_ID(T0) && x.side === sideOf(ST))) {
        dmg *= 2;
        extra.push("Info Seducer ×2");
      }
    }
    {
      const ak = spell ? "SPELL" : "PHYS";
      if (autoSugNow(ak)) {
        dmg *= 3;
        extra.push("Autosuggestion ×3");
      }
      const aq = ST.cur.autoSugQuarter;
      if (aq && aq.turn === ST.cur.turn && aq.k.includes(ak)) {
        dmg = fl(dmg / 4);
        extra.push("Autosuggestion backlash ¼");
      }
    }
    if (R.assassin && regRule(ST, "assassin")) {
      dmg *= 2;
      extra.push("Assassin ×2");
      R.assassin = false;
    }
    if (aud !== 1) {
      dmg *= aud;
      extra.push("Audacious " + (aud ? "×2" : "→ 0"));
    }
    {
      const ex = elemDmgX(ST, imb);
      if (ex.x !== 1) {
        dmg = fl(dmg * ex.x);
        extra.push(ex.txt);
      }
    }
    outDmg = dmg;
    dmgTxt = spell
      ? ` · ${spell.tier} ${R.spType || "Single"} spell (${md}) ${dmg} dmg · −${spCost} Mana`
      : ` · ${dmg} dmg (BPD ${s.BPD} + EPD ${epd}${pe ? " incl. " + pe + " from " + R.part : ""}) ${factorTxt(C.pdFactor)}`;
    if (spell && auto("spellMana")) payMana(spCost);
    if (apb) dmgTxt += " · Armor Piercing Blow: ×2 (top 20%) included";
    if (extra.length) dmgTxt += " · " + extra.join(" · ");
    if (ST.dmgOnce && DMG_MAN.some(k => +(ST.manual || {})[k])) {
      DMG_MAN.forEach(k => delete ST.manual[k]);
      dmgTxt += " · one-roll damage modifiers applied and cleared";
    }
  }
  if (ts) {
    if (auto("spellMana")) payMana(spCost);
    dmgTxt =
      ` · ${ts.name} (${tsTier(ts)} ${tsType(ts)} Spell) · −${spCost} Mana` +
      (sr ? "" : " · effect from the rule text");
  }
  if (sr && sr.dmg) {
    const sdF = (C.g("SD").mul || 1) / (C.g("SD").div || 1);
    outDmg = sr.dmg({ tier: ts ? tsTier(ts) : null, sdF, top, raw, dice });
    if (C.horde && C.horde.idx > 1 && outDmg) {
      outDmg *= C.horde.idx;
      dmgTxt += " · Horde (" + C.horde.name + ") ×" + C.horde.idx;
    }
    if (R.assassin && regRule(ST, "assassin")) {
      outDmg *= 2;
      R.assassin = false;
    }
    if (aud !== 1) outDmg *= aud;
    {
      const ex = elemDmgX(ST, imb);
      if (ex.x !== 1) {
        outDmg = fl(outDmg * ex.x);
        dmgTxt += " · " + ex.txt;
      }
    }
    dmgTxt += " · " + outDmg + " dmg" + (sr.note ? " (" + sr.note + ")" : "");
  }
  if (sr && sr.noDmg) outDmg = 0;
  if (sr && sr.cost && sr.cost.SP) {
    ST.cur.sp = Math.max(0, ST.cur.sp - sr.cost.SP);
    dmgTxt += " · −" + sr.cost.SP + " SP";
  }
  if (sr && sr.once) (ST.cur.srUsed = ST.cur.srUsed || {})[srUseKey(sr)] = ST.cur.turn;
  if (type === "BAR" && auto("barrierMana")) {
    const bc = manaAdj(raw, false);
    payMana(bc);
    LAST_BAR_COST = bc;
    dmgTxt += " · Barrier costs " + bc + " " + (payWith() === "MM" ? "Mana" : payWith());
  }
  if (counter) dmgTxt += " · " + (R.counter.kind === "parry" ? "Parry counter" : "Counter Dodge") + " (no AP)";
  if (OFFR.includes(key) && R.autoAP !== false && auto("actAP") && !counter && ST.cur.ap > 0) {
    let w = sr && sr.noAP ? 0 : sr && sr.cost && sr.cost.AP != null ? sr.cost.AP : apCostOf(spell, ts);
    {
      const T0 = rollTargets()[0];
      if (key === "VIO" && T0 && R.vsZone === "A" && regRule(T0, "thickCheeks") && !(T0.pen.Ass | 0)) {
        w += 1;
        dmgTxt += " · +1 AP to spread " + tabName(T0) + "'s cheeks";
      }
    }
    if (w && freeUse(key, spell || ts)) {
      w = 0;
      R._free = 1;
      dmgTxt += " · free follow-up (0 AP)";
    }
    if (w && ST.cur.wombCast) {
      w = 0;
      dmgTxt += " · cast with the Womb (0 AP)";
    }
    delete ST.cur.wombCast;
    {
      const bd = ST.cur.bdraw;
      if (w && key === "ATT" && R.weapon && bd && bd.id === R.weapon && bd.turn === ST.cur.turn && !bd.used) {
        w = 0;
        bd.used = 1;
        dmgTxt += " · Blinding Draw (0 AP)";
      }
    }
    if (w) {
      ST.cur.ap = Math.max(0, ST.cur.ap - w);
      dmgTxt += " · −" + w + " AP";
    }
    if (ST.cur.discount) {
      dmgTxt += " · Showboasting −1 AP";
      ST.cur.discount = 0;
    }
  }
  if (type === "ESC" && R.part && ST.bound[R.part]) {
    const bb = (ST.boundBy || {})[R.part],
      BB = bb && tabOf(bb.by);
    if (BB && /Fangs/.test(bb.with || "") && regBoost(BB, "fangHold")) {
      log("✕ Escape", R.part + " is held in " + tabName(BB) + "'s Fangs: Escape Rolls can't free it");
      commit();
      return;
    }
  }
  if (
    (type === "ESC" || (type === "RES" && R._escRes)) &&
    R.part &&
    ST.bound[R.part] &&
    ((ST.boundStr || {})[R.part] | 0) > 0
  ) {
    const bs = ST.boundStr[R.part] | 0;
    const tb = (ST.boundBy || {})[R.part],
      TH = tb && tabOf(tb.by);
    if (total >= bs && TH && regRule(TH, "tightHold") && !(ST.cur.tight || {})[R.part]) {
      (ST.cur.tight = ST.cur.tight || {})[R.part] = 1;
      dmgTxt += " · Tight Hold: one more successful Escape needed";
    } else if (total >= bs && simEscHit(ST, R.part)) {
      dmgTxt += " · " + ST.cur._simTxt;
      delete ST.cur._simTxt;
    } else if (total >= bs) {
      if (ST.cur.tight) delete ST.cur.tight[R.part];
      ST.bound[R.part] = false;
      delete ST.boundStr[R.part];
      if (ST.boundBy) delete ST.boundBy[R.part];
      dmgTxt += " · vs Bound Roll Strength " + bs + ": " + R.part + " freed";
    } else {
      dmgTxt += " · vs Bound Roll Strength " + bs + ": still bound";
      if (regRule(ST, "escapeArtist") && ST.cur.escArtist !== ST.cur.turn)
        prompt_("Escape Artist", "The Escape failed. Roll one more Escape for " + R.part + "?", [
          { label: "Roll Escape again", fn: "escAgain", cls: "alt" },
          { label: "No", fn: "none" }
        ]);
    }
  }
  if (foc) delete ST.cur.focus;
  if (spell || ts) clearSpellFlags();
  if (OFFR.includes(key)) {
    ST.cur.actedTurn = ST.cur.turn;
    HID_E = fxFlag(ST, "invisible") || fxFlag(ST, "stealth") || null;
    dmgTxt += fxOnAttack();
  }
  if (type === "BAR" || type === "SHD") dmgTxt += fxOnAttack();
  if (type === "RES") dmgTxt += hibernateCheck(total);
  if (spell || ts) {
    const cf = ts ? castFx(ts, spCost) : "";
    if (cf) dmgTxt += cf;
  }
  const rTitle =
    (spell
      ? (sf ? sf.name + " · " : "") + "Combat Spell " + spell.tier
      : ts
        ? "Spell: " + ts.name
        : sr
          ? (sr.label || sr.name) + (sr.rolls ? " (" + RNAME[key] + ")" : "")
          : swift
            ? "Attack (Swift Form)"
            : RNAME[type] || type) +
    (R.part && key ? " with " + R.part : "") +
    (R.zone2 ? " (" + ZONENAME[R.zone2] + ")" : "");
  if (sr && sr.trap) {
    placeTrap(sr.name, {
      tier: ts ? tsTier(ts) : "",
      dmg: ts ? PK_BASE(tsTier(ts)) + (C.stats.SD | 0) : 0,
      total,
      allParts: sr.name === "Rune Trap" && regBoost(ST, "runeAllParts") ? 1 : 0
    });
    dmgTxt +=
      " · " +
      sr.name +
      (sr.name === "Rune Trap" && regBoost(ST, "runeAllParts") ? " (all body parts)" : "") +
      " set on your position";
  }
  if (type === "ATT" && R.weapon) {
    const wo = ST.items.find(o => o.id === R.weapon);
    const t2 = wo && tierOf(BYKEY[wo.key], wo, 2);
    if (t2 && /^Ranged/.test(t2[0]) && trkGet(ST, "ammo")) {
      trkAdd(ST, "ammo", -1);
      dmgTxt += " · −1 Ammo (" + trkGet(ST, "ammo") + " left)";
    }
  }
  if (spell || ts) talismanUse(spell ? spell.tier : tsTier(ts));
  if (sr && sr.name === "Stalker Tentacle" && regBoost(ST, "stalkerUnavoid")) ST.cur.unavoidNext = 1;
  if (OFFR.includes(key)) {
    dmgTxt += regText(regFire("offensiveRoll", ST, key, sr));
    if (autoSugNow(key) || fxFlag(ST, "clairvoyant")) ST.cur.unavoidNext = 1;
    if (ST.cur.autoWin) {
      ST.cur.unavoidNext = 1;
      delete ST.cur.autoWin;
    }
    if (fxFlag(ST, "autoWin"))
      ST.cur.unavoidNext = 1; /* an effect (Empyreal Plane: Absolute): every roll while it lasts */
    if (quietOn(ST) && (fxFlag(ST, "stealth") || fxFlag(ST, "invisible") || fxFlag(ST, "smoke"))) {
      ST.cur.unavoidNext = 1;
      dmgTxt += " · Extra Quiet: their Evasion is disabled";
    }
  }
  let gateTxt = "";
  if (sr && sr.gate) {
    gateTxt = sr.gate(raw, dice, ts ? tsTier(ts) : "");
    if (gateTxt) dmgTxt += " · " + gateTxt;
  }
  // Quick Strike / Lock On: Unavoidable, past Mana Barrier and Shields, and the reactions they name (only this roll)
  const pierce = [
    sr && sr.unavoid ? sr.name : "",
    (spell || ts) && lockOnNow(ST, spell ? R.spType || "Single" : tsType(ts)) ? "Lock On" : ""
  ].filter(Boolean);
  const bypass = pierce.length ? ["Block"].concat((sr && sr.bypass) || []) : [];
  const vsT = R.vs && tabOf(R.vs);
  const sent =
    key && type !== "BAR" && !(sr && sr.trap) && !gateTxt
      ? sendIncoming({
          key,
          spell,
          label: rTitle,
          total,
          top,
          bot,
          rawRoll: raw,
          rawDice: dice,
          dmg: outDmg,
          foc,
          ts: ts && !(sr && (sr.dmg || sr.land || sr.def)) ? ts.name : null,
          magic: ts ? ts.name : sr && sr.spell && type.startsWith("SR:") ? type.slice(3) : null,
          counter: counter && R.counter.kind !== "parry",
          parry: counter && R.counter.kind === "parry",
          sr,
          imb,
          spellForm: sf,
          pct: raw / dice,
          anima: !!ST.cur.anima,
          dense: spell && /Dense/.test(R.spMode || ""),
          unavoid: !!ST.cur.unavoidNext || pierce.length > 0,
          pierce,
          bypass
        })
      : "";
  if (sent) {
    dmgTxt += sent;
    delete ST.cur.unavoidNext;
  }
  if (counter) R.counter = null;
  HID_E = null;
  if (sr && sr.after && !gateTxt) sr.after();
  if (sent && (spell || ts)) {
    ENC.lastSpell = {
      by: TAB_ID(ST),
      type: spell ? "SPELL" : key,
      label: rTitle,
      total,
      dmg: outDmg,
      textSpell: ts && !spell ? ts.name : null,
      part: R.vsPart,
      turn: ST.cur.turn
    };
    (ENC.spellHist = ENC.spellHist || []).push(ENC.lastSpell);
    if (ENC.spellHist.length > 20) ENC.spellHist.shift();
  }
  {
    const at = actionTriggers(sr ? sr.name : ts ? ts.name : null);
    if (at) dmgTxt += " · " + at;
  }
  dmgTxt += implLog(sr ? sr.name : ts ? ts.name : null); // a marked entry: what is still by hand
  if (sent && sr && WHISPER.includes(sr.name)) dmgTxt += whisperAt(rollTargets());
  if (
    sent &&
    top &&
    ["ATT", "LEW", "VIO"].includes(key) &&
    !spell &&
    !ts &&
    !sr &&
    auto("curseFollow") &&
    ST.id.curseApp
  )
    prompt_(
      "Curse Roll",
      "Top 20%: if the targeted body part is exposed, you can follow up with a Curse Roll (its total is the Curse Strength).",
      [
        { label: "Set up a Curse Roll", fn: "curseFollow", cls: "primary" },
        { label: "No", fn: "none" }
      ]
    );
  if (
    !sent &&
    key &&
    type !== "BAR" &&
    !(sr && (sr.trap || sr.replace)) &&
    auto("askLanded") &&
    !rollTargets().length &&
    (OFFR.includes(key) || spell || ts) &&
    LANDED_TRAITS.some(n => hasName(ST, n))
  ) {
    const arg = {
      type: spell ? "SPELL" : key,
      label: rTitle,
      dmg: outDmg | 0,
      zone: R.vsZone,
      freeRoll: R._free ? 1 : 0,
      textSpell: ts ? ts.name : null
    };
    const btn = [{ label: "Landed", fn: "landedYes", arg, cls: "primary" }];
    if (outDmg && regRule(ST, "finisherPrompt"))
      btn.push({ label: "Landed and defeated them", fn: "landedYes", arg: Object.assign({ defeated: 1 }, arg) });
    btn.push({ label: "Missed", fn: "none" });
    prompt_(
      "Did it land?",
      rTitle + " (" + total + "): did it hit? If so: " + LANDED_TRAITS.filter(n => hasName(ST, n)).join(", ") + ".",
      btn
    );
  }
  if (!sent) delete R._free;
  if (spell && R.spMode === "Rapid" && R.rapidFire && regRule(ST, "rapidFire") && !R._rf && sent) {
    R._rf = 1;
    const d0 = ST.cur.discount;
    const nrf = regBoost(ST, "rapidTwice") ? 2 : 1;
    for (let i = 0; i < nrf; i++) {
      ST.cur.discount = 99;
      doCombatRoll();
    }
    ST.cur.discount = d0;
    delete R._rf;
    dmgTxt += " · Rapid Fire: " + (nrf + 1) + " Spells rolled";
  }
  const calc = `d${dice} → ${raw}  ${factorTxt(factor)} = ${fl(raw * factor)}\n${add ? sgn(add) + " modifiers " : ""}${corr ? sgn(corr) + " corruption " : ""}${sit ? sgn(sit) + " situational " : ""}${tgt ? sgn(tgt) + " target " : ""}${rp ? sgn(rp) + (rp === -10 ? " distant " : " range ") : ""}\n= ${total}${staticNote ? " (" + staticNote + ")" : ""}  (clamped 1–${cap})\nTop 20%? ${top ? "YES" : "no"} (≥${dice - fl(dice * 0.2) + 1})${bot ? "  · Bottom 20%" : ""}${dmgTxt}`;
  R.lastC = { total, calc, dmg: outDmg, top, bot, raw };
  R.lastC.summary = rollSummary({
    title: rTitle,
    vs:
      sent && multiTarget()
        ? rollTargets().map(tabName).join(", ") + " (Main Body)"
        : sent && vsT
          ? tabName(vsT) +
            " (" +
            (type === "VIO"
              ? ZONENAME[R.vsZone] || R.vsZone
              : R.vsAim === "cloth" && canAimCloth() && clothPayload(vsT)
                ? (k => k.part + " clothing — " + k.name + (k.whole ? ", whole piece" : ""))(clothPayload(vsT))
                : R.vsPart || "Main Body") +
            ")"
          : "",
    dice,
    raw,
    flat: flatL
      .map(c => c.src + " " + sgn(c.v))
      .concat(
        corr ? ["Corruption " + sgn(corr)] : [],
        sit ? ["Situational " + sgn(sit)] : [],
        tgt ? ["Target body part " + sgn(tgt)] : [],
        rp ? ["Distant target " + sgn(rp)] : []
      ),
    flatTotal: add + corr + sit + tgt + rp,
    mult: mulL.map(c => c.src + " " + (c.op === "*" ? (c.v === 0 ? "=0" : "×" + c.v) : "÷" + c.v)),
    factor,
    total,
    extra: [top ? "Top 20%" : "", bot ? "Bottom 20%" : "", staticNote, outDmg ? outDmg + " damage" : ""]
      .filter(Boolean)
      .join(" · ")
  });
  R.lastC.code = rollImportCode();
  const title =
    (spell
      ? "Combat Spell " + spell.tier
      : ts
        ? "Spell: " + ts.name
        : swift
          ? "Attack (Swift Form)"
          : RNAME[type] || type) + (R.zone2 ? " (" + ZONENAME[R.zone2] + ")" : "");
  log(
    title,
    `d${dice}=${raw} → ${total}${top ? " · Top 20% ✓" : ""}${bot ? " · Bottom 20%" : ""}${dmgTxt}`,
    lines
      .filter(Boolean)
      .concat([
        corr ? "corruption " + sgn(corr) : "",
        sit ? "situational " + sgn(sit) : "",
        tgt ? "target " + sgn(tgt) : "",
        rp ? (rp === -10 ? "distant " : "range ") + sgn(rp) : "",
        R.override ? "dice override d" + dice : "dice: " + Object.values(d.why).join("; ")
      ])
      .filter(Boolean)
      .join("\n")
  );
  if (R.lastC.code && ST.log[0]) ST.log[0].code = R.lastC.code;
  if (ST.log[0]) ST.log[0].rt = spell || ts ? "SPELL" : key || type; // the roll type, for the log's colour label   // the log line copies the roll's import code too
  consumeNext(key ? [key] : []);
  if (type === "CHA") {
    prompt_("Chastity Barrier", "Did " + total + " beat the opponent's Violate roll?", [
      { label: "Success (5 True Damage to attacker)", fn: "chaOK" },
      { label: "Failed (barrier degrades)", fn: "chaFail" }
    ]);
  }
}
function consumeNext(keys) {
  const before = ST.temps.length;
  ST.temps = ST.temps.filter(t => {
    if (!t.next) return true;
    const ks = Object.keys(t.mods || {})
      .map(k => parseKey(k).k)
      .flatMap(k => ALIAS[k] || [k]);
    return !ks.some(k => keys.includes(k));
  });
  return before !== ST.temps.length;
}

const SENKEY = {
  NE: "SEN_NE",
  O: "SEN_O",
  B: "SEN_B",
  N: "SEN_N",
  A: "SEN_A",
  P: "SEN_P",
  CT: "SEN_CT",
  CK: "SEN_CK",
  TAIL: "SEN_TAIL",
  EARS: "SEN_EARS",
  SNAKE: "SEN_SNAKE",
  TENT: "SEN_TENT"
};
// "(×2)" after PP / Mana loss / damage when multipliers (penetration stage, Main Body 0 HP, …) changed it from the chart value
const sensX = (v, base) => {
  if (!base || !v) return "";
  const x = Math.round((v / base) * 100) / 100;
  return x !== 1 ? " (×" + x + ")" : "";
};
function doSensRoll(extra, label) {
  const R = ST.roll,
    zone = R.zone || "P";
  const forcedBy = ST.cur.sensFrom;
  delete ST.cur.sensFrom;
  const ct = auto("corrTrack");
  if (forcedBy && ct) ST.cur.lastSensFrom = forcedBy; // an opponent's roll (encounter.js incAccept)
  if (bondSensRedirect(label, zone, extra)) {
    R.lastS = { total: 0, calc: "redirected", dmg: 0 };
    return;
  }
  {
    const sk = bcSensSkip(label);
    if (sk) {
      R.lastS = { total: 0, calc: sk, dmg: 0 };
      log("Poise", sk);
      return;
    }
  }
  const dice = R.sovr ? +R.sovrD || 1 : C.dice.SEN;
  const raw = R.best2 ? Math.max(rnd(dice), rnd(dice)) : rnd(dice),
    nat = raw === 100 && dice >= 100;
  delete R.best2;
  const sa = C.sen.SEN,
    sz = C.sen[SENKEY[zone]] || { add: 0, list: [] };
  const factor = sa.factor;
  const cp = R.cloth === "auto" ? clothPenaltyFor(C, zone) : { v: +R.cloth, txt: "manual" };
  const sit = +R.sit2 || 0,
    ex = extra || 0;
  const nn = ST.cur.noNegSens;
  delete ST.cur.noNegSens;
  const pos = L => L.filter(c => c.op === "+" && +c.v > 0).reduce((a, c) => a + +c.v, 0);
  let total = nn
    ? Math.max(
        1,
        fl(raw * Math.max(1, factor)) + pos(sa.list) + pos(sz.list) + Math.max(0, cp.v) + Math.max(0, sit) + ex
      )
    : Math.max(1, fl(raw * factor) + sa.add + sz.add + cp.v + sit + ex);
  if (ST.cur.sensFixed) total = ST.cur.sensFixed;
  if (ST.cur.sensCut) {
    total = Math.max(1, fl(total * (1 - ST.cur.sensCut)));
    delete ST.cur.sensCut;
  }
  const b = band(total);
  const hole = holeFor(zone),
    stg = hole ? ST.pen[hole] : 0,
    pm = hole === "Nipples" ? NIP_PEN_MULT[stg] : PEN_MULT[stg];
  let ppF = C.pp[zone] ? C.pp[zone].f : 1;
  const ppNotes = [];
  const mainDead = C.parts.some(p => p.n === "Main Body") && C.hpOf("Main Body") <= 0 && ST.id.type === "Heroine";
  if (mainDead) {
    ppF = ppF > 1 ? ppF + 2 : 2;
    ppNotes.push("Main Body 0 HP: PP gained ×2");
  }
  const sexX = C.flags.sexX || 1;
  const ignore = superActive() || !!fxFlag(ST, "numb");
  const genit = ST.id.genitals;
  let row,
    chart = "General",
    mana = 0,
    effect = "";
  if (total <= 50) {
    row = GEN_CHART.find(r => total <= r[0]);
    mana = row[2];
    effect = row[3];
  } else if (zone === "CK" || genit === "Cock") {
    row = COCK_CHART.find(r => total <= r[0]);
    chart = "Cock";
    mana = 0;
    effect = row[3] + " · if ejaculating: Mana −" + row[2] + " · " + row[4];
  } else {
    row = PUSSY_CHART.find(r => total <= r[0]);
    chart = "Pussy";
    mana = row[2];
    effect = row[3];
  }
  const bcMid = bcSensMid(total, zone, chart, label);
  if (!(zone === "N" || zone === "CT")) delete ST.cur.bloomX;
  let pp = ST.cur.sensNoPP
    ? 0
    : fl(PLEASURE[zone][b] * ppF * pm * (+R.ppMult || 1) * sexX * (ST.cur.sensMul ?? 1) * (ST.cur.ppX || 1));
  let manaLoss = fl(mana * pm * sexX * (zone === "P" && C.flags.pussyDmgX ? 2 : 1));
  let dmg = SEXDMG[b] * pm * sexX;
  if (C.flags.sensDmgHalf) dmg = fl(dmg / 2);
  if (C.flags.dmgTakenHalf) dmg = fl(dmg / 2);
  if (C.flags.dmgTakenX) dmg *= 2;
  if (zone === "P" && C.flags.pussyDmgX) dmg *= 2;
  dmg *= (ST.cur.sensMul ?? 1) * (ST.cur.sexDmgX ?? 1);
  delete ST.cur.sensMul;
  delete ST.cur.sexDmgX;
  delete ST.cur.ppX;
  manaLoss *= ST.cur.manaX ?? 1;
  delete ST.cur.manaX;
  const lewdHeal = !!ST.cur.lewdHeal;
  let healTxt = "";
  if (ST.cur.lewdHeal) {
    delete ST.cur.lewdHeal;
    const mp = C.parts.find(p => p.n === "Main Body") ? "Main Body" : "Head",
      hx = 10 * dmg,
      mx = 10 * manaLoss;
    ST.hp[mp] = Math.min(C.maxOf(mp), C.hpOf(mp) + hx);
    ST.cur.mm = Math.min(C.stats.MM, ST.cur.mm + mx);
    healTxt = "Lewd Healing: +" + hx + " HP, +" + mx + " Mana instead of damage (×10)";
    dmg = 0;
    manaLoss = 0;
  }
  let numbTxt = "";
  if (fxFlag(ST, "numb")) {
    numbTxt = fxNumb(manaLoss, dmg);
  }
  if (ignore) {
    manaLoss = 0;
    dmg = 0;
  }
  const applied = [];
  if (numbTxt) applied.push(numbTxt);
  if (healTxt) applied.push(healTxt);
  {
    const so = sensOrgasm(total);
    if (so) applied.push(so);
  }
  if (auto("sensPP")) {
    const before = ST.cur.pp;
    ST.cur.pp = Math.min(C.ppMax, ST.cur.pp + pp);
    applied.push("PP " + before + "→" + ST.cur.pp);
    if (ct && ST.cur.pp >= 1000) ST.cur.hit1000 = 1;
    if (ct && forcedBy && ST.cur.pp > before) {
      ST.cur.forcedPP = (ST.cur.forcedPP | 0) + (ST.cur.pp - before);
      while (ST.cur.forcedPP >= 200) {
        ST.cur.forcedPP -= 200;
        const c = corrEvent(ST, 1, "200 PP forced by an opponent");
        if (c) applied.push(c.slice(3));
      }
    }
  }
  if (auto("sensMana") && manaLoss) {
    const left = gemDrain(manaLoss);
    ST.cur.mm = Math.max(0, ST.cur.mm - left);
    applied.push("Mana −" + manaLoss + (left < manaLoss ? " (" + (manaLoss - left) + " from the Gemstone)" : ""));
  }
  if ((zone === "B" || zone === "N") && !ignore) {
    const ls = lactSpray(ST, C);
    if (ls) applied.push(ls);
  } else {
    delete ST.cur.lactX;
    delete ST.cur.mjX;
  }
  const gab = auto("sensDmg") && dmg ? gemAbsorb(dmg, zone) : null;
  if (gab) {
    applied.push(gab);
    dmg = 0;
  }
  if (auto("sensDmg") && dmg) {
    const mp = C.parts.find(p => p.n === "Main Body") ? "Main Body" : "Head";
    ST.hp[mp] = Math.max(0, C.hpOf(mp) - dmg);
    applied.push(mp + " −" + dmg + " HP");
    if (ct) ST.cur.sexHit = 1;
  }
  ST.cur.sensThisTurn++;
  // temporary penalties & prompts
  const T = (name, mods, o) => {
    mods = bcPenalty(mods, total);
    if (lewdHeal && mods)
      mods = Object.fromEntries(Object.entries(mods).map(([k, v]) => [k, typeof v === "number" && v < 0 ? -v : v])); // Lewd Healing: subtractive modifiers become additive
    if (mods && auto("sensTemp") && !ignore)
      ST.temps.push(Object.assign({ id: uid(), name, src: "Sensitivity " + total, mods, fromSens: 1 }, o));
  };
  const name = row[1];
  consumeNext(["SEN"].concat(Object.values(SENKEY)));
  if (nat) {
    addStatus("Surrender");
    if (auto("sensMana")) ST.cur.mm = 0;
    prompt_(
      "Surrender",
      "Natural 100! The character becomes an obedient slave (Mana −9999) until a Resistance Roll of 90+.",
      [{ label: "Roll Resistance (90+)", fn: "resist90" }]
    );
  }
  if (chart === "General") {
    if (total >= 36 && total <= 40) T(name, { SEN: 5 }, { next: true });
    if (total >= 41 && total <= 45) T(name, { SEN: 10 }, { next: true });
    if (total >= 46) T(name, { SEN: 15 }, { next: true });
  }
  if (chart === "Pussy" && !ignore && !bcWombHold(name, total)) {
    if (name === "Intense Orgasm") T(name, { C5: -5 }, { turns: 1 });
    if (name === "Full Body Orgasm") T(name, { C5: -15 }, { turns: 1 });
    if (name === "Ahegao") addStatus("Ahegao");
    if (name === "Mindbreak") addStatus("Mindbreak");
    if (name === "Orgasm")
      prompt_("Orgasm", "Roll another Sensitivity dice.", [{ label: "Roll follow-up", fn: "sensAgain", cls: "alt" }]);
    if (name === "Multiple Orgasms")
      prompt_("Multiple Orgasms", "Roll three Sensitivity dice with a −10 modifier.", [
        { label: "Roll 3 × (−10)", fn: "sensThree", cls: "alt" }
      ]);
    if (name === "Squirting Orgasm")
      prompt_("Squirting Orgasm", "Roll a d50: the number is extra Mana lost.", [
        { label: "Roll d50 Mana loss", fn: "squirt", cls: "alt" }
      ]);
    if (/Convulsions|Contraction/.test(name)) effect += " (note for the opponent)";
  }
  if (chart === "Cock" && !ignore) {
    if (ST.cur.pp >= 400 || zone === "CK")
      prompt_(
        "Ejaculation check",
        (zone === "CK"
          ? "Forced Direct: ejaculates if the opponent's roll was in the " +
            quickShotRow(COCK_CHART.indexOf(row))[3] +
            (regRule(ST, "quickShot") ? " (Quick Shot)" : "") +
            (ST.ejac.bonus ? " (+" + ST.ejac.bonus + "% from earlier failures)" : "") +
            ejacHoleNote(ST)
          : "Forced Indirect: ejaculates if the triggering roll was in the opponent's top 20%") +
          ". Did they ejaculate?",
        [
          { label: "Ejaculated", fn: "ejacForced", arg: zone === "CK" ? COCK_CHART.indexOf(row) : -1, cls: "primary" },
          { label: "No ejaculation", fn: "ejacNo", arg: zone === "CK" ? COCK_CHART.indexOf(row) : -1 }
        ]
      );
  }
  if (genit === "Both" && chart === "Pussy" && ST.cur.pp >= 400 && !ignore)
    prompt_(
      "Ejaculation check (Forced Indirect)",
      "51+ result not targeting the Cock: ejaculates if the triggering roll was in the opponent's top 20%.",
      [
        { label: "Ejaculated", fn: "ejacForced", arg: -1, cls: "primary" },
        { label: "No", fn: "ejacNo", arg: -1 }
      ]
    );
  if (total >= 56 && chart !== "Cock") {
    ST.orgasms++;
    if (ct) ST.cur.orgBattle = 1;
    {
      const sb = sustainBreak(ST, "Orgasm");
    }
    if (ct && forcedBy) {
      const c =
        corrEvent(ST, 1, "forced to Orgasm") + corrEvent(tabOf(forcedBy), 1, "forced " + tabName(ST) + " to Orgasm");
      if (c) applied.push(c.slice(3));
    }
    const held = heldItems(),
      hn = held.map(o => o.label || BYKEY[o.key].n).join(", ");
    // Orgasm: drop the Held items and −800 PP; automatic with Automation "Orgasms handle themselves", otherwise a prompt that always offers the PP reduction
    if (auto("orgasmAuto")) {
      if (held.length) PROMPT_FN.dropHeld();
      PROMPT_FN.ppMinus800();
      orgasmNotice(ST, "Orgasm (" + total + ")" + (held.length ? ": dropped " + hn : "") + ", PP −800");
    } else {
      prompt_(
        "Orgasm (56+)",
        "Drop all equipped Held items" +
          (held.length ? " (" + hn + ")" : " (none equipped)") +
          " and reduce PP by 800.",
        held.length
          ? [
              { label: "Drop held items and reduce PP by 800", fn: "orgasmBoth", cls: "primary" },
              { label: "Drop held items only", fn: "dropHeld" },
              { label: "Reduce PP by 800 only", fn: "ppMinus800" }
            ]
          : [
              { label: "Reduce PP by 800", fn: "ppMinus800", cls: "primary" },
              { label: "Not now", fn: "none" }
            ]
      );
      orgasmNotice(ST, "Orgasm (" + total + ")");
    }
  }
  if (ST.cur.sensThisTurn >= 2 && total >= 26) effect += " · Neutral Actions disabled 1 turn";
  if (ST.cur.sensThisTurn >= 4 && total >= 51) effect += " · Offensive Actions disabled 1 turn";
  delete ST.cur.bloomX;
  delete ST.cur.barPenX;
  if (bcMid) effect += " · " + bcMid;
  {
    const fb = bondSensSpread(total, manaLoss);
    if (fb) effect += " · " + fb;
  }
  {
    const bp = bcSensPost(total, chart, label);
    if (bp) effect += " · " + bp;
  }
  const calc = `d${dice} → ${raw}${factor !== 1 ? " " + factorTxt(factor) + " = " + fl(raw * factor) : ""}${sa.add ? "  " + sgn(sa.add) + " SEN" : ""}${sz.add ? "  " + sgn(sz.add) + " " + ZONENAME[zone] : ""}${cp.v ? "  " + sgn(cp.v) + " clothing" : ""}${sit ? "  " + sgn(sit) + " situational" : ""}${ex ? "  " + sgn(ex) + " " + (label || "extra") : ""} = ${total}${nat ? " (NATURAL 100)" : ""}
${chart} chart ${total > 50 ? "(51+)" : ""}: ${name}${effect ? " — " + effect : ""}
PP:   ${PLEASURE[zone][b]} (${ZONENAME[zone] || zone} band ${["1–10", "11–25", "26–50", "51–75", "76+"][b]})${ppF !== 1 ? " ×" + ppF + " PP mods" : ""}${pm !== 1 ? " ×" + pm + " " + hole + " stage " + stg : ""}${(+R.ppMult || 1) !== 1 ? " ×" + R.ppMult + " mult" : ""}${sexX !== 1 ? " ×" + sexX : ""} = +${pp}
Mana: −${manaLoss}${pm !== 1 && mana ? " (×" + pm + " " + hole + " stage)" : ""}   Damage: ${dmg}${pm !== 1 && dmg ? " (×" + pm + " " + hole + " stage)" : ""}${ignore ? " (ignored: Super Mode / Heart Knight)" : ""}
${applied.length ? "Applied: " + applied.join(" · ") : "(nothing auto-applied)"}`;
  R.lastS = { total, calc, zone };
  R.lastS.summary = rollSummary({
    title: "Sensitivity Roll · " + (ZONENAME[zone] || zone) + (label ? " (" + label + ")" : ""),
    dice,
    raw,
    flat: sa.list
      .concat(sz.list)
      .filter(c => c.op === "+" && c.v)
      .map(c => c.src + " " + sgn(c.v))
      .concat(
        cp.v ? ["Clothing (" + cp.txt + ") " + sgn(cp.v)] : [],
        sit ? ["Situational " + sgn(sit)] : [],
        ex ? [(label || "Extra") + " " + sgn(ex)] : []
      ),
    flatTotal: sa.add + sz.add + cp.v + sit + ex,
    mult: sa.list
      .concat(sz.list)
      .filter(c => c.op !== "+")
      .map(c => c.src + " " + (c.op === "*" ? "×" + c.v : "÷" + c.v)),
    factor,
    total,
    extra: [
      chart + " chart: " + name,
      "+" + pp + " PP",
      "−" + manaLoss + " Mana",
      dmg ? dmg + " damage" : "",
      nat ? "NATURAL 100" : ""
    ]
      .filter(Boolean)
      .join(" · ")
  });
  log(
    "Sensitivity · " + (ZONENAME[zone] || zone) + (label ? " (" + label + ")" : ""),
    `d${dice}=${raw} → ${total} ${name} · +${pp} PP${sensX(pp, PLEASURE[zone][b])}, −${manaLoss} MM${sensX(manaLoss, mana)}, −${dmg} HP${sensX(dmg, SEXDMG[b])}${nat ? " · NATURAL 100" : ""}`,
    [
      rollBreakdown(sa.list),
      rollBreakdown(sz.list),
      cp.v ? sgn(cp.v) + " " + cp.txt : "",
      sit ? sgn(sit) + " situational" : "",
      ex ? sgn(ex) + " " + (label || "") : "",
      pm !== 1 ? hole + " Stage " + stg + ": PP, Mana loss and damage ×" + pm + "" : "",
      ppNotes.join(", "),
      (+R.ppMult || 1) !== 1 ? "PP multiplier: PP gained ×" + R.ppMult + "" : "",
      sexX !== 1 ? "PP, Mana loss and damage ×" + sexX + "" : "",
      R.sovr ? "dice override d" + dice : "dice " + C.dice.why.sen
    ]
      .filter(Boolean)
      .join("\n"),
    total >= 56 ? "orgasm" : ""
  );
  if (ST.log[0]) ST.log[0].rt = "SEN";
}
function superActive() {
  const o = ST.chars.find(o => BYKEY[o.key] && BYKEY[o.key].n === "Super Mode Transformation" && o.on !== false);
  if (o && (o.c || {})["Super Mode active (d100, ×2 rolls/BPD/SD/MR/AP)"]) return true;
  return false;
}
function heldItems() {
  return ST.items.filter(o => o.eq && !o.dropped && BYKEY[o.key] && itemProps(BYKEY[o.key], o).held);
}
function addStatus(n, turns) {
  if (ST.status.some(s => s.name === n)) return;
  const d = STATUS[n];
  if (d && d.t === "Physical" && fxFlag(ST, "noPhysStatus")) {
    log("Mana Cocoon", n + " prevented");
    return;
  }
  statusHook(ST, n);
  if (n === "Bleed" && fxFlag(ST, "clot")) {
    log("Clot", "Bleed prevented");
    return;
  }
  if (d && d.t === "Special" && fxFlag(ST, "stillness")) {
    log("Stillness", n + " prevented");
    return;
  }
  sustainBreak(ST, "afflicted with " + n);
  if (d && d.t === "Special" && regRule(ST, "noSpecialStatus")) {
    log("Shining Spirit", n + " blocked (immune to Special Status Effects)");
    return;
  }
  ST.status.push({ name: n, turns: turns !== undefined ? turns : d && d.turns != null ? d.turns : null });
}
function climax() {
  const before = ST.cur.pp;
  ST.cur.pp = Math.max(0, ST.cur.pp - 800);
  ST.orgasms++;
  if (auto("corrTrack")) ST.cur.orgBattle = 1;
  orgasmNotice(ST, "Climax: PP " + before + " → " + ST.cur.pp);
  log(
    "Climax",
    "PP " + before + " → " + ST.cur.pp + " · Orgasm logged (#" + ST.orgasms + " this battle)",
    "",
    "orgasm"
  );
  const held = heldItems();
  prompt_(
    "Climax",
    "Orgasm logged. Drop all equipped Held items" +
      (held.length ? " (" + held.map(o => o.label || BYKEY[o.key].n).join(", ") + ")?" : "? (none equipped)"),
    held.length
      ? [
          { label: "Drop held items", fn: "dropHeld", cls: "primary" },
          { label: "Keep (GM ruling)", fn: "noop" }
        ]
      : []
  );
}
// Refractory Period after an Ejaculation: 1 turn, +1 for each owned entry with the rule refractoryPlus (they stack); none
// with noEjacDelay (Firehose)
const refractoryTurns = st =>
  regRule(st, "noEjacDelay") ? 0 : 1 + regOwned(st).filter(([, , R]) => R.rules && R.rules.refractoryPlus).length;
const PROMPT_FN = {
  noop() {},
  statusShake(a) {
    statusShake(a);
  },
  sensAgain() {
    doSensRoll(0, "Orgasm follow-up");
  },
  sensThree() {
    for (let i = 0; i < 3; i++) {
      compute_();
      doSensRoll(-10, "Multiple Orgasms " + (i + 1) + "/3");
    }
  },
  squirt() {
    const r = rnd(50);
    if (auto("sensMana")) ST.cur.mm = Math.max(0, ST.cur.mm - r);
    log("Squirting Orgasm", "d50 = " + r + " extra Mana lost" + (auto("sensMana") ? " (applied)" : ""));
  },
  dropHeld() {
    const h = heldItems();
    h.forEach(o => {
      o.eq = false;
      o.dropped = true;
      itemEvent(ST, o, "dropped");
    });
    log("Dropped held items", h.map(o => o.label || BYKEY[o.key].n).join(", ") || "none");
  },
  ppMinus800() {
    const b = ST.cur.pp;
    ST.cur.pp = Math.max(0, ST.cur.pp - 800);
    log("Orgasm Pleasure Reduction", "PP " + b + " → " + ST.cur.pp);
  },
  orgasmBoth() {
    PROMPT_FN.dropHeld();
    PROMPT_FN.ppMinus800();
  },
  ejacForced(i) {
    sustainBreak(ST, "Forced Ejaculation");
    if (auto("corrTrack")) ST.cur.orgBattle = 1;
    {
      const by = tabOf(ST.cur.lastSensFrom),
        c =
          corrEvent(ST, 1, "forced to Ejaculate") +
          (by && by !== ST ? corrEvent(by, 1, "forced " + tabName(ST) + " to Ejaculate") : "");
      if (c) log("Corruption", c.slice(3));
    }
    const heldX = regRule(ST, "longEjacDelay") && (ST.ejac.delays | 0) > 3 ? 2 : 1;
    {
      const ch = cumHook(ST);
      if (ch) log("Semen", ch.slice(3));
    }
    const row = i >= 0 ? COCK_CHART[i] : null;
    const mana = row ? quickShotRow(i)[2] : 100;
    if (auto("sensMana")) ST.cur.mm = Math.max(0, ST.cur.mm - bcEjacMana(ST, mana * (C.flags.ejacX || 1) * heldX));
    {
      const be = bcEjac(ST, true);
      if (be) log("Curses", be);
    }
    {
      const iv = invigCum(ST, true, mana * (C.flags.ejacX || 1));
      if (iv) log("Invigorating Cum", iv);
    }
    const b = ST.cur.pp;
    ST.cur.pp = Math.max(0, ST.cur.pp - 800);
    ST.ejac.refractory = refractoryTurns(ST);
    ST.ejac.bonus = 0;
    ST.ejac.delays = 0;
    ST.orgasms++;
    if (row) {
      if (row[1] === "Ejaculation")
        ST.temps.push({ id: uid(), name: "Ejaculation", src: "Cock chart", mods: { C5: -15 }, turns: 1, fromSens: 1 });
      if (row[1] === "Exhausting Ejaculation")
        ST.temps.push({
          id: uid(),
          name: "Exhausting Ejaculation",
          src: "Cock chart",
          mods: { C5: -30 },
          turns: 1,
          fromSens: 1
        });
      if (row[1] === "Multiple Ejaculations")
        prompt_("Multiple Ejaculations", "Roll three Sensitivity dice with a −10 modifier.", [
          { label: "Roll 3 × (−10)", fn: "sensThree", cls: "alt" }
        ]);
      if (row[1] === "Ahegao") addStatus("Ahegao");
      if (row[1] === "Mindbreak") addStatus("Mindbreak");
    } else
      ST.temps.push({
        id: uid(),
        name: "Forced Indirect Ejaculation",
        src: "Sensitivity",
        mods: { C5: -15 },
        turns: 1,
        fromSens: 1
      });
    log(
      "Forced Ejaculation",
      "Mana −" +
        mana * (C.flags.ejacX || 1) * heldX +
        (heldX > 1 ? " (held past 3 Delays: ×2)" : "") +
        " · PP " +
        b +
        " → " +
        ST.cur.pp +
        " · Refractory " +
        ST.ejac.refractory +
        " turn(s)",
      "",
      "orgasm"
    );
    PROMPT_FN.askDrop();
  },
  ejacNo(i) {
    if (i >= 0 && i < 4) {
      ST.ejac.bonus = [20, 40, 60, 80][i];
      log("No ejaculation", "Ejaculation chance +" + ST.ejac.bonus + "% next attempt");
    }
  },
  askDrop() {
    const held = heldItems();
    if (held.length)
      prompt_("Ejaculation", "Drop all equipped Held items?", [
        { label: "Drop held items", fn: "dropHeld", cls: "primary" }
      ]);
  },
  resist90() {
    const r = rnd(100),
      tot = clamp(r + C.rolls.RES.add, 1, 100);
    log(
      "Resistance vs Surrender",
      "d100=" + r + " → " + tot + (tot >= 90 ? " · regains senses ✓" : " · still obedient"),
      rollBreakdown(C.rolls.RES.list)
    );
    if (tot >= 90) ST.status = ST.status.filter(s => s.name !== "Surrender");
  },
  chaOK() {
    log("Chastity Barrier held", "5 True Damage to the attacking body part / equipment");
  },
  chaFail() {
    const o = ST.chars.find(o => BYKEY[o.key] && BYKEY[o.key].n === "Chastity Barrier");
    if (o) {
      o.fails = (o.fails | 0) + 1;
      log(
        "Chastity Barrier degraded",
        o.fails >= 5
          ? "Destroyed after 5 failures"
          : "Fails: " + o.fails + " → d" + [100, 75, 50, 25, 10][o.fails] + " · repair cost " + o.fails * 100 + " Mana"
      );
    }
  },
  restHalf() {
    rest(0.5, "Short Rest (½)");
  },
  restQuarter() {
    rest(0.25, "Short Rest (¼)");
  },
  restNone() {
    log("Short Rest", "No recovery");
  },
  restRoll(n) {
    const r = rnd(n);
    if (n !== 4 && r > 4 && regRule(ST, "alert") && rollCheck(ST, "STR", 50, "Alert")) {
      log("Alert", "Enemy Territory result " + r + " ignored (Struggle 50+)");
      rest(0.25, "Short Rest (¼)");
      commit();
      return;
    }
    const T =
      n === 4
        ? ["A peaceful Rest: half", "Too risky: quarter", "No time to Rest", "Enemy stumbles upon them: Battle!"]
        : [
            "Safe place: half",
            "Quick breather: quarter",
            "No opportunity to stop",
            "Immediately discovered: Battle!",
            "Opportunist Enemies: start Battle with two limbs Bound",
            "Sneaky Enemies start Battle with Stealth",
            "Aggressive Enemies: AP halved on first turn",
            "Prepared Enemies: +20 to their rolls this battle"
          ];
    log((n === 4 ? "Hostile Surroundings" : "Enemy Territory") + " rest roll", "d" + n + " = " + r + ": " + T[r - 1]);
    if (r === 1) rest(0.5, "Short Rest (½)");
    else if (r === 2) rest(0.25, "Short Rest (¼)");
  }
};
let compute_ = () => {
  C = compute(ST);
};
function rest(f, label) {
  {
    const b = bcRestBlocked(ST);
    if (b) {
      log(label, b);
      return;
    }
  }
  const pr = regRule(ST, "powerRest");
  const ff = pr ? 1 : f;
  C.parts.forEach(p => {
    if (C.cyber.parts.has(p.n)) return;
    const mx = C.maxOf(p.n);
    ST.hp[p.n] = Math.min(mx, C.hpOf(p.n) + fl(mx * ff));
  });
  ST.cur.mm = Math.min(C.stats.MM, ST.cur.mm + fl(C.stats.MM * ff));
  if (regRule(ST, "coolDown")) ST.cur.pp = Math.max(0, ST.cur.pp - 250);
  if (pr) ST.cur.sp = C.stats.SP;
  log(
    label,
    (pr ? "Power Rest: full" : "Recovered " + Math.round(ff * 100) + "%") +
      " HP & Mana" +
      (regRule(ST, "coolDown") ? " · Cool Down: PP −250" : "")
  );
  {
    const L = bcRest(ST, "short");
    if (L.length) log("Blessings & Curses", L.join(" · "));
  }
}

function endTurn() {
  const s = C.stats;
  const notes = [];
  {
    const k = ST.cur.inBattle ? imbueRollKey() : null;
    if (k) {
      const d = imbueDue(k);
      if (d.L.length) {
        if (ST.cur.ap >= d.ap) notes.push("End of turn: " + imbuePay(d));
        else notes.push("Not enough AP left to Imbue " + d.L.join(", ") + " (" + d.ap + " AP)");
      }
    }
  }
  ST.cur.turn++;
  ST.cur.sensThisTurn = 0;
  ST.cur.discount = 0;
  // outside battle, Pleasure goes down 10 every Post (Base Mechanics, Pleasure Reduction)
  if (!ST.cur.inBattle && auto("turnOther") && (ST.cur.pp | 0) > 0) {
    const b = ST.cur.pp;
    ST.cur.pp = Math.max(0, b - 10);
    notes.push("Outside battle: PP " + b + " → " + ST.cur.pp);
  }
  {
    const cr = carryAP(ST);
    if (cr && auto("turnAP")) notes.push("Patience Is A Virtue: +" + cr + " AP carried");
    ST.cur.carry = cr;
  }
  {
    const ft = freeTurn(ST);
    if (ft) notes.push(ft);
  }
  if (auto("turnAP")) {
    ST.cur.ap = Math.max(0, s.AP + (ST.cur.carry | 0) - (ST.cur.apDebt | 0));
    if (ST.cur.apDebt) {
      notes.push("−" + ST.cur.apDebt + " AP spent in advance (" + DTF + ")");
      ST.cur.apDebt = 0;
    }
  }
  if (ST.cur.manaAura && auto("turnOther")) {
    const L = TABS.filter(
      t =>
        t !== ST &&
        (rangeBetween(ST, t) === "Near" || (regBoost(ST, "manaAuraFar") && rangeBetween(ST, t) === "Far")) &&
        isAlly(t, ST)
    );
    const each = ST.cur.manaAura;
    let given = 0;
    L.forEach(t => {
      const n = Math.min(each, manaHave(ST));
      if (n > 0) {
        manaSpend(ST, n);
        t.cur.mm += n * grantX(ST, t);
        given += n;
      }
    });
    if (L.length && ST.cur.ap > 0) ST.cur.ap--;
    notes.push("Mana Aura: " + given + " Mana to " + L.length + " ally/allies" + (L.length ? ", −1 AP" : ""));
  }
  const stunted = ST.status.some(x => x.name === "Stunted" || x.name === "Heartache"),
    burn = ST.status.some(x => x.name === "Mana Burn");
  if (!auto("turnMR")) {
  } else if (fxFlag(ST, "noMR")) notes.push("No Mana Recovery (" + fxFlag(ST, "noMR").name + ")");
  else if (!stunted) {
    const before = ST.cur.mm;
    if (burn) ST.cur.mm = Math.max(0, ST.cur.mm - Math.max(0, s.MR));
    else {
      const g = Math.max(0, s.MR - (ST.cur.mrDebtNext | 0)),
        cap = Math.max(s.MM, ST.cur.mm),
        over = Math.max(0, ST.cur.mm + g - cap);
      ST.cur.mm = clamp(ST.cur.mm + g, 0, cap);
      if (over) gemOverflow(ST, over, notes);
    }
    notes.push("Mana " + before + "→" + ST.cur.mm + (burn ? " (Mana Burn)" : ""));
    if (s.HAIRMR && s.HAIRMM) ST.cur.hair = Math.min(s.HAIRMM, (ST.cur.hair | 0) + s.HAIRMR);
  } else notes.push("No Mana recovery (Stunted/Heartache)");
  gemTurn(notes);
  formTurn(ST, notes);
  const tick = a =>
    a.filter(x => {
      if (x.next || x.turns == null) return true;
      x.turns--;
      if (x.turns <= 0) {
        notes.push(x.name + " ended");
        return false;
      }
      return true;
    });
  if (auto("turnTimers")) tickEffects(ST, notes);
  if (ST.cur.rampage === ST.cur.turn - 1)
    addEffect(ST, {
      name: "Rampage: exhausted",
      src: "Rampage",
      turns: 1,
      mods: { "ESC/": 2, "STR/": 2 },
      note: "Escape and Struggle halved this turn"
    }); // Rampage's next turn
  fxTurnStart(ST, notes);
  auraTurnStart(ST, notes);
  bcTurnStart(ST, notes);
  moreTurnStart(ST, notes);
  techTurnStart(ST, notes);
  boostTurnStart(ST, notes);
  rewindSnap(ST);
  ST.items.forEach(o => {
    if (o.hidden === "cleavage" && isExposed(ST, "Chest")) {
      delete o.hidden;
      o.dropped = true;
      o.eq = false;
      itemEvent(ST, o, "dropped");
      notes.push(itemName(o) + " falls out of her cleavage");
    }
  });
  if (auto("turnOther") && ST.ejac.refractory > 0) ST.ejac.refractory--;
  if (auto("turnOther") && ST.preg.stage && ST.preg.stage !== "B") {
    ST.preg.turn++;
    const per = ST.preg.mode === "Slow" ? 20 : 2;
    const ns = Math.min(5, 1 + fl(ST.preg.turn / per));
    if (ns !== ST.preg.stage) {
      ST.preg.stage = ns;
      notes.push("Pregnancy stage " + ns);
    }
    const lim = ST.preg.mode === "Slow" ? 100 : 10;
    if (ST.preg.turn >= lim)
      prompt_("Birthing", "The pregnancy has reached its turn limit. Give birth now (or delay until after battle)?", [
        { label: "Give birth", fn: "birth", cls: "primary" }
      ]);
  }
  if (auto("turnOther")) bleedTick(ST, notes);
  shakePrompts(ST);
  if (ST.status.some(x => x.name === "Mindbreak"))
    prompt_(
      "Mindbreak",
      "Make a Resistance Roll at the start of the turn (≥80 from the status, ≥50 from a Sensitivity result; −10 per failure).",
      [{ label: "Roll Resistance", fn: "mindbreakRoll", cls: "alt" }]
    );
  log("End of turn → Turn " + ST.cur.turn, notes.join(" · "));
}
PROMPT_FN.birth = () => {
  ST.preg.stage = "B";
  ST.preg.turn = 0;
  log("Birth", "Post-birth effects for 5 turns");
  ST.temps.push({
    id: uid(),
    name: "After birth",
    src: "Pregnancy",
    mods: {},
    turns: 5,
    note: "Post-birth Tiredness −24, Pussy Struggle −10, Breast PP ×5, lactation (MJ ×3)."
  });
};
PROMPT_FN.mindbreakRoll = () => {
  const r = rnd(100),
    tot = clamp(r + C.rolls.RES.add, 1, 100);
  log("Resistance vs Mindbreak", "d100=" + r + " → " + tot, rollBreakdown(C.rolls.RES.list));
};

// ---- in-page dialogs (native confirm/prompt/alert are blocked in some viewers) ----
function dlg(msg, opts) {
  return new Promise(res => {
    const m = $("#modal");
    const inp = opts.input !== undefined;
    m.innerHTML = `<div class="box" role="dialog" aria-modal="true" style="max-width:480px"><div style="white-space:pre-wrap">${esc(msg)}</div>${inp ? `<input id="dlgIn" style="margin-top:10px" value="${esc(opts.input)}">` : ""}<div class="flex" style="margin-top:14px;justify-content:flex-end">${opts.cancel ? `<button id="dlgNo">${esc(opts.cancel)}</button>` : ""}<button class="primary" id="dlgOk">${esc(opts.ok || "OK")}</button></div></div>`;
    m.hidden = false;
    let closed = false;
    const done = v => {
      if (closed) return;
      closed = true;
      m.hidden = true;
      m.innerHTML = "";
      m.removeEventListener("click", bg);
      document.removeEventListener("keydown", kd, true);
      res(v);
    };
    const bg = ev => {
      if (ev.target === m) done(inp ? null : false);
    };
    m.addEventListener("click", bg);
    const kd = ev => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        done(inp ? null : false);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        done(inp ? $("#dlgIn").value : true);
      }
    };
    document.addEventListener("keydown", kd, true);
    $("#dlgOk").onclick = ev => {
      ev.stopPropagation();
      done(inp ? $("#dlgIn").value : true);
    };
    if (opts.cancel)
      $("#dlgNo").onclick = ev => {
        ev.stopPropagation();
        done(inp ? null : false);
      };
    (inp ? $("#dlgIn") : $("#dlgOk")).focus();
  });
}
const ask = (msg, ok) => dlg(msg, { ok: ok || "OK", cancel: "Cancel" });
// a Lewd or Violate Roll with one's own Covered Cock, Pussy or Ass: offer to displace every piece covering it (Armor can't be
// displaced) for 1 AP, then roll. false: they cancelled (no roll); true: roll (doCombatRoll still refuses a part left Covered)
function displaceOwn(st, cp) {
  const L = (st.clothes || []).filter(
    c => c.eq !== false && c.parts && c.parts[cp] && c.layer !== "Armor" && !c.parts[cp].disp
  );
  L.forEach(c => (c.parts[cp].disp = true));
  return L;
}
async function coveredOffer(sr) {
  const R = ST.roll,
    key = ROLLS.includes(R.type) ? R.type : sr && !sr.spell ? srKey(sr) : null;
  const z = { Cock: "CK", Pussy: "P", Ass: "A" }[R.part || ""];
  if (!(key === "LEW" || key === "VIO") || !z || !zoneCovered(ST, z)) return true;
  const cp = ZONE_PART[z];
  const L = (ST.clothes || []).filter(
    c => c.eq !== false && c.parts && c.parts[cp] && c.layer !== "Armor" && !c.parts[cp].disp
  );
  if (!L.length) return true; // only Armor covers it: the roll explains
  if (inBattle() && ST.cur.ap < 1) return true;
  if (
    !(await ask(
      "Their " +
        R.part +
        " is Covered (" +
        L.map(c => c.name).join(", ") +
        "). Displace all clothing covering it for 1 AP, then make the " +
        RNAME[key] +
        " Roll?",
      "Displace (1 AP) and roll"
    ))
  )
    return false;
  displaceOwn(ST, cp);
  if (inBattle()) ST.cur.ap--;
  log("Displaced", L.map(c => c.name).join(", ") + " off their " + cp + (inBattle() ? " (1 AP)" : ""));
  C = compute(ST); /* computeFor(ST) would return the cached sheet */
  if (zoneCovered(ST, z)) note("Their " + R.part + " is still Covered (Armor can't be displaced).");
  return true;
}
const askText = (msg, def) => dlg(msg, { input: def ?? "", ok: "OK", cancel: "Cancel" });
const note = msg => dlg(msg, { ok: "OK" });
// ======================= EVENTS =======================
const ACT = {
  expand(el) {
    const v = el.dataset.v === "1",
      O = openOf(ST);
    for (const k in O) O[k] = v;
    ["s1", "s2", "s3", "s4", "s5", "s5a", "s6", "s7", "s8", "s9"].forEach(k => (O[k] = v));
    commit();
  },
  async rollCombat() {
    const sr = curSR(),
      L0 = (ST.log || [])[0];
    if (!(await coveredOffer(sr))) return;
    doCombatRoll();
    commit();
    const L1 = (ST.log || [])[0];
    if (sr && L1 && L1 !== L0) showConfirm(sr.name, L1.body);
  }, // a Special roll: brief confirmation
  rollSens() {
    doSensRoll();
    commit();
  },
  climax() {
    climax();
    commit();
  },
  promptBtn(el) {
    const p = ST.prompts.find(x => x.id === el.dataset.id);
    if (!p) return;
    const b = p.btns[+el.dataset.i];
    ST.prompts = ST.prompts.filter(x => x !== p);
    if (b && PROMPT_FN[b.fn]) PROMPT_FN[b.fn](b.arg);
    commit();
  },
  promptDismiss(el) {
    ST.prompts = ST.prompts.filter(x => x.id !== el.dataset.id);
    commit();
  },
  async clearLog(el, ev) {
    ev && ev.preventDefault();
    ev && ev.stopPropagation();
    if (await ask("Clear the roll log? This cannot be undone.", "Clear log")) {
      ST.log = [];
      commit();
    }
  },
  exportLog(el, ev) {
    ev && ev.preventDefault();
    download(
      (ST.id.name || "character") + "-roll-log.txt",
      ST.log
        .map(
          l =>
            "[Turn " +
            l.turn +
            "] " +
            l.title +
            " — " +
            (l.body || "") +
            (l.mods ? "\n    " + l.mods.replace(/\n/g, "\n    ") : "")
        )
        .join("\n"),
      "text/plain"
    );
  },
  delta(el) {
    const k = el.dataset.k,
      v = +($("#" + el.dataset.src).value || 0);
    const max = { mm: C.stats.MM, sp: C.stats.SP, pp: C.ppMax }[k];
    ST.cur[k] = clamp(
      (ST.cur[k] | 0) + v,
      k === "pp" && regRule(ST, "negativePP") ? (regBoost(ST, "negativePPDouble") ? -2000 : -1000) : 0,
      k === "mm" ? Math.max(max, ST.cur.mm) : max
    );
    commit();
  },
  addMR() {
    ST.cur.mm = Math.min(C.stats.MM, ST.cur.mm + C.stats.MR);
    commit();
  },
  apSpend() {
    ST.cur.ap = Math.max(0, ST.cur.ap - 1);
    commit();
  },
  apReset() {
    ST.cur.ap = C.stats.AP;
    commit();
  },
  endTurn() {
    endTurn();
    commit();
  },
  startBattle() {
    ST.cur.inBattle = true;
    GRA_N.delete(TAB_ID(ST));
    MOVE_LOG = MOVE_LOG.filter(m => m.who !== TAB_ID(ST));
    ["sexHit", "hit1000", "orgBattle", "forcedPP"].forEach(k => delete ST.cur[k]);
    ST.cur.imbued = {};
    ST.cur.abilUsed = {};
    delete ST.cur.innocence;
    ST.cur.henshinUsed = false;
    if (isTransformed(ST)) formSwitch(ST, "base", "Battles start Untransformed");
    ST.cur.turn = 1;
    ST.cur.ap = C.stats.AP;
    ST.cur.corrSpent = 0;
    ST.cur.sensThisTurn = 0;
    ST.orgasms = 0;
    if (C.flags.startPP) {
      ST.cur.pp = Math.min(C.ppMax, ST.cur.pp + C.flags.startPP);
    }
    {
      const L = bcBattleStart(ST);
      if (L.length) log("Blessings & Curses", L.join(" · "));
    }
    log("Battle started", C.flags.startPP ? "Primal Desire: +" + C.flags.startPP + " PP" : "");
    gemLustPrompt("Battle start");
    commit();
  },
  endBattle() {
    {
      const c = corrBattleEnd(ST);
      if (c) log("Corruption", c.slice(3));
    }
    ST.cur.inBattle = false;
    sustainCancel(ST, null, "battle ended");
    ST.cur.fxCD = {};
    if (ST.cur.drained) {
      ST.lvl.level += ST.cur.drained;
      ST.cur.drained = 0;
    }
    bcBattleEnd(ST);
    moreBattleEnd(ST);
    ST.cur.imbued = {};
    ST.cur.free = {};
    ST.cur.freeNext = {};
    ST.cur.ventUsed = [];
    delete ST.cur.autoSug;
    delete ST.cur.autoSugNext;
    delete ST.cur.freeMana;
    ST.traits = ST.traits.filter(o => o.copied !== "Pasteurization");
    if (ENC.fistDeep) ENC.fistDeep = ENC.fistDeep.filter(f => f.by !== TAB_ID(ST) && f.t !== TAB_ID(ST));
    ST.cur.aphroBreath = 0;
    ST.cur.adaptPart = null;
    ST.cur.tight = {};
    if (!regRule(ST, "keepMilk")) trk(ST).mj = 0;
    if (ENC.traps) ENC.traps = ENC.traps.filter(t => t.owner !== TAB_ID(ST));
    if (ENC.charges) ENC.charges = ENC.charges.filter(c => c.t !== TAB_ID(ST));
    ST.temps = [];
    ST.status = ST.status.filter(s =>
      ["Broken", "Severed", "Pregnant", "Lactating", "Airborne", "Hidden"].includes(s.name)
    );
    for (const k in ST.pen) ST.pen[k] = 0;
    ST.bound = {};
    ST.boundStr = {};
    ST.penBy = {};
    ST.boundBy = {};
    const mp = C.parts.find(p => p.n === "Main Body") ? "Main Body" : "Head";
    if (C.hpOf(mp) < 1) ST.hp[mp] = 1;
    ST.prompts = [];
    log("Battle ended", "Temporary effects, binding and penetration cleared; Main Body left with at least 1 HP");
    commit();
  },
  shortRest() {
    ST.cur.repaired = {};
    prompt_("Short Rest", "Choose the danger level (the GM decides it).", [
      { label: "One-Off Threat (½)", fn: "restHalf", cls: "primary" },
      { label: "Hostile Surroundings (roll d4)", fn: "restRoll", arg: 4 },
      { label: "Enemy Territory (roll d8)", fn: "restRoll", arg: 8 },
      { label: "Quarter", fn: "restQuarter" },
      { label: "No recovery", fn: "restNone" }
    ]);
    openSec(ST, "s2");
    commit();
  },
  longRest() {
    {
      const b = bcRestBlocked(ST);
      if (b) {
        log("Long Rest", b);
        commit();
        return;
      }
    }
    ST.cur.repaired = {};
    C.parts.forEach(p => {
      if (!C.cyber.parts.has(p.n)) ST.hp[p.n] = C.maxOf(p.n);
    });
    ST.cur.mm = C.stats.MM;
    ST.cur.sp = C.stats.SP;
    ST.cur.pp = 0;
    ST.cur.corrSpent = 0;
    ST.clothes.forEach(c => {
      for (const p in c.parts) c.parts[p].cd = effMax(c, p);
    });
    for (const L in ST.simple || {})
      for (const p in ST.simple[L]) if (ST.simple[L][p] === "Destroyed") ST.simple[L][p] = "Covered";
    ST.bc.forEach(o => {
      o.temp = o.str;
    });
    ST.temps = [];
    ST.status = ST.status.filter(s => ["Broken", "Severed", "Pregnant", "Lactating"].includes(s.name));
    for (const k in ST.pen) ST.pen[k] = 0;
    ST.bound = {};
    ST.boundStr = {};
    ST.penBy = {};
    ST.boundBy = {};
    {
      const L = bcRest(ST, "long");
      if (L.length) log("Blessings & Curses", L.join(" · "));
    }
    log("Long Rest", "HP, Mana, SP, CD and Corruption restored; PP 0");
    commit();
  },
  damagePart() {
    const p = $("#dmgPart").value;
    let a = +($("#dmgAmt").value || 0);
    const half = C.cyber.parts.has(p) && CY_HALVE.test(p);
    if (half) a = fl(a / 2);
    ST.hp[p] = Math.max(0, C.hpOf(p) - a);
    log("Damage", p + " −" + a + " HP" + (half ? " (cybernetic: halved)" : ""));
    commit();
  },
  healPart() {
    const p = $("#dmgPart").value;
    if (C.cyber.parts.has(p)) {
      note(
        "Cybernetic body parts can only be repaired after Battle by spending Mana equal to the HP lost (or with Tinker). Use the repair button in Characteristics - Advanced, or edit the HP directly."
      );
      return;
    }
    const a = +($("#dmgAmt").value || 0);
    ST.hp[p] = Math.min(C.maxOf(p), C.hpOf(p) + a);
    log("Heal", p + " +" + a + " HP");
    commit();
  },
  rollDN() {
    const r = rnd(C.stats.DNEG);
    log("Damage Negation", "d" + C.stats.DNEG + " = " + r + " damage negated");
    commit();
  },
  addStatus(el) {
    const n = el.value;
    if (!n) return;
    addStatus(n);
    if (n === "Pregnant" && !ST.preg.stage) {
      ST.preg.stage = 1;
      ST.preg.turn = 0;
    }
    if (n === "Lactating") {
    }
    commit();
  },
  rmStatus(el) {
    const s = ST.status[+el.dataset.i];
    ST.status.splice(+el.dataset.i, 1);
    if (s && s.name === "Pregnant") ST.preg.stage = 0;
    commit();
  },
  rmTemp(el) {
    ST.temps.splice(+el.dataset.i, 1);
    commit();
  },
  addTemp() {
    const n = $("#tName").value || "Manual effect",
      k = $("#tKey").value,
      v = +($("#tVal").value || 0),
      tt = $("#tTurns").value,
      nx = $("#tNext").checked;
    ST.temps.push({ id: uid(), name: n, src: "Manual", mods: { [k]: v }, turns: tt === "" ? null : +tt, next: nx });
    commit();
  },
  addClothPreset() {
    const i = ST.ui.clothPick;
    if (i === undefined || i === "") return;
    const c = CLOTHES[+i];
    const parts = {};
    for (const p in c.parts) parts[p] = { cd: c.parts[p], max: c.parts[p] };
    ST.clothes.push({
      id: uid(),
      name: c.n,
      layer: c.layer,
      w: WEIGHTS[c.w] || 0,
      parts,
      eq: true,
      desc: c.d,
      mods: []
    });
    log("Clothing added", c.n + " (" + c.layer + ")");
    clothEnforce(ST.clothes.length - 1, "add");
    commit();
  },
  gotoCloth() {
    openSec(ST, "s7");
    ST.ui.addTab = "cloth";
    ST.ui.cc = ST.ui.cc || {};
    for (const k in ST.ui.cc) if (/^s7:Clothing/.test(k)) ST.ui.cc[k] = false;
    commit();
    const el = $("#clothList") || $('[data-sec="s7"]');
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  },
  addArmor() {
    const w = $("#armorW").value,
      p = $("#armorPart").value;
    ST.clothes.push({
      id: uid(),
      name: w + " Armor (" + p + ")",
      layer: "Armor",
      style: "",
      w: WEIGHTS[w],
      parts: { [p]: { cd: ARMOR_CD[w], max: ARMOR_CD[w] } },
      eq: true,
      mods: []
    });
    clothEnforce(ST.clothes.length - 1, "add");
    commit();
  },
  addClothCustom() {
    const parts = {};
    document.querySelectorAll("[data-cupart]").forEach(el => {
      const v = +el.value;
      if (v > 0) parts[el.dataset.cupart] = { cd: v, max: v };
    });
    if (!Object.keys(parts).length) {
      note("Enter CD for at least one body part.");
      return;
    }
    const t = cuTpl();
    if (t) {
      const miss = cuParts(t.req).filter(p => !parts[p]),
        tot = Object.values(parts).reduce((a, x) => a + x.max, 0);
      if (miss.length) {
        note(t.n + " needs CD on " + miss.join(", ") + " (required).");
        return;
      }
      if (tot > t.max) {
        note(t.n + ": " + tot + " CD is over its Total Max of " + t.max + ".");
        return;
      }
    }
    ST.ui.cuOpen = 1;
    ST.clothes.push({
      id: uid(),
      name: $("#cuName").value || (t ? t.n : "Custom piece"),
      layer: t ? t.layer : $("#cuLayer").value,
      style: "",
      w: t ? WEIGHTS[t.w] || 0 : +($("#cuW").value || 0),
      parts,
      eq: true,
      mods: [],
      custom: t ? t.n : undefined
    });
    clothEnforce(ST.clothes.length - 1, "add");
    commit();
  },
  rmCloth(el) {
    const c = ST.clothes.splice(+el.dataset.i, 1)[0];
    if (c)
      ST.items.forEach(o => {
        if (o.stored === c.id) delete o.stored;
      });
    commit();
  }, // what was stored inside comes back to the inventory
  clothRepair(el) {
    const c = ST.clothes[+el.dataset.i];
    if (!c) return;
    regFire("clothRepaired", ST, c);
    for (const p in c.parts) c.parts[p].cd = effMax(c, p);
    log("Clothing repaired", c.name + " restored to full CD");
    commit();
  },
  clothDmg(el) {
    const i = +el.dataset.i,
      c = ST.clothes[i];
    const pre = el.dataset.p || "";
    const part = ($("#" + pre + "cdPart-" + i) || {}).value,
      amt = +(($("#" + pre + "cdAmt-" + i) || {}).value || 0);
    if (!amt) return;
    if (ST.ui.hitWhole) {
      const P = accessibleParts(ST, c);
      if (!P.length) return;
      hitClothParts(c, P, amt);
    } else {
      if (!part || !c.parts[part]) return;
      hitCloth(c, part, amt);
    }
    commit();
  },
  dashHit() {
    const part = ($("#dashHitSel") || {}).value;
    const amt = +(($("#dashHitAmt") || {}).value || 0);
    if (!part || !amt) return;
    ST.ui.dashHit = part;
    const c = outerPieceAt(ST, part);
    if (!c) {
      log("Nothing to hit", "No clothing covers " + part);
      commit();
      return;
    }
    hitClothParts(c, ST.ui.hitWhole ? accessibleParts(ST, c) : [part], amt);
    commit();
  },
  repairAllCloth() {
    regFire(
      "clothRepaired",
      ST,
      ST.clothes.find(c => c.eq !== false && c.layer !== "Armor")
    );
    ST.clothes.forEach(c => {
      if (c.eq === false) return;
      for (const p in c.parts) c.parts[p].cd = effMax(c, p);
    });
    log("Clothing repaired", "All worn clothing restored to full CD");
    commit();
  },
  dashHitSimple() {
    const p = ($("#dashHitPart") || {}).value;
    const amt = +(($("#dashHitAmt") || {}).value || 0);
    if (!p) return;
    ST.ui.dashHitS = p;
    let msg = "";
    if (ST.cur.sp > 0 && !ST.ui.hitDirect) {
      const b = ST.cur.sp;
      ST.cur.sp = Math.max(0, ST.cur.sp - amt);
      msg = p + ": SP " + b + "→" + ST.cur.sp + " absorbed the hit, clothing untouched";
      log("Clothing hit (simplified)", msg);
    } else {
      const L = simpleTop(ST, p);
      if (L) {
        ST.simple[L] = ST.simple[L] || {};
        ST.simple[L][p] = "Destroyed";
        msg = L + " on " + p + " Destroyed";
        log("Clothing destroyed (simplified)", msg);
      }
    }
    ST.ui.lastHit = msg;
    commit();
  },
  simpleFill() {
    ST.simple = {};
    ST.clothes.forEach(c => {
      if (c.eq === false) return;
      const L = c.layer === "Armor" ? "Overwear" : c.layer;
      for (const p in c.parts) {
        if (effCd(c, p) > 0) {
          ST.simple[L] = ST.simple[L] || {};
          ST.simple[L][p] = "Covered";
        }
      }
    });
    log("Simplified clothing", "Table filled from worn clothing");
    commit();
  },
  simpleRestore() {
    for (const L in ST.simple)
      for (const p in ST.simple[L]) if (ST.simple[L][p] === "Destroyed") ST.simple[L][p] = "Covered";
    commit();
  },
  async simpleClear() {
    if (await ask("Clear the simplified clothing table?", "Clear")) {
      ST.simple = {};
      commit();
    }
  },
  cards(el) {
    const fold = el.dataset.v === "1";
    ST.ui.cardsFolded = fold;
    ST.ui.cc = ST.ui.cc || {};
    (paneRoot() || document.querySelector("#app")).querySelectorAll(".card[data-ckey]").forEach(c => {
      ST.ui.cc[c.dataset.ckey] = fold;
      c.classList.toggle("collapsed", fold);
    });
    persist();
    render();
  },
  gotoAdv(el) {
    openSec(ST, "s5a");
    commit();
    const d = $("#adv-" + el.dataset.i);
    if (d) d.scrollIntoView({ behavior: "smooth", block: "start" });
  },
  addAdv(el) {
    const n = el.dataset.n;
    const e = E.find(x => x.n === n && (x.b === "Body" || x.b === "Soul"));
    if (!e) return;
    const o = { id: uid(), key: e.key, tier: 0, tier2: 0, v: e.v ? e.v[1] : 0, k: {}, c: {}, on: true };
    ST.chars.push(o);
    advOf(o, e);
    log("Characteristic added", e.n);
    commit();
  },
  cyRepair() {
    const lost = [...C.cyber.parts].map(p => [p, Math.max(0, C.maxOf(p) - C.hpOf(p))]).filter(x => x[1] > 0);
    const need = lost.reduce((a, x) => a + x[1], 0);
    if (!need) return;
    if (manaHave(ST) < need) {
      note(
        "Repairing every cybernetic part needs " +
          need +
          " Mana; you have " +
          manaHave(ST) +
          ". Edit HP directly to repair some of them, or use Tinker."
      );
      return;
    }
    manaSpend(ST, need);
    lost.forEach(([p]) => (ST.hp[p] = C.maxOf(p)));
    log("Cybernetics repaired", lost.map(x => x[0] + " +" + x[1]).join(", ") + " · −" + need + " Mana");
    commit();
  },
  castSpell(el) {
    ST.roll.type = "SPELL:" + el.dataset.t;
    openSec(ST, "s2");
    doCombatRoll();
    commit();
  },
  ffiAdd(el) {
    const o = ST.chars[+el.dataset.i];
    const A = advOf(o, BYKEY[o.key]);
    (A.rows = A.rows || []).push({ b: "PR", p: "PR", n: 0 });
    commit();
  },
  ffiRm(el) {
    const o = ST.chars[+el.dataset.i];
    const A = advOf(o, BYKEY[o.key]);
    (A.rows || []).splice(+el.dataset.j, 1);
    commit();
  },
  mbBurst(el) {
    const c = +el.dataset.c;
    if (!c) return;
    const bp = REG_N ? regFirst("burstPay", ST, c, false) : null;
    if (bp && bp.err) {
      note(bp.err);
      return;
    }
    if (!bp) {
      if (manaHave(ST) < c) return;
      manaSpend(ST, c);
    }
    ST.bound = {};
    ST.boundStr = {};
    ST.penBy = {};
    ST.boundBy = {};
    for (const k in ST.pen) ST.pen[k] = 0;
    let off = "";
    ST.peApplied = (ST.peApplied || []).filter(r => {
      const e = BYKEY[r.key];
      if (e && (e.s === "Restraints" || peMeta(e).hole)) {
        off = peOff(ST, r) || off;
        return false;
      }
      return true;
    });
    log(
      "Barrier Burst",
      "Everything Binding or Penetrating is forced off · " + (bp ? bp.txt : "−" + c + " Mana") + off
    );
    commit();
  },
  goto(el) {
    const id = el.dataset.sec;
    openSec(ST, id);
    commit();
    const d = $('[data-sec="' + id + '"]');
    if (d) d.scrollIntoView({ behavior: "smooth", block: "start" });
  },
  addTab(el) {
    ST.ui.addTab = el.dataset.k;
    commit();
  },
  addMod(el) {
    const o = ST[el.dataset.list][+el.dataset.i];
    const n = ($("#addMod-" + el.dataset.list + "-" + el.dataset.i) || {}).value;
    if (!o || !n) return;
    normMods(o);
    if (o.mods.some(m => m.n === n)) return;
    const m = Object.assign({ n }, (MODS[n] || {}).defaults || {});
    o.mods.push(m);
    commit();
  },
  rmMod(el) {
    const o = ST[el.dataset.list][+el.dataset.i];
    if (!o) return;
    normMods(o);
    const m = o.mods[+el.dataset.j];
    o.mods.splice(+el.dataset.j, 1);
    {
      const R = m && MODS[m.n];
      if (R && R.removed) R.removed(o, m);
    }
    commit();
  },
  async addEntry(el) {
    const kind = el.dataset.k;
    const P = ST.ui["pick_" + kind];
    const e = BYKEY[P && P.sel];
    if (!e) return;
    const o = { id: uid(), key: e.key, tier: 0, tier2: 0, v: e.v ? e.v[1] : 0, k: {}, c: {}, on: true };
    const w = reqCheck(e);
    if (kind === "chars" && e.max) {
      const lim = ST.chars.filter(
        x => BYKEY[x.key] && BYKEY[x.key].g === e.g && BYKEY[x.key].s === e.s && BYKEY[x.key].b === e.b
      ).length;
      if (lim >= e.max) w.push("group limit " + e.max + " reached");
    }
    if (w.length && !(await ask("Add " + e.n + " anyway?\n\n• " + w.join("\n• "), "Add anyway"))) return;
    if (kind === "chars") ST.chars.push(o);
    else if (kind === "items") {
      o.eq = true;
      o.qty = 1;
      o.mods = [];
      ST.items.push(o);
    } else {
      ST.traits.push(o);
      if (e.b === "BCTrait") {
        const g = blessFromTrait(ST, e);
        if (g) log("Blessing Trait: " + e.n, g);
      }
    }
    implAdvise(e);
    if (e.b === "Body" && e.n === "Ascension") {
    }
    commit();
  },
  async rmEntry(el) {
    const arr = ST[el.dataset.k];
    const i = +el.dataset.i;
    const o = arr[i];
    const e = o && BYKEY[o.key];
    if (await ask("Remove " + (e ? e.n : "entry") + "?", "Remove")) {
      const j = arr.indexOf(o);
      if (j >= 0) arr.splice(j, 1);
      commit();
      if (el.dataset.k === "chars") lockSweep("Removed " + (e ? e.n : "entry") + ".");
    }
  },
  mvEntry(el) {
    const arr = ST[el.dataset.k],
      i = +el.dataset.i,
      j = i + +el.dataset.d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    commit();
  },
  kset(el) {
    const o = ST[el.dataset.list][+el.dataset.i];
    o.k = o.k || {};
    o.k[+el.dataset.j] = +el.value || 0;
    commit();
  },
  ctog(el) {
    const o = ST[el.dataset.list][+el.dataset.i];
    o.c = o.c || {};
    o.c[el.dataset.label] = el.checked;
    commit();
  },
  // dropping an item on purpose: 0 AP; it lies on the ground at their Position, where anyone there can pick it up (worn
  // Apparel counts as worn clothing: take it off first)
  dropOwn(el) {
    const o = ST.items[+el.dataset.i];
    if (!o || o.dropped) return;
    const e = BYKEY[o.key];
    if (o.eq && e && e.g === "Apparel") {
      note("Take it off first: worn Apparel can't be dropped.");
      return;
    }
    const n = itemName(o),
      where = itemDrop(ST, o, "dropped by " + tabName(ST));
    log("Dropped " + n, "0 AP" + (where ? " · on the ground" + where : " · marked dropped (no Position)"));
    commit();
  },
  pickUp(el) {
    const o = ST.items[+el.dataset.i];
    o.dropped = false;
    o.eq = true;
    itemEvent(ST, o, "equip");
    if (auto("equipAP") && ST.cur.inBattle && !regRule(ST, "quickRetrieval")) {
      const c = regRule(ST, "quickDraw") ? 0 : 1;
      if (c) {
        ST.cur.ap = Math.max(0, ST.cur.ap - c);
        log("Picked up " + (o.label || BYKEY[o.key].n), "−1 AP");
      }
    }
    commit();
  },
  traitTab(el) {
    ST.ui.traitTab = el.dataset.k;
    commit();
  },
  async addBC() {
    const P = ST.ui.pick_bc;
    const e = BYKEY[P.sel];
    if (!e) return;
    if (
      ST.bc.some(o => o.loc === P.loc && BYKEY[o.key] && BYKEY[o.key].b !== e.b) &&
      !(await ask(
        "That location already holds a " +
          (e.b === "Curse" ? "Blessing" : "Curse") +
          ". A Curse cannot be placed on a Blessing (it must corrupt it). Place anyway?",
        "Place anyway"
      ))
    )
      return;
    const e2 = e.b === "Blessing" && P.sel2 && BYKEY[P.sel2];
    const s1 = e2 && !TABS.some(t => regBoost(t, "generousFull")) ? fl((+P.str || 0) / 2) : +P.str || 0;
    ST.bc.push({ id: uid(), key: e.key, str: s1, temp: s1, loc: P.loc, tier: 0, c: {}, k: {}, v: e.v ? e.v[1] : 0 });
    if (e.b === "Blessing") {
      const c = corrEvent(ST, -2, "blessed");
      if (c) log("Corruption", c.slice(3));
    }
    if (e2) {
      ST.bc.push({
        id: uid(),
        key: e2.key,
        str: s1,
        temp: s1,
        loc: P.loc,
        tier: 0,
        c: {},
        k: {},
        v: e2.v ? e2.v[1] : 0
      });
      P.sel2 = "";
    }
    implAdvise(e2 && implOf(e2) && !implOf(e) ? e2 : e);
    log(
      (e.b === "Curse" ? "Cursed" : "Blessed") + ": " + e.n + (e2 ? " and " + e2.n + " (Generous Split)" : ""),
      "Strength " + s1 + " on " + P.loc
    );
    commit();
  },
  addFavored() {
    const e = BYKEY[ST.ui.pick_bc.sel];
    if (e && e.b === "Curse") {
      ST.favored = (ST.favored ? ST.favored + "\n" : "") + e.n;
      commit();
    }
  },
  async resistCurse(el) {
    const o = ST.bc[+el.dataset.i];
    const e = BYKEY[o.key];
    const loc = (BC_LOCS.find(x => x[0] === o.loc) || [0, 0])[1];
    const z = C.g("RES", "CUR");
    const r = rnd(C.dice.RES || 100);
    const tot = clamp(fl(r * C.rolls.RES.factor) + C.rolls.RES.add + z.add + loc, 1, C.dice.cap || 100);
    const str = e.b === "Curse" ? o.str : +(await askText("Strength of the incoming Curse?", "50")) || 0;
    const ok = tot >= str;
    if (e.b === "Blessing" && !ok) {
      const drop = regReduce("blessingDrop", ST, 10, o);
      o.temp = Math.max(0, (o.temp ?? o.str) - drop);
    }
    log(
      "Resistance vs " + (e.b === "Curse" ? e.n : "Curse on " + o.loc),
      "d" +
        (C.dice.RES || 100) +
        "=" +
        r +
        " → " +
        tot +
        " vs Strength " +
        str +
        (ok ? " ✓ resisted" : " ✕ failed") +
        (e.b === "Blessing" && !ok ? " · " + e.n + " weakened to " + o.temp : ""),
      [rollBreakdown(C.rolls.RES.list), z.add ? "vs Curse " + sgn(z.add) : "", "location " + o.loc + " " + sgn(loc)]
        .filter(Boolean)
        .join("\n")
    );
    commit();
  },
  awardEP() {
    const n = +$("#epPick").value || 0,
      g = n > 0 ? regReduce("epGain", ST, n) : n;
    ST.lvl.ep = (ST.lvl.ep | 0) + g;
    if (g !== n) log("EP", "+" + g + " (of " + n + ")");
    commit();
  },
  levelUp() {
    if (ST.lvl.ep < C.epNeed) return;
    ST.lvl.ep -= C.epNeed;
    ST.lvl.level++;
    log("Level up!", "Now level " + ST.lvl.level + ". Choose the upgrade in section 1.");
    commit();
  },
  ejaculate(el) {
    if (auto("corrTrack")) ST.cur.orgBattle = 1;
    if (el.dataset.k === "Forced") PROMPT_FN.ejacForced(-1);
    else {
      {
        const ch = cumHook(ST, true);
        if (ch) log("Semen", ch.slice(3));
      }
      {
        const iv = invigCum(ST, false, 0);
        if (iv) log("Invigorating Cum", iv);
      }
      {
        const be = bcEjac(ST, false);
        if (be) log("Curses", be);
      }
      const b = ST.cur.pp;
      ST.cur.pp = Math.max(0, ST.cur.pp - 800);
      ST.ejac.refractory = refractoryTurns(ST);
      ST.ejac.consec = 0;
      ST.ejac.delays = 0;
      ST.orgasms++;
      log("Willing Ejaculation", "PP " + b + " → " + ST.cur.pp, "", "orgasm");
      PROMPT_FN.askDrop();
    }
    commit();
  },
  // Masturbation (Base Mechanics): 1 AP, a Lewd Roll on a chosen part not under Armor; no Sensitivity Roll unless forced; at 1000 PP
  // it brings an Orgasm (Pussy / Ass) without the negative effects, and a Cock rolls the Willing Ejaculation chance
  masturbate() {
    const z = ST.roll.zone || "P",
      cp = ZONE_PART[z];
    if (
      cp &&
      (ST.clothes || []).some(c => c.eq !== false && c.layer === "Armor" && c.parts && c.parts[cp] && effCd(c, cp) > 0)
    ) {
      note("That body part is covered by an Armor Piece.");
      return;
    }
    if (inBattle() && ST.cur.ap < 1) {
      note("Needs 1 AP.");
      return;
    }
    if (inBattle()) ST.cur.ap--;
    const d = C.dice.LEW || 10,
      raw = rnd(d);
    let t = "Lewd Roll " + raw + " (d" + d + ") on their " + (ZONENAME[z] || z);
    if ((z === "P" || z === "A") && ST.cur.pp >= 1000) {
      climax();
      t += " · Orgasm (PP −800, no negative effects)";
    } else if (z === "CK" && !(ST.ejac.refractory > 0)) {
      const hit = raw > d * 0.8;
      if (hit)
        prompt_(
          "Willing Ejaculation",
          "Masturbating: roll " + raw + " is in the top 20 %. Ejaculate, or Delay it for 0 AP.",
          [
            { label: "Ejaculate", fn: "willingEjac", cls: "primary" },
            { label: "Delay (0 AP)", fn: "willingDelay" }
          ]
        );
      t += hit ? " · Willing Ejaculation chance" : "";
    }
    log("Masturbation", t + (inBattle() ? " (1 AP)" : ""));
    commit();
  },
  // expose one's own Breasts, Ass or Genitalia without unequipping (1 AP in battle), or cover them again (1 AP; the clothing needs 1+ CD)
  exposeSelf(el) {
    const cp = el.dataset.p,
      on = el.dataset.v === "1";
    if (inBattle() && ST.cur.ap < 1) {
      note("Needs 1 AP.");
      return;
    }
    const L = (ST.clothes || []).filter(c => c.eq !== false && c.parts && c.parts[cp] && c.layer !== "Armor");
    if (!on && !L.some(c => effCd(c, cp) > 0)) {
      note("Nothing with CD left to cover it.");
      return;
    }
    L.forEach(c => {
      if (on) c.parts[cp].disp = true;
      else delete c.parts[cp].disp;
    });
    if (inBattle()) ST.cur.ap--;
    log(on ? "Exposed" : "Covered again", cp + (inBattle() ? " (1 AP)" : ""));
    commit();
  },
  delayEjac() {
    const mx = regRule(ST, "longEjacDelay") ? 6 : 3;
    if (regRule(ST, "noEjacDelay")) {
      note("Firehose: Ejaculation cannot be delayed.");
      return;
    }
    if (ST.ejac.delays >= mx) {
      note("No delays left.");
      return;
    }
    ST.ejac.delays++;
    log("Ejaculation delayed", ST.ejac.delays + "/" + mx);
    commit();
  },
  saves() {
    openSaves();
  },
  dupOnce() {
    ACT.tabDup();
    $("#modal").hidden = true;
    showConfirm("Copy added", tabName(ST) + " opened in a new tab");
  },
  exportJSON() {
    download(
      (ST.id.name || "character").replace(/[^\w-]+/g, "_") + ".json",
      JSON.stringify(Object.assign({ cc: APP.name + " v" + APP.version }, ST), null, 1),
      "application/json"
    );
  },
  showVersion() {
    $("#modal").innerHTML =
      `<div class="box"><h3 style="margin-top:0">${esc(APP.name)} <span class="muted">v${esc(APP.version)}</span></h3>${APP.changelog.map(c => `<div style="margin-top:8px"><b>v${esc(c.v)}</b> <span class="muted small">${esc(c.date || "")}</span><ul class="small" style="margin:4px 0 0 18px;padding:0">${c.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul></div>`).join("")}<div class="flex" style="margin-top:12px"><button data-a="closeModal" style="margin-left:auto">Close</button></div></div>`;
    $("#modal").hidden = false;
  },
  importJSON() {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = ".json,application/json";
    inp.onchange = () => {
      const f = inp.files[0];
      if (f) f.text().then(importChars, e => note("Could not read that file: " + e.message));
    };
    inp.click();
  },
  copyRaw() {
    const t = rawSheet();
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
      .then(
        () => log("Raw sheet copied", ""),
        () => {
          const ta = $("#rawOut");
          ta.select();
          document.execCommand("copy");
        }
      )
      .finally(() => commit());
  },
  dlRaw() {
    download((ST.id.name || "character").replace(/[^\w-]+/g, "_") + ".txt", rawSheet(), "text/plain");
  },
  printSheet() {
    window.print();
  },
  closeModal() {
    $("#modal").hidden = true;
  },
  async saveAs() {
    const n = await askText("Save this character as:", ST.id.name || "Character");
    if (!n) {
      openSaves();
      return;
    }
    const all = loadAll();
    all.slots = all.slots || {};
    all.slots[n] = JSON.parse(JSON.stringify(ST));
    saveAll(all);
    openSaves();
  },
  async loadSlot(el) {
    const all = loadAll();
    const s = all.slots && all.slots[el.dataset.n];
    if (!s) return;
    if (await ask("Open " + el.dataset.n + " in a new tab?", "Open")) {
      openTab(JSON.parse(JSON.stringify(s)));
      encNormalize();
      importGroup(ST);
      $("#modal").hidden = true;
      commit();
    } else openSaves();
  },
  async delSlot(el) {
    if (!(await ask("Delete saved character " + el.dataset.n + "?", "Delete"))) {
      openSaves();
      return;
    }
    const all = loadAll();
    delete all.slots[el.dataset.n];
    saveAll(all);
    openSaves();
  },
  async newChar() {
    openTab(newState());
    $("#modal").hidden = true;
    commit();
  }
};
function openSaves() {
  const all = loadAll();
  const slots = Object.keys(all.slots || {});
  $("#modal").innerHTML =
    `<div class="box"><h3 style="margin-top:0">Characters</h3><p class="small muted">Every open tab autosaves in this browser. The compendium below keeps saved characters after their tab is closed: save the current one with Save current as…, and importing a JSON file saves every character in it here (you choose whether to open them in tabs too). Loading one adds a new tab.</p>
  <div class="flex"><button class="primary" data-a="saveAs">Save current as…</button><button data-a="newChar">New character</button><button data-a="dupOnce" title="Open one copy of the current character in a new tab">Add a copy of ${esc(tabName(ST) || "this character")}</button><button data-a="closeModal" style="margin-left:auto">Close</button></div>
  <div class="flex" style="margin-top:8px"><span class="small muted">Files:</span><button class="sm" data-a="exportJSON" title="This character as a .json file">Export character</button><button class="sm" data-a="exportEncounter" title="Every open tab in one file; Import opens them all again">Export all tabs</button><button class="sm" data-a="clOpen" title="Every character's combat log in one file, in the order things happened">Export combat log</button><button class="sm" data-a="importJSON" title="Save the characters in a .json file to the compendium, and open them in new tabs if you like">Import from file</button></div>
  <div class="small" style="margin-top:10px"><b>Compendium</b> <span class="muted">(saved characters)</span></div><table style="margin-top:4px">${slots.map(n => `<tr><td>${esc(n)}</td><td class="num"><button class="sm" data-a="loadSlot" data-n="${esc(n)}">Load</button> <button class="sm danger" data-a="delSlot" data-n="${esc(n)}">Delete</button></td></tr>`).join("") || '<tr><td class="muted">No saved slots yet.</td></tr>'}</table>${examplesHTML()}</div>`;
  $("#modal").hidden = false;
}
// Import from file: every character in it is saved to the compendium (the saved slots; same uid → that slot is updated), then
// opened in new tabs if the user wants. New tabs join a group by type (IMPORT_GROUP) unless the file is an encounter that keeps its own groups.
function slotPut(s) {
  const all = loadAll();
  all.slots = all.slots || {};
  const c = migrate(JSON.parse(JSON.stringify(s)));
  delete c.cc;
  c.incoming = [];
  const base = (c.id.name || "Character").trim() || "Character";
  let n = base,
    k = 2;
  while (all.slots[n] && all.slots[n].uid !== c.uid) n = base + " (" + k++ + ")";
  all.slots[n] = c;
  saveAll(all);
  return (loadAll().slots || {})[n] ? n : "";
}
// a new tab joins Group 1 (Heroines), 2 (Enemies, Villains) or 3 (Distinguished); with fewer groups open it keeps its own new group
const IMPORT_GROUP = { Heroine: 0, Enemy: 1, Villain: 1, Distinguished: 2 };
function importGroup(st) {
  const i = IMPORT_GROUP[st.id.type],
    me = TAB_ID(st),
    g = groupOf(st),
    t = i == null ? null : ENC.groups[i];
  if (!g || !t || t === g) return;
  g.members = g.members.filter(m => m !== me);
  t.members.push(me);
  encNormalize();
}
async function importChars(t) {
  let d, L;
  try {
    d = JSON.parse(t);
    L = (Array.isArray(d) ? d : d && Array.isArray(d.tabs) ? d.tabs : [d]).filter(
      s => s && typeof s === "object" && s.id
    );
    if (!L.length) throw new Error("there are no characters in it");
  } catch (e) {
    note("Could not read that file: " + e.message);
    return;
  }
  const ok = L.map(slotPut).filter(Boolean),
    one = L.length === 1;
  const msg = [
    ok.length
      ? (one ? ok[0] + " was saved" : ok.length + " characters were saved") +
        " to the compendium (Characters → Compendium):\n• " +
        ok.join("\n• ")
      : "",
    ok.length < L.length
      ? L.length -
        ok.length +
        " could not be saved (the browser's storage is full or blocked); they can still be opened in tabs."
      : "",
    "Open " + (one ? "it" : "them") + " in new tabs too?"
  ]
    .filter(Boolean)
    .join("\n\n");
  if (!(await dlg(msg, { ok: one ? "Open in a new tab" : "Open in new tabs", cancel: "Compendium only" }))) {
    openSaves();
    return;
  }
  const before = L.map(s => s.uid);
  L.forEach(x => openTab(x, true));
  encNormalize();
  if (d && d.enc && L.every((s, i) => !before[i] || TABS.some(t => t.uid === before[i]))) {
    const ids = new Set(before);
    ENC.groups = ENC.groups.filter(g => !g.members.some(m => ids.has(m))).concat(d.enc.groups || []);
    Object.assign(ENC.rel, d.enc.rel || {});
  } else {
    const opened = TABS.slice(-L.length);
    opened
      .slice()
      .sort((a, b) => (IMPORT_GROUP[a.id.type] ?? 9) - (IMPORT_GROUP[b.id.type] ?? 9))
      .forEach(importGroup);
  }
  $("#modal").hidden = true;
  commit();
}
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}

document.addEventListener("click", ev => {
  const ct = ev.target.closest("h4.ctitle");
  if (ct && !ev.target.closest("button,input,select,textarea,label,a,[data-tip]")) {
    const card = ct.parentElement;
    const k = card.dataset.ckey;
    ST.ui.cc = ST.ui.cc || {};
    ST.ui.cc[k] = !card.classList.contains("collapsed");
    card.classList.toggle("collapsed", ST.ui.cc[k]);
    persist();
    return;
  }
  const el = ev.target.closest("[data-a]");
  if (!el || el.dataset.ev === "change" || el.tagName === "DETAILS") return;
  if (el.closest("summary") && el.tagName === "BUTTON") ev.preventDefault();
  const f = ACT[el.dataset.a];
  if (f) f(el, ev);
});
document.addEventListener("change", ev => {
  const el = ev.target;
  if (el.dataset.bind) {
    const sm = el.dataset.bind.match(/^clothes\.(\d+)\.mods\.\d+\.style$/);
    let full = null;
    if (sm) {
      const c = ST.clothes[+sm[1]];
      full = {};
      for (const p in c.parts) full[p] = effCd(c, p) >= effMax(c, p);
    }
    const v = parseVal(el);
    setPath(el.dataset.bind, v);
    if (full) {
      const c = ST.clothes[+sm[1]];
      c.style = v;
      for (const p in c.parts) if (full[p]) c.parts[p].cd = effMax(c, p);
    }
    afterBind(el.dataset.bind, v);
    commit();
    return;
  }
  if (el.dataset.a && el.dataset.ev === "change") {
    const f = ACT[el.dataset.a];
    if (f) f(el, ev);
  }
});
document.addEventListener(
  "toggle",
  ev => {
    const d = ev.target;
    if (!(d instanceof HTMLDetailsElement)) return;
    const pn = d.closest(".pane[data-pane]");
    const S0 = (pn && tabOf(pn.dataset.pane)) || ST;
    if (d.dataset.sec) {
      if (d.dataset.sec === "s0") TABS.forEach(t => (openOf(t).s0 = d.open));
      else openOf(S0)[d.dataset.sec] = d.open;
      persist();
    } else if (d.dataset.a === "sensOpen") {
      S0.ui.sensOpen = d.open;
      persist();
    } else if (d.dataset.a === "rollMore") {
      S0.ui.rollMore = d.open;
      persist();
    } else if (d.dataset.a === "clLine") {
      (S0.ui.clLine = S0.ui.clLine || {})[d.dataset.id] = d.open;
      persist();
    } else if (d.dataset.a === "logToggle") {
      if (layoutOn()) S0.ui.logOpenSplit = d.open;
      else S0.ui.logOpen1 = d.open;
      persist();
    } else if (d.dataset.a === "clothOpen") {
      S0.ui.clothOpen = d.open;
      persist();
    } else if (d.dataset.a === "cyCat") {
      S0.ui["cyc_" + d.dataset.cat] = d.open;
      persist();
    }
  },
  true
);
const tipEl = $("#tip");
document.addEventListener("mouseover", ev => {
  const el = ev.target.closest("[data-tip]");
  if (!el || !TIPS[el.dataset.tip]) {
    tipEl.style.display = "none";
    return;
  }
  tipEl.innerHTML = TIPS[el.dataset.tip];
  tipEl.style.display = "block";
});
document.addEventListener("mousemove", ev => {
  if (tipEl.style.display !== "block") return;
  const w = tipEl.offsetWidth,
    h = tipEl.offsetHeight;
  let x = ev.clientX + 14,
    y = ev.clientY + 14;
  if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
  if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
  tipEl.style.left = Math.max(4, x) + "px";
  tipEl.style.top = Math.max(4, y) + "px";
});
document.addEventListener("mouseout", ev => {
  if (!ev.relatedTarget || !ev.relatedTarget.closest || !ev.relatedTarget.closest("[data-tip]"))
    tipEl.style.display = "none";
});
$("#modal").addEventListener("click", ev => {
  if (ev.target.id === "modal") $("#modal").hidden = true;
});

// ======================= BOOT =======================
(function boot() {
  const all = loadAll();
  TABS = (all.tabs && all.tabs.length ? all.tabs : [all.current || newState()]).map(migrate);
  const ids = new Set();
  TABS.forEach(s => {
    if (ids.has(s.uid)) s.uid = uid();
    ids.add(s.uid);
  });
  ST = TABS[clamp(all.active | 0, 0, TABS.length - 1)];
  ENC = all.enc || { groups: [], rel: {} };
  Object.assign(AUTO, all.auto || {});
  Object.assign(LAYOUT, all.layout || {});
  try {
    render();
  } catch (err) {
    console.error(err);
    document.getElementById("app").innerHTML =
      '<div class="card"><b>Something went wrong loading the saved character.</b><pre>' +
      esc(err.stack || err) +
      "</pre><button onclick=\"localStorage.removeItem('" +
      SAVEKEY +
      "');location.reload()\">Reset saved data</button></div>";
  }
})();

// Base Mechanics: damage to worn clothing first depletes SP, and damage beyond SP is still fully blocked.
// Styles with noSP ignore SP; spX multiplies damage to SP (reg/styles.js). "Bypass SP" (ST.ui.hitDirect) sends the hit straight to CD.
function hitCloth(c, part, amt) {
  const sty = styleOf(c);
  let msg;
  const ip = ipState(ST);
  if (ip.pro.has("Clothing")) amt = fl(amt / 2);
  if (ip.bad.has("Clothing")) amt *= 2;
  const SR_ = styleRec(sty);
  if (ST.cur.sp > 0 && !SR_.noSP && !ST.ui.hitDirect) {
    const d = SR_.spX ? amt * SR_.spX : amt,
      b = ST.cur.sp;
    ST.cur.sp = Math.max(0, ST.cur.sp - d);
    msg =
      c.name +
      " (" +
      part +
      "): SP " +
      b +
      "→" +
      ST.cur.sp +
      " absorbed the hit" +
      (SR_.spX ? " (" + sty + ": ×" + SR_.spX + ")" : "") +
      ", CD unchanged" +
      fauxPas(b - ST.cur.sp);
    log("Clothing hit", msg);
  } else {
    const b = effCd(c, part);
    c.parts[part].cd = Math.max(0, b - amt);
    msg =
      c.name +
      " (" +
      part +
      "): CD " +
      b +
      "→" +
      c.parts[part].cd +
      (c.parts[part].cd === 0 ? " (destroyed, next layer exposed)" : "");
    log("Clothing damaged", msg);
  }
  ST.ui.lastHit = msg;
}

// ---- binding, applied Pacification Equipment, Gemstone Host & R.A.P.E actions
// a hold that needs several successful Escapes in the same turn (st.cur.simEsc = {by, need, label}: Full Nelson / Mating Press, a coil):
// a success on a part it holds counts; when enough different parts succeed in one turn, every part it holds is freed. true = handled
function simEscHit(st, part) {
  const s = st.cur.simEsc,
    b = (st.boundBy || {})[part];
  if (!s || !b || b.by !== s.by) return false;
  if (s.turn !== st.cur.turn) {
    s.turn = st.cur.turn;
    s.got = [];
  }
  if (!s.got.includes(part)) s.got.push(part);
  const held = Object.keys(st.bound).filter(p => st.bound[p] && (st.boundBy || {})[p] && st.boundBy[p].by === s.by),
    need = Math.min(s.need, held.length);
  if (s.got.length < need) {
    st.cur._simTxt = s.label + ": " + s.got.length + " of " + need + " Escapes this turn (all in the same turn)";
    return true;
  }
  held.forEach(p => {
    st.bound[p] = false;
    delete (st.boundStr || {})[p];
    delete st.boundBy[p];
  });
  delete st.cur.simEsc;
  st.temps = st.temps.filter(e => !(e.flags && e.flags.simHold));
  st.cur._simTxt = s.label + ": " + need + " Escapes in one turn, " + held.join(", ") + " freed";
  return true;
}
function escapeRoll(part) {
  const R = ST.roll;
  const prev = R.lastC;
  const indo = regRule(ST, "indomitable");
  if (indo && C.dice.disabled.has("ESC")) {
    log("✕ Escape disabled", "Indomitable: Resistance can't stand in for it");
    return null;
  }
  R.type = indo ? "RES" : "ESC";
  R._escRes = indo ? 1 : 0;
  if (part && C.parts.some(p => p.n === part)) R.part = part;
  doCombatRoll();
  delete R._escRes;
  return R.lastC !== prev ? R.lastC.total : null;
}
function unbindIfFree(part) {
  if (!part || !ST.bound[part]) return;
  const still = peActive().some(r => r.part === part && BYKEY[r.key].s === "Restraints");
  if (!still && !((ST.boundStr || {})[part] > 0)) ST.bound[part] = false;
}
Object.assign(PROMPT_FN, {
  landedYes(a) {
    if (!a) return;
    const t = landedHooks(ST, null, a, a.dmg | 0);
    log("Landed: " + a.label, t ? t.slice(3) : "no on-hit effects");
    if (["ATT", "CUR", "VIO"].includes(a.type) && regRule(ST, "sadist") && !(ST.ejac.refractory > 0))
      prompt_(
        "Sadist",
        "Your " +
          a.label +
          " landed: you may make one extra Lewd or Violate Roll for a Willing Ejaculation regardless of PP.",
        [{ label: "OK", fn: "none" }]
      );
  },
  gemLust(s) {
    const R = ST.roll,
      prev = R.lastC;
    R.type = "RES";
    doCombatRoll();
    if (R.lastC === prev) return;
    const t = R.lastC.total;
    if (t >= s) log("Gemstone lust check passed", t + " ≥ " + s);
    else PROMPT_FN.gemFail(t, s);
  },
  gemPass() {
    log("Gemstone lust check passed", "");
  },
  gemFail(t, s) {
    log(
      "Gemstone lust check FAILED",
      (t != null ? t + " < " + s + ". " : "") +
        "Lost to lust: submit to another character, rape opponents and allies alike, or spend the whole turn masturbating.",
      "",
      "orgasm"
    );
  }
});
Object.assign(ACT, {
  escBound(el) {
    escapeRoll(el.dataset.p);
    commit();
  },
  boundFill() {
    const gb = ST.ui.grBPD;
    if (gb === "" || gb == null) return;
    const v = 50 + (+gb - C.stats.BPD);
    ST.boundStr = ST.boundStr || {};
    Object.keys(ST.bound)
      .filter(p => ST.bound[p] && !(ST.boundStr[p] > 0))
      .forEach(p => (ST.boundStr[p] = v));
    commit();
  },
  peAdd() {
    const P = ST.ui.pePick || {};
    const e = BYKEY[P.key];
    if (!e) return;
    if (peBlock(e)) {
      commit();
      return;
    }
    const M = peMeta(e);
    const part = P.part || peDefaultPart(e, M);
    ST.peApplied = ST.peApplied || [];
    ST.peApplied.push({
      id: uid(),
      key: e.key,
      part,
      str: M.str,
      od: M.od,
      odMax: M.od,
      stage: 0,
      dis: false,
      by: P.by || ""
    });
    const px = peEvent(ST, ST.peApplied[ST.peApplied.length - 1], "placed");
    implAdvise(e);
    {
      const by = P.by && tabOf(P.by),
        r = ST.peApplied[ST.peApplied.length - 1];
      if (by) {
        const init = M.init || "";
        peAddHook(r, by, init);
      }
    }
    log(
      "Pacification Equipment applied",
      e.n + " → " + part + (M.str ? " (Roll Strength " + M.str + ")" : "") + (px ? " · " + px : "")
    );
    commit();
  },
  peRm(el) {
    const r = ST.peApplied[+el.dataset.j];
    if (!r) return;
    if (r.locked) {
      note("Locked with a Special Key: unlock it first (or Escape).");
      return;
    }
    ST.peApplied.splice(+el.dataset.j, 1);
    peEvent(ST, r, "removed");
    const e = BYKEY[r.key];
    const h = r.part === "Mouth" ? "Oral" : r.part;
    if (e && peMeta(e).hole && h in ST.pen) ST.pen[h] = 0;
    log("Pacification Equipment removed", (e ? e.n : "?") + " from " + r.part + peOff(ST, r));
    commit();
  },
  peEscape(el) {
    const r = ST.peApplied[+el.dataset.j];
    if (!r) return;
    const e = BYKEY[r.key];
    const t = escapeRoll(r.part);
    if (t == null) {
      commit();
      return;
    }
    const str = peStr(r);
    // applied.escNeed: how many successful Escapes it needs within one turn (Bodysack, Titanium Carbon Fiber Net)
    {
      const RA = (REGS[e.n] || {}).applied,
        need = RA && typeof RA.escNeed === "function" ? RA.escNeed(ST, r) | 0 : 1;
      if (t >= str && need > 1) {
        if (r.escTurn !== ST.cur.turn) {
          r.escTurn = ST.cur.turn;
          r.escHits = 0;
        }
        r.escHits++;
        if (r.escHits < need) {
          log(
            "Escape " + r.escHits + " of " + need + ": " + e.n,
            t + " ≥ " + str + ": " + (need - r.escHits) + " more this turn"
          );
          commit();
          return;
        }
      }
    }
    if (t >= str) {
      r.locked = false;
      if (e.s === "Restraints") {
        ST.peApplied.splice(+el.dataset.j, 1);
        peEvent(ST, r, "removed");
        log(
          "Escaped " + e.n,
          t +
            " ≥ " +
            str +
            ": removed (no AP needed)" +
            peOff(ST, r) +
            (ST.bound[r.part] ? ". Untick Bound on " + r.part + " if nothing else holds it" : "")
        );
      } else {
        r.dis = true;
        log("Escaped " + e.n, t + " ≥ " + str + ": disabled; spend AP to unequip it");
      }
    } else {
      const x = peEvent(ST, r, "escapeFail");
      log("Failed to escape " + e.n, t + " < " + str + (x ? " · " + x : ""));
    }
    commit();
  },
  gemXfer(el) {
    const o = ST.chars[+el.dataset.i];
    const g = gemState(ST);
    if (!g) return;
    const amt = +(($("#gemAmt-" + el.dataset.i) || {}).value || 0);
    if (g.A.od <= 0) {
      note("The gemstone's OD is 0: it holds no Mana.");
      return;
    }
    if (el.dataset.d === "out") {
      const n = Math.min(amt || g.A.mm | 0, g.A.mm | 0);
      g.A.mm -= n;
      ST.cur.mm += n;
      log("Gemstone Mana absorbed", "+" + n + " Mana (0 AP)");
    } else {
      if (!regRule(ST, "gemTransfer")) {
        note("Only characters with Energy Blast or Dedicated Warrior can transfer Mana into their gemstone.");
        return;
      }
      const n = Math.min(amt, ST.cur.mm, g.S.mm - (g.A.mm | 0));
      if (n <= 0) return;
      ST.cur.mm -= n;
      g.A.mm = (g.A.mm | 0) + n;
      if (ST.cur.ap > 0) ST.cur.ap--;
      log("Mana transferred to gemstone", n + " Mana · −1 AP");
    }
    commit();
  },
  gemOD(el) {
    const g = gemState(ST);
    if (!g) return;
    const amt = +(($("#gemAmt-" + el.dataset.i) || {}).value || 0);
    if (!amt) return;
    const b = g.A.od;
    g.A.od = Math.max(0, b - amt);
    if (!g.A.od) g.A.mm = 0;
    log("Gemstone damaged", "OD " + b + "→" + g.A.od + (g.A.od ? "" : " · Mana, MR and damage bonus lost"));
    commit();
  },
  gemFull() {
    const g = gemState(ST);
    if (!g) return;
    g.A.od = g.S.od;
    g.A.mm = g.S.mm;
    log("Gemstone restored", "OD " + g.S.od + " · Mana " + g.S.mm);
    commit();
  },
  gemLustNow() {
    gemLustPrompt("manual check");
    commit();
  },
  rapeAdd(el) {
    const o = ST.chars[+el.dataset.i];
    const A = advOf(o, BYKEY[o.key]);
    (A.integ = A.integ || []).push({ key: "", part: "" });
    commit();
  },
  rapeRm(el) {
    const o = ST.chars[+el.dataset.i];
    const A = advOf(o, BYKEY[o.key]);
    (A.integ || []).splice(+el.dataset.j, 1);
    commit();
  },
  rapeHit(el) {
    const n = +el.dataset.n;
    ST.temps.push({
      id: uid(),
      name: n === 2 ? "Flight disrupted" : "Levitation disrupted",
      src: "R.A.P.E movement",
      mods: {},
      dis: ["EVA"],
      turns: n
    });
    log(
      "Propulsion disrupted",
      (n === 2 ? "Flight" : "Levitation") + " and Evasion disabled for " + n + " turn" + (n > 1 ? "s" : "")
    );
    commit();
  }
});

function clothEnforce(i, why) {
  const c = ST.clothes[i];
  if (!c) return;
  {
    const no = c.eq !== false && clothDeny(ST, c);
    if (no) {
      c.eq = false;
      note(c.name + (why === "add" ? " was added but isn't worn: " : " can't be worn: ") + no + ".");
      return;
    }
  }
  const k = clothConflict(c, ST.clothes);
  if (!k) return;
  c.eq = false;
  const slot = clothSlotName(c, k.parts);
  note(
    (why === "add"
      ? c.name + " was added but isn't worn: "
      : why === "change"
        ? c.name + " was taken off: "
        : "Can't wear " + c.name + ": ") +
      k.other.name +
      " already occupies " +
      slot +
      ". Take it off first."
  );
}

Object.assign(
  ACT,
  ENC_ACT,
  REACT_ACT,
  COMPACT_ACT,
  ABIL_ACT,
  ITEM_ACT,
  PE_ACT,
  FX_ACT,
  SPEC_ACT,
  TRK_ACT,
  HOOK_ACT,
  BC_ACT
);
Object.assign(PROMPT_FN, EXTRA_PROMPT, {
  pePlace(a) {
    const T = tabOf(a.t),
      o = ST.items.find(x => x.id === a.id);
    if (!T || !o) {
      log("Place equipment", "no longer possible");
      return;
    }
    log("Place equipment", pePlaceOn(ST, T, o, a));
  }
});
Object.assign(PROMPT_FN, {
  willingEjac() {
    ACT.ejaculate({ dataset: { k: "Willing" } });
  },
  willingDelay() {
    ACT.delayEjac();
  }
});
Object.assign(PROMPT_FN, REACT_FN, {
  escAgain() {
    ST.cur.escArtist = ST.cur.turn;
    ST.roll.type = "ESC";
    doCombatRoll();
  }
});

Object.assign(ACT, EX_ACT);

Object.assign(ACT, POS_ACT, FORM_ACT);

Object.assign(ACT, LAYOUT_ACT);

Object.assign(ACT, CLOTHAIM_ACT, {
  dispAll(el) {
    const c = ST.clothes[+el.dataset.i];
    if (!c) return;
    for (const p in c.parts) {
      if (el.checked) c.parts[p].disp = true;
      else delete c.parts[p].disp;
    }
    c.displaced = false;
    log(el.checked ? "Clothing displaced" : "Clothing put back", c.name);
    commit();
  }
});

Object.assign(ACT, HOLD_ACT, GEM_ACT, CLOTH_STORE_ACT);

Object.assign(ACT, {
  clearDmgMan() {
    DMG_MAN.forEach(k => delete ST.manual[k]);
    commit();
  }
});
