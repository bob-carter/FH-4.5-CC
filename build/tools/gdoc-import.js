// Rule text from the Google Doc (the rules author's living rulebook) instead of the PDF extracts.
//   node build/tools/gdoc-import.js              → downloads the doc's HTML export (about 70 MB with its images; a minute or two)
//   node build/tools/gdoc-import.js <file.html>  → the same from an export saved by hand (File → Download → Web page, the .html inside)
// The HTML is turned into plain text in the format build.js reads: one blank line between paragraphs, "- " list items, table rows as
// "cell | cell", "~~~~" between entries. That text is kept as build/raw/gdoc/rulebook.txt (the source of record) and split into the six
// books at their tables of contents; Base Mechanics (everything before the Body book) goes to BaseMechanics.norm.txt.
// Rebuild afterwards (node build/build.js): its warnings list entries whose heading wasn't found.
const fs=require("fs"), path=require("path"), https=require("https");
const RAW=path.join(__dirname,"..","raw"), OUT=path.join(RAW,"gdoc");
const DOC_ID="1rzu_bKwJCISiIQ2dZ130WgTCeXrTQlEp190v9d8jKLI";
function get(url,n=0){ return new Promise((ok,no)=>https.get(url,{headers:{"User-Agent":"Mozilla/5.0"},timeout:300000},r=>{ if(r.statusCode>=300&&r.statusCode<400&&r.headers.location&&n<5){ r.resume(); return get(r.headers.location,n+1).then(ok,no); }
  if(r.statusCode!==200) return no(new Error("HTTP "+r.statusCode+" (is the doc shared as \"anyone with the link\"?)")); const b=[]; r.on("data",c=>b.push(c)); r.on("end",()=>ok(Buffer.concat(b).toString("utf8"))); }).on("timeout",function(){ this.destroy(new Error("download timed out")); }).on("error",no)); }

// ---- HTML export → text
const ENT={nbsp:" ",amp:"&",lt:"<",gt:">",quot:"\"",apos:"'",rsquo:"’",lsquo:"‘",rdquo:"”",ldquo:"“",ndash:"–",mdash:"—",hellip:"…",divide:"÷",times:"×",frac14:"¼",frac12:"½",frac34:"¾",
  ge:"≥",le:"≤",ne:"≠",plusmn:"±",minus:"−",deg:"°",middot:"·",bull:"•",rarr:"→",larr:"←",harr:"↔",uarr:"↑",darr:"↓",trade:"™",copy:"©",reg:"®",sup1:"¹",sup2:"²",sup3:"³",infin:"∞",
  eacute:"é",egrave:"è",ecirc:"ê",aacute:"á",agrave:"à",acirc:"â",iacute:"í",oacute:"ó",ouml:"ö",uuml:"ü",auml:"ä",ntilde:"ñ",ccedil:"ç",szlig:"ß",Eacute:"É",Ouml:"Ö",Uuml:"Ü",
  hearts:"♥",sect:"§",para:"¶",laquo:"«",raquo:"»",iexcl:"¡",iquest:"¿"};
