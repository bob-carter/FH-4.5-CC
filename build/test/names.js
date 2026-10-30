// Name guard: every entry name the code looks up must be a real entry. A lookup of a name that doesn't exist never
// matches, so its rule silently never applies (e.g. "Fallen Magical Girl", which is a tier of Magical Girl
// Transformation, not an entry). Looked at:
//   lookups     hasName / boosted / bOn / cOn / charNamed / recOf / recsOf / blessingOn / condOn / bcRec / curseAct (st,"X")
//   name lists  ["X","Y"].some(n=>hasName(st,n)) and const L=["X","Y"] … L.some(n=>hasName(st,n))
//   compares    BYKEY[…].n==="X" (and !==)
//   records     REG("X")
//   data        an entry's req ("A|B&C", read with hasName; REQ_SPECIAL words in locks.js aside) and inc ("A,B", read with incHas:
//               an entry, a group, a modification or "Cybernetics: <group> Mod")
//   key lists   const X={"A":…} read as Object.keys(X).find(n=>hasName(st,n))
// Known names: entries (all books, Items included), clothing, custom clothing, modifications, clothing styles.
// A name that isn't one is a finding; reviewed ones go in names-skips.json ({"file|name": "why"}). build.js stops on an
// unreviewed finding and lists reviewed keys that no longer match anything.
// Also listed (not a finding): names two entries share (each REG record runs for both).
//   node build/test/names.js   → findings, reviewed, shared names
const fs=require("fs"), path=require("path");
const SRC=path.join(__dirname,"..","src"), SKIP=path.join(__dirname,"names-skips.json");
const FN="hasName|boosted|bOn|cOn|charNamed|recOf|recsOf|blessingOn|condOn|bcRec|curseAct";
const CALL=new RegExp("\\b("+FN+")\\((?:[^()\",]|\\([^()]*\\))*,\\s*\"([^\"]+)\"","g");   // the name is the second argument
const STRS=s=>[...s.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
const LIST=new RegExp("\\[((?:\\s*\"[^\"]+\"\\s*,?)+)\\]\\s*\\.(?:some|every|find|filter|forEach)\\(\\s*\\(?(\\w+)\\)?\\s*=>\\s*!?\\(?(?:"+FN+")\\([^;]*?,\\s*\\2\\s*\\)","g");
const CONST=/\bconst\s+(\w+)\s*=\s*\[((?:\s*"[^"]+"\s*,?)+)\]/g;
const CMP=/BYKEY\[[^\]]+\]\.n\s*[!=]==\s*"([^"]+)"/g;   // (part.n is a body part name)
const REGN=/^REG\("([^"]+)"/gm;
function db(){ const V=JSON.parse(fs.readFileSync(path.join(__dirname,"..","version.json"),"utf8")); const h=fs.readFileSync(path.join(__dirname,"..","..",V.name+".html"),"utf8");
  const i0=h.indexOf("window.DB=")+10, i1=h.indexOf("</script>",i0); let r=h.slice(i0,i1).trim(); if(r.endsWith(";")) r=r.slice(0,-1); return JSON.parse(r.split("<"+String.fromCharCode(92)+"/script").join("</script")); }
