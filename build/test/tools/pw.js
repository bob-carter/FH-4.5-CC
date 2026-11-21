// node pw.js runner <fn>          → runs runAll / interactions / tables / rulesCheck on the test runner, prints the summary
// node pw.js files               → runs the character-file checks (files.js) on the sheet
// node pw.js sheet <script.js>    → loads the sheet, evaluates the script's body as an async function, prints its return value
//   (scripts usually start with lib.js: node pw.js sheet <(cat lib.js mytest.js); end them with `return out.join("\n");`)
// env: INSPECT=<scenario or interaction id> (with runner inspect / interactions), MAX=<chars of JSON to print>
const { spawn } = require("child_process"), fs = require("fs"), path = require("path");
let pw; try{ pw=require("playwright"); }catch(e){ pw=require("/opt/node22/lib/node_modules/playwright"); }
const { chromium } = pw;

const ROOT = path.join(__dirname, "..", "..", ".."), PORT = 8766;
(async () => {
  const srv = spawn("node", [path.join(ROOT, "build/test/serve.js"), String(PORT)], { stdio: "ignore" });
  await new Promise(r => setTimeout(r, 600));
  const browser = await chromium.launch(fs.existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {});
  const page = await browser.newPage();
  const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  try {
    const [mode, arg] = process.argv.slice(2);
    if (mode === "runner") {
      await page.goto(`http://localhost:${PORT}/`); await page.waitForTimeout(1500);
      if (process.env.INSPECT) await page.evaluate(v => { document.querySelector("#inspectId").value = v; }, process.env.INSPECT);
      await page.evaluate(f => window[f](), arg);
      if (arg === "inspect") { await page.waitForFunction(() => !/Running/.test(document.querySelector("#detail").textContent), null, { timeout: 600000, polling: 1000 }); console.log(await page.evaluate(() => document.querySelector("#detail").innerText)); throw new Error("done"); }
      const key = { runAll: "__last", interactions: "__inter", tables: "__tables", rulesCheck: "__rules" }[arg];
      await page.waitForFunction(k => window[k] !== undefined, key, { timeout: 1800000, polling: 2000 });
      await page.waitForTimeout(500);
      const out = await page.evaluate(k => window[k], key);
      const summary = await page.evaluate(() => (document.querySelector("#summary") || {}).innerText || "");
      console.log(summary); console.log(JSON.stringify(out, null, 1).slice(0, +process.env.MAX || 6000));
      if (process.env.INSPECT) console.log(await page.evaluate(() => document.querySelector("#detail").innerText));
    } else if (mode === "files") {
      const { runFiles } = require("./files-run.js"); const r = await runFiles(browser, PORT);
      console.log(r.res.map(x => (x.pass ? "PASS " : "FAIL ") + x.id + (x.pass ? "" : ": expected " + x.expect + ", got " + x.got)).join("\n")); if (r.errs.length) console.log("PAGE ERRORS:\n" + r.errs.join("\n"));
    } else {
      const V = JSON.parse(fs.readFileSync(path.join(ROOT, "build/version.json"), "utf8"));
      await page.goto(`http://localhost:${PORT}/${encodeURIComponent(V.name)}.html`); await page.waitForTimeout(1200);
      const body = fs.readFileSync(arg, "utf8");
      const out = await page.evaluate(`(async()=>{ ${body} })()`);
      console.log(typeof out === "string" ? out : JSON.stringify(out, null, 1));
    }
  } catch (e) { console.log("DRIVER ERROR", e.message); }
  if (errs.length) console.log("CONSOLE ERRORS:\n" + errs.join("\n"));
  await browser.close(); srv.kill();
})();
