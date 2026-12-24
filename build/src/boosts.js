// ======================= CHARACTERISTIC → TRAIT BOOSTS =======================
// Characteristics that improve many Traits. Each boost shows as a toggle on the affected Trait (on by default while
// the characteristic is active; stored per trait in o.boost[source] = false when switched off).
// grant: Traits given automatically by the characteristic · ban: Traits the characteristic forbids.
// filled from the boosts slot of each source entry's record (reg/views.js), in this order: Prodigious Spellslinger, Holy, Demonic, Silver Heart, Draconic Spirit, Singular Type, Maternal Symbol
const TRAIT_BOOSTS = {};
const TB_KEY = n => {
  const e = E.find(
    x => (x.b === "Magic" || x.b === "Physical" || x.b === "BCTrait") && x.n.toLowerCase() === n.toLowerCase()
  );
  return e ? e.key : null;
};
// (an effect can give one, grant, or Disable one, flags.offNames: Amy)
const charOn = (st, n) =>
  !(st.temps || []).some(x => x.flags && (x.flags.offNames || []).includes(n)) &&
  (st.chars.some(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === n) ||
    (st.temps || []).some(x => (x.grant || []).includes(n)));
function boostSources(st) {
  return Object.keys(TRAIT_BOOSTS).filter(n => (TRAIT_BOOSTS[n].on ? TRAIT_BOOSTS[n].on(st) : charOn(st, n)));
}
const bspec = v => (typeof v === "string" ? { t: v } : v);
const boostLabel = s => (TRAIT_BOOSTS[s] || {}).label || s;
const boostOn = (o, s) => (o.boost || {})[s] !== false;
function boostsFor(st, e) {
  const out = [];
  if (!e) return out;
  for (const s of boostSources(st)) {
    const v = TRAIT_BOOSTS[s].traits[e.n];
    if (v) {
      const b = bspec(v);
      out.push([s, b.t, b]);
    }
  }
  return out;
}
// Draconic Spirit "Can choose two effects": an extra tier chosen in o.tierB
// Draconic Spirit with a Resonate Tsukumogami of it: +1 Talent, the same picker (reg/mods-tsuku.js)
const secondOK = (st, e, o) =>
  boostsFor(st, e).some(([s, , b]) => b.second && boostOn(o, s)) ||
  (e.n === "Draconic Spirit" && resOn(st, "Draconic Spirit")) ||
  cySecondOK(st, e) || // Double Pounder (Cybernetics)
  embSecondOK(st, e); // Virtue / Sin Embodiment improved by Refined Gold (reg/soul-t-v.js)
