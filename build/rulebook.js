// Rulebook reader: node build/rulebook.js [export.html] → "Rulebook.html" in the project folder (git-ignored, not in the zips; the
// user's own copy). A searchable offline copy of the rules author's Google Doc, styled like the simulator.
// Built from the Doc's HTML export (downloaded when no file is given; about 70 MB with images), not from the flattened text the sheet
// imports: tables keep their cells (and the lists inside them), paragraphs their bold / italic, and the Doc's own links to its headings
// and bookmarks work. Images are left out. The books are split where tools/gdoc-import.js splits them; each book is cut into sections
// at the Doc's headings and at every entry name the sheet knows (window.DB in the built sheet), so the section list and the search
// land on whole entries. One file, no network once built.
const fs = require("fs"), path = require("path"), https = require("https");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "Rulebook.html");
const DOC_ID = "1rzu_bKwJCISiIQ2dZ130WgTCeXrTQlEp190v9d8jKLI";
const V = JSON.parse(fs.readFileSync(path.join(__dirname, "version.json"), "utf8"));

function get(url, n = 0) {
  return new Promise((ok, no) =>
    https
      .get(url, { headers: { "User-Agent": "Mozilla/5.0" }, timeout: 300000 }, r => {
        if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && n < 5) {
          r.resume();
          return get(r.headers.location, n + 1).then(ok, no);
        }
        if (r.statusCode !== 200) return no(new Error("HTTP " + r.statusCode));
        const b = [];
        r.on("data", c => b.push(c));
        r.on("end", () => ok(Buffer.concat(b).toString("utf8")));
      })
      .on("timeout", function () {
        this.destroy(new Error("timeout"));
      })
      .on("error", no)
  );
}

// ---- a small HTML tree (the export is well formed)
const VOID = new Set(["br", "img", "hr", "meta", "link", "col", "input"]);
function parse(html) {
  const root = { tag: "#root", attrs: {}, kids: [] }, stack = [root];
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z0-9]+)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[5] != null) { top.kids.push(m[5]); continue; }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase();
    if (m[1]) {
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break; }
      continue;
    }
    const attrs = {};
    (m[3] || "").replace(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g, (x, k, a, b, c) => (attrs[k.toLowerCase()] = a ?? b ?? c ?? ""));
    const el = { tag, attrs, kids: [] };
    top.kids.push(el);
    if (!VOID.has(tag) && !m[4]) stack.push(el);
  }
  return root;
}
const ENT = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", divide: "÷", times: "×", frac14: "¼", frac12: "½", frac34: "¾", ge: "≥", le: "≤", ne: "≠", plusmn: "±", minus: "−", deg: "°", middot: "·", bull: "•", rarr: "→", larr: "←", trade: "™", copy: "©", reg: "®", infin: "∞", hearts: "♥" };
const decode = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, k) => (k[0] === "#" ? String.fromCodePoint(k[1] === "x" || k[1] === "X" ? parseInt(k.slice(2), 16) : +k.slice(1)) : ENT[k] ?? m));
const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const textOf = n =>
  typeof n === "string" ? decode(n) : n.tag === "br" ? " " : n.kids.map(textOf).join("") + (/^(p|li|td|th|hd)$/.test(n.tag) ? " " : "");
const norm = s => s.replace(/\s+/g, " ").trim();

