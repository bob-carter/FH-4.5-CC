reset(); AUTO.rollLimit=false; if(!window.__testRand){ let s=12345; window.__testRand=()=>{ s=(s*16807)%2147483647; return s/2147483647; }; }
const sens=(st,zone,extra,label,o)=>{ go(st); Object.assign(st.roll,{zone,src:"Lewd",cloth:"auto",sovr:false},o||{}); doSensRoll(extra||0,label||"test"); st.roll.sovr=false; };
const h={mk,give,near,go,roll,accept,sens,entry,ST:()=>ST};
const OUT49=[]; const S=JSON.stringify;
const fresh=()=>{ TABS.length=0; ENC={groups:[],rel:{}}; };
const pair=()=>{ fresh(); const A=h.mk("Placer","Heroine","Both"), X=h.mk("Wearer","Enemy","Both"); h.near(A,X); [A,X].forEach(t=>{ h.go(t); ACT.startBattle(); t.cur.ap=9; }); return [A,X]; };
const rule=(id,text,f)=>{ try{ const [e,g]=f(); OUT49.push((S(e)===S(g)?"PASS ":"FAIL ")+id+"\n  exp "+S(e).slice(0,600)+"\n  got "+S(g).slice(0,600)); }catch(err){ OUT49.push("CRASH "+id+" "+String(err&&err.stack||err).slice(0,400)); } };
