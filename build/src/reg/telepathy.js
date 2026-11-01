// ======================= TELEPATHY: Wordless Connection's Magical Bonds (rulings 2026-11-01, TELEPATHY-PROPOSAL.md) =======================
// One connection per cast, in ENC.links: {id, by: the caster, sus: its sustain link (cur.sustain), tier, freq: the Frequency Strength,
// type, excl (Omni: the caster left out), tried: {tab: turn of their last Resistance Roll to break free}, kept (the Spell ended:
// only the kissed bonds remain), bonds: [{id, members: [tab], roles: {ability: tab}, kinds: {ability: kind}, on: {ability: true},
// firm: [tab]}]}. firm = joined by Intimate Connection's Special Kiss: no breaking free, IP Ban or Defeat until the end of battle.
// The abilities (Empathy Sponge … Pain To Pleasure) are switched on per bond at no cost (ruling 2) while the Frequency Strength
// is in their range (ruling 1); what they do comes in phase 2.
const TP_FREQ = { Minor: 20, Moderate: 40, Major: 60, Monumental: 80, Magnificent: 100 };
// [ability, lowest, highest Frequency, role the caster assigns ("" = none), its alternative roles, Corruption Stage needed]
const TP_ABIL = [
  ["Empathy Sponge", 20, 40, "Empath"],
  ["Share", 60, 80, ""],
  ["Voodoo Ritual", 40, 60, "Protector", ["Protector", "Vessel"]],
  ["Spiritual Dependence", 40, 80, "Benefactor"],
  ["Idol Theory", 20, 100, "Idol"],
  ["Pain To Pleasure", 60, 100, "Masochist", null, "Sinful"]
];
// reading never adds ENC.links (an encounter without Telepathy keeps its state unchanged)
const tpLinks = () => ENC.links || [];
const tpLink = id => tpLinks().find(L => L.id === id);
const tpBond = (L, id) => L && L.bonds.find(b => b.id === id);
// the bonds st is in, with their connection
const tpBondsOf = st =>
  tpLinks().flatMap(L => L.bonds.filter(b => b.members.includes(TAB_ID(st))).map(b => ({ L, b })));
