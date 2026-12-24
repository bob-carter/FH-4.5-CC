// ======================= ROLL OPTIONS: which toggles and actions belong to a roll =======================
// An entry's situational toggle (its data `c`) that is a choice made for one roll is shown in the composer's Options, only on the
// rolls it affects, instead of under Abilities. TOG_AT: entry → the start of the toggle's label → {when(roll type, sheet, record),
// name, sub, react (also shown on the React cards), now (whether it counts at this moment, whatever the switch says)}.
// Every other toggle is a lasting state and stays in Abilities.
const opHeld = st => (st.items || []).some(o => o.slot && itemActive(o) && isHeldItem(o));
const opWith = st => !!(st.roll.weapon || (st.roll.peUse && ["GRA", "LEW", "VIO", "ATT"].includes(st.roll.type)));
const opClaw = leg => ({
  when: (k, st) => k === "ATT" && !st.roll.weapon,
  // "Effect (Claws Only)": not on an Attack made with a weapon, nor with the other limbs
  now: st =>
    st.roll.type === "ATT" && (st.roll.weapon || (leg ? /Arm/ : /Leg/).test(st.roll.part || "")) ? false : undefined
});
const TOG_AT = {
  "Dangerous Claws": {
    "Claw attack": opClaw(false),
    "Leg attack": opClaw(true),
    "Claw grapple": { when: k => k === "GRA" },
    // "All Rolls made with Held Items Equipped to their Arms": on by itself once a weapon or a held item is picked for the roll
    "Held items": {
      when: (k, st) => OFFR.includes(k) && opHeld(st),
      name: "Held item in claws",
      sub: (st, o, c) => c[1].OFF + " to the roll",
      def: opWith
    }
  },
  "Flex": {
    "Flexing": {
      when: (k, st) => revAttack(),
      name: "Flex",
      sub: st => (dwFor(st, "Flex") ? "Damage ×4" : "Damage ×3") + ", 1 AP, once per turn",
      why: st => (st.cur.flexTurn === st.cur.turn ? "Used this turn" : "")
    }
  },
  "Reversal": {
    "Unleash": {
      when: () => revAttack(),
      name: "Reversal",
      sub: st =>
        "+" + (dwFor(st, "Reversal") ? st.cur.revLost | 0 : fl((st.cur.revLost | 0) / 2)) + " damage, then resets"
    }
  },
  "Surgical Precision": {
    "Inflicting": { when: k => /^SPELL:/.test(k), name: "Surgical Precision", sub: "Physical Status Effect, damage ½" }
  },
  "Gloves": {
    "Lewd/Violate with": { when: k => k === "LEW" || k === "VIO", name: "Gloved hand", sub: "+2 (Latex)" },
    "Lewd vs Cocks": { when: k => k === "LEW", name: "Gloved hand", sub: "+5 vs Cocks and Tentacles (Leather)" }
  },
  "Lube": {
    "Using": {
      when: k => k === "VIO",
      name: "Lube",
      sub: (st, o) => "+" + 10 * Math.max(1, o.stk | 0) + ": Cock, Tentacle, Fingers or toy"
    }
  },
  "Hat": {
    "Ranged/Sharpshooter": { when: k => k === "ATT", name: "Cowboy Hat", sub: "+10: Ranged or Sharpshooter, Far" },
    "Enchanted Rope": { when: k => k === "GRA", name: "Cowboy Hat", sub: "+10: Enchanted Rope, Near" }
  },
  "Gritted Defiance": {
    "Oral Struggle": { when: k => k === "STR", name: "Gritted Defiance", sub: "×2 vs Oral Stage 1", react: 1 }
  },
  "Slippery Slime": {
    "Escaping": { when: k => k === "ESC", name: "Slippery Slime", sub: "×2 freeing Bound parts", react: 1 }
  },
  // "+25 Violate during Penetration Stage 1 Or Higher": while they are the one penetrating (user's ruling 2026-12-24)
  "Lead Weight": { "During Penetration": { auto: 1, now: st => holdsOf(st).pen.length > 0 } }
};
// held impact tools: used by picking them in the roll's Use list (roll.peUse), or all together with Breathless Succession
const TOG_TOOLS = ["Paddle", "Cane", "Ball Handle Flogger", "Cat O' Nine Tails Flogger", "Leather Bullwhip"];
const toolNow = (st, o) => {
  const R = st.roll || {};
  return !!R.type && (R.peUse === o.id || (!!R.breathless && itemActive(o) && heldReady(o)));
};
// no switch at all: the sheet already applies these by itself (an effect, a sync) or they always hold (off: the leftover switch would
// count the effect twice)
const togAll = (L, r) => L.forEach(n => (TOG_AT[n] = { "": Object.assign({ auto: 1 }, r) }));
togAll(
  [
    "Contortionist",
    "No Bindings Necessary",
    "Perverse Sacrifice",
    "Femininity Symbol",
    "Masculinity Symbol",
    "Relentless",
    "Disarming Smile"
  ],
  {}
);
togAll(["Professional Wrestler", "Slurp"], { now: () => true });
togAll(["Adrenaline Rush", "Sensational Dancer", "Possessive", "Animal Ears", "Prepared"], { now: () => false });
// set by the sheet from their HP, PP or position: shown under Abilities as On / Off, not as a switch
const TOG_STATUS = [
  "Ascension",
  "Faith",
  "Figuration",
  "Imperious",
  "Seal",
  "Galvanize",
  "Self-Sufficiency",
  "Animalistic",
  "A Little Beastly",
  "Desperate Strength",
  "Hardcore Masochism",
  "Full Force",
  "Up Close & Personal",
  "Zoom!",
  "Plushy Plumage",
  "Carnal Mode Transformation",
  "Awakened Power: Nipples",
  "Awakened Power: Clit",
  "Magical Girl Transformation"
];
// abilities used only between battles (during a Rest, or after a Battle); Code Swap not with Technokinesis (no Rest needed)
const abilRest = n => ABIL_REST.includes(n) && !(n === "Code Swap" && hasName(ST, "Technokinesis"));
const ABIL_REST = [
  "Apothecary",
  "Metallic Frame",
  "Chastity Barrier",
  "Dressed For The Occasion",
  "Combo Craft",
  "Code Swap",
  "Blacksmith",
  "Handyman",
  "Tinker",
  "Life Advice",
  "Ammo Run",
  "Brown Bagger",
  "Explosive Cook",
  "Prepared Aid",
  "Combo Spell",
  "Idealized Form",
  "Relaxing Massage"
];
TOG_TOOLS.forEach(n => (TOG_AT[n] = { "Using": { auto: 1, now: toolNow } }));
// where a toggle is shown: its TOG_AT record, or null (Abilities)
function togAt(e, label) {
  const P = e && TOG_AT[e.n],
    k = P && Object.keys(P).find(x => label.startsWith(x));
  return k === undefined || !P ? null : P[k];
}
// whether a toggle counts right now, before its switch is read: true / false decide it, undefined leaves it to the switch
// (user: what the switch was set to; def: its default)
function togNow(st, e, o, label, user, def) {
  const T = togAt(e, label);
  if (!T) return undefined;
  const v = T.now ? T.now(st, o) : undefined;
  if (v !== undefined) return v;
  return T.def && user === undefined ? !!def || !!T.def(st) : undefined;
}
// AP on top of the roll's own: Flex (charged by its own block and afterRoll) and imbuing (imbuePay). Shown in the cost, and kept
// back from Focused Release's All AP
function optXAP(st) {
  const o = recOf(st, "Flex"),
    t = st.roll.type || "",
    k = OFFR.includes(t) ? t : /^SPELL:/.test(t) ? "ATT" : "";
  return (o && revAttack() && flexOn(o).length ? 1 : 0) + (k ? imbueDue(k).ap : 0);
}

