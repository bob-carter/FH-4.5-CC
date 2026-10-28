# Proposal: Encyclopedia.html

*Built 2026-10-28 (see "As built" at the end). The text below is the original proposal.*

## What it is
A second offline page, `Encyclopedia.html`, next to `Fallen Heroine 4.5 CC.html`. It has one page for every rulebook entry: what the entry does, which entries it works with, and how the sheet handles it. It is generated from the same data as the sheet on every build, so it never drifts from it.

Who it's for:
- **Players and GMs** at the table, who want to look up an entry without opening the PDFs.
- **The rules author**, who can see each entry's text next to the sheet's reading of it.
- **Future sessions**, for the same lookup `check-entry.js` gives today, readable in a browser.

## What is already there to build it from
The build already has the content an encyclopedia needs:

| Source | What it gives | Size |
|---|---|---|
| `window.DB.entries` (built from `src/data/*.js` and `raw/*.norm.txt`) | Name, book, group, sub-group, meta line (Active / Passive, roll, Spell tier), full rule text, modifiers, tiers, toggles, counters, Requires (`req`), Incompatible with (`inc`) | 1,186 entries, 66 groups, about 757 KB of rule text |
| `DB.clothing`, `DB.itemMods`, styles | 169 clothing presets, 15 item modifications, 16 styles | small |
| `test/check-groups.json` | "Refers to": entries named in another entry's rule text | 812 entries have at least one |
| The registry (`src/reg/*.js`) | Records that name another entry (interactions such as Apparition → Sonic Boom), boost texts (`TRAIT_BOOSTS`: what Prodigious Spellslinger and others change), Spell families (Acoustikinesis: Sonic Boom, Disorientation …) | 8 boost sources, 123 Spells |
| `report.js`, `REMAINING-GAPS.md`, `check-log.json` | Whether the sheet automates an entry fully, partly, or leaves it to the players, and the ⚠ advisories | per entry |
| `RULES-FOR-CLARIFICATION.md` | Open questions and settled rulings (Armor, Block, Multi-Armed …) | about 75 rows |
| `STATUS` table (engine.js) | 31 Status Effects with their effects and durations | small |

## One entry's page
Example: **Sonic Boom**.

1. **Header:** name, then book · group · sub-group (Magic · Acoustikinesis), then the meta line as chips (Active, Attack Roll, Combat Spell, Tier: Any). Requires Polemokinesis is shown as a link.
2. **At a glance:** generated from the data, so it is always exact:
   - modifiers, as in the sheet's chips ("+10 Escape (Snake Body)");
   - tiers and options;
   - costs (Mana, AP), the roll it uses and its dice;
   - what it can't be used with.
3. **Summary:** a short plain-language paragraph (see the choice under "Summaries").
4. **Rule text:** the full text from the rulebook, folded by default.
5. **How the sheet plays it:**
   - automatic / partly automatic / by hand, from the report;
   - what is left by hand, from REMAINING-GAPS;
   - any ⚠ advisory;
   - rulings that apply to this entry, from RULES-FOR-CLARIFICATION, marked "settled" or "open". For example, Armor Piece shows the 2026-10-28 ruling.
6. **Related entries,** all as links, each list shown only when it has something:
   - **Requires / Required by** (`req`), **Incompatible with** (`inc`, both ways).
   - **Mentions / Mentioned by** (rule text cross-references).
   - **Interacts with:** records whose code names this entry (Apparition, which is immune to Sonic Boom). Effects that react to a flag instead of a name, such as Shockwave and Disorientation reacting to any sonic hit, come in through Same family below.
   - **Boosted by / Boosts:** boost texts, quoted.
   - **Same family:** the other entries in its group or Spell family.

## Other pages
- **Index:** every entry in a table you can sort and filter. Filters: book, group, Active / Passive, roll type (Attack, Grapple, Lewd …), Spell / not a Spell, and how the sheet handles it. A search box covers names and rule text.
- **Topics** (phase 2): Status Effects (from `STATUS`), clothing presets with their parts and CD, item modifications and styles, Corruption stages, and dice by PP. Base Mechanics chapters would need headings chosen by hand: the extracted text has no reliable structure.
- **Rulings:** the clarification table, with each row linked to its entries.

## Summaries: the one real choice
There are three ways to fill the Summary line:

| Option | How | Quality | Cost |
|---|---|---|---|
| A. First paragraph | The sheet's `entrySummary`: the rule text's first paragraph, cut at 320 characters | Often the flavour sentence, not the rule ("Crash. Bang. Boom.") | None: available today |
| B. Written summaries | Claude writes one or two sentences per entry into `build/src/data/summaries.json`, group by group, checked against the rule text. You correct any you disagree with. Entries without one fall back to A. | Best | About 1,186 short texts. Done in batches by book (Items 224, Body 365 …) over a few sessions |
| C. Generated | "At a glance" only (modifiers, tiers, costs), no prose | Exact but terse; no help for narrative entries | Small |

**Recommendation:** C on every page from the start, with B filled in book by book (Magic and Physical Traits first, where the rules are densest). A stays the fallback until a summary exists.

