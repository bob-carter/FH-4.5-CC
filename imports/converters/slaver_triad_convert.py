"""Convert the Import Summary blocks of the Slaver Triad workbook into Fallen Heroine 4.5 CC character JSON files.
usage: python -I convert.py <workbook.xlsx> <template.json> <out dir>"""
import sys, os, re, json, copy, random, string, zipfile, xml.etree.ElementTree as ET

XLSX, TPL, OUT = sys.argv[1:4]
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}

def read_sheet(path, want):
    z = zipfile.ZipFile(path)
    ss = [ "".join(t.text or "" for t in si.iter("{%s}t" % NS["m"]))
           for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS) ]
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rmap = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    tgt = {s.get("name"): rmap[s.get("{%s}id" % NS["r"])] for s in wb.find("m:sheets", NS)}[want]
    root = ET.fromstring(z.read(tgt.lstrip("/") if tgt.startswith("/") else "xl/" + tgt))
    cells = {}
    for c in root.iter("{%s}c" % NS["m"]):
        v = c.find("m:v", NS)
        if v is None: continue
        cells[c.get("r")] = ss[int(v.text)] if c.get("t") == "s" else v.text
    return cells

def col(n):  # 0 → A
    s = ""
    n += 1
    while n: n, r = divmod(n - 1, 26); s = chr(65 + r) + s
    return s

def split_list(txt):
    """comma list, keeping commas inside brackets and in "Don't Think, Feel" """
    txt = (txt or "").replace("Don't Think, Feel", "Don't Think§ Feel")
    out, depth, cur = [], 0, ""
    for ch in txt:
        if ch == "(": depth += 1
        if ch == ")": depth -= 1
        if ch == "," and depth == 0: out.append(cur); cur = ""
        else: cur += ch
    out.append(cur)
    return [x.strip().rstrip("=").strip().replace("§", ",") for x in out if x.strip().rstrip("=").strip()]

def paren(s):
    m = re.match(r"^(.*?)\s*\((.*)\)\s*$", s)
    return (m.group(1).strip(), m.group(2).strip()) if m else (s.strip(), "")

uid = lambda: "".join(random.choice(string.ascii_lowercase + string.digits) for _ in range(7))
random.seed(45)

# spreadsheet name → creator entry name (book prefix is added below)
CHAR_ALIAS = {"Come Get Some!": "Come Get Some", "Forceful Entry": "Mindless Fulfillment: Forceful Entry",
              "Rock Hard": "Primal Desire: Rock Hard", "Don't Think, Feel": "Don’t Think, Feel", "Barrier": "Mana Barrier"}
SOUL = {"Mundane", "Dedicated Warrior", "Minion Recruitment", "Sharpshooter", "Apothecary", "Mana Barrier"}
TRAIT_ALIAS = {"Charge": "Charge!"}
MAGIC = {"Sonic Boom", "Disorientation", "Defense Shatter", "Orgasmic Gasp", "Lock On", "Highlight", "Fulgur: Pure"}
ITEM_ALIAS = {"TIEDUP": "T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)"}
ITEMS = {"Steel Chains", "Tape", "Blindfold", "Handcuffs", "Anal Beads", "Leather Bullwhip", "Hardening Glue",
         "T.I.E.D.U.P (Tethering Ionized Energy Diffusion Unified Particle)"}
# "Hidden Strength (20)" etc.: the bracket value picks the tier (I / II / III)
TIERED = {"Hidden Strength": {"10": 0, "20": 1, "30": 2}, "Unneeded Aggression": {"2": 0, "4": 1, "8": 2},
          "Vocalist": {"+2": 0, "+4": 1, "+8": 2}, "Assuming Control": {"+2": 0, "+4": 1, "+8": 2}}
NOT_IN_45 = {"Armored", "Ninja", "Femme/Homme Fatale", "Wrangler", "Launcher"}
WEIGHTS = ["Feathery", "Light", "Medium", "Heavy", "Cumbersome", "Leaden"]
# Weapon era (tier2): 0 Melee Antiquated, 1 Melee Modern, 2 Melee Energy, 3 Ranged Antiquated, 4 Ranged Modern, 5 Ranged Energy
ERA = {"Riot Baton": 1, "Stun Baton": 2, "Dart Gun": 4, "Dildo Bat": 0}
ENEMY = {"Lowly": (1000, 20, 1), "Monstrous": (1500, 30, 2), "Devil": (2000, 40, 3), "Fiend": (2500, 50, 4), "Lord": (3000, 60, 5)}
# current Mana / SP / AP = the maximums the creator v0.5.4 computes for these builds (Mundane: Max Mana 0)
CUR = {"Slaver Bodyguard": (0, 30, 2), "Slaver Lieutenant": (0, 40, 3), "Slaver Stalker": (0, 30, 2), "Slaver Ambusher": (0, 40, 3),
       "Slaver Dominator": (0, 30, 4), "Slaver Subjugator": (0, 40, 3), "Slaver Controller": (1875, 40, 3)}
PARTS = ["Main Body", "Head", "Left Arm", "Right Arm", "Left Leg", "Right Leg"]

tpl = json.load(open(TPL, encoding="utf-8"))
cells = read_sheet(XLSX, "Import Summary")
os.makedirs(OUT, exist_ok=True)
report = []

def row(st, book, name, **kw):
    r = {"id": uid(), "key": book + "|" + name, "tier": 0, "tier2": 0, "v": 0, "k": {}, "c": {}, "on": True}
    r.update(kw)
    return r

