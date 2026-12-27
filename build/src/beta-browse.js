// ======================= NEW LAYOUT: THE ENTRY BROWSER (beta) =======================
// Characteristics, Traits, Items, Clothing and Blessings & Curses are found the same way (user 2026-12-25, 26): the categories in a list on the left (a strip to
// swipe on a phone), the chosen category's entries beside it. A Characteristic's category shows its Main as cards (tap one to choose it,
// another to swap) and its Secondaries as rows. What the character has stands in place, with its options; "Everything chosen" lists it all.
// The full rule text shows while the mouse is over an entry, in the Live stats column, and on a double tap on a touch screen.
// Kinds: chars, traits, items, cloth, bc (Blessings & Curses: a row opens the form that places it, bbBcForm in beta-build.js). State: ui.bw[kind] = {cat, q, f: the filter, fold: {heading: open}}
const BW_NAME = {
  chars: "Characteristics",
  traits: "Traits",
  items: "Items",
  cloth: "Clothing",
  bc: "Blessings & Curses"
};
const BW_HAVE = {
  chars: "Everything chosen",
  traits: "Everything chosen",
  items: "Your items",
  cloth: "What you wear",
  bc: "Everything placed"
};
const BW_PERSON = ["Form", "Height", "Mind", "Voice", "Personality", "Hair", "Eyes", "Lips"];
const bwUi = kind => {
  const U = (ST.ui.bw = ST.ui.bw || {});
  return (U[kind] = U[kind] || { cat: "", q: "", f: "" });
};
// the category an entry is in: its group (Main and Secondary together; Elemental and Manakinesis with all their kinds), but each
// Non-Human kind and each kind of Item by itself
const bwCatOf = e => e.b + "|" + e.g + (e.s && (e.g === "Non-Human" || e.b === "Item") ? "|" + e.s : "");
const bwEntries = {
  // Hide Breast and Nipple Characteristics from Intimate when No Breasts is on. GK
  chars: () =>
    E.filter(
      e =>
        (e.b === "Body" || e.b === "Soul") &&
        !(ST.id.noBreasts && breastCharacteristic(e)) &&
        !genLock(ST, e) &&
        !entryDeny(ST, e)
    ),
  traits: () => E.filter(e => /^(Physical|Magic|BCTrait)$/.test(e.b) && !entryDeny(ST, e)),
  items: () => E.filter(e => e.b === "Item" && !entryDeny(ST, e)),
  bc: () => ["Curse", "Blessing"].flatMap(b => E.filter(e => e.b === b)),
  cloth: () => CLOTHES.map((c, i) => ({ cloth: c, i, n: c.n, x: (c.d || "") + " " + c.group }))
};
const bwCat = (kind, e) => (kind === "cloth" ? e.cloth.layer + "|" + e.cloth.group : kind === "bc" ? e.b : bwCatOf(e));
const bwOwnedList = kind =>
  kind === "chars" ? ST.chars : kind === "items" ? ST.items : kind === "bc" ? ST.bc : ST.traits;
const bwFavs = () =>
  (ST.favored || "")
    .split("\n")
    .map(s => s.trim())
    .filter(Boolean);
// the list on the left: [{h: heading, open: open unless folded, cats: [[id, name]]}]
function bwRail(kind, L) {
  const H = [],
    put = (h, id, name, shut) => {
      let g = H.find(x => x.h === h);
      if (!g) H.push((g = { h, open: !shut, cats: [] }));
      if (!g.cats.some(c => c[0] === id)) g.cats.push([id, name]);
    };
  L.forEach(e => {
    const id = bwCat(kind, e);
    if (kind === "cloth") put(e.cloth.layer, id, e.cloth.group);
    else if (kind === "bc") put("", id, e.b === "Curse" ? "Lewd Curses" : "Chaste Blessings");
    else if (kind === "items") put(e.g, id, e.s || e.g, e.g === "Pacification Equipment");
    else if (e.b === "Soul") put("Soul", id, e.g);
    else if (e.b === "Body")
      if (BW_PERSON.includes(e.g)) put("Person", id, e.g);
      else if (e.g === "Non-Human" || e.g === "Tentacle") put("Non-Human", id, e.g === "Tentacle" ? e.g : e.s, 1);
      else put("Intimate", id, e.g, 1);
    else put(e.b === "BCTrait" ? "Blessing & Curse" : e.b, id, e.g, e.b !== "Physical");
  });
  if (kind === "bc") put("", "fav", "Favored Curses");
  if (kind === "cloth") {
    put("Armor", "armor", "Armor Piece");
    put("Armor", "custom", "Custom piece");
  }
  return H;
}
function bwNow(kind, H) {
  const U = bwUi(kind),
    all = H.flatMap(h => h.cats.map(c => c[0]));
  const have = kind === "cloth" ? ST.clothes.length : bwOwnedList(kind).length;
  if (U.cat !== "have" && !all.includes(U.cat)) U.cat = have && kind !== "chars" ? "have" : all[0];
  return U;
}
// a heading is open when its category is the one shown, when it was opened by hand, and (Characteristics) unless it starts folded: the
// other kinds have too many categories to show them all
const bwOpenHead = (kind, U, h) =>
  !h.h || h.cats.some(c => c[0] === U.cat) || (U.fold && h.h in U.fold ? U.fold[h.h] : kind === "chars" && h.open);
