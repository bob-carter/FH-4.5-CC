# Claim check plan (2026-11-24)

The third pass over the rulebook claims. The gap check (GAP-CHECK-PLAN.md) found what has no behaviour. This pass proves that what is marked **built** works, and does what the rulebook says.

## Where things stand

From the claims ledger (`build/test/claims.json`), 2026-11-24:

- **12,856 claims.** 3,438 are checked: a rules check quotes them and passes.
- **5,893 are built but untested.** They belong to 631 entries.
- **Failure rate:** the last three random samples of 20 claims each found 2 to 4 failures, and earlier samples found about 1 in 4.
- **No inert entries:** the with-and-without comparison (`tools/inert.js`, 2026-11-24) found no entry that is marked built but has no code at all. Three entries still fall back to "apply its effect from the rule text" (Reverse, Fling, Event Horizon), and some "by hand" notes are out of date.

## The method

### 1. Test entries, not claims
One test covers all of an entry's claims in one setup. Entries are tested in the order of `build/test/entry-queue.json`, which `node build/test/tools/queue.js` builds and refreshes:

| Tier | What | Entries |
|---|---|---|
| 1 | The log falls back to the rule text although the claims say built | 3 |
| 2 | Casting or using it only writes a log line in the generic script | 30 |
| 3 | It did nothing in the generic script, and nothing tests its built claims | 72 |
| 4 | The areas where samples failed most: Magic, Dedicated Warrior upgrades, requirement texts | 149 |
| 5 | Everything else, most untested claims first | 377 |

For each entry:
1. Read its rule text.
2. Test it on fresh characters in the sheet.
3. Pass: add a rules check quoting the text, so its claims become **checked**.
4. Fail: fix it and add the check, or mark the claim a **gap** with the reason (and the entry goes on the partial table).
5. Unclear: write a ruling question.
6. Mark the entry done in the queue with the version number.

### 2. Bulk-check a cheap group each version
Alongside the entries, each version takes one slice of the cheap groups:
- **Rows in partly checked tables (949):** extend the check that already covers some rows.
- **Numbers in prose (~150) and header lines (~85):** point the existing number check at them.
- **Name lists (~470):** by hand, a few owners at a time. They are written in different directions and under sub-entries, so no single check fits them.

### 3. A small random sample as the measure
Each version also tests **10 random built claims**, drawn with `tools/sample-built.js` and a new seed each time. The share that fails is the measure. When it drops to about 1 in 20 over three versions, the untested claims left are trusted enough to leave, and the work turns to new features.

### 4. Ruling questions in batches
Unclear rule texts are collected while testing and asked once per version, at its end. Answers go to RULES-FOR-CLARIFICATION.md and into the rules checks (`rule-sources.json` `{r, d}`), as now.

## One version per 40 entries tested

Version 1 tested 20; from version 2 on, 40 (user 2026-11-24).

Each version contains:
- 40 entries from the queue, plus whatever fixes they needed.
- One bulk slice.
- The 10-claim sample.

