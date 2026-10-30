// Limits checker, page side (limits.js reads the rulebook's limit statements into expectations): one limit against the sheet.
//   status  "Lasts 3 Turns." under a Status Effect's heading → the sheet's STATUS table gives it that many turns
//   once    "Can only be used Once per Battle." in an entry → its record's ability / special (or anything in it) is limited to once
//           per battle / turn (record fields once:"battle" / "turn", or the sheet's own reading of its ability)
// LIMCMP(x,app) → {r: match | mismatch | absent, why}; app = {STATUS, REGS, ABIL, E, abilOnce}. "absent": the limit isn't kept as
// data (code that tracks it itself): the claim stays "built".
(function(){
function LIMCMP(x,app){   // self-contained: the runner passes it to the page as text
  if(x.kind==="status"){ const s=app.STATUS[x.status]; if(!s) return {r:"absent",why:"no Status Effect "+x.status};
    return s.turns===x.turns?{r:"match",why:""}:{r:"mismatch",why:x.status+" lasts "+(s.turns==null?"until removed":s.turns+" turn(s)")+" in the sheet, "+x.turns+" in the rulebook"}; }
  if(x.kind==="once"){ const R=app.REGS[x.owner], e=app.E.find(e=>e.n===x.owner&&e.b!=="Item"); if(!R&&!e) return {r:"absent",why:"no record "+x.owner};
    const found=new Set(); const walk=(v,d)=>{ if(!v||typeof v!=="object"||d>4) return; for(const [k,w] of Object.entries(v)){ if(k==="once"&&typeof w==="string") found.add(w); else walk(w,d+1); } }; walk(R,0);
    if(e&&app.ABIL[e.n]){ const o=app.abilOnce(e,app.ABIL[e.n]); if(o) found.add(o); }
    if(!found.size) return {r:"absent",why:x.owner+" keeps no once limit as data"};
    return found.has(x.per)?{r:"match",why:""}:{r:"mismatch",why:x.owner+": once per "+[...found].join(" / ")+" in the sheet, once per "+x.per+" in the rulebook"}; }
  return {r:"absent",why:"no test for kind "+x.kind}; }
if(typeof module!=="undefined"&&module) module.exports=LIMCMP; else window.LIMCMP=LIMCMP;
})();
