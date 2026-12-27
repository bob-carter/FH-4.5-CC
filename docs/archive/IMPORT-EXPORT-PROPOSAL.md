# Character files: Text Sheet and PNG Card (proposal, 2026-11-03)

**Status:** built. Phases 1 (import safety) and 2 (Text Sheet) are in v0.5.30.0, phase 3 (pictures and PNG cards) in v0.5.31.0, phase 4 (Compendium) in v0.5.32.0, phase 5 (State Sync) in v0.5.33.0, phase 6 (the sample encounter) in v0.6.0.0. All six phases are built. Pictures are refused over 8192 px a side (not 4096: phone photos are often larger).

This proposal covers six things:

1. **Text Sheet (.txt):** a short character sheet in plain text that a person can read and edit, and that the sheet can import. It replaces section 10 "Raw Sheet".
2. **PNG Card (.png):** a picture with the whole character hidden inside it, in the same spirit as Koikatsu cards. A new button in section 1 attaches a picture to the character. Exporting puts the character into that picture. With no picture attached, the card shows the Text Sheet drawn as an image. There is also an encounter card holding every open tab.
3. **Character Compendium:** a new look for the saved characters: grouped by type, sortable, a summary under an arrow beside each name, and "Add to encounter" with no confirmation.
4. **State Sync:** export and import of what is happening right now (HP, clothing, PP, positions, statuses, dropped items …) for one character or the whole encounter, to keep several players' sheets in step.
5. **Import safety:** what stops a file from carrying harmful code, and what should be added.
6. **New sample encounter:** two heroines and the Slaver crew, replacing "Batgirl vs. Goblins & Orcs".

## Settled (the user, 2026-11-03)

1. **Picture storage: (a).** The picture is shrunk on attach (longest side 768 px, WebP) and kept in the character. It goes everywhere the character goes.
2. **.json exports include the picture.**
3. **Section 10 becomes the Text Sheet.** Today's computed printout is removed, not kept as a second view.
4. **Importing a character that's already in the compendium asks first:** "Update *name*, or save as a copy?"
5. **There is an encounter card:** one PNG holding every open tab.
6. **C1:** "+ Encounter" always adds a numbered copy, Heroines included.
7. **S1:** each tab gets a **Controlled** switch. A tab with it on ignores incoming states.
8. **S2:** states don't carry builds. A character in a state with no open tab is looked up in the Character Compendium. If no saved entry matches either, the player is asked to import that character.
9. **S3:** there is no same-computer live sync.
10. **E1:** the sample heroines get original names: **Recluse** (inspired by Black Widow) and **Aurora Frost** (inspired by Luna Snow). Both names can still be changed.
11. **E2:** Aurora uses **Magical Girl Transformation**.
12. **E3:** the Slaver Lieutenant is a **Villain**.
13. **No Horde in the sample:** three individual Slaver Thugs instead.

## What the sheet has now

- **Section 10 · Raw Sheet** (`src/ui-raw.js`, `rawSheet()`). This is a read-only textarea of computed output: HP per part, roll modifiers, damage formula, clothing durability, Sensitivity, a list of every passive bonus, and the entries. Copy, Download .txt, Download .json, Import .json and Print buttons sit above it.
  - The text is a **report, not a save**. Most of it is derived (totals, dice, factors, "granted by" lines) and can't be read back. What the player actually chose is missing from it: entry option counts (`o.k`), condition switches (`o.c`), boost switches (`o.boost`), the advanced editors' settings, clothing mods and so on.
  - Nothing tests it: no golden, interaction or rules check reads `rawSheet()`.
- **JSON** (`exportJSON` / `importChars` in `src/actions-events.js`). This is the full state, lossless. Import saves every character to the compendium (`slotPut`, which runs `migrate`). A dialog then asks whether to open them in tabs. The Characters dialog also has "Export all tabs" (an encounter file).
- **Section 1 · Character Identity & Levels** (`renderS1` in `src/ui.js`). It has no picture field. Nothing in the state holds an image.
- **Storage:** every tab and every compendium slot is one JSON string in `localStorage` (`saveAll`). Browsers cap that at about 5 MB per site, shared by everything.

## 1. Text Sheet

### Goal

A file that is:
- **compact:** one line per entry;
- **editable:** change a tier, add a Trait, rename a character in Notepad;
- **importable:** it rebuilds the character, the way a JSON import does.

To make that possible, the file holds **what the player chose**, not what the sheet works out. Computed values can still be shown for reading at the table, but only as comments, which import ignores.

### Rules of the format

