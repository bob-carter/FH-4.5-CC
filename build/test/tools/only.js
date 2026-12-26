// node only.js <port> <regex> : the rules whose id matches, in the runner's page (rules.js with a filter)
const {spawn}=require("child_process"),path=require("path"),{chromium}=require(path.resolve("node_modules/playwright"));const [port,rx]=process.argv.slice(2);
setTimeout(()=>{console.log("WATCHDOG");process.exit(2)},58000).unref();
(async()=>{const srv=spawn("node",["build/test/serve.js",port],{stdio:"ignore"});await new Promise(r=>setTimeout(r,500));const b=await chromium.launch();try{const p=await b.newPage();p.on("pageerror",e=>console.log("PAGEERR",String(e).slice(0,300)));
 await p.route("**/build/test/rules.js*",async r=>{const q=await r.fetch();let t=await q.text();t=t.replace("const rule=(id,text,f)=>try_","const rule=(id,text,f)=>!"+new RegExp(rx)+".test(id)?0:try_");await r.fulfill({response:q,body:t});});
 await p.goto("http://localhost:"+port+"/");await p.waitForTimeout(1200);await p.evaluate(()=>{window.__rules=undefined;rulesCheck()});await p.waitForFunction(()=>window.__rules!==undefined,null,{timeout:50000});
 const o=await p.evaluate(()=>window.__rules);const L=Array.isArray(o)?o:o.results||o.rows||o;console.log(typeof L==="object"&&!Array.isArray(L)?JSON.stringify(L).slice(0,3000):L.filter(x=>!x.ok&&!x.pass).map(x=>JSON.stringify(x).slice(0,700)).join("\n")||"all pass "+L.length);
}catch(e){console.log("ERR",e.message.slice(0,300))}finally{await b.close();srv.kill();}})();
