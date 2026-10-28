# Patch proposal (after v0.5.5.2)

*2026-10-28. **Status:** items 1–8 built in v0.5.5.3 (the answers below applied); item 9 waits for its own version. Each item says what the sheet does today (checked in the code or on the sheet), what would change, and where. Questions are at the end.*

## 1. Evasion dice when limbs are Bound: a percentage table instead of hard-coded cases
**Today.** `computeDice` (engine.js) walks a chain of if / else cases ("both legs", "one arm & one leg", "both arms" …) and multiplies the Evasion die by a fixed factor (0.8, 0.6, 0.4, 0.2 or 0), rounding to the nearest whole number. For the rulebook's humanoid rows the results match the chart (d75 with one arm → d60). But:
- each combination is its own branch, so a limb mix the chain doesn't list falls into the nearest case;
- other cuts are separate fixed rules: a bound Horn halves the die, and Legless or Rooted set it to d10;
- and the chart's "% Change" column isn't stored anywhere the sheet or the encyclopedia could show.

**Change.** One table, `BOUND_EVA`, holding the rulebook's rows as reductions in percent: One Arm 20, Both Arms 40, One Leg 60, One Arm & Leg 80, Both Arms & One Leg 80, Both Legs / One Arm & Both Legs / All Arms & Legs / Head / Hair 100. A small function counts the Bound arms and legs (Glacialis Ice and `boundFree` Restraints excluded, as now), picks the row, and computes `die × (100 − %) ÷ 100`, rounded down as the chart's d10 column shows (one arm: 8). The why-note says "One Arm Bound: −20% (d75 → d60)". The other rows become entries in the same table instead of separate branches:
- Multi-Armed and Multi-Legged: their own rows from the Non-Human chart.
- Horns: a 50% row.
- Tail, Tongue and Snake Body: 100% rows.

Records that change the rule (`boundEvaFree`, `multiArmed`, `multiLegged`, `tangledHair`) adjust the percentage instead of skipping branches.

**Where.** engine.js `computeDice`; one rules check per chart row (all five die sizes).

## 2. Sloth doesn't offer the repeat after Spells
**Today.** Sin Embodiment (Sloth) prompts "Repeat the same action once more (no AP)?" from its `afterRoll` slot, but only when the roll type is an Offensive Roll (`OFFR`). Combat Spells (`SPELL:…`) and Trait Spells (`TSPELL:…`) have other type names, so they never prompt. A Trait Spell cast as a Neutral Action returns before `afterRoll` fires at all.

**Change.** Sloth's check accepts any action roll: Offensive Rolls, Combat Spells, Trait Spells and Special rolls. The Neutral-Action Spell path in `doCombatRoll` fires `afterRoll` too, with an empty result, so Sloth and any other record see Spell casts. "Repeat" re-runs the same roll for 0 AP; the Spell's Mana is still paid, since the rule only frees the AP.

**Where.** reg/soul.js (Sin Embodiment), actions.js (the Neutral-Action Spell return).

## 3. Multi-Tailed's AP stays at +0 while the field shows 1
**Today.** On the sheet: Multi-Tailed added and never edited shows "Extra tails: 1". Its formula reads the stored value, which is still empty, so it counts **0**: no extra AP and no extra Tail body part. Typing 1 into a field that already shows 1 changes nothing, so the count looks stuck. Typing 5 works (+5 AP, 6 Tails). The same bug hits **every entry with a count field (30 entries)**, e.g. Multi-Armed shows 2 extra arms but counts 0.

**Change.**
- **The general fix:** an untouched count field counts as its minimum (the formula environment uses `o.v ?? e.v[1]`). New entries also store that value when added.
- **Multi-Tailed's two options:**
  - *Immediate* fixes the count at 8 extra tails, the field locked and showing 8.
  - *Gradual* derives it from the character's level (one tail per 3 levels, see question 3), shown read-only with "from level".

**Where.** engine.js (`mkEnv`), ui.js (the field), actions.js (adding an entry), data/body2.js or a small Multi-Tailed record. Goldens: every scenario with a count entry may change (re-record with the reason).

## 4. Indomitable shows "Contest: Evasion"
**Today.** The incoming-roll card lists the defence chain's buttons, so an Indomitable character still gets "Contest: Evasion". Against an Attack or Spell, clicking it only shows a note pointing to the Indomitable reaction. Against a Grapple, Lewd or Curse roll it rolls Resistance, but the button still says Evasion.

**Change.** With rule `indomitable`:
- **Against Attacks and Spells:** the Evasion button is removed; the "Indomitable (Resistance negates damage)" reaction is the defence.
- **Against everything else:** the Evasion, Escape and Struggle buttons become one "Contest: Resistance (Indomitable)" button showing the Resistance dice and modifiers. When Evasion is disabled it isn't shown at all, matching the rule.

**Where.** encounter.js (`renderIncoming`, or `defenseChain` mapping EVA / ESC / STR → RES for display).

