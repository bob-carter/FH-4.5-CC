// ======================= NEW LAYOUT (beta) =======================
// The beta layout: a Play page with up to four character columns (React on top, Act under it, the Combat Dashboard below)
// and one Combat Log for everyone beside them; a Sheet page with the active character's full sheet in tabs; a Table setup
// for how the table plays (GM runs everyone, players run their own, solo); a Recap of what happened since it was last
// shared; Send and Paste for keeping sheets in step. It draws with the same section renderers and runs the same actions as
// the classic layout (More › Classic layout switches back), so no rule changes here. Rendering only: the test harness
// replaces render(), so none of this runs in the goldens.
// var, not let: render() and layoutOn() read these during boot (actions-events.js), before this file has run
var BETA_MODE = "", // the beta page on screen ("play" or "sheet"), "" in the classic layout; layoutOn() follows it
  BETA_LIVE = false, // set by the first beta drawing; the auto-react hook does nothing before it
  BETA_READY = false; // this file has run: render() may draw the beta layout
let BETA_RECAP = { who: "all", since: "last" };
const betaOn = () => !SETTINGS.classic;
const TABLE_MODES = {
  gm: [
    "GM runs everyone",
    "One sheet holds every character. Players say what they do; the GM clicks their rolls and reactions and shares a Recap."
  ],
  players: [
    "Players run their own",
    "Each player's sheet controls their character and sends rolls and states to the GM. The GM's sheet runs everyone else and sends back."
  ],
  solo: ["Solo", "You run every character on this sheet. Enemies can answer rolls on their own."]
};
// the table setup, kept on this sheet only (ENC_LOCAL): another sheet's state never changes it
function tableOf() {
  const T = (ENC.table = ENC.table || {});
  if (!TABLE_MODES[T.mode]) T.mode = "solo";
  T.recap = T.recap || {};
  if (T.ask === undefined) T.ask = true;
  if (T.autoEnemy === undefined) T.autoEnemy = false;
  T.me = T.me || "GM";
  return T;
}
const tblPlayer = t => (t.id.type !== "Enemy" && String(t.id.player || "").trim()) || "";
const tblPlayers = () => [...new Set(TABS.map(tblPlayer).filter(Boolean))];
// who controls a character, as the table setup says
function tblOwner(t) {
  const T = tableOf(),
    p = tblPlayer(t);
  if (T.mode !== "players") return p ? p : "GM";
  return p || "GM";
}
function tblPreset() {
  const T = tableOf();
  TABS.forEach(t => {
    if (T.mode === "players") t.ctl = tblOwner(t) === T.me;
    else t.ctl = true;
  });
}

// the characters in the Play columns: those still open (a closed or replaced character can linger in the layout for one drawing)
function betaPanes() {
  if (!TABS.includes(ST) && TABS.length) {
    ST = TABS[0];
    C = compute(ST);
  }
  return TABS.length > 1 ? paneList().filter(s => s && TABS.includes(s)) : [ST];
}

