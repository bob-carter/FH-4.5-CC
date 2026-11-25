// node dropsrc.js <prefix>: remove rule-sources.json keys starting with prefix (and keep the file's format)
const fs=require("fs");const f="build/test/rule-sources.json";let t=fs.readFileSync(f,"utf8");const o=JSON.parse(t);const p=process.argv[2];let n=0;
for(const k of Object.keys(o)){ if(!k.startsWith(p)) continue; const start=t.indexOf(" "+JSON.stringify(k)+": "); if(start<0) throw "fmt "+k; let end=start+(" "+JSON.stringify(k)+": ").length; const val=JSON.stringify(o[k],null,1).split("\n").join("\n "); if(!t.startsWith(val,end)) throw "val "+k; end+=val.length; if(t[end]===",") { t=t.slice(0,start)+t.slice(end+2); } else { const c=t.lastIndexOf(",",start); t=t.slice(0,c)+t.slice(end); } n++; }
JSON.parse(t);fs.writeFileSync(f,t);console.log("dropped",n);