## 5. Ask for Damage Negation dice (Automation, on by default)
**Today.** Armor's die, the Damage Negation stat's die (Natural Armor …) and a Shield's die are rolled automatically inside Accept. The general "the player rolls every die" idea (SEMI-AUTO-PROPOSAL.md) is a larger system and not built.

**Change.** A new Automation setting, **"Ask me for Damage Negation dice"**, on by default. Accepting a hit then works like this:
1. Before anything changes, the sheet works out which Damage Negation dice the hit will need, using the same conditions as the damage step: the armor piece it lands on, Natural Armor, a Shield if Block or a won Shield Roll sends it there. The planning function mirrors those conditions so it can't drift.
2. If there are any, a small card asks for them: "Armor Damage Negation **d12**" and "Natural Armor **d30**", each with a number field and a **Roll for me** button.
3. On submit, Accept runs with those numbers. A `dnRoll(n, label)` helper replaces `rnd` at those three spots and takes the typed value first. The log marks them "(rolled by hand)".

Turning the setting off restores today's automatic rolls. The test harness turns it off (like `orgasmAuto`), so goldens are unchanged.

**Where.** abilities.js (AUTO_INFO entry), encounter.js (`incAccept` wrapper, the planning function), item.js (`shieldTake`), a small card next to `ask`.

## 6. Default copy format: "Importable summary only"
**Today.** `SETTINGS.copyFormat` defaults to "qc" (quick summary + code). The settings object is saved with every save, so existing users have "qc" stored even if they never picked it.

**Change.**
- **New users:** the default becomes "i" (Importable summary only).
- **Existing users:** a flag `copyFormatChosen` is set only when someone picks a format in Automation. On load, if it isn't set, the format moves to "i". So only users who picked "qc" themselves keep it.

**Where.** rollio.js.

## 7. Swift Form: checked
**Checked on the sheet.** With Swift Form and the roll panel's "Swift Form" box ticked, a plain Attack against a Near opponent rolls with **Evasion's dice and modifiers** (test: Evasion +40, Attack −40 → the roll got +40; log "Swift Form: Attack rolled with Evasion dice & modifiers"). Far targets are refused by the range rule as usual.

**Gaps to fix:**
- **Special rolls:** it only applies to plain Attack rolls. Special rolls that are Attack Rolls (Quick Strike, Toss! …) ignore the box.
- **Range:** it doesn't check "Near". With Sharpshooter, a Far Attack could still use Evasion.
- **Disabled Evasion:** the box stays tickable, and the roll then fails as "Evasion disabled". The box should be greyed out with the reason.
- **Default:** the box starts unticked. Should it start ticked for characters with Swift Form? (question 4)

**Where.** reactions.js (`swiftOn`), actions.js, ui.js (the box).

## 8. Held items must be on a limb; limb pickers on the Combat Dashboard
**Today.** Equipping a held item gives it a free limb or refuses. An old save can still have more held items than limbs; those stay equipped with no limb ("no free limb"), and weapons, Shields and Use buttons still work for them. The limb picker is only on the full item card (Items & Clothing section), not in the Combat Dashboard's Items widget.

**Change.**
- **A held item without a limb is not usable:**
  - the sweep that assigns limbs unequips it (carried, with a log line);
  - the weapon list, the Shield reaction, Block's item list and Use buttons only list held items with a limb (`heldReady(o)`).
- **The Combat Dashboard** gets the same picker on each held item's line: free limbs plus "swap with …". "Both Arms" / arm pairs are offered for two-handed items, and "Unseen Hand" when Motionless Casting allows it.
- **The roll panel:** picking a weapon sets "Using body part" to its limb. Picking a limb that holds a weapon selects that weapon.

**Where.** more.js (held helpers), ui_items.js (`itemsDashHTML`), ui.js (weapon / Using pickers), item.js and physical.js (Shield, Block lists).

## 9. MAJOR: Pacification Equipment as held items, applied by Grapple / Violate or Tape
**Today.** Pacification Equipment in a character's inventory is "worn by its owner" when equipped (most pieces are Wearable or Insertable in their meta), so the owner suffers their own Blindfold. Applying a piece to someone else happens after an ordinary Grapple / Lewd / Violate lands, through a "Place equipment" prompt (`peOffer`). That roll also binds with the grappler's hand or penetrates with their Cock. PE-ROLL-PROPOSAL.md (2026-10-25) designed the roll side; this proposal takes it in and adds what the equipment is before and after.

