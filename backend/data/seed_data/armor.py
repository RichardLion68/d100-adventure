from database import SessionLocal
from models.armor import Armor
from api.routes.enums import ArmorSlot

armor_table = [
    {
        "name": "Leather Boots",
        "description": "Comfortable leather boots for everyday wear.",
        "d100_min": 1,
        "d100_max": 4,
        "slot": ArmorSlot.feet,
        "as_type": "armor",
        "as_value": 0,
        "gold_cost": 67,
        "fix_cost": 14
    },
    {
        "name": "Leather Tasset",
        "description": "Leather tasset that provides minimal protection to the upper legs.",
        "d100_min": 5,
        "d100_max": 8,
        "slot": ArmorSlot.legs,
        "as_type": "armor",
        "as_value": 0,
        "gold_cost": 68,
        "fix_cost": 14
    },
    {
        "name": "Leather Girdle",
        "description": "Leather girdle that provides minimal protection to the waist.",
        "d100_min": 9,
        "d100_max": 12,
        "slot": ArmorSlot.waist,
        "as_type": "armor",
        "as_value": 0,
        "gold_cost": 70,
        "fix_cost": 14
    },
    {
        "name": "Buckler Shield",
        "description": "A small, round shield that offers basic protection.",
        "d100_min": 13,
        "d100_max": 16,
        "slot": ArmorSlot.off_hand,
        "as_type": "shield",
        "as_value": 0,
        "gold_cost": 79,
        "fix_cost": 16
    },
    {
        "name": "Leather Gauntlets",
        "description": "Leather gauntlets that provide minimal protection to the hands.",
        "d100_min": 17,
        "d100_max": 20,
        "slot": ArmorSlot.hands,
        "as_type": "armor",
        "as_value": 0,
        "gold_cost": 73,
        "fix_cost": 15
    },
    {
        "name": "Leather Arm Guards",
        "description": "Leather arm guards that provide minimal protection to the arms.",
        "d100_min": 21,
        "d100_max": 24,
        "slot": ArmorSlot.arms,
        "as_type": "armor",
        "as_value": 0,
        "gold_cost": 66,
        "fix_cost": 14
    }, 
    {
        "name": "Leather Cuirass",
        "description": "Leather cuirass that provides minimal protection to the torso.",
        "d100_min": 25, 
        "d100_max": 28,
        "slot": ArmorSlot.torso,
        "as_type": "armor",
        "as_value": 0,
        "gold_cost": 78,
        "fix_cost": 16
    },
    {
        "name": "Leather Cloak",
        "description": "A leather cloak that provides minimal protection to the back.",
        "d100_min": 29,
        "d100_max": 32,
        "slot": ArmorSlot.back,
        "as_type": "armor",
        "as_value": 0,
        "gold_cost": 67,
        "fix_cost": 14,
    },
    {
        "name": "Leather Cap",
        "description": "A leather cap that provides minimal protection to the head.",
        "d100_min": 33,
        "d100_max": 36,
        "slot": ArmorSlot.head,
        "as_type": "armor",
        "as_value": 0,
        "gold_cost": 75,
        "fix_cost": 15  
    },
    {
        "name": "Studded Leather Sollerets",
        "description": "Studded leather sollerets that provide moderate protection to the feet.",
        "d100_min": 37, 
        "d100_max": 39,
        "slot": ArmorSlot.feet,
        "as_type": "armor",
        "as_value": 1,
        "gold_cost": 87,
        "fix_cost": 18
    },
    {
        "name": "Studded Leather Chausses",
        "description": "Studded leather chausses that provide moderate protection to the legs.",
        "d100_min": 40,
        "d100_max": 42,
        "slot": ArmorSlot.legs,
        "as_type": "armor",
        "as_value": 1,
        "gold_cost": 89,
        "fix_cost": 18
    },
    {
        "name": "Studded Leather Belt",
        "description": "Studded leather belt that provides moderate protection to the waist.",
        "d100_min": 43, 
        "d100_max": 45,
        "slot": ArmorSlot.waist,
        "as_type": "armor",
        "as_value": 1,
        "gold_cost": 94,
        "fix_cost": 19
    },
    {
        "name": "Targe Shield",
        "description": "A medium-sized shield that offers moderate protection.",
        "d100_min": 46, 
        "d100_max": 48,
        "slot": ArmorSlot.off_hand,
        "as_type": "shield",
        "as_value": 1,
        "gold_cost": 123,
        "fix_cost": 27
    },
    {
        "name": "Studded Leather Gloves",
        "description": "Studded leather gloves that provide moderate protection to the hands.",
        "d100_min": 49,
        "d100_max": 51,
        "slot": ArmorSlot.hands,
        "as_type": "armor",
        "as_value": 1,
        "gold_cost": 97,
        "fix_cost": 20
    },
    {
        "name": "Studded Leather Bracers",
        "description": "Studded leather bracers that provide moderate protection to the arms.",
        "d100_min": 52,
        "d100_max": 54,
        "slot": ArmorSlot.arms,
        "as_type": "armor",
        "as_value": 1,
        "gold_cost": 83,
        "fix_cost": 17  
    },
    {
        "name": "Studded Leather Brigandine",
        "description": "Studded leather brigandine that provides moderate protection to the torso.",
        "d100_min": 55,
        "d100_max": 56,
        "slot": ArmorSlot.torso,
        "as_type": "armor",
        "as_value": 1,
        "gold_cost": 123,
        "fix_cost": 25
    },
    {
        "name": "Studded Leather Mantle",
        "description": "A studded leather mantle that provides moderate protection to the back.",
        "d100_min": 57,
        "d100_max": 58,
        "slot": ArmorSlot.back,
        "as_type": "armor",
        "as_value": 1,
        "gold_cost": 87,
        "fix_cost": 18
    },
    {
        "name": "Studded Leather Helm",
        "description": "A studded leather helm that provides moderate protection to the head.",
        "d100_min": 59,
        "d100_max": 60,
        "slot": ArmorSlot.head,
        "as_type": "armor",
        "as_value": 1,
        "gold_cost": 104,
        "fix_cost": 21
    },
    {
        "name": "Mail Sabatons",
        "description": "Mail sabatons that provide good protection to the feet.",
        "d100_min": 61, 
        "d100_max": 62,
        "slot": ArmorSlot.feet,
        "as_type": "armor",
        "as_value": 2,
        "gold_cost": 143,
        "fix_cost": 29
    },
    {
        "name": "Mail Leggings",
        "description": "Mail leggings that provide good protection to the legs.",
        "d100_min": 63,
        "d100_max": 64,
        "slot": ArmorSlot.legs,
        "as_type": "armor",
        "as_value": 2,
        "gold_cost": 146,
        "fix_cost": 30  
    },
    {
        "name": "Padded Mail Belt",
        "description": "Padded mail belt that provides good protection to the waist.",
        "d100_min": 65, 
        "d100_max": 66,
        "slot": ArmorSlot.waist,
        "as_type": "armor",
        "as_value": 2,
        "gold_cost": 165,
        "fix_cost": 33
    },
    {
        "name": "Heather Shield",
        "description": "A large shield that offers good protection.",
        "d100_min": 67,     
        "d100_max": 68,
        "slot": ArmorSlot.off_hand,
        "as_type": "shield",
        "as_value": 2,
        "gold_cost": 189,
        "fix_cost": 38
    },
    {
        "name": "Mail Handwraps",
        "description": "Mail handwraps that provide good protection to the hands.",
        "d100_min": 69,
        "d100_max": 70,
        "slot": ArmorSlot.hands,
        "as_type": "armor",
        "as_value": 2,
        "gold_cost": 167,
        "fix_cost": 34
    },
    {
        "name": "Mail Sleeves",
        "description": "Mail sleeves that provide good protection to the arms.",
        "d100_min": 71,
        "d100_max": 72,
        "slot": ArmorSlot.arms,
        "as_type": "armor",
        "as_value": 2,
        "gold_cost": 134,
        "fix_cost": 27
    },
    {
        "name": "Mail Hauberk",
        "description": "Mail hauberk that provides good protection to the torso.",
        "d100_min": 73,
        "d100_max": 74,
        "slot": ArmorSlot.torso,
        "as_type": "armor",
        "as_value": 2,
        "gold_cost": 189,
        "fix_cost": 38
    },
    {
        "name": "Mail Cloak",
        "description": "A mail cloak that provides good protection to the back.",
        "d100_min": 75,
        "d100_max": 76,
        "slot": ArmorSlot.head,
        "as_type": "armor",
        "as_value": 2,
        "gold_cost": 143,
        "fix_cost": 29
    },
    {
        "name": "Scale Mail Boot",
        "description": "A scale mail boot that provides good protection to the feet.",
        "d100_min": 77,
        "d100_max": 78,
        "slot": ArmorSlot.feet,
        "as_type": "armor",
        "as_value": 3,
        "gold_cost": 190,
        "fix_cost": 38  
    },
    {
        "name": "Scale Mail Poleyns",
        "description": "Scale mail poleyns that provide excellent protection to the legs.",
        "d100_min": 79,
        "d100_max": 80,
        "slot": ArmorSlot.legs,
        "as_type": "armor",
        "as_value": 3,
        "gold_cost": 236,
        "fix_cost": 48
    },
    {
        "name": "Scale Mail Fauld",
        "description": "Scale mail fauld that provides excellent protection to the waist.",
        "d100_min": 81,
        "d100_max": 82,
        "slot": ArmorSlot.waist,
        "as_type": "armor",
        "as_value": 3,
        "gold_cost": 243,
        "fix_cost": 49
    },
    {
        "name": "Kite Shield",
        "description": "A large kite shield that offers excellent protection.",
        "d100_min": 83,
        "d100_max": 84,
        "slot": ArmorSlot.off_hand,
        "as_type": "shield",
        "as_value": 3,
        "gold_cost": 267,
        "fix_cost": 54
    },
    {
        "name": "Scale Mail Gloves",
        "description": "Scale mail gloves that provide excellent protection to the hands.",
        "d100_min": 85,
        "d100_max": 86,
        "slot": ArmorSlot.hands,
        "as_type": "armor",
        "as_value": 3,
        "gold_cost": 256,
        "fix_cost": 52
    },
    {
        "name": "Scale Mail Vambraces",
        "description": "Scale mail vambraces that provide excellent protection to the arms.",
        "d100_min": 87,
        "d100_max": 88,
        "slot": ArmorSlot.arms,
        "as_type": "armor",
        "as_value": 3,
        "gold_cost": 190,
        "fix_cost": 38
    },
    {
        "name": "Scale Mail Cuirass",
        "description": "Scale mail cuirass that provides excellent protection to the torso.",
        "d100_min": 89,
        "d100_max": 90,
        "slot": ArmorSlot.torso,
        "as_type": "armor",
        "as_value": 3,
        "gold_cost": 266,
        "fix_cost": 54
    },
    {
        "name": "Scale Mail Armet",
        "description": "A scale mail armet that provides excellent protection to the head.",
        "d100_min": 91,
        "d100_max": 92,
        "slot": ArmorSlot.head,
        "as_type": "armor",
        "as_value": 3,
        "gold_cost": 265,
        "fix_cost": 54
    },
    {
        "name": "Plate Mail Sabatons",
        "description": "A plate mail sabatons that provides excellent protection to the feet.",
        "d100_min": 93,
        "d100_max": 93,
        "slot": ArmorSlot.feet,
        "as_type": "armor",
        "as_value": 4,
        "gold_cost": 287,
        "fix_cost": 58
    },
    {
        "name": "Plate Mail Greaves",
        "description": "Plate mail greaves that provide excellent protection to the legs.",
        "d100_min": 94,
        "d100_max": 94,
        "slot": ArmorSlot.legs,
        "as_type": "armor",
        "as_value": 4,
        "gold_cost": 290,
        "fix_cost": 58
    },
    {
        "name": "Plate Mail Girdle",
        "description": "Plate mail girdle that provides excellent protection to the waist.",
        "d100_min": 95,
        "d100_max": 95,
        "slot": ArmorSlot.waist,
        "as_type": "armor",
        "as_value": 4,
        "gold_cost": 298,
        "fix_cost": 60
    },
    {
        "name": "Pavise Shield",
        "description": "A large pavise shield that offers excellent protection.",
        "d100_min": 96,
        "d100_max": 96,
        "slot": ArmorSlot.off_hand,
        "as_type": "shield",
        "as_value": 4,
        "gold_cost": 467,
        "fix_cost": 60
    },
    {
        "name": "Plate Mail Gauntlets",
        "description": "Plate mail gauntlets that provide excellent protection to the hands.",
        "d100_min": 97,
        "d100_max": 97,
        "slot": ArmorSlot.hands,
        "as_type": "armor",
        "as_value": 4,
        "gold_cost": 367,
        "fix_cost": 74
    },
    {
        "name": "Plate Mail Vambraces",
        "description": "Plate mail vambraces that provide excellent protection to the arms.",
        "d100_min": 98,
        "d100_max": 98,
        "slot": ArmorSlot.arms,
        "as_type": "armor",
        "as_value": 4,
        "gold_cost": 278,
        "fix_cost": 56
    },
    {
        "name": "Plate Mail Breastplate",
        "description": "Plate mail breastplate that provides excellent protection to the torso.",
        "d100_min": 99,
        "d100_max": 99,
        "slot": ArmorSlot.torso,
        "as_type": "armor",
        "as_value": 4,
        "gold_cost": 420,
        "fix_cost": 84
    },
    {
        "name": "Plate Mail Great Helm",
        "description": "A plate mail great helm that provides excellent protection to the head.",
        "d100_min": 100,
        "d100_max": 100,
        "slot": ArmorSlot.head,
        "as_type": "armor",
        "as_value": 4,
        "gold_cost": 378,
        "fix_cost": 76
    }
]

def seed_armor():
    db = SessionLocal()
    try:
        if db.query(Armor).count() == 0:
            db.add_all([Armor(**entry) for entry in armor_table])
            db.commit()
    finally:
        db.close()