(async () => {
  const src = process.argv[2];
  const html = src ? fs.readFileSync(src, "utf8") : await get("https://docs.google.com/document/d/" + DOC_ID + "/export?format=html");
  // the Doc's classes that mean bold / italic / underline
  const css = (html.match(/<style[^>]*>([\s\S]*?)<\/style>/i) || [, ""])[1];
  const fmt = {};
  css.replace(/\.(c\d+)\{([^}]*)\}/g, (m, c, d) => {
    const f = [];
    if (/font-weight:\s*(700|bold)/.test(d)) f.push("b");
    if (/font-style:\s*italic/.test(d)) f.push("i");
    if (/text-decoration:\s*underline/.test(d) && !/color:\s*#1155cc/.test(d)) f.push("u");
    if (f.length) fmt[c] = f;
  });
  const body = parse(html.slice(html.indexOf("<body")).replace(/<img[^>]*>/gi, ""));
  const bodyEl = body.kids.find(k => k.tag === "body") || body;
  // every id the Doc defines (headings, bookmarks): links to them stay inside the page
  const ids = new Set();
  (function walk(n) { if (typeof n === "string") return; if (n.attrs && n.attrs.id) ids.add(n.attrs.id); n.kids.forEach(walk); })(bodyEl);
  const href = h => {
    h = decode(h || "");
    const q = /google\.com\/url\?q=([^&]+)/.exec(h);
    if (q) h = decodeURIComponent(q[1]);
    const bm = /[#%23](?:bookmark=|heading=)?((?:id|kix|h)\.[\w.-]+)/.exec(h.replace(/%3D/gi, "=").replace(/%23/g, "#"));
    if (bm && ids.has(bm[1])) return "#" + bm[1];
    if (/^#/.test(h)) return ids.has(h.slice(1)) ? h : "";
    if (/docs\.google\.com\/document\/d\/1rzu_bKwJCISiIQ2dZ130WgTCeXrTQlEp190v9d8jKLI/.test(h)) return "";
    return /^https?:/.test(h) ? h : "";
  };
  // the cleaned HTML of a node: only structure, emphasis, links and anchors
  const KEEP = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "table", "tbody", "tr", "td", "th", "hr"]);
  function out(n) {
    if (typeof n === "string") return esc(decode(n)).replace(/ /g, " ");
    const inner = n.kids.map(out).join("");
    const t = n.tag;
    if (t === "br") return "<br>";
    if (t === "a") {
      const id = n.attrs.id && ids.has(n.attrs.id) ? ' id="' + esc(n.attrs.id) + '"' : "";
      const h = n.attrs.href ? href(n.attrs.href) : "";
      if (h) return "<a" + id + ' href="' + esc(h) + '"' + (h[0] === "#" ? "" : ' target="_blank" rel="noopener"') + ">" + inner + "</a>";
      return id ? "<a" + id + "></a>" + inner : inner;
    }
    if (t === "span") {
      const f = [...new Set((n.attrs.class || "").split(/\s+/).flatMap(c => fmt[c] || []))];
      return f.reduce((s, x) => "<" + x + ">" + s + "</" + x + ">", inner);
    }
    if (KEEP.has(t)) {
      if (t === "p" && !norm(textOf(n)) && !/ id=/.test(inner)) return "";
      if (t === "tbody") return inner;
      let a = "";
      if (n.attrs.id && ids.has(n.attrs.id)) a += ' id="' + esc(n.attrs.id) + '"';
      if ((t === "td" || t === "th") && +n.attrs.colspan > 1) a += ' colspan="' + +n.attrs.colspan + '"';
      if ((t === "td" || t === "th") && +n.attrs.rowspan > 1) a += ' rowspan="' + +n.attrs.rowspan + '"';
      if (t === "ol" && +n.attrs.start > 1) a += ' start="' + +n.attrs.start + '"';
      if (t === "hr") return "<hr>";
      if (t === "table") return '<div class="tw"><table>' + inner + "</table></div>";
      return "<" + t + a + ">" + inner + "</" + t + ">";
    }
    return inner;
  }
  // top-level blocks with their plain lines (as the sheet's import writes them), to find the books and the entry names
  const flat = [];
  (function lift(n) {
    for (const k of n.kids) {
      if (typeof k === "string") { if (norm(decode(k))) flat.push(k); continue; }
      if (["div", "span", "a"].includes(k.tag) && !k.attrs.href) { lift(k); continue; }
      flat.push(k);
    }
  })(bodyEl);
  const blocks = flat.map(n => {
    let lines = [];
    if (typeof n === "string") lines = [norm(decode(n))];
    else if (n.tag === "table") lines = n.kids.flatMap(function rows(x) { return typeof x === "string" ? [] : x.tag === "tr" ? [x.kids.filter(c => typeof c !== "string").map(c => norm(textOf(c))).join(" | ")] : x.kids.flatMap(rows); });
    else if (n.tag === "ul" || n.tag === "ol") lines = n.kids.filter(c => typeof c !== "string").map(c => "- " + norm(textOf(c)));
    else lines = [norm(textOf(n))];
    lines = lines.filter(Boolean);
    const sep = lines.length === 1 && /^一{2,}$/.test(lines[0]);
    return { n, lines, html: sep ? "<hr>" : typeof n === "string" ? "<p>" + esc(norm(decode(n))) + "</p>" : out(n), head: typeof n !== "string" && /^h[1-4]$/.test(n.tag) ? +n.tag[1] : 0 };
  }).filter(b => b.lines.length || /id=/.test(b.html));
  // the books, at the starts tools/gdoc-import.js uses
  const first = b => (b && b.lines[0]) || "";
  const nb = i => { for (let j = i + 1; j < blocks.length; j++) if (blocks[j].lines.length) return blocks[j]; return null; };
  const BOOKS = [
    ["Base Mechanics", () => true],
    ["Body Characteristics", i => first(blocks[i]) === "Body" && first(nb(i)) === "- General Attributes"],
    ["Soul Characteristics", i => first(blocks[i]) === "Soul" && first(nb(i)) === "Idios Kosmos"],
    ["Items", i => first(blocks[i]) === "Item Rules & Weight Capacity (WC)"],
    ["Magic Traits", i => first(blocks[i]) === "Magic" && first(nb(i)) === "- Elemental"],
    ["Physical Traits", i => first(blocks[i]) === "Physical" && first(nb(i)) === "- Damage"],
    ["Curses & Blessings", i => first(blocks[i]) === "- Blessing List" || (blocks[i].lines.includes("- Blessing List") && blocks[i].lines.length < 6)],
    ["", i => /^Sunbeam, the Sunlight Superheroine/.test(first(blocks[i]))]
  ];
  const at = BOOKS.map(([n, t], k) => { if (!k) return 0; const i = blocks.findIndex((_, j) => t(j)); if (i < 0) throw new Error("start of " + (n || "the art section") + " not found"); return i; });
  // the curses book starts at its own heading just before its contents list
  for (let k = 1; k < at.length; k++) if (at[k] <= at[k - 1]) throw new Error((BOOKS[k][0] || "art") + " starts before " + BOOKS[k - 1][0]);
  // the entry names the sheet knows
  const sheet = fs.readFileSync(path.join(ROOT, V.name + ".html"), "utf8");
  const i0 = sheet.indexOf("window.DB=") + 10, i1 = sheet.indexOf("</script>", i0);
  let raw = sheet.slice(i0, i1).trim();
  if (raw.endsWith(";")) raw = raw.slice(0, -1);
  const DB = JSON.parse(raw.split("<\\/script").join("</script"));
  const NAMES = new Set(DB.entries.map(e => e.n).concat((DB.clothing || []).map(c => c.n)));
  const isEntry = b => b.lines.length === 1 && b.lines[0].length < 70 && NAMES.has(b.lines[0]) && (b.n.tag === "p" || /^h\d$/.test(b.n.tag || ""));
  // sections: a heading, or an entry name the sheet knows, starts one
  const books = BOOKS.slice(0, -1).map(([name], k) => {
    const L = blocks.slice(at[k], at[k + 1]);
    const secs = [];
    let cur = { t: name, lv: 1, h: [], x: [] };
    for (const b of L) {
      // Base Mechanics: the Doc's headings only (its sample character sheets name Traits on their own lines)
      const lv = b.head || (k && isEntry(b) ? 4 : 0);
      if (lv && norm(b.lines.join(" "))) {
        if (cur.h.length || cur.x.length) secs.push(cur);
        cur = { t: b.lines.join(" "), lv, h: [], x: [], id: (b.html.match(/ id="([^"]+)"/) || [])[1] };
        continue;
      }
      cur.h.push(b.html);
      cur.x.push(b.lines.join("\n"));
    }
    secs.push(cur);
    return { n: name, s: secs.map(s => ({ t: s.t, lv: s.lv, id: s.id || "", h: s.h.join(""), x: s.x.join("\n") })) };
  });
  // a link to an id in another book: the reader opens that book
  const where = {};
  books.forEach((b, bi) => b.s.forEach((s, si) => { if (s.id) where[s.id] = [bi, si]; (s.h.match(/ id="([^"]+)"/g) || []).forEach(m => (where[m.slice(5, -1)] = [bi, si])); }));
  const data = JSON.stringify({ b: books, w: where }).replace(/<\/script/gi, "<\\/script");
  const imported = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(OUT, page(data, imported));
  console.log("wrote " + OUT + ": " + books.map(b => b.n + " " + b.s.length).join(", ") + " sections, " + Math.round(fs.statSync(OUT).size / 1024) + " KB");
  process.exit(0);
})().catch(e => { console.error("✕ " + e.message); process.exit(1); });

// ---- the page: the simulator's tokens (build/src/style.css), its header, pills, segmented control and panes
function page(data, imported) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fallen Heroine 4.5 Rulebook</title>
<style>
:root{--bg:#e9edf2;--panel:#f6f8fa;--panel2:#ffffff;--line:#c9d2dd;--text:#1d2733;--muted:#5b6b7d;--chip:#e3e9f0;--accent:#3f6e9e;--accentText:#ffffff;--good:#2e8b57;--hl:#d6e4f3;--mark:#ffe58a;--input:#ffffff;--shadow:0 6px 24px #1d27331f}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#0f1318;--panel:#161d25;--panel2:#1a222c;--line:#2b3644;--text:#e4eaf0;--muted:#9aa8b7;--chip:#1e2731;--accent:#7d9bbf;--accentText:#0c141e;--good:#2e8b57;--hl:#1d2a3a;--mark:#5a4b10;--input:#0f1318;--shadow:0 8px 28px #0009}}
:root[data-theme="dark"]{--bg:#0f1318;--panel:#161d25;--panel2:#1a222c;--line:#2b3644;--text:#e4eaf0;--muted:#9aa8b7;--chip:#1e2731;--accent:#7d9bbf;--accentText:#0c141e;--good:#2e8b57;--hl:#1d2a3a;--mark:#5a4b10;--input:#0f1318;--shadow:0 8px 28px #0009}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;scroll-padding-top:110px}
body{margin:0;background:var(--bg);color:var(--text);font:14px/1.55 system-ui,"Segoe UI",Roboto,sans-serif}
a{color:var(--accent)}
header.top{position:sticky;top:0;z-index:30;background:color-mix(in srgb,var(--panel) 92%,transparent);backdrop-filter:blur(6px);border-bottom:1px solid var(--line)}
.btop1{display:flex;align-items:center;gap:8px 10px;padding:8px 16px;flex-wrap:wrap}
.bbrand{font-weight:700;font-size:16px;white-space:nowrap}
.pill{background:var(--chip);border:1px solid var(--line);border-radius:999px;padding:1px 7px;font-size:11px;font-weight:700;color:var(--accent);white-space:nowrap}
.btop1 .sp{flex:1}
.srch{display:flex;gap:6px;flex:1 1 260px;max-width:460px}
input,select,button{font:inherit;color:var(--text);background:var(--input);border:1px solid var(--line);border-radius:6px;padding:5px 8px;min-width:0}
input{flex:1}
button{background:var(--chip);cursor:pointer;white-space:nowrap}
button:hover{filter:brightness(1.08)}
button.sm{padding:2px 8px;font-size:12px}
.btop2{display:flex;gap:6px;align-items:center;padding:0 16px 8px;overflow-x:auto;scrollbar-width:thin}
.bseg{display:inline-flex;background:var(--chip);border:1px solid var(--line);border-radius:999px;overflow:hidden;flex:none}
.bseg button{border:0;border-radius:0;background:transparent;padding:4px 12px;font-size:13px}
.bseg button.on{background:var(--accent);color:var(--accentText);font-weight:700}
#secsel{display:none}
.wrap{display:grid;grid-template-columns:270px minmax(0,1fr);gap:14px;max-width:1240px;margin:0 auto;padding:14px 16px 80px}
nav.toc{position:sticky;top:96px;align-self:start;max-height:calc(100vh - 110px);overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:6px;scrollbar-width:thin}
nav.toc .tf{width:100%;margin:2px 0 6px}
nav.toc a{display:block;padding:3px 8px;border-radius:6px;color:var(--text);text-decoration:none;font-size:13px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
nav.toc a.l1{font-weight:700;margin-top:6px}nav.toc a.l2{padding-left:16px;font-weight:600}nav.toc a.l3{padding-left:24px}nav.toc a.l4{padding-left:30px;color:var(--muted)}
nav.toc a:hover{background:var(--chip)}nav.toc a.on{background:var(--hl);color:var(--text)}
main{min-width:0}
.pane{background:var(--panel);border:1px solid var(--line);border-top:3px solid var(--good);border-radius:12px;padding:0 6px 6px;margin-bottom:12px}
.bhead{background:var(--panel2);border-bottom:1px solid var(--line);border-radius:10px 10px 0 0;margin:0 -6px 6px;padding:10px 14px;display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.bdisp{font-family:Georgia,"Times New Roman",serif;font-variant:small-caps;letter-spacing:.04em;font-size:21px}
.bhead .muted{margin-left:auto}
.muted{color:var(--muted);font-size:12px}
section{content-visibility:auto;contain-intrinsic-size:auto 300px;padding:8px 10px;border-radius:8px;overflow-wrap:break-word}
section+section{border-top:1px solid var(--line)}
section>h2{margin:4px 0 6px;color:var(--text);font-weight:700}
section.l1>h2{font-family:Georgia,"Times New Roman",serif;font-variant:small-caps;letter-spacing:.04em;font-size:20px;color:var(--accent)}
section.l2>h2{font-size:17px;color:var(--accent)}section.l3>h2{font-size:15px}
section.l4>h2{font-family:Georgia,"Times New Roman",serif;font-variant:small-caps;letter-spacing:.03em;font-size:17px}
section h1,section h2:not(:first-child),section h3,section h4,section h5,section h6{font-size:14px;margin:10px 0 4px;color:var(--accent)}
p{margin:6px 0}ul,ol{margin:6px 0;padding-left:22px}li{margin:2px 0}hr{border:0;border-top:1px dashed var(--line);margin:12px 0}
.tw{overflow-x:auto;margin:8px 0;border:1px solid var(--line);border-radius:8px;background:var(--panel2)}
table{border-collapse:collapse;width:100%;font-size:13px}
td,th{padding:5px 8px;border-bottom:1px solid var(--line);border-right:1px solid var(--line);text-align:left;vertical-align:top}
tr:last-child>td{border-bottom:0}td:last-child{border-right:0}
td p{margin:2px 0}td ul,td ol{margin:2px 0;padding-left:18px}
tr:first-child>td{background:var(--chip)}
mark{background:var(--mark);color:inherit;border-radius:2px}
.flash{outline:2px solid var(--accent);outline-offset:2px}
#res{display:none}
.hit{display:block;background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:8px 12px;margin:8px 0;color:inherit;text-decoration:none}
.hit:hover{border-color:var(--accent)}
.hit b{font-family:Georgia,"Times New Roman",serif;font-variant:small-caps;font-size:15px}.hit small{color:var(--muted);display:block;font-size:11px;text-transform:uppercase;letter-spacing:.05em}
#top{position:fixed;right:14px;bottom:14px;border-radius:999px;width:42px;height:42px;padding:0;box-shadow:var(--shadow)}
@media (max-width:820px){.wrap{grid-template-columns:1fr;padding:10px 10px 80px}nav.toc{display:none}#secsel{display:block;flex:1 1 100%;max-width:none}.btop2{flex-wrap:wrap;overflow:visible}.bseg{max-width:100%;overflow-x:auto;scrollbar-width:none}.bdisp{font-size:18px}html{scroll-padding-top:190px}}
</style></head><body>
<header class="top">
 <div class="btop1"><span class="bbrand">Fallen Heroine 4.5</span><span class="pill">Rulebook</span><span class="muted">${esc(V.version ? "Simulator v" + V.version + " · " : "")}text of ${imported}</span><span class="sp"></span>
  <div class="srch"><input id="q" type="search" placeholder="Search every book (all words)" autocomplete="off" enterkeyhint="search"><button id="x" class="sm" aria-label="Clear the search">✕</button></div>
  <button id="theme" class="sm" title="Light / dark">◐</button></div>
 <div class="btop2"><span class="bseg" id="books"></span><select id="secsel" aria-label="Section"></select></div>
</header>
<div class="wrap"><nav class="toc" id="toc" aria-label="Sections"><input class="tf" id="tf" type="search" placeholder="Filter sections"><div id="tocl"></div></nav>
<main><div id="res" class="pane"></div><div id="doc" class="pane"></div></main></div>
<button id="top" aria-label="Back to top">↑</button>
<script>
const D=${data}, B=D.b;
const $=s=>document.querySelector(s), esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const st=(k,v)=>{ try{ if(v===undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
let cur=-1, words=[];
// highlight the search words in the text nodes of a drawn section
function mark(el){ if(!words.length) return; const re=new RegExp("("+words.map(w=>w.replace(/[.*+?^\${}()|[\\]\\\\]/g,"\\\\$&")).join("|")+")","gi"); const W=document.createTreeWalker(el,NodeFilter.SHOW_TEXT); const L=[]; while(W.nextNode()) if(re.test(W.currentNode.nodeValue)) L.push(W.currentNode), re.lastIndex=0;
  L.forEach(n=>{ const s=document.createElement("span"); s.innerHTML=esc(n.nodeValue).replace(re,"<mark>$1</mark>"); n.replaceWith(...s.childNodes); }); }
function openBook(i, si){
  if(i!==cur){ cur=i; const bk=B[i];
    $("#doc").innerHTML='<div class="bhead"><span class="bdisp">'+esc(bk.n)+'</span><span class="muted">'+bk.s.length+' sections</span></div>'+bk.s.map((x,k)=>'<section id="s'+k+'" class="l'+x.lv+'"><h2>'+esc(x.t)+"</h2>"+x.h+"</section>").join("");
    drawToc(); $("#secsel").innerHTML=bk.s.map((x,k)=>"<option value="+k+">"+"\\u00a0\\u00a0".repeat(Math.max(0,x.lv-1))+esc(x.t)+"</option>").join("");
    document.querySelectorAll("#books button").forEach((b,k)=>b.classList.toggle("on",k===i)); }
  if(si!=null){ const el=document.getElementById("s"+si); if(el){ el.scrollIntoView(); $("#secsel").value=si; el.classList.add("flash"); setTimeout(()=>el.classList.remove("flash"),1500); if(words.length){ mark(el); const m=el.querySelector("mark"); if(m) m.scrollIntoView({block:"center"}); } } }
  else scrollTo(0,0);
  st("rb2",[i,si||0]);
}
function drawToc(){ const f=$("#tf").value.trim().toLowerCase(), bk=B[cur];
  $("#tocl").innerHTML=bk.s.map((x,k)=>(!f||x.t.toLowerCase().includes(f))&&(x.lv<4||f||bk.s.length<400||true)?'<a href="#s'+k+'" data-k="'+k+'" class="l'+x.lv+'">'+esc(x.t)+"</a>":"").join(""); }
// search: every word must appear in the section (title or text); results by book and section, the first match as a snippet
const IDX=B.map(b=>b.s.map(x=>(x.t+"\\n"+x.x).toLowerCase()));
let tmr;
function search(){ const q=$("#q").value.trim().toLowerCase(); words=q.split(/\\s+/).filter(w=>w.length>1);
  if(!words.length){ $("#res").style.display="none"; $("#doc").style.display=""; return; }
  const out=[]; let n=0; const hl=s=>esc(s).replace(new RegExp("("+words.map(w=>w.replace(/[.*+?^\${}()|[\\]\\\\]/g,"\\\\$&")).join("|")+")","gi"),"<mark>$1</mark>");
  B.forEach((b,i)=>b.s.forEach((x,k)=>{ const t=IDX[i][k]; if(!words.every(w=>t.includes(w))) return; n++; if(out.length>=200) return;
    const line=x.x.split("\\n").find(s=>s.toLowerCase().includes(words[0]))||x.x.split("\\n")[0]||"", p=line.toLowerCase().indexOf(words[0]), a=Math.max(0,p-60);
    out.push('<a class="hit" href="#" data-b="'+i+'" data-k="'+k+'"><small>'+esc(b.n)+"</small><b>"+hl(x.t)+"</b><div>"+(a?"… ":"")+hl(line.slice(a,a+220))+(line.length>a+220?" …":"")+"</div></a>"); }));
  $("#res").innerHTML='<div class="bhead"><span class="bdisp">Search</span><span class="muted">'+n+" section"+(n===1?"":"s")+(n>200?" (first 200 shown)":"")+"</span></div>"+out.join("");
  $("#res").style.display="block"; $("#doc").style.display="none"; scrollTo(0,0); }
$("#q").addEventListener("input",()=>{ clearTimeout(tmr); tmr=setTimeout(search,250); });
$("#q").addEventListener("keydown",e=>{ if(e.key==="Enter"){ clearTimeout(tmr); search(); e.target.blur(); } });
$("#x").onclick=()=>{ $("#q").value=""; words=[]; search(); };
$("#res").addEventListener("click",e=>{ const a=e.target.closest(".hit"); if(!a) return; e.preventDefault(); $("#res").style.display="none"; $("#doc").style.display=""; openBook(+a.dataset.b,+a.dataset.k); });
$("#books").innerHTML=B.map((b,i)=>'<button data-i="'+i+'">'+esc(b.n)+"</button>").join("");
$("#books").onclick=e=>{ const b=e.target.closest("button"); if(!b) return; words=[]; $("#q").value=""; search(); $("#tf").value=""; openBook(+b.dataset.i); };
$("#secsel").onchange=e=>openBook(cur,+e.target.value);
$("#tf").oninput=drawToc;
$("#toc").addEventListener("click",e=>{ const a=e.target.closest("a[data-k]"); if(!a) return; e.preventDefault(); openBook(cur,+a.dataset.k); });
// the Doc's own links: a heading or bookmark, maybe in another book
$("#doc").addEventListener("click",e=>{ const a=e.target.closest('a[href^="#"]'); if(!a||a.closest("nav")) return; const id=a.getAttribute("href").slice(1), w=D.w[id]; if(!w) return; e.preventDefault(); openBook(w[0],w[1]); const t=document.getElementById(id); if(t&&w[1]!=null) t.scrollIntoView(); });
$("#top").onclick=()=>scrollTo(0,0);
// the theme: the system's, or the one picked here
{ const t=st("rbTheme"); if(t) document.documentElement.dataset.theme=t; }
$("#theme").onclick=()=>{ const dark=document.documentElement.dataset.theme? document.documentElement.dataset.theme==="dark" : matchMedia("(prefers-color-scheme: dark)").matches; const t=dark?"light":"dark"; document.documentElement.dataset.theme=t; st("rbTheme",t); };
// the section list follows the section at the top of the screen
let raf=0; addEventListener("scroll",()=>{ if(raf) return; raf=requestAnimationFrame(()=>{ raf=0; if($("#doc").style.display==="none") return; const el=document.elementFromPoint(Math.min(innerWidth-20,innerWidth/2+140),$("header").offsetHeight+14), sec=el&&el.closest("section"); if(!sec) return; const k=sec.id.slice(1);
  if($("#secsel").value!==k){ $("#secsel").value=k; document.querySelectorAll("#tocl a.on").forEach(a=>a.classList.remove("on")); const a=document.querySelector('#tocl a[data-k="'+k+'"]'); if(a){ a.classList.add("on"); const n=$("#toc"); if(a.offsetTop<n.scrollTop||a.offsetTop>n.scrollTop+n.clientHeight-30) n.scrollTop=a.offsetTop-n.clientHeight/3; } } }); },{passive:true});
const s0=st("rb2")||[0,0];
openBook(Math.min(s0[0]||0,B.length-1),s0[1]||null);
</script></body></html>`;
}
