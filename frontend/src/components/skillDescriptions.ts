/**
 * Skill descriptions for tooltips.
 *
 * D100 Dungeon (Book 1) has no standalone definition of each skill: skills appear
 * on the Adventure Sheet and are listed in brackets at the end of a Test (for
 * example "(Traps, Aware, Lucky)"). These descriptions summarise the tests in the
 * book that list each skill.
 */
export const SKILL_DESCRIPTIONS: Record<string, string> = {
  Agility:
    "Nimbleness and balance. Assists tests to cross dangerous ground such as Bottomless Pits, Lava and Rope Bridges.",
  Aware:
    "Alertness to danger. Assists tests to notice and avoid traps, such as the Pendulum, Pit, Spear, Fire and Giant Ball traps.",
  Bravery:
    "Courage in the face of terror. Assists the Fear test made against monsters that strike fear.",
  Dodge:
    "Getting out of harm's way. Assists the Avoid Fire, Avoid Freeze and Avoid Web tests, and the Dazed test.",
  Escape:
    "Slipping away from a fight. Assists Escape Combat when you flee a monster, and Block Escape when you try to stop a monster fleeing.",
  Locks:
    "Picking locks. Assists tests to open Locked and Trap Locked doors and Locked Chests.",
  Lucky:
    "Fortune when it counts. Assists many tests, including most traps, Rope Bridges, Lava, Locked Chests and casting Spells and Scrolls.",
  Magic:
    "Skill with spellcraft. Assists the Cast Spell and Cast Scroll tests.",
  Strong:
    "Raw physical force. Assists tests to force Jammed Doors, Levers, Grates, Portcullises and Boulders, and to cross Rivers.",
  Traps:
    "Knowledge of trap mechanisms. Assists tests to avoid or disarm traps, and to open Trapped doors and chests.",
};

/** Applies to every skill; from the book's rules on Tests. */
export const SKILL_RANK_NOTE =
  "When a skill is listed on a test, its bonus is added to the characteristic being tested.";