- **Sections:** `[Identity]`, `[Level]` (Enemies: `[Enemy]`), `[Base]`, `[Status]`, `[Characteristics]`, `[Traits]`, `[Items]`, `[Clothing]`, `[Blessings & Curses]`, `[Penetration]`, `[Effects]`, `[Text]`.
- **Fields:** `Key: value` lines.
- **Entries:** list lines starting with `- `.
- **Current and maximum on one line** (settled 2026-11-03): anything with a current value is written `current/max`: `HP: Main Body 90/150, Left Arm 12/30`, `SP: 22/40`, `AP: 1/3`, and each clothing part `Chest 4/16`.
  - **Import reads the number before the slash** as the current value.
  - **The number after the slash** is read only where the player sets the maximum: an Enemy's HP per part, and a custom clothing piece's CD. Everywhere else the sheet works the maximum out itself. If the file's maximum differs from the sheet's, the import note says so and the sheet's value is kept.
  - A value above its maximum is lowered to the maximum.
  - Values with no maximum (PP) stay single: `PP: 35`.
- **Comments:** anything after `#` is a comment, to the end of the line. A line that starts with `#` is ignored. Every computed value is written as a comment.
- **Names are rulebook names.** Tiers use the tier's own label (`[Major]`, `[Tier 2]`), matched by prefix as `exTier` in `src/examples.js` already does. The book is written only when a name exists in more than one book, e.g. `- Soul: Name`.
- **Options** go in braces at the end of an entry line: `{Frequency 60, Condition: In water, x3}`. Each kind of option has a short form:
  - option value `v`: `Label N`
  - condition switch `c`: `Condition: label`
  - count `k`: `xN`
  - boost switched off: `-Boost: source`
  - second tier: `2nd: label`
  - disabled: `off`
- **Anything without a short form** goes, unchanged, in one trailing `{= ...json...}` block on that line. Examples: an advanced editor's data (`o.adv`), item mods with Souls, Power Armor integration. It isn't pretty, but nothing is lost, and the player can leave it alone.
- **Order and spacing don't matter.** Unknown keys and blank lines are allowed. Header and keys are matched without regard to case.

### Example: the Slaver Lieutenant (a real export; mid-battle values added for the demo, lists cut short)

```
# Fallen Heroine 4.5 CC · character sheet · v0.5.29.0
# Lines and text after "#" are notes only; Import ignores them.

[Identity]
Name: Slaver Lieutenant
Type: Enemy
Genitals: Cock

[Enemy]
Category: Devil                             # dice and limits follow the category

[Status]                                    # current/max
HP: Head 30/30, Main Body 90/150, Left Arm 12/30, Right Arm 30/30, Left Leg 30/30, Right Leg 30/30  # total 222/300
MM: 0/0                                     # MR +0 per post
SP: 22/40
AP: 1/3
PP: 35                                      # Sensitivity d10

# Rolls: ATT +25 d100 · GRA +5 d50 · LEW -3 d100 · CUR +0 d50 · VIO -3 d100
#        EVA -12 d50 · ESC +13 d50 · STR +17 d50 · RES -16 d50
# Damage: BPD 52 · EPD 64 · Weight 26 / 26

[Characteristics]
- Swole                                     # Form / Main
- Hidden Strength [III]                     # Form / Secondary
- Powerhouse                                # Form / Secondary
  …

[Traits]                                    # Traits 7 / 7
- No Need for Spells                        # Physical · Technique
- Charge!                                   # Physical · Movement
- Protector                                 # Physical · Defense
  …

[Items]                                     # Weight 26 / 26
- Weapon User [One-Handed · Cumbersome] equipped {label: Stun Baton, 2nd: Melee · Energy, Effect: Broken, Mod: Enhanced Armory (Fulgur: Pure)}  # W8 · OD 64/64
- Shield Bearer [Cumbersome] equipped       # W8 · OD 256/256 · DN d96
- Steel Chains equipped                     # W4 · OD 40/40

[Clothing]                                  # Max Total CD 338
- Boxer Briefs | Underwear | Hips 6/6, Genitalia 8/8, Ass 8/8, R Upper Leg 4/4, L Upper Leg 4/4
- Cargo Pants | Outerwear | Hips 20/20, Genitalia 16/16, Ass 16/16, R Upper Leg 28/28, L Upper Leg 28/28, R Lower Leg 26/26, L Lower Leg 26/26
- Athletic (With Lower Arm) | Underwear | Shoulders 8/8, R Upper Arm 6/6, L Upper Arm 6/6, Chest 10/10, Stomach 10/10, R Lower Arm 6/6, L Lower Arm 6/6
- Light Armor (R Upper Arm) | R Upper Arm 16/16
- Light Armor (R Lower Arm) | R Lower Arm 16/16
- Light Armor (L Upper Arm) | L Upper Arm 16/16
- Light Armor (L Lower Arm) | L Lower Arm 16/16
- Light Armor (Chest) | Chest 4/16
- Light Armor (Stomach) | Stomach 16/16

[Penetration]
Oral 0, Ass 0, Pussy 0, Cock 0

[Text]
Notes: >>>
Imported from Slaver Triad Character Sheets 4.0 (Import Summary).
…
<<<
```

A Text Sheet can also be pasted in. Multi-line text fields use a `>>>` … `<<<` block, so they need no escaping.

