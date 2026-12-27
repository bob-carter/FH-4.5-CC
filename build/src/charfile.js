// ======================= CHARACTER FILES =======================
// Import safety (IMPORT-EXPORT-PROPOSAL.md part 5). Every character, encounter or state read from outside this browser goes
// through readImport: parsed without the keys that reach an object's prototype, then cleaned (strings without control characters
// and capped, numbers finite and in range, lists capped, pictures only as PNG / JPEG / WebP data). What was changed is counted, so
// the import note can say so. Formulas never come from a file (evalExpr only runs the rulebook data's), so the remaining risk is
// markup in a text field: the files check (build/test/files.js) renders a character with markup in every text field.
const IMPORT_MAX_BYTES = 20e6;
const IMPORT_BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
// free text that may be long; names and labels are shorter; anything else is capped at IMPORT_STR
const IMPORT_LONG = new Set(["notes", "kinks", "other", "favored", "desc", "body", "text", "d"]);
const IMPORT_NAME = new Set(["name", "player", "label", "title", "src"]);
const IMPORT_STR = 2000;
// lists that can grow in play, and their caps
const IMPORT_LISTS = {
  temps: 200,
  status: 200,
  log: 2000,
  items: 500,
  clothes: 300,
  chars: 500,
  traits: 500,
  bc: 200,
  prompts: 100,
  incoming: 200,
  tabs: 50
};
// numbers kept in a range: a quantity, turns left
const IMPORT_RANGE = { qty: [1, 999], turns: [-1, 999] };
const IMPORT_IDS = new Set(["id", "uid", "members"]),
  IMPORT_TOKEN = /^[\w.:-]{0,80}$/;
const IMPORT_IMG = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
// JSON.parse with a reviver that drops __proto__ / constructor / prototype at any depth
function safeParse(text) {
  return JSON.parse(text, (k, v) => (IMPORT_BAD_KEYS.has(k) ? undefined : v));
}
// cleans a parsed value in place; fix counts what was changed ({strings, numbers, lists, pictures, deep})
function importClean(v, key, fix, depth) {
  if (depth > 40) {
    fix.deep++;
    return undefined;
  }
  if (typeof v === "string") {
    // ids end up in attributes (data-id, data-g, option values): only plain tokens; anything else gets a new id (a group member
    // that no longer matches is dropped where the groups are read)
    if (IMPORT_IDS.has(key) && !IMPORT_TOKEN.test(v)) {
      fix.ids++;
      return uid();
    }
    if (key === "img") {
      if (v.length <= 4e6 && IMPORT_IMG.test(v)) return v;
      fix.pictures++;
      return undefined;
    }
    let s = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
    const cap = IMPORT_LONG.has(key) ? 20000 : IMPORT_NAME.has(key) ? 200 : IMPORT_STR;
    if (s.length > cap) s = s.slice(0, cap);
    if (s !== v) fix.strings++;
    return s;
  }
  if (typeof v === "number") {
    let n = Number.isFinite(v) ? Math.max(-1e15, Math.min(1e15, v)) : 0; // timestamps are ~1.7e12
    const r = IMPORT_RANGE[key];
    if (r) n = Math.max(r[0], Math.min(r[1], n));
    if (n !== v) fix.numbers++;
    return n;
  }
  if (Array.isArray(v)) {
    const cap = IMPORT_LISTS[key] || 5000;
    if (v.length > cap) {
      fix.lists++;
      v.length = cap;
    }
    for (let i = 0; i < v.length; i++) v[i] = importClean(v[i], key === "members" ? key : "", fix, depth + 1);
    return v.filter(x => x !== undefined);
  }
  if (v && typeof v === "object") {
    for (const k of Object.keys(v)) {
      const x = importClean(v[k], k, fix, depth + 1);
      if (x === undefined) delete v[k];
      else v[k] = x;
    }
    return v;
  }
  return v;
}
// text → {data, fixed: a short description of what was cleaned, or ""}; throws on unreadable JSON
function readImport(text) {
  if (typeof text !== "string") throw new Error("not text");
  if (text.length > IMPORT_MAX_BYTES) throw new Error("the file is over 20 MB");
  const fix = { strings: 0, numbers: 0, lists: 0, pictures: 0, deep: 0, ids: 0 };
  const data = importClean(safeParse(text), "", fix, 0);
  const said = [
    fix.strings && fix.strings + " text field" + (fix.strings > 1 ? "s" : "") + " shortened or cleaned",
    fix.numbers && fix.numbers + " number" + (fix.numbers > 1 ? "s" : "") + " brought into range",
    fix.lists && fix.lists + " list" + (fix.lists > 1 ? "s" : "") + " cut to size",
    fix.pictures &&
      fix.pictures + " picture" + (fix.pictures > 1 ? "s" : "") + " that wasn't PNG, JPEG or WebP removed",
    fix.ids && fix.ids + " id" + (fix.ids > 1 ? "s" : "") + " that weren't plain names replaced",
    fix.deep && "nesting too deep: " + fix.deep + " part" + (fix.deep > 1 ? "s" : "") + " dropped"
  ].filter(Boolean);
  return { data, fixed: said.length ? "Cleaned on import: " + said.join("; ") + "." : "" };
}
// a file chosen in an <input type=file>: refused over the size cap before it is read
function readFileText(f) {
  if (f.size > IMPORT_MAX_BYTES) return Promise.reject(new Error("the file is over 20 MB"));
  return f.text();
}

