// State schema check (refactor plan B2): every field the sheet keeps in a character's `cur` (st.cur.*, ST.cur.*, t.cur.* …) is
// declared in build/test/state-cur.json with its lifetime, so a new field can't appear unnoticed and a field's clearing is written down.
//   lifetime  "saved"   kept with the character (save files, tabs) until something changes it
//             "battle"  set during a battle; cleared when the battle ends (a battleEnd slot or bcBattleEnd / moreBattleEnd)
//             "turn"    a per-turn tracker; cleared at End Turn (turnStart slots, endTurn) or when the next turn starts
//             "rest"    cleared by a Short / Long Rest
//             "scratch" a value one action leaves for the next and deletes itself (better as a module variable: see note)
//   default   the value newState() gives it (only the 13 fields newState sets have one; the rest start missing)
//   cleared   where the code deletes or resets it (found by the scan: enclosing slot / function names), for reading only
//   note      why, in words (hand-written; optional)
// The scan reads the sheet's code with acorn: `<x>.cur.<field>` and `<x>.cur["field"]` (C.cd.cur, the computed CD total, is not state).
// A few places index cur with a variable over a fixed key list (actions.js delta / startBattle, rollio.js fxDiff); their keys are
// declared fields too.
//   node build/test/state.js            → summary: fields by lifetime, undeclared fields, declared fields no code uses
//   node build/test/state.js --list     → every field with its lifetime, files and clearing places
//   node build/test/state.js --init     → (re)derive state-cur.json's lifetimes from the scan, keeping hand-written notes and lifetimes
// build.js calls check(): it stops on a field the code uses that state-cur.json doesn't declare.
const fs = require("fs"), path = require("path");
const SCHEMA = path.join(__dirname, "state-cur.json");
let acorn, walk;
try { acorn = require("acorn"); walk = require("acorn-walk"); } catch (e) { acorn = null; }
const { appFiles } = require("./overrides.js");
const LIFETIMES = ["saved", "battle", "turn", "rest", "scratch"];

