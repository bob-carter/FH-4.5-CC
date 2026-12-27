# Unresolved rolls in state exports (proposal, 2026-11-05)

**Status:** built in v0.6.3.0. Written against v0.6.2.7. As-built notes are at the end.

**Goal:** Export Encounter State and Export Character State also carry unresolved rolls and prompts. The importing sheet puts them on the right characters and walks the player through them in the order they happened.

## What the sheet does now

- **Left out on purpose:** `incoming` (rolls waiting for a reaction) and `prompts` (questions with buttons) are in `SYNC_BUILD`, so a state never carries them. Applying a state leaves the importing sheet's own lists alone.
- **Controlled characters:** `stateApply` skips a Controlled character completely. Those are the characters whose player has to react, so this is the main thing to change.
- **Roll codes:** the single-roll code (`FH2…`) already delivers a roll to another sheet. It creates a stand-in tab if the roller isn't open, and handling the roll logs a "Reactionary effects" code to send back. This proposal reuses both.
- **Order:** rolls are in order within one character, but nothing records the order across characters. Many rolls have a time (`t`), but rolls built by `pushIncoming` don't, and neither do prompts.
- **Display:** every waiting card shows at once on its character's tab. Nothing leads the player from one to the next.

## How it would work

### An example

The GM's sheet has the Enemies ticked Controlled. The player's sheet has Aurora ticked Controlled.

1. On the GM's sheet, a Thug attacks Aurora. The roll waits on the GM's copy of Aurora.
2. The GM exports the Encounter State. Aurora isn't Controlled there, so her roll is included.
3. The player imports it. Aurora's own state is kept because she's Controlled, but the roll is added to her.
4. The sheet says "1 roll is waiting" and takes the player to it. The player Blocks with the Shield and Accepts.
5. The player exports. Aurora's new HP and empty list go back to the GM, and the GM's copy of the roll clears.
6. If a reaction hurt the Thug, such as a counter, that effect goes back in the same state and is applied to the GM's Controlled Thug.

### Sending

- **New setting:** "Include unresolved rolls and prompts" in Automation settings, under "Sharing state between sheets". It's on by default, since leaving it off would silently drop rolls.
- **What's sent:** each exported character's `incoming` and `prompts`, unless that character is ticked Controlled on the sending sheet. Those rolls are the sender's to answer.
- **Both formats:** the code carries them as data. The text format adds a readable line for each, such as `Waiting: Slaver Thug's Attack 100 at Main Body, 25 damage`. Editing that line by hand changes nothing, like the other notes in that format.
- **Auto-copy after End Turn:** this includes them too, so it covers the most common hand-off.
- **Sender's card:** it gets a small tag, "Sent in state 12". Its buttons stay, because a sheet with no Controlled ticks may still be the one that answers.

### Receiving

| Character on the importing sheet | Its state | Its rolls and prompts |
|---|---|---|
| Controlled | Kept | New ones are added |
| Not Controlled | Replaced by the state | New ones are added, and ones this sheet sent earlier are removed once the sender has seen them and no longer lists them |

- **No answered roll comes back:** the sheet remembers each roll and prompt it has received, as `id@character`, in a capped list that isn't exported, like `importedIds`. A later state that still lists one doesn't bring it back. Including the character means a Protector redirect still arrives, because it's the same roll on a different target.
- **Nothing local is lost:** a state only clears a roll this sheet had already sent, and only if the sender had applied that state first. Each state adds a small map of which states it has seen. Without this, two exports crossing in the middle would delete a roll nobody had answered.
- **Missing roller:** this uses the same stand-in tab as a roll code. It mostly happens with Export Character State, which sends one character.
- **Undo:** the existing Undo restores the rolls, prompts and memory, and cancels the walkthrough.

### Order and prompting

- **Recording order:** each roll and prompt gets an order number the first time `commit` sees it. Doing this in one place covers every place in the code that creates them. The number travels with the item.
- **After importing:** the summary dialog adds "3 rolls and 1 prompt are waiting: Aurora Frost (2), Recluse (2)", with **Start** and **Later**.
- **Walkthrough:** Start goes to the first item's tab, opens its section, scrolls to the card and highlights it. A small "1 of 4" bar offers **Skip** and **Stop**. When an item is resolved, it moves on, switching tabs if needed.
- **Guided, not locked:** later cards stay usable. Redirects move rolls between characters mid-sequence, and a hard lock could get stuck there. The walkthrough follows a roll by its id, so a Protector redirect simply moves to that character's tab.
- **Later:** the cards stay on their tabs as they do now, and a top-bar button, "Waiting (4)", restarts the walkthrough. A reload loses the walkthrough's position, but not the cards.

### Effects going back

Reactions can change the roller, for example with a counter or a reflection. Today that makes a code someone has to copy by hand.

- **Rolls:** delivered rolls are marked `imported`, so the existing code still gets made.
- **New:** those effects also go into the next state export and apply automatically to a Controlled roller, once each, using the same memory of what has been received.
- **Why it matters:** otherwise the effect would be applied to the replying sheet's copy and then be ignored, because the roller is Controlled on the other side.

