// ======================= UI =======================
const $ = s => {
  const r = typeof paneRoot === "function" ? paneRoot() : null;
  return (r && r.querySelector(s)) || document.querySelector(s);
};
const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
const TIPS = {};
let tipN = 0;
function tip(html) {
  const id = "t" + tipN++;
  TIPS[id] = html;
  return id;
}
let C = null;

function keyLabel(k, z) {
  const base =
    RNAME[k] ||
    STATNAME[k] ||
    (SENZ.find(s => s[0] === k) || [])[2] ||
    (k.startsWith("PP_") ? "Pleasure (" + ZONENAME[k.slice(3)] + ")" : k);
  return (z ? (ZONENAME[z] || (z.startsWith("PART:") ? "With " + z.slice(5) + ":" : z)) + " " : "") + base;
}
function modTxt(key, v) {
  const p = parseKey(key);
  const lab = keyLabel(p.k, p.z);
  if (p.op === "*") return v === 0 ? lab + " = 0" : lab + " ×" + v;
  if (p.op === "/") return lab + " ÷" + v;
  return lab + " " + sgn(v);
}
function chipsFor(mods, cls) {
  return Object.keys(mods || {})
    .map(k => {
      const v = mods[k];
      const p = parseKey(k);
      const c =
        cls || (p.op !== "+" ? "" : v > 0 === (!p.k.startsWith("SEN") && !["SEN"].includes(p.k)) ? "pos" : "neg");
      return `<span class="chip ${c}">${esc(modTxt(k, v))}</span>`;
    })
    .join("");
}
function srcTable(list, title, valFn) {
  if (!list || !list.length) return `<h5>${esc(title)}</h5><div class="muted">No sources.</div>`;
  let tot = 0;
  const rows = list
    .map(c => {
      const t = c.op === "+" ? sgn(c.v) : c.op === "*" ? (c.v === 0 ? "=0" : "×" + c.v) : "÷" + c.v;
      if (c.op === "+") tot += c.v;
      return `<tr><td>${esc(c.src)}${c.next ? ' <span class="muted">(next roll)</span>' : ""}</td><td style="text-align:right" class="${c.op !== "+" ? "" : c.v > 0 ? "pos" : c.v < 0 ? "neg" : "zero"}">${t}</td></tr>`;
    })
    .join("");
  return `<h5>${esc(title)}</h5><table>${rows}</table>`;
}
function modSpan(val, list, title, opts) {
  const id = tip(srcTable(list, title));
  const cls =
    opts && opts.invert ? (val > 0 ? "neg" : val < 0 ? "pos" : "zero") : val > 0 ? "pos" : val < 0 ? "neg" : "zero";
  return `<span class="mod ${cls}" data-tip="${id}">${opts && opts.raw ? val : sgn(val)}</span>`;
}
function statSpan(key, val) {
  const t = C.g(key);
  const extra = key === "HP" ? C.g("HPbase").list : key === "MM" ? C.g("MMbase").list : [];
  return `<span class="mod" data-tip="${tip(srcTable(extra.concat(t.list), keyLabel(key)))}">${val}</span>`;
}
function sel(bind, opts, val, attrs) {
  return `<select ${bind ? `data-bind="${bind}"` : ""} ${attrs || ""}>${opts
    .map(o => {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(v)}" ${String(v) === String(val) ? "selected" : ""}>${esc(l)}</option>`;
    })
    .join("")}</select>`;
}
function num(bind, val, cls, attrs) {
  return `<input type="number" class="n ${cls || ""}" data-bind="${bind}" value="${esc(val ?? 0)}" ${attrs || ""}>`;
}
function txt(bind, val, attrs) {
  return `<input type="text" data-bind="${bind}" value="${esc(val ?? "")}" ${attrs || ""}>`;
}
function chk(bind, val, label) {
  return `<label class="inline"><input type="checkbox" data-bind="${bind}" ${val ? "checked" : ""}>${esc(label || "")}</label>`;
}
function sec(id, title, hint, body) {
  return `<details class="sec" data-sec="${id}" ${openOf(ST)[id] ? "open" : ""}><summary>${title}<span class="hint">${hint || ""}</span></summary><div class="body">${body}</div></details>`;
}
function bar(cur, max, cls) {
  const pct = max > 0 ? clamp((100 * cur) / max, 0, 100) : 0;
  return `<div class="bar ${cls || ""} ${pct < 25 ? "low" : pct < 50 ? "mid" : ""}"><i style="width:${pct}%"></i></div>`;
}

// ======================= TOP BAR =======================
function renderTop() {
  const s = C.stats,
    t = ST.id.type,
    d = C.dice;
  const main = C.parts.find(p => p.n === "Main Body") ? "Main Body" : "Head";
  return (
    renderTabs() +
    `<span class="name">${esc(ST.id.name || "Unnamed")}</span><span class="pill btn ver" data-a="showVersion" title="${esc(APP.name)} v${esc(APP.version)}: click for the changelog">v${esc(APP.version)}</span>
  <span class="pill">${esc(t)}${t === "Enemy" ? " · <b>" + esc(ST.enemy.cat) + "</b>" : " · Lv <b>" + ST.lvl.level + "</b>"}</span>
  <span class="pill ${C.hpOf(main) <= 0 ? "bad" : ""}">${main} <b>${C.hpOf(main)}/${C.maxOf(main)}</b></span>
  <span class="pill">SP <b>${ST.cur.sp}/${s.SP}</b></span>
  <span class="pill">PP <b>${ST.cur.pp}</b> · Sens d<b>${d.SEN}</b></span>
  <span class="pill ${ST.cur.mm <= 0 ? "bad" : ""}" title="Mana (current / Max Mana)">Mana <b>${ST.cur.mm}/${s.MM}</b></span>
  <span class="pill">AP <b>${ST.cur.ap}/${s.AP}</b></span>
  <span class="pill">Combat <b>${d.ATT ? "d" + d.ATT : "✕"}</b> · EVA <b>${d.EVA ? "d" + d.EVA : "✕"}</b> · Lewd <b>${d.LEW ? "d" + d.LEW : "✕"}</b></span>
  ${t !== "Enemy" ? `<span class="pill">Corruption <b>${C.corr}</b> (${C.stage})</span>` : ""}
  <span class="pill">Turn <b>${ST.cur.turn}</b></span>
  <div class="toolbar">
    <button class="sm" data-a="autoOpen" title="Choose what the sheet changes automatically">⚙ Automation</button><button class="sm" data-a="importOpen" title="Import a roll or reactionary effects copied from another copy of the sheet">⇩ Import roll</button><button class="sm" data-a="rewindOpen" title="Roll a character back to the end of one of their last 10 turns">⟲ Rewind</button>${(() => {
      const O = openOf(ST),
        allOpen = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9"].every(k => O[k]);
      return `<button class="sm" data-a="expand" data-v="${allOpen ? 0 : 1}" title="${allOpen ? "Collapse every section" : "Expand every section"}">${allOpen ? "Collapse all" : "Expand all"}</button>`;
    })()}<button class="sm" data-a="cards" data-v="${ST.ui.cardsFolded ? 0 : 1}" title="${ST.ui.cardsFolded ? "Expand every subsection card" : "Collapse every subsection card"}">${ST.ui.cardsFolded ? "Unfold cards" : "Fold cards"}</button>
    <button class="sm" data-a="saves" title="Saved characters, duplicating, exporting and importing">Characters…</button>
    ${sel(
      "ui.theme",
      [
        ["auto", "Theme: auto"],
        ["light", "Light"],
        ["dark", "Dark"]
      ],
      ST.ui.theme,
      'style="width:auto"'
    )}${sel(
      "ui.density",
      [
        ["compact", "Compact"],
        ["comfy", "Comfortable"]
      ],
      ST.ui.density || "compact",
      'style="width:auto" title="Layout density"'
    )}
  </div>`
  );
}

// ======================= S1 IDENTITY =======================
function renderS1() {
  const t = ST.id.type,
    isE = t === "Enemy";
  let h = `<div class="grid g2"><div class="card"><h4>Identity</h4>
   <div class="row"><div><label>Name</label>${txt("id.name", ST.id.name)}</div><div><label>Player</label>${txt("id.player", ST.id.player)}</div></div>
   <div class="row" style="margin-top:8px"><div><label>Character Type</label>${sel("id.type", ["Heroine", "Villain", "Distinguished", "Enemy"], t)}</div>
   <div><label>Genitals (chooses Sensitivity chart)${hasHenshin(ST) ? " · " + esc(formName(ST)) + " only" : ""}</label>${sel("id.genitals", ["Pussy", "Cock", "Both", "None"], ST.id.genitals)}</div></div>
   ${t === "Villain" || t === "Distinguished" ? `<div style="margin-top:8px">${chk("id.heroineDice", ST.id.heroineDice, "Use the Heroine dice rules (optional for Villains / Distinguished)")}</div>` : ""}
   <div style="margin-top:8px">${chk("id.curseApp", !!ST.id.curseApp, "Curse Application: offer a Curse Roll after a top-20% Attack / Lewd / Violate lands")}</div>
   <div class="small muted" style="margin-top:8px">Type sets the default stats, dice rules and starting Corruption (Heroine −20 · Villain 40 · Distinguished 0). Enemies use their Category instead.</div></div>`;
  if (!isE) {
    const need = C.epNeed;
    h += `<div class="card"><h4>Level & Experience</h4>
     <div class="row"><div><label>Level</label>${num("lvl.level", ST.lvl.level, "", "min=1")}</div><div><label>EP</label>${num("lvl.ep", ST.lvl.ep)}</div><div><label>Next level at</label><input class="n" value="${need}" disabled></div><div><label>Self-given Blessings</label><input class="n" value="${blessEP(ST)}" disabled title="Each Blessing given to themselves adds its Strength (Given by on its row)"></div><div><label>EP from blessing others</label>${num("lvl.surcharge", ST.lvl.surcharge, "", 'title="Tally by hand: each Blessing this character gives another character adds its Strength (Reverence: half). Blessings received from others add nothing."')}</div>${gemLvlHTML()}</div>
     ${bar(ST.lvl.ep, need)}<div class="small muted" style="margin-top:4px">${ST.lvl.ep} / ${need} EP · requirement = 100 + 20 × (Level − 1) + self-given Blessings + EP from blessing others (Blessings received from others add nothing)${regRule(ST, "doubleEPNeed") ? " · ×2 (Immortal)" : ""}</div>
     <div class="row" style="margin-top:8px"><div><label>EP from defeating…</label>${sel(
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
       'id="epPick"'
     )}</div><div class="shrink"><button data-a="awardEP">Award</button></div><div class="shrink"><button class="primary" data-a="levelUp" ${ST.lvl.ep >= need ? "" : "disabled"}>Level Up</button></div></div>
     <div class="small muted" style="margin-top:6px">Traits earned from levels: <b>${C.levelTraits || 0}</b> (every ${2 / (C.flags.tpRate || 1)} levels; the interval doubles after every 5 traits).</div></div>`;
    // level up table
    let rows = "";
    const early = regRule(ST, "earlySacrifice");
    for (let L = early ? 1 : 2; L <= ST.lvl.level; L++) {
      const s = ST.lvl.sac[L] || {};
      rows += `<tr><td>${L === 1 ? "1 (Early)" : L}</td><td>${
        L === 1
          ? '<span class="muted small">Early Sacrifice Exchange</span>'
          : sel(
              `lvl.ups.${L}`,
              [
                ["", "—"],
                ["HP", "HP +20"],
                ["MM", "MM +50"],
                ["MR", "MR +5"],
                ["SP", "SP +2"]
              ]
                .concat(regRule(ST, "mechSuit") || ST.lvl.ups[L] === "MECHBAT" ? [["MECHBAT", "Mech Battery +50"]] : [])
                .concat((C.stats.HAIRMR | 0) > 0 || ST.lvl.ups[L] === "HAIRMR" ? [["HAIRMR", "Hair MR +5"]] : []),
              ST.lvl.ups[L] || ""
            )
      }</td>
       ${
         regRule(ST, "doubleEPNeed")
           ? `<td colspan="2" class="small muted">Immortal: no Sacrifice Exchange</td>`
           : `<td>${sel(
               `lvl.sac.${L}.dir`,
               [
                 ["toTrait", "Stat → Trait"],
                 ["toStat", "Trait → Stat"]
               ],
               s.dir || "toTrait"
             )}</td><td>${sel(
               `lvl.sac.${L}.stat`,
               [
                 ["", "No exchange"],
                 ["HP", "40 HP"],
                 ["MM", "100 MM"],
                 ["MR", "10 MR"],
                 ["SP", "4 SP"]
               ],
               s.stat || ""
             )}</td>`
       }</tr>`;
    }
    h += `<div class="card" style="grid-column:1/-1"><h4>Level-Up Bonuses & Sacrifice Exchanges <span class="r small muted">One upgrade and at most one exchange per level. Level-up HP goes to the body-part table's unallocated pool.</span></h4>
     ${rows ? `<div class="tw"><table><tr><th>Lv</th><th>Upgrade</th><th>Exchange direction</th><th>Exchange (1 Trait each)</th></tr>${rows}</table></div>` : `<div class="muted small">Level 1, no level-ups yet.</div>`}</div>`;
  } else {
    const ec = ENEMY[ST.enemy.cat] || ENEMY.Devil;
    h += `<div class="card"><h4>Enemy Category</h4>
     <div class="row"><div><label>Category</label>${sel("enemy.cat", CAT, ST.enemy.cat)}</div><div><label>Main Body HP (GM set)</label>${num("enemy.hp", ST.enemy.hp)}</div><div><label>Trait limit</label><input class="n" value="${C.traitLimit}" disabled></div><div><label>EP reward</label><input class="n" value="${ec.ep * (regRule(ST, "doubleEP") ? 2 : 1)}" disabled></div></div>
     <div class="tw"><table style="margin-top:8px"><tr><th>SP</th><th>MM</th><th>MR</th><th>AP</th><th>Dice</th><th>Spell tier cap</th></tr><tr><td>${ec.SP}</td><td>${ec.MM}</td><td>${ec.MR}</td><td>${ec.AP}</td><td>d${ec.dice}</td><td>${ec.tier}</td></tr></table></div>
     <div style="margin-top:6px">${chk("enemy.infMana", ST.enemy.infMana, "Infinite Mana (no Mana spent; Spells up to the Category's tier)")}</div>
     <div class="small muted">Enemies have no Corruption, EP or Trait Points; they may ignore Corruption requirements, and prerequisite traits are granted free (tick “free” on a trait).</div></div>`;
    const u = hordeUnit(ST.enemy.members || 1);
    h += `<div class="card"><h4>Enemy Horde <span class="r">${chk("enemy.horde", ST.enemy.horde, "This is a Horde")}</span></h4>
     ${
       ST.enemy.horde
         ? `<div class="row"><div><label>Members</label>${num("enemy.members", ST.enemy.members, "", "min=1")}</div><div><label>Unit size</label><input value="${u.name} (${u.size})" disabled></div><div><label>Offensive dice</label><input value="d${ec.horde}" disabled></div></div>
     <div class="tw"><table style="margin-top:8px"><tr><th>Direct dmg</th><th>HP</th><th>Lewd parts</th><th>Grapple/Violate</th><th>Harmonized/Outnumber</th><th>Single-target</th><th>AOE / Omni taken</th></tr>
     <tr><td>×${u.idx}</td><td>part HP × ${ST.enemy.members}</td><td>${u.size === "Small" ? 2 : u.size === "Medium" ? 4 : 8}</td><td>+${u.idx * 2} parts / ${u.idx} chars</td><td>+${u.idx}</td><td>${u.idx} targets</td><td>×${u.idx} / ×${u.idx * 2}</td></tr></table></div>
     <div class="small muted" style="margin-top:6px">Downsizing: each 20% of total HP lost drops ${u.idx <= 1 ? 0 : u.idx <= 4 ? 1 : u.idx <= 8 ? 2 : 3} sub-unit tier(s). AOE/Omni multipliers keep their original value. Escape vs Horde: ${u.size === "Small" ? 2 : u.size === "Medium" ? 4 : 6} challenging rolls.</div>`
         : `<div class="muted small">Tick to treat this enemy as a Horde of identical members.</div>`
     }</div>`;
  }
  h += `</div>`;
  return sec(
    "s1",
    "1 · Character Identity & Levels",
    isE ? "enemy category & horde" : "type, level, EP, level-ups, sacrifice exchanges",
    h
  );
}

// ======================= S2 ACTIONS AND REACTIONS (dice roller) =======================
function rollTypeOptions() {
  const o = ROLLS.slice(0, 9)
    .filter(r => !(r === "CUR" && regRule(ST, "curseImmune")))
    .map(r => [r, RNAME[r]]);
  if (C.dice.BAR) o.push(["BAR", "Mana Barrier (d" + C.dice.BAR + ")"]);
  if (regRule(ST, "chastityBarrier")) o.push(["CHA", "Chastity Barrier"]);
  if (ST.items.some(i => i.eq && itemIs(i, "shield"))) o.push(["SHD", "Shield (d100)"]);
  if (!regRule(ST, "noCombatSpells"))
    C.spell.forEach(s => o.push(["SPELL:" + s.tier, "Combat Spell · " + s.tier + " (" + s.dmg + " dmg)"]));
  ownedTraitSpells(ST)
    .filter(t => !spellForms(ST).includes(t.name))
    .forEach(t =>
      o.push(["TSPELL:" + t.o.id, "Spell · " + t.name + " (" + (t.key ? RNAME[t.key] : "Neutral Action") + ")"])
    );
  ownedSR().forEach(n => {
    const s = SR[n];
    o.push(["SR:" + n, "★ " + n + " (" + (s.rolls ? s.rolls.map(r => RNAME[r]).join(" / ") : RNAME[s.roll]) + ")"]);
  });
  o.push(["CUSTOM", "Custom / other roll"]);
  return o;
}
const TARGETS = [
  ["", "— target part (opponent penalty) —"],
  ["0", "Main Body (0)"],
  ["-40", "Head (−40)"],
  ["-5", "Arm (−5)"],
  ["-10", "Leg (−10)"],
  ["-20", "Tail / Tentacle / Long Tongue (−20)"],
  ["-40", "Horns (−40)"],
  ["-10", "Wings (−10)"],
  ["-20", "Item in possession (−20)"],
  ["-5", "Shoulders (−5)"],
  ["-10", "Hips / Upper/Lower Leg (−10)"]
];
const ZONES = [
  ["", "— zone-specific mods —"],
  ["O", "Oral"],
  ["P", "Pussy"],
  ["A", "Ass"],
  ["CK", "Cock"],
  ["B", "Breasts"],
  ["N", "Nipples"],
  ["CT", "Clit"],
  ["H", "Hair"],
  ["TAIL", "Tail"],
  ["TENT", "Tentacle"],
  ["TONGUE", "Tongue"],
  ["SNAKE", "Snake Body"],
  ["ARM", "Arms"],
  ["CUR", "vs Curse"],
  ["ENTH", "vs Enthrallment"],
  ["IMP", "vs Impregnation"],
  ["VIO", "vs Violate"]
];
// what the roll set up in the Combat Roll card will cost (AP and Mana), shown beside the Roll button; a preview only, the roll
// itself still works the cost out and pays it
function rollCostPreview() {
  const R = ST.roll,
    t = R.type || "",
    ts = curTraitSpell(),
    sr = curSR(),
    spell = t.startsWith("SPELL:") ? C.spell.find(x => x.tier === t.slice(6)) : null;
  const key = ROLLS.includes(t) ? t : spell ? "ATT" : sr && !sr.spell ? srKey(sr) : ts ? ts.key : null;
  let ap = 0,
    mana = null,
    note = "";
  try {
    if (R.counter && R.vs === R.counter.vs) note = "counter: no AP";
    else if (sr && sr.noAP) ap = 0;
    else if (sr && sr.cost && sr.cost.AP != null) ap = sr.cost.AP;
    else if (OFFR.includes(key) || spell || ts) ap = apCostOf(spell, ts);
    if (spell) {
      const md = R.spMode || "Normal",
        tp = R.spType || "Single";
      mana = castExtras(manaAdj(boostAOE(pkCost(spell.tier, tp, md, spell.pens), tp), true), tp);
    } else if (ts) mana = castExtras(manaAdj(tsMana(ts), true), tsType(ts));
    else if (t === "BAR") note = "Mana = the number rolled";
    if (sr && sr.cost)
      Object.entries(sr.cost)
        .filter(([k]) => k !== "AP")
        .forEach(([k, v]) => (note += (note ? " · " : "") + v + " " + k));
  } catch (e) {
    return "";
  }
  if (!ap && mana == null && !note) return "";
  const short = ap > (ST.cur.ap | 0) || (mana != null && mana > (ST.cur.mm | 0));
  return `<span class="chip ${short ? "bad" : ""}" title="What this roll will cost (you have ${ST.cur.ap} AP, ${ST.cur.mm} Mana)">Cost: ${ap} AP${mana != null ? " · " + mana + " Mana" : ""}${note ? " · " + esc(note) : ""}</span>`;
}
// roll-log colours by team (Heroes green, Enemies red, Neutral grey, other teams a colour of their own); a line's actor is whoever rolled:
// the character themselves, or the roller a line names ("Accepted Brute's Attack", "Reactionary effects on Aria")
const SIDE_COL = { Heroes: "#2e8b57", Enemies: "#c0392b", Neutral: "#7f8c8d" };
function sideColor(side) {
  if (SIDE_COL[side]) return SIDE_COL[side];
  let h = 0;
  for (const c of String(side)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return "hsl(" + h + ",55%,45%)";
}
// the roll type label on a log line: stored with the roll (l.rt) or read from the title; colour group per type
const RT_GROUP = {
  ATT: "red",
  SPELL: "red",
  GRA: "green",
  EVA: "blue",
  LEW: "purple",
  VIO: "purple",
  ESC: "orange",
  STR: "orange",
  RES: "orange",
  SEN: "pink"
};
const RT_WORD = {
  attack: "ATT",
  grapple: "GRA",
  evasion: "EVA",
  lewd: "LEW",
  violate: "VIO",
  escape: "ESC",
  struggle: "STR",
  resistance: "RES",
  curse: "CUR",
  barrier: "BAR",
  shield: "SHD",
  sensitivity: "SEN",
  spell: "SPELL"
};
function logType(l) {
  let k = l.rt;
  if (!k) {
    const m =
      /\b(Attack|Grapple|Evasion|Lewd|Violate|Escape|Struggle|Resistance|Curse|Barrier|Shield|Sensitivity|Spell)\b/i.exec(
        l.title || ""
      );
    k = m ? RT_WORD[m[1].toLowerCase()] : "";
  }
  if (!k) return null;
  if (/^SR:/.test(k)) k = "ATT";
  const name = k === "SPELL" ? "Spell" : k === "SEN" ? "Sensitivity" : k === "CHA" ? "Chastity Barrier" : RNAME[k] || k;
  return { name, grp: RT_GROUP[k] || "plain" };
}
const rtChip = l => {
  const t = logType(l);
  return t ? `<span class="rtchip rt-${t.grp}">${esc(t.name)}</span>` : "";
};
function logActor(st, l) {
  const m =
    /^(?:Accepted|Negated|Failed to contest|Dodged|Contested) (.+?)'s /.exec(l.title || "") ||
    /^Reactionary effects on (.+)$/.exec(l.title || "");
  const t = m && TABS.find(x => tabName(x) === m[1]);
  return t || st;
}
function renderS2() {
  const R = ST.roll;
  const d = C.dice;
  const hasCock = ST.id.genitals === "Cock" || ST.id.genitals === "Both";
  const cockCovered = hasCock && zoneCovered(ST, "CK");
  // Lewd / Violate / Curse can also use an erogenous zone (Mouth, Breasts, Pussy, Ass; Cock is always listed)
  const ek = (() => {
      const sr = curSR(),
        t = curTraitSpell();
      return sr && !sr.spell ? srKey(sr) : ROLLS.includes(R.type) ? R.type : t ? t.key : null;
    })(),
    zoneUse = ZONE_ROLLS.includes(ek);
  if (!zoneUse && R.part && R.part !== "Cock" && USE_ZONE[R.part]) R.part = "";
  const usingParts = C.parts
    .filter(p => !/Main Body|Head/.test(p.n) || /Head/.test(p.n))
    .map(p => [p.n, p.n + (ST.bound[p.n] ? " (bound)" : "") + (C.hpOf(p.n) <= 0 ? " (0 HP)" : "")])
    .concat(hasCock ? [["Cock", "Cock" + (cockCovered ? " (covered)" : "")]] : [])
    .concat(zoneUse ? zoneUseParts(ST, C) : [])
    .concat(
      regRule(ST, "itemViolate") && R.type === "VIO"
        ? ST.items
            .filter(o => BYKEY[o.key] && itemProps(BYKEY[o.key], o).w <= 1)
            .map(o => ["Item: " + itemName(o), "Item: " + itemName(o)])
        : []
    )
    .concat(
      regRule(ST, "fangs") && C.parts.some(p => p.n === "Head")
        ? [["Mouth (Fangs)", "Mouth (Fangs)" + (C.hpOf("Head") <= 0 ? " (0 HP)" : "")]]
        : []
    )
    .concat(
      hasHair(ST) && (hairActs(ST) || ST.bound.Hair) ? [["Hair", "Hair" + (ST.bound.Hair ? " (bound)" : "")]] : []
    );
  const weapons = ST.items
    .filter(i => i.eq && !i.dropped && itemIs(i, "weapon") && heldReady(i))
    .map(i => [i.id, (i.label || "Weapon") + " · " + (tierOf(BYKEY[i.key], i, 1) || ["?"])[0]]);
  const rtype = R.type;
  const isRoll = ROLLS.includes(rtype);
  const ts = curTraitSpell();
  const noRoll = (ts && !ts.key) || (rtype.startsWith("SPELL:") && R.spMode === "Charge");
  const autoD = swiftOn()
    ? d.EVA || 0
    : rtype === "SHD"
      ? 100
      : rtype === "CHA"
        ? chaDice()
        : rtype.startsWith("SPELL")
          ? d.ATT
          : ts
            ? ts.key
              ? d[ts.key]
              : 0
            : rtype === "CUSTOM"
              ? 100
              : swiftOn()
                ? d.EVA || 0
                : d[rtype] || 0;
  const pend = (ST.incoming || []).length;
  if (pend && auto("openOnIncoming")) openSec(ST, "s2");
  let h =
    renderIncoming() +
    (ST.prompts.length ? `<div class="card prompts" style="margin-bottom:12px">${renderPrompts()}</div>` : "") +
    abilitiesHTML() +
    `<div class="grid g2">`;
  // Combat Roll card: compact, rarely used fields under "More"
  const tgtZone = `${R.vs && tabOf(R.vs) ? "" : `<div><label>Target</label>${sel("roll.target", TARGETS, R.target)}</div>`}<div><label>Zone</label>${sel("roll.zone2", ZONES, R.zone2 || "")}</div>`;
  const spellBits = `${
    rtype.startsWith("SPELL:")
      ? `<div><label>Spell type</label>${sel(
          "roll.spType",
          [
            ["Single", "Single-Target"],
            ["AOE", "AOE"],
            ["Omni", "Omni"]
          ],
          R.spType || "Single"
        )}</div><div><label>Casting mode</label>${sel(
          "roll.spMode",
          Object.keys(PK_MODES).map(k => [k, k + " (" + PK_MODES[k][0] + ")"]),
          R.spMode || "Normal"
        )}</div>${spellForms(ST).length ? `<div><label>Cast as</label>${sel("roll.spForm", [["", "Combat Spell"]].concat(spellForms(ST).map(n => [n, n])), spellFormOn(ST) ? R.spForm : "")}</div>` : ""}`
      : ""
  }${ts ? tsControls(ts) : ""}${peUseCtl()}${rtype === "ATT" ? `<div><label>Weapon</label>${sel("roll.weapon", [["", "Unarmed / all EPD"]].concat(weapons), R.weapon)}</div>` : ""}${(() => {
    const w = swiftWhyNot();
    if (w === "n/a") return "";
    return w
      ? `<div class="shrink"><label>&nbsp;</label><label class="inline muted" title="${esc(w)}"><input type="checkbox" disabled>Swift Form: use Evasion (${esc(w)})</label></div>`
      : `<div class="shrink"><label>&nbsp;</label>${chk("roll.swift", R.swift !== false, "Swift Form: use Evasion")}</div>`;
  })()}${(() => {
    const sr = curSR();
    const k =
      sr && !sr.spell
        ? srKey(sr)
        : ROLLS.includes(rtype)
          ? rtype
          : rtype.startsWith("SPELL")
            ? "ATT"
            : ts
              ? ts.key
              : null;
    let x = sr ? srControls(sr) : "";
    if (k) x += imbueControls(k) + physStatusUI(k);
    const phys = ["ATT", "GRA", "LEW", "VIO"].includes(k);
    const tg = (l, b, v) => `<div class="shrink"><label>&nbsp;</label>${chk(b, v, l)}</div>`;
    if (phys && regRule(ST, "feint")) x += tg("Feint (roll twice, keep higher)", "roll.feint", R.feint);
    if (k && OFFR.includes(k) && regRule(ST, "charge")) x += tg("Charge! (move Near first)", "roll.charge", R.charge);
    if (k === "ATT" && regRule(ST, "trickShot")) x += tg("Trick Shot (they must roll under)", "roll.trick", R.trick);
    if (rtype.startsWith("SPELL:") && R.spMode === "Rapid" && regRule(ST, "rapidFire"))
      x += tg("Rapid Fire (cast twice, 1 AP)", "roll.rapidFire", R.rapidFire);
    return x;
  })()}${regRule(ST, "assassin") && (rtype === "ATT" || rtype.startsWith("SPELL:")) ? `<div class="shrink"><label>&nbsp;</label>${chk("roll.assassin", R.assassin, "Assassin ×2 (after stealth / teleport)")}</div>` : ""}${
    (rtype.startsWith("SPELL") || rtype.startsWith("TSPELL") || rtype === "BAR") &&
    Object.values(PAY_SRC).some(n => hasName(ST, n))
      ? `<div><label>Pay Mana with</label>${sel(
          "ui.payWith",
          [["MM", "Mana"]].concat(
            Object.entries(PAY_SRC)
              .filter(([, n]) => hasName(ST, n))
              .map(([k, n]) => [k, k + " (" + n + ")"])
          ),
          payWith()
        )}</div>`
      : ""
  }${(() => {
    const ts2 = rtype.startsWith("TSPELL") ? curTraitSpell() : null,
      nm = ts2 && ts2.name;
    let x = "";
    if (nm === "Polarity Charge")
      x += `<div><label>Charge</label>${sel(
        "roll.polSign",
        [
          ["+", "Positive (+)"],
          ["-", "Negative (−)"]
        ],
        R.polSign || "+"
      )}</div>`;
    if (nm === "Inter-Dimensional Storage")
      x += `<div><label>Item</label>${sel("roll.srItem", [["", "— choose —"]].concat(ST.items.map(o => [o.id, (o.label || BYKEY[o.key].n) + (o.stored ? " (stored)" : "")])), R.srItem || "")}</div>`;
    x += moreRollUI(rtype, ts2, R);
    if ((rtype.startsWith("SPELL") || rtype.startsWith("TSPELL")) && womanhoodOK())
      x += `<div class="shrink"><label>&nbsp;</label>${chk("roll.womb", R.womb, "Cast with the Womb (Womanhood)")}</div>`;
    if ((rtype === "LEW" || rtype === "VIO") && regRule(ST, "gentle"))
      x += `<div class="shrink"><label>&nbsp;</label>${chk("roll.gentle", R.gentle, "Gentle (PP only, no roll)")}</div>`;
    return x;
  })()}`;
  const fxPick =
    ts && (ts.name === "Empower" || ts.name === "Depower")
      ? `<div><label>${esc(ts.name)} roll</label>${sel(
          "roll.fxRoll",
          OFFR.map(r => [r, RNAME[r]]),
          R.fxRoll || "ATT"
        )}</div>${regRule(ST, "secondFxRoll") ? `<div><label>Second roll</label>${sel("roll.fxRoll2", [["", "—"]].concat(OFFR.map(r => [r, RNAME[r]])), R.fxRoll2 || "")}</div>` : ""}`
      : "";
  const fxBlk = ts ? fxCastBlock(ts) : "";
  const notes = `${fxPick ? `<div class="row" style="margin-top:6px">${fxPick}</div>` : ""}${fxBlk ? `<div class="small badline" style="margin-top:6px">✕ ${esc(fxBlk)}</div>` : ""}${fxFlag(ST, "noSpells") && (ts || rtype.startsWith("SPELL")) ? `<div class="small badline">✕ Anti-Magic: no Spells</div>` : ""}${R.counter && R.vs === R.counter.vs ? `<div class="small warnline" style="margin-top:6px">${R.counter.kind === "parry" ? `Parry counter vs ${esc(tabName(tabOf(R.vs) || { id: {} }))}: no AP; they can defend against it.` : `Counter Dodge vs ${esc(tabName(tabOf(R.vs) || { id: {} }))}: no AP, undodgeable, hits automatically unless they have ${esc(DTF)}.`} <button class="sm" data-a="counterCancel">Cancel counter</button></div>` : ""}${ts ? `<div class="small muted" style="margin-top:4px">${esc(ts.e.meta || "")} · effect from the rule text (no automatic damage)</div>` : ""}`;
  const diceRow = `<div><label>Dice (auto)</label><input value="${autoD ? "d" + autoD : "disabled"}" disabled></div>
   <div><label>${chk("roll.override", R.override, "Override dice")}</label>${num("roll.ovr", R.ovr)}</div>
   ${ST.id.type !== "Enemy" ? `<div><label>Corruption to spend (${ST.cur.corrSpent}/${Math.abs(C.corr)} used)</label>${num("roll.corr", R.corr)}</div>` : ""}
   <div><label>Situational ±</label>${num("roll.sit", R.sit)}</div>`;
  const rollBtn = `<div class="flex" style="margin-top:10px">${noRoll ? `<button class="alt rollwide" data-a="rollCombat" title="No roll needed: spends the cost and applies the effect">Cast</button>` : `<button class="alt rollwide" data-a="rollCombat" data-tip="${tip(combatPreview())}">Roll${autoD ? " d" + autoD : ""}</button>`}${rollCostPreview()}${d.disabled.has(rtype) ? `<span class="badline">${RNAME[rtype]} is disabled by a status effect.</span>` : ""}${R.part === "Cock" && (rtype === "VIO" || rtype === "LEW") && cockCovered ? `<span class="warnline">The Cock must be Exposed to Lewd or Violate with it.</span>` : ""}${R.part === "Cock" && !hasCock ? `<span class="warnline">This character has no Cock.</span>` : ""}${rtype === "EVA" && !d.EVA ? `<span class="badline">Evasion disabled (${esc(d.why.bound || "")})</span>` : ""}</div>`;
  const result = `<div class="flex" style="margin-top:10px;align-items:stretch"><div class="result copyable" data-a="copyRoll" data-k="C" title="Click to copy a summary of this roll">${R.lastC ? R.lastC.total : "–"}</div><div class="calc" style="flex:1">${R.lastC ? esc(R.lastC.calc) : "Roll to see the breakdown."}</div></div>`;
  const typeRow = `<div class="row"><div><label>Roll type</label>${sel("roll.type", rollTypeOptions(), rtype)}</div>
   <div><label>Using body part</label>${sel("roll.part", usingParts, R.part)}</div></div>${(() => {
     const w = partActWarn(ST, R.part, R.type);
     return w ? `<div class="warnline">${esc(w)} (Body Part Actions).</div>` : "";
   })()}`;
  h += `<div class="card" data-j="roll"><h4>Combat Roll <span class="r tiny muted">hover Roll for the breakdown</span></h4>${typeRow}${spellBits ? `<div class="row" style="margin-top:8px">${spellBits}</div>` : ""}${notes}${vsControls()}${rollBtn}${result}
   <details class="more" data-a="rollMore" ${ST.ui.rollMore ? "open" : ""}><summary>More ▾ <span class="muted">target · zone · dice override · corruption · situational</span></summary><div class="row" style="margin-top:6px">${tgtZone}</div><div class="row" style="margin-top:6px">${diceRow}</div></details></div>`;
  // sensitivity
  const zone = R.zone || "P";
  const cp = clothPenaltyFor(C, zone);
  const hole = holeFor(zone);
  const stg = hole ? ST.pen[hole] : 0;
  const pm = hole === "Nipples" ? NIP_PEN_MULT[stg] : PEN_MULT[stg];
  const zoneOpts = [
    ["NE", "Non-Erotic"],
    ["O", "Oral"],
    ["B", "Breasts"],
    ["N", "Nipples"],
    ["A", "Ass"],
    ["P", "Pussy"],
    ["CT", "Clit"],
    ["CK", "Cock"]
  ];
  if (C.parts.some(p => /Tail/.test(p.n))) zoneOpts.push(["TAIL", "Tail"]);
  if (C.parts.some(p => p.n === "Ears")) zoneOpts.push(["EARS", "Ears"]);
  if (C.parts.some(p => p.n === "Snake Body")) zoneOpts.push(["SNAKE", "Snake Body"]);
  if (C.parts.some(p => /Tentacle/.test(p.n))) zoneOpts.push(["TENT", "Tentacle"]);
  h +=
    `<details class="card sensfold" data-a="sensOpen" ${ST.ui.sensOpen ? "open" : ""}><summary><b>Sensitivity Roll</b> <span class="muted small">${esc(ZONENAME[zone] || zone)}${stg ? " · Stage " + stg : ""} · d${C.dice.SEN}</span></summary>` +
    `
   <div class="row"><div><label>Target zone</label>${sel("roll.zone", zoneOpts, zone)}</div><div><label>Source</label>${sel("roll.src", ["Lewd", "Violate", "Other / forced"], R.src)}</div>
   <div><label>Clothing on zone</label>${sel(
     "roll.cloth",
     [
       ["auto", "Auto: " + cp.txt + (cp.v ? " (" + cp.v + ")" : "")],
       ["0", "Exposed (0)"],
       ["-4", "Underwear (−4)"],
       ["-6", "Outerwear (−6)"],
       ["-10", "Overwear (−10)"]
     ],
     R.cloth
   )}</div></div>
   <div class="row" style="margin-top:8px"><div><label>Dice (auto)</label><input value="d${d.SEN}" disabled></div>
   <div><label>Penetration ×</label><input value="${hole ? "×" + pm + " (" + hole + " Stage " + stg + ")" : "—"}" disabled></div>
   <div><label>PP multiplier</label>${num("roll.ppMult", R.ppMult, "", "step=0.5")}</div><div><label>Situational ±</label>${num("roll.sit2", R.sit2)}</div>
   <div><label>${chk("roll.sovr", R.sovr, "Override dice")}</label>${num("roll.sovrD", R.sovrD)}</div></div>
   <div class="small" style="margin-top:8px">Applied automatically: ${
     ["sensPP", "sensMana", "sensDmg", "sensTemp"]
       .filter(auto)
       .map(
         k => ({ sensPP: "PP", sensMana: "Mana loss", sensDmg: "Main Body damage", sensTemp: "temporary penalties" })[k]
       )
       .join(", ") || "nothing"
   } <button class="sm" data-a="autoOpen">Automation settings…</button></div>
   ${cp.armor && R.cloth === "auto" && R.src === "Lewd" ? `<div class="warnline">Armor covers this zone: Lewd has no effect.</div>` : ""}
   ${(() => {
     const pp = ST.cur.pp;
     let need = null,
       lab = "";
     if (zone === "N") {
       need = C.flags.nipT ?? 150;
       lab = "Nipples";
     }
     if (zone === "CT") {
       need = C.flags.clitT ?? 150;
       lab = "Clit";
     }
     if (zone === "CK" && R.src === "Violate") {
       need = 150;
       lab = "Cock (Violate)";
     }
     return need !== null && pp < need
       ? `<div class="warnline">${lab} is targetable from ${need} PP (now ${pp}).</div>`
       : "";
   })()}
   <div class="flex" style="margin-top:10px"><button class="alt" data-a="rollSens" data-tip="${tip(sensPreview())}">Roll Sensitivity</button><button class="primary" data-a="climax">Climax (PP −800)</button><button class="sm" data-a="masturbate" title="1 AP in battle: a Lewd Roll on this zone (not under Armor); no Sensitivity Roll unless forced">Masturbate</button>${exposeButtons()}<span class="small muted">Sensitivity rolls this turn: ${ST.cur.sensThisTurn}${ST.cur.sensThisTurn >= 2 ? " · Neutral Actions disabled if a result ≥26" : ""}${ST.cur.sensThisTurn >= 4 ? " · Offensive Actions disabled if a result ≥51" : ""}</span></div>
   <div class="flex" style="margin-top:10px;align-items:stretch"><div class="result copyable" data-a="copyRoll" data-k="S" title="Click to copy a summary of this roll">${R.lastS ? R.lastS.total : "–"}</div><div class="calc" style="flex:1">${R.lastS ? esc(R.lastS.calc) : "Roll to see the result, PP, Mana loss and damage."}</div></div>
   </details></div>`;
  // log
  h += `<details class="card" style="margin-top:12px" ${(layoutOn() ? ST.ui.logOpenSplit === true : ST.ui.logOpen1 === true) ? "open" : ""} data-a="logToggle"><summary style="cursor:pointer;font-weight:700;display:flex;align-items:center;gap:8px">Roll log <span class="small muted">(${ST.log.length})</span><span style="margin-left:auto" class="flex"><button class="sm" data-a="exportLog" title="This character's log">Export</button><button class="sm" data-a="clOpen" title="Every character's log in one file, in the order things happened">Combat log (all)</button><button class="sm danger" data-a="clearLog">Clear log</button></span></summary>
   <div style="margin-top:8px;max-height:420px;overflow:auto">${ST.log.map((l, li) => `<div class="logrow copyable ${l.cls || ""}" data-a="copyLog" data-i="${li}" style="border-left:3px solid ${sideColor(sideOf(logActor(ST, l)))};padding-left:6px" title="Click to copy${l.code ? " (with its import code)" : ""}">${rtChip(l)}<b>${esc(l.title)}</b>${l.code ? ' <span class="chip">code</span>' : ""} ${esc(l.body || "")} <span class="muted">· Turn ${l.turn}</span>${l.mods ? `<div class="mods">${esc(l.mods)}</div>` : ""}</div>`).join("") || '<div class="muted small">No rolls yet.</div>'}</div></details>`;
  return sec(
    "s2",
    "2 · Actions and Reactions",
    (pend ? "⚔ " + pend + " incoming roll" + (pend > 1 ? "s" : "") + " · " : "") +
      (ST.prompts.length ? ST.prompts.length + " prompt" + (ST.prompts.length > 1 ? "s" : "") + " · " : "") +
      "combat & sensitivity rolls with a log",
    h
  );
}
function renderPrompts() {
  return ST.prompts
    .map(
      p =>
        `<div class="prompt"><b>⚠ ${esc(p.title)}:</b> ${esc(p.text)}<div class="flex" style="margin-top:6px">${p.btns.map((b, i) => `<button class="sm ${b.cls || ""}" data-a="promptBtn" data-id="${p.id}" data-i="${i}">${esc(b.label)}</button>`).join("")}<button class="sm" data-a="promptDismiss" data-id="${p.id}">Dismiss</button></div></div>`
    )
    .join("");
}
// expose one's own Breasts, Ass or Genitalia (or cover them again): 1 AP in battle (Base Mechanics, Covered & Exposed)
function exposeButtons() {
  return [
    ["Chest", "Breasts"],
    ["Ass", "Ass"],
    ["Genitalia", "Genitalia"]
  ]
    .map(([cp, lab]) => {
      const L = (ST.clothes || []).filter(c => c.eq !== false && c.parts && c.parts[cp] && c.layer !== "Armor");
      if (!L.length) return "";
      const shown = L.every(c => c.parts[cp].disp);
      return `<button class="sm" data-a="exposeSelf" data-p="${cp}" data-v="${shown ? 0 : 1}">${shown ? "Cover" : "Expose"} ${lab}</button>`;
    })
    .join("");
}
function holeFor(z) {
  return z === "P"
    ? "Pussy"
    : z === "A"
      ? "Ass"
      : z === "O"
        ? "Oral"
        : z === "CK"
          ? "Cock"
          : z === "N" && regRule(ST, "nipplePen")
            ? "Nipples"
            : null;
}
function chaDice() {
  const o = ST.chars.find(o => BYKEY[o.key] && BYKEY[o.key].n === "Chastity Barrier");
  const f = o ? o.fails | 0 : 0;
  return [100, 75, 50, 25, 10][f] || 0;
}

// ======================= S3 COMBAT DASHBOARD =======================
function renderS3() {
  const s = C.stats,
    d = C.dice;
  let h = resStrip();
  // body parts
  let pool = C.totalHPmax,
    allocated = C.parts.reduce((a, p) => a + (ST.hpMax[p.n] ?? p.def), 0);
  const hpTotal = C.stats.HP + C.parts.filter(p => p.src).reduce((a, p) => a + p.def, 0);
  h += `<div class="grid g2"><div class="card" data-j="hp"><h4>Body Parts: HP & Binding <span class="r small ${allocated === hpTotal ? "muted" : "warnline"}">Allocated ${allocated} / ${statSpan("HP", hpTotal)} HP${allocated !== hpTotal ? " (edit the max column)" : ""}</span></h4><div class="tw"><table>
   <tr><th>Part</th><th class="num">HP</th><th class="num">Max</th><th style="width:18%"></th><th>Bound <span class="tiny muted">· Roll Str.</span></th><th>Opp. pen.</th></tr>
   ${C.parts
     .map(p => {
       const mx = C.maxOf(p.n),
         cu = C.hpOf(p.n);
       return `<tr><td>${esc(p.n)}${p.src ? ` <span class="chip">${esc(p.src)}</span>` : ""}${C.cyber.parts.has(p.n) ? ` <span class="chip" title="Cybernetic: damage halved (not Sensitivity), not restored by rests or healing">⚙ cyber</span>` : ""}</td><td class="num">${num("hp." + p.n, cu, "s")}</td><td class="num">${num("hpMax." + p.n, ST.hpMax[p.n] ?? p.def, "s")}</td><td>${bar(cu, mx, "hp")}</td><td>${p.n === "Main Body" ? "—" : chk("bound." + p.n, ST.bound[p.n], "")}${ST.bound[p.n] ? '<span class="bound">bound</span>' : ""}${peActive()
         .filter(r => r.part === p.n && BYKEY[r.key].s === "Restraints")
         .map(
           r =>
             `<span class="chip" title="Restraint, Roll Strength ${r.str | 0}">${esc(BYKEY[r.key].n)} ${r.str | 0}</span>`
         )
         .join(
           ""
         )}${ST.bound[p.n] ? `<div class="flex" style="gap:4px;margin-top:2px">${num("boundStr." + p.n, (ST.boundStr || {})[p.n] ?? "", "s", 'placeholder="str" style="width:52px" title="Bound Roll Strength: Escape Rolls for this limb must reach this"')}<button class="sm" data-a="escBound" data-p="${esc(p.n)}" title="Escape Roll for this limb">Escape</button></div>` : ""}</td><td>${p.pen || "—"}</td></tr>`;
     })
     .join("")}
   </table></div><div class="flex small" style="margin-top:6px">Damage: ${sel(
     "",
     C.parts.map(p => p.n),
     "Main Body",
     'id="dmgPart" style="width:auto"'
   )}<input type="number" class="n s" id="dmgAmt" placeholder="dmg"><button class="sm" data-a="damagePart">Apply</button><button class="sm" data-a="healPart">Heal</button>${C.stats.DNEG ? `<span class="muted">Damage Negation d${C.stats.DNEG}</span><button class="sm" data-a="rollDN">Roll DN</button>` : ""}</div>
   ${hasHair(ST) ? `<div class="small" style="margin-top:6px">${chk("bound.Hair", ST.bound.Hair, "Hair Bound")}${ST.bound.Hair && ST.boundStr && ST.boundStr.Hair ? ` <span class="muted">· Bound Roll Strength ${ST.boundStr.Hair}${ST.boundBy && ST.boundBy.Hair ? " (by " + esc(ST.boundBy.Hair.name) + ")" : ""}</span>` : ""}</div>` : ""}${boundCalcHTML()}${zeroHpNotes()}</div>`;
  // penetration + status/temps
  h += `<div class="card"><h4>Penetration <span class="r small"><label class="inline" title="The character's limit: penetration never goes past this stage">Max stage ${sel(
    "penMax",
    [6, 5, 4, 3, 2, 1].map(n => [n, "Stage " + n]),
    ST.penMax ?? 6,
    'style="width:auto"'
  )}</label></span></h4><div class="tw"><table><tr><th>Hole</th><th>Stage</th><th>Description</th><th>×</th></tr>
   ${Object.keys(ST.pen)
     .filter(k => k !== "Nipples" || regRule(ST, "nipplePen"))
     .filter(k => !(k === "Cock" && ST.id.genitals === "Pussy") && !(k === "Pussy" && ST.id.genitals === "Cock"))
     .map(
       k =>
         `<tr class="${ST.pen[k] ? "hl" : ""}"><td>${k}</td><td>${sel(
           "pen." + k,
           [0, 1, 2, 3, 4, 5, 6].filter(n => n <= (ST.penMax ?? 6)).map(n => [n, n ? "Stage " + n : "—"]),
           ST.pen[k],
           'style="width:auto"'
         )}</td><td class="small">${esc((PEN_DESC[k] || [])[ST.pen[k]] || "")}</td><td><b>×${(k === "Nipples" ? NIP_PEN_MULT : PEN_MULT)[ST.pen[k]]}</b></td></tr>`
     )
     .join("")}</table></div>
   ${holdsHTML()}<div class="small muted" style="margin-top:4px">Stage 5+: Struggle no longer possible. Each extra Cock/Tentacle in the same hole: −20 Violate per Cock/Tentacle.</div>${peAppliedHTML()}</div></div>`;
  // Trackers and Items side by side (each takes half the width even when the other is missing; one column when narrow)
  {
    const pair = [trackersHTML(), itemsDashHTML()].filter(Boolean);
    if (pair.length) h += `<div class="grid g2f dashpair">${pair.join("")}</div>`;
  }
  h += renderStatusPanel();
  h += renderClothing();
  // dice & damage
  const dw = C.dice.why;
  const refAt = h.length;
  h += `<div class="grid g2" style="margin-top:12px"><div class="card"><h4>Dice Sizes (automatic)</h4><div class="tw"><table><tr><th>Roll</th><th>Dice</th></tr>
   ${["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "STR", "RES"].map(r => `<tr class="${d.disabled.has(r) ? "hl" : ""}"><td>${RNAME[r]}</td><td><b>${d.disabled.has(r) || !d[r] ? "Disabled" : "d" + d[r]}</b>${r === "EVA" && d.EVAraw ? ` <span class="muted small">(from d${d.EVAraw})</span>` : ""}</td></tr>`).join("")}
   <tr><td>Sensitivity</td><td><b>d${d.SEN}</b></td></tr>${d.BAR ? `<tr><td>Mana Barrier</td><td><b>d${d.BAR}</b></td></tr>` : ""}${regRule(ST, "chastityBarrier") ? `<tr><td>Chastity Barrier</td><td><b>${chaDice() ? "d" + chaDice() : "Destroyed"}</b></td></tr>` : ""}</table></div>
   <div class="small muted" style="margin-top:6px">${Object.values(dw).map(esc).join("<br>")}</div></div>`;
  const pdF = C.pdFactor;
  h += `<div class="card"><h4>Damage</h4><div class="tw"><table><tr><th>Type</th><th class="num">Value</th><th class="num">× / ÷</th><th class="num">Total</th></tr>
   <tr><td>Base Physical (BPD)</td><td class="num">${statSpan("BPD", s.BPD)}</td><td class="num">${modFactorSpan(pdF, C.pdList, "Physical damage multipliers")}</td><td class="num"><b>${fl(s.BPD * pdF)}</b></td></tr>
   <tr><td>Extra Physical (EPD)</td><td class="num">${statSpan("EPD", s.EPD)}</td><td class="num">${factorTxt(pdF)}</td><td class="num"><b>${fl(s.EPD * pdF)}</b></td></tr>
   <tr><td>Physical Attack (BPD+EPD)</td><td></td><td></td><td class="num"><b>${fl((s.BPD + s.EPD) * pdF)}</b></td></tr>
   <tr><td>Spell Damage bonus (SD)</td><td class="num">${statSpan("SD", s.SD)}</td><td></td><td></td></tr>
   ${C.spell.map(x => `<tr><td>Combat Spell · ${x.tier}${x.pens >= 2 ? " (×2)" : ""}${x.cheap ? " · ½ Mana" : ""}</td><td class="num">${x.base}</td><td></td><td class="num"><b>${x.dmg}</b></td></tr>`).join("") || `<tr><td colspan="4" class="muted small">No Combat Spells (requires Polemokinesis).</td></tr>`}
   </table></div>${dmgManualHTML()}${C.stats.DNEG ? `<div class="small">Damage Negation dice: d${C.stats.DNEG}</div>` : ""}${[
     ["PDN", "Physical Damage Negation"],
     ["SDN", "Spell Damage Negation"],
     ["PDR", "Extra Physical Damage received"],
     ["SDR", "Extra Spell Damage received"]
   ]
     .filter(([k]) => C.stats[k])
     .map(([k, l]) => `<div class="small">${l}: ${statSpan(k, (C.stats[k] > 0 ? "+" : "") + C.stats[k])}</div>`)
     .join("")}</div></div>`;
  // roll modifiers
  h += `<div class="grid g2" style="margin-top:12px"><div class="card"><h4>Roll Modifiers <span class="r small muted">hover a total for its sources</span></h4><div class="tw"><table><tr><th>Roll</th><th class="num">Auto</th><th class="num">Manual</th><th class="num">× / ÷</th><th class="num">Total</th></tr>
   ${ROLLS.filter(r => r !== "BAR" || C.dice.BAR)
     .map(r => {
       const R = C.rolls[r];
       const man = +(ST.manual[r] || 0);
       return `<tr><td>${RNAME[r]} [${r}]</td><td class="num">${sgn(R.add - man)}</td><td class="num">${num("manual." + r, ST.manual[r] || 0, "s")}</td><td class="num">${modFactorSpan(
         R.factor,
         R.list.filter(c => c.op !== "+"),
         RNAME[r] + " multipliers"
       )}</td><td class="num">${modSpan(
         R.add,
         R.list.filter(c => c.op === "+"),
         RNAME[r]
       )}</td></tr>`;
     })
     .join("")}
   </table></div>${zoneModsHTML(false)}</div>`;
  h += `<div class="card"><h4>Sensitivity Modifiers <span class="r small muted">higher = more sensitive</span></h4><div class="tw"><table><tr><th>Zone</th><th>Clothing</th><th class="num">Auto</th><th class="num">Manual</th><th class="num">× / ÷</th><th class="num">Total</th><th class="num">PP ×</th></tr>
   ${SENZ.filter(([k]) => {
     if (k === "SEN_TAIL") return C.parts.some(p => /Tail/.test(p.n));
     if (k === "SEN_EARS") return C.parts.some(p => p.n === "Ears");
     if (k === "SEN_SNAKE") return C.parts.some(p => p.n === "Snake Body");
     if (k === "SEN_TENT") return C.parts.some(p => /Tentacle/.test(p.n));
     if (k === "SEN_CK") return ST.id.genitals !== "Pussy" && ST.id.genitals !== "None";
     if (k === "SEN_P" || k === "SEN_CT") return ST.id.genitals !== "Cock" && ST.id.genitals !== "None";
     return true;
   })
     .map(([k, z, nm]) => {
       const R = C.sen[k];
       const man = +(ST.manual[k] || 0);
       const tot = k === "SEN" ? R.add : R.add + C.sen.SEN.add;
       const ppz = C.pp[z];
       return `<tr><td>${nm} [${k.replace("_", "-")}]</td><td>${zoneCoverChip(z)}</td><td class="num">${sgn(R.add - man)}</td><td class="num">${num("manual." + k, ST.manual[k] || 0, "s")}</td><td class="num">${modFactorSpan(
         k === "SEN" ? R.factor : C.sen.SEN.factor,
         (k === "SEN" ? R.list : C.sen.SEN.list).filter(c => c.op !== "+"),
         "Sensitivity multipliers"
       )}</td><td class="num">${modSpan(tot, (k === "SEN" ? [] : C.sen.SEN.list.filter(c => c.op === "+")).concat(R.list.filter(c => c.op === "+")), nm + " Sensitivity", { invert: true })}</td><td class="num">${ppz ? modFactorSpan(ppz.f, ppz.list, "Pleasure multipliers") : "—"}</td></tr>`;
     })
     .join("")}
   </table></div><div class="small muted" style="margin-top:6px">Zone totals include the All [SEN] modifier. Clothing penalties are added at roll time from the zone's outermost intact layer.</div></div></div>`;
  h = h.slice(0, refAt) + refTabs(h.slice(refAt));
  return sec("s3", "3 · Combat Dashboard", "stats, HP, binding, status & temporary effects, clothing, modifiers", h);
}
function modFactorSpan(f, list, title) {
  const id = tip(srcTable(list, title));
  return `<span class="mod ${f > 1 ? "pos" : f < 1 ? "neg" : "zero"}" data-tip="${id}">${factorTxt(f)}</span>`;
}
function zoneModsHTML() {
  const z = C.zoneMods.filter(m => !m.id.startsWith("PP_"));
  if (!z.length) return "";
  return `<div class="small" style="margin-top:8px"><b class="muted">Situational (zone-specific) modifiers</b> · applied when the roll's zone matches:<br>${z
    .map(m => {
      const [k, zz] = m.id.split("@");
      const f = factorOf(m.mul, m.div);
      return `<span class="chip cond" data-tip="${tip(srcTable(m.list, keyLabel(k, zz)))}">${esc(keyLabel(k, zz))} ${m.add ? sgn(m.add) : ""}${f !== 1 ? " " + factorTxt(f) : ""}</span>`;
    })
    .join("")}</div>`;
}
function zeroHpNotes() {
  const n = [];
  if (C.parts.some(p => p.n === "Head") && C.hpOf("Head") <= 0)
    n.push("Head 0 HP: −20 to Offensive, Evasion, Escape, Struggle and Resistance.");
  const mb = C.parts.find(p => p.n === "Main Body");
  if (mb && C.hpOf("Main Body") <= 0)
    n.push(
      ST.id.type === "Heroine"
        ? "Main Body 0 HP: all PP gained is doubled; Defeated at 1000 PP or on Ejaculation."
        : "Main Body 0 HP: Defeated."
    );
  C.parts
    .filter(p => /Arm/.test(p.n) && C.hpOf(p.n) <= 0)
    .forEach(p => n.push(p.n + " 0 HP: its Offensive rolls are halved."));
  if (C.parts.some(p => /Leg/.test(p.n) && C.hpOf(p.n) <= 0)) n.push("A Leg is at 0 HP: Evasion halved.");
  C.parts.filter(p => p.src && C.hpOf(p.n) <= 0).forEach(p => n.push(p.n + " 0 HP: its actions are disabled."));
  return n.length ? `<div class="note">${n.map(esc).join("<br>")}</div>` : "";
}

function renderStatusPanel() {
  const opts = [["", "+ Add status effect…"]];
  const groups = {};
  Object.keys(STATUS).forEach(n => {
    (groups[STATUS[n].t] = groups[STATUS[n].t] || []).push(n);
  });
  let o = `<option value="">+ Add status effect…</option>`;
  for (const g in groups)
    o += `<optgroup label="${esc(g)}">${groups[g].map(n => `<option value="${esc(n)}">${esc(n)}${STATUS[n].turns ? " · " + STATUS[n].turns + "t" : ""}</option>`).join("")}</optgroup>`;
  const rows = [];
  ST.status.forEach((s, i) => {
    const d = STATUS[s.name] || {};
    rows.push(
      `<tr><td><b>${esc(s.name)}</b><div class="tiny muted">${esc(d.t || "Status")}</div></td><td class="small">${esc(d.d || "")}${d.m ? "<br>" + chipsFor(d.m) : ""}</td><td>${s.turns == null ? "until removed" : num(`status.${i}.turns`, s.turns, "s") + " turns"}</td><td>${regRule(ST, "shakeOff") ? `<button class="sm alt" data-a="shakeOff" data-i="${i}" title="Shake It Off: remove for 2 AP">Shake off</button>` : ""}<button class="sm danger" data-a="rmStatus" data-i="${i}">✕</button></td></tr>`
    );
  });
  ST.temps.forEach((t, i) => {
    rows.push(
      `<tr class="${t.sus ? "fxsus" : ""}"><td><b>${esc(t.name)}</b><div class="tiny muted">${esc(t.src || "Temporary")}</div></td><td>${fxDetail(t)}</td><td>${fxDuration(t, i)}</td><td>${fxButtons(t, i)}</td></tr>`
    );
  });
  const keys = [
    ["ATT", "Attack"],
    ["GRA", "Grapple"],
    ["LEW", "Lewd"],
    ["CUR", "Curse"],
    ["VIO", "Violate"],
    ["EVA", "Evasion"],
    ["ESC", "Escape"],
    ["STR", "Struggle"],
    ["RES", "Resistance"],
    ["OFF", "All Offensive"],
    ["REACT", "All Reactionary"],
    ["C5", "ATT/EVA/RES/ESC/STR"]
  ].concat(
    SENZ.map(z => [z[0], z[2]]),
    [
      ["BPD", "Base Physical Dmg"],
      ["EPD", "Extra Physical Dmg"],
      ["SD", "Spell Damage"],
      ["MR", "Mana Recovery"],
      ["AP", "AP"],
      ["SP", "Max SP"],
      ["WC", "WC"]
    ]
  );
  return `<div class="card" style="margin-top:12px" data-j="status"><h4>Effects <span class="tiny muted" style="text-transform:none;letter-spacing:0">statuses, buffs, debuffs &amp; Spells</span><span class="r">${sel("", [], "", 'id="addStatusSel" style="width:auto" data-a="addStatus" data-ev="change"').replace("</select>", o + "</select>")}</span></h4>
   <div class="tw"><table><tr><th>Effect</th><th>Details / modifiers</th><th>Duration</th><th></th></tr>${rows.join("") || `<tr><td colspan="4" class="muted small">No active effects. Statuses, Sensitivity results, Spells cast on this character and manual effects appear here.</td></tr>`}</table></div>${sustainingHTML()}
   <div class="row" style="margin-top:8px"><div><label>Manual effect name</label><input id="tName" placeholder="e.g. Conserve bonus"></div><div><label>Applies to</label>${sel("", keys, "EVA", 'id="tKey"')}</div><div><label>Value</label><input type="number" class="n" id="tVal" value="0"></div><div><label>Turns (blank = until removed)</label><input type="number" class="n" id="tTurns" value="1"></div><div class="shrink"><label>&nbsp;</label><label class="inline"><input type="checkbox" id="tNext">next roll only</label></div><div class="shrink"><button data-a="addTemp">Add</button></div></div></div>`;
}

// ======================= S4 PLEASURE =======================
function renderS4() {
  const last = ST.roll.lastS;
  const lb = last ? band(last.total) : -1;
  const lz = last ? last.zone : "";
  const zones = [
    ["NE", "Non-Erotic"],
    ["O", "Oral"],
    ["A", "Ass"],
    ["B", "Breast"],
    ["N", "Nipples"],
    ["P", "Pussy"],
    ["CT", "Clit"],
    ["CK", "Cock"]
  ];
  if (C.parts.some(p => /Tail/.test(p.n))) zones.push(["TAIL", "Tail"]);
  if (C.parts.some(p => p.n === "Ears")) zones.push(["EARS", "Ears"]);
  if (C.parts.some(p => p.n === "Snake Body")) zones.push(["SNAKE", "Snake Body"]);
  if (C.parts.some(p => /Tentacle/.test(p.n))) zones.push(["TENT", "Tentacle"]);
  let h = `<div class="grid g2"><div class="card"><h4>Body Part Pleasure Table</h4><div class="tw"><table><tr><th>Zone</th><th class="num">1–10</th><th class="num">11–25</th><th class="num">26–50</th><th class="num">51–75</th><th class="num">76+</th><th class="num">PP ×</th></tr>
   ${zones.map(([z, n]) => `<tr><td>${n}</td>${PLEASURE[z].map((v, i) => `<td class="num ${z === lz && i === lb ? "hl" : ""}">${v}</td>`).join("")}<td class="num">${modFactorSpan(C.pp[z].f, C.pp[z].list, "Pleasure multipliers")}</td></tr>`).join("")}</table></div>
   <div class="small muted" style="margin-top:6px">Clit and Cock become targetable at 150 PP (characteristics may change this). The last roll's cell is highlighted. PP gain = table × PP multipliers × penetration multiplier × roll PP multiplier.</div></div>`;
  // sensitivity-derived effects
  const sensT = ST.temps.filter(t => t.fromSens);
  h += `<div class="card"><h4>Sensitivity Roll Buffs & Debuffs</h4><div class="tw"><table><tr><th>Effect</th><th>Modifier</th><th>Expires</th></tr>${sensT.map(t => `<tr><td>${esc(t.name)}</td><td>${chipsFor(t.mods)}</td><td>${t.next ? "next Sensitivity roll" : t.turns + " turn(s)"}</td></tr>`).join("") || `<tr><td colspan="3" class="muted small">None active.</td></tr>`}</table></div>
   <div class="small" style="margin-top:6px">Orgasms this battle: <b>${ST.orgasms}</b> · Sensitivity rolls this turn: <b>${ST.cur.sensThisTurn}</b></div>
   <div class="small muted">These also appear in the Status & Temporary Effects panel in the Combat Dashboard.</div></div>`;
  // ejaculation tracker
  if (ST.id.genitals === "Cock" || ST.id.genitals === "Both" || C.parts.some(p => /Tentacle/.test(p.n))) {
    const maxDelay = regRule(ST, "noEjacDelay") ? 0 : regRule(ST, "longEjacDelay") ? 6 : 3;
    h += `<div class="card"><h4>Ejaculation Tracker</h4><div class="row"><div><label>Delays used (max ${maxDelay})</label>${num("ejac.delays", ST.ejac.delays, "s")}</div><div><label>Forced Direct chance bonus %</label>${num("ejac.bonus", ST.ejac.bonus, "s")}</div><div><label>Consecutive Willing rolls</label>${num("ejac.consec", ST.ejac.consec, "s")}</div><div><label>Refractory turns left</label>${num("ejac.refractory", ST.ejac.refractory, "s")}</div></div>
     <div class="flex" style="margin-top:8px"><button class="sm" data-a="ejaculate" data-k="Forced">Forced Ejaculation</button><button class="sm" data-a="ejaculate" data-k="Willing">Willing Ejaculation</button><button class="sm" data-a="delayEjac">Delay (0 AP)</button></div>
     <div class="small muted" style="margin-top:6px">Willing chance by consecutive rolls: 1–2 top 20% · 3–4 top 40% · 5–6 top 60% · 7–8 top 80% · 9 = 100%. Ejaculation: PP −800, Refractory 1 turn per Cock/Tentacle. Willing ejaculation Mana loss to opponent: Outside −25 · Oral −50 · Ass −100 · Pussy −200.</div></div>`;
  }
  // pregnancy
  if (ST.id.genitals !== "Cock") {
    if (C.flags.noPreg && !ST.preg.stage)
      h += `<div class="card"><h4>Pregnancy</h4><div class="small muted">Can't be impregnated (infertile Womb).</div></div>`;
    else
      h += `<div class="card"><h4>Pregnancy</h4><div class="row"><div><label>Stage</label>${sel(
        "preg.stage",
        [
          [0, "Not pregnant"],
          [1, "Stage 1"],
          [2, "Stage 2"],
          [3, "Stage 3"],
          [4, "Stage 4"],
          [5, "Stage 5"],
          ["B", "After birth (5 turns)"]
        ],
        ST.preg.stage
      )}</div><div><label>Speed</label>${sel("preg.mode", ["Fast", "Slow"], ST.preg.mode)}</div><div><label>Turns pregnant</label>${num("preg.turn", ST.preg.turn, "s")}</div></div>
     ${ST.preg.stage ? `<div class="small" style="margin-top:6px">${pregText()}</div>` : `<div class="small muted" style="margin-top:6px">Impregnation resist: Resistance ≥ opponent's Lewd/Violate dice + 10 × consecutive creampies. Stages advance automatically with turns (Fast: 2 turns/stage, Slow: 20) starting 5 turns after impregnation.</div>`}</div>`;
  }
  // chart reference
  h += `<div class="card" style="grid-column:1/-1"><h4>Sensitivity Chart Reference</h4><div class="grid g3">
   <div><b class="small">General (1–50)</b><table>${GEN_CHART.map((r, i) => `<tr class="${last && last.total <= r[0] && (i === 0 || last.total > GEN_CHART[i - 1][0]) ? "hl" : ""}"><td class="num">${i ? GEN_CHART[i - 1][0] + 1 : 1}–${r[0]}</td><td>${r[1]}</td><td class="num">−${r[2]}</td><td class="small">${r[3]}</td></tr>`).join("")}</table></div>
   <div><b class="small">Pussy chart (51–100)</b><table>${PUSSY_CHART.map((r, i) => `<tr class="${last && last.total > 50 && last.total <= r[0] && (i === 0 || last.total > PUSSY_CHART[i - 1][0]) ? "hl" : ""}"><td class="num">${i ? PUSSY_CHART[i - 1][0] + 1 : 51}${r[0] < 1e8 ? "–" + r[0] : "+"}</td><td>${r[1]}</td><td class="num">−${r[2]}</td><td class="small">${r[3]}</td></tr>`).join("")}</table></div>
   <div><b class="small">Cock / Tentacle chart (51–100, PP ≥ 400)</b><table>${COCK_CHART.map((r, i) => `<tr><td class="num">${i ? COCK_CHART[i - 1][0] + 1 : 51}${r[0] < 1e8 ? "–" + r[0] : "+"}</td><td>${r[1]}</td><td class="small">${r[3]} · Mana −${r[2]} · ${r[4]}</td></tr>`).join("")}</table>
   <div class="small muted">Forced Indirect: any 51+ result not on the Cock ejaculates if the triggering roll was top 20% (−100 Mana, −15 to rolls next turn). Natural 100: Surrender (−9999 Mana). Orgasm at 1000 PP with a 61+ result: PP −800.</div></div></div></div>`;
  h += `</div>`;
  return sec("s4", "5 · Pleasure & Penetration", "pleasure table, sensitivity effects, ejaculation & pregnancy", h);
}
function pregText() {
  const P = PREG[ST.preg.stage];
  if (!P) return "";
  const a = [];
  if (P.tired) a.push("Tiredness −" + P.tired + " ATT/GRA/EVA/ESC/STR/RES");
  if (P.horm) a.push("Hormone Flood +" + P.horm + " Sensitivity");
  if (P.mr) a.push("MR −" + P.mr + "%");
  if (P.w) a.push("+" + P.w + " Weight");
  if (P.flow) a.push("Pussy Struggle −" + P.flow);
  if (P.breast) a.push("Breast/Nipple PP ×" + P.breast);
  if (ST.preg.stage >= 4 || ST.preg.stage === "B") a.push("Breasts lactate");
  if (ST.preg.stage >= 4 && ST.preg.stage !== "B")
    a.push("Baby Bump: roll d2 at turn start (1 = OK, 2 = −" + (ST.preg.stage == 5 ? 2 : 1) + " action)");
  if (ST.preg.stage == 5) a.push("Pregnancy Glow: +1 AP to opponents targeting her");
  return a.map(esc).join(" · ");
}

// ======================= ENTRY CONTROLS =======================
function entryControls(list, i, o, e) {
  let h = "";
  if (e.t && e.t.length && !(REGS[e.n] && REGS[e.n].noTierPick))
    h += `<div style="margin-top:4px">${sel(
      `${list}.${i}.tier`,
      e.t.map((t, j) => [j, t[0]]),
      o.tier | 0
    )}</div>`;
  if (e.t2 && e.t2.length)
    h += `<div style="margin-top:4px">${sel(
      `${list}.${i}.tier2`,
      e.t2.map((t, j) => [j, t[0]]),
      o.tier2 | 0
    )}</div>`;
  if (e.v) {
    const R = REGS[e.n],
      va = R && typeof R.vAuto === "function" ? R.vAuto(ST, o) : null;
    h += `<div class="small" style="margin-top:4px">${esc(e.v[0])}: ${va != null ? `<input class="n s" value="${va}" disabled> <span class="tiny muted">${esc(R.vAutoWhy ? R.vAutoWhy(ST, o) : "set by its option")}</span>` : num(`${list}.${i}.v`, o.v ?? e.v[1], "s", `min="${e.v[1]}" max="${e.v[2]}"`)}</div>`;
  }
  {
    const R = REGS[e.n];
    if (R && R.entryUI) h += R.entryUI(ST, o, list, i) || "";
  }
  if (ADV[e.n])
    h += `<div style="margin-top:4px"><button class="sm alt" data-a="gotoAdv" data-i="${i}">Configure in Characteristics - Advanced ▸</button></div>`;
  else if (e.k) {
    const tot = Object.values(o.k || {}).reduce((a, b) => a + (b | 0), 0);
    h += `<details class="more" style="margin-top:4px"><summary>${e.k.length} options · ${tot} chosen ▾</summary><div class="kgrid">${e.k
      .map(
        (k, j) =>
          `<label title="${esc(
            Object.keys(k[1])
              .map(x => modTxt(x, k[1][x]))
              .join(", ")
          )}"><span>${esc(k[0])}</span><input type="number" class="n s" min="0" max="${k[2]}" data-a="kset" data-ev="change" data-list="${list}" data-i="${i}" data-j="${j}" value="${(o.k || {})[j] | 0}"></label>`
      )
      .join("")}</div></details>`;
  }
  h += boostControls(list, i, o, e);
  {
    const t = condToggles(list, i, o, e);
    if (t) h += `<div style="margin-top:4px">${t}</div>`;
  }
  return h;
}
function condToggles(list, i, o, e) {
  const conds = entryConds(e, o, regRule(ST, "dwUpgrades"));
  return conds
    .map(c => {
      const auto = !!c[3];
      const user = (o.c || {})[c[0]];
      const on = auto ? evalCond(c[3], C.S) && user !== false : user === undefined ? !!c[2] : !!user;
      return `<label class="ctog" title="${esc(
        Object.keys(c[1] || {})
          .map(x => modTxt(x, c[1][x]))
          .join(", ")
      )}"><input type="checkbox" data-a="ctog" data-ev="change" data-list="${list}" data-i="${i}" data-label="${esc(c[0])}" ${on ? "checked" : ""}>${esc(c[0])}${auto ? ` <span class="chip cond">${evalCond(c[3], C.S) ? "auto: on" : "auto: off"}</span>` : ""}</label>`;
    })
    .join("");
}
function entryModChips(e, o) {
  const hasDW = regRule(ST, "dwUpgrades");
  let m = Object.assign({}, hasDW && e.dw && e.dw.m ? e.dw.m : e.m || {});
  const t1 = tierOf(e, o, 1),
    t2 = tierOf(e, o, 2);
  let h = chipsFor(m) + (t1 ? chipsFor(t1[1]) : "") + (t2 ? chipsFor(t2[1]) : "");
  const fchip = (k, ex) => {
    const v = evalExpr(ex, uiEnv(o));
    const p = parseKey(k);
    return `<span class="chip ${v > 0 ? "pos" : v < 0 ? "neg" : ""}" title="= ${esc(ex)}">${esc(keyLabel(p.k, p.z))} ${p.op === "+" ? sgn(v) : (p.op === "*" ? "×" : "÷") + v} <span class="muted">(= ${esc(ex)})</span></span>`;
  };
  const F = hasDW && e.dw && e.dw.f ? e.dw.f : e.f;
  if (F)
    h += Object.keys(F)
      .map(k => fchip(k, F[k]))
      .join("");
  if (t1 && t1[2])
    h += Object.keys(t1[2])
      .map(k => fchip(k, t1[2][k]))
      .join("");
  if (e.cp) h += `<span class="chip ${e.cp > 0 ? "neg" : "pos"}">Corruption ${sgn(e.cp)}</span>`;
  if (ADV[e.n] && o.key) h += ADV[e.n].chips(o, e);
  else if (e.k) {
    e.k.forEach((k, j) => {
      const n = (o.k || {})[j] | 0;
      if (n) h += chipsFor(Object.fromEntries(Object.entries(k[1]).map(([a, b]) => [a, b * n])));
    });
    if (e.kAll) {
      const tot = Object.values(o.k || {}).reduce((a, b) => a + (b | 0), 0);
      if (tot) h += chipsFor(Object.fromEntries(Object.entries(e.kAll).map(([a, b]) => [a, b * tot])));
    }
  }
  const conds = entryConds(e, o, hasDW);
  conds.forEach(c => {
    if (Object.keys(c[1] || {}).length || c[4]) h += `<span class="chip cond" title="conditional">${esc(c[0])}</span>`;
  });
  if (e.parts)
    h += e.parts.map(p => `<span class="chip">+${esc(p[0])}${p[1] ? " (" + p[1] + " HP)" : ""}</span>`).join("");
  return h || '<span class="muted small">No fixed modifiers (effect text only).</span>';
}
function uiEnv(o) {
  const s = C.stats;
  return {
    V: +((o && o.v) || 0),
    BPD: s.BPD,
    HPMAX: C.totalHPmax,
    HPMAIN: C.maxOf("Main Body"),
    MMMAX: s.MM,
    APMAX: s.AP,
    WCMAX: s.WC,
    WEIGHT: C.weight,
    PP: ST.cur.pp,
    PPT: pptier(ST.cur.pp),
    HAIRCUR: ST.cur.hair | 0,
    CDLOST: Math.max(0, C.cd.max - C.cd.cur),
    EXPOSED: C.cov.idolExposed,
    COVERED: C.cov.idolCovered,
    SOULS: ST.chars.filter(x => x.on !== false && BYKEY[x.key] && BYKEY[x.key].b === "Soul").length,
    LEGS: C.parts.filter(p => /Leg/.test(p.n)).length,
    LEGSBOUND: C.legsBound,
    BSTR: n => {
      const b = ST.bc.find(x => BYKEY[x.key] && BYKEY[x.key].n === n);
      return b ? (b.temp ?? b.str) | 0 : 0;
    },
    floor: Math.floor,
    ceil: Math.ceil,
    max: Math.max,
    min: Math.min,
    abs: Math.abs
  };
}
function entrySummary(e) {
  const x = (e.d ? e.d + "\n" : "") + (e.x || "");
  const first = x
    .split(/\n\s*\n/)[0]
    .replace(/\s+/g, " ")
    .trim();
  return first.length > 320 ? first.slice(0, 320) + "…" : first;
}
function reqCheck(e) {
  const w = [];
  if (reqUnmet(ST, e)) w.push(reqText(e));
  {
    const g = genLock(ST, e);
    if (g) w.push(g);
  }
  if (e.inc) {
    const bad = e.inc.split(",").filter(n => incHas(ST, n.trim()));
    if (bad.length) w.push("Incompatible with " + bad.join(", "));
  }
  // and the other way: something they have lists this entry (or its group) as incompatible
  {
    const mine = ST.chars
      .concat(ST.traits)
      .filter(o => o.on !== false && BYKEY[o.key] && BYKEY[o.key].inc && BYKEY[o.key] !== e)
      .map(o => BYKEY[o.key])
      .filter(
        x =>
          x.inc
            .split(",")
            .map(s => s.trim())
            .some(n => n === e.n || n === e.g || n === "group:" + e.g) &&
          !(e.inc || "").split(",").some(n => n.trim().startsWith(x.n + ": "))
      );
    /* a list naming one option of theirs ("Handicapped: Missing Arm") is the more exact one */ if (
      mine.length &&
      !w.some(s => /^Incompatible/.test(s))
    )
      w.push("Incompatible with " + mine.map(x => x.n).join(", "));
  }
  if (e.enemy && ST.id.type !== "Enemy") w.push("Enemy only");
  w.push(...banReasons(ST, e));
  const m = (e.meta || "").match(/Corruption Stage: (\w+)(?: Or (Higher|Lower))?/i);
  if (m && ST.id.type !== "Enemy") {
    const need = STAGE_ORDER.indexOf(m[1]);
    const have = STAGE_ORDER.indexOf(C.stage);
    if (need >= 0) {
      if (m[2] === "Higher" && have < need)
        w.push("Needs Corruption Stage " + m[1] + " or higher (now " + C.stage + ")");
      else if (m[2] === "Lower" && have > need) w.push("Needs Corruption Stage " + m[1] + " or lower");
      else if (!m[2] && m[1] !== "Any" && have !== need) w.push("Needs Corruption Stage " + m[1]);
    }
  }
  const rm = (e.meta || "").match(/Requires ([^|]+)/);
  if (rm && !e.req && /Characteristic|Trait/.test(e.b)) {
  }
  return w;
}

