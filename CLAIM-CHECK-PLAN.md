# Claim check plan (2026-11-24)

The third pass over the rulebook claims. The gap check (GAP-CHECK-PLAN.md) found what has no behaviour. This pass proves that what is marked **built** works, and does what the rulebook says.

## Where things stand

From the claims ledger (`build/test/claims.json`), 2026-11-24:

- **12,856 claims.** 3,438 are checked: a rules check quotes them and passes.
- **5,893 are built but untested.** They belong to 631 entries.
- **Failure rate:** the last three random samples of 20 claims each found 2 to 4 failures, and earlier samples found about 1 in 4.
- **No inert entries:** the with-and-without comparison (`tools/inert.js`, 2026-11-24) found no entry that is marked built but has no code at all. Three entries still fall back to "apply its effect from the rule text" (Reverse, Fling, Event Horizon), and some "by hand" notes are out of date.

## The method

### 1. Test entries, not claims
One test covers all of an entry's claims in one setup. Entries are tested in the order of `build/test/entry-queue.json`, which `node build/test/tools/queue.js` builds and refreshes:

| Tier | What | Entries |
|---|---|---|
| 1 | The log falls back to the rule text although the claims say built | 3 |
| 2 | Casting or using it only writes a log line in the generic script | 30 |
| 3 | It did nothing in the generic script, and nothing tests its built claims | 72 |
| 4 | The areas where samples failed most: Magic, Dedicated Warrior upgrades, requirement texts | 149 |
| 5 | Everything else, most untested claims first | 377 |

For each entry:
1. Read its rule text.
2. Test it on fresh characters in the sheet.
3. Pass: add a rules check quoting the text, so its claims become **checked**.
4. Fail: fix it and add the check, or mark the claim a **gap** with the reason (and the entry goes on the partial table).
5. Unclear: write a ruling question.
6. Mark the entry done in the queue with the version number.

### 2. Bulk-check a cheap group each version
Alongside the entries, each version takes one slice of the cheap groups:
- **Rows in partly checked tables (949):** extend the check that already covers some rows.
- **Numbers in prose (~150) and header lines (~85):** point the existing number check at them.
- **Name lists (~470):** by hand, a few owners at a time. They are written in different directions and under sub-entries, so no single check fits them.

### 3. A small random sample as the measure
Each version also tests **10 random built claims**, drawn with `tools/sample-built.js` and a new seed each time. The share that fails is the measure. When it drops to about 1 in 20 over three versions, the untested claims left are trusted enough to leave. After the queue, the work turns to building out the partial entries (below).

### 4. Ruling questions in batches
Unclear rule texts are collected while testing and asked once per version, at its end. Answers go to RULES-FOR-CLARIFICATION.md and into the rules checks (`rule-sources.json` `{r, d}`), as now.

## One version per 40 entries tested

Version 1 tested 20; from version 2 on, 40 (user 2026-11-24).

Each version contains:
- 40 entries from the queue, plus whatever fixes they needed.
- One bulk slice.
- The 10-claim sample.

