from database import SessionLocal
from models.doors import Door

doors_table = [
    {
        "door_type": "OPEN",
        "description": "When the handle is turned the door opens.",
        "code": "O",
        "d100_min": 1,
        "d100_max": 29,
        "check_details": [{"test": "none"}]
    },
    {
        "door_type": "LOCKED",
        "description": "The door has been locked with a key.",
        "code": "L1",
        "d100_min": 30,
        "d100_max": 31,
        "check_details": [{"test": "dexterity", "test_modifier": 0, "skills": "locks", "success": "open", "picks_lost": 1, "time_tracks": 1}]
    },
        {
        "door_type": "TRAP LOCKED",
        "description": "The door is trapped and locked tight.",
        "code": "TL1",
        "d100_min": 32,
        "d100_max": 33,
        "check_details": [{"test": "dexterity", "test_modifier": 0, "skills": "locks, traps", "success": "open", "picks_lost": 1, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "JAMMED",
        "description": "The door is rusted or swollen shut and needs to be forced open.",
        "code": "J1",
        "d100_min": 34,
        "d100_max": 35,
        "check_details": [{"test": "strength", "test_modifier": 0, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "LEVER",
        "description": "The door is activated by a lever somewhere in the dungeon.",
        "code": "LV1",
        "d100_min": 36,
        "d100_max": 37,
        "check_details": [{"test": "strength", "test_modifier": 0, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "TRAPPED",
        "description": "The door is closed and trapped.",
        "code": "T1",
        "d100_min": 38,
        "d100_max": 39,
        "check_details": [{"test": "dexterity", "test_modifier": 0, "skills": "traps", "success": "open", "picks_lost": 0, "time_tracks": 0, "health_lost": 1}]
    },
        {
        "door_type": "MAGIC",
        "description": "The door is magically sealed and its spell must be broken.",
        "code": "M",
        "d100_min": 40,
        "d100_max": 41,
        "check_details": [{"test": "special",}]
    },
        {
        "door_type": "OPEN",
        "description": "When the handle is turned the door opens.",
        "code": "O",
        "d100_min": 42,
        "d100_max": 43,
        "check_details": [{"test": "none"}]
    },
        {
        "door_type": "LOCKED",
        "description": "The door has been locked with a key.",
        "code": "L2",
        "d100_min": 44,
        "d100_max": 45,
        "check_details": [{"test": "dexterity", "test_modifier": 5, "skills": "locks", "success": "open", "picks_lost": 1, "time_tracks": 1}]
    },
    {
        "door_type": "TRAP LOCKED",
        "description": "The door is trapped and locked tight.",
        "code": "TL2",
        "d100_min": 46,
        "d100_max": 47,
        "check_details": [{"test": "dexterity", "test_modifier": 5, "skills": "locks, traps", "success": "open", "picks_lost": 1, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "JAMMED",
        "description": "The door is rusted or swollen shut and needs to be forced open.",
        "code": "J2",
        "d100_min": 48,
        "d100_max": 49,
        "check_details": [{"test": "strength", "test_modifier": 5, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "LEVER",
        "description": "The door is activated by a lever somewhere in the dungeon.",
        "code": "LV2",
        "d100_min": 50,
        "d100_max": 51,
        "check_details": [{"test": "strength", "test_modifier": 5, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "TRAPPED",
        "description": "The door is closed and trapped.",
        "code": "T2",
        "d100_min": 52,
        "d100_max": 53,
        "check_details": [{"test": "dexterity", "test_modifier": 5, "skills": "traps", "success": "open", "picks_lost": 0, "time_tracks": 0, "health_lost": 2}]
    },
    {
        "door_type": "MAGIC",
        "description": "The door is magically sealed and its spell must be broken.",
        "code": "M",
        "d100_min": 54,
        "d100_max": 55,
        "check_details": [{"test": "special"}]
    },
        {
        "door_type": "OPEN",
        "description": "When the handle is turned the door opens.",
        "code": "O",
        "d100_min": 56,
        "d100_max": 57,
        "check_details": [{"test": "none"}]
    },
    {
        "door_type": "LOCKED",
        "description": "The door has been locked with a key.",
        "code": "L3",
        "d100_min": 58,
        "d100_max": 59,
        "check_details": [{"test": "dexterity", "test_modifier": 10, "skills": "locks", "success": "open", "picks_lost": 1, "time_tracks": 1}]
    },
    {
        "door_type": "TRAP LOCKED",
        "description": "The door is trapped and locked tight.",
        "code": "TL3",
        "d100_min": 60,
        "d100_max": 61,
        "check_details": [{"test": "dexterity", "test_modifier": 10, "skills": "locks, traps", "success": "open", "picks_lost": 1, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "JAMMED",
        "description": "The door is rusted or swollen shut and needs to be forced open.",
        "code": "J3",
        "d100_min": 62,
        "d100_max": 63,
        "check_details": [{"test": "strength", "test_modifier": 10, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "LEVER",
        "description": "The door is activated by a lever somewhere in the dungeon.",
        "code": "LV3",
        "d100_min": 64,
        "d100_max": 65,
        "check_details": [{"test": "strength", "test_modifier": 10, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "TRAPPED",
        "description": "The door is closed and trapped.",
        "code": "T3",
        "d100_min": 66,
        "d100_max": 67,
        "check_details": [{"test": "dexterity", "test_modifier": 10, "skills": "traps", "success": "open", "picks_lost": 0, "time_tracks": 0, "health_lost": 3}]
    },
    {
        "door_type": "MAGIC",
        "description": "The door is magically sealed and its spell must be broken.",
        "code": "M",
        "d100_min": 68,
        "d100_max": 69,
        "check_details": [{"test": "special"}]
    },
        {
        "door_type": "OPEN",
        "description": "When the handle is turned the door opens.",
        "code": "O",
        "d100_min": 70,
        "d100_max": 71,
        "check_details": [{"test": "none"}]
    },
    {
        "door_type": "LOCKED",
        "description": "The door has been locked with a key.",
        "code": "L4",
        "d100_min": 72,
        "d100_max": 73,
        "check_details": [{"test": "dexterity", "test_modifier": 15, "skills": "locks", "success": "open", "picks_lost": 1, "time_tracks": 1}]
    },
    {
        "door_type": "TRAP LOCKED",
        "description": "The door is trapped and locked tight.",
        "code": "TL4",
        "d100_min": 74,
        "d100_max": 75,
        "check_details": [{"test": "dexterity", "test_modifier": 15, "skills": "locks, traps", "success": "open", "picks_lost": 1, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "JAMMED",
        "description": "The door is rusted or swollen shut and needs to be forced open.",
        "code": "J4",
        "d100_min": 76,
        "d100_max": 77,
        "check_details": [{"test": "strength", "test_modifier": 15, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "LEVER",
        "description": "The door is activated by a lever somewhere in the dungeon.",
        "code": "LV4",
        "d100_min": 78,
        "d100_max": 79,
        "check_details": [{"test": "strength", "test_modifier": 15, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "TRAPPED",
        "description": "The door is closed and trapped.",
        "code": "T4",
        "d100_min": 80,
        "d100_max": 81,
        "check_details": [{"test": "dexterity", "test_modifier": 15, "skills": "traps", "success": "open", "picks_lost": 0, "time_tracks": 0, "health_lost": 4}]
    },
    {
        "door_type": "MAGIC",
        "description": "The door is magically sealed and its spell must be broken.",
        "code": "M",
        "d100_min": 82,
        "d100_max": 83,
        "check_details": [{"test": "special"}]
    },
        {
        "door_type": "OPEN",
        "description": "When the handle is turned the door opens.",
        "code": "O",
        "d100_min": 84,
        "d100_max": 85,
        "check_details": [{"test": "none"}]
    },
    {
        "door_type": "LOCKED",
        "description": "The door has been locked with a key.",
        "code": "L5",
        "d100_min": 86,
        "d100_max": 87,
        "check_details": [{"test": "dexterity", "test_modifier": 20, "skills": "locks", "success": "open", "picks_lost": 1, "time_tracks": 1}]
    },
    {
        "door_type": "TRAP LOCKED",
        "description": "The door is trapped and locked tight.",
        "code": "TL5",
        "d100_min": 88,
        "d100_max": 89,
        "check_details": [{"test": "dexterity", "test_modifier": 20, "skills": "locks, traps", "success": "open", "picks_lost": 1, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "JAMMED",
        "description": "The door is rusted or swollen shut and needs to be forced open.",
        "code": "J5",
        "d100_min": 90,
        "d100_max": 91,
        "check_details": [{"test": "strength", "test_modifier": 20, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "LEVER",
        "description": "The door is activated by a lever somewhere in the dungeon.",
        "code": "LV5",
        "d100_min": 92,
        "d100_max": 93,
        "check_details": [{"test": "strength", "test_modifier": 20, "skills": "strong", "success": "open", "picks_lost": 0, "time_tracks": 1, "health_lost": 1}]
    },
        {
        "door_type": "TRAPPED",
        "description": "The door is closed and trapped.",
        "code": "T5",
        "d100_min": 94,
        "d100_max": 95,
        "check_details": [{"test": "dexterity", "test_modifier": 20, "skills": "traps", "success": "open", "picks_lost": 0, "time_tracks": 0, "health_lost": 5}]
    },
    {
        "door_type": "MAGIC",
        "description": "The door is magically sealed and its spell must be broken.",
        "code": "M",
        "d100_min": 96,
        "d100_max": 97,
        "check_details": [{"test": "special"}]
    },
        {
        "door_type": "OPEN",
        "description": "When the handle is turned the door opens.",
        "code": "O",
        "d100_min": 98,
        "d100_max": 100,
        "check_details": [{"test": "none"}]
    }
]

def seed_doors():
    db = SessionLocal()
    try:
        if db.query(Door).count() == 0:
            db.add_all([Door(**entry) for entry in doors_table])
            db.commit()
    finally:
        db.close()