// ---- top bar
function betaTop() {
  const T = tableOf(),
    page = LAYOUT.page === "sheet" ? "sheet" : "play";
  const mode =
    TABLE_MODES[T.mode][0] + (T.mode === "players" ? " · this sheet: " + (T.me === "GM" ? "the GM" : T.me) : "");
  const sendN = betaSendCount();
  const pg = (k, l) => `<button class="${page === k ? "on" : ""}" data-a="bPage" data-v="${k}">${l}</button>`;
  return `<div class="btop1"><span class="bbrand">Fallen Heroine 4.5</span><span class="pill btn ver" data-a="showVersion" title="${esc(APP.name)} v${esc(APP.version)}: click for the changelog">v${esc(APP.version)}</span>
   <span class="bseg bpages">${pg("play", "Play")}${pg("sheet", "Sheet: " + esc(tabName(ST)))}</span>
   <button class="bmode" data-a="bTable" title="Table setup: how your table plays and who controls each character">${esc(mode)} ▾</button>
   <span class="bsync">${syncWalkBar()}${T.mode === "players" ? `<button class="sm ${sendN ? "primary" : ""}" data-a="bSend" title="Copy what the other sheets need from this one">Send${sendN ? " · " + sendN : ""}</button><button class="sm" data-a="importOpen" title="Paste what another sheet sent">Paste</button>` : ""}<button class="sm" data-a="bRecap" title="What happened since you last shared it, ready to paste">Recap${betaNewCount() ? " · " + betaNewCount() : ""}</button></span>
   <span class="bmore"><button class="sm" data-a="bMenu" aria-haspopup="true" aria-expanded="${BETA_MENU ? "true" : "false"}">More ▾</button>${BETA_MENU ? betaMenu() : ""}</span></div>
   <div class="btop2">${betaChips()}</div>`;
}
let BETA_MENU = false;
function betaMenu() {
  const it = (a, l, t, x) => `<button class="bmi" data-a="${a}" ${x || ""} title="${esc(t || "")}">${l}</button>`;
  return `<div class="bmenu" role="menu">${it("bTable", "Table setup…")}${it("saves", "Characters…", "Saved characters, the Compendium, files")}${it("autoOpen", "Automation…", "What the sheet changes on its own")}${it("importOpen", "Import / Paste…")}${it("syncExpEnc", "Copy encounter state")}${it("syncExpChar", "Copy " + esc(tabName(ST)) + "'s state")}${it("clOpen", "Export combat log…")}${it("rewindOpen", "Rewind…", "Roll a character back to the end of one of their last 10 turns")}
   <div class="bmsep"></div><div class="bml">Theme</div><div class="bseg">${["dull", "light", "auto"].map(v => `<button class="${(ST.ui.theme || "dull") === v || (v === "dull" && ST.ui.theme === "dark") ? "on" : ""}" data-a="bTheme" data-v="${v}">${{ dull: "Dull blue", light: "Light", auto: "System" }[v]}</button>`).join("")}</div>
   <div class="bml">Density</div><div class="bseg">${["compact", "comfy"].map(v => `<button class="${(ST.ui.density || "compact") === v ? "on" : ""}" data-a="bDensity" data-v="${v}">${v === "compact" ? "Compact" : "Comfortable"}</button>`).join("")}</div>
   <div class="bmsep"></div>${it("bClassic", "Classic layout", "Go back to the old layout (More › New layout returns here)")}</div>`;
}
// one chip per character: who is shown in a column, who controls them, rolls waiting on them
function betaChips() {
  const shown = new Set(betaPanes().map(TAB_ID));
  return `<div class="bchips">${TABS.map((s, i) => {
    const n = (s.incoming || []).length,
      own = betaBadge(s, true);
    return `<span class="bchip ${s === ST ? "on" : ""} ${shown.has(TAB_ID(s)) ? "shown" : ""}" data-a="bShow" data-i="${i}" style="--side:${sideColor(sideOf(s))}" title="${esc(tabName(s))} · ${esc(s.id.type === "Enemy" ? s.enemy.cat : s.id.type)}${own ? " · " + esc(own) : ""}: click to show in a column">${s.id.img ? `<img class="thumb" src="${esc(s.id.img)}" alt="">` : `<i class="dot"></i>`}<b>${esc(tabName(s))}</b>${own ? `<span class="tiny muted">${esc(own)}</span>` : ""}${n ? `<span class="badge" title="${n} roll${n > 1 ? "s" : ""} to answer">${n}</span>` : ""}<button class="x" data-a="tabClose" data-i="${i}" title="Close ${esc(tabName(s))}">✕</button></span>`;
  }).join(
    ""
  )}<button class="sm" data-a="tabNew" title="New blank character">+ New</button><button class="sm" data-a="tabDup" title="Copy the active character (e.g. several identical enemies)">Duplicate</button>
   <span class="bcolsel" title="How many characters to show side by side">Columns ${[1, 2, 3, 4].map(k => `<button class="${paneCount() === k || (k === 1 && TABS.length < 2) ? "on" : ""}" data-a="bCols" data-v="${k}" ${k > TABS.length ? "disabled" : ""}>${k}</button>`).join("")}</span></div>`;
}
// who controls a character, in a few words (the column header and the chips)
function betaBadge(s, short) {
  const T = tableOf();
  if (T.mode === "solo") return "";
  if (T.mode === "gm") {
    const p = tblPlayer(s);
    return p ? (short ? p : "Played by " + p) : short ? "" : "GM";
  }
  if (s.ctl) return short ? "here" : "Controlled here";
  const o = tblOwner(s);
  return short ? (o === "GM" ? "GM's" : o + "'s") : "Copy from " + (o === "GM" ? "the GM's" : o + "'s") + " sheet";
}

