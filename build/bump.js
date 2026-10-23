// Version bump: node build/bump.js [--minor|--major] "What changed" "Another change"
// Semantic versioning (major.minor.patch): bumps the patch number by default and records the notes in the changelog. Rebuild afterwards.
const fs=require("fs"), path=require("path");
const F=path.join(__dirname,"version.json");
const V=JSON.parse(fs.readFileSync(F,"utf8"));
const args=process.argv.slice(2);
const level=args.includes("--major")?0:args.includes("--minor")?1:2;
const notes=args.filter(a=>a&&!/^--(major|minor)$/.test(a));
if(!notes.length){ console.error('Usage: node build/bump.js [--minor|--major] "change 1" ["change 2" ...]'); process.exit(1); }
const p=String(V.version).split(".").map(n=>parseInt(n,10)||0); while(p.length<3) p.push(0);
p[level]++; for(let i=level+1;i<3;i++) p[i]=0;
V.version=p.join(".");
V.changelog.unshift({v:V.version,date:new Date().toISOString().slice(0,10),notes});
fs.writeFileSync(F,JSON.stringify(V,null,2)+"\n");
console.log(V.name+" → v"+V.version);