// ======================= S5 CHARACTERISTICS =======================
function groupsOf(book) {
  const g = [];
  E.forEach(e => {
    if (e.b !== book) return;
    const id = e.g + (e.s ? " · " + e.s : "");
    if (!g.includes(id)) g.push(id);
  });
  return g;
}
function renderPicker(kind, books) {
  const P = ST.ui["pick_" + kind] || (ST.ui["pick_" + kind] = { book: books[0], group: "", q: "", sel: "" });
  if (!books.includes(P.book)) P.book = books[0];
  const un = anySecOf(ST),
    locked = e => !P.showLocked && !!lockReason(ST, e, un);
  const groups = groupsOf(P.book).filter(
    id => P.showLocked || E.some(e => e.b === P.book && e.g + (e.s ? " · " + e.s : "") === id && !genLock(ST, e))
  );
  if (!groups.includes(P.group)) P.group = groups[0] || "";
  const q = (P.q || "").toLowerCase();
  const all = E.filter(
    e =>
      e.b === P.book &&
      (q ? (e.n + " " + (e.x || "")).toLowerCase().includes(q) : e.g + (e.s ? " · " + e.s : "") === P.group)
  );
  const list = all.filter(e => !locked(e)).slice(0, 400),
    hidden = all.length - all.filter(e => !locked(e)).length;
  if (!list.some(e => e.key === P.sel)) P.sel = list[0] ? list[0].key : "";
  const e = BYKEY[P.sel];
  const BL = {
    Body: "Body Characteristics",
    Soul: "Soul Characteristics",
    Physical: "Physical Traits",
    Magic: "Magic Traits",
    BCTrait: "Blessing & Curse Traits",
    Item: "Items"
  };
  let h = `<div class="row"><div><label>Book</label>${sel(
    `ui.pick_${kind}.book`,
    books.map(b => [b, BL[b] || b]),
    P.book
  )}</div><div><label>Group</label>${sel(`ui.pick_${kind}.group`, groups, P.group, q ? "disabled" : "")}</div><div><label>Search all text</label>${txt(`ui.pick_${kind}.q`, P.q, 'placeholder="type and press Enter"')}</div></div>
   <div class="row" style="margin-top:8px"><div style="flex:3"><label>${list.length} entries${hidden ? ` · ${hidden} locked (requirements not met)` : ""}</label>${sel(
     `ui.pick_${kind}.sel`,
     list.map(x => [x.key, x.n + (q ? "  (" + x.g + (x.s ? " · " + x.s : "") + ")" : "")]),
     P.sel
   )}</div><div class="shrink"><label>&nbsp;</label><button class="primary" data-a="addEntry" data-k="${kind}">Add</button></div></div>${books.some(b => b === "Body" || b === "Soul") ? `<div class="tiny" style="margin-top:4px">${chk(`ui.pick_${kind}.showLocked`, P.showLocked, "Show locked entries (Genitals or Main requirement not met)")}</div>` : ""}`;
  if (e) {
    const fake = { tier: 0, tier2: 0, v: e.v ? e.v[1] : 0, k: {}, c: {} };
    const w = reqCheck(e);
    const lim =
      e.max && kind === "chars"
        ? ST.chars.filter(
            o => BYKEY[o.key] && BYKEY[o.key].g === e.g && BYKEY[o.key].s === e.s && BYKEY[o.key].b === e.b
          ).length
        : 0;
    h += `<div class="card" style="margin-top:8px"><b>${esc(e.n)}</b> ${implChip(e)}<span class="muted small">${esc(e.b)} · ${esc(e.g)}${e.s ? " · " + esc(e.s) : ""}${e.max ? ` · max ${e.max} (${lim} taken)` : ""}</span>${e.meta ? `<div class="small muted">${esc(e.meta)}</div>` : ""}
     <div style="margin-top:4px">${entryModChips(e, fake)}</div>${boostsFor(ST, e)
       .map(([s, t]) => `<div class="small boostnote">★ <b>${esc(boostLabel(s))}:</b> ${esc(t)}</div>`)
       .join(
         ""
       )}${w.map(x => `<div class="warnline">⚠ ${esc(x)}</div>`).join("")}${e.max && lim >= e.max ? `<div class="warnline">⚠ Group limit reached (${e.max})</div>` : ""}
     <div class="entry-text">${esc(((e.d ? e.d + "\n\n" : "") + (e.x || "")).trim() || "(no rule text)")}</div>${e.note ? `<div class="note">${esc(e.note)}</div>` : ""}</div>`;
  }
  return h;
}
// "by hand": the sheet stops automating this entry (its records and rules); fixed modifiers from its table still apply
const HAND_TIP = `<h5>Handle by hand</h5><div style="max-width:320px">The sheet stops doing this entry's automatic effects: start-of-turn and on-hit effects, roll changes, worked-out modifiers and rule changes. Fixed modifiers from its table still apply, and its Use button or roll option still works. Apply the rest from its rule text.</div>`;
function handChk(kind, i, o, e) {
  return regActs(REGS[e.n])
    ? `<div class="tiny handchk" data-tip="${tip(HAND_TIP)}">${chk(`${kind}.${i}.manual`, !!o.manual, "by hand")}</div>`
    : "";
}
// implementation advisories (window.IMPL, written by the build from the unimplemented-entries report): an entry that isn't
// fully automated gets a ⚠ chip whose hover text says what the sheet applies and what is left to apply by hand, and a toast
// when it is added
const implOf = e => e && (window.IMPL || {})[e.n];
function implText(e) {
  const x = implOf(e);
  if (!x) return "";
  return x.s === "partial"
    ? "Partly manual." + (x.w && x.w !== "." ? " Applied by the sheet: " + x.w : "") + " Apply by hand: " + x.m
    : x.s === "narrative"
      ? "Manual (GM): the sheet doesn't automate it on purpose; apply it from the rule text." + (x.m ? " " + x.m : "")
      : "Manual: the sheet doesn't apply its effects; apply them by hand." + (x.m ? " " + x.m : "");
}
const implLabel = x => (x.s === "partial" ? "partly manual" : x.s === "narrative" ? "manual (GM)" : "manual");
// the log line when a marked entry's ability, special roll or Trait Spell is used: what the player still applies by hand
function implLog(n) {
  const x = n && (window.IMPL || {})[n];
  return x
    ? " · ⚠ by hand (" + n + "): " + (x.s === "narrative" ? "apply it from the rule text" : x.m.replace(/.$/, ""))
    : "";
}
function implChip(e, short) {
  const x = implOf(e);
  if (!x) return "";
  return `<span class="chip impl impl-${x.s}" data-tip="${tip(`<h5>${esc(e.n)}: ${implLabel(x)}</h5><div style="max-width:340px">${esc(implText(e))}</div>`)}">⚠${short ? "" : " " + implLabel(x)}</span>`;
}
function implAdvise(e) {
  const x = implOf(e);
  if (x && typeof showToast === "function") showToast("⚠ " + e.n + ": " + implLabel(x) + " (hover its ⚠ for details)");
}
// chosen-entry list in a card whose title folds it (like every other card)
function ownedCard(title, kind, arr) {
  return `<div class="card" style="margin-top:12px"><h4>${title} <span class="r small muted">${arr.length} · click the title to collapse or expand</span></h4>${renderOwned(kind, arr)}</div>`;
}
function renderOwned(kind, arr) {
  if (!arr.length) return `<div class="muted small" style="margin-top:10px">None yet.</div>`;
  return `<div class="tw" style="margin-top:12px"><table class="ownedtbl"><tr><th>#</th><th>${kind === "traits" ? "Trait" : "Characteristic"}</th><th>Options</th><th>Applied modifiers</th><th>On</th><th></th></tr>
  ${arr
    .map((o, i) => {
      const e = BYKEY[o.key];
      if (!e)
        return `<tr><td>${i + 1}</td><td colspan="5" class="badline">Unknown entry ${esc(o.key)} <button class="sm danger" data-a="rmEntry" data-k="${kind}" data-i="${i}">✕</button></td></tr>`;
      const w = reqCheck(e).filter(x => !/Incompatible/.test(x) || true);
      return `<tr><td class="oc-c">${i + 1}</td><td class="oc-n"><b>${esc(e.n)}</b>${implChip(e)}<div class="tiny muted">${esc(e.b)} · ${esc(e.g)}${e.s ? " · " + esc(e.s) : ""}</div>${e.meta ? `<div class="tiny muted">${esc(e.meta)}</div>` : ""}${w.map(x => `<div class="warnline tiny">⚠ ${esc(x)}</div>`).join("")}${kind === "traits" && ST.id.type === "Enemy" ? chk(`${kind}.${i}.free`, o.free, "free (prerequisite)") : ""}</td>
    <td class="oc-f" style="min-width:200px">${entryControls(kind, i, o, e)}</td><td class="oc-f" style="min-width:200px">${entryModChips(e, o)}<details class="more"><summary>Rule text ▾</summary><div class="entry-text">${esc(((e.d ? e.d + "\n\n" : "") + (e.x || "")).trim())}</div>${e.note ? `<div class="note">${esc(e.note)}</div>` : ""}</details>${kind === "traits" ? `<div class="small" style="margin-top:4px">${esc(entrySummary(e))}</div>` : ""}</td>
    <td class="oc-c">${chk(`${kind}.${i}.on`, o.on !== false, "")}${handChk(kind, i, o, e)}</td><td class="oc-c"><button class="sm" data-a="mvEntry" data-k="${kind}" data-i="${i}" data-d="-1">↑</button><button class="sm danger" data-a="rmEntry" data-k="${kind}" data-i="${i}">✕</button></td></tr>`;
    })
    .join("")}</table></div>`;
}
function renderS5() {
  let h = `<div class="card"><h4>Add Characteristic</h4>${renderPicker("chars", ["Body", "Soul"])}</div>${ownedCard("Chosen Characteristics", "chars", ST.chars)}`;
  h += `<div class="card" style="margin-top:12px"><h4>Base Stats (manual entry)</h4><div class="grid g4">
   ${[
     ["HP", "Default HP pool"],
     ["MM", "Default MM"],
     ["MR", "Default MR"],
     ["SP", "Default SP"],
     ["AP", "Default AP"],
     ["TP", "Default TP"],
     ["BPD", "Base Physical (info)"],
     ["EPD", "Extra Physical"],
     ["SD", "Spell Damage"]
   ]
     .map(([k, l]) => `<div><label>${l}</label>${num("base." + k, ST.base[k])}</div>`)
     .join("")}</div>
   <div class="small muted" style="margin-top:6px">Level-1 defaults: HP 200 · MM 1000 · MR 20 · SP 20 · AP 2 · TP 2 · BPD 2 · EPD 0 · SD 0. Body-part HP distribution is edited in the Combat Dashboard (Max column). Use the Manual columns of the modifier tables for one-off adjustments.</div>
   <div class="row" style="margin-top:8px"><div><label>Kinks & Limits</label><textarea data-bind="id.kinks" rows="2">${esc(ST.id.kinks)}</textarea></div><div><label>Other notes</label><textarea data-bind="id.other" rows="2">${esc(ST.id.other)}</textarea></div></div></div>`;
  return sec("s5", "6 · Characteristics", `${ST.chars.length} chosen · Body & Soul · modifiers apply automatically`, h);
}
// ======================= S6 TRAITS =======================
function renderS6() {
  const tab = ST.ui.traitTab || "Physical";
  const books = { Physical: ["Physical"], Magic: ["Magic"], "Blessing & Curse Traits": ["BCTrait"] }[tab] || [
    "Physical"
  ];
  const filtered = ST.traits;
  const isE = ST.id.type === "Enemy";
  let h = `<div class="tabs">${["Physical", "Magic", "Blessing & Curse Traits"].map(t => `<button class="${t === tab ? "on" : ""}" data-a="traitTab" data-k="${t}">${t}</button>`).join("")}<span class="small muted" style="margin-left:auto">${isE ? `Traits ${C.tpUsed} / ${C.traitLimit}` : `TP used ${C.tpUsed} / ${C.stats.TP}${C.stats.TPM ? " (+" + C.stats.TPM + " Magic-only)" : ""}${C.stats.TPP ? " (+" + C.stats.TPP + " Physical-only)" : ""}`}${regRule(ST, "dwUpgrades") ? " · Dedicated Warrior upgrades active" : ""}</span></div>
   <div class="card"><h4>Add ${tab} Trait</h4>${renderPicker("traits_" + tab.replace(/\W/g, ""), books)}</div>${grantedHTML()}${ownedCard("Chosen Traits", "traits", filtered)}`;
  return sec("s6", "8 · Traits", `${ST.traits.length} traits · effect summaries & conditional modifiers`, h);
}
// ======================= S8 BLESSINGS & CURSES =======================
const BC_LOCS = [
  ["Head", 20],
  ["Shoulders", 5],
  ["Upper Arm", 10],
  ["Lower Arm", 10],
  ["Chest", -5],
  ["Breast", -10],
  ["Stomach", -5],
  ["Pussy", -20],
  ["Cock", -20],
  ["Balls", -20],
  ["Ass", -10],
  ["Hips", -5],
  ["Upper Leg", -5],
  ["Lower Leg", 5]
];
const BLESS_TIERS = [
  [20, "Sympathetic (20)"],
  [40, "Giving (40)"],
  [60, "Generous (60)"],
  [80, "Cherishable (80)"],
  [100, "Altruistic (100)"]
];
function renderS8() {
  const P = ST.ui.pick_bc || (ST.ui.pick_bc = { kind: "Curse", sel: "", str: 50, loc: "Stomach" });
  const list = E.filter(e => e.b === P.kind);
  if (!list.some(e => e.key === P.sel)) P.sel = list[0].key;
  const e = BYKEY[P.sel];
  let h = `<div class="card"><h4>Add Blessing or Curse</h4><div class="row"><div><label>Kind</label>${sel(
    "ui.pick_bc.kind",
    [
      ["Blessing", "Chaste Blessing"],
      ["Curse", "Lewd Curse"]
    ],
    P.kind
  )}</div><div><label>Name</label>${sel(
    "ui.pick_bc.sel",
    list.map(x => [x.key, x.n]),
    P.sel
  )}</div>
   <div><label>Strength</label>${P.kind === "Blessing" ? sel("ui.pick_bc.str", BLESS_TIERS, P.str) : num("ui.pick_bc.str", P.str, "", "min=0 max=200")}</div>${P.kind === "Blessing" && TABS.some(t => regRule(t, "generousSplit")) ? `<div><label>Generous Split</label>${sel("ui.pick_bc.sel2", [["", "— no second Blessing —"]].concat(list.filter(x => x.key !== P.sel).map(x => [x.key, x.n])), P.sel2 || "")}</div>` : ""}<div><label>Location</label>${sel(
     "ui.pick_bc.loc",
     BC_LOCS.map(([l, m]) => [l, l + (P.kind === "Curse" ? " (RES " + sgn(m) + ")" : "")]),
     P.loc
   )}</div>
   <div class="shrink"><label>&nbsp;</label><button class="primary" data-a="addBC">Place</button></div><div class="shrink"><label>&nbsp;</label><button data-a="addFavored">Add to Favored Curses</button></div></div>
   ${e ? `<div class="small muted" style="margin-top:6px">${e.act ? "Activation: " + esc(e.act) + " · " : ""}${e.trait ? "Trait: <b>" + esc(e.trait) + "</b> · " : ""}${e.counter ? "Counterpart: " + esc(e.counter) : ""}</div><details class="more"><summary>Rule text ▾</summary><div class="entry-text">${esc(e.x || "")}</div></details>` : ""}
   <div class="small muted" style="margin-top:6px">${P.kind === "Blessing" ? "Blessings raise the EP needed for future levels by their Strength (add to the Blessing EP surcharge in section 1 if you were blessed by sacrifice). Each failed Resistance vs a Curse temporarily lowers Strength by 10 (20 at 600+ PP with Ascension)." : "Resist a Curse: Resistance ≥ Curse Strength (location modifier applies). Remove during a Short/Long Rest with Resistance ≥ Strength."}</div></div>`;
  // tattoo grid
  h += `<div class="tattoo" style="margin-top:12px">${BC_LOCS.map(([l, m]) => {
    const here = ST.bc.map((o, i) => [o, i]).filter(([o]) => o.loc === l);
    const cls = here.some(([o]) => BYKEY[o.key] && BYKEY[o.key].b === "Curse") ? "c" : here.length ? "b" : "";
    return `<div class="${cls}"><b>${l}</b> <span class="tiny muted">RES ${sgn(m)}</span>${here
      .map(([o]) => {
        const ee = BYKEY[o.key];
        return `<div>${ee.b === "Curse" ? "Curse" : "Blessing"}: ${esc(ee.n)} · ${o.temp ?? o.str}</div>`;
      })
      .join("")}${here.length && isCovered(l) ? '<div class="tiny muted">hidden by clothing</div>' : ""}</div>`;
  }).join("")}</div>`;
  h += ST.bc.length
    ? `<div class="tw" style="margin-top:12px"><table class="ownedtbl"><tr><th>Name</th><th>Kind & location</th><th>Strength</th><th>Activation & effects</th><th>Modifiers / options</th><th>Active</th><th></th></tr>
   ${ST.bc
     .map((o, i) => {
       const e = BYKEY[o.key];
       if (!e) return "";
       const locMod = (BC_LOCS.find(x => x[0] === o.loc) || [0, 0])[1];
       return `<tr><td class="oc-n"><b>${esc(e.n)}</b>${implChip(e)}${e.trait ? `<div class="tiny muted">Trait: ${esc(e.trait)}</div>` : ""}${e.counter ? `<div class="tiny muted">Counterpart: ${esc(e.counter)}</div>` : ""}</td>
     <td class="oc-h">${e.b}<br>${sel(
       `bc.${i}.loc`,
       BC_LOCS.map(x => x[0]),
       o.loc
     )}${e.b === "Curse" ? `<div class="tiny">Resist modifier ${sgn(locMod)}</div>` : ""}${isCovered(o.loc) ? '<div class="tiny muted">Hidden (covered)</div>' : ""}</td>
     <td class="oc-h">${num(`bc.${i}.str`, o.str, "s")}${e.b === "Blessing" ? `<div class="tiny">Current ${num(`bc.${i}.temp`, o.temp ?? o.str, "s")}</div>` : ""}<div style="margin-top:4px"><button class="sm" data-a="resistCurse" data-i="${i}">${e.b === "Curse" ? "Resist" : "Resist curse here"}</button></div></td>
     <td class="small oc-f" style="min-width:240px">${e.act ? "<b>Activation:</b> " + esc(e.act) + "<br>" : ""}<details class="more"><summary>Effects ▾</summary><div class="entry-text">${esc(e.x || "")}</div></details>${bcRowHTML(i, o, e)}</td>
     <td class="oc-f" style="min-width:180px">${entryModChips(e, o)}${entryControls("bc", i, o, e)}</td>
     <td class="oc-c">${chk(`bc.${i}.dis`, !o.dis ? false : true, "disabled")}${handChk("bc", i, o, e)}</td><td class="oc-c"><button class="sm danger" data-a="rmEntry" data-k="bc" data-i="${i}">✕</button></td></tr>`;
     })
     .join("")}</table></div>`
    : `<div class="muted small" style="margin-top:10px">No Blessings or Curses.</div>`;
  h += `<div class="card" style="margin-top:12px"><h4>Favored Curses (wish-list)</h4><textarea data-bind="favored" rows="3" placeholder="One per line: curses you'd like your character to be afflicted with">${esc(ST.favored)}</textarea></div>`;
  return sec("s8", "9 · Blessings & Curses", `${ST.bc.length} placed · effects, locations, resistance`, h);
}
function isCovered(loc) {
  const map = {
    Head: "Head",
    Shoulders: "Shoulders",
    "Upper Arm": "R Upper Arm",
    "Lower Arm": "R Lower Arm",
    Chest: "Chest",
    Breast: "Chest",
    Stomach: "Stomach",
    Pussy: "Genitalia",
    Cock: "Genitalia",
    Balls: "Genitalia",
    Ass: "Ass",
    Hips: "Hips",
    "Upper Leg": "R Upper Leg",
    "Lower Leg": "R Lower Leg"
  };
  const p = map[loc];
  return p && C.cov.parts[p] && C.cov.parts[p].covered;
}
// ======================= S9 RAW =======================
function renderS9() {
  return sec(
    "s9",
    "10 · Raw Sheet",
    "plain-text export for manual play",
    `<div class="flex" style="margin-bottom:8px"><button class="alt" data-a="copyRaw">Copy</button><button data-a="dlRaw">Download .txt</button><button data-a="exportJSON">Download .json</button><button data-a="importJSON">Import .json</button><button data-a="printSheet">Print</button></div><textarea id="rawOut" readonly rows="24" style="font-family:ui-monospace,Consolas,monospace;font-size:12px">${esc(rawSheet())}</textarea>`
  );
}
function rawSheet() {
  const s = C.stats,
    L = [],
    H = t => {
      L.push("====================");
      L.push("==[ " + t + " ]==");
      L.push("====================");
    };
  const isE = ST.id.type === "Enemy";
  L.push(ST.id.name + (ST.id.player ? " (" + ST.id.player + ")" : "") + " — " + ST.id.type);
  H("COMBAT");
  if (!isE) {
    L.push("Lv: " + ST.lvl.level);
    L.push("EP: " + ST.lvl.ep + "/" + C.epNeed);
  } else
    L.push(
      "Category: " +
        ST.enemy.cat +
        (ST.enemy.horde ? " · Horde of " + ST.enemy.members + " (" + hordeUnit(ST.enemy.members).name + ")" : "")
    );
  L.push("Health Points [HP]");
  C.parts.forEach(p =>
    L.push("➢ " + p.n + ": " + C.hpOf(p.n) + "/" + C.maxOf(p.n) + (ST.bound[p.n] ? " (Bound)" : ""))
  );
  L.push("Mana Meter [MM] : " + ST.cur.mm + "/" + s.MM);
  if (s.HAIRMM) L.push("Hair [MP] : " + ST.cur.hair + "/" + s.HAIRMM);
  if (s.ACCMM) L.push("Accessory [MP] : " + gemItems(ST).reduce((a, o) => a + (o.gemMM | 0), 0) + "/" + s.ACCMM);
  L.push("Mana Recover [MR]: " + sgn(s.MR) + " per Post");
  L.push("Style Points [SP]: " + ST.cur.sp + "/" + s.SP);
  L.push("Weight Capacity [WC]: " + C.weight + "/" + s.WC);
  L.push("Action Points [AP]: " + s.AP);
  if (!isE) L.push("Corruption: " + C.corr + " (" + C.stage + ") · spent " + ST.cur.corrSpent);
  const rm = r => {
    const R = C.rolls[r];
    return sgn(R.add) + (R.factor !== 1 ? " (" + factorTxt(R.factor) + ")" : "");
  };
  L.push("Offensive Roll Modifiers");
  ["ATT", "GRA", "LEW", "CUR", "VIO"].forEach(r =>
    L.push("➢ " + RNAME[r] + " [" + r + "] : " + rm(r) + " (d" + (C.dice[r] || "—") + ")")
  );
  L.push("Reactionary Roll Modifiers");
  ["EVA", "ESC", "STR", "RES"].forEach(r =>
    L.push("➢ " + RNAME[r] + " [" + r + "] : " + rm(r) + " (d" + (C.dice[r] || "—") + ")")
  );
  if (C.dice.BAR) L.push("➢ Mana Barrier : " + rm("BAR") + " (d" + C.dice.BAR + ")");
  const zs = C.zoneMods.filter(m => !m.id.startsWith("PP_"));
  if (zs.length) {
    L.push("Situational Roll Modifiers");
    zs.forEach(m => {
      const [k, z] = m.id.split("@");
      L.push(
        "➢ " +
          keyLabel(k, z) +
          " : " +
          sgn(m.add) +
          (factorOf(m.mul, m.div) !== 1 ? " (" + factorTxt(factorOf(m.mul, m.div)) + ")" : "")
      );
    });
  }
  L.push("General Damage Formula: (Additive + Additive) x (Multiplier + Multiplier) / (Divider + Divider)");
  L.push("Physical Damage [PD]");
  L.push("➢ Base Physical [BPD] : (" + s.BPD + ") " + factorTxt(C.pdFactor));
  L.push("➢ Extra Physical [EPD]: (" + s.EPD + ") " + factorTxt(C.pdFactor));
  L.push("Spell Damage [SD]");
  if (C.spell.length) C.spell.forEach(x => L.push("➢ " + x.tier + " : " + x.dmg));
  else L.push("➢ (none) SD bonus " + sgn(s.SD));
  L.push("Damage Modifiers");
  L.push("➢ Physical : " + (C.pdList.map(c => c.src + " " + (c.op === "*" ? "x" : "÷") + c.v).join("; ") || "—"));
  if (s.DNEG) L.push("➢ Damage Negation : d" + s.DNEG);
  H("CLOTHING");
  if (ST.clothes.length) {
    L.push("Max Total CD: " + C.cd.max + " → Lewd & Violate Penalty -" + C.cd.pen);
    ST.clothes.forEach(c => {
      let mx = 0,
        cu = 0;
      for (const p in c.parts) {
        mx += effMax(c, p);
        cu += effCd(c, p);
      }
      L.push(
        c.name +
          " | " +
          (c.layer === "Armor" ? "Overwear: Armor" : c.layer) +
          (styleOf(c) ? " (" + styleOf(c) + ")" : "") +
          (c.eq === false ? " [unequipped]" : "") +
          ": Total Clothing Durability [CD]: " +
          cu +
          "/" +
          mx
      );
      for (const p in c.parts) L.push("➢ " + p + ": " + effCd(c, p) + "/" + effMax(c, p));
      (c.mods || []).filter(m => !modRec(m.n).style).forEach(m => L.push("   Mod: " + modLabel(m)));
    });
  } else L.push("Nude.");
  H("PLEASURE");
  L.push("Pleasure Points [PP] : " + ST.cur.pp + " (D" + C.dice.SEN + ")");
  L.push(
    "Roll Modifiers ALL [SEN] : " +
      sgn(C.sen.SEN.add) +
      (C.sen.SEN.factor !== 1 ? " (" + factorTxt(C.sen.SEN.factor) + ")" : "")
  );
  L.push("—---------");
  SENZ.slice(1).forEach(([k, z, n]) => {
    if (
      ["SEN_TAIL", "SEN_EARS", "SEN_SNAKE", "SEN_TENT"].includes(k) &&
      !C.sen[k].list.length &&
      !C.parts.some(p => (SENZ.find(x => x[0] === k) || [])[2] && p.sen === k)
    )
      return;
    L.push(n + " [" + k.replace("_", "-") + "] : " + sgn(C.sen[k].add));
  });
  H("PENETRATION");
  ["Oral", "Ass", "Pussy", "Cock"].forEach(k => L.push(k + " : Stage " + ST.pen[k]));
  H("PASSIVE BONUSES/PENALTIES");
  const seen = new Set();
  C.contrib
    .filter(c => !c.temp && c.src !== "Base" && c.src !== "Manual")
    .forEach(c => {
      const t = c.src + ": " + keyLabel(c.k, c.z) + " " + (c.op === "+" ? sgn(c.v) : (c.op === "*" ? "x" : "÷") + c.v);
      if (!seen.has(t)) {
        seen.add(t);
        L.push("- " + t);
      }
    });
  H("TEMPORARY BONUSES/PENALTIES");
  ST.status.forEach(s => L.push("- Status: " + s.name + (s.turns != null ? " (" + s.turns + " turns)" : "")));
  ST.temps.forEach(t =>
    L.push(
      "- " +
        t.name +
        ": " +
        Object.keys(t.mods || {})
          .map(k => modTxt(k, t.mods[k]))
          .join(", ") +
        (t.next ? " (next roll)" : t.turns != null ? " (" + t.turns + " turns)" : "")
    )
  );
  H("CHARACTERISTICS");
  ST.chars.forEach((o, i) => {
    const e = BYKEY[o.key];
    if (!e) return;
    const t1 = tierOf(e, o, 1);
    L.push(
      i +
        1 +
        ". " +
        e.n +
        (t1 ? " [" + t1[0] + "]" : "") +
        (e.v ? " (" + e.v[0] + ": " + (o.v ?? e.v[1]) + ")" : "") +
        " — " +
        e.b +
        " / " +
        e.g +
        (e.s ? " / " + e.s : "") +
        (o.on === false ? " (disabled)" : "")
    );
    if (ADV[e.n]) L.push(...ADV[e.n].raw(o, e));
    L.push(...boostRaw(o, e));
  });
  H("TRAITS");
  if (!isE)
    L.push(
      "Trait Points [TP] : " +
        C.tpUsed +
        "/" +
        s.TP +
        (s.TPM ? " (+" + s.TPM + " Magic)" : "") +
        (s.TPP ? " (+" + s.TPP + " Physical)" : "")
    );
  else L.push("Traits : " + C.tpUsed + "/" + C.traitLimit);
  ST.traits.forEach((o, i) => {
    const e = BYKEY[o.key];
    if (!e) return;
    const t1 = tierOf(e, o, 1);
    L.push(i + 1 + ". " + e.n + (t1 ? " [" + t1[0] + "]" : "") + " — " + e.b + (e.meta ? " (" + e.meta + ")" : ""));
    L.push(...boostRaw(o, e));
  });
  grantedTraits(ST)
    .filter(([k]) => !ST.traits.some(o => o.key === k))
    .forEach(([k, s]) => L.push("+ " + BYKEY[k].n + " (granted by " + boostLabel(s) + ")"));
  H("ITEMS");
  ST.items.forEach(o => {
    const e = BYKEY[o.key];
    if (!e) return;
    const ip = itemProps(e, o);
    const t1 = tierOf(e, o, 1);
    L.push(
      "- " +
        e.n +
        (t1 ? " [" + t1[0] + "]" : "") +
        (o.label ? " (" + o.label + ")" : "") +
        " | Weight " +
        ip.w * (o.qty || 1) +
        (ip.od ? " | OD " + (o.od ?? ip.od) + "/" + ip.od : "") +
        (o.qty > 1 ? " | x" + o.qty : "") +
        (o.eq ? " | Equipped" + (o.slot ? " (" + o.slot + ")" : "") : "") +
        (o.dropped ? " | Dropped" : "") +
        ((o.mods || []).length ? " | Mods: " + o.mods.map(modLabel).join(", ") : "")
    );
  });
  H("KINKS & LIMITS");
  L.push(ST.id.kinks || "");
  H("ACTIVE BLESSINGS & CURSES");
  ST.bc.forEach((o, i) => {
    const e = BYKEY[o.key];
    if (!e) return;
    L.push(
      i +
        1 +
        ". " +
        e.b +
        ": " +
        e.n +
        " | Strength " +
        (o.temp ?? o.str) +
        (o.temp != null && o.temp !== o.str ? "/" + o.str : "") +
        " | " +
        o.loc +
        (o.dis ? " (disabled)" : "")
    );
  });
  H("BLESSING & CURSE EFFECTS");
  ST.bc.forEach(o => {
    const e = BYKEY[o.key];
    if (!e) return;
    L.push(e.n + (e.act ? " — Activation: " + e.act : ""));
    if (e.trait) L.push("  Trait: " + e.trait);
  });
  H("FAVORED CURSES");
  (ST.favored || "")
    .split("\n")
    .filter(Boolean)
    .forEach((l, i) => L.push(i + 1 + ". " + l));
  H("OTHER");
  L.push(ST.id.other || "");
  L.push("");
  L.push("Generated by " + APP.name + " v" + APP.version);
  return L.join("\n");
}

