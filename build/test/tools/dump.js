// node dump.js <n> <out>: the next n queued entries' claims (not checked/skip) and their REG blocks
const fs=require("fs"),path=require("path");process.chdir(process.argv[4]||".");
const q=require(path.resolve("build/test/entry-queue.json"));const L=q.entries.filter(e=>!e.done).slice(0,+process.argv[2]);
const all=require(path.resolve("build/test/claims.js")).check().all;
const files=[];const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(x=>{const p=path.join(d,x.name);if(x.isDirectory()){if(x.name!=="data")walk(p);}else if(p.endsWith(".js"))files.push(p)});walk("build/src");
const src=files.map(f=>[f,fs.readFileSync(f,"utf8")]);
let o="";for(const e of L){o+="\n=== "+e.e+" ("+e.b+")\n";all.filter(c=>c.sec===e.e).forEach(c=>o+="  "+c.book+" L"+c.line+" ["+c.s+"] "+(c.checks||[]).join(",")+" :: "+c.text+"\n");
 for(const [f,t] of src){const i=t.indexOf('REG("'+e.e+'"');if(i<0)continue;const j=t.indexOf("\n});",i);o+="  -- "+f+"\n"+t.slice(i,j+4).split("\n").map(l=>"  | "+l).join("\n")+"\n";}}
fs.writeFileSync(process.argv[3],o);console.log(L.length+" entries, "+o.length+" chars");
