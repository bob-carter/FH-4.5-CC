# Telepathy rebuild (proposal, 2026-11-01)

**Status:** Phase 1 built in v0.5.25.0, Phase 2 in v0.5.26.0 (reg/telepathy.js; rules checks tp.*). Spiritual Dependence is built as a share per Provider (percent of each cost) that the Benefactor sets on the card, with a "Draw Mana from my Providers" switch, not a dialog at every cost; a Vessel's damage waits on the card until the Vessel divides it. As built, every member who isn't kissed gets "Break free" (wanting to break free counts as being bonded against their wishes); members see only the bonds they're in. The Any Distance list is still not read by the range rules (claims marked gap).

The rules author rewrote the Telepathy group in the Google Doc (imported 2026-11-01, not committed yet; the claims ledger before the change is backed up in `build/test/backups/claims-v0.5.24.0-2026-11-01.json`). Wordless Connection is now the base Spell. It creates Magical Bonds with a Frequency Strength set by its tier, and seven abilities are toggled on inside those bonds. Empathy Protection, Voodoo Protection, Voodoo Karma and Forced Bond are gone. Share and Pain To Pleasure are rewritten as abilities. Empathy Sponge, Voodoo Ritual, Spiritual Dependence, Idol Theory, IP Ban, Intimate Connection and Antenna Adjustment are new.

## Settled (the user, 2026-11-01)

1. **Frequency Range Needed** (e.g. "20~40") is the Frequency Strength the Wordless Connection must have. An ability works only while that Strength is inside its range.
2. **Ability cost:** the abilities cost nothing and can be toggled on and off freely, at will.
3. **Pain To Pleasure:** each Sadist makes a regular Sensitivity Roll.
4. **IP Ban:**
   - It removes one character from one Magical Bond they are in. Nothing stops them being added again.
   - It costs nothing.
   - Whoever uses it must be a member of that Magical Bond.
5. **Antenna Adjustment:** changing the tier also changes the Frequency Strength straight away.

## What the sheet has now (to be replaced)

- **The bond engine** (`src/more.js`, "LINKED CHARACTERS"):
  - `ENC.bonds` holds one record per Spell cast, always two members, with one special role.
  - The engine also has `BOND_KINDS`, `bondSpell`, `bondDamage`, `bondSensRedirect`, `bondSensSpread` and the Share wrapper on `addEffect`.
  - It runs three start-of-turn steps: Pain To Pleasure (`cur.ptp`), Forced Bond (`cur.fbond`) and Voodoo Protection's 0 HP end.
- **Records:** seven records use `bondSpell` (reg/magic-a-e.js, magic-f-i.js, magic-j-p.js, magic-r-y.js). They are listed in reg/views.js and in data/magic.js:19.
- **Wordless Connection:** it sets the `telepathy` flag, which lets `voiceBlock` (specials.js) skip Silence, a penetrated Mouth and Earplugs.
- **Intertwined Stars** (Anima group) also uses `ENC.bonds` / `bondSpell`. It hasn't changed and must keep working.
- **Rules check `immune.groups`** casts Forced Bond to test the Tin Foil Hat.

## Design

**One connection per Wordless Connection cast.** A new `ENC.links` list (Intertwined Stars keeps `ENC.bonds`) holds:
- `{id, by, sus, tier, freq, bonds: [...]}`;
- `sus` is the sustain link in the caster's `cur.sustain`, so cancelling the Spell, the upkeep and Sustained-Spell breaks keep working as they do;
- `freq` comes from the tier: Minor 20, Moderate 40, Major 60, Monumental 80, Magnificent 100.

**Magical Bonds.** Each bond is `{id, members: [tab ids], roles: {ability: tab id}, on: {ability: true}, firm: [tab ids]}`. How the cast range sets them up:
- **Single-Target:** one bond, caster and target.
- **Omni:** one bond with every character. A "leave myself out" tick removes the caster.
- **AOE:** the caster builds the bonds in an in-page dialog after the cast. They choose which targets share a bond, and can make several bonds. Each bond needs two or more members, and the targets are the AOE's targets plus the caster.

