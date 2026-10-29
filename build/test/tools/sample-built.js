// A stratified random sample of "built" claims (implemented, no rules check yet) for checking by hand on the sheet.
// Pool (2026-10-29, user): built prose claims and the table rows the row checker couldn't read (rows-expect.json has the rows it
// did read); flavour left out: appearance descriptions, the paper sheet's layout notes, and any claim marked flavour since.
// Split over the books by pool size. The draw is ordered: a claim found to be flavour while checking is marked flavour in
// claims.json and the next one of the same book takes its place (the file lists 30% spares, "spare": true).
//   node build/test/tools/sample-built.js [n] [seed]  → writes build/test/sample-built.json
const fs=require("fs"), path=require("path");
const C=require("../claims.js");
const n=+(process.argv[2]||100), seed=+(process.argv[3]||20261030);
let s=seed>>>0; const rnd=()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; };
const read=new Set(JSON.parse(fs.readFileSync(path.join(__dirname,"..","rows-expect.json"),"utf8")).map(e=>e.key));
const FLAV=c=>/Most Common Appearance|Description/i.test(c.sec)||/^(When creating their Character Sheet|It should look like this)/i.test(c.text)||c.text.length<25;
const pool=C.check().all.filter(c=>c.s==="built"&&!read.has(c.key)&&!FLAV(c));
const pick=(L,k)=>{ const a=L.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a.slice(0,k); };
const books=[...new Set(pool.map(c=>c.book))], q=books.map(b=>[b,pool.filter(c=>c.book===b).length*n/pool.length]);
const k=q.map(([b,x])=>[b,Math.floor(x),x-Math.floor(x)]); let left=n-k.reduce((t,x)=>t+x[1],0); k.slice().sort((a,b)=>b[2]-a[2]).forEach(x=>{ if(left>0){ x[1]++; left--; } });
const out=[]; for(const [b,m] of k){ const spare=Math.ceil(m*0.3); pick(pool.filter(c=>c.book===b),m+spare).forEach((c,i)=>out.push({n:out.length+1,book:c.book,spare:i>=m,kind:c.text.includes("|")?"row":"prose",sec:c.sec,line:c.line,key:c.key,text:c.text,where:(c.st||{}).where||"",result:null})); }
fs.writeFileSync(path.join(__dirname,"..","sample-built.json"),JSON.stringify(out,null,1)+"\n");
const by={}; out.filter(c=>!c.spare).forEach(c=>by[c.book]=(by[c.book]||0)+1); console.log(pool.length+" in the pool; "+out.filter(c=>!c.spare).length+" drawn + "+out.filter(c=>c.spare).length+" spares → build/test/sample-built.json",by);
