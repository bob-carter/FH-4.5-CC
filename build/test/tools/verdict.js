// node verdict.js rows.json VERSION → merges {name: [verdict, note]} (verdict ok / fixed / gap) into build/test/check-log.json
const fs=require("fs"); const P=require("path").join(__dirname,"..","check-log.json"); const L=JSON.parse(fs.readFileSync(P,"utf8"));
const rows=JSON.parse(fs.readFileSync(process.argv[2],"utf8")); const V=process.argv[3]||"0.4.20";
for(const [n,[verdict,note]] of Object.entries(rows)) L.entries[n]={v:V,verdict,note};
const lines=Object.entries(L.entries).map(([n,r])=>"    "+JSON.stringify(n)+": "+JSON.stringify(r));
fs.writeFileSync(P,"{\n  \"_about\": "+JSON.stringify(L._about)+",\n  \"entries\": {\n"+lines.join(",\n")+"\n  }\n}\n");
console.log(Object.keys(rows).length+" rows; "+Object.keys(L.entries).length+" in log");