function secondTier(st, e, o) {
  if (!e || !e.t || o.tierB === undefined || o.tierB === "" || o.tierB === null) return null;
  if (!secondOK(st, e, o)) return null;
  const i = +o.tierB;
  return i !== (o.tier | 0) && e.t[i] ? e.t[i] : null;
}
function secondTierSel(list, i, o, e) {
  if (!e.t || !secondOK(ST, e, o)) return "";
  return `<div style="margin-top:4px"><label class="tiny muted">Second effect</label>${sel(`${list}.${i}.tierB`, [["", "— none —"]].concat(e.t.map((t, j) => [j, t[0]]).filter(x => x[0] !== (o.tier | 0))), o.tierB ?? "")}</div>`;
}
// traits given for free by an active characteristic, unless already taken
function grantedTraits(st) {
  const out = [];
  for (const s of boostSources(st))
    // grant: a list, or a function of the character (Elemental Affinity: the version of its Elemental they chose)
    for (const n of (typeof TRAIT_BOOSTS[s].grant === "function" ? TRAIT_BOOSTS[s].grant(st) : TRAIT_BOOSTS[s].grant) ||
      []) {
      const k = TB_KEY(n);
      if (k && !out.some(x => x[0] === k)) out.push([k, s]);
    }
  // an Equipped Living Doll: "allowing whoever Equipped them the ability to utilize their Traits"
  if (REG_N)
    dollsOn(st).forEach(V =>
      V.traits.forEach(o => {
        if (o.on !== false && BYKEY[o.key] && !out.some(x => x[0] === o.key))
          out.push([o.key, "Living Doll (" + tabName(V) + ")"]);
      })
    );
  // an effect's Traits (Omniscience: the ones picked; an absorbed Soul gives a Characteristic instead: fx.grant)
  for (const fx of st.temps || [])
    for (const k of fx.traits || []) if (BYKEY[k] && !out.some(x => x[0] === k)) out.push([k, fx.name]);
  return out;
}
// trait records for the Traits a characteristic gives and the character hasn't taken (Maternal Symbol: Dribble): cast like a
// chosen Trait's Spell (ownedTraitSpells, reactions.js)
function grantedTraitRecs(st) {
  return grantedTraits(st)
    .filter(([k]) => !(st.traits || []).some(o => o.key === k))
    .map(([k, s]) => ({ id: "gr." + k, key: k, tier: 0, tier2: 0, k: {}, c: {}, on: true, grantBy: s }));
}
function banReasons(st, e) {
  const w = [];
  for (const s of boostSources(st)) {
    const B = TRAIT_BOOSTS[s];
    if (!B.ban || (B.banUnless && charOn(st, B.banUnless))) continue;
    for (const [lab, f] of B.ban) if (f(e)) w.push(s + " can't use " + lab);
  }
  return w;
}
function boostControls(list, i, o, e) {
  const L = boostsFor(ST, e);
  if (!L.length) return "";
  return `<div class="boosts">${L.map(([s, t]) => `<label class="ctog boost" title="${esc(t)}"><input type="checkbox" data-bind="${list}.${i}.boost.${s}" ${(o.boost || {})[s] !== false ? "checked" : ""}><b>${esc(boostLabel(s))}:</b> ${esc(t)}</label>`).join("")}${secondTierSel(list, i, o, e)}</div>`;
}
// Traits the character's items give (Enhanced Armory, Malice / Miracle Infused, Tsukumogami Souls …), as ownedEntries reads
// them: [name, item label] for the Build tab's Traits page and the text sheet
function itemTraitList(st) {
  const out = [];
  const add = (o, label, only) =>
    modVirtuals(o, label, only, st).forEach(([, e]) => {
      if (e && /^(Physical|Magic|BCTrait)$/.test(e.b) && !out.some(x => x[0] === e.n && x[1] === label))
        out.push([e.n, label]);
    });
  for (const o of st.items || []) {
    if (o.dropped || !BYKEY[o.key]) continue;
    add(o, o.label || BYKEY[o.key].n, o.eq || isInteg(o) ? "" : "Gift");
  }
  for (const c of st.simpleCloth ? [] : st.clothes || []) if (c.eq !== false) add(c, c.name, "");
  return out;
}
function itemGrantedHTML() {
  const G = itemTraitList(ST);
  if (!G.length) return "";
  return `<div class="card" style="margin-top:12px"><h4>Granted by Items</h4>${G.map(
    ([n, l]) =>
      `<div class="small" style="margin:4px 0"><b>${esc(n)}</b> <span class="chip">from ${esc(l)}</span>${ST.traits.some(o => BYKEY[o.key] && BYKEY[o.key].n === n) ? ' <span class="chip">also taken</span>' : ' <span class="chip">free · no TP</span>'}</div>`
  ).join("")}
    <div class="tiny muted">Item Traits apply while the item is Equipped (a Gift Soul from anywhere in the inventory). Change them on the item's card under Gear. They can't fulfil the prerequisites of the character's own Traits.</div></div>`;
}
function grantedHTML() {
  const G = grantedTraits(ST);
  if (!G.length) return "";
  return `<div class="card" style="margin-top:12px"><h4>Granted by Characteristics</h4>${G.map(([k, s]) => {
    const e = BYKEY[k];
    const own = ST.traits.some(o => o.key === k);
    const extra = TRAIT_BOOSTS[s].traits[e.n] || "";
    return `<div class="small" style="margin:4px 0"><b>${esc(e.n)}</b> <span class="chip">from ${esc(boostLabel(s))}</span>${own ? ' <span class="chip pos">also taken: “taken again” bonus applies</span>' : ' <span class="chip">free · no TP</span>'} <span class="muted">${esc(extra)}</span></div>`;
  }).join("")}
    <div class="tiny muted">Granted Traits apply automatically. Taking one again as a normal Trait unlocks its “taken again” bonus.</div></div>`;
}
function boostRaw(o, e) {
  const L = boostsFor(ST, e)
    .filter(([s]) => boostOn(o, s))
    .map(([s, t]) => "   + " + boostLabel(s) + ": " + t);
  const tB = secondTier(ST, e, o);
  if (tB) L.push("   + Second effect: " + tB[0]);
  return L;
}