const UNKNOWN=new Set();   // entities not in ENT: reported after the import
const decode=s=>s.replace(/&(#x?[0-9a-f]+|\w+);/gi,(m,k)=>k[0]==="#"?String.fromCodePoint(k[1]==="x"||k[1]==="X"?parseInt(k.slice(2),16):+k.slice(1)):(ENT[k]??(UNKNOWN.add(k),m)));
const inline=s=>decode(s.replace(/<br\s*\/?>/gi," ").replace(/<[^>]+>/g,"")).replace(/\s+/g," ").trim();
function htmlToText(html){
  let b=html.slice(html.indexOf("<body")); b=b.replace(/<img[^>]*>/gi,"").replace(/<style[\s\S]*?<\/style>/gi,"");
  // a table row: its cells (each cell's paragraphs joined) with " | "
  b=b.replace(/<tr[^>]*>([\s\S]*?)<\/tr>/gi,(m,row)=>"<p>"+[...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c=>c[1].split(/<\/p>|<\/li>/i).map(inline).filter(Boolean).join(" ")).join(" | ")+"</p>");
  b=b.replace(/<\/?(table|tbody|thead)[^>]*>/gi,"");
  // list items on consecutive lines; numbered lists keep their numbers
  b=b.replace(/<ol([^>]*)>([\s\S]*?)<\/ol>/gi,(m,a,x)=>{ let n=+((a.match(/start="(\d+)"/)||[])[1]||1); return "\n"+x.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi,(q,y)=>"\n"+(n++)+". "+inline(y))+"\n\n"; });
  b=b.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi,(m,x)=>"\n- "+inline(x)).replace(/<\/ul>/gi,"\n\n");
  b=b.replace(/<(p|h[1-6])[^>]*>([\s\S]*?)<\/\1>/gi,(m,t,x)=>"\n"+decode(x.replace(/<br\s*\/?>/gi,"\n").replace(/<[^>]+>/g,"")).replace(/[ \t ]+/g," ").trim()+"\n\n");
  return b.replace(/<hr[^>]*>/gi,"\n").replace(/<[^>]+>/g,"");   // the text is decoded already
}
function normalise(txt){
  return txt.replace(/^﻿/,"").replace(/\r/g,"").replace(/ /g," ").split("\n").map(l=>{
    l=l.replace(/\s+$/,"").replace(/^\s+/,"");
    if(/^一{2,}$/.test(l)) return "~~~~";            // the entry separator
    if(/^_{6,}$/.test(l)) return "";                // page-break rules
    return l;
  }).join("\n").replace(/\n{3,}/g,"\n\n").replace(/\n\n(~~~~)\n\n/g,"\n\n$1\n").trim()+"\n";
}

// one book per range: [file, test for its first line]; each range ends where the next one starts
function nextNB(L,i){ for(let j=i+1;j<L.length;j++) if(L[j]) return L[j]; return ""; }
const BOOKS=[
  ["BodyCharacteristics", (L,i)=>L[i]==="Body"&&nextNB(L,i)==="- General Attributes"],
  ["SoulCharacteristics", (L,i)=>L[i]==="Soul"&&nextNB(L,i)==="Idios Kosmos"],
  ["Items",               (L,i)=>L[i]==="Item Rules & Weight Capacity (WC)"],
  ["MagicTraits",         (L,i)=>L[i]==="Magic"&&nextNB(L,i)==="- Elemental"],
  ["PhysicalTraits",      (L,i)=>L[i]==="Physical"&&nextNB(L,i)==="- Damage"],
  ["CursesandBlessings",  (L,i)=>L[i]==="- Blessing List"],
  ["",                    (L,i)=>/^Sunbeam, the Sunlight Superheroine/.test(L[i])]   // character art: not rules
];

(async()=>{
  let src=process.argv[2]; fs.mkdirSync(OUT,{recursive:true});
  const html=src?fs.readFileSync(src,"utf8"):await get("https://docs.google.com/document/d/"+DOC_ID+"/export?format=html");
  const text=normalise(htmlToText(html)); if(UNKNOWN.size) console.warn("⚠ HTML entities left as they are: "+[...UNKNOWN].join(", ")); fs.writeFileSync(path.join(OUT,"rulebook.txt"),text);
  const L=text.split("\n");
  const at=BOOKS.map(([f,test])=>{ const i=L.findIndex((_,k)=>test(L,k)); if(i<0) throw new Error("start of "+(f||"the art section")+" not found"); return i; });
  for(let k=1;k<at.length;k++) if(at[k]<=at[k-1]) throw new Error((BOOKS[k][0]||"art")+" starts before "+BOOKS[k-1][0]);
  const write=(f,a,b)=>{ fs.writeFileSync(path.join(RAW,f),L.slice(a,b).join("\n").trim()+"\n"); console.log(f.padEnd(28),"lines",b-a); };
  write("BaseMechanics.norm.txt",0,at[0]);
  BOOKS.slice(0,-1).forEach(([f],k)=>write(f+".norm.txt",at[k],at[k+1]));
  fs.writeFileSync(path.join(OUT,"source.json"),JSON.stringify({doc:"https://docs.google.com/document/d/"+DOC_ID,imported:new Date().toISOString().slice(0,10),from:src?path.basename(src):"export?format=html"},null,2)+"\n");
  process.exit(0);   // a finished download can leave its socket open
})().catch(e=>{ console.error("✕ "+e.message); process.exit(1); });
