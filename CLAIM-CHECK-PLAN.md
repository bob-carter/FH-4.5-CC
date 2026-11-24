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

At 40 entries a version, the 611 entries left after version 1 take about 16 more versions. Tiers 1 to 3 (105 entries) were finished in version 4.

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

## Version 3 (v0.7.86.0)

- **Ruling built first:** Multi-Headed's −10 per Head at 0 HP replaces the −20, the main Head included (`engine.js`; `cc2.multiHeaded` extended, `{r, d}` added).
- **Entries (40):** the next 40 of tier 3, Mindless Fulfillment: Piledrive to Rite. Checks `cc3.*` (37 checks; the three coats share one, Code Swap and Technokinesis share one). Fixed:
  - Cleave set every Head to 0 HP at once and never Defeated a Multi-Headed character. Now one Head per Severed, and Defeat once all are Severed (`cur.cleaved`).
  - Figuration had no effect. Now, at 300 PP or lower, the Genitals are "None", the Pussy, Clit, Womb, Cock and Balls Characteristics are switched off (`figOff`), and Futafication can't give a Cock. All of it comes back when Figuration ends.
  - Rite doubled the HP stat but not the body parts' Max HP. It now uses `hpX2`, and when it ends it recomputes, so the excess really goes.
  - Earwear: only one at a time (`equipBlock`), and it can't be targeted under a Helmet (`noAim`, as for Eyewear).
  - Scrubber Tentacle: it can't make Violate Rolls (`block`). Scrubber and Bloom Tentacles never get a Willing Ejaculation (`willingChance`).
  - Knotty Tentacle and Exotic Meat's Tying The Knot: an Ejaculation frees the Knot for that turn (`cur.knotFree`, the `ejac` hook). Still inside, it is back next turn.
  - Amorphous Blob: it can't change to Solid during Penetration (a `sync` that puts the State back).
  - Code Swap with Technokinesis: the in-battle Spell Version now costs Monumental Single-Target Mana (160, Utility Mage halves it).
  - Bountiful's Miracle Egg also removes Toxins (`flags.toxin`).
  - The "Requires Bleed / Concussed / Broken / Severed / Knock Down / Milk / a Weapon" lines are conditions, enforced where they are used. They are now quoted by their checks.
- **Bulk slice:** the Sensitivity charts (`bulk.sensCharts`): the General chart (9 rows), the Pussy chart (10) and the Cock / Forced Direct tables (5 + 5), with their failure bonuses. 29 rows, all right.
- **Sample:** seed 3307, 10 claims, 4 failed:
  - Material Alteration's weights weren't rounded down. Fixed (`s3.wood`).
  - Body Adornments: an inner layer could be put on under an equipped outer one. Fixed: `clothUnder`, on equipping only, with Armor left out (`s3.adornments`).
  - Milk Drink: opponents couldn't Nurse with an Oral Lewd Roll on the Nipples. Fixed (`struck`, `s3.milkDrink`).
  - Scavenger's Dubious Consumable can't be eaten or used up. Recorded as a gap, and Scavenger is on the partial table.
  - Passed: Trance Goggles' header, Awakened Power: Nipples, Gemstone Host's Incompatible list, Explosive Powder, Energy Blast's +2 per compatible entry, Lucky Magnificent (95 %).
- **Ruling questions** (RULES-FOR-CLARIFICATION.md, Open): Hold It In's "Damage", Lofty's Roll of 50, the Miracle Egg's list, Amorphous Blob's once-per-turn Reaction, Armor in the layer rule.
- **Not built, for later:** Technokinesis' Spell Versions of Gremlin, Virtual Illness, Nitro Charge and Energy Conserver. They are their own queue entries. Lofty's "Roll of 50" waits on the ruling.

## Version 4 (v0.7.87.0)

