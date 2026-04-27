from database import SessionLocal
from models.encounter import Encounter

encounter_table = [
    {
        "d100_min": 1,
        "d100_max": 10,
        "monster_name": "Giant Rats",
        "attack_value": "25",
        "defense_value": 0,
        "damage_value": -2,
        "health_points": "3/2/2",
        "kill_options": [{"table": "P2", "modifier": 0}],
        "abilities": "Disease, Pack"
    },
    {
        "d100_min": 11,
        "d100_max": 20,
        "monster_name": "Giant Bats",
        "attack_value": "25",
        "defense_value": 0,
        "damage_value": -3,
        "health_points": "2/3/3",
        "kill_options": [{"table": "P4", "modifier": 0}],
        "abilities": "Fly, Surprise, Pack"
    },
    {
        "d100_min": 21,
        "d100_max": 25,
        "monster_name": "Giant Ants",
        "attack_value": "20",
        "defense_value": 2,
        "damage_value": -2,
        "health_points": "3/2/3/3",
        "kill_options": [{"table": "P1", "modifier": 0}],
        "abilities": "Pack"
    },
    {
        "d100_min": 26,
        "d100_max": 30,
        "monster_name": "Giant Spider",
        "attack_value": "30",
        "defense_value": 2,
        "damage_value": -1,
        "health_points": "6",
        "kill_options": [{"table": "P1", "modifier": 0}],
        "abilities": "Web"
    },
    {
        "d100_min": 31,
        "d100_max": 33,
        "monster_name": "Goblinoids",
        "attack_value": "25",
        "defense_value": 0,
        "damage_value": -2,
        "health_points": "3/3/2",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 0}
        ],
        "abilities": "Pack"
    },
    {
        "d100_min": 34,
        "d100_max": 37,
        "monster_name": "Goblins",
        "attack_value": "25",
        "defense_value": 1,
        "damage_value": -1,
        "health_points": "2/3/3",
        "kill_options": [
            {"table": "A", "modifier": 0},
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 0}
        ],
        "abilities": "Pack"
    },
    {
        "d100_min": 38,
        "d100_max": 41,
        "monster_name": "Goblin Archers",
        "attack_value": "25",
        "defense_value": 1,
        "damage_value": -1,
        "health_points": "2/3/3",
        "kill_options": [
            {"table": "A", "modifier": 0},
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 0}
        ],
        "abilities": "Pack, Surprise"
    },
    {
        "d100_min": 42,
        "d100_max": 42,
        "monster_name": "Goblin Warlock",
        "attack_value": "30",
        "defense_value": 1,
        "damage_value": -1,
        "health_points": "7",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "TA", "modifier": 0}
        ],
        "abilities": "Dark Magic"
    },
    {
        "d100_min": 43,
        "d100_max": 44,
        "monster_name": "Bear",
        "attack_value": "40",
        "defense_value": 2,
        "damage_value": 0,
        "health_points": "10",
        "kill_options": [{"table": "P2", "modifier": 0}],
        "abilities": "None"
    },
    {
        "d100_min": 45,
        "d100_max": 46,
        "monster_name": "Ratmen",
        "attack_value": "30",
        "defense_value": 2,
        "damage_value": 0,
        "health_points": "3/3/4",
        "kill_options": [
            {"table": "A", "modifier": 0},
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 0}
        ],
        "abilities": "Pack, Disease"
    },
    {
        "d100_min": 47,
        "d100_max": 47,
        "monster_name": "Ratman Champion",
        "attack_value": "40",
        "defense_value": 2,
        "damage_value": 0,
        "health_points": "9",
        "kill_options": [
            {"table": "A", "modifier": 0},
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 0}
        ],
        "abilities": "Disease"
    },
    {
        "d100_min": 48,
        "d100_max": 49,
        "monster_name": "Goatman",
        "attack_value": "40",
        "defense_value": 3,
        "damage_value": 1,
        "health_points": "11",
        "kill_options": [
            {"table": "A", "modifier": 0},
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 0}
        ],
        "abilities": "None"
    },
    {
        "d100_min": 50,
        "d100_max": 51,
        "monster_name": "Goatman Archer",
        "attack_value": "40",
        "defense_value": 2,
        "damage_value": 1,
        "health_points": "9",
        "kill_options": [
            {"table": "A", "modifier": 0},
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 0}
        ],
        "abilities": "Surprise"
    },
    {
        "d100_min": 52,
        "d100_max": 52,
        "monster_name": "Goatman Priest",
        "attack_value": "40",
        "defense_value": 1,
        "damage_value": 1,
        "health_points": "15",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "TA", "modifier": 0}
        ],
        "abilities": "Dark Magic"
    },
    {
        "d100_min": 53,
        "d100_max": 55,
        "monster_name": "Zombies",
        "attack_value": "35",
        "defense_value": 0,
        "damage_value": 0,
        "health_points": "4/4/4/5",
        "kill_options": [],
        "abilities": "Disease, Pack"
    },
    {
        "d100_min": 56,
        "d100_max": 57,
        "monster_name": "Tricksters",
        "attack_value": "35",
        "defense_value": 1,
        "damage_value": 0,
        "health_points": "3/4/4",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 5}
        ],
        "abilities": "Pack, Surprise, Dark Magic"
    },
    {
        "d100_min": 58,
        "d100_max": 59,
        "monster_name": "Imps",
        "attack_value": "35",
        "defense_value": 1,
        "damage_value": 1,
        "health_points": "4/4/5/5",
        "kill_options": [
            {"table": "P2", "modifier": 0},
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 5}
        ],
        "abilities": "Fire, Pack"
    },
    {
        "d100_min": 60,
        "d100_max": 61,
        "monster_name": "Orc",
        "attack_value": "45",
        "defense_value": 3,
        "damage_value": 1,
        "health_points": "10",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "A", "modifier": 10},
            {"table": "W", "modifier": 10}
        ],
        "abilities": "None"
    },
    {
        "d100_min": 62,
        "d100_max": 65,
        "monster_name": "Orc Archer",
        "attack_value": "45",
        "defense_value": 2,
        "damage_value": 1,
        "health_points": "9",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "A", "modifier": 10},
            {"table": "W", "modifier": 10}
        ],
        "abilities": "Surprise"
    },
    {
        "d100_min": 66,
        "d100_max": 66,
        "monster_name": "Spider Queen",
        "attack_value": "40",
        "defense_value": 3,
        "damage_value": 2,
        "health_points": "14",
        "kill_options": [{"table": "P1", "modifier": 0}],
        "abilities": "Web, Surprise, Poison"
    },
    {
        "d100_min": 67,
        "d100_max": 67,
        "monster_name": "Skeleton Spiders",
        "attack_value": "45",
        "defense_value": 4,
        "damage_value": 2,
        "health_points": "15",
        "kill_options": [{"table": "P1", "modifier": 0}],
        "abilities": "Regenerate, Resurrection, Web, Surprise"
    },
    {
        "d100_min": 68,
        "d100_max": 68,
        "monster_name": "Giant Vampire Bat",
        "attack_value": "45",
        "defense_value": 3,
        "damage_value": 1,
        "health_points": "10",
        "kill_options": [{"table": "P4", "modifier": 0}],
        "abilities": "Fly, Surprise, Phase, Resurrection"
    },
    {
        "d100_min": 69,
        "d100_max": 70,
        "monster_name": "Giant Apes",
        "attack_value": "40",
        "defense_value": 2,
        "damage_value": 2,
        "health_points": "8/8/9",
        "kill_options": [{"table": "P2", "modifier": 0}],
        "abilities": "Pack"
    },
    {
        "d100_min": 71,
        "d100_max": 71,
        "monster_name": "Zombie Master",
        "attack_value": "50",
        "defense_value": 1,
        "damage_value": 1,
        "health_points": "16",
        "kill_options": [{"table": "TA", "modifier": 10}],
        "abilities": "Disease"
    },
    {
        "d100_min": 72,
        "d100_max": 72,
        "monster_name": "Skeleton",
        "attack_value": "50",
        "defense_value": 4,
        "damage_value": 1,
        "health_points": "13",
        "kill_options": [
            {"table": "A", "modifier": 15},
            {"table": "W", "modifier": 15}
        ],
        "abilities": "Fear, Regenerate, Resurrection"
    },
    {
        "d100_min": 73,
        "d100_max": 73,
        "monster_name": "Giant Snake",
        "attack_value": "55",
        "defense_value": 3,
        "damage_value": 2,
        "health_points": "16",
        "kill_options": [{"table": "P2", "modifier": 0}],
        "abilities": "100 GP"
    },
    {
        "d100_min": 74,
        "d100_max": 74,
        "monster_name": "Orc Champion",
        "attack_value": "55",
        "defense_value": 5,
        "damage_value": 2,
        "health_points": "16",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "A", "modifier": 15},
            {"table": "W", "modifier": 15}
        ],
        "abilities": "None"
    },
    {
        "d100_min": 75,
        "d100_max": 75,
        "monster_name": "Ghoul",
        "attack_value": "50",
        "defense_value": 3,
        "damage_value": 3,
        "health_points": "18",
        "kill_options": [{"table": "P2", "modifier": 0}],
        "abilities": "Phase, Fear"
    },
    {
        "d100_min": 76,
        "d100_max": 76,
        "monster_name": "Wight",
        "attack_value": "55",
        "defense_value": 4,
        "damage_value": 3,
        "health_points": "20",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "TA", "modifier": 15}
        ],
        "abilities": "Fly, Fear, Resurrection"
    },
    {
        "d100_min": 77,
        "d100_max": 77,
        "monster_name": "Orc Warlock",
        "attack_value": "50",
        "defense_value": 4,
        "damage_value": 2,
        "health_points": "22",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "TA", "modifier": 15}
        ],
        "abilities": "Dark Magic"
    },
    {
        "d100_min": 78,
        "d100_max": 78,
        "monster_name": "Demon",
        "attack_value": "55",
        "defense_value": 4,
        "damage_value": 2,
        "health_points": "20",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "TA", "modifier": 15}
        ],
        "abilities": "Fire"
    },
    {
        "d100_min": 79,
        "d100_max": 79,
        "monster_name": "Ghost",
        "attack_value": "60",
        "defense_value": 4,
        "damage_value": 2,
        "health_points": "24",
        "kill_options": [{"table": "TA", "modifier": 15}],
        "abilities": "Death Touch, Ethereal, Fear"
    },
    {
        "d100_min": 80,
        "d100_max": 80,
        "monster_name": "Vampire",
        "attack_value": "65",
        "defense_value": 5,
        "damage_value": 3,
        "health_points": "25",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 15},
            {"table": "TA", "modifier": 15}
        ],
        "abilities": "Dark Magic, Fly, Phase, Resurrection"
    },
    {
        "d100_min": 81,
        "d100_max": 81,
        "monster_name": "Wraith",
        "attack_value": "60",
        "defense_value": 4,
        "damage_value": 3,
        "health_points": "28",
        "kill_options": [{"table": "TB", "modifier": 0}],
        "abilities": "Death Touch, Ethereal, Fear"
    },
    {
        "d100_min": 82,
        "d100_max": 82,
        "monster_name": "Necromancer",
        "attack_value": "60",
        "defense_value": 5,
        "damage_value": 2,
        "health_points": "25",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 20},
            {"table": "TB", "modifier": 0}
        ],
        "abilities": "Dark Magic, Regenerate, Resurrection"
    },
    {
        "d100_min": 83,
        "d100_max": 83,
        "monster_name": "Demon Lord",
        "attack_value": "55",
        "defense_value": 4,
        "damage_value": 2,
        "health_points": "29",
        "kill_options": [
            {"table": "P", "modifier": 0},
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 20},
            {"table": "TB", "modifier": 0}
        ],
        "abilities": "Fire, Large, Fear, Fly"
    },
    {
        "d100_min": 84,
        "d100_max": 84,
        "monster_name": "Ogre",
        "attack_value": "60",
        "defense_value": 5,
        "damage_value": 3,
        "health_points": "30",
        "kill_options": [
            {"table": "P2", "modifier": 0},
            {"table": "TB", "modifier": 5}
        ],
        "abilities": "Fear, Large"
    },
    {
        "d100_min": 85,
        "d100_max": 85,
        "monster_name": "Minotaur",
        "attack_value": "65",
        "defense_value": 6,
        "damage_value": 4,
        "health_points": "33",
        "kill_options": [
            {"table": "P2", "modifier": 0},
            {"table": "TB", "modifier": 5}
        ],
        "abilities": "Fear, Large"
    },
    {
        "d100_min": 86,
        "d100_max": 86,
        "monster_name": "Giant",
        "attack_value": "65",
        "defense_value": 6,
        "damage_value": 4,
        "health_points": "35",
        "kill_options": [
            {"table": "P2", "modifier": 0},
            {"table": "TB", "modifier": 10}
        ],
        "abilities": "Fear, Large, Stun"
    },
    {
        "d100_min": 87,
        "d100_max": 87,
        "monster_name": "Troll",
        "attack_value": "60",
        "defense_value": 5,
        "damage_value": 3,
        "health_points": "36",
        "kill_options": [
            {"table": "P2", "modifier": 0},
            {"table": "TB", "modifier": 10}
        ],
        "abilities": "Fear, Large, Regenerate"
    },
    {
        "d100_min": 88,
        "d100_max": 88,
        "monster_name": "Evil Warlock",
        "attack_value": "65",
        "defense_value": 6,
        "damage_value": 3,
        "health_points": "34",
        "kill_options": [{"table": "TB", "modifier": 15}],
        "abilities": "Dark Magic"
    },
    {
        "d100_min": 89,
        "d100_max": 89,
        "monster_name": "Lich Lord",
        "attack_value": "70",
        "defense_value": 7,
        "damage_value": 3,
        "health_points": "35",
        "kill_options": [
            {"table": "I", "modifier": 0},
            {"table": "W", "modifier": 20},
            {"table": "TB", "modifier": 15}
        ],
        "abilities": "Dark Magic, Regenerate, Resurrection"
    },
    {
        "d100_min": 90,
        "d100_max": 90,
        "monster_name": "Gargoyle",
        "attack_value": "65",
        "defense_value": 7,
        "damage_value": 3,
        "health_points": "38",
        "kill_options": [
            {"table": "P2", "modifier": 0},
            {"table": "TB", "modifier": 20}
        ],
        "abilities": "Fear, Stun"
    },
    {
        "d100_min": 91,
        "d100_max": 91,
        "monster_name": "Wyrm",
        "attack_value": "70",
        "defense_value": 6,
        "damage_value": 4,
        "health_points": "40",
        "kill_options": [
            {"table": "P3", "modifier": 0},
            {"table": "TC", "modifier": 0}
        ],
        "abilities": "Fear, Attacks 2, Large"
    },
    {
        "d100_min": 92,
        "d100_max": 92,
        "monster_name": "Fire Wyrm",
        "attack_value": "75",
        "defense_value": 7,
        "damage_value": 4,
        "health_points": "42",
        "kill_options": [
            {"table": "P3", "modifier": 0},
            {"table": "TC", "modifier": 0}
        ],
        "abilities": "Fear, Attacks 2, Large, Fire"
    },
    {
        "d100_min": 93,
        "d100_max": 93,
        "monster_name": "Frost Wyrm",
        "attack_value": "75",
        "defense_value": 7,
        "damage_value": 4,
        "health_points": "45",
        "kill_options": [
            {"table": "P3", "modifier": 0},
            {"table": "TC", "modifier": 0}
        ],
        "abilities": "Fear, Attacks 2, Freeze, Large"
    },
    {
        "d100_min": 94,
        "d100_max": 94,
        "monster_name": "White Dragon",
        "attack_value": "80",
        "defense_value": 7,
        "damage_value": 5,
        "health_points": "47",
        "kill_options": [
            {"table": "P4", "modifier": 0},
            {"table": "TC", "modifier": 5}
        ],
        "abilities": "Fear, Attacks 2, Fly, Large"
    },
    {
        "d100_min": 95,
        "d100_max": 95,
        "monster_name": "Green Dragon",
        "attack_value": "80",
        "defense_value": 8,
        "damage_value": 5,
        "health_points": "49",
        "kill_options": [
            {"table": "P4", "modifier": 0},
            {"table": "TC", "modifier": 5}
        ],
        "abilities": "Fear, Attacks 2, Fly, Large, Poison"
    },
    {
        "d100_min": 96,
        "d100_max": 96,
        "monster_name": "Red Dragon",
        "attack_value": "85",
        "defense_value": 8,
        "damage_value": 5,
        "health_points": "44",
        "kill_options": [
            {"table": "P4", "modifier": 0},
            {"table": "TC", "modifier": 10}
        ],
        "abilities": "Fear, Attacks 2, Fly, Large, Fire"
    },
    {
        "d100_min": 97,
        "d100_max": 97,
        "monster_name": "Blue Dragon",
        "attack_value": "80",
        "defense_value": 7,
        "damage_value": 5,
        "health_points": "45",
        "kill_options": [
            {"table": "P4", "modifier": 0},
            {"table": "TC", "modifier": 10}
        ],
        "abilities": "Fear, Attacks 2, Fly, Large, Freeze"
    },
    {
        "d100_min": 98,
        "d100_max": 98,
        "monster_name": "Black Dragon",
        "attack_value": "85",
        "defense_value": 8,
        "damage_value": 5,
        "health_points": "47",
        "kill_options": [
            {"table": "P4", "modifier": 0},
            {"table": "TC", "modifier": 15}
        ],
        "abilities": "Fear, Attacks 2, Fly, Large, Dark Magic"
    },
    {
        "d100_min": 99,
        "d100_max": 99,
        "monster_name": "Skeleton Dragon",
        "attack_value": "90",
        "defense_value": 9,
        "damage_value": 6,
        "health_points": "48",
        "kill_options": [
            {"table": "P4", "modifier": 0},
            {"table": "TC", "modifier": 15}
        ],
        "abilities": "Fear, Attacks 2, Fly, Large, Etheral"
    },
    {
        "d100_min": 100,
        "d100_max": 100,
        "monster_name": "Golden Dragon",
        "attack_value": "90",
        "defense_value": 9,
        "damage_value": 6,
        "health_points": "50",
        "kill_options": [
            {"table": "P4", "modifier": 0},
            {"table": "TC", "modifier": 20}
        ],
        "abilities": "Fear, Attacks 2, Fly, Large, Fire, Stun"
    }
]

def seed_encounters():
    db = SessionLocal()
    try:
        if db.query(Encounter).count() == 0:
            db.add_all([Encounter(**entry) for entry in encounter_table])
            db.commit()
    finally:
        db.close()