// ---- mechanical side of the boosts: the source name when the boost on Trait n is active for st (its toggle on the Trait is on), else ""
function boosted(st, n, src) {
  if (!st || !hasName(st, n)) return "";
  const o = [].concat(st.traits || [], st.chars || [], st.bc || []).find(x => BYKEY[x.key] && BYKEY[x.key].n === n);
  const e = o ? BYKEY[o.key] : BYKEY[TB_KEY(n)];
  if (!e) return "";
  const f = boostsFor(st, e).find(([s]) => (!src || s === src) && boostOn(o || {}, s));
  return f ? f[0] : "";
}
// Spell tiers lowered for the Mana cost (Prodigious Spellslinger, Holy, Demonic)
const BOOST_TIER = {}; // the boostTier slot of the boosted Spells' records (reg/views.js)
const boostAOE = (c, tp) => (tp === "AOE" && regBoost(ST, "aoeHalf") ? fl(c / 2) : c);
function tsMana(ts) {
  const n = ts.name;
  let i = PK_NAMES.indexOf(tsTier(ts)),
    free = n === "Cleanse" && !!regBoost(ST, "freeCleanse");
  const cx = ts.e.cdef; // a Custom Spell (reg/custom.js)
  if (cboIs(cx)) return cboMana(ts);
  if (cx && cxNoMana(cx)) return 0;
  if (cx && cxLower()) {
    if (i === 0) free = true;
    else i--;
  }
  if (BOOST_TIER[n] && boosted(ST, n)) i = Math.min(i, PK_NAMES.indexOf(BOOST_TIER[n]));
  if (
    (ts.e.g === "Vitakinesis" && regBoost(ST, "vitaTierDown")) ||
    (ts.e.g === "Motokinesis" && regBoost(ST, "motoTierDown"))
  ) {
    if (i === 0) free = true;
    else i--;
  }
  {
    // Magick Foci: one Tier lower while equipped (Minor: 0 Mana), one higher while not (reg/mods-items.js; the cost only)
    const f = fociShift(ST);
    if (f < 0) {
      if (i === 0) free = true;
      else i--;
    } else if (f > 0) i = Math.min(PK_NAMES.length - 1, i + 1);
  }
  if (ts.o && ts.o.item && (idealOn(ts.o.item, "One Spell Pony") || ospGoldFree(ST, ts.o.item))) free = true; // One Spell Pony · Ideal (reg/mods-tsuku.js), or improved by Refined Gold (reg/soul-i-r.js)
  // Hat (Clergy): All Vitakinesis Spells are Zero Mana when used with Incantation (reg/item-apparel.js)
  if (ts.e.g === "Vitakinesis" && ST.cur.incant && typeof hatOn === "function" && hatOn(ST, "Clergy")) free = true;
  if (free) return cx ? cxMotoCost(ts) : 0;
  let c = pkCost(PK_NAMES[i], tsType(ts), "Normal", 0) + (cx ? cxMotoCost(ts) : 0);
  if ((n === "Armory Creation" || n === "Phantom Armor") && boosted(ST, n)) c = fl(c / 2);
  return dcManaCut(ST, ts.e, boostAOE(c, tsType(ts))); // Dramatic Call: Reduced Mana Cost
}
