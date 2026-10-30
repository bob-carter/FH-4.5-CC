// List checker, page side (lists.js reads the rulebook's lists into expectations): one listed name against the sheet.
//   inc  "Incompatible with the following:" → a character with the owner can't take the name, and one with the name can't take
//        the owner (reqCheck, both ways)
//   imm  "Immune to the following:" → a character with the owner is immune to the name (immuneTo)
// A group name ("All Movement Traits", "Hemokinesis Spells", "Physical Status Effects", a section such as "Hair") stands for
// every member: each one must pass. The owner is given as the sheet would have it: a worn Pacification Equipment piece is
// placed on them, a Magic Trait's Spell is cast on them (Levitation's immunities belong to whoever is under it).
// LISTCMP(x,app) → {r: match | mismatch | unread, why}; app = {h (harness helpers), E, STATUS, reqCheck, immuneTo, compute,
// castFx, traitSpell, REGS}. "unread": a name or owner the sheet has no entry for (an option, a phrase): it stays "built".
(function(){
function LISTCMP(x,app){ const {h,E}=app;   // self-contained: the runner passes it to the page as text
  const BOOK={Body:"Body",Soul:"Soul",Physical:"Physical",Magic:"Magic",Item:"Item",Blessing:"Blessing",Curse:"Curse",BCTrait:"BCTrait"};
  const find=(n,b)=>{ const base=String(n).replace(/\s*\(.*\)$/,"").trim(); return E.find(e=>e.n===n&&(!b||e.b===b))||E.find(e=>e.n===base&&(!b||e.b===b)); };
  // the entries (or Status Effects) a listed name stands for
  const members=(n,statusToo)=>{ const one=E.find(e=>e.n===n&&e.b!=="Item")||(statusToo?null:find(n)); if(one) return {list:[one.n],ent:[one]};
    if(statusToo&&app.STATUS[n]) return {list:[n],ent:[]};
    const st=n.match(/^(?:All )?(?:(\w+) )?Status Effects$/i); if(statusToo&&st){ const L=Object.keys(app.STATUS).filter(k=>!st[1]||new RegExp("\\b"+st[1]+"\\b","i").test(app.STATUS[k].t||"")); return L.length?{list:L,ent:[],group:1}:null; }
    const g=n.match(/^(?:All |Any )?(.+?)(?: (Traits|Spells|Characteristics|Body Characteristics))?$/); if(!g) return null;
    const ent=E.filter(e=>e.b!=="Item"&&(e.g===g[1]||e.s===g[1])&&(g[2]!=="Spells"||e.b==="Magic")); return ent.length?{list:ent.map(e=>e.n),ent,group:1}:null; };
  const own=find(x.owner,BOOK[x.ownerKind]); if(!own) return {r:"unread",why:"owner not an entry: "+x.owner};
  const fresh=()=>{ TABS.length=0; ENC={groups:[],rel:{}}; };
  const holder=type=>{ fresh(); const A=h.mk("List",type,"Pussy"), R=app.REGS[own.n];
    if(own.b==="Item"&&R&&R.wornImmune){ const r=h.give(A,own); A.items=A.items.filter(i=>i!==r); (A.peApplied=A.peApplied||[]).push({id:r.id,key:own.key,part:"Head"}); }
    else if(own.b==="Magic"&&R&&R.spellFx){ const C0=h.mk("Caster",type,"Pussy"); h.near(C0,A); const rec=h.give(C0,own); h.go(C0); C0.roll.vs=TAB_ID(A); C0.cur.mm=99999; app.castFx(app.traitSpell(rec),10); }
    else if(R&&R.ability&&R.ability.toggle){ h.give(A,own); h.go(A); A.cur.ap=9; R.ability.use({}); }   // a stance switched on (Vacuum Jump!)
    else h.give(A,own);
    if(x.with){ const w=find(x.with); if(w) h.give(A,w); }
    h.go(A); app.compute(A); return A; };
  if(x.kind==="inc"){ const M=members(x.name,false); if(!M||!M.ent.length) return {r:"unread",why:"not an entry or group: "+x.name};
    const bad=[]; for(const t of M.ent){ if(t===own) continue; const type=own.enemy||t.enemy?"Enemy":"Heroine";
      const blocked=(a,b)=>{ fresh(); const A=h.mk("List",type,"Pussy"); h.give(A,a); h.go(A); return app.reqCheck(b).some(s=>/^Incompatible/.test(s)); };
      const f=blocked(own,t), r=blocked(t,own); if(!f||!r) bad.push(t.n+(f?" (only one way)":r?" (only one way)":"")); }
    return bad.length?{r:"mismatch",why:"can still be taken together with "+own.n+": "+bad.slice(0,6).join(", ")+(bad.length>6?" … ("+bad.length+" of "+M.ent.length+")":"")}:{r:"match",why:""}; }
  if(x.kind==="imm"){ const A=holder(own.enemy?"Enemy":"Heroine"); if(app.immuneTo(A,x.name)||x.name.includes(": ")&&app.immuneTo(A,x.name.split(": ")[1])) return {r:"match",why:""};   /* "Sticky Goop: Gooey Trap": the option's own name */
    const M=members(x.name,true); if(!M) return {r:"unread",why:"no entry, group or Status Effect by that name: "+x.name};
    const bad=M.list.filter(n=>!app.immuneTo(A,n));
    return bad.length?{r:"mismatch",why:own.n+" gives no immunity to "+(M.group?bad.slice(0,6).join(", ")+(bad.length>6?" …":"")+" ("+bad.length+" of "+M.list.length+" in "+x.name+")":x.name)}:{r:"match",why:""}; }
  return {r:"unread",why:"no test for kind "+x.kind}; }
if(typeof module!=="undefined"&&module) module.exports=LISTCMP; else window.LISTCMP=LISTCMP;
})();
