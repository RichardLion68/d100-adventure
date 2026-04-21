from database import SessionLocal
from models.weapons import Weapon

weapons_table = [
    {
        "name": "Sling",
        "description": "A simple sling made of leather and a pouch for holding small stones.",
        "d100_min": 1,
        "d100_max": 2,
        "combat_type": "ranged",
        "one_handed": True,
        "damage_modifier": -2,
        "gold_cost": 12,
        "fix_cost": 3
    },
    {
        "name": "Catapult",
        "description": "A small handheld catapult that can launch small projectiles at high speeds.",   
        "d100_min": 3,
        "d100_max": 4,
        "combat_type": "ranged",
        "one_handed": False,
        "damage_modifier": -2,
        "gold_cost": 15,
        "fix_cost": 3
    },
    {
        "name": "Baton",
        "description": "A compact baton that is easy to handle and can be used effectively in close quarters.",
        "d100_min": 5,
        "d100_max": 6,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": -2,
        "gold_cost": 23,
        "fix_cost": 5
    },
    {
        "name": "Stave",
        "description": "A sturdy wooden stave that can be used for both offense and defense in combat.",
        "d100_min": 7,
        "d100_max": 8,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": -2,
        "gold_cost": 32,
        "fix_cost": 7
    },
    {
        "name": "Knife",
        "description": "A small blade that is easy to conceal and can be used for both offense and defense.",
        "d100_min": 9,
        "d100_max": 10,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": -2,
        "gold_cost": 44,
        "fix_cost": 9
    },
    {
        "name": "Club",
        "description": "A simple wooden club that can be used for both offense and defense in combat.",
        "d100_min": 11,
        "d100_max": 12,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": -1,
        "gold_cost": 50,
        "fix_cost": 10
    },
    {
        "name": "Quarterstaff",
        "description": "A long wooden staff that can be used for both offense and defense in combat.",
        "d100_min": 13,
        "d100_max": 14,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": -1,
        "gold_cost": 51,
        "fix_cost": 11
    },
    {
        "name": "Throwing Knife",
        "description": "A small blade designed for throwing, effective at medium range.",
        "d100_min": 15,
        "d100_max": 16,
        "combat_type": "ranged",
        "one_handed": True,
        "damage_modifier": -1,
        "gold_cost": 54,
        "fix_cost": 11
    },
    {
        "name": "Dagger",
        "description": "A sharp blade that is effective for close combat and can be easily concealed.",
        "d100_min": 17,
        "d100_max": 18,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": -1,
        "gold_cost": 54,
        "fix_cost": 11
    },
    {
        "name": "Spiked Club",
        "description": "A wooden club with metal spikes, increasing its damage potential.",
        "d100_min": 19, 
        "d100_max": 20,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 57,
        "fix_cost": 12
    },
    {
        "name": "Hammer",
        "description": "A heavy hammer that can deal significant damage in close combat.",
        "d100_min": 21,
        "d100_max": 22,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 60,
        "fix_cost": 12
    },
    {
        "name": "Throwing Spear ",
        "description": "A spear designed for throwing, effective at medium range and can also be used in melee combat.",
        "d100_min": 23,
        "d100_max": 24,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 66,
        "fix_cost": 14
    },
    {
        "name": "Short Bow",
        "description": "A compact bow that is effective for ranged combat at short to medium distances.",
        "d100_min": 25,
        "d100_max": 26,
        "combat_type": "ranged",
        "one_handed": False,
        "damage_modifier": 0,
        "gold_cost": 67,
        "fix_cost": 14
    },
    {
        "name": "War Pick",
        "description": "A weapon with a pointed head designed for piercing armor and dealing significant damage.",
        "d100_min": 27,
        "d100_max": 28,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 68,
        "fix_cost": 14
    },
    {
        "name": "Short Sword",
        "description": "A versatile blade that is effective for both offense and defense in close combat.",
        "d100_min": 29,
        "d100_max": 30,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 70,
        "fix_cost": 14
    },
    {
        "name": "Scimitar",
        "description": "A curved blade that is effective for slashing attacks in close combat.",
        "d100_min": 31,
        "d100_max": 32,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 70,
        "fix_cost": 14
    },
    {
        "name": "Rapier",
        "description": "A slender, sharply pointed sword that is effective for thrusting attacks in close combat.",
        "d100_min": 33,
        "d100_max": 34,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 75,
        "fix_cost": 15
    },
    {
        "name": "Scythe",
        "description": "A long, curved blade that is effective for sweeping attacks in close combat.",
        "d100_min": 35,
        "d100_max": 36,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 0,
        "gold_cost": 75,
        "fix_cost": 15
    },
    {
        "name": "Mace",
        "description": "A heavy club with a metal head, effective for crushing attacks in close combat.",
        "d100_min": 37,
        "d100_max": 38,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 78,
        "fix_cost": 16
    },
    {
        "name": "Throwing Axe",
        "description": "A small axe designed for throwing, effective at medium range and can also be used in melee combat.",
        "d100_min": 39,
        "d100_max": 40,
        "combat_type": "ranged",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 87,
        "fix_cost": 18
    },
    {
        "name": "Chakram",
        "description": "A circular throwing weapon that is effective at medium range and can also be used in melee combat.",
        "d100_min": 41,
        "d100_max": 42,
        "combat_type": "ranged",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 89,
        "fix_cost": 18
    },
    {
        "name": "Repeating Crossbow",
        "description": "A crossbow that can fire multiple bolts in quick succession, effective for ranged combat at medium distances.",
        "d100_min": 43,
        "d100_max": 44,
        "combat_type": "ranged",
        "one_handed": True,
        "damage_modifier": 0,
        "gold_cost": 94,
        "fix_cost": 19
    },
    {
        "name": "Lance",
        "description": "A long spear designed for mounted combat, effective for charging attacks.",
        "d100_min": 45,
        "d100_max": 46,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 1,
        "gold_cost": 123,
        "fix_cost": 25
    },
    {
        "name": "Spear",
        "description": "A versatile pole weapon that can be used for both thrusting and throwing, effective for medium range combat.",
        "d100_min": 47,
        "d100_max": 48,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 1,
        "gold_cost": 132,
        "fix_cost": 27
    },
    {
        "name": "Maul",
        "description": "A large hammer with a heavy head, effective for crushing attacks in close combat.",
        "d100_min": 49,
        "d100_max": 50,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 1,
        "gold_cost": 134,
        "fix_cost": 27
    },
    {
        "name": "Falchion",
        "description": "A curved sword with a single edge, effective for slashing attacks in close combat.",
        "d100_min": 51,
        "d100_max": 52,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 1,
        "gold_cost": 143,
        "fix_cost": 29
    },
    {
        "name": "Bow",
        "description": "A long-range weapon that is effective for ranged combat at long distances.",
        "d100_min": 53,
        "d100_max": 54,
        "combat_type": "ranged",
        "one_handed": False,
        "damage_modifier": 1,
        "gold_cost": 146,
        "fix_cost": 30
    },
    {
        "name": "Axe",
        "description": "A heavy blade that is effective for chopping attacks in close combat.",
        "d100_min": 55,
        "d100_max": 56,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 1,
        "gold_cost": 165,
        "fix_cost": 33
    },
    {
        "name": "Morning Star",
        "description": "A spiked ball attached to a handle, effective for crushing and piercing attacks in close combat.",
        "d100_min": 57,
        "d100_max": 58,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 1,
        "gold_cost": 167,
        "fix_cost": 34
    },
    {
        "name": "Broadsword",
        "description": "A large, double-edged sword that is effective for powerful slashing attacks in close combat.",
        "d100_min": 59,
        "d100_max": 60,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 1,
        "gold_cost": 178,
        "fix_cost": 36
    },
    {
        "name": "Pernach",
        "description": "A flail-like weapon with a spiked head, effective for crushing attacks in close combat.",
        "d100_min": 61,
        "d100_max": 62,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 1,
        "gold_cost": 178,
        "fix_cost": 36  
    },
    {
        "name": "Military Fork",
        "description": "A pole weapon with multiple prongs, effective for thrusting attacks in close combat.",
        "d100_min": 63,
        "d100_max": 64,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 1,
        "gold_cost": 187,
        "fix_cost": 38
    },
    {
        "name": "Partisan",
        "description": "A pole weapon with a broad, double-edged blade, effective for both thrusting and slashing attacks in close combat.",
        "d100_min": 65,
        "d100_max": 66,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 1,
        "gold_cost": 189,
        "fix_cost": 38  
    },
    {
        "name": "Glaive",
        "description": "A pole weapon with a single-edged blade, effective for both slashing and thrusting attacks in close combat.",
        "d100_min": 67,
        "d100_max": 68,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 1,
        "gold_cost": 190,
        "fix_cost": 38
    },
    {
        "name": "Halberd",
        "description": "A pole weapon with an axe blade and a spike, effective for both slashing and thrusting attacks in close combat.",
        "d100_min": 69,
        "d100_max": 70,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 2,
        "gold_cost": 234,
        "fix_cost": 47
    },
    {
        "name": "Bill",
        "description": "A pole weapon with a hooked blade, effective for both slashing and thrusting attacks in close combat.",
        "d100_min": 71,
        "d100_max": 72,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 2,
        "gold_cost": 236,
        "fix_cost": 48
    },
    {
        "name": "Two-Handed Flail",
        "description": "A large flail with a heavy, spiked head, effective for crushing attacks in close combat.",
        "d100_min": 73,
        "d100_max": 74,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 2,
        "gold_cost": 243,
        "fix_cost": 49
    },
    {
        "name": "Recurve Bow",
        "description": "A bow with curved limbs that provide increased power and range, effective for ranged combat at long distances.",
        "d100_min": 75,
        "d100_max": 76,
        "combat_type": "ranged",
        "one_handed": False,
        "damage_modifier": 2,
        "gold_cost": 256,
        "fix_cost": 52
    },
    {
        "name": "Half Maul",
        "description": "A large hammer with a heavy head, effective for crushing attacks in close combat.",
        "d100_min": 77,
        "d100_max": 78,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 2,
        "gold_cost": 265,
        "fix_cost": 53
    },
    {
        "name": "War Scythe",
        "description": "A long, curved blade mounted on a pole, effective for sweeping attacks in close combat.",
        "d100_min": 79,
        "d100_max": 80,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 2,
        "gold_cost": 266,
        "fix_cost": 54
    },
    {
        "name": "Bardiche",
        "description": "A pole weapon with a long, curved blade, effective for both slashing and chopping attacks in close combat.",
        "d100_min": 81,
        "d100_max": 82,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 2,
        "gold_cost": 267,
        "fix_cost": 54  
    },
    {
        "name": "Long Sword",
        "description": "A versatile blade that is effective for both offense and defense in close combat.",
        "d100_min": 83,
        "d100_max": 84,
        "combat_type": "melee",
        "one_handed": True,
        "damage_modifier": 2,
        "gold_cost": 278,
        "fix_cost": 56
    },
    {
        "name": "Battle Axe",
        "description": "A heavy axe with a large blade, effective for powerful chopping attacks in close combat.",
        "d100_min": 85,
        "d100_max": 86,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 2,
        "gold_cost": 287,
        "fix_cost": 58
    },
    {
        "name": "Claymore",
        "description": "A large, two-handed sword that is effective for powerful slashing attacks in close combat.",
        "d100_min": 87,
        "d100_max": 88,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 2,
        "gold_cost": 290,
        "fix_cost": 58
    },
    {
        "name": "Crossbow",
        "description": "A powerful ranged weapon that is effective for long-range combat, capable of firing bolts with great force and accuracy.",
        "d100_min": 89,
        "d100_max": 90,
        "combat_type": "ranged",
        "one_handed": False,
        "damage_modifier": 2,
        "gold_cost": 298,
        "fix_cost": 60
    },
    {
        "name": "War Hammer",
        "description": "A heavy hammer with a spiked head, effective for crushing attacks in close combat.",
        "d100_min": 91,
        "d100_max": 92,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 3,
        "gold_cost": 367,
        "fix_cost": 74
    },
    {
        "name": "Arbalest",
        "description": "A large crossbow that is effective for long-range combat, capable of firing bolts with great force and accuracy.",
        "d100_min": 93,
        "d100_max": 94,
        "combat_type": "ranged",
        "one_handed": False,
        "damage_modifier": 3,
        "gold_cost": 367,
        "fix_cost": 74
    },
    {
        "name": "Long Bow",
        "description": "A powerful bow that is effective for long-range combat, capable of firing arrows with great force and accuracy.",
        "d100_min": 95,
        "d100_max": 96,
        "combat_type": "ranged",
        "one_handed": False,
        "damage_modifier": 3,
        "gold_cost": 378,
        "fix_cost": 76  
    },
    {
        "name": "Bastard Sword",
        "description": "A versatile sword that can be wielded with one or two hands, effective for both offense and defense in close combat.",
        "d100_min": 97,
        "d100_max": 98,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 3,
        "gold_cost": 378,
        "fix_cost": 76
    },
    {
        "name": "Great Sword",
        "description": "A massive, two-handed sword that is effective for powerful slashing attacks in close combat.",
        "d100_min": 99,
        "d100_max": 99,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 4,
        "gold_cost": 420,
        "fix_cost": 84
    },
    {
        "name": "Mighty Claymore",
        "description": "An enormous, two-handed sword that is effective for devastating slashing attacks in close combat.",
        "d100_min": 100,
        "d100_max": 100,
        "combat_type": "melee",
        "one_handed": False,
        "damage_modifier": 4,
        "gold_cost": 467,
        "fix_cost": 94
    }
]

def seed_weapons():
    db = SessionLocal()
    try:
        if db.query(Weapon).count() == 0:
            db.add_all([Weapon(**entry) for entry in weapons_table])
            db.commit()
    finally:
        db.close()