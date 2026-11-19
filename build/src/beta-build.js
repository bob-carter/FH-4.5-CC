// ======================= NEW LAYOUT: BUILD PAGE (beta) =======================
// The Sheet page's Build tab, from the mockup: a section list on the left (Identity, Level & EP, Characteristics, Traits,
// Blessings & Curses, Base stats & notes), the sections in the middle, and Live stats on the right. Live stats shows every
// stat with its sources on hover; a pending choice (a level-up pick, or a Characteristic or Trait being previewed in its
// picker) shows there first as old → new, before it is confirmed; with nothing pending it shows what changed since the Build
// page was opened. Every field binds the same character data as the classic sections (id.*, lvl.*, enemy.*, base.*, the
// entry lists) and every button runs the classic action (levelUp, awardEP, addEntry, rmEntry, mvEntry, traitTab…).
const BB_SECS = [
  ["id", "Identity"],
  ["lvl", "Level & EP"],
  ["chars", "Characteristics"],
  ["traits", "Traits"],
  ["bc", "Blessings & Curses"],
  ["notes", "Base stats & notes"]
];
const BB_BASE = {}; // per character: stat values when the Build page was opened (Live stats compares with them)
// a classic section's body without its fold (renderS8, renderS5a)
function bbSecBody(html) {
  const t = document.createElement("template");
  t.innerHTML = html;
  const b = t.content.querySelector(".body");
  return b ? b.innerHTML : html;
}
const bbCard = (id, title, sub, body) =>
  `<section class="bbsec" id="bb-${id}"><div class="bbsh"><h3 class="bdisp">${esc(title)}</h3>${sub ? `<span class="muted small">${sub}</span>` : ""}</div>${body}</section>`;
const bbChip = (k, v, lab, on, sub, why) =>
  `<button class="bbch ${on ? "on" : ""}" data-a="bbSet" data-k="${k}" data-v="${esc(v)}" ${why ? `disabled title="${esc(why)}"` : ""}><b>${lab}</b>${sub ? `<span>${sub}</span>` : ""}</button>`;

function bbPage() {
  const id = TAB_ID(ST);
  if (!BB_BASE[id]) BB_BASE[id] = bbVals(C, ST);
  const isE = ST.id.type === "Enemy";
  const nav = BB_SECS.filter(([k]) => !(isE && k === "lvl"))
    .map(([k, l]) => `<button data-a="bbJump" data-v="${k}">${esc(l)}</button>`)
    .join("");
  return `<div class="bbuild"><nav class="bbnav" aria-label="Build sections">${nav}<div class="tiny muted bbsaved">Saved in this browser · changes apply at once</div></nav>
   <div class="bbmain">${bbIdentity()}${isE ? "" : bbLevel()}${bbChars()}${bbTraits()}${bbCard("bc", "Blessings & Curses", `${ST.bc.length} placed · effects, locations, resistance`, bbSecBody(renderS8()))}${bbNotes()}</div>
   <aside class="bbstats" aria-label="Live stats">${bbStats()}</aside></div>`;
}

