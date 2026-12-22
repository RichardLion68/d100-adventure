/**
 * Skill descriptions for tooltips.
 *
 * Wording is the skill list from D100 Dungeon (Book 1). Skills are also listed in
 * brackets at the end of a Test (for example "(Traps, Aware, Lucky)").
 */
export const SKILL_DESCRIPTIONS: Record<string, string> = {
  Agility: "Used to navigate geographic obstacles.",
  Aware: "Used primarily when surprised by a monsters ability.",
  Bravery: "Used when facing a frightening monster.",
  Dodge: "Used in tests to avoid a monsters special targetting ability.",
  Escape:
    "Used for combat tests when trying to escape or block an escaping monster.",
  Locks: "Used to pick locks on doors and chests found throughout the dungeons.",
  Lucky: "Used with magic tests and traps and some geographic features.",
  Magic: "Used for all tests involving magic.",
  Strong: "Used to force jammed doors and lifting and moving obstacles.",
  Traps: "Used when dealing with all traps.",
};

/** Applies to every skill; from the book's rules on Tests. */
export const SKILL_RANK_NOTE =
  "When a skill is listed on a test, its bonus is added to the characteristic being tested.";
