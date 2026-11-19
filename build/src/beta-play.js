// ======================= NEW LAYOUT: PLAY COLUMNS (beta) =======================
// One character column on the Play page, drawn from the mockup instead of the classic cards:
//   header   name, who controls them, Main Body / Mana / PP bars and AP pips (tap one to adjust it by hand), dice
//   React    one card per roll made against them: the total, the reaction order, big buttons for each answer
//   Act      action chips (Attack, Grapple, Lewd, Violate, Curse, Spell…, Special…, Defend…, Sensitivity, Abilities);
//            a chip opens a short composer: the target, then the target's body parts as status chips to aim at
//   Body     the character's own parts with HP and Bound, statuses and effects; End Turn, Full sheet
// Every button runs the classic action (rollCombat, incDefend, incAccept, promptBtn, useAbil…), and the composer sets the same
// ST.roll fields the classic Rolls card set. renderS2() still runs first, unshown, so its checks keep those fields valid
// (a target part the roll can't reach, a Zone a held item can't reach…). What the classic layout had and this doesn't yet is
// listed in BETA-UI-GAPS.md.
var BP_ADJ = null; // the open adjust popover: { uid, k } (k: "mm", "pp", "ap", "sp" or "hp:<part>")

const BP_ACTS = [
  ["ATT", "Attack"],
  ["GRA", "Grapple"],
  ["LEW", "Lewd"],
  ["VIO", "Violate"],
  ["CUR", "Curse"]
];
// which Act chip a roll type belongs to
function bpActOf(type) {
  if (OFFR.includes(type)) return type;
  if (type.startsWith("SPELL:") || type.startsWith("TSPELL:")) return rollKind(type) === "reac" ? "defend" : "spell";
  if (type.startsWith("SR:")) return rollKind(type) === "reac" ? "defend" : "special";
  return "defend";
}
const bpOpen = s => (s.ui.bAct || "") + "";

function bpColumn(s, i, isAct) {
  renderS2(); // unshown: keeps ST.roll valid for this character, as the classic Rolls card did
  const T = tableOf();
  return `<div class="pane bcol bp ${isAct ? "active" : ""} ${(s.incoming || []).length ? "waiting" : ""}" data-pane="${TAB_ID(s)}" style="--side:${sideColor(sideOf(s))}">${bpHead(s, i, isAct)}<div class="bcolbody">${bpForm(s)}${bpReact(s, T)}${T.mode === "players" && !s.ctl ? "" : bpAct(s)}${bpBody(s)}</div></div>`;
}