// ---- Identity: type, name, player, picture, genitals; an Enemy's Category and Horde; forms and Mech
function bbIdentity() {
  const t = ST.id.type,
    isE = t === "Enemy";
  const types = [
    ["Heroine", "Corruption −20 at the start"],
    ["Villain", "Corruption 40"],
    ["Distinguished", "Corruption 0"],
    ["Enemy", "Category sets the stats"]
  ];
  const gen = [
    ["Pussy", "Pussy chart"],
    ["Cock", "Cock chart"],
    ["Both", "both charts"],
    ["None", "no genitals"]
  ];
  let h = `<div class="bbgrid2"><div>${picHTML()}</div><div class="bbfields">
    <label>Name ${txt("id.name", ST.id.name)}</label><label>Player ${txt("id.player", ST.id.player)}</label></div></div>
   <div class="bblbl">Character type</div><div class="bbchips">${types.map(([v, s]) => bbChip("id.type", v, v, t === v, s)).join("")}</div>
   <div class="bblbl">Genitals <span class="muted">· chooses the Sensitivity chart${hasHenshin(ST) ? " · " + esc(formName(ST)) + " only" : ""}</span></div><div class="bbchips">${gen.map(([v, s]) => bbChip("id.genitals", v, v, ST.id.genitals === v, s)).join("")}</div>
   <div class="bbtoggles">${t === "Villain" || t === "Distinguished" ? chk("id.heroineDice", ST.id.heroineDice, "Use the Heroine dice rules") : ""}${chk("id.curseApp", !!ST.id.curseApp, "Curse Application: offer a Curse Roll after a top-20% Attack, Lewd or Violate lands")}</div>`;
  if (isE) {
    const ec = ENEMY[ST.enemy.cat] || ENEMY.Devil,
      u = hordeUnit(ST.enemy.members || 1);
    h += `<div class="bblbl">Category <span class="muted">· sets every roll's die, Mana, MR, SP, AP and the EP for defeating it</span></div>
     <div class="bbchips">${CAT.map(c => {
       const x = ENEMY[c];
       return bbChip("enemy.cat", c, c, ST.enemy.cat === c, `d${x.dice} · ${x.MM} MM · ${x.AP} AP · EP ${x.ep}`);
     }).join("")}</div>
     <div class="bbfields bbf3"><label>Main Body HP (GM set) ${num("enemy.hp", ST.enemy.hp)}</label><label>Trait limit <input class="n" value="${C.traitLimit}" disabled></label><label>EP reward <input class="n" value="${ec.ep * (regRule(ST, "doubleEP") ? 2 : 1)}" disabled></label></div>
     <div class="small muted">SP ${ec.SP} · MM ${ec.MM} · MR ${ec.MR} · AP ${ec.AP} · dice d${ec.dice} · Spells up to ${ec.tier}</div>
     <div class="bbtoggles">${chk("enemy.infMana", ST.enemy.infMana, "Infinite Mana (no Mana spent; Spells up to the Category's tier)")}${chk("enemy.horde", ST.enemy.horde, "This is a Horde of identical members")}</div>
     ${ST.enemy.horde ? `<div class="bbfields bbf3"><label>Members ${num("enemy.members", ST.enemy.members, "", "min=1")}</label><label>Unit size <input value="${esc(u.name)} (${esc(u.size)})" disabled></label><label>Offensive dice <input value="d${ec.horde}" disabled></label></div><div class="small muted">One roll for the whole horde. Direct damage ×${u.idx}, part HP × ${ST.enemy.members}, AOE / Omni taken ×${u.idx} / ×${u.idx * 2}.</div>` : ""}
     <div class="small muted">Enemies have no Corruption, EP or Trait Points; prerequisite traits are granted free (tick “free” on a trait).</div>`;
  } else
    h += `<div class="small muted">Type sets the default stats, dice rules and starting Corruption. Enemies use their Category instead.</div>`;
  const fm = (hasHenshin(ST) ? renderForms() : "") + renderMech();
  if (fm) h += `<div class="bbsub">${fm}</div>`;
  return bbCard("id", "Identity", isE ? "Enemy · " + esc(ST.enemy.cat) : esc(t), h);
}

// ---- Level & EP: the level, EP and what the next level needs; with enough EP, pick the upgrade (and an optional Sacrifice
// Exchange) and confirm, previewed in Live stats first; earlier levels' choices stay editable
const BB_UPS = () =>
  [
    ["HP", "HP +20"],
    ["MM", "MM +50"],
    ["MR", "MR +5"],
    ["SP", "SP +2"]
  ]
    .concat(regRule(ST, "mechSuit") ? [["MECHBAT", "Mech Battery +50"]] : [])
    .concat((C.stats.HAIRMR | 0) > 0 ? [["HAIRMR", "Hair MR +5"]] : []);
