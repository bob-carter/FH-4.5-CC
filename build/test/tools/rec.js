// node rec.js jobs.json → re-records golden scenarios: jobs.json is [[filter, reason], …] (filter as in the runner's box)
let pw; try{ pw=require("playwright"); }catch(e){ pw=require("/opt/node22/lib/node_modules/playwright"); }
const { chromium } = pw; const fs = require("fs"), path = require("path");
const { spawn } = require("child_process");
const JOBS = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
(async () => {
  const srv = spawn("node", [path.join(__dirname, "..", "serve.js"), "8766"], { stdio: "ignore" }); await new Promise(r => setTimeout(r, 600));
  const browser = await chromium.launch(fs.existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {}); const page = await browser.newPage();
  await page.goto("http://localhost:8766/"); await page.waitForTimeout(1500);
  // a job's filter can be an array of exact scenario ids: they are re-recorded in one pass
  for (let [filter, why] of JOBS) {
    if (Array.isArray(filter)) filter = "ids:" + filter.join(",,");
    await page.evaluate(([f, w]) => { window.__last = undefined; document.querySelector("#filter").value = f; document.querySelector("#why").value = w; return record(); }, [filter, why]);
    await page.waitForFunction(() => window.__last !== undefined, null, { timeout: 600000 });
    console.log(filter.slice(0, 80), "→", await page.evaluate(() => document.querySelector("#summary").innerText));
  }
  await page.evaluate(() => { document.querySelector("#filter").value = ""; document.querySelector("#why").value = ""; });
  await browser.close(); srv.kill();
})();
