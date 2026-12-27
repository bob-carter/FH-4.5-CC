# Gap check plan (draft, 2026-11-15)

A second pass over the whole rulebook. The first one (RULESET-CHECK-PLAN.md, 2026-10-28, finished in v0.5.8.0; kept in git history and the v0.5.10.1 snapshot zip) split the rulebook into claims and marked each one. It was good at finding what has no behaviour at all. It didn't prove that what is "built" actually works, and the rules have changed since.

## Where things stand

From the claims ledger (`build/test/claims.json`, CLAIMS-GAPS.md regenerated 2026-11-15):

| Book | checked | built (untested) | gap |
|---|---|---|---|
| Base | 388 | 723 | 130 |
| Items | 1,462 | 825 | 318 |
| Body | 409 | 1,199 | 364 |
| Soul | 172 | 1,071 | 418 |
| Magic | 368 | 1,288 | 207 |
| Physical | 106 | 673 | 38 |
| Curses | 93 | 514 | 83 |
| **All** | **2,998** | **6,293** | **1,558** |

- **Checked**: a rules check quotes the claim and passes (404 checks, plus the row checker's `data.rows`).
- **Built (untested)**: the code seems to handle it, but nothing tests it. That's half the rulebook.
- **Gap**: known not to be applied. 129 of these are Terrain, which is out of scope.

What the earlier hand samples showed (sample-built.json, 2026-10-29): of 81 built claims tested in the sheet, 65 passed and 16 failed, about 1 in 5. A smaller sample found 9 of 20 wrong. Failures clustered in Magic prose, the Dedicated Warrior upgrade table, Spells acting on Spells, and narrow requirement texts. Table rows mostly held.

Three more problems:
- **The rule text is behind.** The Google Doc changed after the 2026-11-12 import (C.O.N.D.O.M.S. at least), so some claims are out of date.
- **Gap reasons go stale.** A gap line stays a gap after the feature is built (CLAIMS-GAPS.md still lists Power Armor's Gemstone Host power, built in v0.6.4.5).
- **Fixes don't update the ledger by themselves.** A fix only moves claims to "checked" when its rules check quotes them.

## Phase 0: refresh (one version) — done in v0.6.4.7

Result: only Items changed in the doc (C.O.N.D.O.M.S., now built; one S.U.C.C sentence, text). 98 gap claims whose reasons named entries changed since 2026-10-30 were re-read against the changelog and the code: 24 are built (untested) now, 74 keep a current reason. The other gap reasons were read and showed nothing newer; Phase 1 and the sweeps will catch any left.


1. **Re-import the Google Doc** with the gdoc import, as in v0.6.4.3. List every entry whose text changed. Each changed entry goes either to a fix list or to a ruling question, like the 2026-11-12 import.
2. **Rebuild the claims ledger** against the new text. New or reworded claims arrive as "built" and wait for testing; claims that no longer exist are dropped.
3. **Reconcile the gap list.** Re-read every gap reason (323 lines in CLAIMS-GAPS.md). Built ones are tested and become checked; the rest keep an up-to-date reason.
4. **Regenerate the reports**: CLAIMS-GAPS.md, REMAINING-GAPS.md (`tools/gaps.js`), gap-priorities.html.

## Phase 1: measure (one version)

A fresh stratified sample of about 150 built claims, spread over the books by size (`tools/sample-built.js`), each tested in the sheet, not read in the code.
- Passes become checked (`tools/sample-apply.js`); failures become fixes or gaps.
- The result is an error rate per book and per area, which sets the order of Phase 2.
- The same sample is drawn again at the end to show the effect.

**Result (v0.6.4.8, 2026-11-15).** 150 claims drawn from 4,148 built ones (seed 20261115, `build/test/sample-built.json`; the October sample is `sample-built-2026-10-29.json`).

| Book | tested in the sheet | pass | fail | fail rate | code read only | flavour / ruling |
|---|---|---|---|---|---|---|
| Base | 16 | 12 | 4 | 25% | 1 | 0 |
| Items | 10 | 7 | 3 | 30% | 6 | 3 |
| Body | 12 | 12 | 0 | 0% | 14 | 4 |
| Soul | 8 | 6 | 2 | 25% | 17 | 2 |
| Magic | 8 | 5 | 3 | 38% | 21 | 1 |
| Physical | 4 | 2 | 2 | 50% | 10 | 1 |
| Curses | 3 | 3 | 0 | 0% | 9 | 0 |
| **All** | **61** | **47** | **14** | **23%** | **78** | **11** |

- About 1 in 4 tested claims fails, the same as October (16 of 81). Physical, Curses, Magic and Soul have too few tested claims for a reliable rate on their own.
- Failures by kind: targeting limits not enforced (Hidden, Clit before 150 PP, Violate at a Tail, Omni and the caster), table rows not read (Dedicated Warrior upgrades ×2, Scavenger's Something Questionable, Combo Craft's chart), exclusivity or immunity lists incomplete (Brainwashing Headphones, Focalor and Power Armor, Stop and Enthrallment, Unseen Hand and Imbue), and one half-built effect each (Classy's SP repair, Magnificent Miniaturize and Super Mini).
- 78 claims were only confirmed by reading the code: they stay built (untested). Testing them takes setting each mechanic up by hand, which is what the sweeps do.
- The 47 passes are quoted under the rules check sample.p1 (sample-p1-checks.js reruns them on every full check); the 14 failures are gaps ("Phase 1 sample 2026-11-15"); 10 flavour claims are marked flavour; Sterile is a ruling question.

**The 14 failures were fixed in v0.6.4.9** (rules checks p1.hidden … p1.classy). Sterile stays as the sheet reads it (your answer, 2026-11-15).

## Phase 2: sweeps (several versions)

Your order (2026-11-15): the 14 failures first (v0.6.4.9), then Magic.

| Sweep | Version | Area | Result |
|---|---|---|---|
| Magic 2 | v0.6.4.11 | Manakinesis chapter (27 entries) | 20 checks; fixed: Armory Creation's stage check, Incorporeal vs Terra, Phantom Armor destroyed when removed or at 0 CD, Copycat prerequisites, Elemental Imbalance for Magic Devour; gaps (built in v0.6.4.12): Rune Trap AOE and Corrupted imbue, Copycat "used at least Once"; 1 ruling question (Magic Devour's triggers); left untested: Lock On with Malignus, Power Bomb, Dense Mix, Selective Casting's AP, Unseen Hand against Anti-Magic / Incorporeal |
| Magic 1 | v0.6.4.10 | Elemental chapter (12 Elementals, Sacratus, Malignus, 4 Combination Traits, Resistance / Immunity / Absorption / Boost, World Flow, Elemental Break) | 21 checks; fixed: the Combination Traits' rolls and Yin Yang's any-stage Sacratus / Sanitization; 2 ruling questions (Fulgur on Armor, Resistance vs weaknesses); left untested: Malignus' random Curse, Items enhanced with these Traits, Nympha: Corrupted stopping a Violate challenge |

One area per version, worst first by the Phase 1 error rate. The likely order from what is known now:

1. Magic prose (Spells, Spell-on-Spell, Sustained Spells)
2. Soul (1,071 built, only 172 checked)
3. Body: requirement texts, multi-part entries (Multi-Armed, Tentacles, Super Giant)
4. Items
5. Physical (incl. the Dedicated Warrior upgrade table)
6. Curses & Blessings
7. Base Mechanics

How a sweep works, entry by entry (`check-entry.js` shows the text, data and code on one screen):
- **Test in the sheet** with the rules runner (`pw.js runner rulesCheck`), not by reading the code.
- **Pass**: a rules check in rules.js with the quotes in rule-sources.json, so the claims count as checked. One check per entry can quote several claims.
- **Fail**: fixed in the same version with its rules check, or marked gap with a reason if the fix is large (it then goes to gap-priorities).
- **Unclear rule**: the sheet keeps its current reading, and the question goes in RULES-FOR-CLARIFICATION.md. Questions are collected and asked once per sweep, so they never hold the sweep up.
- **Flavour or layout text**: marked flavour.

Size: 20–30 entries per version (your choice). Expect roughly 30–50 versions for all 6,293 claims, fewer if the cheaper checkers below cover a share.

## Cheaper checkers

These cover many claims at once, so the hand sweeps can concentrate on prose:
- **Numbers**: `check-numbers.js` compares an entry's stated numbers with its data. Run it over all books, not just short T1 entries. Matching numbers on simple modifier claims can become a generated check.
- **Tables**: `rows.js` reads "a | b | c" rows. Teach it the tables it skips (the Dedicated Warrior upgrades, the item tier tables); unread rows stay for hand checking.
- **Requirements and incompatibilities**: every "Requires …" and "Incompatible with …" line can be checked by one generated test that tries to add the entry with and without it.
- **Interactions**: Spell-on-Spell and Characteristic-on-Trait combinations become interaction scripts (`interactions.js`), the place where single-entry checks miss bugs.

## Alongside

- **Closing gaps**: still your pick from gap-priorities.html, as now. The sweeps only find and record gaps; they don't build large missing features.
- **Bug reports** from you or the rules creator jump the queue, as now.
- **Every version** still gets the usual: rules checks with quotes, rulings recorded, version.json / HANDOFF.md / CHANGES-SINCE-CHECK.md, full check, commit, zips.

## Done when

- No book has more built-untested claims than checked ones.
- A fresh sample of built claims fails less than 1 in 20 (now about 1 in 5).
- Every gap line has a current reason.

Terrain stays out of scope unless you want it in.

## Your answers (2026-11-15)

1. The Phase 2 order is decided with you after Phase 1: stop and report the error rates before any sweep.
2. Smaller versions: 20–30 entries each (so roughly 30–50 sweep versions, fewer with the cheaper checkers).
3. The text is settled: Phase 0 re-imports now.