const BB_SAC = [
  ["HP", "40 HP"],
  ["MM", "100 MM"],
  ["MR", "10 MR"],
  ["SP", "4 SP"]
];
function bbLevel() {
  const need = C.epNeed,
    L = ST.lvl.level,
    P = ST.ui.lvPick || {},
    ready = ST.lvl.ep >= need,
    noSac = regRule(ST, "doubleEPNeed");
  const pick = (k, v, lab, on) =>
    `<button class="bbch ${on ? "on" : ""}" data-a="bbLv" data-k="${k}" data-v="${esc(v)}"><b>${esc(lab)}</b></button>`;
  let h = `<div class="bblv"><div class="bblvn"><span class="muted small">Level</span><b class="num">${L}</b></div><div class="bblvep"><div class="small">EP <b>${ST.lvl.ep}</b> / ${need} · next level at ${need} <span class="muted" style="cursor:help" data-tip="${esc("Requirement = 100 + 20 × (Level − 1) + self-given Blessings + EP from blessing others (Blessings received from others add nothing)" + (noSac ? " · ×2 (Immortal)" : ""))}">how ?</span></div>${bar(ST.lvl.ep, need)}</div></div>`;
  if (ready) {
    h += `<div class="bbcall"><b>Enough EP for Level ${L + 1}.</b> Pick one upgrade${noSac ? "" : "; you can also make one Sacrifice Exchange"}. Both show in Live stats before you confirm.
     <div class="bblbl">Level ${L + 1} upgrade · pick one</div><div class="bbchips">${BB_UPS()
       .map(([v, l]) => pick("up", v, l, P.up === v))
       .join("")}</div>
     ${
       noSac
         ? `<div class="small muted">Immortal: no Sacrifice Exchange.</div>`
         : `<div class="bblbl">Sacrifice Exchange · optional, 1 Trait Point each way</div><div class="bbchips">${pick("dir", "toTrait", "Stat → Trait", (P.dir || "toTrait") === "toTrait")}${pick("dir", "toStat", "Trait → Stat", P.dir === "toStat")}</div><div class="bbchips">${pick("stat", "", "No exchange", !P.stat)}${BB_SAC.map(([v, l]) => pick("stat", v, l, P.stat === v)).join("")}</div>`
     }
     <button class="primary bbgo" data-a="bbLvGo" ${P.up ? "" : 'disabled title="Pick the upgrade first"'}>Confirm Level ${L + 1}</button></div>`;
  }
  h += `<div class="bbfields bbf3"><label>Level ${num("lvl.level", L, "", "min=1")}</label><label>EP ${num("lvl.ep", ST.lvl.ep)}</label><label>EP from blessing others ${num("lvl.surcharge", ST.lvl.surcharge, "", 'title="Tally by hand: each Blessing this character gives another character adds its Strength (Reverence: half). Blessings received from others add nothing."')}</label></div>
   <div class="small muted">Self-given Blessings add ${blessEP(ST)} to the requirement. Traits earned from levels: <b>${C.levelTraits || 0}</b> (every ${2 / (C.flags.tpRate || 1)} levels; the interval doubles after every 5 traits).</div>${gemLvlHTML()}
   <div class="bbaward"><span class="small">Award EP for defeating</span>${sel(
     "",
     [
       ["10", "Lowly (10)"],
       ["25", "Monstrous (25)"],
       ["50", "Devil (50)"],
       ["75", "Fiend (75)"],
       ["100", "Lord (100)"],
       ["200", "PC +5 levels (200)"],
       ["180", "PC +4 (180)"],
       ["160", "PC +3 (160)"],
       ["140", "PC +2 (140)"],
       ["120", "PC +1 (120)"],
       ["100", "PC same level (100)"],
       ["80", "PC −1 (80)"],
       ["60", "PC −2 (60)"],
       ["40", "PC −3 (40)"],
       ["20", "PC −4 (20)"]
     ],
     "",
     'id="epPick" style="width:auto"'
   )}<button class="sm" data-a="awardEP">Award</button></div>`;
  // earlier levels: each level's upgrade and exchange, still editable
  const early = regRule(ST, "earlySacrifice");
  let rows = "";
  for (let k = early ? 1 : 2; k <= L; k++) {
    const s = ST.lvl.sac[k] || {};
    rows += `<div class="bbearly"><b>Lv ${k === 1 ? "1 (Early)" : k}</b>${
      k === 1
        ? `<span class="muted small">Early Sacrifice Exchange</span>`
        : sel(
            `lvl.ups.${k}`,
            [["", "No upgrade"]].concat(
              BB_UPS(),
              ST.lvl.ups[k] && !BB_UPS().some(([v]) => v === ST.lvl.ups[k]) ? [[ST.lvl.ups[k], ST.lvl.ups[k]]] : []
            ),
            ST.lvl.ups[k] || "",
            'aria-label="Upgrade"'
          )
    }${
      noSac
        ? ""
        : sel(
            `lvl.sac.${k}.dir`,
            [
              ["toTrait", "Stat → Trait"],
              ["toStat", "Trait → Stat"]
            ],
            s.dir || "toTrait",
            'aria-label="Exchange direction"'
          ) + sel(`lvl.sac.${k}.stat`, [["", "No exchange"]].concat(BB_SAC), s.stat || "", 'aria-label="Exchange"')
    }</div>`;
  }
  h += `<details class="bbmore" ${ST.ui.bbEarly ? "open" : ""} data-a="bbEarly"><summary>Earlier levels <span class="muted">${rows ? "each level's upgrade and Sacrifice Exchange" : "none yet"}</span></summary>${rows || `<div class="small muted">Level 1, no level-ups yet.</div>`}</details>`;
  return bbCard("lvl", "Level & EP", `Level ${L} · EP ${ST.lvl.ep} / ${need}`, h);
}

