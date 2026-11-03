// runs build/test/files.js on the current sheet in a new page of an open browser (check-all.js, pw.js files); saves last-files.json
const fs = require("fs"), path = require("path");
const TEST = path.join(__dirname, "..");
async function runFiles(browser, port) {
  const name = JSON.parse(fs.readFileSync(path.join(TEST, "..", "version.json"), "utf8")).name;
  const page = await browser.newPage(), errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  await page.goto(`http://localhost:${port}/${encodeURIComponent(name)}.html`);
  await page.waitForTimeout(1200);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(fs.readFileSync(path.join(TEST, "files.js"), "utf8"));
  const res = await page.evaluate(() => window.FILES_CHECK());
  await page.evaluate(() => localStorage.clear());
  await page.close();
  fs.writeFileSync(path.join(TEST, "last-files.json"), JSON.stringify(res, null, 1));
  return { res, errs: errs.filter(e => !/example\.com|Content Security Policy|net::ERR_FAILED|Failed to fetch/.test(e)) };
}
module.exports = { runFiles };