// in a Magical Bond: Wordless Connection's words reach their mind (voiceBlock: Silence, a penetrated Mouth, Earplugs)
const telepathic = st => tpBondsOf(st).length > 0;
const tpNames = L => L.map(id => tabName(tabOf(id) || { id: { name: "?" } })).join(", ") || "no one";
const tpInRange = (L, a) => L.freq >= a[1] && L.freq <= a[2];
const stageAtLeast = (st, s) => STAGE_ORDER.indexOf(computeFor(st).stage) >= STAGE_ORDER.indexOf(s);
// the ability can be on: the caster has it, the Frequency Strength is in range, the Corruption Stage is reached
function tpAbilWhy(L, a) {
  const by = tabOf(L.by);
  if (!by || !hasName(by, a[0])) return "needs the Trait";
  if (!tpInRange(L, a)) return "needs Frequency " + a[1] + "–" + a[2];
  if (a[5] && !stageAtLeast(by, a[5])) return "needs Corruption Stage " + a[5] + " or higher";
  return "";
}
// id leaves bond b: their roles go, and the Spell's effect on them goes when they are in none of its bonds
function tpLeave(L, b, id) {
  b.members = b.members.filter(m => m !== id);
  b.firm = (b.firm || []).filter(m => m !== id);
  for (const k in b.roles) if (b.roles[k] === id) delete b.roles[k];
  if (!L.bonds.some(x => x !== b && x.members.includes(id))) {
    const t = tabOf(id);
    if (t) t.temps = fxList(t).filter(e => !(e.sus && e.sus.link === L.sus));
  }
}
const tpNote = (st, title, body) => {
  if (st === ST) log(title, body);
  else if (st) st.log.unshift({ title, body, turn: st.cur.turn, t: Date.now() });
};
// a role that left: the first remaining member who isn't the caster takes it, so a bond never lacks its Empath / Idol …
function tpRoles(L, b) {
  TP_ABIL.filter(a => a[3]).forEach(a => {
    if (!b.members.includes(b.roles[a[0]])) b.roles[a[0]] = b.members.find(m => m !== L.by) || b.members[0];
  });
}
const tpBondNew = members => ({ id: uid(), members, roles: {}, kinds: {}, on: {}, firm: [] });
// the bonds a cast makes: Single-Target the caster and the target, Omni everyone, AOE one bond of everyone until the
// caster groups them (bondDialog)
function tpCast(st, s) {
  const got = TABS.filter(t => fxList(t).some(e => e.sus && e.sus.link === s.link)).map(TAB_ID),
    me = TAB_ID(st);
  const all = [me].concat(got.filter(id => id !== me));
  const L = {
    id: uid(),
    by: me,
    sus: s.link,
    tier: s.tier,
    freq: TP_FREQ[s.tier] || 20,
    type: ["AOE", "Omni"].includes(st.roll.spType) ? st.roll.spType : "Single",
    tried: {},
    bonds: []
  };
  if (all.length >= 2) L.bonds.push(tpBondNew(all));
  L.bonds.forEach(b => tpRoles(L, b));
  (ENC.links = ENC.links || []).push(L);
  if (L.type === "AOE" && all.length > 2) setTimeout(() => bondDialog(L.id), 0);
  return all.length >= 2
    ? "Magical Bond: " + tpNames(all) + " (Frequency Strength " + L.freq + ")"
    : "no one to connect with";
}
// kept up on every commit: closed tabs, the Defeated (not the kissed), bonds of one, a Spell that ended (only the kissed bonds
// stay, until the end of battle); and the Spells the 2026-11-01 rulebook removed, from older saves
function tpSweep() {
  if ((ENC.bonds || []).some(b => b.kind !== "Intertwined Stars"))
    ENC.bonds = ENC.bonds.filter(b => b.kind === "Intertwined Stars");
  TABS.forEach(t => {
    if ("ptp" in t.cur) delete t.cur.ptp;
    if ("fbond" in t.cur) delete t.cur.fbond;
    // a Wordless Connection cast without its bonds (an older save, or castFx alone) gets them now
    (t.cur.sustain || [])
      .filter(s => s.name === "Wordless Connection" && !tpLinks().some(L => L.sus === s.link))
      .forEach(s => tpNote(t, "Wordless Connection", tpCast(t, s)));
    const gone = (t.cur.sustain || []).filter(s => TP_OLD.includes(s.name));
    if (gone.length) {
      t.cur.sustain = t.cur.sustain.filter(s => !gone.includes(s));
      TABS.forEach(x => (x.temps = fxList(x).filter(e => !(e.sus && gone.some(s => s.link === e.sus.link)))));
      tpNote(
        t,
        "Telepathy rewritten",
        gone.map(s => s.name).join(", ") + " ended (the 2026-11-01 rulebook changed it)"
      );
    }
    const oldFx = e => !e.sus && TP_OLD.concat("Wordless Connection").some(n => (e.name || "").startsWith(n));
    if ((t.temps || []).some(oldFx)) t.temps = t.temps.filter(e => !oldFx(e));
  });
  if (!ENC.links || !ENC.links.length) return;
  ENC.links = ENC.links.filter(L => {
    const by = tabOf(L.by),
      on = by && (by.cur.sustain || []).some(s => s.link === L.sus);
    if (!on && !L.kept) {
      L.bonds.forEach(b => (b.members = b.members.filter(m => (b.firm || []).includes(m))));
      L.kept = 1;
    }
    L.bonds.forEach(b => {
      b.members.slice().forEach(id => {
        const t = tabOf(id);
        if (!t) tpLeave(L, b, id);
        else if (!(b.firm || []).includes(id) && defeatedNow(t)) {
          tpLeave(L, b, id);
          tpNote(t, "Magical Bond broken", "Defeated: no longer connected to " + tpNames(b.members));
        }
      });
      tpRoles(L, b);
    });
    L.bonds = L.bonds.filter(b => b.members.length >= 2);
    return on || L.bonds.length;
  });
}
const TP_OLD = ["Empathy Protection", "Voodoo Protection", "Voodoo Karma", "Forced Bond", "Share", "Pain To Pleasure"];