Then one bump, one build, quick checks while working (`node build/test/claims.js`, the build's output, `MAX=1 node build/test/tools/pw.js runner rulesCheck`), **one full check**, diffs traced, goldens re-recorded in one job, one commit and the itch zip. The report after each version gives:
- The entries tested, and what failed and was fixed or recorded as a gap.
- The sample's failure count.
- The ruling questions.

At 40 entries a version, the 611 entries left after version 1 take about 16 more versions. Tiers 1 to 3 (105 entries) were finished in version 4.

## After every entry is checked: build out the partial entries

Once every queued entry has been tested, the next step (user 2026-11-24) is to build out the entries on the partial table (`build/test/report-notes.json`, `partial`: 79 rows on 2026-11-24, after version 7). Each row names what works and what is missing, and its missing piece is a gap claim in `claims.json` with the reason. For each one:
1. Build the missing piece.
2. Add a check quoting its claims (`quote-gen.js`). This turns the gap claims into checked ones.
3. Remove the row from the partial table and the gap entries from `claims.json`.

Small gaps found while checking are built in the version that finds them, or the next one. Version 6 built four from versions 3–5: Lucky, Comakinetic Generation, Idealized Form and Scavenger. Feature-sized ones wait for this step, starting with the claim check's own:
- Time Shift's Characteristic table and Items.
- Overflow.
- Singularity.
- Gravity Well's pull.
- Stop's delayed damage.
- Reverse Shadow Puppetry's costs.
- Per-part Reactions (Action Order).

## Version 1 (v0.7.84.0)

- **Out-of-date "by hand" notes:** audit and correct the 21 entries whose log prints one, including Glutton's, which v0.7.81.0 automated.
- **Tier 1:** Reverse, Fling, Event Horizon.
- **Tier 2:** the first 17 from the queue: Push & Pull, Replicate, Disenchant, Detox, Vore-ior, Item Flux, Exchange, Vestal, Sneak Peek Distraction, Toss!, Revive, Possession, Perfect Fit, Suckle, Mindless Fulfillment: Forceful Entry, Rewind, Living Item.
- **Bulk slice:** the Curse ↔ Trait and Righteous Blessing ↔ Trait pair tables (about 90 rows, one loop each).
- **Sample:** 10 random built claims.
- **Tools committed with it:** `tools/inert.js`, `tools/queue.js`, the harness's null-twin comparison.

## Version 2 (v0.7.85.0)

- **Rulings from version 1:** all three settled (2026-11-24); Sneak Peek Distraction is also refused after an Attack Roll that turn.
- **Entries (40):** the rest of tier 2 (Item Shift, Enhancement, Frizzled, Swift Form, One Spell Pony, Breathless Succession, Inter-Dimensional Storage, Fashionista, Material Alteration, Forge, Loom, Memorandum, Charm) and the first 27 of tier 3 (Multi-Breasted to Possessive Hold). Checks `cc2.*`.
- **Bulk slice:** every "Requires" line against the sheet's requirement locks (`bulk.requires`): 235 locks, each names only what its text lists; 40 Requires lines have no lock (conditions rather than entries: a Status Effect, a count of Traits, a Soul Fragment, Milk).
- **Sample:** 10 random built claims, 2 failed: Detachable's penalty table (fixed, `s2.detach`) and Explosive Cook (made no real Explosives; fixed, `s2.explosiveCook`).

## Version 3 (v0.7.86.0)

- **Ruling built first:** Multi-Headed's −10 per Head at 0 HP replaces the −20, the main Head included (`engine.js`; `cc2.multiHeaded` extended, `{r, d}` added).
- **Entries (40):** the next 40 of tier 3, Mindless Fulfillment: Piledrive to Rite. Checks `cc3.*` (37 checks; the three coats share one, Code Swap and Technokinesis share one). Fixed:
  - Cleave set every Head to 0 HP at once and never Defeated a Multi-Headed character. Now one Head per Severed, and Defeat once all are Severed (`cur.cleaved`).
  - Figuration had no effect. Now, at 300 PP or lower, the Genitals are "None", the Pussy, Clit, Womb, Cock and Balls Characteristics are switched off (`figOff`), and Futafication can't give a Cock. All of it comes back when Figuration ends.
  - Rite doubled the HP stat but not the body parts' Max HP. It now uses `hpX2`, and when it ends it recomputes, so the excess really goes.
  - Earwear: only one at a time (`equipBlock`), and it can't be targeted under a Helmet (`noAim`, as for Eyewear).
  - Scrubber Tentacle: it can't make Violate Rolls (`block`). Scrubber and Bloom Tentacles never get a Willing Ejaculation (`willingChance`).
  - Knotty Tentacle and Exotic Meat's Tying The Knot: an Ejaculation frees the Knot for that turn (`cur.knotFree`, the `ejac` hook). Still inside, it is back next turn.
  - Amorphous Blob: it can't change to Solid during Penetration (a `sync` that puts the State back).
  - Code Swap with Technokinesis: the in-battle Spell Version now costs Monumental Single-Target Mana (160, Utility Mage halves it).
  - Bountiful's Miracle Egg also removes Toxins (`flags.toxin`).
  - The "Requires Bleed / Concussed / Broken / Severed / Knock Down / Milk / a Weapon" lines are conditions, enforced where they are used. They are now quoted by their checks.
- **Bulk slice:** the Sensitivity charts (`bulk.sensCharts`): the General chart (9 rows), the Pussy chart (10) and the Cock / Forced Direct tables (5 + 5), with their failure bonuses. 29 rows, all right.
- **Sample:** seed 3307, 10 claims, 4 failed:
  - Material Alteration's weights weren't rounded down. Fixed (`s3.wood`).
  - Body Adornments: an inner layer could be put on under an equipped outer one. Fixed: `clothUnder`, on equipping only, with Armor left out (`s3.adornments`).
  - Milk Drink: opponents couldn't Nurse with an Oral Lewd Roll on the Nipples. Fixed (`struck`, `s3.milkDrink`).
  - Scavenger's Dubious Consumable can't be eaten or used up. Recorded as a gap, and Scavenger is on the partial table.
  - Passed: Trance Goggles' header, Awakened Power: Nipples, Gemstone Host's Incompatible list, Explosive Powder, Energy Blast's +2 per compatible entry, Lucky Magnificent (95 %).
- **Ruling questions** (RULES-FOR-CLARIFICATION.md, Open): Hold It In's "Damage", Lofty's Roll of 50, the Miracle Egg's list, Amorphous Blob's once-per-turn Reaction, Armor in the layer rule.
- **Not built, for later:** Technokinesis' Spell Versions of Gremlin, Virtual Illness, Nitro Charge and Energy Conserver. They are their own queue entries. Lofty's "Roll of 50" waits on the ruling.

## Version 4 (v0.7.87.0)

- **Rulings from version 3:** all five answered and built in v0.7.86.1 (Hold It In, Lofty, Amorphous Blob; Miracle Egg and Armor as built).
- **Entries (40):** the last 5 of tier 3 (Steadfast, Tribute, Chained, Liberated, Violove) and 35 of tier 4 (Baleful Transformation to Fabricated Threat). Checks `cc4.*`: 34 checks, with Rigged and Fixed sharing one. Overflow and Gravity Well are recorded as gaps. Elemental Resistance, Immunity and Absorption have no new check: their source lists wait on the open Elemental Resistance ruling. Fixed:
  - **Wall** never took Offensive Rolls by itself. Its record had two `always` blocks, and the second (Barrier Burst's `afterHit`) replaced the first (`autoReact`). They are merged. A scan of every record found no other duplicate keys.
  - **Harm** used `harmPct | 20` (bitwise), so Moderate dealt 60 %, Monumental 84 % and Magnificent 116 % of Max HP. It is now `||`.
  - **Silence** only blocked Metaphysical: Voice entries. The Silenced character is now immune to the 18 listed sound abilities (an `immune` list on the effect). They can't use those or the five "only Silence neutralizes" ones: `silenceBlock` in `metaBlock`, an `always.castBlock`, and item Use.
  - **Time Shift:** Undead were immune both ways. They are now immune only Forwards, and an equipped Artifact of Power protects (`timeShiftImmune`).
  - **Shadow Puppetry:** the Shadow now gets 1–5 AP by Spell Tier (`cur.shadowAP`, set at the start of each of its turns).
  - **Tribute:** an ally's healing over time (Slow Heal and the like) now triggers it (`fxTurnStart`). "Gift an Item" has no action in the sheet, so it stays by hand.
- **Gaps recorded** (claims.json; all five are on the partial table):
  - Time Shift: the Characteristic changes Backwards / Forwards, and Aging Items.
  - Overflow: nothing doubles.
  - Lucky: the guaranteed Status Effect, and the top 20 % / bottom 20 % cancel.
  - Gravity Well: the pull to its Position.
  - Stop: holding back Damage and Effects until it ends.
- **Quotes:** short rows are quoted alone when unique in the book. Otherwise they are anchored on another tested claim of the same section. Each check covers exactly the claims it tests (`node build/test/tools/quote-gen.js build/test <map.json>`; version 4's map is `tools/quote-map-v4.json`). An earlier anchoring on "Active | …" header lines had matched other spells' tables; it was caught and redone.
- **Bulk slice:** the Release table (`bulk.release`): Evasion Bonus by Limbs (1–4, +5 Limbs) and by Penetration Stage (1–5). 10 rows, all right.
- **Sample:** seed 4421, 10 claims, 2 failed:
  - Saintly Aura: Blessing Strength had no cap at all. It is now 100, or 200 with Saintly Aura (`blessCap`, `s4.saintly`).
  - Action Order: a Reaction to an Action against several Body Parts is always one Roll. Recorded as a gap.
  - Passed: Skimpy, Starry → Jaded, Handicapped's leg incompatibilities (enforced from the other entries' lists), Apothecary's repeated effects, Otherworldly Entity's stats, Polarity Charge with Lead Weight, Revive, Fashion Coordinator (Slutty).
- **Ruling questions:** Time Shift and Immortal (Immune), and Stop and the Obedience Collar (not affected). Both were confirmed as built on 2026-11-24.

## Version 5 (v0.7.88.0)

- **Rulings from version 4:** both confirmed as built (Immortal is Immune to Time Shift; Stop doesn't affect the Obedience Collar).
- **Entries (40):** Black Box to Anti-Magic (tier 4). Checks `cc5.*`: 33 checks, with Accelerate / Haste / Decelerate / Slow sharing one and the two Supercharged entries sharing one. Quote maps are in `tools/quote-map-v5*.json`. Fixed:
  - **Portal Creation:** the "too slow" check had been swallowed into a `//` comment on the line before, so every Portal redirected. Now an Offensive Roll Equal to or above the two Portal Rolls still lands.
  - **Slow** had no record. It now halves Offensive and Evasion and the AP, and overrides Accelerate and Decelerate. Haste and Slow cancel each other.
  - **Squeeze** had no cost; it is now 1 AP.
  - **Weightless and Invisibility** were missing "freely Change Position while Threatened or Surrounded" (`freeMove`).
  - **Sonic Boom** was still changed by Smoke Bomb, Stealth and Invisibility. A new `spellForm.seesAll` makes `fxDiceVs` skip them.
  - **Virgin Hope with Herbivore:** only Violate Rolls force an Ejaculation now (`violateEjacOnly`).
  - **Decelerate / Slow:** with every Opponent in the Group under one of them, the Allies move freely (`slowedFree`, positions.js).
  - **Silence** (from version 4): a Voice ability in a Magical Bond ignores it (Wordless Connection).
- **Gaps recorded** (all four on the partial table):
  - Singularity: the delays.
  - Reverse Shadow Puppetry: the Shadow's AP / Mana / Roll Strength and its two conditions.
  - Comakinetic Generation: disabling the longer-hair Secondaries.
  - Idealized Form: what persists after the reset.
- **Bulk slice:** the Combat Spell Tiers tables (`bulk.spellTiers`): damage, the three Penalties and the MM Bonus. 16 rows against `PK_TIERS`, all right.
- **Sample:** seed 5527, 10 claims, 3 failed, all fixed:
  - Attack Order had no Direct / Participate modes, no same-target bonus and Near allies only. Rebuilt (`s5.attackOrder`). The rows recorded as gaps for it before are now checked. Hand-sample check s38 was updated: Direct leaves the initiator out.
  - Forced Direct: a failure didn't raise the Willing chance (`s5.forcedDirect`). A Willing Ejaculation now resets the bonus too.
  - Holy Virgin Hope: the bonus only ended on a Long Rest. It now ends on any Rest or a lost Virginity (`s5.virginHopeHoly`).
  - Passed: Vassago (Truth Seeker), Profane Soul Suppression, Teensy Nub, Holy's Sacratus, Counter Barrier, Slow Breathing, Triggered's Forced Activation.
- **Ruling question:** Sweet Suffocation's Sensitivity Roll comes at the end of the turn (answered 2026-11-24, built in v0.7.88.1).
- **Not tested:** Supercharged's "wearing anything over it" roll; three "Requires" lines (Disarming Smile, Empty Cup, Kegel Expert) that have no unique anchor in their sections.

## Version 6 (v0.7.89.0)

- **Ruling from version 5:** Sweet Suffocation's roll at the end of the turn, built in v0.7.88.1 (new REG slot `turnEnd`).
- **Small gaps built first** (checks `g6.*`, map `tools/quote-map-v6-gaps.json`):
  - Lucky: a Lucky success guarantees its Status Effect (`cur.luckyHit` → `statusSure`).
  - Comakinetic Generation: the longer-hair Secondaries are switched off (`hairOff`), not removed.
  - Idealized Form: a "Become Idealized" ability resets to Level 1 and keeps the Level Up stats and Sacrifice Exchange losses (`lvl.ideal`).
  - Scavenger: a Dubious Consumable is eaten for 1 AP, lasts its d5 turns and is used up (a new `use.avail` on Something of Note).
  - Still gaps: Lucky's top / bottom 20 % cancel, Idealized Form's Characteristic bonuses, force-feeding a Dubious Consumable.
- **Entries (40):** Static Burst to Reinforced Protection. Checks `cc6.*` (27 checks; map `tools/quote-map-v6.json`). Fixed:
  - Auto-Revive could trigger again in the same battle after a recast (`cur.revived`).
  - Static Burst's −10 now applies to All Rolls (`ALL`).
  - Portal Slice now pays its two Barrier Rolls and skips Sharpshooter. Its Lasting Damage (`cur.lasting`) isn't restored by Rests.
  - Tri Elemental Mastery, Arc-en-Ciel, Yin Yang Mastery and True Elemental Mastery had no requirement. They now have `elem3` / `elem6` locks (`elemOwned`) and the named pairs.
  - Left untested, as built: Unseen Danger, Dense Mix, Incorporeal's Unseen Hand row, Shift Phase, Separate, and a few second lines (Levitation / Flight override, Advanced Puppetry, Don't Feel A Thing's delayed effects, Ego Swap's Animakinesis line, Creampuff's imbued Milk).
- **Bulk slice:** Experience Points & Level Up (`bulk.levelUp`): the four upgrades and the EP by Enemy Category, 10 rows, all right. The Level-difference EP rows exist only as the Award picker's options, so they are left out.
- **Sample:** seed 6619, 10 claims, 2 failed, both fixed:
  - Chronic Wound only stopped heals over time. All HP recovery now goes through `blessedF("Loved Existence")`, which returns 0 under `noHeal`. A removed Bleed comes back while it lasts (`s6.chronic`).
  - Tsukumogami was offered on clothing (`s6.tsuku`).
  - Passed: Villain Heroine-dice option, Bodysack halves, Sticks & Stones, Magically Trained, Shinobi traps, Holy Justice Enforcer, Trick Riding, Gaze.
- **Ruling questions:** none.

## Version 7 (v0.7.90.0)

- **Entries (40):** Polarity Charge to Dedicated Warrior (the last of tier 4, the first of tier 5). Checks `cc7.*` (38 checks; Chronic Wound was already checked by `s6.chronic`). Maps `tools/quote-map-v7*.json`. Fixed:
  - **Highlight** only ended Invisibility and Stealth at the moment it was cast. While it lasts (`flags.lit`, `litAll`), Smoke Bombs, Bael's True Invisibility, Stealth and Invisibility do nothing, and traps are ignored. Targeting a Devious Trap before it activates has no action in the sheet (traps aren't targets); the claim is quoted anyway, as Tribute's gift was in version 4.
  - **Twilight:** the Shadow got a copy of the Caster's Mana. It now spends the Caster's (`cur.manaFrom`, `manaPayer` in more.js).
  - **"Can only be Cast with Anima" and "Requires an Equipped Soul Fragment"** were checked only by Living Item. `soulReqBlock` (reg/shared.js) now refuses them for every Spell whose header says so: Soul Rend, Intertwined Stars, Ego Swap, Locked Potential, Animate Object, Ideal Self. Ideal Self on an Ally needs a Soul Fragment from them; Animate Object needs a Tsukumogami Item.
  - **Soul Rend** only printed "disable it by hand". The caster now picks the Soul Characteristic (a prompt), it is switched off, and the caster gains its Soul Fragment.
  - **Clot** prevented Bleed but didn't remove one already there.
  - **Shining Spirit:** a blocked Special Status Effect still broke Sustained Spells (the immunity check came after `sustainBreak`).
  - **Final Rites:** the Sustained Spells cast with it now end when the Defeat is undone (`cur.finalRites`).
  - **Gemstone Encrustment** offered every item (Consumables too) and couldn't Transfer. It now lists the eligible kinds and can move a Gemstone, with its Mana, to another item.
  - **White Armoury:** the Milk weapon kept the default damage. Weapons now get EPD = MJ ÷ 2 and Shields OD = MJ ÷ 2, both Light and Equipped; a Dropped one is destroyed.
  - **Energy Blast** counted Power Bomb without Whirlwind Dance.
  - **Cybernetics:** the immunity to Mana Burn, Flushed, Brittle, Frigid, Chilled and Petrified on a Cybernetic part was only a note (`CY_ELEM_IMM`, encounter.js `elemStatus`).
- **Partial table: five rows added** (all with gap claims in `claims.json`):
  - Soul Rend (it had gaps but no row): the Koinos Kosmos leftovers, Absorbing a Fragment, Recovering the Soul.
  - Animate Object: several Items with one Dense cast.
  - White Armoury: remote control at Far / Distant.
  - Dedicated Warrior: MM and MR staying static through the seven listed changes.
  - General Item Mechanics: Swap (from the sample).
- **Bulk slice:** the Shock Collar table (`bulk.shockCollar`): every Body Part at every Power, 21 results, all right. The Ass row and the Fulgur resistance rows stay gaps: Shock Collar reads Elemental Immunity and Absorption as `x === 0` / `absorb`, but those records return `up: "neg"` / `up: "abs"`; this waits on the open Elemental Resistance ruling.
- **Sample:** seed 7723, 10 claims, **8 failed**, all fixed (`s7.*`):
  - Pregnancy's Leaky Teats did nothing: from Stage 4 the Breasts Lactate; Stage 5 doubles and after birth triples the Milk and Mana lost (`lactSpray`).
  - Place (and Give, and Take from an Opponent whose Evasion is Disabled) had no action. The Positions card's take section now has all three (take.js `handAct`); Hidden Items cost double to Take. Swap is a gap.
  - Gags: "Must Target the Head" and "Only One Gag" weren't enforced (`gagBlock2`).
  - Dangerous Claws: Clawed Feet blocked only Footwear. Socks, Roller Skates and Jet Boots are blocked now too, unless Retractable (`clawFeetBlock`).
  - Dedicated Warrior didn't double Regeneration's HP.
  - Early Sacrifice Exchange (and Horny, Beast Tongue, Multi-Armed, Multi-Tentacled, Battle Dancer, Chosen Discipline) were incompatible with every Multi-Tailed; only Multi-Tailed: Immediate is. Six gap claims under Multi-Tailed's Immediate list are now checked.
  - Cast By Material counted an undamaged item's ID as 0 (`itemIdNow`).
  - Chi Block had no Arm, Tail, Long Tongue or Tentacle points (`flags.chiPart`, a `block`).
  - Passed: Femininity Symbol's forced Orgasm, Parry with Stealth / at range.
  - One older check changed: `item.pe.offer` Grappled the Left Arm to Gag someone; it now Grapples the Head.
- **Ruling questions:** none.
- **Left untested, as built:** Righteous's "without spending TP", Cybernetics' removal by the Shapeshifters, its repair list and Long Rest Mods, the Cross's banishing and Seal immunity, Dedicated Warrior's per-Trait additions list.

## Version 8 (v0.7.91.0)

- **Entries (40):** Animal Ears to Brace Yourself (tier 5). Checks `cc8.*` (37 checks; Animalistic's thresholds and tables are left untested). Maps `tools/quote-map-v8*.json`. Fixed:
  - **Animal Ears:** the loud-noise penalty was only a hand toggle. Targeted by an AOE or Dense Combat Spell, Sonic Boom, High-Pitched Shriek, Flashbang, Explosives, Rune Trap or Egg Nuke, they now take −10 to All Rolls on their next turn (−100 with Blind Savant), not stacked (a `targeted` hook).
  - **Modification Tentacle:** the Cock gave −2 Evasion (the Balls row). It now gives +2 Cock Sensitivity, and an aimed Hips or Balls gives −2 Evasion.
  - **Immortal:** a Knocked Unconscious Immortal didn't count as Defeated (`defeatAt`).
  - **Bell Collar** only ended Stealth and Invisibility. It now also disables Smoke Bomb, Void and False Doll on the wearer, the wearer's Stalker Tentacle hidden Grapple, and Bael's True Invisibility (`bellOn`).
- **Partial table:** no rows added.
- **Bulk slice:** Power Inverter's inverted Vitality table (`bulk.invVitality`): 5 rows, all right.
- **Sample:** seed 8831, 10 claims, 2 failed, both fixed (`s8.*`):
  - Socks could be targeted under Footwear or a Lower Leg Armor Piece (`noAim`).
  - Holy's One-Man Army doubled Direct Damage on Hordes but not True Damage (`trueApply`).
  - Passed: Pregnancy's Increased Flow, the Pinafore preset, Extreme Endurance, Armless, Immortal and Cleave, Cast From Body, Burdened Blow, Womanhood's cost table.
- **Ruling question** (RULES-FOR-CLARIFICATION.md, Open): Serpentine Creature's Snake Body: its own text gives it 40 HP as the Default, but the Base Default HP section (ruling 2026-11-21) starts the Extra Parts, Snake Body included, at 1 HP. Answered 2026-11-24: 40 HP; built in v0.7.91.1.
- **Left untested, as built:** Animal Ears with Blind Savant at range, Shield Bearer's OD and Negation details, Super Mode's MR and SD, Popularity Contest's Shield and Barrier dice, Item Proficiency's other categories, Scavenger's weights, Milk Rifle's OD column, Toxicology's uses and self-poisoning, Wondrous Wings' fall, Serpentine's Lewd and Penetration coil, Clothing Powered's table, Animalistic.

## Version 9 (v0.7.92.0)

- **Ruling from version 8:** the Snake Body starts at its 40 HP Default (built in v0.7.91.1).
- **Entries (40):** Virtual Illness to Receptacle (tier 5). Checks `cc9.*` (31 checks; Off With Their Head, Ascension, Overflowing Confidence and Headless are left untested). Maps `tools/quote-map-v9*.json`. Fixed:
  - **Henshin A Go Go Baby!:** the Unpowered State could still cast Spells and make Barrier Rolls. It now can't until they Transform (a `block`).
  - **Receptacle** only reset on Semen; intaking Milk resets it too (a `milk` hook).
  - **Socks** weren't blocked by Padded Paws.
  - **Trance Goggles:** "Only One on the Head" wasn't enforced (placing or equipping).
  - **Steel Chains** with Evasion Disabled now Restrain All Limbs (Tails, Tentacles, Wings, a Snake Body), not just Arms and Legs like Rope.
  - **Vacuum Jump!:** "freely Change Position while Threatened or Surrounded" was missing.
- **Partial table:** no rows added; two rows extended (below).
- **Bulk slice:** Vibrancy's body-change table, its two unchecked rows (Breast, Hips): right.
- **Sample:** seed 9941, 10 claims, 3 failed:
  - Fetish Fuel's Fetish didn't end with the battle (fixed, `s9.fetish`).
  - Scavenger's Junk effects (Viscous, Horribly Smelly, Unnecessarily Big, Cursed, Jagged) aren't applied: recorded as a gap; the Scavenger row now names them.
  - Pills & Injectables: Ivermectin's Parasitization (there's no Parasitization in the sheet): recorded as a gap; the Pills & Injectables row now names it.
  - Passed: the Main Stats header, Enhanced Armory's eligible items, Stoic Resolve, Detachable's Strong Impact, Holy's Unsullied Body, Draconic Spirit's Hubris, A Little Beastly's Animal Whisper.
- **Ruling questions:** none.
- **Left untested, as built:** Pressure Tank's OD column, Divide & Conquer's Duplicate limit and AP rule, Henshin's States and Items, Slam!'s smash, Headless' list, Legless' other lines, Pin Down's damage push-off, Think Fast's Combat Pragmatist and Far Allies, Multipartite's damage by Tech, Afterimage's single-target decoy, Chastity Device's Exposed requirement.

## Version 10 (v0.7.93.0)

- **Entries (40):** Siphoning to Bite Down (tier 5). Checks `cc10.*` (39 checks; Composure has none, its three lines are gaps). Maps `tools/quote-map-v10*.json`. Fixed:
  - **Egg Nuke:** the explosion hit only body parts, always AOE. It now hits the equipped Items of those caught as well, and Delayed beyond 4 Turns it is Omni (everyone else in the battle).
  - **Blindfold:** "Only One Blindfold on the Head" wasn't enforced (the Trance Goggles check in `bwHeadBlock` now covers it).
  - **Masochist / Sadist:** "Can be used to Activate White Projectile for 0 AP" was missing. Their Willing Ejaculation prompt now gives a one-turn `wpFree` effect, and White Projectile's AP cost is a getter that reads it (`wpFreeGrant`, reg/body-s-w.js).
- **Partial table: three rows added:**
  - **Come Get Some:** Opponents ignoring the taunt by spending 1 AP.
  - **Composure:** the automatic 1 Result at Negative PP, Negative PP turned Positive when Disabled, Negative PP counting as 0 PP (only the −1000 floor is built).
  - **Skirts:** "Cannot be Taken unless the Hips CD is Zero": the sheet has no Taking of Clothing at all (Shirts' line is the same and still marked built).
- **Bulk slice:** the Default HP table (200 HP: Head 20, Main Body 100, each Arm and Leg 20), `bulk.defaultHP`: right.
- **Sample:** seed 10051, 10 claims, 3 failed:
  - Gremlin's Dedicated Warrior upgrade (~Tech Savvy~: an Instruction up to 10 above the Roll) was missing (fixed, `s10.gremlin`).
  - Barrier Talismans' Shatter Resistant (a single Minor Talisman blocks Any Offensive Roll, once per turn) was missing (fixed, `s10.shatterTal`).
  - Skirts can't be Taken unless the Hips CD is Zero: recorded as a gap (the Skirts row).
  - Passed: the Damage Modifiers example (HP Damage Negation dice add up, the Shield's stays apart), Cybernetics' Item Integration, Spiral Pupils' sight rule, Extra Tight Pussy, Heart Knight's halved damage, Alert, Sacred Ground.
- **Ruling question (Open):** does White Projectile activated through Masochist / Sadist still need its 100 PP? Assumed yes: only the AP is waived.
- **Full check:** goldens 2441 / 2441, rules 976 / 976, files 71 / 71; interactions 24 / 26 and tables 2 differences, all from this version's fixes (the Curse Egg's new `omni` field and log line in "turn start" and "blessing buttons"; White Projectile's cost and the Talisman reaction in the tables). No goldens to re-record.
- **Left untested, as built:** Egg Nuke's Explosive Categorization, Spiral Pupils' Hypnagogic Tone and Hibernate rows, Magic Null's "does not give immunity" line, Extra Storage's and Blindfold's header lines, Triggered's description, Beaming Gaze's "BPD not applied", Beast Tongue's Metal Twister row.

## Version 11 (v0.7.94.0)

- **Entries (40):** Vacuum Sealed to Rebellious Brat (tier 5). Checks `cc11.*` (38 checks; Mundane and Concealed Surprise have none). Maps `tools/quote-map-v11*.json`. Fixed:
  - **Sharp Fangs:** "Automatically grants Bite Down" was missing. Bite Down's reaction now has `has: Bite Down or Sharp Fangs`.
  - **Inner Confidence:** the count was capped at ±20 (±100 Resistance); the rule has no cap (the slider now runs −99 to 99).
  - **Unsullied Body:** Milk on their Exposed Body was nullified for free. It now costs 5 Continence Strength, as Semen does.
  - **Scarf:** "Only One Scarf on the Main Body" wasn't enforced (an `equipBlock`).
  - **Adoptive Muscle Memory:** offered Traits whose prerequisites they don't meet (`copyTraitOptions` checks `reqUnmet`).
- **Partial table: one row added:** **Adoptive Muscle Memory**: only Traits that have been used at least Once.
- **Bulk slice:** the Profane / Sanctified Main Stats rows not checked yet (Unwanted Pleasure, Pressing Burden, Controlled Feeling, Uplifting Burden), `bulk.mainStatsMods`: right.
- **Sample:** seed 11161, 10 claims, 3 failed:
  - Enemy Territory's 8 (Prepared Enemies, +20 for the battle) was only a log line (fixed, `s11.prepared`: the Enemies get a battle-long effect).
  - Multi-Tailed's "Only the Effects of Fluffy, Silky, and Healthy Stack" was missing (fixed, `s11.multiTail`: each extra Tail adds the Prehensile Tail type's bonus again).
  - Consumable Connoisseur's Lasting Effect durations: recorded as a gap on the existing Consumable Connoisseur row.
  - Passed: Trance Goggles' and Hyperspermia's descriptions, Talisman Sustained Spells (3 turns, +3 doubled), Style Is Substance's trends, Wall's Barrier Refund, Reversal, Alt-Ego.
- **Ruling question (Open):** are Multi-Tailed's extra Tails all of Prehensile Tail's type? Assumed yes.
- **Full check:** goldens 2441 / 2441, interactions 26 / 26, rules 1017 / 1017, files 71 / 71; tables 1 difference (Bite Down's reaction, now with its Sharp Fangs `has`). No goldens to re-record.
- **Left untested, as built:** Gemstone Host's "cannot be Removed or Taken", Mundane's Artifact of Power lines, Concealed Surprise, Consumable Connoisseur's "removed once eaten", Mirror's directly targeted Spells, Tape's taped Vibrator, Hardening Glue's Escape, Mating Bond's protection, Milk Drink's amounts.

## Version 12 (v0.7.95.0)

- **Entries (40):** Fatal Obsession to On Your Knees For Your Queen (tier 5). Checks `cc12.*` (40). Maps `tools/quote-map-v12*.json`. Most were Characteristics: their description lines are checked through the signs of their own contributions, Blank Slate through "<Main> ignored" (`fl.blank`), "any Secondary" through `reqUnmet` (`fl.anySec`). "Standard" in the queue dumped Base's Item stat lines (Weight). Fixed:
  - **Fatal Obsession:** only Lewd / Violate from others was ignored. Now a Chained character's actions against anyone but whoever Chained them are refused (`actGate`), and Curses others set off are ignored (new slot `curseIgnore`, read by `curseAct` in bc.js).
  - **Lipstick Marking:** removing the Marks was free. Lipstick Marks carry `rmAP: 1`, and `ACT.rmTemp` charges an effect's `rmAP` during battle (refused without the AP).
  - **Unnerving Stare (and the other gazes):** "Both Characters must be able to see each other" wasn't enforced. `gazeOk` also needs neither to be `sightless` (Blindfold) and neither hidden from the other.
- **Partial table:** no rows added.
- **Bulk slice:** the Milk Rifle's Weight table, `bulk.milkRifle`. The Max MJ Limit was right, but the OD column (5 to 160) and the Weight itself weren't built ("Weight: Varies" counted as 0). Now an item record's `item.byWeight(o)` gives `[weight, od]` to `itemProps`, and the Milk Rifle reads its chosen Weight.
- **Sample:** seed 12271, 10 claims, 2 failed, both fixed:
  - Empyreal Plane with Holy, "Lasts 2 Turns": only Eternal and Absolute got the second turn. Omniscience, Omnilock, All-Mighty and Everlasting now do too, and Everlasting is an effect (`freeMana`, read by `manaAdj`), so it covers every Spell while it lasts, not just the first (`s12.empyreal`).
  - Gemstone Host, 0 OD: a Devil's Blessing hit to 0 OD kept its Mana (only the Power Core lost it). Fixed (`s12.gemMana`).
  - Passed: Attack reduces HP and ID, Tempest's immune list, the Slutty Style, Extra Quiet's requirement, Demonic's Sacratus and Curse Rolls, Shiny Scales: Heat Lover absorbing with Elemental Absorption, Scavenger's 24, Lesser Key's demon row.
- **Ruling questions:** none.
- **Full check:** interactions 26 / 26, tables identical, rules 1060 / 1060, files 71 / 71. Goldens 2439 / 2441: the two Lipstick Marking scenarios, whose only change is the new `rmAP` field. Both re-recorded in one job.
- **Left untested, as built:** Sensational Dancer's "rhythm broken" line (already a gap), Focused Release's Sensitivity bonus under Dedicated Warrior (it adds 5 per AP, not 10), Pressure Tank's "Weight: Varies" (it has the same 0-Weight problem the Milk Rifle had).

## Version 13 (v0.7.96.0)

- **Entries (40):** Begging For Attention to Sticky Fingers (tier 5). Checks `cc13.*` (39; the "Colossal Stones" line has none, it is a gap). Maps `tools/quote-map-v13*.json`. Fixed:
  - **Dangerous Claws:** Bleed and Severed were offered with a Weapon too. Only Unequipped Physical Attacks get them now (`physStatus` skips a `roll.weapon`).
- **Partial table: one row added:** **Modification Tentacle**: the queue's "Colossal Stones" line (Body 5498, "Incapable of Ejaculation or making Violate Rolls") is the end of the Modification Tentacle chart under Tentacle Abomination. The chart's tier drops are by hand, so this isn't built. Recorded as a gap.
- **Bulk slice:** the Flavor of the Moment table (Style Is Substance's 16 trends, each a Clothing Style), `bulk.flavor16`: right.
- **Sample:** seed 13381, 10 claims, 3 failed, all fixed:
  - Items are repaired "only during a Successful Short Rest or Long Rest": the Repair ability (Blacksmith, Handyman, Tinker) worked any time outside battle. Now a rest opens it (`cur.repaired`) and the next battle closes it (`s13.repairRest`).
  - Codependency's "Attack Order | Double Bonuses": an Attack Order from someone else wasn't doubled (only Codependency as the giver doubled). Fixed in Attack Order's record (`s13.codepAO`).
  - Embiggen: "they will lose Any Excess HP or Mana": the Mana above the Max was kept. A new `cur.bigMM` marks it; an `always.sync` caps the Mana once Embiggen is gone (`s13.embiggenMM`).
  - Passed: Hardening Glue destroyed on a successful Escape, the Pacification Equipment intro, Codependency's doubled grants, a shattered Mana Barrier, Breath's Elemental imbues, Swagger, Lesser Key's demon row.
- **Ruling questions:** none.
- **Full check:** interactions 26 / 26, rules 1103 / 1103, files 71 / 71. Tables: 4 differences, all the Repair ability's new rest condition (Repair, Blacksmith, Handyman, Tinker). Goldens 2439 / 2441: the two Embiggen scenarios (the new `bigMM` field, and in one the Mana capped once Embiggen ends). Both re-recorded in one job.
- **Left untested, as built:** Apothecary's Vials (a tracker: their 1 OD has no effect), Shinobi No Jutsu's "can't be Targeted while on their person", Focused Release's Sensitivity bonus under Dedicated Warrior, Femininity / Masculinity Symbol's 20 PP rate (from the table, not quoted).

## Version 14 (v0.7.97.0)

- **Entries (40):** Reverse Pickpocketing to Banner (tier 5). Checks `cc14.*` (37; Demolition Delight had nothing untested, Right To Bear Legs' and Special Ammo's lines are gaps). Maps `tools/quote-map-v14*.json`. Fixed:
  - **Proper Cleaning:** Repair fully restored after any rest. Now only after a Long Rest (`cur.repaired._long`), and it also restores the Artificial Body: a Repair option "Artificial Body" puts the Cybernetic parts (every part with Metallic Frame) back to full HP (`artBodyLost`, reg/physical.js).
  - **Gourmet Chef:** only a label on Brown Bagger. A Consumable now has a second Effect (`fx2`, `sign2`, `fxArg2`) when the eater has Gourmet Chef or it is ticked "Made by a Gourmet Chef" (`consTwo`, `consSecond`, reg/item-expendables.js).
  - **Trick Shot:** offered on any Attack. Now only on an Attack that spends Ammo: a Ranged Weapon with Ammo Run's Ammo or loaded Special Ammo (`trickAmmo`). `dw.rulings` now gives its Trick Shot a ranged weapon and Ammo.
  - **Mask, Eyewear, Hat, Cape:** "Only One … at a time" wasn't enforced (`equipBlock`s, as Scarf and Tie).
  - **Gloves:** "Only One Glove per Arm" and "not with Lower Arm Armor" weren't enforced (an `equipBlock`).
  - **Fake Nails:** "Cannot be Dropped, Taken, or Given" wasn't enforced. A new item flag `fixed` is read by `takeBlock` (take.js), and Sticky Fingers can't steal what `takeBlock` refuses.
- **Partial table: one row added:** **Right To Bear Legs**: "Even Wearable Items can be Held" (held Items in the Legs work).
- **Special Ammo:** its "choose the EPD, Era and Trait" line is now a gap, on the existing Special Ammo row (only the EPD is chosen).
- **Bulk slice:** Special Ammo's Power table (Added Damage +2 … +32, Weight 0.25 … 4), `bulk.ammoPower`: right.
- **Sample:** seed 14491, 10 claims, 3 failed:
  - Rad Wheels' "+1 AP for Movement" (Roller Skates, Skateboard, Kick Scooter) was missing (fixed, `s14.radWheels`: while one is in use, their first change of Position each turn costs 1 AP less, `wheelMove`, `cur.wheelTurn`).
  - Creampuff's "Can use Elemental Imbued Milk": nothing tracks Milk Imbued with the Suckled character's Elementals. Recorded as gaps (Suckle, Creampuff and White Armoury's lines) and a partial row: **Suckle**.
  - Mouthful's "If willing, Wearable Items can be Held": recorded as a gap and a partial row: **Mouthful** (the same missing piece as Right To Bear Legs).
  - Passed: the d50 Bottom Twenty Percent (1 ~ 10), Enchanted Jewelry's two ways to store Mana, Perverted Thoughts, Cybernetics' Coordination (−5 per extra Arm, +3 back per Cybernetic one), Dedicated Warrior's Dressed For The Occasion, Demonic's Pitiable, Info Seducer's double damage.
- **Ruling questions (Open):** what holding a Wearable Item does (Right To Bear Legs, Mouthful); whose Consumables count for Gourmet Chef; the Artificial Body's "ID" for Proper Cleaning; how Rad Wheels' +1 AP for Movement is used. Assumed answers in RULES-FOR-CLARIFICATION.md.
- **Full check:** goldens 2441 / 2441, interactions 26 / 26, rules 1142 / 1142, files 71 / 71. Tables: 4 differences, all the shared Repair ability (Repair, Blacksmith, Handyman, Tinker: Proper Cleaning's Long Rest and Artificial Body). No goldens to re-record.
- **Left untested, as built:** Info Seducer's Demonic boost ("Double Damage and Rolls": the record gives the same ×2 and no roll bonus), Weapon User's "All Weapons can interrupt Penetration" (the generic interrupt, not weapon-specific), Fragrant Mixture's Nosey Snout and Ars Goetia lines (already gaps).

## Version 15 (v0.7.98.0)

- **Entries (40):** Professional Camera to Breedgasm (tier 5): Items (cameras, gags, vibrators, toys, oils, restraints, impact toys), nine Blessings and two Curses. Checks `cc15.*` (38; Strap-On Gag's line and Breedgasm's row are gaps). Maps `tools/quote-map-v15*.json` (Sewing Kit's, Photoacoustic Microphone's and Tentacle Gag's quotes are hand-anchored on the entry's title). Fixed:
  - **Handcuffs:** "Equipped Protective Gear or Armor on Upper Limbs will prevent Handcuffs from being Placed or Worn" wasn't enforced. A new record slot `placeBlock` (read by `pePlaceOn`, advanced2.js) and an `equipBlock` call `armsGuarded`.
  - **Silicone Butt Plug:** the size's Violate Penalty and OD weren't built (its partial row). The held Plug now has a Size picker; the inserting Violate Roll takes `PLUG_VIO` (0 … 20), and placing it sets `PLUG_OD` (5 … 30). Its table rows went from gaps to checked, and the **Silicone Butt Plug** row came off the partial table.
- **Partial table: one row added, one removed:**
  - Added: **Breedgasm**: the birth exposing them (unequipping what covers the Pussy or Ass) and taking their whole turn, no Impregnation until the birth, the Curse Egg crushed by someone else (docile and obedient for 5 turns). The rest (10 turns at −2 per turn, the Struggle delay at −5, Ahegao and the Curse Egg, the Forced effects) works.
  - Removed: **Silicone Butt Plug** (built).
- **Strap-On Gag:** "Max Penetration: Stage 5" belongs to Violate Rolls against the gag (its existing row), so that line is now a gap.
- **Rad Wheels:** aligned with Magnetic Rise and the Jetpack: each change of Position costs 1 AP less while one is in use (v14 had the first move each turn); `cur.wheelTurn` is gone again.
- **Bulk slice:** Material Means' Easy Weight Reference (Wood, Metal, Exotic), `bulk.easyWeight`. Wrong: the modification rounded the Weight down (Light Wood 0, Exotic 0); the table gives 0.25 and 0.5. The Item Modification now keeps the fraction; Material Alteration's casting (`m.spell`) still rounds down, as its own text says (`s3.wood` now builds its mod as the Spell's).
- **Sample:** seed 15501, 10 claims, 2 failed, both fixed:
  - Pregnancy, Stage 5: Squeezing Contractions (the Ejaculation threshold of whatever penetrates her Pussy −20%) was missing (fixed, `s15.squeezing`: an `always.sensPost` on Extra Tight Pussy's record calls `ejacTighten` for a Stage 5 host).
  - Breath "neither Physical or Magical": its roll took every Attack modifier (fixed, `s15.breath`: `noMods` on Draconic Spirit's special, as the T.I.E.D.U.P beam).
  - Passed: the d25 Top Eighty Percent (6 ~ 25), D.R.A.I.N's description, Codependency's doubled grants, Starry turning into Jaded, Dedicated Warrior's Combat Pragmatist (Shields, Pacification Equipment, Unique doubled), Wall's Counter Barrier, Scavenger's 49 (Ass Onahole: Gripping), Empyreal Plane's Far ×2 / Distant ×4.
- **Ruling questions (Open):** which modifiers Breath loses; Handcuffs' "Upper Limbs"; whose Violate the Plug's Penalty applies to; Material Means vs Material Alteration rounding. The Rad Wheels question was updated. Assumed answers in RULES-FOR-CLARIFICATION.md.
- **Full check:** interactions 26 / 26, rules 1183 / 1183, files 71 / 71. Tables: 1 difference (Breath's special, now with `noMods`). Goldens 2437 / 2441: the two Draconic Spirit scenarios (Breath's roll without its modifiers, 59 → 74) and the two Silicone Butt Plug scenarios (OD 0 → 5, a Feathery Plug). All four re-recorded in one job.
- **Left untested, as built:** Anal Beads' "considered Equipped even at Stage 1", Animal Gear's "can only Restrict One Arm or Leg", Continence's "Result of a Failed Resistance Roll" and "100 Strength" for Impregnation (by hand; its ruling covers Semen), Imperious' Master of One Static Strength 200, Info Seducer's Demonic boost (from version 14).

## Version 16 (v0.7.99.0)

Run in the same session as version 13, after the user's 6-hour run instruction (2026-11-25, until 06:30 UTC: versions back to back, no questions).

- **Entries (40):** Command to Spank Material: 18 Curses and 22 Blessing / Curse Traits. Checks `cc16.*` (38). Refined Gold has none (its line is now a gap), and Saintly Aura had no built claims. Maps `tools/quote-map-v16*.json`. The Curses were all built in detail. Each check drives the record's hooks (`CURSE[n].on / resisted / forced`, `turnStart`, `targeted` …) through the parts of its one long claim. Fixed:
  - **Freedom:** the count of equipped Slutty clothing was typed in by hand. A `vAuto` / `sync` now counts it from the worn clothing.
- **Partial table: one row added:** **Refined Gold**: only the Improved Perfect Miasma Control and Miasma Immunity are built (its ability). Every other Improved Soul Characteristic (the Idios Kosmos table) is a gap, so its "All Soul Characteristics … Improved" line is now a gap too.
- **Bulk slice:** Scavenger's Something Questionable table (d72), `bulk.scavQ`: all 70 built rows match `SCAV_Q`. Three names (Bad Dildo, Stretchable Onahole: Former Persons; Enchanted Rope) have no Item, so finding one gives a generic labelled item.
- **Sample:** seed 16611, 10 claims, 2 failed, both fixed:
  - "A Successful Short Rest … allows a Character to Recover HP or Mana": since v13 the Short Rest button itself opened Repair, even with "No recovery" or "No time to Rest". Now `rest()` (the recovering path) sets `cur.repaired` and `shortRest()` clears it (`s16.restSuccess`; `s13.repairRest` updated).
  - Code Swap's list (Cybernetics … Tool Conversion: Battery Bitch, Cellphone, Audio Recorder, All High Tech Items) wasn't checked, and "a Long Rest or a Successful Short Rest" was just "outside battle". `codeSwapHas` now needs one of them. The sheet has no Tool Forms, so owning Tool Conversion stands for War Trophy, Perverse Palladium and Battery Bitch. The rest condition is the Repair one (`s16.codeSwap`; `cc3.codeSwap` updated).
  - Passed: Health Points (sexual zones deplete the Main Body), the Pacification Equipment intro, Pancake, Peanuts, Draconic Spirit's Horny (Double Horn Damage), Henshin's description, Gemstone Encrustment's rest and empty Gemstones, Hardcore Masochism.
- **Ruling questions (Open):** Code Swap with Tool Conversion: does owning it count for its Tool Forms until they exist? Assumed yes.
- **Full check:** goldens 2441 / 2441, rules 1224 / 1224, files 71 / 71. Tables: 1 difference (Code Swap's new `ok`). Interactions 25 / 26: "camaraderie and earth-bound" leaves `cur.repaired` unset after a Short Rest button with no recovery yet, which is the sample fix. No goldens to re-record.
- **Left untested, as built:** Impeccable Timing, Adaptive Immunity and Social Faux Pas are checked only through their rule flags (each has code readers). Glitter Glue's renewal on becoming Near again. Mother of Learning's Holy "any type".

## Version 17 (v0.7.100.0)

- **Entries (11, the last of the queue):** Positive Reinforcement to Feel The Love. Checks `cc17.*` (11). Maps `tools/quote-map-v17*.json`. Fixed:
  - **Sensitivity (Curse, found while preparing):** no Resistance was rolled at the Start of Battle; its flags were always on. Now `battleStart` → `curseAct`. Resisted, its row is inert for the battle (`o.s.inert`, skipped by the engine's flags loop), and **Mana Overflow** gets its "Resisted" condition (MR ×2) until the battle ends.
  - **Reverse Flow:** its counts never reset ("Lasts to the End of Battle"): `battleEnd` clears them.
  - **Slutty Upgrade:** only Vibrancy's own rows lost their penalties (they have no bonuses). Now the Main Body Characteristics Vibrancy changed (its counted rows: Arms → Form, Hips → Womb, the rest by name) lose their Roll Penalties (not Sensitivity), and their Roll Bonuses and positive Mana are doubled (`vibUp` in compute).
- **Partial table:** no rows added.
- **Bulk slice:** the Pregnancy Stage rows (Tiredness, Hormone Flood, Mana Redirected to Womb, Baby on Board, Increased Flow, Swelling Breasts; Stages 1–5), `bulk.pregStages`. Wrong at Stage 4: an MR of 20 lost 85%, because `20 × (1 − 0.8)` is 3.99… The share lost is now rounded down in integer maths (`mr -= fl(mr × pct / 100)`).
- **Sample:** seed 17721, 10 claims, 4 failed, all fixed:
  - Suction Cups integrated into Cybernetics (a row tick, `o.cyIn`) or Power Armor (`o.paIn`) can't be Detached (not even by a Grapple) and need no Exposed Nipples (`s17.cupsIn`).
  - Super Gelatinous (Semi-Solid): its Bound Roll Strength formula 10 + (Grappler BPD − theirs) was rule text. A new slot `bindBase` (read where the Grapple payload's `bstr` and the counter-grapple's are set); its formula line went from gap to built (`s17.gelBind`). Its Pacification Equipment halving is still a gap (`peStr` has no wearer).
  - Shinobi No Jutsu's upgrades weren't capped by Level. Now one per two Levels, the Loadout's counted first (`shinUp`, `s17.shinobiUp`).
  - A Dubious Shield (Scavenger's Something Sturdy) was a plain found item. It is now marked `dubShield`, and Something of Note's `always.block` refuses Offensive Rolls with the Limb holding it (`s17.dubShield`).
  - Passed: Armor immune to Lewd, No Bindings Necessary's requirement, Magic Mimicry with Prodigious Spellslinger, Reverse's 61–80 row, Forge (equipped at once), Animalistic's Instinctive Need.
- **Ruling question (Open):** Slutty Upgrade: which Main Body Characteristics count, and is negative Mana kept? Assumed: those whose group Vibrancy has changed; only positive Mana is doubled.
- **Full check:** interactions 26 / 26, rules 1240 / 1240, files 71 / 71. Tables: 2 differences (Shinobi No Jutsu's `shinUp`, Sensitivity's new hooks). Goldens 2438 / 2441: the two Sensitivity scenarios (its Resistance at the Start of Battle) and setup:pregnancy (MR, the rounding fix). All three re-recorded in one job.
- **Left untested, as built:** the Dubious Shield's other lines (its d100 Shield Roll, a Quarter of the Damage to the Limb, what it Negates) are marked built but its record is the generic Something of Note.

## The queue is empty: build out the partial table (from v0.7.101.0)

Version 17 tested the last queued entries. From here (user 2026-11-24, "After every entry is checked"), each version builds out rows of the partial table (`report-notes.json` `partial`, 88 rows after v17). For each row: build the missing piece, add a check quoting its gap claims (`quote-gen.js`; each gap claim turns into checked), and remove the row and its gap entries. Pick small rows first and keep one bump, one full check and one commit per version. Each version still draws a 10-claim sample (seeds 18831, 19941, …) as the failure-rate measure.
- Done in versions 18–21: Suction Cups, Come Get Some, Hardening Glue, Titanium Carbon Fiber Net, Cufflink, Mirror, Cross, Sensational Dancer, Ass Onahole, Pussy Onahole (and Gloves' Fingerless). Version 22 did Composure and Pressure Tank and trimmed Codependency. Version 23 did Lucky and Phantom Pain, version 24 Event Horizon. Next (v25, v0.7.108.0, seed 26601): rows with one small missing piece, such as Gloves (Latex), Mouth Onahole (Lubricated), Polarity Charge (grounding), Profane (one at creation), Divide & Conquer's HP pool (check it first).
- First candidates (v18): **Suction Cups** (its "A Grapple detaching them" looks built already: `itemHit`), **Come Get Some** (ignoring the taunt for 1 AP), **Composure**, **Lucky** (the top / bottom 20% cancel), **Gloves** (Fingerless, Latex), **Pressure Tank** (its own MJ store; its "Weight: Varies" too).

## Version 18 (v0.7.101.0): partial table build-out 1

- **Rows built and removed (4):** checks `b18.*`, map `tools/quote-map-v18.json`. Each row's gap claims were deleted from `claims.json` and are now checked.
  - **Suction Cups:** a Grapple detaching them (and the Nipple Sensitivity Roll) was already built in `itemHit`; checked.
  - **Come Get Some:** Opponents ignore the taunt by spending 1 AP. The taunt effect carries `ignoreAP`; Eyes On Me's `actGate` (which enforces every `taunt`) spends it when they target someone else and have AP left for the action. After that it doesn't hold them for the rest of the turn. `cc10.comeGetSome` now sets the AP to 0.
  - **Hardening Glue:** "If the Roll Fails, the Hardening Glue is destroyed": an `always.defended` on its record removes it from the placer's items when the Roll carrying it (`p.pe`) is defended. Its OD 30 was already built.
  - **Titanium Carbon Fiber Net:** "The Mana Cost with Barrier Burst would be 200": a record field `burstCost` (listed in core.js), read by `peBurstCost` in Mana Barrier's Burst calculator.
- **Partial table: two rows added, one extended** (88 → 86):
  - Added: **Multi-Tailed** (a Restraint binding Every Tail together) and **Minion Recruitment** (the Humanoid Characteristics exclusion).
  - Extended: **Scavenger** now also lists the Dubious Shield (its d100 Shield Roll, the Limb's Quarter of the Damage, breaking past its OD, its Negations). Those 11 lines were marked built, but the shield is a plain found item.
- **Sample:** seed 18831, 10 claims, 3 failed:
  - Minion Recruitment's "Minions cannot be given …": not enforced. Fixed (`minionLock` in locks.js for a character with `cur.minionOf`: the listed Body and Soul Characteristics, and a Single Soul Characteristic; `s18.minion`). The Humanoid line is a gap.
  - Multi-Tailed's "Restraint Pacification Equipment can be used to Bind Every Tail Together": recorded as a gap (new row).
  - The Dubious Shield breaking past its OD: recorded as a gap (Scavenger row).
  - Passed: Tentacle's −20 and 0 HP, Sentimental Memento's eligibility, Horny's Additional Action, Fundamental Force Imbalance's Magic Resilience, Heroic Brainwashing's AP 0, Aggressive Care's Top 40% (3), Profane Article's Curse at 50.
- **Ruling questions:** none.
- **Full check:** goldens 2441 / 2441, rules 1245 / 1245, files 71 / 71. Tables: 1 difference (Mana Barrier's Burst calculator, `peBurstCost`). Interactions 25 / 26: "misc hooks" (Come Get Some's taunt now carries `ignoreAP`). No goldens to re-record.

## Version 19 (v0.7.102.0): partial table build-out 2

- **Rows built and removed (2), one trimmed:** checks `b19.*`, map `tools/quote-map-v19.json`.
  - **Cufflink:** one per piece (`c.cuffed`) and the doubled Max Lower Arm CD (`effMax`) were already built; checked. "Any Coat or Jacket" is read as an Outerwear / Overwear piece with a Lower Arm (its picker).
  - **Mirror:** "Not all Mirrors are equal": its Weight now sets the Spell Tier it can handle (`MIRROR_W`, `mirrorMax`; a Weight picker that also sets the item's Weight through `item.byWeight`). A Mirror saved with only `maxTier` keeps it. The row's other note ("AOE / Omni Spells still hitting the others") had no gap claim behind it, so the row came off.
  - **Gloves (trimmed):** Fingerless: Attacks no longer make them Drop their held item unless it or the Arm is at 0 HP (a new slot `holdFirm`, read by `heldHitDrop`). Latex is still missing.
- **Virtue Embodiment (Charity) stays:** the engine doubles a given item's `MM`, but items carry their Mana as accessory pools (`ACCMM`), so nothing doubles.
- **Partial table: three rows added, one extended** (84 → 87): **Profane (Item Modification)** (only one Profane item at Character Creation), **Serpentine Creature** (only Traits, Characteristics and the listed Restraints Bind the Snake Body), **Talisman User** (the Talismans' Counter Barrier); **Stop** now also lists "up to Three Turns in a Single Post".
- **Sample:** seed 19941, 10 claims, 5 failed:
  - Profane's "Incompatible With Miracle Infused and Sanctified" wasn't enforced. Fixed: a Modification record's `excl`, read by the picker (`modExcl`). The line also has "Only One Item can be Profane during Character Creation", so it is a gap (new row) and has no check.
  - A Little Beastly's Beast Empowerment (≥100 PP: +10 BPD, +10 SP per Bestial Characteristic) was missing. Fixed (`mods` on its record; `s19.beastEmp`).
  - The Snake Body's Binding, Talisman User's Counter Barrier, Stop's Multiple Turns in a Single Post: recorded as gaps (rows above).
  - Passed: True Damage, Undead's header, Fundamental Force Imbalance's Magic Resilience, Polarity Charge dispelling, Afterimage's Leg / Snake Body condition.
- **Ruling question (Open):** Beast Empowerment's "per Bestial Characteristic gained from Animalistic": the sheet doesn't record where a Bestial Characteristic came from, so every Bestial one counts.
- **Full check:** interactions 26 / 26, rules 1249 / 1249, files 71 / 71. Tables: 1 difference (the Mirror's reaction, `mirrorMax`). Goldens 2439 / 2441: the two Mirror scenarios (its Weight is now Light's 1, not 0). Both re-recorded in one job.

## Version 20 (v0.7.103.0): partial table build-out 3

- **Rows built and removed (2):** checks `b20.*`, map `tools/quote-map-v20.json`. A scratchpad helper (`rowdone.js`: add the source keys, delete the mapped gap entries, drop the rows) did the bookkeeping.
  - **Cross:** "force them to waste AP to move Far" and "If they are unable to move, the True Damage is Doubled". Those it affects now spend 1 AP and are moved Far (as Shove!), unless they can't move (no AP, a Leg or the Snake Body Bound, a `noMove` effect): then the damage is doubled.
  - **Sensational Dancer:** "While she is on top": the hold on the Opponent now ends at the start of their turn once neither Penetrates the other. A Lewd grind lasts until then, unless renewed. Its whole line 1907 (the halving and the broken rhythm, already built) is now checked.
- **Partial table:** 87 → 85.
- **Sample:** seed 21051 (seeds go up by 1110 from 18831), 10 claims, 2 failed, both fixed:
  - Disenchant: "Enhanced Armory can be Permanently Removed if used during a Successful Short Rest or Long Rest": it was only disabled. Outside battle after a Successful Rest (`cur.repaired`) it is now removed (`s20.disenchant`).
  - Heroine Fallen: "her Corruption Stage will be temporarily raised to Damned": missing. `convertTo` sets `conv.stage` for Heroine Fallen, and compute uses a conversion's Stage while it lasts (`s20.fallen`).
  - Passed (by the code): Horde Group Dynamics, Explosive Crash's Large radius, Wondrous Wings' fall, Girthy, Draconic Spirit's Plushy Plumage (two effects), Power Bomb, Carry!, Corrupt Transformation.
- **Ruling questions:** none.
- **Full check:** passed: goldens 2441 / 2441, interactions 26 / 26, tables identical, rules 1253 / 1253, files 71 / 71.

## Version 21 (v0.7.104.0): partial table build-out 4

- **Rows built and removed (2):** checks `b21.*`, map `tools/quote-map-v21.json`.
  - **Ass Onahole:** Extra Thick: Item HP 30 when placed (`applied.placed` on `onaRec`). Fuckable Cheeks: "Can be Initiated by Lewd" (a record's `initRolls`, listed in core.js and read by `peOffer` through `peInitExtra`). Irresistibly Tight: Delaying Ejaculation is Impossible (a `worn` rule `noEjacDelay` on the applied piece, read by `ACT.delayEjac` and the Ejaculation panel).
  - **Pussy Onahole:** Adjustable Suckage lowers the Ejaculation threshold by 20% (`worn` `ejacPlus`, shown by `ejacHoleNote` on the Ejaculation check). Its Pleasure Bumps and Soft rows and its description were marked gaps although `send` builds them; checked now.
- **Mouth Onahole stays:** Lubricated (two Stages) needs the Cock-in-Onahole Stage, which isn't tracked like a hole.
- **Partial table: one row added** (83 → 84): **Help Me** (no record: the Curse Roll compelling an Opponent's Spell).
- **Sample:** seed 22161, 10 claims, 2 failed, both recorded as gaps:
  - Explosive Crash's Item Proficiency (unaffected by their own Explosives; a Skill Issue's premature explosion) is only text (already on its row).
  - Help Me's Curse Roll and forced Spell: not built (new row).
  - Passed: Endure's Super Mode, the Detachable Legging preset, Mother Of A Thousand Young's Mana line, R.A.P.E's Movement, Shatter Resistant once per turn, Push & Pull, Carry! with Multi-Legged (+1, +2 with Giant), Lesser Key's Seals note.
- **Ruling questions:** none.
- **Full check:** interactions 26 / 26, tables identical, rules 1255 / 1255, files 71 / 71. Goldens 2439 / 2441: the two Ass Onahole scenarios (the default Extra Thick model now places it with Item HP 30). Both re-recorded in one job.

## Version 22 (v0.7.105.0): partial table build-out 5

- **Rows built and removed (2), one trimmed:** checks `b22.*` (inserted before `// ---- claim check v20 sample`: v21 had no sample block), map `tools/quote-map-v22.json`.
  - **Composure:** at Negative PP a Sensitivity Roll gives the 1 Result (`sensRollRaw`). Negative PP counts as 0 PP (Godly's two checks now read `pp <= 0`). Without Composure (Disabled, or gone), Negative PP turns Positive (an `always.sync` on its record).
  - **Pressure Tank:** its own store, the automatic Off when full and the Milk lost at OD 0 were already built; checked. It now also weighs its Size (`item.byWeight`, as the Milk Rifle).
  - **Codependency (trimmed):** Seductive Whisper gives them Two Sensitivity Rolls (two prompts). Come Get Some (affected when an Ally is Targeted) and Help Me are still missing.
- **Partial table: one row added** (84 → 83): **Polarity Charge** (an Airborne Character stuck to a Grounded one isn't Grounded).
- **Sample:** seed 23271, 10 claims, 3 failed:
  - Malice Infused's "Incompatible With Miracle Infused and Sanctified": fixed (`excl`, as Profane; `s22.maliceExcl`).
  - The Snake Body's Zero HP Consequence (Evasion Halved): fixed, next to the Legs' (`s22.snake0`).
  - Polarity Charge grounding an Airborne Character: recorded as a gap (new row).
  - Passed: Divide & Conquer's Duplicates, Gemstone Host draining the gem first, Style Is Substance's player rolls, Power Bomb, Erotic Casting, Hold Back The Moan, Lesser Key's row.
- **Ruling questions:** none.
- **Full check:** interactions 26 / 26, tables identical, rules 1260 / 1260, files 71 / 71. Goldens 2439 / 2441: the two Pressure Tank scenarios (it now weighs its Size). Both re-recorded in one job.

## Version 23 (v0.7.106.0): partial table build-out 6

- **Rows built and removed (2):** checks `b23.*`, map `tools/quote-map-v23.json`.
  - **Lucky:** overcoming it: a Roll in the Top 20% against the Lucky character's Roll in their Bottom 20% cancels Lucky and wins that contest, either side (an `always.defendResult` on its record, reading the payload's and `R.lastC`'s `top` / `bot`). The Status Effect it inflicts is by hand (ruling question).
  - **Phantom Pain:** the targeted part now takes its Zero HP penalties (the Head's −20s, a Leg's halved Evasion, the Snake Body's, Multi-Headed's): compute's Zero HP Consequences read `hp0`, which counts a part under `flags.phantom`.
- **Partial table: two rows added** (81 → 83): **Event Horizon** (Spells, Thrown Items and Ranged Attacks only targeting their user) and **Anima** (its Imbued Barriers and Shields).
- **Sample:** seed 24381, 10 claims, 2 failed, both recorded as gaps (the rows above).
  - Passed: the Sensitivity dice growing between rolls, Exotic's Quarter ID, R.A.P.E's battery (MR 0), Multi-Breasted's ×3 with Supercharged: Nipples, Draconic Spirit's Sharp Fangs (`fangHold`), Shinobi No Jutsu's −20 Attack and Grapple, Gremlin's Mech Suit, Animalistic's Forced Activation at 100–299 PP.
- **Ruling question (Open):** Lucky's "inflict the Opponent with one of their own Status Effects": whose and which? Assumed: picked by hand.
- **Full check:** interactions 26 / 26, tables identical, rules 1262 / 1262, files 71 / 71. Goldens 2439 / 2441: the two Phantom Pain scenarios (the Head now carries its −20, so the shake-off Resistance is 17, not 37). Both re-recorded in one job.

## Version 24 (v0.7.107.0): partial table build-out 7

- **Row built and removed (1):** check `b24.horizon`, map `tools/quote-map-v24.json`.
  - **Event Horizon:** "Nothing can leave": Spells, Thrown Items (the sheet's thrown item is an Explosive: `SR:Explosive Crash`) and Ranged Attacks (a weapon with `rangeOK`) made Near the Gravity Well can only Target the one who made them (an `always.actGate`; melee and Far characters are unaffected).
- **Partial table: one row added** (82 → 83): **Sticky Goop** (its three items are plain found items; their effects and the owner's immunity).
- **Sample:** seed 25491, 10 claims, 2 failed, both recorded as gaps:
  - Swap (two Allies switching an Equipped Item): already on its row (General Item Mechanics), now a gap claim too.
  - Sticky Goop's owner Immune to its Effects (new row).
  - Passed: the Body Adornments example, Legless, Early Sacrifice Exchange, Holy's Blaze of Glory (back to 10), Polarity Charge's Group repelling, Forge, Clingy Miasma (two Resistances).
  - Not settled: Divide & Conquer's "Single HP Pool": a Duplicate gets its HP on the Main Body only, while its other parts keep their own. Left as built, to look at.
- **Ruling questions:** none.
- **Full check:** passed: goldens 2441 / 2441, interactions 26 / 26, tables identical, rules 1263 / 1263, files 71 / 71.

## Version 25 (v0.7.108.0): partial table build-out 8

- **Row built and removed (1):** check `b25.polarityGround`, map `tools/quote-map-v25.json`.
  - **Polarity Charge:** an Airborne character Attracted to a Grounded one is pulled out of the air (`chargeApply` removes Airborne and marks the stuck effect `grounded`), and stays Grounded while stuck (an `always.sync` on its record).
- **Partial table:** 83 → 82.
- **Sample:** seed 26601, 10 claims, **0 failed**: the Curse roll type, Hat's Military, the Modification Tentacle table, Tentacle Abomination's Scrubber Tentacle (Holy: Lewd Pleasure ×2), Draconic Spirit's Nosey Snout (`noseAll`), Holy's Adrenaline Rush (3 turns), Polarity Charge's attraction, Elemental Break's list, Follow!, Milk Drink's amounts.
- **Ruling questions:** none.
- **Full check:** passed: goldens 2441 / 2441, interactions 26 / 26, tables identical, rules 1264 / 1264, files 71 / 71.

## Every untested claim (from v0.7.109.0; user 2026-11-25)

The entry queue (versions 1–17) covered entries, not claims: on 2026-11-25, **4,114 claims were still built but untested**. Versions 1–17 had checked 1,711. 3,294 of the untested ones were filed under generic headings (Passive, Active, Choose No More than One, Roll Table …) that never had a queue row; 820 sat under queued entries' names but were left out of their checks. The user put the partial-table build-out on hold and chose this plan to test every remaining one:

| Kind (2026-11-25) | Claims | Test |
|---|---|---|
| Table rows | 1,259 | generated: compared with the entry's rows or the code's table |
| List items (`- Name`) | 1,196 | generated: compared with the code's list of those names |
| Prose without numbers | 1,154 | behaviour, by owner |
| Prose with numbers | 380 | behaviour, by owner (numbers first) |
| Incompatible / Requires / headers | 125 | generated: compared with `e.inc` / `e.req` / meta |

3,299 have an owner entry (`last-owners.json`, 578 owners; the top 24 hold about 1,100); 815 are Base mechanics with no owner.

**User decisions (2026-11-25):**
1. **Flavour lines are tagged** `flavour` in `claims.json` (a line with no rule term, number or name), with a review list for the user (`FLAVOUR-REVIEW.md`).
2. **The 10-claim random sample is replaced** by a review of 10 random generated checks per version (do they test what they quote?).
3. **About 250 claims per version.**

**Phases:**
1. **Generated checks** (`build/test/tools/claimgen.js`): list items matched to the code's arrays, table rows to the entries' rows or the code's tables, Incompatible / Requires lines to `e.inc` / `e.req`. Unmatched claims go to phase 2; a mismatch is a bug to fix (or a gap). About 3 versions.
2. **Behaviour by owner:** one check per owner entry covering **every** untested line it owns (each line quoted by a passing check or recorded as a gap before the version is done), biggest owners first, about 250 claims per version. About 7–8 versions.
3. **Base mechanics with no owner** (815): one check per section. About 2 versions.

Per version, as before: one bump, a full check, a commit and the zip; small gaps built, bigger ones on the partial table; assumed rulings to RULES-FOR-CLARIFICATION.md (Open). The partial-table build-out (versions 18–25) resumes after this.

**Revised (user 2026-11-25, after version 26), replacing phases 1–3 above:** risk-ordered owner batches of about 250 claims per version (biggest owners, records that do little, and the areas samples failed in come first), with table-driven checks wherever many claims share one mechanic (boost tables, Draconic option lists, Roll Tables). **The 10-claim random sample comes back** as the measure (seeds from 27711, +1110 each). **Stop when it fails about 1 in 20 three versions running**; whatever is left stays built but untested, with that measured rate. Decision 2 (review 10 generated checks per version) applies only to generated checks.

**Next (after version 54, v0.7.137.0):** the "Every untested claim" pass is done: 1 claim is left untested (Breath Play, Physical 1188, waiting on its Open ruling), so the 10-claim sample has no pool and its stop measure no longer applies. Ask the user before starting anything: the plan resumes the partial-table build-out ("The queue is empty" section; 260 rows after v54) once they agree. Open rulings: Breath Play timing, Fulgur: Pure on Armor (v54), and the older ones in RULES-FOR-CLARIFICATION.md.

**Each version, step by step (start here in a new session; tools in build/test/tools):**
1. Bump `build/version.json` (version + a changelog entry) before any build.
2. `node build/test/tools/owners.js <out.json>`: the untested built claims by owner; take the next ~250 (the Next line above). Read each owner's claim lines and code by grep, not whole files.
3. Write the checks as block files in the scratchpad. The first file starts `  // ---- claim check vN (…` and opens `{`. Use `rule(id, text, () => [expected, got])` with `pair()`, `h.give`, `h.go`, `h.roll`, `compute` (not the cached `computeFor`). One check covers one mechanic; table-driven checks where many lines share one.
4. `node build/test/tools/ins-block.js N <files…>` inserts them into rules.js.
5. Quotes, before any run (the build stops when checks lack sources): write a map `{id: [[section, [lines]]]}`, then `node build/test/tools/rowdone.js <map> ""` and `node build/test/tools/quote-gen.js build/test <map>`. Use `quote-add.js` to add lines to existing checks. For repeated list or diagram lines quote-gen reports "no anchor": hand-write the quote with its section heading as a prefix ("Devices Can Target the Following: … - Cellphone"), and leave those ids out of the map so a re-run doesn't overwrite them.
6. `bash build/test/tools/fastrules.sh`: the fast loop. Tally the **initial pass / fail per owner** on the first honest run (a test mistake counts as a pass once corrected). Fix what's cheap; record the rest with `node build/test/tools/addgap.js <[[book, line, why]]>` (`addtext.js` for lines with nothing to test). The build also rejects Characteristic / Trait / Item names in code outside build/src/reg/ (use a `rules:` flag on the REG record) and REG records with hooks but no `order`.
7. The sample: copy `build/test/sample-built.json` aside, then `node build/test/tools/sample-built.js 10 <seed>` (seeds +1110 each version). Write `sN.*` checks for the 10 drawn (not the spares) with `ins-block.js N --sample <file>`. Fix or gap them, then restore sample-built.json.
8. Partial table (build/test/report-notes.json "partial"): add rows or add gaps to rows. Ruling calls go to RULES-FOR-CLARIFICATION.md "Open". Add a Progress entry here and the Next line. Save the maps and gaps as tools/quote-map-vN(.json, -sample.json) and tools/gaps-vN.json.
9. Build, then one `npm run check` (about 3 min, run with a 10-minute timeout). Trace each difference; re-record intended golden changes with `node build/test/tools/rec.js <jobs.json>` (`[[[ids…], reason]]`).
10. Commit with `git -c user.name=Claude -c user.email=noreply@anthropic.com commit` (no identity is set). Never add build/test/backups/, imports/Slaver Triad/Slaver_Lieutenant.png, DW-UPGRADE-SWEEP.md or tools/v14-block.js / v15-block.js. Zip the root HTML as index.html into `itch\Fallen Heroine 4.5 Simulator v<ver> (itch.io).zip`; send the zip first.
11. Report: the initial pass / fail table per owner and total, plus the sample; what was fixed; every partial-table change (rows added, and gaps added to existing rows); ruling questions; and the full check result. Then ask before starting the next version.

### Handoff (2026-11-26, after versions 48 and 49; updated after 52 and 53): how to run the next version in a new session
Read this, the Next line above and "Each version, step by step". The previous session's scratch scripts are gone with it; these are the patterns to recreate (keep them in the new session's scratchpad):
- **Block re-run (fNN.sh):** `node build/test/tools/cut-block.js "vNN ("` (or "vNN sample") cuts the block (it stops at the next line starting with exactly two spaces and "// ---- ", not at an inner comment), insert the block file with `node build/test/tools/ins-block.js NN <file>`, build, then `MAX=1 node build/test/tools/pw.js runner rulesCheck` and read build/test/last-rules.json. Before the block's quotes exist the build stops on "checks without a source"; once quotes exist, cutting the block first stops it on "sources for checks that don't exist", so re-insert before building.
- **Quotes:** map {id: [[section, [lines]]]} → `rowdone.js map ""` → `quote-gen.js build/test map`. Repeated list / diagram / table lines report "no anchor" or anchor to the wrong place: hand-write them (an anchor phrase plus " … " parts or a contiguous run), each part within 800 characters, and remove those ids from the saved map. Edit rule-sources.json by replacing one key's array (bracket-matching), never by re-stringifying the file.
- **Never quote a gap line, and watch anchors:** any line a quote (or its anchor text) spans counts as checked. Save an owners snapshot at the start (`node build/test/tools/owners.js <snap.json>`); after quoting, `node build/test/tools/claim-diff.js <snap.json>` lists every line that left "built", by new status: it must match exactly what the version meant to check, gap and mark as text. Gap lines get no check.
- **Rules of thumb learned in versions 44-48:** movement checks need a character with no Opponent Near (a Threatened / Surrounded move waits for a confirmation, so nothing moves) plus a control; chain hooks get groups (arrays); a body-part block must check the part exists; Clothing is Apparel (modifications), but Tsukumogami says Accessory; clothing presets (DB.clothing) carry their group's rules (clothR); disabled entries (Weakness, Airhead, Profane Soul Suppression) still run their registry hooks (a known gap, not fixed); patch with Node or Edit, and put JS containing apostrophes in a file (shell quoting breaks).
- **Each version:** bump build/version.json first; one npm run check (about 3 minutes; s23, the random Shock Collar hand-sample, can fail by chance: rerun); intended golden / table differences traced before accepting; commit with `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`; never add build/test/backups/, imports/Slaver Triad/Slaver_Lieutenant.png, DW-UPGRADE-SWEEP.md or tools/v14-block.js / v15-block.js; zip the root HTML as index.html into itch\.
- **Report to the user:** the initial pass / fail per section or owner, every fix, every partial-table change (rows added, gaps added to rows), ruling questions, the full check, untested count, and the last three samples; own up to any earlier mistake found.
- **Open ruling questions:** see RULES-FOR-CLARIFICATION.md "Open" (Lewd on the Cock before 150 PP is the newest).
- **Start of version 54 (prepared 2026-11-26, after versions 52 and 53):** bump build/version.json to 0.7.137.0 first; snapshot `node build/test/tools/owners.js <scratch>/snap.json` (claim-diff compares against it); the 109 untested claims are listed on the Next line (owners.js prints only its top 60: read the snapshot file for the rest). Sample seed 57681.
- **Probe tools (build/test/tools/probe/, kept since v52):** `rg.sh "Name"…` a whole REG record; `rc.sh names…` just a record's slots and comments (cheap); `ctx.js Book line [before] [after]` the claims around a line with their status; `pr.sh <block files…>` syntax-checks and probes a version's main block files (rebuild first); `rl.js <block> <new.js>` replaces / appends / deletes (`-id`) check lines by id; `repl.js <file> <pairs.json>` exact text replacements; `mkmap.js <spec.js> <map.json> v54` builds the quote map from a book-aware spec `{id: [[book, line], …]}`; `putq.js <hand.json>` writes hand quotes into rule-sources.json (safe for a one-line `[]`); `qcheck.js <quotes.json>` lists what each quote spans.
- **Version 52 and 53 lessons:** a quote map has no book, so quote-gen can quote the same line number in another book (v53: Tension Relief, Observant): trust only `claim-diff.js`, compare its checked / gap / text lists with the spec exactly (a small node script over the spec and the diff output), and fix with hand quotes; an anchor's own text marks its line checked (avoid anchors on gap lines; a text line spanned turns checked); a check that moves a character must be awaited in `window.RULES_ASYNC` (rules.js near the top, `eq(id, text, expect, got)`), and the rules runner counts it; set `BC_VOLUNTARY` to 1 (not ++) for a voluntary move; Combat Spells in a check need Polemokinesis with a tier (`{k:{0:1}}`); `h.give` sets a Blessing / Curse's str to 50 (set it after); an applied Pacification Equipment piece isn't in `itemAimList`; the build stops on "checks without a source" and leaves the page stale, so probe blocks with pr.sh before inserting, or write the quotes first.
- **Version 50 lessons:** `bash build/test/tools/probe/probe.sh <block>` runs a block before its quotes exist (rebuild first); the rules runner sets AUTO.rollLimit off (more than six rolls in one check is fine there); a new check needs a quote even when it shares its line with another (actionNegTurn).
- **Version 49 lessons:** a probe harness (lib.js + a small shim defining `h`, `pair`, `fresh`, `rule`, then the block, run with `node build/test/tools/pw.js sheet`) runs a block before its quotes exist; patch files that hold regexes with the Edit tool (Node heredocs lost the backslash of `\d` and `\+` twice); `ACT.endBattle()` ends the battle of the active sheet only; a Villain is on the Heroes side unless `side` is set; addtext.js / addgap.js used to append new entries at the root of claims.json (fixed).

### Progress (kept current while working)
- 2026-11-27, version 54 (v0.7.137.0): new session, the last 109 untested claims: 103 tested, **initially 65 pass / 38 fail** (8 fixed, 30 gaps), 5 text, 1 left (Breath Play, Open ruling). By book: Items 21 tested: 8 / 13 (Hardening Glue and Cross fixed, 11 gaps), 2 text; Body 20: 14 / 6 (Audacious, On Your Knees for Your King, Legless, Headless fixed; 2 gaps); Soul 8: 6 / 2 (gaps), 1 text; Magic 20: 13 / 7 (Selective Casting fixed, 6 gaps), 1 text; Physical 17: 14 / 3 (Trick Riding fixed, 2 gaps), Breath Play left; Curses 17: 10 / 7 (gaps), 1 text. 8 lines quoted onto existing checks (Concentrated Mana Milk, Sweet Suffocation, Milker / Bloom Tentacle, Flight, Cast By Style, Burdened Blow, Virtual Illness). Checks v54.* (59 sync, 4 awaited in RULES_ASYNC). Found in passing: Cracked's doubled AP was lost on AOE / Omni Spells (fixed with Selective Casting); the Partial row for Miracle Infused overstated it (its Blessing at Strength 50 was never imparted: corrected). Sample: none (pool empty). Partial table: 21 rows added, gaps added to Miracle Infused, Vibrancy, Enchanted Jewelry, Multipartite (260 rows). Open: Fulgur: Pure on Armor. Untested 109 → 1. Lessons: quote-add.js crashes when a check's temp quote stays empty (a repeated line with no anchor) and leaves "~add" keys in rule-sources.json: repair by merging them (string-aware bracket scan) and hand-quote the line; build/test/tools/probe/mkmap.js had lost its regex backslashes (fixed).
- 2026-11-26, version 53 (v0.7.136.0): run in the same session as v52, stopped early (context). The user's rulings: Stealth (a Charge!'s move keeps Stealth, its attack ends it) and Horny: Curved (does not inflict Broken), both checked (`v53.stealthCharge`, the awaited `v53.stealthMove`, `v53.brokenCurved`). Then 1-claim Physical, Magic, Soul and Curse Trait owners: 47 tested, **initially 44 pass / 3 fail** (3 fixed), 5 text. Fixed: Stealth's free move while Threatened / Surrounded (its effect's freeMove flag), Nipple Play reaching the Nipples at any PP (zoneBlock, rule nipplePlay), Hidden Stash items can't be aimed at (itemNoAim). Sample (56571): 8 tested, 1 failed (Indomitable's Zero Damage negation: gap); Tsukumogami's Endow list heading and Skillful Fingers (skipped by the 2026-11-21 ruling) marked text. Partial table: Indomitable added (239 rows). Untested 171 → 109. Samples: v51 2/8, v52 3/10, v53 1/8. Lesson: a quote map is keyed by section heading and line only, so quote-gen can quote the same line number in another book (it did for Tension Relief and Observant); check the claim diff, which is book-aware, every time.
- 2026-11-26, version 52 (v0.7.135.0): full size, new session: the rest of the 2-claim owners (with Base Interrupt and v51's leftovers) and the 1-claim Item and Body owners: 197 tested, **initially 160 pass / 37 fail** (7 fixed, 30 gaps), 14 text, 2 left for rulings, 33 left untested (the Next line). By group: 2-claim owners 93: 68 / 25 (4 fixed, 21 gaps); 1-claim Items 34: 28 / 6 (gaps); 1-claim Body 70: 64 / 6 (3 fixed, 3 gaps). Fixed: Beast Tongue's Action during Oral Penetration, Counter Dodge only against a Near Opponent, Drag! not damaging an Airborne (status) Opponent, Pestilence's single Resistance Roll (curseAct ctx.rolled), the Balls' Forced Ejaculation Damage multiplier (with Hold It In's). Sample (55461): 3 of 10 failed (Gut Smasher's Tail / Tentacle damage fixed; Miracle Infused degrading and Exonerate dismissing Seal Demons: gaps); Pheromone Attraction checked as an awaited move (RULES_ASYNC, `s52.pheromone`). The C.A.P.T.U.R.E name line (Items 6613) went from text to checked (its quote's anchor). Partial table: 25 rows added (Beast Tongue, Exotic Meat, Armory Creation, Portal Creation, Living Item, Possession, Perfect Fit, Disenchant, Leather Bullwhip, Socks, Seal: Marbas, Seal: Phenex, Bodysack, Sanctified, Follow!, Tight Hold, Dress Malfunction, Blacksmith / Handyman / Tinker, Brilliant Light, Pestilence, Triggered, Malicious Gift, Untouched Flower / Unstretched, Sterile, Miracle Infused); gaps added to T.I.E.D.U.P, Exonerate, Steel Chains (pulling) (238 rows). Open: Stealth's Charge. Untested 392 → 171. Samples: v50 3/10, v51 2/8, v52 3/10. Lessons: an applied Pacification Equipment piece isn't in `itemAimList`; Combat Spells need Polemokinesis with a tier (`{k:{0:1}}`) in a check; a move in a check has to be awaited (RULES_ASYNC); set BC_VOLUNTARY to 1 (not ++) to make a move voluntary in the rules runner.
- 2026-11-26, version 51 (v0.7.134.0): run in the same session as v49 / v50 at the user's request, so it stopped early (context): the first part of the 2-claim owners: 56 tested, **initially 48 pass / 8 fail** (4 fixed, 4 gaps), 11 text. Fixed: Kāṣāya Left Arm only (build.js clothing import), Fling / Vacuum Blast take no Elementals. Sample (54351): 8 of 10 tested, 2 failed, both fixed (Prescription Eyewear's Original Owner, Gentle Lover's PP). Partial table: Frizzled, Sentimental Memento, Artifact of Power, Pheromone Attraction added (213 rows). Untested 467 → 392. Samples: v49 3/10, v50 3/10, v51 2/8. Lesson: inserting into a key holding a one-line `[]` by bracket-matching lands in the next key; check `": []` first.
- 2026-11-26, version 50 (v0.7.133.0): first built v49's small gaps (Action Negation with its Automation switch, after the user's clarification that the 2nd-or-later and 4th-or-later rolls count; Evasion during Penetration: 5 lines now checked; v49's gap for the Cock penetrator was wrong: it was already Disabled through the disabled set, only the Tentacle half was missing). Then the owners with 3 and 4 untested claims and v49's leftover Base / Items lines: 94 tested, **initially 52 pass / 42 fail** (6 fixed, 36 gaps), 6 text, about 30 left untested (the Next line). Fixed: Pills restarting their Duration, Harm with no Elemental Magic, Equipped item aim penalty, Nitro Charge's Equipped piece, Bound Horn / Tail / Tongue actions and Multi-Tailed's All Tails, any Bound Head. Sample (53241): 3 of 10 failed (gaps). Partial table: Action Negation and Penetration and Evasion removed (built); Extreme Stretchiness, Wordless Connection, False Doll, Honeyed Words, Slam!, Aphrodisiac Fluid, Nitro Charge, Severed, Held Items, Player Character Creation Item Limit, Seal: Marchosias, Jinx, Mating Bond added; gaps added to Options After Being Bound, Pills & Injectables, Enhanced Armory, Divide & Conquer, Hyper Sensitive Body, Multi-Tailed, Shinobi No Jutsu, Exchange, Lewd Healing, Cybernetics (209 rows). Open: Willing Ejaculation Outside. Tools: build/test/tools/probe/. Untested 577 → 467. Samples: v48 1/9, v49 3/10, v50 3/10.
- 2026-11-26, version 49 (v0.7.132.0): Base, Items and Soul lines with no owner plus small owners: 159 tested, **initially 101 pass / 58 fail** (9 fixed, 49 gaps), 25 text. By section: Barrier Burst's bypass list 15: 13 / 2 (Space Lock and Possession past Mana Barrier: fixed); Physical Status Effect removal 13: 10 / 3 (Apothecary, Revive, Lewd Healing: gaps); Sensitivity / Ejaculation / Surrender / Action Negation 14: 7 / 7 (gaps); bound tables 12: 9 / 3 (Head Bound disabling Horny / Ponytail / Twintail and Wings Bound by a Character: fixed; Tangled: gap); penetration 8: 3 / 5 (Arms to Stage 3: fixed; 4 gaps); Status Effects 17: 6 / 11 (gaps); stats, spells, item actions and Hordes 34: 23 / 11 (gaps); Items with no owner 21: 15 / 6 (Restraint on the Arms and the gagged Debilitating Roar fixed; 4 gaps); Shield Bearer 6: 1 / 5; Anima 6: 4 / 2 (Anima Damage lowering Max HP only: fixed; 1 gap); Enchanted Jewelry / Piercings 6: 4 / 2; Virtue Embodiment 4: 3 / 1 (Patience removed on moving away: fixed); Slam! 1 and Size Matters 2: pass. 27 lines left untested (the Next line). Sample (52131): 3 of 10 failed (Brainwashing Cum ending on Defeat: fixed; Divide & Conquer's Single HP Pool and Multipartite's Battery Bitch: gaps). Partial table: Action Negation, Ejaculation (Base Mechanics), Orgasm Pleasure Reduction, Penetration and Evasion, Multiple Rolls (Action Order), Enemy required Traits, Physical Status Effects (removal), Special Status Effects (sources), Ointments, Multipartite added; gaps added to Impregnation, General Item Mechanics (Swap), Wearable Items, Bound Non-Human parts, Airborne (Key Terms), Elemental Status Effects, Gags (Items), Divide & Conquer, Options After Being Bound, Level Drain, Aphrodisiac Breath, Divine Healer (198 rows). Open: Lewd on the Cock before 150 PP. Tools: addgap.js / addtext.js now add new entries inside claims.json's claims object. Untested 771 → 577. Samples: v47 3/10, v48 1/9, v49 3/10.
- 2026-11-26, version 48 (v0.7.131.0): the Extra Physical Damage ruling checked (`v48.epdRule`); small owners: 25 tested, **initially 24 pass / 1 fail** (Mating Press's Impregnation penalty: gap), 1 text. Corrected: v45's Artifact of Power fix reverted (Clothing is Apparel). Sample (51021): 1 of 9 tested failed (Clit Play: gap), 1 description marked text. Partial table: Clit Play, Full Nelson / Mating Press added (188 rows). Open: Breath Play's timing. Untested 807 → 771. Samples: v46 5/10, v47 3/10, v48 1/9.
- 2026-11-26, version 47 (v0.7.130.0): Items with no owner, Elemental Status Effects and Base leftovers: 86 tested, **initially 62 pass / 24 fail** (Paralyzed's movement fixed; 23 gaps), 22 text. Corrected: v46's Coat gap (clothing presets carry group rules: 7 lines now checked; the Take limit stays a gap), and v46.knockDown's vacuous movement part. Sample (49911): 3 of 10 failed (gaps); Hard Worker's TP line (3775) tested with it. Partial table: "Clothing catalogue (Coat)" rewritten as "Taking Clothing"; Headwear and Collars (placing), Elemental Status Effects, Pacification Equipment (removal), Vore-ior, Vibrancy added; a gap added to Disabled Traits and Characteristics (186 rows). Open: Extra Physical Damage and multipliers. Untested 926 → 807. Samples: v45 3/10, v46 5/10, v47 3/10.
- 2026-11-26, version 46 (v0.7.129.0): the v45 rulings built (Body Part Interaction targeting limits with the Pacification Equipment exception, Bounce on Any Barrier Roll 50+, Lactation's HP stat; Pregnancy's Turn 20 confirmed), 10 lines settled; two older checks adjusted for the targeting limits (`base.grappleLimit` now grapples an Arm; `item.pe.offer` passes since a Pacification Equipment piece in hand allows the Head Grapple). Owner-less Base sections and Item Modification / Durability / Coat: 147 tested, **initially 125 pass / 22 fail** (Knock Down's movement fixed; 21 gaps), 28 text, 62 left untested. Corrected: v44.soulSupp removed (disabled entries' registry rules keep working: a gap), and a v44 quote anchor narrowed. Sample (48801): 5 of 10 failed (Nympha's Challenge fixed; 4 gaps). Partial table: Body Part Interaction and Bounce removed; Missing Parts, Enemy Territory rest roll, Vulnerable, Disabled Traits and Characteristics, Item repair, Clothing catalogue (Coat), Bound Non-Human parts, Negative Corruption, Steel Chains (pulling), Aphrodisiac Breath added; gaps added to Impregnation, Enchanted Jewelry, Threatened / Surrounded movement (181 rows). Untested 1,111 → 926. Samples: v44 3/10, v45 3/10, v46 5/10.
- 2026-11-26, version 45 (v0.7.128.0): full size again: 254 claims from the Base sections with no owner (Positions 67, Covered & Exposed 15, Lactation 15, Key Terms 14, Level Up EP 13, Impregnation 13, Main Stats 12, Horde Harmonized 12 + Group Dynamics 1, Body Part Interaction 11, HP 10, Non-Human Parts 10, Damage Modifiers 10), Mana Barrier / Barrier Burst 35 and Gags 16; 205 tested, **initially 162 pass / 43 fail** (5 fixed: Heart Protection's chain hook, Tail / Tentacle at 0 HP, Bite Down gagged, Horde Shield penalty, plus the sample's Artifact of Power; 38 gaps), 23 text, 26 left untested (Barrier Burst's bypass list but Sticks & Stones / Magic Null / Armor Piercing Blow, True Damage, a few Main Stats lines, DN with Shields). Corrected: s42.heartProt (tested the hook with the wrong format) and s44.effBarrier removed (a gap line counted as checked). Sample (47691): 3 of 10 failed (Artifact of Power fixed; Threatened movement and Holding a Wearable: gaps). Partial table: Lactation and Milk, Airborne, Enemy Horde Group Dynamics, Body Part Interaction, Counter Barrier, Bounce, Gags, Threatened / Surrounded movement, Wearable Items added; gaps added to Impregnation (173 rows). Open: Pregnancy stage turns, Body Part Interaction targeting, Bounce, Total Max HP for Lactation. Untested 1,349 → 1,111. Samples: v43 1/4 checked, v44 3/10, v45 3/10.
- 2026-11-26, version 44 (v0.7.127.0): owner batch 16, 53 claims tested (Magic Devour 7: 4 / 3, Popularity Contest 6: 4 / 2, Hypnagogic Tone 6: 5 / 1, Curse Sight 5: 2 / 3, Amorphous Blob 4: 3 / 1, Profane 6: 6 / 0, Sanctified 5: 5 / 0 (the Requires line left), Elemental Imbalance 6: 4 / 2, Elemental Absorption 5: 4 / 1, Item Charge 3: 2 / 1, 2 lines text); **initially 39 pass / 14 fail** (7 fixed: Popularity Contest's Shield / Barrier dice, Elemental Imbalance's immunity check (elemCombine), Curse Sight through Smoke Bomb / Bael / False Doll (`cursedSeen`), Attracted Items can't be Equipped; 7 gaps). Sample (46581): 3 of 10 failed (Gemstone Accessory and Enchanted Jewelry transfers, the Barrier Roll's Mana minimum: gaps). Partial table: Magic Devour, Hypnagogic Tone, Curse Sight, Amorphous Blob, Gemstone Accessory, Enchanted Jewelry, Energy Efficient Barrier added; a gap added to Enhanced Armory (164 rows). Untested 1,414 → 1,349. Samples: v42 1/7 checked, v43 1/4 checked, v44 3/10.
- 2026-11-26, version 43 (v0.7.126.0): sample only, the last version of the unattended run. Sample (45471): 4 checked, 1 failed (Resize Convenience's Enlarged / Shrunken items: gap; partial row added, 157 rows); 6 read only. Samples: v41 2/10, v42 1/7 checked, v43 1/4 checked. The stop state (about 1 in 20 three versions running) wasn't reached. The last two samples read many claims only by code: the next versions should check all 10.
- 2026-11-26, version 42 (v0.7.125.0): sample only (no owner batch; the unattended run was ending). Sample (44361): 7 checked, 1 failed (Duplicate-with-Duplicate Merging: gap; partial row Divide & Conquer added, 156 rows); Enhancement's line quoted on cc2.enhancement; 3 read only. Samples: v40 4/10, v41 2/10, v42 1/7 checked.
- 2026-11-26, version 41 (v0.7.124.0): the last short version of the unattended run: 2 claims (Extra Quiet); **initially 2 pass / 0 fail**. Sample (43251): 2 of 10 failed (Overdose limit now Max Total HP ÷ 40 with the HP stat: fixed; Exchange's Airborne fall: gap); Chastity Barrier's Violate block (a prompt in actions.js) checked by reading only. Partial table: Exchange added (155 rows). Untested 1,436 → 1,424. Samples: v39 1/10, v40 4/10, v41 2/10.
- 2026-11-26, version 40 (v0.7.123.0): a short version at the end of the unattended run: 6 claims (Ethereal Beauty, Extreme Endurance, Hidden Compartment); **initially 6 pass / 0 fail**. Sample (42141): 4 of 10 failed (Shield Bearer negations, Enchanted Piercings transfer, Nosey Snout scent weaknesses, Hypnotic Suggestion Near: gaps). Partial table: those four added (154 rows). Untested 1,452 → about 1,436. Samples: v38 4/10, v39 1/10, v40 4/10. Note: the hand sample's s23 (Shock Collar, 300 random tries) can miss by chance; it passed on a rerun.
- 2026-11-26, version 39 (v0.7.122.0): a short version to finish inside the unattended run (ends 06:00): 20 claims (Quick Shot, Footwear, Hat, Stout Strength, Prehensile Ponytail / Twintail, Andromalius, Paimon); **initially 20 pass / 0 fail**. Sample (41031): 1 of 10 failed (Regeneration used the summed part maximums: fixed to the HP stat); Wrongful Insertion's Dedicated Warrior weight (a page list in ui.js) checked by reading only. No partial-table changes (150 rows). Untested 1,481 → 1,452. Samples: v37 4/10, v38 4/10, v39 1/10: the stop state (about 1 in 20 three versions running) isn't reached.
- 2026-11-26, version 38 (v0.7.121.0): owner batch 12, 89 claims tested (Amplify, Purge, Item Reconstruction, Padded Paws, Counter Dodge / Parry, Reverence, Womanhood, Inferiority, No Bindings Necessary, Vestal, Clean Conscience / Perverted Thoughts, Bodysack, Multi-Legged, Serpentine Creature, Power Inverter Clothing, Adrenaline Rush lines added to cc8.adrenaline, the gravity spells' Disabled lists); **initially 70 pass / 19 fail** (all gaps). Sample (39921): 4 of 10 failed (Sustained Spell on a Disabled Trait, Arm-Bound opponent still Evadable, Bestow incompatibility, Oral Innocence swap: all gaps). Partial table: Overwhelming Force, Immoveable, Counter Dodge, Parry, Sustained Spells, Tsukumogami, Oral Innocence, Options After Being Bound added; a gap added to Gravity Well (150 rows). Untested 1,582 → 1,481. Samples: v36 3/10, v37 4/10, v38 4/10.
- 2026-11-26, version 37 (v0.7.120.0): owner batch 11, 108 claims tested (the coats, the Virginity Characteristics, Item Flux, Quick Treatments, Eyewear, Pressure Tank, Super Mini / Giant, Horny, Hardened Body, Nosey Snout, Awakened Power, Overflowing Confidence, Flasher, Obedience Reward, Polarity Charge, Headless, Beast Tongue, Size Matters, Lewd Healing; the larger owners above were left for later); **initially 99 pass / 9 fail** (Pressure Tank OD by Size: fixed; 4 gaps). Sample (38811): 4 of 10 failed (Sterile doubling Impregnation: fixed (`mainX.only`); Defeated not disabling Actions, Enhanced Armory Elemental Immunity, Broken from Horny: Curved: gaps, the last an Open ruling). Partial table: Fuzzy Fluff, Lewd Healing, Headless, Defeated (Key Terms), Broken added; a gap added to Elemental Immunity (142 rows). Untested 1,700 → 1,582. Samples: v35 2/10, v36 3/10, v37 4/10.
- 2026-11-26, version 36 (v0.7.119.0): owner batch 10, 255 claims (142 tested; the rest left untested where a check would need more than a quick read: Divide & Conquer, Magic Devour, Parry, Profane / Sanctified tables, Enchanted Jewelry / Piercings Mana, Anima's costs …); **initially 135 pass / 7 fail** (the 7 Elemental Immunity lines: gaps under the Open Elemental Resistance ruling). Sample (37701): 3 of 10 failed (Wings' Attack / Grapple in PART_ACTS fixed; Stage 6 only on a top-20% Violate fixed (`lim` in encounter.js; `base.offRollLimit` now expects Stage 5 for its non-top condensed Violate, per the user's 2026-11-23 ruling that the stage caps apply); Struggle not removing Physical Status Effects: gap). Partial table: Elemental Immunity and Struggle added (137 rows). Untested 1,850 → 1,700. Samples: v34 2/10, v35 2/10, v36 3/10.
- 2026-11-26, version 35 (v0.7.118.0): owner batch 9, 253 claims (228 tested, 25 left untested: Shield Bearer's negations, Pills' timing lines, Enhanced Armory's prerequisites, a few headers); **initially 165 pass / 63 fail** (11 fixed, 52 gaps). Fixed: Toxins ignored immunity to Toxicology (`toxApply` now checks `immuneTo`); Purify and Cleanse (`SANIT_STATUS` / `SANIT_TEMP`: Elemental / Special only, toxins, no Curse penalties; Cleanse one); Stillness's immune list (Elemental, Special, Toxicology); Armless in PART_ACTS (Main Body Attack, Legs Attack / Curse); a Replica's Gemstone emptied. Gaps: Divine Healer's improvements (9), Elemental Resistance (9, Open ruling), Shadow Puppetry / Void dispersal and the Shadow's rules, Stillness's other preventions, Ascension's stage table, Assassin's once per Opponent, D.R.A.I.N's extra hits. Sample (36591): 2 of 10 failed, both gaps (womb Mana Barrier, Hyper Sensitive Body's part). Partial table: Stillness, Divine Healer, Off With Their Head, Elemental Resistance, Shadow Puppetry, Void, Assassin, Ascension, Impregnation, Hyper Sensitive Body added; gaps added to Pills & Injectables, D.R.A.I.N, Enhanced Armory (135 rows). Untested 2,087 → 1,850. Samples: v33 1/10, v34 2/10, v35 2/10.
- 2026-11-25, version 34 (v0.7.117.0): owner batch 8, 227 claims (220 tested); **initially 148 pass / 72 fail** (9 fixed, 63 gaps). Item Proficiency 12: 12 / 0 (every category has a pro / bad reader; spot checks); Teleportation 12: 2 / 10 (gaps); A Little Beastly 11: 11 / 0 (1 left: Animal Speak); Multi-Armed 11: 10 / 1 (Multi-Tailed: Gradual: ruling question, Open); Metallic Frame 11: 2 / 9 (gaps: Mana repair, Item Integration); Magical Girl Transformation 10: 10 / 0 (1 left: transform only at a Rest, an async dialog); Minion Recruitment 11: 2 / 9 (gaps); Stop 11: 6 / 5 (fixed: Obedience Collar in STOP_NO, Holy / Demonic / Haste immune; 1 gap); Schrödinger 11: 8 / 3 (Smoke Bomb, Void, Black Box fixed); Hibernate 11: 7 / 4 (Stages 2–5 one stage late: gaps pending the Open ruling); Heart Knight 11: 10 / 1; Projection 11: 5 / 6; Fashion Coordinator 11: 11 / 0; Chaste Blessings (no owner) 10: 5 / 5 (Short Rest restore fixed; 1 left: the −10 per failed roll, an async dialog); Focalor 10: 9 / 1 (HP stat fixed); Gemstone Accessory 6: 6 / 0 (4 left); Invigorating Cum 10: 10 / 0; Prehensile Tail 10: 1 / 9 (its Tail types are labels only: gaps); Multi-Headed 10: 2 / 8; Habitual Defense 10: 9 / 1; Transformative Mech Suit 10: 10 / 0. Sample (35481): 2 of 10 failed (Mana Barrier offered under Anti-Magic fixed in defenseChain; Enhanced Armory's Sustained Spells not canceled with the Item: gap). Partial table: Teleportation, Multi-Armed, Metallic Frame, Hibernate, Heart Knight, Projection, Chaste Blessings, Prehensile Tail, Multi-Headed, Habitual Defense, Enhanced Armory added; gaps / built text added to Minion Recruitment and Stop (125 rows). Untested 2,317 → 2,087. Samples: v32 2/10, v33 1/10, v34 2/10.
- 2026-11-25, version 33 (v0.7.116.0): owner batch 7, 250 claims (241 tested); **initially 162 pass / 79 fail** (5 fixed, 74 gaps). Chastity Barrier 14: 14 / 0; Fundamental Force Imbalance 14: 10 / 4 (the Item's −5 MM / −1 ID per point fixed; `tsuku.ideal.force` updated; 3 gaps); Super Mode Transformation 14: 12 / 2 (gaps); Unseen Hand 14: 0 / 14 (gaps); Forge 14: 11 / 3 (Cumbersome / Leaden clothing CD fixed; the Combined Weight gap); Armor Piercing Blow 11: 11 / 0 (3 left untested: dividing damage among clothing, Armor Piece, Cybernetics); Weapon User 11: 11 / 0 (2 left: Melee only Near, Sharpshooter's Distant); Elemental Break 13: 12 / 1 (Elemental Imbalance's own `damaged` halving now skips `p.elemBreak`); Life Devour 13 and Lesser Key 13: all pass; Level Drain 13: 2 / 11 (gaps); False Shapeshifter 13: 9 / 4 (gaps); Devious Trap 13: 3 / 10, Sticky Goop 13: 1 / 12, the Tech Savvy requirement list 12: 0 / 12 (gaps); Ambush 13: 12 / 1; Consumable Connoisseur 12: 9 / 3; Mother Of A Thousand Young 12: 10 / 2 (Baby Bump fixed); Silver Heart 9: 9 / 0 (3 left). Also fixed: every shapeshift change was removed at the end of battle; now only False Shapeshifter's (`shaped` 1; True Shapeshifter's are 2). Sample (34371): 1 of 10 failed (Anima's Max HP loss from Sensitivity Roll damage: gap). Partial table: Fundamental Force Imbalance, Super Mode Transformation, Unseen Hand, Forge, Level Drain, False Shapeshifter, Ambush, Tech Savvy, Mother Of A Thousand Young added; gaps added to Devious Trap, Sticky Goop, Consumable Connoisseur, Anima (114 rows). Untested 2,568 → 2,317. Rulings: none new. Samples so far: v31 2/10, v32 2/10, v33 1/10.
- 2026-11-25, version 32 (v0.7.115.0): owner batch 6, 251 claims (247 tested); **initially 171 pass / 76 fail** (9 fixed, 67 gaps). Style Is Substance 18: 18 / 0 (1 line text); Leave Luck To The Heavens 19: 18 / 1 (the first 54 gap); Undead 17: 13 / 4 (fixed: Sacratus ×4 / Instant Defeat with Demonic or Fallen Magical Girl, no 0 HP penalties but the Main Body (rule `noZeroPen`); gaps: Incendium, Portal Slice); Otherworldly Entity 17: 12 / 5 (fixed: Physical Damage = HP stat ÷ 10, the Sensitivity / Style / Vehement Trait ban as a boosts `ban` (there is no Vehement group)); Mouthful 16: 13 / 3 (Debilitating Roar fixed (`roarShut`); Ronove: Dictate and the Tongue rule gaps; Purson's Enochian fixed but left untested); Animate Object 16: 5 / 11 (gaps); Material Means 15: 15 / 0; Stunning Style 15: 5 / 10 (10 styles mostly description-only: gaps); Purifying Cum 14 and Corrupting Cum 13: all pass (Western Origins and Magical Girl lines left untested); Dangerous Claws 15: 10 / 5 (gaps); True Shapeshifter 14: 14 / 0 (1 left: added parts' HP); Technokinesis 15 and Baleful Transformation 15: 0 / 15 each (gaps); Vassago 14: 14 / 0; Rapunzel 14: 7 / 7 (Bald's incompatibilities fixed; the Hair Mana storage gaps). Sample (33261): 2 of 10 failed (Cocktail Dress's With Lower Leg version and Devious Trap's Shield dice: gaps). Partial table: Leave Luck To The Heavens, Undead, Stunning Style, Dangerous Claws, Technokinesis, Baleful Transformation, Rapunzel and Cocktail Dress added; gaps added to Mouthful and Animate Object (105 rows). Untested 2,824 → 2,568. Rulings: none new.
- 2026-11-25, version 31 (v0.7.114.0): owner batch 5, 253 claims (252 tested); **initially 163 pass / 89 fail** (49 fixed, 40 gaps). Toxicology 25: 24 / 1 (Toxic Trip's stacks: `stack | 1` counted 2 as 3); Prodigious Spellslinger 24: 24 / 0 (boost table + Fatigue's Far reach, Anti-Magic / Incorporeal tiers); Embiggen 24: 5 / 19 and Miniaturize 23: 4 / 19 (built: the Disabled Heights (`sizeSync`, like the Mech Suit's), the listed Heights' Roll Bonuses ×Tier (engine `sizeX`), Major Embiggen's Insertables / Wearables, Major Miniaturize's clothing; gap: Vore-ior's spit-out); Carry! 22: 5 / 17 (7 fixed: the Rider's Physical-target rule (`CARRY_REACH`, an `always.actGate`), the forced drop (an `always.sync`); 10 gaps); Wall 21: 21 / 0 (4 lines text); Earwear 20: 19 / 1 (Acoustikinesis Audible Spells gap); Tentacle Abomination 20: 14 / 6 (Hydra Actions and the Lewd Focused incompatibilities fixed; the Types' Requires / Incompatible lines gaps); Border Crossing 20: 1 / 19 (the Change Position check fixed; its Offensive Rolls, 18 lines, gaps); Multi-Breasted 18: 18 / 0 (its row now follows the Main Breast: a sync); Detachable 18: 11 / 7 (Lower Body Evasion Disabled fixed; 6 gaps); Polemokinesis 18: 17 / 0, 1 left untested (AOE Items on the Main Body only). Assumed rulings (Open): Embiggen's Wearable "ID" = OD; the size multiplier and Super Giant / Mini's ×5 don't stack; Miniaturize drops clothing. Sample (32151): 2 of 10 failed (Vore-ior's Monumental Miniaturize fixed; Devious Trap's Shields a gap). Partial table: Embiggen, Tentacle Abomination, Border Crossing and Detachable added; Carry!, Earwear and Devious Trap updated with gaps (97 rows). Untested 3,095 → 2,824. Lesson: a `node -e '…'` patch with an apostrophe in a string breaks the shell quoting: write the patch to a file.
- 2026-11-25, version 30 (v0.7.113.0): owner batch 4, 238 claims; **initially 172 pass / 66 fail** (30 fixed, 36 gaps). Cybernetics 32: 14 / 18 (8 fixed: Leg Boost requires Battle Dancer; Consumables, Concoctions, Regeneration, Life Drain and Life Devour don't restore a Cybernetic part; Integrated Items can't be Dropped or Taken; 10 gaps); R.A.P.E 41: 21 / 20 (13 fixed: shutdown at 0 Mana, the eight Power Sources, Stationary / Wheels, an Object's Traits still usable, can't Equip Items; 7 gaps); Push & Pull 43: 31 / 12 (gaps: Multiple / Airborne, Push Near another Character); Draconic Spirit 34: 33 / 1 (Mythical Might doubles Mana costs); Combo Craft 30: 20 / 10 (3 fixed: no Combo of a Combo, Weight of both, an Explosive Base 1 Use; 7 gaps); Gremlin 30: 25 / 5 (fixed: what each Instruction category can Target, Drained Batteries on a Mana Battery, BSOD / Power Off disable Cybernetic Mod Effects); Power Armor Upgrade 28: 28 / 0. cc8.gremlin and s10.gremlin now give the target Cybernetics. Sample (31041): 5 of 10 failed (Bound Hair actions, Marbas removing Toxicology, Divine Healer's Aggressive Care fixed; Animate Object's Enhanced Traits and Carry!'s forced riding gaps). Partial table: Cybernetics, R.A.P.E, Push & Pull, Combo Craft and Carry! added, a gap added to Animate Object (93 rows). Untested 3,333 → 3,095.
- 2026-11-25, version 29 (v0.7.112.0): owner batch 3, 183 claims; **initially 161 pass / 22 fail** (8 fixed, 14 gaps). Demonic's Trait boosts 49: 49 / 0 and Holy's 43: 43 / 0 (table-driven: each listed for its source in the sheet (Purity = Purify), and the code reading it found by `tools/boostscan.js`; behaviour spot checks for Innocence and Desperate Strength only); Holy's own lines 5: 2 / 3 (the Malignus / Curse Traits ban added); Apothecary 46: 44 / 2 (gaps); Animalistic 40: 23 / 17 (5 fixed: Animal Babble disabling Command, Task, Incantation, Purson: Enochian, Ronove: Dictate; 12 gaps: Strange Sensitivity, the extra +200 PP Resistance Rolls, Babble's +1 / +2 AP, Beast Transformation), and 4 roleplay lines marked text (`tools/addtext.js`). Sample (29931): 4 of 10 failed (Bound Tentacle / Wings / Snake Body actions and Hair MM upgrades fixed; Exonerate's Purification and Think Fast's any-Item throw gaps). Partial table: Animalistic, Apothecary, Exonerate and Think Fast added (88 rows). Untested 3,525 → 3,333.
- 2026-11-25, version 28 (v0.7.111.0): owner batch 2, 193 claims; **initially 151 pass / 42 fail** (18 fixed, 24 gaps). Shinobi No Jutsu 66: 50 / 16 (4 fixed: Noise Maker Near-only, Smoke Bomb lets Stealth activate, Firecracker negated without clothing / on Armor, Glitter Bomb 2 AP; 12 gaps); Dedicated Warrior 62: 44 / 18 (10 fixed: Professional Warrior with Stout Strength, Weapon Mastery 50+, Deflect unavoidable, Quick Change, Multipartite 10, Companion ×10, Survival crafting at a Short Rest ×4; 8 gaps); the Lewd Curse rules filed under Yoni Worship 59: 55 / 4 (4 gaps); Demonic's own lines 6: 2 / 4 (its Sacratus / Sanitization / Blessing Trait ban added). Left untested: 3 Shinobi "Held | OD: 1/1" lines (no quote anchor), DW's Next Trait and Skillful Fingers (no such entries: ruling questions), Leave No Witnesses and Wrongful Insertion (read, not tested). Sample (28821): 4 of 10 failed (R.A.P.E's Humanoid incompatibility and Bone Brittle fixed; Apothecary's Effects upgrade and Exchange's redirection gaps). Partial table: Shinobi No Jutsu added, Dedicated Warrior updated (84 rows). Untested 3,726 → 3,525.
- 2026-11-25, version 27 (v0.7.110.0): owner batch 1, 240 claims: Scavenger (91: its Weight / OD / Handedness / EPD / Edible / Junk tables; built the rolled Weight and OD, the Dubious Consumable's Full Effect Table (`dubApply`, reg/item.js) and Junk's Category with four of its six Effects), Gemstone Host (75: tables, Lust checks, Stats and Levels, Power Core, Mana; a covered Devil's Blessing can't be aimed at now), Talisman User (74: 62 checked, 12 gaps: the Mana Barrier Specializations other than Shatter Resistant and Barrier Burst, Limb combining, four Spells at once). Sample (27711): 4 of 10 failed, all fixed (rest roll 4 forces a Battle; Stealth only on a Battle's first turn; Made Physical ends with the Battle; Lewd Curse removal at a Rest). Partial table: Scavenger and Talisman User rows updated, Apparition added (83 rows). Untested 3,983 → 3,726.
- 2026-11-25, version 26 (v0.7.109.0): 65 description lines tagged flavour (FLAVOUR-REVIEW.md; ten more candidates were rules and stay built). `tools/claimgen.js lists` written: it matches a list to the code array that agrees with it both ways (Jaccard 0.7), with per-list EXCLUDE / EXCEPT / ALIAS tables; 10 lists (63 claims) checked, plus Incorporeal by hand (`h26.incorporeal`; Unseen Hand added to its immunities). Untested: 4,114 → 3,983.
- **Finding: the mechanical share is small.** Only 66 of 249 lists match a code array by name, and most of those are another rule's array (wrong owner); the table rows left are the ones `data.rows` couldn't read (definitions, code tables). Most of the remaining claims need behaviour tests by owner (phase 2). The estimate is about 16 versions at 250 claims, not 12. Full check: interactions 26 / 26, rules 1275 / 1275, files 71 / 71; tables 1 and goldens 2 differences, all Incorporeal's added immunity (goldens re-recorded).

### How versions 2 to 25 were run (do the same)
1. **Dump the claims and code.** For the 40 names, write each entry's claims (`require("./claims.js").check().all`, filtered by `sec`) and its `REG(...)` block to a scratch file, and read them against `build/raw/gdoc/rulebook.txt`.
2. **One test per entry,** in a block `// ---- claim check v3` in `build/test/rules.js`, ids `cc3.<name>`. Insert it before `// ---- Base Mechanics batch 2`. Use the helpers from the cc2 block (`pair`, `cast`, `it2`, `IT`, `wpn`, `h.give`, `h.roll`, `h.accept`, `h.go`, `compute(A).rolls.X.add`, `compute(A).dice`).
3. **Every new check needs a rulebook quote** in `build/test/rule-sources.json` (`{b, q}`, where b is Base, Body, Soul, Physical, Magic, Items or Curses; quotes support " … "). Otherwise the build stops ("checks without a source"). Version 2 generated the quotes from each entry's claim text and validated them with `require("./rule-sources.js").find(b, q)`. Add the quotes as new keys before the file's closing brace; don't re-stringify the whole file.
4. **Fast loop:** `node build/build.js`, then `MAX=1 node build/test/tools/pw.js runner rulesCheck` (about 10 s), then read the failures from `build/test/last-rules.json` (an array of `{id, expect, got, pass}`). Tell test mistakes apart from real bugs by reading the code. For one-off probes, use `node build/test/tools/pw.js sheet <script.js>`: the script body runs in the sheet and returns a string.
5. **Fixes** go in `build/src/reg/` (or the shared file the rule lives in). Patch with Node scripts or Edit, never Python. Use a new `spellOk` on a Spell's record when it should refuse with nothing spent.
6. **Bulk slice:** one cheap whole-table check, added as `bulk.<name>`.
7. **Sample:** first copy `build/test/sample-built.json` to the scratchpad. Run `node build/test/tools/sample-built.js 10 <new seed>` (v2 used 2411, v3 3307, v4 4421, v5 5527, v6 6619, v7 7723, v8 8831, v9 9941, v10 10051, v11 11161, v12 12271, v13 13381), copy the result out, then put the original back. Test the 10 non-spare claims, and add an `s12.*` check for each failure you fix (insert it before `// ---- claim check v11 sample`).
8. **Mark the 40 done** in `entry-queue.json` (`done: "0.7.95.0"`).
9. **Bump** `build/version.json` by hand (`"version"` and a new changelog entry `"v": "0.7.86.0"`), then build.
10. **One full check:** `npm run check` from the project root (about 3 min, run it in the background). If a new `cur` field makes every golden differ (in v2, `atkTurn` did), switch that line off, rebuild and re-check to see the real differences. Trace them with `git show HEAD:"Fallen Heroine 4.5 Simulator.html" > build/test/baseline.html`, then `INSPECT="<id>" node build/test/tools/pw.js runner inspect`, then `git checkout -- build/test/baseline.html`. Then switch the line back on.
11. **Re-record goldens** in one job: `node build/test/tools/rec.js jobs.json`, where jobs.json is `[[[ids], "reason"]]`. The ids are the keys of `build/test/golden.json` that changed (or all of them).
12. **Commit** with `git add -u` and `git -c user.name=Claude -c user.email=noreply@anthropic.com commit -F msgfile`, ending in the Co-Authored-By line. Never add `build/test/backups/`, `imports/Slaver Triad/Slaver_Lieutenant.png` or `DW-UPGRADE-SWEEP.md`.
13. **Zip:** copy the HTML as `index.html` and Compress-Archive it to `itch\Fallen Heroine 4.5 Simulator v0.7.95.0 (itch.io).zip`.
14. **Report:** the entries tested, what failed and was fixed, the bulk slice, the sample's failure count, the full-check numbers and the ruling questions (with your assumed answers). Add a "Version 12" section here and the questions to RULES-FOR-CLARIFICATION.md (Open).

### Standing rules (from the user)
- **One session per two versions** (user 2026-11-24, to keep token use down): from version 10 on, each session runs two versions (each with its own bump, full check, commit and zip), then starts a new session (fresh context, same folder, no worktree) for the next two, pointing it at the next "start here" section. Read code by grepping each entry's record; read the full code only for entries whose check fails.
- **Local only:** never mention GitHub, pushing or PRs. Never switch branches, stash or reset.
- **One full check per version;** use the quick checks while working.
- **The rulebook** (`build/raw/gdoc/rulebook.txt`) is the source of truth. Rulings go to RULES-FOR-CLARIFICATION.md and to `rule-sources.json` as `{r, d}`.
- **Code rules:**
  - Item names stay out of code outside `build/src/reg/`.
  - Every new `cur` field gets a lifetime in `build/test/state-cur.json`.
  - No new overrides of top-level functions (baseline 40).
  - New REG slots are listed in `reg/core.js`.
  - Hook slots on a record need an `order`.
- **Claims baseline:** built-but-unchecked claims can't go up. `check-log.json` is edited line by line.
- **Sheet:** in-page dialogs only, never `localStorage.clear()`.
- **Processes:** don't kill all node processes.

### Version 2 lessons
- `regRule` didn't read Blessings and Curses until v0.7.85.0. Other hooks may have the same blind spot, so check that a Blessing or Curse record's hooks actually fire.
- Several "built" entries only set a label or a counter that nothing reads (Item Shift's `o.shift`, Explosive Cook's tracker). Grep for the field's readers.
- Data-driven conditions (`t[i][3]`, ticked by hand) can often be automated with a `sync` hook (see No Bindings Necessary).
- Dedicated Warrior upgrade tables (Tinker = ~Item Mastery~) are easy to miss: grep for `dwUpgrades` in the record.

### Version 3 lessons
- An effect's `"HP*"` mod changes the HP stat only, not the body parts' Max HP. To double the parts, use the `hpX2` flag (Baleful Transformation, Rite).
- `computeFor(st)` returns the cached `C` when `st` is `ST`. If an effect has just been removed, recompute before reading the maximums.
- "Requires <a Status Effect>" header lines (Brutality, Refresh's Milk, Disposable Weapon's Weapon) are conditions, not locks. Quote them in the check that shows the effect only fires under that condition.
- Rulebook examples written as "Ex: 1. … 2. …" are rules too (Body Adornments). The sampler draws them.

### Version 4 lessons
- A record with two keys of the same name (two `always` blocks) silently keeps only the last. Check the record when a hook "never fires".
- `x | 20` as a default is a bitwise OR. Grep for `| <number>)` defaults in percentages.
- Quote anchors: a header line such as "Active | Neutral Action | …" occurs in many spells, so a quote starting with it matches the first spell in the book. Anchor only on a line of the claim's own section, and check where the span lands.

### Coverage check (after quote-gen)
```
node -e "const all=require('./build/test/claims.js').check().all;const M=require('./build/test/tools/quote-map-v6.json');for(const [id,L] of Object.entries(M)){const w=new Set();L.forEach(([s,ls])=>ls.forEach(l=>w.add(s+'|'+l)));const g=all.filter(c=>c.checks.includes(id));const x=g.filter(c=>!w.has(c.sec+'|'+c.line)).map(c=>c.line);const m=[...w].filter(k=>!g.some(c=>c.sec+'|'+c.line===k));if(x.length||m.length)console.log(id,x,m)}"
```
It prints nothing when each check covers exactly its claims. A "Requires …" line with no unique anchor in its section can't be quoted alone; leave it out of the map.

### Version 5 lessons
- A `// comment` that runs on past the end of a statement can swallow the next statement (Portal Creation's check). Look for code after `//` on one line.
- An entry listed under `N(...)` in data has no record unless a REG exists. Grep `REG("<name>"` before trusting "built" (Slow).
- Before "fixing" an incompatibility, check the other direction: the other entry's `inc` may already name it (Handicapped).

### Version 6 lessons
- A single place every heal passes through (here `blessedF(st, "Loved Existence")`) is the cheapest way to enforce a "no HP Recovery" rule. Look for such a funnel before patching call sites.
- A clothing item's kind reports `apparel` too: exclude `it.cloth` when a rule names Accessories but not clothing.

### Version 7 lessons
- An object key built with `+` (`{"a|"+x:1}`) is a syntax error that crashes the whole rules page ("Target crashed"), not one check. Write `{["a|"+x]:1}`. To find a crashing check, comment out halves of the block in a scratch copy of rules.js and rerun.
- `pair()` leaves `ST` on the second character, so `computeFor(X)` returns its cached `C` from before the test changed it. Call `h.go(X)` before reading.
- A header condition checked by one entry's record (Living Item's Soul Fragment) is often missing on its siblings. When one Spell checks a shared header phrase, grep the phrase and enforce it once, by the header text.
- A quote that is a substring of another entry's header line (Living Item's "Requires an Equipped Soul Fragment | Can only be Cast with Anima.") marks that other header checked too. Treat an entry's checked header claims as possibly borrowed.
- "Only the Immediate kind" is written `"Name: Option"` in `inc` (`ownsAny` matches the tier); the name guard needs a review line for it.

### Version 8 lessons
- New checks without sources stop the build, but the rules runner reads `build/test/rules.js` directly. Build first with the source changes, then insert the checks and run the runner; generate the quotes once they pass.
- An effect that stands for a Defeat (Immortal's "Knocked Unconscious") needs a `defeatAt` on its record, or nothing downstream treats the character as Defeated.

### Version 9 lessons
- "Total Max HP" in this sheet is the HP stat (the pool shared out over the parts), as Anima's cost and Divide & Conquer use it; the sum of the parts' Max HP doesn't move. Check `C.stats.HP`, not `C.totalHPmax`.
- A new `block` (or any hook slot) on a record needs an `order`; only the full check's registry warnings catch a missing one.
- Rows of one entry's table can be substrings of another entry's (Mana Stuffed's "+125 Mana | +2" inside Concentrated Mana Milk's): add the section's opening line to the map as their anchor.


### Version 10 lessons
- A check that quotes part of a gap line marks the whole line checked and hides the gap. When an entry's lines are all gaps, give it no check (Composure).
- `rules.js` edits made to the live file are lost if you later restore it from HEAD and re-insert an older copy of the block: keep the scratch block file as the one source and re-insert from it.
- An item rule that reads `p.evaBot`, a reaction with `has`, or a special's `cost` can be tested by calling the record's hook directly; a getter (`get AP()`) works for a cost that depends on the moment.

### Version 11 lessons
- A Characteristic hook that reads `o.v` set by its own `sync` (Multi-Tailed) sees 0 in a test until `sync` runs: call it before `h.go`.
- `immuneTo` returns the name of what gives the immunity, not `true`: compare with `!!`.
- Rest results, Danger Level tables and similar outcome lists are often log lines only; check that each outcome does something.

### Version 12 lessons
- A line of the queue's section can be another entry's: "Standard" dumped Base's Item stats. Check the book of each dumped claim.
- `sync` hooks run on `commit()`, not on `compute`: call `commit()` before reading what a `sync` sets (White Fountain's Lactation).
- A `send` hook's `info` carries the roll type as `key` (`rollInfoType`), not `type`.
- A Blindfold is Pacification Equipment: it is worn through `peApplied`, not `items`.
- To build with new checks, their `rule-sources.json` keys must already hold quotes: write the map and run quote-gen first, then build.

### Version 13 lessons
- `computeFor(st)` inside a hook still returns the cached sheet when `st` is `ST`: a cap read in a `sync` (Embiggen's Mana) needs `compute(st)`.
- A queued section name can be a row inside another entry's chart ("Colossal Stones" in the Modification Tentacle chart): read the text around the line before testing.

### Version 14 lessons
- A test effect with `sus: {by}` but no real link isn't ended by `fxEnd` (it goes through `sustainCancel` on the caster): give it `sus: {link: "test"}` without `by`.
- A header line repeated word for word in the next entry (Rolled Gauze's is Compression Wrap's) can't be quoted alone: write its quote by hand, anchored on the previous entry's last line ("Wrap it tight to keep it stable … <header>").
- Rules helpers that return the first truthy value (`smBot` returns `p.bot`) need `!!` in the expected array.
- In Git Bash, GNU sed reads `` \` `` as the start of the buffer: don't use sed to unescape backticks in a patch script.

### Version 15 lessons
- A quote anchored on the previous claim marks that claim checked too, even for a partial span: anchor a repeated line on the entry's title ("Sewing Kit … <header>"), and check the coverage output for borrowed gap lines.
- `pair()` leaves `ST` on the second character, so `sensBest` takes its "(higher of two)" path there; `ejacTighten` rewrites "Top N%" to lower-case "top".
- Records already have readings for wording such as "+N AP for Position Change" (Jetpack, Magnetic Rise): grep for them before choosing a new one.

### Version 16 and 17 lessons
- A Heroine at 0 HP isn't Defeated in this sheet (`defeatedNow`: Enemy, or PP 1000+): use an Enemy when a test needs someone Defeated.
- A Forced Activation still rolls the Curse's Resistance (`curseAct` "forced"): force the roll to fail (`__testRand = () => 0`) when testing what it does.
- A `git checkout <file>` to undo one edit also drops every other uncommitted edit in that file: undo by Edit instead.
- Floating-point percentages (`x × (1 − p / 100)`) can floor one below: use `x − fl(x × p / 100)`.

### Version 18 to 21 lessons
- A regular expression written through a heredoc into a JavaScript template string can lose its backslashes (`/+20%/` became `/+20%/`): an invalid regex stops the whole rules page and the runner hangs for half an hour. Test strings with `.includes` in checks written that way, and run the quick runner with `timeout 100`.
- A partial row whose last gap claim is built must come off: the ledger stops the build ("partial entry with no gap claim").
- Quoting part of a line marks the whole line checked: when a line holds a built and an unbuilt piece (Profane), keep it a gap and don't quote it.