// ---- header
function bpHead(s, i, isAct) {
  const T = tableOf(),
    d = C.dice,
    badge = betaBadge(s),
    dz = k => (d[k] ? "d" + d[k] : "✕");
  const mb = C.parts.find(p => p.n === "Main Body") || C.parts[0];
  const sub =
    (s.id.type === "Enemy" ? "Enemy · " + s.enemy.cat : s.id.type + " · Level " + s.lvl.level) +
    (TABS.length > 1 && groupOf(s) ? " · " + groupLabel(groupOf(s)) : "") +
    (hasHenshin(s) && isTransformed(s) ? " · ✦ " + formName(s) : "");
  const bar = (k, lab, cu, mx, cls) =>
    `<button class="bpbar ${cls}" data-a="bpAdj" data-k="${k}" title="Adjust ${esc(lab)} by hand"><span class="bpbl"><span>${esc(lab)}</span><b>${cu}<span class="sub">/${mx}</span></b></span><span class="track"><i style="width:${mx > 0 ? Math.max(0, Math.min(100, (cu / mx) * 100)) : 0}%"></i></span></button>`;
  const apMax = C.stats.AP | 0,
    pips = Array.from({ length: Math.min(apMax, 12) }, (_, k) => `<i class="${k < s.cur.ap ? "on" : ""}"></i>`).join(
      ""
    );
  const pick =
    TABS.length > 1
      ? `<select class="bpick" data-a="paneSet" data-ev="change" data-i="${i}" title="Show another character in this column" aria-label="Character in this column">${TABS.map(t => `<option value="${TAB_ID(t)}" ${t === s ? "selected" : ""}>${esc(tabName(t))}</option>`).join("")}</select>`
      : "";
  return `<div class="bhead"><div class="bh1">${s.id.img ? `<img class="bav" src="${esc(s.id.img)}" alt="">` : ""}<div class="bname"><b class="bdisp">${esc(tabName(s))}</b><span class="muted small">${esc(sub)}</span></div>${badge ? `<span class="bbadge ${s.ctl || T.mode !== "players" ? "here" : "copy"}">${esc(badge)}</span>` : ""}</div>
   <div class="bpbars">${mb ? bar("hp:" + mb.n, mb.n, C.hpOf(mb.n), C.maxOf(mb.n), "hp" + (C.maxOf(mb.n) && C.hpOf(mb.n) / C.maxOf(mb.n) <= 0.25 ? " low" : "")) : ""}${bar("mm", "Mana", s.cur.mm, C.stats.MM, "mm")}${bar("pp", "PP", s.cur.pp, C.ppMax, "pp")}<button class="bpbar ap" data-a="bpAdj" data-k="ap" title="Adjust AP by hand"><span class="bpbl"><span>AP</span><b>${s.cur.ap}<span class="sub">/${apMax}</span></b></span><span class="pips">${pips}</span></button></div>
   ${bpAdjBox(s)}
   <div class="bdice small muted">SP ${s.cur.sp}/${C.stats.SP} · MR ${sgn(C.stats.MR)}${s.id.type !== "Enemy" ? " · Corruption " + C.corr : ""} · Turn ${s.cur.turn}<br>Combat ${dz("ATT")} · Evasion ${dz("EVA")} · Lewd ${dz("LEW")} · Sensitivity d${d.SEN}</div>
   ${pick ? `<div class="bh2">${pick}${isAct ? "" : `<span class="tiny muted">click to make active</span>`}</div>` : ""}
   ${T.mode === "players" && !s.ctl ? `<div class="bcopy small">${esc(tabName(s))} is played on ${esc(tblOwner(s) === "GM" ? "the GM's" : tblOwner(s) + "'s")} sheet. This is their last pasted state; pasting their next one replaces it.</div>` : ""}</div>`;
}
// tap a bar (or a body part): adjust it by hand, with a reason for the log
function bpAdjBox(s) {
  if (!BP_ADJ || BP_ADJ.uid !== TAB_ID(s)) return "";
  const k = BP_ADJ.k,
    part = k.startsWith("hp:") ? k.slice(3) : "";
  const lab = part || { mm: "Mana", pp: "PP", ap: "AP", sp: "SP" }[k] || k;
  const now = part ? C.hpOf(part) : s.cur[k] | 0,
    max = part ? C.maxOf(part) : { mm: C.stats.MM, pp: C.ppMax, ap: C.stats.AP, sp: C.stats.SP }[k];
  const step = k === "mm" || k === "pp" ? [50, 10] : part ? [10, 1] : [1];
  const btn = v => `<button class="sm" data-a="bpAdjStep" data-v="${v}">${v > 0 ? "+" + v : v}</button>`;
  return `<div class="bpadj" role="dialog" aria-label="Adjust ${esc(lab)}"><b>Adjust ${esc(lab)}</b> <span class="muted small">now ${now}/${max}</span>
   <div class="bpadjrow">${step.map(v => btn(-v)).join("")}<input class="bpadjv" type="number" value="0" aria-label="Change">${step
     .slice()
     .reverse()
     .map(v => btn(v))
     .join("")}</div>
   <input class="bpadjwhy" placeholder="Why? (shows in the log)">
   <div class="bpadjrow"><button class="primary" data-a="bpAdjGo">Apply</button><button data-a="bpAdjClose">Cancel</button></div></div>`;
}

// ---- forms (Henshin / Magical Girl): the state switch only; adding, renaming and deleting states stays on the Full sheet
function bpForm(s) {
  if (!hasHenshin(s)) return "";
  const F = formsOf(s),
    mg = isMG(s);
  const b = (id, lab) =>
    `<button class="${F.active === id ? "on" : ""}" data-a="formGo" data-id="${id}">${esc(lab)}</button>`;
  return `<div class="bpform"><span class="bplbl">Form</span><span class="bseg">${b("base", mg ? "Civilian" : "Unpowered")}${F.list.map(f => b(f.id, f.name)).join("")}</span></div>`;
}