for c0 in range(0, 26, 3):
    L, V = col(c0), col(c0 + 1)
    if (cells.get(L + "1") or "").strip() != "Name:": continue
    st = copy.deepcopy(tpl["tpl"]); st["uid"] = uid()
    name, cat = cells[V + "1"].strip(), cells[V + "2"].strip()
    st["id"].update(name=name, type="Enemy", genitals="Cock")
    st["enemy"]["cat"] = cat
    notes, mapped = [], []

    chars = split_list(cells.get(L + "4"))
    traits = split_list(cells.get(L + "8"))
    items = split_list(cells.get(L + "21"))
    enh = None
    for raw in chars:
        base, arg = paren(raw)
        if raw == "Don't Think, Feel": base, arg = raw, ""
        n = CHAR_ALIAS.get(base, base)
        if base == "Enhanced Armory": enh = arg; mapped.append(raw + " → Enhanced Armory modification on the weapon"); continue
        if base == "Enhanced Clothing": notes.append(raw + ": no clothing in the block to carry it (in 4.5 this is the Enhanced Armory modification on Apparel)"); continue
        if base == "Sweet Suffocation": notes.append(raw + ": left off (female version only; needs Mana Jugs)"); continue
        if base in NOT_IN_45: notes.append(raw + ": not a 4.5 entry"); continue
        if base in ("Weapon User", "Shield Bearer"): mapped.append(raw + " → the " + base + " Item (an Item in 4.5, not a Characteristic)"); continue
        o = row(st, "Soul" if n in SOUL else "Body", n)
        if base in TIERED: o["tier"] = TIERED[base][arg]
        if n == "Mana Barrier": o["adv"] = {"spec": [s.strip() for s in arg.split(",")]}
        st["chars"].append(o)
        if n != base or arg: mapped.append(raw + " → " + n + ((" tier " + "I" * (o["tier"] + 1)) if base in TIERED else "") + (" (Specialties: " + arg + ")" if n == "Mana Barrier" else ""))
    if enh == "Fulgur" and "Fulgur" in traits:
        traits.remove("Fulgur")   # granted by the Enhanced Armory weapon instead of a Trait slot
    for raw in traits:
        if raw in NOT_IN_45: notes.append(raw + ": not a 4.5 entry"); continue
        n = TRAIT_ALIAS.get(raw, raw)
        if n == "No Need for Spells": pass
        st["traits"].append(row(st, "Magic" if n in MAGIC else "Physical", n))
        if n != raw: mapped.append(raw + " → " + n)
    for raw in items:
        base, arg = paren(raw)
        m = re.match(r"^(1H|2H) (\w+) Weapon$", base)
        it = {"eq": True, "qty": 1, "mods": []}
        if m:
            hand, w = m.groups(); lab, pst = [x.strip() for x in arg.split(",")]
            o = row(st, "Item", "Weapon User", tier=WEIGHTS.index(w) * 2 + (1 if hand == "2H" else 0), tier2=ERA[lab], label=lab, pstat=pst, **it)
            if enh == "Fulgur":
                o["mods"].append({"n": "Enhanced Armory", "trait": "Magic|Fulgur: Pure"})
                mapped.append("Enhanced Armory (Fulgur) → " + lab + " carries Fulgur: Pure")
            st["items"].append(o); continue
        if base == "Shield Bearer":
            st["items"].append(row(st, "Item", "Shield Bearer", tier=WEIGHTS.index(arg), **it)); continue
        if re.search(r"vibrators", raw, re.I):
            notes.append("Vibrators: pick 3 (not chosen in the spreadsheet)"); continue
        if base in NOT_IN_45: notes.append(raw + ": not a 4.5 Item"); continue
        n = ITEM_ALIAS.get(base, base)
        if n not in ITEMS: notes.append(raw + ": unknown Item"); continue
        st["items"].append(row(st, "Item", n, **it))
        if n != base: mapped.append(raw + " → " + n)

    hp = {}
    for i, p in enumerate(PARTS + ["Shield"]):
        r = 13 + i
        if (cells.get(L + str(r)) or "").strip() == p and cells.get(col(c0 + 2) + str(r)):
            hp[p] = int(float(cells[col(c0 + 2) + str(r)]))
    shield = hp.pop("Shield", None)
    if shield: notes.append("Shield HP %d in the 4.0 sheet; the 4.5 Shield Bearer weight sets its OD" % shield)
    st["hpMax"] = hp
    st["enemy"]["hp"] = sum(hp.values())
    mm, sp, ap = ENEMY[cat]
    mm, sp, ap = CUR.get(name, (mm, sp, ap))
    st["cur"].update(mm=mm, sp=sp, ap=ap)
    st["id"]["notes"] = "Imported from Slaver Triad Character Sheets 4.0 (Import Summary)." + ("\nNot converted:\n- " + "\n- ".join(notes) if notes else "")
    out = dict({"cc": tpl["cc"]}, **st)
    fn = re.sub(r"[^\w-]+", "_", name) + ".json"
    json.dump(out, open(os.path.join(OUT, fn), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    report.append({"file": fn, "name": name, "cat": cat, "chars": len(st["chars"]), "traits": len(st["traits"]), "items": len(st["items"]), "hp": hp, "mapped": mapped, "notes": notes})

print(json.dumps(report, ensure_ascii=False, indent=1))
