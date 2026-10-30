// node build/test/tools/toplevel.js <src file> [minLines]: the file's top-level statements that span many lines (start-end, kind, name)
const fs = require("fs"), acorn = require("acorn");
const [f, min] = process.argv.slice(2);
const ast = acorn.parse(fs.readFileSync(f, "utf8"), { ecmaVersion: "latest", locations: true, allowReturnOutsideFunction: true });
for (const s of ast.body) { const n = s.loc.end.line - s.loc.start.line + 1; if (n < (+min || 150)) continue;
  const name = s.id ? s.id.name : s.declarations ? s.declarations.map(d => d.id.name).join(",") : s.expression && s.expression.callee ? (s.expression.callee.name || "") + "(" + ((s.expression.arguments[0] || {}).value || "") + ")" : s.type;
  console.log(s.loc.start.line + "-" + s.loc.end.line, n, s.type, name); }
console.log("statements:", ast.body.length, "lines:", ast.loc ? ast.loc.end.line : "");