// ---- React
function bpWhere(p) {
  return p.cloth
    ? p.cloth.part + " clothing (" + p.cloth.name + (p.cloth.whole ? ", whole piece" : "") + ")"
    : p.type === "VIO"
      ? holeFor(p.zone) || ZONENAME[p.zone] || p.zone
      : p.type === "LEW"
        ? (p.part || "—") + " (" + (ZONENAME[p.zone] || p.zone) + ")"
        : p.part || "—";
}
function bpReact(s, T) {
  const L = s.incoming || [],
    P = s.prompts || [];
  if (!L.length && !P.length) return "";
  let tell = "";
  if (T.mode === "gm" && tblPlayer(s) && T.ask && L.length)
    tell = `<div class="bask">Ask ${esc(tblPlayer(s))} how ${esc(tabName(s))} reacts, then click their choice. <button class="sm" data-a="bAskCopy">Copy the question</button></div>`;
  if (T.mode === "players" && !s.ctl && L.length)
    tell = `<div class="bask">${esc(tabName(s))} answers on ${esc(tblOwner(s) === "GM" ? "the GM's" : tblOwner(s) + "'s")} sheet: Send, and they react there.</div>`;
  const auto =
    L.length && s.id.type === "Enemy" && (T.mode !== "players" || s.ctl)
      ? `<button class="sm" data-a="bAutoReact" title="Roll this character's reactions in order (the first contest each time) until every roll is answered">Auto-react</button>`
      : "";
  const cards = L.map((p, n) => {
    const chain = defenseChain(p, C, ST),
      first = chain[0] || [],
      next = contestKeys(p, first).length ? first : chain[1] || first,
      contests = contestKeys(p, next);
    const land = p.cloth
      ? clothOutText(p)
      : p.textSpell && p.type === "ATT"
        ? p.textSpell + " takes effect (see its rule text)"
        : OUT_TEXT[p.type]
          ? OUT_TEXT[p.type](p)
          : p.label;
    const need = ST.id.type === "Enemy" ? "more than " + p.total : p.total + " or more";
    const big = contests
      .map(
        ([k, r]) =>
          `<button class="bpbig primary" data-a="incDefend" data-id="${p.id}" data-k="${k}" title="${esc(RNAME[r])} must reach ${need}">${esc(RNAME[r])}${r !== k ? " (Indomitable)" : ""} <span class="num">d${C.dice[r]} ${sgn(C.rolls[r] ? C.rolls[r].add : 0)}</span></button>`
      )
      .join("");
    const others = reactButtons(p, first) + rxButtons(p) + dnButton(p),
      holds = holdOptions(p) ? holdOptions(p) + boundOptions(p) : "";
    return `<div class="bpcard prompt">${L.length > 1 ? `<span class="bpn rxnum">${n + 1}</span>` : ""}<div class="bplbl warn">${esc(p.from)} → ${esc(tabName(s))}</div>
     <div class="bptot"><span class="num">${p.total}</span><span><b>${esc(p.label)}</b>${p.top ? " · top 20%" : ""}<br><span class="muted small">at ${esc(bpWhere(p))}</span></span></div>
     ${rxOrderHTML(p)}
     <div class="small">${contests.length ? "To avoid it: " + need + "." : "No reaction left to contest with."} <span class="muted">If it lands: ${esc(land)}.</span>${p.tried && p.tried.length ? ` <span class="muted">Already failed: ${p.tried.map(esc).join(", ")}.</span>` : ""}</div>
     <div class="bpbtns">${big}${contests.length ? `<button class="sm" data-a="incSkip" data-id="${p.id}" data-k="${next.join(" ")}" title="Don&#39;t roll this one: go straight to the next reaction">Skip ${esc([...new Set(contests.map(([, r]) => RNAME[r]))].join(" or "))}</button>` : ""}<button class="sm ${contests.length ? "" : "primary"}" data-a="incAccept" data-id="${p.id}">Accept</button><button class="sm" data-a="incNegate" data-id="${p.id}" title="The table agrees it doesn't happen">Negate</button></div>
     ${others || holds ? `<div class="bpother"><span class="muted tiny">Other answers</span>${others}${holds}</div>` : ""}</div>`;
  }).join("");
  const prompts = P.map(
    p =>
      `<div class="bpcard bpprompt prompt"><div class="bplbl warn">${esc(p.title)}</div><div class="small">${esc(p.text)}</div><div class="bpbtns">${p.btns.map((b, k) => `<button class="sm ${b.cls || ""}" data-a="promptBtn" data-id="${p.id}" data-i="${k}">${esc(b.label)}</button>`).join("")}<button class="sm" data-a="promptDismiss" data-id="${p.id}">Dismiss</button></div></div>`
  ).join("");
  return `<section class="bsec bpreact incoming" data-j="inc"><div class="bsh">React <span class="bcount">${L.length + P.length}</span>${auto}</div>${tell}${cards}${prompts}</section>`;
}

