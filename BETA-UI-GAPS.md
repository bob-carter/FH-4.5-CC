# Beta UI: what the new Play columns don't do yet

The beta branch (`beta/new-ui`) replaced the classic controls in the Play columns with the mockup's: React cards, Act chips with a short composer, body-part target chips, a Body grid and a tap-to-adjust popover. The rules are unchanged, because every button still runs the classic action. Some classic controls have no new home yet. They are listed here so each one gets rebuilt.

Until then, most of them are still reachable on the **Sheet page** (Sheet: name › a tab), which still shows the classic sections. Any of them can also be used from **More › Classic layout**.

## Act composer (was the Rolls card)

- **Dice override**, **Corruption to spend** on a roll, and Sensitivity's **Situational ±** and **dice override**.
- **Zone mods** (vs Curse, vs Enthrallment, vs Impregnation, Arms, Hair…) and the **manual target-part penalty** used when no character is targeted.
- **Spells:** the **casting mode** (Polemokinesis modes), **Cast as** a Spell form, **Cast with the Womb** (Womanhood), and **Omni: include yourself**.
- **Trait Spells' own controls** (`tsControls`) and the **Empower / Depower** roll pick.
- **Item use controls** (`peUseCtl`): the Pacification items' "use with" choices.
- **Controls added by entries through the registry** (`moreRollUI`), for example the Inter-Dimensional Storage item pick.
- **Toggles:** **Swift Form** (use Evasion), **Whirlwind Dance**, **Gentle** (Lewd / Violate), and **Slip inside** (+AP, no layer penalty).
- **Violate › Penetrate with** an item already inserted (push deeper).
- **Aim at an item they carry.** Aiming at their body or their clothing works.
- **Armor piece hit** choice when one part has several. The default piece is used.
- **Whole piece** for Dress Malfunction.
- **Counter Dodge / Parry follow-up:** the "no AP, can't be dodged" note and **Cancel counter**. The roll itself still works.
- **The Vigil button** (Blessed modification).
- **Warnings** about body-part actions, and about a covered or missing Cock for Lewd / Violate.
- **Sensitivity:** the **Clothing on zone** override, the **PP multiplier**, the **Penetration ×** display, and the "targetable from N PP" notes for the Nipples and Clit.
- **The per-character roll log and its Export.** The Combat Log beside the columns and its Export… replace it.

## React

- The **"Sent in state N"** note on incoming rolls and prompts.

## Column body (was the Combat Dashboard)

- **The resource strip extras:** Hair MM, Item MM, Weight Capacity and the over-weight penalty, Corruption spent and its ± adjustment, and **+MR**.
- **Binding details:** Bound Roll Strength and **Escape** for a Bound limb, and Hair Bound.
- **Roll Damage Negation** by hand.
- **The Penetration card:** stages per hole and the maximum stage.
- **Adding and removing statuses and temporary effects.** They are shown, but can't be changed here.
- **The reference tabs:** Dice, Damage, Roll mods and Sensitivity mods.
- **The one-line clothing rows**, including displacing clothing.
- **Manual damage modifiers** (EPD, multipliers, Spell Damage).
- **Ejaculation and pregnancy counters**, and **Telepathy**.
- **Forms:** adding, renaming and deleting Transformed states, and "Disable all Traits while Civilian". The state switch itself is in the column.
- **The Mech panel** (Full Mech / Compact Mode).
- **Viewing a whole sheet inside a column.** Full sheet ▸ opens the Sheet page instead.

## Page shell (v0.7.3.0)

- **Columns** are now chosen with the character chips (tap to show or hide, up to 4). The classic **Columns 1–4** buttons, the **character picker in each column header**, and the classic **Anchor left** and **Follow incoming rolls** options have no beta home.
- **Hiding the Combat Log** (◂) still works on desktop; on a phone the log is its own page.

## Elsewhere

- **Encounter & positions** is still the classic panel.
- **The Sheet page** (Build, Gear, Body & Pleasure, Rolls & log, Text sheet) is still the classic sections. The mockup's Build and Gear pages are to come.
- **Paste** has no preview yet.
- **Copies** of characters played on another sheet aren't locked against edits.
- **Auto-react** takes the first contest each time and then accepts. It never offers Damage Negation, Block or Holds.
