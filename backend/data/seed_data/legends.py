from database import SessionLocal
from models.legends import Legends

legends_table = [
    {
        "legends_name": "LEGEND of the Crab",
        "d100_min": 1,
        "d100_max": 8,
        "gp_value": 500,
        "fix_cost": 100,
        "adjustment_number": 1,
        "adjustment_value": "defense"
    },
    {
        "legends_name": "LEGEND of the Sky",
        "d100_min": 9,
        "d100_max": 17,
        "gp_value": 750,
        "fix_cost": 150,
        "adjustment_number": 5,
        "adjustment_value": "intelligence"
    },
    {
        "legends_name": "LEGEND of the Bear",
        "d100_min": 18,
        "d100_max": 26,
        "gp_value": 750,
        "fix_cost": 150,
        "adjustment_number": 5,
        "adjustment_value": "strength"
    },
    {
        "legends_name": "LEGEND of the Spider",
        "d100_min": 27,
        "d100_max": 31,
        "gp_value": 750,
        "fix_cost": 150,
        "adjustment_number": 5,
        "adjustment_value": "dexterity"
    },
    {
        "legends_name": "LEGEND of the Giants",
        "d100_min": 32,
        "d100_max": 36,
        "gp_value": 900,
        "fix_cost": 180,
        "adjustment_number": 3,
        "adjustment_value": "damage"
    },
    {
        "legends_name": "LEGEND of the Turtle",
        "d100_min": 37,
        "d100_max": 41,
        "gp_value": 1000,
        "fix_cost": 200,
        "adjustment_number": 2,
        "adjustment_value": "defense"
    },
    {
        "legends_name": "LEGEND of the Lords",
        "d100_min": 42,
        "d100_max": 46,
        "gp_value": 1200,
        "fix_cost": 240,
        "adjustment_number": 3,
        "adjustment_value": "health_points"
    },
    {
        "legends_name": "LEGEND of the Colussus",
        "d100_min": 47,
        "d100_max": 51,
        "gp_value": 1200,
        "fix_cost": 240,
        "adjustment_number": 4,
        "adjustment_value": "damage"
    },
    {
        "legends_name": "Roll on Table S - Spells for a spell the item is imbued with and add the Spells name after the Items as a suffix (i.e. Great Sword of Fire Ball)",
        "d100_min": 52,
        "d100_max": 56,
        "gp_value": 1200,
        "fix_cost": 240,
        "adjustment_number": 0,
        "adjustment_value": "none",
        "special_effect": "spell_imbue"
    },
    {
        "legends_name": "LEGEND of the Stars",
        "d100_min": 57,
        "d100_max": 60,
        "gp_value": 1500,
        "fix_cost": 300,
        "adjustment_number": 10,
        "adjustment_value": "intelligence"
    },
    {
        "legends_name": "LEGEND of the Ox",
        "d100_min": 61,
        "d100_max": 64,
        "gp_value": 1500,
        "fix_cost": 300,
        "adjustment_number": 10,
        "adjustment_value": "strength"
    },
    {
        "legends_name": "LEGEND of the Cobra",
        "d100_min": 65,
        "d100_max": 68,
        "gp_value": 1500,
        "fix_cost": 300,
        "adjustment_number": 10,
        "adjustment_value": "dexterity"
    },
    {
        "legends_name": "LEGEND of the Titans",
        "d100_min": 69,
        "d100_max": 72,
        "gp_value": 1500,
        "fix_cost": 300,
        "adjustment_number": 5,
        "adjustment_value": "damage"
    },
    {
        "legends_name": "LEGEND of the Dragon",
        "d100_min": 73,
        "d100_max": 76,
        "gp_value": 1500,
        "fix_cost": 300,
        "adjustment_number": 3,
        "adjustment_value": "defense"
    },
    {
        "legends_name": "LEGEND of the Gorilla",
        "d100_min": 77,
        "d100_max": 80,
        "gp_value": 2250,
        "fix_cost": 450,
        "adjustment_number": 15,
        "adjustment_value": "strength"
    },
    {
        "legends_name": "LEGEND of the Scorpion",
        "d100_min": 81,
        "d100_max": 83,
        "gp_value": 2250,
        "fix_cost": 450,
        "adjustment_number": 15,
        "adjustment_value": "dexterity"
    },
    {
        "legends_name": "LEGEND of the Moon",
        "d100_min": 84,
        "d100_max": 86,
        "gp_value": 2250,
        "fix_cost": 450,
        "adjustment_number": 15,
        "adjustment_value": "intelligence"
    },
    {
        "legends_name": "LEGEND of the Kings",
        "d100_min": 87,
        "d100_max": 89,
        "gp_value": 2400,
        "fix_cost": 480,
        "adjustment_number": 6,
        "adjustment_value": "health_points"
    },
    {
        "legends_name": "LEGEND of the Cheetah",
        "d100_min": 90,
        "d100_max": 93,
        "gp_value": 3000,
        "fix_cost": 600,
        "adjustment_number": 20,
        "adjustment_value": "dexterity"
    },
    {
        "legends_name": "LEGEND of the Sun",
        "d100_min": 94,
        "d100_max": 96,
        "gp_value": 3000,
        "fix_cost": 600,
        "adjustment_number": 20,
        "adjustment_value": "intelligence"
    },
    {
        "legends_name": "LEGEND of the Lion",
        "d100_min": 97,
        "d100_max": 98,
        "gp_value": 3000,
        "fix_cost": 600,
        "adjustment_number": 20,
        "adjustment_value": "strength"
    },
    {
        "legends_name": "LEGEND of the Gods",
        "d100_min": 100,
        "d100_max": 100,
        "gp_value": 3600,
        "fix_cost": 720,
        "adjustment_number": 9,
        "adjustment_value": "health_points"
    }
]

def seed_legends():
    db = SessionLocal()
    try:
        if db.query(Legends).count() == 0:
            db.add_all([Legends(**entry) for entry in legends_table])
            db.commit()
    finally:
        db.close()