# Refactor plan (proposal, 2026-10-30, after v0.5.12.0)

Approved 2026-10-30 (Playwright: yes; phase A before more gap work). **Phase A done in v0.5.13.0.** As built:
- A1: `node build/test/tools/check-all.js [commit]` (npm run check), about 2 minutes. The baseline's code is re-laid by Prettier and spliced into its HTML, because the tables compare function source.
- A2: build/test/overrides.js, 41 overrides (baseline overrides-baseline.json).
- A3: Prettier with `quoteProps: "preserve"` (the default unquotes keys like `"Dribble":`, which tools read as names); build.js formats on every build. Seven source-reading tools were made layout-tolerant and compared with their old output; the remaining differences are the old line parsers' mistakes (a record running on into the next one).
- A4: smaller than planned: the ledger already computed "checked" and stopped the build when built-without-check rose, so only the wording changed ("built (untested)") plus a per-book table in CLAIMS-GAPS.md.

**B2 and B3 done in v0.5.14.0** (the user asked for them as their own version; B1, B4 and B5 stay folded into gap work). As built:
- B2: build/test/state.js + state-cur.json: 190 cur fields (the scan found more than the estimated 108), each with a lifetime (70 saved, 46 battle, 23 turn, 6 rest, 46 scratch), newState's default and where it is cleared; the build stops on an undeclared field. Not done, because it would change saved state and the goldens: clearing by lifetime from one place, and moving the 46 scratch fields out of saved state. Those are behaviour changes for a version that re-records with reasons. Found: cdLostBattle is set by newState and never used.
- B3: the six files cut into consecutive parts in the same order (by letter for body / soul / magic, by section for item / ui / actions), largest part 50 KB (was 156 KB). doCombatRoll (1,147 lines) and ACT (975 lines) are single statements and stay whole. notes-reviewed.json keys moved to the new files.

Phase B1, B4, B5 and phase C are still to do.

## Why now

- Less than half the work is done: 1,712 ledger gaps, about 3,000 prose claims not yet sampled, and "built" claims that samples showed are often wrong. Every one of those fixes pays the current cost of a change.
- That cost is rising: the full check runs by hand in the Browser pane in polled 45-second calls; 43 global-function overrides make behaviour depend on file order; one-line functions up to 6,000 characters long make edits fragile (an inline comment once broke Siphoning); a new `rnd()` or stray `st.cur` field shifts hundreds of goldens.
- Not a rewrite. A short foundation (phase A, one version), then the rest folded into normal gap work, one system at a time.

## Rule for every step

A refactor changes no behaviour. Goldens 2,425 / 2,425, interactions, tables and the rules check must match the previous version exactly; any difference is a bug in the refactor, never a re-record. Each step is its own commit.

## Phase A: foundation (one version, v0.5.13.0)

**A1. Headless full check.** Install Playwright (needs the user's OK: `npm i -D playwright`, `npx playwright install chromium`). One command, `node build/test/check-all.js`, builds the previous version in a git worktree, runs goldens, interactions, tables and rules against it, and prints one summary. Done when its results for v0.5.12.0 match the Browser-pane run.

**A2. Override guard.** A build check lists every `{ const x=f; f=function… }` override (43 today) in `overrides-baseline.json`; the count may only go down, like the other checkers. New code uses registry slots.

**A3. One-time formatting.** Prettier over `build/src/**/*.js` except the data DSL files (`build/src/data`), as one commit with nothing else in it. Check that build-time tools that read source lines (names.js, notes.js, last-owners) still work. Then the formatter runs in `build.js` so long lines can't come back.

**A4. "Built" needs a test.** The ledger gets a status `built-untested` for "built" claims no rules check covers (computed, like "checked"). The report shows it beside gap; `built` only counts claims with a check. No claim's real state changes, only how it is reported.

Full check, bump, zip.

## Phase B: incremental (with gap work, over several versions)

Each of these is done for a system when a gap fix touches it, not as a separate sweep.

**B1. Overrides into slots.** In order: Mana source (`manaHave` / `manaSpend` in reg/tech.js → a `manaSource` slot), `moveTo` (4 wrappers), `addEffect`, `placeIn`, `rollTargets`, `scale`, `bcSensPost`, the rest. The registry's own wrappers of `compute`, `commit` and `doCombatRoll` (reg/core.js) become direct calls in those functions.

**B2. State schema.** A script lists every `st.cur.*` field (about 108) and where it is set. A schema file gives each its default and lifetime (saved / per battle / per turn / scratch). `battleEnd` and the Rests clear by lifetime; a build check fails on a field not in the schema. Scratch fields move to module variables.

**B3. Split the largest files** (reg/soul.js, reg/magic.js, reg/body.js, reg/item.js, actions.js, ui.js: 89–125 KB each) by chapter or system, matching the ledger's sections. Moving code only; build.js's file list changes.

**B4. Retire the table views.** Code that reads ABIL, SR, SPELL_FX, FX_DEFS, RX, CURSE … reads the registry records instead; reg/views.js loses each table as its last reader moves.

**B5. Fewer reads of the global `ST`** (about 960): pass the character in, starting with the files B1–B4 touch.

## Phase C: housekeeping (any time, small)

Move generated reports (gap-priorities.html, unimplemented-entries.html, CLAIMS-GAPS.md, MANUAL-LIST.md, REMAINING-GAPS.md) into `reports/` and notes and proposals into `docs/`; update HANDOFF.md's paths. The zips keep the same contents.

## Decisions for the user

1. May Playwright and Chromium be installed (A1; about 150 MB, dev only, not in the zips)?
2. Phase A as its own version before more gap work, or interleaved?
