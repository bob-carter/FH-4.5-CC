# Rulebook claims the sheet doesn't apply

Written by every build from the claims ledger (build/test/claims.json), as of v0.7.278.0 (2026-12-23): 715 gaps. Terrain is out of scope for now. One line per reason; the number is how many rulebook claims (paragraphs, rows, bullets) it covers.

| Book | checked | built (untested) | gap |
|---|---|---|---|
| Base | 1112 | 0 | 137 |
| Items | 2572 | 0 | 95 |
| Body | 1823 | 0 | 110 |
| Soul | 1393 | 0 | 259 |
| Magic | 1771 | 0 | 79 |
| Physical | 802 | 0 | 17 |
| Curses | 666 | 0 | 18 |

"Checked": a rules check quotes the claim. "Built (untested)": implemented, but no check covers it yet; samples found many of these wrong, so they don't count as done.

## Base (137 claims)

- 129 · Terrain (optional GM rules: water, land, vegetation, artificial flooring and their Elemental and Characteristic interactions) isn't in the sheet (lines 3168, 3170, 3171, 3172 …)
- 1 · Action Order: main effect missing (lines 494)
- 1 · Swap (two Allies switching an Equipped Item) isn't built (claim check v49) (lines 980)
- 1 · Give puts the Item into the Ally's Inventory only; it can't be given Equipped (claim check v49) (lines 984)
- 1 · Swap: two Allies switching an Equipped Item, both spending AP, isn't built (the partial table: General Item Mechanics) (lines 988)
- 1 · Body Adornments and Over Adornments aren't Wearable Types on the sheet (clothing layers are Underwear, Outerwear, Overwear and Armor) (claim check v49) (lines 1016)
- 1 · The targeting order over all Five Wearable Types (Body Adornments and Over Adornments have no layer) (claim check v49) (lines 1018)
- 1 · Lactation: the Thermos has no record: it doesn't gather Milk (claim check v45) (lines 1625)
- 1 · Harm (Holy Version) inflicting Physical Status Effects (claim check v49) (lines 2261)

## Items (95 claims)

- 28 · Seal Shan: no behaviour (lines 5754, 5758, 5762, 5764 …)
- 9 · Tsukumogami: the Endow specifics for some Souls aren't built (Resonate, Ideal, Mastery and most Endow ones are, v0.5.17.0 / v0.5.20.0) (lines 8455, 8461, 8467, 8469 …)
- 8 · Special Ammo: Era (equip AP, how many fit, emptied on a rest) and its Trait or Elemental (the partial table) (lines 649, 655, 657, 658 …)
- 6 · Clothing: Taking an Opponent's Clothing isn't built (Take works on Items only), so the group's Take limits do nothing (the rule is read into the preset as noTake but unused) (claim check v47) (lines 1861, 2260, 2696, 3062 …)
- 6 · Musical Instrument: the Pitch (combined Instrument weight) and its improved versions aren't built; playing it improves the four dancer entries (lines 4436, 4438, 4440, 4442 …)
- 5 · Bridle: no behaviour (lines 7105, 7107, 7109, 7111 …)
- 3 · Gags: Autosuggestion, Command and Task aren't stopped when the one using them is gagged (claim check v45) (lines 7053, 7054, 7055)
- 3 · Voodoo Onahole: no behaviour (lines 7322, 7324, 7326)
- 2 · Earwear: Headphones keep Sensational Dancer's rhythm; Battle Dancer's +3 Leg AP, The Art of War's Dance Traits and Whirlwind Dance's all body parts aren't applied (voice system, v0.5.9.0) (lines 3878, 3890)
- 2 · Musical Instrument: the Pitch improvements aren't built (lines 4460, 4466)
- 2 · Tsukumogami: the Mastery specifics for some Souls aren't built (Resonate, Ideal, Mastery and most Endow ones are, v0.5.17.0 / v0.5.20.0) (lines 8393, 8435)
- 2 · Tsukumogami: the Gift specifics for some Souls aren't built (Resonate, Ideal, Mastery and most Endow ones are, v0.5.17.0 / v0.5.20.0) (lines 8511, 8513)
- 1 · Body Adornments and Over Adornments aren't Wearable Types on the sheet (claim check v49) (lines 70)
- 1 · The targeting order over all Five Wearable Types (no Body / Over Adornment layers) (claim check v49) (lines 72)
- 1 · Explosive Crash set off early by damage to its carrier: the carrier takes it; the blast on the other characters in its radius is by hand (a thrown one reaches them all) (lines 439)
- 1 · Rolled Gauze: HP recovered doubled on its body part (the partial table) (lines 554)
- 1 · Requires line not enforced: the requirement isn't a list of entries the sheet can check (build.js reads those into req): A Ranged Weapon To Use (lines 613)
- 1 · Only the Amount of EPD is chosen (the Power tiers); the Era and the Trait aren't (the Special Ammo row) (lines 615)
- 1 · Coat: the clothing catalogue (Coat and its kin) isn't modeled; a custom piece gets no immunities or Take limit (claim check v46) (lines 2819)
- 1 · Earwear: Earplugs don't negate Custom Acoustikinesis Audible Spells (claim check v31) (lines 3855)
- 1 · Enchanted Jewelry: the Mana in its own section below the Main Mana Meter, one line per Accessory (text sheet) (claim check v49) (lines 4157)
- 1 · Umbrella: only an Airborne status ended through fallDown (Flight, Vacuum Jump!) is kept; the Teleportation / Toss! / Jump! / Vacuum Jump! turn limits aren't built (lines 4543)
- 1 · Augmented Reality Visor: Scanner, and X-Ray's Double Damage to Armor CD, Shields and Wall, aren't built (v0.7.210.0) (lines 6354)
- 1 · Gags preventing Custom Acoustikinesis Spells (Custom Spells are by hand) (claim check v49) (lines 7048)
- 1 · short-line sample 2026-10-29: Gags don't prevent Triggered (only Metaphysical: Voice actions are blocked while gagged; Triggered is a Curse) (lines 7056)
- 1 · Max Penetration: Stage 5 belongs to Violate Rolls against the Strap-On Gag, which aren't built (the Strap-On Gag row); blocking Oral Penetration and Consumables is (lines 7089)
- 1 · Strap-On Dildo: no behaviour (lines 7218)
- 1 · Exotic Dildo: no behaviour (lines 7238)
- 1 · Ass Onahole: no behaviour (lines 7311)
- 1 · new in the Doc of 2026-11-21: this piece isn't built (rule text) (lines 8355)
- 1 · Power Armor: an Integrated Magic Trait's Mana Recovery going to the Special Gemstone (Gemstone Host) isn't built (lines 8765)

