from database import SessionLocal
from models.treasure_c import TreasureC

treasure_c_table = [
    {
        "treasure_name": "Brew of Superior Dmg",
        "treasure_description": "Drink to gain +4 Dmg to your next damage roll.",
        "gp_value": 140,
        "d100_min": 1,
        "d100_max": 3,
        "modifier": 4,
        "apply_to": "damage",
        "duration": "next_dmg_roll"
    },
    {
        "treasure_name": "Brew of Superior Def",
        "treasure_description": "Drink to gain +4 Def on a Monsters next Damage roll.",
        "gp_value": 200,
        "d100_min": 4,
        "d100_max": 6,
        "apply_to": "defense",
        "duration": "next_dmg_roll"
    },
    {
        "treasure_name": "Brew of Superior Str",
        "treasure_description": "Drink to gain +15 Str to your next d100 roll.",
        "gp_value": 225,
        "d100_min": 7,
        "d100_max": 9,
        "modifier": 15,
        "apply_to": "strength",
        "duration": "next_d100_roll"
    },

    {
        "treasure_name": "Brew of Superior Dex",
        "treasure_description": "Drink to gain +15 Dex to your next d100 roll.",
        "gp_value": 225,
        "d100_min": 10,
        "d100_max": 12,
        "modifier": 15,
        "apply_to": "dexterity",
        "duration": "next_d100_roll"
    },
    {
        "treasure_name": "Brew of Superior Int",
        "treasure_description": "Drink to gain +15 Int to your next d100 roll.",
        "gp_value": 225,
        "d100_min": 13,
        "d100_max": 15,
        "modifier": 15,
        "apply_to": "intelligence",
        "duration": "next_d100_roll"
    },
    {
        "treasure_name": "Objective Item",
        "treasure_description": "An Objective item is found that may be required for a Quest (check the current Quest details), if it is not needed for the quest it is valuable item and the player adds its Gold Piece value to the Adventure Sheet.",
        "gp_value": 250,
        "d100_min": 16,
        "d100_max": 46,
        "item_type": "objective"
    },
    {
        "treasure_name": "Gemstones",
        "treasure_description": "A small bag filled with valuable gemstones.",
        "gp_value": 280,
        "d100_min": 47,
        "d100_max": 49,
    },
    {
        "treasure_name": "Superior Armor",
        "treasure_description": "Roll on Table A - Armor and add 'Superior' before it's name, it gains +0.6 Def.",
        "d100_min": 50,
        "d100_max": 52,
        "table": "armor",
        "modifier": .6,
        "apply_to": "armor_def"
    },
    {
        "treasure_name": "Superior Weapon",
        "treasure_description": "Rollon Table A - Weapon and add 'Superior' before it's name, it adds +3 to its Dmg.",
        "d100_min": 53,
        "d100_max": 55,
        "modifier": 3,
        "table": "weapon",
        "apply_to": "weapon_dmg"
    },
    {
        "treasure_name": "Potion of Superior Remove Poison",
        "treasure_description": "Drink to remove up to 8 shaded pips on the Poison Track.",
        "d100_min": 56,
        "d100_max": 58,
        "gp_value": 320,
        "modifier": -8,
        "apply_to": "poison_track"
    },
    {
        "treasure_name": "Potion of Superior Healing",
        "treasure_description": "Drink to restore up to 16 lost HP.",
        "d100_min": 59,
        "d100_max": 61,
        "gp_value": 320,
        "modifier": 16,
        "apply_to": "health_points"
    },
    {
        "treasure_name": "Potion of Superior Strength",
        "treasure_description": "Drink to gain +15 Str until you next shade a Time Track pip.",
        "d100_min": 62,
        "d100_max": 64,
        "gp_value": 450,
        "modifier": 15,
        "apply_to": "strength",
        "duration": "next_time_track"
    },
    {
        "treasure_name": "Potion of Superior Dexterity",
        "treasure_description": "Drink to gain +15 Dex until you next shade a Time Track pip.",
        "d100_min": 65,
        "d100_max": 67,
        "gp_value": 450,
        "modifier": 15,
        "apply_to": "dexterity",
        "duration": "next_time_track"
    },
    {
        "treasure_name": "Potion of Superior Intelligence",
        "treasure_description": "Drink to gain +15 Int until you next shade a Time Track pip.",
        "d100_min": 68,
        "d100_max": 70,
        "gp_value": 450,
        "modifier": 15,
        "apply_to": "intelligence",
        "duration": "next_time_track"
    },
    {
        "treasure_name": "Potion of Superior Cure Disease",
        "treasure_description": "Drink to remove up to 8 shaded pips on the Disease Track.",
        "d100_min": 71,
        "d100_max": 73,
        "gp_value": 520,
        "modifier": -8,
        "apply_to": "disease_track"
    },
            {
        "treasure_name": "Gemstones",
        "treasure_description": "A small bag filled with valuable gemstones.",
        "d100_min": 74,
        "d100_max": 76,
        "gp_value": 560,
    },
    {
        "treasure_name": "Elixir of Superior Fate",
        "treasure_description": "Drink to gain 3 Fate Points.",
        "d100_min": 77,
        "d100_max": 79,
        "gp_value": 600,
        "modifier": 3,
        "apply_to": "fate"
    },
            {
        "treasure_name": "Gemstones",
        "treasure_description": "A small bag filled with valuable gemstones.",
        "d100_min": 80,
        "d100_max": 82,
        "gp_value": 1120,
    },
    {
        "treasure_name": "Elixir of Superior Health",
        "treasure_description": "Drink to gaint 3 point of Primary HP.",
        "d100_min": 83,
        "d100_max": 85,
        "gp_value": 1200,
        "modifier": 3,
        "apply_to": "primary_health"
    },
    {
        "treasure_name": "Elixir of Superior Strength",
        "treasure_description": "Drink to gain 5 points of Primary Strength.",
        "d100_min": 86,
        "d100_max": 88,
        "gp_value": 1500,
        "modifier": 5,
        "apply_to": "primary_strength"
    },
    {
        "treasure_name": "Elixir of Superior Dexterity",
        "treasure_description": "Drink to gain 5 points of Primary Dexterity.",
        "d100_min": 89,
        "d100_max": 91,
        "gp_value": 1500,
        "modifier": 5,
        "apply_to": "primary_dexterity"
    },
    {
        "treasure_name": "Elixir of Superior Intelligence",
        "treasure_description": "Drink to gain 5 points of Primary Intelligence.",
        "d100_min": 92,
        "d100_max": 93,
        "gp_value": 1500,
        "modifier": 5,
        "apply_to": "primary_intelligence"
    },
        {
        "treasure_name": "Spell Book",
        "treasure_description": "Roll twice on Table S - Spells, add the results to the Spell Book.",
        "d100_min": 94,
        "d100_max": 94,
        "table": "spells",
        "roll_number": 2
    },
    {
        "treasure_name": "Potion of Superior Fate",
        "treasure_description": "Drink to add +80 to a result when rolling on the next table.",
        "d100_min": 95,
        "d100_max": 95,
        "gp_value": 1600,
        "modifier": 80,
        "apply_to": "next_d100_roll"
    },
    {
        "treasure_name": "Elixir of Life",
        "treasure_description": "Drink to gain 5 Life points.",
        "d100_min": 96,
        "d100_max": 96,
        "gp_value": 5000,
        "modifier": 5,
        "apply_to": "life_points"
    },
    {
        "treasure_name": "Legendary Ring",
        "treasure_description": "Roll on Table L for its Legend (Ring slot).",
        "d100_min": 97,
        "d100_max": 97,
        "item_type": "ring",
        "table": "legends"
    },
    {
        "treasure_name": "Legendary Necklace",
        "treasure_description": "Roll on Table L for its Legend (Neck slot).",
        "d100_min": 98,
        "d100_max": 98,
        "item_type": "necklace",
        "apply_to": "legends"
    },
        {
        "treasure_name": "Legendary Weapon",
        "treasure_description": "Roll on Table W for a Weapon and then on Table L for its Legend and value.",
        "d100_min": 99,
        "d100_max": 99,
        "table": "weapon",
        "apply_to": "legends"
    },
     {
        "treasure_name": "Legendary Armor",
        "treasure_description": "Roll on Table A for an Armor and then on Table L for its Legend and value.",
        "d100_min": 100,
        "d100_max": 100,
        "table": "armor",
        "apply_to": "legends"
    }

]

def seed_treasure_c():
    db = SessionLocal()
    try:
        if db.query(TreasureC).count() == 0:
            db.add_all([TreasureC(**entry) for entry in treasure_c_table])
            db.commit()
    finally:
        db.close()
