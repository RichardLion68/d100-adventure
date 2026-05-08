from database import SessionLocal
from models.parts_3 import Parts3

parts_3_table = [
    {
        "part_name": "Ear",
        "part_description": "Used for earring display tables at markets.",
        "gp_value": 10,
        "d100_min": 1,
        "d100_max": 6
    },
    {
        "part_name": "Bone",
        "part_description": "Keys, fire pokers, and kebab sticks, everything has its uses.",
        "gp_value": 11,
        "d100_min": 7,
        "d100_max": 12
    },
    {
        "part_name": "Tooth",
        "part_description": "Well they come in all shapes and sizes and are generally sharp.",
        "gp_value": 12,
        "d100_min": 13,
        "d100_max": 18
    },
    {
        "part_name": "Claw",
        "part_description": "Can be ground down and added to tea to cure headaches.",
        "gp_value": 13,
        "d100_min": 19,
        "d100_max": 24
    },
        {
        "part_name": "Rib",
        "part_description": "The ribs are often fashioned into grotesque xylophones.",
        "gp_value": 13,
        "d100_min": 25,
        "d100_max": 30
    },
    {
        "part_name": "Skin/Exeskeleton",
        "part_description": "Used to make Armor and clothing for the rich.",
        "gp_value": 13,
        "d100_min": 31,
        "d100_max": 36
    },
    {
        "part_name": "Leg",
        "part_description": "Is its worth as much as they say, or are they just pulling your leg?",
        "gp_value": 14,
        "d100_min": 37,
        "d100_max": 42
    },
    {
        "part_name": "Foot",
        "part_description": "Hollowed out and lined with duck feathers, they make great slippers.",
        "gp_value": 15,
        "d100_min": 43,
        "d100_max": 48
    },
    {
        "part_name": "Blood",
        "part_description": "Used as an aphrodisiac by the weird and witches.",
        "gp_value": 15,
        "d100_min": 49,
        "d100_max": 54
    },
    {
        "part_name": "Head",
        "part_description": "The skull is often hollowed out for ashtrays or trinket boxes.",
        "gp_value": 16,
        "d100_min": 55,
        "d100_max": 60
    },
    {
        "part_name": "Lung",
        "part_description": "Swallowed raw its meant to aid breathing.",
        "gp_value": 16,
        "d100_min": 61,
        "d100_max": 66
    },
    {
        "part_name": "Kidney",
        "part_description": "Used by some of the occults or added to pies.",
        "gp_value": 17,
        "d100_min": 67,
        "d100_max": 72
    },
    {
        "part_name": "Saliva/Venom",
        "part_description": "A vial earns a fair price at the Annual Mystics Fair.",
        "gp_value": 17,
        "d100_min": 73,
        "d100_max": 78
    },
    {
        "part_name": "Eye",
        "part_description": "Preserving the eye in a jar of vingegar that you carry for just the occasion.",
        "gp_value": 18,
        "d100_min": 79,
        "d100_max": 84
    },
    {
        "part_name": "Heart",
        "part_description": "Highly sought after by ambitious wizards to further their studies.",
        "gp_value": 18,
        "d100_min": 85,
        "d100_max": 87
    },
    {
        "part_name": "Brain",
        "part_description": "Many believe eating the brain will enhance intelligence, duh!",
        "gp_value": 19,
        "d100_min": 88,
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

def seed_parts_3():
    db = SessionLocal()
    try:
        if db.query(Parts3).count() == 0:
            db.add_all([Parts3(**entry) for entry in parts_3_table])
            db.commit()
    finally:
        db.close()