// ---- an owned Characteristic or Trait: name, where it's from, its modifiers, its options, on / by hand, order, rule text
function bbOwned(kind, arr) {
  if (!arr.length) return `<div class="small muted">None yet.</div>`;
  return arr
    .map((o, i) => {
      const e = BYKEY[o.key];
      if (!e)
        return `<div class="bbrow"><span class="badline">Unknown entry ${esc(o.key)}</span><button class="sm danger" data-a="rmEntry" data-k="${kind}" data-i="${i}">✕</button></div>`;
      const w = reqCheck(e),
        ctl = entryControls(kind, i, o, e),
        off = o.on === false;
      return `<div class="bbrow ${off ? "off" : ""}"><div class="bbrh"><span class="bbrn"><b>${esc(e.n)}</b>${implChip(e)}<span class="tiny muted">${esc(e.b)} · ${esc(e.g)}${e.s ? " · " + esc(e.s) : ""}${o.by ? " · given by " + esc(o.by) : ""}${o.free ? " · free" : ""}</span></span><span class="bbract">${chk(`${kind}.${i}.on`, !off, "On")}${handChk(kind, i, o, e)}<button class="sm" data-a="mvEntry" data-k="${kind}" data-i="${i}" data-d="-1" title="Move up" aria-label="Move ${esc(e.n)} up">↑</button><button class="sm danger" data-a="rmEntry" data-k="${kind}" data-i="${i}" title="Remove ${esc(e.n)}" aria-label="Remove ${esc(e.n)}">✕</button></span></div>
       <div class="bbmods">${entryModChips(e, o)}</div>${ctl ? `<div class="bbctl">${ctl}</div>` : ""}${w.map(x => `<div class="warnline small">⚠ ${esc(x)}</div>`).join("")}${e.meta ? `<div class="tiny muted">${esc(e.meta)}</div>` : ""}
       <details class="bbtext"><summary>Rule text</summary><div class="entry-text">${esc(((e.d ? e.d + "\n\n" : "") + (e.x || "")).trim() || "(no rule text)")}</div></details></div>`;
    })
    .join("");
}
// the picker (the classic one), with Preview: the entry selected in it shows in Live stats as old → new before it is added
function bbPicker(kind, books, title) {
  const P = ST.ui["pick_" + kind] || {},
    on = (ST.ui.bbPrev || "") === kind;
  return `<details class="bbpick" ${ST.ui["bbPick_" + kind] ? "open" : ""} data-a="bbPickOpen" data-k="${kind}"><summary>+ ${esc(title)}</summary>
   <div class="bbpickbody">${renderPicker(kind, books)}<div class="bbbtns"><button class="sm ${on ? "primary" : ""}" data-a="bbPrev" data-k="${kind}" aria-pressed="${on}" title="Show what adding the selected entry would change, in Live stats">${on ? "Previewing" : "Preview"} in Live stats</button>${P.sel && BYKEY[P.sel] ? `<span class="small muted">${esc(BYKEY[P.sel].n)}</span>` : ""}</div></div></details>`;
}
function bbChars() {
  const adv = bbSecBody(renderS5a());
  let h = bbPicker("chars", ["Body", "Soul"], "Add a Characteristic") + bbOwned("chars", ST.chars);
  if (adv && adv.replace(/<[^>]+>|\s/g, ""))
    h += `<details class="bbmore" ${ST.ui.bbAdv ? "open" : ""} data-a="bbAdv"><summary>Detailed editors <span class="muted">characteristics with many interacting options</span></summary>${adv}</details>`;
  return bbCard(
    "chars",
    "Characteristics",
    `${ST.chars.length} chosen · Body & Soul · modifiers apply automatically`,
    h
  );
}
function bbTraits() {
  const TB = { Physical: ["Physical"], Magic: ["Magic"], "Blessing & Curse Traits": ["BCTrait"] };
  const tab = Object.hasOwn(TB, ST.ui.traitTab) ? ST.ui.traitTab : "Physical";
  const isE = ST.id.type === "Enemy";
  const tp = isE
    ? `Traits ${C.tpUsed} / ${C.traitLimit}`
    : `TP used ${C.tpUsed} / ${C.stats.TP}${C.stats.TPM ? " (+" + C.stats.TPM + " Magic-only)" : ""}${C.stats.TPP ? " (+" + C.stats.TPP + " Physical-only)" : ""}`;
  const over = isE ? C.tpUsed > C.traitLimit : C.tpUsed > C.stats.TP + (C.stats.TPM | 0) + (C.stats.TPP | 0);
  const h = `<div class="bbchips">${Object.keys(TB)
    .map(t => `<button class="bbch ${t === tab ? "on" : ""}" data-a="traitTab" data-k="${t}"><b>${esc(t)}</b></button>`)
    .join(
      ""
    )}</div>${bbPicker("traits_" + tab.replace(/\W/g, ""), TB[tab], "Add a " + tab.replace(/s$/, "").replace(" Traits", " Trait") + (tab === "Blessing & Curse Traits" ? "" : " Trait"))}${grantedHTML()}${bbOwned("traits", ST.traits)}${regRule(ST, "dwUpgrades") ? `<div class="small muted">Dedicated Warrior upgrades active.</div>` : ""}`;
  return bbCard("traits", "Traits", `<span class="${over ? "badline" : ""}">${tp}</span>`, h);
}
function bbNotes() {
  const B = [
    ["HP", "HP pool"],
    ["MM", "MM"],
    ["MR", "MR"],
    ["SP", "SP"],
    ["AP", "AP"],
    ["TP", "TP"],
    ["BPD", "Base Physical (info)"],
    ["EPD", "Extra Physical"],
    ["SD", "Spell Damage"]
  ];
  const h = `<div class="bbfields bbf3">${B.map(([k, l]) => `<label>${l} ${num("base." + k, ST.base[k])}</label>`).join("")}</div>
   <div class="small muted">Level-1 defaults: HP 200 · MM 1000 · MR 20 · SP 20 · AP 2 · TP 2 · BPD 2 · EPD 0 · SD 0. Body-part HP is set on Body & Pleasure.</div>
   <div class="bbfields"><label>Kinks & Limits <textarea data-bind="id.kinks" rows="2">${esc(ST.id.kinks)}</textarea></label><label>Other notes <textarea data-bind="id.other" rows="2">${esc(ST.id.other)}</textarea></label></div>`;
  return bbCard("notes", "Base stats & notes", "manual base values, kinks and notes", h);
}

