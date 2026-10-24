// ======================= POSITIONS & GROUPS (Base Mechanics: Relative Character Position) =======================
// Characters Near each other form a Group; groups are Far (default) or Distant from each other. Stored for the whole
// encounter (not per character) in ENC = {groups:[{id,members:[tab uid]}], rel:{"gA|gB":"Far"|"Distant"}}.
let ENC={groups:[],rel:{}};
const relKey=(a,b)=>a<b?a+"|"+b:b+"|"+a;
function encNormalize(){
  ENC.groups=ENC.groups||[]; ENC.rel=ENC.rel||{};
  const ids=new Set(TABS.map(TAB_ID)), seen=new Set();
  ENC.groups.forEach(g=>{ g.members=(g.members||[]).filter(m=>ids.has(m)&&!seen.has(m)&&seen.add(m)); });
  ENC.groups=ENC.groups.filter(g=>g.members.length);
  TABS.forEach(s=>{ if(!seen.has(TAB_ID(s))) ENC.groups.push({id:uid(),members:[TAB_ID(s)]}); });
  const gids=new Set(ENC.groups.map(g=>g.id)); for(const k in ENC.rel){ const [a,b]=k.split("|"); if(!gids.has(a)||!gids.has(b)) delete ENC.rel[k]; }
}
function groupOf(st){ return ENC.groups.find(g=>g.members.includes(TAB_ID(st))); }
function groupLabel(g){ return g?"Group "+(ENC.groups.indexOf(g)+1):"—"; }
function relOf(ga,gb){ return !ga||!gb?"Far":ga===gb?"Near":(ENC.rel[relKey(ga.id,gb.id)]||"Far"); }
function rangeBetween(a,b){ return a===b?"Self":relOf(groupOf(a),groupOf(b)); }
function sideOf(st){ const s=st.side||(st.id.type==="Enemy"?"Enemies":"Heroes"); return teamList().includes(s)?s:(st.id.type==="Enemy"?"Enemies":"Heroes"); }
// Teams: Heroes / Enemies / Neutral plus any added in Encounter & Positions (ENC.teams). Neutral is everybody's opponent, other Neutrals included.
const BASE_TEAMS=["Heroes","Enemies","Neutral"];
function teamList(){ return BASE_TEAMS.concat((ENC.teams||[]).filter(t=>!BASE_TEAMS.includes(t))); }
function isAlly(a,b){ const s=sideOf(a); return s!=="Neutral"&&s===sideOf(b); }
// an Enemy Horde counts as its members for who outnumbers whom; its Unit Size sets the group modifiers (Base Mechanics p.92–94)
const isHorde=s=>!!s&&s.id.type==="Enemy"&&!!(s.enemy&&s.enemy.horde);
const hordeW=s=>isHorde(s)?Math.max(1,s.enemy.members|0):1;
function groupDyn(st){
  const g=groupOf(st); if(!g) return {dyn:"Solo",allies:0,opps:0};
  const mem=g.members.map(tabOf).filter(s=>s&&s!==st); const allies=mem.filter(s=>isAlly(s,st)).length, opps=mem.length-allies;
  const aw=mem.filter(s=>isAlly(s,st)).reduce((a,s)=>a+hordeW(s),0)+hordeW(st), ow=mem.filter(s=>!isAlly(s,st)).reduce((a,s)=>a+hordeW(s),0);
  const dyn=!mem.length?"Solo":!opps?"Harmonized":aw===ow?"Threatened":aw>ow?"Outnumber":"Surrounded";
  return {dyn,allies,opps,g,hordeOpp:mem.filter(s=>!isAlly(s,st)&&isHorde(s))};
}
// Group Modifiers: Harmonized / Outnumber +1 Offensive per ally; Surrounded −1 Evasion & Barrier per opponent
function encMods(st){ return encModsBase(st).concat(TABS.includes(st)&&TABS.length>1?auraMods(st):[]); }
function encModsBase(st){ if(!TABS.includes(st)||TABS.length<2) return []; const d=groupDyn(st);
  if(isHorde(st)&&(d.dyn==="Harmonized"||d.dyn==="Outnumber")&&(d.allies||d.opps)){ const u=hordeUnit(st.enemy.members); return [["OFF",u.idx,"Horde "+d.dyn+" ("+u.name+")"]]; }
  if((d.dyn==="Harmonized"||d.dyn==="Outnumber")&&d.allies) return [["OFF",d.allies,d.dyn+" group (+1 per ally)"]];
  if(d.dyn==="Surrounded"&&d.hordeOpp.length&&st.id.type!=="Enemy"){ const u=Math.max(...d.hordeOpp.map(h=>hordeUnit(h.enemy.members).idx)); return [["EVA",-u,"Surrounded by a Horde (Unit Size)"],["BAR",-u,"Surrounded by a Horde (Unit Size)"]]; }
  if(d.dyn==="Surrounded") return [["EVA",-d.opps,"Surrounded (−1 per opponent)"],["BAR",-d.opps,"Surrounded (−1 per opponent)"]];
  return []; }