// the names of the functions around a node: declarations, methods / properties holding a function, variables holding one
function fnNames(anc) {
  const out = [];
  for (let i = anc.length - 1; i >= 0; i--) { const a = anc[i], p = anc[i - 1];
    if (a.type === "FunctionDeclaration" && a.id) out.push(a.id.name);
    else if ((a.type === "FunctionExpression" || a.type === "ArrowFunctionExpression") && p) {
      if ((p.type === "Property" || p.type === "MethodDefinition") && p.key) out.push(p.key.name || p.key.value);
      else if (p.type === "VariableDeclarator" && p.id.type === "Identifier") out.push(p.id.name);
      else if (p.type === "AssignmentExpression" && p.left.type === "Identifier") out.push(p.left.name);
      else if (p.type === "CallExpression" && p.callee.type === "Identifier" && p.callee.name === "REG") {}
    }
    if (a.type === "Property" && a.key && a.value && a.value.type === "ObjectExpression" && /^(always|aura)$/.test(a.key.name || a.key.value)) out.push(a.key.name || a.key.value);
    if (a.type === "CallExpression" && a.callee.type === "Identifier" && a.callee.name === "REG" && a.arguments[0] && a.arguments[0].type === "Literal") out.push("REG " + a.arguments[0].value);
  }
  return out;
}
function scan(files) {
  if (!acorn) return null;
  const opts = { ecmaVersion: "latest", sourceType: "script", locations: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true };
  const F = {}, dynamic = [];
  const at = (name) => (F[name] = F[name] || { files: new Set(), writes: 0, reads: 0, clears: new Set(), regs: new Set() });
  for (const [f, src] of files) {
    const ast = acorn.parse(src, opts);
    // binding paths in strings: data-bind="cur.mm", num("cur.hair", …) write the field through the UI
    const strUse = (s, line) => { for (const m of String(s).matchAll(/(?:^|["'\s.])cur\.([A-Za-z_$][\w$]*)/g)) { const r = at(m[1]); r.files.add(f); r.binds = (r.binds || 0) + 1; } };
    walk.simple(ast, { Literal(n) { if (typeof n.value === "string") strUse(n.value); }, TemplateElement(n) { strUse(n.value.cooked); } });
    walk.ancestor(ast, { MemberExpression(n, _, anc) {
      const o = n.object;
      if (!(o.type === "MemberExpression" && !o.computed && o.property.name === "cur")) return;
      if (o.object.type === "MemberExpression" && !o.object.computed && o.object.property.name === "cd") return;   // C.cd.cur
      let name = null;
      if (!n.computed) name = n.property.name; else if (n.property.type === "Literal" && typeof n.property.value === "string") name = n.property.value;
      if (!name) { dynamic.push(f + ":" + n.loc.start.line); return; }
      const r = at(name); r.files.add(f);
      const p = anc[anc.length - 2];
      const isWrite = p && ((p.type === "AssignmentExpression" && p.left === n) || (p.type === "UpdateExpression") || (p.type === "UnaryExpression" && p.operator === "delete"));
      if (isWrite) { r.writes++;
        const isClear = p.type === "UnaryExpression" || (p.type === "AssignmentExpression" && p.operator === "=" && (
          (p.right.type === "Literal" && (p.right.value === 0 || p.right.value === false || p.right.value === null || p.right.value === "")) ||
          (p.right.type === "ObjectExpression" && !p.right.properties.length) || (p.right.type === "ArrayExpression" && !p.right.elements.length) ||
          (p.right.type === "Identifier" && p.right.name === "undefined")));
        if (isClear) { const names = fnNames(anc); const where = names.find(x => /battleEnd|BattleEnd|turnStart|TurnStart|endTurn|EndTurn|^rest$|Rest|startBattle|newState|migrate/.test(x)) || names[0] || "(top level)"; r.clears.add(where); }
      } else r.reads++;
      const reg = fnNames(anc).find(x => x.startsWith("REG ")); if (reg) r.regs.add(reg.slice(4));
    } });
  }
  return { fields: F, dynamic };
}
// a first lifetime from where the scan saw it cleared: End Turn / turn start, then battle start / end, then Rests; cleared only
// by the action that used it: scratch; never cleared: saved
function guess(r) {
  const c = [...r.clears];
  if (c.some(x => /turnStart|TurnStart|endTurn|EndTurn/.test(x))) return "turn";
  if (c.some(x => /battleEnd|BattleEnd|endBattle|startBattle|battleStart/.test(x))) return "battle";
  if (c.some(x => /^rest$|Rest/.test(x))) return "rest";
  if (c.some(x => !/newState|migrate/.test(x))) return "scratch";
  return "saved";
}
function load() { try { return JSON.parse(fs.readFileSync(SCHEMA, "utf8")); } catch (e) { return { fields: {} }; } }
function check(files) {
  const S = scan(files || appFiles()); if (!S) return { skipped: true };
  const D = load().fields || {};
  const used = Object.keys(S.fields).sort();
  const undeclared = used.filter(k => !D[k]), unused = Object.keys(D).filter(k => !S.fields[k]);
  const badLife = Object.entries(D).filter(([, v]) => !LIFETIMES.includes(v.lifetime)).map(([k]) => k);
  const by = {}; Object.values(D).forEach(v => by[v.lifetime] = (by[v.lifetime] || 0) + 1);
  return { scan: S, declared: D, used, undeclared, unused, badLife, by };
}
module.exports = { scan, check, LIFETIMES };
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === "--init") {
    const S = scan(appFiles()), old = load(), D = old.fields || {}, out = {};
    // cleared through a key list the scan can't follow: ["sexHit", "hit1000", "orgBattle", "forcedPP"].forEach(k => delete ST.cur[k]) in startBattle
    // and the resource pools, which turns and rests refill rather than clear
    const HAND = { sexHit: "battle", hit1000: "battle", orgBattle: "battle", forcedPP: "battle", mm: "saved", sp: "saved", pp: "saved", ap: "saved", hair: "saved", acc: "saved" };
    const NS = { mm: 1000, sp: 20, ap: 2, pp: 0, corrAdj: 0, corrSpent: 0, hair: 0, acc: 0, turn: 1, sensThisTurn: 0, cdLostBattle: 0, inBattle: false, henshinUsed: false };
    for (const k of Object.keys(NS)) S.fields[k] = S.fields[k] || { files: new Set(), clears: new Set(), regs: new Set() };   // newState's own, used or not
    for (const k of Object.keys(S.fields).sort((x, y) => x.localeCompare(y))) { const r = S.fields[k], o = D[k] || {};
      out[k] = { lifetime: o.lifetime || HAND[k] || guess(r), ...(k in NS ? { default: NS[k] } : {}), cleared: [...r.clears].sort(), ...(o.note ? { note: o.note } : {}) }; }
    fs.writeFileSync(SCHEMA, JSON.stringify({ "//": "Fields of a character's cur state (refactor plan B2). Read by build/test/state.js; edit lifetime and note by hand, --init refreshes the cleared lists.", fields: out }, null, 1) + "\n");
    console.log("wrote state-cur.json: " + Object.keys(out).length + " fields");
  } else {
    const r = check(); if (r.skipped) { console.log("acorn isn't installed (npm i -D acorn acorn-walk)"); process.exit(1); }
    console.log(r.used.length + " cur fields in the code; declared by lifetime: " + Object.entries(r.by).map(([k, v]) => v + " " + k).join(", ") +
      (r.undeclared.length ? "\n  undeclared: " + r.undeclared.join(", ") : "") + (r.unused.length ? "\n  declared, no code uses them: " + r.unused.join(", ") : "") +
      (r.badLife.length ? "\n  unknown lifetime: " + r.badLife.join(", ") : "") + "\n  computed-key sites: " + r.scan.dynamic.join(", "));
    if (a[0] === "--list") for (const k of r.used) { const f = r.scan.fields[k], d = r.declared[k] || {};
      console.log("  " + k.padEnd(22) + (d.lifetime || "?").padEnd(8) + [...f.files].join(", ") + (f.clears.size ? "  cleared: " + [...f.clears].join(", ") : "") + (f.regs.size ? "  records: " + [...f.regs].slice(0, 4).join(", ") + (f.regs.size > 4 ? " …" : "") : "")); }
    if (r.undeclared.length || r.badLife.length) process.exitCode = 1;
  }
}
