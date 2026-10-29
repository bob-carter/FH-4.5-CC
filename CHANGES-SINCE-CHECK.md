# Changes since the last full check

Small changes and bugfixes made without a full check (goldens, interaction scripts, table fingerprints, rules check). Run the full check when building a new version number or on request, re-record expected differences with a reason, move these notes into HANDOFF.md, and clear this list.

**Last full check:** 2026-10-29, v0.5.10.0 (goldens: 3 re-recorded with reasons, the rest match v0.5.9.0's; interactions all match v0.5.9.0; tables: ABIL / RX gain Transformative Mech Suit; rules 222 / 222).

## Since then
- **User rulings (2026-10-29, no version change):** Present / Allow Touching penalties last until the battle ends; Full Mech's Damage Negation dice count installed Cybernetics Mods.
- **Mech Modes use Henshin's model (2026-10-29, user ruling, sheet code changed, no version change):** clothing and items carry over between Compact and Full Mech unless ticked "only in this Mode" (`mechOnly`, a tick on clothing and item rows when the character has the Mech Suit; separate from Henshin's `formOnly`); Integrated items are ticked in Full Mech; Height stays per Mode. The Integrated list on the Mech row is gone. Saves from v0.5.10.0 are migrated on load (`mechMigrate`: per-Mode clothing and stored Integrated items become Mode-only). Rules 222 / 222 (tech.mech rewritten); Mech and Cybernetics goldens match; migration checked by hand in the runner. 0 assumptions wait.
- **Fix found by testing Mech Mode in the sheet (2026-10-29, no version change):** in Full Mech Mode each body part's Max HP now doubles (engine.js `maxOf`); before, only the HP pool doubled, so a part could show 120 / 100. Rules 222 / 222 (tech.mech checks the part maximum); Mech goldens match.