// ---- Act
function bpAct(s) {
  const R = s.roll,
    open = bpOpen(s),
    dis = C.dice.disabled;
  const offs = rollTypeOptions("off"),
    reac = rollTypeOptions("reac");
  const spells = offs.filter(([v]) => v.startsWith("SPELL:") || v.startsWith("TSPELL:")),
    specials = offs.filter(([v]) => v.startsWith("SR:"));
  const chip = (k, lab, why) =>
    `<button class="bpchip ${open === k ? "on" : ""}" data-a="bpAct" data-k="${k}" ${why ? `disabled title="${esc(why)}"` : ""}>${esc(lab)}</button>`;
  const ab = abilEntries();
  let h = `<div class="bpchips">${BP_ACTS.filter(([k]) => offs.some(([v]) => v === k))
    .map(([k, l]) => chip(k, l, dis.has(k) ? l + " is disabled by a status effect" : ""))
    .join(
      ""
    )}${spells.length ? chip("spell", "Spell…") : ""}${specials.length ? chip("special", "Special…") : ""}${chip("defend", "Defend…")}${chip("sens", "Sensitivity")}${ab.length || activeToggleRows().length ? chip("abil", "Abilities" + (ab.length ? " · " + ab.length : "")) : ""}</div>`;
  if (open === "sens") h += bpSens(s);
  else if (open === "abil") h += bpAbil(s);
  else if (open) h += bpCompose(s, open, spells, specials, reac);
  return `<section class="bsec bpact"><div class="bsh">Act</div>${h}</section>`;
}
function bpCompose(s, open, spells, specials, reac) {
  const R = s.roll;
  const opt = (k, v, lab, on, why) =>
    `<button class="bpopt ${on ? "on" : ""}" data-a="bpSet" data-k="${k}" data-v="${esc(v)}" ${why ? `disabled title="${esc(why)}"` : ""}>${lab}</button>`;
  let h = "";
  // what kind of roll
  if (open === "spell") h += bpRow("Spell", spells.map(([v, l]) => opt("type", v, esc(l), R.type === v)).join(""));
  if (open === "special")
    h += bpRow("Special", specials.map(([v, l]) => opt("type", v, esc(l), R.type === v)).join(""));
  if (open === "defend") h += bpRow("Roll", reac.map(([v, l]) => opt("type", v, esc(l), R.type === v)).join(""));
  if (R.type.startsWith("SPELL:"))
    h += bpRow(
      "Cast as",
      [
        ["Single", "Single-Target"],
        ["AOE", "AOE"],
        ["Omni", "Omni"]
      ]
        .map(([v, l]) => opt("spType", v, l, (R.spType || "Single") === v))
        .join("")
    );
  // with what
  if (R.type === "ATT") {
    const W = s.items.filter(i => i.eq && !i.dropped && itemIs(i, "weapon") && heldReady(i));
    if (W.length)
      h += bpRow(
        "Weapon",
        opt("weapon", "", "Unarmed / all EPD", !R.weapon) +
          W.map(i => opt("weapon", i.id, esc(i.label || itemName(i)), R.weapon === i.id)).join("")
      );
  }
  if (OFFR.includes(R.type) || R.type.startsWith("SPELL:")) {
    const own = C.parts
      .filter(p => p.n !== "Main Body")
      .map(p => [
        p.n,
        /^Tentacle/.test(p.n) ? tentLabel(s, p.n) : p.n,
        s.bound[p.n] ? "Bound" : C.hpOf(p.n) <= 0 ? "0 HP" : ""
      ]);
    if ((s.id.genitals === "Cock" || s.id.genitals === "Both") && !own.some(x => x[0] === "Cock"))
      own.push(["Cock", "Cock", ""]);
    if (own.length)
      h += bpRow(
        "Using",
        own
          .map(([v, l, w]) => opt("part", v, esc(l) + (w ? ` <span class="bpw">${esc(w)}</span>` : ""), R.part === v))
          .join("")
      );
  }
  // at whom, and where
  const offensive =
    OFFR.includes(R.type) ||
    R.type.startsWith("SPELL:") ||
    R.type.startsWith("TSPELL:") ||
    (R.type.startsWith("SR:") && rollKind(R.type) !== "reac");
  if (offensive) h += bpTargets(s);
  // the roll
  const key = ROLLS.includes(R.type) ? R.type : R.type.startsWith("SPELL:") ? "ATT" : null;
  const dice = key && C.dice[key] ? "d" + C.dice[key] : "";
  const T = offensive ? rollTargets() : [];
  const tName =
    T.length === 1
      ? tabName(T[0]) +
        (R.vsPart && !["LEW", "VIO"].includes(R.type)
          ? "'s " + R.vsPart
          : R.type === "LEW" || R.type === "VIO"
            ? " · " + (ZONENAME[R.vsZone || "P"] || "")
            : "")
      : T.length > 1
        ? T.length + " targets"
        : "";
  const blk = offensive && T.length ? rangeBlock(key || "ATT", R.type.startsWith("SPELL:")) : "";
  const lab = (rollTypeOptions().find(([v]) => v === R.type) || [, RNAME[R.type] || "Roll"])[1];
  h += `<div class="bpledger small">${rollCostPreview()}<label class="inline">Situational ± ${num("roll.sit", R.sit, "s")}</label></div>
   ${blk ? `<div class="badline small">✕ ${esc(blk)}</div>` : ""}
   <button class="bpfire" data-a="rollCombat" data-tip="${tip(combatPreview())}">Roll ${esc(lab.replace(/ \(.*\)$/, ""))}${dice ? " " + dice : ""}${tName ? " → " + esc(tName) : ""}</button>`;
  if (R.lastC)
    h += `<details class="bplast"><summary><span class="num">${R.lastC.total}</span> <span class="muted small">last roll · show the math</span></summary><div class="calc small">${esc(R.lastC.calc)}</div></details>`;
  return `<div class="bpcomp">${h}</div>`;
}
const bpRow = (lab, inner) => `<div class="bplbl">${esc(lab)}</div><div class="bpopts">${inner}</div>`;
// the target, then their body parts as status chips (Lewd and Violate: their Zones)
function bpTargets(s) {
  const R = s.roll,
    mode = rollMode();
  const opt = (k, v, lab, on, why) =>
    `<button class="bpopt ${on ? "on" : ""}" data-a="bpSet" data-k="${k}" data-v="${esc(v)}" ${why ? `disabled title="${esc(why)}"` : ""}>${lab}</button>`;
  let h = "";
  if (mode === "omni")
    return bpRow(
      "Targets",
      `<span class="small">Omni: everyone${R.omniSelf ? "" : " except " + esc(tabName(s))} (Main Body)</span>`
    );
  if (mode === "near")
    return bpRow(
      "Targets",
      `<span class="small">${esc(rollTargets().map(tabName).join(", ") || "nobody Near")}</span>`
    );
  if (mode === "group" || mode === "whirl")
    return bpRow(
      mode === "whirl" ? "Whirlwind Dance into" : "Group",
      ENC.groups
        .map(g =>
          opt(
            "vsGroup",
            g.id,
            esc(groupLabel(g)) +
              ` <span class="bpw">${esc(relOf(groupOf(s), g))} · ${esc(g.members.map(m => tabName(tabOf(m))).join(", "))}</span>`,
            R.vsGroup === g.id
          )
        )
        .join("")
    );
  const selfOK = isSpellRoll() || (peUsing() && R.type !== "LEW");
  const others = TABS.filter(t => t !== s);
  h += bpRow(
    "Target",
    (selfOK ? opt("vs", TAB_ID(s), "Yourself", R.vs === TAB_ID(s)) : "") +
      others
        .map(t => {
          const hid = t.status.some(x => x.name === "Hidden");
          return opt(
            "vs",
            TAB_ID(t),
            `<i class="dot" style="background:${sideColor(sideOf(t))}"></i>${esc(tabName(t))} <span class="bpw">${esc(rangeBetween(s, t))}</span>`,
            R.vs === TAB_ID(t),
            hid ? "Hidden: can't be targeted" : ""
          );
        })
        .join("") || `<span class="small muted">Nobody else is open. Add characters with + New.</span>`
  );
  const t = rollTargets()[0];
  if (!t) return h;
  const tC = computeFor(t);
  // Lewd and Violate: the Zone, with what covers it
  if (R.type === "LEW" || R.type === "VIO") {
    const hz = peHeldZone();
    const Z = [
      ["O", "Oral"],
      ["P", "Pussy"],
      ["A", "Ass"],
      ["CK", "Cock"],
      ["B", "Breasts"],
      ["N", "Nipples"],
      ["CT", "Clit"],
      ["NE", "Non-Erotic"]
    ]
      .concat(R.type === "LEW" ? lewdZonesOf(t) : [])
      .filter(([z]) => !zoneBlock(t, R.type, z) && (!hz || z === hz.zone));
    return (
      h +
      bpRow(
        "Their zone",
        `<div class="bpparts">${Z.map(([z, l]) => {
          const cp = ZONE_PART[z] ? clothPenaltyFor(tC, z) : null,
            hole = holeFor(z),
            stg = hole ? (t.pen || {})[hole] | 0 : 0;
          const tag = cp
            ? cp.txt === "Exposed"
              ? `<span class="bptag bad">Exposed</span>`
              : `<span class="bptag">${esc(cp.armor ? "Armor" : "Covered")}${cp.v ? " " + cp.v : ""}</span>`
            : "";
          return `<button class="bppart ${(R.vsZone || "P") === z ? "on" : ""}" data-a="bpSet" data-k="vsZone" data-v="${z}"><b>${esc(l)}</b>${tag}${stg ? `<span class="bptag warn">Stage ${stg}</span>` : ""}</button>`;
        }).join("")}</div>`
      )
    );
  }
  // aim at their body or their clothing
  const ci = canAimCloth();
  if (ci && R.vsAim === "item") R.vsAim = "body";
  if (ci)
    h += bpRow(
      "Aim at",
      opt("vsAim", "body", "Their body", R.vsAim !== "cloth") +
        opt("vsAim", "cloth", "Their clothing", R.vsAim === "cloth")
    );
  if (ci && R.vsAim === "cloth") {
    const parts = clothTargetParts(t);
    if (!parts.includes(R.vsClothPart)) R.vsClothPart = parts[0] || "";
    return (
      h +
      bpRow(
        "Clothing on",
        parts.length
          ? parts.map(p => opt("vsClothPart", p, esc(clothPartLabel(t, p)), R.vsClothPart === p)).join("")
          : `<span class="small muted">Nothing is covered.</span>`
      )
    );
  }
  // their body parts: HP, Bound, Armored, the aim penalty
  const P = tC.parts.map(p => p.n);
  if (R.type === "GRA" && hasHair(t)) P.push("Hair");
  let L = P;
  if (graRollNow() && L.length > 1) L = L.filter(n => n !== "Main Body");
  return (
    h +
    bpRow(
      "Their body",
      `<div class="bpparts">${L.map(n => {
        const p = tC.parts.find(x => x.n === n),
          cu = p ? tC.hpOf(n) : null,
          mx = p ? tC.maxOf(n) : null;
        const tags = [
          p && p.pen ? `<span class="bptag">${p.pen > 0 ? "+" : ""}${p.pen}</span>` : "",
          t.bound[n] ? `<span class="bptag warn">Bound</span>` : "",
          armorCovers(t, n) ? `<span class="bptag">Armored</span>` : "",
          cu !== null && cu <= 0 ? `<span class="bptag bad">0 HP</span>` : ""
        ].join("");
        return `<button class="bppart ${R.vsPart === n ? "on" : ""}" data-a="bpSet" data-k="vsPart" data-v="${esc(n)}"><b>${esc(/^Tentacle/.test(n) ? tentLabel(t, n) : n)}</b>${cu !== null ? `<span class="bphp"><i style="width:${mx ? Math.max(0, Math.min(100, (cu / mx) * 100)) : 0}%"></i></span><span class="num tiny">${cu}/${mx}</span>` : ""}${tags}</button>`;
      }).join("")}</div>`
    )
  );
}
// Sensitivity: the Zone hit and its source, then Roll; Climax, Masturbate and Expose beside it
function bpSens(s) {
  const R = s.roll,
    zone = R.zone || "P";
  const Z = [
    ["NE", "Non-Erotic"],
    ["O", "Oral"],
    ["B", "Breasts"],
    ["N", "Nipples"],
    ["A", "Ass"],
    ["P", "Pussy"],
    ["CT", "Clit"],
    ["CK", "Cock"]
  ];
  if (C.parts.some(p => /Tail/.test(p.n))) Z.push(["TAIL", "Tail"]);
  if (C.flags.earZone) Z.push(["EARS", "Ears"]);
  if (C.parts.some(p => p.n === "Snake Body")) Z.push(["SNAKE", "Snake Body"]);
  if (C.parts.some(p => /Tentacle/.test(p.n))) Z.push(["TENT", "Tentacle"]);
  const opt = (k, v, lab, on) =>
    `<button class="bpopt ${on ? "on" : ""}" data-a="bpSet" data-k="${k}" data-v="${esc(v)}">${lab}</button>`;
  let h =
    bpRow(
      "Zone hit",
      `<div class="bpparts">${Z.map(([z, l]) => {
        const cp = ZONE_PART[z] ? clothPenaltyFor(C, z) : null;
        return `<button class="bppart ${zone === z ? "on" : ""}" data-a="bpSet" data-k="zone" data-v="${z}"><b>${esc(l)}</b>${cp ? (cp.txt === "Exposed" ? `<span class="bptag bad">Exposed</span>` : `<span class="bptag">Covered${cp.v ? " " + cp.v : ""}</span>`) : ""}</button>`;
      }).join("")}</div>`
    ) +
    bpRow("Source", ["Lewd", "Violate", "Other / forced"].map(v => opt("src", v, v, (R.src || "Lewd") === v)).join(""));
  h += `<button class="bpfire" data-a="rollSens" data-tip="${tip(sensPreview())}">Roll Sensitivity d${C.dice.SEN}</button>
   <div class="bpbtns"><button class="sm primary" data-a="climax">Climax (PP −800)</button><button class="sm" data-a="masturbate" title="1 AP in battle: a Lewd Roll on this zone (not under Armor)">Masturbate</button>${exposeButtons()}</div>
   <div class="tiny muted">Sensitivity rolls this turn: ${s.cur.sensThisTurn}</div>`;
  if (R.lastS)
    h += `<details class="bplast"><summary><span class="num">${R.lastS.total}</span> <span class="muted small">last Sensitivity roll · show the math</span></summary><div class="calc small">${esc(R.lastS.calc)}</div></details>`;
  return `<div class="bpcomp">${h}</div>`;
}
// Abilities: one row each, with the entry's own inputs; situational toggles under them
function bpAbil(s) {
  const L = abilEntries(),
    T = activeToggleRows();
  const rows = L.map(([e, A, o]) => {
    const c = abilCost(e, A),
      once = abilOnce(e, A),
      used = abilUsed(e, A),
      why = A && A.ok ? A.ok() : "",
      on = A && A.toggle && A.toggle();
    const cost = Object.entries(c)
      .map(([k, v]) => v + " " + k)
      .join(" + ");
    return `<div class="abil bpabil" data-n="${esc(e.n)}"><button class="bpopt ${on ? "on" : ""}" data-a="useAbil" data-n="${esc(e.n)}" ${used || why ? "disabled" : ""} title="${esc(why || (used ? "Already used" : entrySummary(e)))}"><b>${esc((A && A.name) || e.n)}</b>${cost ? ` <span class="bpw">${esc(cost)}</span>` : ""}${once ? ` <span class="bpw">once per ${esc(once)}</span>` : ""}${on ? ' <span class="bpw">on</span>' : used ? ' <span class="bpw">used</span>' : ""}</button>${A && A.ui ? `<span class="bpabilui">${A.ui()}</span>` : ""}${!A ? `<span class="tiny muted">apply by hand</span>` : ""}</div>`;
  }).join("");
  return `<div class="bpcomp">${rows || '<div class="small muted">No abilities.</div>'}${T.length ? `<div class="bplbl">Situational toggles</div>${T.join("")}` : ""}</div>`;
}