// ---- the toggles of a roll, as Options tiles
const opTile = (attrs, on, name, sub, why) =>
  `<div class="shrink"><label class="inline"${why ? ` title="${esc(why)}"` : ""}><input type="checkbox" ${attrs} ${on ? "checked" : ""} ${why ? "disabled" : ""}>${esc(name)}${sub || why ? " (" + esc(why || sub) + ")" : ""}</label></div>`;
function togTiles(st, k, react) {
  let h = "";
  ["chars", "traits", "items", "bc"].forEach(list =>
    (st[list] || []).forEach((o, i) => {
      const e = BYKEY[o.key];
      if (!e || !TOG_AT[e.n] || o.on === false || (list === "items" && !itemActive(o))) return;
      entryConds(e, o, dwFor(st, e.n)).forEach(c => {
        const T = togAt(e, c[0]);
        if (!T || T.auto || (react && !T.react) || !T.when(k, st, o)) return;
        const user = (o.c || {})[c[0]],
          now = togNow(st, e, o, c[0], user, c[2]),
          on = now !== undefined ? now : user === undefined ? !!c[2] : !!user,
          m = /^(.*?)\s*\((.*)\)$/.exec(c[0]) || [0, c[0], ""],
          mods = Object.keys(c[1] || {})
            .map(x => modTxt(x, c[1][x]))
            .join(", ");
        h += opTile(
          `data-a="ctog" data-ev="change" data-list="${list}" data-i="${i}" data-label="${esc(c[0])}"`,
          on,
          T.name || m[1],
          typeof T.sub === "function" ? T.sub(st, o, c) : T.sub || mods || m[2],
          T.why ? T.why(st, o) : T.now && now === false ? "Not on this roll" : ""
        );
      });
    })
  );
  return h;
}

