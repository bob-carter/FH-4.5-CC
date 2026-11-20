# Proposal: smarter auto-react and tag-driven enemy AI

Status: proposal only (2026-11-20, sheet v0.7.41). Nothing here is built yet; to be revisited. The numbers in the examples are
made up to show the method.

## Where things stand

Table setup › "Enemies react on their own" makes an enemy take the first contest it can, then Damage Negation (when it has any),
then Accept (`betaAutoReact`, beta.js). It never weighs the odds or the cost, never chooses Block, Parry, Portal or a Hold, and
nobody plans a turn.

## How it would be built

A new file, `build/src/ai.js`, in four parts:

1. **Options**: list every legal move, using the functions the sheet already uses (`defenseChain` and `contestKeys` for
   reactions; the Act composer's reach, weapon and limb defaults for turns; holds; lane moves). The AI never re-implements a rule.
2. **Odds**: the chance of each outcome from the real dice and modifiers.
3. **Scoring**: what an option gains minus what it costs, weighted by the character's tags.
4. **Pick and do**: choose among the best options (with some randomness, below) and run it through the same actions a click runs
   (`ACT.incDefend`, `ACT.bpDN`, the composer's Roll). The AI never edits a character directly, so the rules, the Combat Log and
   Rewind behave as if a person had clicked, in both layouts.

Abilities that need their own AI behaviour (Protector, for one) get an optional `ai` slot on their registry record, so no ability
or item names appear in `ai.js`.

A character's settings are kept with it and travel in its saved file: `ai: { tags: [], mode: "off" | "suggest" | "auto",
aggression, predictability }`.

## Stage 1 · Smarter reactions (any character)

### Odds

A contest is one die plus a modifier against the incoming total (an Enemy must beat it; a player character must equal or beat it):

> P(success) = (die size + modifier − total) ÷ die size, kept between 0 and 1.
> Evasion d100 +5 against 62 needs a 58 or more: 43%.

A formula, not a simulation, so it costs nothing to run.

### What's at stake (one number, about 0–100)

- **Damage**: against the part's remaining HP (18 damage to a part with 30 HP left = 60); more if it would break a limb.
- **Bind**: more when it would bind the second Leg (Evasion disabled).
- **Penetration**: by stage.
- **PP**: rises steeply near 1000.
- **Curse**: a set value per Curse.

### What it costs (same scale)

- **AP**: what that AP would buy on the character's own turn.
- **Mana**: each point worth more as Mana runs low or when spells are still planned.
- **Once-per-battle uses and an item's OD**: kept for big hits; spent only when this hit is close to the largest expected.

### The chain

Reactions come in order. A free reaction is always tried first (failing it still leaves the next one). At each step the AI
compares *try it now* (P × stake − cost) with *skip to the next* and *Accept* (0).

Example: a Grunt is hit by an Attack (total 62, 18 damage to a Torso with 30 HP left; stake 60). Evasion is free: it rolls it and
fails. Barrier, d100 +20, has 58%: 0.58 × 60 = 35. Its Mana is worth 40 to it (it needs it for next turn's spell), so it Accepts.
With the **Tank** tag Barrier counts ×1.5: 52 > 40, so it raises the Barrier. The log: "Grunt raised Barrier: 58%, saves ~18
damage (Tank)".

### Modes (per character)

- **Off**: the player chooses (the default for player characters).
- **Suggest**: the React card marks the recommended option with its odds ("Evasion 43% · Barrier 58%, ~50 Mana"); one tap confirms.
- **Auto**: it reacts on its own and the log says why.

### Reaction tags

| Tag | Reaction priority |
| --- | --- |
| Bodyguard | Protector / Block for allies when they are the target, even at a cost to itself |
| Evasive | Evasion and Escape first; Block counts as costing double |
| Tank | Block and Barrier ×1.5; saves Damage Negation for big hits |
| Berserker | Reacts only when it is cheap; keeps AP for attacking |

## Stage 2 · Enemy turns: a planner driven by tags (Suggest)

Each enemy gets a **Behaviour** card (Build › Identity): tag chips, "AI on this character's turn: Off / Suggest / Auto", and
aggression and predictability sliders.

### Options

Every roll type at every reachable target, part, weapon and limb; abilities and spells; moves between Here / Far / Distant;
picking up items. A move plus the action it enables ("move to Near, then Grapple") counts as one option.

### Scoring

- **Chance to land**: the reaction maths from the other side, assuming the target reacts as well as it can: the chance its whole
  chain fails.
- **Value**: how much better the board gets for this side. For each opponent: how close to defeat, limbs Bound, PP, how dangerous
  they are.
- **Score** = chance × value − cost (AP, Mana, uses).

**Hard limits** (the option is never listed): never target Hidden characters; range; AP costs. **Preferences** (scores, which can
be outweighed): spread attacks unless a tag says to focus; prefer weakened targets (bound, low HP, high PP).

### One step at a time

Pick, roll, see what really happened, plan again with the AP left. Dice are random, so planning further ahead is mostly wasted.

Example: a **Grappler** with 3 AP.

| Option | Lands | Value | Score |
| --- | --- | --- | --- |
| Grapple Aurora's Right Leg (her Left Leg is Bound) | 55% | bind 20 + disables Evasion 40, ×2 Grappler = 120 | **66** |
| Move to Near, then Grapple Bea's Leg | 45% | 40, minus 10 for the move | 8 |
| Attack Aurora's Torso | 70% | 15 | 10 |

It grapples. If that lands, the plan is redone: Aurora's Evasion is gone, so keeping her bound (Arms, against Escape) now leads.

### Turn tags

Tags weight values; they don't run fixed scripts, so they combine.

| Tag | Turn priority |
| --- | --- |
| Grappler | Binds ×2, a bonus for the second Leg (Evasion disabled), then keeping them from escaping; prefers someone already partly bound |
| Bodyguard | Stays Near its ward; attacks whoever attacked the ward last |
| Ranged | Penalty for being Near an opponent; moving to Far counts as a gain after being hit; won't close in |
| Brute | The highest-damage Attack at the lowest-HP target; ignores Lewd |
| Seducer | Lewd on exposed zones; targets whoever is closest to 1000 PP |
| Violator | Works on targets that are bound or already penetrated; pushes stages |
| Curser | Curses the lowest Resistance; keeps Curses topped up |
| Caster | Spells by tier, managing Mana; backs off to Far when low on Mana |
| Support | Heals, buffs and removes statuses on allies before attacking |
| Coward | Below a set HP, fleeing to Distant outranks everything; fights only when cornered |
| Opportunist | Picks isolated or defenceless targets (alone at a position, out of AP) |
| Pack | All members focus the same target; fills in for a fallen packmate |
| Calculated | Always takes the best option (no randomness) |
| Erratic | Wild randomness (below) |

In Suggest mode the enemy's column shows a card: "Planned: Grapple → Aurora's Right Leg · 55% · would disable her Evasion", with
Do it / Skip / Do it all, and the other two options underneath.

## Randomness: second and third choices can happen

The same decision is made for reactions and for turns, so enemies are not perfectly predictable.

1. **Shortlist**: the top three options by score.
2. **Base shares** from the predictability slider (per character):

   | Predictability | 1st | 2nd | 3rd |
   | --- | --- | --- | --- |
   | Predictable | 85% | 10% | 5% |
   | Normal (default) | 65% | 25% | 10% |
   | Wild (and the Erratic tag) | 45% | 33% | 22% |

3. **Closeness**: the 2nd and 3rd shares are multiplied by their score ÷ the best score, so a near-tie keeps its chance and a
   much weaker option shrinks.
4. **Guards**:
   - an option scoring under 40% of the best, or 0 or less, is dropped;
   - when the stake is desperate (about 90+: a hit that would defeat the character, break a limb, or take it to climax), the best
     reaction is always taken;
   - Calculated always takes the best.
5. **Normalise** what is left to 100% and draw.

Examples:

- Scores 66 / 60 / 50: 65 · 25 × 0.91 = 23 · 10 × 0.76 = 8 → **68% / 24% / 8%**.
- Scores 66 / 10 / 8: both alternatives are under 40% of 66 and are dropped → the best option, 100%.

The log marks an off-best pick: "Grunt attacked Bea's Torso (2nd choice, 24%)". The draw uses the sheet's own dice, so a seed
fixes it in tests.

## Stage 3 · Auto turns

The enemy plays its turn step by step (about half a second a step), logging each decision; Rewind already undoes a whole turn.
Group tactics (Pack focus, Bodyguard wards) and boss thresholds ("at 50% HP switch to Berserker") come here.

## Seeing why

Each decision keeps its top three options with their numbers. That one record feeds the Suggest card, the Combat Log line and a
hidden "show scores" view for tuning.

## Testing

- Situations with a fixed seed and an expected choice ("a Grappler with 2 AP binds the second Leg before attacking"; "a Tank
  Barriers at 58% when its Mana is worth less than the hit").
- Randomness: 1,000 draws of a set shortlist land within a few points of the expected shares; the guards never pick a dropped or
  desperate-case option.
- With AI off, the default, nothing changes and the recorded goldens stay the same.
- A few hundred options scored by formula: instant.

## Build order

Each step is useful on its own:

1. Reaction odds and scoring as hints on the React card.
2. Auto-react using them, replacing "press the first button".
3. Tags and the Behaviour card.
4. The turn planner in Suggest mode.
5. Auto turns, then group tactics.

## Open questions

1. Tags: free-form chips, or a fixed list (extendable later)?
2. Should Auto ever apply to player characters, or only enemies?
3. Do a character's tags travel with its saved file? (Suggested: yes.)
4. Should Suggest mode show the randomly drawn option, or always the best with the others listed?
