// Source audit (the rulebook as the single source of truth, step 1): every line of the rulebook text the importer works from
// (build/raw/<book>.norm.txt) must be read into the sheet or be on the reviewed list, source-skips.json.
//   unread   a block of lines no entry, preset, Custom template, modification or Goetia seal took in (a book's opening, a group's
//            opening text, a rule between two entries …): listed by its first line
//   heading  a line that reads as the heading of something (a short line, then a meta line: "Active |", "Passive |",
//            "Equipped To:", "Protects:" …) where nothing the importer read starts: an entry or preset the sheet doesn't have, or
//            an option inside an entry's text ("in": the entry whose text holds it)
// Each finding has a key: "<book>|<kind>|<its first line>" (text, not a line number, so it survives rulebook edits). The list gives
// each key {s, why}: s "skip" (nothing to read: a book's contents, a heading, an option the entry's own text covers …) or "gap"
// (rule text the sheet doesn't have yet: counted in the build output until it is read in). build.js calls check() and stops
// when a finding isn't on the list; a listed key whose text is gone from the rulebook is reported as stale.
//   node build/test/source-audit.js          → the last build's findings that aren't reviewed, and the open gaps
//   node build/test/source-audit.js --todo   → the unreviewed findings as JSON to fill in, with the lines that follow each
const fs=require("fs"), path=require("path");
const SKIPS=path.join(__dirname,"source-skips.json"), LAST=path.join(__dirname,"last-source-audit.json");
const META=/^(Active|Passive|Neutral Action|Heroine|Villain|Enemy Only|Corruption Stage|Requires|Cost:|Equipped To:|Protects:|Total Max CD:|Unique \|)/;
const keyText=s=>s.replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g," ").trim().slice(0,90);
// files: {book: lines[]}, read: {book: Uint8Array of lines read}, heads: {book: Map line → name of what starts there}
function findings(files,read,heads){ const out=[];
  for(const [f,L0] of Object.entries(files)){ const L=L0.map(l=>l.trim()), R=read[f]||new Uint8Array(L.length), H=heads[f]||new Map();
    const after=i=>L.slice(i+1,i+12).filter(l=>l&&l!=="~~~~").slice(0,3).map(l=>l.slice(0,100));
    const inside=i=>{ if(!R[i]) return ""; for(let j=i-1;j>=0;j--){ if(!R[j]) return ""; if(H.has(j)) return H.get(j); } return ""; };
    // unread blocks: runs of non-empty unread lines, split at "~~~~"
    let blk=null; const close=()=>{ if(blk){ out.push(blk); blk=null; } };
    L.forEach((l,i)=>{ if(R[i]||l==="~~~~"){ close(); return; } if(!l) return; if(!blk) blk={file:f,kind:"unread",line:i+1,text:l,n:0,next:after(i)}; blk.n++; }); close();
    // headings nothing starts at (not table rows "Name | value", clothing variants "[ With Chest ] | …", Goetia "Authority:")
    const next=i=>{ for(let j=i+1;j<L.length&&j<i+4;j++) if(L[j]) return L[j]; return ""; };
    const blockAt=new Set(out.filter(x=>x.file===f).map(x=>x.line-1));
    L.forEach((l,i)=>{ if(H.has(i)||blockAt.has(i)||!l||l.length>70||/[.!?:,;)]$/.test(l)||/^(- |\||\[|\d|~|Authority:)/.test(l)||/ \| /.test(l)||META.test(l)) return;
      if(META.test(next(i))) out.push({file:f,kind:"heading",line:i+1,text:l,n:1,in:inside(i),next:after(i)}); }); }
  out.forEach(x=>x.key=x.file+"|"+x.kind+"|"+keyText(x.text)); return out; }
function load(){ try{ return JSON.parse(fs.readFileSync(SKIPS,"utf8")); }catch(e){ return {}; } }
function check(files,read,heads){ const F=findings(files,read,heads), S=load(), keys=new Set(F.map(x=>x.key));
  const open=F.filter(x=>!S[x.key]), gaps=F.filter(x=>S[x.key]&&S[x.key].s==="gap"), stale=Object.keys(S).filter(k=>!keys.has(k));
  fs.writeFileSync(LAST,JSON.stringify({findings:F},null,1)+"\n"); return {all:F,open,gaps,stale}; }
module.exports={findings,check};
if(require.main===module){ const F=JSON.parse(fs.readFileSync(LAST,"utf8")).findings, S=load(), open=F.filter(x=>!S[x.key]);
  if(process.argv.includes("--todo")){ const o={}; open.forEach(x=>o[x.key]={s:"TODO",why:"",line:x.line,n:x.n,in:x.in||undefined,next:x.next}); console.log(JSON.stringify(o,null,1)); }
  else { console.log(F.length+" findings: "+(F.length-open.length)+" reviewed, "+open.length+" not reviewed");
    open.forEach(x=>console.log("  "+x.file.padEnd(20)+x.kind.padEnd(8)+String(x.line).padStart(5)+"  ("+x.n+") "+x.text.slice(0,80)+(x.in?"  [in "+x.in+"]":"")));
    const G=F.filter(x=>S[x.key]&&S[x.key].s==="gap"); if(G.length){ console.log(G.length+" gaps (rule text the sheet doesn't have yet):"); G.forEach(x=>console.log("  "+x.file.padEnd(20)+String(x.line).padStart(5)+"  "+x.text.slice(0,50).padEnd(52)+S[x.key].why)); } } }
