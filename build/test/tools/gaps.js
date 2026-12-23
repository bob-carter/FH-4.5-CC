// REMAINING-GAPS.md, written by every build (test/gap-docs.js): what is still missing, entry by entry. From the partial table
// (report-notes.json), the claims ledger's gaps, and the unimplemented-entries report (entries with no behaviour, boosts not built)
// r: claims.js check(); D: report.js build().D; name, asOf: the title
const BOOKS=["Body","Soul","Physical","Magic","Items","Curses","Base"], NAME={Body:"Body Characteristics",Soul:"Soul Characteristics",Physical:"Physical Traits",Magic:"Magic Traits",Items:"Items",Curses:"Blessings and Curses",Base:"Base Mechanics"};
module.exports=(r,D,name,asOf)=>{ const L=require("./gap-priorities/gapdump.js")(r), {rows:R}=require("./gap-priorities/classify.js")(L), book={}; L.forEach((e,i)=>book[e.n]=R[i].book);
  const grouped=items=>{ const g={}; items.forEach(([n,t,b])=>(g[b]=g[b]||[]).push([n,t])); return BOOKS.concat(Object.keys(g).filter(b=>!BOOKS.includes(b))).filter(b=>g[b]).map(b=>"\n### "+(NAME[b]||b)+" ("+g[b].length+")\n\n"+g[b].sort((a,c)=>a[0].localeCompare(c[0])).map(([n,t])=>"- **"+n+"**: "+t).join("\n")).join("\n"); };
  const names=n=>n.replace(/ \([^)]*\)$/,"").split(" / ").concat(n);
  const part=D.partial.map(([n,,m])=>[n,m,book[names(n).find(x=>book[x])]||"Other"]);
  const known=new Set(D.partial.flatMap(p=>names(p[0])).concat(D.rows.map(x=>x.n)));
  const other=L.filter(e=>!known.has(e.n)).map(e=>[e.n.replace(/^\(section\) \w+: /,"Section: "),Object.entries(e.why).map(([w,n])=>w.replace(/\s+/g," ")+(n>1?" ("+n+" claims)":"")).join(" · "),book[e.n]]);
  const blk={}; D.blocks.forEach(b=>blk[b.k]=b.name); const rows={}; D.rows.forEach(x=>(rows[x.blk]=rows[x.blk]||[]).push(x));
  const md=["# "+name+": remaining gaps","","Written by every build, as of "+asOf+". "+part.length+" entries in the partial table, "+other.length+" more entries and sections with gaps, "+D.rows.length+" entries with no behaviour, "+D.boosts.length+" boosts not built. The rulebook lines behind them are in CLAIMS-GAPS.md.","",
    "## 1. The partial table: built, with a piece missing ("+part.length+")",grouped(part),"","## 2. Other entries and sections with gaps ("+other.length+")",grouped(other),"","## 3. No behaviour ("+D.rows.length+")"];
  Object.keys(rows).sort((a,b)=>rows[b].length-rows[a].length).forEach(k=>{ md.push("\n### "+(blk[k]||k)+" ("+rows[k].length+")\n"); rows[k].sort((a,b)=>a.n.localeCompare(b.n)).forEach(x=>md.push("- **"+x.n+"** ("+x.b+(x.g?" · "+x.g:"")+"): "+x.p)); });
  md.push("","## 4. Boosts not built ("+D.boosts.length+")","",...D.boosts.map(b=>"- **"+b.n+"** (boost from "+b.s+"; base: "+b.base+"): "+b.t));
  return md.join("\n")+"\n"; };
