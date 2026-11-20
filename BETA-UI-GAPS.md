# New layout: status (v0.7.41)

The new layout (More › New layout; the default) replaced the classic controls page by page. Every control still runs the classic
action, so the rules are the same in both layouts; the classic layout (More › Classic layout) keeps its own versions.

## Rebuilt

- **Play:** character columns (drag to reorder), React cards, the Act composer (What · Who and where · With · Options · Roll; Weapon,
  Using and Target as larger drop-downs with defaults; the Target tinted in the target's team colour), ability cards with labelled
  controls, the body figure and tap-to-adjust popover, Details tabs (Effects, HP & binding, Penetration, Clothing, Trackers with
  Telepathy and Ejaculation & pregnancy, Dice & modifiers summary, Forms & Mech), the Combat Log rail, Recap.
- **Encounter:** Here / Far / Distant lanes, drag or tap to move (paid, or Free Move), items on the ground as chips with Pick up /
  Take.
- **Sheet › Build:** Identity (with Forms & Mech), Level & EP, Characteristics and Traits (the picker; each entry's options as
  choice cards, labelled steppers and switches; the detailed editors inside their rows; the ⋯ menu; granted Traits as rows),
  Blessings & Curses on the body figure, Base stats & notes, Live stats.
- **Sheet › Gear:** meters, the Add Item picker and the clothing picker (layer tabs, Armor Piece, custom piece), items by where
  they are, clothing coverage and pieces.
- **Sheet › Body & Pleasure:** Body, Penetration, Pleasure, Effects, Ejaculation & pregnancy, Trackers & items (Items in use,
  Telepathy), Sensitivity chart.
- **Sheet › Rolls & log** and **Text sheet** (Read / Edit with a change summary).
- **Dialogs:** Import (with a preview), Automation settings (groups, search, switches, changed marks, Reset), Table setup,
  Characters (cards), Rewind (timeline with a confirm).
- **Themes:** Dull blue, Vivid, Light, High contrast, Sepia, Solarized light / dark, System; a colour-blind safe switch.

## Classic on purpose

- **Dice & modifiers tables** (Body & Pleasure, and the fold in Play › Details): the tabbed classic tables, by the user's choice
  (a rebuilt version was tried in v0.7.31.0 and reverted in v0.7.32.0).
- **Everything** (Sheet): every classic section stacked, as a fallback view.

## Not built yet

- **Smarter auto-react and enemy AI:** see PROPOSAL-AUTO-REACT.md (to be revisited). Today an enemy that reacts on its own takes
  the first contest, then Damage Negation, then Accept; it never chooses Block or a Hold.
- **Copies** of characters played on another sheet aren't locked against edits.

## Not tested yet

- Real phones and touch screens (everything was checked headless at phone width).
- Players mode (one sheet per player) from start to finish.
- Telepathy with a connection cast in play; a roll code copied from another sheet through the Import preview.
- The System theme on a device set to dark mode.
- The Target default over several turns, and its random pick with several opponents.