const MOVE_COST={"Near>Far":1,"Distant>Far":1,"Near>Distant":2,"Far>Distant":1,"Far>Near":1,"Distant>Near":2};
const DYN_NOTE={Solo:"Moves freely.",Harmonized:"Allies only: moves freely; +1 Offensive per ally.",Threatened:"Equal sides: moving ends the turn and must win an Escape Roll against a Near opponent's Offensive Roll.",Outnumber:"Outnumbering: moves freely; +1 Offensive per ally.",Surrounded:"Outnumbered: moving ends the turn and must win an Escape Roll against one Offensive Roll per extra opponent (max 6); −1 Evasion & Barrier per opponent."};

// leave the current group (if shared) into a new solo group that keeps the old group's ranges
function splitOff(st){ const g=groupOf(st); if(!g||g.members.length===1) return g; g.members=g.members.filter(m=>m!==TAB_ID(st)); const n={id:uid(),members:[TAB_ID(st)]}; ENC.groups.push(n);
  ENC.groups.forEach(o=>{ if(o!==n&&o!==g) ENC.rel[relKey(n.id,o.id)]=relOf(g,o); }); return n; }
function placeIn(st,gid){ const from=(groupOf(st)||{}).id; placeIn0(st,gid); const to=(groupOf(st)||{}).id; if(from!==to&&ENC.traps&&ENC.traps.length){ const L=trapCheck(st,from,to); if(L.length) st.log.unshift({title:"Trap!",body:L.join(" · "),turn:st.cur.turn,t:Date.now()}); } }
function placeIn0(st,gid){ const g=groupOf(st); if(gid==="new"){ splitOff(st); return; } const t=ENC.groups.find(x=>x.id===gid); if(!t||t===g) return; { const rp=repelPartner(st,t); if(envRepels(st,t)){ (st.log=st.log||[]).unshift({title:"Polarity Charge",body:"Repelled: "+tabName(st)+" can't join the Environment Charge's Position (same Charge)",turn:st.cur.turn,t:Date.now()}); return; } if(rp){ (st.log=st.log||[]).unshift({title:"Polarity Charge",body:"Repelled: "+tabName(st)+" can't join "+tabName(rp)+"'s group (same Charge)",turn:st.cur.turn,t:Date.now()}); return; } } if(g) g.members=g.members.filter(m=>m!==TAB_ID(st)); t.members.push(TAB_ID(st)); encNormalize(); }
// a costed move by st relative to target group tg
async function moveTo(st,tg,to){ { const nm=fxFlag(st,"noMove"); if(nm&&!(nm.flags.moveBpd&&(computeFor(st).stats.BPD|0)>=nm.flags.moveBpd)){ note(tabName(st)+" can't move ("+nm.name+")."); return; } }
  { const ph=TABS.find(t=>t!==st&&!isAlly(t,st)&&rangeBetween(st,t)==="Near"&&regRule(t,"pheromoneAttraction")); if(ph&&!resCheck(st,50,"Pheromone Attraction")){ specialChance(st,"Vulnerable","Pheromone Attraction"); note(tabName(st)+" can't bring themselves to leave "+tabName(ph)+" (Pheromone Attraction: Resistance below 50)."); commit(); return; } }
  const g=groupOf(st); const from=relOf(g,tg); if(from===to||(from==="Near"&&to==="Near")) return;
  const why=[]; if(Object.entries(st.bound||{}).some(([p,b])=>b&&!boundFree(st,p))) why.push("it is Bound"); if(Object.values(st.pen||{}).some(v=>v>0)) why.push("it is being Penetrated"); if(holdsAny(st)) why.push("it is Binding or Penetrating someone");
  const d=groupDyn(st); let fm=regRule(st,"freeMove"); if(typeof fm==="function") fm=fm(st); if(!fm&&fxFlag(st,"freeMove")) fm=1; const free=fm&&!(fm==="legs"&&(()=>{ const s=computeFor(st).S; return s.legBound||s.legDown; })())&&!(fm==="surrounded"&&d.dyn!=="Surrounded");   // rule freeMove (or an effect's freeMove flag): moves freely while Threatened / Surrounded ("legs": not with a leg Bound or at 0 HP; "surrounded": only while Surrounded)
  const challenged=!free&&(d.dyn==="Threatened"||d.dyn==="Surrounded")&&(from==="Near"||g.members.length>1);
  if(to==="Near"){ const rp=repelPartner(st,tg); if(rp){ note(tabName(st)+" and "+tabName(rp)+" have the same Polarity Charge: they repel and can't be in the same group."); return; } if(envRepels(st,tg)){ note(tabName(st)+" has the same Charge as the Environment Charge there: repelled."); return; } }
  const cost=REG_N?regReduce("moveCost",st,MOVE_COST[from+">"+to]||1,from,to):(MOVE_COST[from+">"+to]||1);
  const msg=[why.length?"Can't normally move: "+why.join(" and ")+".":"",challenged?DYN_NOTE[d.dyn]:"",st.cur.ap<cost?"Needs "+cost+" AP (has "+st.cur.ap+").":""].filter(Boolean);
  if(msg.length&&!(await ask(tabName(st)+": "+from+" → "+to+" relative to "+groupLabel(tg)+" ("+cost+" AP).\n\n"+msg.join("\n")+"\n\nMove anyway?","Move"))) return;
  if(to==="Near"){ if(g) g.members=g.members.filter(m=>m!==TAB_ID(st)); tg.members.push(TAB_ID(st)); }
  else { const n=splitOff(st); if(tg!==g) ENC.rel[relKey(n.id,tg.id)]=to; else ENC.rel[relKey(n.id,g.id)]=to; }
  st.cur.ap=Math.max(0,st.cur.ap-cost); encNormalize();
  st.log.unshift({title:"Moved "+to,body:"relative to "+(tg===g?"its old group":groupLabel(tg))+" · −"+cost+" AP"+(challenged?" · "+d.dyn+": challenged":""),turn:st.cur.turn,t:Date.now()});
  commit();
}
function posLine(g){ return ENC.groups.filter(o=>o!==g).map(o=>`${relOf(g,o)} · ${groupLabel(o)}`).join(" | "); }
function renderPositions(){
  if(TABS.length<2) return "";
  encNormalize();
  const dynChip=s=>{ const d=groupDyn(s); return `<span class="chip ${d.dyn==="Surrounded"?"neg":d.dyn==="Harmonized"||d.dyn==="Outnumber"?"pos":""}" title="${esc(DYN_NOTE[d.dyn])}">${d.dyn}</span>`; };
  const gOpts=[["new","New group (on its own)"]].concat(ENC.groups.map(g=>[g.id,groupLabel(g)]));
  let h=`<div class="small muted" style="margin-bottom:8px">Characters in the same Group are Near each other. Groups are Far (no Physical attacks unless Sharpshooter) or Distant (also −10 to Spells). AOE Combat Spells hit a whole Group (allies too); Omni hits everyone but the caster. Placing characters here is free (GM setup); the Move buttons below charge AP and follow the movement rules.</div><div class="grid g2">`;
  ENC.groups.forEach(g=>{ const mem=g.members.map(tabOf).filter(Boolean);
    h+=`<div class="card pgroup ${groupOf(ST)===g?"mine":""}"><h4>${groupLabel(g)} <span class="r small muted">${mem.length} member${mem.length>1?"s":""}</span></h4>
     ${mem.map(s=>`<div class="flex small prow"><b class="${s===ST?"accent":""}">● ${esc(tabName(s))}</b>${dynChip(s)}<select data-a="setSide" data-ev="change" data-id="${TAB_ID(s)}" style="width:auto">${teamList().map(x=>`<option ${sideOf(s)===x?"selected":""}>${esc(x)}</option>`).join("")}</select><select data-a="placeIn" data-ev="change" data-id="${TAB_ID(s)}" style="width:auto;margin-left:auto">${gOpts.map(([v,l])=>`<option value="${v}" ${v===g.id?"selected":""}>${esc(l)}</option>`).join("")}</select></div>`).join("")}
     ${ENC.groups.length>1?`<div class="small" style="margin-top:6px">${ENC.groups.filter(o=>o!==g).map(o=>`<label class="inline">${groupLabel(o)}: <select data-a="setRel" data-ev="change" data-k="${relKey(g.id,o.id)}" style="width:auto">${["Far","Distant"].map(x=>`<option ${relOf(g,o)===x?"selected":""}>${x}</option>`).join("")}</select></label>`).join(" ")}</div>`:""}</div>`; });
  h+=`</div><div class="flex small" style="margin-top:8px"><span class="muted">Teams:</span>${teamList().map(t=>`<span class="chip">${esc(t)}${BASE_TEAMS.includes(t)?"":` <button class="sm danger" data-a="teamDel" data-k="${esc(t)}" title="Remove this team (its members go back to Heroes / Enemies)">✕</button>`}</span>`).join("")}<button class="sm" data-a="teamAdd">+ Team</button><span class="tiny muted">Same team = allies; Neutral counts as everyone's opponent.</span></div>`;
  const mine=groupOf(ST);
  h+=`<div class="card" style="margin-top:10px"><h4>Move ${esc(tabName(ST))} <span class="r small muted">${ST.cur.ap} AP · ${groupDyn(ST).dyn}</span></h4><div class="flex small">${ENC.groups.filter(o=>o!==mine).map(o=>{ const r=relOf(mine,o); return `<span class="pmove">${groupLabel(o)} <span class="muted">(${r})</span>: ${r!=="Near"?`<button class="sm alt" data-a="moveTo" data-g="${o.id}" data-to="Near">Near (${MOVE_COST[r+">Near"]} AP)</button>`:""}${r!=="Far"?`<button class="sm" data-a="moveTo" data-g="${o.id}" data-to="Far">Far (${MOVE_COST[r+">Far"]} AP)</button>`:""}${r!=="Distant"?`<button class="sm" data-a="moveTo" data-g="${o.id}" data-to="Distant">Distant (${MOVE_COST[r+">Distant"]} AP)</button>`:""}</span>`; }).join("")}
   ${mine&&mine.members.length>1?`<span class="pmove">Leave ${groupLabel(mine)}: <button class="sm" data-a="moveTo" data-g="${mine.id}" data-to="Far">Far (1 AP)</button><button class="sm" data-a="moveTo" data-g="${mine.id}" data-to="Distant">Distant (2 AP)</button></span>`:""}</div>
   <div class="tiny muted" style="margin-top:4px">${esc(DYN_NOTE[groupDyn(ST).dyn])} Bound or Penetrated characters (and those Binding or Penetrating) can't move.</div></div>`;
  return sec("s0","Encounter & Positions",(TABS.length>1?tabName(ST)+": "+groupDyn(ST).dyn+" · ":"")+ENC.groups.map(g=>groupLabel(g)+": "+g.members.map(m=>tabName(tabOf(m)||{id:{name:"?"}})).join(", ")).join(" · "),h);
}
const POS_ACT={
  setSide(el){ const s=tabOf(el.dataset.id); if(s){ s.side=el.value; commit(); } },
  async teamAdd(){ const n=((await askText("Name of the new team:","Team "+(teamList().length+1)))||"").trim(); if(!n) return; if(teamList().includes(n)){ note("There is already a team called "+n+"."); return; } (ENC.teams=ENC.teams||[]).push(n); commit(); },
  async teamDel(el){ const n=el.dataset.k; if(!(await ask("Remove the team "+n+"? Its members go back to Heroes / Enemies.","Remove"))) return; ENC.teams=(ENC.teams||[]).filter(t=>t!==n); TABS.forEach(s=>{ if(s.side===n) delete s.side; }); commit(); },
  placeIn(el){ const s=tabOf(el.dataset.id); if(s){ placeIn(s,el.value); commit(); } },
  setRel(el){ ENC.rel[el.dataset.k]=el.value; commit(); },
  moveTo(el){ const g=ENC.groups.find(x=>x.id===el.dataset.g); if(g) moveTo(ST,g,el.dataset.to); }
};