// ---- actions that only change the next roll: picked in its Options, used (and paid for) when Roll is pressed. OPT_NEXT: when it is
// offered, sub (its effect in a few words), peek (what it sets for the cost preview), off (what it can't be picked with), inputs
// (what its ability is used with). The picks are roll.pr: {entry: true or its own values}
const opSpell = k => /^T?SPELL:/.test(k);
const opOff = k => {
  const ts = curTraitSpell(),
    sr = curSR();
  return OFFR.includes(k) || /^SPELL:/.test(k) || (!!ts && OFFR.includes(ts.key)) || (!!sr && OFFR.includes(srKey(sr)));
};
const OPT_NEXT = {
  "Motionless Casting": {
    when: k => opSpell(k),
    sub: () => "0 AP, ×3 Mana",
    peek: () => ({ motionless: 1, incant: 0 }),
    off: "Incantation"
  },
  "Incantation": {
    when: k => opSpell(k),
    sub: () => "0 AP, ½ Mana, takes effect next turn",
    peek: () => ({ incant: 1, motionless: 0 }),
    off: "Motionless Casting"
  },
  "Focused Release": {
    when: k => opOff(k),
    sub: st => {
      const n = focusAP(st),
        x = dwFor(st, "Focused Release") ? 2 : 1;
      return "All " + n + " AP: +" + 5 * x * n + " roll, +" + 10 * x * n + " damage";
    },
    peek: st => ({ focus: focusAP(st) })
  },
  "Disposable Weapon": {
    when: (k, st) =>
      k === "ATT" &&
      !!st.roll.weapon &&
      (st.items || []).some(o => o.id === st.roll.weapon && BYKEY[o.key].n === "Weapon User"),
    sub: st => "Weapon damage ×" + (dwFor(st, "disposeWeapon") ? 4 : 3) + ", then it breaks",
    inputs: st => [{ w: st.roll.weapon }]
  },
  "Body Sacrifice": {
    when: () => physAttack(),
    ui: st => opSacrifice(st),
    inputs: (st, v) =>
      Object.entries((v && v.hp) || {})
        .filter(([, n]) => +n > 0)
        .map(([p, n]) => ({ p, n: Math.min(+n | 0, C.hpOf(p)) }))
  }
};
const optUsed = (st, n) => {
  const row = abilEntries().find(([e]) => e.n === n);
  if (!row) return "–";
  const [e, A] = row;
  return abilUsed(e, A)
    ? "Used this turn"
    : (A && A.ok ? A.ok() : "") || metaBlock(st, e) || (st.cur.inBattle ? neutralOff(st) : "") || "";
};
const optSet = (st, n) => {
  const v = (st.roll.pr || {})[n];
  return n === "Body Sacrifice" ? !!v && Object.values(v.hp || {}).some(x => +x > 0) : !!v;
};
// the picks that apply to this roll type
const optPicked = st => {
  const k = st.roll.type || "";
  return Object.keys(OPT_NEXT).filter(n => optSet(st, n) && hasName(st, n) && OPT_NEXT[n].when(k, st));
};
function opSacrifice(st) {
  const v = (st.roll.pr || {})["Body Sacrifice"] || {},
    hp = v.hp || {},
    P = C.parts.map(p => p.n),
    p = P.includes(v.p) ? v.p : P.includes("Main Body") ? "Main Body" : P[0],
    sum = P.reduce((a, x) => a + (+hp[x] > 0 ? +hp[x] | 0 : 0), 0);
  return `<div class="obox"><div class="ogl"><b>Body Sacrifice</b><span>${sum ? "+" + sum + " damage" : "1 HP = +1 damage"}</span></div>
   <div class="orow"><span>Take from</span>${sel(
     "roll.pr.Body Sacrifice.p",
     P.map(x => [x, x + (+hp[x] > 0 ? " (−" + (+hp[x] | 0) + ")" : "")]),
     p,
     'aria-label="Body part"'
   )}</div>
   <div class="orow"><span>HP</span>${num("roll.pr.Body Sacrifice.hp." + p, +hp[p] || 0, "s", `min="0" max="${C.hpOf(p)}" aria-label="HP to spend"`)}</div></div>`;
}
// Audacious, Mother of Learning and Breathless Succession cost nothing: set at once, and taken back the same way
function optFree(st, k, react) {
  let h = "";
  const key = ROLLS.includes(k) ? k : opOff(k) ? "ATT" : "";
  if (hasName(st, "Audacious") && (key || react)) {
    const a = st.cur.audacious || "";
    h += `<div class="orow"><span>Audacious</span>${sel(
      "",
      [
        ["", "Off"],
        ["roll", "Roll"],
        ["dmg", "Damage"]
      ].filter(([v]) => v !== "dmg" || !react),
      a === true ? "roll" : a,
      'data-a="optAud" data-ev="change" aria-label="Audacious: double or nothing on"'
    )}</div>`;
  }
  if (hasName(st, "Mother of Learning")) {
    const H = st.cur.rollHist,
      any = !!boosted(st, "Mother of Learning"),
      L =
        H && H.turn === st.cur.turn
          ? H.L.map((x, j) => [x, j]).filter(([x]) => any || (react ? !OFFR.includes(x.type) : x.type === key))
          : [];
    if (L.length)
      h += `<div class="orow"><span>Reuse a result</span>${sel(
        "",
        [["", "Roll normally"]].concat(L.map(([x, j]) => [j, RNAME[x.type] + " " + x.total])),
        st.cur.reuse && st.cur.reuse.j != null ? st.cur.reuse.j : "",
        'data-a="optReuse" data-ev="change" aria-label="Mother of Learning: reuse a result of this turn"'
      )}</div>`;
  }
  if (!react && hasName(st, "Breathless Succession") && ["ATT", "GRA", "LEW", "VIO"].includes(k) && opHeld(st))
    h += opTile('data-bind="roll.breathless"', st.roll.breathless, "Breathless Succession", "All held items at once");
  return h;
}
function optNext(st, k) {
  let h = "";
  for (const n in OPT_NEXT) {
    const N = OPT_NEXT[n];
    if (!hasName(st, n) || !N.when(k, st)) continue;
    const why = optUsed(st, n);
    h += N.ui
      ? N.ui(st)
      : opTile(`data-a="optPick" data-ev="change" data-n="${esc(n)}"`, optSet(st, n) && !why, n, N.sub(st), why);
  }
  return h;
}
// the roll's own choices, in front of its other controls
const optOwn = st =>
  togTiles(st, st.roll.type || "") + optNext(st, st.roll.type || "") + optFree(st, st.roll.type || "");