// ---- the bond dialog (an AOE cast, or Edit bonds): one row per character, one column per bond
function bondDialog(id) {
  const L = tpLink(id),
    by = L && tabOf(L.by);
  if (!L || !by) return;
  const s = (by.cur.sustain || []).find(x => x.link === L.sus);
  const rows = [L.by].concat((s ? s.targets : []).filter(t => t !== L.by && tabOf(t)));
  const elig = rows.filter(
    t => t === L.by || TABS.some(x => TAB_ID(x) === t && fxList(x).some(e => e.sus && e.sus.link === L.sus))
  );
  let cols = L.bonds.length ? L.bonds.map(b => elig.filter(t => b.members.includes(t))) : [elig.slice()];
  const m = $("#modal");
  const draw = () => {
    const bad = cols
      .map((c, i) => (c.length < 2 ? "Bond " + (i + 1) + " needs two or more members" : ""))
      .filter(Boolean);
    m.innerHTML = `<div class="box" role="dialog" aria-modal="true" style="max-width:640px"><h3 style="margin-top:0">Magical Bonds</h3><p class="small muted">${esc(tabName(by))}'s Wordless Connection (Frequency Strength ${L.freq}). Tick who is connected to whom: each bond needs two or more members, and one character can be in several bonds.</p><div class="tw"><table><tr><th>Character</th>${cols.map((c, i) => `<th>Bond ${i + 1}${cols.length > 1 ? ` <button class="sm" data-tpx="${i}" title="Remove this bond">✕</button>` : ""}</th>`).join("")}</tr>${elig.map(t => `<tr><td>${esc(tabName(tabOf(t)))}${t === L.by ? ' <span class="tiny muted">(caster)</span>' : ""}</td>${cols.map((c, i) => `<td><input type="checkbox" data-tpc="${i}" data-tpt="${esc(t)}" ${c.includes(t) ? "checked" : ""}></td>`).join("")}</tr>`).join("")}<tr><td class="small muted">Members</td>${cols.map(c => `<td class="small">${c.length}</td>`).join("")}</tr></table></div>${bad.length ? `<div class="warnline small">${esc(bad.join(" · "))}</div>` : ""}<div class="flex" style="margin-top:12px"><button id="tpAdd">Add bond</button><button id="tpNo" style="margin-left:auto">Cancel</button><button class="primary" id="tpOk" ${bad.length ? "disabled" : ""}>OK</button></div></div>`;
    $("#tpAdd").onclick = ev => {
      ev.stopPropagation();
      cols.push([]);
      draw();
    };
    $("#tpNo").onclick = ev => {
      ev.stopPropagation();
      m.hidden = true;
      m.innerHTML = "";
    };
    $("#tpOk").onclick = ev => {
      ev.stopPropagation();
      if (bad.length) return;
      tpRegroup(L, cols);
      m.hidden = true;
      m.innerHTML = "";
      commit();
    };
    m.querySelectorAll("[data-tpx]").forEach(
      b =>
        (b.onclick = ev => {
          ev.stopPropagation();
          cols.splice(+b.dataset.tpx, 1);
          draw();
        })
    );
    m.querySelectorAll("[data-tpc]").forEach(
      x =>
        (x.onchange = () => {
          const c = cols[+x.dataset.tpc],
            t = x.dataset.tpt;
          cols[+x.dataset.tpc] = x.checked ? c.concat(t) : c.filter(y => y !== t);
          draw();
        })
    );
  };
  draw();
  m.hidden = false;
}
// the dialog's columns become the bonds; a bond that stays keeps its switches and roles
function tpRegroup(L, cols) {
  const old = L.bonds;
  L.bonds = cols.map((c, i) => {
    const b = old[i] || tpBondNew([]);
    b.members = c.slice();
    b.firm = (b.firm || []).filter(m => c.includes(m));
    return b;
  });
  TABS.forEach(t => {
    if (!L.bonds.some(b => b.members.includes(TAB_ID(t))) && TAB_ID(t) !== L.by)
      t.temps = fxList(t).filter(e => !(e.sus && e.sus.link === L.sus));
  });
  L.bonds.forEach(b => tpRoles(L, b));
  log("Magical Bonds", L.bonds.map((b, i) => "Bond " + (i + 1) + ": " + tpNames(b.members)).join(" · "));
}

