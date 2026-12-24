// The unimplemented-entries report, built from the registry and the data (registry plan, phase 8).
//   node build/test/report.js        → writes unimplemented-entries.html (build.js runs it after every build)
// An entry counts as done when it has effects in the data (modifiers, tiers, toggles, counters, flags, conditions …), its
// own registry record (reg/<book>.js), or code in another entry's record that names it (e.g. Flourish inside Striking
// Pose). Names that appear only in a list or label in the shared code count as "name only". The curated notes in
// report-notes.json (plans, work groups, partial cases, boost texts) are kept and matched by name; an entry they mark
// "main effect missing" stays on the list even though it has data.
const fs=require("fs"), path=require("path");
const B=path.join(__dirname,".."), ROOT=path.join(B,"..");
const BOOKS=["Body","Soul","Physical","Magic","BCTrait","Blessing","Curse","Item"];   // Items since v0.4.11
const BNAME={Body:"Body Characteristic",Soul:"Soul Characteristic",Physical:"Physical Trait",Magic:"Magic Trait",BCTrait:"Blessing / Curse Trait",Item:"Item",Blessing:"Blessing",Curse:"Curse"};
const FX=["m","t","t2","fl","v","f","c","cp","parts","holes","k","kAll","enemy","dw","multi","gate"];
function build(){
  const V=JSON.parse(fs.readFileSync(path.join(B,"version.json"),"utf8"));
  const html=fs.readFileSync(path.join(ROOT,V.name+".html"),"utf8"); const i0=html.indexOf("window.DB=")+10, i1=html.indexOf("</script>",i0); let raw=html.slice(i0,i1).trim(); if(raw.endsWith(";")) raw=raw.slice(0,-1);
  const DB=JSON.parse(raw.split("<\\/script").join("</script")); const seen=new Set(); const L=DB.entries.filter(e=>BOOKS.includes(e.b)&&!seen.has(e.b+":"+e.n)&&seen.add(e.b+":"+e.n));
  // records with their helpers (the text since the previous record) and slot names; boost texts (the boosts slot) don't count as handling an entry
  const recs={}; const RD=path.join(B,"src","reg");
  for(const f of fs.readdirSync(RD)){ const s=fs.readFileSync(path.join(RD,f),"utf8"); let prev=0;
    // multi-line records (REG("X",{ … \n});) and one-line records (REG("X",{ worn:{…} });), each with the text since the previous one
    const L=s.split("\n"); let buf=[];
    for(let i=0;i<L.length;i++){ const m=L[i].match(/^REG\("([^"]+)",\s*\{(.*)$/); if(!m){ buf.push(L[i]); continue; }
      let body, slots; if(/\}\);$/.test(m[2])){ body=L[i]; slots=[...m[2].replace(/\}\);$/,"").matchAll(/(?:^|,)\s*(\w+)\s*[:(]/g)].map(x=>x[1]); }
      else { const B=[L[i]]; while(i+1<L.length&&L[i]!=="});"){ i++; B.push(L[i]); } body=B.join("\n"); slots=[...B.slice(1,-1).join("\n").matchAll(/^  (\w+)\s*[:(]/gm)].map(x=>x[1]); }
      recs[m[1]]={file:f,text:buf.concat([body]).join("\n").replace(/\n  boosts: [\s\S]*?(?=\n  [A-Za-z]+\s*[:(]|\n\}\);)/,""),slots:slots.filter(x=>x!=="order"&&x!=="orders")}; buf=[]; } }
  // examples.js only holds the example encounter (sample characters), so a name there is no behaviour
  const core=fs.readdirSync(path.join(B,"src")).filter(f=>f.endsWith(".js")&&f!=="examples.js").map(f=>[f,fs.readFileSync(path.join(B,"src",f),"utf8")]);
  const notes=JSON.parse(fs.readFileSync(path.join(__dirname,"report-notes.json"),"utf8"));
  const regAll=fs.readdirSync(RD).map(f=>fs.readFileSync(path.join(RD,f),"utf8")).join("\n");
  const status=e=>{ const q=JSON.stringify(e.n); const data=FX.filter(k=>e[k]!==undefined), R0=recs[e.n], R=R0&&R0.slots.some(s=>!["item","proficiency","note","order","orders"].includes(s))?R0:null;
    const demon=(e.n.match(/^Seal: ([^(]+) \(/)||[])[1]; /* a Seal's code asks for it by its Demon's name: sealOn(…,"Amon") and the like */
    if(demon&&new RegExp("(\\w+\\([^()\"]*|: )"+JSON.stringify(demon)).test(regAll)) return {data,rec:null,by:["Seals"],named:[],shared:false,done:true};
    if((notes.nothing||{})[e.n]) return {data,rec:null,by:[],named:[],shared:false,done:true};
    const by=(notes.listedOnly||{})[e.n]?[]:Object.entries(recs).filter(([n,r])=>n!==e.n&&r.text.includes(q)).map(([n])=>n); /* listedOnly: other records only list the name */ const named=core.filter(([,s])=>s.includes(q)).map(([f])=>f);
    const label=(notes.labelOnly||{})[e.n]; const missing=(notes.rows[e.n]||{}).kind==="main effect missing"; const shared=!data.length&&!R&&!by.length&&named.length&&!label;
    return {data,rec:R?R.slots:null,by,named,label,shared,done:!missing&&!!(data.length||R||by.length||shared)}; };
  const ST=new Map(L.map(e=>[e.n,status(e)]));
  const grp=e=>(e.g||"")+(e.s?" · "+e.s:"");
  const rows=L.filter(e=>!ST.get(e.n).done).map(e=>{ const s=ST.get(e.n), n=notes.rows[e.n]||{};
    return Object.assign({n:e.n,b:BNAME[e.b],g:grp(e),meta:e.meta||"",x:(e.x||"").slice(0,420),blk:"NONE",p:s.label?"No rule behind it yet ("+s.label+")":"No effects in the data and no registry record.",kind:s.label?"name only":"none"},n); });
  const shared=L.filter(e=>ST.get(e.n).shared).map(e=>({n:e.n,b:BNAME[e.b],g:grp(e),files:ST.get(e.n).named}));
  const doneNow=Object.keys(notes.rows).filter(n=>ST.has(n)&&ST.get(n).done);
  const blocks=notes.blocks.map(b=>Object.assign({},b,{n:rows.filter(r=>r.blk===b.k).length}));
  // boost texts: still open unless something checks that boost (boosted(…,"X") in a record, or boostRules / boostScale / boostTier on X)
  const boostDone=n=>{ const re=new RegExp("boosted\\([^,()]+,\\s*"+JSON.stringify(n).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\)"); const R=recs[n]; return Object.values(recs).some(r=>re.test(r.text))||!!(R&&R.slots.some(s=>["boostRules","boostScale","boostTier"].includes(s))); };
  const boosts=notes.boosts.filter(x=>!boostDone(x.n)).map(x=>Object.assign({},x,{base:ST.has(x.n)&&ST.get(x.n).done?"yes":"not yet"}));
  const inOthers=L.filter(e=>{ const s=ST.get(e.n); return !s.data.length&&!s.rec&&s.by.length; }).length;
  // modifications and clothing styles (Item registry plan, phase 7): not entries; listed beside them. A modification counts as
  // done with a record that has any slot (reg/mods.js); a style with modifiers, a CD rule or a rule slot (reg/styles.js).
  const MS=fs.readFileSync(path.join(RD,"mods.js"),"utf8"), SS=fs.readFileSync(path.join(RD,"styles.js"),"utf8");
  const modRecs=new Map([...MS.matchAll(/^MOD\(\s*"([^"]+)",/gm)].map(m=>[m[1],1]));
  const mods=DB.itemMods.map(m=>({n:m.n,done:modRecs.has(m.n)}));
  const styles=[...SS.matchAll(/^STYLE\("([^"]+)",\s*\{([\s\S]*?)\}\);$/gm)].map(m=>({n:m[1],done:/\bm:\s*\{\s*[^}\s]|cdx:|nocd:|covered:|exposed:|noSP:|spX:|\bw:/.test(m[2])}));
  const D={rows,boosts,blocks,partial:notes.partial,shared,total:L.length,built:L.length-rows.length,missed:inOthers,records:Object.keys(recs).length,mods,styles};
  const today=new Date().toISOString().slice(0,10);
  const HOW=`<p>Built by <code>build/test/report.js</code> from the registry and the data on every build. Every Body and Soul Characteristic, Physical and Magic Trait, Blessing / Curse Trait, Blessing and Curse counts as <b>done</b> if it has effects in the data (an automatic modifier, tier, toggle, counter, condition or flag), its own registry record (${D.records} records in <code>build/src/reg/</code>), or code in another entry's record that handles it (${inOthers} entries, e.g. Flourish inside Striking Pose).</p>
<p>Entries whose behaviour still sits in the shared code under their name (a table, a list or a direct check; ${shared.length} entries) count as done too and are listed in their own table. An entry counts as <b>not done</b> when it has none of these; names that appear only as an unrelated label are marked <span class="tag">name only</span>.</p>
<p>The plans, work groups, partial cases and boost texts below are notes kept in <code>build/test/report-notes.json</code>; an entry leaves the list on its own once it gets data or a record, and a boost text once something checks that boost. Done means "has behaviour", not "matches every word of the rule text": the partial table lists the known gaps.</p>`;
  const STAND=`<p>${D.built} of ${D.total} entries have behaviour. ${rows.length} remain, ${rows.filter(r=>r.blk==="NONE"||r.blk==="GM").length} of them narrative / GM or no-effect entries; ${boosts.length} boost texts still change nothing. Item modifications: ${mods.filter(m=>m.done).length} of ${mods.length} have a record (reg/mods.js). Clothing styles: ${styles.filter(x=>x.done).length} of ${styles.length} have modifiers or rules (reg/styles.js)${styles.some(x=>!x.done)?"; description only: "+styles.filter(x=>!x.done).map(x=>x.n).join(", "):""}.${doneNow.length?" Notes kept for entries that are done now: "+doneNow.join(", ")+".":""}</p>`;
  let t=fs.readFileSync(path.join(__dirname,"report-template.html"),"utf8");
  t=t.replace("{{SUB}}",()=>V.name+" v"+V.version+" · built from the registry "+today).replace("{{HOW}}",()=>HOW).replace("{{STAND}}",()=>STAND).replace("{{D}}",()=>JSON.stringify(D).split("</script").join("<\\/script"));
  return {html:t,D,doneNow}; }
function write(){ const r=build(); fs.writeFileSync(path.join(ROOT,"unimplemented-entries.html"),r.html); return r; }
module.exports={build,write};
if(require.main===module){ const r=write(); console.log("unimplemented-entries.html: "+r.D.built+" / "+r.D.total+" done, "+r.D.rows.length+" left, "+r.D.boosts.length+" boost texts open"); }
