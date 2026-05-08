from database import SessionLocal
from models.treasure_b import TreasureB

treasure_b_table = [
    {
        "treasure_name": "Brew of Greater Dmg",
        "treasure_description": "Drink to gain +3 Dmg to your next damage roll.",
        "gp_value": 105,
        "d100_min": 1,
        "d100_max": 3,
        "modifier": 3,
        "apply_to": "damage",
        "duration": "next_dmg_roll"
    },
    {
        "treasure_name": "Gold Pieces",
        "treasure_description": "A small bag filled with gol,d coins.",
        "gp_value": 140,
        "d100_min": 4,
        "d100_max": 6
    },
        {
        "treasure_name": "Brew of Greater Def",
        "treasure_description": "Drink to gain +3 Def on a Monsters next Damage roll.",
        "gp_value": 150,
        "d100_min": 7,
        "d100_max": 9,
        "apply_to": "defense",
        "duration": "next_dmg_roll"
    },
    {
        "treasure_name": "Brew of Greater Str",
        "treasure_description": "Drink to gain +10 Str to your next d100 roll.",
        "gp_value": 150,
        "d100_min": 10,
        "d100_max": 12,
        "modifier": 10,
        "apply_to": "strength",
        "duration": "next_d100_roll"
    },

    {
        "treasure_name": "Brew of Greater Dex",
        "treasure_description": "Drink to gain +10 Dex to your next d100 roll.",
        "gp_value": 150,
        "d100_min": 13,
        "d100_max": 15,
        "modifier": 10,
        "apply_to": "dexterity",
        "duration": "next_d100_roll"
    },
    {
        "treasure_name": "Objective Item",
        "treasure_description": "An Objective item is found that may be required for a Quest (check the current Quest details), if it is not needed for the quest it is valuable item and the player adds its Gold Piece value to the Adventure Sheet.",
        "gp_value": 100,
        "d100_min": 16,
        "d100_max": 46,
        "item_type": "objective"
    },
        {
        "treasure_name": "Brew of Greater Int",
        "treasure_description": "Drink to gain +10 Int to your next d100 roll.",
        "gp_value": 150,
        "d100_min": 47,
        "d100_max": 49,
        "modifier": 10,
        "apply_to": "intelligence",
        "duration": "next_d100_roll"
    },
    {
        "treasure_name": "Greater Armor",
        "treasure_description": "Roll on Table A - Armor and add 'Greater' before it's name, it gains +0.4 Def.",
        "d100_min": 50,
        "d100_max": 52,
        "modifier": .4,
        "table": "armor",
        "apply_to": "armor_def"
    },
    {
        "treasure_name": "Greater Weapon",
        "treasure_description": "Rollon Table A - Weapon and add 'Greater' before it's name, it adds +2 to its Dmg.",
        "d100_min": 53,
        "d100_max": 55,
        "modifier": 2,
        "table": "weapon",
        "apply_to": "weapon_dmg"
    },
    {
        "treasure_name": "Potion of Greater Remove Poison",
        "treasure_description": "Drink to remove up to 6 shaded pips on the Poison Track.",
        "d100_min": 56,
        "d100_max": 58,
        "gp_value": 240,
        "modifier": -6,
        "apply_to": "poison_track"
    },
    {
        "treasure_name": "Potion of Greater Healing",
        "treasure_description": "Drink to restore up to 12 lost HP.",
        "d100_min": 59,
        "d100_max": 61,
        "gp_value": 240,
        "modifier": 12,
        "apply_to": "health_points"
    },
    {
        "treasure_name": "Gold Pieces",
        "treasure_description": "A small bag filled with gold coins.",
        "d100_min": 62,
        "d100_max": 64,
        "gp_value": 280
    },
    {
        "treasure_name": "Potion of Greater Strength",
        "treasure_description": "Drink to gain +10 Str until you next shade a Time Track pip.",
        "d100_min": 65,
        "d100_max": 67,
        "gp_value": 300,
        "modifier": 10,
        "apply_to": "strength",
        "duration": "next_time_track"
    },
    {
        "treasure_name": "Potion of Greater Dexterity",
        "treasure_description": "Drink to gain +10 Dex until you next shade a Time Track pip.",
        "d100_min": 68,
        "d100_max": 70,
        "gp_value": 300,
        "modifier": 10,
        "apply_to": "dexterity",
        "duration": "next_time_track"
    },
    {
        "treasure_name": "Potion of Greater Intelligence",
        "treasure_description": "Drink to gain +10 Int until you next shade a Time Track pip.",
        "d100_min": 71,
        "d100_max": 73,
        "gp_value": 300,
        "modifier": 10,
        "apply_to": "intelligence",
        "duration": "next_time_track"
    },
    {
        "treasure_name": "Potion of Greater Cure Disease",
        "treasure_description": "Drink to remove up to 6 shaded pips on the Disease Track.",
        "d100_min": 74,
        "d100_max": 76,
        "gp_value": 390,
        "modifier": -6,
        "apply_to": "disease_track"
    },
    {
        "treasure_name": "Elixir of Greater Fate",
        "treasure_description": "Drink to gain 2 Fate Points.",
        "d100_min": 77,
        "d100_max": 79,
        "gp_value": 400,
        "modifier": 2,
        "apply_to": "fate"
    },
        {
        "treasure_name": "Gold Pieces",
        "treasure_description": "A small bag filled with gold coins.",
        "d100_min": 80,
        "d100_max": 82,
        "gp_value": 560,
    },
    {
        "treasure_name": "Elixir of Greater Health",
        "treasure_description": "Drink to gaint 2 point of Primary HP.",
        "d100_min": 83,
        "d100_max": 85,
        "gp_value": 800,
        "modifier": 2,
        "apply_to": "primary_health"
    },
    {
        "treasure_name": "Spell Book",
        "treasure_description": "You find a damaged book that contains a spell written inside, roll once on Table S - Spells, add the result to the Spell Book.",
        "d100_min": 86,
        "d100_max": 88,
        "table": "spells"
    },
    {
        "treasure_name": "Elixir of Greater Strength",
        "treasure_description": "Drink to gain 3 points of Primary Strength.",
        "d100_min": 89,
        "d100_max": 91,
        "gp_value": 300,
        "modifier": 3,
        "apply_to": "primary_strength"
    },
    {
        "treasure_name": "Elixir of Greater Dexterity",
        "treasure_description": "Drink to gain 3 points of Primary Dexterity.",
        "d100_min": 92,
        "d100_max": 93,
        "gp_value": 900,
        "modifier": 3,
        "apply_to": "primary_dexterity"
    },
    {
        "treasure_name": "Elixir of Greater Intelligence",
        "treasure_description": "Drink to gain 3 points of Primary Intelligence.",
        "d100_min": 94,
        "d100_max": 94,
        "gp_value": 900,
        "modifier": 3,
        "apply_to": "primary_intelligence"
    },
            {
        "treasure_name": "Potion of Greater Fate",
        "treasure_description": "Drink to add +60 to a result when rolling on the next table.",
        "d100_min": 95,
        "d100_max": 95,
        "gp_value": 1200,
        "modifier": 60,
        "apply_to": "next_d100_roll"
    },
    {
        "treasure_name": "Elixir of Greater Life",
        "treasure_description": "Drink to gain 3 Life points.",
        "d100_min": 96,
        "d100_max": 96,
        "gp_value": 3000,
        "modifier": 3,
        "apply_to": "life_points"
    },
        {
        "treasure_name": "Superior Treasure",
        "treasure_description": "A much superior treasure is found, roll on Table TC - Treasure C",
        "d100_min": 97,
        "d100_max": 97,
        "table": "treasure_c"
    },
        {
        "treasure_name": "Legendary Ring",
        "treasure_description": "Roll on Table L for its Legend (Ring slot).",
        "d100_min": 98,
        "d100_max": 98,
        "item_type": "ring",
        "table": "legends"
    },
    {
        "treasure_name": "Legendary Necklace",
        "treasure_description": "Roll on Table L for its Legend (Neck slot).",
        "d100_min": 99,
        "d100_max": 99,
        "item_type": "necklace",
        "apply_to": "legends"
    },
        {
        "treasure_name": "Legendary Weapon",
        "treasure_description": "Roll on Table W a Weapon and then on Table L for its Legend and value.",
        "d100_min": 100,
        "d100_max": 100,
        "table": "weapon",
        "apply_to": "legends"
    }
]

def seed_treasure_b():
    db = SessionLocal()
    try:
        if db.query(TreasureB).count() == 0:
            db.add_all([TreasureB(**entry) for entry in treasure_b_table])
            db.commit()
    finally:
        db.close()
