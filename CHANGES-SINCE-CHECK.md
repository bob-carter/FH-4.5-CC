# Changes since the last full check

Small changes and bugfixes made without a full check (goldens, interaction scripts, table fingerprints, rules check). Run the full check when building a new version number or on request, re-record expected differences with a reason, move these notes into HANDOFF.md, and clear this list.

**Last full check:** 2026-10-30, v0.5.15.0 with `node build/test/tools/check-all.js e9a5345` (against v0.5.14.0: goldens 2,425 / 2,425, interactions 26 / 26, tables: 1 intended difference (RX Magic Devour: its heal counts Loved Existence), rules 256 / 256).

## Since then
- 2026-10-30 (user rulings): items that are neither held nor clothing go on the body part the user's table gives (reg/mods-blessed.js ITEM_SPOT, with a "Worn on" picker for the ones that can go on different parts); Sealed Miasma matches a Curse's exact location; Indelible no longer blocks forced drops (it will refuse the Take action in phase 2); the ledger's two "built" Taking rules weren't in the code and are gaps again. Rules 256 / 256.
