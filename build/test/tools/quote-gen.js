// node build/test/tools/quote-gen.js build/test <map.json>: writes rule-sources.json quotes for checks that already have a key there.
// map.json: {"<check id>": [["<section>", [<claim lines>]], ...]}. A claim is quoted alone when that lands in its own section; otherwise
// it is anchored ("<earlier claim> … <claim>") on another claim of the same check and section. Then run the coverage check in CLAIM-CHECK-PLAN.md.
const fs=require("fs"),path=require("path");const T=path.resolve(process.argv[2]);const RS=require(path.join(T,"rule-sources.js"));const all=require(path.join(T,"claims.js")).check().all;
const r=(a,b)=>{const o=[];for(let x=a;x<=b;x++)o.push(x);return o;};
const M=JSON.parse(fs.readFileSync(process.argv[3],"utf8"));
// claim positions, as claims.js quoted() computes them
const pos={};for(const b of [...new Set(all.map(c=>c.book))]){ const t=RS.bookText(b); let from=0; all.filter(c=>c.book===b).forEach(c=>{ const f=RS.flat(c.text), i=t.indexOf(f,from); if(i>=0) from=i+f.length; pos[c.key]=[i,i+f.length]; }); }
const secRange=(b,sec)=>{ const L=all.filter(c=>c.book===b&&c.sec===sec).map(c=>pos[c.key]).filter(p=>p[0]>=0); return [Math.min(...L.map(p=>p[0])),Math.max(...L.map(p=>p[1]))]; };
const out={},bad=[];
for(const [id,L] of Object.entries(M)){ out[id]=[]; const W=new Set(L.flatMap(([s2,ls])=>ls.map(l=>s2+"|"+l))); for(const [sec,lines] of L) for(const ln of lines){ const c=all.find(c=>c.sec===sec&&c.line===ln&&c.s!=="skip"); if(!c){bad.push(id+" "+sec+" "+ln);continue;}
  const [a,z]=secRange(c.book,sec); const inSec=q=>{ const sp=RS.spans(c.book,q); return sp.length&&sp.every(([x,y])=>x>=a&&y<=z)&&sp.some(([x,y])=>x<=pos[c.key][0]&&y>=pos[c.key][1]); };
  let q=c.text; if(!inSec(q)){ const anchors=all.filter(y=>y.book===c.book&&y.sec===sec&&y.line<ln&&y.text.length>=6&&W.has(y.sec+"|"+y.line)); let ok=false; for(const an of anchors.reverse()){ const qq=an.text+" … "+c.text; if(inSec(qq)){ q=qq; ok=true; break; } } if(!ok){ for(const an of all.filter(y=>y.book===c.book&&y.sec===sec&&y.line>ln&&y.text.length>=6&&W.has(y.sec+"|"+y.line))){ const qq=c.text+" … "+an.text; if(inSec(qq)){ q=qq; ok=true; break; } } } if(!ok){ bad.push("no anchor "+id+" "+sec+" "+ln); continue; } }
  out[id].push({b:c.book,q}); } }
console.log(bad.join("\n")||"all in their sections");
let t=fs.readFileSync(path.join(T,"rule-sources.json"),"utf8");const o=JSON.parse(t);
for(const [id,v] of Object.entries(out)){ const old=" "+JSON.stringify(id)+": "+JSON.stringify(o[id],null,1).split("\n").join("\n "); if(!t.includes(old)) throw "fmt "+id; t=t.replace(old," "+JSON.stringify(id)+": "+JSON.stringify(v,null,1).split("\n").join("\n ")); }
JSON.parse(t);fs.writeFileSync(path.join(T,"rule-sources.json"),t);
