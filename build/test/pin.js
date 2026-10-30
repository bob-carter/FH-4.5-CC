// Pinning a checked claim's quote to its own place in the book (shared by rows.js, lists.js and limits.js --apply).
// A quote is found by its first match (rule-sources.js spans), so a line written more than once ("- Legless", "Team | +1",
// "Lasts 3 Turns.") needs company: the matched lines just above it in its own list or table, the nearest heading in front
// ("~~~~ Name" first: an entry's own heading after the separator), or the matched lines after it. A candidate that also covers
// another claim not being checked would mark that one checked too, so it is skipped.
//   const P=pinner(all, MATCH, linesOf); P.quote(claim) → the quote, or null
const RS=require("./rule-sources.js");
const flat=RS.flat;
function pinner(all,MATCH,linesOf){
  const pos={}; for(const b of [...new Set(all.map(c=>c.book))]){ const t=RS.bookText(b); let from=0; all.filter(c=>c.book===b).forEach(c=>{ const f=flat(c.text), i=t.indexOf(f,from); if(i>=0){ from=i+f.length; pos[c.key]=i; } }); }
  const HEADS={}; const heads=b=>HEADS[b]??=new Set(linesOf(b).filter(s=>s&&s.length<45&&!/[.:|]$/.test(s)&&!/^- /.test(s)&&!s.includes("|")&&s!=="~~~~"&&!/^=+$/.test(s)));
  const byLine={}; all.forEach(c=>byLine[c.book+"|"+c.line]=c);
  const clash=(c,q)=>RS.spans(c.book,q).some(([a,z])=>all.some(d=>d!==c&&d.book===c.book&&pos[d.key]!=null&&pos[d.key]<z&&pos[d.key]+flat(d.text).length>a&&!MATCH.has(d.key)));
  // the matched list items / table rows next to a line, walking one way until something that isn't one (an unmatched one is stepped over)
  const near=(c,L,dir)=>{ const out=[]; for(let j=c.line-1+dir;j>=0&&j<L.length;j+=dir){ const s=L[j]; if(!s) continue; const d=(/^- /.test(s)||s.includes("|"))&&byLine[c.book+"|"+(j+1)]; if(!d) break; if(MATCH.has(d.key)) out.push(flat(s)); } return out; };
  function quote(c){ const at=pos[c.key]; if(at==null) return null; const f=flat(c.text); const S=RS.spans(c.book,f); if(S.length&&S[0][0]===at&&!clash(c,f)) return f;
    const L=linesOf(c.book), H=heads(c.book), last=q=>{ const S2=RS.spans(c.book,q); return S2.length&&S2[S2.length-1][0]===at&&!clash(c,q); };
    const prev=near(c,L,-1);
    for(let k=0;k<=prev.length;k++){ const chain=prev.slice(0,k).reverse().concat([f]).join(" … "); if(k&&last(chain)) return chain;
      for(let j=c.line-2,n=0;j>=0&&n<40;j--){ const s=L[j]; if(!s||!H.has(s)) continue; n++; for(const hd of ["~~~~ "+flat(s),flat(s)]){ const q=hd+" … "+chain; if(last(q)) return q; } } }
    const next=near(c,L,1);
    for(let k=1;k<=next.length;k++){ const q=[f].concat(next.slice(0,k)).join(" … "), S3=RS.spans(c.book,q); if(S3.length&&S3[0][0]===at&&!clash(c,q)) return q; }
    return null; }
  return {quote,pos}; }
module.exports={pinner};
