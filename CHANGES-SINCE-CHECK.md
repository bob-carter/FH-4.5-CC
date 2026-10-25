# Changes since the last full check

Small changes and bugfixes made without a full check (goldens, interaction scripts, table fingerprints, rules check). Run the full check when building a new version number or on request, re-record expected differences with a reason, move these notes into HANDOFF.md, and clear this list.

**Last full check:** 2026-10-25, v0.5.2.

## Since then
- **Bugfix (2026-10-25, no version change):** Identity has a "Curse Application" toggle (`id.curseApp`, off by default); the Curse Roll offer after a top-20% Attack / Lewd / Violate only appears when it is on. The automatic-change notice no longer lists the Curse Roll offer. Goldens re-recorded (all 2417: the offer was in every scenario with a top-20% hit; with the toggle forced on they all matched before re-recording); rules 98 / 98.
- **Importable summary (2026-10-25, no version change):** Damage Negation and clothing / armor effects have their own lines instead of Other: "Ignores Damage Negation", "Damage Negation pierced: N", "Clothing share: N (part)", "Ignores clothing", "Ignores negative Sensitivity modifiers" (parsed back by parseText).
- **Bugfix (2026-10-25, no version change):** the Orgasm (56+) prompt with Held items and PP 1000+ (61+) now has one button, "Drop held items and reduce PP by 800" (PROMPT_FN.orgasmBoth), instead of two separate choices; with only one of them applying it shows that one.
- **UI (2026-10-25, no version change):** roll-log rows (and the combat-log export) are colour-coded by team of the roller: Heroes green, Enemies red, Neutral grey, other teams their own colour (`sideColor`, `logActor` in ui.js). Sensitivity log multipliers say what they multiply: "Pussy Stage 3: PP, Mana loss and damage ×2", "Main Body 0 HP: PP gained ×2", the PP-multiplier and sexX lines likewise, and the breakdown notes the same. Goldens: 6 re-recorded (log wording only).
- **UI (2026-10-25, no version change):** "(not the roll)" removed from the Sensitivity log. Roll-log lines (and the HTML combat-log export) carry a roll-type label: Attack and Spells red, Grapple green, Evasion blue, Lewd and Violate purple, Escape / Struggle / Resistance orange, Sensitivity pink, the rest in the text colour; light and dark shades (`--rt-*` in style.css; `logType` / `rtChip` in ui.js; the roll stores `rt` on its log line). Goldens: the same 6 re-recorded.
