# Partial table build-out plan (drafted 2026-11-27, after v0.7.137.1)

The claim check finished in v0.7.137.1: every built claim is now tested. What's left to build is in two places:

| Where | Size | What it is |
|---|---|---|
| The partial table (`build/test/report-notes.json` `partial`) | 260 rows; 1,160 gap claims sit under their entries, plus Base-mechanics rows with no owner entry | Entries that work in part. **This plan covers them.** |
| Entries with no row | 106 owners, about 790 gap claims | Mostly whole entries that were never built (Tool Conversion 134 gaps, S.P.E.L.L Creation 102, Cryptoid Symbiont 94, The Art of War 83, Dramatic Call 41, Shan 28, Super Giant / Super Mini, Unbirth Reincarnation, Combo Spell, Harm, Doppelganger …). They're out of scope here; Phase 5 asks what to do with them. |

Row numbers below are their positions in the table on 2026-11-27 (rows 240–260 were added in v54). "Gaps" is the number of gap claims under the row's entry, a rough size. A row can sit in two groups when its missing pieces belong to different frameworks. Wherever I've called something easy, it's a guess from reading the code. Each version still checks before building.

## How each version works (as in versions 18–25)

For each row: build the missing piece, add a check whose quote covers the row's gap claims (so they turn into checked), and remove the row (or trim it). The rest is as before: one bump, one full check and one commit per version, and a report of every partial-table change. Two changes from the claim check:
- **No 10-claim sample.** Its pool is empty. In its place, each version's report lists the rows closed and the gap claims turned into checked.
- **Group by framework.** A version builds one shared mechanism and every row that hangs off it, instead of picking rows one by one.

## Phase 0: housekeeping and rulings (no or little code)

1. **Stale rows.** 142 Broken: its ruling (Horny: Curved gives no Broken) was settled and checked in v53, so the row goes. I'll sweep the table once for others like it.
2. **Rows waiting on a ruling.** These can't be built until you answer. I'll ask them as one batch before the phase that needs them:
   - Special Status Effect chances ("Has a Chance to inflict …"): blocks group B9 (Hypnagogic Tone, Aphrodisiac Breath, Aphrodisiac Fluid, Pheromone Attraction, Special Status sources, part of Level Drain and D.R.A.I.N).
   - 116 Multi-Armed / Multi-Tailed: Gradual; 118 Hibernate (its Stage table); 129 / 136 Elemental Resistance / Immunity (Weaknesses from the listed sources); 158 Magic Devour (its triggers); 189 Ejaculation Outside (Willing Ejaculation Outside); 187 Clit Play (Cock / Clit Lewd before 150 PP).
3. **The Open list is long.** RULES-FOR-CLARIFICATION.md has 104 Open questions. Each states what the sheet does now, so the sheet keeps working while they wait. I'll bring up the ones that touch each phase's rows when the phase starts, not all 104 at once.

## Phase 1: quick wins (single rows, one hook or flag, about 2 versions)

Each of these needs one small change on an existing mechanism:

