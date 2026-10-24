# Proposal: semi-automatic mode

**Goal.** The sheet keeps working out the rules: which roll is due, against what number, which dice and modifiers apply, and what happens afterwards. The player rolls the physical dice and types the number in. Only the random numbers change hands. Everything that follows (damage, statuses, Mana, logs, prompts to the other side) still runs as it does now.

Status: proposal, not built (written at v0.4.30).

## 1. Why this is feasible

Every die in the sheet goes through one function, `rnd(n)` (`actions.js:2`; 83 call sites, including `rollTotal` in more.js). Tests already replace it with `window.__testRand`. So semi-automatic mode doesn't need to change the 83 places. It only needs to change where that one function gets its number.

The difficulty is that `rnd` is called synchronously, deep inside an action. A Barrier Talisman reaction, a trap springing or a Battle Dancer counter can each roll several times in one click, and the code can't wait halfway through for an input box.

## 2. The approach: replay with asked dice

1. **Before an action runs** (any `data-a` button, ability Use, Accept, Contest …), the sheet takes a snapshot of its state (TABS + ENC as JSON; correction: the sheet has no Undo yet, so this snapshot is new code, shared with the Rewind proposal).
2. **Each `rnd(n)` call** takes the next number from a queue of answers. When the queue is empty, it stops the action by throwing a `NeedDie {n, label}` error. The label says what the die is for ("Struggle vs Breath Play's Stunted", "Rapid Breath: second roll").
3. **The handler catches it**, restores the snapshot (so nothing half-done stays), and opens a small dice card: "Roll **d100** for **Evasion vs Rogue's Attack (41)**, modifiers +15 → you need 26+ on the die." The card has a number field and a Roll-for-me button.
4. **On submit**, the value joins the queue and the action replays from the start. The earlier dice come back from the queue, so the replay is identical up to the new die. It goes on until the action finishes with no die missing.
5. **The log** marks each die as "(rolled by hand)". The queue is cleared after every completed action.

This works for every roll, reaction, trap and trigger with no change to their code. The one requirement is that actions are deterministic apart from `rnd`, which the goldens already rely on. Actions that open other windows (`ask`, prompts) can't be replayed; they finish their die first (see 6).

## 3. What the player sees

- **Mode switch** in Automation: Dice = Automatic / Ask me / Ask for my character only. The last one makes the sheet ask only on the player's own tabs; GM characters still roll by themselves.
- **The dice card** shows the die size, what it is for, the modifiers the total will get, and the target number when there is one (contests, Struggle vs Strength, Evasion vs a trap's 70). A typed number outside 1…n is refused.
- **Several dice in one action** come one card at a time, each saying "die 2 of the action". The card shows what the earlier dice gave, so nothing seems to happen silently.
- **Suggestions without rolling (an optional second step):** the Incoming panel already lists the possible defences (Contest: Evasion, Barrier, Shield …). In semi-automatic mode it can also say which ones the rules allow or make better, e.g. "Brace Yourself is off (Armor Piercing)" or "Evasion is d10 (Smoke)". That is mostly re-labelling what the code already works out.

## 4. Work involved

| Piece | Where | Size |
|---|---|---|
| `rnd` reads the queue and throws `NeedDie` | actions.js | small |
| Wrapper around action dispatch: snapshot, catch, restore, replay | the click handler in ui.js / ABIL_ACT / ENC_ACT | medium |
| Dice card (input, label, target, roll-for-me) | new, next to the `ask` modal | small |
| Labels: the action sets `DIE_LABEL` before a roll (rollTotal gets the roll type; doCombatRoll the roll name) | about 20 places for useful labels; the others fall back to "d100 for …(action name)" | medium, can be gradual |
| "Ask for my character only" (an owner flag per tab) | state + Automation | small |
| Tests: run the goldens with a scripted queue to show replays give the same results | harness | small |

About 1–2 versions of work. The labels can be improved over time; the mechanism is complete without them.

## 5. Risks and limits

- **Actions that aren't replay-safe:** anything that calls `ask`, `confirm`, `Date.now` for ids, or the clipboard partway through. These go through a short "finish first" list. `uid()` must not change between replays, or incoming rolls would get new ids; it gets a counter that's rewound with the snapshot.
- **Rolls on another tab:** a trap springing on an Enemy, or an AOE hitting several characters. "Ask for my character only" avoids asking for the GM's dice.
- **Performance:** a replay re-runs one action, which takes milliseconds.
- **Undo:** there is none today; the per-action snapshot this needs is the same one the Rewind proposal uses, so the two can share it.

## 6. Questions for you

1. Should the sheet also ask for dice it rolls for opponents (traps, auto-reactions, Debilitating Roar), or only for the character on the active tab? Recommended: a per-tab "player-controlled" flag.
2. Sensitivity Rolls and the hidden chance rolls (Draconic Breath's second die, Flashbang's d5s, percentage chances such as the Elemental Status 20%): ask for these too, or only for the main rolls? Recommended: ask for all of them, with a per-type opt-out.
3. Should the dice card allow "re-roll" for effects that grant one (Feint, Lucky)? The rule already rolls twice; in this mode it would ask twice.
