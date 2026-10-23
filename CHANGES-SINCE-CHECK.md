# Changes since the last full check

Small changes and bugfixes made without a full check (goldens, interaction scripts, table fingerprints, rules check). Run the full check when building a new version number or on request, re-record expected differences with a reason, move these notes into HANDOFF.md, and clear this list.

**Last full check:** 2026-10-23, v0.4.21 — goldens 2417 / 2417 (24 more re-recorded with reasons: ruleset check phase 2); interaction scripts all match except "casting", "incoming rules", "damage chain", "action rules", "rolls sent", "cum and milk" and "body rules", all expected (HANDOFF.md, Tests); tables 62 differences (59 known + SR Energy Blast, RX Twitchy Antennae / Wondrous Wings); rules 72 / 72.

## Since then

- **Energy Blast (user request, 2026-10-23):** each compatible entry now also applies its own effect to the Blast: × / ÷ on PD or SD from those entries (Full Force, Prodigious Spellslinger, Super Mode …; multipliers add), Armor Piercing Blow ×2 and Overcharged ×1.5 in the top 20%, Body Sacrifice's extra damage. Roll effects (Feint, Lock On, No Need for Spells, Weapon Mastery, imbues, Elemental Boost / Affinity, Anima) already came through the Attack Roll. Special rolls' `dmg(ctx)` now also gets `top`, `raw`, `dice`. Tested in the sheet (Full Force → 8, + Prodigious Spellslinger → 24, APB + Overcharged top → 18). Goldens: the two Energy Blast scenarios re-recorded with a reason (2417 / 2417). Not run: interactions, tables, rules. Left: the casting modes (with Rapid Fire / Power Bomb / Whirlwind Dance).