// ---- Play page
function betaRender() {
  BETA_LIVE = true;
  const app = document.querySelector("#app");
  document.body.classList.add("beta");
  document.body.classList.remove("split");
  const page = LAYOUT.page === "sheet" ? "sheet" : "play";
  BETA_MODE = page;
  if (page === "sheet") {
    $("#topbar").innerHTML = betaTop();
    app.innerHTML = betaSheet();
    enhanceCollapsibles(app);
    document.documentElement.style.setProperty("--hdr", (document.querySelector("#topbar").offsetHeight | 0) + "px");
    return;
  }
  const panes = betaPanes(); // first: it moves ST off a character that was just closed
  const act = ST,
    actC = C,
    keep = {};
  app
    .querySelectorAll(".pane")
    .forEach(p => (keep[p.dataset.pane] = p.querySelector(".bcolbody") ? p.querySelector(".bcolbody").scrollTop : 0));
  const railTop = app.querySelector(".blog") ? app.querySelector(".blog").scrollTop : 0;
  let cols = "";
  try {
    panes.forEach((s, i) => {
      ST = s;
      C = s === act ? actC : compute(s);
      cols += betaColumn(s, i, s === act);
    });
  } finally {
    ST = act;
    C = actC;
  }
  $("#topbar").innerHTML = betaTop();
  const n = Math.max(1, panes.length);
  app.innerHTML = `${TABS.length > 1 ? `<details class="bpos" ${LAYOUT.posOpen ? "open" : ""} data-a="bPosToggle"><summary><b>Encounter &amp; positions</b> <span class="muted small">groups, Near / Far / Distant, teams</span></summary>${renderPositions()}</details>` : ""}
   <div class="bplay ${LAYOUT.logHide ? "nolog" : ""}"><div class="bcols" style="--n:${n}">${cols}</div>${LAYOUT.logHide ? `<button class="blogshow" data-a="bLogShow" title="Show the Combat Log">Log ▸</button>` : betaRail()}</div>`;
  document.documentElement.style.setProperty("--hdr", (document.querySelector("#topbar").offsetHeight | 0) + "px");
  app.querySelectorAll(".pane").forEach(p => {
    const s = tabOf(p.dataset.pane),
      prev = ST;
    ST = s;
    enhanceCollapsibles(p);
    ST = prev;
    const b = p.querySelector(".bcolbody");
    if (b && keep[p.dataset.pane]) b.scrollTop = keep[p.dataset.pane];
  });
  const rail = app.querySelector(".blog");
  if (rail) rail.scrollTop = railTop;
}
function betaColumn(s, i, isAct) {
  let body;
  if (paneView(s) === "full") body = sheetBody(true);
  else {
    renderS2(); // fills S2_PARTS: incoming rolls and prompts, abilities, the Rolls card
    const P = S2_PARTS;
    body =
      renderForms() +
      renderMech() +
      betaReact(s, P) +
      `<section class="bsec bact"><div class="bsh">Act <span class="muted small">roll, cast, use an ability</span></div>${P.roll}${P.abil}</section>` +
      renderS3();
  }
  return `<div class="pane bcol ${isAct ? "active" : ""} ${(s.incoming || []).length ? "waiting" : ""}" data-pane="${TAB_ID(s)}" style="--side:${sideColor(sideOf(s))}">${betaColHead(s, i, isAct)}<div class="bcolbody">${body}</div></div>`;
}
function betaColHead(s, i, isAct) {
  const d = C.dice,
    T = tableOf(),
    badge = betaBadge(s),
    dz = k => (d[k] ? "d" + d[k] : "✕");
  const sub =
    (s.id.type === "Enemy" ? s.enemy.cat : s.id.type + " · Level " + s.lvl.level) +
    (TABS.length > 1 && groupOf(s) ? " · " + groupLabel(groupOf(s)) : "") +
    (hasHenshin(s) && isTransformed(s) ? " · ✦ " + formName(s) : "");
  const pick =
    TABS.length > 1
      ? `<select class="bpick" data-a="paneSet" data-ev="change" data-i="${i}" title="Show another character in this column">${TABS.map(t => `<option value="${TAB_ID(t)}" ${t === s ? "selected" : ""}>${esc(tabName(t))}</option>`).join("")}</select>`
      : "";
  return `<div class="bhead"><div class="bh1">${s.id.img ? `<img class="bav" src="${esc(s.id.img)}" alt="">` : ""}<div class="bname"><b>${esc(tabName(s))}</b><span class="muted small">${esc(sub)}</span></div>${badge ? `<span class="bbadge ${s.ctl || T.mode !== "players" ? "here" : "copy"}">${esc(badge)}</span>` : ""}${isAct ? "" : `<span class="tiny muted bact-hint">click to make active</span>`}</div>
   <div class="bh2">${pick}${viewSeg(s)}</div>${betaBars(s, C)}<div class="bdice small muted">Combat ${dz("ATT")} · Evasion ${dz("EVA")} · Lewd ${dz("LEW")} · Sensitivity d${d.SEN}</div>${T.mode === "players" && !s.ctl ? `<div class="bcopy small">${esc(tabName(s))} is played on ${esc(tblOwner(s) === "GM" ? "the GM's" : tblOwner(s) + "'s")} sheet. What you see here is their last pasted state; pasting their next one replaces it.</div>` : ""}</div>`;
}
function betaBars(s, sC) {
  const mb = sC.parts.find(p => p.n === "Main Body") || sC.parts[0];
  const hp = mb ? [sC.hpOf(mb.n), sC.maxOf(mb.n)] : [0, 0];
  const row = (k, cu, mx, cls) =>
    `<div class="bbar ${cls}"><span class="k">${esc(k)}</span><span class="track"><i style="width:${mx > 0 ? Math.max(0, Math.min(100, (cu / mx) * 100)) : 0}%"></i></span><b class="v">${cu}<span class="sub">/${mx}</span></b></div>`;
  return `<div class="bbars">${row(mb ? mb.n : "HP", hp[0], hp[1], "hp" + (hp[1] && hp[0] / hp[1] <= 0.25 ? " low" : ""))}${row("Mana", s.cur.mm, sC.stats.MM, "mm")}${row("PP", s.cur.pp, sC.ppMax, "pp")}</div>
   <div class="bpills"><span>AP <b>${s.cur.ap}/${sC.stats.AP}</b></span><span title="Mana Recovery">MR <b>${sgn(sC.stats.MR)}</b></span><span>SP <b>${s.cur.sp}/${sC.stats.SP}</b></span>${s.id.type !== "Enemy" ? `<span>Corruption <b>${sC.corr}</b></span>` : ""}<span>Turn <b>${s.cur.turn}</b></span></div>`;
}
function betaReact(s, P) {
  const T = tableOf(),
    n = (s.incoming || []).length,
    pr = (s.prompts || []).length;
  if (!n && !pr)
    return `<section class="bsec breact idle"><div class="bsh">React <span class="muted small">nothing to answer</span></div></section>`;
  let tell = "";
  if (T.mode === "gm" && tblPlayer(s) && T.ask && n)
    tell = `<div class="bask">Ask ${esc(tblPlayer(s))} how ${esc(tabName(s))} reacts, then click their choice. <button class="sm" data-a="bAskCopy">Copy the question</button></div>`;
  if (T.mode === "players" && !s.ctl && n)
    tell = `<div class="bask">${esc(tabName(s))} answers on ${esc(tblOwner(s) === "GM" ? "the GM's" : tblOwner(s) + "'s")} sheet: Send, and they react there.</div>`;
  const autoBtn =
    n && s.id.type === "Enemy" && (T.mode !== "players" || s.ctl)
      ? `<button class="sm" data-a="bAutoReact" title="Roll this character's reactions in order (the first contest each time) until every roll is answered">Auto-react</button>`
      : "";
  return `<section class="bsec breact on" data-j="inc"><div class="bsh">React <span class="bcount">${n + pr}</span>${autoBtn}</div>${tell}${P.react}</section>`;
}
// the Combat Log beside the columns: everyone's log lines in the order they happened, newest on top
function betaGather(from) {
  const L = [];
  TABS.forEach(t =>
    (t.log || [])
      .slice()
      .reverse()
      .forEach((l, k) => {
        if ((l.t || 0) > (from || 0))
          L.push({ t, l, i: t.log.length - 1 - k, who: tabName(t), col: sideColor(sideOf(logActor(t, l))) });
      })
  );
  return L.sort((a, b) => (a.l.t || 0) - (b.l.t || 0));
}
const betaQuiet = l => /^(Triggered|Not asked|Example encounter opened)/.test(l.title || "");
function betaNewCount() {
  const T = tableOf();
  return betaGather(T.recap.all || betaBattleStart()).filter(x => !betaQuiet(x.l)).length;
}
function betaBattleStart() {
  let b = 0;
  TABS.forEach(t => (t.log || []).forEach(l => l.title === "Battle started" && (l.t || 0) > b && (b = l.t || 0)));
  return b ? b - 1 : 0;
}
function betaRail() {
  const T = tableOf(),
    f = LAYOUT.logF || "all",
    shown = new Set(betaPanes().map(TAB_ID)),
    mark = T.recap.all || 0;
  let L = betaGather(0);
  if (f === "shown") L = L.filter(x => shown.has(TAB_ID(x.t)));
  if (f === "active") L = L.filter(x => x.t === ST);
  if (f === "rolls") L = L.filter(x => x.l.rt || /Roll|roll/.test(x.l.title || ""));
  const total = L.length;
  L = L.reverse().slice(0, 250);
  let lastTurn = null;
  const rows = L.map(x => {
    const tn = x.l.turn | 0,
      head = tn !== lastTurn ? `<div class="blturn">Turn ${tn}</div>` : "";
    lastTurn = tn;
    return `${head}<div class="blrow copyable ${x.l.cls || ""} ${(x.l.t || 0) > mark ? "new" : ""}" data-a="bCopyLine" data-u="${TAB_ID(x.t)}" data-i="${x.i}" style="--c:${x.col}" title="Click to copy${x.l.code ? " (with its import code)" : ""}"><b class="blwho">${esc(x.who)}</b> ${rtChip(x.l)}<b>${esc(x.l.title)}</b>${x.l.code ? ' <span class="chip">code</span>' : ""} <span class="blbody">${esc(x.l.body || "")}</span>${x.l.mods ? `<div class="mods">${esc(x.l.mods)}</div>` : ""}</div>`;
  }).join("");
  const fb = (k, l) => `<button class="${f === k ? "on" : ""}" data-a="bLogF" data-v="${k}">${l}</button>`;
  const nNew = betaNewCount();
  return `<aside class="brail"><div class="brh"><b>Combat Log</b><span class="muted small">${total} line${total === 1 ? "" : "s"}${nNew ? " · " + nNew + " new since the last Recap" : ""}</span><button class="sm bx" data-a="bLogHide" title="Hide the log">◂</button></div>
   <div class="brh2"><span class="bseg">${fb("all", "Everyone")}${fb("shown", "Columns")}${fb("active", esc(tabName(ST)))}${fb("rolls", "Rolls")}</span></div>
   <div class="brh2"><button class="sm primary" data-a="bRecap">Recap…</button>${tableOf().mode === "players" ? `<button class="sm" data-a="bSend">Send…</button><button class="sm" data-a="importOpen">Paste…</button>` : ""}<button class="sm" data-a="clOpen" title="Every character's log as a file">Export…</button></div>
   <div class="blog">${rows || '<div class="muted small" style="padding:10px">Nothing yet. Rolls, reactions and changes from every character appear here in order.</div>'}</div></aside>`;
}

