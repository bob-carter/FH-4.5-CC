# Changes since the last full check

Small changes and bugfixes made without a full check (goldens, interaction scripts, table fingerprints, rules check). Run the full check when building a new version number or on request, re-record expected differences with a reason, move these notes into HANDOFF.md, and clear this list.

**Last full check:** 2026-11-14, v0.6.4.3 with `node build/test/tools/check-all.js 50a965a` (v0.6.4.2 (8ec25d8) does not build from a clean checkout: Gravity Drive was still on the report's partial table; fixed here). Goldens 2,427 / 2,431: the two C.O.N.D.O.M.S. scenarios differ as intended (Weight 1) and were re-recorded, leaving the two Physical:Dress Malfunction scenarios as before; interactions 26 / 26; tables: 4 intended differences (from v0.6.4.2: ABIL Hidden Compartment, TRAIT_BOOSTS Prodigious Spellslinger; new: RX C.O.N.D.O.M.S. added, so the RX key order); rules 393 / 393; files 71 / 71.

## Since then
