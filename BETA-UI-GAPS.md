# Beta UI: what the new layout doesn't do yet

The beta branch (`beta/new-ui`) replaced the classic controls on the Play page with the mockup's: React cards, Act / React action chips with a short composer, the body figure, a Body section with Details tabs, and a tap-to-adjust popover. The rules are unchanged, because every button still runs the classic action.

## Play page: closed in v0.7.5.0

Every control the classic Play page had now has a home on the beta Play page:

- **Act composer:** the roll's own controls appear under Using: casting mode, Cast as a Spell form, Womb casting, Trait Spell controls, Empower / Depower, item "use with" choices, registry controls (such as the Inter-Dimensional Storage item pick), Pay Mana with, Swift Form, Feint, Charge, Trick Shot, Assassin, Gentle, imbues and physical status effects. **More** holds the dice override, Corruption to spend, zone mods and the target part when nobody is targeted (Target › "Nobody: aim by hand"). Notes (Counter Dodge / Parry with Cancel counter, Trait Spell rule text) and warnings (body-part actions, a covered or missing Cock, a disabled roll) sit above the Roll button; Vigil sits under it. A Trait Spell with no roll shows **Cast**.
- **Targets:** Whirlwind Dance, Omni "Include yourself", aiming at an item they carry, Whole piece for Dress Malfunction (with the clothing note), the Armor piece hit, Slip inside for Lewd, Penetrate with for Violate, and the "no roll needed" note for Trait Spells.
- **Sensitivity:** Clothing on zone, Penetration ×, PP multiplier, the armor and "targetable from N PP" warnings, and More (situational, dice override).
- **React:** the "Sent in state N" note on incoming rolls and prompts.
- **Column header (tap the name):** +MR, Hair MM, Item MM, Weight Capacity and the over-weight penalty, Corruption spent and its ± adjustment, SP.
- **Body › Details tabs:** Effects (add and remove statuses and temporary effects), Binding & damage (Bound, Bound Roll Strength, Escape, Hair, the Roll Strength helper, a hit or heal by hand, Roll Damage Negation), Penetration (stages, maximum stage, holds, Pacification Equipment applied), Clothing (the one-line rows, displacing), Trackers (trackers, ejaculation and pregnancy, Telepathy, items), Dice & modifiers (dice sizes, damage with the manual damage modifiers, roll modifiers, Sensitivity modifiers), Forms & Mech (adding, renaming and deleting states, "Disable all Traits while Civilian", the Mech panel).
- **Combat Log:** with a character's filter on, "Export <name>'s log" exports that character's own log.
- **Columns:** More › Columns has "Anchor the first column" and "Follow incoming rolls".

Since v0.7.21.0 the Details tabs Effects, HP & binding, Penetration, Clothing and Dice & modifiers use the new pieces (shared with Body & Pleasure and Gear); Trackers and Forms & Mech, and some composer fields, still reuse the classic cards' controls inside the new layout.

## By design

- **Viewing a whole sheet inside a column:** Full sheet ▸ opens the Sheet page instead.
- **The per-character roll log** is replaced by the shared Combat Log beside the columns (filter by character, Export…).

## Not yet rebuilt (outside the Play columns)

- **Encounter & positions** is rebuilt as Here / Far / Distant lanes (v0.7.17.0, tap-to-move on phones in v0.7.18.0); the item piles inside it keep the classic rows.
- **The Sheet page:** Build is rebuilt from the mockup (v0.7.6.0). Body & Pleasure is rebuilt (v0.7.19.0; Ejaculation & pregnancy, Trackers & items, Dice & modifiers and the Sensitivity chart keep classic contents inside its cards). Rolls & log and Text sheet are still the classic sections. Gear is rebuilt (v0.7.8.0, cleaner item and clothing details in v0.7.12.0). On Build, sections fold, the picker and Blessings & Curses are rebuilt (curses are placed on the body figure); each entry's own options (tiers, values, choices) and the Modifications panel are still the classic controls.
- **Paste** has no preview yet.
- **Copies** of characters played on another sheet aren't locked against edits.
- **Auto-react** takes the first contest each time, then Damage Negation (when there is any) and Accept. It never offers Block or Holds.