// ---- Sheet page: the active character's full sheet, by tab
const SHEET_TABS = [
  ["build", "Build", ["s1", "s5", "s5a", "s6", "s8"]],
  ["gear", "Gear", ["s7"]],
  ["body", "Body & Pleasure", ["s3", "s4"]],
  ["rolls", "Rolls & log", ["s2"]],
  ["text", "Text sheet", ["s9"]],
  ["all", "Everything", ["s1", "s2", "s3", "s7", "s4", "s5", "s5a", "s6", "s8", "s9"]]
];
const SEC_FN = {
  s1: () => renderS1(),
  s2: () => renderS2(),
  s3: () => renderS3(),
  s7: () => renderS7(),
  s4: () => renderS4(),
  s5: () => renderS5(),
  s5a: () => renderS5a(),
  s6: () => renderS6(),
  s8: () => renderS8(),
  s9: () => renderS9()
};
function betaSheet() {
  const k = SHEET_TABS.some(x => x[0] === LAYOUT.sheetTab) ? LAYOUT.sheetTab : "build",
    tab = SHEET_TABS.find(x => x[0] === k);
  const nav = SHEET_TABS.map(
    ([id, l]) => `<button class="${id === k ? "on" : ""}" data-a="bSheetTab" data-v="${id}">${l}</button>`
  ).join("");
  return `<div class="bsheet"><div class="bsheethead"><div class="bname"><b>${esc(tabName(ST))}</b><span class="muted small">${esc(ST.id.type === "Enemy" ? ST.enemy.cat : ST.id.type + " · Level " + ST.lvl.level)}</span></div><div>${betaBars(ST, C)}</div><button class="sm" data-a="bPage" data-v="play">◂ Back to Play</button></div>
   <nav class="bseg bsheetnav">${nav}</nav>${k === "build" || k === "all" ? renderForms() + renderMech() : ""}${tab[2].map(id => SEC_FN[id]()).join("")}</div>`;
}

