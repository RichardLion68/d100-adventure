from database import SessionLocal
from models.treasure_a import TreasureA

treasure_a_table = [
    {
        "treasure_name": "Silver Pieces",
        "treasure_description": "A small bag filled with silver coins.",
        "gp_value": 70,
        "d100_min": 1,
        "d100_max": 3
    },
    {
        "treasure_name": "Brew of Finer Dmg",
        "treasure_description": "Drink to gain +2 Dmg to your next damage roll.",
        "gp_value": 70,
        "d100_min": 4,
        "d100_max": 6,
        "modifier": 2,
        "apply_to": "damage",
        "duration": "next_dmg_roll"
    },
    {
        "treasure_name": "Brew of Finer Str",
        "treasure_description": "Drink to gain +5 Str to your next d100 roll.",
        "gp_value": 75,
        "d100_min": 7,
        "d100_max": 9,
        "modifier": 5,
        "apply_to": "strength",
        "duration": "next_d100_roll"
    },
    {
        "treasure_name": "Brew of Finer Dex",
        "treasure_description": "Drink to gain +5 Dex to your next d100 roll.",
        "gp_value": 75,
        "d100_min": 10,
        "d100_max": 12,
        "modifier": 5,
        "apply_to": "dexterity",
        "duration": "next_d100_roll"
    },
    {
        "treasure_name": "Brew of Finer Int",
        "treasure_description": "Drink to gain +5 Int to your next d100 roll.",
        "gp_value": 75,
        "d100_min": 13,
        "d100_max": 15,
        "modifier": 5,
        "apply_to": "intelligence",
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
        "treasure_name": "Brew of Finer Def",
        "treasure_description": "Drink to gain +1 Def on a Monsters next Damage roll.",
        "gp_value": 100,
        "d100_min": 47,
        "d100_max": 49,
        "modifier": 1,
        "apply_to": "defense",
        "duration": "next_dmg_roll"
    },
    {
        "treasure_name": "Finer Armor",
        "treasure_description": "Roll on Table A - Armor and add 'Finer' before it's name, it gains +0.2 Def.",
        "d100_min": 50,
        "d100_max": 52,
        "table": "armor",
        "apply_to": "armor_def",
        "modifier": .2
    },
    {
        "treasure_name": "Finer Weapon",
        "treasure_description": "Rollon Table A - Weapon and add 'Finer' before it's name, it add +1 to its Dmg.",
        "d100_min": 53,
        "d100_max": 55,
        "modifier": 1,
        "table": "weapon",
        "apply_to": "weapon_dmg"
    },
    {
        "treasure_name": "Silver Pieces",
        "treasure_description": "A small bag filled with silver coins.",
        "d100_min": 56,
        "d100_max": 58,
        "gp_value": 140
    },
    {
        "treasure_name": "Potion of Finer Strength",
        "treasure_description": "Drink to gain +5 Str until you next shade a Time Track pip.",
        "d100_min": 59,
        "d100_max": 61,
        "gp_value": 150,
        "modifier": 5,
        "apply_to": "strength",
        "duration": "next_time_track"
    },
    {
        "treasure_name": "Potion of Finer Dexterity",
        "treasure_description": "Drink to gain +5 Dex until you next shade a Time Track pip.",
        "d100_min": 62,
        "d100_max": 64,
        "gp_value": 150,
        "modifier": 5,
        "apply_to": "dexterity",
        "duration": "next_time_track"
    },
    {
        "treasure_name": "Potion of Finer Intelligence",
        "treasure_description": "Drink to gain +5 Int until you next shade a Time Track pip.",
        "d100_min": 65,
        "d100_max": 67,
        "gp_value": 150,
        "modifier": 5,
        "apply_to": "intelligence",
        "duration": "next_time_track"
    },
    {
        "treasure_name": "Potion of Finer Remove Poison",
        "treasure_description": "Drink to remove up to 4 shaded pips on the Poison Track.",
        "d100_min": 68,
        "d100_max": 70,
        "gp_value": 160,
        "modifier": -4,
        "apply_to": "poison_track"
    },
    {
        "treasure_name": "Potion of Finer Healing",
        "treasure_description": "Drink to restore up to 8 lost HP.",
        "d100_min": 71,
        "d100_max": 73,
        "gp_value": 160,
        "modifier": 8,
        "apply_to": "health_points"
    },
    {
        "treasure_name": "Elixir of Finer Fate",
        "treasure_description": "Drink to gain 1 Fate Point.",
        "d100_min": 74,
        "d100_max": 76,
        "gp_value": 200,
        "modifier": 1,
        "apply_to": "fate"
    },
    {
        "treasure_name": "Scroll",
        "treasure_description": "You find a parchment that contains a spell, roll once on Table S - Spells, add 'Scroll of ' before the spells name and add it to the Adventure Sheet.",
        "d100_min": 77,
        "d100_max": 79,
        "gp_value": 200,
        "table": "spells"
    },
    {
        "treasure_name": "Potion of Finer Cure Disease",
        "treasure_description": "Drink to remove up to 4 shaded pips on the Disease Track.",
        "d100_min": 80,
        "d100_max": 82,
        "gp_value": 260,
        "modifier": 4,
        "apply_to": "disease_track"
    },
    {
        "treasure_name": "Silver Pieces",
        "treasure_description": "A small bag filled with silver coins.",
        "d100_min": 83,
        "d100_max": 85,
        "gp_value": 280,
    },
    {
        "treasure_name": "Elixir of Finer Strength",
        "treasure_description": "Drink to gain 1 point of Primary Strength.",
        "d100_min": 86,
        "d100_max": 88,
        "gp_value": 300,
        "modifier": 1,
        "apply_to": "primary_strength"
    },
    {
        "treasure_name": "Elixir of Finer Dexterity",
        "treasure_description": "Drink to gain 1 point of Primary Dexterity.",
        "d100_min": 89,
        "d100_max": 91,
        "gp_value": 300,
        "modifier": 1,
        "apply_to": "primary_dexterity"
    },
    {
        "treasure_name": "Elixir of Finer Intelligence",
        "treasure_description": "Drink to gain 1 point of Primary Intelligence.",
        "d100_min": 92,
        "d100_max": 94,
        "gp_value": 300,
        "modifier": 1,
        "apply_to": "primary_intelligence"
    },
        {
        "treasure_name": "Elixir of Finer Health",
        "treasure_description": "Drink to gain 1 point of Primary HP.",
        "d100_min": 95,
        "d100_max": 95,
        "gp_value": 400,
        "modifier": 1,
        "apply_to": "primary_health"
    },
        {
        "treasure_name": "Potion of Finer Fate",
        "treasure_description": "Drink to add +40 to a result when rolling on the next table.",
        "d100_min": 96,
        "d100_max": 96,
        "gp_value": 800,
        "modifier": 40,
        "apply_to": "next_d100_roll"
    },
        {
        "treasure_name": "Elixir of Finer Life",
        "treasure_description": "Drink to gain 1 Life point.",
        "d100_min": 97,
        "d100_max": 97,
        "gp_value": 1000,
        "modifier": 1,
        "apply_to": "life_points"
    },
        {
        "treasure_name": "Greater Treasure",
        "treasure_description": "A much greater treasure is found, roll on Table TB - Treasure B",
        "d100_min": 98,
        "d100_max": 98,
        "table": "treasure_b"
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
        "d100_min": 100,
        "d100_max": 100,
        "item_type": "necklace",
        "apply_to": "legends"
    }
]

def seed_treasure_a():
    db = SessionLocal()
    try:
        if db.query(TreasureA).count() == 0:
            db.add_all([TreasureA(**entry) for entry in treasure_a_table])
            db.commit()
    finally:
        db.close()
