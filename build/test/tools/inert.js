// node inert.js [filter] → the with-and-without comparison: every entry's scenario (both variants) run as usual and again with a
// "null twin" in its place (harness.js TEST.twin). An entry whose runs match the twin's at every step does nothing of its own in
// the generic script: either it is a rule only a specific situation reaches (its claims need a test of their own), or it is not
// automated although its claims say "built". Also lists the "by hand" markers its log printed and its IMPL note (the sheet's own
// list of entries applied by hand). Each scenario has 20 s; one that doesn't finish is listed as a timeout and the page reloaded.
// Prints progress every 100 scenarios. Writes build/test/last-inert.json.
let pw; try{ pw=require("playwright"); }catch(e){ pw=require("/opt/node22/lib/node_modules/playwright"); }
const { chromium } = pw; const fs = require("fs"), path = require("path");
const { spawn } = require("child_process");
const filter = process.argv[2] || "";
(async () => {
  const srv = spawn("node", [path.join(__dirname, "..", "serve.js"), "8766"], { stdio: "ignore" }); await new Promise(r => setTimeout(r, 600));
  const browser = await chromium.launch(fs.existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {});
  let page;
  const open = async () => {
    if (page) await page.close().catch(() => {});
    page = await browser.newPage();
    await page.goto("http://localhost:8766/"); await page.waitForTimeout(1500);
    await page.evaluate(async () => { window.__T = await load("#appB", current()); });
  };
  try {
    await open();
    const ids = await page.evaluate(f => window.__T.list().filter(id => /\|[HE]$/.test(id) && !id.startsWith("setup:") && (!f || id.includes(f))), filter);
    const impl = await page.evaluate(() => document.querySelector("#appB").contentWindow.IMPL || {});
    const out = [], t0 = Date.now();
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const r = await Promise.race([
        page.evaluate(x => window.__T.twin(x).catch(e => ({ id: x, err: String(e && e.message || e) })), id),
        new Promise(res => setTimeout(() => res({ id, timeout: 1 }), 20000))
      ]).catch(e => ({ id, err: String(e && e.message || e) }));
      if (r && r.timeout) { console.log("timeout: " + id); await open(); }
      out.push(r);
      if ((i + 1) % 100 === 0) console.log((i + 1) + " / " + ids.length + " · " + Math.round((Date.now() - t0) / 1000) + " s");
    }
    const by = {};
    out.filter(Boolean).forEach(r => {
      const [eid] = String(r.id).split("|"), b = r.b || eid.split(":")[0], e = r.e || eid.slice(b.length + 1);
      const o = (by[b + ":" + e] = by[b + ":" + e] || { e, b, acts: [], markers: [], err: "", timeout: 0 });
      o.acts.push(...(r.acts || [])); o.markers.push(...(r.markers || []));
      if (r.err && !o.err) o.err = r.err; if (r.timeout) o.timeout = 1;
    });
    const rows = Object.values(by).map(o => Object.assign(o, { acts: [...new Set(o.acts)], markers: [...new Set(o.markers)], impl: impl[o.e] ? impl[o.e].s + ": " + (impl[o.e].m || "") : "" }));
    const inert = rows.filter(o => !o.acts.length && !o.timeout), logOnly = rows.filter(o => o.acts.length && o.acts.every(a => / \(log only\)$/.test(a)));
    fs.writeFileSync(path.join(__dirname, "..", "last-inert.json"), JSON.stringify({ when: new Date().toISOString(), rows }, null, 1) + "\n");
    console.log(rows.length + " entries: " + inert.length + " do nothing in the generic script, " + logOnly.length + " only log, " + rows.filter(o => o.markers.length).length + " print a by-hand marker, " + rows.filter(o => o.impl).length + " have an IMPL note, " + rows.filter(o => o.timeout).length + " timed out");
  } catch (e) { console.log("ERROR", e.message); }
  await browser.close(); srv.kill();
})();