function bwRailHTML(kind, H, U) {
  const cnt = {},
    main = {},
    sec = {},
    mx = {};
  if (kind === "cloth")
    ST.clothes.forEach(c => {
      const x = CLOTHES.find(y => y.n === c.name && y.layer === c.layer),
        id = x ? x.layer + "|" + x.group : c.layer === "Armor" ? "armor" : "custom";
      cnt[id] = (cnt[id] | 0) + 1;
    });
  else
    bwOwnedList(kind).forEach(o => {
      const e = BYKEY[o.key];
      if (!e) return;
      const id = bwCat(kind, e);
      cnt[id] = (cnt[id] | 0) + 1;
      if (e.s === "Main") main[id] = e.n;
      if (e.s === "Secondary") sec[id] = (sec[id] | 0) + 1;
    });
  if (kind === "bc") cnt.fav = bwFavs().length;
  if (kind === "chars") E.forEach(e => e.s === "Secondary" && e.max && (mx[bwCatOf(e)] = e.max));
  const n = kind === "cloth" ? ST.clothes.length : bwOwnedList(kind).length;
  const item = (id, name, num, sub, empty) =>
    `<button class="bwr${U.cat === id && !U.q ? " on" : ""}" data-a="bwCat" data-k="${kind}" data-v="${esc(id)}" aria-current="${U.cat === id}"><b>${esc(name)}</b><em>${num || ""}</em>${sub ? `<span class="${empty ? "empty" : ""}">${esc(sub)}</span>` : ""}</button>`;
  return `<nav class="bwrail" data-keep="rail|${kind}" aria-label="${esc(BW_NAME[kind])}: categories">${item("have", BW_HAVE[kind], n)}${H.map(
    h => {
      const open = bwOpenHead(kind, U, h),
        k = h.cats.reduce((a, c) => a + (cnt[c[0]] | 0), 0);
      return `${h.h ? `<button class="bwh" data-a="bwFold" data-k="${kind}" data-v="${esc(h.h)}" aria-expanded="${open}">${esc(h.h)} <span>${open ? "▾" : "▸ " + h.cats.length}${!open && k ? " · " + k + " chosen" : ""}</span></button>` : ""}${
        open
          ? h.cats
              .map(([id, name]) =>
                mx[id]
                  ? item(id, name, (sec[id] | 0) + "/" + mx[id], main[id] || "no Main yet", !main[id])
                  : item(id, name, cnt[id])
              )
              .join("")
          : ""
      }`;
    }
  ).join("")}</nav>`;
}
// ---- an entry's row before it is chosen
// what a list of levels gives, side by side: "Base Physical Dmg +10 / +20 / +30"; "" when the options differ in kind
function bwLevels(e) {
  const T = (e.t || []).map(t => t[1] || {}),
    K = Object.keys(T[0] || {});
  if (T.length < 2 || T.length > 5 || !K.length || e.t.some(t => t[2])) return "";
  if (T.some(m => Object.keys(m).join() !== K.join())) return "";
  return K.map(k => {
    const p = parseKey(k),
      lab = keyLabel(p.k, p.z),
      v = T.map(m => modTxt(k, m[k]).replace(lab, "").trim()),
      good = p.op !== "+" ? "" : T[0][k] > 0 === !p.k.startsWith("SEN") ? "pos" : "neg";
    return `<span class="chip ${good}">${esc(rollWord(lab))} ${esc(v.join(" / "))}</span>`;
  }).join("");
}
function bwChips(e) {
  const lv = bwLevels(e);
  if (lv || ADV[e.n]) return chipsFor(e.m || {}) + lv;
  const one = e.t && e.t.length === 1,
    h = entryModChips(one ? e : Object.assign({}, e, { t: null, t2: null }), {
      tier: 0,
      tier2: 0,
      v: e.v ? Math.max(0, e.v[1]) : 0, // a count that can go below 0 starts at 0 (Inner Confidence)
      k: {},
      c: {}
    });
  // what its value gives while that value is still 0 says nothing yet
  return /No fixed modifiers/.test(h)
    ? ""
    : h.replace(/<span class="chip " title="set by its value">[^<=]* 0 <\/span>/g, "");
}
function bwTags(e, w) {
  const t = (s, c) => `<span class="bptag ${c || ""}">${esc(s)}</span>`,
    m = (e.meta || "").split("|").map(s => s.trim()),
    out = [];
  const act = m.find(s => /^(Active|Passive)\b/.test(s));
  if (act) out.push(t(act.split(" ")[0]));
  const cost = (e.meta || "").match(/(?:AP )?Cost: ([^|]+)/);
  if (cost) out.push(t(/^\d+$/.test(cost[1].trim()) ? cost[1].trim() + " AP" : cost[1].trim()));
  if (e.t && e.t.length > 1 && !(REGS[e.n] && REGS[e.n].noTierPick))
    out.push(t(e.t.length + (bwLevels(e) ? " levels" : " options")));
  const req = e.req ? reqText(e) : ((e.meta || "").match(/Requires [^|]+/) || [""])[0].trim();
  if (req) {
    const bad = e.req && w.includes(req);
    out.push(t(req.replace(/^Requires/, "needs") + (e.req && !bad ? " ✓" : ""), "bwreq" + (bad ? " warn" : "")));
  }
  w.filter(x => x !== req).forEach(x => out.push(t(x, "bwreq warn")));
  return out.join("");
}
// what stands against choosing it: its warnings, as if the Main it would replace were gone
function bwWarn(kind, e) {
  if (kind === "items") return [];
  const old = kind === "chars" ? mainOwned(ST, e) : null,
    all = ST.chars;
  if (old) ST.chars = all.filter(x => x !== old);
  try {
    return reqCheck(e);
  } finally {
    ST.chars = all;
  }
}
const bwFull = (kind, e) =>
  kind === "chars" &&
  e.max > 0 &&
  e.s !== "Main" &&
  ST.chars.filter(o => BYKEY[o.key] && BYKEY[o.key].g === e.g && BYKEY[o.key].s === e.s && BYKEY[o.key].b === e.b)
    .length >= e.max;
