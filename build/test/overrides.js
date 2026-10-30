// Override guard (refactor plan A2): counts places that replace a top-level function of the sheet by assigning to its name,
// e.g. { const mh=manaHave; manaHave=function(st){ … mh.apply(this,arguments) … }; }. What runs then depends on file order
// and is invisible where the function is defined; new behaviour belongs in a registry slot (reg/core.js) instead.
// The count may go down but never up: build.js calls check() and stops if it rose. Reads the code with acorn (a parse,
// so formatting doesn't change the count); an assignment to a name a surrounding function or block declares isn't counted.
//   node build/test/overrides.js           → print the count by function
//   node build/test/overrides.js --list    → also list every override (file:line)
// When the count drops, the baseline (overrides-baseline.json) is lowered to match automatically.
const fs = require("fs"), path = require("path");
const BASE = path.join(__dirname, "overrides-baseline.json");
let acorn, walk;
try { acorn = require("acorn"); walk = require("acorn-walk"); } catch (e) { acorn = null; }

const FN = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
// names a scope node declares itself (params, var / let / const / function / class, catch parameter), not nested functions'
function declares(node, name) {
  const ids = [];
  const pat = p => { if (!p) return; if (p.type === "Identifier") ids.push(p.name); else if (p.type === "AssignmentPattern") pat(p.left); else if (p.type === "RestElement") pat(p.argument); else if (p.type === "ArrayPattern") p.elements.forEach(pat); else if (p.type === "ObjectPattern") p.properties.forEach(q => pat(q.type === "RestElement" ? q.argument : q.value)); };
  if (FN.has(node.type)) node.params.forEach(pat);
  if (node.type === "CatchClause") pat(node.param);
  const body = FN.has(node.type) ? node.body : node;
  const visit = n => { if (!n || typeof n.type !== "string") return;
    if (n.type === "VariableDeclaration") n.declarations.forEach(d => pat(d.id));
    if ((n.type === "FunctionDeclaration" || n.type === "ClassDeclaration") && n.id) ids.push(n.id.name);
    if (n !== body && (FN.has(n.type) || n.type === "ClassDeclaration")) return;
    for (const k in n) { if (k === "type" || k === "loc") continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && typeof x.type === "string" && visit(x)); else if (v && typeof v.type === "string") visit(v); } };
  if (body && FN.has(node.type) && body.type !== "BlockStatement") return ids.includes(name);
  visit(body);
  return ids.includes(name);
}
function scan(files) {
  if (!acorn) return null;
  const opts = { ecmaVersion: "latest", sourceType: "script", locations: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true };
  const asts = files.map(([f, src]) => [f, acorn.parse(src, opts)]);
  const top = new Set();
  for (const [, ast] of asts) for (const s of ast.body) if (s.type === "FunctionDeclaration") top.add(s.id.name);
  const out = [];
  for (const [f, ast] of asts) walk.ancestor(ast, { AssignmentExpression(n, _, anc) {
    if (n.left.type !== "Identifier" || !top.has(n.left.name)) return;
    for (let i = anc.length - 2; i > 0; i--) { const a = anc[i]; if ((FN.has(a.type) || a.type === "BlockStatement" || a.type === "CatchClause") && declares(a, n.left.name)) return; }
    out.push({ file: f, line: n.loc.start.line, name: n.left.name }); } });
  return out;
}
function check(files) {
  const L = scan(files); if (!L) return { skipped: true };
  const n = L.length; let B = {}; try { B = JSON.parse(fs.readFileSync(BASE, "utf8")); } catch (e) {}
  const base = B.count ?? null;
  if (base == null || n < base) fs.writeFileSync(BASE, JSON.stringify({ count: base == null ? n : Math.min(n, base), updated: new Date().toISOString().slice(0, 10) }, null, 1) + "\n");
  return { count: n, baseline: base == null ? n : base, rose: base != null && n > base, list: L };
}
// the sheet's code files, in build.js's order (read from build.js so the two can't drift apart)
function appFiles() {
  const b = fs.readFileSync(path.join(__dirname, "..", "build.js"), "utf8"), m = b.match(/const app=\[([^\]]+)\]/);
  return JSON.parse("[" + m[1] + "]").map(f => [f, fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8")]);
}
module.exports = { scan, check, appFiles };
if (require.main === module) {
  const r = check(appFiles()); if (r.skipped) { console.log("acorn isn't installed (npm i -D acorn acorn-walk)"); process.exit(1); }
  const by = {}; r.list.forEach(x => by[x.name] = (by[x.name] || 0) + 1);
  console.log(r.count + " overrides (baseline " + r.baseline + "):\n  " + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + " ×" + v).join(", "));
  if (process.argv.includes("--list")) console.log(r.list.map(x => "  " + x.file + ":" + x.line + "  " + x.name).join("\n"));
}
