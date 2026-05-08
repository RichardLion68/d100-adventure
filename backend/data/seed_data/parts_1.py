from database import SessionLocal
from models.parts_1 import Parts1

parts_1_table = [
    {
        "part_name": "Tooth",
        "part_description": "Well they come in all shapes and sizes and are generally sharp.",
        "gp_value": 12,
        "d100_min": 1,
        "d100_max": 7
    },
    {
        "part_name": "Claw",
        "part_description": "Can be ground down and added to tea to cure headaches.",
        "gp_value": 13,
        "d100_min": 8,
        "d100_max": 15
    },
    {
        "part_name": "Skin/Exeskeleton",
        "part_description": "Used to make Armor and clothing for the rich.",
        "gp_value": 13,
        "d100_min": 16,
        "d100_max": 23
    },
    {
        "part_name": "Leg",
        "part_description": "Is its worth as much as they say, or are they just pulling your leg?",
        "gp_value": 14,
        "d100_min": 24,
        "d100_max": 31
    },
    {
        "part_name": "Foot",
        "part_description": "Hollowed out and lined with duck feathers, they make great slippers.",
        "gp_value": 15,
        "d100_min": 32,
        "d100_max": 39
    },
    {
        "part_name": "Hand/Paw",
        "part_description": "A spare hand is always helpful.",
        "gp_value": 0,
        "d100_min": 40,
        "d100_max": 47
    },
    {
        "part_name": "Blood",
        "part_description": "Used as an aphrodisiac by the weird and witches.",
        "gp_value": 15,
        "d100_min": 48,
        "d100_max": 55
    },
    {
        "part_name": "Head",
        "part_description": "The skull is often hollowed out for ashtrays or trinket boxes.",
        "gp_value": 16,
        "d100_min": 56,
        "d100_max": 63
    },
    {
        "part_name": "Saliva/Venom",
        "part_description": "A vial earns a fair price at the Annual Mystics Fair.",
        "gp_value": 17,
        "d100_min": 63,
        "d100_max": 71
    },
    {
        "part_name": "Eye",
        "part_description": "Preserving the eye in a jar of vingegar that you carry for just the occasion.",
        "gp_value": 18,
        "d100_min": 72,
        "d100_max": 79
    },
    {
        "part_name": "Brain",
        "part_description": "Many believe eating the brain will enhance intelligence, duh!",
        "gp_value": 19,
        "d100_min": 80,
        "d100_max": 90
    },
    {
        "part_name": "Uncommon",
        "part_description": "Roll Again and record your find on your Adventure Sheet with 'Uncommon' before its name and add +100gp to its value. If you happen to roll Uncommon on the second roll, roll again.",
        "gp_value": 100,
        "d100_min": 91,
        "d100_max": 93,
        "special_effect": "roll_again"
    },
    {
        "part_name": "Scarce",
        "part_description": "Roll Again and record your find on your Adventure Sheet with 'Scarce' before its name and add +200gp to its value. If you happen to roll Scarce on the second roll, roll again.",
        "gp_value": 200,
        "d100_min": 94,
        "d100_max": 99,
        "special_effect": "roll_again"
    },
    {
        "part_name": "Rare",
        "part_description": "Roll Again and record your find on your Adventure Sheet with 'Rare' before its name and add +400gp to its value. If you happen to roll Rare on the second roll, roll again.",
        "gp_value": 400,
        "d100_min": 100,
        "d100_max": 100,
        "special_effect": "roll_again"
    }
]

def seed_parts_1():
    db = SessionLocal()
    try:
        if db.query(Parts1).count() == 0:
            db.add_all([Parts1(**entry) for entry in parts_1_table])
            db.commit()
    finally:
        db.close()