// ======================= RENDER =======================
function sheetBody(noPos) {
  if (paneView(ST) === "combat")
    return (
      renderForms() + renderMech() + (noPos ? "" : renderPositions()) + renderS2() + renderS3() + combatHiddenNote()
    );
  return (
    renderForms() +
    renderMech() +
    (noPos ? "" : renderPositions()) +
    renderS1() +
    renderS2() +
    renderS3() +
    renderS7() +
    renderS4() +
    renderS5() +
    renderS5a() +
    renderS6() +
    renderS8() +
    renderS9()
  );
}
function render() {
  for (const k in TIPS) delete TIPS[k];
  tipN = 0;
  C = compute(ST);
  document.documentElement.dataset.theme = ST.ui.theme === "auto" ? "" : ST.ui.theme;
  if (ST.ui.theme === "auto") delete document.documentElement.dataset.theme;
  document.body.classList.toggle("dense", (ST.ui.density || "compact") === "compact");
  const y = window.scrollY;
  encNormalize();
  const app = document.querySelector("#app");
  const kept = keepCapture(app);
  if (layoutOn()) {
    const act = ST,
      actC = C,
      keep = {};
    app.querySelectorAll(".pane").forEach(p => (keep[p.dataset.pane] = p.scrollTop));
    const panes = paneList();
    let h = "";
    panes.forEach((s, i) => {
      ST = s;
      C = s === act ? actC : compute(s);
      h += `<div class="pane ${s === act ? "active" : ""}" data-pane="${TAB_ID(s)}">${paneHead(s, i, s === act)}${sheetBody(true)}</div>`;
    });
    ST = act;
    C = actC;
    document.body.classList.add("split");
    $("#topbar").innerHTML = renderTop();
    app.innerHTML = `<div class="posbar">${renderPositions()}</div><div class="panes" style="--n:${panes.length}">${h}</div>`;
    document.documentElement.style.setProperty("--hdr", (document.querySelector("#topbar").offsetHeight | 0) + "px");
    app.querySelectorAll(".pane").forEach(p => {
      const s = tabOf(p.dataset.pane),
        prev = ST;
      ST = s;
      enhanceCollapsibles(p);
      ST = prev;
      if (keep[p.dataset.pane]) p.scrollTop = keep[p.dataset.pane];
    });
    keepRestore(app, kept);
  } else {
    document.body.classList.remove("split");
    $("#topbar").innerHTML = renderTop();
    app.innerHTML = sheetHead() + sheetBody();
    document.documentElement.style.setProperty("--hdr", (document.querySelector("#topbar").offsetHeight | 0) + "px");
    enhanceCollapsibles(app);
    keepRestore(app, kept);
    window.scrollTo(0, y);
  }
  document.title = (ST.id.name || "Character") + " · " + APP.name + " v" + APP.version;
}

