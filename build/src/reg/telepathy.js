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
// a and b share a Magical Bond
const tpShared = (a, b) => !!a && !!b && a !== b && tpBondsOf(a).some(x => x.b.members.includes(TAB_ID(b)));
// Wordless Connection: Allows the following to be used at Any Distance (toward those they share a Magical Bond with), and ignores
// Earplugs (the immunity Earwear gives against them)
const WC_ANY = [
  "Sticks & Stones",
  "Come Get Some",
  "Ventriloquist",
  "Attack Order",
  "Draconic Spirit: Debilitating Roar",
  "Hypnotic Suggestion",
  "Honeyed Words",
  "Hypnagogic Tone",
  "Help Me",
  "Command",
  "Task",
  "Triggered"
];
const wcReach = (st, n) => {
  if (!WC_ANY.includes(n)) return false;
  const T = rollTargets().filter(t => t !== st);
  return T.length > 0 && T.every(t => tpShared(st, t));
};
// … and so are Silence and Shan: No Evil (Hearing): the immunities those give are passed by the same way
const WC_DEAF = ["Earwear", "Silence", "Shan: No Evil (Hearing)"];
const wcHears = (src, a, b, n) => WC_DEAF.includes(src) && WC_ANY.includes(n) && tpShared(a, b);
// while an action heard through the bond runs: the effects it adds pass Earplugs too (the addEffect wrapper, reg/core.js)
let WC_PASS = 0;
function wcRun(f) {
  WC_PASS++;
  try {
    return f();
  } finally {
    WC_PASS--;
  }
}
const tpNames = L => L.map(id => tabName(tabOf(id) || { id: { name: "?" } })).join(", ") || "no one";
const tpInRange = (L, a) => L.freq >= a[1] && L.freq <= a[2];
const stageAtLeast = (st, s) => !!st.cur.compOf || STAGE_ORDER.indexOf(computeFor(st).stage) >= STAGE_ORDER.indexOf(s);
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
  // those who kissed their way into a bond (Intimate Connection) have no Spell effect but stay eligible
  const firm = L.bonds.flatMap(b => b.firm || []);
  const rows = [L.by].concat(
    (s ? s.targets : []).concat(firm).filter((t, i, a) => t !== L.by && tabOf(t) && a.indexOf(t) === i)
  );
  const elig = rows.filter(
    t =>
      t === L.by ||
      firm.includes(t) ||
      TABS.some(x => TAB_ID(x) === t && fxList(x).some(e => e.sus && e.sus.link === L.sus))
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
function telepathyHTML(beta) {
  if (!REG_N) return "";
  const me = TAB_ID(ST);
  const kiss = hasName(ST, "Intimate Connection"),
    ban = hasName(ST, "IP Ban");
  // Intimate Connection: who this character can kiss in bond b (Near allies in it; not when both are already kissed)
  const kissable = b =>
    kiss
      ? b.members.filter(id => {
          const t = tabOf(id),
            f = b.firm || [];
          return (
            id !== me && t && isAlly(t, ST) && rangeBetween(ST, t) === "Near" && !(f.includes(id) && f.includes(me))
          );
        })
      : [];
  const L = tpLinks().filter(x => x.by === me || x.bonds.some(b => b.members.includes(me) || kissable(b).length));
  if (!L.length) return "";
  const card = L.map(x => {
    const mine = x.by === me,
      by = tabOf(x.by);
    const head = `<div class="flex small"><b>${esc(by ? tabName(by) : "?")}'s Wordless Connection</b><span class="chip">${esc(x.tier)} · Frequency ${x.freq}</span>${x.kept ? '<span class="chip">Spell ended: kissed bonds only</span>' : ""}${mine && !x.kept && x.type !== "Single" ? `<button class="sm" data-a="tpEdit" data-l="${x.id}">Edit bonds</button>` : ""}${mine && !x.kept && x.type === "Omni" ? `<label class="inline"><input type="checkbox" data-a="tpExcl" data-ev="change" data-l="${x.id}" ${x.excl ? "checked" : ""}> Leave myself out</label>` : ""}</div>`;
    // the caster sees every bond of the connection; a member only the ones they are in
    const bonds = x.bonds
      .map((b, i) => {
        const kissSel = T =>
          `<select class="sm" data-a="tpKiss" data-ev="change" data-l="${x.id}" data-b="${b.id}" style="width:auto"><option value="">Special Kiss (1 AP)${b.members.includes(me) ? "" : ": join the bond"}…</option>${T.map(id => `<option value="${esc(id)}">${esc(tabName(tabOf(id)))}</option>`).join("")}</select>`;
        // not in this bond: a character with Intimate Connection sees its members and can kiss their way in (user's ruling)
        if (!mine && !b.members.includes(me)) {
          const T = kissable(b);
          return T.length
            ? `<div style="margin-top:6px"><div class="small"><b>Bond ${i + 1}:</b> ${esc(tpNames(b.members))}</div><div class="flex" style="margin-top:4px">${kissSel(T)}</div></div>`
            : "";
        }
        const mem = beta
          ? b.members
              .map(
                id =>
                  `<span class="bptag${(b.firm || []).includes(id) ? " on" : ""}">${esc(tabName(tabOf(id) || { id: { name: "?" } }))}${(b.firm || []).includes(id) ? " ♥" : ""}</span>`
              )
              .join("")
          : b.members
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
            if (beta)
              return `<div class="tpab${on ? " on" : ""}"><span class="tpabn"><b>${esc(a[0])}</b>${a[3] ? `<span class="tiny muted">${esc(a[3])}${a[4] ? " / Vessel" : ""}</span>` : ""}</span>${mine ? `<label class="bbswr"><span class="bpsw"><input type="checkbox" data-a="tpOn" data-ev="change" data-l="${x.id}" data-b="${b.id}" data-ab="${esc(a[0])}" ${on ? "checked" : ""} ${why ? "disabled" : ""} aria-label="${esc(a[0])} on"><span></span></span></label>` : `<span class="bptag${on ? " on" : ""}">${on ? "On" : "Off"}</span>`}${why ? `<span class="tiny muted">${esc(why)}</span>` : ""}${role ? `<span class="tprole small">${role}</span>` : ""}</div>`;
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
        if (tpOnIn(x, b, "Spiritual Dependence") && b.roles["Spiritual Dependence"] === me) {
          const P = b.members.filter(id => id !== me && tabOf(id));
          acts.push(
            `<label class="inline small"><input type="checkbox" data-a="tpDraw" data-ev="change" ${ST.cur.draw === "bond" ? "checked" : ""}> Draw Mana from my Providers</label>` +
              P.map(
                id =>
                  `<label class="inline small">${esc(tabName(tabOf(id)))} pays <input type="number" class="n s" min="0" max="100" data-a="tpPct" data-ev="change" data-l="${x.id}" data-b="${b.id}" data-m="${esc(id)}" value="${((b.sdPct || {})[id] ?? 0) | 0}">% <span class="tiny muted">(has ${tabOf(id).cur.mm | 0})</span></label>`
              ).join("")
          );
        }
        if ((b.split || []).length && b.roles["Voodoo Ritual"] === me)
          b.split.forEach(s =>
            acts.push(
              `<button class="sm primary" data-a="tpSplit" data-l="${x.id}" data-b="${b.id}" data-s="${s.id}">Voodoo Ritual: divide ${s.d} Damage among the Victims</button>`
            )
          );
        // Intimate Connection (2026-11-12 text): no longer needs Wordless Connection; anyone with it kisses an ally already
        // connected to the bond (also once the Spell has ended and only kissed bonds remain); a kisser not in it joins
        const KT = kissable(b);
        if (KT.length) acts.push(kissSel(KT));
        if (beta)
          return `<div class="tpbond"><div class="tpbh"><b>Bond ${i + 1}</b><span class="tpmem">${mem}</span></div>${ab ? `<div class="tpabs">${ab}</div>` : ""}${acts.length ? `<div class="bxbtns">${acts.join("")}</div>` : ""}</div>`;
        return `<div style="margin-top:6px"><div class="small"><b>Bond ${i + 1}:</b> ${mem}</div>${ab ? `<div class="tw"><table><tr><th>Ability</th><th>State</th><th>Role</th></tr>${ab}</table></div>` : ""}${acts.length ? `<div class="flex" style="margin-top:4px">${acts.join("")}</div>` : ""}</div>`;
      })
      .join("");
    if (beta) return `<div class="tpconn">${head}${bonds || '<div class="small muted">No bonds.</div>'}</div>`;
    return `<div style="margin-top:6px">${head}${bonds || '<div class="small muted">No bonds.</div>'}</div>`;
  }).join("");
  if (beta) return `<div class="tpwrap">${card}<div class="tiny muted">♥ = kissed (Intimate Connection)</div></div>`;
  return `<div class="card"><h4>Telepathy <span class="r small muted">♥ = kissed (Intimate Connection)</span></h4>${card}</div>`;
}
const tpEl = el => {
  const L = tpLink(el.dataset.l);
  return { L, b: tpBond(L, el.dataset.b) };
};

// ======================= TELEPATHY phase 2: what the abilities do =======================
// an ability works in a bond while it is on and its Frequency Range / Corruption Stage holds (tpAbilWhy)
const tpOnIn = (L, b, ab) =>
  !!b.on[ab] &&
  !tpAbilWhy(
    L,
    TP_ABIL.find(a => a[0] === ab)
  );
// the bonds st is in where the ability works
const tpWith = (st, ab) => tpBondsOf(st).filter(({ L, b }) => tpOnIn(L, b, ab));
// the other members of those bonds (Share: everyone connected)
const tpMates = (st, ab) =>
  [...new Set(tpWith(st, ab).flatMap(({ b }) => b.members.filter(m => m !== TAB_ID(st))))].map(tabOf).filter(Boolean);
const tpTotalHP = st => {
  const c = computeFor(st);
  return c.parts.reduce((a, p) => a + Math.max(0, c.hpOf(p.n)), 0);
};
const tpMainPart = (c, part) =>
  c.parts.some(x => x.n === part) && c.hpOf(part) > 0
    ? part
    : c.parts.some(x => x.n === "Main Body")
      ? "Main Body"
      : "Head";
// a Status Effect given to another character (Share, Empathy Sponge, Voodoo Ritual), as addStatus does for ST; marked shared so
// Share doesn't give it on again
function tpGiveStatus(t, n) {
  if (t.status.some(s => s.name === n) || immuneTo(t, n)) return false;
  t.status.push({ name: n, turns: STATUS[n] && STATUS[n].turns != null ? STATUS[n].turns : null, shared: 1 });
  statusHook(t, n);
  return true;
}
// Share, on every commit: a temporary roll modification (an effect with modifiers, not a Sustained Spell's: Idol Theory shares those)
// or a Status Effect a member gained since is given to the other members of the bonds where Share works. The original is marked
// shareDone, the copies shared, so nothing is given twice; switching Share on marks what the members already have
const tpShareable = e =>
  !e.sus &&
  !e.idol &&
  !e.shared &&
  !e.shareDone &&
  e.mods &&
  Object.keys(e.mods).length &&
  !/^(Wordless|Intertwined)/.test(e.name || "");
function tpShareMark(b) {
  b.members
    .map(tabOf)
    .filter(Boolean)
    .forEach(t => {
      fxList(t)
        .filter(tpShareable)
        .forEach(e => (e.shareDone = 1));
      t.status.filter(s => !s.shared).forEach(s => (s.shareDone = 1));
    });
}
function tpShareSync() {
  tpLinks().forEach(L =>
    L.bonds.forEach(b => {
      if (!tpOnIn(L, b, "Share")) return;
      const M = b.members.map(tabOf).filter(Boolean);
      M.forEach(t => {
        const O = M.filter(x => x !== t);
        fxList(t)
          .filter(tpShareable)
          .forEach(e => {
            e.shareDone = 1;
            const got = O.filter(o =>
              addEffect(
                o,
                Object.assign({}, e, {
                  id: undefined,
                  shareDone: undefined,
                  shared: 1,
                  src: (e.src || "") + " (Share: " + tabName(t) + ")"
                })
              )
            );
            if (got.length) tpNote(t, "Share", e.name + " given to " + got.map(tabName).join(", "));
          });
        t.status
          .filter(s => !s.shared && !s.shareDone)
          .forEach(s => {
            s.shareDone = 1;
            const got = O.filter(o => tpGiveStatus(o, s.name));
            if (got.length) tpNote(t, "Share", s.name + " given to " + got.map(tabName).join(", "));
          });
      });
    })
  );
}

// ---- Sensitivity Rolls: what one roll did to the roller (PP gained, Mana lost, Sexual Damage, its Penalty Effects and
// Status Effects), measured around the roll. Empathy Sponge moves it to the Empath; Voodoo Ritual with every member a
// Victim (Sinful or higher) gives the same result to every other member (ruling T2: no roll, no Resistance)
const TP_SENS = [];
const TP_SENS_ST = ["Ahegao", "Mindbreak", "Surrender"];
function tpSensDelta(st, s) {
  const c = computeFor(st),
    hp = {};
  c.parts.forEach(p => {
    const d = (s.hp[p.n] ?? c.hpOf(p.n)) - c.hpOf(p.n);
    if (d > 0) hp[p.n] = d;
  });
  return {
    pp: Math.max(0, (st.cur.pp | 0) - s.pp),
    mm: Math.max(0, s.mm - (st.cur.mm | 0)),
    hp,
    temps: fxList(st).filter(e => e.fromSens && !s.temps.includes(e.id)),
    status: st.status.filter(x => TP_SENS_ST.includes(x.name) && !s.status.includes(x.name)).map(x => x.name)
  };
}
const tpSensAny = D => D.pp || D.mm || Object.keys(D.hp).length || D.temps.length || D.status.length;
function tpSensGive(t, D) {
  const c = computeFor(t),
    out = [];
  if (D.pp) {
    t.cur.pp = Math.min(c.ppMax, (t.cur.pp | 0) + D.pp);
    out.push("+" + D.pp + " PP");
  }
  if (D.mm) {
    t.cur.mm = Math.max(0, (t.cur.mm | 0) - D.mm);
    out.push("Mana −" + D.mm);
  }
  const h = Object.values(D.hp).reduce((a, v) => a + v, 0);
  if (h) {
    const mp = c.parts.some(p => p.n === "Main Body") ? "Main Body" : "Head";
    t.hp[mp] = Math.max(0, c.hpOf(mp) - h);
    out.push(mp + " −" + h + " HP");
  }
  D.temps.forEach(e => t.temps.push(Object.assign({}, e, { id: uid() })));
  if (D.temps.length) out.push(D.temps.map(e => e.name).join(", "));
  D.status.forEach(n => tpGiveStatus(t, n) && out.push(n));
  return out.join(", ");
}
function tpSensTake(st, s, D) {
  st.cur.pp = (st.cur.pp | 0) - D.pp;
  st.cur.mm = (st.cur.mm | 0) + D.mm;
  for (const p in D.hp) st.hp[p] = s.hp[p];
  st.temps = fxList(st).filter(e => !D.temps.includes(e));
  st.status = st.status.filter(x => !D.status.includes(x.name));
}
// Empathy Sponge: the Empath who takes this Protectee's Sensitivity Rolls' results, or undefined
const empathOf = st => {
  if (!telepathic(st)) return undefined;
  const id = tpWith(st, "Empathy Sponge")
    .map(({ b }) => b.roles["Empathy Sponge"])
    .find(x => x && x !== TAB_ID(st));
  return id && tabOf(id);
};
function tpSensPre(st) {
  if (!telepathic(st)) return void TP_SENS.push({ st, skip: 1 });
  const c = computeFor(st);
  TP_SENS.push({
    st,
    pp: st.cur.pp | 0,
    mm: st.cur.mm | 0,
    hp: Object.fromEntries(c.parts.map(p => [p.n, c.hpOf(p.n)])),
    temps: fxList(st).map(e => e.id),
    status: st.status.map(x => x.name)
  });
}
function tpSensPost(st) {
  const s = TP_SENS.pop();
  if (!s || s.st !== st) {
    if (s) TP_SENS.push(s);
    return;
  }
  if (s.skip) return;
  // Pain To Pleasure counts HP damage, not Sexual Damage: the Masochist's HP after the roll is the new mark
  tpWith(st, "Pain To Pleasure").forEach(({ b }) => {
    if (b.roles["Pain To Pleasure"] === TAB_ID(st)) b.ptpHP = tpTotalHP(st);
  });
  const D = tpSensDelta(st, s),
    og = st.cur._ogTot | 0;
  delete st.cur._ogTot;
  if (!tpSensAny(D) && !og) return;
  const E = empathOf(st);
  if (E) {
    tpSensTake(st, s, D);
    log("Empathy Sponge", tabName(E) + " takes it: " + tpSensGive(E, D));
    tpNote(E, "Empathy Sponge", "From " + tabName(st) + "'s Sensitivity Roll");
    if (og) asTab(E, () => orgasmAfter(og)); // the Orgasm: their Held items and their Pleasure Reduction
  }
  const V = tpWith(st, "Voodoo Ritual").filter(({ b }) => b.kinds["Voodoo Ritual"] === "Victims");
  const T = [...new Set(V.flatMap(({ b }) => b.members.filter(m => m !== TAB_ID(st))))].map(tabOf).filter(Boolean);
  if (T.length)
    log(
      "Voodoo Ritual",
      "Every Victim is affected: " + T.map(t => tabName(t) + " " + (tpSensGive(t, D) || "nothing")).join(" · ")
    );
}

// ---- Voodoo Ritual: Direct Damage on an accepted hit (ST = the one hit). Protector: a Victim's goes to the Protector as True
// Damage; Vessel: the Vessel's is divided among the Victims as True Damage, as the Vessel decides (a split waiting on the card)
function tpVoodoo(r, p, part) {
  if (!(r.d > 0)) return r;
  const me = TAB_ID(ST);
  for (const { b } of tpWith(ST, "Voodoo Ritual")) {
    const k = b.kinds["Voodoo Ritual"] || "Protector",
      who = b.roles["Voodoo Ritual"];
    if (k === "Protector" && who !== me) {
      const P = tabOf(who);
      if (!P) continue;
      const pc = computeFor(P),
        pp = tpMainPart(pc, part);
      P.hp[pp] = Math.max(0, pc.hpOf(pp) - r.d);
      tpNote(P, "Voodoo Ritual", "Took " + r.d + " True Damage (" + pp + ") for " + tabName(ST));
      return {
        d: 0,
        txt: r.txt + "Voodoo Ritual: " + tabName(P) + " takes it as True Damage (" + pp + " −" + r.d + ") · "
      };
    }
    if (k === "Vessel" && who === me) {
      const V = b.members.filter(m => m !== me && tabOf(m));
      if (!V.length) continue;
      (b.split = b.split || []).push({ id: uid(), d: r.d, part });
      return { d: 0, txt: r.txt + "Voodoo Ritual: " + r.d + " to divide among the Victims (Telepathy card) · " };
    }
  }
  return r;
}
// the Vessel's split: one number per Victim, adding up to the damage
function vesselDialog(lid, bid, sid) {
  const L = tpLink(lid),
    b = tpBond(L, bid),
    s = b && (b.split || []).find(x => x.id === sid);
  if (!s) return;
  const V = b.members.filter(m => m !== b.roles["Voodoo Ritual"] && tabOf(m));
  const even = V.map((m, i) => fl(s.d / V.length) + (i < s.d % V.length ? 1 : 0));
  const m = $("#modal");
  m.innerHTML = `<div class="box" role="dialog" aria-modal="true" style="max-width:420px"><h3 style="margin-top:0">Voodoo Ritual</h3><p class="small muted">Divide ${s.d} Direct Damage (${esc(s.part)}) among the Victims as True Damage, on the same body part (the Main Body when they lack it or it is at 0 HP).</p>${V.map((id, i) => `<div class="flex small" style="margin-top:4px"><span style="min-width:120px">${esc(tabName(tabOf(id)))}</span><input type="number" class="n s" min="0" data-vs="${esc(id)}" value="${even[i]}"></div>`).join("")}<div id="vsSum" class="small" style="margin-top:6px"></div><div class="flex" style="margin-top:12px"><button id="vsNo" style="margin-left:auto">Later</button><button class="primary" id="vsOk">OK</button></div></div>`;
  const ins = [...m.querySelectorAll("[data-vs]")];
  const upd = () => {
    const t = ins.reduce((a, x) => a + Math.max(0, x.value | 0), 0);
    $("#vsSum").textContent = "Total " + t + " of " + s.d + (t !== s.d ? ": it must add up to " + s.d : "");
    $("#vsOk").disabled = t !== s.d;
  };
  ins.forEach(x => (x.oninput = upd));
  upd();
  $("#vsNo").onclick = ev => {
    ev.stopPropagation();
    m.hidden = true;
    m.innerHTML = "";
  };
  $("#vsOk").onclick = ev => {
    ev.stopPropagation();
    const parts = ins.map(x => [x.dataset.vs, Math.max(0, x.value | 0)]);
    if (parts.reduce((a, x) => a + x[1], 0) !== s.d) return;
    tpVesselApply(b, s, parts);
    m.hidden = true;
    m.innerHTML = "";
    commit();
  };
  m.hidden = false;
}
function tpVesselApply(b, s, parts) {
  b.split = b.split.filter(x => x !== s);
  const out = parts
    .filter(([, d]) => d > 0)
    .map(([id, d]) => {
      const t = tabOf(id);
      if (!t) return "";
      const c = computeFor(t),
        pp = tpMainPart(c, s.part);
      t.hp[pp] = Math.max(0, c.hpOf(pp) - d);
      tpNote(t, "Voodoo Ritual", "Took " + d + " True Damage (" + pp + ") for the Vessel");
      return tabName(t) + " " + pp + " −" + d;
    })
    .filter(Boolean);
  log("Voodoo Ritual", "The Vessel's " + s.d + " Damage divided: " + out.join(" · "));
}

// ---- Spiritual Dependence: the Benefactor's Mana costs are taken from the Providers, by the share the Benefactor gives each
// (b.sdPct: percent of every cost, at most what the Provider has: ruling T3); the Benefactor pays the rest. A Draw source
// (more.js drawSrc kind "bond")
function tpProviders(st) {
  const L = [];
  tpWith(st, "Spiritual Dependence").forEach(({ b }) => {
    if (b.roles["Spiritual Dependence"] !== TAB_ID(st)) return;
    b.members
      .filter(m => m !== TAB_ID(st))
      .forEach(m => {
        const t = tabOf(m),
          pc = ((b.sdPct || {})[m] ?? 0) | 0;
        if (t && pc > 0 && !L.some(x => x.t === t)) L.push({ t, pc });
      });
  });
  return L;
}
const tpProvMM = st => tpProviders(st).reduce((a, x) => a + Math.max(0, x.t.cur.mm | 0), 0);
// pay n from the Providers: what they paid
function tpProvPay(st, n) {
  let paid = 0;
  const out = [];
  tpProviders(st).forEach(({ t, pc }) => {
    const v = Math.min(Math.max(0, t.cur.mm | 0), fl((n * Math.min(100, pc)) / 100), n - paid);
    if (v <= 0) return;
    t.cur.mm -= v;
    paid += v;
    out.push(tabName(t) + " " + v);
    tpNote(t, "Spiritual Dependence", "Paid " + v + " Mana for " + tabName(st));
  });
  if (out.length) tpNote(st, "Spiritual Dependence", "Mana from the Providers: " + out.join(", "));
  return paid;
}

// ---- Idol Theory: the Sustained Spells on the Idol are copied to the Receivers (no extra upkeep: the copy keeps the Spell's
// sustain link, so it ends with it); a Receiver who leaves the bond, or the ability switched off, takes their copies away
function tpIdolSync() {
  const want = new Map();
  tpLinks().forEach(L =>
    L.bonds.forEach(b => {
      if (!tpOnIn(L, b, "Idol Theory")) return;
      const I = tabOf(b.roles["Idol Theory"]);
      if (!I) return;
      const E = fxList(I).filter(e => e.sus && e.sus.link !== L.sus && !e.idol);
      b.members.filter(m => m !== TAB_ID(I)).forEach(m => E.forEach(e => want.set(m + "|" + e.id, { m, e, b, I })));
    })
  );
  TABS.forEach(t => {
    if ((t.temps || []).some(x => x.idol && !want.has(TAB_ID(t) + "|" + x.idol.e)))
      t.temps = t.temps.filter(x => !(x.idol && !want.has(TAB_ID(t) + "|" + x.idol.e)));
  });
  want.forEach(({ m, e, b, I }) => {
    const t = tabOf(m);
    if (!t || fxList(t).some(x => x.idol && x.idol.e === e.id)) return;
    const c = JSON.parse(JSON.stringify(e));
    delete c.id;
    c.idol = { e: e.id, b: b.id, from: TAB_ID(I) };
    c.src = (e.src || "") + " · Idol Theory (" + tabName(I) + ")";
    addEffect(t, c);
  });
}

// ---- Pain To Pleasure: HP damage of any kind to the Masochist (ruling T5; the Sexual Damage of a Sensitivity Roll doesn't count)
// gives each Sadist a regular Non-Erotic Sensitivity Roll on their next turn (ruling 3; cur.ptp counts them)
function tpPainSync() {
  tpLinks().forEach(L =>
    L.bonds.forEach(b => {
      if (!tpOnIn(L, b, "Pain To Pleasure")) {
        if ("ptpHP" in b) delete b.ptpHP;
        return;
      }
      const M = tabOf(b.roles["Pain To Pleasure"]);
      if (!M) return;
      const hp = tpTotalHP(M);
      if (b.ptpHP != null && hp < b.ptpHP) {
        const S = b.members
          .filter(m => m !== TAB_ID(M))
          .map(tabOf)
          .filter(Boolean);
        S.forEach(t => (t.cur.ptp = (Array.isArray(t.cur.ptp) ? t.cur.ptp.length : t.cur.ptp | 0) + 1));
        tpNote(
          M,
          "Pain To Pleasure",
          "Damaged: " + S.map(tabName).join(", ") + " make a Non-Erotic Sensitivity Roll next turn"
        );
      }
      b.ptpHP = hp;
    })
  );
}

REG("Wordless Connection", {
  order: 20,
  // each target the Spell reaches (castFx: immune characters are left out); the bonds are made after the cast (spellCast)
  spellFx: (tier, x) =>
    tsType(x.ts) === "Single" && x.target === x.caster
      ? { skip: "choose another character" }
      : { flags: { telepathy: 1 }, note: "Magical Bond · Frequency Strength " + (TP_FREQ[tier] || 20) },
  block(st, o) {
    if (st.roll.type !== "TSPELL:" + o.id) return;
    const ts = traitSpell(o);
    if (ts && tsType(ts) === "Single" && (!st.roll.vs || st.roll.vs === TAB_ID(st)))
      return [
        "Wordless Connection",
        "Pick the character to connect with (Against character): a Single-Target cast bonds the caster and the target",
        1
      ];
  },
  spellCast(st, o, name) {
    if (name !== "Wordless Connection") return;
    const s = (st.cur.sustain || []).filter(x => x.name === name).pop();
    if (s && !tpLinks().some(L => L.sus === s.link)) log("Wordless Connection", tpCast(st, s));
  },
  orders: { "always.damaged": 20.05, "always.turnStart": 20.22 },
  commit() {
    tpSweep();
    tpShareSync();
    tpIdolSync();
    tpPainSync();
  },
  always: {
    sensPre(st) {
      tpSensPre(st);
    },
    sensPost(st) {
      tpSensPost(st);
    },
    damaged(st, r, p, part) {
      return tpVoodoo(r, p, part);
    },
    // Pain To Pleasure: the Sadist's Non-Erotic Sensitivity Rolls, one per time the Masochist was damaged
    turnStart(st, notes) {
      const n = Array.isArray(st.cur.ptp) ? st.cur.ptp.length : st.cur.ptp | 0;
      if (!("ptp" in st.cur)) return;
      delete st.cur.ptp;
      for (let i = 0; i < n; i++) notes.push("Pain To Pleasure: " + sensAs(st, "NE", 0, "Pain To Pleasure"));
    },
    // the kissed bonds last until the end of battle
    battleEnd(st) {
      tpLinks().forEach(L => L.bonds.forEach(b => (b.firm = (b.firm || []).filter(m => m !== TAB_ID(st)))));
      if (ENC.links) ENC.links = ENC.links.filter(L => !L.kept);
    }
  },
  actions: {
    tpSplit(el) {
      vesselDialog(el.dataset.l, el.dataset.b, el.dataset.s);
    },
    tpDraw(el) {
      if (el.checked) ST.cur.draw = "bond";
      else if (ST.cur.draw === "bond") delete ST.cur.draw;
      log(
        "Spiritual Dependence",
        el.checked ? "Mana costs are taken from the Providers first" : "Mana costs are paid alone again"
      );
      commit();
    },
    tpPct(el) {
      const { b } = tpEl(el);
      if (!b || b.roles["Spiritual Dependence"] !== TAB_ID(ST) || !b.members.includes(el.dataset.m)) return;
      (b.sdPct = b.sdPct || {})[el.dataset.m] = clamp(el.value | 0, 0, 100);
      commit();
    },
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
      if (el.checked && a[0] === "Share") tpShareMark(b);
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
    // Intimate Connection: a Special Kiss (1 AP, no roll) with a Near ally in the bond makes both unbreakable until the end of
    // battle (it no longer requires Wordless Connection); a kisser who isn't in the bond joins it (user's ruling 2026-11-14)
    tpKiss(el) {
      const { L, b } = tpEl(el),
        t = tabOf(el.value),
        me = TAB_ID(ST);
      if (!b || !t || t === ST || !b.members.includes(TAB_ID(t))) return;
      const shut = s => (gagged(s) ? "gagged" : (s.pen.Oral | 0) > 0 ? "Mouth is penetrated" : "");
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
      const join = !b.members.includes(me);
      if (join) {
        b.members.push(me);
        tpRoles(L, b);
      }
      b.firm = (b.firm || []).concat([me, TAB_ID(t)].filter(id => !(b.firm || []).includes(id)));
      if (join) tpNote(t, "Intimate Connection", tabName(ST) + " joined the Magical Bond with a Special Kiss");
      log(
        "Intimate Connection",
        "Special Kiss with " +
          tabName(t) +
          (join ? ": joined the Magical Bond with " + tpNames(b.members.filter(id => id !== me)) + ";" : ":") +
          " an unbreakable Magical Bond until the end of battle" +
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
  ability: { shown: () => false },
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

// the abilities and IP Ban / Intimate Connection / Antenna Adjustment are used on the Telepathy card and the Sustaining line, so the
// Abilities list doesn't offer them a Use button
[
  "Empathy Sponge",
  "Share",
  "Voodoo Ritual",
  "Spiritual Dependence",
  "Idol Theory",
  "Pain To Pleasure",
  "IP Ban",
  "Intimate Connection"
].forEach(n => REG(n, { ability: { shown: () => false } }));
