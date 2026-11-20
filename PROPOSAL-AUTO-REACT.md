# Proposal: smarter auto-react and tag-driven enemy AI

Status: proposal only (2026-11-20, sheet v0.7.40). Nothing here is built yet; to be revisited.

## Where things stand

Table setup › "Enemies react on their own" makes an enemy take the first contest it can, then Damage Negation (when it has any),
then Accept. It never weighs the odds or the cost, never chooses Block, Parry, Portal or a Hold, and nobody plans a turn.

## Stage 1 · Smarter reactions (any character)

For each incoming roll, every reaction the character may make in order (Evasion, Escape, Struggle, Resistance, Barrier, Block,
Parry, Portal, Damage Negation) is scored:

- **Odds** from the real dice and modifiers ("d100 +5 must beat 62" ≈ 43%).
- **What success saves**: damage, a bind, a penetration stage, PP, a Curse.
- **What it costs**: AP, Mana for a Barrier, an item's OD for Block, a once-per-battle use.

Reactions with almost no chance, or that cost more than they save, are skipped (Mana is kept for a Barrier that matters).

A per-character setting:

- **Off**: the player chooses (the default for player characters).
- **Suggest**: the React card marks the recommended option with its odds ("Evasion 43% · Barrier 71%, ~50 Mana"); one tap confirms.
- **Auto**: it reacts on its own, and the log says why ("Grunt blocked with Shield: 71% vs 43% Evasion").

Reaction tags shift the weights:

| Tag | Reaction priority |
| --- | --- |
| Bodyguard | Protector / Block for allies when they are the target, even at a cost to itself |
| Evasive | Evasion and Escape first; avoids Block |
| Tank | Block and Barrier first; saves Damage Negation for big hits |
| Berserker | Reacts only when it is cheap; keeps AP for attacking |

## Stage 2 · Enemy turns: a planner driven by tags (Suggest)

Each enemy gets a **Behaviour** card (Build › Identity): tag chips, "AI on this character's turn: Off / Suggest / Auto", and an
aggression slider.

Each turn the planner lists what the character can do with its AP (every roll at every reachable target and part, moving between
Here / Far / Distant, abilities, spells, picking up items), scores each option (tags add or subtract weight), takes the best, and
re-plans with the AP left.

Shared rules for every enemy: never target Hidden characters; respect range and AP costs; prefer weakened targets (bound, low HP,
high PP); spread attacks unless a tag says to focus.

| Tag | Turn priority |
| --- | --- |
| Grappler | Bind limbs until the target's Evasion is disabled (both Legs), then keep them from escaping; prefers someone already partly bound |
| Bodyguard | Stays Near its ward; attacks whoever attacked the ward last |
| Ranged | Attacks from Far; moves to Far when an enemy is Near or after being hit; won't close in |
| Brute | The highest-damage Attack at the lowest-HP target; ignores Lewd |
| Seducer | Lewd on exposed zones; targets whoever is closest to 1000 PP |
| Violator | Works on targets that are bound or already penetrated; pushes stages |
| Curser | Curses the lowest Resistance; keeps Curses topped up |
| Caster | Spells by tier, managing Mana; backs off to Far when low on Mana |
| Support | Heals, buffs and removes statuses on allies before attacking |
| Coward | Flees to Distant below a set HP; fights only when cornered |
| Opportunist | Picks isolated or defenceless targets (alone at a position, out of AP) |
| Pack | All members focus the same target; fills in for a fallen packmate |

In Suggest mode the enemy's column shows a card: "Planned: Grapple → Aurora's Left Leg (her Evasion still works) · then Move to
Far", with Do it / Skip / Do it all.

## Stage 3 · Auto turns

The enemy plays its turn step by step (about half a second a step), logging each decision. Rewind already undoes a whole turn.
Group tactics (Pack focus, Bodyguard wards) and boss thresholds ("at 50% HP switch to Berserker") come here.

## Testing

A fixed random seed, so the same situation gives the same plan. Rules checks per tag ("a Grappler with 2 AP binds the second Leg
before attacking"). With AI off, the default, nothing changes and the recorded goldens stay the same.

## Open questions

1. Tags: free-form chips, or a fixed list (extendable later)?
2. Should Auto ever apply to player characters, or only enemies?
3. Do a character's tags travel with its saved file? (Suggested: yes.)