function modLabel(m) {
  if (!m) return "";
  const bits = [];
  for (const k of ["material", "style", "size", "gem", "battery", "source", "mode"]) if (m[k]) bits.push(m[k]);
  for (const k of ["trait", "trait2", "soul"]) if (m[k] && BYKEY[m[k]]) bits.push(BYKEY[m[k]].n);
  if (m.e1) bits.push(m.e1);
  if (m.e2) bits.push(m.e2);
  return m.n + (bits.length ? " (" + bits.join(", ") + ")" : "");
}

// ---- collapsible subsection cards ----
function enhanceCollapsibles(root) {
  const counts = {};
  ST.ui.cc = ST.ui.cc || {};
  (root || document.querySelector("#app")).querySelectorAll(".card").forEach(card => {
    const h = card.querySelector(":scope > h4");
    if (!h) return;
    const sec = card.closest("details.sec");
    const sid = sec ? sec.dataset.sec : "x";
    const t = (h.firstChild && h.firstChild.nodeType === 3 ? h.firstChild.textContent : h.textContent).trim();
    let key = sid + ":" + t;
    counts[key] = (counts[key] || 0) + 1;
    if (counts[key] > 1) key += "#" + counts[key];
    card.dataset.ckey = key;
    h.classList.add("ctitle");
    h.title = "Click to collapse or expand";
    if (ST.ui.cc[key]) card.classList.add("collapsed");
  });
}