- **Rulings from version 3:** all five answered and built in v0.7.86.1 (Hold It In, Lofty, Amorphous Blob; Miracle Egg and Armor as built).
- **Entries (40):** the last 5 of tier 3 (Steadfast, Tribute, Chained, Liberated, Violove) and 35 of tier 4 (Baleful Transformation to Fabricated Threat). Checks `cc4.*`: 34 checks, with Rigged and Fixed sharing one. Overflow and Gravity Well are recorded as gaps. Elemental Resistance, Immunity and Absorption have no new check: their source lists wait on the open Elemental Resistance ruling. Fixed:
  - **Wall** never took Offensive Rolls by itself. Its record had two `always` blocks, and the second (Barrier Burst's `afterHit`) replaced the first (`autoReact`). They are merged. A scan of every record found no other duplicate keys.
  - **Harm** used `harmPct | 20` (bitwise), so Moderate dealt 60 %, Monumental 84 % and Magnificent 116 % of Max HP. It is now `||`.
  - **Silence** only blocked Metaphysical: Voice entries. The Silenced character is now immune to the 18 listed sound abilities (an `immune` list on the effect). They can't use those or the five "only Silence neutralizes" ones: `silenceBlock` in `metaBlock`, an `always.castBlock`, and item Use.
  - **Time Shift:** Undead were immune both ways. They are now immune only Forwards, and an equipped Artifact of Power protects (`timeShiftImmune`).
  - **Shadow Puppetry:** the Shadow now gets 1–5 AP by Spell Tier (`cur.shadowAP`, set at the start of each of its turns).
  - **Tribute:** an ally's healing over time (Slow Heal and the like) now triggers it (`fxTurnStart`). "Gift an Item" has no action in the sheet, so it stays by hand.
- **Gaps recorded** (claims.json; all five are on the partial table):
  - Time Shift: the Characteristic changes Backwards / Forwards, and Aging Items.
  - Overflow: nothing doubles.
  - Lucky: the guaranteed Status Effect, and the top 20 % / bottom 20 % cancel.
  - Gravity Well: the pull to its Position.
  - Stop: holding back Damage and Effects until it ends.
- **Quotes:** short rows are quoted alone when unique in the book. Otherwise they are anchored on another tested claim of the same section. Each check covers exactly the claims it tests (`node build/test/tools/quote-gen.js build/test <map.json>`; version 4's map is `tools/quote-map-v4.json`). An earlier anchoring on "Active | …" header lines had matched other spells' tables; it was caught and redone.
- **Bulk slice:** the Release table (`bulk.release`): Evasion Bonus by Limbs (1–4, +5 Limbs) and by Penetration Stage (1–5). 10 rows, all right.
- **Sample:** seed 4421, 10 claims, 2 failed:
  - Saintly Aura: Blessing Strength had no cap at all. It is now 100, or 200 with Saintly Aura (`blessCap`, `s4.saintly`).
  - Action Order: a Reaction to an Action against several Body Parts is always one Roll. Recorded as a gap.
  - Passed: Skimpy, Starry → Jaded, Handicapped's leg incompatibilities (enforced from the other entries' lists), Apothecary's repeated effects, Otherworldly Entity's stats, Polarity Charge with Lead Weight, Revive, Fashion Coordinator (Slutty).
- **Ruling questions:** Time Shift and Immortal (Immune), and Stop and the Obedience Collar (not affected). Both were confirmed as built on 2026-11-24.

## Version 5 (v0.7.88.0): start here

Handoff written 2026-11-24 at the end of version 4. The working folder is `C:\Users\justi\Documents\FH-4.5-CC v0.5.4`; stay on the current branch.

### Rulings
Both version 4 questions were answered on 2026-11-24, and both stay as built: Immortal is Immune to Time Shift, and Stop doesn't affect the Obedience Collar. They are recorded in Settled and in the checks' sources.

### The 40 entries for version 5
The next 40 not-done rows of `build/test/entry-queue.json` (tier 4): Black Box, Virgin Hope, Sweet Suffocation, Hidden Compartment, Ethereal, Sonic Boom, Overflowing Vitality, Perverse Sacrifice, Talisman User, Polarity Crash, Portal Creation, Weightless, Singularity, Invisibility, Invigorate, Disarming Smile, Super Soaker, Empty Cradle, Mana Void, Wordless Connection, Hold, Accelerate, Haste, Decelerate, Slow, Reverse Shadow Puppetry, Meld, Phantom Pain, Eyes On Me, Idealized Form, Dribble, Super Giant, Comakinetic Generation, Empty Cup, Supercharged: Nipples, Kegel Expert, Squeeze, Supercharged: Clit, Power Inverter, Anti-Magic. Checks `cc5.*`, in a block `// ---- claim check v5` inserted before `// ---- claim check v4 sample`. Generate the quotes the way version 4 did: each claim alone when unique, otherwise anchored on a tested claim of its own section, and confirm each check covers exactly the claims it tests.

### How versions 2 to 4 were run (do the same)
1. **Dump the claims and code.** For the 40 names, write each entry's claims (`require("./claims.js").check().all`, filtered by `sec`) and its `REG(...)` block to a scratch file, and read them against `build/raw/gdoc/rulebook.txt`.
2. **One test per entry,** in a block `// ---- claim check v3` in `build/test/rules.js`, ids `cc3.<name>`. Insert it before `// ---- Base Mechanics batch 2`. Use the helpers from the cc2 block (`pair`, `cast`, `it2`, `IT`, `wpn`, `h.give`, `h.roll`, `h.accept`, `h.go`, `compute(A).rolls.X.add`, `compute(A).dice`).
3. **Every new check needs a rulebook quote** in `build/test/rule-sources.json` (`{b, q}`, where b is Base, Body, Soul, Physical, Magic, Items or Curses; quotes support " … "). Otherwise the build stops ("checks without a source"). Version 2 generated the quotes from each entry's claim text and validated them with `require("./rule-sources.js").find(b, q)`. Add the quotes as new keys before the file's closing brace; don't re-stringify the whole file.
4. **Fast loop:** `node build/build.js`, then `MAX=1 node build/test/tools/pw.js runner rulesCheck` (about 10 s), then read the failures from `build/test/last-rules.json` (an array of `{id, expect, got, pass}`). Tell test mistakes apart from real bugs by reading the code. For one-off probes, use `node build/test/tools/pw.js sheet <script.js>`: the script body runs in the sheet and returns a string.
5. **Fixes** go in `build/src/reg/` (or the shared file the rule lives in). Patch with Node scripts or Edit, never Python. Use a new `spellOk` on a Spell's record when it should refuse with nothing spent.
6. **Bulk slice:** one cheap whole-table check, added as `bulk.<name>`.
7. **Sample:** first copy `build/test/sample-built.json` to the scratchpad. Run `node build/test/tools/sample-built.js 10 <new seed>` (v2 used 2411, v3 3307, v4 4421), copy the result out, then put the original back. Test the 10 non-spare claims, and add an `s5.*` check for each failure you fix (insert it before `// ---- claim check v4 sample`).
8. **Mark the 40 done** in `entry-queue.json` (`done: "0.7.88.0"`).
9. **Bump** `build/version.json` by hand (`"version"` and a new changelog entry `"v": "0.7.86.0"`), then build.
10. **One full check:** `npm run check` from the project root (about 3 min, run it in the background). If a new `cur` field makes every golden differ (in v2, `atkTurn` did), switch that line off, rebuild and re-check to see the real differences. Trace them with `git show HEAD:"Fallen Heroine 4.5 Simulator.html" > build/test/baseline.html`, then `INSPECT="<id>" node build/test/tools/pw.js runner inspect`, then `git checkout -- build/test/baseline.html`. Then switch the line back on.
11. **Re-record goldens** in one job: `node build/test/tools/rec.js jobs.json`, where jobs.json is `[[[ids], "reason"]]`. The ids are the keys of `build/test/golden.json` that changed (or all of them).
12. **Commit** with `git add -u` and `git -c user.name=Claude -c user.email=noreply@anthropic.com commit -F msgfile`, ending in the Co-Authored-By line. Never add `build/test/backups/`, `imports/Slaver Triad/Slaver_Lieutenant.png` or `DW-UPGRADE-SWEEP.md`.
13. **Zip:** copy the HTML as `index.html` and Compress-Archive it to `itch\Fallen Heroine 4.5 Simulator v0.7.88.0 (itch.io).zip`.
14. **Report:** the entries tested, what failed and was fixed, the bulk slice, the sample's failure count, the full-check numbers and the ruling questions (with your assumed answers). Add a "Version 5" section here and the questions to RULES-FOR-CLARIFICATION.md (Open).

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

### Version 3 lessons
- An effect's `"HP*"` mod changes the HP stat only, not the body parts' Max HP. To double the parts, use the `hpX2` flag (Baleful Transformation, Rite).
- `computeFor(st)` returns the cached `C` when `st` is `ST`. If an effect has just been removed, recompute before reading the maximums.
- "Requires <a Status Effect>" header lines (Brutality, Refresh's Milk, Disposable Weapon's Weapon) are conditions, not locks. Quote them in the check that shows the effect only fires under that condition.
- Rulebook examples written as "Ex: 1. … 2. …" are rules too (Body Adornments). The sampler draws them.

### Version 4 lessons
- A record with two keys of the same name (two `always` blocks) silently keeps only the last. Check the record when a hook "never fires".
- `x | 20` as a default is a bitwise OR. Grep for `| <number>)` defaults in percentages.
- Quote anchors: a header line such as "Active | Neutral Action | …" occurs in many spells, so a quote starting with it matches the first spell in the book. Anchor only on a line of the claim's own section, and check where the span lands.
