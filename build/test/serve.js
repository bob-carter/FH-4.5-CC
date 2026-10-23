// Test server: node build/test/serve.js [port]  (default 8766; the preview config "tests" starts it)
// Serves the project folder, and lets the runner page save results into build/test/:
//   POST /__save?name=<file>.json   body = JSON   → build/test/<file>.json
//   POST /__baseline                              → copies the current build to build/test/baseline.html
const http=require("http"), fs=require("fs"), path=require("path");
const ROOT=path.join(__dirname,"..",".."), TEST=__dirname, PORT=+process.argv[2]||8766;
const TYPES={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".css":"text/css",".md":"text/plain; charset=utf-8",".txt":"text/plain; charset=utf-8"};
const VER=()=>JSON.parse(fs.readFileSync(path.join(ROOT,"build","version.json"),"utf8"));
http.createServer((req,res)=>{
  const u=new URL(req.url,"http://x"); const send=(code,body,type)=>{ res.writeHead(code,{"Content-Type":type||"text/plain; charset=utf-8","Cache-Control":"no-store"}); res.end(body); };
  if(req.method==="POST"){ let body=""; req.on("data",c=>body+=c); req.on("end",()=>{
    if(u.pathname==="/__save"){ const name=u.searchParams.get("name")||""; if(!/^[\w.-]+\.json$/.test(name)) return send(400,"bad name"); try{ JSON.parse(body); }catch(e){ return send(400,"not JSON"); } fs.writeFileSync(path.join(TEST,name),body); return send(200,"saved "+name); }
    if(u.pathname==="/__baseline"){ fs.copyFileSync(path.join(ROOT,VER().name+".html"),path.join(TEST,"baseline.html")); return send(200,"baseline saved"); }
    send(404,"unknown"); }); return; }
  let p=decodeURIComponent(u.pathname); if(p==="/") p="/build/test/runner.html"; const f=path.normalize(path.join(ROOT,p));
  if(!f.startsWith(ROOT)) return send(403,"no"); fs.readFile(f,(err,data)=>{ if(err) return send(404,"not found"); send(200,data,TYPES[path.extname(f)]||"application/octet-stream"); });
}).listen(PORT,()=>console.log("test server on http://localhost:"+PORT));