// what choosing the previewed entry would change, in its row
function bwPreview(kind, e) {
  if (ST.ui.bbPrev !== kind || (ST.ui["pick_" + kind] || {}).sel !== e.key) return "";
  const pv = bbPreview();
  if (!pv || !pv.vals) return "";
  const now = bbVals(C),
    L = BB_STATS.filter(([k]) => String(now[k]) !== String(pv.vals[k])).map(
      ([k, l]) => `${esc(l)} <s>${esc(String(now[k]))}</s> → <b>${esc(String(pv.vals[k]))}</b>`
    );
  return `<span class="bwpv">${L.length ? "Would change: " + L.join(" · ") : "Changes none of the Live stats by itself."}</span>`;
}
const bwRt = (kind, id) => `data-rt="${esc(kind + ":" + id)}"`;
function bwRow(kind, e, crumb) {
  const w = bwWarn(kind, e),
    full = bwFull(kind, e),
    chips = bwChips(e),
    pick = kind !== "items",
    sel = pick && ST.ui.bbPrev === kind && (ST.ui["pick_" + kind] || {}).sel === e.key;
  const n = kind === "items" ? ST.items.filter(o => o.key === e.key).length : 0;
  const cost =
    kind === "items"
      ? `<span class="bptag">${ITEM_COST[itemCat(e)] || 0} pt</span><span class="bptag">weight ${esc(String(itemProps(e, { tier: 0, tier2: 0, v: 0, k: {}, c: {} }).w))}</span>${n ? `<button class="bptag on bwown" data-a="bwHave" data-k="items" data-v="${esc(e.key)}">you have ${n} ▸</button>` : ""}`
      : "";
  const lab = w.length ? "Locked" : full ? "Full" : "Add",
    why = w.length
      ? w.join(" · ") + ". Tap to add it anyway"
      : full
        ? "The group's limit of " + e.max + " is reached. Tap to add it anyway"
        : "Add " + e.n;
  const body = `<b class="bwn">${esc(e.n)}</b><span class="bwt">${crumb ? `<span class="bptag">${esc(crumb)}</span>` : ""}${implChip(e, 1)}${cost}${bwTags(e, w)}</span><span class="bwx${chips ? " one" : ""}">${esc(entrySummary(e))}</span>${chips ? `<span class="bbmods">${chips}</span>` : ""}${sel ? bwPreview(kind, e) : ""}`;
  return `<div class="bwrow${w.length || full ? " lk" : ""}${sel ? " sel" : ""}" ${bwRt(kind, e.key)}><div class="bwb"${pick ? ` data-a="bwPick" data-k="${kind}" data-v="${esc(e.key)}" role="button" tabindex="0" aria-pressed="${sel}"` : ""}>${body}</div><button class="bwadd" data-a="bwAdd" data-k="${kind}" data-v="${esc(e.key)}" title="${esc(why)}">${lab}</button></div>`;
}
// an entry in the list: the character's copies of it as their own rows, else the row to choose it
function bwEntry(kind, e, crumb) {
  if (kind === "cloth") return bwClothRow(e, crumb);
  if (kind === "bc") return bwBcRow(e, crumb);
  if (kind === "items") return bwRow(kind, e, crumb);
  const own = bwOwnedList(kind)
    .map((o, i) => [o, i])
    .filter(([o]) => o.key === e.key);
  return own.length ? own.map(([o, i]) => bbOwnRow(kind, o, i)).join("") : bwRow(kind, e, crumb);
}
function bwClothRow(e, crumb) {
  const c = e.cloth,
    cd = Object.values(c.parts).reduce((a, b) => a + b, 0),
    n = ST.clothes.filter(x => x.name === c.n && x.layer === c.layer).length;
  return `<div class="bwrow" ${bwRt("cloth", e.i)}><div class="bwb"><b class="bwn">${esc(c.n)}</b><span class="bwt">${crumb ? `<span class="bptag">${esc(crumb)}</span>` : ""}<span class="bptag">CD ${cd}</span><span class="bptag">${esc(c.w)}</span>${n ? `<button class="bptag on bwown" data-a="bwHave" data-k="cloth" data-v="${esc(c.n)}">you have ${n} ▸</button>` : ""}</span><span class="bwx">Covers ${esc(Object.keys(c.parts).join(", "))}</span></div><button class="bwadd" data-a="bwAdd" data-k="cloth" data-v="${e.i}" title="Add ${esc(c.n)}: ${ITEM_COST.Apparel} points">Add</button></div>`;
}
// ---- a Blessing's or Curse's text in its parts: what activates it, what it does ("Description … Activation … Effects …" run together)
function bwBcParts(e) {
  const m = /^Description\s+([\s\S]*?)\s+Activation\s+([\s\S]*?[.)!?])\s+Effects?\s+(?=[^a-z])([\s\S]*)$/.exec(
    e.x || ""
  );
  if (!m) return { d: "", a: "", f: entrySummary(e) };
  const tail = m[3].search(/\s(Blessing|Curse) Trait\s/);
  return {
    d: m[1],
    // "Active | Neutral Action | … | Once Per Turn Given an Order …": the words after the tags
    a: m[2].replace(/^(?:Active|Passive)(?: \| [^|]+)*? \| Once Per Turn\s+/, "").replace(/\s+/g, " "),
    f: (tail > 0 ? m[3].slice(0, tail) : m[3]).replace(/\s+/g, " ").trim()
  };
}
const bwBcWhen = e => {
  const a = bwBcParts(e).a;
  return a ? `<div class="small"><b>Activates:</b> ${esc(a)}</div>` : "";
};
// the whole text, its headings (on their own lines: build/breaks.js) in bold
const bwBcText = e =>
  esc((e.x || "").trim()).replace(
    /^(Description|Activation|Forced Activation Effects?|Effects?|(?:Blessing|Curse) (?:Trait|Counterpart))$/gm,
    "<b>$1</b>"
  );
