render=function(){ C=compute(ST); }; persist=function(){};
const modal=document.getElementById("modal"); new MutationObserver(()=>{ if(!modal.hidden){ const b=document.getElementById("dlgOk"); if(b) b.click(); } }).observe(modal,{attributes:true,attributeFilter:["hidden"]});
const entry=(n,b)=>E.find(x=>x.n===n&&(b?x.b===b:x.b!=="Item"));
function reset(){ TABS.length=0; ENC={groups:[],rel:{}}; for(const k in AUTO) if(typeof AUTO[k]==="boolean") AUTO[k]=k!=="ruleFree"&&k!=="rmAsk"; AUTO.armorSpread="lowCD"; }
function mk(name,type,gen){ const s=newState(); s.id.name=name; s.id.type=type||"Heroine"; s.id.genitals=gen||"Pussy"; if(type==="Enemy"&&s.enemy) s.enemy.cat="Devil"; openTab(s,true); encNormalize(); return s; }
function give(st,e,o){ if(typeof e==="string") e=entry(e); if(!e) throw new Error("no entry "+e); const rec=Object.assign({id:uid(),key:e.key,tier:0,tier2:0,v:0,k:{},c:{},on:true},o||{});
  if(e.b==="Item"){ Object.assign(rec,{eq:true,qty:1},o||{}); st.items.push(rec); return rec; }
  if(e.b==="Blessing"||e.b==="Curse"){ Object.assign(rec,{str:50,temp:50,s:{},loc:"Main Body"}); st.bc.push(rec); } else (e.b==="Body"||e.b==="Soul"?st.chars:st.traits).push(rec); return rec; }
function near(a,b){ encNormalize(); const g=groupOf(a); if(g) placeIn0(b,g.id); encNormalize(); }
const go=st=>{ ST=st; C=compute(ST); };
function roll(a,b,type,o){ go(a); const R=a.roll; Object.assign(R,{type,vs:b?TAB_ID(b):"",vsPart:"Main Body",vsZone:"P",part:"",override:false,sovr:false,toxin:false,dual:false},o||{}); const n=b?(b.incoming||[]).length:0;
  doCombatRoll(); return b?(b.incoming||[]).slice(n).filter(p=>p.fromId===TAB_ID(a)):[]; }
function accept(b,L){ (L||[]).forEach(p=>{ if((b.incoming||[]).includes(p)){ go(b); ACT.incAccept({dataset:{id:p.id}}); } }); }
const st_=k=>C.stats[k]; const out=[]; const say=(...a)=>out.push(a.map(x=>typeof x==="string"?x:JSON.stringify(x)).join(" "));
const lastLog=(st,n)=>(st.log||[]).slice(0,n||3).map(e=>e.title+": "+e.body);
