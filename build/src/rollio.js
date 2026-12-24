// ======================= ROLL IMPORT / EXPORT AND REWIND =======================
// Asynchronous play between two copies of the sheet: every Combat Roll carries a short code ("FH2 <base64url>") and an importable summary ("FH ROLL" + Key: value lines) that another copy
// imports as an incoming roll; what a reaction or an accepted hit does to the roller (who only exists here as a stand-in) goes back
// as a second code that applies those changes to the active character. Rewind: a snapshot of each character at each End Turn
// (the last 10), restored from its own screen.

// settings saved with the browser data (all.settings): what a copied Roll Summary holds, and whether a code may be imported twice
const SETTINGS = {
  copyFormat: "i",
  importDupBlock: true,
  stateText: true,
  stateAuto: false,
  stateRolls: true,
  stateFull: false
};
try {
  Object.assign(SETTINGS, loadAll().settings || {});
} catch (e) {}
// v0.5.5.3: the default is the importable summary only; a format kept from before counts only if someone picked it (copyFormatChosen)
if (!SETTINGS.copyFormatChosen) SETTINGS.copyFormat = "i";
{
  const old = { both: "qc", text: "q", code: "c" };
  if (old[SETTINGS.copyFormat]) SETTINGS.copyFormat = old[SETTINGS.copyFormat];
} // v0.5.0 / v0.5.1 values
const COPY_FMT = [
  ["qc", "Quick summary + code"],
  ["q", "Quick summary only"],
  ["c", "Code only"],
  ["ic", "Importable summary + code"],
  ["i", "Importable summary only"]
];
{
  const ps = persist;
  persist = function () {
    ps.apply(this, arguments);
    const all = loadAll();
    all.settings = SETTINGS;
    saveAll(all);
  };
}

// v2 codes are short: "FH2 " + base64url of a packed JSON (default values left out, short keys, no ids). v1 codes still import
const CODE_DEF = {
  top: false,
  bot: false,
  multi: false,
  cloth: null,
  item: null,
  zone: "P",
  bstr: 50,
  fromEnemy: false,
  textSpell: null,
  undodge: false,
  parry: false,
  using: "",
  part: "Main Body"
};
const CODE_KEY = {
  type: "t",
  label: "l",
  total: "n",
  top: "T",
  bot: "B",
  dmg: "d",
  using: "u",
  part: "p",
  multi: "m",
  cloth: "c",
  item: "i",
  zone: "z",
  bstr: "s",
  fromEnemy: "e",
  textSpell: "x",
  undodge: "U",
  parry: "P",
  pct: "q",
  imbue: "im",
  pstat: "ps",
  pstatG: "pg",
  sr: "sr",
  def: "df",
  defDice: "dd",
  pierce: "pi",
  noBar: "nb",
  bypass: "by",
  multiParts: "mp",
  tier: "tr",
  dmgPot: "dp",
  dmgPotBase: "db",
  sensBonus: "sb",
  freeRoll: "fr",
  under: "un"
};
const CODE_UNKEY = Object.fromEntries(Object.entries(CODE_KEY).map(([a, b]) => [b, a]));
const defLabel = t => RNAME[t] || (t === "SPELL" ? "Spell" : t);
function packP(p) {
  const o = {};
  for (const [k, v] of Object.entries(p)) {
    if (["fromId", "from", "id", "done", "tried", "skipped", "t", "imported"].includes(k) || v === undefined) continue;
    if (k in CODE_DEF && JSON.stringify(CODE_DEF[k]) === JSON.stringify(v)) continue;
    if (k === "label" && v === defLabel(p.type)) continue;
    o[CODE_KEY[k] || k] = k === "pct" ? Math.round(v * 100) / 100 : v;
  }
  return o;
}
function unpackP(o) {
  const p = Object.assign({}, CODE_DEF);
  for (const [k, v] of Object.entries(o)) p[CODE_UNKEY[k] || k] = v;
  if (p.label == null) p.label = defLabel(p.type);
  return p;
}
const TYPE_C = { Heroine: "", Villain: "V", Distinguished: "D", Enemy: "E" },
  TYPE_U = { V: "Villain", D: "Distinguished", E: "Enemy" };
const b64u = s =>
  btoa(unescape(encodeURIComponent(s)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const unb64u = s =>
  decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4))));
