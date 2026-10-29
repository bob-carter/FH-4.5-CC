// Writes hand-sample results into build/test/sample-built.json: node build/test/tools/sample-record.js results.json
// results.json: {"<n>": ["pass" | "fail" | "flavour" | "ruling", "why"], …}
const fs=require("fs"), path=require("path"); const F=path.join(__dirname,"..","sample-built.json");
const S=JSON.parse(fs.readFileSync(F,"utf8")), R=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
for(const [n,[r,why]] of Object.entries(R)){ const c=S.find(c=>c.n===+n); if(!c) throw new Error("no claim "+n); c.result=r; c.why=why||""; }
fs.writeFileSync(F,JSON.stringify(S,null,1)+"\n");
const by={}; S.filter(c=>c.result).forEach(c=>by[c.result]=(by[c.result]||0)+1); console.log(by);