// ---- Recap: what happened since it was last shared, for everyone, one player or a journal
function betaRecapFrom(who, since) {
  const T = tableOf();
  if (since === "all") return 0;
  if (since === "battle") return betaBattleStart();
  return T.recap[who] || betaBattleStart();
}
function betaRecapText(who, since) {
  const from = betaRecapFrom(who, since);
  let L = betaGather(from).filter(x => !betaQuiet(x.l));
  if (who !== "all" && who !== "journal") {
    const mine = TABS.filter(t => tblPlayer(t) === who).map(tabName);
    L = L.filter(
      x => mine.includes(x.who) || mine.some(n => (x.l.body || "").includes(n) || (x.l.title || "").includes(n))
    );
  }
  if (!L.length) return "";
  const out = [];
  if (who === "journal") {
    let turn = null,
      para = [];
    const flush = () => para.length && out.push((turn ? "Turn " + turn + ". " : "") + para.join(" "));
    L.forEach(x => {
      const tn = x.l.turn | 0;
      if (tn !== turn) {
        flush();
        para = [];
        turn = tn;
      }
      const b = asc(x.l.body || "")
        .replace(/\s+/g, " ")
        .trim();
      para.push(asc(x.who) + ": " + asc(x.l.title) + (b ? " (" + b + ")" : "") + ".");
    });
    flush();
    return out.join("\n\n");
  }
  const mine =
    who === "all"
      ? ""
      : TABS.filter(t => tblPlayer(t) === who)
          .map(tabName)
          .join(", ");
  out.push(
    who === "all" ? "Since the last post:" : "For " + who + (mine ? " (" + mine + ")" : "") + ", since the last post:"
  );
  let turn = null;
  L.forEach(x => {
    const tn = x.l.turn | 0;
    if (tn !== turn) {
      out.push("— Turn " + tn + " —");
      turn = tn;
    }
    out.push(asc(x.who) + ": " + clRowText(x, {}));
  });
  // what each player still has to answer
  const wait = TABS.filter(t => (t.incoming || []).length && (who === "all" || tblPlayer(t) === who));
  if (wait.length)
    out.push(
      "",
      "Waiting: " +
        wait
          .map(t => tabName(t) + " (" + t.incoming.map(p => p.from + "'s " + p.label + " " + p.total).join(", ") + ")")
          .join("; ")
    );
  return out.join("\n");
}
function betaRecapOpen() {
  const R = BETA_RECAP,
    players = tblPlayers();
  if (R.who !== "all" && R.who !== "journal" && !players.includes(R.who)) R.who = "all";
  const txt = betaRecapText(R.who, R.since);
  const whoB = (v, l) =>
    `<button class="${R.who === v ? "on" : ""}" data-a="bRecapSet" data-k="who" data-v="${esc(v)}">${esc(l)}</button>`;
  const sinceB = (v, l) =>
    `<button class="${R.since === v ? "on" : ""}" data-a="bRecapSet" data-k="since" data-v="${v}">${l}</button>`;
  const last = tableOf().recap[R.who];
  $("#modal").innerHTML =
    `<div class="box brecap" role="dialog" aria-modal="true" aria-label="Recap"><h3 style="margin-top:0">Recap</h3>
   <div class="bml">For</div><div class="bseg">${whoB("all", "Everyone")}${players.map(p => whoB(p, p)).join("")}${whoB("journal", "Journal")}</div>
   <div class="bml">Since</div><div class="bseg">${sinceB("last", last ? "Last shared " + new Date(last).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Last shared (never: this battle)")}${sinceB("battle", "This battle")}${sinceB("all", "Everything")}</div>
   <textarea id="bRecapOut" rows="14" readonly>${esc(txt || "Nothing new to share.")}</textarea>
   <div class="flex" style="margin-top:10px;justify-content:flex-end"><button class="primary" data-a="bRecapCopy" ${txt ? "" : "disabled"}>Copy and mark as shared</button><button data-a="closeModal">Close</button></div></div>`;
  $("#modal").hidden = false;
}