### Prompt buttons

Prompts are plain data, but what a button does can depend on the sheet it runs on. A text search of the 48 button actions gives a first sort. It only looks for patterns, so every action still needs reading by hand:

| Group | Actions | Examples | Plan |
|---|---|---|---|
| Reads the last roll or sheet state, which isn't exported | 6 | `sensNE`, `counterGo`, `escAgain`, `curseFollow`, `slothRepeat`, `gemLust` | Check each. If it can't run elsewhere, it arrives as a notice |
| Refers to a character, item or roll by id | 8 | `blockWith`, `pePlace`, `reroute`, `bcRemove`, `ejacForced`, `lesserKeyReroll`, `chaFail`, `fetishSet` | These work while the ids match, as they should for the same character. If an id is missing, the prompt says so |
| Neither, on a text search | 34 | `none`, `dropHeld`, `statusShake`, `restRoll`, `willingEjac` | Read each. Most should travel as they are |

- **Default:** a button not yet cleared arrives as a plain notice stating what was asked, with the other sheet's answer buttons removed. It's never dropped silently, and it never runs something it shouldn't.
- **Half-finished reactions:** the Block prompt is the common case. It's tied to its roll by id, so it can travel with it. A Damage Negation result already rolled also travels, because it's stored on the roll.

## Size

Measured on the sample encounter (9 characters) with real rolls:

| Export | Code length |
|---|---|
| No rolls | 1,329 |
| 3 rolls (Attack, Lewd, Grapple), attackers' state included | 1,761 |
| 3 rolls and 1 prompt | 1,857 |

That's at most about 145 characters per roll, counting the attackers' own state changes. One roll alone came to 1,615 and each further roll to about 75. A prompt adds about 100. Rolls hold many empty fields (about 340 characters of raw data each), so leaving those out should shrink them further. I haven't measured that. The text format will grow more because of its readable lines.

## What this doesn't do

- **Character files:** .json, Text Sheet and PNG cards stay as they are, with no pending rolls. A build shouldn't carry a moment in a fight.
- **Live sync:** it's still copy and paste, or a file. A roll only arrives when someone imports.
- **Two sheets answering the same roll:** if neither sheet ticks the character as Controlled, both can answer it, and the first state to come back wins. Controlled ticks prevent this, and the "Sent in state 12" tag warns about it.
- **Different builds:** as you said for states generally, that's for the GM and player to sort out.

## Build plan

1. **Audit:** read all 48 button actions and record which can travel.
2. **Transport:** order numbers, the setting, export and apply rules, received memory, seen map, stand-in tabs. Bump the state format to 3, and keep reading format 2.
3. **Effects going back:** carry and apply them automatically.
4. **Walkthrough:** summary dialog, highlighted card, "1 of 4" bar, top-bar button.
5. **Text format:** readable lines and parsing.

**Tests:**
- Files suite and two-profile browser tests for the example above, crossing exports, Undo, a redirect mid-walkthrough, a re-applied state, a missing roller and format 2 codes.
- Rules checks for what the walkthrough changes in play, and the usual full check.

## Settled (the user, 2026-11-05)

1. **Rolls on a character Controlled by the sender** stay out of the export.
2. **Order:** a guided walkthrough. Later rolls aren't locked.
3. **Effects on the roller** apply automatically through the next state.
4. **The setting** is on by default.
5. **Scope:** the two State buttons, not character files.

## As built (v0.6.3.0)

- **Order numbers** are kept in memory (`SYNC_ORD`, a WeakMap filled by `commit`), not on the rolls, so saved characters don't change. After a reload, what was already waiting falls back to tab order. Delivered items do store their order (`syncN`), so the walkthrough and the Waiting button survive a reload.
- **Fingerprints** compare item and clothing lists with how they first opened on each sheet (`fh45cc.base` in browser storage, not on the character). After a list changes it goes in full from then on. A mismatch keeps the receiving sheet's list and says so. The setting "Send full item and clothing lists" is the way out.
- **Prompt audit,** by reading all 48 actions: only `sensAgain`, `sensThree` and `slothRepeat` depend on a roll a state doesn't carry. Those arrive as notices and stay answerable on the sender's sheet (`SYNC_PROMPT_LOCAL`). The rest act on the prompted character, or check that the id they name still exists.
- **Effects on a roller** use the code's hash in `ENC.importedIds`, so a state and a pasted code can't both apply one. The queue is in the sheet's browser storage (`fh45cc.sheet`, `fx`), and is dropped once the other sheet's state says it saw them.
- **A character Controlled on the other sheet:** the sender's copy of a sent roll clears once that sheet has seen the state, even if the roll isn't answered yet, because that sheet now answers for it.
- **The trims:** the state drops the sheet's name, puts "in battle" once, and drops empty values. The code also drops the timestamp. `hair` and the turn bookkeeping (`rollHist`, `actedTurn`, `_spMax`, `icNet`) stay, because they're real values on the character.
