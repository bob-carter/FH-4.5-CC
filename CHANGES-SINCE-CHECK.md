# Changes since the last full check

Small changes and bugfixes made without a full check (goldens, interaction scripts, table fingerprints, rules check). Run the full check when building a new version number or on request, re-record expected differences with a reason, move these notes into HANDOFF.md, and clear this list.

**Last full check:** 2026-11-01, v0.5.21.0 with `node build/test/tools/check-all.js 4c769ff` (goldens 2,423 / 2,425: the two Physical:Dress Malfunction scenarios still log the v0.5.19 "no clothing to pull aside" message; interactions 26 / 26; tables 3 intended differences (RX Magic Devour and IMBUE Incendium: Pure pass their Trait to manaGain so Power Armor can take the Mana; RX Transformative Mech Suit: C.O.C.B.L.O.C Automatic reads cocMode); rules 331 / 331).

## Since then