// ---- Send (players run their own): the encounter state other sheets paste in
function betaSendCount() {
  const T = tableOf();
  if (T.mode !== "players") return 0;
  return betaGather(T.sent || 0).filter(x => x.t.ctl && !betaQuiet(x.l) && x.l.title !== "Roll imported").length;
}
function betaSendOpen() {
  const T = tableOf(),
    mine = TABS.filter(t => t.ctl),
    others = TABS.filter(t => !t.ctl),
    waitThere = others.reduce((a, t) => a + (t.incoming || []).length, 0);
  $("#modal").innerHTML =
    `<div class="box" role="dialog" aria-modal="true" aria-label="Send" style="max-width:620px"><h3 style="margin-top:0">Send</h3>
   <p class="small muted">Copy this and paste it into your chat. The other sheets use Paste, and the Waiting button walks them through anything they have to answer.</p>
   <ul class="small"><li><b>Controlled here:</b> ${mine.map(t => esc(tabName(t))).join(", ") || "nobody"} — their current state goes along.</li>
   <li><b>Rolls for other sheets:</b> ${
     waitThere
       ? waitThere +
         " waiting on " +
         others
           .filter(t => (t.incoming || []).length)
           .map(t => esc(tabName(t)))
           .join(", ")
       : "none"
   }.</li>
   <li><b>Since the last Send:</b> ${betaSendCount()} log line${betaSendCount() === 1 ? "" : "s"} from characters controlled here.</li></ul>
   <div class="flex" style="justify-content:flex-end;margin-top:10px"><button class="primary" data-a="bSendGo" data-v="enc">Copy encounter state</button><button data-a="bSendGo" data-v="mine" ${mine.length ? "" : "disabled"}>Copy only ${mine.length === 1 ? esc(tabName(mine[0])) : "my characters"}</button><button data-a="closeModal">Close</button></div></div>`;
  $("#modal").hidden = false;
}

