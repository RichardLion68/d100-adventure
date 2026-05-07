from database import SessionLocal
from models.quests import Quests

quests_table = [
    {
        "quest_name": "Dungeon Training 1",
        "quest_description": "Enter the dungeon and Loot 3 Parts from the Monsters there.",
        "d100_min": 1,
        "d100_max": 2,
        "encounter_modifier": -40,
        "quest_details": [
            {
                "quest_type": "loot", 
                "item_type": ["parts"], 
                "quantity": 3, 
                "success_gold": 50, 
                "failure_gold": "lose_half_gold"
            }
        ]
    },
    {
        "quest_name": "Dungeon Training 2",
        "quest_description": "Enter the dungeon and Loot 3 Weapons from the Monsters there.",
        "d100_min": 3,
        "d100_max": 4,
        "encounter_modifier": -30,
        "quest_details": [
            {
                "quest_type": "loot",
                "item_type": ["weapons"], 
                "quantity": 3, 
                "success_gold": 50, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
        {
        "quest_name": "Dungeon Training 3",
        "quest_description": "Enter the dungeon and Loot 3 Armor from the Monsters there.",
        "d100_min": 5,
        "d100_max": 6,
        "encounter_modifier": -30,
        "quest_details": [
            {
                "quest_type": "loot", 
                "item_type": ["armor"], 
                "quantity": 3, 
                "success_gold": 80, 
                "failure_gold": "lose_half_gold"
                }
            ]
    },
        {
        "quest_name": "Dungeon Training 4",
        "quest_description": "Enter the dungeon and Loot 1 Part, 1 Weapon and 1 Armor from the Monsters there.",
        "d100_min": 7,
        "d100_max": 8,
        "encounter_modifier": -30,
        "quest_details": [
            {
                "quest_type": "loot", 
                "item_type": ["part", "weapons", "armor"], 
                "quantity": 1, 
                "success_gold": 80, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
        {
        "quest_name": "Dungeon Training 5",
        "quest_description": "Enter the dungeon and Collect 2 Treasures from Table TA - Treasures A.",
        "d100_min": 9,
        "d100_max": 10,
        "encounter_modifier": -30,
        "quest_details": [
            {"quest_type": "collect", 
             "item_type": ["treasure_a"], 
             "quantity": 2, 
             "success_gold": 100, 
             "failure_gold": "lose_half_gold"
             }
             ]
    },
        {
        "quest_name": "Trip Through the Dungeon",
        "quest_description": "Enter the dungeon and Explore until 2 Yellow, 2 Green, 2 Red and 2 Blue areas have been added to the Dungeon Sheet.",
        "d100_min": 11,
        "d100_max": 12,
        "encounter_modifier": -20,
        "quest_details": [
            {
                "quest_type": "explore", 
                "area_type": ["yellow", "green", "red", "blue"], 
                "quantity": 2, 
                "success_gold": 150, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
        {
        "quest_name": "Potion Hunt",
        "quest_description": "A young wizard has asked the Adventurer to Collect any 4 potions from within the dungeon to further his research.",
        "d100_min": 13,
        "d100_max": 14,
        "encounter_modifier": -20,
        "quest_details": [
            {"quest_type": "collect", 
             "item_type": ["potions"], 
             "quantity": 4, 
             "success_gold": 180, 
             "failure_gold": "lose_half_gold"
             }
             ]
    },
        {
        "quest_name": "Monster Hunt",
        "quest_description": "Kill any 5 Monsters 34 or higher on Table E - Encounter, they have been terrorising the local townsfolk.",
        "d100_min": 15,
        "d100_max": 16,
        "encounter_modifier": -20,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 5, 
                "min_roll": 34, 
                "success_gold": 300, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
        {
        "quest_name": "Head of the Beast",
        "quest_description": "The villagers need evidence that a beast terrorising them has been killed, Loot 1 Head Part from any Monster.",
        "d100_min": 17,
        "d100_max": 18,
        "encounter_modifier": -20,
        "quest_details": [
            {
                "quest_type": "loot", 
                "item_type": ["head"], 
                "quantity": 1, 
                "success_gold": 300, 
                "failure_gold": "lose_half_gold"}]
    },
        {
        "quest_name": "Amulet of Hope",
        "quest_description": "The 'Amulet of Hope' was taken by two goblins and broken in two, it is now lost deep inside the dungeon and a feeling of hopelessness has engulfed the Kingdom, it is time to bring the two parts together again.",
        "d100_min": 19,
        "d100_max": 20,
        "encounter_modifier": -20,
        "quest_details": [
            {
            "quest_type": "collect", 
            "item_type": ["objective_item"], 
            "quantity": 2, 
            "success_gold": 300, 
            "failure_gold": "lose_half_gold"
            }
        ]
    },
        {
        "quest_name": "Rescue the Villagers",
        "quest_description": "Several Villagers have been taken by a group of terrifying Monsters and are being tortured to death. Kill any 3 Monsters 45 or higher on Table 3 - Encounter.",
        "d100_min": 21,
        "d100_max": 22,
        "encounter_modifier": -20,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 3, 
                "min_roll": 45, 
                "success_gold": 350, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
        {
        "quest_name": "Monster Cull",
        "quest_description": "Kill any 10 Monsters 34 or higher on Table E - Encounter, their numbers have grown too strong.",
        "d100_min": 23,
        "d100_max": 24,
        "encounter_modifier": -20,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 10, 
                "min_roll": 45, 
                "success_gold": 500, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
        {
        "quest_name": "Staff of Light",
        "quest_description": "A young wizard has pinned a notice to the fireplace at the local tavern, she asks for a brave Adventurer to find her an Aztopaz stone so she can finish her Staff of Light.",
        "d100_min": 25,
        "d100_max": 26,
        "encounter_modifier": -15,
        "quest_details": [
            {
                "quest_type": "collect", 
                "item_type": ["objective_item"], 
                "quantity": 1, 
                "success_gold": 400, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
    {
        "quest_name": "Dungeon Research",
        "quest_description": "Enter the dungeon and Explore until 5 Green and 5 Red areas have been added to the Dungeon Sheet.",
        "d100_min": 27,
        "d100_max": 28,
        "encounter_modifier": -10,
        "quest_details": [
            {
                "quest_type": "explore", 
                "area_type": ["green", "red"], 
                "quantity": 5, 
                "success_gold": 200, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
    {
        "quest_name": "Survey Mission",
        "quest_description": "Enter the dungeon and Explore until any 15 areas have been added to the Dungeon Sheet.",
        "d100_min": 29,
        "d100_max": 30,
        "encounter_modifier": -10,
        "quest_details": [
            {
                "quest_type": "explore", 
                "area_type": ["any"], 
                "quantity": 15, 
                "success_gold": 200, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
    {
        "quest_name": "Medicine Hunt",
        "quest_description": "A sickness is spreading throughout the realm, Loot 3 Parts from Monsters 43 or higher on Table E - Encounter.",
        "d100_min": 31,
        "d100_max": 32,
        "encounter_modifier": -5,
        "quest_details": [
            {
                "quest_type": "loot", 
                "item_type": ["parts"], 
                "table": "encounter", 
                "min_roll": 43, 
                "quantity": 3, 
                "success_gold": 200, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
    {
        "quest_name": "Scouting Mission",
        "quest_description": "Enter the dungeon and Explore until 5 Green and 5 Red areas have been added to the Dungeon Sheet.",
        "d100_min": 33,
        "d100_max": 34,
        "encounter_modifier": -5,
        "quest_details": [
            {
                "quest_type": "explore", 
                "area_type": ["any"], 
                "quantity": 20, 
                "success_gold": 300, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
    {
        "quest_name": "Explore Mission",
        "quest_description": "Enter the dungeon and Explore until any 25 areas have been added to the Dungeon Sheet.",
        "d100_min": 35,
        "d100_max": 36,
        "encounter_modifier": -5,
        "quest_details": [
            {
                "quest_type": "explore", 
                "area_type": ["any"], 
                "quantity": 25, 
                "success_gold": 400, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
    {
        "quest_name": "Dungeon Delve",
        "quest_description": "Enter the dungeon and search until a Stairs is found, descend and then Explore until any 10 areas have been added to the Lower Dungeon Sheet (see Table G - Geographic 88-90). Stairs are found when rolling Stairs on Table G - Geographic or when the first Objective Area is found.",
        "d100_min": 37,
        "d100_max": 38,
        "encounter_modifier": -5,
        "quest_details": [
            {
                "quest_type": "explore", 
                "area_type": ["lower_dungeon"], 
                "quantity": 10, 
                "success_gold": 600, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
    {
        "quest_name": "Magic Study",
        "quest_description": "A roaming wizard has asked the Adventurer to Collect a Brew of Finer (or an Objective Item) to further his research.",
        "d100_min": 39,
        "d100_max": 40,
        "encounter_modifier": 0,
        "quest_details": [
            {
            "quest_type": "collect", 
            "item_type": ["objective_item"], 
            "quantity": 1, 
            "success_gold": 600, 
            "failure_gold": "none", 
            "failure_skill": -5
            }
            ]
    },
    {
        "quest_name": "Book of Shadows",
        "quest_description": "The Council of Wizards are asking Adventurers to be on the lookout for the 'Book of Shadows' they have sensed its presence in the area. Enter the dungeon and Collect 1 Objective Item from Table TB or TC.",
        "d100_min": 41,
        "d100_max": 42,
        "encounter_modifier": 0,
        "quest_details": [
            {
                "quest_type": "collect", 
                "item_type": ["objective"], 
                "quantity": 1, 
                "treasure_table": ["treasure_b", "treasure_c"], 
                "success_gold": 200, 
                "failure_gold": "lose_half_gold"
                }
                ]
    },
    {
        "quest_name": "Creatures Amok",
        "quest_description": "Several creatures have been running amok in the Kingdom and have taken up refuge in a disused mine and the King has offered a huge reward for the problem to be brought to an end. Kill any 5 Monsters 50 or higher on Table E - Encounter.",
        "d100_min": 43,
        "d100_max": 44,
        "encounter_modifier": 0,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 5, 
                "min_roll": 50,  
                "success_gold": 800, 
                "failure_skill": -5
                }
                ]
    },
        {
        "quest_name": "Night Terrors",
        "quest_description": "Hallows Night is drawing near and many of the towns in the realm have been reporting a rising number of undead plaguing the streets at night. A handsome reward has been offered to rid these night terrors from the Realm. Kill any 5 Monsters marked with a skull on Table E - Encounter.",
        "d100_min": 45,
        "d100_max": 46,
        "encounter_modifier": 0,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 5, 
                "encounter_marker": "undead",  
                "success_gold": 800, 
                "failure_skill": -5}
                ]
    },
    {
        "quest_name": "Plaque",
        "quest_description": "A plague is spreading throughout the Realm and a renowned healer has come forward announcing he has the cure, it requires a special ingredient. Loot any uncommon Part.",
        "d100_min": 47,
        "d100_max": 48,
        "encounter_modifier": 0,
        "quest_details": 
        [
            {
                "quest_type": "loot", 
                "item_table": ["part"], 
                "quantity": 1, 
                "item_rarity": "uncommon",  
                "success_gold": 800, 
                "failure_skill": -5
            }
        ]
    },
    {
        "quest_name": "The Spider Queen",
        "quest_description": "For months spiders have been accumulating in greater and greater numbers and it is no great surprise when a local stumbles across the lair of a Spider Queen. When the first Objective Area is found, it is the Spider Queen Lair and the Adventurer must Kill Monster 66 on Table E - Encounter. During combat with the Spider Queen all Escape Reaction results are ignored and the Queen has +10 HP.",
        "d100_min": 49,
        "d100_max": 50,
        "encounter_modifier": 0,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 1, 
                "monster_roll_min": 66,  
                "monster_roll_max": 66, 
                "special_rules": ["no_escape", "boss_hp_bonus_10"],
                "success_gold": 800, 
                "success_rep": 1, 
                "failure_skill": -5, 
                "failure_rep": -1
                }
                ]
    },
        {
        "quest_name": "The Barons Wife",
        "quest_description": "A local Baron has offered a fortune for the safe return of his wife, who has been carried off by a group of Giant Apes. When the first Objective Area is found, it is where the apes are holding the Barons wife and the Adventurer must Kill Monster 69-70 on Table E - Encounters. During combat with the Giant Apes all Escape Reaction results are ignored.",
        "d100_min": 51,
        "d100_max": 52,
        "encounter_modifier": 0,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 1, 
                "monster_roll_min": 69, 
                "monster_roll_max": 70,  
                "special_rules": ["no_escape"], 
                "success_gold": 1000, 
                "success_rep": 1, 
                "failure_skill": -5, 
                "failure_rep": -1
                }
                ]
    },
    {
        "quest_name": "Hammer of Antiquity",
        "quest_description": "The Hammer of Antiquity was broken into 3 pieces and hidden deep in a dungeon. Collect 3 Objective Items (Head/Shaft/Grip) and restore the Hammer of Antiquity.",
        "d100_min": 53,
        "d100_max": 54,
        "encounter_modifier": 0,
        "quest_details": [
            {
                "quest_type": "collect", 
                "item_type": ["objective"], 
                "quantity": 3, 
                "success_gold": 1000, 
                "success_rep": 1, 
                "failure_skill": -5, 
                "failure_rep": -1
                }
                ]
    },
    {
        "quest_name": "Saving the Prince",
        "quest_description": "The Kingdom is in turmoil because the Prince and Heir to the throne has been taken hostage by an Evil Demon. When the first Objective Area is found, it is where the Prince is being held captive, and the Adventurer must Kill Monster 78 on Table E - Encounters. During Combat with the Demon all Escape Reaction results are ignored.",
        "d100_min": 55,
        "d100_max": 56,
        "encounter_modifier": 0,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 1, 
                "monster_roll_min": 78, 
                "monster_roll_max": 78,  
                "special_rules": ["no_escape"],
                "success_gold": 1200, 
                "success_rep": 1, 
                "failure_skill": -5, 
                "failure_rep": -1
                }
                ]
    },
    {
        "quest_name": "Missing Locals",
        "quest_description": "For a few weeks villagers have ben going missing and finally a culprit is brought to light. When the first Objective Area is found, it is the Giant Snakes Lair and the Adventurer must Kill Monster 73 on Table E - Encounters. DUring combat with the Giant Snake all Escape Reaction results are ignored and the Giant Snake has +10 HP.",
        "d100_min": 57,
        "d100_max": 58,
        "encounter_modifier": 5,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 1, 
                "monster_roll_min": 73, 
                "monster_roll_max": 73,  
                "special_rules": ["no_escape", "boss_hp_bonus_10"],
                "success_gold": 100, 
                "success_rep": 1, 
                "failure_skill": -10, 
                "failure_rep": -1
                }
                ]
    },
        {
        "quest_name": "Demon Hunters",
        "quest_description": "Several Demon Hunters have gone missing near an old ruin. Kill any 5 Monsters marked with a demon on Table E - Encounter.",
        "d100_min": 59,
        "d100_max": 60,
        "encounter_modifier": 5,
        "quest_details": [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 5, 
                "encounter_marker" : "demon", 
                "success_gold": 1350, 
                "failure_skill": -10
                }
                ]
    },
    {
        "quest_name": "Mystical Materials",
        "quest_description": "A Master Craftsman requires the Adventurer to enter a dungeon and Loot 3 Parts from Monsters that are 58 or higher on Table E - Encounter.",
        "d100_min": 61,
        "d100_max": 62,
        "encounter_modifier": 5,
        "quest_details": [
            {
                "quest_type": "loot", 
                "item_type": ["parts"], 
                "table": "encounter", 
                "monster_roll_min": 58, 
                "monster_roll_max": 100, 
                "quantity": 3, 
                "success_gold": 1400, 
                "failure_skill": -10
                }
                ]
    },
        {
        "quest_name": "Treasure Expedition",
        "quest_description": "A local merchant has asked for a treasure that was stolen by a group of Monsters to be returned to him. Loot any item from Table TA.",
        "d100_min": 63,
        "d100_max": 64,
        "encounter_modifier": 5,
        "quest_details": [
            {
                "quest_type": "loot", 
                "table": "treasure_ta", 
                "quantity": 1, 
                "success_gold": 1500, 
                "failure_skill": -10
                }
                ]
    },
        {
        "quest_name": "Wrongful Ritual",
        "quest_description": "During a festival some naive townsfolk were coerced into performing a ritual they thought would bring in a good harvest, instead it was a ritual to summon a Demon Lord. When the ritual was concluded the Demon ate all the townsfolk and he is now terrorizing the surrounding villages, when the first Objective Area is found the Adventurer encounters the Demon Lords Minion and must Kill Monster 78 on Table E - Encounters. When the second Objective Area is found, the Adventurer has encountered the Demon Lord and must Kill Monster 83 on Table E - Encounter. During combat with either the Demon or its Minion, all Escape Reaction results are ignored and the Demon Lord has +10 HP.",
        "d100_min": 65,
        "d100_max": 66,
        "encounter_modifier": 5,
        "quest_details": [
            {
                "quest_type": "kill", 
                "objective_type": "area", 
                "objective_number": 1, 
                "table": "encounter", 
                "quantity": 1, 
                "monster_roll_min": 78,
                "monster_roll_max": 78,
                "success_gold": 1500,
                "failure_skill": -10,
                "failure_rep": -1,
            },
            {
                "quest_type": "kill",
                "objective_type": "area",
                "objective_number": 2,
                "table": "encounter",
                "quantity": 1,
                "monster_roll_min": 83,
                "monster_roll_max": 83,
                "success_gold": 1500,
                "failure_skill": -10,
                "failure_rep": -1,
            }
        ]
    },
        {
        "quest_name": "Arcane Study",
        "quest_description": "An old wizard has asked the Adventurer to Collect a Potion of Greater (or 2 Objective Items).",
        "d100_min": 67,
        "d100_max": 68,
        "encounter_modifier": 5,
        "quest_details": 
        [
            {
                "quest_type": "collect", 
                "item_type": ["potion_of_greater", "objective_item"], 
                "quantity": 2, 
                "success_gold": 1600, 
                "failure_skill": -10, 
            }
        ]
    },
    {
        "quest_name": "Return of the Crown",
        "quest_description": "During a recent battle a couple of mischievous Monsters knocked the King's crown from his head and ran to the nearest dungeon. The King needs the crown back to avoid embarassment. When the first Objetive Area is found the Adventurer encounters the Monsters, roll on table E - Encounters twice and Kill them one after the other. During combat with either Monster, all Escape Reactions results are ignored and both Monsters have +10 HP.",
        "d100_min": 69,
        "d100_max": 70,
        "encounter_modifier": 10,
        "quest_details": 
        [
            {
                "quest_type": "kill", 
                "objective_type": "area",
                "objective_number": 1,
                "table": "encounter",
                "roll_number": 2,
                "special_rules": ["no_escape", "boss_hp_bonus_10"],
                "success_gold": 1000, 
                "success_rep": 1,
                "failure_rep": -1,
                "failure_str": -1,
                }]
    },
    {
        "quest_name": "Mystic Study",
        "quest_description": "A Mage from the Council of Wizards has asked the Adventurer to Collect a Elixir of Superior (or 3 Objective Items).",
        "d100_min": 71,
        "d100_max": 72,
        "encounter_modifier": 10,
        "quest_details": 
        [
            {
                "quest_type": "collect", 
                "item_type": ["elixir_of_superior_1", "objective_items_3"], 
                "success_gold": 2000, 
                "failure_int": -1
            }
        ]
    },
    {
        "quest_name": "Wizards Ingredients",
        "quest_description": "A Legendary Wizard requires the Adventurer to Loot 2 Parts from Monsters that are 66 or higher on Table E - Encounter.",
        "d100_min": 73,
        "d100_max": 74,
        "encounter_modifier": 10,
        "quest_details": 
        [
            {
                "quest_type": "loot", 
                "item_type": ["parts"], 
                "table": "encounter", 
                "quantity": 2,
                "min_roll": 66, 
                "success_gold": 2200, 
                "failure_int": -1
            }
        ]
    },
    {
        "quest_name": "Master Monster",
        "quest_description": "A Master Monster has been encouraging lesser Monsters to the area. Kill 1 Monster that is 85 or higher on Table E - Encounters.",
        "d100_min": 75,
        "d100_max": 76,
        "encounter_modifier": 10,
        "quest_details": 
        [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 1, 
                "min_roll": 85,
                "success_gold": 2500, 
                "failure_dex": -1
            }
        ]
    },
    {
        "quest_name": "Antiquity of Power",
        "quest_description": "Lost for centuries, the whereabouts of the 'Antiquity of Power' has finally been uncovered, and it is now a race to the prize. Collect any Legendary Item.",
        "d100_min": 77,
        "d100_max": 78,
        "encounter_modifier": 10,
        "quest_details": 
        [
            {
                "quest_type": "collect", 
                "item_type": ["legendary"], 
                "quantity": 1, 
                "success_gold": 2800, 
                "success_rep": 1,
                "failure_rep": -1,
                "failure_str": -1
            }
        ]
    },
    {
        "quest_name": "Relic Expedition",
        "quest_description": "A nobleman from one of the 5 distinguished houses, has put up a handsome reward for the safe recovery of an heirloom that has been lost to the family for over 3 generations. A distant relative perished in a dungeon with the item and now he would like it back. Successfully Loot any item from Table TB - Treasure B",
        "d100_min": 79,
        "d100_max": 80,
        "encounter_modifier": 10,
        "quest_details": 
        [
            {
                "quest_type": "loot", 
                "treasure_table": ["treasure_b"], 
                "quantity": 1, 
                "success_gold": 2800, 
                "failure_rep": -1,
                "failure_int": -1
            }
        ]
    },
    {
        "quest_name": "The Lich Lord King",
        "quest_description": "Many years ago a noble King was laid to rest and the realm mourned a great loss. A Wizard secured a tomb casting a powerful curse to ensure it would never be opened. Many years passed and the curse was long forgotten, until a carefree tomb robber broke into the tomb, the curse worked its magic and the King rose again, but not in the land of the living, but as a Lich Lord, this vile creature must be returned to its grave. When the second Objective Area is found, it will be the lair of the Lich King and the Adventurer must Kill Monster 89 on Table E - Encounter. During combat all Escape Reaction results are ignored and the Lich Lord has +10 HP.",
        "d100_min": 81,
        "d100_max": 82,
        "encounter_modifier": 10,
        "quest_details": 
        [
            {
                "quest_type": "kill", 
                "objective_type": "area", 
                "objective_number": 2,
                "table": "encounter",
                "special_rules": ["no_escape", "boss_hp_bonus_10"],
                "quantity": 1, 
                "monster_roll_min": 89,
                "monster_roll_max": 89,
                "success_gold": 2800,
                "success_rep": 1, 
                "failure_rep": -1, 
                "failure_int": -1
             }
        ]
    },
    {
        "quest_name": "Ring of Power",
        "quest_description": "Lost for over a century, the fabled Ring of Power would make a great addition to the Adventurer's gear. Collect any Legendary ring.",
        "d100_min": 85,
        "d100_max": 86,
        "encounter_modifier": 10,
        "quest_details": 
        [
            {
                "quest_type": "collect", 
                "item_type": ["legendary_ring"], 
                "quantity": 1, 
                "success_gold": 3000,
                "success_rep": 1, 
                "failure_dex": -1,
                "failure_rep": -1
            }
        ]
    },
    {
        "quest_name": "Talisman of Power",
        "quest_description": "The Talisman was recently lost in a dungeon not far away and now the race is on to recover the treasure. Collect any Legendary Necklace.",
        "d100_min": 87,
        "d100_max": 88,
        "encounter_modifier": 10,
        "quest_details": 
        [
            {
                "quest_type": "collect", 
                "item_type": ["legendary_necklace"], 
                "quantity": 1, 
                "success_gold": 3000,
                "success_rep": 1, 
                "failure_str": -1,
                "failure_rep": -1
             }
        ]
    },
        {
        "quest_name": "Monster Ate My Mum!",
        "quest_description": "A Monster has been rampaging through the realm and has been eating the inhabitants. When the second Objective Area is found it will be the Monster lair, roll 1d10+90 (do not add Enc. Mod) on Table E - Encounter and Kill the Monster. During combat all Escape Reaction results are ignored.",
        "d100_min": 89,
        "d100_max": 90,
        "encounter_modifier": 15,
        "quest_details": 
        [
            {
                "quest_type": "kill", 
                "objective_type": "area", 
                "objective_number": 2,
                "table": "encounter", 
                "roll_modifier": "90_plus_d10",
                "quantity": 1, 
                "special_rules": ["no_escape"],
                "success_gold": 2500, 
                "failure_dex": -2
            }
        ]
    },
        {
        "quest_name": "A New Spell",
        "quest_description": "A powerful Wizard is seeking a reagent for a new resurrection spell and needs a special part from a Monster, Loot any 1 Part from a Monster that is 83 or higher on Table E - Encounter. All Monsters 83 or higher on Table E - Encounter will not escape combat, and all Escape Reactions results are ignored when facing them.",
        "d100_min": 91,
        "d100_max": 92,
        "encounter_modifier": 15,
        "quest_details": 
        [
            {
                "quest_type": "loot", 
                "item_table": "part", 
                "quantity": 1, 
                "table": "encounter",
                "monster_roll_min": 83,
                "special_rules": ["no_escape"],  
                "success_gold": 3400,
                "success_rep": 1, 
                "failure_rep": -1,
                "failure_int": -2
            }
        ]
    },
        {
        "quest_name": "Kingmaker",
        "quest_description": "The legendary weapon 'Kingmaker', once held by the first King of men at the battle of Evermote, is rumored to be in the hands of a foul Monster lurking in a dungeon not far from the old battlefield. Collect any Legendary Weapon.",
        "d100_min": 93,
        "d100_max": 94,
        "encounter_modifier": 15,
        "quest_details": 
        [
            {
                "quest_type": "collect", 
                "item_type": ["legendary_weapon"], 
                "quantity": 1, 
                "success_gold": 3400, 
                "success_rep": 1, 
                "failure_str": -2, 
                "failure_rep": -1
            }
        ]
    },
        {
        "quest_name": "Antiquity Expedition",
        "quest_description": "An ancient artifact dating back to a time before kings is rumored to lay somewhere inside a trap infested dungeon. Each time a Green area is round, roll 1d10, if the result is 1-5 the area contains a trap and the player rolls 1d10 on Table G - Geographic, or if the result is 6-10 the player rolls normally on the Table G - Geographic. Collect any item 83 or higher on Table TC - Treasure.",
        "d100_min": 95,
        "d100_max": 96,
        "encounter_modifier": 15,
        "quest_details": 
        [
            {
                "quest_type": "collect", 
                "item_table": "treasure_c", 
                "quantity": 1, 
                "min_roll": 83, 
                "success_gold": 3800, 
                "special_rules": ["geographic_green", "below_5_trap", "above_6_normal"],
                "failure_int": -3
            }
        ]
    },
    {
        "quest_name": "Defeat the Dragon",
        "quest_description": "A mighty Dragon has been terrorising the Kingdom. Kill any Monster that is 94 or higher on Table E - Encounter. All Monsters 94 or higher on Table E - Encounter will not escape combat, and all Escape Reactions are ignored when facing them.",
        "d100_min": 97,
        "d100_max": 98,
        "encounter_modifier": 20,
        "quest_details": 
        [
            {
                "quest_type": "kill", 
                "table": "encounter", 
                "quantity": 1, 
                "monster_roll_min": 94,
                "special_rules": ["no_escape"],
                "success_gold": 4500, 
                "success_rep": 1, 
                "failure_skill": -5, 
                "failure_rep": -1,
                "failure_str": -3
            }
        ]
    },
    {
        "quest_name": "Spriritmend",
        "quest_description": "The legendary armor 'Spiritmend' worn by the Elven Prince 'Glandoran' was torn from his body after receiving the death blow from the Dwarven King 'Kanrad', it ended a brutal and devastating war which had lasted hundreds of years. Collect any Legendary Armor.",
        "d100_min": 99,
        "d100_max": 100,
        "encounter_modifier": 20,
        "quest_details": 
        [
            {
                "quest_type": "collect", 
                "item_type": ["legendary_armor"], 
                "quantity": 1, 
                "success_gold": 5000,
                "success_rep": 1, 
                "failure_dex": -3, 
                "failure_rep": -1
            }
        ]
    }
]

def seed_quests():
    db = SessionLocal()
    try:
        if db.query(Quests).count() == 0:
            db.add_all([Quests(**entry) for entry in quests_table])
            db.commit()
    finally:
        db.close()