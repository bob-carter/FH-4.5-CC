// every gap claim grouped by its owner entry: kind, gap / built counts, distinct reasons. r: claims.js check()
const fs=require("fs"), path=require("path");
const FB={BodyCharacteristics:"Body",SoulCharacteristics:"Soul",MagicTraits:"Magic",PhysicalTraits:"Physical",Items:"Items",CursesandBlessings:"Curses",BaseMechanics:"Base"};
module.exports=r=>{ const O=JSON.parse(fs.readFileSync(path.join(__dirname,"..","..","last-owners.json"),"utf8")); const ent={};
for(const c of r.all){ const own=O.filter(o=>FB[o.f]===c.book&&c.line>=o.a&&c.line<=o.b&&o.kind!=="seal"); const o=own.sort((a,b)=>(a.b-a.a)-(b.b-b.a))[0];
  const k=o?o.n+"\t"+o.kind:"(section) "+c.book+": "+c.sec+"\t"+c.book; const e=ent[k]=ent[k]||{gap:0,built:0,text:0,why:{},lines:[]};
  if(c.s==="gap"){ e.gap++; const w=(c.st&&c.st.why||"").replace(/\s*\((Body|Soul|Items|Magic, Physical and Curses) read claim by claim[^)]*\)|\s*\(note-only scan[^)]*\)|\s*\(name guard[^)]*\)/g,""); e.why[w]=(e.why[w]||0)+1; e.lines.push(c.line); }
  else if(c.s==="built"||c.s==="checked") e.built++; else if(c.s==="text") e.text++; }
const L=Object.entries(ent).filter(([,e])=>e.gap).sort((a,b)=>b[1].gap-a[1].gap);
return L.map(([k,e])=>({n:k.split("\t")[0],kind:k.split("\t")[1],gap:e.gap,built:e.built,text:e.text,why:e.why})); };