function files(){ const out=[]; const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{ const p=path.join(d,e.name); if(e.isDirectory()) walk(p); else if(e.name.endsWith(".js")) out.push(p); }); walk(SRC); return out; }
function known(DB){ const st=fs.readFileSync(path.join(SRC,"reg","styles.js"),"utf8");
  return new Set([].concat(DB.entries.map(e=>e.n),DB.clothing.map(c=>c.n),DB.customCloth.map(c=>c.n),DB.itemMods.map(m=>m.n),[...st.matchAll(/^STYLE\("([^"]+)"/gm)].map(m=>m[1]))); }
const lineOf=(s,i)=>s.slice(0,i).split("\n").length;
// const X={"A":…, B:…} used as Object.keys(X).find(n=>hasName(st,n)): its top-level keys are names
const OBJ=/\bconst\s+(\w+)\s*=\s*\{/g;
function topKeys(s,i){ const K=[]; let d=0, q=null; for(let j=i;j<s.length;j++){ const c=s[j];
    if(q){ if(c==="\\") j++; else if(c===q) q=null; continue; }
    if(d===1&&(s[j-1]==="{"||s[j-1]===",")){ const m=s.slice(j).match(/^\s*(?:"([^"]+)"|([A-Za-z_]\w*))\s*:/); if(m) K.push(m[1]||m[2]); }
    if(c==='"'||c==="'"||c==="`"){ q=c; continue; } if("{([".includes(c)) d++; else if("})]".includes(c)){ d--; if(!d) return K; } }
  return K; }
function scan(DB){ DB=DB||db(); const K=known(DB), hits=[];
  for(const f of files()){ const s=fs.readFileSync(f,"utf8"), rel=path.relative(SRC,f).split(path.sep).join("/"); const add=(name,i,how)=>hits.push({file:rel,line:lineOf(s,i),name,how});
    for(const m of s.matchAll(CALL)) add(m[2],m.index,m[1]);
    for(const m of s.matchAll(LIST)) STRS(m[1]).forEach(n=>add(n,m.index,"name list"));
    for(const m of s.matchAll(CONST)){ const use=new RegExp("\\b"+m[1]+"\\s*\\.(?:some|every|find|filter|forEach)\\(\\s*\\(?(\\w+)\\)?\\s*=>\\s*!?\\(?(?:"+FN+")\\([^;]*?,\\s*\\1\\s*\\)"); if(use.test(s)) STRS(m[2]).forEach(n=>add(n,m.index,"name list "+m[1])); }
    for(const m of s.matchAll(CMP)) add(m[1],m.index,".n ===");
    for(const m of s.matchAll(OBJ)){ const use=new RegExp("Object\\.keys\\("+m[1]+"\\)\\s*\\.(?:some|every|find|filter|forEach)\\(\\s*\\(?(\\w+)\\)?\\s*=>\\s*!?\\(?(?:"+FN+")\\([^;]*?,\\s*\\1\\s*\\)");
      if(use.test(s)) topKeys(s,m.index+m[0].length-1).forEach(k=>add(k,m.index,"keys of "+m[1])); }
    for(const m of s.matchAll(REGN)) add(m[1],m.index,"REG"); }
  // data fields: req ("A|B&C", checked with hasName, plus the REQ_SPECIAL words in locks.js) and inc ("A,B", checked with hasName)
  const SPECIAL=new Set([...fs.readFileSync(path.join(SRC,"locks.js"),"utf8").matchAll(/(?:\{|^\s+)"?([\w ]+)"?\s*:\s*st\s*=>/gm)].map(m=>m[1]));
  DB.entries.forEach(e=>{ if(e.req) e.req.split("&").flatMap(p=>p.split("|")).map(x=>x.trim()).filter(x=>x&&!SPECIAL.has(x)).forEach(n=>hits.push({file:"data",line:0,name:n,how:e.n+" req",entry:e.n}));
    if(e.inc) e.inc.split(",").map(x=>x.trim()).filter(Boolean).forEach(n=>hits.push({file:"data",line:0,name:n,how:e.n+" inc",entry:e.n,inc:1})); });
  // inc is read with incHas (reg/shared.js): an entry, a group of entries ("group:X" when X is also an entry's name), a modification, or "Cybernetics: <group> Mod"
  const G=new Set(DB.entries.map(e=>e.g)), CY=new Set([...fs.readFileSync(path.join(SRC,"advanced.js"),"utf8").matchAll(/\{\s*id:\s*"(\w+)"/g)].map(m=>m[1]));
  const ok=h=>K.has(h.name)||(h.inc&&(G.has(h.name)||/^group:/.test(h.name)&&G.has(h.name.slice(6))||(()=>{ const m=h.name.match(/^Cybernetics: (\w+) Mod$/); return !!m&&CY.has(m[1]); })()));
  return {K,hits,unknown:hits.filter(h=>!ok(h))}; }
function check(DB){ DB=DB||db(); const {hits,unknown}=scan(DB); let S={}; try{ S=JSON.parse(fs.readFileSync(SKIP,"utf8")); }catch(e){}
  const key=h=>h.file+"|"+h.name, open=unknown.filter(h=>!S[key(h)]), seen=new Set(unknown.map(key)), stale=Object.keys(S).filter(k=>!seen.has(k));
  const by={}; DB.entries.forEach(e=>(by[e.n]=by[e.n]||[]).push(e.b)); const shared=Object.entries(by).filter(([,b])=>b.length>1).map(([n,b])=>n+" ("+b.join(", ")+")");
  return {hits:hits.length,unknown,open,reviewed:new Set(unknown.filter(h=>S[key(h)]).map(key)).size,stale,shared}; }
module.exports={scan,check};
if(require.main===module){ const r=check();
  console.log("name lookups: "+r.hits+" · not an entry: "+r.unknown.length+" ("+r.reviewed+" reviewed, "+r.open.length+" open)"+(r.stale.length?" · stale reviews: "+r.stale.join("; "):""));
  const g={}; r.open.forEach(h=>(g[h.name]=g[h.name]||[]).push(h.file+":"+h.line+" "+h.how)); Object.entries(g).forEach(([n,L])=>console.log("  ✕ "+JSON.stringify(n)+"  "+L.join(", ")));
  if(process.argv.includes("--shared")) console.log("names two entries share: "+r.shared.join("; "));
  if(r.open.length) process.exitCode=1; }