function bwBcRow(e, crumb) {
  const p = bwBcParts(e),
    on = ST.ui.bwPlace === e.key,
    H = ST.bc.filter(o => o.key === e.key),
    chips = bwChips(e),
    t = (s, c) => `<span class="bptag ${c || ""}">${s}</span>`,
    cost = /Cost: (\d+ AP)/.exec((e.x || "").slice(0, (e.x || "").indexOf("Once Per Turn") + 1));
  const tags =
    (crumb ? t(esc(crumb)) : "") +
    implChip(e, 1) +
    (cost ? t("Active") + t(cost[1]) : "") +
    (e.trait ? t("Trait: " + esc(e.trait)) : "") +
    (e.counter ? t("↔ " + esc(e.counter)) : "") +
    (e.b === "Curse" && bwFavs().includes(e.n) ? t("★ Favored") : "") +
    (H.length
      ? `<button class="bptag on bwown" data-a="bwHave" data-k="bc" data-v="${esc(e.key)}">on ${esc(H.map(o => o.loc).join(", "))} ▸</button>`
      : "");
  return `<div class="bwrow${on ? " sel" : ""}" ${bwRt("bc", e.key)}><div class="bwb" data-a="bwPick" data-k="bc" data-v="${esc(e.key)}" role="button" tabindex="0" aria-expanded="${on}"><b class="bwn">${esc(e.n)}</b><span class="bwt">${tags}</span>${p.a ? `<span class="bwx one"><b>Activates:</b> ${esc(p.a)}</span>` : ""}<span class="bwx${chips ? " one" : ""}">${esc(p.f)}</span>${chips ? `<span class="bbmods">${chips}</span>` : ""}</div><button class="bwadd" data-a="bwPick" data-k="bc" data-v="${esc(e.key)}" title="${on ? "Close" : "Choose the Strength and where it goes"}">${on ? "Close" : "Place…"}</button></div>${on ? bbBcForm(e) : ""}`;
}
// ---- a group's Main Characteristics that are steps of one scale, as a slider (user 2026-12-26): one of them changes nothing (Healthy,
// Standard, Round …) and the others go away from it, in the rules' order. Eyes and the Tentacle kinds are no scale and stay cards
const bwPlain = e => !Object.keys(e.m || {}).length && !(e.t && e.t.length) && !(e.c && e.c.length) && !e.f;
const bwZero = L => (L.length > 4 && L.length < 8 && L.filter(bwPlain).length === 1 ? L.findIndex(bwPlain) : -1);
// the line above the track: the step's name and numbers. now: the chosen one; else what the finger or mouse is on
function bwSlRead(key, g, now) {
  const e = BYKEY[key];
  if (!e)
    return `<span class="bwsln"><b class="muted">No Main ${esc(g)} yet</b></span><span class="bbmods small muted">Tap a step, or drag along the line</span>`;
  const w = now ? [] : bwWarn("chars", e);
  return `<span class="bwsln"><b>${esc(e.n)}</b>${now ? "" : '<span class="bptag">not chosen</span>'}${w.map(x => `<span class="bptag warn">${esc(x)}</span>`).join("")}</span><span class="bbmods">${bwChips(e) || '<span class="small muted">No changes</span>'}</span>`;
}
function bwSlider(g, L, own) {
  const z = bwZero(L),
    i = own ? L.findIndex(e => e.key === own.key) : -1,
    at = n => ((n + 0.5) / L.length) * 100,
    a = i < 0 ? 0 : Math.min(i, z),
    b = i < 0 ? 0 : Math.max(i, z);
  return `<div class="bwsl" data-g="${esc(g)}" data-v="${own ? esc(own.key) : ""}" style="--n:${L.length}"><div class="bwslh"><div class="bwslr" aria-live="polite">${bwSlRead(own ? own.key : "", g, true)}</div>${own ? `<span class="bwslo"><button class="bplink" data-a="bwMainOpen" data-k="chars" data-v="${esc(own.key)}">${ST.ui.bwMain === own.key ? "Close" : "Options"}</button><button class="bplink" data-a="rmEntry" data-k="chars" data-i="${ST.chars.indexOf(own)}" title="Remove ${esc(own.key.split("|")[1])}: no Main ${esc(g)}">Clear</button></span>` : ""}</div>
   <div class="bwslt" role="radiogroup" aria-label="Main ${esc(g)}"><span class="bwslf" style="left:${at(a)}%;width:${at(b) - at(a)}%"></span>${L.map(
     (e, n) => {
       const on = n === i,
         w = on ? [] : bwWarn("chars", e);
       return `<button class="bwss${on ? " on" : ""}${n === z ? " z" : ""}${w.length ? " lk" : ""}" role="radio" aria-checked="${on}" aria-label="${esc(e.n)}" tabindex="${on || (i < 0 && n === z) ? 0 : -1}" data-a="${on ? "bwMainOpen" : "bwAdd"}" data-k="chars" data-v="${esc(e.key)}" ${bwRt("chars", e.key)}><i></i><span>${esc(e.n)}</span></button>`;
     }
   ).join(
     ""
   )}</div><div class="bwsle" aria-hidden="true"><span>${esc(L[0].n)}</span><span>${esc(L[L.length - 1].n)}</span></div></div>`;
}
// the step under the finger or mouse shows in the line above; "": back to the chosen one
function bwSlShow(sl, key) {
  const k = key || sl.dataset.v,
    now = k === sl.dataset.v;
  if (sl.dataset.at === k) return;
  sl.dataset.at = k;
  sl.querySelector(".bwslr").innerHTML = bwSlRead(k, sl.dataset.g, now);
  sl.querySelectorAll(".bwss").forEach(b => b.classList.toggle("at", !now && b.dataset.v === k));
}
const bwSlAt = (sl, x) =>
  [...sl.querySelectorAll(".bwss")]
    .map(b => [Math.abs(b.getBoundingClientRect().left + b.offsetWidth / 2 - x), b.dataset.v])
    .sort((a, b) => a[0] - b[0])[0][1];
{
  let D = null, // a drag along the track: {sl, x, on}
    skip = 0;
  document.addEventListener("pointerdown", ev => {
    const t = ev.button === 0 && ev.target.closest && ev.target.closest(".bwslt");
    D = t ? { sl: t.parentNode, x: ev.clientX, on: false } : null;
  });
  document.addEventListener("pointermove", ev => {
    if (!D) return;
    if (!D.sl.isConnected || (ev.pointerType === "mouse" && !ev.buttons)) return void (D = null);
    if (!D.on && Math.abs(ev.clientX - D.x) < 8) return;
    if (!D.on) {
      D.on = true;
      D.sl.classList.add("drag");
    }
    rtHide();
    bwSlShow(D.sl, bwSlAt(D.sl, ev.clientX));
  });
  document.addEventListener("pointerup", async ev => {
    const d = D;
    D = null;
    if (!d || !d.on) return;
    skip = Date.now() + 80;
    d.sl.classList.remove("drag");
    const v = bwSlAt(d.sl, ev.clientX);
    if (v !== d.sl.dataset.v) await ACT.bwAdd({ dataset: { k: "chars", v } });
    if (d.sl.isConnected) bwSlShow(d.sl, "");
  });
  document.addEventListener("pointercancel", () => {
    if (D && D.on) {
      D.sl.classList.remove("drag");
      bwSlShow(D.sl, "");
    }
    D = null;
  });
  // the click that ends a drag is not a tap on a step
  window.addEventListener(
    "click",
    ev => {
      if (Date.now() >= skip) return;
      skip = 0;
      ev.preventDefault();
      ev.stopImmediatePropagation();
    },
    true
  );
  document.addEventListener("mouseover", ev => {
    if (RT_TOUCH || D) return;
    const b = ev.target.closest && ev.target.closest(".bwss");
    document.querySelectorAll(".bwsl[data-at]").forEach(sl => (!b || !sl.contains(b)) && bwSlShow(sl, ""));
    if (b) bwSlShow(b.closest(".bwsl"), b.dataset.v);
  });
  // arrows, Home and End choose the step beside, the first and the last one
  document.addEventListener("keydown", async ev => {
    const b = ev.target;
    if (!(b instanceof HTMLElement) || !b.classList.contains("bwss")) return;
    const L = [...b.parentNode.querySelectorAll(".bwss")],
      n = L.indexOf(b),
      to = { ArrowLeft: n - 1, ArrowDown: n - 1, ArrowRight: n + 1, ArrowUp: n + 1, Home: 0, End: L.length - 1 }[
        ev.key
      ];
    if (to === undefined) return;
    ev.preventDefault();
    if (!L[to] || to === n) return;
    const v = L[to].dataset.v;
    await ACT.bwAdd({ dataset: { k: "chars", v } });
    const x = [...document.querySelectorAll(".bwss")].find(y => y.dataset.v === v);
    if (x) x.focus();
  });
}
// a group's Main Characteristics: a slider when they are a scale, else cards; the chosen one opens to its row (switch, options, Remove)
function bwMains(g, L) {
  const own = ST.chars.find(o => L.some(e => e.key === o.key)),
    ix = ST.chars.indexOf(own),
    open = own && ST.ui.bwMain === own.key,
    row = open ? bbOwnRow("chars", own, ix) : "";
  if (bwZero(L) >= 0) return `<div class="bwsh"><b>Main ${esc(g)}</b></div>${bwSlider(g, L, own)}${row}`;
  return `<div class="bwsh"><b>Main ${esc(g)}</b><span class="tiny muted">${own ? "Tap another to swap, or the chosen one for its options" : "Pick one"}</span>${own ? `<button class="bplink bwf" data-a="rmEntry" data-k="chars" data-i="${ix}" title="Remove ${esc(own.key.split("|")[1])}: no Main ${esc(g)}">Clear</button>` : ""}</div><div class="bwmains">${L.map(
    e => {
      const on = own && own.key === e.key,
        w = on ? [] : bwWarn("chars", e);
      return `<button class="bwm${on ? " on" : ""}${w.length ? " lk" : ""}" data-a="${on ? "bwMainOpen" : "bwAdd"}" data-k="chars" data-v="${esc(e.key)}" ${bwRt("chars", e.key)} aria-pressed="${!!on}"${w.length ? ` title="${esc(w.join(" · "))}"` : ""}><b>${on ? "✓ " : ""}${esc(e.n)}</b><span class="bbmods">${bwChips(e) || '<span class="tiny muted">No changes</span>'}</span></button>`;
    }
  ).join("")}</div>${row}`;
}
// ---- the entries beside the list: a search over everything, "Everything chosen", or the category
const BW_CAP = 60;
function bwPane(kind) {
  const L = bwEntries[kind](),
    H = bwRail(kind, L),
    U = bwNow(kind, H),
    q = (U.q || "").trim().toLowerCase();
  if (q) {
    const rank = e => {
      const n = e.n.toLowerCase();
      return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : (e.x || "").toLowerCase().includes(q) ? 3 : 9;
    };
    const R = L.map(e => [rank(e), e])
      .filter(x => x[0] < 9)
      .sort((a, b) => a[0] - b[0]);
    return `<div class="bwsh"><b>${R.length ? R.length + " found" : "Nothing found"}</b><span class="tiny muted">${R.length > BW_CAP ? "the first " + BW_CAP + " are shown · " : ""}names first, then the rule text</span></div>${R.slice(
      0,
      BW_CAP
    )
      .map(([, e]) => bwEntry(kind, e, kind === "cloth" ? e.cloth.layer : e.g + (e.s ? " · " + e.s : "")))
      .join("")}`;
  }
  if (U.cat === "have") return bwHave(kind);
  if (U.cat === "fav") return bbBcFavs();
  if (kind === "cloth" && /^(armor|custom)$/.test(U.cat)) return bgClothForm(U.cat);
  const A = L.filter(e => bwCat(kind, e) === U.cat),
    secs = [...new Set(A.map(e => (kind === "cloth" ? "" : e.s || "")))],
    g = kind === "cloth" ? "" : (A[0] || {}).g;
  const rows = kind === "chars" || kind === "traits",
    ok = e =>
      !U.f ||
      bwOwnedList(kind).some(o => o.key === e.key) ||
      (U.f === "ok"
        ? !bwWarn(kind, e).length && !bwFull(kind, e)
        : new RegExp("(^|\\| *)" + U.f + "\\b").test(e.meta || ""));
  const fb = (v, l) =>
    `<button class="${(U.f || "") === v ? "on" : ""}" data-a="bwFilter" data-k="${kind}" data-v="${v}">${l}</button>`;
  const bar = rows
    ? `<span class="bseg bwf">${fb("", "All")}${fb("ok", "Can take now")}${kind === "traits" ? fb("Active", "Active") + fb("Passive", "Passive") : ""}</span>`
    : "";
  const jump =
    kind === "traits" && secs.length > 3
      ? `<div class="bwjump">${secs.map((s, i) => `<button class="bplink" data-a="bwJump" data-v="bws-${kind}-${i}">${esc(s)}</button>`).join("")}</div>`
      : "";
  let h = "";
  secs.forEach((s, i) => {
    const M = A.filter(e => (kind === "cloth" ? "" : e.s || "") === s);
    if (s === "Main") {
      h += bwMains(g, M);
      return;
    }
    const S = M.filter(ok),
      max = kind === "chars" ? (M[0] || {}).max : 0,
      n = max ? ST.chars.filter(o => M.some(e => e.key === o.key)).length : 0,
      t =
        s === "Secondary"
          ? "Secondary " + g
          : secs.length > 1
            ? s
            : kind === "bc"
              ? g + "s"
              : kind === "cloth"
                ? U.cat.split("|").join(" · ")
                : s || g;
    h += `<div class="bwsh" id="bws-${kind}-${i}"><b>${esc(t)}</b><span class="tiny muted">${max ? n + " of " + max + " chosen" : S.length + (S.length < M.length ? " of " + M.length : "")}</span>${i === (secs[0] === "Main" ? 1 : 0) ? bar : ""}</div>${S.map(e => bwEntry(kind, e)).join("") || '<div class="small muted">None with this filter.</div>'}`;
  });
  return jump + h;
}
function bwHave(kind) {
  if (kind === "items") return bgItems();
  if (kind === "cloth") return bgClothing();
  if (kind === "bc") return bbBcHave();
  return (
    bbOwned(kind, bwOwnedList(kind)) +
    (kind === "traits"
      ? cxLentUI(ST, "Physical") +
        cxLentUI(ST, "Magic") +
        bbGranted() +
        bbItemGranted() +
        (regRule(ST, "dwUpgrades") ? `<div class="small muted">Dedicated Warrior upgrades active.</div>` : "")
      : "")
  );
}
function bwBrowser(kind) {
  const H = bwRail(kind, bwEntries[kind]()),
    U = bwNow(kind, H);
  return `<div class="bw" data-kind="${kind}">${bwRailHTML(kind, H, U)}<div class="bwc"><div class="bwq"><input type="search" class="bwqi" data-k="${kind}" value="${esc(U.q || "")}" placeholder="Search all ${esc(BW_NAME[kind])}" aria-label="Search all ${esc(BW_NAME[kind])}"></div><div class="bwp">${bwPane(kind)}</div></div></div>`;
}
// the search filters as it is typed: only the entries are drawn again, so the field keeps its cursor
let BW_T = 0;
document.addEventListener("input", ev => {
  const i = ev.target;
  if (!(i instanceof HTMLInputElement) || !i.classList.contains("bwqi")) return;
  const kind = i.dataset.k;
  bwUi(kind).q = i.value;
  clearTimeout(BW_T);
  BW_T = setTimeout(() => {
    const b = i.closest(".bw");
    if (!b || !b.isConnected) return;
    b.querySelector(".bwp").innerHTML = bwPane(kind);
    enhanceCollapsibles(b);
    kitEnhance(b);
    b.querySelectorAll(".bwr").forEach(r =>
      r.classList.toggle("on", !i.value.trim() && r.dataset.v === bwUi(kind).cat)
    );
    persist();
  }, 160);
});
// a phone's strip of categories: bring the chosen one into view
function bwSeen(n) {
  const r = n.querySelector(".bwr.on");
  if (r) n.scrollLeft += r.getBoundingClientRect().left - n.getBoundingClientRect().left - 60;
}
// bring the entries' start back into view when it is above the screen (a category picked from far down the list)
function bwTop(kind) {
  const b = document.querySelector(`.bw[data-kind="${kind}"]`);
  if (!b) return;
  const p = b.querySelector(".bwc"),
    y = p.getBoundingClientRect().top - (betaPhone() ? 60 : (document.querySelector("#topbar").offsetHeight | 0) + 8);
  if (y < 0) window.scrollBy(0, y);
  if (betaPhone()) bwSeen(b.querySelector(".bwrail"));
}
// a Blessing's or Curse's row tapped: the form that places it opens under it (again: closes), and the row stays where it is on the screen
function bwPlace(key) {
  const e = BYKEY[key],
    P = (ST.ui.pick_bc = ST.ui.pick_bc || { kind: "Curse", sel: "", str: 50, loc: "Stomach" }),
    row = () => document.querySelector('.bw[data-kind="bc"] [data-rt="' + CSS.escape("bc:" + key) + '"]'),
    y = row() ? row().getBoundingClientRect().top : 0;
  const open = ST.ui.bwPlace !== key;
  ST.ui.bwPlace = open ? key : "";
  ST.ui.bbBcPart = "";
  if (P.kind !== e.b || (e.b === "Blessing" && !BLESS_TIERS.some(t => t[0] === +P.str)))
    P.str = e.b === "Curse" ? 50 : 20;
  Object.assign(P, { kind: e.b, sel: key, sel2: "" });
  rtHide();
  RT_MUTE = "bc:" + key;
  commit();
  if (row()) window.scrollBy(0, row().getBoundingClientRect().top - y);
  const f = open && document.querySelector(".bwplace");
  if (f) f.scrollIntoView({ block: "nearest" });
}
Object.assign(ACT, {
  bwCat(el) {
    const U = bwUi(el.dataset.k);
    U.cat = el.dataset.v;
    U.q = "";
    if (el.dataset.k !== "chars") U.fold = {};
    ST.ui.bbPrev = "";
    commit();
    bwTop(el.dataset.k);
  },
  bwFold(el) {
    const U = bwUi(el.dataset.k),
      open = el.getAttribute("aria-expanded") === "true";
    (U.fold = U.fold || {})[el.dataset.v] = !open;
    // folding the heading the category is under: its place is taken by the full list
    if (
      open &&
      bwRail(el.dataset.k, bwEntries[el.dataset.k]()).some(
        h => h.h === el.dataset.v && h.cats.some(c => c[0] === U.cat)
      )
    )
      U.cat = "have";
    commit();
  },
  bwFilter(el) {
    bwUi(el.dataset.k).f = el.dataset.v;
    commit();
  },
  bwJump(el) {
    const t = document.getElementById(el.dataset.v);
    if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
  },
  // a row tapped: what choosing it would change shows in the row and in Live stats (again: off)
  bwPick(el) {
    if (el.dataset.k === "bc") return bwPlace(el.dataset.v);
    const k = el.dataset.k,
      P = (ST.ui["pick_" + k] = ST.ui["pick_" + k] || {}),
      on = ST.ui.bbPrev === k && P.sel === el.dataset.v;
    P.sel = el.dataset.v;
    ST.ui.bbPrev = on ? "" : k;
    rtHide();
    RT_MUTE = k + ":" + el.dataset.v;
    commit();
  },
  async bwAdd(el) {
    const k = el.dataset.k;
    rtHide();
    RT_MUTE = k + ":" + el.dataset.v;
    ST.ui.bbPrev = "";
    if (k === "cloth") {
      ST.ui.clothPick = el.dataset.v;
      ACT.addClothPreset();
      return showToast(CLOTHES[+el.dataset.v].n + " added");
    }
    (ST.ui["pick_" + k] = ST.ui["pick_" + k] || {}).sel = el.dataset.v;
    const n = ST.items.length;
    await ACT.addEntry({ dataset: { k } });
    if (k === "items" && ST.items.length > n) showToast(BYKEY[el.dataset.v].n + " added to your items");
  },
  bwMainOpen(el) {
    ST.ui.bwMain = ST.ui.bwMain === el.dataset.v ? "" : el.dataset.v;
    if (ST.ui.bwMain) (ST.ui.bbRow = ST.ui.bbRow || {})["chars:" + el.dataset.v] = 1;
    commit();
  },
  // "you have 2": the character's own list, with those open
  bwHave(el) {
    const k = el.dataset.k,
      O = (ST.ui.bgOpen = ST.ui.bgOpen || {});
    if (k === "bc")
      ST.bc.forEach((o, i) => o.key === el.dataset.v && ((ST.ui.bbRow = ST.ui.bbRow || {})[bbBcId(o, i)] = 1));
    else if (k === "items") ST.items.forEach((o, i) => o.key === el.dataset.v && (O["i:" + (o.id || i)] = true));
    else ST.clothes.forEach((c, i) => c.name === el.dataset.v && (O["c:" + (c.id || i)] = true));
    Object.assign(bwUi(k), { cat: "have", q: "" });
    commit();
    bwTop(k);
  }
});
document.addEventListener("keydown", ev => {
  const b = ev.target;
  if (!(b instanceof HTMLElement) || !b.classList.contains("bwb") || !b.dataset.a || !/^(Enter| )$/.test(ev.key))
    return;
  ev.preventDefault();
  b.click();
});

