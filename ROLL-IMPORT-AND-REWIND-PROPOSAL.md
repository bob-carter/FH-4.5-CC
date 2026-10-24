# Proposals: roll import and Rewind

Status: built in v0.5.0 with the user's decisions: no name match → the active pane; codes even with no target; combat-log lines copy codes; reactionary effects travel as their own code; copy-format and duplicate settings in Automation; Rewind keeps 10 turns, reports links only, on its own screen. The Rewind spell still uses its own in-memory snapshots.

## 1. Roll import

**Goal.** A roll made on one copy of the sheet (another player's browser, a GM's file) is pasted into another copy and appears there as an incoming roll, as if it had been rolled on the same page: with Accept, Contest and Reaction buttons, and the same follow-up effects.

### 1.1 The Roll Summary format (built in v0.4.32)

Clicking the big result number still copies the readable summary. When the roll was sent at someone, it now ends with one more line:

```
Aria — Attack vs Brute (Main Body)
Dice: d100 → 80
Flat modifiers: 0
Multipliers: none
Result: 80 · 2 damage

FH-ROLL v1 eyJ2IjoxLCJmcm9tIjoiQXJpYSIs…
```

The code is base64 JSON: `{v:1, from, type, rolls:[{target, p}]}`. `p` is the exact incoming payload the sheet built: type, label, total, top / bottom 20%, damage, body part / zone / clothing aim, imbues, Physical Status Effect, defences allowed, Bound Strength, flags such as Unavoidable, Armor Piercing or guaranteed status. Ids and progress fields are left out. An AOE roll carries one entry per target. The readable lines are unchanged, so pasting into a chat still reads well. Discord and most chats keep the code intact, because it's plain ASCII on one line.

### 1.2 The importer

- **Where:** an "Import roll" button on the Incoming card, plus Ctrl+V anywhere on the sheet when the clipboard holds an `FH-ROLL` line. Reading the clipboard needs the browser's permission; the button opens a small paste box as the fallback.
- **Target:** each entry's `target` name is matched against the open tabs: exact match first, then ignoring case and spaces. A match gets the roll. With no match, it goes to the active character pane, and the card says "meant for Brute; no open sheet with that name". An AOE code goes to every matching tab, and the rest goes to the active pane once.
- **The sender:** the roll needs a `from` character for its effects that act on the roller: counters, Spines, a Chastity Barrier's True Damage, Pin Down, Milk contact. If a tab with that name is open, it is used. Otherwise the importer opens a light **proxy tab** with that name: an Enemy or Heroine sheet with no entries, marked "imported". Effects that hit the roller are then logged there as text for the other player to apply. The `fromId` in the payload is replaced by the proxy's id.
- **Placement:** if both are in the encounter, their Positions are kept. A new proxy is placed Near the target, since the roll reached them.
- **Duplicates:** each code carries the sender's roll time, and importing the same code twice is refused.
- **Without a code:** if only the readable lines are pasted (an older version, or a roll at nobody), the importer reads `<name> — <roll> vs <target> (<part>)` and `Result: N · D damage`, and builds a basic incoming roll of that type, total and damage. It asks which zone or part to use when the line doesn't say.

### 1.3 Work

| Piece | Size |
|---|---|
| Parser (code; fallback for the readable text) and version check | small |
| Target matching and the proxy tab | small–medium |
| Pushing the payload (`pushIncoming` with a new id) | small |
| Import button / paste box / Ctrl+V | small |
| Tests: round-trip every golden roll type through the code | medium |

One version.

### 1.4 Questions

1. When nothing matches the target name: always the active pane, or ask when more than one tab is open?
2. The proxy tab for an unknown sender: open it automatically, or attach the roll to "an imported roller" with no tab?

## 2. Rewind (rolling a character back to the end of an earlier turn)

**Goal.** Undo mistakes and redo a turn: pick a character and an earlier turn, and the sheet returns to how it was when that turn ended.

### 2.1 What exists

- The Rewind spell keeps in-memory snapshots of every sheet at the start of each of its owner's turns (the last 6). They're lost on reload, and only Rewind owners get them.
- There is no general Undo.

### 2.2 Proposal

- **Snapshots:** at every End Turn, the sheet saves a snapshot to local storage: every tab plus the encounter, compressed JSON. Keep the last 20 per battle and clear them at End Battle (optional: keep the last battle's).
- **Per-character view:** a "Rewind" button in the character's Combat Dashboard opens a list: "Turn 3 end · HP 120/200 · Mana 640 · AP 0 · statuses…". Picking one shows a diff: HP, Mana, PP, statuses, effects, bound / penetrated parts and items that will change.
- **Scope:** choose "this character only" or "everyone".
  - *This character only* restores their sheet and leaves the others alone. Incoming rolls aimed at them since then are kept for re-resolving, unless you clear them.
  - *Everyone* restores the whole encounter, the safe choice for re-running a turn.
- **Links between characters:** binds, penetrations, bonds and Curses placed by someone else involve two sheets. "This character only" reports the links it can't fully restore, e.g. "Brute still holds Aria's Left Arm on Brute's side", and offers to clear them on the other sheet.
- **The Rewind spell:** it switches to these snapshots (start of turn = end of the previous turn), so it works after a reload too.
- **Mid-turn Undo (optional):** the same store with a snapshot before each action gives a one-step Undo button. Semi-automatic mode needs this snapshot anyway.

### 2.3 Work

| Piece | Size |
|---|---|
| Snapshot store (End Turn, local storage, size cap) | small |
| Rewind dialog with the diff | medium |
| Single-character restore and the cross-sheet link report | medium |
| Rewind spell on the new store | small |
| Optional Undo | small |

One to two versions.

### 2.4 Questions

1. How many turns back (20 is suggested)? Keep the previous battle's snapshots?
2. Should "this character only" also clear the other side of cross-sheet links automatically, or only report them?
3. Do you want the one-step Undo at the same time?
