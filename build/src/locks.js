// ======================= REQUIREMENT LOCKS =======================
// Pussy / Clit / Womb / Cock / Balls characteristics need the matching Genitals; Characteristics with a requirement (usually a Main)
// only show in the picker once it is met. "Choose any Secondary" characteristics (fl.anySec) lift the Main requirement of their group.
// When Genitals change or a Characteristic is removed / switched off, entries that stop qualifying are offered for removal.
const GEN_GATE = {
  Pussy: ["Pussy", "Both"],
  Clit: ["Pussy", "Both"],
  Womb: ["Pussy", "Both"],
  Cock: ["Cock", "Both"],
  Balls: ["Cock", "Both"]
};
function anySecOf(st) {
  const s = new Set();
  st.chars.forEach(o => {
    const e = BYKEY[o.key];
    if (o.on !== false && e && e.fl && e.fl.anySec) s.add(e.fl.anySec);
  });
  return s;
}
function genLock(st, e) {
  if (e.b !== "Body") return "";
  // No Breasts also locks Breast and Nipple Characteristics without removing them. GK
  if (st.id.noBreasts && breastCharacteristic(e)) return "No Breasts";
  if (!GEN_GATE[e.g]) return "";
  const g = st.id.genitals;
  if (!GEN_GATE[e.g].includes(g))
    return "Needs " + (GEN_GATE[e.g][0] === "Pussy" ? "a Pussy" : "a Cock") + " (Genitals: " + g + ")";
  if (e.g === "Balls" && e.s === "Main" && regRule(st, "dualSet"))
    return "Dual Set has no Balls (Balls Secondaries only)";
  if (
    e.g === "Balls" &&
    e.s !== "Main" &&
    regRule(st, "dualSet") &&
    st.chars.filter(o => o.key !== e.key && BYKEY[o.key] && BYKEY[o.key].g === "Balls" && BYKEY[o.key].s !== "Main")
      .length >= 2
  )
    return "Dual Set: at most two Balls Secondaries";
  return "";
}
const REQ_SPECIAL = {
  cock: st => st.id.genitals === "Cock" || st.id.genitals === "Both",
  // Don't let disabled Breast picks count for this requirement. GK
  breast: st =>
    !st.id.noBreasts &&
    st.chars.some(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].g === "Breast" && BYKEY[o.key].s === "Main"),
  personality: st => st.chars.some(o => BYKEY[o.key] && BYKEY[o.key].g === "Personality" && BYKEY[o.key].s === "Main"),
  elem3: st => elemOwned(st) >= 3, // Tri Elemental Mastery
  elem6: st => elemOwned(st) >= 6, // Arc-en-Ciel
  "Level 9": st => (st.lvl.level | 0) >= 9 || regRule(st, "idealizedForm")
}; // Idealized Form resets the Level to 1 and must be kept
const isMainOf = (n, g) => E.some(x => x.n === n && x.g === g && x.s === "Main" && (x.b === "Body" || x.b === "Soul"));
// a Characteristic Cock Metamorphose switched off (the Clit while it is a Cock) still counts for requirements
const metaHas = (st, n) => (st.chars || []).some(o => o.metaOff && BYKEY[o.key] && BYKEY[o.key].n === n);
// true when e.req is set and not met (a group unlock counts as having any Main of that group). req: "A|B" = A or B;
// "P&A|B" = P and (A or B)
function reqUnmet(st, e, unlock) {
  if (!e.req) return false;
  const un = (unlock || anySecOf(st)).has(e.g);
  return e.req
    .split("&")
    .some(
      part =>
        !part
          .split("|")
          .some(a =>
            REQ_SPECIAL[a]
              ? REQ_SPECIAL[a](st)
              : reqFx(st, a) ||
                (hasName(st, a) && !(typeof reqItemOnly === "function" && reqItemOnly(st, a))) ||
                metaHas(st, a) ||
                (un && isMainOf(a, e.g))
          )
    );
}
// "fx:Name@Tier": under that Spell's effect at that tier (Super Mini: Magnificent Miniaturize)
const reqFx = (st, a) => {
  const m = /^fx:(.+?)(?:@(\w+))?$/.exec(a);
  if (!m) return false;
  const o = fxNamed(st, m[1]);
  return !!o && (!m[2] || o.tier === m[2]);
};
const REQ_LABEL = { elem3: "Three of the six Elementals", elem6: "All Six Elementals" };
const reqName = a => {
  if (REQ_LABEL[a]) return REQ_LABEL[a];
  const m = /^fx:(.+?)(?:@(\w+))?$/.exec(a);
  return m ? "under " + (m[2] ? m[2] + " " : "") + m[1] : a;
};
const reqText = e =>
  "Requires " +
  e.req
    .split("&")
    .map(p => p.split("|").map(reqName).join(" or "))
    .join(" and ");