// Inputs that aren't bound to the character (damage / heal amounts, part pickers, ± boxes) keep their values across re-renders
function keepKey(el) {
  const p = el.closest(".pane[data-pane]");
  return (p ? p.dataset.pane : "") + "|" + el.id;
}
function keepCapture(app) {
  const m = {};
  app.querySelectorAll("input[id]:not([data-bind]):not([type=checkbox]),select[id]:not([data-bind])").forEach(el => {
    m[keepKey(el)] = el.value;
  });
  return m;
}
function keepRestore(app, m) {
  app.querySelectorAll("input[id]:not([data-bind]):not([type=checkbox]),select[id]:not([data-bind])").forEach(el => {
    const v = m[keepKey(el)];
    if (v === undefined) return;
    if (el.tagName === "SELECT") {
      if ([...el.options].some(o => o.value === v)) el.value = v;
    } else el.value = v;
  });
}

// Covered / Exposed label for a Sensitivity zone (same source as the roll-time clothing penalty)
function zoneCoverChip(z) {
  if (z === "All") return '<span class="muted tiny">—</span>';
  if (z === "TENT") return '<span class="chip neg" title="Tentacles are always Exposed">Exposed</span>';
  const part = ZONE_PART[z];
  if (!part) return '<span class="muted tiny" title="Not covered by clothing">—</span>';
  const cp = clothPenaltyFor(C, z);
  if (cp.txt === "Exposed")
    return `<span class="chip neg" title="${esc(part)}: nothing intact covers it">Exposed</span>`;
  return `<span class="chip pos" title="${esc(part)}: ${esc(cp.txt)}${cp.v ? " · " + cp.v + " Sensitivity" : ""}">Covered</span> <span class="tiny muted">${esc(cp.armor ? "Armor" : (C.cov.parts[part].top || {}).layer || "")}</span>`;
}

