// node build/test/tools/probe/rl.js <block.js> <new.js>: replace (by rule id) or append check lines in a block file; a line "-id" deletes that check
const fs=require("fs"); const [b,n]=process.argv.slice(2); let L=fs.readFileSync(b,"utf8").split("\n"); const id=l=>(l.match(/rule\("([^"]+)"/)||[])[1];
for(const l of fs.readFileSync(n,"utf8").split("\n").filter(x=>x.trim())){ if(/^-/.test(l.trim())){ const k=l.trim().slice(1); L=L.filter(x=>id(x)!==k); continue; } const k=id(l); const i=L.findIndex(x=>id(x)===k); if(i>=0) L[i]=l; else { let j=L.length; while(j>0&&!L[j-1].trim()) j--; L.splice(j,0,l); } }
fs.writeFileSync(b,L.join("\n"));
