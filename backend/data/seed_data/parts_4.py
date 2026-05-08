from database import SessionLocal
from models.parts_4 import Parts4

parts_4_table = [
    {
        "part_name": "Ear",
        "part_description": "Used for earring display tables at markets.",
        "gp_value": 10,
        "d100_min": 1,
        "d100_max": 8
    },
    {
        "part_name": "Bone",
        "part_description": "Keys, fire pokers, and kebab sticks, everything has its uses.",
        "gp_value": 11,
        "d100_min": 9,
        "d100_max": 15
    },
    {
        "part_name": "Wing",
        "part_description": "Icarus met a guy in a tavern recently said he is in need of a couple.",
        "gp_value": 11,
        "d100_min": 16,
        "d100_max": 20
    },
    {
        "part_name": "Tooth",
        "part_description": "Well they come in all shapes and sizes and are generally sharp.",
        "gp_value": 12,
        "d100_min": 21,
        "d100_max": 25
    },
    {
        "part_name": "Claw",
        "part_description": "Can be ground down and added to tea to cure headaches.",
        "gp_value": 13,
        "d100_min": 26,
        "d100_max": 30
    },
        {
        "part_name": "Rib",
        "part_description": "The ribs are often fashioned into grotesque xylophones.",
        "gp_value": 13,
        "d100_min": 31,
        "d100_max": 35
    },
    {
        "part_name": "Skin/Exeskeleton",
        "part_description": "Used to make Armor and clothing for the rich.",
        "gp_value": 13,
        "d100_min": 36,
        "d100_max": 40
    },
    {
        "part_name": "Leg",
        "part_description": "Is its worth as much as they say, or are they just pulling your leg?",
        "gp_value": 14,
        "d100_min": 41,
        "d100_max": 45
    },
    {
        "part_name": "Foot",
        "part_description": "Hollowed out and lined with duck feathers, they make great slippers.",
        "gp_value": 15,
        "d100_min": 46,
        "d100_max": 50
    },
    {
        "part_name": "Blood",
        "part_description": "Used as an aphrodisiac by the weird and witches.",
        "gp_value": 15,
        "d100_min": 51,
        "d100_max": 55
    },
    {
        "part_name": "Head",
        "part_description": "The skull is often hollowed out for ashtrays or trinket boxes.",
        "gp_value": 16,
        "d100_min": 56,
        "d100_max": 60
    },
    {
        "part_name": "Lung",
        "part_description": "Swallowed raw its meant to aid breathing.",
        "gp_value": 16,
        "d100_min": 61,
        "d100_max": 65
    },
    {
        "part_name": "Kidney",
        "part_description": "Used by some of the occults or added to pies.",
        "gp_value": 17,
        "d100_min": 66,
        "d100_max": 70
    },
    {
        "part_name": "Saliva/Venom",
        "part_description": "A vial earns a fair price at the Annual Mystics Fair.",
        "gp_value": 17,
        "d100_min": 71,
        "d100_max": 75
    },
    {
        "part_name": "Eye",
        "part_description": "Preserving the eye in a jar of vingegar that you carry for just the occasion.",
        "gp_value": 18,
        "d100_min": 76,
        "d100_max": 80
    },
    {
        "part_name": "Heart",
        "part_description": "Highly sought after by ambitious wizards to further their studies.",
        "gp_value": 18,
        "d100_min": 81,
        "d100_max": 85
    },
    {
        "part_name": "Brain",
        "part_description": "Many believe eating the brain will enhance intelligence, duh!",
        "gp_value": 19,
        "d100_min": 86,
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

def seed_parts_4():
    db = SessionLocal()
    try:
        if db.query(Parts4).count() == 0:
            db.add_all([Parts4(**entry) for entry in parts_4_table])
            db.commit()
    finally:
        db.close()