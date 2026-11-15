// The hand sample's results into the ledger: passes are quoted under the rules check "sample.hand" (rule-sources.json), so they
// count as checked; failures become gaps with the reason. "read" (looked right in the code, not run) and "ruling" stay built.
//   node build/test/tools/sample-apply.js [sample file] [check id]   (default: sample-built.json, sample.hand)
const fs=require("fs"), path=require("path"); const T=path.join(__dirname,"..");
const C=require("../claims.js"), RS=require("../rule-sources.js");
const FILE=process.argv[2]||"sample-built.json", ID=process.argv[3]||"sample.hand"; const S=JSON.parse(fs.readFileSync(path.join(T,FILE),"utf8")), src=JSON.parse(fs.readFileSync(path.join(T,"rule-sources.json"),"utf8")), led=JSON.parse(fs.readFileSync(path.join(T,"claims.json"),"utf8"));
const all=C.check().all, byKey=Object.fromEntries(all.map(c=>[c.key,c]));
const pos={}; for(const b of [...new Set(all.map(c=>c.book))]){ const t=RS.bookText(b); let from=0; all.filter(c=>c.book===b).forEach(c=>{ const f=RS.flat(c.text), i=t.indexOf(f,from); if(i>=0){ from=i+f.length; pos[c.key]=i; } }); }
const L={}; const lines=b=>L[b]??=fs.readFileSync(path.join(T,"..","raw",RS.BOOKS[b]+".norm.txt"),"utf8").split(/\r?\n/).map(s=>s.trim());
const isHead=s=>s&&s.length<45&&!/[.:|]$/.test(s)&&!/^- /.test(s)&&!s.includes("|")&&s!=="~~~~";
// the claim's own text, or the nearest heading before it " … " the text when the text is also written earlier
const quote=c=>{ const f=RS.flat(c.text), at=pos[c.key]; const S1=RS.spans(c.book,f); if(S1.length&&S1[0][0]===at) return f;
  const Ls=lines(c.book); for(let j=c.line-2,n=0;j>=0&&n<40;j--){ if(!isHead(Ls[j])) continue; n++; const q=RS.flat(Ls[j])+" … "+f, S2=RS.spans(c.book,q); if(S2.length&&S2[S2.length-1][0]===at) return q; } return null; };
const quotes=[], miss=[]; let gaps=0;
for(const s of S.filter(s=>!s.spare)){ const c=byKey[s.key]; if(!c){ miss.push(s.n+" (claim gone)"); continue; }
  if(s.result==="pass"){ const q=quote(c); if(q) quotes.push({b:c.book,q}); else miss.push(s.n); }
  if(s.result==="skip"||s.result==="flavour") continue; if(s.result==="fail"){ led.claims[s.key]={s:"gap",why:({"sample.hand":"hand sample 2026-10-29","sample.short":"short-line sample 2026-10-29","sample.p1":"Phase 1 sample 2026-11-15"}[ID]||ID)+": "+s.why}; gaps++; } }
src[ID]=quotes; fs.writeFileSync(path.join(T,"rule-sources.json"),JSON.stringify(src,null,1)+"\n"); fs.writeFileSync(path.join(T,"claims.json"),JSON.stringify(led,null,1)+"\n");
console.log(quotes.length+" passes quoted under "+ID+", "+gaps+" gaps"+(miss.length?", not pinned: "+miss.join(", "):""));