// ---- Live stats
const BB_STATS = [
  ["HP", "HP", c => c.stats.HP],
  ["MM", "Mana", c => c.stats.MM],
  ["MR", "MR", c => c.stats.MR],
  ["SP", "SP", c => c.stats.SP],
  ["AP", "AP", c => c.stats.AP],
  ["TP", "Trait Points", c => c.stats.TP],
  ["BPD", "Base Physical", c => c.stats.BPD],
  ["EPD", "Extra Physical", c => c.stats.EPD],
  ["SD", "Spell Damage", c => c.stats.SD],
  ["WC", "Weight Capacity", c => c.stats.WC],
  ["CORR", "Corruption", c => c.corr],
  ["PPMAX", "PP max", c => c.ppMax],
  ["dATT", "Combat die", c => (c.dice.ATT ? "d" + c.dice.ATT : "—")],
  ["dEVA", "Evasion die", c => (c.dice.EVA ? "d" + c.dice.EVA : "—")],
  ["dLEW", "Lewd die", c => (c.dice.LEW ? "d" + c.dice.LEW : "—")],
  ["dSEN", "Sensitivity die", c => (c.dice.SEN ? "d" + c.dice.SEN : "—")]
];
function bbVals(c) {
  const o = {};
  BB_STATS.forEach(([k, , f]) => {
    try {
      o[k] = f(c);
    } catch (e) {
      o[k] = "—";
    }
  });
  return o;
}
// what a pending choice would make the stats: compute on a copy of the character with the choice applied
function bbPreview() {
  const lv = ST.ui.lvPick || {};
  let what = "",
    apply = null;
  if (ST.id.type !== "Enemy" && lv.up && ST.lvl.ep >= C.epNeed) {
    const L = ST.lvl.level + 1;
    what =
      "Level " +
      L +
      ": " +
      (BB_UPS().find(([v]) => v === lv.up) || ["", lv.up])[1] +
      (lv.stat
        ? " · exchange " +
          (BB_SAC.find(([v]) => v === lv.stat) || ["", lv.stat])[1] +
          (lv.dir === "toStat" ? " (Trait → Stat)" : " (Stat → Trait)")
        : "");
    apply = x => {
      x.lvl.ep -= C.epNeed;
      x.lvl.level = L;
      x.lvl.ups[L] = lv.up;
      if (lv.stat) x.lvl.sac[L] = { dir: lv.dir || "toTrait", stat: lv.stat };
    };
  } else if (ST.ui.bbPrev) {
    const kind = ST.ui.bbPrev,
      P = ST.ui["pick_" + kind] || {},
      e = BYKEY[P.sel];
    if (e) {
      what = "Adding " + e.n;
      apply = x => {
        const o = { id: "preview", key: e.key, tier: 0, tier2: 0, v: e.v ? e.v[1] : 0, k: {}, c: {}, on: true };
        (kind === "chars" ? x.chars : x.traits).push(o);
      };
    }
  }
  if (!apply) return null;
  const x = JSON.parse(JSON.stringify(ST)),
    keep = ST,
    keepC = C;
  try {
    apply(x);
    ST = x;
    return { what, vals: bbVals(compute(x)) };
  } catch (e) {
    return { what, err: e.message };
  } finally {
    ST = keep;
    C = keepC;
  }
}
function bbStats() {
  const now = bbVals(C),
    pv = bbPreview(),
    base = BB_BASE[TAB_ID(ST)] || now;
  const from = pv ? now : base,
    to = pv && pv.vals ? pv.vals : now;
  let changed = 0;
  const rows = BB_STATS.map(([k, l]) => {
    const a = from[k],
      b = to[k],
      ch = String(a) !== String(b);
    if (ch) changed++;
    const val = /^d/.test(k) || k === "PPMAX" ? esc(String(b)) : statSpan(k === "CORR" ? "CORR" : k, esc(String(b)));
    return `<div class="bbst ${ch ? "ch" : ""}"><span class="k">${esc(l)}</span><span class="v">${ch ? `<s class="muted">${esc(String(a))}</s> → ` : ""}<b>${val}</b></span></div>`;
  }).join("");
  const head = pv
    ? `<div class="bbpv">Pending: <b>${esc(pv.what)}</b>${pv.err ? `<div class="badline small">Couldn't preview: ${esc(pv.err)}</div>` : ""}</div>`
    : `<div class="tiny muted">${changed ? "Changed since you opened Build: old → new." : "Every pending choice shows here first: old → new."}</div>`;
  return `<div class="bbsth"><b>Live stats</b>${!pv && changed ? `<button class="sm" data-a="bbBase" title="Compare with the stats as they are now">Reset</button>` : ""}</div>${head}<div class="bbstl">${rows}</div><div class="tiny muted">Hover a stat to see every source.</div>`;
}

