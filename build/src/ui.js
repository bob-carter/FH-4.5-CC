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
      return `<span class="chip ${c}">${esc(rollWord(modTxt(k, v)))}</span>`;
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
      return `<tr><td>${esc(c.src.replace(/ \[= (.+)\]$/, (m, x) => (exprWords(x) ? " (" + exprWords(x) + ")" : "")))}${c.next ? ' <span class="muted">(next roll)</span>' : ""}</td><td style="text-align:right" class="${c.op !== "+" ? "" : c.v > 0 ? "pos" : c.v < 0 ? "neg" : "zero"}">${t}</td></tr>`;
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
// Let a checkbox take extra options like disabled. GK
function chk(bind, val, label, attrs) {
  return `<label class="inline"><input type="checkbox" data-bind="${bind}" ${val ? "checked" : ""}${attrs ? " " + attrs : ""}>${esc(label || "")}</label>`;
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
  return (
    renderTabs() +
    `<span class="name">${esc(ST.id.name || "Unnamed")}</span><span class="pill btn ver" data-a="showVersion" title="${esc(APP.name)} v${esc(APP.version)}: click for the changelog">v${esc(APP.version)}</span>
  <span class="pill">${esc(t)}${t === "Enemy" ? " · <b>" + esc(ST.enemy.cat) + "</b>" : " · Lv <b>" + ST.lvl.level + "</b>"}</span>
  <span class="pill">SP <b>${ST.cur.sp}/${s.SP}</b></span>
  <span class="pill">Combat <b>${d.ATT ? "d" + d.ATT : "✕"}</b> · EVA <b>${d.EVA ? "d" + d.EVA : "✕"}</b> · Lewd <b>${d.LEW ? "d" + d.LEW : "✕"}</b> · Sens <b>d${d.SEN}</b></span>
  ${t !== "Enemy" ? `<span class="pill">Corruption <b>${C.corr}</b> (${C.stage})</span>` : ""}
  <span class="pill">Turn <b>${ST.cur.turn}</b></span>${ctlTick(ST, "Controlled")}
  <div class="toolbar">
    <button class="sm primary" data-a="bNewLayout" title="Switch to the new layout (beta)">New layout</button><button class="sm" data-a="autoOpen" title="Choose what the sheet changes automatically">⚙ Automation</button><button class="sm" data-a="importOpen" title="Import a roll, a state, a Text Sheet or a character: paste it, or drop a file. Pasting anywhere on the sheet works too">⇩ Import</button><button class="sm" data-a="syncExpEnc" title="Copy every open character's current state and the encounter's positions, for the other sheets to paste in">⇧ Export Encounter State</button><button class="sm" data-a="syncExpChar" title="Copy this character's current state, for the other sheets to paste in">⇧ Export Character State</button>${syncWalkBar()}<button class="sm" data-a="rewindOpen" title="Roll a character back to the end of one of their last 10 turns">⟲ Rewind</button>${(() => {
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
        ["dark", "Dark"],
        ["vivid", "Vivid"],
        ["contrast", "High contrast"],
        ["sepia", "Sepia"],
        ["solar", "Solarized light"],
        ["solardark", "Solarized dark"]
      ],
      ST.ui.theme,
      'style="width:auto"'
    )}${chk("ui.cb", !!ST.ui.cb, "Colour-blind safe")}${sel(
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
  let h = `<div class="grid g2"><div class="card"><h4>Identity</h4>${picHTML()}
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
     ${bar(ST.lvl.ep, need)}<div class="small" style="margin-top:4px">${ST.lvl.ep} / ${need} EP <span class="muted" style="cursor:help" data-tip="${esc("Requirement = 100 + 20 × (Level − 1) + self-given Blessings + EP from blessing others (Blessings received from others add nothing)" + (regRule(ST, "doubleEPNeed") ? " · ×2 (Immortal)" : ""))}">how ?</span></div>
     <div class="row" style="margin-top:8px"><div><label>EP for defeating</label>${sel(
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
                .concat((C.stats.HAIRMR | 0) > 0 || ST.lvl.ups[L] === "HAIRMR" ? [["HAIRMR", "Hair MR +5"]] : [])
                .concat((C.stats.HAIRMM | 0) > 0 || ST.lvl.ups[L] === "HAIRMM" ? [["HAIRMM", "Hair MM +50"]] : []), // Hair Mana can take MM Upgrades (not the Main MM)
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
    h += `<div class="card span2w"><h4>Level-Up Bonuses & Sacrifice Exchanges <span class="r small muted" data-tip="One upgrade and at most one exchange per level. Level-up HP goes to the body-part table's unallocated pool.">rules ?</span></h4>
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
// the Rolls card's tabs: Offensive / Reactionary follow the roll type (a Trait Spell or Special by its roll); Sensitivity is its own panel
const REAC_ROLLS = ["EVA", "ESC", "STR", "RES", "BAR", "CHA", "SHD"];
function rollKind(v) {
  if (REAC_ROLLS.includes(v)) return "reac";
  if (v.startsWith("TSPELL:")) {
    const t = ownedTraitSpells(ST).find(x => "TSPELL:" + x.o.id === v);
    return t && REAC_ROLLS.includes(t.key) ? "reac" : "off";
  }
  if (v.startsWith("SR:")) {
    const s = SR[v.slice(3)],
      L = s ? s.rolls || [s.roll] : [];
    return L.length && L.every(r => REAC_ROLLS.includes(r)) ? "reac" : "off";
  }
  return "off";
}
const rollTab = () => (ST.ui.rollTab === "sens" ? "sens" : rollKind(ST.roll.type));
// kind: only that tab's roll types (Custom is on both)
function rollTypeOptions(kind) {
  const o = ROLLS.slice(0, 9)
    .filter(r => !(r === "CUR" && curseImmune(ST)))
    .map(r => [r, RNAME[r]]);
  if (C.dice.BAR) o.push(["BAR", "Mana Barrier (d" + C.dice.BAR + ")"]);
  if (regRule(ST, "chastityBarrier")) o.push(["CHA", "Chastity Barrier"]);
  if (ST.items.some(i => i.eq && itemIs(i, "shield")) || morphOf(ST, "S").length) o.push(["SHD", "Shield (d100)"]);
  C.spell
    .filter(s => (s.wtBy || !regRule(ST, "noCombatSpells")) && (s.wtBy || !cboLockC(ST, s.tier)))
    .forEach(s =>
      o.push([
        "SPELL:" + s.tier,
        "Combat Spell · " + s.tier + " (" + s.dmg + " dmg)" + (s.wtBy ? " · " + tabName(tabOf(s.wtBy)) + "'s" : "")
      ])
    );
  ownedTraitSpells(ST)
    .filter(t => !spellForms(ST).includes(t.name) && !cboLockT(ST, t.o))
    .forEach(t =>
      o.push([
        "TSPELL:" + t.o.id,
        "Spell · " +
          t.name +
          " (" +
          (t.key ? RNAME[t.key] : "Neutral Action") +
          ")" +
          (t.o.wtBy ? " · War Trophy: " + tabName(tabOf(t.o.wtBy)) : "")
      ])
    );
  ownedSR().forEach(n => {
    const s = SR[n];
    o.push([
      "SR:" + n,
      "★ " + (s.title || n) + " (" + (s.rolls ? s.rolls.map(r => RNAME[r]).join(" / ") : RNAME[s.roll]) + ")"
    ]);
  });
  o.push(["CUSTOM", "Custom / other roll"]);
  return kind ? o.filter(([v]) => v === "CUSTOM" || rollKind(v) === kind) : o;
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
// the Mana the current roll's Spell or Trait Spell costs (null when it isn't a Spell, or when the cost is the number rolled)
function rollManaNow() {
  const R = ST.roll,
    t = R.type || "",
    ts = curTraitSpell(),
    spell = t.startsWith("SPELL:") ? C.spell.find(x => x.tier === t.slice(6)) : null;
  if (spell) {
    const md = R.spMode || "Normal",
      tp = R.spType || "Single";
    return castExtras(manaAdj(boostAOE(fociCost(ST, spell.tier, tp, md, spell.pens), tp), true), tp);
  }
  if (ts) return castExtras(manaAdj(tsMana(ts), true), tsType(ts));
  return null;
}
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
    if (cmbN(ST) > 1) ap *= cmbN(ST);
    ap += dcExtra(ST) + optXAP(ST); // Dramatic Call, Flex, imbuing
    if (ST.cur.focus) ap = Math.max(ap, (ST.cur.focus | 0) + optXAP(ST)); // Focused Release: All AP
    if (spell || ts) mana = rollManaNow();
    else if (t === "BAR") note = "Mana = the number rolled";
    if (sr && sr.cost)
      Object.entries(sr.cost)
        .filter(([k]) => k !== "AP")
        .forEach(([k, v]) => (note += (note ? " · " : "") + v + " " + k));
  } catch (e) {
    return "";
  }
  if (!ap && mana == null && !note) return "";
  const tn = tauntNow(ST, key, spell, rollTargets()); // ignoring a taunt costs AP on top
  if (tn && tn.ap) ap += tn.ap;
  const short = ap > (ST.cur.ap | 0) || (mana != null && mana > (ST.cur.mm | 0));
  return `<span class="chip ${short ? "bad" : ""}" title="What this roll will cost (you have ${ST.cur.ap} AP, ${ST.cur.mm} Mana)">Cost: ${ap} AP${tn && tn.ap ? ` (${tn.ap} to ignore the taunt)` : ""}${mana != null ? " · " + mana + " Mana" : ""}${note ? " · " + esc(note) : ""}</span>`;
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
let S2_PARTS = { react: "", abil: "", roll: "" };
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
  const srUse = (() => {
    const sr = curSR();
    return sr && !sr.spell && sr.using ? sr.using : sr && sr.cxp ? cxpPart(sr.cxp) : "";
  })();
  if (srUse) R.part = srUse;
  else if (dsdPart(ST)) R.part = dsdPart(ST); // the Double-Sided Dildo in both: their Pussies do the Violating (reg/item-expendables.js)
  // Clear a saved Breast source while No Breasts is on. GK
  if (!zoneAvailable(ST, "B") && R.part === "Breasts") R.part = "";
  const usingParts = C.parts
    .filter(p => !/Main Body|Head/.test(p.n) || /Head/.test(p.n))
    .map(p => [
      p.n,
      (/^Tentacle/.test(p.n) ? tentLabel(ST, p.n) : p.n) +
        (ST.bound[p.n] ? " (bound)" : "") +
        (C.hpOf(p.n) <= 0 ? " (0 HP)" : "")
    ])
    .concat(hasCock ? [["Cock", "Cock" + (cockCovered ? " (covered)" : "")]] : [])
    .concat(zoneUse ? zoneUseParts(ST, C) : [])
    .concat(
      regRule(ST, "itemViolate") && R.type === "VIO"
        ? ST.items
            // Wrongful Insertion: Weight 1 or lighter (Dedicated Warrior ~Perversion~: up to 2 Weight)
            .filter(o => BYKEY[o.key] && itemProps(BYKEY[o.key], o).w <= (dwFor(ST, "itemViolate") ? 2 : 1))
            .map(o => ["Item: " + itemName(o), "Item: " + itemName(o)])
        : []
    )
    .concat(
      R.type === "VIO"
        ? ST.items
            .filter(o => o.eq && !o.dropped && BYKEY[o.key] && ((REGS[BYKEY[o.key].n] || {}).item || {}).violateWith)
            .map(o => ["Item: " + itemName(o), "Item: " + itemName(o)])
        : []
    )
    .concat(
      R.type === "VIO" && wornRule(ST, "headViolate") && C.hpOf("Head") > 0
        ? [["Item: " + wornRule(ST, "headViolate"), wornRule(ST, "headViolate") + " (Head)"]]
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
    .filter(i => i.eq && !i.dropped && itemIs(i, "weapon") && heldReady(i) && !adUnwilling(ST))
    .map(i => [i.id, (i.label || "Weapon") + " · " + (tierOf(BYKEY[i.key], i, 1) || ["?"])[0]]);
  const rtype = R.type;
  const isRoll = ROLLS.includes(rtype);
  const ts = curTraitSpell();
  const noRoll =
    (ts && (!ts.key || (SPELL_FX[ts.name] && !curSR()))) || (rtype.startsWith("SPELL:") && R.spMode === "Charge");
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
  const s2React =
      renderIncoming() +
      (ST.prompts.length ? `<div class="card prompts" style="margin-bottom:12px">${renderPrompts()}</div>` : ""),
    s2Abil = abilitiesHTML();
  let h = s2React + s2Abil + `<div class="rollgrid">`;
  const s2RollAt = h.length;
  const tab = rollTab();
  // Combat Roll card: compact, rarely used fields under "More"
  const tgtZone = `${R.vs && tabOf(R.vs) ? "" : `<div><label>Target</label>${sel("roll.target", TARGETS, R.target)}</div>`}<div><label>Zone mods</label>${sel("roll.zone2", ZONES, R.zone2 || "")}</div>`;
  const spTypeSel = rtype.startsWith("SPELL:")
    ? `<div><label>Spell type</label>${sel(
        "roll.spType",
        [
          ["Single", "Single-Target"],
          ["AOE", "AOE"],
          ["Omni", "Omni"]
        ],
        R.spType || "Single"
      )}</div>${tcWTPick(ST)}`
    : "";
  // the Spell's own choices: which roll Empower raises, a Combo Spell's Turns, a Custom Spell's
  const fxPick =
    ts && cboIs(ts.e.cdef)
      ? cboUI(ts.e.cdef)
      : ts && ts.e.cdef && !curSR()
        ? cxUI(ts.e.cdef) // a Custom Spell that isn't rolled
        : ts && (ts.name === "Empower" || ts.name === "Depower")
          ? `<div><label>${esc(ts.name)} roll</label>${sel(
              "roll.fxRoll",
              OFFR.map(r => [r, RNAME[r]]),
              R.fxRoll || "ATT"
            )}</div>${regRule(ST, "secondFxRoll") ? `<div><label>Second roll</label>${sel("roll.fxRoll2", [["", "—"]].concat(OFFR.map(r => [r, RNAME[r]])), R.fxRoll2 || "")}</div>` : ""}`
          : "";
  // the roll's own extra controls (casting mode, Trait Spell and item controls, toggles, Pay Mana with…): the beta composer shows these
  const spellExtra = `${
    rtype.startsWith("SPELL:")
      ? `<div><label>Casting mode</label>${sel(
          "roll.spMode",
          Object.keys(PK_MODES).map(k => [k, k + " (" + PK_MODES[k][0] + ")"]),
          R.spMode || "Normal"
        )}</div>${spellForms(ST).length ? `<div><label>Cast as</label>${sel("roll.spForm", [["", "Combat Spell"]].concat(spellForms(ST).map(n => [n, n])), spellFormOn(ST) ? R.spForm : "")}</div>` : ""}`
      : ""
  }${ts ? tsControls(ts) + fxPick : ""}${peUseCtl()}${(() => {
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
    if (k && OFFR.includes(k) && regRule(ST, "charge"))
      x += tg("Charge! (move Near from Far first)", "roll.charge", R.charge);
    if (k === "ATT" && regRule(ST, "trickShot") && trickAmmo(ST))
      x += tg("Trick Shot (they must roll under)", "roll.trick", R.trick);
    if (rapidCastNow() && regRule(ST, "rapidFire"))
      x += tg(
        `Rapid Fire (cast ${rapidFireCasts() === 3 ? "three times" : "twice"}, 1 AP)`,
        "roll.rapidFire",
        R.rapidFire
      );
    return x;
  })()}${regRule(ST, "assassin") && (rtype === "ATT" || rtype.startsWith("SPELL:")) ? `<div class="shrink"><label>&nbsp;</label>${chk("roll.assassin", R.assassin, "Assassin ×2 (after Surfacing / stealth / teleport)")}</div>` : ""}${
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
  const spellBits =
    spTypeSel +
    spellExtra +
    (cxpRollAs() === "ATT"
      ? `<div><label>Weapon</label>${sel("roll.weapon", [["", "Unarmed / all EPD"]].concat(weapons), R.weapon)}</div>`
      : "");
  const notes = `${R.counter && R.vs === R.counter.vs ? `<div class="small warnline" style="margin-top:6px">${R.counter.kind === "parry" ? `Parry counter vs ${esc(tabName(tabOf(R.vs) || { id: {} }))}: no AP; they can defend against it.` : `Counter Dodge vs ${esc(tabName(tabOf(R.vs) || { id: {} }))}: no AP, undodgeable, hits automatically unless they have ${esc(DTF)}.`} <button class="sm" data-a="counterCancel">Cancel counter</button></div>` : ""}${ts ? `<div class="small muted" style="margin-top:4px">${esc(ts.e.meta || "")} · effect from the rule text (no automatic damage)</div>` : ""}`;
  const diceOvr = `<div><label>${chk("roll.override", R.override, "Override dice")}</label>${num("roll.ovr", R.ovr)}</div>
   ${ST.id.type !== "Enemy" ? `<div><label>Corruption to spend (${ST.cur.corrSpent}/${Math.abs(C.corr)} used)</label>${num("roll.corr", R.corr)}</div>` : ""}`;
  const diceRow = `<div><label>Dice (auto)</label><input value="${autoD ? "d" + autoD : "disabled"}" disabled></div>
   ${diceOvr}
   <div><label>Situational ±</label>${num("roll.sit", R.sit)}</div>`;
  // warnings under the Roll button (also shown by the beta composer)
  const rollWarn = `${R.part === "Cock" && !hasCock ? `<span class="warnline">This character has no Cock.</span>` : ""}`;
  const look = noRoll || rtype ? rollLook(ST) : { L: [], may: [] },
    stopLines = look.L.map(x => `<span class="badline">✕ ${esc(stopTxt(x))}</span>`)
      .concat(look.may.map(x => `<span class="warnline">${esc(x)}</span>`))
      .join("");
  const rollBtn = `<div class="flex" style="margin-top:10px">${noRoll ? `<button class="alt rollwide" data-a="rollCombat"${look.off ? " disabled" : ""} title="No roll needed: spends the cost and applies the effect">${look.free ? "Cast anyway" : "Cast"}</button>` : `<button class="alt rollwide" data-a="rollCombat"${look.off ? " disabled" : ""} data-tip="${tip(combatPreview())}">${look.free ? "Roll anyway" : "Roll"}${autoD ? " d" + autoD : ""}</button>`}${rollCostPreview()}${offRollUI()}${stopLines}${rollWarn}</div>`;
  const result = `<div class="flex" style="margin-top:10px;align-items:stretch"><div class="result copyable" data-a="copyRoll" data-k="C" title="Click to copy a summary of this roll">${R.lastC ? R.lastC.total : "–"}</div><div class="calc" style="flex:1">${R.lastC ? esc(R.lastC.calc) : "Roll to see the breakdown."}</div></div>${vigilButton() ? `<div class="flex" style="margin-top:6px">${vigilButton()}</div>` : ""}`;
  const partWarn = (() => {
    const w = partActWarn(ST, R.part, R.type);
    return w ? `<div class="warnline">${esc(w)} (Body Part Actions).</div>` : "";
  })();
  const typeRow = `<div class="row"><div><label>Roll type</label>${sel("roll.type", rollTypeOptions(tab), rtype)}</div>
   <div><label>Using body part</label>${sel("roll.part", usingParts, R.part, srUse ? "disabled" : "")}</div></div>${partWarn}`;
  const tabBtn = (k, l) => `<button class="${tab === k ? "on" : ""}" data-a="rollTab" data-k="${k}">${l}</button>`;
  h += `<div class="card rollcard" data-j="roll"><h4>Rolls <span class="r tiny muted">hover Roll for the breakdown</span></h4><div class="tabs">${tabBtn("off", "Offensive")}${tabBtn("reac", "Reactionary")}${tabBtn("sens", "Sensitivity")}</div>`;
  if (tab !== "sens")
    h += `${typeRow}${spellBits ? `<div class="row" style="margin-top:8px">${spellBits}</div>` : ""}${notes}${vsControls()}${rollBtn}${result}
   <details class="more" data-a="rollMore" ${ST.ui.rollMore ? "open" : ""}><summary>More ▾ <span class="muted">target · zone · dice override · corruption · situational</span></summary><div class="row" style="margin-top:6px">${tgtZone}</div><div class="row" style="margin-top:6px">${diceRow}</div></details>`;
  // sensitivity
  // Replace a saved Breast or Nipple Sensitivity zone and hide both options. GK
  if (!zoneAvailable(ST, R.zone)) R.zone = "P";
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
  ].filter(([z]) => zoneAvailable(ST, z));
  if (C.parts.some(p => /Tail/.test(p.n))) zoneOpts.push(["TAIL", "Tail"]);
  if (C.flags.earZone) zoneOpts.push(["EARS", "Ears"]);
  if (C.parts.some(p => p.n === "Snake Body")) zoneOpts.push(["SNAKE", "Snake Body"]);
  if (C.parts.some(p => /Tentacle/.test(p.n))) zoneOpts.push(["TENT", "Tentacle"]);
  const sensCloth = `<div><label>Clothing on zone</label>${sel(
    "roll.cloth",
    [
      ["auto", "Auto: " + cp.txt + (cp.v ? " (" + cp.v + ")" : "")],
      ["0", "Exposed (0)"],
      ["-4", "Underwear (−4)"],
      ["-6", "Outerwear (−6)"],
      ["-10", "Overwear (−10)"]
    ],
    R.cloth
  )}</div>`;
  const sensPen = `<div><label>Penetration ×</label><input value="${hole ? "×" + pm + " (" + hole + " Stage " + stg + ")" : "—"}" disabled></div>`;
  const sensMult = `<div><label>PP multiplier</label>${num("roll.ppMult", R.ppMult, "", "step=0.5")}</div>`;
  const sensWarn = `${cp.armor && R.cloth === "auto" && R.src === "Lewd" ? `<div class="warnline">Armor covers this zone: Lewd has no effect.</div>` : ""}${(() => {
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
  })()}`;
  const sensMore = `<div><label>Situational ±</label>${num("roll.sit2", R.sit2)}</div>${ST.id.type !== "Enemy" && C.corr ? `<div><label>Corruption to spend (${ST.cur.corrSpent | 0}/${Math.abs(C.corr)} used${C.corr < 0 ? ", lowers the roll" : ""})</label>${num("roll.corr2", R.corr2, "", 'min="0"')}</div>` : ""}
   <div><label>${chk("roll.sovr", R.sovr, "Override dice")}</label>${num("roll.sovrD", R.sovrD)}</div>`;
  if (tab === "sens")
    h += `<div class="small muted" style="margin-bottom:6px">${esc(ZONENAME[zone] || zone)}${stg ? " · Stage " + stg : ""} · d${C.dice.SEN} <button class="sm" data-a="sensMods" data-k="ref" title="The Sensitivity Modifiers tab in the Combat Dashboard">Sensitivity modifiers ▸</button></div>
   <div class="row"><div><label>Zone hit</label>${sel("roll.zone", zoneOpts, zone)}</div><div><label>Source</label>${sel("roll.src", ["Lewd", "Violate", "Other / forced"], R.src)}</div>
   ${sensCloth}</div>
   <div class="row" style="margin-top:8px"><div><label>Dice (auto)</label><input value="d${d.SEN}" disabled></div>
   ${sensPen}
   ${sensMult}</div>
   <div class="small" style="margin-top:8px">Applied automatically: ${
     ["sensPP", "sensMana", "sensDmg", "sensTemp"]
       .filter(auto)
       .map(
         k => ({ sensPP: "PP", sensMana: "Mana loss", sensDmg: "Main Body damage", sensTemp: "temporary penalties" })[k]
       )
       .join(", ") || "nothing"
   } <button class="sm" data-a="autoOpen">Automation settings…</button></div>
   ${sensWarn}
   <div class="flex" style="margin-top:10px"><button class="alt" data-a="rollSens" data-tip="${tip(sensPreview())}">Roll Sensitivity</button><button class="primary" data-a="climax">Climax (PP −800)</button><button class="sm" data-a="masturbate" title="1 AP in battle: a Lewd Roll on this zone (not under Armor); no Sensitivity Roll unless forced">Masturbate</button>${exposeButtons()}<span class="small muted">Sensitivity rolls this turn: ${ST.cur.sensThisTurn}${ST.cur.sensThisTurn >= 2 ? " · Neutral Actions disabled if a result ≥26" : ""}${ST.cur.sensThisTurn >= 4 ? " · Offensive Actions disabled if a result ≥51" : ""}</span></div>
   <div class="flex" style="margin-top:10px;align-items:stretch"><div class="result copyable" data-a="copyRoll" data-k="S" title="Click to copy a summary of this roll">${R.lastS ? R.lastS.total : "–"}</div><div class="calc" style="flex:1">${R.lastS ? esc(R.lastS.calc) : "Roll to see the result, PP, Mana loss and damage."}</div></div>
   <details class="more" data-a="rollMore" ${ST.ui.rollMore ? "open" : ""}><summary>More ▾ <span class="muted">dice override · situational</span></summary><div class="row" style="margin-top:6px">${sensMore}</div></details>`;
  h += `</div>`;
  // the pieces the beta layout places itself (beta.js): React, abilities, the Rolls card
  S2_PARTS = {
    react: s2React,
    abil: s2Abil,
    roll: h.slice(s2RollAt),
    extra: spellExtra,
    notes,
    diceOvr,
    zone2: `<div><label>Zone mods</label>${sel("roll.zone2", ZONES, R.zone2 || "")}</div>`,
    manual:
      (R.vs && tabOf(R.vs)) || (!R.target && rollTargets().length)
        ? ""
        : `<div><label>Their body part (no character)</label>${sel("roll.target", TARGETS, R.target)}</div>`,
    warn: partWarn + rollWarn,
    vigil: vigilButton(),
    noRoll,
    sens: { cloth: sensCloth, pen: sensPen, mult: sensMult, warn: sensWarn, more: sensMore },
    using: usingParts
  };
  // log
  h += `<details class="card rolllog" ${(layoutOn() ? ST.ui.logOpenSplit !== false : ST.ui.logOpen1 !== false) ? "open" : ""} data-a="logToggle"><summary style="cursor:pointer;font-weight:700;display:flex;align-items:center;gap:8px">Roll log <span class="small muted">(${ST.log.length})</span><span style="margin-left:auto" class="flex"><button class="sm" data-a="exportLog" title="This character's log">Export</button><button class="sm" data-a="clOpen" title="Every character's log in one file, in the order things happened">Combat log (all)</button><button class="sm danger" data-a="clearLog">Clear log</button></span></summary>
   <div style="margin-top:8px">${ST.log.map((l, li) => `<div class="logrow copyable ${l.cls || ""}" data-a="copyLog" data-i="${li}" style="border-left:3px solid ${sideColor(sideOf(logActor(ST, l)))};padding-left:6px" title="Click to copy${l.code ? " (with its import code)" : ""}">${rtChip(l)}<b>${esc(l.title)}</b>${l.code ? ' <span class="chip">code</span>' : ""} ${esc(l.body || "")} <span class="muted">· Turn ${l.turn}</span>${l.mods ? `<div class="mods">${esc(l.mods)}</div>` : ""}</div>`).join("") || '<div class="muted small">No rolls yet.</div>'}</div></details></div>`;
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
        `<div class="prompt"><b>⚠ ${esc(p.title)}:</b> ${esc(p.text)}${p.sent ? ` <span class="muted small">Sent in state ${p.sent | 0}.</span>` : ""}<div class="flex" style="margin-top:6px">${p.btns.map((b, i) => `<button class="sm ${b.cls || ""}" data-a="promptBtn" data-id="${p.id}" data-i="${i}">${esc(b.label)}</button>`).join("")}<button class="sm" data-a="promptDismiss" data-id="${p.id}">Dismiss</button></div></div>`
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
            : ST.pen && ST.pen.Body != null && z === "NE" // Amorphous Blob, Semi-Solid: Unusual Penetration
              ? "Body"
              : ST.pen && ST.pen.Breasts != null && (z === "B" || z === "N")
                ? "Breasts"
                : null;
}
function chaDice() {
  const o = ST.chars.find(o => BYKEY[o.key] && BYKEY[o.key].n === "Chastity Barrier");
  const f = o ? o.fails | 0 : 0;
  if (o && malphasOn(ST)) return 100; // Impregnable
  return [100, 75, 50, 25, 10][f] || 0;
}