// why a Characteristic is locked for st ("" = available)
// Minion Recruitment: what a Minion (cur.minionOf) cannot be given, and only One Soul Characteristic
const MINION_NO = new Set([
  "Exotic Meat",
  "Multi-Breasted",
  "Divide & Conquer",
  "Detachable",
  "Gemstone Host",
  "Cryptoid Symbiont",
  "Power Inverter",
  "Mana Powered",
  "Henshin A Go Go Baby!",
  "Magical Girl Transformation",
  "Super Mode Transformation",
  "Carnal Mode Transformation",
  "Sexual Learning",
  "Vitality Powered",
  "Clothing Powered",
  "Minion Recruitment",
  "Otherworldly Entity",
  "Faithful Companion"
]);
function minionLock(st, e) {
  if (!(st.cur && st.cur.minionOf)) return "";
  if (MINION_NO.has(e.n)) return "A Minion cannot be given " + e.n;
  // "Humanoid Characteristics (Exception: Super Giant Or Super Mini From Embiggen or Miniaturize)"; "Most Bestial, Fantastical, or
  // Tentacle Characteristic" are fine
  if (e.b === "Body" && !["Non-Human", "Tentacle"].includes(e.g)) {
    const by = { "Super Giant": "Embiggen", "Super Mini": "Miniaturize" }[e.n];
    if (!by || !fxNamed(st, by)) return "A Minion cannot be given Humanoid Characteristics";
  }
  if (e.b === "Soul" && st.chars.some(o => o.key !== e.key && BYKEY[o.key] && BYKEY[o.key].b === "Soul"))
    return "A Minion can only hold a Single Soul Characteristic";
  return "";
}
function lockReason(st, e, unlock) {
  if (e.b !== "Body" && e.b !== "Soul") return "";
  const g = genLock(st, e) || minionLock(st, e) || compLock(st, e);
  if (g) return g;
  if (e.s !== "Main" && reqUnmet(st, e, unlock)) return reqText(e);
  return "";
}
// owned Characteristics that no longer qualify; removing one can lock others, so resolve in a dry run
function lockedOwned(st) {
  const keep = st.chars.slice(),
    out = [];
  for (let pass = 0; pass < 6; pass++) {
    // Characteristics Cock Metamorphose switched off (metaOff) still count as owned for requirements
    const tmp = Object.assign({}, st, {
      chars: keep.filter(o => !out.includes(o)).map(o => (o.metaOff ? Object.assign({}, o, { on: true }) : o))
    });
    const un = anySecOf(tmp);
    const bad = tmp.chars.filter(o => {
      const e = BYKEY[o.key];
      return e && o.on !== false && !o.metaOff && !FORM_SHARED.includes(e.n) && lockReason(tmp, e, un);
    });
    if (!bad.length) break;
    out.push(...bad);
  }
  return out;
}
let LOCK_BUSY = false;
async function lockSweep(why) {
  if (LOCK_BUSY || !auto("lockSweep")) return;
  const bad = lockedOwned(ST);
  if (!bad.length) return;
  LOCK_BUSY = true;
  try {
    const names = bad.map(
      o =>
        BYKEY[o.key].n +
        " (" +
        lockReason(Object.assign({}, ST, { chars: ST.chars.filter(x => !bad.includes(x)) }), BYKEY[o.key]) +
        ")"
    );
    if (
      await ask(
        (why ? why + "\n\n" : "") +
          "These Characteristics no longer qualify:\n• " +
          names.join("\n• ") +
          "\n\nRemove them?",
        "Remove"
      )
    ) {
      ST.chars = ST.chars.filter(o => !bad.includes(o));
      log("Removed Characteristics that no longer qualify", bad.map(o => BYKEY[o.key].n).join(", "));
    }
    commit();
  } finally {
    LOCK_BUSY = false;
  }
}