### What it keeps and what it doesn't

| Kept | Not kept (filled from defaults on import, as `migrate` does) |
|---|---|
| Identity, level, level-ups, sacrifices, enemy category and Horde | combat log, prompts, roll panel settings |
| base stats the player set, manual damage modifiers | UI choices (theme, collapsed cards, tabs) |
| every Characteristic, Trait, Item, clothing piece, Blessing / Curse with all their options | battle-only and turn-only `cur` fields (`state-cur.json` lifetimes "battle", "turn", "scratch") |
| current HP / MM / SP / PP / hair / gem Mana, penetration stages, Bound parts | encounter links (Positions, bonds, Telepathy), which belong to the encounter, not the character |
| status effects and temporary effects that last across battles | the uid: a new one is made, unless an optional `UID:` line is kept |
| text fields: notes, kinks, other, favored curses | |

The state schema file (`build/test/state-cur.json`) already labels every `cur` field "saved", "battle", "turn" or "scratch". The writer takes the "saved" ones and skips the rest, so the list stays correct as fields are added.

### Import

- **One button:** section 10's "Import .json" becomes "Import…". It accepts .json, .txt and .png and decides by the file's content, not its name. The Characters dialog's import uses the same function.
- **Paste:** section 10's textarea gets a "Paste a sheet…" button. It opens an in-page dialog with an empty textarea and Import / Cancel.
- **Unknown or misspelt names:** the import never guesses silently. Before anything is saved, an in-page dialog lists each line it couldn't place, with the line number. For each line the player can choose the closest match (by name distance), pick from a dropdown, or skip it. Other problems are listed the same way: a tier label that doesn't exist, an option that the entry doesn't have, an item slot that isn't valid.
- **After parsing,** the character goes through the existing path: `migrate` → `slotPut` → the "Open in a new tab?" dialog. A Text Sheet behaves exactly like a .json import from there on.
- **Already in the compendium** (settled): when a compendium character has the same uid, `slotPut` asks first, in an in-page dialog: **Update *name*** or **Save as a copy**. A copy gets a new uid and a numbered name. This applies to every import kind (.txt, .json, .png).
- **Round trip guarantee:** export → import → export gives the same text. A new test checks this on every golden scenario's character, so a field the writer forgets shows up as a failure.

### Section 10 after the change (settled: it replaces the Raw Sheet)

- **Name:** "10 · Text Sheet".
- **Buttons:** Copy, Download .txt, Download .json, Download .png, Import…, Paste a sheet…, Print.
- **Textarea:** it shows the Text Sheet. Today's computed printout (`rawSheet()`) is deleted. Its readable values live on as the `#` comments, so a stat block pasted into chat still shows HP, MM, dice and so on.

## 2. PNG Card

### Attaching a picture (section 1)

- **Card:** a small "Picture" card in section 1, beside the name.
  - With no picture, it shows an **Attach picture…** button.
  - With a picture, it shows a thumbnail, **Replace…** and **Remove**.
  - The thumbnail also shows in the tab's header (`paneHead`), so tabs are easier to tell apart.
