from database import SessionLocal
from models.geographic import Geographic

geographic_table = [
    {
        "name": "Giant Ball Trap",
        "d100_min": 1,
        "d100_max": 1,
        "details": "Part of the dungeon wall has been rigged to drop down into the floor and release a huge stone ball that will roll itself towards anyone entering the area and crush them. Test Ball Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "ball", 
                        "check_required": "dexterity", 
                        "check_modifier": -5, 
                        "success_effect": "avoid", 
                        "failure_effect": "belt_check, hp_loss_6", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Poisonous Gas Trap",
        "d100_min": 2,
        "d100_max": 2,
        "details": "A vapour of green poisonous gas has been set to billow out from hidden slots in the dungeon floor. Test Gas Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "gas", 
                        "check_required": "dexterity", 
                        "check_modifier": 0, 
                        "success_effect": "avoid", 
                        "failure_effect": "hp_loss_3, time_track", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Pendulum Trap",
        "d100_min": 3,
        "d100_max": 3,
        "details": "Several large axes have been suspended above and rigged to swing out from hidden slots in the dungeon wall. Test Pendulum trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "pendulum", 
                        "check_required": "dexterity", 
                        "check_modifier": -10, 
                        "success_effect": "avoid", 
                        "failure_effect": "hp_loss_4", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Snake Pit Trap",
        "d100_min": 4,
        "d100_max": 4,
        "details": "Part of the dungeon floor has been rigged to fall away, dropping anyone foolish enough into a deep pit where a giant snake waits for his next meal. Test Snake Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "snake", 
                        "check_required": "dexterity", 
                        "check_modifier": 0, 
                        "success_effect": "avoid", 
                        "failure_effect": "belt_check, hp_loss_2, time_track, encounter_table_roll_73", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Spiked Pit Trap",
        "d100_min": 5,
        "d100_max": 5,
        "details": "Part of the dungeon floor has been rigged to fall away, dropping anyone foolish enough into a deep pit filled with deadly spikes. Test Spiked Pit Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "spiked_pit", 
                        "check_required": "dexterity", 
                        "check_modifier": -5, 
                        "success_effect": "avoid", 
                        "failure_effect": "belt_check, hp_loss_2, spikes, time_track", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Pit Trap",
        "d100_min": 6,
        "d100_max": 6,
        "details": "Part of the dungeon floor has been rigged to fall away, dropping anyone foolish enough into a deep pit. Test Pit Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "pit", 
                        "check_required": "dexterity", 
                        "check_modifier": -5, 
                        "success_effect": "avoid", 
                        "failure_effect": "belt_check, hp_loss_2, time_track", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Cave In Trap",
        "d100_min": 7,
        "d100_max": 7,
        "details": "Part of the ceiling has been rigged to collapse, dropping debris on anyone unfortunate enough to be in the area. Test Cave In Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "cave_in", 
                        "check_required": "dexterity", 
                        "check_modifier": -10, 
                        "success_effect": "avoid", 
                        "failure_effect": "belt_check, hp_loss_2, time_track", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Spear Trap",
        "d100_min": 8,
        "d100_max": 8,
        "details": "Spears have been set to shoot out from hidden holds in the dungeon wall. Test Spear Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "spear", 
                        "check_required": "dexterity", 
                        "check_modifier": -15, 
                        "success_effect": "avoid", 
                        "failure_effect": "hp_loss_2", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Fire Trap",
        "d100_min": 9,
        "d100_max": 9,
        "details": "A short burst of scorching hot flame has been set to shoot from hidden slots in the dungeon wall. Test Fire Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "fire", 
                        "check_required": "dexterity", 
                        "check_modifier": -5, 
                        "success_effect": "avoid", 
                        "failure_effect": "hp_loss_1", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Crossfire Trap",
        "d100_min": 10,
        "d100_max": 10,
        "details": "Arrows have been set to shoot from hidden slots in the dungeon wall. Test Crossfire Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "crossfire", 
                        "check_required": "dexterity", 
                        "check_modifier": 0, 
                        "success_effect": "avoid", 
                        "failure_effect": "hp_loss_1", 
                        "skills_affected": ["traps", "aware", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Cage Trap",
        "d100_min": 11,
        "d100_max": 11,
        "details": "A huge cage, hidden from view, has been suspended from the ceiling high above and will drop down over anyone walking by. Test Cage Trap the first time the Adventurer enters the Area.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "cage", 
                        "check_required": "dexterity", 
                        "check_modifier": -10, 
                        "success_effect": "avoid", 
                        "failure_effect": "trapped, lift_cage", 
                        "skills_affected": ["traps", "aware"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Barrels",
        "d100_min": 12,
        "d100_max": 15,
        "details": "The area contains a number of barrels that the Adventurer can spend some time opening (optional), roll 1d10 on the table, and add +1 to the time track. Add 'Barrels G12' to the Dungeon Sheet and mark with a check if you decide to open them.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "barrels", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Spiders Web",
        "d100_min": 16,
        "d100_max": 16,
        "details": "The Area is covered by thick sticky strands of a Giant Spider's Web, it makes movement through the Area time consuming and difficult. Add 'Spiders Webs G16' on the Dungeon sheet and add +1 to the time track each time the Adventurer enters this Area. Casting a successful Fire Blast or Fire Ball spell in the Area will destroy the webs and you can remove them from the map.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "spiders_web", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Moss",
        "d100_min": 17,
        "d100_max": 17,
        "details": "The dungeon floor is completely covered in damp spongy moss. Roll 1d10 on the table for impact.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "moss", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Rope Bridge",
        "d100_min": 18,
        "d100_max": 18,
        "details": "A huge area of the dungeon floor has at one time collapsed leaving behind a deep void running from the top right hand corner to the bottom left hand corner of this Area. At some time someone or something has erected a crude rope bridge across the void, it looks rickety and unstable but it is the only way to cross. Add 'Rope Bridge G18' to the Dungeon Sheet. Each time the Adventurer wishes to use an exit on the opposite side of the gorge to the one they have entered from, make a Cross Bridge test.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "cross_bridge", 
                        "check_required": "dexterity", 
                        "check_modifier": -5, 
                        "success_effect": "avoid", 
                        "failure_effect": "falls, hp_loss_10", 
                        "skills_affected": ["agility", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Trapped Chest",
        "d100_min": 19,
        "d100_max": 22,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. The Adventurer may try and open the chest (optional) by making a Trapped Chest test. Add 'Trapped Chest G19-22' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "trapped_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": -20, 
                        "success_effect": "treasure_c_10", 
                        "failure_effect": "time_track, hp_loss_5", 
                        "skills_affected": ["traps", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Lever",
        "d100_min": 23,
        "d100_max": 24,
        "details": "In a secluded part of the dungeon the Adventurer finds a lever protruding from the wall. The lever can be pulled (optional) by rolling 1d10 and checking table. Add 'Lever G23' to the Dungeon Sheet and mark it with a check if the lever is pulled.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "lever", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Lava",
        "d100_min": 25,
        "d100_max": 25,
        "details": "Pools of glowing hot lava gurgle and bubble all around, every few seconds pieces of rock explode into fragments sending hot lava in all directions. Add 'Lava G25' to the Dungeon Sheet. Each time the Adventurer leaves this area test LAVA PATH in order to find a safe way to exit.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "lava", 
                        "check_required": "dexterity", 
                        "check_modifier": -10, 
                        "success_effect": "hp_loss_1", 
                        "failure_effect": "hp_loss_3", 
                        "skills_affected": ["agility", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Locked Chest",
        "d100_min": 26,
        "d100_max": 29,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. Roll 1d10 equal to or less than the number of keys shaded on the Key Track to open the chest, if the chest is opened roll on Table TC for what is found inside and remove 1 key from the Key Track. Otherwise, its lock will need to be picked by making a Locked Chest test. Add 'Locked Chest G26' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened and as long as they have a pick.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "locked_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": -20, 
                        "success_effect": "table_tc", 
                        "failure_effect": "pick_1, time_track", 
                        "skills_affected": ["locks", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Rope Bridge",
        "d100_min": 30,
        "d100_max": 30,
        "details": "A huge area of the dungeon floor has at one time collapsed leaving behind a deep void running from the top left hand corner to the bottom right hand corner of this Area. At some time someone or something has erected a crude rope bridge across the void, it looks rickety and unstable but it is the only way to cross. Add 'Rope Bridge G30' to the Dungeon Sheet. Each time the Adventurer wishes to use an exit on the opposite side of the gorge to the one they have entered from, make a Cross Bridge test.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "cross_bridge", 
                        "check_required": "dexterity", 
                        "check_modifier": -5, 
                        "success_effect": "avoid", 
                        "failure_effect": "falls, hp_loss_10", 
                        "skills_affected": ["agility", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Bottomless Pit",
        "d100_min": 31,
        "d100_max": 31,
        "details": "A deep pit probably once a mine shaft blocks the way to all other exits, the pit seems to go on forever, which suggests it's a waste of time trying to descend. Add 'Bottomless Pit G31' to the Dungeon Sheet. The only way to leave this area other than the way the Adventurer came is to make a Jump Pit test.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "jump_pit", 
                        "check_required": "dexterity", 
                        "check_modifier": -10, 
                        "success_effect": "avoid", 
                        "failure_effect": "death, lose_all_hp", 
                        "skills_affected": ["agility", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Cave In",
        "d100_min": 32,
        "d100_max": 32,
        "details": "The entire ceiling begins to cave in, luckily the Adventurer manages to find a spot that is protected from the falling rock and waits it out, as the dust settles it is clear the entire area is buried in rock and all the exits are blocked. After some considerable time the Adventurer manages to retrace their steps and returns to the Area they were last in. Add +3 time tracks and mark on the Dungeon Map 'Cave In G32'. For the rest of the game this Area is out of bounds.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "cave_in", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Barrels",
        "d100_min": 33,
        "d100_max": 35,
        "details": "The area contains a number of barrels that the Adventurer can spend some time opening (optional), roll 1d10 on the table, and add +1 to the time track. Add 'Barrels G33' to the Dungeon Sheet and mark with a check if you decide to open them.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "barrels", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Lever",
        "d100_min": 36,
        "d100_max": 40,
        "details": "In a secluded part of the dungeon the Adventurer finds a lever protruding from the wall. The lever can be pulled (optional) by rolling 1d10 and checking table. Add 'Lever G36' to the Dungeon Sheet and mark it with a check if the lever is pulled.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "lever", 
                    }
                ]
            }
        ]
    },
    {
        "name": "River",
        "d100_min": 41,
        "d100_max": 41,
        "details": "A fast flowing river is running from the top left hand corner to the bottom right hand corner of this Area and will need to be crossed to proceed through any exits on the other side. Draw the river on the Dungeon Sheet and add 'River G41'. Each time the Adventurer wishes to use an exit on the other side of the River, they must make a successful Swim River test.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "swim_river", 
                        "check_required": "strength", 
                        "check_modifier": -10, 
                        "success_effect": "avoid", 
                        "failure_effect": "time_track, hp_loss_2", 
                        "skills_affected": ["strong"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Trapped Chest",
        "d100_min": 42,
        "d100_max": 42,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. The Adventurer may try and open the chest (optional) by making a Trapped Chest test. Add 'Trapped Chest G42' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "trapped_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": -15, 
                        "success_effect": "treasure_tb_10", 
                        "failure_effect": "time_track, hp_loss_4", 
                        "skills_affected": ["traps", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Locked Chest",
        "d100_min": 43,
        "d100_max": 43,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. Roll 1d10 equal to or less than the number of keys shaded on the Key Track to open the chest, if the chest is opened roll on Table TB for what is found inside and remove 1 key from the Key Track. Otherwise, its lock will need to be picked by making a Locked Chest test. Add 'Locked Chest G43' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened and as long as they have a pick.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "locked_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": -15, 
                        "success_effect": "table_tb", 
                        "failure_effect": "pick_1, time_track", 
                        "skills_affected": ["locks", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "River",
        "d100_min": 44,
        "d100_max": 44,
        "details": "A fast flowing river is running from the top right hand corner to the bottom left hand corner of this Area and will need to be crossed to proceed through any exits on the other side. Draw the river on the Dungeon Sheet and add 'River G44'. Each time the Adventurer wishes to use an exit on the other side of the River, they must make a successful Swim River test.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "swim_river", 
                        "check_required": "strength", 
                        "check_modifier": -10, 
                        "success_effect": "avoid", 
                        "failure_effect": "time_track, hp_loss_2", 
                        "skills_affected": ["strong"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Trapped Chest",
        "d100_min": 45,
        "d100_max": 48,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. The Adventurer may try and open the chest (optional) by making a Trapped Chest test. Add 'Trapped Chest G45' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "trapped_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": -10, 
                        "success_effect": "treasure_ta_10", 
                        "failure_effect": "time_track, hp_loss_3", 
                        "skills_affected": ["traps", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Portcullis",
        "d100_min": 49,
        "d100_max": 49,
        "details": "A large iron portcullis blocks the way across the entrance to this Area of the dungeon, it will need to be lifted and wedged open, or the Adventurer will be forced to return to the area they were last in. Draw a portcullis across the entrance to the Area on the Dungeon Sheet and mark it with 'Portcullis G49'. The Adventurer cannot proceed into the new Area until the Portcullis has been marked with a check. The Adventurer may attempt to list the portcullis as many times as they wish until it is lifted or they give up trying.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "portcullis", 
                        "check_required": "strength", 
                        "check_modifier": -15, 
                        "success_effect": "lifted", 
                        "failure_effect": "time_track, hp_loss_1", 
                        "skills_affected": ["strong"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Barrels",
        "d100_min": 50,
        "d100_max": 50,
        "details": "The area contains a number of barrels that the Adventurer can spend some time opening (optional), roll 1d10 on the table, and add +1 to the time track. Add 'Barrels G50' to the Dungeon Sheet and mark with a check if you decide to open them.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "barrels", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Boulder",
        "d100_min": 51,
        "d100_max": 51,
        "details": "A huge boulder blocks the way through this part of the dungeon and will need to be movedor the Adventurer will be forced to return to the area they were last in. Draw a boulder across the entrance to the Area on the Dungeon Sheet and mark it with 'Boulder G51'. The Adventurer cannot proceed into the new Area until the Boulder has been marked with a check. The Adventurer may attempt to move the boulder as many times as they wish until it is moved or they give up trying.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "boulder", 
                        "check_required": "strength", 
                        "check_modifier": -10, 
                        "success_effect": "moved", 
                        "failure_effect": "time_track, hp_loss_1", 
                        "skills_affected": ["strong"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Lever",
        "d100_min": 52,
        "d100_max": 53,
        "details": "In a secluded part of the dungeon the Adventurer finds a lever protruding from the wall. The lever can be pulled (optional) by rolling 1d10 and checking table. Add 'Lever G52' to the Dungeon Sheet and mark it with a check if the lever is pulled.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "lever", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Crypt",
        "d100_min": 54,
        "d100_max": 54,
        "details": "The area is dank and foul smelling, all around are tombs which have been disturbed and still hold remains of the dead. One sarcophagus catches the eye as it is still intact and the Adventurer can spend some time opening it (optional) by rolling 1d10 on the table and adding +1 to the time track. Add 'Tombs G54' to the Dungeon Sheet and mark it with a check if the sarcophagus is opened.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "crypt", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Locked Chest",
        "d100_min": 55,
        "d100_max": 58,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. Roll 1d10 equal to or less than the number of keys shaded on the Key Track to open the chest, if the chest is opened roll on Table TB for what is found inside and remove 1 key from the Key Track. Otherwise, its lock will need to be picked by making a Locked Chest test. Add 'Locked Chest G55' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened and as long as they have a pick.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "locked_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": -10, 
                        "success_effect": "table_ta", 
                        "failure_effect": "pick_1, time_track", 
                        "skills_affected": ["locks", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Chasm",
        "d100_min": 59,
        "d100_max": 59,
        "details": "A vast chasm crosses from the top left hand corner to the bottom right hand corner of this Area, it is so vast and deep it cannot be crossed and exits on the opposite side of the chasm cannot be used. Draw the chasm on the Dungeon Sheet and add 'Chasm G59'.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "chasm", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Carved Circle",
        "d100_min": 60,
        "d100_max": 62,
        "details": "A large circle has been carved into the dungeon floor. Add 'Carved Circle G60' to the Dungeon Sheet. ",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "carved_circle", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Forge",
        "d100_min": 63,
        "d100_max": 64,
        "details": "This part of the dungeon was once used as a forge and workshop, everything is a little rusty now but some of the weapons and armor that are left may be of some use. Add 'Forge G63' to the Dungeon Sheet and then roll once on Table A and once on Table W and then mark with a check.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "forge", 
                    }
                ]
            }
        ]
    },
{
        "name": "Chasm",
        "d100_min": 65,
        "d100_max": 65,
        "details": "A vast chasm crosses from the top right hand corner to the bottom left hand corner of this Area, it is so vast and deep it cannot be crossed and exits on the opposite side of the chasm cannot be used. Draw the chasm on the Dungeon Sheet and add 'Chasm G65'.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "chasm", 
                    }
                ]
            }
        ]
    },
{
        "name": "Fountain",
        "d100_min": 66,
        "d100_max": 69,
        "details": "A strange colored glowing liquid pours from holds in the walls and flows to a central fountain, and a wooden cup resting on a platform nearby invites all to sample its delights. Add 'Fountain G66' to the Dungeon Sheet and if the Adventurer has a drink (optional), roll 1d10 on the table and then mark the Fountain with a check.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "fountain", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Tree",
        "d100_min": 70,
        "d100_max": 70,
        "details": "Rooted in the center of the dungeon floor is an enormous tree with long spreading branches and bring green leaves. Beautiful white flowers grow from most branches and they project a soft yellow glow that pulsates as the Adventurer moves close to them. Add 'Tree G70' to the Dungeon Sheet. The Adventurer may pick a single flower (optional), roll 1d10 on the Table and mark the tree with a check.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "tree", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Mushrooms",
        "d100_min": 71,
        "d100_max": 71,
        "details": "The whole Area is home to some strange looking mushrooms. They are growing everywhere, and as the Adventurer moves through them their stalks twist and turn trying to get close. The Adventurer can stop and cook up a few to see how they taste (optional), add +1 to the time track and then roll 1d10 on the table. Add 'Mushrooms G71' to the Dungeon Sheet and mark with a check if any are cooked and eaten.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "mushrooms", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Barrels",
        "d100_min": 72,
        "d100_max": 74,
        "details": "The area contains a number of barrels that the Adventurer can spend some time opening (optional), roll 1d10 on the table, and add +1 to the time track. Add 'Barrels G72' to the Dungeon Sheet and mark with a check if you decide to open them.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "barrels", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Lever",
        "d100_min": 75,
        "d100_max": 77,
        "details": "In a secluded part of the dungeon the Adventurer finds a lever protruding from the wall. The lever can be pulled (optional) by rolling 1d10 and checking table. Add 'Lever G75' to the Dungeon Sheet and mark it with a check if the lever is pulled.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "lever", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Locked Chest",
        "d100_min": 78,
        "d100_max": 78,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. Roll 1d10 equal to or less than the number of keys shaded on the Key Track to open the chest, if the chest is opened roll on Table TA for what is found inside and remove 1 key from the Key Track. Otherwise, its lock will need to be picked by making a Locked Chest test. Add 'Locked Chest G78' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened and as long as they have a pick.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "locked_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": -5, 
                        "success_effect": "table_ta_10", 
                        "failure_effect": "pick_1, time_track", 
                        "skills_affected": ["locks", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Shrine",
        "d100_min": 79,
        "d100_max": 79,
        "details": "A magnificent shrine stands alone and offers a place of worship. The Adventurer can spend some time praying to their deity (optional), add +1 to the time track and then roll 1d10 on the table. Add 'Shrine G79' to the Dungeon Sheet and mark it with a check if the shrine is prayed at.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "shrine", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Trapped Chest",
        "d100_min": 80,
        "d100_max": 80,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. The Adventurer may try and open the chest (optional) by making a Trapped Chest test. Add 'Trapped Chest G80' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "trapped_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": -5, 
                        "success_effect": "treasure_ta", 
                        "failure_effect": "time_track, hp_loss_2", 
                        "skills_affected": ["traps", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Altar",
        "d100_min": 81,
        "d100_max": 81,
        "details": "An altar has been set out for sacrifical purpose and the Adventurer can spend some time making an offering (optional), add +1 to the time track and then roll 1d10 on the table. Add 'Altar G81' to the Dungeon Sheet and mark it with a check if the altar is prayed at.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "altar", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Treasure Hunter",
        "d100_min": 82,
        "d100_max": 83,
        "details": "The Adventurer comes across a fellow treasure hunter who is just leaving the dungeon. After some time chatting about conquests, he offers to sell some of his items. Roll on Table N 5 times to see what he is selling and if you happen to roll a duplicate item, you may roll again. The Adventurer may by any or none of his Items.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "treasure_hunter", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Lever",
        "d100_min": 84,
        "d100_max": 87,
        "details": "In a secluded part of the dungeon the Adventurer finds a lever protruding from the wall. The lever can be pulled (optional) by rolling 1d10 and checking table. Add 'Lever G84' to the Dungeon Sheet and mark it with a check if the lever is pulled.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "lever", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Stairs",
        "d100_min": 88,
        "d100_max": 90,
        "details": "The chamber contains a large staircase leading down to another part of the dungeon. Add 'Stairs G88' to the Dungeon Sheet. The Adventurer may descend to an area below whilst in this section. Take another Dungeon Sheet and number its page A1, this is the lower Dungeon Sheet and at the same grid location, then add 'Stairs G88 A'. These two map sheets are now linked and the Adventurer can move between them during the Area step of a Turn, when the stairs are descended the player uses the lower sheet and when the stairs are ascended the player uses the upper sheet. If another stairs is found label them 'Stairs G88 B' and so on, to map multiple dungeon levels.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "stairs", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Locked Chest",
        "d100_min": 91,
        "d100_max": 92,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. Roll 1d10 equal to or less than the number of keys shaded on the Key Track to open the chest, if the chest is opened roll on Table TA for what is found inside and remove 1 key from the Key Track. Otherwise, its lock will need to be picked by making a Locked Chest test. Add 'Locked Chest G91' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened and as long as they have a pick.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "locked_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": 0, 
                        "success_effect": "table_w", 
                        "failure_effect": "pick_1, time_track", 
                        "skills_affected": ["locks", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Trapped Chest",
        "d100_min": 93,
        "d100_max": 95,
        "details": "A large wooden chest banded with golden trims sits proudly waiting to be opened. The Adventurer may try and open the chest (optional) by making a Trapped Chest test. Add 'Trapped Chest G93' to the Dungeon Sheet and mark it with a check if the chest is opened. The Adventurer may attempt to open the chest as many times as they wish until it is opened.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "trapped_chest", 
                        "check_required": "dexterity", 
                        "check_modifier": 0, 
                        "success_effect": "treasure_w_10", 
                        "failure_effect": "time_track, hp_loss_1", 
                        "skills_affected": ["traps", "lucky"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Grate",
        "d100_min": 96,
        "d100_max": 97,
        "details": "Recessed in the floor is a small grate and after a quick search the Adventurer finds it is covering a narrow pit filled with muck. Something buried in the dirt catches the eye and the Adventurer may try and lift the grate (optional), by making a Lift Grate test. Add 'Grate G96' to the Dungeon Sheet and mark it with a check if the grate is lifted. The Adventurer may attempt to lift the grate as many times as they wish until it is lifted or they give up trying.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "grate", 
                        "check_required": "strength",
                        "check_modifier": -10,
                        "success_effect": "lifted, find",
                        "failure_effect": "time_track",
                        "skills_affected": ["strong"]
                    }
                ]
            }
        ]
    },
    {
        "name": "Treasure Trove",
        "d100_min": 98,
        "d100_max": 98,
        "details": "The Adventurer stumbles into an area filled with treasures, roll 1d100 and mutiply the result by 5 to discover how much gold is found, then roll on Table A once. Add 'Treasure Trove G98' to the Dungeon Sheet and mark it with a check.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "treasure_trove", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Treasure Trove",
        "d100_min": 99,
        "d100_max": 99,
        "details": "The Adventurer stumbles into an area filled with treasures, roll 1d100 and mutiply the result by 10 to discover how much gold is found, then roll on Table TB once, or Table TA twice. Add 'Treasure Trove G99' to the Dungeon Sheet and mark it with a check.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "treasure_trove", 
                    }
                ]
            }
        ]
    },
    {
        "name": "Treasure Trove",
        "d100_min": 100,
        "d100_max": 100,
        "details": "The Adventurer stumbles into an area filled with treasures, roll 1d100 and mutiply the result by 20 to discover how much gold is found, then roll on Table TC once, or Table TB twice, or Table TA three times. Add 'Treasure Trove G100' to the Dungeon Sheet and mark it with a check.",
        "detail_effects": 
        [
            {
                "traps": [
                    {
                        "trap_type": "treasure_trove", 
                    }
                ]
            }
        ]
    }
]

def seed_geographic():
    db = SessionLocal()
    try:
        if db.query(Geographic).count() == 0:
            db.add_all([Geographic(**entry) for entry in geographic_table])
            db.commit()
    finally:
        db.close()