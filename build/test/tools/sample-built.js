// A stratified random sample of "built" claims (implemented, no rules check yet) for checking by hand on the sheet.
// 70 prose claims (rules, conditions: where the 2026-10-29 sample of 20 found most failures) and 30 table rows, each split over
// the books by how many built claims the book has. Seeded, so the same ledger gives the same sample.
//   node build/test/tools/sample-built.js [n] [seed]  → writes build/test/sample-built.json
const fs=require("fs"), path=require("path");
const C=require("../claims.js");
const n=+(process.argv[2]||100), seed=+(process.argv[3]||20261029);
let s=seed>>>0; const rnd=()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; };
const built=C.check().all.filter(c=>c.s==="built"&&c.text.length>=25);
const pick=(L,k)=>{ const a=L.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a.slice(0,k); };
const out=[];
for(const [kind,share] of [["prose",0.7],["row",0.3]]){ const L=built.filter(c=>(kind==="row")===c.text.includes("|")), want=Math.round(n*share);
  const books=[...new Set(L.map(c=>c.book))], q=books.map(b=>[b,L.filter(c=>c.book===b).length*want/L.length]);
  const k=q.map(([b,x])=>[b,Math.floor(x),x-Math.floor(x)]); let left=want-k.reduce((t,x)=>t+x[1],0);
  k.slice().sort((a,b)=>b[2]-a[2]).forEach(x=>{ if(left>0){ x[1]++; left--; } });
  for(const [b,m] of k) pick(L.filter(c=>c.book===b),m).forEach(c=>out.push({n:out.length+1,kind,book:c.book,sec:c.sec,line:c.line,key:c.key,text:c.text,where:(c.st||{}).where||""})); }
fs.writeFileSync(path.join(__dirname,"..","sample-built.json"),JSON.stringify(out,null,1)+"\n");
console.log(out.length+" claims → build/test/sample-built.json"); const by={}; out.forEach(c=>by[c.book+" "+c.kind]=(by[c.book+" "+c.kind]||0)+1); console.log(by);