- **Formats:** any image the browser can open (PNG, JPEG, WebP, GIF's first frame). Opening a PNG Card here only takes its picture. Importing the character is done with Import.
- **Storage:** see Question 1. A picture is far bigger than a character. Several full-size pictures can fill the browser's 5 MB on their own, and then autosave fails for everything.

### How the data goes in

- **Carrier:** a PNG is a list of chunks. Readers skip chunk types they don't know, so the picture still opens in any viewer.
- **The chunk:** the export adds one **`iTXt` chunk** with the keyword `fh45cc`, placed just before `IEND`.
  - **Contents:** the full JSON, the same as Download .json, so the card is lossless, including things the Text Sheet leaves out. It is compressed with deflate. Modern browsers have `CompressionStream`, so no library is needed. A character is a few KB to a few tens of KB once compressed.
  - **Why `iTXt`:** it's the standard chunk for text with compression and UTF-8, and many tools can show it. Koikatsu instead appends its data after `IEND`, which works but is fragile: some programs drop or reject trailing bytes.
- **Code:** writing and reading the chunk is about 80 lines of JavaScript (CRC32, chunk splice, inflate), with no outside library, so the sheet stays a single offline file.
- **Reading a card:** Import finds the `fh45cc` chunk, inflates it and passes the JSON to `importChars`. A PNG without the chunk gets the message: "This picture has no character in it."
- **Pictures that aren't PNG:** a JPEG or WebP picture is redrawn into a PNG on a canvas first. It looks the same, but the file can be several times larger. The card is always a PNG, because PNG is the format whose extra chunks survive.

### With no picture: the Text Sheet as the image

- **Drawing:** the export draws the Text Sheet onto a canvas: monospace font, the page's light theme, a header band with the name, type and level. That canvas becomes the PNG.
  - **Width:** a fixed width, e.g. 900 px. Long lines wrap.
  - **Length:** the height follows the sheet's length, with a hard cap of 8,000 px. Beyond that the drawing ends with "… (the full character is inside this file)".
- **Same data:** the hidden chunk still holds the full JSON. The picture is only the human-readable cover.
- **No editing through the picture:** an edited image can't be imported, because the chunk would still hold the old data. Editing is done in the .txt.

### Encounter card (settled)

- **Button:** the Characters dialog gets **Export all tabs as a card** beside "Export all tabs".
- **Hidden data:** the chunk holds the same data as the encounter .json: `{encounter, tabs, enc}`, with groups and distances. The `enc` part also carries the encounter's own state, such as dropped items and traps.
- **Cover:** a grid of portraits, up to 4 across, each with the name, type and level under it. A character without a picture gets a tile with their initials. The encounter's name, if one is given in the export dialog, goes in a header band.
- **Import:** importing it works like importing the encounter .json today. The uid question from Settled 4 is asked once, for all the characters that already exist: **Update all**, **Copies for all**, or **Choose for each**.

### Where cards break

Some services **remove the hidden data** when a card is uploaded: most social sites, chat apps that recompress images, and image hosts that "optimise". The picture survives; the character doesn't. Sending the file as a file attachment, or through Discord as an attachment, generally keeps it. Discord only re-encodes the preview. The sheet can't detect this; the export dialog says it in one line.

## 3. Character Compendium

### What it is now

The Characters dialog (`openSaves`, `src/actions-events.js`) lists the saved slots as a single table in the order they were saved. Each row has only the name, **Load** and **Delete**. **Load** asks "Open *name* in a new tab?" every time, and there is no way to see what a character is before opening them. The slots store bare states, with no date and no summary.

### Layout

```
Characters                                          [Save current as…] [New] [Import…]
Search [________]   Sort [Name ▾]   Show [All types ▾]

▾ Heroines (3)
  ▸ Aurora Frost     Lv 5 · 412 HP · 8 Traits        [+ Encounter] [Open] [⋯]
  ▾ Recluse          Lv 6 · 380 HP · 9 Traits        [+ Encounter] [Open] [⋯]
      ┌ portrait │ Heroine · Level 6 · EP 40/90 · Saved 2026-11-03 21:14
      │          │ HP 380 (Main Body 190, Head 38 …) · MM 1200 · SP 20 · AP 3
      │          │ Traits: Stealth, Ambush, Takedown Flip, Escape Artist, …
      └          │ Characteristics: Athletic, Professional Wrestler, Honeyed, … (17)
▸ Villains (1)
▸ Distinguished (0)
▾ Enemies (4)
  ▸ Slaver Stalker   Monstrous · 300 HP · 6 Traits   [+ Encounter ×N] [Open] [⋯]
  ▸ Slaver Thug      Devil · 150 HP · 3 Traits       [+ Encounter ×N] [Open] [⋯]
```

- **Grouped by type:** the four types (Heroine, Villain, Distinguished, Enemy) are separate sections, in that order. Each heading shows a count and folds open or closed. The open or closed state is remembered per browser.
- **Sort:** within each group, by Name (A→Z), Level (or Enemy category), Last saved, or Total HP. The choice is remembered.
- **Search** filters by name, player or any entry name ("Stealth" finds everyone with Stealth).
- **▸ arrow beside each name:** opens a short summary under the row. It shows the type and level (Enemies: category and Horde size), EP, the date saved, total and per-part HP, MM, SP and AP, every Trait, and the Characteristics, with the list cut short after 12 entries and a count. If a picture is attached, it shows as a thumbnail.
  - The numbers come from `computeFor(slot)` and are only worked out when the arrow is opened, so a large compendium still opens instantly.
- **Row buttons:**
  - **+ Encounter:** adds a copy straight into the encounter, with **no confirmation**. The copy gets a new uid. If the name is already open, the copy is numbered ("Slaver Stalker 2"). This applies to every type, Heroines included (settled). It joins its type's group (`importGroup`), and the dialog stays open so several can be added in a row. A small "Added Slaver Stalker 2" note shows in the dialog.
    - Enemies also have a number box (**×N**) to add several at once.
  - **Open:** the same as + Encounter, but it then closes the dialog and switches to the new tab. It doesn't ask either.
  - **⋯ menu:** Rename, Update from the current tab (asks first, because it overwrites), Export (.txt / .json / .png), Delete (asks first, as today).
- **Slot data:** each slot gains `savedAt` and a cached `sum` (type, level, HP total, trait names), refreshed whenever the slot is written. The rows read the cache, so the collapsed list needs no compute at all. Old slots without one are filled in the first time the dialog opens.
- **Unchanged:** the "Export character / Export all tabs / combat logs" buttons and the example encounters move to a "Files & examples" fold at the bottom of the dialog.

## 4. State Sync

### Purpose

Several players each run their own copy of the sheet, and the GM runs the enemies. After each turn, one player sends what changed, and everyone else's sheets update to match. This is **not** a character file. The receiving sheet must already have the characters; a State Sync only changes their **current condition**. Builds aren't touched.

### What a state holds

**Per character:**
- HP per part, max-HP changes, and Bound parts, with who holds them and the hold Strength;
- MM, SP, PP, AP, Corruption spent, hair and gem Mana;
- clothing: CD per part, worn or not, displaced;
- penetration stages, and who is penetrating;
- Status Effects and temporary effects, with turns left;
- Sustained Spells and their upkeep;
- items: equipped, slot, dropped, OD, quantity used;
- pregnancy, ejaculation and orgasm counters, transformation / form, mech mode;
- turn and battle flags.

All of these are the `cur` fields labelled "saved", "battle" or "turn" in `state-cur.json`. "Scratch" fields (half-finished rolls) are left out.

**Encounter:** groups and distances (Positions); items lying on the ground (`ENC.piles`); traps, charges and sacred ground; Telepathy links and bonds; whose turn it is. Logs and roll-panel settings are never sent.

### Two forms of the same data

**Readable (for a quick look, or a hand fix):**
```
FH45 STATE 1 · encounter · 2026-11-03 21:14 · from Recluse's sheet · round 3
@Recluse #k3f9a2
HP Main Body 150/190, Head 38/38, Left Arm 20/38
MM 820 · SP 14 · PP 35 · AP 1
Cloth Catsuit: Chest 12/20, Pelvis 20/20 · Gloves off
Status Aroused 2 · Effect "Striking Pose" +10 ATT 1
Bound Left Arm by Slaver Stalker (Str 2)
@Slaver Stalker #p0q7z1
HP Main Body 0/150 · Defeated
Dropped Handcuffs
[Encounter]
Groups: 1 Recluse, Aurora Frost · 2 Slaver Stalker, Slaver Controller
Far: 1–2
Ground (group 1): Handcuffs (from Slaver Stalker)
```
Only what differs from a character at full health with nothing going on is written, so a fresh character is one line.

**Compact code (for chat):** `FH45S1:` followed by the same data as deflated JSON in base64url. Measured on the sample encounter (nine characters, v0.6.1.0): one character is about 1,060 characters as a code and 2,320 as text; the whole encounter is about 4,450 as a code and 22,760 as text. (The earlier estimate of 200–800 for an encounter was wrong.) **Since v0.6.2.0** a state leaves out whatever is at the character's full strength: the same encounter is 1,349 to 1,605 characters as a code and 3,844 to 4,725 as text, and one character 465 to 605 / 666 to 876. Two sheets with different builds are for the GM and player to sort out.

Both forms import the same way. The **Copy state** button gives the compact code. **Copy as text** gives the readable form.

### Buttons (superseded by v0.6.1.0)

The top bar now has Import, Export Encounter State and Export Character State. Automation settings hold Copy as text (on by default) and Auto-copy after End Turn (off by default). Import works out what it was given (roll, state, Text Sheet, .json); pasting anywhere does the same, and a file dropped into the window imports too. Controlled is a tick beside each name in Encounter & Positions and beside Turn on the top bar. The list below is the original plan.


- **On each character (Trackers card header):** Copy state, Copy as text.
- **Controlled switch (each tab, settled):** a "Controlled" switch on the tab bar and the Trackers card, saved with the character. A tab with it on **ignores incoming states**: its own sheet is the authority. A player turns it on for their own Heroine, and the GM for the enemies. Controlled tabs show a small ● on the tab. The apply note lists them: "Kept: Recluse (Controlled here)". States sent *from* this sheet still include Controlled characters, so the others receive them.
- **Encounter-wide (tab bar, beside Duplicate):** **Sync ▾** with:
  - Copy encounter state
  - Copy as text
  - Apply a state…, which opens an in-page paste box
  - Auto-copy after End Turn (a switch: the encounter state goes to the clipboard every time someone on this sheet ends a turn, ready to paste into chat)
- **Paste anywhere:** pasting text that starts with `FH45S1:` or `FH45 STATE` into the sheet, outside an input box, applies it directly. This is the fastest path: copy in chat, click the sheet, Ctrl+V.

### Applying a state (automatic)

- **Matching characters:** by uid first. When a character was opened from someone else's file, the uid is the same on every sheet. If no uid matches, the sheet matches by name, but only when exactly one open tab has that name.
- **Applying:** the matched characters are updated at once, with no confirmation, as the user asked. A short note follows: "State from Recluse's sheet applied: 4 characters, encounter positions. Undo". **Undo** restores the snapshot taken just before applying. It lasts until the next change.
- **Characters with no open tab (settled):** states don't carry builds. For each character that isn't open, the sheet looks in the Character Compendium, by uid first and then by an exact name.
  - **Found:** an in-page dialog lists them: "Not open here: Slaver Thug 3 (in your Compendium). Open them and apply the state?" with **Open and apply** / **Skip**. Choosing Open adds them as + Encounter does, but keeps the sender's uid so later states match. Then their part of the state is applied.
  - **Not found:** the same dialog lists them under "Not in your Compendium", with an **Import…** button. It uses the normal Import… (.txt / .json / .png). When the import finishes, the waiting state is applied to the new tab. **Skip** applies the rest of the state without them.
- **Older states:** each state carries the sender's time and a counter that goes up on every commit. If a state is older than the last one applied from the same sender, the note says so and offers **Apply anyway**. Without this, pasting yesterday's message would quietly roll the battle back.
- **Rules after applying:** derived values are recomputed with the normal `commit()`. No battle hooks (turn start, damage, sensitivity) fire on an applied state, because the sender's sheet already ran them. Without this, damage reactions would happen twice.

### Limits (stated in the UI help line)

- This is copy-and-paste sync, not live sync. Live sync between computers needs a server that both sheets talk to, and the sheet is a single offline file. It could be added later as an optional relay without changing this format.
- Two players applying different states for the same turn: the last one applied wins. The note says which sender's state is showing.

## 5. Import safety

### What already holds

- **No code runs from save data.** The sheet's formulas (`evalExpr`, `evalCond` in `src/engine.js`, which use `new Function`) only take expressions from the rulebook data built into the page. A save stores entry keys, and those are looked up in `BYKEY`. A save that puts a formula in an effect's modifiers is added as a number (NaN → 0), not run.
- **Unknown entries are dropped:** a key not in `BYKEY` is skipped where it is read.
- **No network:** the sheet makes no network requests, so an import can't send anything anywhere.

### Risks and the measures to add

| Risk | How it would happen | Measure |
|---|---|---|
| **Script in text fields** (the real one) | A name, label, note or clothing name like `<img src=x onerror=…>`. The sheet builds its HTML as strings (22 `innerHTML` sites), and one missed `esc()` would run it. | (1) An **import sanitizer**: every string from a file has control characters stripped and is capped in length (names 80, notes 20,000). (2) A headless **injection test**: load a character with an HTML payload in every string field, render every section, dialog and the Text Sheet, and fail if the payload makes an element or runs. That finds any missed `esc()` now and later. |
| **Prototype pollution** | JSON keys `__proto__`, `constructor` or `prototype` surviving into `Object.assign` and changing every object in the page | Parse every import with a reviver that drops those three keys at any depth. |
| **Malicious picture** | An attached image that is SVG (which can hold script), a remote URL (which reveals the viewer's IP when the image loads), or a huge file | Only accept `data:image/png`, `jpeg` or `webp` with base64. Re-encode every picture through a canvas on import, as is done on attach, which removes anything hidden in it. Cap pictures at 4096 × 4096 before shrinking. |
| **Decompression bomb** | A PNG chunk or `FH45S1:` code that inflates to gigabytes and freezes the tab | Stop inflating at 8 MB. Refuse files over 20 MB before reading them. |
| **Bad numbers** | `Infinity`, `NaN`, `1e308` or negative values in HP, quantities or turns, which break maths or loops (e.g. qty 1e9 in a list built per unit) | Clamp each number field to its sane range on import (HP ≥ 0 and ≤ 10× max, qty 1–999, turns ≤ 999), using the field list in `state-cur.json`. |
| **Oversized lists** | 100,000 temps or log lines filling storage and slowing every render | Cap list lengths on import (temps 200, log 2,000, items 500). Excess is dropped, and the import note says so. |
| **State Sync abuse** | A pasted state can only change current values, of characters that are open (or that the player chose to open from the Compendium); Controlled tabs ignore it | No builds, notes or text fields are applied from a state (except Status names, checked against `STATUS`, and effect names, sanitized as above). |
| **Encounter files changing other tabs** | An encounter file's `enc` adding groups that name tabs it didn't bring | Keep only group members that are open tabs or in the file. |

Also worth adding: a **Content-Security-Policy** `<meta>` tag in the page that blocks every network request (`default-src 'none'`, `img-src data: blob:`, inline scripts and styles allowed). Even if a script got in, it couldn't send anything out. The formulas need `'unsafe-eval'`, so that stays allowed. This is one line in `shell.html`. It must be checked that the print view and file downloads still work, since downloads use `blob:` URLs.

## 6. New sample encounter

**As built (v0.6.0.0)**, changed from the plan below so every character is legal (Trait points, Weight Capacity, requirements; checked by `sample.legal`):
- Recluse and Aurora Frost are Level 8 (5 Trait points each). Recluse: Stealth, Ambush, Takedown Flip, Hidden Stash, Concealed Surprise (Hidden Compartment needs Mana Jugs, so it's Hidden Stash; Feint, Counter Dodge and Waist Grab dropped); Escape Artist comes from her Leather Gloves' Enhanced Armory (an Apparel item, as the rules allow; the Unitard can't take it). Sharpshooter added for her pistols. Curse: Command (Head).
- Aurora Frost: Wordless Connection, Idol Theory, Share, Striking Pose, Glacialis: Pure (Flourish, Centerpiece and Amplify dropped; Jet Boots dropped for weight). Her Civilian outfit and Magical Girl stage outfit are separate (formOnly). Blessing: Gleam (Chest).
- Positions: Group 1 is the heroines with the Stalker and the Dominator (the sheet's groups are Near inside, so the ambush shares their group); Group 2 the Lieutenant and three Thugs, Far; Group 3 the Controller, Distant from Group 1.
- The Lieutenant is a Level 8 Villain with Hidden Strength III (Weight Capacity 26 for his 26 of gear). The Controller casts Silence, Hypnotic Suggestion, Orgasmic Gasp, Lock On and Highlight (Sonic Boom needs Polemokinesis, and Disorientation / Defense Shatter need Sonic Boom). The Dominator gains Statuesque and Alpha (Intimidation and Rough Master need them). Thugs are Lowly with Hidden Strength I so their armor fits.

Replaces "Batgirl vs. Goblins & Orcs" (`src/examples.js`), under the name **"Recluse & Aurora Frost vs. the Slaver Crew"**. No tests use the current sample, so nothing breaks.
- **Helpers:** built with the same `exChar` / `exTrait` / `exItem` / `exCloth` helpers.
- **Name checks:** every entry name below is checked when the sample builds. An unknown name throws, and a new **sample test** builds it and fails on any sheet warning, such as a missing requirement.
- **Tiers:** chosen at build time.
- **Goal:** opening this one encounter touches nearly every system the sheet has.

### Heroines

**Recluse (inspired by Black Widow): spy, infiltrator, grappler**
- **Showcases:** Stealth and Ambush; holds and grapples; concealed weapons; Sharpshooter ranged attacks; escapes; a voice-based group Sensitivity effect; Item Proficiency (advanced editor); a Curse on a Heroine.
- **Characteristics:** Athletic, Professional Wrestler (thigh-lock wrestling), Honeyed voice + Seductive Whisper, Emotional Intelligence, Assertive, Audacious; Soul: Shinobi No Jutsu, Item Proficiency (Weapon User / Supernatural).
- **Traits:** Stealth, Ambush, Takedown Flip, Waist Grab, Feint, Counter Dodge, Escape Artist, Hidden Stash + Concealed Surprise.
- **Items:**
  - Weapon User (One-Handed · Light), labelled "Stinger gauntlets" and kept in the Hidden Stash;
  - Weapon User (ranged pistols, used with Sharpshooter);
  - Augmented Reality Visor, Zip Tie, Adhesive Bandages.
- **Clothing:** sports bra, panties, and a catsuit (Unitard) with an Enhanced Armory modification. The catsuit shows Apparel mods.
- **Blessings & Curses:** one Lewd Curse at low Strength. Her notes give it a background from her spy training.

**Aurora Frost (inspired by Luna Snow): ice-powered idol singer, magical girl**
- **Showcases:** Elemental Imbuement (ice); **Magical Girl Transformation** (settled), which changes Henshin's two States to Civilian and Magical Girl; **Telepathy**, with Wordless Connection and Idol Theory (she is the Idol); Style and SP (Popularity Contest, Striking Pose, Flourish); Voice abilities; a Chaste Blessing.
- **Characteristics:** Healthy, Singsong main voice + Vocalist, Pitch Control, Studious, Balanced. Soul:
  - Elemental Affinity (Glacialis);
  - Henshin A Go Go Baby! (Magical Girl Transformation requires it);
  - Magical Girl Transformation;
  - Popularity Contest.
- **Starting state:** she starts in her **Magical Girl State**. The rules only let her transform during a successful Short or Long Rest, so a Civilian start would leave her stuck there for the whole demo.
  - The State costs 100 Mana per turn and ends when her Mana runs out. This shows the upkeep and the forced reversion.
  - Her notes explain the Civilian limits: no Level Up bonuses, and d10 Offensive, Evasion, Escape and Struggle rolls.
- **Traits:** Glacialis: Pure, Wordless Connection, Idol Theory, Share, Striking Pose, Flourish, Centerpiece, Amplify (Acoustikinesis).
- **Items:** a microphone (Photoacoustic Microphone), Jet Boots, Healing Potion ×2.
- **Clothing:** a stage outfit for the Magical Girl form and everyday clothes for the Civilian form.
- **Blessing:** a Chaste Blessing (e.g. Gleam) at low Strength.

They start in the same group. Aurora's notes suggest casting Wordless Connection on Recluse first, so a new player sees the Telepathy card straight away.

### The Slaver crew (loosely after the Slaver Triad import sheets)

The seven imported Slavers fall into three roles: stalkers / ambushers, shield bodyguards / lieutenants, and dominators / subjugators, plus one spellcasting Controller. The sample keeps one of each role, trimmed to about 8 Characteristics and 4–6 Traits so each is easy to read, and adds three plain Thugs (settled: no Horde).

| Character | Type | Role (from) | Showcases |
|---|---|---|---|
| **Slaver Lieutenant** | Villain (settled) | leader with a shield (Lieutenant, Bodyguard) | the Villain type (d100 dice, Corruption); Shield Bearer and the Shield roll; Protector (guarding a Thug) and Block; Charge!; Minion Recruitment |
| **Slaver Stalker** | Enemy (Monstrous) | ambusher (Stalker, Ambusher) | Stealth and Ambush on the enemy side; Tight Hold and Quick Strike; Restraints (Handcuffs, Tape, Steel Chains) placed on a Bound part |
| **Slaver Controller** | Enemy (Devil) | caster (Controller) | Spells (Sonic Boom, Disorientation, Lock On, Highlight); the Mana Barrier roll; Apothecary; High Tech (T.I.E.D.U.P.) and Hardening Glue |
| **Slaver Dominator** | Enemy (Monstrous) | lewd attacker (Dominator, Subjugator) | Lewd and Violate rolls; Dress Malfunction (clothing displacement); Professional Dom and Aphrodisiac Fluid (Sensitivity); Beastly Desire; Sadist; a whip (Impact Pacification Equipment) |
| **Slaver Thug 1, 2, 3** | Enemy (Devil), three tabs | rank and file | a small, plain build (about 5 Characteristics, 2–3 Traits such as Clingy and Waist Grab, a club, Tape). They show numbered copies of one build (the same naming as "+ Encounter"), several identical enemies in one group, and AOE / Omni rolls against several targets at once |

**Starting positions:**
- **Group 1:** Recluse and Aurora Frost.
- **Group 2:** the Lieutenant, the Controller and the three Thugs, Far from group 1.
- **Group 3:** the Stalker and the Dominator, Near group 1: the ambush.

That is nine tabs in all, and the Positions bar shows three groups and two distances.

### Coverage check

| System | Where |
|---|---|
| Telepathy | Aurora and Recluse |
| Transformation / forms (Henshin + Magical Girl) | Aurora |
| Elemental Imbuement | Aurora |
| Style / SP | Aurora |
| Stealth / Ambush | Recluse, Stalker |
| Holds, grapples, Restraints | Recluse, Stalker, Thugs |
| Shields, Protector | Lieutenant |
| Spells, Mana Barrier | Controller |
| Lewd / Violate / clothing displacement | Dominator |
| Several identical enemies, multi-target rolls | Thugs 1–3 |
| Villain type | Lieutenant |
| Blessings and Curses | Aurora, Recluse |
| Advanced editors (Item Proficiency) | Recluse |
| Apparel mods | Recluse |
| Pictures (part 2) | the sample ships without pictures, so each card shows its Text Sheet cover; this demonstrates the fallback |

Not covered on purpose: the Horde rules, Mechs, Power Armor and Living Plushie. A second sample can carry them later.

## Phases (one version each; full check, commit, zips)

1. **Import safety (part 5):** the sanitizer, reviver, number clamps and list caps in one shared `readImport()`; the injection test; the CSP tag. This goes first, so every later import path is built on it.
2. **Text Sheet (part 1):**
   - the `textSheet()` writer and `parseSheet()` reader, in `src/charfile.js`;
   - section 10 replaced by the Text Sheet, Import… for .txt and .json, Paste a sheet…, the unknown-name dialog, and the "Update or copy?" question;
   - the round-trip test over every golden character. It runs in the headless runner and goes into `check-all`.
3. **Picture and PNG Cards (part 2):**
   - the section 1 Picture card (shrunk WebP, stored in the character) and the thumbnail in tab headers;
   - the `iTXt` writer and reader, Download .png, the Text Sheet cover, the encounter card, and PNG support in Import…;
   - tests: card round-trip, a card with a JPEG source, a PNG with no chunk, the cover at the height cap, the encounter card.
4. **Compendium (part 3):** the grouped and sorted list, search, the summary arrow, + Encounter / ×N / Open without confirmation, the ⋯ menu, and the `savedAt` / `sum` slot fields.
5. **State Sync (part 4):**
   - the state writer and reader (text and the `FH45S1:` code), the buttons, paste-anywhere, Undo, the older-state check, no hooks on apply;
   - the Controlled switch and the "open from the Compendium or import" dialog for characters with no open tab;
   - test: play a scripted battle on sheet A, sync it after every turn to sheet B (a second headless page), and compare the two sheets' states. It also covers a Controlled tab and a character missing on B.
6. **Sample encounter (part 6):** the nine characters and the sample test.

No rulebook rules are involved in parts 1–5, so they add no rules checks. Part 6 uses existing entries only. Nothing in the claims ledger changes.
