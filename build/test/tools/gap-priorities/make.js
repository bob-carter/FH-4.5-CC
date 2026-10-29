// Regenerates gap-priorities.html (run from the project root): node build/test/tools/gap-priorities/make.js
// gapdump.js groups every gap claim by its owner entry (gaps-by-entry.json); classify.js maps entries to shared systems and
// effort (report-data.json; its MAP / EFF / BUG tables are hand-kept); the template's "Fixed in this pass" and "Suggested order"
// text is hand-written and needs updating before a new run.
const {execFileSync}=require("child_process"), fs=require("fs"), path=require("path"), d=__dirname;
execFileSync(process.execPath,[path.join(d,"gapdump.js")],{stdio:["ignore","ignore","inherit"]});
execFileSync(process.execPath,[path.join(d,"classify.js")],{stdio:"inherit"});
const D=JSON.parse(fs.readFileSync(path.join(d,"report-data.json"),"utf8"));
const h=fs.readFileSync(path.join(d,"report-template.html"),"utf8").replace("__DATA__",()=>JSON.stringify(D).replace(/</g,"\u003c")).replace("__DATE__",new Date().toISOString().slice(0,10));
fs.writeFileSync("gap-priorities.html",h); console.log("wrote gap-priorities.html");