// ---- Body: own parts (tap one to adjust its HP), statuses, effects, turn buttons
function bpBody(s) {
  const parts = C.parts
    .map(p => {
      const cu = C.hpOf(p.n),
        mx = C.maxOf(p.n);
      return `<button class="bppart mine ${cu <= 0 ? "down" : ""}" data-a="bpAdj" data-k="hp:${esc(p.n)}" title="Adjust ${esc(p.n)} HP by hand"><b>${esc(/^Tentacle/.test(p.n) ? tentLabel(s, p.n) : p.n)}</b><span class="bphp"><i style="width:${mx ? Math.max(0, Math.min(100, (cu / mx) * 100)) : 0}%"></i></span><span class="num tiny">${cu}/${mx}</span>${s.bound[p.n] ? `<span class="bptag warn">Bound${s.boundBy && s.boundBy[p.n] ? " · " + esc(s.boundBy[p.n].name) : ""}</span>` : ""}${armorCovers(s, p.n) ? `<span class="bptag">Armored</span>` : ""}</button>`;
    })
    .join("");
  const st = (s.status || [])
    .map(
      x =>
        `<span class="bptag ${/Defeated|Broken|Stun/.test(x.name) ? "bad" : ""}">${esc(x.name)}${x.part ? " (" + esc(x.part) + ")" : ""}${x.turns != null ? " · " + x.turns : ""}</span>`
    )
    .join("");
  const fx = (s.temps || [])
    .map(
      x =>
        `<span class="bptag" title="${esc(x.src || "")}">${esc(x.name || "Effect")}${x.turns != null ? " · " + x.turns : ""}</span>`
    )
    .join("");
  return `<section class="bsec bpbody"><div class="bsh">Body</div><div class="bpparts">${parts}</div>
   ${st || fx ? `<div class="bptags">${st}${fx}</div>` : ""}
   <div class="bpbtns" style="margin-top:8px"><button class="sm primary" data-a="endTurn">End Turn ▸</button>${s.cur.inBattle ? `<button class="sm" data-a="endBattle">End Battle</button>` : `<button class="sm" data-a="startBattle">Start Battle</button>`}<button class="sm" data-a="shortRest">Short Rest…</button><button class="sm" data-a="longRest">Long Rest</button><button class="sm" data-a="bpSheet" title="This character's whole sheet">Full sheet ▸</button></div></section>`;
}

