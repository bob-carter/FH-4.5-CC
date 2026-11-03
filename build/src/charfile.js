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
  const e = tsFind(list, s.trim());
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
  return "- " + nm + (c.layer === "Armor" ? "" : " | " + lay) + " | " + parts + (c.eq === false ? " {unequipped}" : "");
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
      c.parts.reduce((a, p) => a + hpNow(p.n), 0) +
      "/" +
      c.parts.reduce((a, p) => a + c.maxOf(p.n), 0)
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
  return importChars(JSON.stringify(parsed.st));
}
// Import…: a file of any kind, read by its content
function importAnyFile() {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = ".json,.txt,.png,application/json,text/plain,image/png";
  inp.onchange = () => {
    const f = inp.files[0];
    if (!f) return;
    if (f.size > IMPORT_MAX_BYTES) return note("Could not read that file: the file is over 20 MB");
    f.arrayBuffer().then(
      b => {
        const u = new Uint8Array(b);
        if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47 && typeof importPng === "function")
          return importPng(u);
        return importCharText(new TextDecoder().decode(u));
      },
      e => note("Could not read that file: " + e.message)
    );
  };
  inp.click();
}
const fileBase = st => (st.id.name || "character").replace(/[^\w-]+/g, "_");
const FILE_ACT = {
  importAny() {
    importAnyFile();
  },
  pasteSheet() {
    const m = $("#modal");
    m.innerHTML = `<div class="box" role="dialog" aria-modal="true" style="max-width:720px"><h3 style="margin-top:0">Paste a sheet</h3><p class="small muted">A Text Sheet, or a character's .json. It is imported like a file: saved to the Compendium, then you choose whether to open it.</p><textarea id="tsPaste" rows="18" style="font-family:ui-monospace,Consolas,monospace;font-size:12px"></textarea><div class="flex" style="margin-top:10px;justify-content:flex-end"><button data-a="closeModal">Cancel</button><button class="primary" id="tsPasteOk">Import</button></div></div>`;
    m.hidden = false;
    $("#tsPaste").focus();
    $("#tsPasteOk").onclick = () => {
      const t = $("#tsPaste").value;
      m.hidden = true;
      importCharText(t);
    };
  },
  copySheet() {
    const t = textSheet(ST);
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
      .then(
        () => log("Text Sheet copied", ""),
        () => {
          const ta = $("#rawOut");
          ta.select();
          document.execCommand("copy");
        }
      )
      .finally(() => commit());
  },
  dlSheet() {
    download(fileBase(ST) + ".txt", textSheet(ST), "text/plain");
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
  return cardWrite(await canvasPng(cv), JSON.stringify(Object.assign({ cc: APP.name + " v" + APP.version }, st)));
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
      downloadBytes(fileBase(ST) + ".png", await cardFor(ST), "image/png");
    } catch (e) {
      note("Could not make the card: " + e.message);
    }
  },
  async dlEncCard() {
    const t = await askText("A title for the encounter card (optional):", "");
    if (t === null) return;
    try {
      downloadBytes((t || "encounter").replace(/[^\w-]+/g, "_") + ".png", await encCardFor(t), "image/png");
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
    hp: c ? c.parts.reduce((a, p) => a + c.maxOf(p.n), 0) : 0,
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
    <div>HP ${c.parts.reduce((a, p) => a + c.maxOf(p.n), 0)} <span class="muted">(${c.parts.map(p => esc(p.n) + " " + c.maxOf(p.n)).join(", ")})</span> · MM ${c.stats.MM} · SP ${c.stats.SP} · AP ${c.stats.AP}</div>
    <div><b>Traits:</b> ${esc(cut(m.sum.traits, 40))}</div>
    <div><b>Characteristics:</b> ${esc(cut(st.chars.map(o => BYKEY[o.key] && BYKEY[o.key].n).filter(Boolean), 12))}</div>
  </div></div>`;
}
function compListHTML() {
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
      download(fileBase(s) + ".txt", textSheet(migrate(JSON.parse(JSON.stringify(s)))), "text/plain");
    else if (what === "json")
      download(
        fileBase(s) + ".json",
        JSON.stringify(Object.assign({ cc: APP.name + " v" + APP.version }, s), null, 1),
        "application/json"
      );
    else if (what === "png")
      try {
        downloadBytes(fileBase(s) + ".png", await cardFor(migrate(JSON.parse(JSON.stringify(s)))), "image/png");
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
