# Combat Updates

1. Combat is currently ending immediately after adventurer kills monster. This needs to be changed so that the monster still gets its last attack.
2. When getting loot after combat, the d100 roll isn't taking into account any map tile modifiers.
3. Look at Belt checks and also Hand checks during combat. If those rolls are made on the Hit Location table then the effects need to be applied.

## Adventurer Updates

1. Disease and Poison tracks need to be removed from the Inventory section and added as effects that need shaded pips.

## Combat Track

1. Update the Reward for +5 Skill to be a random skill instead of the user selecting.

## Geographic Failure checks

Need to create functions for the following failure checks:

- belt_check
- HP
- spikes
- time_track
- encounter_table_roll_nn
- lift_cage

## Geographic other than traps

Need to create functions to handle all of these:

- barrels
- spiders_web
- moss
- lever
- locked_chest
- cave_in
- crypt
- chasm
- carved_circle
- fountain
- tree
- mushrooms
- shrine
- stairs
- grate
- treasure_trove

## Dungeon AreaMapTile

- Hook up the Search Area button to immediately get a d100 result, utilizing any modifiers for the tile and return the result as a card.
