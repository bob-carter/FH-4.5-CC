// node build/test/tools/probe/putq.js <hand.json>: replace each key's whole array in rule-sources.json (bracket-matched from the key's own "[", so a one-line [] is safe)
const fs=require("fs"),f="build/test/rule-sources.json"; let t=fs.readFileSync(f,"utf8"); const H=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
for(const [k,v] of Object.entries(H)){ const i=t.indexOf(JSON.stringify(k)+":"); if(i<0) throw "no key "+k; const a=t.indexOf("[",i); let d=0,j=a,inS=false; for(;j<t.length;j++){ const c=t[j]; if(inS){ if(c==="\\"){j++;continue;} if(c==='"') inS=false; continue; } if(c==='"') inS=true; else if(c==="[") d++; else if(c==="]"){ d--; if(d===0) break; } }
  t=t.slice(0,a)+JSON.stringify(v,null,1).replace(/\n/g,"\n ")+t.slice(j+1); }
JSON.parse(t); fs.writeFileSync(f,t); console.log("ok");