// ---- the Telepathy card: the caster sets abilities and roles; members see them, and can break free / IP Ban
function telepathyHTML() {
  if (!REG_N) return "";
  const me = TAB_ID(ST);
  const L = tpLinks().filter(x => x.by === me || x.bonds.some(b => b.members.includes(me)));
  if (!L.length) return "";
  const kiss = hasName(ST, "Intimate Connection"),
    ban = hasName(ST, "IP Ban");
  const card = L.map(x => {
    const mine = x.by === me,
      by = tabOf(x.by);
    const head = `<div class="flex small"><b>${esc(by ? tabName(by) : "?")}'s Wordless Connection</b><span class="chip">${esc(x.tier)} · Frequency ${x.freq}</span>${x.kept ? '<span class="chip">Spell ended: kissed bonds only</span>' : ""}${mine && !x.kept && x.type === "AOE" ? `<button class="sm" data-a="tpEdit" data-l="${x.id}">Edit bonds</button>` : ""}${mine && !x.kept && x.type === "Omni" ? `<label class="inline"><input type="checkbox" data-a="tpExcl" data-ev="change" data-l="${x.id}" ${x.excl ? "checked" : ""}> Leave myself out</label>` : ""}</div>`;
    // the caster sees every bond of the connection; a member only the ones they are in
    const bonds = x.bonds
      .map((b, i) => {
        if (!mine && !b.members.includes(me)) return "";
        const mem = b.members
          .map(id => esc(tabName(tabOf(id) || { id: { name: "?" } })) + ((b.firm || []).includes(id) ? " ♥" : ""))
          .join(", ");
        const ab = TP_ABIL.filter(a => hasName(by || ST, a[0]))
          .map(a => {
            const why = tpAbilWhy(x, a),
              on = !!b.on[a[0]] && !why;
            const role = a[3]
              ? mine
                ? sel(
                    "",
                    b.members.map(id => [id, tabName(tabOf(id))]),
                    b.roles[a[0]],
                    `data-a="tpRole" data-ev="change" data-l="${x.id}" data-b="${b.id}" data-ab="${esc(a[0])}" style="width:auto"`
                  ) +
                  (a[4]
                    ? sel(
                        "",
                        a[4]
                          .map(k => [k, "as " + k])
                          .concat(by && stageAtLeast(by, "Sinful") ? [["Victims", "everyone a Victim"]] : []),
                        b.kinds[a[0]] || a[4][0],
                        `data-a="tpKind" data-ev="change" data-l="${x.id}" data-b="${b.id}" data-ab="${esc(a[0])}" style="width:auto"`
                      )
                    : "")
                : esc(
                    (b.kinds[a[0]] === "Victims"
                      ? "everyone a Victim"
                      : tabName(tabOf(b.roles[a[0]]) || { id: { name: "?" } })) +
                      " · " +
                      (b.kinds[a[0]] || a[3])
                  )
              : "";
            return `<tr><td>${esc(a[0])}${a[3] ? `<div class="tiny muted">${esc(a[3])}${a[4] ? " / Vessel" : ""}</div>` : ""}</td><td>${mine ? `<label class="inline"><input type="checkbox" data-a="tpOn" data-ev="change" data-l="${x.id}" data-b="${b.id}" data-ab="${esc(a[0])}" ${on ? "checked" : ""} ${why ? "disabled" : ""}> On</label>` : on ? "On" : "Off"}${why ? ` <span class="tiny muted">${esc(why)}</span>` : ""}</td><td class="small">${role}</td></tr>`;
          })
          .join("");
        const acts = [];
        if (!mine && b.members.includes(me) && !(b.firm || []).includes(me)) {
          const done = x.tried[me] === ST.cur.turn;
          acts.push(
            `<button class="sm" data-a="tpFree" data-l="${x.id}" ${done ? "disabled" : ""} title="A Resistance Roll: equal to or above the Frequency Strength (${x.freq}) breaks every bond of this connection. Once per turn">Break free${done ? " (tried this turn)" : ""}</button>`
          );
        }
        if (ban && b.members.includes(me)) {
          const T = b.members.filter(id => id !== me && !(b.firm || []).includes(id));
          if (T.length)
            acts.push(
              `<select class="sm" data-a="tpBan" data-ev="change" data-l="${x.id}" data-b="${b.id}" style="width:auto"><option value="">IP Ban…</option>${T.map(id => `<option value="${esc(id)}">${esc(tabName(tabOf(id)))}</option>`).join("")}</select>`
            );
        }
        if (mine && kiss && !x.kept) {
          const T = b.members.filter(id => {
            const t = tabOf(id);
            return id !== me && t && isAlly(t, ST) && rangeBetween(ST, t) === "Near" && !(b.firm || []).includes(id);
          });
          if (T.length)
            acts.push(
              `<select class="sm" data-a="tpKiss" data-ev="change" data-l="${x.id}" data-b="${b.id}" style="width:auto"><option value="">Special Kiss (1 AP)…</option>${T.map(id => `<option value="${esc(id)}">${esc(tabName(tabOf(id)))}</option>`).join("")}</select>`
            );
        }
        return `<div style="margin-top:6px"><div class="small"><b>Bond ${i + 1}:</b> ${mem}</div>${ab ? `<div class="tw"><table><tr><th>Ability</th><th>State</th><th>Role</th></tr>${ab}</table></div>` : ""}${acts.length ? `<div class="flex" style="margin-top:4px">${acts.join("")}</div>` : ""}</div>`;
      })
      .join("");
    return `<div style="margin-top:6px">${head}${bonds || '<div class="small muted">No bonds.</div>'}</div>`;
  }).join("");
  return `<div class="card"><h4>Telepathy <span class="r small muted">♥ = kissed (Intimate Connection)</span></h4>${card}</div>`;
}
const tpEl = el => {
  const L = tpLink(el.dataset.l);
  return { L, b: tpBond(L, el.dataset.b) };
};

