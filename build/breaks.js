// Line breaks for the shown rule text. The Google Doc puts some text in boxes (one-cell tables: Energy Blast's Casting Modes, every
// Blessing and Curse) and the import (tools/gdoc-import.js) joins a box's paragraphs into one. The older PDF extracts
// (raw/*.layout.txt) still have the breaks: a long paragraph is matched with them word by word, and broken where they break.
// Only spaces become line breaks (and "- " is put before a list item); no word is changed, and the text the checks quote (raw/*.norm.txt) stays as it is.
const fs=require("fs"),path=require("path");
const RAW=path.join(__dirname,"raw"), cache={};
const word=w=>w.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9%+']/g,"");
const BULLET=/^[-•●○▪*]\s+/, WIDTH=84;   // a PDF line is about this wide: one whose next word would still have fitted was ended on purpose
// the PDF's words: [word, 0 | 1 a new line starts here | 2 a list item starts here], and where each word stands
function pdfWords(file){
  if(cache[file]!==undefined) return cache[file];
  const f=path.join(RAW,file+".layout.txt"); if(!fs.existsSync(f)) return cache[file]=null;
  const W=[], at=new Map(); let prev=null, blank=true, page=false;
  for(const raw of fs.readFileSync(f,"utf8").replace(/\r/g,"").split("\n")){
    const t=raw.trim(); if(!t){ blank=true; continue; } if(/^=== PAGE|^\d+$/.test(t)){ page=true; continue; }
    const ws=t.replace(BULLET,"").split(/\s+/).filter(word); if(!ws.length) continue;
    const ends=prev!==null&&(prev.trimEnd().length+1+ws[0].length<WIDTH||(blank&&(!page||/[.!?:)]$/.test(prev.trim()))));
    ws.forEach((w,i)=>W.push([word(w),i?0:BULLET.test(t)?2:ends?1:0])); prev=raw; blank=false; page=false;
  }
  W.forEach(([w],i)=>(at.get(w)||at.set(w,[]).get(w)).push(i));
  return cache[file]={W,at};
}
const isHead=s=>s.length<60&&!/[.!?]$/.test(s);
function breakLine(S,p){
  if(p.length<150||BULLET.test(p)) return p;
  const toks=p.split(" "), ws=toks.map(word), real=ws.map((w,i)=>i).filter(i=>ws[i]), cuts=[];
  for(let r=1;r<real.length;r++){
    const before=real.slice(Math.max(0,r-3),r).map(j=>ws[j]), after=real.slice(r,r+3).map(j=>ws[j]); if(before.length+after.length<4) continue;
    const kinds=(S.at.get(after[0])||[]).filter(q=>after.every((w,k)=>S.W[q+k]&&S.W[q+k][0]===w)&&before.every((w,k)=>S.W[q-before.length+k]&&S.W[q-before.length+k][0]===w)).map(q=>S.W[q][1]);
    const kind=Math.max(0,...kinds); if(kind) cuts.push([real[r],kind]);
  }
  const parts=cuts.concat([[toks.length,0]]).map(([to],n)=>({s:toks.slice(n?cuts[n-1][0]:0,to).join(" "),item:n>0&&cuts[n-1][1]===2}));
  if(parts.length<3||!parts.some(x=>isHead(x.s))) return p;   // an ordinary paragraph
  return parts.map((x,i)=>(i?(x.item&&parts[i-1].item)||(isHead(parts[i-1].s)&&!parts[i-1].item)?"\n":"\n\n":"")+(x.item?"- ":"")+x.s).join("");
}
// a Blessing's or Curse's own labels stand on their own lines, where the PDF's wording differs too
const LABEL="Description|Activation|Forced Activation Effects?|Effects?|(?:Blessing|Curse) Trait";
const labels=p=>p.replace(new RegExp("(^|[.)!?] |\\n)("+LABEL+")[ \\n]+(?=[^a-z\\s])","g"),(m,a,l)=>(a?a.trimEnd()+"\n\n":"")+l+"\n")
  .replace(/[ \n]+((?:Blessing|Curse) Trait)[ \n]+(?=[^\n]{1,60}?\s+(?:Blessing|Curse) Counterpart\s)/,"\n\n$1\n")
  .replace(/[ \n]+((?:Blessing|Curse) Counterpart)[ \n]+(?=[^\n]{1,40}$)/,"\n\n$1\n").replace(/\n{3,}/g,"\n\n");
module.exports=(text,file)=>{
  const S=pdfWords(file); if(!S) return text;
  const t=text.split("\n").map(p=>breakLine(S,p)).join("\n");
  return file==="CursesandBlessings"&&/^Description\s/.test(text)?labels(t):t;
};