Then one bump, one build, quick checks while working (`node build/test/claims.js`, the build's output, `MAX=1 node build/test/tools/pw.js runner rulesCheck`), **one full check**, diffs traced, goldens re-recorded in one job, one commit and the itch zip. The report after each version gives:
- The entries tested, and what failed and was fixed or recorded as a gap.
- The sample's failure count.
- The ruling questions.

At 40 entries a version, the 611 entries left take about 16 more versions. Tiers 1 to 3 (105 entries) are done by version 3.

## Version 1 (v0.7.84.0)

- **Out-of-date "by hand" notes:** audit and correct the 21 entries whose log prints one, including Glutton's, which v0.7.81.0 automated.
- **Tier 1:** Reverse, Fling, Event Horizon.
- **Tier 2:** the first 17 from the queue: Push & Pull, Replicate, Disenchant, Detox, Vore-ior, Item Flux, Exchange, Vestal, Sneak Peek Distraction, Toss!, Revive, Possession, Perfect Fit, Suckle, Mindless Fulfillment: Forceful Entry, Rewind, Living Item.
- **Bulk slice:** the Curse ↔ Trait and Righteous Blessing ↔ Trait pair tables (about 90 rows, one loop each).
- **Sample:** 10 random built claims.
- **Tools committed with it:** `tools/inert.js`, `tools/queue.js`, the harness's null-twin comparison.

## Version 2 (v0.7.85.0)

- **Rulings from version 1:** all three settled (2026-11-24); Sneak Peek Distraction is also refused after an Attack Roll that turn.
- **Entries (40):** the rest of tier 2 (Item Shift, Enhancement, Frizzled, Swift Form, One Spell Pony, Breathless Succession, Inter-Dimensional Storage, Fashionista, Material Alteration, Forge, Loom, Memorandum, Charm) and the first 27 of tier 3 (Multi-Breasted to Possessive Hold). Checks `cc2.*`.
- **Bulk slice:** every "Requires" line against the sheet's requirement locks (`bulk.requires`): 235 locks, each names only what its text lists; 40 Requires lines have no lock (conditions rather than entries: a Status Effect, a count of Traits, a Soul Fragment, Milk).
- **Sample:** 10 random built claims, 2 failed: Detachable's penalty table (fixed, `s2.detach`) and Explosive Cook (made no real Explosives; fixed, `s2.explosiveCook`).

## Version 3 (v0.7.86.0): start here

Handoff written 2026-11-24 at the end of version 2 (commit after 51f0f98). The working folder is `C:\Users\justi\Documents\FH-4.5-CC v0.5.4`; stay on the current branch.

### First: the open ruling to build
- **Multi-Headed (user 2026-11-24):** the −10 per Head at 0 HP **replaces** the usual −20 for a Head at 0 HP, the main Head included. So the main Head at 0 HP gives −10, not −30.
  - Where: `build/src/engine.js`, the "zero HP consequences" block. With rule `multiHeaded`, skip the `Head at 0 HP` −20 and let the `Heads at 0 HP` −10 per Head count the main Head too (it already does, through `/Head/`).
  - Check: extend `cc2.multiHeaded` in `build/test/rules.js` (main Head at 0 HP → −10 on EVA), and add an `{r, d}` to its entry in `rule-sources.json`. The ruling is already in RULES-FOR-CLARIFICATION.md under Settled.
- Fashionista (revert automatically) and Padded Paws / Extra Quiet (as built) were confirmed; no change.

### The 40 entries for version 3
The next 40 not-done rows of `build/test/entry-queue.json`, all tier 3: Mindless Fulfillment: Piledrive, Hold It In, Shiny Scales, Plushy Plumage, Slippery Slime, Exotic Meat, Bloom Tentacle, Utility Mage, Sharpshooter, Cleave, Code Swap, Refresh, Earwear, Balanced, Quick Shot, Amorphous Blob, Detachable, Scrubber Tentacle, Roper Tentacle, Knotty Tentacle, Girthy Tentacle, Slippery Tentacle, Blue Blood, Confused, Cracked, Bulldozed, Disposable Weapon, Technokinesis, Ataraxia, Bountiful, Camaraderie, Conduct, Deliberation, Figuration, Gleam, Lajja, Lofty, Love, Memorize, Rite.
- Detachable's penalty table was fixed in v0.7.85.0 (`s2.detach`); test the rest of it (detach / reattach, Position, strong blows).
- Blue Blood, Confused, Cracked and Bulldozed have "Requires Bleed / Concussed / Broken / Knock Down" lines with no requirement lock (the bulk slice found 40 such lines). Decide whether the requirement is enforced where it's used.
- Tier 3 ends after these; version 4 starts tier 4 (Magic, Dedicated Warrior, requirement texts).

### How version 2 was run (do the same)
1. **Dump the claims and code.** For the 40 names, write each entry's claims (`require("./claims.js").check().all`, filtered by `sec`) and its `REG(...)` block to a scratch file, and read them against `build/raw/gdoc/rulebook.txt`.
2. **One test per entry,** in a block `// ---- claim check v3` in `build/test/rules.js`, ids `cc3.<name>`. Insert it before `// ---- Base Mechanics batch 2`. Use the helpers from the cc2 block (`pair`, `cast`, `it2`, `IT`, `wpn`, `h.give`, `h.roll`, `h.accept`, `h.go`, `compute(A).rolls.X.add`, `compute(A).dice`).
3. **Every new check needs a rulebook quote** in `build/test/rule-sources.json` (`{b, q}`, where b is Base, Body, Soul, Physical, Magic, Items or Curses; quotes support " … "). Otherwise the build stops ("checks without a source"). Version 2 generated the quotes from each entry's claim text and validated them with `require("./rule-sources.js").find(b, q)`. Add the quotes as new keys before the file's closing brace; don't re-stringify the whole file.
4. **Fast loop:** `node build/build.js`, then `MAX=1 node build/test/tools/pw.js runner rulesCheck` (about 10 s), then read the failures from `build/test/last-rules.json` (an array of `{id, expect, got, pass}`). Tell test mistakes apart from real bugs by reading the code. For one-off probes, use `node build/test/tools/pw.js sheet <script.js>`: the script body runs in the sheet and returns a string.
5. **Fixes** go in `build/src/reg/` (or the shared file the rule lives in). Patch with Node scripts or Edit, never Python. Use a new `spellOk` on a Spell's record when it should refuse with nothing spent.
6. **Bulk slice:** one cheap whole-table check, added as `bulk.<name>`.
7. **Sample:** first copy `build/test/sample-built.json` to the scratchpad. Run `node build/test/tools/sample-built.js 10 <new seed>` (v2 used 2411), copy the result out, then put the original back. Test the 10 non-spare claims, and add an `s3.*` check for each failure you fix.
8. **Mark the 40 done** in `entry-queue.json` (`done: "0.7.86.0"`).
9. **Bump** `build/version.json` by hand (`"version"` and a new changelog entry `"v": "0.7.86.0"`), then build.
10. **One full check:** `npm run check` from the project root (about 3 min, run it in the background). If a new `cur` field makes every golden differ (in v2, `atkTurn` did), switch that line off, rebuild and re-check to see the real differences. Trace them with `git show HEAD:"Fallen Heroine 4.5 Simulator.html" > build/test/baseline.html`, then `INSPECT="<id>" node build/test/tools/pw.js runner inspect`, then `git checkout -- build/test/baseline.html`. Then switch the line back on.
11. **Re-record goldens** in one job: `node build/test/tools/rec.js jobs.json`, where jobs.json is `[[[ids], "reason"]]`. The ids are the keys of `build/test/golden.json` that changed (or all of them).
12. **Commit** with `git add -u` and `git -c user.name=Claude -c user.email=noreply@anthropic.com commit -F msgfile`, ending in the Co-Authored-By line. Never add `build/test/backups/`, `imports/Slaver Triad/Slaver_Lieutenant.png` or `DW-UPGRADE-SWEEP.md`.
13. **Zip:** copy the HTML as `index.html` and Compress-Archive it to `itch\Fallen Heroine 4.5 Simulator v0.7.86.0 (itch.io).zip`.
14. **Report:** the entries tested, what failed and was fixed, the bulk slice, the sample's failure count, the full-check numbers and the ruling questions (with your assumed answers). Add a "Version 3" section here and the questions to RULES-FOR-CLARIFICATION.md (Open).

### Standing rules (from the user)
- **Local only:** never mention GitHub, pushing or PRs. Never switch branches, stash or reset.
- **One full check per version;** use the quick checks while working.
- **The rulebook** (`build/raw/gdoc/rulebook.txt`) is the source of truth. Rulings go to RULES-FOR-CLARIFICATION.md and to `rule-sources.json` as `{r, d}`.
- **Code rules:**
  - Item names stay out of code outside `build/src/reg/`.
  - Every new `cur` field gets a lifetime in `build/test/state-cur.json`.
  - No new overrides of top-level functions (baseline 40).
  - New REG slots are listed in `reg/core.js`.
  - Hook slots on a record need an `order`.
- **Claims baseline:** built-but-unchecked claims can't go up. `check-log.json` is edited line by line.
- **Sheet:** in-page dialogs only, never `localStorage.clear()`.
- **Processes:** don't kill all node processes.

### Version 2 lessons
- `regRule` didn't read Blessings and Curses until v0.7.85.0. Other hooks may have the same blind spot, so check that a Blessing or Curse record's hooks actually fire.
- Several "built" entries only set a label or a counter that nothing reads (Item Shift's `o.shift`, Explosive Cook's tracker). Grep for the field's readers.
- Data-driven conditions (`t[i][3]`, ticked by hand) can often be automated with a `sync` hook (see No Bindings Necessary).
- Dedicated Warrior upgrade tables (Tinker = ~Item Mastery~) are easy to miss: grep for `dwUpgrades` in the record.