REG("Wordless Connection", {
  order: 20,
  // each target the Spell reaches (castFx: immune characters are left out); the bonds are made after the cast (spellCast)
  spellFx: (tier, x) =>
    tsType(x.ts) === "Single" && x.target === x.caster
      ? { skip: "choose another character" }
      : { flags: { telepathy: 1 }, note: "Magical Bond · Frequency Strength " + (TP_FREQ[tier] || 20) },
  spellCast(st, o, name) {
    if (name !== "Wordless Connection") return;
    const s = (st.cur.sustain || []).filter(x => x.name === name).pop();
    if (s && !tpLinks().some(L => L.sus === s.link)) log("Wordless Connection", tpCast(st, s));
  },
  commit() {
    tpSweep();
  },
  always: {
    // the kissed bonds last until the end of battle
    battleEnd(st) {
      tpLinks().forEach(L => L.bonds.forEach(b => (b.firm = (b.firm || []).filter(m => m !== TAB_ID(st)))));
      if (ENC.links) ENC.links = ENC.links.filter(L => !L.kept);
    }
  },
  actions: {
    tpEdit(el) {
      bondDialog(el.dataset.l);
    },
    tpExcl(el) {
      const L = tpLink(el.dataset.l);
      if (!L || L.by !== TAB_ID(ST) || !L.bonds[0]) return;
      L.excl = el.checked;
      const b = L.bonds[0];
      if (L.excl) tpLeave(L, b, L.by);
      else if (!b.members.includes(L.by)) b.members.unshift(L.by);
      tpRoles(L, b);
      log("Wordless Connection", L.excl ? "Left out of the Magical Bond" : "Back in the Magical Bond");
      commit();
    },
    tpOn(el) {
      const { L, b } = tpEl(el),
        a = TP_ABIL.find(x => x[0] === el.dataset.ab);
      if (!b || !a || L.by !== TAB_ID(ST) || (el.checked && tpAbilWhy(L, a))) return;
      if (el.checked) b.on[a[0]] = true;
      else delete b.on[a[0]];
      log(a[0], (el.checked ? "On" : "Off") + " for " + tpNames(b.members));
      commit();
    },
    tpRole(el) {
      const { L, b } = tpEl(el);
      if (!b || L.by !== TAB_ID(ST) || !b.members.includes(el.value)) return;
      b.roles[el.dataset.ab] = el.value;
      const a = TP_ABIL.find(x => x[0] === el.dataset.ab);
      log(el.dataset.ab, tabName(tabOf(el.value)) + " is the " + ((b.kinds || {})[el.dataset.ab] || (a && a[3])));
      commit();
    },
    tpKind(el) {
      const { L, b } = tpEl(el);
      if (!b || L.by !== TAB_ID(ST)) return;
      (b.kinds = b.kinds || {})[el.dataset.ab] = el.value;
      log(el.dataset.ab, el.value === "Victims" ? "Everyone is a Victim" : "A " + el.value + " is assigned");
      commit();
    },
    // a Resistance Roll equal to or above the Frequency Strength breaks free of every bond of that connection; once per turn
    tpFree(el) {
      const L = tpLink(el.dataset.l),
        me = TAB_ID(ST);
      if (!L || L.tried[me] === ST.cur.turn) return;
      L.tried[me] = ST.cur.turn;
      const r = rollTotal(ST, "RES"),
        ok = r.total >= L.freq;
      if (ok)
        L.bonds.filter(b => b.members.includes(me) && !(b.firm || []).includes(me)).forEach(b => tpLeave(L, b, me));
      log(
        "Break free",
        "Resistance d" +
          r.dice +
          "=" +
          r.raw +
          " → " +
          r.total +
          " vs Frequency Strength " +
          L.freq +
          (ok ? ": free of the Magical Bond" : ": still connected")
      );
      commit();
    },
    // IP Ban (ruling 4): a member removes one other member from that bond; no cost, and they can be added again
    tpBan(el) {
      const { L, b } = tpEl(el),
        id = el.value,
        me = TAB_ID(ST);
      if (!b || !id || !b.members.includes(me) || !b.members.includes(id) || (b.firm || []).includes(id)) return;
      tpLeave(L, b, id);
      tpRoles(L, b);
      log("IP Ban", tabName(tabOf(id)) + " cut off from the Magical Bond with " + tpNames(b.members));
      tpNote(tabOf(id), "IP Ban", "Cut off from a Magical Bond by " + tabName(ST));
      commit();
    },
    // Intimate Connection: a Special Kiss (1 AP, no roll) with a Near ally makes both unbreakable until the end of battle
    tpKiss(el) {
      const { L, b } = tpEl(el),
        t = tabOf(el.value);
      if (!b || !t || L.by !== TAB_ID(ST)) return;
      const shut = s => (wornRule(s, "noOral") ? "gagged" : (s.pen.Oral | 0) > 0 ? "Mouth is penetrated" : "");
      const w = shut(ST) || (shut(t) && tabName(t) + ": " + shut(t));
      if (w) {
        note("No Special Kiss: " + w + ".");
        render();
        return;
      }
      if (auto("abilityCost")) {
        if (ST.cur.ap < 1) {
          note("A Special Kiss needs 1 AP.");
          render();
          return;
        }
        ST.cur.ap -= 1;
      }
      b.firm = (b.firm || []).concat([TAB_ID(ST), TAB_ID(t)].filter(id => !(b.firm || []).includes(id)));
      log(
        "Intimate Connection",
        "Special Kiss with " +
          tabName(t) +
          ": an unbreakable Magical Bond until the end of battle" +
          (auto("abilityCost") ? " · −1 AP" : "")
      );
      commit();
    }
  }
});
// Antenna Adjustment: change the tier of a Sustained Spell one is casting (0 AP); the upkeep follows the new tier, and so do
// Wordless Connection's Frequency Strength (ruling 5) and the Spell's effects on its targets
REG("Antenna Adjustment", {
  order: 20,
  rules: { antenna: 1 },
  actions: {
    tpAntenna(el) {
      const s = (ST.cur.sustain || []).find(x => x.link === el.dataset.link),
        v = el.value;
      const o = s && ST.traits.find(x => BYKEY[x.key] && BYKEY[x.key].n === s.name),
        ts = o && traitSpell(o);
      if (!s || !ts || !ts.tiers.includes(v) || v === s.tier) return;
      // the cast type: the connection keeps it; otherwise the one whose cost at the old tier is the upkeep
      const R = ST.roll,
        keep = { spTier: R.spTier, spType: R.spType };
      const at = (tier, tp) => {
        R.spTier = tier;
        R.spType = tp;
        return manaAdj(tsMana(ts), false);
      };
      const L0 = tpLinks().find(L => L.sus === s.link);
      const tp = L0 ? L0.type : ts.types.find(t => at(s.tier, t) === s.cost) || ts.types[0];
      const cost = at(v, tp);
      Object.assign(R, keep);
      const was = s.tier,
        def = FX_DEFS[s.name];
      TABS.forEach(t =>
        fxList(t)
          .filter(e => e.sus && e.sus.link === s.link)
          .forEach(e => {
            const f = def && def(v, { caster: ST, target: t, ts, apply: 0, inputs: {} });
            if (f && !f.skip)
              ["mods", "dis", "flags", "note", "tick"].forEach(k => f[k] !== undefined && (e[k] = f[k]));
            e.src = (e.src || "").replace(was, v);
            Object.assign(e.sus, { tier: v, cost });
          })
      );
      Object.assign(s, { tier: v, cost });
      let fq = "";
      tpLinks()
        .filter(L => L.sus === s.link)
        .forEach(L => {
          L.tier = v;
          L.freq = TP_FREQ[v] || L.freq;
          const off = [];
          L.bonds.forEach(b =>
            TP_ABIL.forEach(a => {
              if (b.on[a[0]] && tpAbilWhy(L, a)) {
                delete b.on[a[0]];
                if (!off.includes(a[0])) off.push(a[0]);
              }
            })
          );
          fq = " · Frequency Strength " + L.freq + (off.length ? " · switched off: " + off.join(", ") : "");
        });
      log("Antenna Adjustment", s.name + ": " + was + " → " + v + " (upkeep " + cost + " Mana)" + fq);
      commit();
    }
  }
});