const BP_ACT = {
  bpAct(el) {
    const k = el.dataset.k,
      R = ST.roll;
    if (ST.ui.bAct === k) {
      ST.ui.bAct = "";
      return commit();
    }
    ST.ui.bAct = k;
    ST.ui.rollTab = k === "sens" ? "sens" : "";
    if (OFFR.includes(k)) R.type = k;
    else if (k === "spell" || k === "special" || k === "defend") {
      if (bpActOf(R.type) !== k) {
        const L = (k === "defend" ? rollTypeOptions("reac") : rollTypeOptions("off")).filter(([v]) =>
          k === "spell"
            ? v.startsWith("SPELL:") || v.startsWith("TSPELL:")
            : k === "special"
              ? v.startsWith("SR:")
              : true
        );
        if (L.length) R.type = L[0][0];
      }
    }
    commit();
  },
  bpSet(el) {
    const k = el.dataset.k,
      v = el.dataset.v;
    if (!/^(type|spType|weapon|part|vs|vsGroup|vsPart|vsZone|vsAim|vsClothPart|zone|src)$/.test(k)) return;
    ST.roll[k] = v;
    commit();
  },
  bpAdj(el) {
    const p = el.closest(".pane[data-pane]"),
      id = p ? p.dataset.pane : TAB_ID(ST);
    BP_ADJ = BP_ADJ && BP_ADJ.uid === id && BP_ADJ.k === el.dataset.k ? null : { uid: id, k: el.dataset.k };
    render();
    const box = document.querySelector('.pane[data-pane="' + id + '"] .bpadjv');
    if (box) box.select();
  },
  bpAdjStep(el) {
    const box = el.closest(".bpadj").querySelector(".bpadjv");
    box.value = (+box.value || 0) + +el.dataset.v;
  },
  bpAdjClose() {
    BP_ADJ = null;
    render();
  },
  bpAdjGo(el) {
    const box = el.closest(".bpadj"),
      v = +box.querySelector(".bpadjv").value || 0,
      why = box.querySelector(".bpadjwhy").value.trim(),
      k = BP_ADJ && BP_ADJ.k;
    BP_ADJ = null;
    if (!k || !v) return render();
    let txt;
    if (k.startsWith("hp:")) {
      const part = k.slice(3);
      if (v > 0 && C.cyber.parts.has(part)) {
        note(
          "Cybernetic body parts can only be repaired after Battle by spending Mana equal to the HP lost (or with Tinker)."
        );
        return render();
      }
      let a = v;
      const half = v < 0 && C.cyber.parts.has(part) && CY_HALVE.test(part);
      if (half) a = -fl(-a / 2);
      ST.hp[part] = clamp(C.hpOf(part) + a, 0, C.maxOf(part));
      txt = part + " " + (a > 0 ? "+" : "") + a + " HP" + (half ? " (cybernetic: halved)" : "");
    } else {
      const max = { mm: C.stats.MM, sp: C.stats.SP, pp: C.ppMax, ap: C.stats.AP }[k];
      const lo = k === "pp" && regRule(ST, "negativePP") ? (regBoost(ST, "negativePPDouble") ? -2000 : -1000) : 0;
      ST.cur[k] = clamp((ST.cur[k] | 0) + v, lo, k === "mm" ? Math.max(max, ST.cur.mm) : max);
      txt = { mm: "Mana", sp: "SP", pp: "PP", ap: "AP" }[k] + " " + (v > 0 ? "+" : "") + v;
    }
    log("Sheet", txt + (why ? " · " + why : ""));
    commit();
  },
  bpSheet(el) {
    const p = el.closest(".pane[data-pane]");
    if (p) ST = tabOf(p.dataset.pane) || ST;
    LAYOUT.page = "sheet";
    commit();
    window.scrollTo(0, 0);
  }
};
Object.assign(ACT, BP_ACT);

// boot drew the classic layout before the beta files ran (this is the last of them): draw the beta one now
BETA_READY = true;
if (betaOn() && TABS.length) render();
