// every gap claim grouped by its owner entry: kind, gap / built counts, distinct reasons
const fs=require("fs"), R=process.cwd(); const {check}=require(R+"/build/test/claims.js"); const O=require(R+"/build/test/last-owners.json");
const FB={BodyCharacteristics:"Body",SoulCharacteristics:"Soul",MagicTraits:"Magic",PhysicalTraits:"Physical",Items:"Items",CursesandBlessings:"Curses",BaseMechanics:"Base"};
const r=check(); const ent={};
for(const c of r.all){ const own=O.filter(o=>FB[o.f]===c.book&&c.line>=o.a&&c.line<=o.b&&o.kind!=="seal"); const o=own.sort((a,b)=>(a.b-a.a)-(b.b-b.a))[0];
  const k=o?o.n+"\t"+o.kind:"(section) "+c.book+": "+c.sec+"\t"+c.book; const e=ent[k]=ent[k]||{gap:0,built:0,text:0,why:{},lines:[]};
  if(c.s==="gap"){ e.gap++; const w=(c.st&&c.st.why||"").replace(/\s*\((Body|Soul|Items|Magic, Physical and Curses) read claim by claim[^)]*\)|\s*\(note-only scan[^)]*\)|\s*\(name guard[^)]*\)/g,""); e.why[w]=(e.why[w]||0)+1; e.lines.push(c.line); }
  else if(c.s==="built"||c.s==="checked") e.built++; else if(c.s==="text") e.text++; }
const L=Object.entries(ent).filter(([,e])=>e.gap).sort((a,b)=>b[1].gap-a[1].gap);
fs.writeFileSync(__dirname+"/gaps-by-entry.json",JSON.stringify(L.map(([k,e])=>({n:k.split("\t")[0],kind:k.split("\t")[1],gap:e.gap,built:e.built,text:e.text,why:e.why})),null,1));
console.log(L.length+" entries with gaps, "+L.reduce((a,[,e])=>a+e.gap,0)+" gaps");
for(const [k,e] of L) console.log(e.gap+"\t"+e.built+"\t"+k.replace("\t"," | ")+"\t"+Object.entries(e.why).map(([w,n])=>n+"× "+w.slice(0,200)).join(" ¦ ").slice(0,420));
