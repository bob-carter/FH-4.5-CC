const fs=require("fs");const L=require(process.cwd()+"/build/test/last-rules.json");const blk=fs.readFileSync(process.argv[2],"utf8");
for(const x of L.filter(x=>!x.pass&&x.id.startsWith(process.argv[3]))){ const i=blk.indexOf('rule("'+x.id+'"'); const j=blk.indexOf("const N=",i); const k=blk.indexOf("];",j); let miss;
 try{ const N=JSON.parse(blk.slice(j+8,k+1)); const g=JSON.parse(x.got); miss=Array.isArray(g)?N.filter((n,q)=>!g[q]):x.got; }catch(e){ miss=x.got; }
 console.log(x.id,"|",(x.rule.match(/\(([^)]*)\)$/)||[])[1],"|",JSON.stringify(miss).slice(0,220)); }
