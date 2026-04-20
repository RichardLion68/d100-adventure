from enum import Enum

class PrimaryCharacteristic(str, Enum):
    strength = "strength"
    dexterity = "dexterity"
    intelligence = "intelligence"

class HeroPath(str, Enum):
    warrior = "Warrior"
    sorcerer = "Sorcerer"
    rogue = "Rogue"
    knight = "Knight"
    paladin = "Paladin"
    assassin = "Assassin"
    scoundrel = "Scoundrel"
    warlock = "Warlock"
    druid = "Druid"
    barbarian = "Barbarian"
    hunter = "Hunter"
    arcane_wizard = "Arcane Wizard"

class Skill(str, Enum):
    agility = "Agility"
    aware = "Aware"
    bravery = "Bravery"
    dodge = "Dodge"
    escape = "Escape"
    locks = "Locks"
    lucky = "Lucky"
    magic = "Magic"
    strong = "Strong"
    traps = "Traps"

class ArmorSlot(str, Enum):
    head = "Head"
    back = "Back"
    torso = "Torso"
    arms = "Arms"
    hands = "Hands"
    main_hand = "Main Hand"
    off_hand = "Off Hand"
    waist = "Waist"
    legs = "Legs"
    feet = "Feet"

    @classmethod
    def from_d10(cls, roll: int) -> "ArmorSlot":
        mapping = {
            1: cls.head,
            2: cls.back,
            3: cls.torso,
            4: cls.arms,
            5: cls.hands,
            6: cls.main_hand,
            7: cls.off_hand,
            8: cls.waist,
            9: cls.legs,
            10: cls.feet,
        }
        if roll not in mapping:
            raise ValueError(f"Invalid d10 roll for armor slot: {roll}. Must be between 1 and 10.")
        return mapping[roll]

class DamagedBackpackSlot(str, Enum):
    one = "One"
    two = "Two"
    three = "Three"
    four = "Four"
    five = "Five"
    six = "Six"
    seven = "Seven"
    eight = "Eight"
    nine = "Nine"
    ten = "Ten"

    @classmethod
    def from_d10(cls, roll: int) -> "DamagedBackpackSlot":
        mapping = {
        1: cls.one,
        2: cls.two,
        3: cls.three,
        4: cls.four,
        5: cls.five,
        6: cls.six,
        7: cls.seven,
        8: cls.eight,
        9: cls.nine,
        10: cls.ten,
        }
        if roll not in mapping:
            raise ValueError(f"Invalid d10 roll for damaged backpack slot: {roll} must be between 1 and 10")
        return mapping[roll]
