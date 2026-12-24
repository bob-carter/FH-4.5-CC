// ======================= CYBERNETICS: MODS WITH AN EFFECT OF THEIR OWN =======================
// The Mods whose bonus is a number are data (advanced.js CY_GROUPS, added by the record's contrib). These are the others: each place
// in the sheet asks cyMod(st, group, Mod) how many of a Mod work now. The moves a Mod gives (Main Eye, Auto-Stimulate, the Dials,
// Soul Lifter, Overclock, a Block by hand) are one row under Abilities (cyActs)
const cyRec = st =>
  (st.chars || []).find(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === "Cybernetics") || null;
const cyInstalled = (st, gid, mn) => {
  const cy = ((cyRec(st) || {}).adv || {}).cy || {};
  return Object.keys(cy).some(k => k.endsWith("|" + gid + "|" + mn) && cy[k] > 0);
};
// how many of this Mod st has that work: installed, its Characteristic and requirement there, Tech on, its Body Part there and above
// 0 HP. Reads no computed values, so it can be asked while the sheet computes
function cyMod(st, gid, mn) {
  const o = st && cyRec(st),
    cy = o && o.adv && o.adv.cy,
    g = CY_BY[gid];
  if (!cy || !g) return 0;
  const keys = Object.keys(cy).filter(k => (cy[k] | 0) > 0 && k.endsWith("|" + gid + "|" + mn));
  if (!keys.length) return 0;
  if (["techOff", "pulse", "empCyber"].some(f => fxFlag(st, f))) return 0;
  if ((st.temps || []).some(x => ((x.flags || {}).offNames || []).includes("Cybernetics"))) return 0;
  // a Characteristic set aside by its Dial still carries the Dial
  const named = n => (st.chars || []).some(x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].n === n);
  if (g.req && !["pussy", "cock", "breast"].includes(g.req) ? !named(g.req) : !cyReqOK(st, g)) return 0;
  const m = g.mods.find(x => x[0] === mn);
  if (!m || (m[4] && !hasName(st, m[4]))) return 0;
  const hp = st.hp || {},
    gone = (st.cur || {}).cyGone || {};
  return keys.reduce((a, k) => {
    const part = k.split("|")[0];
    if (part !== "*") return a + (gone[part] != null || (hp[part] != null && hp[part] <= 0) ? 0 : cy[k] | 0);
    const L = Object.keys(st.hpMax || {}).filter(p => g.host.test(p));
    return a + (L.length && L.every(p => hp[p] != null && hp[p] <= 0) ? 0 : cy[k] | 0);
  }, 0);
}
// ---- uses per Turn (cur.cyUse = {t: the Turn, <what>: times})
function cyUses(st) {
  const U = st.cur.cyUse;
  return U && U.t === st.cur.turn ? U : (st.cur.cyUse = { t: st.cur.turn });
}
const cyUsed = (st, k) => (st.cur.cyUse && st.cur.cyUse.t === st.cur.turn ? st.cur.cyUse[k] | 0 : 0);
// ---- Mind Mods: "Block One Instance of … for 0 AP. Number of Times it can be Used Per Turn is Equivalent to Number of Mods": each
// Block is used as the effect arrives from an Opponent while uses are left (the switch on the Characteristic turns that off)
const cyLeft = (st, kind) => Math.max(0, cyMod(st, "Mind", kind) - cyUsed(st, kind));
function cyBlockUse(st, kind, what) {
  const U = cyUses(st);
  U[kind] = (U[kind] | 0) + 1;
  const t = kind + " Blocks " + what + " (0 AP, " + cyLeft(st, kind) + " left this Turn)";
  (st.log = st.log || []).unshift({ title: "Cybernetics", body: t, turn: st.cur.turn, t: Date.now() });
  return t;
}
function cyGuard(st, kind, what, by) {
  if (!st || (by && (by === st || isAlly(by, st))) || cyLeft(st, kind) <= 0) return "";
  return cyRec(st).adv.guardOff ? "" : cyBlockUse(st, kind, what);
}
// an Enthrallment (Antivirus) or Telepathy (Firewall) Trait used on them. A rolled Spell reaches them twice (castFx, then the roll):
// CY_JUST keeps the one Block for both
let CY_JUST = null;
function cyGuardTrait(st, n, by, rolled) {
  if (st && by && sealShut(st, by)) return sealShut(st, by); // Valac, Bathin
  if (rolled && CY_JUST && CY_JUST.st === st && CY_JUST.n === n) {
    const t = CY_JUST.t;
    CY_JUST = null;
    return t;
  }
  const e = n && E.find(x => x.b === "Magic" && x.n === n),
    kind = e ? { Enthrallment: "Antivirus", Telepathy: "Firewall" }[e.g] : "",
    t = kind ? cyGuard(st, kind, n, by) : "";
  if (t && !rolled) CY_JUST = { st, n, t };
  return t;
}
// an Authority Blocked by hand (cur.encSeal): it doesn't reach them until their next Turn
const cySealBlock = (st, n) => {
  const b = (st.cur || {}).encSeal;
  return !!b && b.turn === st.cur.turn && b.n === n;
};
const CY_SEALS = [
  ["Encryption", "Paimon"],
  ["Encryption", "Gremory"],
  ["Antivirus", "Glasya-Labolas"],
  ["Firewall", "Dantalion"]
];
// ---- Immunities: Light Filter, Heart, Spine
const CY_IMMUNE = [
  ["Eye", "Light Filter", /^(Shinobi No Jutsu: )?Flashbang$|^Flasher|^Dazzled$/],
  ["Internal", "Heart", /^(Toxic Trip|Mana Madness|Anticoagulant Agent|Heartache|Vulnerable)$/],
  ["Internal", "Spine", /^(Numbed Nerves|Bone Brittle|Simulated Slumber|Weakness|Stunted)$/]
];
const cyImmune = (st, n) => {
  const x = CY_IMMUNE.find(([g, m, re]) => re.test(n) && cyMod(st, g, m));
  return x ? "Cybernetics: " + x[1] : "";
};
// ---- Absorber: "All Spells Cast Near or at them": the caster is Near, or they are a target; 10% of its Cost per Mod
function cyAbsorb(A, cost, T) {
  if (!(cost > 0)) return;
  TABS.forEach(t => {
    const n = t !== A && cyMod(t, "Magicktech", "Absorber");
    if (!n || (!(T || []).includes(t) && rangeBetween(A, t) !== "Near")) return;
    const g = manaGain(t, fl((cost * n) / 10), computeFor(t).stats.MM);
    if (g.n)
      (t.log = t.log || []).unshift({
        title: "Absorber",
        body: "+" + g.n + " Mana" + g.to + " (" + 10 * n + "% of a " + cost + " Mana Spell by " + tabName(A) + ")",
        turn: t.cur.turn,
        t: Date.now()
      });
  });
}
// ---- Lightning Rod: "All Fulgur Imbued Actions against Characters Near them will Target them instead. Pure will always Target their
// Main Body and Corrupted their Nipples": the new target list, or null. The attacker's own Rod doesn't turn their Action on themself
function cyRods(A, T, imb) {
  if (!(imb || []).some(n => /^Fulgur/.test(n))) return null;
  const R = TABS.filter(t => t !== A && cyMod(t, "Nipple", "Lightning Rod"));
  if (!R.length) return null;
  const to = t => (R.includes(t) ? t : R.find(r => rangeBetween(r, t) === "Near") || t);
  return { T: [...new Set(T.map(to))], rods: R };
}
function cyRodAim(imb, build) {
  const R = ST.roll,
    keep = { vsPart: R.vsPart, vsZone: R.vsZone, vsAim: R.vsAim, vsArmor: R.vsArmor, vsPeIn: R.vsPeIn },
    nip = imb.some(n => /^Fulgur: Corrupted/.test(n));
  Object.assign(R, { vsPart: "Main Body", vsAim: "", vsArmor: "", vsPeIn: "" }, nip ? { vsZone: "N" } : {});
  const P = build();
  Object.assign(R, keep);
  P.label += " (Lightning Rod)";
  return P;
}
// ---- Multi-Tailed: does Binding this Tail Disable every Tail? Hydra: "Binding a Cybernetic Tail will only Disable that Specific Tail"
const tailsBindAll = (st, part) => !!regRule(st, "allTailsBound") && !(cyMod(st, "MTail", "Hydra") && cyPart(st, part));
// ---- Double Pounder: "Can choose a Second Effect" (boosts.js secondOK)
const cySecondOK = (st, e) => e.n === "Exotic Meat" && cyMod(st, "Meat", "Double Pounder") > 0;
// ---- Synthetic Step: hidden, no Opponent with Blind Savant or Animal Ears can Target them, Near included
const cyStep = t => cyMod(t, "Paws", "Synthetic Step") > 0;
const cyBael = t => cyStep(t) && demonOf(t) === sealFull("Bael");
// ---- Devil Horns: Voice and Sound Characteristics and Traits (no Spells) made with the Horns need no Mouth
const hornVoice = st => cyMod(st, "Horns", "Devil Horns") > 0 && !(st.bound || {}).Horns;
const voiceBlockNS = () => {
  if (!hornVoice(ST)) return voiceBlock();
  return telepathic(ST)
    ? ""
    : fxFlag(ST, "silenced")
      ? "Silenced"
      : noEvil(ST, "Hearing")
        ? "No Hearing (Shan: No Evil)"
        : animalBabble();
};
// ---- Cock: how many times an Ejaculation can be Delayed (Control: +1 each)
const ejacDelayMax = st => (regRule(st, "longEjacDelay") ? 6 : 3) + cyMod(st, "Cock", "Control");
// ---- Womb: Incubator holds a Birth during a Short Rest (its switch lets it happen); Item Factory gives Birth to the Item picked
const cyHoldBirth = st => cyMod(st, "Womb", "Incubator") > 0 && !cyRec(st).adv.birthShort;
function cyBirthItem(st) {
  const e = cyMod(st, "Womb", "Item Factory") && BYKEY[cyRec(st).adv.factory];
  if (!e) return "";
  st.items.push({
    id: uid(),
    key: e.key,
    tier: 0,
    tier2: 0,
    v: e.v ? e.v[1] : 0,
    k: {},
    c: {},
    on: true,
    eq: false,
    qty: 1,
    mods: []
  });
  return "Item Factory: she gives Birth to an Unmodified " + e.n + " instead";
}
// ---- what the numbers need (the record's contrib)
const CY_WOMB = ["Unfruitful", "Nearly Barren", "Desert"];
function cyContrib(X) {
  const st = X.st;
  if (cyMod(st, "Womb", "Mana Circuit"))
    CY_WOMB.filter(n => hasName(st, n)).forEach(n => {
      const v = ((E.find(e => e.b === "Body" && e.n === n) || {}).m || {}).MR | 0;
      if (v) X.add("MR", -v, "Cybernetics · Womb: Mana Circuit (" + n + ")");
    });
  // Back Support: the Evasion Penalty of Multi-Breasted (2 a size, per extra pair) Halved
  const mb = cyMod(st, "MBreast", "Back Support") && advChar(st, "Multi-Breasted");
  if (mb && mb.v | 0) X.add("EVA", ((mb.tier | 0) + 1) * (mb.v | 0), "Cybernetics · Back Support (Penalty Halved)");
  // Magic Button: the extra AP is lost again while it can't be used (CY_AP)
  if (cyMod(st, "Clit", "Magic Button")) X.add("AP", 1, "Cybernetics · Clit: Magic Button");
}
const CY_AP = {
  label: "Clit (Spells)",
  re: /^$/,
  extra: o =>
    Object.keys((o.adv || {}).cy || {}).some(k => /\|Clit\|Magic Button$/.test(k) && o.adv.cy[k] > 0) ? 1 : 0,
  lost: st =>
    !cyMod(st, "Clit", "Magic Button")
      ? ""
      : (st.cur.pp | 0) < 150
        ? "the Clit isn't Erect (150 PP)"
        : (coverage(st).parts.Genitalia || {}).covered
          ? "the Clit isn't Exposed"
          : ""
};
// ---- kept up to date (always.sync): Dispenser makes the Breasts Lactate; a Dial without its Mod turns back on
const CY_DIALS = [
  ["Antennae", "Frequency Dial", "Twitchy Antennae"],
  ["Snout", "Scent Dial", "Nosey Snout"]
];
const cyDialOff = (st, n) => ((st.cur || {}).dialOff || []).includes(n);
function cySync(st) {
  integSync(st);
  const s = (st.status || []).find(x => x.name === "Lactating"),
    has = !!s && (s.causes || []).includes("Dispenser");
  if (cyMod(st, "Breast", "Dispenser")) {
    if (!has && lactForce(st)) lactCause(st, "Dispenser");
  } else if (has) {
    s.causes = s.causes.filter(c => c !== "Dispenser");
    if (!s.causes.length) st.status = st.status.filter(x => x !== s);
  }
  const D = (st.cur || {}).dialOff;
  if (D) {
    const L = D.filter(n => CY_DIALS.some(([g, m, c]) => c === n && cyInstalled(st, g, m)));
    if (L.length) st.cur.dialOff = L;
    else delete st.cur.dialOff;
  }
}
// ---- Overclock: "Once per Battle for 3 Turns. Cost 0 AP. MR drops to 0 for Reminder of Battle" (adv.oc; cur.ocEnd = the Turn it ends)
function cyTurnStart(st, notes) {
  const o = cyRec(st);
  if (!o || !o.adv || o.adv.oc !== "active" || st.cur.ocEnd == null || st.cur.turn < st.cur.ocEnd) return;
  o.adv.oc = "spent";
  delete st.cur.ocEnd;
  notes.push("Overclock ends: MR 0 for the rest of the Battle");
}
function cyBattleReset(st) {
  const o = cyRec(st);
  delete st.cur.wingHits;
  delete st.cur.ocEnd;
  if (o && o.adv && o.adv.oc && o.adv.oc !== "off") o.adv.oc = "off";
}
// ---- the moves: [key, label, AP, what it does → text]
const cyEyes = () => E.filter(e => e.b === "Body" && e.g === "Eyes" && e.s === "Main");
const cyEyeOf = st =>
  (st.chars || []).find(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].g === "Eyes" && BYKEY[o.key].s === "Main");
