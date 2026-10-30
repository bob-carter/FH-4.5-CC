# Changes since the last full check

Small changes and bugfixes made without a full check (goldens, interaction scripts, table fingerprints, rules check). Run the full check when building a new version number or on request, re-record expected differences with a reason, move these notes into HANDOFF.md, and clear this list.

**Last full check:** 2026-10-30, v0.5.16.0 with `node build/test/tools/check-all.js fa54fd1` (against v0.5.15.0: goldens 2,425 / 2,425 with 1 re-recorded (Mod:Size Matters: the unequipped Enlarged test weapon is dropped), interactions 26 / 26, tables identical, rules 266 / 266).

## Since then
- 2026-10-30 (user rulings): Status Effects of Profane / Sanctified items count on any body part; the Challenging Roll is a Resistance Roll of 50+; an Enlarged Consumable on a character it does not suit takes 5 of its uses a use (was: five times the uses). No assumptions wait for a ruling now. Rules 266 / 266; goldens not re-run.
- 2026-10-30: 32 rules checks that named no source now quote the rulebook (or the user’s earlier rulings where it is silent); item.aim’s wording now says what it tests (an Unequipped item at −20). 261 / 266 checks are sourced; the ledger’s checked claims rose 2,750 → 2,814. Rules 266 / 266.
- 2026-10-30 (user ruling): Relentless’s bonus also raises the Curse’s Strength (the Strength cut and bc.js’s strCut are gone). Full check against df93f1c: goldens 2,425 / 2,425, interactions 26 / 26, tables identical, rules 266 / 266.
