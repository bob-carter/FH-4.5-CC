// Rulebook reader: node build/rulebook.js → "Rulebook.html" in the project folder (git-ignored, not in the zips; the user's own copy)
// A light, searchable copy of the rules author's Google Doc for reading on a phone, built from the text the sheet imports
// (build/raw/<book>.norm.txt, see tools/gdoc-import.js). One file, no network: the seven books in the doc's order, a section list
// per book, and a search over every book (all words must appear; results by section, tap to jump there). Only the open book is
// drawn, and each section is skipped by the browser until it scrolls into view (content-visibility), which keeps it fast.
// Rebuild it after re-importing the doc.
const fs = require("fs"), path = require("path");
const RAW = path.join(__dirname, "raw"), OUT = path.join(__dirname, "..", "Rulebook.html");
const BOOKS = [
  ["Base Mechanics", "BaseMechanics"],
  ["Body Characteristics", "BodyCharacteristics"],
  ["Soul Characteristics", "SoulCharacteristics"],
  ["Items", "Items"],
  ["Magic Traits", "MagicTraits"],
  ["Physical Traits", "PhysicalTraits"],
  ["Curses & Blessings", "CursesandBlessings"]
];
// a heading: a short line, no sentence end, not a bullet or table row (the claims ledger's rule); a chapter heading is followed by
// "- Back To Table Of Contents"
const isHead = s => s.length < 45 && !/[.:|!?,]$/.test(s) && !/^- /.test(s) && !s.includes("|") && s !== "~~~~" && !/^=+$/.test(s) && !/^\d+$/.test(s);
const books = BOOKS.map(([name, file]) => {
  const L = fs.readFileSync(path.join(RAW, file + ".norm.txt"), "utf8").split(/\r?\n/).map(s => s.trim());
  const secs = [];
  let cur = { h: name, c: 0, t: [] };
  for (let i = 0; i < L.length; i++) {
    const s = L[i];
    if (!s || s === "- Back To Table Of Contents" || /^Skip To The Beginning/.test(s)) continue;
    const nx = L.slice(i + 1, i + 6).find(Boolean) || "";
    if (isHead(s)) {
      if (cur.t.length || cur.h !== name) secs.push(cur);
      cur = { h: s, c: nx === "- Back To Table Of Contents" ? 1 : 0, t: [] };
      continue;
    }
    cur.t.push(s);
  }
  secs.push(cur);
  // a heading with no text of its own followed by another heading stays as a heading (a group title)
  return { n: name, s: secs.map(x => [x.h, x.c, x.t]) };
});
const data = JSON.stringify(books).replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fallen Heroine 4.5 Rulebook</title>
<style>
:root{--bg:#f7f8fa;--card:#fff;--ink:#1d2330;--muted:#5d6678;--line:#dde2ea;--acc:#3b5bdb;--mark:#ffe066;--th:#eef1f6}
@media (prefers-color-scheme:dark){:root{--bg:#14171d;--card:#1b1f27;--ink:#e3e7ef;--muted:#98a2b5;--line:#2c323d;--acc:#8ea6ff;--mark:#7a5d00;--th:#232934}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header{position:sticky;top:0;z-index:5;background:var(--card);border-bottom:1px solid var(--line);padding:8px 16px}
.row{display:flex;gap:8px;align-items:center}
input,select,button{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;min-width:0}
input{flex:1}select{max-width:100%}button{cursor:pointer}
.row+.row{margin-top:6px}#sec{flex:1}
main{max-width:860px;margin:0 auto;padding:12px 16px 80px}
section{content-visibility:auto;contain-intrinsic-size:auto 400px;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:10px 0;overflow-wrap:break-word}
section h2{font-size:1.05rem;margin:0 0 6px;color:var(--acc)}section.ch h2{font-size:1.3rem}
p{margin:6px 0}ul{margin:6px 0;padding-left:20px}hr{border:0;border-top:1px dashed var(--line);margin:10px 0}
.tw{overflow-x:auto;margin:6px 0}table{border-collapse:collapse;font-size:.92rem;min-width:100%}
td{border:1px solid var(--line);padding:4px 6px;vertical-align:top;hyphens:auto}td:first-child{min-width:6.5em}tr.th td{background:var(--th);font-weight:600}
mark{background:var(--mark);color:inherit;border-radius:2px}
#res{max-width:860px;margin:0 auto;padding:4px 16px}
.hit{display:block;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin:8px 0;color:inherit;text-decoration:none}
.hit b{color:var(--acc)}.hit small{color:var(--muted);display:block}.muted{color:var(--muted);font-size:.9rem}
.flash{outline:2px solid var(--acc)}
#top{position:fixed;right:14px;bottom:14px;border-radius:50%;width:44px;height:44px;padding:0;background:var(--card)}
</style></head><body>
<header>
 <div class="row"><input id="q" type="search" placeholder="Search the rulebook" autocomplete="off" enterkeyhint="search"><button id="x" aria-label="Clear">✕</button></div>
 <div class="row"><select id="book"></select><select id="sec"></select></div>
</header>
<div id="res"></div>
<main id="doc"></main>
<button id="top" aria-label="Back to top">↑</button>
<script>
const B=${data};
const $=s=>document.querySelector(s), esc=s=>s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let cur=-1, words=[];
const hl=s=>{ let h=esc(s); for(const w of words){ if(!w) continue; h=h.replace(new RegExp("("+w.replace(/[.*+?^\${}()|[\\]\\\\]/g,"\\\\$&")+")","gi"),"<mark>$1</mark>"); } return h; };
function body(t){ let h="", tb=null, ul=null;
  const flush=()=>{ if(tb){ h+='<div class="tw"><table>'+tb.join("")+"</table></div>"; tb=null; } if(ul){ h+="<ul>"+ul.join("")+"</ul>"; ul=null; } };
  for(const s of t){
    if(s==="~~~~"){ flush(); h+="<hr>"; continue; }
    if(s.includes(" | ")||/^\\| /.test(s)){ if(ul) flush(); const c=s.replace(/^\\| ?/,"").split(" | "); const th=/^\\|/.test(s)||(!tb&&!/\\d/.test(s)&&c.length>1&&c.every(x=>x.length<30));
      (tb=tb||[]).push('<tr'+(th?' class="th"':'')+'>'+(/^\\|/.test(s)?"<td></td>":"")+c.map(x=>"<td>"+hl(x)+"</td>").join("")+"</tr>"); continue; }
    if(/^- /.test(s)){ if(tb) flush(); (ul=ul||[]).push("<li>"+hl(s.slice(2))+"</li>"); continue; }
    flush(); h+="<p>"+hl(s)+"</p>"; }
  flush(); return h; }
function openBook(i, si){
  if(i!==cur){ cur=i; const bk=B[i];
    $("#doc").innerHTML=bk.s.map((x,k)=>'<section id="s'+k+'"'+(x[1]?' class="ch"':"")+"><h2>"+hl(x[0])+"</h2>"+body(x[2])+"</section>").join("");
    $("#sec").innerHTML=bk.s.map((x,k)=>"<option value="+k+">"+(x[1]?"":"\\u00a0\\u00a0")+esc(x[0])+"</option>").join("");
    $("#book").value=i; }
  if(si!=null){ const el=document.getElementById("s"+si); if(el){ $("#sec").value=si; const y=el.getBoundingClientRect().top+scrollY-$("header").offsetHeight-6; scrollTo(0,y); el.classList.add("flash"); setTimeout(()=>el.classList.remove("flash"),1500); } }
  else scrollTo(0,0);
  try{ localStorage.setItem("rb",JSON.stringify([i,si||0])); }catch(e){}
}
// search: every word must appear in the section (heading or text); results by book and section, the first match as a snippet
const IDX=B.map(b=>b.s.map(x=>(x[0]+"\\n"+x[2].join("\\n")).toLowerCase()));
let tmr;
function search(){ const q=$("#q").value.trim().toLowerCase(); words=q.split(/\\s+/).filter(w=>w.length>1);
  if(!words.length){ $("#res").innerHTML=""; $("#doc").style.display=""; return; }
  const out=[]; let n=0;
  B.forEach((b,i)=>b.s.forEach((x,k)=>{ const t=IDX[i][k]; if(!words.every(w=>t.includes(w))) return; n++; if(out.length>=150) return;
    const line=x[2].find(s=>s.toLowerCase().includes(words[0]))||x[2][0]||"", p=line.toLowerCase().indexOf(words[0]), a=Math.max(0,p-60);
    out.push('<a class="hit" href="#" data-b="'+i+'" data-k="'+k+'"><small>'+esc(b.n)+"</small><b>"+hl(x[0])+"</b><div>"+(a?"… ":"")+hl(line.slice(a,a+220))+(line.length>a+220?" …":"")+"</div></a>"); }));
  $("#res").innerHTML='<p class="muted">'+n+" section"+(n===1?"":"s")+(n>150?" (first 150 shown)":"")+"</p>"+out.join("");
  $("#doc").style.display="none"; cur=-1; }
$("#q").addEventListener("input",()=>{ clearTimeout(tmr); tmr=setTimeout(search,250); });
$("#q").addEventListener("keydown",e=>{ if(e.key==="Enter"){ clearTimeout(tmr); search(); e.target.blur(); } });
$("#x").onclick=()=>{ $("#q").value=""; words=[]; search(); openBook(+$("#book").value||0); };
$("#res").addEventListener("click",e=>{ const a=e.target.closest(".hit"); if(!a) return; e.preventDefault(); $("#res").innerHTML=""; $("#doc").style.display=""; openBook(+a.dataset.b,+a.dataset.k); });
$("#book").innerHTML=B.map((b,i)=>"<option value="+i+">"+esc(b.n)+"</option>").join("");
$("#book").onchange=e=>{ words=[]; $("#q").value=""; $("#res").innerHTML=""; $("#doc").style.display=""; openBook(+e.target.value); };
$("#sec").onchange=e=>openBook(cur,+e.target.value);
$("#top").onclick=()=>scrollTo(0,0);
// the section list follows the section at the top of the screen
let raf=0; addEventListener("scroll",()=>{ if(raf) return; raf=requestAnimationFrame(()=>{ raf=0; const el=document.elementFromPoint(innerWidth/2,$("header").offsetHeight+12), sec=el&&el.closest("section"); if(sec){ const k=+sec.id.slice(1); if($("#sec").value!=k){ $("#sec").value=k; try{ localStorage.setItem("rb",JSON.stringify([cur,k])); }catch(e){} } } }); },{passive:true});
let start=[0,0]; try{ start=JSON.parse(localStorage.getItem("rb"))||start; }catch(e){}
openBook(start[0]||0,start[1]||null);
</script></body></html>`;
fs.writeFileSync(OUT, html);
console.log("wrote " + OUT + ": " + books.map(b => b.n + " " + b.s.length).join(", ") + " sections, " + Math.round(html.length / 1024) + " KB");