// ======================= TEXT SHEET =======================
// The editable plain-text character (IMPORT-EXPORT-PROPOSAL.md part 1; section 10). It holds what the player chose; what the
// sheet works out is written after "#" and never read back. An entry line carries its common options in short form; whatever the
// short form can't say goes, unchanged, into a trailing {= json} on that line (found by reading the line back and comparing), so a
// sheet exported and imported again is the same character. Anything else that differs from a new character goes into [More].
const TS_LISTS = {
  chars: { head: "Characteristics", books: ["Body", "Soul"] },
  traits: { head: "Traits", books: ["Physical", "Magic", "BCTrait"] },
  items: { head: "Items", books: ["Item"] },
  bc: { head: "Blessings & Curses", books: ["Blessing", "Curse"] }
};
// top-level fields never written: play state that belongs to the encounter, the log, the roll panel and the page
const TS_SKIP = new Set([
  "v",
  "uid",
  "cc",
  "ctl",
  "incoming",
  "log",
  "prompts",
  "roll",
  "ui",
  "bound",
  "boundBy",
  "penBy",
  "boundStr",
  "peApplied"
]);
// fields with their own lines
const TS_OWN = new Set([
  "id",
  "lvl",
  "enemy",
  "base",
  "hpMax",
  "hp",
  "cur",
  "pen",
  "status",
  "temps",
  "chars",
  "traits",
  "items",
  "clothes",
  "bc",
  "favored"
]);
const TS_CUR = ["mm", "sp", "ap", "pp", "hair", "corrAdj", "corrSpent"];
const TS_TYPES = ["Heroine", "Villain", "Distinguished", "Enemy"];
const tsNorm = s => String(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();
// a value written after "Key: ": as is when it reads back the same, else as JSON
const tsSafe = s => typeof s === "string" && s === s.trim() && !/\n|\s#(\s|$)|^\{=|^>>>$|^#/.test(s);
const tsVal = v => (tsSafe(v) ? v : "{= " + JSON.stringify(v) + "}");
function tsUnval(s) {
  s = s.trim();
  if (s.startsWith("{=") && s.endsWith("}")) return JSON.parse(s.slice(2, -1));
  return s;
}
// splits a line at its comment: a "#" after whitespace (or at the start) and before a space or the line's end, outside {} and quotes
function tsSplit(line) {
  let d = 0,
    q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === "\\") i++;
      else if (ch === '"') q = false;
    } else if (ch === '"' && d) q = true;
    else if (ch === "{") d++;
    else if (ch === "}") d = Math.max(0, d - 1);
    else if (ch === "#" && !d && (i === 0 || /\s/.test(line[i - 1])) && (i + 1 === line.length || line[i + 1] === " "))
      return [line.slice(0, i).trimEnd(), line.slice(i + 1).trim()];
  }
  return [line.trimEnd(), ""];
}
// the trailing {= json} and {options} blocks of an entry line → {rest, opts: [..], raw: object|null}
function tsBlocks(s) {
  let raw = null,
    opts = [];
  const take = () => {
    s = s.trimEnd();
    if (!s.endsWith("}")) return false;
    let d = 0,
      i = s.length - 1;
    // walk back to the "{" that opens the last block (quotes inside JSON can hold braces)
    const isRaw = () => {
      let dd = 0,
        q = false;
      for (let j = 0; j < s.length; j++) {
        const ch = s[j];
        if (q) {
          if (ch === "\\") j++;
          else if (ch === '"') q = false;
        } else if (ch === '"' && dd) q = true;
        else if (ch === "{") {
          if (!dd) i = j;
          dd++;
        } else if (ch === "}") dd--;
      }
      return dd === 0;
    };
    if (!isRaw()) return false;
    const blk = s.slice(i + 1, -1);
    s = s.slice(0, i);
    if (blk.startsWith("=")) raw = JSON.parse(blk.slice(1));
    else
      opts = blk
        .split(",")
        .map(x => x.trim())
        .filter(Boolean);
    return true;
  };
  if (take()) take();
  return { rest: s.trim(), opts, raw };
}
function tsLines(L, key, text) {
  if (!text) return;
  if (text.split("\n").includes("<<<")) return L.push(key + ": " + tsVal(text));
  L.push(key + ": >>>", ...text.split("\n"), "<<<");
}
// tiers: the label before " (" when it finds the same tier again, else "#index"
function tsTierIdx(T, lbl) {
  if (!T || !T.length || lbl == null) return -1;
  if (/^#\d+$/.test(lbl)) return +lbl.slice(1) < T.length ? +lbl.slice(1) : -1;
  const n = tsNorm(lbl);
  let i = T.findIndex(t => tsNorm(t[0]) === n);
  if (i >= 0) return i;
  const sh = T.map(t => tsNorm(t[0].split(" (")[0]));
  if (sh.filter(x => x === n).length === 1) return sh.indexOf(n);
  const L = T.map((t, j) => (tsNorm(t[0]).startsWith(n) ? j : -1)).filter(j => j >= 0);
  return L.length === 1 ? L[0] : -1;
}
function tsTierLbl(T, i) {
  if (!T || !T[i]) return null;
  const s = T[i][0].split(" (")[0];
  return !/[\][{}#,]/.test(s) && s === s.trim() && tsTierIdx(T, s) === i ? s : "#" + i;
}
// entries by name in a list's books: the book is written only when the name is in more than one of them
function tsFind(list, name) {
  let b = null,
    n = name;
  const m = /^(\w+): (.+)$/.exec(name);
  if (m && TS_LISTS[list].books.includes(m[1])) [b, n] = [m[1], m[2]];
  const k = tsNorm(n);
  const L = E.filter(e => TS_LISTS[list].books.includes(e.b) && (!b || e.b === b) && tsNorm(e.n) === k);
  return L.length === 1 ? L[0] : null;
}
const tsName = (list, e) =>
  E.filter(x => TS_LISTS[list].books.includes(x.b) && tsNorm(x.n) === tsNorm(e.n)).length > 1 ? e.b + ": " + e.n : e.n;
// a new entry as the sheet adds one (addEntry, the Blessing / Curse placer)
function tsNewEntry(list, e) {
  const o = { id: uid(), key: e.key, tier: 0, tier2: 0, v: e.v ? e.v[1] : 0, k: {}, c: {}, on: true };
  if (list === "items") Object.assign(o, { eq: false, qty: 1, mods: [] });
  if (list === "bc") {
    delete o.tier2;
    delete o.on;
    Object.assign(o, { str: 1, temp: 1, loc: "" });
  }
  return o;
}
const tsOptSafe = s => typeof s === "string" && s !== "" && !/[,{}#|]/.test(s) && s === s.trim();
// an entry line (without its {= }) from an entry
function tsEntryLine(list, o, e) {
  let s = "- " + tsName(list, e);
  if (e.t && e.t.length && typeof o.tier === "number" && o.tier >= 0 && o.tier < e.t.length && o.tier === (o.tier | 0))
    s += " [" + tsTierLbl(e.t, o.tier) + "]";
  const op = [];
  if (list === "items") {
    if (typeof o.qty === "number" && o.qty !== 1 && o.qty === (o.qty | 0) && o.qty > 0) s += " x" + o.qty;
    if (o.eq === true) s += " equipped" + (tsOptSafe(o.slot) && !/[()]/.test(o.slot) ? " (" + o.slot + ")" : "");
    if (o.dropped === true) s += " dropped";
    if (tsOptSafe(o.label)) op.push("label: " + o.label);
  }
  if (list === "bc") {
    const ok = n => typeof n === "number" && n === (n | 0) && n >= 0;
    if (ok(o.str) && (o.temp === undefined || ok(o.temp)))
      s += " | Strength " + (o.temp !== undefined && o.temp !== o.str ? o.temp + "/" : "") + o.str;
    if (tsOptSafe(o.loc) && !/^Strength /i.test(o.loc)) s += " | " + o.loc;
  }
  if (e.t2 && typeof o.tier2 === "number" && o.tier2 > 0 && e.t2[o.tier2] && o.tier2 === (o.tier2 | 0))
    op.push("2nd: " + tsTierLbl(e.t2, o.tier2));
  if (e.v && typeof o.v === "number" && o.v !== e.v[1] && tsOptSafe(e.v[0]) && !/-?\d$/.test(e.v[0]))
    op.push(e.v[0] + " " + o.v);
  if (o.c && typeof o.c === "object" && !Array.isArray(o.c))
    for (const [k, v] of Object.entries(o.c))
      if (typeof v === "boolean" && tsOptSafe(k)) op.push((v ? "" : "-") + "Condition: " + k);
  if (list !== "bc" && o.on === false) op.push("off");
  if (list === "bc" && o.dis === true) op.push("off");
  return s + (op.length ? " {" + op.join(", ") + "}" : "");
}
// an entry line → {e, o (rebuilt from the line), bad: [problems]}, or {err: "name", name}
function tsEntryParse(list, line) {
  const { rest, opts, raw } = tsBlocks(line.replace(/^-\s*/, ""));
  let s = rest,
    bar = [];
  if (list === "bc") [s, ...bar] = rest.split(" | ").map(x => x.trim());
  let tier = null,
    qty = null,
    eq = false,
    slot = null,
    dropped = false;
  if (list === "items") {
    let m;
    if ((m = / dropped$/.exec(s))) {
      dropped = true;
      s = s.slice(0, m.index);
    }
    if ((m = / equipped(?: \(([^()]*)\))?$/.exec(s))) {
      eq = true;
      slot = m[1] || null;
      s = s.slice(0, m.index);
    }
    if ((m = / x(\d+)$/.exec(s))) {
      qty = +m[1];
      s = s.slice(0, m.index);
    }
  }
  {
    const m = / \[([^\]]*)\]$/.exec(s);
    if (m) {
      tier = m[1];
      s = s.slice(0, m.index);
    }
  }
  const e = (list === "traits" && raw && raw.cdef && cxReg(raw)) || tsFind(list, s.trim());
  if (!e) return { err: "name", name: s.trim(), tier };
  const o = tsNewEntry(list, e);
  const bad = [];
  if (tier != null) {
    const i = tsTierIdx(e.t, tier);
    if (i < 0) bad.push("no tier “" + tier + "”");
    else o.tier = i;
  }
  if (qty != null) o.qty = qty;
  if (list === "items") {
    o.eq = eq;
    if (slot) o.slot = slot;
    if (dropped) o.dropped = true;
  }
  if (list === "bc")
    bar.forEach(b => {
      const m = /^Strength (?:(\d+)\/)?(\d+)$/i.exec(b);
      if (m) {
        o.str = +m[2];
        o.temp = m[1] != null ? +m[1] : +m[2];
      } else if (b) o.loc = b;
    });
  opts.forEach(t => {
    let m;
    if ((m = /^label: (.+)$/i.exec(t))) o.label = m[1];
    else if ((m = /^2nd: (.+)$/i.exec(t))) {
      const i = tsTierIdx(e.t2, m[1]);
      if (i < 0) bad.push("no second option “" + m[1] + "”");
      else o.tier2 = i;
    } else if ((m = /^(-?)Condition: (.+)$/i.exec(t))) o.c[m[2]] = !m[1];
    else if (/^off$/i.test(t)) {
      if (list === "bc") o.dis = true;
      else o.on = false;
    } else if (e.v && (m = /^(.+) (-?\d+(?:\.\d+)?)$/.exec(t)) && tsNorm(m[1]) === tsNorm(e.v[0])) o.v = +m[2];
    else bad.push("unknown option “" + t + "”");
  });
  if (raw && typeof raw === "object" && !Array.isArray(raw)) Object.assign(o, raw);
  return { e, o, bad };
}
// what in o the short line doesn't say: o compared with the line read back
function tsRaw(list, o, line, keep) {
  const r = tsEntryParse(list, line),
    out = {};
  if (!r.o) return Object.assign({}, o);
  for (const k of Object.keys(o)) {
    if (k === "id") {
      if (keep.has(o.id)) out.id = o.id;
      continue;
    }
    if (JSON.stringify(o[k]) !== JSON.stringify(r.o[k])) out[k] = o[k];
  }
  return out;
}
// clothing: "- Name | Layer | Part cd/max, …" (a preset gives the rest; Armor Pieces have no layer column)
function tsClothLine(c) {
  const P = c.parts && typeof c.parts === "object" ? c.parts : {};
  const ok = Object.keys(P).every(
    p => tsOptSafe(p) && !/\d$/.test(p) && P[p] && typeof P[p].cd === "number" && typeof P[p].max === "number"
  );
  const parts = ok
    ? Object.keys(P)
        .map(p => p + " " + P[p].cd + "/" + P[p].max)
        .join(", ")
    : "";
  const nm = tsOptSafe(c.name) ? c.name : "Clothing";
  const lay = tsOptSafe(c.layer) ? c.layer : "Outerwear";
  return (
    "- " +
    nm +
    (c.layer === "Armor" ? "" : " | " + lay) +
    " | " +
    parts +
    (c.eq === false ? " {unequipped}" : "") +
    (c.open ? " {open}" : "")
  );
}
function tsClothParse(line) {
  const { rest, opts, raw } = tsBlocks(line.replace(/^-\s*/, ""));
  const cols = rest.split(" | ").map(x => x.trim());
  const name = cols[0],
    armor = cols.length === 2,
    layer = armor ? "Armor" : cols[1],
    pre = !armor && CLOTHES.find(x => x.n === name);
  const parts = {};
  (cols[cols.length - 1] || "").split(",").forEach(x => {
    const m = /^(.+) (-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(x.trim());
    if (m) parts[m[1]] = { cd: +m[2], max: +m[3] };
  });
  const c = pre
    ? {
        id: uid(),
        name: pre.n,
        layer: pre.layer,
        style: "",
        w: WEIGHTS[pre.w] || 0,
        parts,
        eq: true,
        desc: pre.d,
        mods: []
      }
    : {
        id: uid(),
        name,
        layer,
        style: "",
        w: armor ? WEIGHTS[(/^(\w+) Armor/.exec(name) || [])[1]] || 0 : 0,
        parts,
        eq: true,
        mods: []
      };
  if (opts.some(t => /^unequipped$/i.test(t))) c.eq = false;
  if (opts.some(t => /^open$/i.test(t))) c.open = true;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) Object.assign(c, raw);
  return c;
}
// ids another part of the character points at (an item stored in a piece of clothing, a sustain's link …) are kept
function tsRefIds(st) {
  const j = JSON.stringify(st),
    keep = new Set();
  []
    .concat(st.chars || [], st.traits || [], st.items || [], st.bc || [], st.clothes || [], st.temps || [])
    .forEach(o => {
      if (o && o.id && j.split('"' + o.id + '"').length > 2) keep.add(o.id);
    });
  return keep;
}
// keys in a fixed order, so a sheet read back writes the same line
const tsRawTxt = o => {
  const K = Object.keys(o).sort();
  return K.length ? " {= " + JSON.stringify(Object.fromEntries(K.map(k => [k, o[k]]))) + "}" : "";
};
const tsSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function textSheet(st) {
  const c = st === ST && C ? C : computeFor(st),
    L = [],
    keep = tsRefIds(st),
    isE = st.id.type === "Enemy",
    D = newState();
  const sg = v => (v >= 0 ? "+" : "") + v;
  const ln = (s, note) => L.push(note ? (s.length < 44 ? s + " ".repeat(44 - s.length) : s + "  ") + "# " + note : s);
  const head = (h, note) =>
    L.push("", note ? "[" + h + "]" + " ".repeat(Math.max(1, 42 - h.length)) + "# " + note : "[" + h + "]");
  L.push("# " + APP.name + " · character sheet · v" + APP.version);
  L.push('# Lines and text after "#" are notes only; Import ignores them.');
  head("Identity");
  ln("Name: " + tsVal(st.id.name || ""));
  if (st.id.player) ln("Player: " + tsVal(st.id.player));
  ln("Type: " + (TS_TYPES.includes(st.id.type) ? st.id.type : "Heroine"));
  ln("Genitals: " + tsVal(st.id.genitals || ""));
  if (st.id.heroineDice) ln("Heroine dice: yes");
  ln("UID: " + st.uid, "keeps this the same character when imported again");
  {
    const rest = {};
    for (const k of Object.keys(st.id))
      if (
        !["name", "player", "type", "genitals", "heroineDice", "notes", "kinks", "other", "img"].includes(k) &&
        !tsSame(st.id[k], D.id[k])
      )
        rest[k] = st.id[k];
    if (Object.keys(rest).length) ln("Other identity: {= " + JSON.stringify(rest) + "}");
    if (st.id.img) ln("# Picture: attached; the .json file and the PNG card carry it, the Text Sheet doesn't");
  }
  if (isE) {
    head("Enemy");
    ln("Category: " + tsVal(st.enemy.cat), "dice and limits follow the category");
    if (st.enemy.infMana) ln("Infinite Mana: yes");
    if (st.enemy.horde) ln("Horde: " + st.enemy.members);
    const sum = Object.values(st.hpMax || {}).reduce((a, b) => a + (+b || 0), 0);
    if (st.enemy.hp !== sum) ln("Total HP: " + st.enemy.hp, "the GM's total; the HP line sets each part");
  } else {
    head("Level");
    ln("Level: " + st.lvl.level, "EP needed for the next: " + c.epNeed);
    ln("EP: " + st.lvl.ep);
    const p = {};
    for (const k of Object.keys(st.lvl))
      if (k !== "level" && k !== "ep" && !tsSame(st.lvl[k], D.lvl[k])) p[k] = st.lvl[k];
    if (Object.keys(p).length) ln("Level-ups: {= " + JSON.stringify(p) + "}", "level-up and sacrifice choices");
  }
  {
    const b = Object.keys(st.base || {}).filter(
      k => st.base[k] !== D.base[k] && typeof st.base[k] === "number" && /^\w+$/.test(k)
    );
    if (b.length) {
      head("Base", "default stats changed by hand");
      ln("Base: " + b.map(k => k + " " + st.base[k]).join(", "));
    }
  }
  const hpNow = p => Math.min(c.hpOf(p), c.maxOf(p)); // never above the maximum (a maximum that dropped)
  head("Status", "current/max");
  ln(
    "HP: " + c.parts.map(p => p.n + " " + hpNow(p.n) + "/" + c.maxOf(p.n)).join(", "),
    (isE ? "an Enemy's maximum per part is read back; " : "") +
      "total " +
      (c.hpPool ? hpNow("Main Body") : c.parts.reduce((a, p) => a + hpNow(p.n), 0)) +
      "/" +
      hpSum(c)
  );
  ln("MM: " + st.cur.mm + "/" + c.stats.MM, "MR " + sg(c.stats.MR) + " per post");
  if (c.stats.HAIRMM || st.cur.hair) ln("Hair MP: " + st.cur.hair + "/" + (c.stats.HAIRMM | 0));
  ln("SP: " + st.cur.sp + "/" + c.stats.SP);
  ln("AP: " + st.cur.ap + "/" + c.stats.AP);
  ln("PP: " + st.cur.pp, "Sensitivity d" + c.dice.SEN);
  if (st.cur.corrAdj || st.cur.corrSpent || !isE)
    ln(
      "Corruption: " + (st.cur.corrAdj || 0) + " added, " + (st.cur.corrSpent || 0) + " spent",
      isE ? "" : "Corruption " + c.corr + " (" + c.stage + ")"
    );
  L.push("");
  const rolls = ["ATT", "GRA", "LEW", "CUR", "VIO", "EVA", "ESC", "STR", "RES"].map(
    r => r + " " + sg(c.rolls[r].add) + " d" + (c.dice[r] || "—")
  );
  L.push("# Rolls: " + rolls.slice(0, 5).join(" · "));
  L.push("#        " + rolls.slice(5).join(" · "));
  L.push("# Damage: BPD " + c.stats.BPD + " · EPD " + c.stats.EPD + " · Weight " + c.weight + " / " + c.stats.WC);
  const entries = (list, note) => {
    head(TS_LISTS[list].head, note);
    (st[list] || []).forEach(o => {
      const e = o && BYKEY[o.key];
      if (!e) return ln("- ? {= " + JSON.stringify(o) + "}", "not an entry in this version: kept as it is");
      const line = tsEntryLine(list, o, e);
      const ip = list === "items" ? itemProps(e, o) : null;
      const note =
        list === "chars"
          ? e.b === "Soul"
            ? "Soul"
            : e.g + (e.s ? " / " + e.s : "")
          : list === "traits"
            ? e.b + (e.g ? " · " + e.g : "")
            : ip
              ? "W" +
                ip.w * (o.qty || 1) +
                (ip.od ? " · OD " + (o.od ?? ip.od) + "/" + ip.od : "") +
                (ip.dn ? " · DN d" + ip.dn : "")
              : "";
      ln(line + tsRawTxt(tsRaw(list, o, line, keep)), note);
    });
  };
  entries("chars");
  entries("traits", isE ? "Traits " + c.tpUsed + " / " + c.traitLimit : "TP " + c.tpUsed + " / " + c.stats.TP);
  entries("items", "Weight " + c.weight + " / " + c.stats.WC);
  head("Clothing", "Max Total CD " + c.cd.max);
  (st.clothes || []).forEach(cl => {
    const line = tsClothLine(cl),
      r = tsClothParse(line),
      raw = {};
    for (const k of Object.keys(cl)) {
      if (k === "id") {
        if (keep.has(cl.id)) raw.id = cl.id;
        continue;
      }
      if (!tsSame(cl[k], r[k])) raw[k] = cl[k];
    }
    ln(line + tsRawTxt(raw));
  });
  if ((st.bc || []).length) entries("bc");
  head("Penetration");
  {
    const P = Object.keys(st.pen || {}).filter(k => /^\w+$/.test(k) && typeof st.pen[k] === "number");
    L.push(P.map(k => k + " " + st.pen[k]).join(", "));
  }
  if ((st.status || []).length || (st.temps || []).length) {
    head("Effects");
    (st.status || []).forEach(s => {
      const rest = {};
      for (const k of Object.keys(s)) if (k !== "name" && k !== "turns") rest[k] = s[k];
      const nm = tsOptSafe(s.name) && !/\(/.test(s.name) ? s.name : null;
      const tn = typeof s.turns === "number" && s.turns === (s.turns | 0) ? s.turns : null;
      if (!nm) rest.name = s.name;
      if (s.turns != null && tn === null) rest.turns = s.turns;
      ln("- Status: " + (nm || "") + (tn != null ? " (" + tn + " turns)" : "") + tsRawTxt(rest));
    });
    (st.temps || []).forEach(t => {
      const rest = {};
      for (const k of Object.keys(t)) if (k !== "name" && !(k === "id" && !keep.has(t.id))) rest[k] = t[k];
      const nm = tsOptSafe(t.name) ? t.name : "";
      if (!nm && t.name !== undefined) rest.name = t.name;
      ln("- Effect: " + nm + tsRawTxt(rest));
    });
  }
  {
    const more = [];
    for (const k of Object.keys(st)) {
      if (TS_SKIP.has(k) || TS_OWN.has(k) || !/^\w+$/.test(k)) continue;
      if (!tsSame(st[k], D[k])) more.push(k + ": {= " + JSON.stringify(st[k]) + "}");
    }
    const enemyRest = {};
    for (const k of Object.keys(st.enemy || {}))
      if (!["cat", "infMana", "horde", "members", "hp"].includes(k) && !tsSame(st.enemy[k], D.enemy[k]))
        enemyRest[k] = st.enemy[k];
    if (!st.enemy.horde && st.enemy.members !== D.enemy.members) enemyRest.members = st.enemy.members;
    if (!isE) {
      for (const k of ["cat", "infMana", "horde", "hp"])
        if (!tsSame(st.enemy[k], D.enemy[k])) enemyRest[k] = st.enemy[k];
      if (Object.keys(st.hpMax || {}).length) more.push("hpMax: {= " + JSON.stringify(st.hpMax) + "}");
    }
    if (Object.keys(enemyRest).length) more.push("enemy: {= " + JSON.stringify(enemyRest) + "}");
    {
      const id2 = {};
      if (isE && !tsSame(st.hpMax, {})) {
        const P = new Set(c.parts.map(p => p.n));
        for (const k of Object.keys(st.hpMax)) if (!P.has(k)) id2[k] = st.hpMax[k];
        if (Object.keys(id2).length) more.push("hpMax: {= " + JSON.stringify(id2) + "}");
      }
    }
    const curMore = {};
    for (const k of Object.keys(st.cur || {})) {
      if (TS_CUR.includes(k) || !(window.CUR_SAVED || []).includes(k)) continue;
      const v = st.cur[k],
        blank = v === 0 || v === false || v === "" || v == null || tsSame(v, []) || tsSame(v, {});
      if (!tsSame(v, D.cur[k]) && !(D.cur[k] === undefined && blank)) curMore[k] = v; // an unset counter (0, false, empty) isn't worth a line
    }
    if (Object.keys(curMore).length) more.push("cur: {= " + JSON.stringify(curMore) + "}");
    if (more.length) {
      head("More", "other saved choices and counters, as the sheet keeps them");
      L.push(...more);
    }
  }
  head("Text");
  tsLines(L, "Notes", st.id.notes);
  tsLines(L, "Kinks", st.id.kinks);
  tsLines(L, "Other", st.id.other);
  tsLines(L, "Favored curses", st.favored);
  return L.join("\n") + "\n";
}
// text → {st, problems: [{n (line number), text, kind: "name" | "line", msg, list?, at?}]}
// An unknown entry name leaves a gap (null) in its list at its place, so a choice in the problems dialog can fill it later.
const tsIsSheet = t => /^\s*\[Identity\]\s*$/m.test(t);
function parseSheet(text) {
  const st = newState(),
    P = [],
    lines = String(text).replace(/\r\n?/g, "\n").split("\n");
  let sec = "",
    hpLine = null,
    gotUid = false,
    hpTotal = null,
    hpMaxMore = null;
  const want = {};
  const isList = s => Object.keys(TS_LISTS).find(k => TS_LISTS[k].head.toLowerCase() === s);
  for (let i = 0; i < lines.length; i++) {
    const n = i + 1,
      raw = lines[i];
    const [body] = tsSplit(raw);
    if (!body.trim()) continue;
    const h = /^\s*\[(.+)\]\s*$/.exec(body);
    if (h) {
      sec = h[1].trim().toLowerCase();
      continue;
    }
    try {
      const ml = /^\s*([\w ]+):\s*>>>\s*$/.exec(raw);
      if (ml) {
        const T = [];
        while (++i < lines.length && lines[i] !== "<<<") T.push(lines[i]);
        const k = tsNorm(ml[1]),
          txt = T.join("\n");
        if (k === "notes") st.id.notes = txt;
        else if (k === "kinks") st.id.kinks = txt;
        else if (k === "other") st.id.other = txt;
        else if (k === "favored curses") st.favored = txt;
        else P.push({ n, text: raw.trim(), kind: "line", msg: "unknown text field “" + ml[1] + "” (ignored)" });
        continue;
      }
      const L = isList(sec);
      if (L) {
        if (!/^\s*-/.test(body)) throw new Error("an entry line starts with “- ”");
        if (/^\s*-\s*\?\s*\{=/.test(body)) {
          st[L].push(tsBlocks(body.trim().replace(/^-\s*\?\s*/, "")).raw);
          continue;
        }
        const r = tsEntryParse(L, body.trim());
        if (r.err) {
          P.push({
            n,
            text: body.trim(),
            kind: "name",
            list: L,
            at: st[L].length,
            name: r.name,
            msg: "“" + r.name + "” isn't one of the " + TS_LISTS[L].head + " in this version"
          });
          st[L].push(null);
        } else {
          st[L].push(r.o);
          r.bad.forEach(b =>
            P.push({ n, text: body.trim(), kind: "line", msg: r.e.n + ": " + b + " (left at the default)" })
          );
        }
        continue;
      }
      if (sec === "clothing") {
        if (!/^\s*-/.test(body)) throw new Error("a clothing line starts with “- ”");
        st.clothes.push(tsClothParse(body.trim()));
        continue;
      }
      if (sec === "effects") {
        const { rest, raw: rw } = tsBlocks(body.trim().replace(/^-\s*/, ""));
        let m;
        if ((m = /^Status:\s*(.*?)(?: \((-?\d+) turns?\))?$/.exec(rest)))
          st.status.push(Object.assign({ name: m[1], turns: m[2] != null ? +m[2] : null }, rw || {}));
        else if ((m = /^Effect:\s*(.*)$/.exec(rest))) st.temps.push(Object.assign({ id: uid(), name: m[1] }, rw || {}));
        else throw new Error("an effect line is “- Status: …” or “- Effect: …”");
        continue;
      }
      if (sec === "penetration") {
        body.split(",").forEach(x => {
          const m = /^\s*(\w+) (\d+)\s*$/.exec(x);
          if (m) st.pen[m[1]] = +m[2];
          else if (x.trim()) throw new Error("“" + x.trim() + "” isn't “Hole stage”");
        });
        continue;
      }
      const kv = /^\s*([^:]+?):\s*(.*)$/.exec(body);
      if (!kv) throw new Error("not “Key: value”");
      const key = tsNorm(kv[1]),
        val = kv[2].trim();
      if (sec === "more") {
        const v = tsUnval(val),
          k = kv[1].trim();
        if (!/^\w+$/.test(k) || TS_SKIP.has(k)) throw new Error("“" + k + "” can't be set here");
        if (k === "cur" || k === "enemy") Object.assign(st[k], v);
        else if (k === "hpMax") hpMaxMore = v;
        else st[k] = v;
        continue;
      }
      switch (key) {
        case "name":
          st.id.name = String(tsUnval(val));
          break;
        case "player":
          st.id.player = String(tsUnval(val));
          break;
        case "type": {
          const t = TS_TYPES.find(x => tsNorm(x) === tsNorm(val));
          if (!t) throw new Error("Type is one of " + TS_TYPES.join(", "));
          st.id.type = t;
          break;
        }
        case "genitals":
          st.id.genitals = String(tsUnval(val));
          break;
        case "heroine dice":
          st.id.heroineDice = /^y/i.test(val);
          break;
        case "uid":
          if (/^[\w.:-]{1,80}$/.test(val)) {
            st.uid = val;
            gotUid = true;
          } else throw new Error("UID is letters, digits, _ . : -");
          break;
        case "other identity":
          Object.assign(st.id, tsUnval(val));
          break;
        case "category":
          st.enemy.cat = String(tsUnval(val));
          break;
        case "infinite mana":
          st.enemy.infMana = /^y/i.test(val);
          break;
        case "horde":
          st.enemy.horde = true;
          st.enemy.members = Math.max(1, +val || 1);
          break;
        case "total hp":
          hpTotal = +val || 0;
          break;
        case "level":
          st.lvl.level = Math.max(1, +val || 1);
          break;
        case "ep":
          st.lvl.ep = +val || 0;
          break;
        case "level-ups":
          Object.assign(st.lvl, tsUnval(val));
          break;
        case "base":
          val.split(",").forEach(x => {
            const m = /^\s*(\w+) (-?\d+(?:\.\d+)?)\s*$/.exec(x);
            if (!m) throw new Error("“" + x.trim() + "” isn't “STAT number”");
            st.base[m[1]] = +m[2];
          });
          break;
        case "hp":
          hpLine = { n, parts: {} };
          val.split(",").forEach(x => {
            const m = /^\s*(.+?) (-?\d+)(?:\/(\d+))?\s*$/.exec(x);
            if (!m) throw new Error("“" + x.trim() + "” isn't “Part current/max”");
            hpLine.parts[m[1]] = [+m[2], m[3] != null ? +m[3] : null];
          });
          break;
        case "mm":
        case "sp":
        case "ap":
        case "pp":
        case "hair mp": {
          const m = /^(-?\d+)(?:\/(-?\d+))?$/.exec(val);
          if (!m) throw new Error(kv[1].trim() + " is a number, or current/max");
          const f = { mm: "mm", sp: "sp", ap: "ap", pp: "pp", "hair mp": "hair" }[key];
          st.cur[f] = +m[1];
          if (m[2] != null) want[f] = +m[2];
          break;
        }
        case "corruption": {
          const m = /^(-?\d+) added, (-?\d+) spent$/.exec(val);
          if (!m) throw new Error("Corruption is “N added, M spent”");
          st.cur.corrAdj = +m[1];
          st.cur.corrSpent = +m[2];
          break;
        }
        default:
          P.push({ n, text: raw.trim(), kind: "line", msg: "unknown line “" + kv[1].trim() + "” (ignored)" });
      }
    } catch (err) {
      P.push({ n, text: raw.trim(), kind: "line", msg: err.message });
    }
  }
  // computed on a copy without the gaps an unknown name leaves (null until the problems dialog fills them)
  const calc = () =>
    computeFor(Object.assign({}, st, ...Object.keys(TS_LISTS).map(k => ({ [k]: st[k].filter(Boolean) }))));
  if (!gotUid) st.uid = uid();
  // an Enemy's HP line sets each part's maximum (the sheet's own bonuses taken back off); the current values come last
  if (st.id.type === "Enemy" && hpLine) {
    st.hpMax = {};
    for (const [p, [, mx]] of Object.entries(hpLine.parts)) if (mx != null) st.hpMax[p] = mx;
    if (hpMaxMore) Object.assign(st.hpMax, hpMaxMore);
    st.enemy.hp = hpTotal != null ? hpTotal : Object.values(st.hpMax).reduce((a, b) => a + b, 0);
    for (let pass = 0; pass < 2; pass++) {
      const c = calc();
      for (const [p, [, mx]] of Object.entries(hpLine.parts))
        if (mx != null && c.parts.some(x => x.n === p) && c.maxOf(p) !== mx)
          st.hpMax[p] = Math.max(1, st.hpMax[p] - (c.maxOf(p) - mx));
    }
    const c = calc();
    for (const [p, [, mx]] of Object.entries(hpLine.parts))
      if (mx != null && c.parts.some(x => x.n === p) && c.maxOf(p) !== mx)
        P.push({
          n: hpLine.n,
          text: "HP: " + p,
          kind: "line",
          msg: p + ": a maximum of " + mx + " can't be set exactly (the sheet gives " + c.maxOf(p) + ")"
        });
  } else {
    if (hpMaxMore) st.hpMax = hpMaxMore;
    if (hpTotal != null) st.enemy.hp = hpTotal;
  }
  if (hpLine) {
    const c = calc();
    st.hp = {};
    for (const [p, [cur]] of Object.entries(hpLine.parts)) {
      if (!c.parts.some(x => x.n === p)) {
        P.push({ n: hpLine.n, text: "HP: " + p, kind: "line", msg: "no body part “" + p + "” (ignored)" });
        continue;
      }
      if (cur < c.maxOf(p)) st.hp[p] = cur;
      else if (cur > c.maxOf(p))
        P.push({
          n: hpLine.n,
          text: "HP: " + p,
          kind: "line",
          msg: p + " " + cur + " is over its maximum " + c.maxOf(p) + ": set to the maximum"
        });
    }
  }
  // the maxima after "/" are the sheet's own (an Enemy's HP aside): a different one is reported; a value over it comes down
  {
    const c = calc(),
      MX = { mm: c.stats.MM, sp: c.stats.SP, ap: c.stats.AP, hair: c.stats.HAIRMM | 0 };
    for (const [f, mx] of Object.entries(MX)) {
      const lbl = { mm: "MM", sp: "SP", ap: "AP", hair: "Hair MP" }[f];
      if (want[f] != null && want[f] !== mx)
        P.push({
          n: 0,
          text: lbl,
          kind: "line",
          msg: lbl + ": the file's maximum is " + want[f] + ", the sheet works out " + mx + " (the sheet's is kept)"
        });
      if (st.cur[f] > mx && !(f === "mm" && st.enemy.infMana)) st.cur[f] = mx;
    }
  }
  return { st, problems: P };
}
// the closest entry names to a misspelt one (edit distance), for the problems dialog
function tsSuggest(list, name, n) {
  const a = tsNorm(name);
  const dist = (x, y) => {
    const d = Array.from({ length: y.length + 1 }, (_, j) => j);
    for (let i = 1; i <= x.length; i++) {
      let p = d[0];
      d[0] = i;
      for (let j = 1; j <= y.length; j++) {
        const t = d[j];
        d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (x[i - 1] === y[j - 1] ? 0 : 1));
        p = t;
      }
    }
    return d[y.length];
  };
  return E.filter(e => TS_LISTS[list].books.includes(e.b))
    .map(e => [dist(a, tsNorm(e.n)), e])
    .sort((x, y) => x[0] - y[0])
    .slice(0, n || 6)
    .map(x => x[1]);
}
// the problems dialog: every line that couldn't be read; an unknown name can take a suggested entry or be skipped.
// Resolves with true (import with the choices) or false (cancel).
function sheetProblems(parsed) {
  const P = parsed.problems;
  if (!P.length) return Promise.resolve(true);
  return new Promise(res => {
    const m = $("#modal");
    const row = (p, i) =>
      p.kind === "name"
        ? `<tr><td class="num tiny muted">${p.n}</td><td><code>${esc(p.text)}</code><div class="tiny warnline">${esc(p.msg)}</div></td><td><select id="tsPick${i}" style="width:auto"><option value="">Skip this line</option>${tsSuggest(
            p.list,
            p.name
          )
            .map((e, j) => `<option value="${esc(e.key)}" ${j ? "" : "selected"}>${esc(tsName(p.list, e))}</option>`)
            .join("")}</select></td></tr>`
        : `<tr><td class="num tiny muted">${p.n || ""}</td><td><code>${esc(p.text)}</code><div class="tiny warnline">${esc(p.msg)}</div></td><td class="tiny muted">${/ignored|default|kept|maximum/.test(p.msg) ? "as noted" : "skipped"}</td></tr>`;
    m.innerHTML = `<div class="box" role="dialog" aria-modal="true" style="max-width:760px"><h3 style="margin-top:0">Some lines need a look</h3><p class="small muted">The rest of the sheet reads fine. Choose what each unknown name should be, or skip it.</p><div class="tw"><table>${P.map(row).join("")}</table></div><div class="flex" style="margin-top:12px;justify-content:flex-end"><button id="tsNo">Cancel</button><button class="primary" id="tsOk">Import</button></div></div>`;
    m.hidden = false;
    const done = v => {
      m.hidden = true;
      m.innerHTML = "";
      res(v);
    };
    $("#tsNo").onclick = () => done(false);
    $("#tsOk").onclick = () => {
      P.forEach((p, i) => {
        if (p.kind !== "name") return;
        const k = ($("#tsPick" + i) || {}).value,
          e = BYKEY[k];
        if (!e) return;
        const r = tsEntryParse(p.list, p.text.replace(p.name, tsName(p.list, e)));
        parsed.st[p.list][p.at] = r.o || tsNewEntry(p.list, e);
      });
      done(true);
    };
  });
}
// any character text: a .json character / encounter or a Text Sheet (PNG cards come through importBytes)
async function importCharText(t) {
  t = String(t || "");
  if (/^\s*[[{]/.test(t)) return importChars(t);
  if (!tsIsSheet(t))
    return note("That isn't a character: a .json file, a Text Sheet (it has an [Identity] section) or a PNG card.");
  let parsed;
  try {
    parsed = parseSheet(t);
  } catch (e) {
    return note("Could not read that sheet: " + e.message);
  }
  if (!(await sheetProblems(parsed))) return;
  for (const k of Object.keys(TS_LISTS)) parsed.st[k] = parsed.st[k].filter(Boolean);
  // the version is in its first line, a note the reader skips
  const made = verOf((/^#.*· character sheet · (v[\d.]+)[ \t]*\r?$/m.exec(t) || [])[1]);
  if (made) parsed.st.cc = "v" + made;
  return importChars(JSON.stringify(parsed.st));
}
// a file of any kind, read by its content: a PNG card, or text (a character, a Text Sheet, a state, a roll code)
async function importFileObj(f) {
  if (f.size > IMPORT_MAX_BYTES) return note("Could not read " + f.name + ": the file is over 20 MB");
  let u;
  try {
    u = new Uint8Array(await f.arrayBuffer());
  } catch (e) {
    return note("Could not read " + f.name + ": " + e.message);
  }
  if (isPng(u)) return importPng(u);
  return importAnyText(new TextDecoder().decode(u));
}
function importAnyFile() {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = ".json,.txt,.png,application/json,text/plain,image/png";
  inp.onchange = () => {
    if (inp.files[0]) importFileObj(inp.files[0]);
  };
  inp.click();
}
// what a text is: "state", "char" (a Text Sheet, or JSON), "roll" (a roll or effects code or summary), or ""
function importKind(t) {
  t = String(t || "");
  if (isStateText(t)) return "state";
  if (tsIsSheet(t) || /^\s*[[{]/.test(t)) return "char";
  return decCode(t) ? "roll" : "";
}
// the one Import: any text, sent where it belongs
function importAnyText(t) {
  const k = importKind(t);
  if (k === "state") return applyStateText(t);
  if (k === "char") return importCharText(t);
  if (k === "roll") return importText(t);
  return note("Nothing to import: this isn't a roll or effects code, a state, a Text Sheet or a character's .json.");
}
// Ctrl+V anywhere outside a text field imports what is on the clipboard (not behind an open dialog)
document.addEventListener("paste", ev => {
  const tg = ev.target;
  if (tg && tg.closest && tg.closest("input,textarea,select,[contenteditable]")) return;
  if (!$("#modal").hidden) return;
  const t = (ev.clipboardData && ev.clipboardData.getData("text")) || "";
  if (!importKind(t)) {
    if (/^\s*FH (ROLL|EFFECTS)\b/m.test(t))
      note("That summary can't be read: it needs at least a Roll: line and a Result: line with a number.");
    return;
  }
  ev.preventDefault();
  importAnyText(t);
});
// a file dragged into the window imports it, one after another when there are several
const dragHasFiles = ev => !!(ev.dataTransfer && [...ev.dataTransfer.types].includes("Files"));
document.addEventListener("dragover", ev => {
  if (!dragHasFiles(ev)) return;
  ev.preventDefault();
  ev.dataTransfer.dropEffect = "copy";
  document.body.classList.add("dropping");
});
document.addEventListener("dragleave", ev => {
  if (!ev.relatedTarget) document.body.classList.remove("dropping");
});
document.addEventListener("drop", async ev => {
  if (!dragHasFiles(ev)) return;
  ev.preventDefault();
  document.body.classList.remove("dropping");
  if (!$("#modal").hidden) return showToast("Close the dialog first, then drop the file");
  for (const f of [...ev.dataTransfer.files]) await importFileObj(f);
});
const fileBase = st => (st.id.name || "character").replace(/[^\w-]+/g, "_");
// ---- the version of the sheet an export was made with: in its file name, in the file (cc; ver in a state), shown on import
const verTag = () => "_v" + APP.version;
// the export's data with this version's stamp first (an imported character may still carry the one it came with)
const verStamp = s => {
  const cc = APP.name + " v" + APP.version;
  return Object.assign({ cc }, s, { cc });
};
// "… v0.8.6.3" → "0.8.6.3"; "" without one
const verOf = s => (/(?:^|[\sv])(\d{1,4}(?:\.\d{1,4}){1,4})\s*$/.exec(typeof s === "string" ? s : "") || [])[1] || "";
function verCmp(a, b) {
  const A = a.split(".").map(Number),
    B = b.split(".").map(Number);
  for (let i = 0; i < Math.max(A.length, B.length); i++)
    if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) - (B[i] || 0);
  return 0;
}
// the newest version stamped on an import (a character, an encounter or a list of characters)
const verMade = d =>
  (Array.isArray(d) ? d : [d])
    .map(x => verOf((x || {}).cc))
    .filter(Boolean)
    .sort(verCmp)
    .pop() || "";
// made with a newer version than this sheet: ask before importing. An older one is brought up to date as always
async function verNewerOk(v) {
  if (!v || verCmp(v, APP.version) <= 0) return true;
  return !!(await dlg(
    "This was made in v" +
      v +
      " and you have v" +
      APP.version +
      ". Some things may be missing or work differently here.",
    { ok: "Import anyway", cancel: "Cancel" }
  ));
}
const FILE_ACT = {
  importAny() {
    importAnyFile();
  },
  pasteSheet() {
    ACT.importOpen();
  },
  sheetView(el) {
    ST.ui.sheetView = el.dataset.v === "read" ? "read" : "text";
    commit();
  },
  copySheet() {
    const t = sheetViewText();
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
      .then(
        () => log(sheetView() === "read" ? "Readable sheet copied" : "Text Sheet copied", ""),
        () => {
          const ta = $("#rawOut");
          ta.select();
          document.execCommand("copy");
        }
      )
      .finally(() => commit());
  },
  dlSheet() {
    download(
      fileBase(ST) + verTag() + (sheetView() === "read" ? " (readable)" : "") + ".txt",
      sheetViewText(),
      "text/plain"
    );
  }
};

// ======================= PICTURES AND PNG CARDS =======================
// (IMPORT-EXPORT-PROPOSAL.md part 2) A character's picture is shrunk on attach (longest side 768 px, WebP; JPEG where the browser
// can't write WebP) and kept in id.img, so it goes wherever the character goes. A PNG card is a picture with the whole character
// (its .json, deflated) in an iTXt chunk with the keyword "fh45cc" before IEND: any image viewer shows the picture, Import… reads
// the character. With no picture the card's picture is the Text Sheet drawn out; an encounter card holds every open tab.
const CARD_KEY = "fh45cc",
  PIC_MAX = 768,
  CARD_INFLATE_MAX = 8e6;
const CRC_T = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(u, a, b) {
  let c = 0xffffffff;
  for (let i = a; i < b; i++) c = CRC_T[(c ^ u[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
const isPng = u => u && u.length > 8 && PNG_SIG.every((b, i) => u[i] === b);
// the chunks of a PNG: [{type, at (the chunk's start), data: {from, to}}]
function pngChunks(u) {
  if (!isPng(u)) throw new Error("not a PNG file");
  const out = [],
    dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  let p = 8;
  while (p + 12 <= u.length) {
    const len = dv.getUint32(p),
      type = String.fromCharCode(u[p + 4], u[p + 5], u[p + 6], u[p + 7]);
    if (p + 12 + len > u.length) throw new Error("the PNG file is cut short");
    out.push({ type, at: p, from: p + 8, to: p + 8 + len });
    p += 12 + len;
    if (type === "IEND") break;
  }
  return out;
}
async function deflateBytes(u) {
  const s = new Blob([u]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
// inflates, stopping (and refusing) past cap bytes, so a small chunk can't unpack to gigabytes
async function inflateCapped(u, cap) {
  const r = new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > cap) {
      r.cancel();
      throw new Error("the character inside is over " + cap / 1e6 + " MB");
    }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let p = 0;
  parts.forEach(x => {
    out.set(x, p);
    p += x.length;
  });
  return out;
}
// a PNG with the text (JSON) in an iTXt chunk before IEND (an older fh45cc chunk is replaced)
async function cardWrite(png, text) {
  const C0 = pngChunks(png),
    iend = C0.find(c => c.type === "IEND");
  if (!iend) throw new Error("the PNG has no end");
  const z = await deflateBytes(new TextEncoder().encode(text));
  const head = new TextEncoder().encode(CARD_KEY);
  // iTXt: keyword \0, compression flag 1, method 0, language \0, translated keyword \0, text
  const data = new Uint8Array(head.length + 5 + z.length);
  data.set(head, 0);
  data.set([0, 1, 0, 0, 0], head.length);
  data.set(z, head.length + 5);
  const ch = new Uint8Array(12 + data.length),
    dv = new DataView(ch.buffer);
  dv.setUint32(0, data.length);
  ch.set([105, 84, 88, 116], 4); // "iTXt"
  ch.set(data, 8);
  dv.setUint32(8 + data.length, crc32(ch, 4, 8 + data.length));
  const keep = C0.filter(c => !(c.type === "iTXt" && cardKeyOf(png, c) === CARD_KEY));
  const parts = [png.subarray(0, 8)];
  keep.forEach(c => {
    if (c.type === "IEND") parts.push(ch);
    parts.push(png.subarray(c.at, c.to + 4));
  });
  const n = parts.reduce((a, x) => a + x.length, 0),
    out = new Uint8Array(n);
  let p = 0;
  parts.forEach(x => {
    out.set(x, p);
    p += x.length;
  });
  return out;
}
function cardKeyOf(u, c) {
  let i = c.from;
  while (i < c.to && u[i] !== 0) i++;
  return new TextDecoder().decode(u.subarray(c.from, i));
}
// the text inside a card, or null when the PNG carries none (throws on a broken PNG or a chunk too big)
async function cardRead(u) {
  const c = pngChunks(u).find(x => x.type === "iTXt" && cardKeyOf(u, x) === CARD_KEY);
  if (!c) return null;
  let i = c.from + CARD_KEY.length + 1;
  const comp = u[i];
  i += 2;
  for (let k = 0; k < 2; k++) {
    while (i < c.to && u[i] !== 0) i++;
    i++;
  }
  const body = u.subarray(i, c.to);
  const raw = comp ? await inflateCapped(body, CARD_INFLATE_MAX) : body;
  if (raw.length > CARD_INFLATE_MAX) throw new Error("the character inside is too large");
  return new TextDecoder().decode(raw);
}
const imgLoad = src =>
  new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error("that picture can't be opened"));
    im.src = src;
  });
// a picture redrawn: longest side at most max (refused over 8192 px a side), as WebP (or JPEG)
async function shrinkPicture(src, max) {
  const im = await imgLoad(src);
  const w0 = im.naturalWidth,
    h0 = im.naturalHeight;
  if (!w0 || !h0) throw new Error("that picture is empty");
  if (w0 > 8192 || h0 > 8192) throw new Error("that picture is too large");
  const k = Math.min(1, (max || PIC_MAX) / Math.max(w0, h0));
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(w0 * k));
  cv.height = Math.max(1, Math.round(h0 * k));
  cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
  let d = cv.toDataURL("image/webp", 0.85);
  if (!d.startsWith("data:image/webp")) d = cv.toDataURL("image/jpeg", 0.88);
  return d;
}
// imported pictures are redrawn the same way (anything hidden in the file goes); one that won't open is dropped
async function importPictures(L) {
  let dropped = 0;
  for (const s of L)
    if (s && s.id && s.id.img)
      try {
        s.id.img = await shrinkPicture(s.id.img, PIC_MAX);
      } catch (e) {
        delete s.id.img;
        dropped++;
      }
  return dropped;
}
const canvasPng = cv =>
  new Promise((res, rej) =>
    cv.toBlob(
      b =>
        b ? b.arrayBuffer().then(x => res(new Uint8Array(x)), rej) : rej(new Error("the picture couldn't be made")),
      "image/png"
    )
  );
// the card's picture with no picture attached: the Text Sheet drawn out (light theme), a band with the name at the top
const COVER_W = 900,
  COVER_MAX_H = 8000;
function coverCanvas(st) {
  const lines = textSheet(st).replace(/\n+$/, "").split("\n"),
    font = "13px ui-monospace, Consolas, Menlo, monospace",
    lh = 17,
    pad = 24,
    band = 64;
  const cv = document.createElement("canvas"),
    g = cv.getContext("2d");
  g.font = font;
  const cw = g.measureText("M").width || 7.8,
    per = Math.max(20, Math.floor((COVER_W - 2 * pad) / cw));
  const rows = [];
  lines.forEach(l => {
    if (!l.length) return rows.push("");
    for (let i = 0; i < l.length; i += per) rows.push((i ? "  " : "") + l.slice(i, i + per));
  });
  const fit = Math.floor((COVER_MAX_H - band - 2 * pad - lh) / lh);
  const cut = rows.length > fit;
  const shown = cut ? rows.slice(0, fit - 1).concat(["… (the full character is inside this file)"]) : rows;
  cv.width = COVER_W;
  cv.height = band + 2 * pad + shown.length * lh;
  g.fillStyle = "#fbfaf7";
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = "#3b2a4a";
  g.fillRect(0, 0, cv.width, band);
  g.fillStyle = "#ffffff";
  g.font = "bold 22px system-ui, sans-serif";
  g.fillText((st.id.name || "Character").slice(0, 60), pad, 30);
  g.font = "14px system-ui, sans-serif";
  g.fillText(
    st.id.type + (st.id.type === "Enemy" ? " · " + st.enemy.cat : " · Level " + st.lvl.level) + " · " + APP.name,
    pad,
    52
  );
  g.font = font;
  shown.forEach((r, i) => {
    const t = r.replace(/^\s+/, "");
    g.fillStyle = /^#/.test(t) || / {2}# /.test(r) ? "#7a7280" : /^\[/.test(t) ? "#3b2a4a" : "#1f1b22";
    const y = band + pad + (i + 1) * lh - 4;
    // a line's own comment in grey after its value
    const k = r.indexOf("  # ");
    if (k > 0 && !/^#/.test(t)) {
      g.fillStyle = "#1f1b22";
      g.fillText(r.slice(0, k), pad, y);
      g.fillStyle = "#7a7280";
      g.fillText(r.slice(k), pad + k * cw, y);
    } else g.fillText(r, pad, y);
  });
  return cv;
}
// an encounter card's picture: portraits (or initials) up to 4 across, name, type and level under each
async function encCoverCanvas(tabs, title) {
  const n = tabs.length,
    across = Math.min(4, Math.max(1, n)),
    tw = 220,
    th = 270,
    gap = 16,
    pad = 24,
    band = title ? 56 : 0;
  const rowsN = Math.ceil(n / across);
  const cv = document.createElement("canvas"),
    g = cv.getContext("2d");
  cv.width = pad * 2 + across * tw + (across - 1) * gap;
  cv.height = pad * 2 + band + rowsN * th + (rowsN - 1) * gap;
  g.fillStyle = "#fbfaf7";
  g.fillRect(0, 0, cv.width, cv.height);
  if (title) {
    g.fillStyle = "#3b2a4a";
    g.fillRect(0, 0, cv.width, band + 8);
    g.fillStyle = "#fff";
    g.font = "bold 22px system-ui, sans-serif";
    g.fillText(String(title).slice(0, 70), pad, 38);
  }
  for (let i = 0; i < n; i++) {
    const s = tabs[i],
      x = pad + (i % across) * (tw + gap),
      y = pad + band + Math.floor(i / across) * (th + gap);
    g.fillStyle = "#ece6f0";
    g.fillRect(x, y, tw, tw);
    let drawn = false;
    if (s.id.img)
      try {
        const im = await imgLoad(s.id.img);
        const k = Math.max(tw / im.naturalWidth, tw / im.naturalHeight),
          w = im.naturalWidth * k,
          h = im.naturalHeight * k;
        g.save();
        g.beginPath();
        g.rect(x, y, tw, tw);
        g.clip();
        g.drawImage(im, x + (tw - w) / 2, y + (tw - h) / 2, w, h);
        g.restore();
        drawn = true;
      } catch (e) {}
    if (!drawn) {
      const ini = (s.id.name || "?")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(w => w[0].toUpperCase())
        .join("");
      g.fillStyle = "#3b2a4a";
      g.font = "bold 72px system-ui, sans-serif";
      g.textAlign = "center";
      g.fillText(ini, x + tw / 2, y + tw / 2 + 26);
      g.textAlign = "left";
    }
    g.fillStyle = "#1f1b22";
    g.font = "bold 16px system-ui, sans-serif";
    g.fillText((s.id.name || "Character").slice(0, 26), x, y + tw + 22);
    g.fillStyle = "#7a7280";
    g.font = "13px system-ui, sans-serif";
    g.fillText(s.id.type + (s.id.type === "Enemy" ? " · " + s.enemy.cat : " · Level " + s.lvl.level), x, y + tw + 42);
  }
  return cv;
}
// a character's card: its picture (at its stored size) or the Text Sheet cover, with the character's .json inside
async function cardFor(st) {
  let cv;
  if (st.id.img)
    try {
      const im = await imgLoad(st.id.img);
      cv = document.createElement("canvas");
      cv.width = im.naturalWidth;
      cv.height = im.naturalHeight;
      cv.getContext("2d").drawImage(im, 0, 0);
    } catch (e) {
      cv = null;
    }
  if (!cv) cv = coverCanvas(st);
  return cardWrite(await canvasPng(cv), JSON.stringify(verStamp(st)));
}
async function encCardFor(title) {
  const cv = await encCoverCanvas(TABS, title);
  return cardWrite(
    await canvasPng(cv),
    JSON.stringify({ encounter: true, cc: APP.name + " v" + APP.version, tabs: TABS, enc: ENC })
  );
}
// Import… with a PNG: the character or encounter inside it
async function importPng(u) {
  let t;
  try {
    t = await cardRead(u);
  } catch (e) {
    return note("Could not read that picture: " + e.message);
  }
  if (t == null) return note("This picture has no character in it.");
  return importChars(t);
}
function downloadBytes(name, u, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([u], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}
// section 1's picture: a thumbnail with Attach / Replace / Remove
function picHTML() {
  const im = ST.id.img;
  return `<div class="picbox flex">${im ? `<img src="${esc(im)}" alt="">` : `<div class="picnone tiny muted">No picture</div>`}<div class="flex" style="flex-direction:column;align-items:flex-start;gap:4px"><button class="sm" data-a="picAttach">${im ? "Replace…" : "Attach picture…"}</button>${im ? `<button class="sm danger" data-a="picRemove">Remove</button>` : ""}<span class="tiny muted">Shown on the tab and on PNG cards</span></div></div>`;
}
const CARD_ACT = {
  picAttach() {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.onchange = () => {
      const f = inp.files[0];
      if (!f) return;
      if (f.size > IMPORT_MAX_BYTES) return note("That picture is over 20 MB.");
      const st = ST,
        r = new FileReader();
      r.onload = () =>
        shrinkPicture(r.result, PIC_MAX).then(
          d => {
            st.id.img = d;
            log("Picture attached", Math.round((d.length * 3) / 4 / 1024) + " KB");
            commit();
          },
          e => note("Could not use that picture: " + e.message)
        );
      r.onerror = () => note("Could not read that picture.");
      r.readAsDataURL(f);
    };
    inp.click();
  },
  async picRemove() {
    if (!(await ask("Remove " + (ST.id.name || "this character") + "'s picture?", "Remove"))) return;
    delete ST.id.img;
    commit();
  },
  async dlCard() {
    try {
      downloadBytes(fileBase(ST) + verTag() + ".png", await cardFor(ST), "image/png");
    } catch (e) {
      note("Could not make the card: " + e.message);
    }
  },
  async dlEncCard() {
    const t = await askText("A title for the encounter card (optional):", "");
    if (t === null) return;
    try {
      downloadBytes((t || "encounter").replace(/[^\w-]+/g, "_") + verTag() + ".png", await encCardFor(t), "image/png");
    } catch (e) {
      note("Could not make the card: " + e.message);
    }
  }
};

// ======================= CHARACTER COMPENDIUM =======================
// (IMPORT-EXPORT-PROPOSAL.md part 3) The Characters dialog: saved characters grouped by type, sorted, searched; an arrow opens a
// short summary; + Encounter adds a copy without asking (a new uid, a numbered name when one is open), Open adds one and goes to it.
// all.slotMeta[name] = {savedAt, sum} beside all.slots (the saved states stay as they were): sum is what the closed rows show.
const COMP_TYPES = ["Heroine", "Villain", "Distinguished", "Enemy"],
  COMP_PLURAL = { Heroine: "Heroines", Villain: "Villains", Distinguished: "Distinguished", Enemy: "Enemies" };
const COMP_UI_KEY = "fh45cc.compendium";
const COMP = { q: "", note: "", open: new Set() };
function compUi() {
  try {
    return Object.assign({ sort: "name", show: "", shut: [] }, JSON.parse(localStorage.getItem(COMP_UI_KEY) || "{}"));
  } catch (e) {
    return { sort: "name", show: "", shut: [] };
  }
}
function compUiSet(o) {
  try {
    localStorage.setItem(COMP_UI_KEY, JSON.stringify(Object.assign(compUi(), o)));
  } catch (e) {}
}
// the closed row's summary of a saved character
function compSum(s) {
  const st = migrate(JSON.parse(JSON.stringify(s)));
  let c = null;
  try {
    c = computeFor(st);
  } catch (e) {}
  const nm = L => (L || []).map(o => BYKEY[o && o.key] && BYKEY[o.key].n).filter(Boolean);
  return {
    type: st.id.type,
    player: st.id.player || "",
    level: st.lvl.level,
    cat: st.enemy.cat,
    horde: st.enemy.horde ? st.enemy.members : 0,
    hp: c ? hpSum(c) : 0,
    traits: nm(st.traits),
    ents: nm(st.chars).concat(nm(st.items), nm(st.bc)),
    img: !!st.id.img
  };
}
// a slot written with its meta (save, import)
function slotWrite(all, n, s) {
  all.slots = all.slots || {};
  all.slotMeta = all.slotMeta || {};
  all.slots[n] = s;
  all.slotMeta[n] = { savedAt: Date.now(), sum: compSum(s) };
}
function compMeta(all) {
  all.slotMeta = all.slotMeta || {};
  let changed = false;
  for (const n of Object.keys(all.slots || {}))
    if (!all.slotMeta[n] || !all.slotMeta[n].sum) {
      all.slotMeta[n] = { savedAt: (all.slotMeta[n] || {}).savedAt || 0, sum: compSum(all.slots[n]) };
      changed = true;
    }
  for (const n of Object.keys(all.slotMeta))
    if (!(all.slots || {})[n]) {
      delete all.slotMeta[n];
      changed = true;
    }
  if (changed) saveAll(all);
  return all.slotMeta;
}
const compShort = m =>
  m.sum.type === "Enemy"
    ? m.sum.cat +
      " · " +
      (m.sum.horde ? "Horde of " + m.sum.horde + " · " : "") +
      m.sum.hp +
      " HP · " +
      m.sum.traits.length +
      " Traits"
    : "Lv " + m.sum.level + " · " + m.sum.hp + " HP · " + m.sum.traits.length + " Traits";
// the open summary: worked out when the arrow is opened
function compDetail(n, s, m) {
  const st = migrate(JSON.parse(JSON.stringify(s)));
  let c;
  try {
    c = computeFor(st);
  } catch (e) {
    return `<div class="compsum small warnline">This character can't be worked out: ${esc(e.message)}</div>`;
  }
  const cut = (L, k) => (L.length > k ? L.slice(0, k).join(", ") + ", … (" + L.length + ")" : L.join(", ") || "—");
  const saved = m.savedAt ? new Date(m.savedAt).toISOString().slice(0, 16).replace("T", " ") : "before v0.5.32";
  return `<div class="compsum flex small">${st.id.img ? `<img src="${esc(st.id.img)}" alt="">` : ""}<div>
    <div>${esc(st.id.type)}${st.id.type === "Enemy" ? " · " + esc(st.enemy.cat) + (st.enemy.horde ? " · Horde of " + st.enemy.members : "") : " · Level " + st.lvl.level + " · EP " + st.lvl.ep + "/" + c.epNeed}${st.id.player ? " · " + esc(st.id.player) : ""} · <span class="muted">saved ${esc(saved)}</span></div>
    <div>HP ${hpSum(c)} <span class="muted">(${c.parts.map(p => esc(p.n) + " " + c.maxOf(p.n)).join(", ")})</span> · MM ${c.stats.MM} · SP ${c.stats.SP} · AP ${c.stats.AP}</div>
    <div><b>Traits:</b> ${esc(cut(m.sum.traits, 40))}</div>
    <div><b>Characteristics:</b> ${esc(cut(st.chars.map(o => BYKEY[o.key] && BYKEY[o.key].n).filter(Boolean), 12))}</div>
  </div></div>`;
}
function compListHTML() {
  if (betaOn()) return bCompList();
  const all = loadAll(),
    meta = compMeta(all),
    U = compUi(),
    q = tsNorm(COMP.q || "");
  const names = Object.keys(all.slots || {}).filter(n => {
    if (!q) return true;
    const s = meta[n].sum;
    return [n, s.player].concat(s.traits, s.ents).some(x => tsNorm(x).includes(q));
  });
  const by =
    {
      name: (a, b) => a.localeCompare(b),
      level: (a, b) =>
        meta[a].sum.type === "Enemy"
          ? Object.keys(ENEMY).indexOf(meta[b].sum.cat) - Object.keys(ENEMY).indexOf(meta[a].sum.cat) ||
            a.localeCompare(b)
          : meta[b].sum.level - meta[a].sum.level || a.localeCompare(b),
      saved: (a, b) => (meta[b].savedAt || 0) - (meta[a].savedAt || 0) || a.localeCompare(b),
      hp: (a, b) => meta[b].sum.hp - meta[a].sum.hp || a.localeCompare(b)
    }[U.sort] || ((a, b) => a.localeCompare(b));
  let h = "";
  COMP_TYPES.filter(t => !U.show || U.show === t).forEach(t => {
    const L = names.filter(n => (COMP_TYPES.includes(meta[n].sum.type) ? meta[n].sum.type : "Heroine") === t).sort(by);
    const shut = U.shut.includes(t);
    h += `<div class="compgrp"><button class="ghost compgh" data-a="compFold" data-t="${t}">${shut ? "▸" : "▾"} ${COMP_PLURAL[t]} <span class="muted">(${L.length})</span></button>`;
    if (!shut)
      h += L.length
        ? L.map(n => {
            const m = meta[n],
              open = COMP.open.has(n),
              en = esc(n);
            return `<div class="comprow flex small"><button class="sm ghost" data-a="compToggle" data-n="${en}" title="${open ? "Hide" : "Show"} a summary">${open ? "▾" : "▸"}</button><b>${en}</b><span class="muted">${esc(compShort(m))}</span><span class="r flex">${t === "Enemy" ? `<input type="number" class="n xs" id="compN-${en}" value="1" min="1" max="20" title="How many copies">` : ""}<button class="sm primary" data-a="compAdd" data-n="${en}" title="Add a copy to this encounter (no question asked)">+ Encounter</button><button class="sm" data-a="compOpen" data-n="${en}" title="Add a copy and go to it">Open</button><select class="xs" data-a="compMenu" data-ev="change" data-n="${en}" title="More" style="width:auto"><option value="">⋯</option><option value="rename">Rename…</option><option value="update">Update from the current tab…</option><option value="txt">Export .txt</option><option value="json">Export .json</option><option value="png">Export .png</option><option value="delete">Delete…</option></select></span></div>${open ? compDetail(n, all.slots[n], m) : ""}`;
          }).join("")
        : `<div class="tiny muted" style="margin:2px 0 6px 22px">${q ? "None match." : "None saved."}</div>`;
    h += `</div>`;
  });
  return h;
}
function openSaves() {
  if (betaOn()) return bCompOpen(); // the new layout's Characters dialog (beta-dlg.js)
  const U = compUi(),
    m = $("#modal");
  m.innerHTML = `<div class="box compbox"><div class="flex"><h3 style="margin:0">Characters</h3><span class="r flex"><button class="primary" data-a="saveAs">Save current as…</button><button data-a="newChar">New</button><button data-a="importJSON" title="A .json character or encounter, a Text Sheet (.txt) or a PNG card">Import…</button><button data-a="closeModal">Close</button></span></div>
  <p class="small muted" style="margin:6px 0">The Compendium keeps saved characters in this browser. <b>+ Encounter</b> adds a copy to the encounter straight away; <b>Open</b> adds one and goes to it. Every open tab also saves itself.</p>
  <div class="flex small"><input id="compQ" placeholder="Search names, players, entries…" value="${esc(COMP.q)}" style="flex:1;min-width:160px"><label class="inline">Sort ${sel(
    "",
    [
      ["name", "Name"],
      ["level", "Level / Category"],
      ["saved", "Last saved"],
      ["hp", "Total HP"]
    ],
    U.sort,
    'data-a="compSort" data-ev="change" class="xs" style="width:auto"'
  )}</label><label class="inline">Show ${sel("", [["", "All types"]].concat(COMP_TYPES.map(t => [t, COMP_PLURAL[t]])), U.show, 'data-a="compShow" data-ev="change" class="xs" style="width:auto"')}</label></div>
  <div class="tiny accent" id="compNote" style="min-height:1.2em;margin:4px 0">${esc(COMP.note)}</div>
  <div id="compList">${compListHTML()}</div>
  <details class="compfiles" style="margin-top:10px"><summary class="small"><b>Files &amp; examples</b></summary><div class="flex" style="margin-top:6px"><button class="sm" data-a="dupOnce" title="Open one copy of the current character in a new tab">Add a copy of ${esc(tabName(ST) || "this character")}</button><button class="sm" data-a="exportJSON" title="This character as a .json file">Export character</button><button class="sm" data-a="dlEncCard" title="Every open tab in one PNG card: their pictures (or initials) in a grid, the encounter inside">Export all tabs as a card</button><button class="sm" data-a="exportEncounter" title="Every open tab in one file; Import opens them all again">Export all tabs</button><button class="sm" data-a="clOpen" title="Every character's combat log in one file, in the order things happened">Export combat log</button></div>${examplesHTML()}</details></div>`;
  m.hidden = false;
  const q = $("#compQ");
  q.oninput = () => {
    COMP.q = q.value;
    $("#compList").innerHTML = compListHTML();
  };
}
const compRedraw = () => {
  if ($("#compList")) {
    $("#compList").innerHTML = compListHTML();
    $("#compNote").textContent = COMP.note;
  } else openSaves();
};
// a copy of a saved character in a new tab: a new uid, a number after the name when that name is already open; it joins its type's group
function compCopy(n) {
  const s = (loadAll().slots || {})[n];
  if (!s) return null;
  const c = JSON.parse(JSON.stringify(s));
  c.uid = uid();
  c.incoming = [];
  c.sensQ = [];
  const base = (c.id.name || "Character").trim() || "Character";
  if (TABS.some(t => t.id.name === base)) {
    let k = 2;
    while (TABS.some(t => t.id.name === base + " " + k)) k++;
    c.id.name = base + " " + k;
  }
  openTab(c, true);
  encNormalize();
  importGroup(ST);
  return ST;
}
const COMP_ACT = {
  compToggle(el) {
    const n = el.dataset.n;
    if (COMP.open.has(n)) COMP.open.delete(n);
    else COMP.open.add(n);
    compRedraw();
  },
  compFold(el) {
    const U = compUi(),
      t = el.dataset.t;
    compUiSet({ shut: U.shut.includes(t) ? U.shut.filter(x => x !== t) : U.shut.concat(t) });
    compRedraw();
  },
  compSort(el) {
    compUiSet({ sort: el.value });
    compRedraw();
  },
  compShow(el) {
    compUiSet({ show: el.value });
    compRedraw();
  },
  compAdd(el) {
    const n = el.dataset.n,
      prev = ST,
      inp = document.getElementById("compN-" + n),
      k = Math.max(1, Math.min(20, (inp && +inp.value) || 1));
    const added = [];
    for (let i = 0; i < k; i++) {
      const t = compCopy(n);
      if (t) added.push(t.id.name);
    }
    ST = prev;
    COMP.note = added.length ? "Added " + added.join(", ") + "." : "";
    commit();
    compRedraw();
  },
  compOpen(el) {
    const t = compCopy(el.dataset.n);
    if (!t) return;
    ST = t;
    COMP.note = "";
    $("#modal").hidden = true;
    window.scrollTo(0, 0);
    commit();
  },
  async compMenu(el) {
    const n = el.dataset.n,
      what = el.value;
    el.value = "";
    const all = loadAll(),
      s = (all.slots || {})[n];
    if (!s) return;
    if (what === "rename") {
      const to = ((await askText("Rename " + n + " to:", n)) || "").trim();
      if (to && to !== n) {
        const A = loadAll();
        if (A.slots[to]) note("There is already a saved character called " + to + ".");
        else {
          A.slots[to] = A.slots[n];
          A.slotMeta = A.slotMeta || {};
          A.slotMeta[to] = A.slotMeta[n];
          delete A.slots[n];
          delete A.slotMeta[n];
          if (COMP.open.delete(n)) COMP.open.add(to);
          saveAll(A);
        }
      }
    } else if (what === "update") {
      if (await ask("Replace the saved " + n + " with the current tab (" + tabName(ST) + ")?", "Replace")) {
        const A = loadAll();
        slotWrite(A, n, JSON.parse(JSON.stringify(ST)));
        saveAll(A);
        COMP.note = n + " updated from " + tabName(ST) + ".";
      }
    } else if (what === "txt")
      download(fileBase(s) + verTag() + ".txt", textSheet(migrate(JSON.parse(JSON.stringify(s)))), "text/plain");
    else if (what === "json")
      download(fileBase(s) + verTag() + ".json", JSON.stringify(verStamp(s), null, 1), "application/json");
    else if (what === "png")
      try {
        downloadBytes(
          fileBase(s) + verTag() + ".png",
          await cardFor(migrate(JSON.parse(JSON.stringify(s)))),
          "image/png"
        );
      } catch (e) {
        note("Could not make the card: " + e.message);
      }
    else if (what === "delete") {
      if (await ask("Delete saved character " + n + "?", "Delete")) {
        const A = loadAll();
        delete A.slots[n];
        if (A.slotMeta) delete A.slotMeta[n];
        saveAll(A);
        COMP.open.delete(n);
      }
    }
    openSaves();
  }
};

// ======================= STATE SYNC =======================
// (IMPORT-EXPORT-PROPOSAL.md part 4, ROLL-SYNC-PROPOSAL.md) Several sheets kept in step by copy and paste: a state carries what is happening
// now (HP, resources, clothing, statuses, effects, items held or dropped, penetration, the encounter's groups, piles, traps, bonds, unresolved
// rolls and prompts, effects on a roller …), never a build. Two forms of the same data: readable text ("FH45 STATE 3 …") and a short code
// ("FH45S3:" + deflated JSON, base64url). Format 2 is still read.
// Applying is automatic: characters are matched by uid (then by a name only one open tab has); a Controlled tab ignores it; no
// battle hooks run (the sender's sheet already ran them); a note offers Undo. A state older than one already applied from the same
// sheet asks first. Characters that aren't open are looked up in the Compendium, or the player is asked to import them.
const SYNC_BUILD = new Set([
  "v",
  "uid",
  "cc",
  "id",
  "lvl",
  "enemy",
  "base",
  "hpMax",
  "chars",
  "traits",
  "bc",
  "favored",
  "ui",
  "roll",
  "log",
  "prompts",
  "incoming",
  "manual",
  "dmgOnce",
  "simpleCloth",
  "simple",
  "penMax",
  "ctl",
  "forms"
]);
const SYNC_RES = ["mm", "sp", "ap", "pp"];
const SYNC_KEY = "fh45cc.sheet";
let SYNC_PENDING = null;
// this sheet's id is made only when a state is copied or applied (make), not when End Turn or the menu just read the settings
function syncSheet(make) {
  let o = {};
  try {
    o = JSON.parse(localStorage.getItem(SYNC_KEY) || "{}") || {};
  } catch (e) {}
  if (!o.id || !IMPORT_TOKEN.test(o.id)) o.id = make ? uid() : "";
  o.seq = o.seq | 0;
  o.seen = o.seen && typeof o.seen === "object" ? o.seen : {};
  return o;
}
function syncSheetSet(o) {
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(o));
  } catch (e) {}
}
// A state says only what differs from the character at full strength: HP, Mana, SP and AP at their maximums, counters at zero,
// clothing worn and undamaged and items as first equipped are left out, and the receiving sheet fills them in from its own build.
// Two sheets with different builds are for the GM and player to sort out.
const syncCalc = st => {
  const prev = ST;
  ST = st;
  try {
    return compute(st);
  } finally {
    ST = prev;
  }
};
const syncBlank = v => v === 0 || v === false || v === "" || v == null || tsSame(v, []) || tsSame(v, {});
const syncEmpty = v => syncBlank(v) || (!!v && typeof v === "object" && Object.values(v).every(syncEmpty));
const syncRes = c => ({ mm: c.stats.MM, sp: c.stats.SP, ap: c.stats.AP, hair: c.stats.HAIRMM | 0 });
// ids written somewhere else (an item stored in a piece, a pile, a hold on another tab): those entries must keep theirs
function syncRefs(list) {
  const by = new Map(TABS.map(t => [t.uid, t]));
  list.forEach(t => by.set(t.uid, t));
  const seen = new Map();
  (JSON.stringify([...by.values()]) + JSON.stringify(ENC))
    .match(/"[\w.:-]+"/g)
    .forEach(t => seen.set(t, (seen.get(t) || 0) + 1));
  return id => (seen.get('"' + id + '"') || 0) > 1;
}
// a piece of clothing as new: a preset, or an Armor Piece by its name; null for anything custom
function clothBase(name) {
  const pre = CLOTHES.find(x => x.n === name);
  const parts = {};
  if (pre) {
    for (const p in pre.parts) parts[p] = { cd: pre.parts[p], max: pre.parts[p] };
    return { name, layer: pre.layer, style: "", w: WEIGHTS[pre.w] || 0, parts, eq: true, mods: [], desc: pre.d };
  }
  const m = /^(\w+) Armor \((.+)\)$/.exec(name || "");
  if (m && ARMOR_CD[m[1]]) {
    parts[m[2]] = { cd: ARMOR_CD[m[1]], max: ARMOR_CD[m[1]] };
    return { name, layer: "Armor", style: "", w: WEIGHTS[m[1]], parts, eq: true, mods: [] };
  }
  return null;
}
// a piece as sent: its name alone when it is as new, else {n, the fields that differ, p: {part: what differs}} (P: all its parts)
function clothPack(c, ref) {
  const b = clothBase(c.name),
    o = {};
  for (const k of Object.keys(c)) {
    if (k === "id") {
      if (ref(c.id)) o.id = c.id;
    } else if (k !== "name" && k !== "desc" && k !== "parts" && !(b && tsSame(c[k], b[k]))) o[k] = c[k];
  }
  const P = c.parts || {};
  if (!b || !tsSame(Object.keys(P).sort(), Object.keys(b.parts).sort())) o.P = P;
  else {
    const d = {};
    for (const p of Object.keys(P))
      for (const f of Object.keys(P[p])) if (P[p][f] !== b.parts[p][f]) (d[p] = d[p] || {})[f] = P[p][f];
    if (Object.keys(d).length) o.p = d;
  }
  return Object.keys(o).length ? Object.assign({ n: c.name }, o) : c.name;
}
// old: the pieces or items this sheet has, each used once, so their ids (and a custom piece's text) stay
const syncTake = (old, f) => {
  const i = old.findIndex(f);
  return i < 0 ? null : old.splice(i, 1)[0];
};
function clothUnpack(x, old) {
  const f = typeof x === "string" ? { n: x } : x,
    was = (f.id && syncTake(old, y => y.id === f.id)) || syncTake(old, y => y.name === f.n);
  const c = Object.assign(
    JSON.parse(
      JSON.stringify(
        clothBase(f.n) || { name: f.n, layer: "Outerwear", style: "", w: 0, parts: {}, eq: true, mods: [] }
      )
    ),
    f
  );
  delete c.n;
  delete c.p;
  delete c.P;
  if (f.P) c.parts = f.P;
  for (const p of Object.keys(f.p || {})) if (c.parts[p]) Object.assign(c.parts[p], f.p[p]);
  c.id = f.id || (was && was.id) || uid();
  if (!c.desc && was && was.desc) c.desc = was.desc;
  return c;
}
function itemBase(key) {
  const e = BYKEY[key];
  return { key, tier: 0, tier2: 0, v: e && e.v ? e.v[1] : 0, k: {}, c: {}, on: true, eq: true, qty: 1, mods: [] };
}
// an item as sent: its key alone when it is as first equipped, else {key, the fields that differ}
function itemPack(i, ref) {
  const b = itemBase(i.key),
    o = {};
  for (const k of Object.keys(i)) {
    if (k === "id") {
      if (ref(i.id)) o.id = i.id;
    } else if (k !== "key" && !tsSame(i[k], b[k])) o[k] = i[k];
  }
  return Object.keys(o).length ? Object.assign({ key: i.key }, o) : i.key;
}
function itemUnpack(x, old) {
  const f = typeof x === "string" ? { key: x } : x,
    was =
      (f.id && syncTake(old, y => y.id === f.id)) ||
      syncTake(old, y => y.key === f.key && y.label === f.label) ||
      syncTake(old, y => y.key === f.key);
  const o = Object.assign(itemBase(f.key), f);
  o.id = f.id || (was && was.id) || uid();
  return o;
}
// one character's state: what differs from them at full strength; cur without its scratch fields; never the build
function charState(st, ref) {
  const c = syncCalc(st),
    D = newState(),
    R = syncRes(c),
    o = {};
  ref = ref || syncRefs([st]);
  for (const k of Object.keys(st)) {
    if (SYNC_BUILD.has(k) || ["cur", "hp", "items", "clothes"].includes(k)) continue;
    if (tsSame(st[k], D[k]) || (D[k] === undefined && syncBlank(st[k]))) continue;
    o[k] = JSON.parse(JSON.stringify(st[k]));
  }
  const hurt = {};
  for (const p of Object.keys(st.hp || {})) if (!(st.hp[p] >= c.maxOf(p))) hurt[p] = st.hp[p];
  if (Object.keys(hurt).length) o.hp = hurt;
  const cur = {};
  for (const k of Object.keys(st.cur || {})) {
    const v = st.cur[k];
    if ((window.CUR_LIFE || {})[k] === "scratch") continue;
    if (k in R) {
      if (v !== R[k]) cur[k] = v;
    } else if (!tsSame(v, D.cur[k]) && !(D.cur[k] === undefined && syncEmpty(v))) cur[k] = v;
  }
  if (Object.keys(cur).length) o.cur = JSON.parse(JSON.stringify(cur));
  if ((st.items || []).length) o.items = st.items.map(i => itemPack(i, ref));
  if ((st.clothes || []).length) o.clothes = st.clothes.map(x => clothPack(x, ref));
  if (st.forms && st.forms.active && st.forms.active !== "base")
    o.forms = { active: st.forms.active, name: formName(st) };
  return o;
}
// the encounter without its empty lists; which codes and rolls a sheet has received stays on that sheet
// table: the Table setup (beta.js) belongs to this sheet
const ENC_LOCAL = ["importedIds", "syncGot", "syncN", "table"];
function encState() {
  const o = {};
  for (const k of Object.keys(ENC))
    if (!ENC_LOCAL.includes(k) && (k === "groups" || !syncBlank(ENC[k]))) o[k] = JSON.parse(JSON.stringify(ENC[k]));
  return o;
}
// ---- item and clothing fingerprints. Each sheet remembers a character's lists as they first opened there; while they haven't changed, a state
// sends a short fingerprint and the other sheet (which opened the same character) keeps its own. Once changed they go in full from then on.
const SYNC_BASE_KEY = "fh45cc.base";
let SYNC_BASE = null;
const syncBaseAll = () => {
  if (!SYNC_BASE) {
    try {
      SYNC_BASE = JSON.parse(localStorage.getItem(SYNC_BASE_KEY) || "{}") || {};
    } catch (e) {
      SYNC_BASE = {};
    }
  }
  return SYNC_BASE;
};
const syncBaseSave = () => {
  const B = syncBaseAll(),
    K = Object.keys(B);
  if (K.length > 300) K.slice(0, K.length - 300).forEach(k => delete B[k]);
  try {
    localStorage.setItem(SYNC_BASE_KEY, JSON.stringify(B));
  } catch (e) {}
};
const syncCanon = v =>
  Array.isArray(v)
    ? v.map(syncCanon)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map(k => [k, syncCanon(v[k])])
        )
      : v;
function syncHash(v) {
  const t = JSON.stringify(syncCanon(v));
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
const syncNoRef = () => false;
const syncItemsHash = st => syncHash((st.items || []).map(i => itemPack(i, syncNoRef)));
const syncClothHash = st => syncHash((st.clothes || []).map(x => clothPack(x, syncNoRef)));
function syncBaseOf(st) {
  const B = syncBaseAll(),
    id = TAB_ID(st);
  if (!B[id]) {
    B[id] = { i: syncItemsHash(st), c: syncClothHash(st) };
    syncBaseSave();
  }
  return B[id];
}
// the order rolls and prompts appeared in, across every character (kept in memory: a reload falls back to tab order). commit() calls this
const SYNC_ORD = new WeakMap();
let SYNC_ORD_N = 0;
function syncMark(st) {
  syncBaseOf(st);
  for (const L of [st.incoming, st.prompts])
    for (const q of L || []) if (!SYNC_ORD.has(q)) SYNC_ORD.set(q, ++SYNC_ORD_N);
}
// prompt actions that reuse a roll this state doesn't carry (ST.roll's zone and source, the last action): they arrive as a notice
const SYNC_PROMPT_LOCAL = new Set(["sensAgain", "sensThree", "slothRepeat"]);
const syncPromptOk = fn => Object.prototype.hasOwnProperty.call(PROMPT_FN, fn) && !SYNC_PROMPT_LOCAL.has(fn);
const syncPromptMoves = q => (q.btns || []).every(b => syncPromptOk(b.fn));
const SYNC_NO_SEND = ["sent", "synced", "syncN", "via", "imported"];
function syncPack(q) {
  const o = { n: SYNC_ORD.get(q) | 0 };
  for (const k of Object.keys(q)) {
    const v = q[k];
    if (SYNC_NO_SEND.includes(k) || v === null || v === undefined || v === false || v === "") continue;
    if (typeof v === "object" && !Object.keys(v).length) continue;
    o[k] = v;
  }
  return JSON.parse(JSON.stringify(o));
}
function syncGotAdd(key) {
  const G = (ENC.syncGot = ENC.syncGot || []);
  if (!G.includes(key)) G.push(key);
  if (G.length > 500) G.splice(0, G.length - 500);
}
const syncGotHas = key => (ENC.syncGot || []).includes(key);
// the state of a list of characters (and the encounter): {v, at, from: {id, seq}, chars: [{uid, name, s}], enc, b: everyone in battle,
// rolls: it says what is waiting (s.incoming, s.prompts), saw: the states its sheet has applied, fx: effects on rollers}
function stateOf(list, withEnc) {
  const me = syncSheet(true);
  me.seq++;
  const ref = syncRefs(list),
    rolls = SETTINGS.stateRolls !== false;
  list.forEach(syncMark);
  const o = {
    v: 3,
    ver: APP.version,
    at: Date.now(),
    from: { id: me.id, seq: me.seq },
    chars: list.map(st => {
      const s = charState(st, ref);
      if (SETTINGS.stateFull !== true) {
        const b = syncBaseOf(st);
        if (s.items) {
          const h = syncItemsHash(st);
          if (h === b.i && !b.di) {
            delete s.items;
            s.ih = h;
          } else if (!b.di) {
            b.di = 1;
            syncBaseSave();
          }
        }
        if (s.clothes) {
          const h = syncClothHash(st);
          if (h === b.c && !b.dc) {
            delete s.clothes;
            s.ch = h;
          } else if (!b.dc) {
            b.dc = 1;
            syncBaseSave();
          }
        }
      }
      if (rolls && !st.ctl) {
        // a prompt that can't run elsewhere stays answerable here too, so it isn't marked as sent
        const send = (L, stamp) =>
          (L || []).map(q => {
            if (stamp(q)) {
              q.sent = me.seq;
              syncGotAdd(q.id + "@" + st.uid);
            }
            return syncPack(q);
          });
        if ((st.incoming || []).length) s.incoming = send(st.incoming, () => true);
        if ((st.prompts || []).length) s.prompts = send(st.prompts, syncPromptMoves);
      }
      return { uid: st.uid, name: st.id.name, s };
    })
  };
  if (list.length && list.every(st => st.cur && st.cur.inBattle)) {
    o.b = 1;
    o.chars.forEach(ch => {
      if (ch.s.cur) {
        delete ch.s.cur.inBattle;
        if (!Object.keys(ch.s.cur).length) delete ch.s.cur;
      }
    });
  }
  if (rolls) {
    o.rolls = 1;
    if (Object.keys(me.seen).length) o.saw = me.seen;
    if ((me.fx || []).length) {
      me.fx.forEach(f => {
        if (!f.sent) f.sent = me.seq;
      });
      o.fx = me.fx.map(({ id, uid, name, from, changes }) => ({ id, uid, name, from, changes }));
    }
  }
  syncSheetSet(me);
  if (withEnc) o.enc = encState();
  return o;
}
const syncB64 = u => {
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const syncUnB64 = s => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
};
async function stateCode(o) {
  const c = Object.assign({}, o);
  delete c.at; // the sequence number orders states; only the text form shows the time
  return "FH45S3:" + syncB64(await deflateBytes(new TextEncoder().encode(JSON.stringify(c))));
}
// a roll or prompt as a note in the text form
const syncWaitLine = q =>
  q.btns
    ? "Waiting: " + String(q.title || "a prompt")
    : "Waiting: " +
      String(q.from || "?") +
      "'s " +
      String(q.label || q.type) +
      " " +
      (q.total | 0) +
      " at " +
      String(q.part || q.zone || "?") +
      (q.dmg ? ", " + (q.dmg | 0) + " damage" : "");
// readable: the HP, resources and Status lines can be fixed by hand; everything else is in each Data line
function stateText(o) {
  const L = [];
  const when = new Date(o.at).toISOString().slice(0, 16).replace("T", " ");
  L.push(
    "FH45 STATE 3 · " +
      when +
      " · " +
      o.chars.length +
      " character" +
      (o.chars.length === 1 ? "" : "s") +
      (o.enc ? " + the encounter" : "") +
      (o.b ? " · in battle" : "") +
      (o.ver ? " · v" + o.ver : "") +
      " · #" +
      o.from.id +
      "." +
      o.from.seq
  );
  L.push(
    "# Paste this into the sheet (or use Import) to bring these characters to this point. Lines after # are notes."
  );
  o.chars.forEach(ch => {
    const st = TABS.find(t => t.uid === ch.uid);
    const s = Object.assign({}, ch.s, { cur: Object.assign({}, ch.s.cur) });
    L.push("", "@" + String(ch.name || "").replace(/[\n#]/g, " ") + " #" + ch.uid);
    // HP of the hurt parts (the rest are full), maxima from this sheet as notes
    const hp = s.hp || {};
    const hurt = Object.keys(hp).filter(p => typeof hp[p] === "number" && /^[\w ]+$/.test(p));
    let mx = null;
    if (st) {
      const c = computeFor(st);
      mx = p => c.maxOf(p);
    }
    L.push("HP: " + (hurt.length ? hurt.map(p => p + " " + hp[p] + (mx ? "/" + mx(p) : "")).join(", ") : "full"));
    const others = Object.keys(hp).filter(p => !hurt.includes(p));
    s.hp = others.length ? Object.fromEntries(others.map(p => [p, hp[p]])) : undefined;
    // resources not at their maximum (the rest are full)
    {
      const R = SYNC_RES.filter(k => k in s.cur);
      if (R.length) L.push(R.map(k => k.toUpperCase() + " " + s.cur[k]).join(" · "));
    }
    SYNC_RES.forEach(k => delete s.cur[k]);
    if (
      (s.status || []).length &&
      s.status.every(
        x =>
          tsOptSafe(x.name) &&
          !/\d$/.test(x.name) &&
          Object.keys(x).every(k => k === "name" || k === "turns") &&
          (x.turns == null || typeof x.turns === "number")
      )
    ) {
      L.push("Status: " + s.status.map(x => x.name + (x.turns != null ? " " + x.turns : "")).join(", "));
      delete s.status;
    }
    const cl = (s.clothes || []).filter(c => typeof c === "object" && (c.eq === false || c.p));
    if (cl.length)
      L.push(
        "# Clothing: " +
          cl
            .map(
              c =>
                c.n +
                (c.eq === false ? " (off)" : "") +
                " " +
                Object.keys(c.p || {})
                  .map(p => p + (c.p[p].cd != null ? " " + c.p[p].cd : "") + (c.p[p].disp ? " displaced" : ""))
                  .join(", ")
            )
            .join(" · ")
      );
    if (s.bound && Object.keys(s.bound).some(p => s.bound[p]))
      L.push(
        "# Bound: " +
          Object.keys(s.bound)
            .filter(p => s.bound[p])
            .join(", ")
      );
    const dropped = (s.items || []).filter(i => typeof i === "object" && i.dropped).map(i => itemName(i));
    if (dropped.length) L.push("# Dropped: " + dropped.join(", "));
    (s.incoming || []).concat(s.prompts || []).forEach(q => L.push("# " + syncWaitLine(q).replace(/[\n#]/g, " ")));
    if (s.hp === undefined) delete s.hp;
    if (!Object.keys(s.cur).length) delete s.cur;
    if (Object.keys(s).length) L.push("Data: {= " + JSON.stringify(s) + "}");
  });
  if (o.rolls || o.saw || o.fx) {
    const x = {};
    if (o.rolls) x.rolls = 1;
    if (o.saw) x.saw = o.saw;
    if (o.fx) x.fx = o.fx;
    L.push("", "[Sheet]", "Data: {= " + JSON.stringify(x) + "}");
  }
  if (o.enc) {
    L.push("", "[Encounter]");
    const gs = (o.enc.groups || []).map(
      (g, i) =>
        "Group " +
        (i + 1) +
        ": " +
        g.members
          .map(m => tabName(tabOf(m) || { id: { name: (o.chars.find(c => c.uid === m) || {}).name || "?" } }))
          .join(", ")
    );
    if (gs.length) L.push("# " + gs.join(" · "));
    L.push("Data: {= " + JSON.stringify(o.enc) + "}");
  }
  return L.join("\n") + "\n";
}
const isStateText = t => /^\s*(FH45S\d:|FH45 STATE \d\b)/.test(t || "");
// text or code → the state object (cleaned like any import); throws when it can't be read
async function stateRead(t) {
  t = String(t || "").trim();
  let o;
  if (/^(FH45S1:|FH45 STATE 1\b)/.test(t))
    throw new Error("it was made by an older version of the sheet: export it again");
  if (/^FH45S[23]:/.test(t)) {
    let raw;
    try {
      raw = await inflateCapped(syncUnB64(t.slice(7).replace(/\s+/g, "")), CARD_INFLATE_MAX);
    } catch (e) {
      if (/over \d/.test(e.message)) throw e;
      throw new Error("the code is damaged or cut short: copy it again");
    }
    o = readImport(new TextDecoder().decode(raw)).data;
  } else {
    const lines = t.replace(/\r\n?/g, "\n").split("\n");
    const m = /#([\w.:-]+)\.(\d+)\s*$/.exec(lines[0]);
    o = {
      v: /^FH45 STATE 2\b/.test(lines[0]) ? 2 : 3,
      b: /· in battle\b/.test(lines[0]) ? 1 : undefined,
      ver: (/ · v([\d.]+) · #/.exec(lines[0]) || [])[1],
      at: Date.now(),
      from: {
        id: m ? m[1] : "",
        name: (/· from (.+?) ·/.exec(lines[0]) || [])[1] || "another sheet",
        seq: m ? +m[2] : 0
      },
      chars: []
    };
    let cur = null,
      inEnc = false,
      inSheet = false;
    for (const raw of lines.slice(1)) {
      const [line] = tsSplit(raw);
      const l = line.trim();
      if (!l) continue;
      let k;
      if ((k = /^@(.*?)\s+#([\w.:-]+)$/.exec(l))) {
        cur = { uid: k[2], name: k[1].trim(), s: {}, hp: null, res: {}, status: null };
        o.chars.push(cur);
        inEnc = inSheet = false;
      } else if (/^\[Encounter\]$/i.test(l)) {
        inEnc = true;
        inSheet = false;
        cur = null;
      } else if (/^\[Sheet\]$/i.test(l)) {
        inSheet = true;
        inEnc = false;
        cur = null;
      } else if ((k = /^Data:\s*(\{=.*\})$/.exec(l))) {
        const v = tsUnval(k[1]);
        if (inSheet) Object.assign(o, { rolls: v.rolls, saw: v.saw, fx: v.fx });
        else if (inEnc) o.enc = v;
        else if (cur) cur.s = v;
      } else if (cur && (k = /^HP:\s*(.*)$/.exec(l))) {
        cur.hp = {};
        if (!/^full$/i.test(k[1].trim()))
          k[1].split(",").forEach(x => {
            const m2 = /^\s*(.+?) (-?\d+)(?:\/\d+)?\s*$/.exec(x);
            if (!m2) throw new Error("“" + x.trim() + "” isn't “Part current/max”");
            cur.hp[m2[1]] = +m2[2];
          });
      } else if (cur && (k = /^Status:\s*(.*)$/.exec(l)))
        cur.status = k[1]
          .split(",")
          .map(x => x.trim())
          .filter(Boolean)
          .map(x => {
            const m2 = /^(.*?)(?: (-?\d+))?$/.exec(x);
            return { name: m2[1], turns: m2[2] != null ? +m2[2] : null };
          });
      else if (cur && /^(MM|SP|AP|PP) /i.test(l))
        l.split("·").forEach(x => {
          const m2 = /^\s*(MM|SP|AP|PP) (-?\d+)/i.exec(x);
          if (m2) cur.res[m2[1].toLowerCase()] = +m2[2];
        });
      else throw new Error("a line this sheet can't read: “" + l.slice(0, 60) + "”");
    }
    o.chars.forEach(c => {
      c.s.cur = Object.assign({}, c.s.cur || {}, c.res);
      if (c.hp) c.s.hp = Object.assign({}, c.s.hp || {}, c.hp);
      if (c.status) c.s.status = c.status;
      delete c.hp;
      delete c.res;
      delete c.status;
    });
    o = readImport(JSON.stringify(o)).data;
  }
  if (!o || !Array.isArray(o.chars)) throw new Error("there are no characters in it");
  if (o.b) o.chars.forEach(ch => (ch.s = ch.s || {}) && (ch.s.cur = Object.assign({ inBattle: true }, ch.s.cur)));
  return o;
}
const syncFromName = o => (o.from && o.from.name) || "another sheet";
// one character brought to a state: their State first (their build comes with it), then every non-build field; whatever the state
// leaves out is at full strength. No hooks run: the sender's sheet ran them. Returns a problem to report, or ""
function stateApplyChar(st, s) {
  const D = newState();
  let warn = "";
  if (st.forms || s.forms) {
    const F = formsOf(st),
      want = s.forms && s.forms.active,
      to = !want
        ? "base"
        : F.list.some(x => x.id === want)
          ? want
          : (F.list.find(x => x.name === s.forms.name) || {}).id;
    if (!to) warn = tabName(st) + ": no State called " + s.forms.name + " on this sheet";
    else if (to !== F.active) {
      formSnapshot(st);
      formLoad(st, to);
    }
  }
  const OWN = ["cur", "hp", "items", "clothes", "ih", "ch"];
  for (const k of Object.keys(st))
    if (!SYNC_BUILD.has(k) && !OWN.includes(k) && !(k in s))
      D[k] !== undefined ? (st[k] = JSON.parse(JSON.stringify(D[k]))) : delete st[k];
  for (const k of Object.keys(s)) if (!SYNC_BUILD.has(k) && !OWN.includes(k) && /^\w+$/.test(k)) st[k] = s[k];
  st.hp = s.hp && typeof s.hp === "object" ? s.hp : {};
  // a fingerprint: the sender's list is as it first opened, and so should this sheet's be
  const differs = what =>
    (warn +=
      (warn ? "\n" : "") +
      tabName(st) +
      ": " +
      what +
      ' here differ from that sheet\'s, so these were kept. For the full list, turn on "Send full item and clothing lists" on that sheet.');
  if ("ih" in s) {
    if (syncItemsHash(st) !== s.ih) differs("items");
  } else {
    const old = (st.items || []).slice();
    st.items = (s.items || []).map(x => itemUnpack(x, old));
  }
  if ("ch" in s) {
    if (syncClothHash(st) !== s.ch) differs("clothes");
  } else {
    const old = (st.clothes || []).slice();
    st.clothes = (s.clothes || []).map(x => clothUnpack(x, old));
  }
  const keep = {};
  for (const f of Object.keys(st.cur || {})) if ((window.CUR_LIFE || {})[f] === "scratch") keep[f] = st.cur[f];
  st.cur = Object.assign({}, D.cur, s.cur || {}, keep);
  const R = syncRes(syncCalc(st));
  for (const k of Object.keys(R)) if (!(k in (s.cur || {}))) st.cur[k] = R[k];
  return warn;
}
// a copy of a Compendium character opened to take a state: the sender's uid, so later states find it
function syncOpenFromCompendium(n, want) {
  const s = (loadAll().slots || {})[n];
  if (!s) return null;
  const c = JSON.parse(JSON.stringify(s));
  c.uid = want;
  c.incoming = [];
  c.sensQ = [];
  openTab(c, true);
  encNormalize();
  importGroup(ST);
  return ST;
}
// ---- a received state's rolls and prompts: cleaned like any import, added once, and cleared when their sender has finished with them
function syncCleanRoll(q) {
  if (!q || typeof q !== "object" || !q.id || !q.fromId || !IMPORT_TOKEN.test(q.id) || !IMPORT_TOKEN.test(q.fromId))
    return null;
  const p = Object.assign({}, q);
  ["total", "dmg", "bstr", "pct"].forEach(k => {
    if (k in p) p[k] = Number(p[k]) || 0;
  });
  ["label", "from", "part", "zone", "type"].forEach(k => {
    if (k in p) p[k] = String(p[k]);
  });
  p.done = Array.isArray(p.done) ? p.done.map(String) : [];
  p.tried = Array.isArray(p.tried) ? p.tried.map(String) : [];
  p.t = Number(p.t) || Date.now();
  delete p.n;
  return p;
}
function syncCleanPrompt(q) {
  if (!q || typeof q !== "object" || !q.id || !IMPORT_TOKEN.test(q.id) || !Array.isArray(q.btns)) return null;
  const moves = q.btns.every(b => b && syncPromptOk(b.fn));
  return {
    id: q.id,
    title: String(q.title || "Prompt"),
    text: String(q.text || "") + (moves ? "" : " (Asked on the other sheet: its answer has to be given there.)"),
    btns: moves
      ? q.btns.map(b => {
          const x = { label: String(b.label || "OK"), fn: b.fn };
          if (b.arg !== undefined) x.arg = b.arg;
          if (["primary", "alt"].includes(b.cls)) x.cls = b.cls;
          return x;
        })
      : [{ label: "OK", fn: "none" }]
  };
}
function syncDeliver(o, findTab, me) {
  const rec = { rolls: 0, prompts: 0, by: new Map() };
  if (!o.rolls) return rec;
  const saw = (o.saw && o.saw[me.id]) | 0;
  const fresh = [];
  o.chars.forEach(ch => {
    const t = findTab(ch);
    if (!t) return;
    const s = ch.s || {},
      inc = Array.isArray(s.incoming) ? s.incoming : [],
      pr = Array.isArray(s.prompts) ? s.prompts : [];
    // what the sender has finished with goes, on a character this sheet doesn't answer for
    if (!t.ctl) {
      const listed = new Set(inc.concat(pr).map(q => q && q.id));
      const gone = q => !listed.has(q.id) && ((q.sent && q.sent <= saw) || q.via === o.from.id);
      t.incoming = (t.incoming || []).filter(q => !gone(q));
      t.prompts = (t.prompts || []).filter(q => !gone(q));
    }
    const take = (L, clean, list) =>
      L.forEach(q => {
        const c = clean(q);
        if (!c) return;
        const key = c.id + "@" + t.uid;
        if (syncGotHas(key) || (t[list] || []).some(x => x.id === c.id)) return;
        syncGotAdd(key);
        fresh.push({ t, list, c, n: Number(q.n) || 0 });
      });
    take(inc, syncCleanRoll, "incoming");
    take(pr, syncCleanPrompt, "prompts");
  });
  fresh
    .sort((a, b) => a.n - b.n)
    .forEach(({ t, list, c }) => {
      if (list === "incoming") {
        const A = tabOf(c.fromId) || importSender({ from: c.from, type: c.fromEnemy ? "Enemy" : "Heroine" }, t);
        c.fromId = TAB_ID(A);
        c.from = tabName(A);
        c.imported = 1;
        rec.rolls++;
      } else rec.prompts++;
      c.synced = 1;
      c.syncN = ENC.syncN = (ENC.syncN | 0) + 1;
      c.via = o.from.id;
      (t[list] = t[list] || []).push(c);
      rec.by.set(tabName(t), (rec.by.get(tabName(t)) | 0) + 1);
    });
  // effects on a roller: the same code-hash memory as a pasted code, so neither applies twice
  const seen = (ENC.importedIds = ENC.importedIds || []);
  (Array.isArray(o.fx) ? o.fx : []).forEach(f => {
    if (!f || !f.id || seen.includes(f.id) || typeof f.changes !== "object") return;
    const t = findTab({ uid: f.uid, name: f.name });
    if (!t) return;
    seen.push(f.id);
    if (seen.length > 200) seen.shift();
    // a character this state replaced already shows it
    if (!t.ctl && o.chars.some(ch => findTab(ch) === t)) return;
    const txt = applyFx(t, { from: f.from, changes: f.changes });
    t.log.unshift({ title: "Reactionary effects received", body: txt, turn: t.cur.turn, t: Date.now() });
  });
  // effects the other sheet has now seen need not be sent again
  if ((me.fx || []).length) me.fx = me.fx.filter(f => !(f.sent && f.sent <= saw));
  return rec;
}
// what a state changes on a character, for its Action Log
function syncSum(t) {
  const c = computeFor(t),
    hp = {};
  c.parts.forEach(p => (hp[p.n] = c.hpOf(p.n)));
  return {
    hp,
    res: { Mana: t.cur.mm, SP: t.cur.sp, AP: t.cur.ap, PP: t.cur.pp },
    status: (t.status || []).map(x => x.name),
    temps: (t.temps || []).map(x => x.name),
    bound: Object.keys(t.bound || {}).filter(p => t.bound[p]),
    pen: JSON.stringify(t.pen || {}),
    form: t.forms ? formName(t) : "",
    items: syncItemsHash(t),
    clothes: syncClothHash(t)
  };
}
function syncSumDiff(a, b) {
  const L = [];
  Object.keys(b.hp).forEach(p => {
    if (a.hp[p] !== b.hp[p]) L.push(p + " " + a.hp[p] + "→" + b.hp[p]);
  });
  Object.keys(b.res).forEach(k => {
    if (a.res[k] !== b.res[k]) L.push(k + " " + (a.res[k] | 0) + "→" + (b.res[k] | 0));
  });
  const lists = (x, y, tag) => {
    y.filter(n => !x.includes(n)).forEach(n => L.push("+" + n + tag));
    x.filter(n => !y.includes(n)).forEach(n => L.push("−" + n + tag));
  };
  lists(a.status, b.status, "");
  lists(a.temps, b.temps, "");
  lists(a.bound, b.bound, " Bound");
  if (a.pen !== b.pen) L.push("penetration changed");
  if (a.form !== b.form) L.push("State: " + a.form + "→" + b.form);
  if (a.items !== b.items) L.push("items changed");
  if (a.clothes !== b.clothes) L.push("clothing changed");
  return L;
}
async function stateApply(o, opts) {
  opts = opts || {};
  const me = syncSheet(true);
  const seen0 = me.seen[(o.from || {}).id];
  if (o.from && o.from.id && o.from.id !== me.id && (seen0 | 0) >= (o.from.seq | 0) && !opts.force) {
    const again = (seen0 | 0) === (o.from.seq | 0);
    const msg = again
      ? "This state (number " +
        o.from.seq +
        " from " +
        syncFromName(o) +
        ") has already been applied. Applying it again puts these characters back to how it left them."
      : "This state (number " +
        o.from.seq +
        " from " +
        syncFromName(o) +
        ") is older than one already applied from that sheet (number " +
        seen0 +
        "). Applying it would put things back to how they were then.";
    if (!(await dlg(msg, { ok: again ? "Apply again" : "Apply anyway", cancel: "Cancel" }))) return;
  }
  const snap = JSON.stringify({ tabs: TABS, enc: ENC, active: TAB_ID(ST) });
  const findTab = ch =>
    TABS.find(t => t.uid === ch.uid) ||
    (TABS.filter(t => t.id.name === ch.name).length === 1 ? TABS.find(t => t.id.name === ch.name) : null);
  // characters not open: from the Compendium (Open and apply), or imported first
  const missing = o.chars.filter(ch => !findTab(ch));
  if (missing.length && !opts.noMissing) {
    const all = loadAll(),
      slots = all.slots || {};
    const inComp = missing.map(ch => [
      ch,
      Object.keys(slots).find(n => slots[n].uid === ch.uid) ||
        Object.keys(slots).find(n => slots[n].id && slots[n].id.name === ch.name)
    ]);
    const found = inComp.filter(x => x[1]),
      none = inComp.filter(x => !x[1]);
    const msg = [
      found.length ? "Not open here, but in your Compendium:\n• " + found.map(x => x[0].name).join("\n• ") : "",
      none.length
        ? "Not in your Compendium:\n• " +
          none.map(x => x[0].name).join("\n• ") +
          "\nImport them (a .json, Text Sheet or PNG card), and this state is applied to them once they are open."
        : ""
    ]
      .filter(Boolean)
      .join("\n\n");
    const r = await dlg(msg, {
      ok: found.length ? "Open and apply" : "Apply the rest",
      cancel: "Skip them",
      alt: none.length ? "Import…" : undefined
    });
    if (r === true) found.forEach(x => syncOpenFromCompendium(x[1], x[0].uid));
    if (r === "alt") {
      found.forEach(x => syncOpenFromCompendium(x[1], x[0].uid));
      SYNC_PENDING = { o: Object.assign({}, o, { chars: none.map(x => x[0]), enc: null }) };
      importAnyFile();
    }
  }
  const done = [],
    kept = [],
    gone = [],
    warns = [],
    before = new Map(TABS.map(t => [t, syncSum(t)])),
    groups0 = JSON.stringify(ENC.groups || []);
  o.chars.forEach(ch => {
    const t = findTab(ch);
    if (!t) return gone.push(ch.name);
    if (t.ctl) return kept.push(t.id.name);
    const w = stateApplyChar(t, ch.s || {});
    if (w) warns.push(w);
    done.push(t.id.name);
  });
  if (o.enc && typeof o.enc === "object" && !opts.noEnc) {
    const ids = new Set(TABS.map(t => t.uid));
    const E2 = JSON.parse(JSON.stringify(o.enc));
    E2.groups = (E2.groups || [])
      .filter(g => g && Array.isArray(g.members))
      .map(g => Object.assign(g, { members: g.members.filter(m => ids.has(m)) }));
    // tabs this state doesn't place keep their own groups
    const placed = new Set([].concat(...E2.groups.map(g => g.members)));
    (ENC.groups || []).forEach(g => {
      const rest = g.members.filter(m => !placed.has(m));
      if (rest.length) E2.groups.push(Object.assign({}, g, { members: rest }));
    });
    ENC_LOCAL.forEach(k => {
      if (ENC[k] !== undefined) E2[k] = ENC[k];
    });
    ENC = E2;
    encNormalize();
  }
  const got = syncDeliver(o, findTab, me);
  {
    const stamp = "from " + syncFromName(o) + (o.from && o.from.seq ? " (state " + o.from.seq + ")" : ""),
      when = Date.now();
    const seenTabs = new Set();
    o.chars.forEach(ch => {
      const t = findTab(ch);
      if (!t || seenTabs.has(t)) return;
      seenTabs.add(t);
      const a = before.get(t),
        L = a ? syncSumDiff(a, syncSum(t)) : [],
        n = got.by.get(tabName(t)) | 0;
      if (n) L.push(n + (n === 1 ? " roll or prompt" : " rolls and prompts") + " received");
      t.log.unshift({
        title: t.ctl ? "State received (Controlled: state kept)" : "State applied",
        body: stamp + ": " + (L.length ? L.join(", ") : "no change"),
        turn: t.cur.turn,
        t: when
      });
    });
    if (o.enc && !opts.noEnc && JSON.stringify(ENC.groups || []) !== groups0)
      ST.log.unshift({ title: "Positions updated", body: stamp, turn: ST.cur.turn, t: when });
  }
  if (o.from && o.from.id && o.from.id !== me.id) {
    me.seen[o.from.id] = Math.max(me.seen[o.from.id] | 0, o.from.seq | 0);
    syncSheetSet(me);
  }
  if (SYNC_WALK && got.rolls + got.prompts) SYNC_WALK.total += got.rolls + got.prompts;
  commit();
  if (opts.quiet) return { done, kept, gone, got };
  const waiting = got.rolls + got.prompts;
  const msg = [
    "State from " +
      syncFromName(o) +
      " applied" +
      (done.length ? ": " + done.join(", ") : ": no characters") +
      (o.enc && !opts.noEnc ? "; encounter positions" : "") +
      ".",
    kept.length ? "Kept (Controlled here): " + kept.join(", ") + "." : "",
    gone.length ? "Not found here: " + gone.join(", ") + "." : "",
    warns.join("\n"),
    waiting
      ? [
          got.rolls ? got.rolls + (got.rolls === 1 ? " roll" : " rolls") : "",
          got.prompts ? got.prompts + (got.prompts === 1 ? " prompt" : " prompts") : ""
        ]
          .filter(Boolean)
          .join(" and ") +
        (waiting === 1 ? " is" : " are") +
        " waiting: " +
        [...got.by].map(([n, c]) => n + " (" + c + ")").join(", ") +
        "."
      : ""
  ]
    .filter(Boolean)
    .join("\n");
  const ans = await dlg(msg, waiting ? { ok: "Start", cancel: "Later", alt: "Undo" } : { ok: "OK", alt: "Undo" });
  if (ans === true && waiting) syncWalkStart();
  if (ans === "alt") {
    SYNC_WALK = null;
    const S = JSON.parse(snap);
    TABS.length = 0;
    S.tabs.forEach(t => TABS.push(t));
    ENC = S.enc;
    ST = TABS.find(t => TAB_ID(t) === S.active) || TABS[0];
    if (o.from && o.from.id && o.from.id !== me.id) {
      if (seen0 === undefined) delete me.seen[o.from.id];
      else me.seen[o.from.id] = seen0;
      syncSheetSet(me);
    }
    commit();
  }
  return { done, kept, gone, got };
}
// ---- the walkthrough: what a state delivered, in the order it happened. It guides and locks nothing; it follows a roll by its id if it moves
let SYNC_WALK = null;
function syncWaiting() {
  const L = [];
  TABS.forEach(t =>
    (t.incoming || []).concat(t.prompts || []).forEach(q => {
      if (q.synced && !(SYNC_WALK && SYNC_WALK.skip.has(q.id))) L.push({ t, q });
    })
  );
  return L.sort((a, b) => (a.q.syncN | 0) - (b.q.syncN | 0));
}
function syncWalkStart() {
  SYNC_WALK = { skip: new Set(), total: 0, at: "" };
  SYNC_WALK.total = syncWaiting().length;
  syncWalkStep(true);
}
// after every commit; force: go to the current item even if the player has moved to another tab
function syncWalkStep(force) {
  const W = SYNC_WALK;
  if (!W) return;
  const L = syncWaiting();
  if (!L.length) {
    SYNC_WALK = null;
    render();
    showToast("Nothing left waiting");
    return;
  }
  let cur = L.find(x => x.q.id === W.at);
  if (!cur) {
    // what it just resolved may have asked something here first (Counter Dodge …): that comes before moving on
    if (W.at && !force && (ST.prompts || []).some(p => !p.synced)) return;
    cur = L[0];
    W.at = cur.q.id;
    force = true;
  }
  if (force) {
    ST = cur.t;
    C = compute(ST);
    openSec(ST, "s2");
    render();
  }
  const el = document.querySelector('[data-id="' + cur.q.id + '"]'),
    card = el && el.closest(".prompt");
  if (card) {
    card.classList.add("walkon");
    if (force && card.scrollIntoView) card.scrollIntoView({ block: "center" });
  }
}
function syncWalkBar() {
  const n = syncWaiting().length;
  if (SYNC_WALK)
    return `<span class="walkbar">Waiting: ${Math.min(SYNC_WALK.total - n + 1, SYNC_WALK.total)} of ${SYNC_WALK.total} <button class="sm" data-a="syncWalkSkip" title="Leave this one for later and go to the next">Skip</button><button class="sm" data-a="syncWalkStop">Stop</button></span>`;
  return n
    ? `<button class="sm primary" data-a="syncWalkGo" title="Go through the rolls and prompts other sheets sent, in the order they happened">Waiting (${n})</button>`
    : "";
}
// a roller's effects from handling a delivered roll, for the next state (the code stays too: the same code hash keeps it from applying twice)
function syncFxQueue(A, from, changes, code) {
  const d = decCode(code);
  if (!d) return;
  const me = syncSheet(false);
  (me.fx = me.fx || []).push({ id: codeHash(d.key || ""), uid: TAB_ID(A), name: tabName(A), from, changes });
  if (me.fx.length > 50) me.fx.shift();
  syncSheetSet(me);
}
// after an import that followed a state's "Import…": the waiting characters get their part of it
function syncPending() {
  if (!SYNC_PENDING) return;
  const P = SYNC_PENDING;
  SYNC_PENDING = null;
  stateApply(P.o, { force: true, noMissing: true, noEnc: true });
}
async function applyStateText(t) {
  let o;
  try {
    o = await stateRead(t);
  } catch (e) {
    return note("Could not read that state: " + e.message);
  }
  if (!(await verNewerOk(verOf(o.ver)))) return;
  return stateApply(o);
}
// a state as the settings say: readable text, or the short code (Automation settings)
async function stateExport(list, withEnc) {
  const o = stateOf(list, withEnc);
  return SETTINGS.stateText !== false ? stateText(o) : stateCode(o);
}
// copying to the clipboard; where the browser won't, a box with the text selected
async function syncCopy(text, what) {
  if (await copyText(text)) return showToast(what + " copied (" + text.length + " characters)");
  const m = $("#modal");
  m.innerHTML = `<div class="box" role="dialog" aria-modal="true" style="max-width:720px"><h3 style="margin-top:0">${esc(what)}</h3><p class="small muted">Copy this and paste it into chat; the other sheets paste it in to catch up.</p><textarea id="syncOut" rows="10" readonly style="font-family:ui-monospace,Consolas,monospace;font-size:12px">${esc(text)}</textarea><div class="flex" style="margin-top:10px;justify-content:flex-end"><button class="primary" data-a="closeModal">Done</button></div></div>`;
  m.hidden = false;
  $("#syncOut").select();
}
// the Controlled tick for a character (Encounter & Positions; the top bar)
function ctlTick(st, label) {
  return `<label class="inline ctltick" title="Controlled here: this character keeps its own state when another sheet's is pasted in, but still receives rolls and prompts aimed at it. Its own waiting rolls stay on this sheet"><input type="checkbox" data-a="syncCtl" data-ev="change" data-id="${TAB_ID(st)}" ${st.ctl ? "checked" : ""}>${label || ""}</label>`;
}
const SYNC_ACT = {
  syncWalkGo() {
    syncWalkStart();
  },
  syncWalkSkip() {
    if (!SYNC_WALK) return;
    SYNC_WALK.skip.add(SYNC_WALK.at);
    SYNC_WALK.at = "";
    syncWalkStep(true);
  },
  syncWalkStop() {
    SYNC_WALK = null;
    render();
  },
  syncCtl(el) {
    const t = tabOf(el.dataset.id) || ST;
    t.ctl = !!el.checked;
    commit();
  },
  async syncExpChar() {
    syncCopy(await stateExport([ST], false), tabName(ST) + "'s state");
  },
  async syncExpEnc() {
    syncCopy(await stateExport(TABS, true), "Encounter state");
  },
  syncSet(el) {
    SETTINGS[el.dataset.k] = !!el.checked;
    persist();
  }
};
// after End Turn on this sheet: the encounter state to the clipboard, when Auto-copy is on
async function syncAfterEndTurn() {
  if (!SETTINGS.stateAuto) return;
  showToast(
    (await copyText(await stateExport(TABS, true)))
      ? "Encounter state copied: paste it into chat"
      : "Couldn't copy the encounter state"
  );
}
