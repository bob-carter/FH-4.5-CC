# Changes since the last full check

Small changes and bugfixes made without a full check (goldens, interaction scripts, table fingerprints, rules check). Run the full check when building a new version number or on request, re-record expected differences with a reason, move these notes into HANDOFF.md, and clear this list.

**Last full check:** 2026-10-24, v0.4.30 — goldens 2417 / 2417 (12 re-recorded with reasons); interactions: the Armor Piercing label (intended); tables: the 8b records; rules 98 / 98.

## Since then

- **Advisories from the ruleset check (2026-10-24):** the ⚠ "partly automated" chips and toasts now come from `build/test/check-log.json` (gap verdicts and the "Left:" part of each note, the same source as `REMAINING-GAPS.md`), so they follow every verdict update. The hand-written partial table in `report-notes.json` is used only for names the log doesn't have (5 combined rows such as Sadist / Masochist). Advisories: 199 partial (was 71; stale ones such as Rope / Steel Chains' lasso are gone), 17 open, 89 narrative. A long "Applied by the sheet" text is cut at about 400 characters; "Apply by hand" is kept whole. A gap note with no "Left:" shows as "Apply by hand" alone (`build/build.js`, `implText` in ui.js).
- **UI (2026-10-24):** Mana in the top bar right after PP (was "MM" two pills earlier) and in the sticky combat bar after PP (layout.js); the Combat Roll card shows the roll's cost beside the Roll / Cast button (`rollCostPreview` in ui.js: AP from `apCostOf` or the Special's cost, Mana for Combat / Trait Spells, "Mana = the number rolled" for Barrier; red when it can't be paid); a brief confirmation card (`showConfirm`, encounter.js, 2.5 s, click to close) after an ability's Use and after a Special roll. `SEMI-AUTO-PROPOSAL.md`: the proposal for semi-automatic dice.
