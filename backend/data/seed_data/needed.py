from database import SessionLocal
from models.needed import Needed

needed_table = [
    {
        "item_name": "Lock Pick",
        "details": "Easy to break (+1 Pick).",
        "d100_min": 1,
        "d100_max": 15,
        "gold_value": 5,
        "details_effects": [{"picks": 1}]
    },
    {
        "item_name": "Food",
        "details": "Dried rations (+1 Food).",
        "d100_min": 16,
        "d100_max": 30,
        "gold_value": 10,
        "details_effects": [{"food": 1}]
    },
    {
        "item_name": "Oil",
        "details": "Leather flask containing lantern Oil (+1 Oil).",
        "d100_min": 31,
        "d100_max": 45,
        "gold_value": 15,
        "details_effects": [{"oil": 1}]
    },
    {
        "item_name": "Brew of Lesser Dmg",
        "details": "Drink to gain +1 Dmg to your next damage roll.",
        "d100_min": 46,
        "d100_max": 50,
        "gold_value": 35,
        "details_effects": [{"modifier": "damage", "amount": 1}]
    },
    {
        "item_name": "Brew of Lesser Str",
        "details": "Drink to gain +3 Str to your next d100 dice roll.",
        "d100_min": 51,
        "d100_max": 55,
        "gold_value": 45,
        "details_effects": [{"modifier": "strength", "amount": 3, "duration": "next roll"}]
    },
        {
        "item_name": "Brew of Lesser Dex",
        "details": "Drink to gain +3 Dex to your next d100 dice roll.",
        "d100_min": 56,
        "d100_max": 60,
        "gold_value": 45,
        "details_effects": [{"modifier": "dexterity", "amount": 3, "duration": "next roll"}]
    },
        {
        "item_name": "Brew of Lesser Int",
        "details": "Drink to gain +3 Int to your next d100 dice roll.",
        "d100_min": 61,
        "d100_max": 65,
        "gold_value": 45,
        "details_effects": [{"modifier": "intelligence", "amount": 3, "duration": "next roll"}]
    },
    {
        "item_name": "Brew of Lesser Def",
        "details": "Drink to gain +1 Def on a Monsters next damage roll.",
        "d100_min": 66,
        "d100_max": 70,
        "gold_value": 50,
        "details_effects": [{"modifier": "defense", "amount": 1, "duration": "next roll"}]
    },
    {
        "item_name": "Potion of Lesser Remove Poison",
        "details": "Drink to remove up to 2 shaded pips on the Poison Track.",
        "d100_min": 71,
        "d100_max": 75,
        "gold_value": 80,
        "details_effects": [{"poison_tracks": 2}]
    },
    {
        "item_name": "Potion of Lesser Healing",
        "details": "Drink to restore up to 4 lost HP.",
        "d100_min": 76,
        "d100_max": 80,
        "gold_value": 80,
        "details_effects": [{"health_points": 4}]
    },
    {
        "item_name": "Potion of Lesser Str",
        "details": "Drink to gain +3 Str until you next mark a clock on the Time Track.",
        "d100_min": 81,
        "d100_max": 85,
        "gold_value": 90,
        "details_effects": [{"modifier": "strength", "amount": 3, "duration": "next Time Track"}]
    },
        {
        "item_name": "Potion of Lesser Dex",
        "details": "Drink to gain +3 Dex until you next mark a clock on the Time Track.",
        "d100_min": 86,
        "d100_max": 90,
        "gold_value": 90,
        "details_effects": [{"modifier": "dexterity", "amount": 3, "duration": "next Time Track"}]
    },
    {
        "item_name": "Potion of Lesser Int",
        "details": "Drink to gain +3 Int until you next mark a clock on the Time Track.",
        "d100_min": 91,
        "d100_max": 95,
        "gold_value": 90,
        "details_effects": [{"modifier": "intelligence", "amount": 3, "duration": "next Time Track"}]
    },
    {
        "item_name": "Potion of Lesser Cure Disease",
        "details": "Drink to remove up to 2 shaded pips on the Disease Track.",
        "d100_min": 96,
        "d100_max": 97,
        "gold_value": 130,
        "details_effects": [{"disease_tracks": 2}]
    },
    {
        "item_name": "Scroll of Open Magic",
        "details": "Use once to make a Cast Scroll test to attempt to Open Magic Doors.",
        "d100_min": 98,
        "d100_max": 98,
        "gold_value": 200,
        "details_effects": [{"cast_scroll": "open magic doors"}]
    },
    {
        "item_name": "Potion of Lesser Fate",
        "details": "Drink to add +20 to a result when rolling on the next table.",
        "d100_min": 99,
        "d100_max": 99,
        "gold_value": 400,
        "details_effects": [{"next_table": 20}]
    },
    {
        "item_name": "Scroll of Resurrection",
        "details": "See Spells, it has a value of 1500 gp to buy and 200 gp when selling.",
        "d100_min": 100,
        "d100_max": 100,
        "gold_value": 200,
        "details_effects": [{"cast_scroll": "resurrection"}]
    } 
]

def seed_needed():
    db = SessionLocal()
    try:
        if db.query(Needed).count() == 0:
            db.add_all([Needed(**entry) for entry in needed_table])
            db.commit()
    finally:
        db.close()