function encCode(d) {
  try {
    const o = { f: d.from };
    if (TYPE_C[d.type]) o.y = TYPE_C[d.type];
    if (d.kind === "fx") {
      o.k = "x";
      o.g = d.target;
      o.c = d.changes;
    } else o.r = (d.rolls || []).map(r => (r.target ? [packP(r.p), r.target] : [packP(r.p)]));
    return "FH2 " + b64u(JSON.stringify(o));
  } catch (e) {
    return "";
  }
}
function decCode(txt) {
  txt = txt || "";
  const m2 = /FH2 ([A-Za-z0-9_-]+)/.exec(txt);
  if (m2) {
    try {
      const o = JSON.parse(unb64u(m2[1]));
      const d = { from: o.f, type: TYPE_U[o.y] || "Heroine", key: m2[1] };
      if (o.k === "x") {
        d.kind = "fx";
        d.target = o.g;
        d.changes = o.c || {};
      } else {
        d.kind = "roll";
        d.rolls = (o.r || []).map(([p, t]) => ({ target: t || "", p: unpackP(p) }));
      }
      return d;
    } catch (e) {
      return null;
    }
  }
  return parseText(txt);
}
// ---- the importable summary: "Key: value" lines in plain keyboard characters, which a person can also type by hand.
// A roll:   FH ROLL / From: Aria (Heroine) / Roll: Attack / Target: Brute / Result: 80 (top 20%) / Damage: 34 / ... optional lines
// Effects:  FH EFFECTS / From: Brute / To: Aria / HP: Main Body -5 / Status: Knock Down / ...
// Several targets: one FH ROLL block per target. Unknown lines are ignored; anything unusual is on an "Other:" line as key=value
const ZN_INV = Object.fromEntries(Object.entries(ZONENAME).map(([k, v]) => [v.toLowerCase(), k]));
const RN_INV = Object.assign(Object.fromEntries(Object.entries(RNAME).map(([k, v]) => [v.toLowerCase(), k])), {
  spell: "SPELL",
  "combat spell": "SPELL"
});
const yes = v => /^(yes|y|true|1)$/i.test(String(v || "").trim());
const asc = v =>
  String(v)
    .replace(/[–—−]/g, "-")
    .replace(/[×]/g, "x")
    .replace(/[÷]/g, "/")
    .replace(/[→]/g, "->")
    .replace(/\s*·\s*/g, "; ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7e]/g, "");
const txtVal = v =>
  v === true
    ? "yes"
    : v === false
      ? "no"
      : Array.isArray(v)
        ? v.map(asc).join(", ")
        : typeof v === "object" && v
          ? asc(JSON.stringify(v))
          : asc(v);
// payload fields that have their own line (the rest go on Other:)
const TXT_DONE = new Set([
  "type",
  "label",
  "total",
  "top",
  "bot",
  "dmg",
  "using",
  "part",
  "zone",
  "multi",
  "bstr",
  "fromEnemy",
  "textSpell",
  "undodge",
  "parry",
  "pct",
  "imbue",
  "pstat",
  "pstatG",
  "sr",
  "def",
  "tier",
  "dmgPot",
  "dmgPotBase",
  "sensBonus",
  "under",
  "cloth",
  "item",
  "multiParts",
  "pierce",
  "noBar",
  "bypass",
  "apb",
  "statusSure",
  "str50",
  "ignoreDN",
  "dnPierce",
  "ds",
  "dsPD",
  "bareSkin",
  "noNegSens",
  "apbCloth",
  "apbPart",
  "pe",
  "peIn"
]);
function rollText(r, d) {
  const p = r.p,
    L = [
      "FH ROLL",
      "From: " + txtVal(d.from) + " (" + (d.type || "Heroine") + ")",
      "Roll: " + (p.type === "SPELL" ? "Spell" : RNAME[p.type] || p.type)
    ];
  if (p.label && p.label !== defLabel(p.type)) L.push("Name: " + txtVal(p.label));
  L.push("Target: " + (r.target ? txtVal(r.target) : "none"));
  if (["LEW", "VIO"].includes(p.type) || (p.zone && p.zone !== "P")) L.push("Zone: " + (ZONENAME[p.zone] || p.zone));
  if (p.part && p.part !== "Main Body") L.push("Part: " + txtVal(p.part));
  L.push(
    "Result: " +
      p.total +
      (p.top ? " (top 20%)" : p.bot ? " (bottom 20%)" : "") +
      (p.pct != null ? " (" + Math.round(p.pct * 100) + "% of the die)" : "")
  );
  if (p.dmg) L.push("Damage: " + p.dmg);
  if (p.using) L.push("Using: " + txtVal(p.using));
  if (p.sr) L.push("Special: " + txtVal(p.sr));
  if (p.textSpell) L.push("Spell: " + txtVal(p.textSpell));
  if (p.tier) L.push("Tier: " + p.tier);
  if (p.imbue && p.imbue.length) L.push("Imbue: " + txtVal(p.imbue));
  if (p.pstat) L.push("Status: " + txtVal(p.pstat) + (p.pstatG ? " (guaranteed)" : ""));
  if (p.statusSure) L.push("Status Effects guaranteed: yes");
  if (p.str50) L.push("Status at Strength 50: yes");
  if (p.def) L.push("Defend with: " + (p.def.length ? p.def.map(k => RNAME[k] || k).join(", ") : "none"));
  if (p.undodge) L.push("Unavoidable: yes");
  if (p.parry) L.push("Parry counter: yes");
  if (p.apb) L.push("Armor Piercing: yes");
  // Damage Negation and clothing / armor
  if (p.pe) L.push("Equipment: " + p.pe.name + (p.pe.tape ? " (taped)" : ""));
  if (p.ignoreDN) L.push("Ignores Damage Negation: yes");
  if (p.dnPierce) L.push("Damage Negation pierced: " + p.dnPierce);
  if (p.ds) L.push("Deadly Shape: " + p.ds + (p.dsPD ? " (PD " + p.dsPD + ")" : ""));
  if (p.apbCloth) L.push("Clothing share: " + p.apbCloth + (p.apbPart ? " (" + p.apbPart + ")" : ""));
  if (p.cdef || p.dcx) L.push("Custom Spell: " + JSON.stringify(cxCarry(p)));
  if (p.bareSkin) L.push("Ignores clothing: yes");
  if (p.noNegSens) L.push("Ignores negative Sensitivity modifiers: yes");
  if (p.pierce && p.pierce.length) L.push("Pierces: " + txtVal(p.pierce));
  if (p.noBar) L.push("Past Mana Barrier: yes");
  if (p.bypass && p.bypass.length) L.push("Bypasses: " + txtVal(p.bypass));
  if (p.bstr != null && p.bstr !== 50) L.push("Bound Strength: " + p.bstr);
  if (p.multi) L.push("Area: yes");
  if (p.multiParts) L.push("All parts: " + txtVal(p.multiParts));
  if (p.dmgPot != null)
    L.push(
      "Damage Potential: " +
        p.dmgPot +
        (p.dmgPotBase != null && p.dmgPotBase !== p.dmgPot ? " (base " + p.dmgPotBase + ")" : "")
    );
  if (p.sensBonus) L.push("Sensitivity bonus: " + p.sensBonus);
  if (p.under) L.push("Roll under: yes");
  if (p.cloth)
    L.push(
      "Clothing: " +
        txtVal(p.cloth.part) +
        ", " +
        txtVal(p.cloth.name) +
        (p.cloth.whole ? ", whole piece" : "") +
        (p.cloth.dress ? ", displace" : "")
    );
  if (p.item) L.push("Item: " + txtVal(p.item.name) + (p.item.dropped ? " (dropped)" : ""));
  const other = Object.entries(p)
    .filter(
      ([k, v]) =>
        !TXT_DONE.has(k) &&
        v != null &&
        v !== false &&
        v !== "" &&
        !["fromId", "from", "id", "done", "tried", "skipped", "t", "imported"].includes(k)
    )
    .map(([k, v]) => k + "=" + txtVal(v).replace(/;/g, ","));
  if (other.length) L.push("Other: " + other.join("; "));
  return L.join("\n");
}
function fxTextBlock(d) {
  const ch = d.changes || {},
    L = ["FH EFFECTS", "From: " + txtVal(d.from), "To: " + txtVal(d.target)];
  if (ch.hp)
    L.push(
      "HP: " +
        Object.entries(ch.hp)
          .map(([p, v]) => p + " " + (v > 0 ? "+" : "") + v)
          .join(", ")
    );
  [
    ["mm", "Mana"],
    ["sp", "SP"],
    ["pp", "PP"],
    ["ap", "AP"]
  ].forEach(([k, l]) => {
    if (ch[k]) L.push(l + ": " + (ch[k] > 0 ? "+" : "") + ch[k]);
  });
  if (ch.status)
    L.push(
      "Status: " +
        ch.status
          .map(
            x => asc(x.name) + (x.part ? " (" + x.part + ")" : "") + (x.turns != null ? " (turns " + x.turns + ")" : "")
          )
          .join("; ")
    );
  (ch.temps || []).forEach(t =>
    L.push(
      "Effect: " +
        txtVal(t.name) +
        (t.turns != null ? "; turns=" + t.turns : "") +
        (t.mods && Object.keys(t.mods).length
          ? "; mods=" +
            Object.entries(t.mods)
              .map(([k, v]) => k + " " + v)
              .join(", ")
          : "") +
        (t.dis && t.dis.length ? "; disabled=" + t.dis.join(", ") : "") +
        (t.note ? "; note=" + txtVal(t.note).replace(/;/g, ",") : "")
    )
  );
  if (ch.bound) L.push("Bound: " + ch.bound.map(([p, s]) => p + (s ? " (" + s + ")" : "")).join(", "));
  (ch.prompts || []).forEach(q =>
    L.push("Ask: " + txtVal(q.title) + (q.text ? " | " + txtVal(q.text).replace(/\|/g, "/") : ""))
  );
  return L.join("\n");
}
function codeText(d) {
  if (!d) return "";
  return d.kind === "fx" ? fxTextBlock(d) : (d.rolls || []).map(r => rollText(r, d)).join("\n\n");
}
// one or more blocks back into the same data a code gives
function parseText(txt) {
  const blocks = String(txt || "")
    .split(/^\s*(?=FH (?:ROLL|EFFECTS)\s*$)/im)
    .map(b => b.trim())
    .filter(b => /^FH (ROLL|EFFECTS)\s*$/i.test(b.split(/\r?\n/)[0]));
  if (!blocks.length) return null;
  const kv = b => {
    const o = {};
    b.split(/\r?\n/)
      .slice(1)
      .forEach(l => {
        const m = /^\s*([A-Za-z][A-Za-z0-9 %]*?)\s*:\s*(.*)$/.exec(l);
        if (m) {
          const k = m[1].toLowerCase();
          (o[k] = o[k] || []).push(m[2].trim());
        }
      });
    return o;
  };
  const list = v => (v ? v.split(/\s*,\s*/).filter(Boolean) : []);
  if (/^FH EFFECTS/i.test(blocks[0])) {
    const o = kv(blocks[0]),
      ch = {},
      g = k => (o[k] || [])[0];
    if (g("hp"))
      ch.hp = Object.fromEntries(
        list(g("hp"))
          .map(x => {
            const m = /^(.*?)\s+([+-]?\d+)$/.exec(x);
            return m ? [m[1], +m[2]] : null;
          })
          .filter(Boolean)
      );
    [
      ["mm", "mana"],
      ["sp", "sp"],
      ["pp", "pp"],
      ["ap", "ap"]
    ].forEach(([k, l]) => {
      if (g(l)) ch[k] = parseInt(g(l), 10) || 0;
    });
    if (g("status"))
      ch.status = g("status")
        .split(/\s*;\s*/)
        .filter(Boolean)
        .map(x => {
          const n = x.replace(/\s*\(.*$/, "").trim(),
            part = /\((?!turns)([^)]*)\)/.exec(x),
            tu = /\(turns (\d+)\)/.exec(x);
          const st = { name: n, turns: tu ? +tu[1] : ((STATUS[n] || {}).turns ?? null) };
          if (part) st.part = part[1];
          return st;
        });
    if (o.effect)
      ch.temps = o.effect.map(e => {
        const [n, ...rest] = e.split(/\s*;\s*/);
        const t = { name: n, mods: {}, dis: [] };
        rest.forEach(x => {
          const i = x.indexOf("=");
          const k = x.slice(0, i).trim(),
            v = x.slice(i + 1).trim();
          if (k === "turns") t.turns = +v;
          else if (k === "mods")
            list(v).forEach(m => {
              const q = /^(\S+)\s+(-?[\d.]+)$/.exec(m);
              if (q) t.mods[q[1]] = +q[2];
            });
          else if (k === "disabled") t.dis = list(v);
          else if (k === "note") t.note = v;
        });
        return t;
      });
    if (g("bound"))
      ch.bound = list(g("bound")).map(x => {
        const m = /^(.*?)(?:\s*\((\d+)\))?$/.exec(x);
        return [m[1], +(m[2] || 50)];
      });
    if (o.ask)
      ch.prompts = o.ask.map(a => {
        const i = a.indexOf("|");
        return {
          title: (i < 0 ? a : a.slice(0, i)).trim(),
          text: i < 0 ? "" : a.slice(i + 1).trim(),
          btns: [{ label: "OK", fn: "none" }]
        };
      });
    return { kind: "fx", from: g("from") || "?", target: g("to") || "", changes: ch, key: blocks[0] };
  }
  let from = "",
    type = "Heroine";
  // a roll needs at least what was rolled and its result
  const rollOk = b => {
    const o = kv(b);
    return (o.roll || o.name) && /^\s*-?\d/.test((o.result || [])[0] || "");
  };
  if (!blocks.every(rollOk)) return null;
  const rolls = blocks.map(b => {
    const o = kv(b),
      g = k => (o[k] || [])[0];
    const fm = /^(.*?)(?:\s*\(([^)]*)\))?$/.exec(g("from") || "");
    from = fm[1] || from || "Imported roller";
    if (fm[2]) type = fm[2];
    const tp = RN_INV[(g("roll") || "attack").toLowerCase()] || "ATT";
    const p = { type: tp, label: g("name") || defLabel(tp) };
    const res = g("result") || "0";
    p.total = parseInt(res, 10) || 0;
    p.top = /top/i.test(res);
    p.bot = /bottom/i.test(res);
    {
      const q = /(\d+)%\s*of/.exec(res);
      if (q) p.pct = +q[1] / 100;
    }
    p.dmg = parseInt(g("damage") || "0", 10) || 0;
    p.zone = ZN_INV[(g("zone") || "").toLowerCase()] || "P";
    p.part = g("part") || "Main Body";
    if (g("using")) p.using = g("using");
    if (g("special")) p.sr = g("special");
    if (g("spell")) p.textSpell = g("spell");
    if (g("tier")) p.tier = g("tier");
    if (g("imbue")) p.imbue = list(g("imbue"));
    if (g("status")) {
      p.pstat = g("status").replace(/\s*\(guaranteed\)/i, "");
      p.pstatG = /guaranteed/i.test(g("status")) ? 1 : 0;
    }
    if (yes(g("status effects guaranteed"))) p.statusSure = 1;
    if (yes(g("status at strength 50"))) p.str50 = 1;
    if (g("defend with"))
      p.def = /^none$/i.test(g("defend with")) ? [] : list(g("defend with")).map(x => RN_INV[x.toLowerCase()] || x);
    if (yes(g("unavoidable"))) p.undodge = true;
    if (yes(g("parry counter"))) p.parry = true;
    if (yes(g("armor piercing"))) {
      p.apb = 1;
      p.noBar = 1;
    }
    if (g("equipment")) {
      const nm = g("equipment").replace(/ \(taped\)$/, ""),
        e = E.find(x => x.b === "Item" && x.n === nm);
      if (e) p.pe = { id: "", name: nm, key: e.key, tape: /\(taped\)$/.test(g("equipment")) ? 1 : 0 };
    }
    if (yes(g("ignores damage negation"))) p.ignoreDN = 1;
    if (g("damage negation pierced")) p.dnPierce = parseInt(g("damage negation pierced"), 10) || 0;
    {
      const q = /^(Flat|Edged|Pointed)\b(?:\s*\(PD (\d+)\))?/i.exec(g("deadly shape") || "");
      if (q) {
        p.ds = q[1][0].toUpperCase() + q[1].slice(1).toLowerCase();
        if (q[2]) p.dsPD = +q[2];
      }
    }
    if (g("clothing share")) {
      const q = /^(\d+)(?:\s*\(([^)]*)\))?/.exec(g("clothing share"));
      if (q) {
        p.apbCloth = +q[1];
        if (q[2]) p.apbPart = q[2];
      }
    }
    if (g("custom spell")) cxCarried(p, g("custom spell"));
    if (yes(g("ignores clothing"))) p.bareSkin = 1;
    if (yes(g("ignores negative sensitivity modifiers"))) p.noNegSens = 1;
    if (g("pierces")) p.pierce = list(g("pierces"));
    if (yes(g("past mana barrier"))) p.noBar = 1;
    if (g("bypasses")) p.bypass = list(g("bypasses"));
    if (g("bound strength")) p.bstr = parseInt(g("bound strength"), 10) || 50;
    if (yes(g("area"))) p.multi = true;
    if (g("all parts")) p.multiParts = list(g("all parts"));
    if (g("damage potential")) {
      const q = /^(\d+)(?:.*base (\d+))?/.exec(g("damage potential"));
      if (q) {
        p.dmgPot = +q[1];
        p.dmgPotBase = q[2] != null ? +q[2] : +q[1];
      }
    }
    if (g("sensitivity bonus")) p.sensBonus = parseInt(g("sensitivity bonus"), 10) || 0;
    if (yes(g("roll under"))) p.under = 1;
    if (g("clothing")) {
      const c = list(g("clothing"));
      p.cloth = {
        part: c[0],
        name: c[1] || "clothing",
        whole: c.includes("whole piece"),
        dress: c.includes("displace"),
        simple: false
      };
    }
    if (g("other"))
      g("other")
        .split(/\s*;\s*/)
        .forEach(x => {
          const i = x.indexOf("=");
          if (i < 1) return;
          const k = x.slice(0, i).trim(),
            v = x.slice(i + 1).trim();
          let val = v;
          if (/^-?\d+(\.\d+)?$/.test(v)) val = +v;
          else if (/^(yes|no)$/.test(v)) val = v === "yes" ? 1 : 0;
          else if (/^[\[{]/.test(v)) {
            try {
              val = JSON.parse(v);
            } catch (e) {}
          }
          p[k] = val;
        });
    const tg = g("target") || "";
    return { target: /^none$/i.test(tg) ? "" : tg, p: Object.assign({}, CODE_DEF, p) };
  });
  return { kind: "roll", from, type, rolls, key: blocks.join("\n") };
}
// a code's fingerprint for the duplicate check (no ids in v2 codes)
const codeHash = k => {
  let h = 5381;
  for (let i = 0; i < k.length; i++) h = ((h << 5) + h + k.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};
// readable text and / or the code, as the setting says
function copyFormat(text, code) {
  const f = SETTINGS.copyFormat;
  if (!code || f === "q") return text;
  if (f === "c") return code;
  if (f === "qc") return text + "\n\n" + code;
  const imp = codeText(decCode(code)) || text;
  return f === "i" ? imp : imp + "\n\n" + code;
}

// the code for the incoming rolls the last Combat Roll built (SENT_LAST; with no target, one entry with target "")
rollImportCode = function () {
  if (!SENT_LAST.length) return "";
  const strip = p => {
    const q = Object.assign({}, p);
    ["id", "done", "tried", "skipped", "t", "evaBot", "defBot", "defPct", "barFail", "_dealt", "imported"].forEach(
      k => delete q[k]
    );
    return q;
  };
  return encCode({
    kind: "roll",
    from: tabName(ST),
    type: ST.id.type,
    rolls: SENT_LAST.map(([n, p]) => ({ target: n, p: strip(p) }))
  });
};

const nameKey = s =>
  String(s || "")
    .toLowerCase()
    .replace(/\s+/g, "");
function tabNamed(n) {
  if (!n) return null;
  return TABS.find(t => tabName(t) === n) || TABS.find(t => nameKey(tabName(t)) === nameKey(n)) || null;
}
// the roller on this copy: their open sheet, or a stand-in sheet (marked imported) placed Near the target
function importSender(d, target) {
  let s = tabNamed(d.from);
  if (s && s !== target) return s;
  const prevST = ST,
    prevC = C;
  s = newState();
  s.id.name = d.from || "Imported roller";
  s.id.type = d.type === "Enemy" ? "Enemy" : d.type || "Heroine";
  if (s.id.type === "Enemy" && s.enemy) s.enemy.cat = s.enemy.cat || "Devil";
  s.imported = 1;
  openTab(s, true);
  ST = prevST;
  C = prevC;
  encNormalize();
  const g = groupOf(target);
  if (g) placeIn0(s, g.id);
  encNormalize();
  return s;
}
function importText(txt) {
  const d = decCode(txt);
  if (!d) {
    note(
      "Nothing to import: paste a code (a line starting FH2) or an importable summary (starting FH ROLL or FH EFFECTS)."
    );
    return false;
  }
  const seen = (ENC.importedIds = ENC.importedIds || []);
  const hk = codeHash(d.key || "");
  if (SETTINGS.importDupBlock && seen.includes(hk)) {
    note("This code was already imported (Automation settings can allow repeats).");
    return false;
  }
  let msg;
  if (d.kind === "fx") msg = applyFx(ST, d);
  else {
    const out = [];
    // a roll with several targets (one copy each): a copy for someone not open on this sheet doesn't land on someone else, unless
    // nobody it names is open: then the active character takes one copy
    const several = (d.rolls || []).length > 1,
      anyOpen = several && d.rolls.some(r => tabNamed(r.target)),
      absent = [];
    let usedActive = false;
    (d.rolls || []).forEach(r => {
      if (several && !tabNamed(r.target)) {
        if (anyOpen || usedActive) return absent.push(r.target || "no one");
        usedActive = true;
      }
      const t = tabNamed(r.target) || ST,
        A = importSender(d, t);
      const P = Object.assign({}, r.p, {
        id: uid(),
        fromId: TAB_ID(A),
        from: tabName(A),
        done: [],
        tried: [],
        t: Date.now(),
        imported: 1
      });
      (t.incoming = t.incoming || []).push(P);
      out.push(
        P.label +
          " " +
          P.total +
          " → " +
          tabName(t) +
          (r.target && tabName(t) !== r.target ? " (meant for " + (r.target || "no one") + ")" : "")
      );
    });
    msg =
      "Imported from " +
      d.from +
      ": " +
      out.join(" · ") +
      (absent.length ? " · not open here: " + absent.join(", ") : "");
  }
  seen.push(hk);
  if (seen.length > 200) seen.shift();
  log("Roll imported", msg);
  commit();
  showConfirm("Roll imported", msg);
  return true;
}

// ---- reactionary effects: what handling an imported roll did to its stand-in roller, sent back as a code
const FX_FIELDS = [
  "hp",
  "cur",
  "status",
  "temps",
  "bound",
  "boundStr",
  "boundBy",
  "pen",
  "penBy",
  "prompts",
  "peApplied"
];
const fxSnap = st => {
  const c = computeFor(st),
    o = JSON.parse(JSON.stringify(Object.fromEntries(FX_FIELDS.map(k => [k, st[k]]))));
  o.hpv = Object.fromEntries(c.parts.map(p => [p.n, c.hpOf(p.n)]));
  return o;
};
function fxDiff(a, b) {
  const ch = {};
  const num = k => {
    const x = (a.cur || {})[k] | 0,
      y = (b.cur || {})[k] | 0;
    if (x !== y) ch[k] = y - x;
  };
  ["mm", "sp", "pp", "ap"].forEach(num);
  const hp = {};
  Object.keys(b.hpv || {}).forEach(p => {
    const x = (a.hpv || {})[p],
      y = b.hpv[p];
    if (x != null && x !== y) hp[p] = y - x;
  });
  if (Object.keys(hp).length) ch.hp = hp;
  const nm = L => (L || []).map(s => s.name);
  const sAdd = (b.status || []).filter(s => !nm(a.status).includes(s.name));
  if (sAdd.length) ch.status = sAdd;
  const tid = new Set((a.temps || []).map(t => t.id));
  const tAdd = (b.temps || [])
    .filter(t => !tid.has(t.id))
    .map(t => {
      const q = Object.assign({}, t);
      delete q.id;
      return q;
    });
  if (tAdd.length) ch.temps = tAdd;
  const bAdd = Object.keys(b.bound || {}).filter(p => b.bound[p] && !(a.bound || {})[p]);
  if (bAdd.length) ch.bound = bAdd.map(p => [p, (b.boundStr || {})[p] | 0]);
  const pid = new Set((a.prompts || []).map(p => p.id));
  const pAdd = (b.prompts || [])
    .filter(p => !pid.has(p.id))
    .map(p => {
      const q = Object.assign({}, p);
      delete q.id;
      return q;
    });
  if (pAdd.length) ch.prompts = pAdd;
  return Object.keys(ch).length ? ch : null;
}
const fxText = ch =>
  [
    ch.hp
      ? Object.entries(ch.hp)
          .map(([p, v]) => p + " " + sgn(v) + " HP")
          .join(", ")
      : "",
    ch.mm ? sgn(ch.mm) + " Mana" : "",
    ch.sp ? sgn(ch.sp) + " SP" : "",
    ch.pp ? sgn(ch.pp) + " PP" : "",
    ch.ap ? sgn(ch.ap) + " AP" : "",
    ch.status ? ch.status.map(s => s.name).join(", ") : "",
    ch.temps ? ch.temps.map(t => t.name).join(", ") : "",
    ch.bound ? ch.bound.map(([p]) => p + " Bound").join(", ") : "",
    ch.prompts ? ch.prompts.length + " question(s)" : ""
  ]
    .filter(Boolean)
    .join(" · ");
function applyFx(st, d) {
  const ch = d.changes || {},
    c = computeFor(st);
  if (ch.hp)
    Object.entries(ch.hp).forEach(([p, v]) => {
      const q = c.parts.some(x => x.n === p) ? p : "Main Body";
      st.hp[q] = Math.max(0, Math.min(c.maxOf(q), c.hpOf(q) + v));
    });
  ["mm", "sp", "pp", "ap"].forEach(k => {
    if (ch[k]) st.cur[k] = Math.max(0, (st.cur[k] | 0) + ch[k]);
  });
  (ch.status || []).forEach(s => {
    if (!st.status.some(x => x.name === s.name) && !immuneTo(st, s.name)) st.status.push(Object.assign({}, s));
  });
  (ch.temps || []).forEach(t => st.temps.push(Object.assign({}, t, { id: uid() })));
  (ch.bound || []).forEach(([p, s]) => {
    st.bound[p] = true;
    (st.boundStr = st.boundStr || {})[p] = s;
  });
  (ch.prompts || []).forEach(p => st.prompts.push(Object.assign({}, p, { id: uid() })));
  return (
    "Reactionary effects from " + (d.from || "?") + " applied to " + tabName(st) + ": " + (fxText(ch) || "nothing")
  );
}
// handling an imported roll: snapshot its stand-in roller, then log what changed with a code for the roller's own copy
function fxWrap(name) {
  const f = ACT[name];
  if (typeof f !== "function") return;
  ACT[name] = function (el) {
    const p = (ST.incoming || []).find(x => x.id === (el && el.dataset && el.dataset.id));
    const A = p && p.imported ? tabOf(p.fromId) : null;
    if (!A) return f.apply(this, arguments);
    const me = ST,
      before = fxSnap(A);
    const r = f.apply(this, arguments);
    const ch = fxDiff(before, fxSnap(A));
    if (ch) {
      const code = encCode({ kind: "fx", from: tabName(me), target: tabName(A), changes: ch });
      syncFxQueue(A, tabName(me), ch, code);
      me.log.unshift({
        title: "Reactionary effects on " + tabName(A),
        body: fxText(ch) + " (click to copy the code for " + tabName(A) + "'s sheet)",
        turn: me.cur.turn,
        t: Date.now(),
        code
      });
      if (ST === me) render();
    }
    return r;
  };
}
["incAccept", "incDefend", "incNegate", "incParry", "incDodgedOther", "incDTF", "incRx"].forEach(fxWrap);
// Damage Negation on Accept: rolled by themselves (AUTO dnAuto), the values rolled with the incoming card's button, or none; a notice with the total
{
  const f = ACT.incAccept;
  ACT.incAccept = function (el) {
    const p = (ST.incoming || []).find(x => x.id === (el && el.dataset && el.dataset.id)),
      who = ST;
    DN_MODE = auto("dnAuto") ? "auto" : p && p.dnRolled ? "rolled" : "off";
    DN_VALS = (p && p.dnRolled) || null;
    DN_SUM = [];
    try {
      return f.apply(this, arguments);
    } finally {
      const S = DN_SUM,
        tot = S.reduce((a, x) => a + x[1], 0);
      DN_MODE = null;
      DN_VALS = null;
      DN_SUM = [];
      if (tot > 0)
        showToast(tabName(who) + ": Damage Negation −" + tot + " (" + S.map(x => x[0] + " " + x[1]).join(", ") + ")");
    }
  };
}
// the incoming card's "Damage Negation": each die rolled once, kept on the roll for Accept
ACT.incDN = function (el) {
  const p = (ST.incoming || []).find(x => x.id === el.dataset.id);
  if (!p || p.dnRolled) return;
  const L = dnPlan(p);
  if (!L.length) return;
  const v = {};
  L.forEach(x => {
    v[x.k] = x.roll ? rollTotal(ST, x.roll).total : rnd(x.n);
  });
  v.txt = L.map(x => x.label + (x.roll ? "" : " d" + x.n) + " = " + v[x.k]).join(", ");
  p.dnRolled = v;
  log("Damage Negation rolled", p.from + "'s " + p.label + ": " + v.txt + " (applied when you Accept)");
  commit();
};

// ---- the clipboard: Roll Summaries, log lines, the import box
Object.assign(ACT, {
  copyRoll(el) {
    const r = ST.roll[el.dataset.k === "S" ? "lastS" : "lastC"];
    if (!r || !r.summary) {
      showToast("Roll first");
      return;
    }
    copyText(copyFormat(r.summary, r.code)).then(ok =>
      showToast(ok ? "Roll summary copied" : "Couldn't copy: your browser blocked clipboard access")
    );
  },
  copyLog(el) {
    const l = ST.log[+el.dataset.i];
    if (!l) return;
    const txt = l.title + " — " + (l.body || "");
    copyText(copyFormat(txt, l.code)).then(ok =>
      showToast(ok ? (l.code ? "Log line and code copied" : "Log line copied") : "Couldn't copy")
    );
  },
  importOpen() {
    $("#modal").innerHTML =
      `<div class="box" style="max-width:560px"><h3 style="margin-top:0">Import</h3><p class="small muted">Paste a roll or effects code, a Roll Summary, a combat-log line, a state from another sheet, a Text Sheet or a character's .json: the sheet works out which. A roll goes to the open character whose name matches its target, otherwise to the active one (${esc(tabName(ST))}). You can also paste anywhere on the sheet, or drag a file into the window.</p><textarea id="importBox" rows="6" style="width:100%"></textarea><div class="flex" style="margin-top:10px"><button class="sm" data-a="importClip">Paste from clipboard</button><button class="sm" data-a="importAny" title="A .json, a Text Sheet (.txt), a saved state or a PNG card">From a file…</button><button class="primary" data-a="importGo" style="margin-left:auto">Import</button><button data-a="closeModal">Cancel</button></div></div>`;
    $("#modal").hidden = false;
  },
  async importClip() {
    try {
      const t = await navigator.clipboard.readText();
      $("#importBox").value = t;
    } catch (e) {
      note("The browser didn't allow reading the clipboard: paste with Ctrl+V instead.");
    }
  },
  importGo() {
    const t = ($("#importBox") || {}).value || "";
    $("#modal").hidden = true;
    importAnyText(t); // charfile.js: a roll, a state or a character, by what it is
  },
  copyFmtSet(el) {
    SETTINGS.copyFormat = el.value;
    SETTINGS.copyFormatChosen = true;
    persist();
  },
  importDupSet(el) {
    SETTINGS.importDupBlock = el.checked;
    persist();
  }
});
// the Automation screen gains the copy format and duplicate settings
{
  const oa = openAutoSettings;
  openAutoSettings = function () {
    oa.apply(this, arguments);
    const box = document.querySelector("#modal .autoset");
    if (!box) return;
    const div = document.createElement("div");
    div.innerHTML = `<h4 style="margin:12px 0 4px">Sharing rolls between sheets</h4><label class="autorow"><span><b>Copied Roll Summary holds</b><br><span class="small muted">What clicking a roll's result or a combat-log line copies. The quick summary is for reading; the importable summary is plain "Key: value" lines another sheet can import (and a person can type).</span></span><select data-a="copyFmtSet" data-ev="change">${COPY_FMT.map(([v, l]) => `<option value="${v}" ${SETTINGS.copyFormat === v ? "selected" : ""}>${l}</option>`).join("")}</select></label><label class="autorow"><input type="checkbox" data-a="importDupSet" data-ev="change" ${SETTINGS.importDupBlock ? "checked" : ""}><span><b>Refuse a code imported twice</b><br><span class="small muted">Each code can be imported once in this encounter. Off: the same code can be imported again.</span></span></label><h4 style="margin:12px 0 4px">Sharing state between sheets</h4><label class="autorow"><input type="checkbox" data-a="syncSet" data-ev="change" data-k="stateText" ${SETTINGS.stateText !== false ? "checked" : ""}><span><b>Copy as text</b><br><span class="small muted">The Export State buttons copy readable text. Off: a short code, which is better for chat messages with a length limit.</span></span></label><label class="autorow"><input type="checkbox" data-a="syncSet" data-ev="change" data-k="stateAuto" ${SETTINGS.stateAuto ? "checked" : ""}><span><b>Auto-copy after End Turn</b><br><span class="small muted">Ending a turn copies the encounter's state, ready to paste into chat.</span></span></label><label class="autorow"><input type="checkbox" data-a="syncSet" data-ev="change" data-k="stateRolls" ${SETTINGS.stateRolls !== false ? "checked" : ""}><span><b>Include unresolved rolls and prompts</b><br><span class="small muted">The Export State buttons also send what is waiting for a reaction, and effects on rollers. A character ticked Controlled keeps its waiting rolls on this sheet.</span></span></label><label class="autorow"><input type="checkbox" data-a="syncSet" data-ev="change" data-k="stateFull" ${SETTINGS.stateFull === true ? "checked" : ""}><span><b>Send full item and clothing lists</b><br><span class="small muted">Off: unchanged lists are sent as a short fingerprint. Turn this on for one export if another sheet says its items or clothes differ.</span></span></label>`;
    const last = box.querySelector(".flex:last-child");
    box.insertBefore(div, last);
    if (betaOn()) bAutoDress(); // the new layout regroups the rows (beta-dlg.js)
  };
}

// ======================= REWIND =======================
// at each End Turn, a snapshot of that character's sheet (and what they hold on others), the last 10 per character, kept in the browser
const RW_KEY = "fh-rewind",
  RW_MAX = 10;
const rwLoad = () => {
  try {
    return JSON.parse(localStorage.getItem(RW_KEY) || "{}");
  } catch (e) {
    return {};
  }
};
const rwSave = o => {
  try {
    localStorage.setItem(RW_KEY, JSON.stringify(o));
  } catch (e) {
    /* storage full: drop the oldest half */ try {
      Object.keys(o).forEach(k => (o[k] = o[k].slice(-5)));
      localStorage.setItem(RW_KEY, JSON.stringify(o));
    } catch (e2) {}
  }
};
const rwHolds = st => {
  const h = holdsOf(st);
  return h.bind.map(x => [tabName(x.t), "bind", x.limb]).concat(h.pen.map(x => [tabName(x.t), "pen", x.hole]));
};
function rwSnap(st) {
  const all = rwLoad(),
    k = st.uid,
    L = (all[k] = all[k] || []);
  L.push({
    turn: Math.max(1, st.cur.turn - 1),
    t: Date.now(),
    name: tabName(st),
    data: JSON.stringify(st),
    holds: rwHolds(st)
  });
  if (L.length > RW_MAX) L.splice(0, L.length - RW_MAX);
  rwSave(all);
}
{
  const et = endTurn;
  endTurn = function () {
    const me = ST;
    const r = et.apply(this, arguments);
    try {
      rwSnap(me);
    } catch (e) {}
    return r;
  };
}
const rwSum = s => {
  const c = computeFor(s),
    mb = c.parts.some(p => p.n === "Main Body") ? "Main Body" : "Head";
  return (
    mb +
    " " +
    c.hpOf(mb) +
    "/" +
    c.maxOf(mb) +
    " · Mana " +
    s.cur.mm +
    " · SP " +
    s.cur.sp +
    " · PP " +
    s.cur.pp +
    " · AP " +
    s.cur.ap +
    (s.status.length ? " · " + s.status.map(x => x.name).join(", ") : "")
  );
};
function rwDiff(cur, old) {
  const out = [],
    cc = computeFor(cur),
    oc = computeFor(old);
  cc.parts.forEach(p => {
    const a = cc.hpOf(p.n),
      b = oc.parts.some(x => x.n === p.n) ? oc.hpOf(p.n) : null;
    if (b != null && a !== b) out.push(p.n + " HP " + a + " → " + b);
  });
  [
    ["mm", "Mana"],
    ["sp", "SP"],
    ["pp", "PP"],
    ["ap", "AP"]
  ].forEach(([k, l]) => {
    if ((cur.cur[k] | 0) !== (old.cur[k] | 0)) out.push(l + " " + cur.cur[k] + " → " + old.cur[k]);
  });
  const sn = x => x.status.map(s => s.name),
    add = sn(old).filter(n => !sn(cur).includes(n)),
    rem = sn(cur).filter(n => !sn(old).includes(n));
  if (add.length) out.push("Status back: " + add.join(", "));
  if (rem.length) out.push("Status gone: " + rem.join(", "));
  const tn = x => (x.temps || []).map(t => t.name),
    ta = tn(old).filter(n => !tn(cur).includes(n)),
    tr = tn(cur).filter(n => !tn(old).includes(n));
  if (ta.length) out.push("Effects back: " + ta.join(", "));
  if (tr.length) out.push("Effects gone: " + tr.join(", "));
  const bd = x => Object.keys(x.bound || {}).filter(p => x.bound[p]);
  const ba = bd(old).filter(p => !bd(cur).includes(p)),
    br = bd(cur).filter(p => !bd(old).includes(p));
  if (ba.length) out.push("Bound again: " + ba.join(", "));
  if (br.length) out.push("Freed: " + br.join(", "));
  const pn = x =>
    Object.keys(x.pen || {})
      .filter(h => (x.pen[h] | 0) > 0)
      .map(h => h + " " + x.pen[h]);
  const pa = pn(old).join(", "),
    pc = pn(cur).join(", ");
  if (pa !== pc) out.push("Penetration " + (pc || "none") + " → " + (pa || "none"));
  if ((cur.items || []).length !== (old.items || []).length)
    out.push("Items " + cur.items.length + " → " + old.items.length);
  if (old.cur.turn !== cur.cur.turn) out.push("Turn " + cur.cur.turn + " → " + old.cur.turn);
  return out;
}
// links between sheets the rewind can't restore from this sheet alone (holds on others are kept on their sheets): reported only
function rwLinks(st, snap) {
  const now = rwHolds(st).map(x => x.join("|")),
    then = (snap.holds || []).map(x => x.join("|"));
  const lab = s => {
    const [n, k, w] = s.split("|");
    return n + "'s " + w + (k === "bind" ? " Bound" : " penetrated");
  };
  return then
    .filter(x => !now.includes(x))
    .map(x => lab(x) + " by them then, not now")
    .concat(now.filter(x => !then.includes(x)).map(x => lab(x) + " by them now, not then"));
}
Object.assign(ACT, {
  rewindOpen(el) {
    const st = (el && el.dataset.u && TABS.find(t => t.uid === el.dataset.u)) || ST;
    const L = (rwLoad()[st.uid] || []).slice().reverse();
    const pick = +((el && el.dataset.i) || 0);
    const opts = TABS.map(
      t => `<option value="${esc(t.uid)}" ${t === st ? "selected" : ""}>${esc(tabName(t))}</option>`
    ).join("");
    let body = `<p class="small muted">A snapshot is taken at the end of each of the character's turns; the last ${RW_MAX} are kept in this browser. Rewinding restores this character's sheet as it was then; other sheets are left as they are, and links between sheets that no longer match are reported.</p>
      <div class="flex"><label class="inline">Character <select data-a="rewindChar" data-ev="change">${opts}</select></label></div>`;
    if (!L.length)
      body += `<p class="muted" style="margin-top:10px">No snapshots yet: one is saved each time ${esc(tabName(st))} ends a turn.</p>`;
    else {
      const s = L[Math.min(pick, L.length - 1)],
        old = JSON.parse(s.data),
        D = rwDiff(st, old),
        K = rwLinks(st, s);
      body += `<div style="margin-top:10px">${L.map((x, i) => `<label class="autorow"><input type="radio" name="rwpick" data-a="rewindPick" data-ev="change" data-i="${i}" data-u="${esc(st.uid)}" ${i === pick ? "checked" : ""}><span><b>End of turn ${x.turn}</b> <span class="tiny muted">${new Date(x.t).toLocaleTimeString()}</span><br><span class="small muted">${esc(rwSum(JSON.parse(x.data)))}</span></span></label>`).join("")}</div>
        <h4 style="margin:12px 0 4px">What changes</h4>${D.length ? `<ul class="small">${D.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : '<p class="small muted">Nothing on this sheet differs.</p>'}
        ${K.length ? `<h4 style="margin:12px 0 4px">Links to other sheets (report only)</h4><ul class="small warnline">${K.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        <div class="flex" style="margin-top:12px"><button class="primary" data-a="rewindGo" data-u="${esc(st.uid)}" data-i="${Math.min(pick, L.length - 1)}">Rewind ${esc(tabName(st))} to the end of turn ${s.turn}</button></div>`;
    }
    $("#modal").innerHTML =
      `<div class="box" style="max-width:640px"><h3 style="margin-top:0">Rewind</h3>${body}<div class="flex" style="margin-top:12px"><button data-a="closeModal" style="margin-left:auto">Close</button></div></div>`;
    $("#modal").hidden = false;
  },
  rewindChar(el) {
    ACT.rewindOpen({ dataset: { u: el.value, i: 0 } });
  },
  rewindPick(el) {
    ACT.rewindOpen({ dataset: { u: el.dataset.u, i: el.dataset.i } });
  },
  rewindGo(el) {
    const st = TABS.find(t => t.uid === el.dataset.u);
    const L = (rwLoad()[el.dataset.u] || []).slice().reverse(),
      s = L[+el.dataset.i];
    if (!st || !s) return;
    const K = rwLinks(st, s),
      old = JSON.parse(s.data);
    Object.keys(st).forEach(k => {
      if (k !== "uid") delete st[k];
    });
    Object.assign(st, old, { uid: el.dataset.u });
    const prev = ST;
    ST = st;
    C = compute(st);
    log("Rewound", "to the end of turn " + s.turn + (K.length ? " · links to check: " + K.join("; ") : ""));
    ST = prev;
    C = compute(ST);
    $("#modal").hidden = true;
    commit();
    showConfirm(
      "Rewound " + tabName(st),
      "End of turn " + s.turn + (K.length ? " · " + K.length + " link(s) to check (see the log)" : "")
    );
  }
});

// ======================= AUTOMATIC-CHANGE NOTICES =======================
// before each action (a click or a change on a [data-a] control; not typing into a field) every sheet is summarised; after its commit,
// what appeared is listed on a card: Status Effects, effects, Bound / penetrated parts, items, placed equipment, questions, automatic
// Sensitivity Rolls
const ntSum = st => ({
  status: st.status.map(s => s.name + (s.part ? " (" + s.part + ")" : "")),
  temps: (st.temps || []).map(t => t.id),
  tn: Object.fromEntries((st.temps || []).map(t => [t.id, t.name])),
  bound: Object.keys(st.bound || {}).filter(p => st.bound[p]),
  pen: Object.fromEntries(Object.entries(st.pen || {}).filter(([, v]) => (v | 0) > 0)),
  items: (st.items || []).map(o => o.id),
  inm: Object.fromEntries((st.items || []).map(o => [o.id, itemName(o)])),
  pe: (st.peApplied || []).map(r => r.id),
  pen2: Object.fromEntries((st.peApplied || []).map(r => [r.id, (BYKEY[r.key] || {}).n + " on " + r.part])),
  prompts: (st.prompts || []).map(p => p.id),
  pt: Object.fromEntries((st.prompts || []).map(p => [p.id, p.title])),
  log: (st.log[0] || {}).t || 0
});
let NT_BEFORE = null,
  NT_ACTION = "";
function ntTake(el) {
  if (!auto("notifyAuto")) return;
  NT_ACTION = el && el.dataset ? el.dataset.a || "" : "";
  NT_BEFORE = new Map(TABS.map(t => [t, ntSum(t)]));
}
document.addEventListener(
  "click",
  ev => {
    const el = ev.target.closest && ev.target.closest("[data-a]");
    if (el && el.dataset.ev !== "change" && el.tagName !== "DETAILS") ntTake(el);
  },
  true
);
document.addEventListener(
  "change",
  ev => {
    const el = ev.target;
    if (el && el.dataset && el.dataset.a && el.dataset.ev === "change") ntTake(el);
  },
  true
);
function ntLines(st, b, a) {
  const L = [],
    add = (x, y) => x.filter(v => !y.includes(v));
  add(a.status, b.status).forEach(n => L.push("+ " + n));
  add(a.temps, b.temps).forEach(id => L.push("+ " + a.tn[id]));
  add(a.bound, b.bound).forEach(p => L.push(p + " Bound"));
  Object.entries(a.pen).forEach(([h, v]) => {
    if ((b.pen[h] | 0) < v) L.push(h + " penetration stage " + v);
  });
  add(a.items, b.items).forEach(id => L.push("gained " + a.inm[id]));
  add(a.pe, b.pe).forEach(id => L.push(a.pen2[id] + " placed"));
  add(a.prompts, b.prompts)
    .filter(id => a.pt[id] !== "Curse Roll")
    .forEach(id => L.push("asked: " + a.pt[id])); // the Curse Roll offer has its own prompt
  if (NT_ACTION !== "rollSens")
    st.log
      .filter(l => l.t > b.log && /^Sensitivity/.test(l.title))
      .forEach(l =>
        L.push(
          "rolled " + l.title.replace(/^Sensitivity · /, "Sensitivity: ") + " → " + String(l.body || "").split(" ·")[0]
        )
      );
  return L;
}
function showNotice(rows) {
  let t = $("#notepop");
  if (!t) {
    t = document.createElement("div");
    t.id = "notepop";
    t.onclick = () => (t.className = "");
    document.body.appendChild(t);
  }
  t.innerHTML = `<b>⚑ Automatic changes</b>${rows.map(([n, L]) => `<div class="small"><b>${esc(n)}:</b> ${esc(L.join(" · "))}</div>`).join("")}<div class="tiny muted">click to close · Automation: Notify automatic changes</div>`;
  t.className = "show";
  clearTimeout(showNotice._t);
  showNotice._t = setTimeout(() => (t.className = ""), 7000);
}
{
  const cm = commit;
  commit = function () {
    const r = cm.apply(this, arguments);
    if (NT_BEFORE && auto("notifyAuto")) {
      const B = NT_BEFORE;
      NT_BEFORE = null;
      const rows = [];
      TABS.forEach(t => {
        const b = B.get(t);
        if (!b) return;
        const L = ntLines(t, b, ntSum(t));
        if (L.length) rows.push([tabName(t), L]);
      });
      if (rows.length) showNotice(rows);
    }
    return r;
  };
}

// ======================= COMBAT LOG EXPORT =======================
// every open character's log merged and sorted by when each line happened; a "Turn N" heading starts when a line's own turn number
// first passes the highest one seen (each character counts their own turns). Text / spreadsheet (CSV) / web page (HTML)
function clGather(o) {
  const L = [];
  TABS.forEach(t => {
    if (o.who && !o.who.includes(t.uid)) return;
    const log = t.log || [];
    let from = 0;
    if (o.range === "battle") {
      const b = log.find(l => l.title === "Battle started");
      from = b ? b.t : 0;
    }
    const maxT = Math.max(0, ...log.map(l => l.turn | 0));
    log
      .slice()
      .reverse()
      .forEach(l => {
        /* oldest first: same-moment lines keep their order */ if ((l.t || 0) < from) return;
        if (o.range === "last" && (l.turn | 0) <= maxT - (o.lastN | 0)) return;
        if (!o.auto && /^(Triggered|Reactionary effects|Not asked)/.test(l.title)) return;
        L.push({ who: tabName(t), l, col: sideColor(sideOf(logActor(t, l))) });
      });
  });
  L.sort((a, b) => (a.l.t || 0) - (b.l.t || 0));
  let hi = 0;
  L.forEach(x => {
    const tn = x.l.turn | 0;
    x.head = tn > hi ? tn : 0;
    if (tn > hi) hi = tn;
  });
  return L;
}
const clRowText = (x, o) => asc(x.l.title + (x.l.body ? ": " + x.l.body : ""));
function clText(L, o) {
  const out = [asc(APP.name) + " v" + APP.version + " - combat log, exported " + new Date().toLocaleString(), ""];
  L.forEach(x => {
    if (x.head) out.push("", "=== Turn " + x.head + " ===");
    out.push("[T" + (x.l.turn | 0) + "] " + asc(x.who) + ": " + clRowText(x, o));
    if (o.mods && x.l.mods) out.push("    " + asc(x.l.mods).replace(/\n/g, "\n    "));
    if (o.codes && x.l.code) out.push("    " + x.l.code);
  });
  return out.join("\n");
}
function clCsv(L, o) {
  const q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const rows = [
    ["Time", "Turn", "Character", "Title", "Details"].concat(o.mods ? ["Modifiers"] : [], o.codes ? ["Code"] : [])
  ];
  L.forEach(x =>
    rows.push(
      [new Date(x.l.t || 0).toISOString(), x.l.turn | 0, asc(x.who), asc(x.l.title), asc(x.l.body || "")].concat(
        o.mods ? [asc(x.l.mods || "")] : [],
        o.codes ? [x.l.code || ""] : []
      )
    )
  );
  return rows.map(r => r.map(q).join(",")).join("\r\n");
}
function clHtml(L, o) {
  const names = [...new Set(L.map(x => x.who))],
    hue = n => Math.round((names.indexOf(n) * 360) / Math.max(1, names.length));
  const body = L.map(
    x =>
      (x.head ? `<h2>Turn ${x.head}</h2>` : "") +
      `<div class="r" style="border-left-color:${x.col}"><span class="t">T${x.l.turn | 0}</span> <b style="color:${x.col}">${esc(x.who)}</b>${(t => (t ? ` <span style="font-size:11px;font-weight:700;padding:0 6px;border:1px solid;border-radius:9px;color:${{ red: "#b42318", green: "#1e7a3c", blue: "#1d5fb8", purple: "#4a5f7a", orange: "#a85a00", pink: "#5b6b80" }[t.grp] || "#1d2733"}">${esc(t.name)}</span>` : ""))(logType(x.l))} <b>${esc(x.l.title)}</b> ${esc(x.l.body || "")}${o.mods && x.l.mods ? `<div class="m">${esc(x.l.mods)}</div>` : ""}${o.codes && x.l.code ? `<div class="c">${esc(x.l.code)}</div>` : ""}</div>`
  ).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Combat log</title><style>body{font:14px/1.45 system-ui,sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#222}h1{font-size:20px}h2{font-size:15px;margin:18px 0 6px;border-bottom:1px solid #ccc}.r{border-left:4px solid #888;padding:3px 8px;margin:3px 0}.t{color:#888;font-size:12px}.m{white-space:pre-wrap;color:#666;font-size:12px;margin-top:2px}.c{font:11px monospace;color:#777;word-break:break-all}@media print{.r{break-inside:avoid}}</style></head><body><h1>${esc(APP.name)} v${esc(APP.version)}: combat log</h1><p style="color:#666">${esc(names.join(", "))} · exported ${esc(new Date().toLocaleString())}</p>${body}</body></html>`;
}
Object.assign(ACT, {
  clOpen() {
    $("#modal").innerHTML =
      `<div class="box" style="max-width:560px"><h3 style="margin-top:0">Export combat log</h3><p class="small muted">Every chosen character's log in one file, in the order things happened. A "Turn N" heading starts when someone's own turn number first reaches N.</p>
    <h4 style="margin:10px 0 4px">Characters</h4>${TABS.map(t => `<label class="inline"><input type="checkbox" class="clWho" value="${esc(t.uid)}" checked> ${esc(tabName(t))}</label>`).join(" ")}
    <h4 style="margin:10px 0 4px">Range</h4><label class="inline"><input type="radio" name="clRange" value="battle" checked> This battle</label> <label class="inline"><input type="radio" name="clRange" value="last"> Last <input type="number" id="clN" class="n s" value="3" min="1"> turns</label> <label class="inline"><input type="radio" name="clRange" value="all"> Everything</label>
    <h4 style="margin:10px 0 4px">Include</h4><label class="inline"><input type="checkbox" id="clMods" checked> Modifier breakdowns</label> <label class="inline"><input type="checkbox" id="clAuto" checked> Automatic / reactionary lines</label> <label class="inline"><input type="checkbox" id="clCodes"> Roll codes</label>
    <h4 style="margin:10px 0 4px">Format</h4><div class="flex"><button class="primary" data-a="clGo" data-f="txt">Text (.txt)</button><button data-a="clGo" data-f="csv">Spreadsheet (.csv)</button><button data-a="clGo" data-f="html">Web page (.html)</button><button data-a="closeModal" style="margin-left:auto">Close</button></div></div>`;
    $("#modal").hidden = false;
  },
  clGo(el) {
    const o = {
      who: [...document.querySelectorAll(".clWho:checked")].map(x => x.value),
      range: (document.querySelector('input[name="clRange"]:checked') || {}).value || "battle",
      lastN: +(($("#clN") || {}).value || 3),
      mods: !!($("#clMods") || {}).checked,
      auto: !!($("#clAuto") || {}).checked,
      codes: !!($("#clCodes") || {}).checked
    };
    const L = clGather(o);
    if (!L.length) {
      note("Nothing to export with those choices.");
      return;
    }
    const f = el.dataset.f,
      base = "combat-log-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    if (f === "csv") download(base + ".csv", clCsv(L, o), "text/csv");
    else if (f === "html") download(base + ".html", clHtml(L, o), "text/html");
    else download(base + ".txt", clText(L, o), "text/plain");
    showToast(L.length + " lines exported");
  }
});

// a card whenever anyone has an Orgasm (or a Climax), whoever's tab it happens on
function orgasmNotice(st, txt) {
  let t = document.getElementById("orgpop");
  if (!t) {
    t = document.createElement("div");
    t.id = "orgpop";
    t.onclick = () => (t.className = "");
    document.body.appendChild(t);
  }
  t.innerHTML = `<b>♥ ${esc(tabName(st))}</b> <span class="small">${esc(txt)}</span>`;
  t.className = "show";
  clearTimeout(orgasmNotice._t);
  orgasmNotice._t = setTimeout(() => (t.className = ""), 5000);
}
