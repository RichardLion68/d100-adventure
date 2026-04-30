from database import SessionLocal
from models.curses import Curse

curses_table = [
    {
        "name": "Divine Wrath",
        "description": "Lose 2 points of Primary Str, Dex, Int and HP, lose all but 2 HP, lose 2 Fate and 2 Life Points.",
        "d100_min": 1,
        "d100_max": 1,
        "effects": [{"type": "various"}]
    },
    {
        "name": "Arcane Devastation",
        "description": "Shade 4 pips on the Damage Tracks of all Items on the Adventure Sheet.",
        "d100_min": 2,
        "d100_max": 2,
        "effects": [{"type": "items", "damage_tracks": "all", "value": 4}]
    },
    {
        "name": "Lasting Illness",
        "description": "A feeling of overwhelming sufferance flows deep inside the Adventurer, lose 4 points of Primary HP.",
        "d100_min": 3,
        "d100_max": 3,
        "effects": [{"type": "primary_hp", "value": 4}]
    },
    {
        "name": "Unskilled",
        "description": "Roll 1d10 and lose -10 Skill Bonus to the skill rolled (A Skill Bonus may be lowered to less than 0)",
        "d100_min": 4,
        "d100_max": 4,
        "effects": [{"type": "skill_roll", "value": 10}]
    },
    {
        "name": "Clueless",
        "description": "A burst of stupidity surges through the Adventurers mind, lose 4 points of Primary Int.",
        "d100_min": 5,
        "d100_max": 5,
        "effects": [{"type": "primary_int", "value": 4}]
    },
    {
        "name": "Awkward",
        "description": "The Adventurer feels hindered in some way, lose 4 points of Primary Dex.",
        "d100_min": 6,
        "d100_max": 6,
        "effects": [{"type": "primary_dex", "value": 4}]
    },
    {
        "name": "Powerless",
        "description": "Everything seems more of a burden, lose 4 points of Primary Str.",
        "d100_min": 7,
        "d100_max": 7,
        "effects": [{"type": "primary_str", "value": 4}]
    },
    {
        "name": "Stilling of Time",
        "description": "The Adventurer is stuck in time (+3 to Time Track), deal with triggered effects in the order they are trigged.",
        "d100_min": 8,
        "d100_max": 8,
        "effects": [{"type": "time_track", "value": 3}]
    },
    {
        "name": "Arcane Descruction",
        "description": "Shade 2 pips on the Damage Tracks of all Items on the Adventure sheet.",
        "d100_min": 9,
        "d100_max": 9,
        "effects": [{"type": "items", "damage_tracks": "all", "value": 2}]
    },
    {
        "name": "Worse for Wear",
        "description": "A feeling of overwhelming sufferance flows deep within, lose 2 points of Primary HP.",
        "d100_min": 10,
        "d100_max": 10,
        "effects": [{"type": "primary_hp", "value": 2}]
    },
        {
        "name": "Ending",
        "description": "Deadly pain engulfs the Adventurer and they scream out in pain, lose 3 Life Points.",
        "d100_min": 11,
        "d100_max": 11,
        "effects": [{"type": "life_points", "value": 3}]
    },
        {
        "name": "Cumbersome",
        "description": "Roll 1d10 and lose -5 Skill Bonus to the skill rolled (A Skill Bonus may be lowered to less than 0).",
        "d100_min": 12,
        "d100_max": 12,
        "effects": [{"type": "skill_roll", "value": 5}]
    },
        {
        "name": "Clueless",
        "description": "A burst of stupidity surges through the Adventurers mind, lose 2 points of Primary Int.",
        "d100_min": 13,
        "d100_max": 13,
        "effects": [{"type": "primary_int", "value": 2}]
    },
        {
        "name": "Awkward",
        "description": "The Adventurer feels hindered in some way, lose 2 points of Primary Dex.",
        "d100_min": 14,
        "d100_max": 14,
        "effects": [{"type": "primary_dex", "value": 2}]
    },
        {
        "name": "Powerless",
        "description": "Everything seems more of a burden, lose 2 points of Primary Str.",
        "d100_min": 15,
        "d100_max": 15,
        "effects": [{"type": "primary_str", "value": 2}]
    },
        {
        "name": "Gold Mishap",
        "description": "The Adventurer's gold pouch bursts and coins scatter to the floor, remove all gold or test Gold Mishap.",
        "d100_min": 16,
        "d100_max": 16,
        "effects": [{"type": "gold_mishap", "value": "all"}]
    },
        {
        "name": "Halt Time",
        "description": "The Adventurer is stuck in time (+2 Time Track), deal with triggered effects in the order they are triggered.",
        "d100_min": 17,
        "d100_max": 17,
        "effects": [{"type": "time_track", "value": 2}]
    },
        {
        "name": "Spell Blast",
        "description": "Arcane Magic muddles the mind, remove the last spell from the Spell Book.",
        "d100_min": 18,
        "d100_max": 18,
        "effects": [{"type": "remove_spell", "value": 1}]
    },
        {
        "name": "Demise",
        "description": "Deadly pain engulfs the Adventurer and they scream out in pain, lose 2 Life Points.",
        "d100_min": 19,
        "d100_max": 19,
        "effects": [{"type": "life_points", "value": 2}]
    },
        {
        "name": "Unavailing",
        "description": "Roll 1d10 and remove 3 shaded pips from the Experience Track of the skill rolled, otherwise -3 HP.",
        "d100_min": 20,
        "d100_max": 20,
        "effects": [{"type": "skill_roll_exp", "value": 3, "alt_curse": "health"}]
    },
        {
        "name": "Mindless",
        "description": "Remove 3 shaded pips from the Int Experience Track, otherwise -3 HP.",
        "d100_min": 21,
        "d100_max": 21,
        "effects": [{"type": "int_exp", "value": 3, "alt_curse": "health"}]
    },
            {
        "name": "Clumsy",
        "description": "Remove 3 shaded pips from the Dex Experience Track, otherwise -3 HP.",
        "d100_min": 22,
        "d100_max": 22,
        "effects": [{"type": "dex_exp", "value": 3, "alt_curse": "health"}]
    },
            {
        "name": "Weaker",
        "description": "Remove 3 shaded pips from the Str Experience Track, otherwise -3 HP.",
        "d100_min": 23,
        "d100_max": 23,
        "effects": [{"type": "str_exp", "value": 3, "alt_curse": "health"}]
    },
            {
        "name": "Mystic Strike",
        "description": "A surge of Arcane Power strikes, make a Belt Check.",
        "d100_min": 24,
        "d100_max": 24,
        "effects": [{"type": "belt_check"}]
    },
    {
        "name": "Divine Strike",
        "description": "The gods are angered, lose 3 Fate Points.",
        "d100_min": 25,
        "d100_max": 25,
        "effects": [{"type": "fate_points", "value": 3}]
    },
        {
        "name": "Broken",
        "description": "An Item begins to dent and tear, roll for location until an Item is rolled and shade 4 pips on its Damage Track.",
        "d100_min": 26,
        "d100_max": 26,
        "effects": [{"type": "items", "value": 4}]
    },
        {
        "name": "Poisoned",
        "description": "Poison begins to run through the Adventurer's veins, sahde 7 pips on the Poison Track.",
        "d100_min": 27,
        "d100_max": 27,
        "effects": [{"type": "poison", "value": 7}]
    },
            {
        "name": "Pestilence",
        "description": "A sickness overcomes the Adventurer, shade 7 pips on the Disease Track.",
        "d100_min": 28,
        "d100_max": 28,
        "effects": [{"type": "diseased", "value": 7}]
    },
                {
        "name": "Intense Damage",
        "description": "Pain engulfs the Adventurer and they scream out in sufferance, lose 4 Health Points.",
        "d100_min": 29,
        "d100_max": 29,
        "effects": [{"type": "health", "value": 4}]
    },
    {
        "name": "Dying",
        "description": "Deadly pain engulfs the Adventurer and they scream out in pain, lose 1 Life Point.",
        "d100_min": 30,
        "d100_max": 30,
        "effects": [{"type": "poison", "value": 7}]
    },
    {
        "name": "Unavailing",
        "description": "Roll 1d10 and remove 2 shaded pips from the Experience Track of the skill rolled, otherwise -2 HP.",
        "d100_min": 31,
        "d100_max": 31,
        "effects": [{"type": "skill_roll_exp", "value": 2, "alt_curse": "health"}]
    },
        {
        "name": "Mindless",
        "description": "Remove 2 shaded pips from the Int Experience Track, otherwise -2 HP.",
        "d100_min": 32,
        "d100_max": 32,
        "effects": [{"type": "int_exp", "value": 2, "alt_curse": "health"}]
    },
            {
        "name": "Clumsy",
        "description": "Remove 2 shaded pips from the Dex Experience Track, otherwise -2 HP.",
        "d100_min": 33,
        "d100_max": 33,
        "effects": [{"type": "dex_exp", "value": 2, "alt_curse": "health"}]
    },
            {
        "name": "Weaker",
        "description": "Remove 2 shaded pips from the Str Experience Track, otherwise -2 HP.",
        "d100_min": 34,
        "d100_max": 34,
        "effects": [{"type": "str_exp", "value": 2, "alt_curse": "health"}]
    },
        {
        "name": "Weapon Blast",
        "description": "Arcane forces strike out destroying anything in the Main Hand Weapon Slot (Remove Weapon).",
        "d100_min": 35,
        "d100_max": 35,
        "effects": [{"type": "remove_weapon"}]
    },
        {
        "name": "Break",
        "description": "An Item begins to dent and tear, roll for location until an Item is rolled and Shade 3 pips on its Damage Track.",
        "d100_min": 36,
        "d100_max": 36,
        "effects": [{"type": "items", "value": 3}]
    },
        {
        "name": "Angry Gods",
        "description": "The gods are angered, lose 2 Fate Points.",
        "d100_min": 37,
        "d100_max": 37,
        "effects": [{"type": "fate_points", "value": 2}]
    },
        {
        "name": "Poisoned",
        "description": "Poison begins to run through the Adventurers veins, shade 5 pips on the Poison Track.",
        "d100_min": 38,
        "d100_max": 38,
        "effects": [{"type": "poison", "value": 5}]
    },
        {
        "name": "Plague",
        "description": "A Sickness overcomes the Adventurer, shade 5 pips on the Disease Track.",
        "d100_min": 39,
        "d100_max": 39,
        "effects": [{"type": "disease", "value": 5}]
    },
        {
        "name": "Levers Reactivated",
        "description": "Somewhere a lever is reactivated, remove 1 pip on the Lever Track, otherwise -3 HP.",
        "d100_min": 40,
        "d100_max": 40,
        "effects": [{"type": "levers", "value": 1, "alt_curse": "health", "alt_value": 3}]
    },
        {
        "name": "Damage",
        "description": "Pain engulfs the Adventurer and they scream out in sufferance, -2 HP.",
        "d100_min": 41,
        "d100_max": 42,
        "effects": [{"type": "health", "value": 2}]
    },
        {
        "name": "Time Freeze",
        "description": "The Adventurer is stuck in time (+1 Time Track).",
        "d100_min": 43,
        "d100_max": 44,
        "effects": [{"type": "time_track", "value": 1}]
    },
{
        "name": "Useless",
        "description": "Roll 1d10 and remove 1 shaded pips from the Experience Track of the skill rolled, otherwise -1 HP.",
        "d100_min": 45,
        "d100_max": 46,
        "effects": [{"type": "skill_roll_exp", "value": 1, "alt_curse": "health"}]
    },
        {
        "name": "Witless",
        "description": "Remove 1 shaded pip from the Int Experience Track, otherwise -1 HP.",
        "d100_min": 47,
        "d100_max": 48,
        "effects": [{"type": "int_exp", "value": 1, "alt_curse": "health"}]
    },
            {
        "name": "Nimbleless",
        "description": "Remove 1 shaded pip from the Dex Experience Track, otherwise -1 HP.",
        "d100_min": 49,
        "d100_max": 50,
        "effects": [{"type": "dex_exp", "value": 1, "alt_curse": "health"}]
    },
            {
        "name": "Weakened",
        "description": "Remove 1 shaded pips from the Str Experience Track, otherwise -1 HP.",
        "d100_min": 51,
        "d100_max": 52,
        "effects": [{"type": "str_exp", "value": 1, "alt_curse": "health"}]
    },
        {
        "name": "Armor Blast",
        "description": "Roll for location until Armor is rolled, the Armor crumbles to dust (Remove Armor).",
        "d100_min": 53,
        "d100_max": 54,
        "effects": [{"type": "remove_armor"}]
    },
        {
        "name": "Break",
        "description": "An Item begins to dent and tear, roll for location until an Item is rolled and Shade 2 pips on its Damage Track.",
        "d100_min": 55,
        "d100_max": 56,
        "effects": [{"type": "items", "value": 2}]
    },
        {
        "name": "Divine Anger",
        "description": "The gods are angered, lose 1 Fate Point.",
        "d100_min": 57,
        "d100_max": 58,
        "effects": [{"type": "fate_points", "value": 1}]
    },
        {
        "name": "Poisoned",
        "description": "Poison begins to run through the Adventurers veins, shade 3 pips on the Poison Track.",
        "d100_min": 59,
        "d100_max": 60,
        "effects": [{"type": "poison", "value": 3}]
    },
        {
        "name": "Diseased",
        "description": "A Sickness overcomes the Adventurer, shade 3 pips on the Disease Track.",
        "d100_min": 61,
        "d100_max": 62,
        "effects": [{"type": "disease", "value": 3}]
    },
            {
        "name": "Minor Damage",
        "description": "Pain engulfs the Adventurer and they scream out in sufferance, -1 HP.",
        "d100_min": 63,
        "d100_max": 64,
        "effects": [{"type": "health", "value": 1}]
    },
            {
        "name": "Door Sealed",
        "description": "The last door you opened is magically sealed behind you, change its Door Code to (M).",
        "d100_min": 65,
        "d100_max": 69,
        "effects": [{"type": "door_sealed", "type_seal": "magic"}]
    },
            {
        "name": "Destroyed",
        "description": "Roll for location until an Item is rolled, the Item crumbles to dust (Remove Item).",
        "d100_min": 70,
        "d100_max": 74,
        "effects": [{"type": "remove_item"}]
    },
            {
        "name": "Fatigued",
        "description": "Exhaustion overwhelms the Adventurer, add (-1 Dmg) until next Time Track.",
        "d100_min": 75,
        "d100_max": 79,
        "effects": [{"type": "damage", "value": 1, "duration": "to next Time Track"}]
    },
            {
        "name": "Vulnerable",
        "description": "The Adventurer feels weaker, add (-1 Def) until next Time Track.",
        "d100_min": 80,
        "d100_max": 84,
        "effects": [{"type": "defense", "value": 1, "duration": "to next Time Track"}]
    },
            {
        "name": "Dumbness",
        "description": "Thoughts become confusing, add (-5 Int) until next Time Track.",
        "d100_min": 85,
        "d100_max": 89,
        "effects": [{"type": "adjusted_int", "value": 5, "duration": "to next Time Track"}]
    },
                {
        "name": "Slower",
        "description": "The Adventurer feels weighted down, add (-5 Dex) until next Time Track.",
        "d100_min": 90,
        "d100_max": 95,
        "effects": [{"type": "adjusted_dex", "value": 5, "duration": "to next Time Track"}]
    },
                {
        "name": "Weaker",
        "description": "Weakness flows through the body, add (-5 Str) until next Time Track.",
        "d100_min": 96,
        "d100_max": 100,
        "effects": [{"type": "adjusted_str", "value": 5, "duration": "to next Time Track"}]
    }
]

def seed_curses():
    db = SessionLocal()
    try:
        if db.query(Curse).count() == 0:
            db.add_all([Curse(**entry) for entry in curses_table])
            db.commit()
    finally:
        db.close()