// ---- Table setup
function betaTableOpen() {
  const T = tableOf(),
    players = tblPlayers();
  const modeCard = k =>
    `<label class="bmodecard ${T.mode === k ? "on" : ""}"><input type="radio" name="bMode" data-a="bMode" data-ev="change" value="${k}" ${T.mode === k ? "checked" : ""}><b>${TABLE_MODES[k][0]}</b><span class="small muted">${TABLE_MODES[k][1]}</span></label>`;
  const rows = TABS.map(
    t =>
      `<tr><td><b>${esc(tabName(t))}</b> <span class="tiny muted">${esc(t.id.type === "Enemy" ? t.enemy.cat : t.id.type)}</span></td><td>${t.id.type === "Enemy" ? '<span class="muted small">GM</span>' : `<input class="bplayer" data-a="bPlayer" data-ev="change" data-id="${TAB_ID(t)}" value="${esc(t.id.player || "")}" placeholder="GM">`}</td><td>${ctlTick(t, "")}</td></tr>`
  ).join("");
  $("#modal").innerHTML =
    `<div class="box btable" role="dialog" aria-modal="true" aria-label="Table setup"><h3 style="margin-top:0">Table setup</h3>
   <div class="bmodes">${modeCard("gm")}${modeCard("players")}${modeCard("solo")}</div>
   ${
     T.mode === "players"
       ? `<div class="flex" style="margin-top:10px"><label class="inline">This sheet belongs to <select data-a="bMe" data-ev="change" style="width:auto">${[
           "GM"
         ]
           .concat(players)
           .map(
             p => `<option value="${esc(p)}" ${T.me === p ? "selected" : ""}>${p === "GM" ? "the GM" : esc(p)}</option>`
           )
           .join(
             ""
           )}</select></label><span class="small muted">Give each Player Character a player below first.</span></div>`
       : ""
   }
   ${T.mode === "gm" ? `<label class="inline" style="margin-top:10px">${'<input type="checkbox" data-a="bAsk" data-ev="change" ' + (T.ask ? "checked" : "") + ">"} Mark rolls against a player's character "Ask the player" before rolling their reactions</label>` : ""}
   ${T.mode === "solo" ? `<label class="inline" style="margin-top:10px"><input type="checkbox" data-a="bAutoEnemy" data-ev="change" ${T.autoEnemy ? "checked" : ""}> Enemies react on their own (they roll their reactions in order as soon as a roll reaches them)</label>` : ""}
   <table style="margin-top:12px"><thead><tr><th>Character</th><th>Played by</th><th title="Controlled here: this sheet's version wins when another sheet's state is pasted">Controlled here</th></tr></thead><tbody>${rows}</tbody></table>
   <div class="flex" style="margin-top:12px;justify-content:flex-end"><button data-a="bPreset" title="Set Controlled here for every character from the mode and who plays them">Set control from the mode</button><button class="primary" data-a="closeModal">Done</button></div></div>`;
  $("#modal").hidden = false;
}

// ---- Auto-react: roll a character's reactions in order, the first contest each time, until nothing is left to answer
function betaAutoReact(st) {
  const prev = ST;
  ST = st;
  C = compute(ST);
  let guard = 0,
    did = 0;
  try {
    while (guard++ < 24) {
      const L = ST.incoming || [];
      if (!L.length || !$("#modal").hidden) break;
      const p = L[0],
        sig = JSON.stringify([L.length, p.id, p.done, p.tried, p.skipped]);
      const chain = defenseChain(p, C, ST),
        first = chain[0] || [],
        next = contestKeys(p, first).length ? first : chain[1] || first,
        contests = contestKeys(p, next);
      if (contests.length) ACT.incDefend({ dataset: { id: p.id, k: contests[0][0] } });
      else ACT.incAccept({ dataset: { id: p.id } });
      did++;
      C = compute(ST);
      const L2 = ST.incoming || [],
        p2 = L2[0];
      if (p2 && JSON.stringify([L2.length, p2.id, p2.done, p2.tried, p2.skipped]) === sig) break; // nothing moved: leave it to the player
    }
  } finally {
    if (TABS.includes(prev)) ST = prev;
    C = compute(ST);
  }
  return did;
}
// Solo with "Enemies react on their own": after anything changes, controlled Enemies answer what reached them
let BETA_AUTO_BUSY = false;
function betaAfterCommit() {
  if (!BETA_LIVE || BETA_AUTO_BUSY || !betaOn()) return;
  const T = ENC.table;
  if (!T || T.mode !== "solo" || !T.autoEnemy) return;
  const L = TABS.filter(t => t.id.type === "Enemy" && (t.incoming || []).length);
  if (!L.length) return;
  BETA_AUTO_BUSY = true;
  setTimeout(() => {
    try {
      L.forEach(t => betaAutoReact(t));
      persist();
      render();
    } finally {
      BETA_AUTO_BUSY = false;
    }
  }, 0);
}

const BETA_ACT = {
  bPage(el) {
    LAYOUT.page = el.dataset.v === "sheet" ? "sheet" : "play";
    BETA_MENU = false;
    commit();
    window.scrollTo(0, 0);
  },
  bSheetTab(el) {
    LAYOUT.sheetTab = el.dataset.v;
    const t = SHEET_TABS.find(x => x[0] === el.dataset.v);
    if (t && t[0] !== "all") t[2].forEach(id => openSec(ST, id));
    commit();
  },
  bShow(el, ev) {
    if (ev && ev.target.closest(".x")) return;
    const s = TABS[+el.dataset.i];
    if (!s) return;
    ST = s;
    if (TABS.length > 1 && LAYOUT.n > 1 && !paneList().includes(s)) {
      const P = paneList().map(TAB_ID),
        slot = Math.min(LAYOUT.focus | 0, P.length - 1);
      P[slot] = TAB_ID(s);
      LAYOUT.panes = P;
    }
    commit();
  },
  bCols(el) {
    LAYOUT.n = +el.dataset.v || 1;
    if (LAYOUT.n > 1 && !LAYOUT.panes.includes(TAB_ID(ST))) LAYOUT.panes.unshift(TAB_ID(ST));
    commit();
  },
  bLogF(el) {
    LAYOUT.logF = el.dataset.v;
    commit();
  },
  bLogHide() {
    LAYOUT.logHide = true;
    commit();
  },
  bLogShow() {
    LAYOUT.logHide = false;
    commit();
  },
  bPosToggle(el) {
    setTimeout(() => {
      LAYOUT.posOpen = el.open;
      persist();
    });
  },
  bCopyLine(el) {
    const t = tabOf(el.dataset.u),
      l = t && t.log[+el.dataset.i];
    if (!l) return;
    copyText(copyFormat(tabName(t) + ": " + l.title + " — " + (l.body || ""), l.code)).then(ok =>
      showToast(ok ? (l.code ? "Log line and code copied" : "Log line copied") : "Couldn't copy")
    );
  },
  bMenu() {
    BETA_MENU = !BETA_MENU;
    $("#topbar").innerHTML = betaTop();
  },
  bTheme(el) {
    TABS.forEach(t => (t.ui.theme = el.dataset.v === "dull" ? "dark" : el.dataset.v));
    commit();
  },
  bDensity(el) {
    TABS.forEach(t => (t.ui.density = el.dataset.v));
    commit();
  },
  bClassic() {
    SETTINGS.classic = true;
    BETA_MENU = false;
    commit();
  },
  bNewLayout() {
    SETTINGS.classic = false;
    commit();
  },
  bTable() {
    BETA_MENU = false;
    $("#topbar").innerHTML = betaTop();
    betaTableOpen();
  },
  bMode(el) {
    tableOf().mode = el.value;
    tblPreset();
    commit();
    betaTableOpen();
  },
  bMe(el) {
    tableOf().me = el.value;
    tblPreset();
    commit();
    betaTableOpen();
  },
  bAsk(el) {
    tableOf().ask = !!el.checked;
    commit();
  },
  bAutoEnemy(el) {
    tableOf().autoEnemy = !!el.checked;
    commit();
  },
  bPlayer(el) {
    const t = tabOf(el.dataset.id);
    if (!t) return;
    t.id.player = el.value.trim();
    if (tableOf().mode === "players") tblPreset();
    commit();
    betaTableOpen();
  },
  bPreset() {
    tblPreset();
    commit();
    betaTableOpen();
    showToast("Control set for every character");
  },
  bRecap() {
    BETA_MENU = false;
    betaRecapOpen();
  },
  bRecapSet(el) {
    BETA_RECAP[el.dataset.k] = el.dataset.v;
    betaRecapOpen();
  },
  async bRecapCopy() {
    const R = BETA_RECAP,
      txt = betaRecapText(R.who, R.since);
    if (!txt) return;
    const ok = await copyText(txt);
    const now = Date.now(),
      T = tableOf();
    T.recap[R.who] = now;
    if (R.who === "all") tblPlayers().forEach(p => (T.recap[p] = now));
    $("#modal").hidden = true;
    commit();
    showToast(ok ? "Recap copied and marked as shared" : "Couldn't copy: select the text and copy it by hand");
    if (!ok) betaRecapOpen();
  },
  bSend() {
    betaSendOpen();
  },
  async bSendGo(el) {
    const list = el.dataset.v === "mine" ? TABS.filter(t => t.ctl) : TABS;
    const txt = await stateExport(list, el.dataset.v !== "mine");
    tableOf().sent = Date.now();
    $("#modal").hidden = true;
    commit();
    syncCopy(txt, el.dataset.v === "mine" ? "State of " + list.map(tabName).join(", ") : "Encounter state");
  },
  bAskCopy() {
    const L = ST.incoming || [];
    if (!L.length) return;
    const txt = L.map(p => {
      const order = defenseChain(p, C, ST, true)
        .map(g => [...new Set(g.map(k => RNAME[k]))].join(" or "))
        .filter(Boolean)
        .join(" → ");
      return `${p.from} rolled ${p.label} ${p.total}${p.top ? " (top 20%)" : ""} against ${tabName(ST)}${p.part ? "'s " + p.part : ""}. Reactions, in order: ${order || "none"}. How does ${tabName(ST)} react?`;
    }).join("\n");
    copyText(asc(txt)).then(ok => showToast(ok ? "Question copied" : "Couldn't copy"));
  },
  bAutoReact(el) {
    const p = el.closest(".pane[data-pane]"),
      t = (p && tabOf(p.dataset.pane)) || ST;
    const n = betaAutoReact(t);
    commit();
    if (!n) showToast("Nothing it could answer on its own");
  }
};
Object.assign(ACT, BETA_ACT);
// the More menu closes on a click anywhere else
document.addEventListener("click", ev => {
  if (BETA_MENU && !ev.target.closest(".bmore")) {
    BETA_MENU = false;
    const tb = document.querySelector("#topbar .bmore");
    if (tb)
      tb.innerHTML = `<button class="sm" data-a="bMenu" aria-haspopup="true" aria-expanded="false">More ▾</button>`;
  }
});

// boot drew the classic layout before this file ran: draw the beta one now
BETA_READY = true;
if (betaOn() && TABS.length) render();