| Kind | Rows |
|---|---|
| Add to an existing list (Endure, immunities, requirements) | 107 Super Mode Transformation, 119 Heart Knight (Endure during Penetration); 140 Headless (Breath and Debilitating Roar); 128 Off With Their Head, 95 Tentacle Abomination, 217 Portal Creation (incompatibilities / requirements); 247 Sanctified Article, 248 Profane Article (Corruption Stage); 113 Tech Savvy (needs a Tech); 148 Tsukumogami (refusing an incompatible Soul) |
| Once per turn / per Opponent; blocking a follow-up | 112 Ambush, 132 Assassin, 234 Triggered; 145 Counter Dodge, 146 Parry (no Double Cast / Weapon Mastery) |
| A number or condition on an existing effect | 154 Hypnotic Suggestion (Near), 16 Immortal, 19 Virtue Embodiment (Charity), 61 Idealized Form, 98 Leave Luck To The Heavens, 164 Energy Efficient Barrier, 168 Counter Barrier, 179 Negative Corruption, 190 Orgasm Pleasure Reduction, 191 Multiple Rolls (six), 201 Slam!, 203 Nitro Charge, 215 Exotic Meat, 229 Tight Hold, 4 Quick Shot, 13 One Spell Pony, 252 Mana Barrier (Single-Target only), 254 Fling (Push & Pull's limits) |
| An item option or category | 34 Gloves (Latex), 44 Mouth Onahole (Lubricated), 105 Cocktail Dress (Lower Leg), 88 Think Fast, 157 Resize Convenience, 220 Perfect Fit, 259 Material Alteration (keep the form), 249 Egg Nuke (Explosive), 216 Armory Creation, 244 Mirror (targeted directly), 241 Simplified Clothing (exemptions), 258 Ego Swap (its header) |
| Effects that override one another | 255 Weightless / Ethereal, 210 Frizzled |

About 50 rows and 70–80 gap claims. The safest place to start.

## Phase 2: small shared frameworks (one mechanism, several rows; about 6–8 versions)

| Group | Shared mechanism | Rows | Effort |
|---|---|---|---|
| B1 Character-creation and slot limits | One validator in Gear: "only one … during Character Creation", one per slot | 73 Profane, 211 Sentimental Memento, 212 Artifact of Power, 227 Sanctified, 206 Item points (100, leftovers to EP), 223 Socks, 182 Collars (one at a time) | Easy |
| B2 Placing equipment and Insertables | One placement check: the part Exposed, the right part, a free hand, AP, the Key | 240 Insertable Items, 245 Chastity Device, 242 Placement & Removal (both Arms Bound), 182 Headwear and Collars (the Head), 184 Unequip 1 AP, 26 Special Key, 226 Bodysack, 8 Massage Therapist / Rough Master | Easy–medium |
| B3 Grounding and Airborne | One "grounds them" effect and the Airborne rules | 57 Gravity Well, 143 Overwhelming Force, 144 Immoveable (the same five disabled Traits), 166 Airborne, 228 Follow!, 46 Umbrella, 200 Honeyed Words, 91 Push & Pull (grounded 1 turn), 155 Exchange (the fall) | Easy–medium |
| B4 Mana stores | Gemstone Host's transfer (Energy Blast / Dedicated Warrior, 1 AP, cast from it), reused | 152 Enchanted Piercings, 162 Gemstone Accessory, 163 Enchanted Jewelry, 104 Rapunzel (Hair Mana) | Easy–medium |
| B5 The player chooses instead of a die | One choice prompt on Forced Activations and effects | 246 Siphoning, 186 Vibrancy (choosing the part), 224 Seal: Marbas, 225 Seal: Phenex (PP to zero or full), 135 Hyper Sensitive Body | Easy |
| B6 Damage and negation by target type | The damage multiplier / negation hooks | 250 Horny (Spiral, Soft, Bound), 99 Undead (Incendium), 151 Shield Bearer, 239 Indomitable, 124 Habitual Defense, 138 Fuzzy Fluff, 20 Shock Collar (Fulgur) | Easy–medium |
| B7 Top / bottom 20% triggers | Lucky's "overcome" code, generalised | 11 Popularity Contest, 208 Jinx (overcoming it), 77 Anima (Top 20% status), 124 Habitual Defense | Easy |
| B8 Dispersal and light | One "dispersed by Explosion / Incendium: Pure / Sacratus / Flashbang / Flasher" list | 130 Shadow Puppetry, 131 Void, 36 Flashlight, 83 Apparition (Made Physical), 50 S.U.C.C, 42 T.I.E.D.U.P (Apparitions) | Easy–medium |
| B9 Special Status Effect chances (after the ruling) | One `specialChance` per source (Heartthrob has it) | 159 Hypnagogic Tone, 181 Aphrodisiac Breath, 202 Aphrodisiac Fluid, 213 Pheromone Attraction, 194 Special Status sources, part of 110 Level Drain and 43 D.R.A.I.N | Easy once ruled |

About 55 rows.

## Phase 3: medium frameworks (engine pieces many rows depend on; about 8–10 versions)

| Group | Shared mechanism | Rows | Effort |
|---|---|---|---|
| C1 Item-granted Blessings, Curses and Traits | Entries an item grants feed the Blessing / Curse engine and the passive hooks (today they don't: found in v54) | 243 Malice Infused, 238 Miracle Infused, 125 Enhanced Armory, 136 Elemental Immunity (its item part), 232 Brilliant Light, 233 Pestilence, 87 Exonerate (items), 235 Malicious Gift, 106 Fundamental Force Imbalance (on an Item) | Medium; touches the core, so a big golden re-check |
| C2 Disabled entries and Sustained Spell endings | Disabled Traits stop their hooks; every way a Sustained Spell ends runs its "on end" | 175 Disabled Traits (core: also Airhead, Weakness), 147 Sustained Spells, 125 (Dropped / 0 ID), 257 Don't Feel A Thing, 58 Stop, 47 Grimoire, 59 Singularity | Medium; core |
| C3 Force-feeding and consumables | One "force-feed with a Violate Roll" special, plus effect removal rules | 27 Consumable Connoisseur, 28 Pills & Injectables, 54 Scavenger, 86 Apothecary, 24 Funnel Gag, 29 Povidone-Iodine Wipe (Bleed), 195 Ointments, 193 / 137 / 126 (removing Physical Status Effects) | Medium |
| C4 Tethers and attached restraints | A restraint linking two characters, or a character to a place, that can itself be targeted | 180 Steel Chains, 222 Leather Bullwhip, 21 Handcuffs, 48 R.O.C.K.E.T, 42 T.I.E.D.U.P, 71 Multi-Tailed, 74 Serpentine Creature | Medium |
| C5 Elemental details | Elemental Status Effects and imbue variants | 183 Elemental Status Effects, 37 Unrefined Gemstone, 38 Spiritual Object, 80 Suckle, 256 Love Bomb, 216 Armory Creation | Medium |
| C6 Movement and positions | The Threatened / Surrounded move rules and range exceptions | 170 Threatened / Surrounded movement, 96 Border Crossing, 91 Push & Pull (several at once), 115 Teleportation, 93 Carry!, 209 Mating Bond, 253 Polemokinesis (AOE at items) | Medium |
| C7 Enemy, horde and rest tables | Table-driven rules for Enemies | 167 Horde Harmonized Movement, 173 Enemy Territory rest roll, 192 Enemy required Traits, 72 Minion Recruitment, 207 Seal: Marchosias (Partial Summon), 17 Otherworldly Entity | Easy–medium |

About 60 rows.

## Phase 4: large systems (each a version or more on its own)

| Group | What it needs | Rows |
|---|---|---|
| D1 Impregnation and pregnancy | Impregnation is resolved by hand today. It needs a real flow (the roll, its Resistance, the protections, the timeline, birth) | 134 Impregnation, 114 Mother Of A Thousand Young, 188 Full Nelson / Mating Press, 53 Semen Conversion, 56 Overflow, 237 Sterile, 82 Breedgasm, 3 Egg Laying Tentacle |
| D2 Sexual mechanics details | Semen and Milk bookkeeping, toys, virginity replacements | 12 Purifying / Corrupting Cum, 189 Ejaculation, 7 Pasteurization, 22 Tentacle Gag, 23 Strap-On Gag, 25 Payload Vibrator, 51 Strap-On Dildo, 52 Double-Sided Dildo, 185 Vore-ior, 149 Oral Innocence, 236 Untouched Flower / Unstretched, 90 R.A.P.E, 165 Lactation and Milk |
| D3 Holding, wearing, taking and swapping items | Wearables held in a limb, Taking Clothing, Swap / Give / Place, storage | 177 Taking Clothing, 67 Skirts, 171 Wearable Items, 79 Right To Bear Legs, 81 Mouthful, 205 Held Items, 66 General Item Mechanics, 35 Extra Storage, 230 Dress Malfunction, 31 Special Ammo, 30 Explosive Crash, 176 Item repair, 231 Blacksmith / Handyman / Tinker, 92 Combo Craft, 109 Forge, 64 White Armoury, 117 Metallic Frame |
| D4 Changing the body | Adding, removing or downgrading Characteristics and parts, with HP moving between parts | 186 Vibrancy (tier down, lost Secondaries), 69 Modification Tentacle, 251 True Shapeshifter, 103 Baleful Transformation, 111 False Shapeshifter, 172 Missing Parts, 204 Severed, 89 Cybernetics, 161 Amorphous Blob, 197 Extreme Stretchiness, 178 Bound Non-Human parts, 122 Prehensile Tail, 101 Dangerous Claws |
| D5 More than one body | Duplicates, dolls, detached parts and animated objects as characters of their own | 156 Divide & Conquer, 199 False Doll, 97 Detachable, 123 Multi-Headed, 63 Animate Object, 60 Reverse Shadow Puppetry, 219 Possession |
| D6 The big Soul tables | Long per-Characteristic tables | 70 Refined Gold (67 gaps: the Improved Souls table), 62 Soul Rend (42), 65 Dedicated Warrior (17), 218 Living Item |

About 60 rows, and the most gap claims per row.

## Rows not yet placed in a group (single mediums)

These don't share a mechanism with others. They go into whichever phase has room, smallest first: 1 Devious Trap, 2 Ritual Channeling, 5 Codependency, 6 Spiral Pupils, 9 Style Is Substance, 10 Fashion Coordinator, 100 Stunning Style, 33 Hat, 14 Possessive, 15 Blind Savant, 18 Sin Embodiment (Envy), 49 P.R.I.S.O.N, 55 Time Shift, 68 Adoptive Muscle Memory, 75 Talisman User, 76 Help Me, 78 Sticky Goop, 84 Shinobi No Jutsu, 85 Animalistic, 94 Embiggen, 108 Unseen Hand, 110 Level Drain, 120 Projection, 121 Chaste Blessings, 133 Ascension, 141 Defeated, 150 Options After Being Bound, 153 Nosey Snout, 174 Vulnerable, 198 Wordless Connection, 260 Relentless, 41 Adhesive Surgical Tape, 139 Lewd Healing, 214 Beast Tongue, 39 EMP Ray, 40 Augmented Reality Visor, 102 Technokinesis.

## Phase 5: rows that wait on unbuilt entries, and the unbuilt entries themselves

- **Wait on an entry that doesn't exist yet:** 32 Earwear, 45 Musical Instrument and 169 Gags (The Art of War / Custom Acoustikinesis Spells); 127 Divine Healer (Custom Spell points); 160 Curse Sight (Doppelganger); 196 Multipartite (the Tool Forms); 221 Disenchant (Seal: Berith).
- **The unbuilt entries** (about 790 gap claims, no rows) are a decision for you: build them in size order after Phase 4, leave the ones that are custom-content systems (S.P.E.L.L Creation, The Art of War) as by-hand, or something else.

## Order and estimate

Phase 0 (one short version) → Phase 1 (2 versions) → Phase 2 (6–8) → Phase 3 (8–10) → Phase 4 (10+). The "single mediums" fill gaps along the way. Phases 1–2 are the quick ones; core changes (C1, C2) come before the large systems because several of those depend on them. All counts are estimates from the 2026-11-27 table.


## Handoff (2026-11-27, after v0.7.146.0): start here in a new session

**State.** Last commit: v0.7.146.0 (build-out 8, B9). Done: Phase 0, Phase 1, Phase 2 groups B1–B9 (B4 after its rulings). Partial table: 189 rows. Claims ledger: 8,650 checked, 2,098 gap. Every version so far was one bump, one build, one full check, one commit and one itch.io zip; the user is told every partial-table change (closed, trimmed, added) and is asked before each new part.

**Rule text.** build/raw has the Google Doc of 2026-11-27 only for Base Mechanics' Special Status Effects, Honeyed Words, Hypnagogic Tone, Leave Luck To The Heavens and Aphrodisiac Breath / Fluid (patched from a scratchpad import: a copy of gdoc-import.js with RAW pointed at the scratchpad). raw/gdoc/rulebook.txt and source.json are still the 2026-11-21 import. The rest of the Doc's changes wait ("Later: Google Doc changes of 2026-11-27", below); the full re-import will show these six entries as unchanged.

**Lessons from v0.7.146.0.** A renumbered table needs three files moved together: the claims ledger (old keys deleted, new ones given their status), rule-sources.json's data.rows quotes, and build/test/rows-expect.json (the data.rows rules check asserts its "match" rows; `node build/test/rows.js` regenerates it only with a page run, so patch it in place). rule-sources.json rewritten with JSON.stringify(o,null,1) is the same data (older hand-added entries were compact). Base Mechanics lines that repeat elsewhere in the book ("- Aphrodisiac Breath") need a hand quote anchored on a checked line just before them, never on a gap line.

**Next:** the rulings of 2026-11-27 (second batch, the paragraph below: Multi-Armed / Multi-Tailed, Hibernate, Elemental Resistance, Magic Devour, Willing Ejaculation Outside, the Flashlight on an Apparition, Cock Lewd before 150 PP as a check), or Phase 3 (C1–C7, above). Ask the user first. C1 (item-granted Blessings / Curses / Traits) and C2 (Disabled entries keep their hooks; every way a Sustained Spell ends) are the core ones several later rows need.

**Rulings of 2026-11-27 (second batch), not built yet** (RULES-FOR-CLARIFICATION.md, Settled; Hypnagogic Tone and Leave Luck To The Heavens were built in v0.7.146.0): the Flashlight on an Apparition (2 Turns); Multi-Armed bars Multi-Tailed: Gradual too; Hibernate's doubled AP at Stage 6 only; Elemental Resistance does nothing against the listed Weaknesses (×2 stays); Magic Devour only on a Spell the listed protection would stop; Willing Ejaculation Outside lands on one Near Character the ejaculator picks, whose Evasion must beat the roll that caused it; Cock Lewd before 150 PP stays allowed (as built: close row 187's Cock part with a check). Rows waiting on these (row numbers of 2026-11-27): 116, 118, 129 / 136, 158, 187, 189, Apparition. **Still open:** whether a Cellphone Light works as the Flashlight on an Apparition.

**How each version runs** (scratchpad paths are per session; make a new folder):
1. List the rows (`build/test/report-notes.json` partial) and their gaps (a short node script over `require("./build/test/claims.js").check().all`, filtering `s==="gap"` by book and line range or by the `why` text). Read the rule text in `build/raw/<Book>.norm.txt`.
2. Edit `build/src` (registry records in `build/src/reg/*.js`; entry names only inside reg/). Patch with node scripts written via the Write tool or Edit; heredocs eat regex backslashes (grep the result). The build runs Prettier on build/src, so later string matches must use the formatted text.
3. Bump `build/version.json` (new changelog entry first), `node build/build.js`.
4. Write the checks as a block file; run them before quotes exist with `bash build/test/tools/probe/probe.sh <block.js>` (syntax-check first: wrap in `function f(){…}` and `node --check`). Insert the block into `build/test/rules.js` before the previous `  // ---- partial build-out …` line.
5. Map gap claims `{"id":[["section",[lines]]]}` (verify each maps to exactly one gap claim), then `node build/test/tools/rowdone.js map.json "Row|Row"` (drops rows, deletes the gap entries, adds empty source keys), `node build/test/tools/quote-gen.js build/test map.json`, and hand quotes for repeated list lines (`"anchor line … - item"`) with `node build/test/tools/probe/putq.js hand.json` and `qcheck.js`. A quote (and its anchor) marks its whole line checked: never quote a line whose rule isn't fully built. Rulings go in as `{"r":"…","d":"date"}` entries.
6. Trim partial rows in place (`JSON.stringify(o,null,1)+"\n"`). Check the ledger delta in the build output equals the claims meant.
7. `npm run check` (it does NOT rebuild: rebuild after any late src edit). Expected differences are the tables you changed; inspect any golden / interaction diff with `KEEP_BASELINE=1 node build/test/tools/check-all.js`, then `INSPECT="<id>" MAX=1 node build/test/tools/pw.js runner inspect` (or `interactions`), then `git checkout -- build/test/baseline.html`; re-record intended golden changes with `node build/test/tools/rec.js jobs.json` (`[[[ids],"reason"]]`).
8. Note-only scan: compare `node build/test/notes.js` with HEAD (stash); comments containing "by hand", "not built" or "left as" are flagged.
9. Commit with `git -c user.name=Claude -c user.email=noreply@anthropic.com commit` and `git add -u` (never the untracked DW-UPGRADE-SWEEP.md, build/test/backups/, build/test/tools/v14-block.js, v15-block.js, imports/Slaver Triad/Slaver_Lieutenant.png). Zip: copy the root HTML as index.html into `itch\Fallen Heroine 4.5 Simulator v<ver> (itch.io).zip` (PowerShell Compress-Archive) and send it.

**Lessons from versions 138–145.** New REG slots go in REG_SLOTS (core.js); hook slots need an order, and damage hooks only run inside moreDamage's bands (20–30); new cur fields go in build/test/state-cur.json under "fields"; hasName reads st.traits directly (move records, not virtual entries); test clothing needs a real layer (Underwear / Outerwear / Overwear); Elemental Immunity upgrades Resistance and Absorption upgrades Immunity (combine with elemCombine); Combat Spell checks need Polemokinesis; a helper that calls fresh() wipes characters made before it; older checks may call hooks without their record.

## Later: Google Doc changes of 2026-11-27 (to do after the partial gaps)

Found when the Doc was compared in a scratchpad copy on 2026-11-27. Not imported yet (except the lines Step 0 takes). Do them with a full `node build/tools/gdoc-import.js`, after the partial build-out.

- **Base Mechanics, Offensive Roll Limit.** The Doc's section replaces "Condensing AP For Roleplay" in the project's rule text. Already built in v0.7.78.0 (six Offensive Rolls a turn, Condensing, Fragmenting; check base.offRollLimit): after the import, quote its lines to the existing checks, and compare the wording (Curse +4 per Additional Action is in the text now).
- **S.P.L.U.R renamed S.P.L.U.R.T** (Super Pressurized Lactation Udder Rifle and Tank) in Items and Base Mechanics. Touches saved keys and HEAD_ALIAS; saved characters must still load.
- **New entries:** the Spell Weapon Alteration (Magic: grant, alter or remove Deadly Shape or Reload; change a Deadly Shape weapon's Status Effect) and the Modification Deadly Shape (Items: Flat, Edged, Pointed, each with Excels / Falters). Both start as gaps.
- **Honeyed Words and Help Me:** "Can only be used Once per Turn" is gone from their text (the meta line still says Once Per Turn for Honeyed Words; check both).
- **Divine Healer:** inflicts Any One Special Status Effect of Choice without the Top 20% roll.
- **Audio Recorder, Handyman's Friend:** OD, not HP (the Recorder's shriek, Devious Traps).
- **N.U.L.L:** a displaced Body Part can't be Targeted or Bound.
- **Observant:** its list adds Shinobi No Jutsu: Traps, PRISON, Sticky Goop: Gooey Trap. Challenge Badge, Tsukumogami, Seals of Ars Goetia: list changes (read them at import).
- **Wording only:** Lock On ("guaranteed"), Item Shift / Material Alteration ("Changed Form").

## Progress

Row numbers above stay as they were on 2026-11-27 (the table shrinks as rows close).

- **v0.7.138.0 (build-out 1: Phase 0 and Phase 1, part 1).** Phase 0: Broken closed (stale: its heading line just wasn't quoted); the sweep of the rows with no owner entry found no other stale row (P.R.I.S.O.N and S.U.C.C have their missing pieces marked text in the ledger, not gap). Phase 1 kinds 1, 2 and the overrides: 13 rows closed (Broken, Headless, Portal Creation, Sanctified Article, Profane Article, Tech Savvy, Ambush, Assassin, Triggered, Counter Dodge, Parry, Weightless, Frizzled), 5 trimmed to the gaps left (Super Mode Transformation, Heart Knight, Off With Their Head, Tentacle Abomination, Tsukumogami); 36 gap claims now checked (15 checks, pb1.*). 260 → 247 rows. New hooks: REG endureWhen (an Endure source only while it holds), ownWarn (an owned entry's option-dependent warnings), the effect flags endure and secOff. Next: Phase 1 part 2 (the numbers and conditions, item options).
- **v0.7.139.0 (build-out 2: Phase 1, part 2).** 12 rows closed (Immortal, Virtue Embodiment (Charity), Gloves, Mana Barrier, Cocktail Dress, Hypnotic Suggestion, Energy Efficient Barrier, Counter Barrier, Tight Hold, Nitro Charge, Quick Shot, Exotic Meat), Fling trimmed to Unseen Hand's augmenting Traits; 23 gap claims now checked (13 checks, pb2.*). Five of the closed rows were already built and only needed a check (Immortal, Charity, Gloves, Mana Barrier, Cocktail Dress). 247 → 235 rows. Blocked on a ruling: Leave Luck To The Heavens' first 54 (already in the Open list). Left for Phase 1 part 3: Idealized Form, Negative Corruption, Orgasm Pleasure Reduction, Multiple Rolls, Slam!, One Spell Pony's doubled penalties, Mouth Onahole (Lubricated), Think Fast, Resize Convenience, Perfect Fit, Material Alteration, Egg Nuke, Armory Creation, Mirror, Simplified GM Clothing, Ego Swap.
- **v0.7.140.0 (build-out 3: Phase 1, part 3).** 15 rows closed (Idealized Form, Negative Corruption, Orgasm Pleasure Reduction, Slam!, One Spell Pony, Mouth Onahole, Think Fast, Resize Convenience, Perfect Fit, Material Alteration, Egg Nuke, Armory Creation, Mirror, Simplified GM Clothing Rules Option, Ego Swap), Multiple Rolls trimmed to several Body Parts of one Character; 24 gap claims now checked (16 checks, pb3.*). One Spell Pony was already built and only needed a check. 235 → 220 rows. New: charLv (a kept Characteristic’s Level), roll.nRolls (Action Order), roll.corr2 (Corruption on a Sensitivity Roll), formChange / formEnd (a Changed Form kept or reverted at the End of Battle), itemExplosive, egoSwap (the Animakinesis Traits move with their Soul). Phase 1 is done apart from Leave Luck To The Heavens (its ruling). Next: Phase 2.
- **v0.7.141.0 (build-out 4: Phase 2, part 1: B1, B5, B7).** 12 rows closed (Profane, Sentimental Memento, Artifact of Power, Sanctified, Socks, Player Character Creation Item Limit, Seal: Marbas, Seal: Phenex, Siphoning, Jinx, Popularity Contest, Habitual Defense), Vibrancy trimmed; 13 gap claims now checked (9 checks, pb4.*). Popularity Contest was already built (check only). 220 → 208 rows. New: modCreationBlock / creationWarn (the one-per-character modifications), gearBudget and the gearToEP action (lvl.gearEP), faChoose / faPickRun (a Forced Activation chosen by the Character who Triggered it, PROMPT_FN.faPick), sealPP, Jinx’s always.defendResult, Habitual Defense’s targeted. Left from these groups: B1’s Collars (moves to B2); B5’s Hyper Sensitive Body; B7’s Anima (needs Anima Barriers / Shields first). Next: Phase 2 part 2 (B2 placement, B3 grounding / Airborne).
- **v0.7.142.0 (build-out 5: Phase 2, part 2: B3, B2).** 7 rows closed (Overwhelming Force, Follow!, Headwear and Collars (placing), Chastity Device, Insertable Items, Special Key, Pacification Equipment Placement & Removal), 5 trimmed (Gravity Well, Immoveable, Push & Pull, Honeyed Words, Exchange); 28 gap claims now checked (15 checks, pb5.*). 208 → 201 rows. New: effect flag ground (offKeys Disables the flight / jump entries, fxLive hides the Airborne effects), groundFor (Grounded 1 Turn), effect field overrides (fxLive), followBlock, insEquipBlock / insTaken / insHoles, peArmsBlock, pePlaceRule, REG slot placePart; Push & Pull spellMulti (its AOE cast used to act on the caster). Goldens Magic:Honeyed Words|H / |E re-recorded (refused first by the new can’t-Change-Position rule). Left from these groups: Umbrella and Airborne (Key Terms) (the Airborne positioning notes and immunities), Bodysack’s 2 AP, Massage Therapist / Rough Master (no roll flow), Unequipping a piece for 1 AP. Next: Phase 2 part 3 (B4 Mana stores, B6 damage and negation by target type).
- **v0.7.143.0 (build-out 6: Phase 2, part 3: B6).** 5 rows closed (Shield Bearer, Indomitable, Horny, Fuzzy Fluff, Shock Collar); 23 gap claims now checked (6 checks, pb6.*). Shock Collar was mostly built (check), but its Fulgur read missed Absorption (fixed with elemCombine). 201 → 196 rows. New: statusNeg (Shield, Indomitable), p.shieldNeg, p.spiralX, curseStrX. B4 (Mana stores: Enchanted Piercings, Gemstone Accessory, Enchanted Jewelry, Rapunzel) and Undead’s Incendium wait on rule questions (RULES-FOR-CLARIFICATION.md, Open). Next: Phase 2 part 4 (B8 dispersal and light; B9 after its ruling; leftovers: Hyper Sensitive Body, Anima, Umbrella / Airborne).
- **v0.7.144.0 (rulings 2026-11-27: B4 Mana stores, Undead and Incendium).** Mana stores: 0 AP for anyone, 1 AP with Energy Blast / Dedicated Warrior (gemAP); Rapunzel’s Hair is a store (hairStore: fill, absorb, overflow, Draw); Incendium: Pure’s drain roll maxed against Undead (rule incendiumMax). 2 rows closed (Enchanted Piercings, Gemstone Accessory), 3 trimmed (Enchanted Jewelry, Rapunzel, Undead); 10 gap claims checked (3 checks, r1127.*). 196 → 194 rows. Golden Body:Rapunzel|H re-recorded (Mana past Max Mana now flows into the Hair).
- **v0.7.145.0 (build-out 7: Phase 2, part 4: B8).** No row closed, 3 trimmed (Shadow Puppetry, Void, Apparition); 13 gap claims checked (6 checks, pb8.*). New: darkDisperse / darkHit (a Void or a Shadow dispersed by Explosions, Incendium: Pure, Sacratus, Flashbang / Firecracker, Flasher, the Flashlight), the Shadow unharmable (always.damaged 29.99), Apparition’s Anima-only Spells, Item limit and automatic Made Physical (Milk / Semen, Anima). Open question: the Flashlight’s duration on an Apparition. S.U.C.C and T.I.E.D.U.P (Apparitions / Incorporeal) left for the medium phase. Next: B9 (Special Status chances) after its ruling, or Phase 3.
- **v0.7.146.0 (build-out 8: Phase 2, part 5: B9 Special Status chances; Leave Luck To The Heavens' table).** Doc text of 2026-11-27 for six entries. 5 rows closed (Hypnagogic Tone, Aphrodisiac Breath, Aphrodisiac Fluid, Pheromone Attraction, Leave Luck To The Heavens), Special Status Effects (sources) trimmed to Level Drain's, Anima's and D.R.A.I.N's; 9 claims now checked (5 gaps, 4 new lines), 8 checks (pb9.*). 194 → 189 rows. New: p.defBot (the last failed Reactionary Roll in the bottom 20%), specialOnHit (hooks.js); Aphrodisiac Breath / Fluid inflict Weakness, Breath Play Stunted on any failed reaction, Honeyed Words Heartache, Hypnagogic Tone's Resistance Roll of 70 and Heartache; Leave Luck renumbered (56 Gain a Trait by hand; bug fixed: Infinite Damage Received had set damage to zero, now 68 Zero Damage Received does). Checks v44.hypnagogic (forced failed Resistance) and v48.breathPlay (defBot) adjusted. Ledger: Anima as a source of the four Special Status Effects is 4 new gaps (the Anima row).
