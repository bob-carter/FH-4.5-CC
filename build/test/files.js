// Character-file checks (IMPORT-EXPORT-PROPOSAL.md): run on the real sheet page, rendering on (check-all.js / pw.js files).
// Each check: {id, rule, expect, got, pass}. Dialogs are answered OK; the page's storage is cleared before and after.
window.FILES_CHECK = async () => {
  const out = [],
    S = JSON.stringify;
  const eq = (id, rule, expect, got) => out.push({ id, rule, expect: S(expect), got: S(got), pass: S(expect) === S(got) });
  // checks of the classic layout's own controls run with the new layout (beta.js) switched off
  const classicOnly = f => async () => {
    const was = SETTINGS.classic;
    SETTINGS.classic = true;
    try {
      return await f();
    } finally {
      SETTINGS.classic = was;
    }
  };
  const try_ = async (id, rule, f) => {
    try {
      await f();
    } catch (e) {
      out.push({ id, rule, expect: "no error", got: String((e && e.stack) || e).slice(0, 300), pass: false });
    }
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const dlg0 = dlg;
  dlg = async () => true; // eslint-disable-line no-global-assign
  const fresh = () => {
    TABS.length = 0;
    ENC = { groups: [], rel: {} };
    try {
      localStorage.clear();
    } catch (e) {}
    openTab(newState(), true);
    commit();
  };

  // ---- part 5: import safety
  await try_("safe.proto", "", async () => {
    const r = readImport('{"__proto__":{"polluted":1},"id":{"name":"A","constructor":{"prototype":{"polluted":2}}},"x":[{"__proto__":{"polluted":3}}]}');
    eq("safe.proto", "Prototype keys (__proto__, constructor, prototype) are dropped at any depth", [undefined, false, false, false],
      [({}).polluted, Object.prototype.hasOwnProperty.call(r.data, "__proto__"), Object.prototype.hasOwnProperty.call(r.data.id, "constructor"), Object.prototype.hasOwnProperty.call(r.data.x[0], "__proto__")]);
  });
  await try_("safe.clean", "", async () => {
    const st = newState();
    st.id.name = "Bad\u0000Name\u0007" + "x".repeat(300);
    st.items = [{ id: "a", key: "Item|Tape", qty: 1e9, eq: true }];
    st.status = [{ name: "Aroused", turns: 7 }];
    st.temps = Array.from({ length: 1000 }, (_, i) => ({ name: "T" + i, mods: {}, turns: 5 }));
    st.id.img = "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=";
    const txt = JSON.stringify(st).replace('"turns":7', '"turns":1e400');
    const r = readImport(txt);
    eq("safe.clean", "Control characters stripped, names capped at 200, Infinity → in range, qty 1–999, temps capped at 200, SVG pictures removed, and the import says so",
      [200, false, 999, 200, false, true],
      [r.data.id.name.length, /[\u0000\u0007]/.test(r.data.id.name), r.data.items[0].qty, r.data.temps.length, "img" in r.data.id, /Cleaned on import/.test(r.fixed)]);
  });
  await try_("safe.size", "", async () => {
    let msg = "";
    try {
      readImport("x".repeat(IMPORT_MAX_BYTES + 1));
    } catch (e) {
      msg = e.message;
    }
    eq("safe.size", "Text over 20 MB is refused before parsing", "the file is over 20 MB", msg);
  });
  await try_("safe.xss", "", async () => {
    fresh();
    window.__xss = 0;
    const P = n => `<img src=x data-xss="${n}" onerror="window.__xss=1"><svg onload="window.__xss=1" data-xss="${n}"></svg>"'>`;
    // a full character (the first golden-style build: some of everything), every free-text field holding markup
    const st = newState();
    st.id.type = "Heroine";
    exChar(st, "Athletic");
    exTrait(st, "Quick Strike");
    exItem(st, "Weapon User", "One-Handed · Light", "label");
    exCloth(st, "Sports Bra");
    st.status.push({ name: "Aroused", turns: 2 });
    st.temps.push({ id: "t1", name: "temp", src: "src", mods: { ATT: 5 }, turns: 2 });
    st.log.push({ title: "title", body: "body", t: 1 });
    st.favored = "favored";
    // every string except the ones that name rulebook entries or ids (those are looked up or replaced, see safe.ids)
    let n = 0;
    const SKIP = new Set(["key", "id", "uid", "members", "cc", "img"]);
    const walk = o => {
      for (const k of Object.keys(o)) {
        if (typeof o[k] === "string" && !SKIP.has(k)) o[k] = o[k] + P(++n);
        else if (o[k] && typeof o[k] === "object") walk(o[k]);
      }
    };
    walk(st);
    const en = exEnemy("Foe", 200, "notes");
    exItem(en, "Tape");
    walk(en);
    await importChars(JSON.stringify({ encounter: true, tabs: [st, en] }));
    ST = TABS[TABS.length - 1];
    ST.ui.cc = {};
    commit();
    render();
    openSaves();
    await wait(50);
    ACT.showVersion();
    $("#modal").hidden = true;
    const enc = {
      encounter: true,
      tabs: [JSON.parse(JSON.stringify(ST))],
      enc: { groups: [{ id: "g1" + P(99), members: [ST.uid] }], rel: { ["g1|" + P(98)]: P(97) } }
    };
    await importChars(JSON.stringify(enc));
    render();
    await wait(300);
    // where any got through: the nearest element with an id, data-a, data-tip or class, and the field number
    window.__xssWhere = [...document.querySelectorAll("[data-xss]")].map(el => {
      let p = el.parentElement;
      while (p && !(p.id || p.dataset.a || p.className)) p = p.parentElement;
      return el.dataset.xss + "@" + (p ? p.tagName + (p.id ? "#" + p.id : "") + (p.dataset.a ? "[" + p.dataset.a + "]" : "") + "." + String(p.className).slice(0, 30) : "?");
    });
    eq("safe.xss", "Markup in every text field of a Heroine and an Enemy (" + n + " fields) is shown as text, never run or turned into elements: sheet, tabs, Characters dialog, version dialog, encounter import",
      [0, 0, true],
      [window.__xss | 0, document.querySelectorAll("[data-xss]").length, document.body.innerText.includes('data-xss="1"')]);
  });
  await try_("safe.ids", "", async () => {
    const r = readImport(JSON.stringify({ uid: "a\"><b>", id: { name: "x" }, items: [{ id: "<i>", key: "Item|Tape" }], enc: { groups: [{ id: "g1", members: ["ok_1", "<x>"] }] } }));
    const tok = /^[\w.:-]*$/;
    eq("safe.ids", "Ids that aren't plain tokens (uid, id, group members) are replaced, since they are written into attributes", [true, true, true, "ok_1", "x"],
      [tok.test(r.data.uid), tok.test(r.data.items[0].id), tok.test(r.data.enc.groups[0].members[1]), r.data.enc.groups[0].members[0], r.data.id.name]);
  });
  await try_("safe.enc", "", async () => {
    fresh();
    const a = newState(),
      b = newState();
    a.id.name = "A";
    b.id.name = "B";
    const other = TABS[0].uid;
    await importChars(JSON.stringify({ encounter: true, tabs: [a, b], enc: { groups: [{ id: "gx", members: [a.uid, other, "nobody"] }, { id: "gy", members: [b.uid] }], rel: { "gx|gy": "Far", "gx|zz": "Far" } } }));
    const gx = ENC.groups.find(g => g.id === "gx");
    eq("safe.enc", "An encounter file's groups keep only its own characters, and distances only between its own groups", [[a.uid], ["gx|gy"], true],
      [gx ? gx.members : null, Object.keys(ENC.rel).filter(k => k.includes("gx")), ENC.groups.some(g => g.members.includes(other))]);
  });
  await try_("safe.csp", "", async () => {
    const m = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    let blocked = false;
    try {
      await fetch("https://example.com/", { mode: "no-cors" });
    } catch (e) {
      blocked = true;
    }
    eq("safe.csp", "The page's Content-Security-Policy blocks every network request", [true, true], [!!m && /default-src 'none'/.test(m.content), blocked]);
  });

  // ---- part 1: the Text Sheet
  // every entry, alone on a character at its last tier (and last second option, a changed value, a condition switched off):
  // export → import → export gives the same text, and the entry comes back the same
  await try_("text.entries", "", async () => {
    fresh();
    const bad = [];
    let n = 0;
    const LISTS = { chars: ["Body", "Soul"], traits: ["Physical", "Magic", "BCTrait"], items: ["Item"], bc: ["Blessing", "Curse"] };
    for (const [list, books] of Object.entries(LISTS))
      for (const e of E.filter(x => books.includes(x.b))) {
        const st = newState();
        st.id.name = "RT";
        const o = tsNewEntry(list, e);
        if (e.t && e.t.length) o.tier = e.t.length - 1;
        if (e.t2 && e.t2.length) o.tier2 = e.t2.length - 1;
        if (e.v) o.v = e.v[1] + 1;
        if (list === "items") Object.assign(o, { eq: true, qty: 2, label: "My " + e.n.slice(0, 10).replace(/[,{}#|]/g, "") });
        if (list === "bc") Object.assign(o, { str: 3, temp: 2, loc: "Main Body" });
        const cond = (e.c || [])[0];
        if (cond && /^[^,{}#|]+$/.test(cond[0])) o.c[cond[0]] = false;
        st[list].push(o);
        exTopUp(st);
        n++;
        try {
          const t1 = textSheet(st);
          const p = parseSheet(t1);
          const t2 = textSheet(p.st);
          const o2 = p.st[list][0] || {};
          const pick = x => JSON.stringify([x.key, x.tier, x.tier2, x.v, x.c, x.qty, x.eq, x.label, x.str, x.temp, x.loc]);
          if (t1 !== t2 || pick(o) !== pick(o2) || p.problems.length) bad.push(e.b + ":" + e.n + (p.problems.length ? " (" + p.problems[0].msg + ")" : t1 !== t2 ? " (text differs)" : " (entry differs)"));
        } catch (err) {
          bad.push(e.b + ":" + e.n + " (" + err.message + ")");
        }
      }
    eq("text.entries", "Every Characteristic, Trait, Item and Blessing / Curse (" + n + "), with options changed: Text Sheet → import → Text Sheet is the same", [], bad.slice(0, 8));
  });
  // whole characters: the example encounter's, one in mid-battle shape, and a Heroine with clothing, effects and text fields
  await try_("text.chars", "", async () => {
    fresh();
    const L = [].concat(...Object.values(EXAMPLES).map(f => f())).map(exTopUp);
    const st = L[0];
    st.hp = { "Main Body": 37 };
    st.cur.sp = 3;
    st.cur.pp = 120;
    st.status.push({ name: "Aroused", turns: 2 });
    st.temps.push({ id: "tx", name: "Rally", src: "test", mods: { ATT: 5 }, turns: 1 });
    st.clothes[0].parts[Object.keys(st.clothes[0].parts)[0]].cd = 1;
    st.id.kinks = "line one\nline # two\n  indented";
    st.favored = "A\nB";
    st.pen.Pussy = 2;
    const bad = [];
    L.forEach(s => {
      const t1 = textSheet(s),
        p = parseSheet(t1),
        t2 = textSheet(p.st);
      if (t1 !== t2) {
        const a = t1.split("\n"),
          b = t2.split("\n");
        const i = a.findIndex((x, j) => x !== b[j]);
        bad.push(s.id.name + " line " + (i + 1) + ": " + a[i] + " → " + b[i]);
      } else if (p.problems.length) bad.push(s.id.name + ": " + p.problems[0].msg);
    });
    const back = parseSheet(textSheet(st)).st;
    eq("text.chars", "Whole characters (the example encounter, one with damage, low SP, PP, statuses, effects, damaged clothing, penetration and multi-line text): the Text Sheet reads back the same", [[], 37, 3, 120, "line one\nline # two\n  indented", 2],
      [bad, back.hp["Main Body"], back.cur.sp, back.cur.pp, back.id.kinks, back.status[0] && back.status[0].turns]);
  });
  await try_("text.problems", "", async () => {
    fresh();
    const t = "[Identity]\nName: Typo\nType: Heroine\n\n[Traits]\n- Quik Strike\n- Escape Artist [Nope]\n\n[Status]\nSP: 99/25\nWhatever: 1\n";
    const p = parseSheet(t);
    const nameP = p.problems.find(x => x.kind === "name");
    eq("text.problems", "A misspelt name is listed with the closest entries first and leaves its place; a wrong tier, an unknown line and a value over its maximum are reported; the rest reads", [true, "Quick Strike", true, true, true, 20, "Escape Artist"],
      [!!nameP, nameP && tsSuggest(nameP.list, nameP.name)[0].n, p.problems.some(x => /no tier/.test(x.msg)), p.problems.some(x => /unknown line/.test(x.msg)), p.problems.some(x => /SP: the file/.test(x.msg)), p.st.cur.sp, BYKEY[p.st.traits[1].key].n]);
  });
  await try_("text.import", "", async () => {
    fresh();
    const st = newState();
    st.id.name = "Imported";
    exTrait(st, "Quick Strike");
    await importCharText(textSheet(st));
    const t = TABS.find(x => x.id.name === "Imported");
    eq("text.import", "Import… / Paste a sheet read a Text Sheet into the Compendium and a new tab, keeping its UID", [true, st.uid, "Quick Strike"],
      [!!t, t && t.uid, t && t.traits[0] && BYKEY[t.traits[0].key].n]);
  });
  await try_("text.samename", "", async () => {
    // an encounter file whose characters have the names of ones on this sheet, under other uids
    const make = n => {
      const c = newState();
      c.id.name = n;
      return c;
    };
    const setup = () => {
      fresh();
      TABS.length = 0;
      const a = make("Ann"),
        b = make("Bea");
      a.id.notes = "old";
      [a, b].forEach(c => {
        slotPut(c);
        openTab(c, true);
      });
      ST = TABS[0];
      encNormalize();
      commit();
      const x = make("Ann"),
        y = make("Bea"),
        z = make("Cid");
      x.id.notes = "new";
      y.id.notes = "new";
      return { file: JSON.stringify({ encounter: true, tabs: [x, y, z], enc: { groups: [{ id: "gN", members: [x.uid, y.uid, z.uid] }], rel: {} } }), x, y };
    };
    const slots = () => Object.keys(loadAll().slots || {}).sort();
    const asked = [];
    const answers = list => {
      dlg = async m => {
        asked.push(m);
        return /Open|saved to the compendium/.test(m) && !/already/.test(m) ? true : list.shift();
      };
    };
    // Replace all
    let S = setup();
    answers([true]);
    await importChars(S.file);
    const r1 = [slots(), TABS.map(t => t.id.name), TABS.find(t => t.id.name === "Ann").id.notes, TABS.find(t => t.id.name === "Ann").uid === S.x.uid, loadAll().slots.Ann.id.notes];
    const prompt = asked[0];
    // Copies for all: nothing is lost, the open tabs stay and the copies open beside them
    S = setup();
    answers([false]);
    await importChars(S.file);
    const r2 = [slots(), TABS.map(t => t.id.name), loadAll().slots.Ann.id.notes, loadAll().slots["Ann (2)"].id.notes, loadAll().slots["Ann (2)"].uid === S.x.uid];
    // Choose for each: Ann replaced, Bea a copy
    S = setup();
    answers(["alt", true, false]);
    await importChars(S.file);
    const r3 = [slots(), TABS.map(t => t.id.name)];
    dlg = async () => true;
    eq("text.samename", "Importing an encounter asks about characters with the same name, in the Compendium or open: Replace (the entry and the open tab, in its place), Add a copy (a numbered Compendium entry, the original kept), or choose for each", [
      [["Ann", "Bea", "Cid"], ["Ann", "Bea", "Cid"], "new", true, "new"],
      true,
      [["Ann", "Ann (2)", "Bea", "Bea (2)", "Cid"], ["Ann", "Bea", "Ann", "Bea", "Cid"], "old", "new", true],
      [["Ann", "Bea", "Bea (2)", "Cid"], ["Ann", "Bea", "Bea", "Cid"]]
    ], [r1, /2 of these characters already exist/.test(prompt) && /Ann \(in your Compendium and open here\)/.test(prompt), r2, r3]);
  });
  await try_("text.update", "", async () => {
    fresh();
    const st = newState();
    st.id.name = "Twice";
    await importChars(JSON.stringify(st));
    st.id.notes = "second";
    dlg = async () => false; // "Save as a copy"
    await importChars(JSON.stringify(st));
    dlg = async () => true;
    const S = loadAll().slots || {};
    const names = Object.keys(S).filter(k => k.startsWith("Twice")).sort();
    eq("text.update", "Importing a character already in the Compendium asks: Update, or save as a copy (a new uid and a numbered name)", [["Twice", "Twice (2)"], true],
      [names, S["Twice (2)"] && S["Twice (2)"].uid !== st.uid]);
  });

  // ---- part 2: pictures and PNG cards
  const pngSize = u => {
    const dv = new DataView(u.buffer, u.byteOffset);
    return [dv.getUint32(16), dv.getUint32(20)];
  };
  const solid = (w, h, type) => {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d");
    g.fillStyle = "#c33";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#33c";
    g.fillRect(0, 0, w / 2, h / 2);
    return type ? cv.toDataURL(type, 0.9) : cv;
  };
  await try_("card.cover", "", async () => {
    fresh();
    const st = newState();
    st.id.name = "Card";
    exTrait(st, "Quick Strike");
    exTopUp(st);
    const u = await cardFor(st);
    const back = JSON.parse(await cardRead(u));
    eq("card.cover", "A card with no picture: a PNG of the Text Sheet (900 px wide) with the character's .json inside, read back the same", [true, 900, st.uid, textSheet(st)],
      [isPng(u), pngSize(u)[0], back.uid, textSheet(migrate(back))]);
  });
  await try_("card.cap", "", async () => {
    const st = newState();
    st.id.notes = Array.from({ length: 2000 }, (_, i) => "line " + i).join("\n");
    exTopUp(st);
    const u = await cardFor(st);
    eq("card.cap", "A very long Text Sheet cover stops at 8000 px high (the whole character is still inside)", [true, 2000],
      [pngSize(u)[1] <= 8000, JSON.parse(await cardRead(u)).id.notes.split("\n").length]);
  });
  await try_("card.picture", "", async () => {
    fresh();
    const big = solid(2000, 1000, "image/jpeg");
    const d = await shrinkPicture(big, PIC_MAX);
    const im = await imgLoad(d);
    const st = newState();
    st.id.name = "Pictured";
    st.id.img = d;
    exTopUp(st);
    const u = await cardFor(st);
    await importPng(u);
    const t = TABS.find(x => x.id.name === "Pictured");
    eq("card.picture", "An attached picture is shrunk to 768 px on its longest side (WebP); the card is that picture with the character inside; importing the card opens the character with its picture", [[768, 384], true, [768, 384], true, true],
      [[im.naturalWidth, im.naturalHeight], /^data:image\/(webp|jpeg)/.test(d), pngSize(u), !!t, !!(t && /^data:image\/(webp|jpeg)/.test(t.id.img))]);
  });
  await try_("card.plain", "", async () => {
    fresh();
    const u = await canvasPng(solid(40, 30));
    let msg = "";
    dlg = async m => {
      msg = m;
      return true;
    };
    await importPng(u);
    dlg = async () => true;
    eq("card.plain", "A PNG with no character in it is refused with a message", [null, "This picture has no character in it."], [await cardRead(u), msg]);
  });
  await try_("card.enc", "", async () => {
    fresh();
    const a = newState(),
      b = newState();
    a.id.name = "One";
    b.id.name = "Two";
    b.id.img = await shrinkPicture(solid(300, 300, "image/png"), PIC_MAX);
    openTab(a, true);
    openTab(b, true);
    encNormalize();
    const u = await encCardFor("Test encounter");
    const d = JSON.parse(await cardRead(u));
    eq("card.enc", "An encounter card holds every open tab and the encounter; its picture is a grid (here 3 across)", [true, 3, ["New Character", "One", "Two"], 3 * 220 + 2 * 16 + 48],
      [d.encounter, d.tabs.length, d.tabs.map(x => x.id.name), pngSize(u)[0]]);
  });
  await try_("card.bomb", "", async () => {
    const z = await deflateBytes(new Uint8Array(20e6));
    const u = await cardWrite(await canvasPng(solid(10, 10)), "x");
    // swap the chunk's text for the 20 MB of zeros (small once deflated)
    const head = new TextEncoder().encode(CARD_KEY);
    const data = new Uint8Array(head.length + 5 + z.length);
    data.set(head, 0);
    data.set([0, 1, 0, 0, 0], head.length);
    data.set(z, head.length + 5);
    const ch = new Uint8Array(12 + data.length),
      dv = new DataView(ch.buffer);
    dv.setUint32(0, data.length);
    ch.set([105, 84, 88, 116], 4);
    ch.set(data, 8);
    dv.setUint32(8 + data.length, crc32(ch, 4, 8 + data.length));
    const C0 = pngChunks(u),
      it = C0.find(c => c.type === "iTXt");
    const bomb = new Uint8Array(u.length - (it.to + 4 - it.at) + ch.length);
    bomb.set(u.subarray(0, it.at), 0);
    bomb.set(ch, it.at);
    bomb.set(u.subarray(it.to + 4), it.at + ch.length);
    let msg = "";
    try {
      await cardRead(bomb);
    } catch (e) {
      msg = e.message;
    }
    eq("card.bomb", "A card whose text would unpack to more than 8 MB is refused (" + z.length + " bytes packed, 20 MB unpacked)", "the character inside is over 8 MB", msg);
  });
  await try_("card.badimg", "", async () => {
    fresh();
    const st = newState();
    st.id.name = "BadPic";
    st.id.img = "data:image/png;base64,AAAA";
    await importChars(JSON.stringify(st));
    const t = TABS.find(x => x.id.name === "BadPic");
    eq("card.badimg", "An imported picture is redrawn; one that won't open is removed", [true, false], [!!t, !!(t && t.id.img)]);
  });

  // ---- part 3: the Character Compendium
  await try_("comp.list", "", classicOnly(async () => {
    fresh();
    const h = newState(),
      v = newState(),
      e = exEnemy("Grunt", 120, "");
    h.id.name = "Hera";
    exTrait(h, "Stealth");
    v.id.name = "Vile";
    v.id.type = "Villain";
    for (const s of [h, v, e]) slotPut(s);
    openSaves();
    const txt = () => $("#compList").innerText;
    const groups = [...document.querySelectorAll(".compgh")].map(b => b.innerText.replace(/\s+/g, " ").trim());
    const q = $("#compQ");
    q.value = "stealth";
    q.oninput();
    const found = [...document.querySelectorAll(".comprow b")].map(b => b.innerText);
    q.value = "";
    q.oninput();
    ACT.compToggle({ dataset: { n: "Hera" } });
    const sum = txt();
    $("#modal").hidden = true;
    eq("comp.list", "Saved characters are grouped by type with counts, searchable by entry name, and the arrow shows a summary (type, level, HP, Traits)", [["▾ Heroines (1)", "▾ Villains (1)", "▾ Distinguished (0)", "▾ Enemies (1)"], ["Hera"], true, true],
      [groups, found, /Traits: Stealth/.test(sum), /Level 1 · EP 0/.test(sum)]);
  }));
  await try_("comp.add", "", async () => {
    fresh();
    const e = exEnemy("Grunt", 120, "");
    slotPut(e);
    openSaves();
    let asked = 0;
    dlg = async () => {
      asked++;
      return true;
    };
    const was = ST;
    ACT.compAdd({ dataset: { n: "Grunt" } });
    $("#compN-Grunt").value = "2";
    ACT.compAdd({ dataset: { n: "Grunt" } });
    dlg = async () => true;
    const names = TABS.map(t => t.id.name),
      uids = new Set(TABS.map(t => t.uid));
    const note = $("#compNote").textContent;
    ACT.compOpen({ dataset: { n: "Grunt" } });
    eq("comp.add", "+ Encounter adds copies without asking (new uids, numbered names, ×N for Enemies) and stays on the current tab; Open adds one and goes to it", [0, ["New Character", "Grunt", "Grunt 2", "Grunt 3"], 4, true, "Added Grunt 2, Grunt 3.", "Grunt 4", true],
      [asked, names, uids.size, was === TABS[0], note, ST.id.name, $("#modal").hidden]);
  });
  await try_("comp.sort", "", classicOnly(async () => {
    fresh();
    const a = newState(),
      b = newState();
    a.id.name = "Alpha";
    b.id.name = "Beta";
    b.lvl.level = 5;
    slotPut(a);
    slotPut(b);
    openSaves();
    ACT.compSort({ value: "level" });
    const byLevel = [...document.querySelectorAll(".comprow b")].map(x => x.innerText);
    ACT.compSort({ value: "name" });
    ACT.compFold({ dataset: { t: "Heroine" } });
    const shut = document.querySelectorAll(".comprow").length;
    ACT.compFold({ dataset: { t: "Heroine" } });
    $("#modal").hidden = true;
    eq("comp.sort", "Sorting by level puts the higher level first; a folded type hides its rows (both remembered)", [["Beta", "Alpha"], 0], [byLevel, shut]);
  }));

  // ---- part 4: State Sync
  // two sheets in one page: "theirs" are copies of the characters as the other sheet has them, played on; "ours" are the open tabs
  const syncPair = () => {
    fresh();
    TABS.length = 0;
    const L = EXAMPLES[Object.keys(EXAMPLES)[0]]().map(exTopUp);
    L.forEach(s => openTab(s, true));
    ST = TABS[0];
    encNormalize();
    commit();
    const theirs = JSON.parse(JSON.stringify(TABS));
    const a = theirs[0],
      g = theirs[1];
    a.hp = { "Main Body": 37, "Left Arm": 4 };
    a.cur.sp = 3;
    a.cur.pp = 140;
    a.cur.ap = 0;
    a.status.push({ name: "Aroused", turns: 2 });
    a.temps.push({ id: "tx1", name: "Rally", src: "test", mods: { ATT: 5 }, turns: 1 });
    a.clothes[0].parts[Object.keys(a.clothes[0].parts)[0]].cd = 1;
    a.items[0].eq = false;
    a.pen.Pussy = 2;
    g.hp = { "Main Body": 0 };
    g.cur.ap = 0;
    return { theirs, a, g };
  };
  // key order aside
  const canon = v => (v && typeof v === "object" ? (Array.isArray(v) ? v.map(canon) : Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])]))) : v);
  // cur fields starting "_" are the sheet's own bookkeeping, refreshed on its next save (the other sheet here never saves)
  const pick = st => {
    const o = charState(st);
    for (const k of Object.keys(o.cur || {})) if (k[0] === "_") delete o.cur[k];
    return JSON.stringify(canon(o));
  };
  await try_("sync.code", "", async () => {
    const { theirs, a, g } = syncPair();
    const o = stateOf(theirs, false);
    o.from.id = "other";
    const code = await stateCode(o);
    const r = await stateApply(await stateRead(code), { quiet: true });
    eq("sync.code", "A state code (FH45S3:…) brings the other sheet's characters to the same HP, resources, statuses, effects, clothing, items and penetration; builds untouched", [true, true, true, true, 2],
      [code.startsWith("FH45S3:"), pick(TABS[0]) === pick(a), pick(TABS[1]) === pick(g), TABS[0].chars.length === a.chars.length, r.done.length + (r.gone.length ? 99 : 0) - (TABS.length - 2)]);
  });
  await try_("sync.text", "", async () => {
    const { theirs, a } = syncPair();
    const o = stateOf([a], false);
    o.from.id = "other2";
    let t = stateText(o);
    const same = (await stateRead(t)).chars[0].s;
    t = t.replace("Main Body 37", "Main Body 50").replace(/SP 3\b/, "SP 9");
    await stateApply(await stateRead(t), { quiet: true });
    eq("sync.text", "The readable state reads back the same; its HP and resource lines can be fixed by hand", [true, 50, 9, 4],
      [JSON.stringify(canon(same)) === JSON.stringify(canon(charState(a))), TABS[0].hp["Main Body"], TABS[0].cur.sp, TABS[0].hp["Left Arm"]]);
  });
  await try_("sync.ctl", "", async () => {
    const { theirs, a } = syncPair();
    TABS[0].ctl = true;
    const before = pick(TABS[0]);
    const o = stateOf(theirs, false);
    o.from.id = "other3";
    const r = await stateApply(o, { quiet: true });
    eq("sync.ctl", "A Controlled tab ignores incoming states (listed as kept); the others still update", [true, [TABS[0].id.name], true],
      [pick(TABS[0]) === before, r.kept, pick(TABS[1]) === pick(theirs[1])]);
  });
  await try_("sync.stale", "", async () => {
    const { theirs, a } = syncPair();
    const o1 = stateOf([a], false),
      o0 = JSON.parse(JSON.stringify(o1));
    o1.from = { id: "S", name: "S", seq: 5 };
    o0.from = { id: "S", name: "S", seq: 4 };
    await stateApply(o1, { quiet: true });
    TABS[0].cur.sp = 17;
    let asked = "";
    dlg = async m => {
      asked = m;
      return false;
    };
    await stateApply(o0, { quiet: true });
    dlg = async () => true;
    eq("sync.stale", "A state older than one already applied from the same sheet asks first (declined: nothing changes)", [true, 17], [/older than one already applied/.test(asked), TABS[0].cur.sp]);
  });
  await try_("sync.undo", "", async () => {
    const { theirs, a } = syncPair();
    const before = pick(TABS[0]);
    const o = stateOf([a], false);
    o.from.id = "other4";
    dlg = async () => "alt";
    await stateApply(o);
    dlg = async () => true;
    eq("sync.undo", "Undo in the note after applying puts the characters back", true, pick(TABS[0]) === before);
  });
  await try_("sync.enc", "", async () => {
    const { theirs } = syncPair();
    const E2 = JSON.parse(JSON.stringify(ENC));
    E2.groups = [{ id: "gA", members: theirs.map(t => t.uid) }];
    E2.rel = {};
    E2.piles = [{ g: "gA", items: [] }];
    const o = stateOf(theirs, false);
    o.enc = E2;
    o.from.id = "other5";
    await stateApply(o, { quiet: true });
    eq("sync.enc", "The encounter part moves every character into the sender's groups", [1, TABS.length], [ENC.groups.length, ENC.groups[0].members.length]);
  });
  await try_("sync.missing", "", async () => {
    fresh();
    const g = exEnemy("Lurker", 100, "");
    exTopUp(g);
    slotPut(g);
    const theirs = JSON.parse(JSON.stringify(g));
    theirs.hp = { "Main Body": 11 };
    const o = stateOf([theirs], false);
    o.from.id = "other6";
    let msg = "";
    dlg = async m => {
      if (!msg) msg = m;
      return true;
    };
    await stateApply(o);
    dlg = async () => true;
    const t = TABS.find(x => x.uid === g.uid);
    eq("sync.missing", "A character that isn't open but is in the Compendium is offered (Open and apply): it opens with the sender's uid and takes the state", [true, true, 11], [/in your Compendium/.test(msg), !!t, t && t.hp["Main Body"]]);
  });
  await try_("sync.paste", "", async () => {
    const { theirs, a } = syncPair();
    const o = stateOf([a], false);
    o.from.id = "other7";
    const code = await stateCode(o);
    const dt = new DataTransfer();
    dt.setData("text", code);
    document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }));
    await wait(300);
    eq("sync.paste", "Pasting a state anywhere outside a text box applies it", 37, TABS[0].hp["Main Body"]);
  });

  await try_("sync.full", "", async () => {
    syncPair();
    const r = JSON.parse(JSON.stringify(TABS[0])); // as it opened, before anything happened to it
    const c0 = syncCalc(r);
    r.hp = {};
    Object.assign(r.cur, { mm: c0.stats.MM, sp: c0.stats.SP, ap: c0.stats.AP, pp: 0 });
    const full = charState(r);
    // the receiving sheet has been knocked about; a full-strength state puts it back to its own maximums
    const t = TABS[0];
    t.hp = { "Main Body": 5 };
    Object.assign(t.cur, { mm: 1, sp: 1, ap: 0, pp: 300 });
    t.clothes[0].parts[Object.keys(t.clothes[0].parts)[0]].cd = 0;
    t.clothes[1].eq = false;
    t.status.push({ name: "Aroused", turns: 2 });
    const before = JSON.stringify(TABS[0].chars);
    stateApplyChar(t, full);
    const c = syncCalc(t);
    const first = t.clothes[0];
    eq("sync.full", "A character at full strength sends no HP, Mana, SP, AP or PP and no damage; the state says only what differs, and the receiving sheet fills the rest from its own maximums; the build is untouched", [false, false, false, true, [true, true, true], {}, 0, true, true, 0, true],
      [["mm", "sp", "ap", "pp"].some(k => k in (full.cur || {})), "hp" in full, "status" in full, typeof full.clothes[0] === "string", [t.cur.mm === c.stats.MM, t.cur.sp === c.stats.SP, t.cur.ap === c.stats.AP], t.hp, t.cur.pp, Object.values(first.parts).every(p => p.cd === p.max), t.clothes[1].eq, t.status.length, JSON.stringify(t.chars) === before]);
  });
  await try_("sync.partial", "", async () => {
    const { theirs } = syncPair();
    const r = theirs[0];
    // a piece hurt and displaced, one taken off, one lost, one gained; an item gained and one used up, an item's fields changed
    const P = Object.keys(r.clothes[0].parts)[0];
    r.clothes[0].parts[P].cd = 1;
    r.clothes[0].parts[P].disp = true;
    r.clothes[1].eq = false;
    const lost = r.clothes[2].name;
    r.clothes.splice(2, 1);
    exCloth(r, "Trench Coat");
    exArmor(r, "Heavy", ["Head"]);
    const gone = r.items[1].label;
    r.items.splice(1, 1);
    exItem(r, "Handcuffs");
    r.items[r.items.length - 1].slot = "Right Arm"; // where the sender's own save would put it
    r.items[0].od = 3;
    r.items[0].slot = "Left Arm";
    const o = stateOf(theirs, false);
    o.from.id = "otherA";
    await stateApply(await stateRead(await stateCode(o)), { quiet: true });
    const t = TABS[0];
    eq("sync.partial", "Clothing and items that changed come across: damage, displaced, taken off, lost, gained (presets and Armor Pieces); items gained, used up or with changed fields; everything else is rebuilt as it was", [true, 1, true, false, false, true, 32, true, false, 3, "Left Arm", true],
      [pick(t) === pick(r), t.clothes[0].parts[P].cd, t.clothes[0].parts[P].disp, t.clothes[1].eq, t.clothes.some(c => c.name === lost), t.clothes.some(c => c.name === "Trench Coat"), t.clothes.find(c => c.name === "Heavy Armor (Head)").parts.Head.max, t.items.some(i => BYKEY[i.key].n === "Handcuffs"), t.items.some(i => i.label === gone), t.items[0].od, t.items[0].slot, !!CLOTHES.find(c => c.n === "Trench Coat") && t.clothes.find(c => c.name === "Trench Coat").desc === CLOTHES.find(c => c.n === "Trench Coat").d]);
  });
  await try_("sync.custom", "", async () => {
    const { theirs } = syncPair();
    const r = theirs[0];
    r.clothes.push({ id: "cst1", name: "Odd Cloak", layer: "Overwear", style: "", w: 1, parts: { Chest: { cd: 7, max: 9 } }, eq: true, mods: [] });
    r.items[0].stored = "cst1";
    const o = stateOf(theirs, false);
    o.from.id = "otherB";
    await stateApply(o, { quiet: true });
    const t = TABS[0].clothes.find(c => c.name === "Odd Cloak");
    eq("sync.custom", "A custom piece of clothing comes across whole, and an id something else points at (an item stored in it) is kept", [{ Chest: { cd: 7, max: 9 } }, 1, "Overwear", "cst1", "cst1"], [t && t.parts, t && t.w, t && t.layer, t && t.id, TABS[0].items[0].stored]);
  });
  await try_("sync.form", "", async () => {
    syncPair();
    const t = TABS[1]; // Aurora Frost, starting in her Magical Girl State
    const theirs = JSON.parse(JSON.stringify(t));
    const mgTraits = t.traits.map(x => x.key).join();
    const fid = t.forms.active;
    // the other sheet takes her back to Civilian, its own way
    const prev = ST;
    ST = theirs;
    formSwitch(theirs, "base", "test");
    ST = prev;
    const civClothes = theirs.clothes.map(c => c.name);
    const size = JSON.stringify(charState(theirs)).length;
    const o = stateOf([theirs], false);
    o.from.id = "otherC";
    await stateApply(await stateRead(await stateCode(o)), { quiet: true });
    const after1 = [t.forms.active, t.clothes.map(c => c.name), !!t.forms.snap[fid], t.traits.map(x => x.key).join() === theirs.traits.map(x => x.key).join()];
    // and into Magical Girl again: her stored State is still here
    const back = JSON.parse(JSON.stringify(t));
    ST = back;
    formSwitch(back, fid, "test");
    ST = prev;
    const o2 = stateOf([back], false);
    o2.from.id = "otherC";
    o2.from.seq = o.from.seq + 1;
    const carried = JSON.stringify(o2.chars[0].s.forms);
    await stateApply(o2, { quiet: true });
    eq("sync.form", "A transformation comes across: the state names the active State only (no stored build) and the receiving sheet switches to it, keeping the other State stored", [["base", civClothes, true, true], fid, true, true, JSON.stringify({ active: fid, name: "Magical Girl" })],
      [after1, t.forms.active, t.traits.map(x => x.key).join() === mgTraits, !!t.forms.snap.base, carried]);
  });
  await try_("sync.again", "", async () => {
    const { a } = syncPair();
    const o = stateOf([a], false);
    o.from = { id: "otherD", name: "D", seq: 3 };
    const asked = [];
    dlg = async (m, op) => {
      asked.push(m);
      return op && op.alt === "Undo" ? "alt" : true;
    };
    await stateApply(o); // applied, then Undo
    const n1 = asked.length;
    await stateApply(o); // Undo forgot it: no question, just the note (Undo again)
    const n2 = asked.length;
    await stateApply(o, { quiet: true });
    let msg = "";
    dlg = async m => {
      msg = m;
      return false;
    };
    await stateApply(o); // now it has been applied
    dlg = async () => true;
    let bad = "";
    try {
      await stateRead("FH45S3:" + "A".repeat(50));
    } catch (e) {
      bad = e.message;
    }
    eq("sync.again", "After Undo the same state applies without a question; the same state again says it has already been applied (not older); a damaged code gets a plain message", [1, 2, true, "the code is damaged or cut short: copy it again"], [n1, n2, /has already been applied/.test(msg), bad]);
  });
  await try_("sync.old", "", async () => {
    let msg = "";
    const d0 = dlg;
    dlg = async m => {
      msg = m;
      return true;
    };
    await applyStateText("FH45S1:AAAA");
    dlg = d0;
    eq("sync.old", "A state from before this format is refused with a message", true, /older version/.test(msg));
  });
  await try_("sync.size", "", async () => {
    fresh();
    TABS.length = 0;
    ACT.loadExample({ dataset: { n: Object.keys(EXAMPLES)[0] } });
    const start = (await stateCode(stateOf(TABS, true))).length;
    window.__syncSizes = { start, text: stateText(stateOf(TABS, true)).length };
    eq("sync.size", "The sample encounter (nine characters) at full strength has a code that fits one 2,000-character chat message (" + start + ")", true, start <= 2000);
  });
  // ---- format 3: the trims, the log, unresolved rolls and prompts, the walkthrough (ROLL-SYNC-PROPOSAL.md)
  const rp = () => {
    fresh();
    TABS.length = 0;
    ENC = { groups: [], rel: {} };
    const mk = (n, type, g) => {
      const t = newState();
      t.id.name = n;
      t.id.type = type;
      t.id.genitals = g;
      return t;
    };
    const F = mk("Foe", "Enemy", "Cock"), H = mk("Hero", "Heroine", "Pussy"), X = mk("Ally", "Heroine", "Pussy");
    [F, H, X].forEach(t => openTab(t, true));
    encNormalize();
    ENC.groups = [{ id: "g1", members: [F.uid, H.uid, X.uid] }];
    encNormalize();
    ST = F;
    commit();
    return { F, H, X };
  };
  const shoot = (A, T, type) => {
    ST = A;
    C = compute(ST);
    A.cur.ap = 20;
    A.manual = { [type || "ATT"]: 500 };
    Object.assign(A.roll, { type: type || "ATT", vs: TAB_ID(T), vsPart: "Main Body", vsZone: "P", part: "", override: false, sovr: false, toxin: false, dual: false });
    doCombatRoll();
    commit();
    return T.incoming[T.incoming.length - 1];
  };
  // what the other sheet sends, as if it came from elsewhere: this sheet forgets what it stamped on the way out
  let ogSeq = 100;
  const fromGm = (list, enc, fx) => {
    const o = JSON.parse(JSON.stringify(stateOf(list, !!enc)));
    o.from.id = "gm";
    o.from.seq = ++ogSeq;
    delete o.saw;
    if (fx) o.fx = fx;
    ENC.syncGot = [];
    return o;
  };
  const apply = o => stateApply(JSON.parse(JSON.stringify(o)), { quiet: true });
  await try_("sync3.trim", "", async () => {
    fresh();
    TABS.length = 0;
    ACT.loadExample({ dataset: { n: Object.keys(EXAMPLES)[0] } });
    commit();
    TABS.forEach(t => (t.cur.inBattle = true));
    const o = stateOf(TABS, true),
      txt = JSON.stringify(o),
      code = await stateCode(o);
    const inflated = await stateRead(code);
    const c0 = o.chars[0].s;
    eq("sync3.trim", "Format 3 leaves out the sheet's name and empty values, says once that everyone is in battle, and sends unchanged item and clothing lists as fingerprints; its code has no timestamp", [false, false, 1, false, true, false, false, true],
      ["name" in o.from, /immK/.test(txt), o.b, "inBattle" in (c0.cur || {}), "ih" in c0 && "ch" in c0, "items" in c0, "at" in JSON.parse(new TextDecoder().decode(await inflateCapped(syncUnB64(code.slice(7)), 1e7))), inflated.chars[0].s.cur.inBattle === true]);
  });
  await try_("sync3.fp", "", async () => {
    const { H } = rp();
    const it = { id: "i1", key: "Item|Tape", tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true, eq: true, qty: 1, mods: [] };
    H.items.push(it);
    commit();
    syncBaseAll()[H.uid] = undefined;
    delete syncBaseAll()[H.uid];
    commit();
    const a = stateOf([H], false).chars[0].s;
    // the same list here: it stays; a different list here: kept, with a message
    const same = stateApplyChar(H, JSON.parse(JSON.stringify(a)));
    const kept = H.items.length;
    H.items.push(Object.assign({}, it, { id: "i2", key: "Item|Handcuffs" }));
    const w = stateApplyChar(H, JSON.parse(JSON.stringify(a)));
    const stillTwo = H.items.length;
    // changed: the full list goes, and keeps going after it changes back
    const b = stateOf([H], false).chars[0].s;
    H.items.pop();
    const d = stateOf([H], false).chars[0].s;
    SETTINGS.stateFull = true;
    const H2 = rp().H;
    H2.items.push(Object.assign({}, it));
    commit();
    const f = stateOf([H2], false).chars[0].s;
    SETTINGS.stateFull = false;
    eq("sync3.fp", "A fingerprint keeps the sheet's own list when it matches and warns when it doesn't; a changed list goes in full, also after changing back; the setting always sends it in full", [true, "", 1, true, 2, true, true, true],
      ["ih" in a, same, kept, /items here differ/.test(w), stillTwo, Array.isArray(b.items), Array.isArray(d.items), Array.isArray(f.items)]);
  });
  await try_("sync3.v2", "", async () => {
    const { H } = rp();
    const o = { v: 2, at: Date.now(), from: { id: "old1", name: "Old's sheet", seq: 3 }, chars: [{ uid: H.uid, name: "Hero", s: { hp: { "Main Body": 9 } } }] };
    const code = "FH45S2:" + syncB64(await deflateBytes(new TextEncoder().encode(JSON.stringify(o))));
    await stateApply(await stateRead(code), { quiet: true });
    const hp = H.hp["Main Body"];
    H.hp = {};
    const txt = "FH45 STATE 2 · 2026-11-04 10:00 · from Old's sheet · 1 character · #old1.4\n\n@Hero #" + H.uid + "\nHP: Main Body 11/100\n";
    await stateApply(await stateRead(txt), { quiet: true });
    eq("sync3.v2", "Codes and text from format 2 still read and apply", [9, 11], [hp, H.hp["Main Body"]]);
  });
  await try_("sync3.log", "", async () => {
    const { H, X } = rp();
    X.ctl = true;
    const o = fromGm([H, X], false);
    o.chars[0].s.hp = { "Main Body": 7 };
    o.chars[0].s.status = [{ name: "Bleed", turns: 3 }];
    await apply(o);
    const e = H.log[0], k = X.log[0];
    eq("sync3.log", "Applying a state writes what changed to each character's Action Log, and notes a Controlled character kept its own", ["State applied", true, true, true, "State received (Controlled: state kept)"],
      [e.title, /state \d+/.test(e.body), /Main Body \d+→7/.test(e.body), /\+Bleed/.test(e.body), k.title]);
  });
  await try_("roll.deliver", "", async () => {
    const { F, H } = rp();
    const q = shoot(F, H);
    const id = q.id;
    const o = fromGm([H], false);
    H.ctl = true;
    H.incoming = [];
    H.hp = { "Main Body": 33 };
    await apply(o);
    const r = H.incoming[0];
    eq("roll.deliver", "A roll comes across with its id, on a Controlled character too (whose own state is kept), ready to answer and marked as delivered", [33, id, 1, 1, true, F.uid],
      [H.hp["Main Body"], r && r.id, r && r.imported, r && r.synced, !("sent" in r), r && r.fromId]);
  });
  await try_("roll.ctlOut", "", async () => {
    const { F, H } = rp();
    shoot(F, H);
    H.ctl = true;
    const o = stateOf([H], false);
    const a = "incoming" in o.chars[0].s;
    H.ctl = false;
    const o2 = stateOf([H], false);
    const pk = o2.chars[0].s.incoming[0];
    SETTINGS.stateRolls = false;
    const o3 = stateOf([H], false);
    SETTINGS.stateRolls = true;
    eq("roll.ctlOut", "A character Controlled on the sending sheet keeps its waiting rolls out of the export; the setting turns them off altogether; a sent roll drops its empty fields and is tagged", [false, true, false, true, false, false, true],
      [a, !!pk, "cloth" in pk, "fromId" in pk, "incoming" in o3.chars[0].s, !!o3.rolls, H.incoming[0].sent > 0]);
  });
  await try_("roll.once", "", async () => {
    const { F, H } = rp();
    shoot(F, H);
    const o = fromGm([H], false);
    H.incoming = [];
    await apply(o);
    const n1 = H.incoming.length;
    await apply(Object.assign({}, o, { from: { id: "gm", seq: ++ogSeq } })); // still pending: not doubled
    const n2 = H.incoming.length;
    ST = H;
    C = compute(ST);
    ACT.incAccept({ dataset: { id: H.incoming[0].id } });
    const n3 = H.incoming.length;
    await apply(Object.assign({}, o, { from: { id: "gm", seq: ++ogSeq } })); // answered: doesn't come back
    eq("roll.once", "A roll arrives once, and one already answered doesn't come back when the sender exports again", [1, 1, 0, 0], [n1, n2, n3, H.incoming.length]);
  });
  await try_("roll.clear", "", async () => {
    const { F, H, X } = rp();
    shoot(F, H);
    const o = stateOf([H], false);
    const seq = o.from.seq,
      myId = o.from.id;
    const reply = sa => ({ v: 3, rolls: 1, saw: { [myId]: sa }, from: { id: "pl", seq: ++ogSeq }, chars: [{ uid: H.uid, name: "Hero", s: {} }] });
    await apply(reply(seq - 1));
    const notYet = H.incoming.length;
    await apply(reply(seq));
    const cleared = H.incoming.length;
    // never sent: a state doesn't touch it
    shoot(F, H);
    await apply(reply(seq + 50));
    const local = H.incoming.length;
    // the character is Controlled here: a state doesn't clear it either
    stateOf([H], false);
    H.ctl = true;
    await apply(reply(99999));
    const ctl = H.incoming.length;
    H.ctl = false;
    // a roll that came from that sheet goes once it no longer lists it
    const b = rp();
    shoot(b.F, b.X);
    const o2 = fromGm([b.X], false);
    b.X.incoming = [];
    await apply(o2);
    const had = b.X.incoming.length;
    await apply({ v: 3, rolls: 1, from: { id: "gm", seq: ++ogSeq }, chars: [{ uid: b.X.uid, name: "Ally", s: {} }] });
    eq("roll.clear", "A roll this sheet sent clears only once the other sheet has seen that state and no longer lists it; one it never sent, or on a Controlled character, stays; one delivered by that sheet clears when it stops listing it", [1, 0, 1, 1, 1, 0],
      [notYet, cleared, local, ctl, had, b.X.incoming.length]);
  });
  await try_("roll.redirect", "", async () => {
    const { F, H, X } = rp();
    const q = shoot(F, H);
    const id = q.id;
    const o = fromGm([H], false);
    H.incoming = [];
    await apply(o);
    // the same roll, moved to another character on the other sheet
    const o2 = JSON.parse(JSON.stringify(o));
    o2.from.seq = ++ogSeq;
    o2.chars = [{ uid: X.uid, name: "Ally", s: { incoming: o.chars[0].s.incoming } }];
    await apply(o2);
    eq("roll.redirect", "The same roll on a different character (a Protector redirect) still arrives", id, (X.incoming[0] || {}).id);
  });
  await try_("roll.order", "", async () => {
    const { F, H, X } = rp();
    const a = shoot(F, H), b = shoot(F, X), c = shoot(F, H);
    X.prompts.push({ id: "pr1", title: "Ask", text: "?", btns: [{ label: "OK", fn: "none" }] });
    commit();
    const ids = [a.id, b.id, c.id, "pr1"];
    const o = fromGm([H, X], false);
    H.incoming = [];
    X.incoming = [];
    X.prompts = [];
    await apply(o);
    const L = syncWaiting().map(x => x.q.id);
    eq("roll.order", "Rolls and prompts across characters come in the order they happened", ids, L);
  });
  await try_("roll.clean", "", async () => {
    const { F, H } = rp();
    const o = { v: 3, rolls: 1, from: { id: "bad", seq: ++ogSeq }, chars: [{ uid: H.uid, name: "Hero", s: {
      incoming: [{ id: "ok1", fromId: F.uid, from: "<b>x</b>", type: "ATT", label: "<i>", total: "<img src=x onerror=alert(1)>", dmg: "9" }, { id: "bad id\"><script>", fromId: F.uid, type: "ATT", total: 1 }, { id: "", fromId: F.uid }],
      prompts: [
        { id: "p1", title: "T", text: "t", btns: [{ label: "x", fn: "none", cls: "\"><img src=x>" }] },
        { id: "p2", title: "T", text: "t", btns: [{ label: "x", fn: "constructor" }] },
        { id: "p3", title: "T", text: "t", btns: [{ label: "x", fn: "sensAgain" }] }
      ] } }] };
    await apply(o);
    ST = H;
    render();
    const r = H.incoming[0], P = H.prompts;
    eq("roll.clean", "What arrives is cleaned: numbers stay numbers, a bad id is dropped, a button's class is limited, and a button this sheet shouldn't run becomes a plain notice", [1, 0, 9, 3, undefined, "none", "none", true, true],
      [H.incoming.length, r.total, r.dmg, P.length, P[0].btns[0].cls, P[1].btns[0].fn, P[2].btns[0].fn, /other sheet/.test(P[2].text), !document.querySelector('#app img[src="x"]')]);
  });
  await try_("prompt.local", "", async () => {
    const { H } = rp();
    H.prompts.push({ id: "pA", title: "Again", text: "?", btns: [{ label: "Roll", fn: "sensAgain" }] });
    H.prompts.push({ id: "pB", title: "Move", text: "?", btns: [{ label: "OK", fn: "none" }] });
    commit();
    stateOf([H], false);
    eq("prompt.local", "A prompt that can't run on another sheet is sent as a notice but stays answerable here, not marked as sent", [undefined, true], [H.prompts[0].sent, H.prompts[1].sent > 0]);
  });
  await try_("prompt.block", "", async () => {
    const { F, H } = rp();
    const it = { id: "shld", key: "Item|Shield Bearer", tier: 1, tier2: 0, v: 0, k: {}, c: {}, on: true, eq: true, qty: 1, mods: [], od: 999 };
    H.items.push(it);
    H.chars.length = 0;
    const blk = E.find(x => x.n === "Block");
    H.traits.push({ id: uid(), key: blk.key, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
    commit();
    const q = shoot(F, H);
    ST = H;
    C = compute(ST);
    ACT.incRx({ dataset: { id: q.id, n: "Block" } });
    const o = fromGm([H], false);
    const pid = H.prompts[0].id;
    H.incoming = [];
    H.prompts = [];
    await apply(o);
    const P = H.prompts.find(x => x.id === pid);
    ST = H;
    C = compute(ST);
    const b = P.btns.find(x => x.arg && x.arg.item);
    PROMPT_FN[b.fn](b.arg);
    eq("prompt.block", "A half-finished Block travels with its roll: its button still finds the roll and the item on the other sheet", it.id, H.incoming[0].blockItem);
  });
  await try_("roll.standin", "", async () => {
    const { F, H } = rp();
    shoot(F, H);
    const o = fromGm([H], false);
    H.incoming = [];
    removeTab(F);
    await apply(o);
    const A = tabOf(H.incoming[0].fromId);
    eq("roll.standin", "A roller who isn't open here gets a stand-in tab, as with a roll code", ["Foe", 1, "Enemy"], [A && A.id.name, A && A.imported, A && A.id.type]);
  });
  await try_("fx.auto", "", async () => {
    const { F, H } = rp();
    F.ctl = true;
    const hp = computeFor(F).hpOf("Main Body");
    const fx = [{ id: "fx1hash", uid: F.uid, name: "Foe", from: "Hero", changes: { hp: { "Main Body": -6 } } }];
    const o = fromGm([H], false, fx);
    await apply(o);
    const once = hp - computeFor(F).hpOf("Main Body");
    await apply(Object.assign({}, o, { from: { id: "gm", seq: ++ogSeq } }));
    const twice = hp - computeFor(F).hpOf("Main Body");
    // handling a delivered roll queues the effects and makes the code; a state then carries them
    const b = rp();
    const q = shoot(b.F, b.H);
    q.imported = 1;
    const sA = b.F.hp["Main Body"];
    const me0 = syncSheet(true);
    me0.fx = [];
    syncSheetSet(me0);
    ST = b.H;
    C = compute(ST);
    const was = computeFor(b.F).hpOf("Main Body");
    // the effect itself: a reaction on the roller while handling the roll
    const inc = ACT.incAccept;
    const fxA = fxSnap(b.F);
    b.F.hp["Main Body"] = was - 5;
    const ch = fxDiff(fxA, fxSnap(b.F));
    const code = encCode({ kind: "fx", from: "Hero", target: "Foe", changes: ch });
    syncFxQueue(b.F, "Hero", ch, code);
    const out = stateOf([b.H], false);
    const got = out.fx && out.fx[0];
    // a pasted copy of that code after the state: refused as a repeat
    const pasted = importText(code);
    ENC.importedIds = [];
    const first = importText(code);
    eq("fx.auto", "Effects on a roller apply through the next state to a Controlled roller, once; a state carries what this sheet queued, and the same effect isn't applied twice by a pasted code", [6, 6, true, -5, true], [once, twice, !!got, got && got.changes.hp["Main Body"], first === true]);
  });
  await try_("fx.dedupe", "", async () => {
    const { F, H } = rp();
    F.ctl = true;
    const ch = { hp: { "Main Body": -4 } };
    const code = encCode({ kind: "fx", from: "Hero", target: "Foe", changes: ch });
    const id = codeHash(decCode(code).key);
    const o = fromGm([H], false, [{ id, uid: F.uid, name: "Foe", from: "Hero", changes: ch }]);
    const hp = computeFor(F).hpOf("Main Body");
    await apply(o);
    ST = F;
    const again = importText(code);
    eq("fx.dedupe", "An effect that came through a state isn't applied again by pasting its code", [4, false], [hp - computeFor(F).hpOf("Main Body"), again]);
  });
  await try_("sync3.text", "", async () => {
    const { F, H } = rp();
    shoot(F, H);
    const o = fromGm([H], false, [{ id: "fxt", uid: F.uid, name: "Foe", from: "Hero", changes: { hp: { "Main Body": -1 } } }]);
    const t = stateText(o);
    const r = await stateRead(t);
    eq("sync3.text", "The text form has a readable Waiting note and reads back the rolls and the sheet's data", [true, true, 1, 1, "gm"],
      [/^# Waiting: Foe's /m.test(t), /^FH45 STATE 3/.test(t), r.chars[0].s.incoming.length, r.fx.length, r.from.id]);
  });
  await try_("walk.go", "", async () => {
    const { F, H, X } = rp();
    const a = shoot(F, H), b = shoot(F, X), c = shoot(F, H);
    const ids = [a.id, b.id, c.id];
    const o = fromGm([H, X], false);
    H.incoming = [];
    X.incoming = [];
    ST = F;
    commit();
    await stateApply(JSON.parse(JSON.stringify(o)), {}); // the stub answers Start
    const top = () => document.querySelector("header.top, #app").innerText;
    const s1 = [ST === H, !!document.querySelector(".prompt.walkon"), /Waiting: 1 of 3/.test(document.body.innerText)];
    // moving to another tab doesn't pull you back while the current one is open
    ST = F;
    commit();
    const stayed = ST === F;
    ST = H;
    C = compute(ST);
    ACT.incAccept({ dataset: { id: ids[0] } });
    const s2 = [ST === X, /Waiting: 2 of 3/.test(document.body.innerText)];
    ACT.syncWalkSkip();
    const s3 = [ST === H, /Waiting: 3 of 3/.test(document.body.innerText)];
    ACT.incAccept({ dataset: { id: ids[2] } });
    const walk = [!!SYNC_WALK, /Waiting \(1\)/.test(document.body.innerText)];
    eq("walk.go", "Start goes to the first in order and highlights it; it doesn't pull you back; resolving moves on across tabs; Skip passes one; it ends leaving the skipped one under a Waiting button",
      [[true, true, true], true, [true, true], [true, true], [false, true]], [s1, stayed, s2, s3, walk]);
  });
  await try_("walk.hold", "", async () => {
    const { F, H, X } = rp();
    const a = shoot(F, H), b = shoot(F, X);
    const o = fromGm([H, X], false);
    H.incoming = [];
    X.incoming = [];
    await stateApply(JSON.parse(JSON.stringify(o)), {});
    ST = H;
    C = compute(ST);
    H.prompts.push({ id: "local1", title: "Counter", text: "?", btns: [{ label: "OK", fn: "none" }] });
    ACT.incAccept({ dataset: { id: a.id } });
    const held = ST === H;
    H.prompts = [];
    commit();
    const moved = ST === X;
    ACT.syncWalkStop();
    eq("walk.hold", "A question raised by resolving a roll is answered before the walkthrough moves on", [true, true], [held, moved]);
  });
  await try_("walk.follow", "", async () => {
    const { F, H, X } = rp();
    const a = shoot(F, H);
    const o = fromGm([H], false);
    H.incoming = [];
    await stateApply(JSON.parse(JSON.stringify(o)), {});
    // a redirect moves the same object: the walkthrough goes with it after the next commit
    const q = H.incoming.pop();
    X.incoming.push(q);
    ST = X;
    C = compute(ST);
    commit();
    const on = !!SYNC_WALK && SYNC_WALK.at === q.id && !!document.querySelector(".prompt.walkon");
    ACT.syncWalkStop();
    eq("walk.follow", "The walkthrough follows a redirected roll by its id; Stop ends it", [true, null], [on, SYNC_WALK]);
  });
  await try_("walk.undo", "", async () => {
    const { F, H } = rp();
    shoot(F, H);
    const o = fromGm([H], false);
    H.incoming = [];
    const n0 = (ENC.syncGot || []).length;
    const d0 = dlg;
    dlg = async () => "alt"; // eslint-disable-line no-global-assign
    await stateApply(JSON.parse(JSON.stringify(o)), {});
    dlg = d0; // eslint-disable-line no-global-assign
    const Hb = TABS.find(t => t.uid === H.uid);
    eq("walk.undo", "Undo takes back the rolls, what was remembered, and the walkthrough", [0, n0, null], [Hb.incoming.length, (ENC.syncGot || []).length, SYNC_WALK]);
  });
  await try_("roll.group", "", async () => {
    const { F, H, X } = rp();
    const code = encCode({ kind: "roll", from: "Far Away", type: "Enemy", rolls: [{ target: "Hero", p: { type: "ATT", label: "AOE", total: 50, dmg: 5, part: "Main Body", multi: 1 } }, { target: "Nobody Here", p: { type: "ATT", label: "AOE", total: 50, dmg: 5, part: "Main Body", multi: 1 } }] });
    ST = X;
    C = compute(ST);
    importText(code);
    const a = [H.incoming.length, X.incoming.length, /not open here: Nobody Here/.test(X.log[0].body)];
    // nobody it names is open: the active character takes one copy, not all of them
    H.incoming = [];
    const code2 = encCode({ kind: "roll", from: "Far Away", type: "Enemy", rolls: [{ target: "Q1", p: { type: "ATT", label: "AOE", total: 51, dmg: 5, part: "Main Body", multi: 1 } }, { target: "Q2", p: { type: "ATT", label: "AOE", total: 51, dmg: 5, part: "Main Body", multi: 1 } }] });
    ST = X;
    importText(code2);
    eq("roll.group", "A copy of a group roll for someone not open doesn't land on someone else, and it says who; if nobody named is open, the active character takes one copy", [[1, 0, true], 1], [a, X.incoming.length]);
  });
  await try_("roll.broken", "", async () => {
    const { X } = rp();
    const n = TABS.length;
    ST = X;
    eq("roll.broken", "A broken FH ROLL isn't a roll: nothing is imported and no stand-in appears; a typed one with a Roll and a Result is", [null, n, 0, true], [decCode("FH ROLL\nnonsense\n"), TABS.length, X.incoming.length, !!decCode("FH ROLL\nFrom: Z\nRoll: Attack\nResult: 40\n")]);
  });
  await try_("rx.order", "", async () => {
    const { F, H } = rp();
    const q = shoot(F, H, "LEW");
    const c = shoot(F, H, "CUR");
    q.total = 999; // it can't be beaten, so the contest fails and the card stays
    ST = H;
    H.traits.length = 0;
    commit();
    const rows = () => [...document.querySelectorAll(".incoming .rxorder")].map(x => x.innerText.replace(/\s+/g, " "));
    const r0 = rows();
    const first = document.querySelector(".incoming .prompt button");
    const firstOk = first.dataset.a === "incDefend" && /primary/.test(first.className);
    const nums = [...document.querySelectorAll(".incoming .rxnum")].map(x => x.innerText);
    H.manual = { EVA: -500, STR: -500 };
    ACT.incDefend({ dataset: { id: q.id, k: "EVA" } });
    await wait(10);
    const card = document.querySelector('[data-a="incAccept"][data-id="' + q.id + '"]').closest(".prompt");
    const over = (card.querySelector(".rxstep.over") || {}).innerText || "";
    H.manual = {};
    eq("rx.order", "Incoming cards show the reaction order and light the current step; the contest comes first as the primary button; several rolls are numbered; a failed step is struck through",
      [true, true, true, ["1", "2"], true], [/1 Evasion/.test(r0[0]) && !/Struggle/.test(r0[0]), /Resistance/.test(r0[1]), firstOk, nums, /Evasion/.test(over)]);
  });
  await try_("tent.ui", "", classicOnly(async () => {
    const { H } = rp();
    ST = H;
    const K = n => E.find(x => x.n === n).key;
    const add = n => H.chars.push({ id: uid(), key: K(n), tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
    add("Aggressive");
    add("Multi-Tentacled");
    const m = H.chars[H.chars.length - 1];
    m.v = 1;
    commit();
    const set = (t, fld, n) => {
      const s = document.querySelector('[data-a="tentSet"][data-t="' + t + '"][data-f="' + fld + '"]');
      s.value = K(n);
      s.dispatchEvent(new Event("change", { bubbles: true }));
    };
    set(1, "main", "Loving");
    await wait(10);
    set(1, "sec0", "Knotty Tentacle");
    await wait(10);
    set(0, "sec0", "Bumpy Tentacle");
    await wait(10);
    const saved = m.adv && m.adv.tents && m.adv.tents[0];
    const opts = [...document.querySelectorAll('[data-bind="roll.part"] option')].map(o => o.textContent);
    const chip = [...document.querySelectorAll('[data-j="hp"] tr')].map(r => r.innerText).find(x => /^Tentacle 2/.test(x)) || "";
    const hasBumpy = H.chars.some(o => BYKEY[o.key].n === "Bumpy Tentacle");
    eq("tent.ui", "The Tentacles card in Characteristics - Advanced sets each Tentacle's Main and Secondary; the Main Tentacle's Secondary is a Characteristic; the Using dropdown and the Body Parts chip show the labels",
      [K("Loving"), K("Knotty Tentacle"), true, true, true, true], [saved && saved.main, saved && saved.sec, hasBumpy, opts.includes("Loving Knotty Tentacle 2"), opts.includes("Aggressive Bumpy Tentacle"), /Loving · Knotty Tentacle/.test(chip)]);
  }));
  await try_("rx.skip", "", async () => {
    const { F, H } = rp();
    const q = shoot(F, H, "ATT"); // Evasion → Barrier (a Curse is Resistance only since the Doc of 2026-11-21)
    q.total = 999;
    ST = H;
    H.traits.length = 0;
    H.traits.push({ id: uid(), key: E.find(x => x.n === "Mana Barrier").key, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
    commit();
    const row = () => document.querySelector('[data-a="incAccept"][data-id="' + q.id + '"]').closest(".prompt");
    const lab = () => (row().querySelector('[data-a="incSkip"]') || {}).innerText || "";
    const first = lab();
    row().querySelector('[data-a="incSkip"]').click();
    await wait(10);
    const on1 = row().querySelector(".rxstep.on").innerText, over = row().querySelector(".rxstep.over").innerText;
    const contest1 = row().querySelector('[data-a="incDefend"]').dataset.k;
    const noRoll = !H.roll.lastC;
    const logged = H.log[0].title;
    let n = 0;
    while (row().querySelector('[data-a="incSkip"]') && n++ < 5) {
      row().querySelector('[data-a="incSkip"]').click();
      await wait(10);
    }
    const end = [row().querySelector('[data-a="incDefend"]'), /primary/.test(row().querySelector('[data-a="incAccept"]').className)];
    const code = rollImportCode;
    eq("rx.skip", "Skip marks the current reaction as skipped without rolling, offers the next one, and logs it; when none are left Accept is the primary button and the card stays until it is answered",
      ["Skip Evasion", true, "BAR", "Reaction skipped", true, null, true, 1], [first, /Evasion skipped/.test(over) && /Barrier/.test(on1), contest1, logged, noRoll, end[0], end[1], H.incoming.length]);
  });
  await try_("rx.skipGroup", "", async () => {
    const { F, H } = rp();
    const q = shoot(F, H, "LEW");
    q.total = 999;
    ST = H;
    H.traits.length = 0;
    commit();
    const row = document.querySelector('[data-a="incAccept"][data-id="' + q.id + '"]').closest(".prompt");
    const lab = row.querySelector('[data-a="incSkip"]').innerText;
    row.querySelector('[data-a="incSkip"]').click();
    await wait(10);
    eq("rx.skipGroup", "A Lewd offers Evasion, not Struggle (Struggle is Wiggle, Defense While Bound Or Penetrated); skipping it skips Evasion", ["Skip Evasion", true, true], [lab, q.done.includes("EVA") && q.skipped.includes("EVA"), !document.querySelector('[data-a="incDefend"][data-k="STR"][data-id="' + q.id + '"]')]);
  });
  await try_("rx.indomitable", "", async () => {
    const { F, H } = rp();
    const q = shoot(F, H, "ATT");
    const e = E.find(x => x.n === "Indomitable");
    H.chars.push({ id: uid(), key: e.key, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
    H.traits.push({ id: uid(), key: E.find(x => x.n === "Mana Barrier").key, tier: 0, tier2: 0, v: 0, k: {}, c: {}, on: true });
    ST = H;
    commit();
    const row = document.querySelector('[data-a="incAccept"][data-id="' + q.id + '"]').closest(".prompt");
    const c = row.querySelector('[data-a="incDefend"]');
    eq("rx.indomitable", "Indomitable against an Attack: no Evasion step is shown, and the highlighted Barrier step has its button", ["BAR", false, true], [c && c.dataset.k, /Evasion/.test(row.querySelector(".rxorder").innerText), /Barrier/.test(row.querySelector(".rxstep.on").innerText)]);
  });
  // ---- the top bar: Export buttons, one Import, dropping files, Controlled ticks
  await try_("top.buttons", "", classicOnly(async () => {
    syncPair();
    render();
    const top = $("#topbar");
    const ticks = [...document.querySelectorAll('.prow input[data-a="syncCtl"]')];
    const target = TABS[1];
    const tick = document.querySelector('.prow input[data-a="syncCtl"][data-id="' + TAB_ID(target) + '"]');
    tick.checked = true;
    tick.dispatchEvent(new Event("change", { bubbles: true }));
    const on = !!target.ctl;
    const topTick = () => $("#topbar").querySelector('input[data-a="syncCtl"]');
    const t0 = topTick();
    const topFor = t0.dataset.id === TAB_ID(ST);
    t0.checked = true;
    t0.dispatchEvent(new Event("change", { bubbles: true }));
    const stOn = !!ST.ctl;
    ST.ctl = false;
    target.ctl = false;
    render();
    const sing = () => {
      TABS.length = 1;
      ST = TABS[0];
      encNormalize();
      commit();
      render();
      return !!topTick();
    };
    eq("top.buttons", "The top bar has Import, Export Encounter State and Export Character State, and no Sync menu; each character has a Controlled tick in Encounter & Positions, and the top bar has one for the active character, also with a single tab; the Trackers card has none", [true, true, true, false, TABS.length, true, true, true, true, 0],
      [!!top.querySelector('[data-a="importOpen"]'), !!top.querySelector('[data-a="syncExpEnc"]'), !!top.querySelector('[data-a="syncExpChar"]'), !!top.querySelector('[data-a="syncMenu"]'), ticks.length, on, topFor, stOn, sing(), document.querySelectorAll('.card [data-a="syncCopyMe"]').length]);
  }));
  await try_("top.settings", "", async () => {
    syncPair();
    SETTINGS.stateText = true;
    SETTINGS.stateAuto = false;
    const def = [(await stateExport([ST], false)).startsWith("FH45 STATE"), newSettingsAuto()];
    function newSettingsAuto() {
      return SETTINGS.stateAuto;
    }
    openAutoSettings();
    const box = k => document.querySelector('#modal input[data-a="syncSet"][data-k="' + k + '"]');
    const shown = [box("stateText").checked, box("stateAuto").checked];
    box("stateText").checked = false;
    box("stateText").dispatchEvent(new Event("change", { bubbles: true }));
    const code = (await stateExport([ST], false)).startsWith("FH45S3:");
    $("#modal").hidden = true;
    const ct0 = copyText;
    let got = [];
    copyText = async t => { // eslint-disable-line no-global-assign
      got.push(t);
      return true;
    };
    ACT.endTurn();
    await wait(50);
    const off = got.length;
    SETTINGS.stateAuto = true;
    ACT.endTurn();
    await wait(100);
    const auto = got.length === 1 && got[0].startsWith("FH45S3:");
    await ACT.syncExpEnc();
    await wait(50);
    copyText = ct0; // eslint-disable-line no-global-assign
    SETTINGS.stateText = true;
    SETTINGS.stateAuto = false;
    eq("top.settings", "Automation settings: Copy as text on by default (text; off: the short code), Auto-copy after End Turn off by default (on: End Turn copies the encounter state in the chosen form)", [[true, false], [true, false], true, 0, true, true],
      [def, shown, code, off, auto, got.length === 2 && got[1].startsWith("FH45S3:")]);
  });
  await try_("top.import", "", classicOnly(async () => {
    const { a } = syncPair();
    const o = stateOf([a], false);
    o.from.id = "other8";
    const roll = "FH2 " + b64u(JSON.stringify({ k: "x", f: "A", y: "H", c: {}, g: "" }));
    const st = newState();
    const kinds = [stateText(o), await stateCode(o), textSheet(st), JSON.stringify(st), roll, "hello there"].map(importKind);
    // paste: a roll goes to the roll importer, a text field keeps its own paste, an open dialog isn't touched
    const it0 = importText;
    let rolls = 0;
    importText = () => { // eslint-disable-line no-global-assign
      rolls++;
      return true;
    };
    const paste = (el, text) => {
      const dt = new DataTransfer();
      dt.setData("text", text);
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    };
    paste(document.body, roll);
    const inp = document.createElement("textarea");
    document.body.appendChild(inp);
    paste(inp, roll);
    inp.remove();
    const afterField = rolls;
    $("#modal").hidden = false;
    paste(document.body, roll);
    $("#modal").hidden = true;
    const afterModal = rolls;
    ACT.importOpen();
    $("#importBox").value = roll;
    ACT.importGo();
    const viaBox = rolls;
    importText = it0; // eslint-disable-line no-global-assign
    await importAnyText(await stateCode(o));
    eq("top.import", "The one Import works out what it was given (state text or code, Text Sheet, .json, roll code, or nothing); pasting anywhere imports, except in a text field or behind an open dialog; the Import box takes rolls and states alike", [["state", "state", "char", "char", "roll", ""], 1, 1, 2, 37],
      [kinds, afterField, afterModal, viaBox, TABS[0].hp["Main Body"]]);
  }));
  await try_("top.drop", "", async () => {
    const { a } = syncPair();
    const o = stateOf([a], false);
    o.from.id = "other9";
    const fire = (type, files) => {
      const dt = new DataTransfer();
      files.forEach(f => dt.items.add(f));
      const ev = new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true });
      document.body.dispatchEvent(ev);
      return ev;
    };
    const f = new File([stateText(o)], "state.txt", { type: "text/plain" });
    const over = fire("dragover", [f]);
    const shown = document.body.classList.contains("dropping");
    $("#modal").hidden = false;
    fire("drop", [f]);
    await wait(100);
    const blocked = TABS[0].hp["Main Body"] === undefined;
    $("#modal").hidden = true;
    fire("dragover", [f]);
    const drop = fire("drop", [f]);
    await wait(300);
    const hp = TABS[0].hp["Main Body"];
    // two files: a Text Sheet and a PNG card, both imported
    const s1 = newState();
    s1.id.name = "Dropped Sheet";
    const s2 = newState();
    s2.id.name = "Dropped Card";
    exTopUp(s1);
    exTopUp(s2);
    fire("drop", [new File([textSheet(s1)], "a.txt"), new File([await cardFor(s2)], "b.png", { type: "image/png" })]);
    await wait(800);
    eq("top.drop", "Dragging a file over the window shows the drop overlay and doesn't navigate away; dropping imports it by content (a state, a Text Sheet, a PNG card; several in turn); nothing happens behind an open dialog", [true, true, true, true, false, 37, true, true],
      [over.defaultPrevented, shown, blocked, drop.defaultPrevented, document.body.classList.contains("dropping"), hp, TABS.some(t => t.id.name === "Dropped Sheet"), TABS.some(t => t.id.name === "Dropped Card")]);
  });
  // ---- the sample encounter (part 6): every character builds, and is a legal character the sheet raises no warning about
  await try_("sample.legal", "", async () => {
    fresh();
    TABS.length = 0;
    const n = Object.keys(EXAMPLES)[0];
    ACT.loadExample({ dataset: { n } });
    const bad = [];
    for (const st of TABS) {
      const prev = ST;
      ST = st;
      const c = compute(st);
      const lim = st.id.type === "Enemy" ? c.traitLimit : c.stats.TP;
      if (c.tpUsed > lim) bad.push(st.id.name + ": Traits " + c.tpUsed + "/" + lim);
      if (c.weight > c.stats.WC) bad.push(st.id.name + ": weight " + c.weight + "/" + c.stats.WC);
      ["chars", "traits", "items", "bc"].forEach(l =>
        (st[l] || []).forEach(o => {
          const w = reqCheck(BYKEY[o.key]);
          if (w.length) bad.push(st.id.name + ": " + BYKEY[o.key].n + " " + w.join("; "));
        })
      );
      const grp = {};
      st.chars.forEach(o => {
        const e = BYKEY[o.key];
        const k = e.b + "/" + e.g + "/" + e.s;
        if (e.max && (grp[k] = (grp[k] || 0) + 1) > e.max) bad.push(st.id.name + ": over the limit of " + k);
      });
      if ((c.warnings || []).length) bad.push(st.id.name + ": " + c.warnings.join("; "));
      ST = prev;
    }
    const by = nm => TABS.find(t => t.id.name === nm);
    eq("sample.legal", "The sample encounter opens 9 characters in 3 groups (one Distant), the heroines Heroes and the seven Slavers Enemies, each legal (Traits, weight, requirements, group limits) with no sheet warnings; Aurora starts in her Magical Girl State; the Lieutenant and the Thugs have armor on both arms and the Main Body", [9, 3, 7, true, [], true, true, true],
      [TABS.length, ENC.groups.length, TABS.filter(t => sideOf(t) === "Enemies").length, Object.values(ENC.rel).includes("Distant"), bad, isTransformed(by("Aurora Frost")), armorCovers(by("Slaver Lieutenant"), "Main Body") && armorCovers(by("Slaver Lieutenant"), "Left Arm") && armorCovers(by("Slaver Lieutenant"), "Right Arm"), ["Slaver Thug", "Slaver Thug 2", "Slaver Thug 3"].every(x => armorCovers(by(x), "Main Body") && armorCovers(by(x), "Right Arm"))]);
  });

  // ---- v0.8.6.3: the version of the sheet in every export, and on import
  await try_("ver.names", "", async () => {
    fresh();
    ST.id.name = "Ion";
    ST.cc = "Fallen Heroine 4.5 Simulator v0.8.5.2"; // as an imported character carries it
    const got = [], d0 = download, b0 = downloadBytes;
    let json = "", enc = "", card = "";
    download = (n, x) => { got.push(n); if (/^Ion.*json$/.test(n)) json = x; if (/^enc/.test(n)) enc = x; }; // eslint-disable-line no-global-assign
    downloadBytes = (n, u) => { got.push(n); card = u; }; // eslint-disable-line no-global-assign
    try {
      ACT.exportJSON();
      ACT.dlSheet();
      await ACT.dlCard();
      ACT.exportEncounter();
    } finally {
      download = d0; // eslint-disable-line no-global-assign
      downloadBytes = b0; // eslint-disable-line no-global-assign
    }
    const v = "_v" + APP.version, cc = x => verOf(JSON.parse(x).cc) === APP.version;
    eq("ver.names", "Every export has the version in its file name and in the file, the one it is exported from (not the one an imported character came with)",
      [["Ion" + v + ".json", "Ion" + v + ".txt", "Ion" + v + ".png", "encounter" + v + ".json"], true, true, true],
      [got, cc(json), cc(enc), cc(await cardRead(card))]);
  });
  await try_("ver.newer", "", async () => {
    const ask1 = dlg, go = async (txt, yes) => {
      fresh();
      const said = [];
      dlg = async m => { said.push(String(m)); return /^This was made in/.test(m) ? yes : true; }; // eslint-disable-line no-global-assign
      try { await importAnyText(txt); } finally { dlg = ask1; } // eslint-disable-line no-global-assign
      return [TABS.some(x => x.id.name === "Ion"), said.some(m => /^This was made in v99\.1\.0 and you have/.test(m)), (said.map(m => /Made in v([\d.]+)/.exec(m)).filter(Boolean)[0] || [])[1] || ""];
    };
    const s = newState();
    s.id.name = "Ion";
    const js = v => JSON.stringify(Object.assign({}, s, v ? { cc: "Fallen Heroine 4.5 Simulator v" + v } : {}));
    const tx = v => textSheet(s).replace("v" + APP.version, "v" + v);
    eq("ver.newer", "Importing says the version a file was made in; a newer one than the sheet's asks first (Cancel imports nothing), an older one or one without a version doesn't",
      [[true, false, "0.8.5.2"], [true, false, ""], [true, true, "99.1.0"], [false, true, ""], [true, false, "0.8.5.2"], [false, true, ""], [true, true, "99.1.0"]],
      [await go(js("0.8.5.2"), true), await go(js(""), true), await go(js("99.1.0"), true), await go(js("99.1.0"), false), await go(tx("0.8.5.2"), true), await go(tx("99.1.0"), false), await go(JSON.stringify({ encounter: true, cc: "x v99.1.0", tabs: [s], enc: {} }), true)]);
    eq("ver.cmp", "Versions compare part by part, not as text", [true, true, true, 0], [verCmp("0.8.10.0", "0.8.9.9") > 0, verCmp("0.8.6", "0.8.6.1") < 0, verCmp("1.0", "0.9.9.9") > 0, verCmp("0.8.6", "0.8.6.0")]);
  });
  await try_("ver.state", "", async () => {
    fresh();
    ST.id.name = "Ion";
    const o = stateOf([ST], false), text = stateText(o), code = await stateCode(o), old = text.replace(" · v" + APP.version, "");
    const ask1 = dlg, said = [];
    const run = async x => { said.length = 0; ST.cur.pp = 7; dlg = async m => { said.push(m); return !/^This was made in/.test(m); }; try { await importAnyText(x); } finally { dlg = ask1; } return [ST.cur.pp, said.some(m => /^This was made in/.test(m))]; }; // eslint-disable-line no-global-assign
    const r = [(await stateRead(text)).ver, (await stateRead(code)).ver, (await stateRead(old)).ver, (await stateRead(text)).from.seq === o.from.seq, (await stateRead(old)).chars.length];
    eq("ver.state", "A state names the version it was made in, as text and as a code; one without it is still read; a newer one asks first",
      [[APP.version, APP.version, null, true, 1], [7, true], [0, false]],
      [r, await run(text.replace("v" + APP.version, "v99.1.0")), await run(text)]);
  });

  dlg = dlg0; // eslint-disable-line no-global-assign
  TABS.length = 0;
  ENC = { groups: [], rel: {} };
  try {
    localStorage.clear();
  } catch (e) {}
  $("#modal").hidden = true;
  return out;
};
