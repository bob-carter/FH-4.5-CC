// plan.js <root> <vNew> <vOld> "title; partial table N rows" "- **vNew (date).** text"
const fs=require("fs"),[,,root,V,PV,t,line]=process.argv,p=root+"/PARTIAL-BUILDOUT-PLAN.md";let s=fs.readFileSync(p,"utf8");
const a=`after v${PV}): start here`,b=`**State.** Last commit: v${PV} (`;
if(s.split(a).length!==2||s.split(b).length!==2){console.log("✕ plan.js: anchors not found");process.exit(1);}
s=s.replace(a,()=>`after v${V}): start here`).replace(b,()=>`**State.** Last commit: v${V} (${t}). Before it: v${PV} (`).replace(/\n*$/,"\n")+line+"\n";fs.writeFileSync(p,s);