## How it is built
- A new script, `build/encyclopedia.js`, runs from `build.js` after the sheet is built, the same way `report.js` does. It reads `DB` from the built HTML and the files above, and writes `Encyclopedia.html`.
- **One self-contained file:** the theme from `style.css` (light / dark), the data embedded as JSON, and pages drawn by a small script when opened. The URL hash points at an entry (`Encyclopedia.html#sonic-boom`). Estimated size: 1.2–1.5 MB, smaller than the sheet.
- No entry names go into shared code: the generator lives in `build/`, not `src/`, so the name-check counters are unaffected.
- **Checks** (added to the build): every entry has a page, every link resolves, and no rule text is missing.
- **Optional links from the sheet:** an "ⓘ" on each Characteristic, Trait, Item and Blessing / Curse row opening `Encyclopedia.html#<entry>` in a new tab. This only works where both files sit in the same folder: in the zip, yes; on itch.io only if both are in the upload.

## Phases
1. **Generator and entry pages:** header, At a glance, rule text, how the sheet plays it, related entries, index with search and filters. Summaries use A. One version, with a check that every page and link exists.
2. **Topics and Rulings pages;** the ⓘ links from the sheet (if wanted).
3. **Written summaries (B),** one book per batch. Each batch is a small change (a JSON file), logged in CHANGES-SINCE-CHECK.md.

## Questions
1. **Summaries:** go with the recommendation (generated At a glance now, written summaries book by book), or keep only A and C?
2. **"How the sheet plays it":** show it to everyone, or put it behind a "Sheet notes" toggle so players see only the rules?
3. **Base Mechanics:** include topic pages in phase 2, or keep the encyclopedia to entries, items and Status Effects?
4. **Links from the sheet:** add the ⓘ buttons, and should the itch.io upload carry the encyclopedia as a second page?

## Answers (user, 2026-10-28)
1. **Summaries:** only A and C. Then, since every page shows the FULL rule text, A (the first paragraph) only repeated it and was dropped: pages have the generated facts (C) and the full text.
2. **"How the sheet plays it":** behind a "Sheet notes" toggle.
3. **Base Mechanics:** include topic pages.
4. **Links from the sheet:** none. A personal reference only: not in the sheet, not in the itch.io upload, not in the release zips.
- Not rebuilt with the sheet: only when the user asks.
- Entries have the FULL rule text, so an entry and everything it relates to can be checked without opening the rulebook.

## As built
- `node build/encyclopedia.js` writes `Encyclopedia.html` (about 1.9 MB) from the built sheet's data, `build/raw/*.norm.txt`, `src/reg/*.js` and RULES-FOR-CLARIFICATION.md; the page is `build/encyclopedia-template.html`. `build.js` does not run it. `Encyclopedia.html` is in `.gitignore`, so the release zips leave it out.
- **Entry pages:** meta line as chips (names linked), At a glance (modifiers, options, choices, counts from the data), the full rule text (tables, lists; entry names linked), the section text its section starts with ("Choose No More than One", a family's shared rule such as Cheer Gear), related entries (requires / required by, incompatible, mentions / mentioned by, boosted by / boosts with the boost text, same section), and Sheet notes behind the toggle (how the sheet handles it, its record, the entries its code names, rulings).
- **Full text:** where the sheet's copy of an entry's text stops early (at a table or sub-heading), the rest is taken from the rulebook (Rapunzel, Malicious, Seals of Ars Goetia, R.O.C.K.E.T); Weapon User and Shield Bearer get their rulebook text; rulebook entries the sheet doesn't have get their own pages, marked "In the rulebook, not in the sheet" (The Look, Unnerving Stare).
- **Topic pages:** 15 Base Mechanics chapters (headings chosen by hand: the doc's own contents list names chapters differently than its text), each book's introduction and section texts, clothing presets, item modifications, rulings.
- **Index:** search names (Enter: rule text too, with snippets), filters for book, section, active / passive, roll, Spells.
- **Checks printed by the generator:** entries without text, links that don't resolve, rulebook lines on no page (all 0 when built), plus notes: requires / incompatible names that aren't entries, text appended past the sheet's copy, rulebook-only entries.
- Rule terms that are also entry names (Sensitivity, Determined, Special, Triggered, Task, Command, Full, the roll names …) aren't linked or counted as mentions (`SKIP`).
- **Tags (Sheet notes, 2026-10-28):** what the sheet marks an entry with, in words where the meaning is clear: its data flags; its record's `rules` / `boostRules`; `special` roll properties (rolls, defending roll, once per turn, undodgeable, also bypasses …); item and worn flags; the hit properties used for bypasses (`noBar` Mana Barrier, `apb` armor and Damage Negation, `ignoreDN`, `dnPierce`, `unavoid`, `pierce`), whether set by its record or on a shared-code line naming it (Lock On in actions.js); shared-code lists naming it (Endure / Defend while Bound, Dodge Them Fools piercing …). Also "Immune to (sheet)" from `immune` lists and the shared files that name it.
- **Topics and their parts (2026-10-28):** every heading in a topic (the chosen sub-headings and short title lines) is a part with its own page (`#t/<topic>/<part>`): the full text from that heading to the next one at its level or above, its own parts as a contents list, and related entries (entries named in that text, and entries whose rule text mentions the part's title, e.g. Bleed). Topic pages have the same at chapter level, plus "Entries this section applies to" for book sections and the Apparel entries on Clothing presets. Title lines are found by shape (short, no closing punctuation), so parts under a bold sub-heading like "Pure" are its siblings, not its children.
