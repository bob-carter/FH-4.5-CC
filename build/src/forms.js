// ======================= TRANSFORMATION STATES (Henshin A Go Go Baby! / Magical Girl Transformation) =======================
// The active state's Characteristics, Traits, Blessings & Curses, state-only Items / Clothing and HP layout live in the
// character as usual; the other states are kept in st.forms.snap[stateId]. "base" is the Untransformed state.
// Henshin and Magical Girl Transformation always apply to every state, so they stay in place when switching; so do
// Characteristics a transformation can't change (fl.formFixed).
const FORM_SHARED = ["Henshin A Go Go Baby!", "Magical Girl Transformation"];
const charNamed = (st, n) => st.chars.some(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].n === n);
const hasHenshin = st => regRule(st, "henshin") || (st.forms && st.forms.list && st.forms.list.length > 0);
const isMG = st => regRule(st, "magicalGirl");
function formsOf(st) {
  const F = st.forms || (st.forms = { active: "base", list: [], snap: {} });
  F.list = F.list || [];
  F.snap = F.snap || {};
  return F;
}
const isTransformed = st => !!(st.forms && st.forms.active && st.forms.active !== "base");
function formName(st, id) {
  const F = formsOf(st);
  id = id || F.active;
  if (id === "base") return isMG(st) ? "Civilian (Untransformed)" : "Unpowered (Untransformed)";
  const f = F.list.find(x => x.id === id);
  return f ? f.name : "?";
}
function formShared(field, o) {
  if (field === "chars") {
    const e = BYKEY[o.key] || {};
    return FORM_SHARED.includes(e.n) || !!(e.fl && e.fl.formFixed);
  }
  if (field === "items" || field === "clothes") return !o.formOnly;
  return false;
}
const FORM_FIELDS = ["chars", "traits", "bc", "items", "clothes"];
function formSnapshot(st) {
  const F = formsOf(st);
  const s = { hpMax: st.hpMax || {}, genitals: st.id.genitals, noBreasts: !!st.id.noBreasts };
  FORM_FIELDS.forEach(f => (s[f] = (st[f] || []).filter(o => !formShared(f, o))));
  F.snap[F.active] = s;
}
function formLoad(st, id) {
  const F = formsOf(st);
  const s = F.snap[id] || {};
  FORM_FIELDS.forEach(f => {
    st[f] = (st[f] || []).filter(o => formShared(f, o)).concat(s[f] || []);
  });
  st.hpMax = s.hpMax || {};
  if (s.genitals) st.id.genitals = s.genitals;
  // No Breasts belongs to the state, like the Genitals (a state saved before v0.8.6.2, or a new one, keeps the current setting)
  if (s.noBreasts != null) st.id.noBreasts = s.noBreasts;
  F.active = id;
  delete F.snap[id];
}
function freshCopy(list) {
  return JSON.parse(JSON.stringify(list || [])).map(o => Object.assign(o, { id: uid() }));
}
function formSwitch(st, id, why) {
  const F = formsOf(st);
  const from = F.active;
  if (from === id) return;
  const go = () => {
    formSnapshot(st);
    formLoad(st, id);
  };
  if (id === "base") {
    go();
    dwDrop(st, "form");
  } else dwKeep(st, "form", go);
  // back to the Unpowered State (Henshin A Go Go Baby!): a Transformative Mech Suit drops out of Full Mech Mode
  if (id === "base" && regRule(st, "henshin")) {
    const m = mechRec(st);
    if (m && (m.tier | 0) === 1) {
      m.tier = 0;
      mechSync(st, m);
      why = (why ? why + " · " : "") + "Full Mech Mode → Compact Mode (Unpowered)";
    }
  }
  const heal = from === "base" && id !== "base";
  if (heal) {
    const prev = ST;
    ST = st;
    const c = compute(st);
    ST = prev;
    c.parts.forEach(p => (st.hp[p.n] = c.maxOf(p.n)));
    st.temps = [];
    st.status = st.status.filter(s => ["Pregnant", "Lactating"].includes(s.name));
    st.prompts = [];
  }
  st.log.unshift({
    title: (id === "base" ? "Reverted to " : "Transformed into ") + formName(st, id),
    body: (why || "") + (heal ? (why ? " · " : "") + "HP fully restored, all penalties removed" : ""),
    turn: st.cur.turn,
    t: Date.now()
  });
}
// Magical Girl Mana from her Special Gemstone (Gemstone Host; user clarification 2026-11-12): with cur.mgGem the 100 Mana to
// transform and the upkeep come from the Gemstone first, the rest from her Mana Meter; she reverts only when both are empty
const mgGemOn = st => !!(st.cur.mgGem && typeof gemStoredMana === "function" && gemState(st));
const mgMana = st => Math.max(0, st.cur.mm | 0) + (mgGemOn(st) ? gemStoredMana(st) : 0);
// Magical Girl upkeep at the end of each turn (Mana Gain is applied first)
function formTurn(st, notes) {
  if (!isMG(st) || !isTransformed(st)) return;
  if (st.cur.draw === "mech" && mechFull(st)) {
    mechBatSet(st, mechBat(st) - 100);
    notes.push("Magical Girl State: −100 Mana (from " + mechPwrName(st) + ")");
    techShutdown(st, notes);
    return;
  }
  let left = 100;
  if (mgGemOn(st)) {
    const g = gemState(st),
      t = Math.min(gemStoredMana(st), left);
    if (t) {
      g.A.mm = (g.A.mm | 0) - t;
      left -= t;
    }
    notes.push(
      "Magical Girl State: −" + t + " Mana from the Special Gemstone" + (left ? ", −" + left + " from her own" : "")
    );
  } else notes.push("Magical Girl State: −100 Mana");
  st.cur.mm = Math.max(0, st.cur.mm - left);
  if (mgMana(st) <= 0 && !artifactHeld(st)) {
    formSwitch(st, "base", "Out of Mana");
    notes.push("Out of Mana: reverted to Civilian");
  }
}
function renderForms() {
  if (!hasHenshin(ST)) return "";
  const F = formsOf(ST),
    mg = isMG(ST);
  const btn = (id, lab) =>
    `<button class="${F.active === id ? "primary" : ""}" data-a="formGo" data-id="${id}">${esc(lab)}</button>`;
  const act = F.list.find(x => x.id === F.active);
  return `<div class="card formbar"><h4>Transformation <span class="r small muted">Active: <b>${esc(formName(ST))}</b></span></h4>
   <div class="flex">${btn("base", mg ? "Civilian" : "Unpowered")}${F.list.map(f => btn(f.id, f.name)).join("")}
    <button class="sm" data-a="formAdd" data-k="copy" title="New Transformed state starting from this state's Characteristics and Traits">+ State (copy)</button><button class="sm" data-a="formAdd" data-k="blank" title="New Transformed state with no Characteristics or Traits">+ State (blank)</button></div>
   ${act ? `<div class="row" style="margin-top:8px"><div><label>State name</label>${txt(`forms.list.${F.list.indexOf(act)}.name`, act.name)}</div><div class="shrink"><label>&nbsp;</label><button class="sm danger" data-a="formDel" data-id="${act.id}">Delete this state</button></div></div>` : ""}
   <div class="small" style="margin-top:6px">${chk("forms.disableTraits", F.disableTraits !== false, "Disable all Traits while " + (mg ? "Civilian" : "Unpowered"))}${mg && typeof gemState === "function" && gemState(ST) ? " " + chk("cur.mgGem", !!ST.cur.mgGem, "Mana to transform and the 100 per turn from her Special Gemstone first (" + gemStoredMana(ST) + " stored)") : ""}</div>
   <div class="tiny muted" style="margin-top:6px">Each state has its own Characteristics, Traits and Blessings & Curses; edit whichever state is active. ${FORM_SHARED.join(" and ")} apply to every state. Items and clothing carry over unless marked “${esc("only in this state")}”. Transforming from ${mg ? "Civilian" : "Unpowered"} fully heals and removes all penalties.
   ${mg ? "Civilian: no Level Up bonuses, Offensive/Evasion/Escape/Struggle on d10; transforming needs a successful Short or Long Rest and 100 Mana; the Magical Girl State costs 100 Mana per turn." : "Unpowered: no Mana or Spells (Traits per the checkbox above); transforming costs 1 AP, once per Battle."} Battles always start Untransformed.</div></div>`;
}
// the new layout's Transformation block (v0.7.26.0): the states as one strip (tap to switch), the active state's name and Delete,
// switches for the Trait and Gemstone options, the rules in a fold; the same fields and actions as renderForms
function bfForms() {
  if (!hasHenshin(ST)) return "";
  const F = formsOf(ST),
    mg = isMG(ST),
    act = F.list.find(x => x.id === F.active);
  const st = (id, lab) =>
    `<button class="${F.active === id ? "on" : ""}" data-a="formGo" data-id="${id}" aria-pressed="${F.active === id}">${esc(lab)}</button>`;
  const sw = (bind, on, lab) =>
    `<label class="bbswl"><span class="bpsw"><input type="checkbox" data-bind="${bind}" ${on ? "checked" : ""}><span></span></span>${esc(lab)}</label>`;
  return `<div class="bfblk"><div class="bfh"><span class="bplbl">Transformation</span><span class="bptag ${F.active === "base" ? "" : "on"}">${esc(formName(ST))}</span></div>
   <div class="bfrow"><span class="bseg bfstates" role="group" aria-label="States">${st("base", mg ? "Civilian" : "Unpowered")}${F.list.map(f => st(f.id, f.name)).join("")}</span><span class="bxbtns"><button class="sm" data-a="formAdd" data-k="copy" title="A new Transformed state starting from this state's Characteristics and Traits">+ State (copy)</button><button class="sm" data-a="formAdd" data-k="blank" title="A new Transformed state with no Characteristics or Traits">+ State (blank)</button></span></div>
   ${act ? `<div class="bfrow"><label class="bxtile bfname"><span class="bprtk">State name</span>${txt(`forms.list.${F.list.indexOf(act)}.name`, act.name)}</label><button class="sm danger" data-a="formDel" data-id="${act.id}">Delete this state</button></div>` : ""}
   <div class="bfsw">${sw("forms.disableTraits", F.disableTraits !== false, "Disable all Traits while " + (mg ? "Civilian" : "Unpowered"))}${mg && typeof gemState === "function" && gemState(ST) ? sw("cur.mgGem", !!ST.cur.mgGem, "Pay from the Special Gemstone first (" + gemStoredMana(ST) + " stored)") : ""}</div>
   <details class="bxmore"><summary>How states work</summary><div class="small muted">Each state has its own Characteristics, Traits and Blessings & Curses; edit whichever state is active. ${esc(FORM_SHARED.join(" and "))} apply to every state. Items and clothing carry over unless marked “only in this state”. Transforming from ${mg ? "Civilian" : "Unpowered"} fully heals and removes all penalties. ${mg ? "Civilian: no Level Up bonuses, Offensive / Evasion / Escape / Struggle on d10; transforming needs a successful Short or Long Rest and 100 Mana; the Magical Girl State costs 100 Mana per turn." : "Unpowered: no Mana or Spells (Traits per the switch above); transforming costs 1 AP, once per Battle."} Battles always start Untransformed.</div></details></div>`;
}
const FORM_ACT = {
  async formGo(el) {
    const id = el.dataset.id,
      F = formsOf(ST);
    if (id === F.active) return;
    const toPowered = F.active === "base" && id !== "base";
    const warn = [];
    if (isMG(ST)) {
      const rb = mgRelicBlock(ST); // "Transformation … and visa versa must be performed with her Relic"
      if (rb) warn.push(rb);
    }
    if (toPowered && ST.cur.inBattle) {
      if (isMG(ST)) warn.push("A Magical Girl can only transform during a successful Short or Long Rest.");
      else {
        if (ST.cur.henshinUsed) warn.push("Henshin can only transform once per Battle.");
        if (ST.cur.ap < 1) warn.push("Transforming costs 1 AP (has " + ST.cur.ap + ").");
      }
    }
    if (toPowered && isMG(ST) && mgMana(ST) < 100)
      warn.push(
        "A Magical Girl needs at least 100 Mana to transform (has " +
          mgMana(ST) +
          (mgGemOn(ST) ? ", her Special Gemstone's included" : "") +
          ")."
      );
    if (warn.length && !(await ask(warn.join("\n") + "\n\nSwitch anyway?", "Switch"))) return;
    if (toPowered && ST.cur.inBattle) {
      ST.cur.henshinUsed = true;
      if (!isMG(ST) && ST.cur.ap > 0) ST.cur.ap--;
    }
    formSwitch(ST, id, toPowered && ST.cur.inBattle && !isMG(ST) ? "−1 AP" : "");
    commit();
  },
  async formAdd(el) {
    const F = formsOf(ST);
    const n = await askText(
      "Name of the new Transformed state:",
      (isMG(ST) ? "Magical Girl" : "Powered") + (F.list.length ? " " + (F.list.length + 1) : "")
    );
    if (!n) return;
    const id = uid();
    F.list.push({ id, name: n });
    const s = { hpMax: JSON.parse(JSON.stringify(ST.hpMax || {})) };
    FORM_FIELDS.forEach(
      f => (s[f] = el.dataset.k === "copy" ? freshCopy((ST[f] || []).filter(o => !formShared(f, o) && f !== "bc")) : [])
    );
    F.snap[id] = s;
    formSwitch(ST, id, "New state");
    commit();
  },
  async formDel(el) {
    const F = formsOf(ST);
    const id = el.dataset.id;
    if (
      !(await ask(
        "Delete the state “" + formName(ST, id) + "” and its Characteristics, Traits and state-only items?",
        "Delete"
      ))
    )
      return;
    if (F.active === id) {
      formSwitch(ST, "base", "State deleted");
    }
    F.list = F.list.filter(x => x.id !== id);
    delete F.snap[id];
    commit();
  }
};