const BB_ACT = {
  bbJump(el) {
    const t = document.getElementById("bb-" + el.dataset.v);
    if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
  },
  // a choice made with buttons (type, genitals, Enemy Category): the same fields and follow-ups as their classic drop-downs
  bbSet(el) {
    const k = el.dataset.k,
      v = el.dataset.v;
    if (!/^(id\.type|id\.genitals|enemy\.cat)$/.test(k)) return;
    setPath(k, v);
    afterBind(k, v);
    commit();
  },
  // the pending level-up pick
  bbLv(el) {
    const P = (ST.ui.lvPick = ST.ui.lvPick || {});
    P[el.dataset.k] = el.dataset.v;
    commit();
  },
  bbLvGo() {
    const P = ST.ui.lvPick || {};
    if (!P.up || ST.lvl.ep < C.epNeed) return;
    ACT.levelUp();
    const L = ST.lvl.level;
    ST.lvl.ups[L] = P.up;
    if (P.stat && !regRule(ST, "doubleEPNeed")) ST.lvl.sac[L] = { dir: P.dir || "toTrait", stat: P.stat };
    ST.ui.lvPick = {};
    commit();
  },
  bbPrev(el) {
    ST.ui.bbPrev = ST.ui.bbPrev === el.dataset.k ? "" : el.dataset.k;
    commit();
  },
  bbBase() {
    BB_BASE[TAB_ID(ST)] = bbVals(C);
    commit();
  }
};
Object.assign(ACT, BB_ACT);
// the Build page's folds remember whether they are open (a picker, Earlier levels, Detailed editors)
document.addEventListener(
  "toggle",
  ev => {
    const d = ev.target;
    if (!(d instanceof HTMLDetailsElement) || !d.closest(".bbuild")) return;
    const a = d.dataset.a;
    if (a === "bbPickOpen") ST.ui["bbPick_" + d.dataset.k] = d.open;
    else if (a === "bbEarly") ST.ui.bbEarly = d.open;
    else if (a === "bbAdv") ST.ui.bbAdv = d.open;
    else return;
    persist();
  },
  true
);
