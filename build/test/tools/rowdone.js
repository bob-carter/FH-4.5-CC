// node rowdone.js <map.json> <row names, | separated>: add empty source keys, delete the mapped claims' gap entries, drop the rows
const fs=require("fs");const M=JSON.parse(fs.readFileSync(process.argv[2]));const rows=(process.argv[3]||"").split("|").filter(Boolean);
let s=fs.readFileSync("build/test/rule-sources.json","utf8");const o=JSON.parse(s);const add=Object.keys(M).filter(k=>!(k in o));
if(add.length){const i=s.lastIndexOf("}");s=s.slice(0,i).replace(/\s*$/,"")+",\n"+add.map(id=>" "+JSON.stringify(id)+": []").join(",\n")+"\n}\n";JSON.parse(s);fs.writeFileSync("build/test/rule-sources.json",s);}
const all=require(process.cwd()+"/build/test/claims.js").check().all;let c=fs.readFileSync("build/test/claims.json","utf8");
for(const [id,L] of Object.entries(M)) for(const [sec,ls] of L) for(const l of ls){ const cl=all.find(x=>x.sec===sec&&x.line===l); if(!cl) throw "no claim "+sec+l; if(cl.s!=="gap") continue; const a=c.indexOf("  "+JSON.stringify(cl.key)+": {"); if(a<0) throw "key "+cl.key; const b=c.indexOf("\n  }",a); let e=b+4; if(c[e]===",") e++; c=c.slice(0,a)+c.slice(e+1); }
JSON.parse(c);fs.writeFileSync("build/test/claims.json",c);
let n=fs.readFileSync("build/test/report-notes.json","utf8");
for(const nm of rows){const x=n.indexOf('  [\n   '+JSON.stringify(nm)+',');if(x<0) throw "row "+nm;const y=n.indexOf("\n  ]",x)+4;if(n[y]===",") n=n.slice(0,x)+n.slice(y+2); else {const p=n.lastIndexOf(",",x);n=n.slice(0,p)+n.slice(y);}}
JSON.parse(n);fs.writeFileSync("build/test/report-notes.json",n);console.log("partial rows:",JSON.parse(n).partial.length);