// ---- the full rule text: in the Live stats column while the mouse is over an entry (it can be moved into and scrolled), as a sheet on
// a double tap. data-rt="kind:key" (cloth: its number) on whatever stands for an entry
function rtHTML(id) {
  const i = id.indexOf(":"),
    k = id.slice(0, i),
    v = id.slice(i + 1);
  if (k === "cloth") {
    const c = CLOTHES[+v];
    if (!c) return "";
    return `<b class="rtn">${esc(c.n)}</b><div class="tiny muted">${esc(c.layer)} · ${esc(c.group)} · weight ${esc(c.w)}</div><div class="bxfxs">${Object.entries(
      c.parts
    )
      .map(([p, n]) => `<span class="bxfx small">${esc(p)} <b>${n}</b> CD</span>`)
      .join("")}</div><div class="rtx">${esc([c.d, c.gt].filter(Boolean).join("\n\n") || "(no text)")}</div>`;
  }
  const e = BYKEY[v];
  if (!e) return "";
  const x = ((e.d ? e.d + "\n\n" : "") + (e.x || "")).trim();
  return `<b class="rtn">${esc(e.n)}</b><div class="tiny muted">${esc([e.b === "BCTrait" ? "Blessing & Curse" : e.b, e.g, e.s].filter(Boolean).join(" · "))}</div>${e.meta ? `<div class="rtm">${esc(e.meta)}</div>` : ""}<div class="rtx">${/^(Curse|Blessing)$/.test(e.b) ? bwBcText(e) : esc(x || "(no rule text)")}</div>${e.note ? `<div class="note small">${esc(e.note)}</div>` : ""}`;
}
let RT_ID = "",
  RT_MUTE = "", // the entry just tapped: its text stays away (Live stats shows what it changes) until the mouse has been elsewhere
  RT_T = 0,
  RT_TOUCH = false;
