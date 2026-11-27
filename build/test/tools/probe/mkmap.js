// node build/test/tools/probe/mkmap.js <spec.js> <out-map.json> <prefix, e.g. v54>: build the quote map from a spec {id: [[book, line], …]}
// (book-aware: it reads each claim's section), listing ids without a spec, spec ids without a check, and lines that aren't "built".
// The map itself has no book: after quote-gen, always run claim-diff.js (book-aware) — quote-gen can quote the same line number in another book.
const spec=require(require("path").resolve(process.argv[2])); const all=require(process.cwd()+"/build/test/claims.js").check().all; const fs=require("fs"); const pre=process.argv[4];
const t=fs.readFileSync("build/test/rules.js","utf8"); const ids=[...new Set([...t.matchAll(new RegExp('(?:rule|eq)\\("('+pre+'\\.[^"]+)"',"g"))].map(m=>m[1]))];
const out={}, bad=[]; for(const id of ids){ const L=spec[id]; if(!L){ bad.push("nospec "+id); continue; } const by={}; for(const [b,l] of L){ const c=all.find(x=>x.book===b&&x.line===l); if(!c){bad.push("noclaim "+b+l);continue;} if(c.s!=="built") bad.push("status "+c.s+" "+b+l); (by[c.sec]=by[c.sec]||[]).push(l); } out[id]=Object.entries(by); }
for(const k of Object.keys(spec)) if(spec[k]&&!ids.includes(k)) bad.push("noRule "+k); fs.writeFileSync(process.argv[3],JSON.stringify(out)); console.log(ids.length+" checks", bad.join("\n"));
