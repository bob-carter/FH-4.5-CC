# Item modifications and Tsukumogami (proposal, 2026-10-30)

The user asked for the item modifications and Tsukumogami next. **Approved 2026-10-30 with every suggested ruling** (recorded in RULES-FOR-CLARIFICATION.md, Settled); Power Armor Upgrade is left for later. Correction from the user: Ammo is optional for a ranged weapon (it fires without it; Ammo adds its damage when used), so Reload's "Limited Attacks" is what makes Ammo required. **Phase 1 done in v0.5.15.0** (reg/mods-blessed.js; 14 rules checks `blessed.*`; ledger gaps 1,712 → 1,685). Built as planned, plus: Pained Existence also doubles True Damage; Loved Existence covers the Rests, healing effects and about fourteen healing Spells / entries (not the manual +HP box); Strenuous / Worthwhile Effort cover moving, abilities, equipping and picking up items. Four readings went to the user; two are settled (the body-part table; Take for Indelible) and two still wait (RULES-FOR-CLARIFICATION.md, Open, top): which body parts a Status Effect influences, the Challenging Roll, the body part of an item that is neither held nor clothing, and what Indelible stops. Twin Soul and Shared Ego moved to phase 3; Image Preservation is rule text (ruling).

## What's open (claims ledger, Items book, Modification chapter)

| Modification | Gaps | Built today |
|---|---|---|
| Tsukumogami | 98 | Bestow / Endow / Gift (while On) grant the Soul itself; warnings for a missing or matching Soul |
| Power Armor Upgrade | 35 | battery Mana per roll, deactivation, recharge, C.O.C.B.L.O.C Assisted, power source |
| Sanctified | 15 | the roll / Sensitivity ±10 options, Controlled Feeling, Uplifting Burden, Divine Knowledge |
| Profane | 14 | the roll / Sensitivity ±10 options, Unwanted Pleasure, Pressing Burden, Body Shame, Soul Suppression |
| Magick Foci | 14 | description only |
| Reload | 8 | the limitations are ticked, nothing applied |
| Artifact of Power | 8 | d100 dice while equipped |
| Size Matters | 2 | everything but the unsuitable-character Consumable and Pacification Equipment limits |
| Sentimental Memento | 1 | description only |

## Phases (one version each, full check each, every fix with a rules check that quotes the rulebook)

**Phase 1: Profane and Sanctified (29 claims).** Shared multipliers on the wearer: HP damage taken (Pained Existence), Mana spent or lost (Cracked Basin), Clothing damage ×2 / ÷2 (To Shreds, Protected Dignity), HP recovered ×2 (Loved Existence), Mana gained ×2 (Overflowing Fountain), positive / negative Corruption gained ×2 (Corrupting / Cleansing Influence); +1 AP to Offensive / Reactionary / Neutral (Exhausting, Tiring, Strenuous) and −1 AP once per turn (Exhilarating, Worthwhile); one reroll of a Reactionary Roll per turn (Vigilant Defense). General effects: Stuck (can't unequip), Mutual Destruction (damage to the item also hits its body part, unreduced), Cursed (a Curse at Strength 100), Truly Damned / Truly Blessed, Leech and Mana Sink per turn, Indelible (can't be taken), Noble Sacrifice (damage to its body part goes to the item), Sealed Miasma. Status Effects: Profane places the chosen one while equipped to a body part it can influence (a Challenge of 50+ lifts it for 3 turns, once per turn); Sanctified prevents it there. Twin Soul and Shared Ego wait for phase 3.

