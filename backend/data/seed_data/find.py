from database import SessionLocal
from models.find import Find

find_table = [
    {
        "time_modifier": 2,
        "d100_min": 1,
        "d100_max": 5,
        "details": "The Adventurer moves away some junk and hears a click, a trap is triggered, roll 1d10 on Table G - Geographic",
        "detail_effects": [{"roll_table": "geographic"}]
    },
    {
        "time_modifier": 2,
        "d100_min": 6,
        "d100_max": 10,
        "details": "A Monster is hiding and jumps out from the shadows to attack the Adventurer, roll on Table E - Encounter, the Monster has (Surprise)",
        "detail_effects": [{"roll_table": "encounter", "surprise": "yes"}]
    },
    {
        "time_modifier": 2,
        "d100_min": 11,
        "d100_max": 15,
        "details": "Moving through some of the rubbish strewn about the floor a small snake lashes out and bites the Adventurer's hand injecting its venom into a vein, shade in two pips on the Poison Track.",
        "detail_effects": [{"poison_tracks": 2}]
    },
    {
        "time_modifier": 1,
        "d100_min": 16,
        "d100_max": 20,
        "details": "Searching through some of the larger heaps of debris, the Adventurer abuptly stops, realising the pile is made up of diseased and rotting corpses, shade in 2 pips on the Disease Track.",
        "detail_effects": [{"disease_tracks": 2}]
    },
    {
        "time_modifier": 1,
        "d100_min": 21,
        "d100_max": 25,
        "details": "Whilst searching around, a piece of equipment gets caught in a crevice of the dungeon wall, the Adventurer carefully prises it free, but it has suffered some damage, roll 1d10 for location until an item is rolled and shade in 1 pip on its Damage Track.",
        "detail_effects": [{"roll_table": "items", "damage_tracks": 1}]
    },
    {
        "time_modifier": 1,
        "d100_min": 26,
        "d100_max": 30,
        "details": "Climbing over some fallen rocks the Adventurer accidentally stumbles and falls landing on their side, make a Belt check.",
        "detail_effects": [{"belt_check": 1}]
    },
    {
        "time_modifier": 1,
        "d100_min": 31,
        "d100_max": 35, 
        "details": "Searching for some considerable time the Adventurer finds nothing of any real value.",
        "detail_effects": [{"roll_table": "none"}]
    },
    {
        "time_modifier": 1,
        "d100_min": 36,
        "d100_max": 40,
        "details": "After a lot of digging through little more than junk, the Adventurer eventfully wipes away the dirt to reveal something of value, roll on Table I - Items.",
        "detail_effects": [{"roll_table": "items"}]
    },
    {
        "time_modifier": 1,
        "d100_min": 41,
        "d100_max": 45,
        "details": "This area is dank and found smelling, which is no surprise when a Tomb if found hidden behind some fallen rocks, the tomb can be opened (optional) by rolling 1d10 and adding +1 to the Time Track, add Tomb F41 to the Dungeon Sheet and mark it with a check if you decide to open it.",
        "detail_effects": [{"tomb_check": "yes", "time_tracks": 1}]
    },
    {
        "time_modifier": 1,
        "d100_min": 46,
        "d100_max": 50,
        "details": "Hidden and wedged in part of the dungeon wall is a Magic Scroll (200GP), roll once on Table S - Spells, add Scroll of before the Spell's name and add it to the Adventure Sheet.",
        "detail_effects": [{"magic_scroll": 200, "roll_table": "spells"}]
    },
    {
        "time_modifier": 1,
        "d100_min": 51,
        "d100_max": 55,
        "details": "Something catches the eye and the Adventurer finds something useful, roll on Table N - Needed.",
        "detail_effects": [{"roll_table": "needed"}]
    },
    {
        "time_modifier": 1,
        "d100_min": 56,
        "d100_max": 60,
        "details": "Moving away some rubble a weapon is revealed, roll on Table W - Weapons.",
        "detail_effects": [{"roll_table": "weapons"}]
    },
    {
        "time_modifier": 1,
        "d100_min": 61,
        "d100_max": 65,
        "details": "Searching some junk a torn page from a spell book is found, it is a little crumbled but the spell is still intact, roll on Table S - Spells and add the result to the spell book.",
        "detail_effects": [{"roll_table": "spells"}]
    },
    {
        "time_modifier": 1,
        "d100_min": 66,
        "d100_max": 70,
        "details": "Behind a badly hung curtain a small lever is found, after it is pulled a far off rumble can be heard, shade 1 pip on the Lever Track.",
        "detail_effects": [{"lever_track": 1}]
    },
    {
        "time_modifier": 0,
        "d100_min": 71,
        "d100_max": 75,
        "details": "Shifting through some debris a piece of armor is revealed, roll on Table A - Armor + 15",
        "detail_effects": [{"roll_table": "armor", "modifier": 15}]
    },
    {
        "time_modifier": 0,
        "d100_min": 76,
        "d100_max": 80,
        "details": "The Adventurer has found a Secret Tunnel, add the tunnel to the Dungeon Sheet by making a thin exit through one of the rock faces from the Adventurers current Area, to the middle section of an adjacent Mapped or Unmapped area and mark the tunnel with an S, movement between the two Areas is now permitted.",
        "detail_effects": [{"secret_tunnel": 1}]
    },
    {
        "time_modifier": 0,
        "d100_min": 81,
        "d100_max": 85,
        "details": "This part of the dungeon was once a library, most of the books are missing now but a quick scan reveals a Spell Book with two spells written inside, roll twice on Table S - Spells and add the results to the Spell Book.",
        "detail_effects": [{"roll_table": "spells", "count": 2}]
    },
    {
        "time_modifier": 0,
        "d100_min": 86,
        "d100_max": 90,
        "details": "Behind a broken cupboard a hole is found carved into the dungeon wall, peering inside the Adventurer finds a treasure, roll on Table TA - Treasure A.",
        "detail_effects": [{"roll_table": "treasure_a"}]
    },
    {
        "time_modifier": 0,
        "d100_min": 91,
        "d100_max": 95,
        "details": "Moving a large mouldy carpet from part of the dungeon floor, the Adventurer finds it was covering a recessed panel, prising it away reveals a treasure laying in a roughly carved out hollow, roll on Table TB - Treasure B-15.",
        "detail_effects": [{"roll_table": "treasure_b", "modifier": -15}]
    },
    {
        "time_modifier": 0,
        "d100_min": 96,
        "d100_max": 100,
        "details": "Shifting through the rubbish strewn about the floor the Adventurer is startled to find a skeleton, it has been a good source of nourishment for the small insects and rats that inhabit the dungeon, a quick search reveals the poor chap had very little at the time of his death, that is all apart from this magnificent treasure, roll on Table TC - Treasure C-15.",
        "detail_effects": [{"roll_table": "treasure_c", "modifier": -15}]
    }
]

def seed_finds():
    db = SessionLocal()
    try:
        if db.query(Find).count() == 0:
            db.add_all([Find(**entry) for entry in find_table])
            db.commit()
    finally:
        db.close()