function rtBox() {
  let b = document.getElementById("rtbox");
  if (!b) {
    b = document.createElement("div");
    b.id = "rtbox";
    b.setAttribute("role", "note");
    b.addEventListener("mouseenter", () => clearTimeout(RT_T));
    b.addEventListener("mouseleave", () => rtLater());
    document.body.appendChild(b);
  }
  return b;
}
function rtHide() {
  clearTimeout(RT_T);
  RT_ID = "";
  const b = document.getElementById("rtbox");
  if (b) b.className = "";
}
const rtLater = () => {
  clearTimeout(RT_T);
  RT_T = setTimeout(rtHide, 220);
};
function rtShow(id, sheet) {
  const h = rtHTML(id);
  if (!h) return;
  const b = rtBox();
  RT_ID = id;
  b.innerHTML = (sheet ? '<button class="popx" aria-label="Close" title="Close">✕</button>' : "") + h;
  b.className = sheet ? "show sheet" : "show";
  b.scrollTop = 0;
  b.style.cssText = "";
  if (sheet) return;
  const a = document.querySelector(".bbstats"),
    r = a && a.getBoundingClientRect(),
    top = (document.querySelector("#topbar").offsetHeight | 0) + 8;
  if (r && r.width > 200 && r.left > 300)
    Object.assign(b.style, {
      left: r.left + "px",
      width: Math.min(460, Math.max(r.width, window.innerWidth - r.left - 14)) + "px",
      top: Math.max(top, r.top) + "px",
      maxHeight: window.innerHeight - Math.max(top, r.top) - 12 + "px"
    });
}
document.addEventListener("pointerdown", ev => (RT_TOUCH = ev.pointerType === "touch"), true);
document.addEventListener("mouseover", ev => {
  if (RT_TOUCH) return;
  const b = document.getElementById("rtbox");
  if (b && b.classList.contains("sheet")) return;
  const el = ev.target.closest && ev.target.closest("[data-rt]");
  if (!el) {
    if (RT_ID && !(ev.target.closest && ev.target.closest("#rtbox"))) rtLater();
    else if (!RT_ID) clearTimeout(RT_T);
    return;
  }
  const id = el.dataset.rt;
  if (id === RT_MUTE) return;
  RT_MUTE = "";
  clearTimeout(RT_T);
  if (id !== RT_ID) RT_T = setTimeout(() => rtShow(id), RT_ID ? 60 : 300);
});
document.addEventListener(
  "scroll",
  ev => RT_ID && ev.target === document && !document.querySelector("#rtbox.sheet") && rtHide(),
  true
);
document.addEventListener("keydown", ev => ev.key === "Escape" && RT_ID && rtHide());
// touch: one tap does what the entry does (after a moment, in case a second one follows), two show its rule text
let RT_TAP = null,
  RT_PASS = false;
document.addEventListener(
  "click",
  ev => {
    const s = document.querySelector("#rtbox.sheet");
    if (s && (!s.contains(ev.target) || ev.target.closest(".popx"))) {
      rtHide();
      ev.preventDefault();
      return ev.stopImmediatePropagation();
    }
    if (!RT_TOUCH || RT_PASS) return;
    const el = ev.target.closest && ev.target.closest("[data-rt]");
    if (!el || ev.target.closest(".bwadd,.bwown,.bbract,input,select,textarea,label,a,.bbctl,.bbtext,.bbopt")) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const id = el.dataset.rt,
      t = ev.target;
    if (RT_TAP && RT_TAP.id === id) {
      clearTimeout(RT_TAP.t);
      RT_TAP = null;
      return rtShow(id, true);
    }
    if (RT_TAP) clearTimeout(RT_TAP.t);
    RT_TAP = {
      id,
      t: setTimeout(() => {
        RT_TAP = null;
        if (!t.isConnected) return;
        RT_PASS = true;
        try {
          t.click();
        } finally {
          RT_PASS = false;
        }
      }, 280)
    };
  },
  true
);