**Phase 2 (done in v0.5.16.0: reg/mods-items.js, take.js; 7 rules checks; ledger gaps 1,689 → 1,654): Magick Foci, Reload, Artifact of Power, Size Matters, Sentimental Memento (33 claims), and a Take action (user ruling 2026-10-30).** Not built: Reload's No Traits. Size Matters' "built" claims were mostly wrong before (only Enlarged ID / damage ×5 existed); the unsuitable-character effects are built now. One reading waits for the user: Enlarged Consumables' "Use is multiplied by 5" (built as 5× the uses). Take: someone takes an item from another character: a 0 ID Wearable with a Grapple Roll, any item from a Defeated character for 1 AP each, clothing by its group's Taken conditions; Indelible refuses it unless the wearer allows it; Power Armor integrated items can't be Taken. Spell tiers one lower while the Foci is equipped (Minor for 0 Mana), one higher when it isn't (no Magnificent); Ammo Extra Damage ×2 per Reload limitation and each limitation enforced (Slow Loader +1 AP, one-round magazine, Overheated cooldown, no Ammo Traits, Attacks must use Ammo, Far / Distant only; One of a Kind stays text); Artifact unequipped or destroyed: Spells, Traits, Idios Kosmos and Level Up bonuses off, Offensive / Evasion / Escape / Struggle on d10, and its Magical Girl / Full Mech / Power Armor / Mundane interactions; Size Matters' unsuitable Consumable ×5 / once and Pacification Equipment limits; Sentimental Memento and Artifact / Foci only working for their original owner.

**Phase 3: Tsukumogami, Idios Kosmos (39 claims).** Resonate (20 Souls: with the matching Soul, its extra effect) and Ideal (19 Souls: effects on the item itself: zero-Mana Spell, Mana-powered dice, doubled Spell damage from item Mana, the Elemental Affinity / Imbalance / Magic Resistant / Magic Null / Fundamental Force Imbalance effects on the item, ID and EPD ×2, Mana ×2 with ID 1, Indestructible, weightless, Blessed / Damned only, Energy Blast without losing Combat Spells, two Traits, fixed Roll Strength 50, and Henshin's second item form). Plus Sanctified's Twin Soul (a second Soul) and Shared Ego (Ideal effects on other equipped items).

**Phase 4: Tsukumogami, Koinos Kosmos (59 claims).** Mastery (29 Souls, with the matching Soul or Divine Knowledge), Endow's per-Soul differences (23) and Gift's specifics (6).

**Phase 5 (if wanted): Power Armor Upgrade (35 claims).** C.O.C.B.L.O.C Semi-Manual (+100 Mana) and Auto for Power Armor, several batteries as one pool, the battery backlash when a piece is destroyed, Gemstone Host / Battery Bitch as the power source, Integrated Traits' recharge and Mundane / One Spell Pony / Chosen Discipline / Dedicated Warrior access, integrated items (toggled for 1 AP, damaged on top-20% hits).

## Rulings needed (suggested answers in brackets)

1. **Leech:** "lose HP Equivalent to 20% of its Max Total HP per Turn": the body part's own Max HP, or the character's Max Total HP? [the body part's own Max HP]
2. **Main Stats twice:** Exhilarating Offensive / Worthwhile Effort taken twice: −1 AP on two rolls a turn, or −2 AP on one? [−1 AP on two rolls a turn] (the doubling ones become ×4, as multipliers already add up)
3. **Cursed:** which Curse? [the player picks one Curse on the item; Strength 100 while equipped]
4. **Sealed Miasma:** "Prevents Curses on the Body Part it is Equipped to or on itself from being Triggered": which Curses count? [Curses placed on that body part, or on the item, can't activate (Forced Activations and their triggers)]
5. **Image Preservation:** body part changes "against the Wearer's will" [left as rule text, marked by hand: the sheet doesn't track who wanted a change]
6. **Magick Foci:** does the lowered tier change only the Mana cost, or the Spell's effect too? [the cost only: the Spell still works at its own tier] And "When not Equipped": only while they own a Foci that isn't equipped? [yes: an owner with no Foci equipped]
7. **Endow "scale with Level or Category"** (Apothecary, Talisman User, Otherworldly Entity): [the character's Level, or the Enemy Category (Lowly … Lord) for Enemies]
8. **Henshin A Go Go Baby! (Ideal):** the second form [a second item stored on the item, switched for 0 AP, keeping the Tsukumogami; two forms in all]
9. **Power Armor Upgrade:** part of this batch (phase 5), or later? [later: it's the Tech system, not a modification of an ordinary item]