## Body (110 claims)

- 94 · Cryptoid Symbiont: main effect missing (lines 4889, 4891, 4893, 4900 …)
- 9 · Vore-ior: the stages, their Pleasure, Attack Disabled and the Stage 6 Defeat are applied (v0.7.187.0); the Escape Roll challenge, the full-stomach penalties and the release are not (lines 4862, 4868, 4870, 4872 …)
- 3 · Prehensile Tail: the Tail types' effects (Muscular +10 EPD, Thin / Milking Organ / Bouncy / Mesmerizing / Desirable +1 AP, Talented Physical and Spells) aren't built (labels only) (claim check v34) (lines 2941, 2953, 2955)
- 1 · Hyper Sensitive Body: the Upper Portion's places (claim check v50) (lines 97)
- 1 · Hyper Sensitive Body: the Lower Portion's places (claim check v50) (lines 98)
- 1 · White Projectile: on Wings, the extra Wing Evasion Roll and the Near limit aren't removed (note only) (note-only scan, 2026-10-29) (lines 2667)
- 1 · Modification Tentacle: the tier drop every second change (and losing Secondaries that need the old Main) is only noted (Body read claim by claim, 2026-10-29) (lines 5324)

## Soul (259 claims)

- 102 · Special Phenomenon Event Literalism Law (S.P.E.L.L) Creation: there is no custom-spell builder on the sheet (points, Spell Tier, Roll Types, Effects) (Soul read claim by claim, 2026-10-29) (lines 3812, 3816, 3820, 3824 …)
- 83 · The Art of War: there is no custom Physical Trait builder on the sheet (points, AP cost, Roll Types, Effects) (user ruling 2026-10-29: custom-creation entries count as gaps) (lines 4099, 4103, 4107, 4111 …)
- 41 · Dramatic Call: there is no Energized Action builder on the sheet (Call List, Extra Effects, Technique Name) (user ruling 2026-10-29: custom-creation entries count as gaps) (lines 4354, 4358, 4396, 4398 …)
- 9 · Transformative Mech Suit: built: the Mode track, Traits off in Compact, the Internal Battery (10 a roll / move, shutdown, Rest), Bind limits, C.O.C.B.L.O.C, the power source, Damage Negation. Not yet: battery recharge sources besides Resting, Gemstone Host / Battery Bitch power, Level Up MM, Mundane etc. casting, integrated Armor, the Height bonus ×2, preventing Armor Pieces (Tech system, v0.5.10.0) (lines 2956, 3025, 3029, 3030 …)
- 8 · Minion Recruitment: Minions are built from a category (AP by category, fixed HP / MM): buying their stats from the creator's SP / HP / Mana (TP, AP, BPD, dice size), the limit by the creator's TP and the 1 AP Summon / Store aren't applied (Soul read claim by claim, 2026-10-29) (lines 3472, 3474, 3478, 3484 …)
- 7 · Minion Recruitment: the Traits a Minion can't be given (Heroine Fallen, Heroic Brainwashing, Life Devour, Level Drain, Idealized Form, Vehement Traits) aren't enforced (claim check v34) (lines 3535, 3537, 3538, 3539 …)
- 1 · Prodigious Spellslinger: the Combo Spell boost isn't built (the report's boost list) (Soul read claim by claim, 2026-10-29) (lines 331)
- 1 · hand sample 2026-10-29: Tsukumogami Ideal: Resilience (Physical: +1 Physical Damage Negation, −1 Max Total ID) isn't built (the ledger filed it under Fundamental Force Imbalance) (lines 532)
- 1 · Talisman User: Talismans are a stock per Tier, not items Equipped to a Limb; combining them on one Limb to change the Spell Type for 1 AP isn't modelled (the Spell Type is picked on the roll) (claim check v27) (lines 2490)
- 1 · Talisman User: casting up to Four different Spells at Once isn't built; each cast is its own roll (claim check v27) (lines 2510)
- 1 · Talisman User: Heart Protection with a Barrier Talisman after a Failed Resistance Roll isn't built (Barrier Rolls are disabled for Talisman Users; the Mana Barrier version adds a Barrier Roll) (claim check v27) (lines 2590)
- 1 · Talisman User: Heart Protection with a Barrier Talisman isn't built, so neither is its Impregnation exception (claim check v27) (lines 2592)
- 1 · Talisman User: the Chastity Talisman's effects come from the Talisman User record, so a character without Talisman User can't wear one (claim check v27) (lines 2626)
- 1 · Explosive Crash: Item Proficiency (unaffected by their own Explosives; a Skill Issue's Explosive goes off after 1 Turn) is only text (the partial table) (lines 2715)
- 1 · Minion Recruitment: Items in a Minion's possession staying in its Inventory and inaccessible isn't built (claim check v34) (lines 3546)

## Magic (79 claims)

- 18 · Combo Spell: there is no Combo Spell builder on the sheet (user ruling 2026-10-29: custom-creation entries count as gaps) (Magic, Physical and Curses read claim by claim, 2026-10-29) (lines 598, 600, 602, 604 …)
- 15 · Doppelganger: no behaviour (lines 2598, 2600, 2601, 2602 …)
- 9 · Push & Pull: Pushing a Character Near another Character isn't built (Push only sends them Far from the Caster) (claim check v30) (lines 1192, 1194, 1196, 1197 …)
- 6 · Unseen Hand: its Damage as Physical augmented by Whirlwind Dance, Weapon Mastery, Full Force, Armor Piercing Blow, Reversal and Deflect isn't built (claim check v33) (lines 1063, 1064, 1065, 1066 …)
- 5 · Teleportation: Vertical Distance (made Airborne, Items and Characters falling at the end of the turn for Direct Damage and Knock Down, caught with the listed Traits; Apparel but Armor unharmed) isn't built (claim check v34) (lines 1614, 1615, 1616, 1617 …)
- 5 · Level Drain against Enemies (Max HP / Max Mana Loss by Category on a d2, the Character's Recovery, a Trait lost every second Drain) isn't built (claim check v33) (lines 4032, 4034, 4036, 4038 …)
- 3 · Divine Healer: the Vitakinesis improvements (Heal +20%, Slow Heal +5%, Revive half Max HP, Soothing Aura on Far, Necromancy's Undead and Avatar, Harm's Physical Status Effect, Overflowing Vitality ×3, Custom Spell points) aren't built (only Auto-Revive's Max HP) (claim check v35) (lines 3694, 3708, 3718)
- 3 · False Shapeshifter: the General, Upper and Lower Main Characteristics other than Form and Breast aren't offered (only their Secondaries) (claim check v33) (lines 4454, 4455, 4456)
- 3 · Requires line not enforced: the requirement isn't a list of entries the sheet can check (build.js reads those into req): Milk (lines 4593, 4618, 4636)
- 1 · Wordless Connection ignoring Shan: No Evil (Hearing) (claim check v50) (lines 967)
- 1 · Unseen Hand: the Sinful Lewd & Violate use (Far / Distant, Evasion allowed, Penetration Stage kept) isn't built (claim check v33) (lines 1088)
- 1 · Technokinesis: Virtual Illness as a Spell (Virus HP by Spell Tier) isn't built (claim check v32) (lines 1437)
- 1 · Exchange: Unresolved Physical Actions that need the Target Near don't continue to a Near character after the swap; they stay with their original target (claim check v28 sample) (lines 1637)
- 1 · Requires line not enforced: the requirement isn't a list of entries the sheet can check (build.js reads those into req): Weightless / Target Must Have Feather Weight (lines 2203)
- 1 · hand sample 2026-10-29: Ethereal on someone under Weightless adds to it instead of overriding it (Evasion +100 over Feather Weight, not +75) (lines 2213)
- 1 · Reverse Shadow Puppetry: main effect missing (lines 2417)
- 1 · Projection: Ronove: Dictate reaching Far and Distant Characters isn't built (the Seal of Ars Goetia's Ronove isn't built) (v0.7.208.0) (lines 3157)
- 1 · Stillness: preventing Sabnock: Strange Illness isn't built (claim check v35) (lines 3603)
- 1 · Requires line not enforced: the requirement isn't a list of entries the sheet can check (build.js reads those into req): Any Vitakinesis (lines 3690)
- 1 · Anima Imbued into Shields and Mana Barriers (and their rolls replaced with Resistance Rolls) (claim check v49) (lines 3730)
- 1 · Disenchant: undoing Berith: All That Glitters (Seal: Berith's gold transmutation isn't built) (claim check v52) (lines 4200)

## Physical (17 claims)

- 6 · Carry!: forcing an Opponent to ride (Sinful or higher, by Lift, Teleportation, Exchange, Hypnotic Suggestion, Honeyed Words or Stage 6 Penetration) and their getting off for 1 AP (not while Bound) aren't built (claim check v31) (lines 377, 378, 379, 380 …)
- 3 · Combo Craft: the Method of Use (Passive / Active combinations, which item's AP and Rolls) is by hand (claim check v30) (lines 1779, 1783, 1787)
- 1 · Requires line not enforced: the requirement isn't a list of entries the sheet can check (build.js reads those into req): Jump! & Legs (lines 323)
- 1 · short-line sample 2026-10-29: Scavenger: the Consumable effect roll is shown as a number; the table's effect (10: Attack) isn't looked up (lines 1465)
- 1 · short-line sample 2026-10-29: Scavenger: the Consumable effect roll is shown as a number; the table's effect (28: Pure Ventus) isn't looked up (lines 1501)
- 1 · short-line sample 2026-10-29: Scavenger: the Consumable effect roll is shown as a number; the table's effect (60: Weakness) isn't looked up (lines 1565)
- 1 · short-line sample 2026-10-29: Scavenger: the Pacification Equipment roll is shown as a number (d72); the table's item (72: Leather Bullwhip) isn't looked up (lines 1715)
- 1 · Combo Craft: the category chart isn't enforced; any two items can be combined (random sample of built claims, 2026-10-29) (lines 1821)
- 1 · Mouthful: Ronove: Dictate has no record (the Seal isn't built) (claim check v32) (lines 1856)
- 1 · Handyman: limited to Apparel, Ordinary, Pacification Equipment and Something (the Repair ability takes any damaged item) (claim check v52) (lines 1889)

## Curses (18 claims)

- 5 · Animalistic, Strange Sensitivity: its PP table isn't built (claim check v29) (lines 1122, 1124, 1126, 1128 …)
- 3 · Animalistic, Strange Sensitivity: the Non-Erotic places' Alternate Pleasure Results aren't built (only named) (claim check v29) (lines 1114, 1116, 1118)
- 1 · Requires line not enforced: the requirement isn't a list of entries the sheet can check (build.js reads those into req): Character To Be At 0 PP (lines 469)
- 1 · Faithful Companion's Companion sheet isn't built: the Characteristic itself isn't built yet, so its Improved Effect has nothing to improve (v0.7.197.0) (lines 647)
- 1 · S.P.E.L.L Creation's created Spells aren't built: the Characteristic itself isn't built yet, so its Improved Effect has nothing to improve (v0.7.197.0) (lines 655)
- 1 · The Art of War's Custom Physical Traits aren't built: the Characteristic itself isn't built yet, so its Improved Effect has nothing to improve (v0.7.197.0) (lines 657)
- 1 · Dramatic Call's Call List isn't built: the Characteristic itself isn't built yet, so its Improved Effect has nothing to improve (v0.7.197.0) (lines 659)
- 1 · hand sample 2026-10-29: Animalistic Animal Babble at 300–599 PP: the +2 AP for voice actions isn't applied (lines 1142)
- 1 · Animalistic: the +1 / +2 AP on voice actions at 100 / 300 PP isn't applied, and Triggered isn't affected at all (random sample of built claims, 2026-10-29) (lines 1167)
- 1 · short-line sample 2026-10-29: Inferiority: the sheet lowers the dice one tier; the rulebook's table sets the die by PP (0–49 d75, 50–99 d50, 100–299 d25, 300–599 d10) (lines 1281)
- 1 · Vibrancy: Secondary Characteristics that need the changed Main Characteristic being Lost isn't applied (lines 1469)
- 1 · Curse Sight: Doppelganger has no record, so there's nothing to see through (claim check v44) (lines 1666)