function cyActs(st) {
  const o = cyRec(st),
    L = [];
  if (!o || !o.adv) return L;
  const stim = (g, z) => {
    if (cyMod(st, g, "Auto-Stimulate") && !cyUsed(st, "stim" + z))
      L.push([
        "stim" + z,
        "Auto-Stimulate: " + g + " Sensitivity Roll",
        0,
        () => {
          cyUses(st)["stim" + z] = 1;
          return sensAs(st, z, 0, "Auto-Stimulate");
        }
      ]);
  };
  stim("Nipple", "N");
  stim("Clit", "CT");
  const eye = cyMod(st, "Eye", "LCD Color Shift") && cyEyeOf(st);
  if (eye)
    cyEyes()
      .filter(e => e.key !== eye.key)
      .forEach(e =>
        L.push([
          "eye:" + e.n,
          "LCD Color Shift: " + e.n,
          0,
          () => {
            eye.key = e.key;
            eye.tier = 0;
            return "Main Eye: " + e.n;
          }
        ])
      );
  CY_DIALS.forEach(([g, m, n]) => {
    const off = cyDialOff(st, n);
    if (cyMod(st, g, m))
      L.push([
        "dial:" + n,
        m + ": " + (off ? "Activate " : "Deactivate ") + n,
        1,
        () => {
          const D = (st.cur.dialOff || []).filter(x => x !== n);
          if (!off) D.push(n);
          if (D.length) st.cur.dialOff = D;
          else delete st.cur.dialOff;
          return n + (off ? " Activated" : " Deactivated");
        }
      ]);
  });
  if (cyMod(st, "Magicktech", "Soul Lifter"))
    ["RES", "EVA", "ESC", "STR"]
      .filter(r => r !== (o.adv.lifter || "RES"))
      .forEach(r =>
        L.push([
          "lift:" + r,
          "Soul Lifter: the Penalty to " + RNAME[r],
          1,
          () => {
            o.adv.lifter = r;
            return "The Mods' Penalty is on " + RNAME[r];
          }
        ])
      );
  if (cyMod(st, "Magicktech", "Overclock") && (o.adv.oc || "off") === "off" && st.cur.inBattle)
    L.push([
      "oc",
      "Overclock",
      0,
      () => {
        o.adv.oc = "active";
        st.cur.ocEnd = st.cur.turn + 3;
        return "+10 MR for every Mod for 3 Turns, then MR 0 for the rest of the Battle";
      }
    ]);
  // an Authority an Opponent's Demon has over them
  CY_SEALS.forEach(([kind, d]) => {
    const n = sealFull(d);
    if (cyLeft(st, kind) && !cySealBlock(st, n) && TABS.some(t => foeOf(t, st) && demonOf(t) === n))
      L.push([
        "seal:" + d,
        kind + ": Block " + d,
        0,
        () => {
          st.cur.encSeal = { turn: st.cur.turn, n };
          return cyBlockUse(st, kind, d + " until their next Turn");
        }
      ]);
  });
  return L;
}
const CY_ABILITY = {
  name: "Cybernetic Mods",
  shown: () => cyActs(ST).length > 0,
  ui: () =>
    sel(
      "",
      cyActs(ST).map(x => [x[0], x[1] + " (" + x[2] + " AP)"]),
      "",
      'class="abil-in" data-in="k" style="width:auto"'
    ),
  use: i => {
    const x = cyActs(ST).find(a => a[0] === i.k);
    if (!x) return false;
    const ap = inBattle() && auto("abilityCost") ? x[2] : 0;
    if (ST.cur.ap < ap) {
      note("Needs " + ap + " AP.");
      return false;
    }
    if (ap) ST.cur.ap -= ap;
    return x[3]() + (ap ? " (" + ap + " AP)" : "");
  }
};
// Double Barrel: "Make an Attack Roll to Shoot Opponents with their Nipples for 0 AP Once per Turn. Does Base Physical Damage and is
// Multiplied by Number of Nipple Mods. All Nipples must be Exposed to Use"
const cyNipMods = st => CY_BY.Nipple.mods.reduce((a, m) => a + cyMod(st, "Nipple", m[0]), 0);
const CY_BARREL = {
  roll: "ATT",
  noAP: 1,
  noCondense: 1,
  once: "turn",
  anyRange: 1,
  title: "Double Barrel", // shown in the list of special rolls
  label: "Double Barrel (Nipples)",
  hide: () => !cyInstalled(ST, "Nipple", "Double Barrel"),
  ok: () =>
    !cyMod(ST, "Nipple", "Double Barrel")
      ? "Needs a working Double Barrel Mod"
      : isExposed(ST, "Chest")
        ? ""
        : "All Nipples must be Exposed",
  dmg: () => C.stats.BPD * cyNipMods(ST)
};
// ---- the choices on the Characteristic (advanced.ui)
function cyModUI(o, i) {
  const A = o.adv,
    has = (g, m) => cyInstalled(ST, g, m),
    b = (path, on, txt) =>
      `<label class="inline"><input type="checkbox" data-bind="chars.${i}.adv.${path}" ${on ? "checked" : ""}>${txt}</label>`;
  let h = "";
  if (CY_BY.Mind.mods.some(m => has("Mind", m[0])))
    h += b("guardOff", A.guardOff, "Don't Block automatically with Antivirus, Firewall and Encryption");
  if (has("Womb", "Incubator")) h += b("birthShort", A.birthShort, "Incubator: give Birth during a Short Rest anyway");
  if (has("Womb", "Item Factory"))
    h += `<div><label>Item Factory: give Birth to</label>${sel(
      `chars.${i}.adv.factory`,
      [["", "Children"]].concat(E.filter(e => e.b === "Item").map(e => [e.key, e.n])),
      A.factory || ""
    )}</div>`;
  return h ? `<div class="flex small" style="margin-top:8px">${h}</div>` : "";
}