**The bond dialog** (`bondDialog(link)`, in `#modal` like the Characters and version dialogs; native prompts are blocked in some viewers):
- It opens after an AOE Wordless Connection cast, once `castFx` has made the sustain link and dropped immune targets. The same dialog, prefilled, opens from the panel's "Edit bonds" button, so bonds can be regrouped later at 0 AP.
- One row per eligible character (the caster plus the AOE's non-immune targets), and one column per bond. Each cell is a tick: "is this character in Bond 1 / 2 / …". A character can be ticked in several columns.
- It starts with one bond ticked for everyone. "Add bond" adds a column; each column header has a ✕.
- A line under each column shows its member count. OK stays disabled while any bond has fewer than two members, with the reason shown ("Bond 2 needs two or more members").
- OK writes `link.bonds`; abilities and roles of a bond that survives keep their settings. Cancel (or Escape / clicking outside) keeps one bond of everyone, so a cast is never left without bonds.
- Single-Target and Omni casts don't open it; Omni shows the "leave myself out" tick in the panel instead.

**The Telepathy panel** sits on the caster's sheet while they sustain the Spell, with a read-only copy on every member's sheet. Per bond it shows:
- the members;
- each ability's On / Off toggle (0 AP; greyed out with "needs Frequency 40–60" when out of range);
- the role pickers each ability needs (Empath, Protector / Vessel, Benefactor, Idol, Masochist).

Abilities need the character to own that Trait. Only the caster toggles and assigns roles; nothing in the rules lets members do it.

**Leaving a bond:**
- *Breaking free:* a member who doesn't want to be bonded gets a "Break free" button on their sheet, usable once per turn. It makes a Resistance Roll; the roll to beat equals the bond's Frequency Strength. On a success it removes them from every bond of that connection.
- *Defeat:* a member who becomes Defeated (`defeatedNow`) is removed from that connection's bonds.
- A bond left with fewer than two members ends.
- When the Spell ends (cancelled, broken or out of Mana), every bond ends unless Intimate Connection made it firm.

**Immunity:** characters immune to Telepathy (Tin Foil Hat, Firewall) can't be added. `magicImmune` / `immuneTo` are checked as in `castFx`.

**Old saves:** `ENC.bonds` records of the removed kinds are dropped on load, along with their "… (Protector)" / "(Victim)" effects. Their `cur.ptp` and `cur.fbond` fields also go: removed from state-cur.json, cleared on load.

### The Spells and abilities

| Entry | Needs | Built as |
|---|---|---|
| Wordless Connection | Tier: Any | Above. The any-distance list and `voiceBlock` stay as now, applied to every bonded member, not only the two of a pair. |
| Empathy Sponge | 20–40, one Empath per bond | A Protectee's Sensitivity Roll is made as usual. Its PP, its Sexual Damage (Mana loss) and its Penalty Effects go to the Empath instead. (Reading T1.) |
| Share | 60–80 | The current `addEffect` wrapper for every member of the bond: temporary roll modifiers and Status Effects added to one member are added to the others. |
| Voodoo Ritual | 40–60, one Protector or one Vessel per bond, the rest Victims | Protector: the Direct Damage a Victim would take goes to the Protector as True Damage, on the same body part, or the Main Body if they lack it or it's at 0 HP; the Victim takes none. Vessel: the Direct Damage the Vessel takes is split among the Victims as True Damage, in an in-page dialog where the Vessel enters the split. Corruption Stage Sinful or higher with every member a Victim: the result of any member's Sensitivity Roll is applied to every other member (T2). |
| Spiritual Dependence | 40–80, one Benefactor per bond | A new Mana source, "Draw from my Providers" (`cur.draw = "bond"`), sits beside the batteries and gemstones. When the Benefactor pays a Mana cost, a dialog asks how much each Provider pays (T3). |
| Idol Theory | 20–100, one Idol per bond | Every Sustained Spell effect on the Idol is copied to the Receivers. A copy ends when the Idol's ends and costs no extra upkeep. A Receiver who leaves the bond loses their copies; the Idol's Spell goes on (T4). |
| Pain To Pleasure | 60–100, Corruption Stage Sinful+, one Masochist per bond | HP damage of any kind to the Masochist (T5) queues a regular Non-Erotic Sensitivity Roll (Ruling 3) for each Sadist at the start of their next turn. The old "Size = Potential Damage" die is gone. |
| IP Ban | a member of the bond | 0 AP: pick a member of a bond you're in and remove them from that bond. They can be added again. A firm member can't be removed (T6). |
| Intimate Connection | 1 AP, Wordless Connection sustained by the user | A "Special Kiss" button on a Near ally in one of the caster's bonds, with no roll (T7). It makes the pair firm until the end of battle: breaking free, IP Ban, Defeat and the Spell ending don't remove them. If the Spell ends, the firm members keep a bond of their own, and their active abilities stay on. |
| Antenna Adjustment | sustaining any Sustained Spell | 0 AP. Change the tier of a Sustained Spell you're casting; the upkeep becomes the new tier's cost. For Wordless Connection the Frequency Strength changes too (Ruling 5), and abilities outside the new range switch off. |

Fulgur's "Costs for Telepathy are Halved" now applies only to Wordless Connection's Mana, since the abilities are free.

## Readings (answered by the user, 2026-11-01)

All ten suggested answers were accepted except:
- **T4:** the Spell doesn't end when a Receiver leaves the bond; that Receiver only stops receiving the effect.
- **T8:** one Resistance Roll per turn, and the roll to beat equals the bond's Frequency Strength.

The original wording of the readings, with the suggested answers:

- **T1 Empathy Sponge:** does the Protectee still roll, with the Empath taking the results? Or does the Empath roll in the Protectee's place, as Empathy Protection did? [The Protectee rolls; the PP, Mana loss and penalties go to the Empath.]
- **T2 Voodoo Ritual (Sinful):** "All Remaining Characters … affected by the Result". [The same result (PP, Mana loss, Penalty Effects) applies to each of them, with no roll and no Resistance.]
- **T3 Spiritual Dependence:** "All Costs of anything that requires Mana" can be paid by the Providers. Can a Provider pay more Mana than they have, or below 0? [No. Each pays at most their current Mana, and the Benefactor covers the rest.]
- **T4 Idol Theory:** do the shared Spells cost the Idol's caster more upkeep, and do they leave a Receiver who leaves the bond? [No extra cost; yes, they end when the Receiver leaves.]
- **T5 Pain To Pleasure:** "All Damage" to the Masochist. [HP damage of any kind (Direct, True, from Spells or Status Effects); Sexual Damage doesn't count.]
- **T6 Intimate Connection vs IP Ban:** can IP Ban remove a firm member? ["Unbreakable": no.]
- **T7 Special Kiss:** the sheet has no Special Kiss action. [A 1 AP action on a Near ally, with no roll; a Gagged or Mouth-penetrated character can't kiss.]
- **T8 Breaking free:** when, and for how much? [Once per turn on their own turn, 0 AP. It's a Resistance Roll, made only by characters who were added against their will; allies are assumed willing, and a "Not willing" tick lets them break free too.]
- **T9 Roles:** "For Every Magical Bond created, the Caster must assign One Character the role". Can one character hold the role in two bonds, and can the caster change roles later? [Yes to both, at 0 AP, like the toggles.]
- **T10 AOE bonds:** "who is connected to who can be freely chosen". [The caster groups the AOE's targets into one or more bonds, each with two or more members; a character can be in more than one bond.]

## Phases (one version each; full check, rules checks that quote the rulebook, claims ledger updated)

**Phase 1: the connection.**
- Wordless Connection with Frequency Strength.
- Bonds by cast range, with the AOE dialog.
- The Telepathy panel, with roles and toggles but no ability effects yet.
- Breaking free, Defeat, IP Ban, Intimate Connection and Antenna Adjustment.
- Immunity, the old-save cleanup, and removing the four gone entries (data, records, views, BOND_KINDS, the turn-start steps).
- The `immune.groups` check moves to Wordless Connection.

Claims: the 16 old ones retired, the 2 Wordless Connection ones rewritten, the 16 any-distance / mind ones kept under the new text, and the new Wordless Connection, IP Ban, Intimate Connection and Antenna Adjustment claims added.

**Phase 2: the abilities.** Empathy Sponge, Share, Voodoo Ritual (Protector, Vessel, Sinful all-Victims), Spiritual Dependence (the Mana source), Idol Theory and Pain To Pleasure. These six entries' claims are added and checked.

**Separately (small, can come first):** the other changes from the same import:
- Living Plushie: +200 HP / +1000 MM in place of doubling.
- Mundane: doubles Ethereal Beauty's Permanent Low HP, doesn't affect the Hair Mana limit, and its Resistance bonus is rounded down.
- One Blessing per Long Rest.
- Unpowered Mech Suit can't switch to Full Mech.

## Tests

- **Phase 1 rules checks:**
  - Frequency Strength by tier;
  - bonds by Single / AOE / Omni (and Omni without the caster);
  - Resistance vs Frequency to break free;
  - Defeat removes a member;
  - IP Ban: needs membership, can re-add;
  - Intimate Connection: survives the Spell's end, cleared at the end of battle;
  - Antenna Adjustment: tier, upkeep and Frequency, an ability switched off out of range;
  - Tin Foil Hat immunity.
- **Phase 2:** one check per ability. Each covers the range gate as well, plus the Vessel split and the Sinful all-Victims case.
- **Goldens:** the Telepathy scenarios change (expected; re-recorded with reasons). Intertwined Stars must stay identical.