**Change.**
1. **Held by default.** In the owner's inventory a piece of Pacification Equipment is a Held item: it takes a limb (section 8), weighs what it weighs, and affects nobody. `wornList` no longer counts the owner's equipped pieces. Putting one on yourself is an explicit action, "Wear it (self)", if the rules allow it (question 5).
2. **Applying it is a roll *with* the item:**
   - The roll panel's **Use** picker offers, for Grapple / Lewd / Violate: "Own body" plus each held piece that roll can initiate (`peRolls`). The target-part picker narrows to where the piece can go: Head for Headwear and Collars, Mouth for Gags, its holes for Insertables, its listed limbs for Restraints.
   - The sent roll carries `pe: [{id, part}]`. It is shown on the Accept card, in the log, in the FH2 code and in the importable summary.
   - A Grapple with Wearable equipment doesn't need Evasion disabled (the rule). The defence chain for a Violate with equipment uses the item's stage.
3. **On Accept the piece changes hands:**
   - it leaves the owner's inventory and frees their limb;
   - it goes onto the target as **Worn** (Wearable pieces, Restraints) or **Inserted** (Insertables, at the stage the Violate reached), via `pePlaceOn`, which already does the moving and logging;
   - the target's own Grapple / Violate effects don't happen: no hand Bound by the grappler, no Cock penetration, ejaculation or attacker Sensitivity Roll for that roll. Records that react to "a Violate Roll landed" fire or not as decided in question 6.
4. **Tape:**
   - Tape's own Grapple restrains up to two limbs, as now.
   - Its second use is a new **"Tape on"** option in the Use picker. A Grapple with Tape *and* a second held item sticks that item onto the chosen body part as Worn. One Tape is used per application, up to four per body part, each +25 Roll Strength and +5 OD.
   - A taped Vibrator that is Toggled On activates once per turn automatically (a `turnStart` in its applied record).
5. **Escape and removal:** unchanged. A successful Escape removes Restraints for free and other pieces for AP. A removed piece goes to the wearer's inventory (Keep / Equip / Drop / Destroy), where it is now held, not worn.
6. **The old prompt:** `peOffer` is removed. Kept behind an Automation setting only if you want it (question 7).

**Where.** itemmods / engine.js (`itemProps`: Pacification Equipment held), reg/core.js (`wornList`), ui.js (Use picker, part filter), encounter.js (`buildPayload`, chain, `incAccept` branch), advanced2.js (`pePlaceOn` for several items and a stage, `peOffer`), rollio.js (`pe` in codes and summaries), item.js (Tape, Vibrators). Tests: the placed-equipment goldens re-recorded. New rules checks: a held Blindfold doesn't blind its owner; a Grapple with Handcuffs cuffs without binding a hand; a Violate with a Dildo raises the item's stage, not a Cock's; Tape sticks a Vibrator on.

This is the largest item: about one version of work on its own.

## Order and versions
- **Quick fixes (one change, bugfix log):** 2, 3, 4, 6, and 7's gaps.
- **Version A:** 1, 5, 8.
- **Version B:** 9 (with a full check; it changes how every Pacification Equipment piece is used).

## Questions
1. **(1) Rounding:** the chart's d10 column rounds down (one arm: 8; one leg: 4). Round every die size down, or keep rounding to nearest for sizes the chart doesn't list (d200, d60 …)?
2. **(1) Scope:** should the percentage approach also cover the other fixed Evasion cuts (Blindfold d10, Legless d10, Rooted d10, Smoke d10), or only the Bound-limb chart?
3. **(3) Gradual Multi-Tailed:** "starts with One Tail, gaining a Tail Every Three Levels up to Nine". Does the one starting tail count as the first *extra* tail (extra = 1 + floor(level ÷ 3), max 8), or is it the Prehensile Tail (extra = floor(level ÷ 3))?
4. **(7) Swift Form:** tick its box by default for characters who have it, and should it also cover special rolls that are Attack Rolls?
5. **(9) Self-wear:** may a character put their own Pacification Equipment on themselves (e.g. a Chastity Device), and with what roll or AP?
6. **(9) Triggers:** do "a Violate Roll landed" triggers (Beastly Desire, Excitement …) fire for an equipment Violate? (Same as PE-ROLL-PROPOSAL question 3.)
7. **(9) Old prompt:** remove "Place equipment?" after a landed roll entirely, or keep it as an opt-in Automation setting?
8. **(9) Several pieces at once:** one roll with two pieces of the same category (two Restraints), or one piece per roll (Devious Trap excepted)? (PE-ROLL-PROPOSAL question 1.)

## Answers (user, 2026-10-28)
1. Round every die size down.
2. Only the bound-limb chart; the other Evasion dice are fixed sizes.
3. Prehensile Tail counts as the first tail (Gradual: one extra tail every three levels).
4. Swift Form ticked by default; it covers special rolls and anything else on the Attack dice, Spell rolls included.
5. Characters put their own Pacification Equipment on by targeting themselves with the Grapple / Violate roll (accepting it); no extra system.
6. Yes: "a Violate Roll landed" triggers fire for an equipment Violate.
7. Keep the old "Place equipment?" prompt as an Automation setting.
8. One piece per roll, except Devious Trap, which can apply several.
9. (PE-ROLL-PROPOSAL question 2) Lewd Pacification Equipment is only used for that roll; Violate or Tape is needed to attach it.