// manual damage modifiers (situational effects such as Static Charge); keys go through the normal modifier pipeline
const DMG_MAN = ["EPD", "PD*", "PD/", "SD", "SD*", "SD/"];
function dmgManualHTML() {
  const m = ST.manual || {};
  const f = (k, ph, t) =>
    `<input type="number" class="n s" data-bind="manual.${k}" value="${esc(m[k] ?? "")}" placeholder="${ph}" title="${t}" step="${/[*/]/.test(k) ? "0.5" : "1"}">`;
  const any = DMG_MAN.some(k => +m[k]);
  return `<div class="dmgman"><div class="small"><b>Manual damage modifiers</b> <span class="muted">(situational, e.g. Static Charge ×3 vs Charged opponents)</span></div>
   <div class="flex small"><span class="lbl">Physical</span>± ${f("EPD", "flat", "Flat Extra Physical Damage")} × ${f("PD*", "×", "Physical damage multiplier (stacks with other multipliers: ×2 + ×3 = ×5)")} ÷ ${f("PD/", "÷", "Physical damage divider")}</div>
   <div class="flex small"><span class="lbl">Spell</span>± ${f("SD", "flat", "Flat Spell Damage")} × ${f("SD*", "×", "Spell damage multiplier (stacks with other multipliers: ×2 + ×3 = ×5)")} ÷ ${f("SD/", "÷", "Spell damage divider")}</div>
   <div class="flex small">${chk("dmgOnce", ST.dmgOnce, "Only for the next damaging roll (then clear)")}${any ? `<button class="sm" data-a="clearDmgMan">Clear</button>` : ""}</div></div>`;
}
// every situational toggle from owned entries in one place (same switches as on the entry cards); shown in the Abilities card
function activeToggleRows() {
  const rows = [];
  [
    ["chars", "Characteristic"],
    ["traits", "Trait"],
    ["items", "Item"],
    ["bc", "Blessing / Curse"]
  ].forEach(([list, lab]) =>
    (ST[list] || []).forEach((o, i) => {
      const e = BYKEY[o.key];
      if (!e || o.on === false || (list === "items" && (!o.eq || o.dropped))) return;
      const t = condToggles(list, i, o, e);
      if (t)
        rows.push(
          `<div class="flex small togrow"><b class="abil-n" data-tip="${tip(`<h5>${esc(e.n)}</h5><div style="max-width:340px">${esc(entrySummary(e))}</div>`)}">${esc(e.n)}${list === "items" && o.label ? " (" + esc(o.label) + ")" : ""}</b><span class="tiny muted">${lab}</span>${t}</div>`
        );
    })
  );
  return rows;
}
// AP box: which AP is general and which is tied to one body part (one shared counter)
function apSpecHTML() {
  const L = C.apSpec || [];
  if (!L.length) return "";
  const live = L.filter(x => !x.lost),
    gen = C.stats.AP - live.reduce((a, x) => a + x.ap, 0);
  return `<div class="small" style="margin-top:4px">General ${Math.max(0, gen)}${L.map(x => ` · <span class="${x.lost ? "warnline" : ""}" title="${esc(x.src)}">${esc(x.label)} only ${x.lost ? "<s>" + x.ap + "</s> (" + esc(x.lost) + ")" : x.ap}</span>`).join("")}</div>`;
}
