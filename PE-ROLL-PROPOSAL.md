# Proposal: Grapple / Lewd / Violate rolls that apply Pacification Equipment

**Status:** draft for the user (2026-10-25). Nothing built yet. Questions at the end.

## The problem today
A Grapple, Lewd or Violate roll does one job in the sheet: its normal effect. When it lands, the sheet *also* asks "Place one of your Pacification Equipment on them?" (`peOffer` in advanced2.js, fired from `landedHooks`). So one roll does two things:

| Roll | What the landed roll does now | Then |
|---|---|---|
| Grapple | Binds the targeted limb to the grappler (Bound, Bound Roll Strength, `boundBy`) | offers to place e.g. Handcuffs or a Ball Gag as well |
| Violate | Raises the hole's Penetration stage for the grappler's Cock / Tentacle (`pen`, `penBy`), Sensitivity Roll, semen and ejaculation follow-ups | offers to place e.g. a Dildo or Anal Beads at stage 0 as well |
| Lewd | Target's Sensitivity Roll | offers to place e.g. a Vibrator or an Oil as well |

The Items rules read the other way: the roll *is* the application. "These Equipment can be used depending on what Roll is needed to initiate it." Putting Handcuffs on is a Grapple that cuffs; it isn't also a grab with the hands. A Violate with a Dildo penetrates with the Dildo, not the character's Cock. Other gaps that follow:
- Placement is one item per prompt. Layered Restraints, and Devious Trap's "Multiple can Activate at Once if they use the Same Roll and belong to the Same Category", can't be done in one roll.
- The defence chain is the normal one. Wearable Grapple equipment "can be Placed without needing the Opponent to have their Evasion Disabled", and a Violate with equipment should use the equipment's stage (Struggle once it's in), not the hole's stage from someone's Cock.
- The equipment's Violate stage starts at 0 and is moved by hand afterwards.

## Proposal: choose what the roll is for, before rolling
**1. A "Use" picker in the Combat Roll panel.** For Grapple, Lewd and Violate, when the character has equipped Pacification Equipment that the roll can initiate (`peRolls`), the panel shows **Use: [own body ▾]**. The list is "Own body" plus each such item ("Handcuffs", "Bullet Vibrator", …), filtered to the current roll type. It works like the Weapon picker. Picking an item turns the roll into an **equipment roll**. "Own body" keeps today's behaviour.

**2. Target part comes from the item.** With an item picked, the part / zone picker offers only what the item can go on: Headwear → Head, Gags and Oral insertables → Mouth, Collars → Head (neck), Restraints → their Targetable Body Parts (Rope / Chains: Two Legs, All Arms, Wings …), Insertables → their holes (Pussy, Ass or both).

**3. What an equipment roll does when the target accepts it** (instead of the normal effect, with no prompt):

| Roll | Effect |
|---|---|
| Grapple | Places the item (`pePlaceOn`) on the chosen part. No hands-Bound from the grappler. A Restraint marks its limbs Bound *by the equipment* (its Roll Strength, removed by Escape against it). Wearable Grapple items don't need Evasion Disabled: the target defends with Evasion as normal, and the Bound-limb rule for the chain is skipped. |
| Violate | The item is the penetrator. Its own row's stage goes up (as a Violate would: Stage 1, then +1 per landed roll, up to its Max Penetration Stage). It sets the hole's stage and `penBy` to the item. The defence chain uses the item's stage (Evasion at stage 0, then Struggle). There's no Cock / Tentacle stage, ejaculation, semen or attacker Sensitivity Roll. The target's Sensitivity Roll applies with the item's bonuses (e.g. Bullet Vibrator +20). At Max Penetration it stays in until unequipped (1 AP). |
| Lewd | The item's Lewd effect: held Impact items (Paddle, Cane, Flogger) add their Lewd bonus and the forced Sensitivity modifier. Oils are applied and consumed. Lewd-or-Violate Vibrators are placed on the outside (see question 2). |

**4. Several items with one roll.** The picker allows ticking more than one item when they share the roll and the category (two Restraints on different limbs, a Gag plus Headwear only if you allow mixing; see question 1). Each is placed on its own part when the one roll lands.

**5. The roll carries it.** The incoming roll gets `pe: [{id, part}]`. It shows on the Accept / Negate / Contest card ("Grapple 64 · Handcuffs → Both Arms"), in the roll log, in the FH2 roll code (`packP`) and in the importable summary ("Equipment: Handcuffs -> Both Arms", parsed back by `parseText`). Negate / Contest work as today. A failed roll leaves the item with its owner, except ranged Restraints, which the rules make Dropped at the target's Position.

**6. The old prompt.** It is replaced by the picker. Optionally keep it behind an Automation setting "Offer to place equipment after a landed roll" (off by default) for players who prefer it.

## What it touches
- **ui.js:** the Use picker in the roll panel, and the part picker filtered by the item.
- **encounter.js:** `buildPayload` / `sendIncoming` add `P.pe`. The defence chain (`chain`) for equipment rolls. `incAccept` branches to placement instead of bind / penetrate.
- **advanced2.js:** `pePlaceOn` takes several items and a stage. `peOffer` moves behind the setting. A Violate-equipment step function raises an applied item's stage.
- **rollio.js:** the `pe` field in codes and the importable summary.
- **Records:** items with their own placement rules keep them through the existing `applied.placed` slot (`peEvent`). Rope / Steel Chains' lasso keeps its own button.
- **Tests:** goldens stay the same while no item is picked (the default). New rules checks: Handcuffs placed without Evasion Disabled, a Dildo Violate raising the item's stage, not a Cock stage, and two Restraints from one Grapple.

## Questions for you
1. **Several items at once.** Allow it for any roll (same roll and same category only), or only through Devious Trap, as its text says?
2. **Lewd-or-Violate Vibrators (Wand, Bullet, Egg).** With a Lewd roll, are they placed on the outside (no Penetration stage), or does Lewd only "use" them for that roll, with Violate needed to insert?
3. **Equipment Violate and the attacker's triggers.** Entries that react to "a Violate Roll landed" (e.g. Beastly Desire, Excitement, Sensational Dancer): do they fire for an equipment Violate? The proposal fires them, and skips the ones about the character's own Cock / Tentacle (Exotic Meat, Egg Laying Tentacle, Herbivore).