// the choices for the rolls that answer a roll (the React cards): keys = the rolls it can be answered with
function optReact(st, keys) {
  const t = [...new Set(keys)].map(k => togTiles(st, k, true)).join("");
  return t + optFree(st, "", true);
}
// entries whose button under Abilities would only repeat a roll option
const OPT_ONLY = Object.keys(OPT_NEXT).concat([
  "Audacious",
  "Mother of Learning",
  "Breathless Succession",
  "Flex",
  "Quick Strike"
]);
// what fn shows with the picks counted (costs and totals), without using them
function optPeek(st, fn) {
  const L = optPicked(st);
  if (!L.length) return fn();
  const old = {};
  L.forEach(n => {
    const p = OPT_NEXT[n].peek ? OPT_NEXT[n].peek(st) : {};
    for (const k in p) {
      if (!(k in old)) old[k] = st.cur[k];
      st.cur[k] = p[k];
    }
  });
  try {
    return fn();
  } finally {
    for (const k in old) {
      if (old[k] === undefined) delete st.cur[k];
      else st.cur[k] = old[k];
    }
  }
}
// use the picks, then make the roll. A pick that can't be used stops the roll; a roll that is refused (nothing rolled, nothing
// spent) gives everything back and keeps the picks
function optRun(st, fn) {
  const L = optPicked(st);
  if (!L.length) return fn();
  const cur0 = JSON.stringify(st.cur),
    hp0 = JSON.stringify(st.hp),
    log0 = (st.log || []).slice(),
    back = keep => {
      st.cur = JSON.parse(cur0);
      st.hp = JSON.parse(hp0);
      st.log = keep.concat(log0);
      C = compute(st);
    };
  for (const n of L) {
    const N = OPT_NEXT[n];
    for (const i of N.inputs ? N.inputs(st, (st.roll.pr || {})[n]) : [{}]) {
      const top = st.log[0],
        why = optUsed(st, n);
      if (!why) useAbility(n, i);
      if (st.log[0] === top) {
        if (why) note(n + ": " + why);
        back([]);
        return;
      }
    }
  }
  const mid = JSON.stringify(st.cur),
    midTop = st.log[0],
    r = fn(),
    top = st.log[0],
    refused = top === midTop || (/^✕/.test((top && top.title) || "") && JSON.stringify(st.cur) === mid);
  if (refused) back(top === midTop ? [] : [top]);
  else delete st.roll.pr;
  return r;
}
