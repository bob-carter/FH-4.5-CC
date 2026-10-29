// Note-only scan: code that tells the player about a rule instead of applying it. The reads claim by claim found most
// gaps this way (an effect with only a note, a prompt that says what to do, a comment saying "by hand"), with the
// entry's claims still marked built. Looked at, in build/src:
//   effects   addEffect(st,{…}) / bcFx(st,"X",{…}) and spellFx: …=>({…}) with a note and none of the fields the engine
//             reads (mods, dis, flags, immune, hp, upkeepAP, bonus, sus, …), whose name nothing else looks up
//   prompts   st.prompts.push({…}) whose only button is OK (fn:"none"): an instruction to the player
//   comments  "by hand", "rule text", "left as", "not built", "isn't built" (a comment block right above a REG belongs to it)
// Each finding is tied to its REG record (the entry it belongs to) when it sits inside one, with that entry's claim
// counts from the ledger, so a finding whose entry has no gap claim stands out. Reviewed findings go in
// notes-reviewed.json ({"file|entry|kind|name": "verdict"}); build.js prints how many are new. It doesn't stop the build.
//   node build/test/notes.js          → new findings (entry, kind, where, the entry's built / gap claims)
//   node build/test/notes.js --all    → every finding, reviewed ones too
const fs=require("fs"), path=require("path");
const SRC=path.join(__dirname,"..","src"), REV=path.join(__dirname,"notes-reviewed.json");
const MECH=new Set(["mods","dis","flags","immune","hp","upkeepAP","bonus","sus","dmg","mana","ap","part","parts","pen","bind","traitsOff","silenced","resist","str","tick","onEnd","onTick","shield","negate","dice","cap","heal"]);
const COMMENT=/\/\/.*\b(by hand|rule text|left as|not built|isn't built|aren't built)/i;
function files(){ const out=[]; const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{ const p=path.join(d,e.name); if(e.isDirectory()) walk(p); else if(e.name.endsWith(".js")&&!d.endsWith("data")) out.push(p); }); walk(SRC); return out; }
// the balanced {…} starting at s[i]
function lit(s,i){ let d=0, q=null; for(let j=i;j<s.length;j++){ const c=s[j]; if(q){ if(c==="\\") j++; else if(c===q) q=null; continue; } if(c==='"'||c==="'"||c==="`"){ q=c; continue; } if(c==="{"||c==="("||c==="[") d++; else if(c==="}"||c===")"||c==="]"){ d--; if(!d) return s.slice(i,j+1); } } return s.slice(i); }
// top-level keys of an object literal
function keys(o){ const K=[]; let d=0, q=null; for(let j=0;j<o.length;j++){ const c=o[j]; if(q){ if(c==="\\") j++; else if(c===q) q=null; continue; } if(c==='"'||c==="'"||c==="`"){ q=c; continue; } if("{([".includes(c)) d++; else if("})]".includes(c)) d--; else if(d===1&&(c==="{"||c===","||j===1)){} if(d===1&&(o[j-1]==="{"||o[j-1]===",")){ const m=o.slice(j).match(/^\s*(\w+)\s*(:|,|\})/); if(m) K.push(m[1]); /* key: value, or shorthand {dis, …} */ } } return K; }
const lineOf=(s,i)=>s.slice(0,i).split("\n").length;
function regAt(s,i){ const b=s.slice(0,i); const m=[...b.matchAll(/^REG\("([^"]+)"/gm)].pop(); if(!m) return ""; return /^\}\);/m.test(b.slice(m.index))?"":m[1]; }
// a comment: inside a record, on a record's first line, or in the comment block just above one
function regFor(s,k){ const L=s.split("\n"); const r=L[k].match(/^REG\("([^"]+)"/); if(r) return r[1]; let j=k; while(j<L.length&&/^\s*\/\//.test(L[j])) j++; const n=j<L.length&&L[j].match(/^REG\("([^"]+)"/); if(n&&j>k) return n[1]; return regAt(s,L.slice(0,k).join("\n").length+1); }
function scan(){ const all=fs.readdirSync(SRC,{recursive:true}).filter(f=>f.endsWith(".js")).map(f=>fs.readFileSync(path.join(SRC,f),"utf8")).join("\n"); const out=[];
  const read=n=>{ const q=JSON.stringify(n); return all.includes("fxNamed(st,"+q)||new RegExp("(fxNamed\\([^,()]*(\\([^()]*\\))?,\\s*"+q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\)|name\\s*===\\s*"+q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"|startsWith\\("+q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\))").test(all); };
  for(const f of files()){ const s=fs.readFileSync(f,"utf8"), rel=path.relative(SRC,f).split(path.sep).join("/"); const add=(i,kind,name,text)=>out.push({file:rel,line:lineOf(s,i),entry:regAt(s,i),kind,name,text:text.replace(/\s+/g," ").slice(0,160)});
    for(const m of s.matchAll(/\b(addEffect\([^,{]*,|bcFx\([^,]*,\s*("[^"]*"|[^,]*),|spellFx:\s*(?:\([^)]*\)|\w+)\s*=>\s*\()\s*\{/g)){ const i=m.index+m[0].length-1, o=lit(s,i), K=keys(o);
      if(!K.includes("note")||K.some(k=>MECH.has(k))) continue; const nm=(o.match(/\bname:\s*"([^"]+)"/)||[])[1]||(m[2]&&m[2].startsWith('"')?JSON.parse(m[2]):"");
      if(nm&&read(nm)) continue; const note=(o.match(/\bnote:\s*("(?:[^"\\]|\\.)*")/)||[])[1]; add(m.index,"note-only effect",nm,note?JSON.parse(note):o); }
    for(const m of s.matchAll(/prompts\.push\(\{/g)){ const o=lit(s,m.index+m[0].length-1); const b=o.match(/btns:\s*\[([^\]]*)\]/); if(!b) continue; const fns=[...b[1].matchAll(/fn:\s*"([^"]+)"/g)].map(x=>x[1]); if(fns.length&&fns.every(x=>x==="none")){ const t=(o.match(/text:\s*("(?:[^"\\]|\\.)*")/)||[])[1]; const ti=(o.match(/title:\s*"([^"]+)"/)||[])[1]||""; add(m.index,"instruction prompt",ti,t?JSON.parse(t):o); } }
    s.split("\n").forEach((L,k)=>{ const m=L.match(COMMENT); if(m){ out.push({file:rel,line:k+1,entry:regFor(s,k),kind:"comment",name:m[1].toLowerCase(),text:L.trim().slice(0,160)}); } }); }
  return out; }
// claim counts per entry name, from the owners file (which rulebook lines each entry owns)
const FB={BodyCharacteristics:"Body",SoulCharacteristics:"Soul",MagicTraits:"Magic",PhysicalTraits:"Physical",Items:"Items",CursesandBlessings:"Curses"};
function claimCounts(){ try{ const {check}=require("./claims.js"); const r=check(); const O=JSON.parse(fs.readFileSync(path.join(__dirname,"last-owners.json"),"utf8")); const bk={}; r.all.forEach(c=>(bk[c.book]=bk[c.book]||[]).push(c)); const by={};
  for(const o of O){ if(o.kind==="seal") continue; const x=by[o.n]=by[o.n]||{built:0,gap:0}; for(const c of bk[FB[o.f]]||[]) if(c.line>=o.a&&c.line<=o.b){ if(c.s==="gap") x.gap++; else if(c.s==="built"||c.s==="checked") x.built++; } } return by; }catch(e){ return {}; } }
function check(){ const L=scan(); let R={}; try{ R=JSON.parse(fs.readFileSync(REV,"utf8")); }catch(e){}
  const key=h=>[h.file,h.entry,h.kind,h.name].join("|"); const seen=new Set(L.map(key)); const fresh=L.filter(h=>!R[key(h)]);
  return {all:L,fresh,reviewed:L.length-fresh.length,stale:Object.keys(R).filter(k=>!seen.has(k)),key}; }
module.exports={scan,check,claimCounts};
if(require.main===module){ const r=check(), C=claimCounts(), L=process.argv.includes("--all")?r.all:r.fresh; const by={}; r.all.forEach(h=>by[h.kind]=(by[h.kind]||0)+1);
  console.log("note-only scan: "+r.all.length+" findings ("+Object.entries(by).map(([k,v])=>v+" "+k).join(", ")+") · "+r.reviewed+" reviewed, "+r.fresh.length+" new"+(r.stale.length?" · stale reviews: "+r.stale.length:""));
  L.forEach(h=>{ const c=C[h.entry]; console.log("  "+(h.entry||"(no record)").padEnd(30)+" "+h.kind.padEnd(18)+" "+(h.file+":"+h.line).padEnd(22)+(c?" claims "+c.built+" built / "+c.gap+" gap":"")+"  "+(h.name?"["+h.name+"] ":"")+h.text); }); }
