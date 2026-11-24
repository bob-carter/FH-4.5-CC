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

