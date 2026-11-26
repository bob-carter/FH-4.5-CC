// validate hand quotes: each found, and the claims each spans (with their current status)
const fs=require("fs"),RS=require(process.cwd()+"/build/test/rule-sources.js"),all=require(process.cwd()+"/build/test/claims.js").check().all;
const H=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
const pos={}; for(const b of [...new Set(all.map(c=>c.book))]){ const t=RS.bookText(b); let from=0; all.filter(c=>c.book===b).forEach(c=>{ const f=RS.flat(c.text), i=t.indexOf(f,from); if(i>=0) from=i+f.length; pos[c.key]=[i,i+f.length]; }); }
for(const [id,L] of Object.entries(H)) for(const x of L){ const sp=RS.spans(x.b,x.q); if(!sp.length){ console.log("NOT FOUND",id,x.q.slice(0,80)); continue; }
  const cl=all.filter(c=>c.book===x.b&&pos[c.key]&&sp.some(([a,z])=>pos[c.key][0]<z&&pos[c.key][1]>a)); console.log(id,"→",cl.map(c=>c.line+":"+c.s).join(" ")); }
