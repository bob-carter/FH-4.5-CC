"""Yeguai workbook → Fallen Heroine 4.5 CC character JSON (one file per tab).
usage: python -I yeguai_convert.py <workbook.xlsx> <template.json> <out dir>"""
import sys, os, re, json, copy, random, string, zipfile, xml.etree.ElementTree as ET

XLSX, TPL, OUT = sys.argv[1:4]
sys.stdout.reconfigure(encoding="utf-8")
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
TABS = ["Duskwolf", "Berserker Duskwolf", "Writhing Duskwolf", "Mogwai", "Leaping Leech", "Skullshroud"]

# exact creator names per book; spreadsheet spellings that differ only in spelling, plus the user's mappings
BODY = {"Aphrodisiac Cum", "Lead Weight", "Stalker Tentacle", "Spindly Tentacle", "Horny", "Multi-Tentacled", "Tentacle Abomination", "Shiny Scales"}
SOUL = {"Reckless Drive"}
PHYS = {"Beastly Desire", "Aphrodisiac Breath", "Relentless", "Counter Dodge", "Aphrodisiac Fluid", "Nipple Play", "Clit Play",
        "Death Grip", "Squeezing Hug", "Lift", "Protector", "Block"}
ALIAS = {"Deathgrip": "Death Grip", "Prehensile Tail Tentacle": "Multi-Tentacled", "Tentacle Monster": "Tentacle Abomination",
         "Armored Foe": "Shiny Scales"}
# tier choices: Horny Curved (the sheet's Knock Down passive), Shiny Scales Natural Armor (the user: give it armor),
# Tentacle Abomination Internal Organ Type (the only type that keeps a Main Body and Head)
TIER = {"Horny": 1, "Shiny Scales": 4, "Tentacle Abomination": 2}
PARTS = ["Main Body", "Head", "Left Arm", "Right Arm", "Left Leg", "Right Leg"]
ENEMY = {"Lowly": (1000, 20, 1), "Monstrous": (1500, 30, 2), "Devil": (2000, 40, 3), "Fiend": (2500, 50, 4), "Lord": (3000, 60, 5)}

z = zipfile.ZipFile(XLSX)
ss = ["".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])) for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS)]
wb = ET.fromstring(z.read("xl/workbook.xml"))
rmap = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
sheets = {s.get("name"): rmap[s.get("{%s}id" % NS["r"])] for s in wb.find("m:sheets", NS)}

def cells_of(tab):
    tgt = sheets[tab]
    root = ET.fromstring(z.read(tgt.lstrip("/") if tgt.startswith("/") else "xl/" + tgt))
    out = {}
    for c in root.iter("{%s}c" % NS["m"]):
        v = c.find("m:v", NS)
        if v is not None: out[c.get("r")] = (ss[int(v.text)] if c.get("t") == "s" else (v.text or "")).strip()
    return out

def split_list(txt):
    out, depth, cur = [], 0, ""
    for ch in txt or "":
        depth += ch == "("; depth -= ch == ")"
        if ch == "," and depth == 0: out.append(cur); cur = ""
        else: cur += ch
    out.append(cur)
    return [x.strip() for x in out if x.strip()]

def paren(s):
    m = re.match(r"^(.*?)\s*\((.*)\)\s*$", s)
    return (m.group(1).strip(), m.group(2).strip()) if m else (s.strip(), "")

random.seed(7)
uid = lambda: "".join(random.choice(string.ascii_lowercase + string.digits) for _ in range(7))
tpl = json.load(open(TPL, encoding="utf-8"))
os.makedirs(OUT, exist_ok=True)
report = []

for tab in TABS:
    C = cells_of(tab)
    row_of = lambda col, lab: next((int(k[1:]) for k, v in C.items() if k[0] == col and k[1:].isdigit() and v.upper().startswith(lab)), None)
    below = lambda col, lab: " ".join(C.get(col + str(r), "") for r in range(row_of(col, lab) + 1, row_of(col, lab) + 4)).strip() if row_of(col, lab) else ""
    st = copy.deepcopy(tpl["tpl"]); st["uid"] = uid()
    cat = C["B2"]
    st["id"].update(name=tab, type="Enemy", genitals="Cock")
    st["enemy"]["cat"] = cat
    skipped, mapped = [], []

    def add(lst, book, n, raw, arg=""):
        o = {"id": uid(), "key": book + "|" + n, "tier": TIER.get(n, 0), "tier2": 0, "v": 0, "k": {}, "c": {}, "on": True}
        if n == "Multi-Tentacled": o["v"] = int(arg)
        lst.append(o)
        if n != raw or arg or n in TIER: mapped.append(raw + (" (" + arg + ")" if arg else "") + " → " + n + (" · tier " + str(o["tier"]) if n in TIER else "") + (" · " + arg + " tentacles" if n == "Multi-Tentacled" else ""))

    for raw in split_list(below("A", "CHARACTERISTICS")):
        base, arg = paren(raw)
        n = ALIAS.get(base, base)
        if n in BODY: add(st["chars"], "Body", n, base, arg if n == "Multi-Tentacled" else "")
        elif n in SOUL: add(st["chars"], "Soul", n, base)
        else: skipped.append(raw)
    for raw in split_list(below("A", "TRAITS")):
        n = ALIAS.get(raw, raw)
        if n in PHYS: add(st["traits"], "Physical", n, raw)
        else: skipped.append(raw)
    tools = below("D", "PACIFICATION TOOLS")
    if tools: skipped.append("Pacification Tools: " + tools)

    hp, r0 = {}, row_of("D", "HEALTH")
    for r in range(r0 + 2, r0 + 12):
        p, mx = C.get("D" + str(r)), C.get("F" + str(r))
        if not p or not mx: continue
        val = re.match(r"^\d+(\.\d+)?", mx)
        if p in PARTS and val: hp[p] = int(float(val.group(0)))
        else: skipped.append("Health part " + p + " (" + mx + ")")
    if any("+" in (C.get("F" + str(r)) or "") for r in range(r0 + 2, r0 + 12)):
        mapped.append("HP written as \"8+10\": 8 kept as HP; the +10 armor is the Natural Armor characteristic")
    st["hpMax"] = hp
    st["enemy"]["hp"] = sum(hp.values())
    mm, sp, ap = ENEMY[cat]
    st["cur"].update(mm=mm, sp=sp, ap=ap)

    desc = C.get("G2", "")
    passive = below("D", "PASSIVE EFFECTS")
    st["id"]["notes"] = (desc + ("\n\nPassive effects: " + passive if passive else "") +
                         "\n\nImported from Yeguai - Fallen Heroine.xlsx." + ("\nSkipped (no match in the creator): " + "; ".join(skipped) if skipped else "")).strip()
    out = dict({"cc": tpl["cc"]}, **st)
    fn = re.sub(r"[^\w-]+", "_", tab) + ".json"
    json.dump(out, open(os.path.join(OUT, fn), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    report.append({"file": fn, "cat": cat, "actions": C.get("E3"), "chars": [c["key"] for c in st["chars"]], "traits": [t["key"].split("|")[1] for t in st["traits"]],
                   "hp": hp, "mapped": mapped, "skipped": skipped})

print(json.dumps(report, ensure_ascii=False, indent=1))
