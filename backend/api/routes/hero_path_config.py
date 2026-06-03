from enum import Enum
from typing import Dict, List, Optional, TypedDict
from fastapi import APIRouter, HTTPException

from api.routes.enums import HeroPath, Skill


class CharacteristicBonuses(TypedDict, total=False):
    strength: int
    dexterity: int
    intelligence: int


class PathModifiers(TypedDict, total=False):
    characteristics: CharacteristicBonuses
    skills: Dict[Skill, int]
    starting_gold: int
    starting_fate: int
    starting_health: int
    starting_reputation: int
    starting_life: int
    starting_weapon: str
    starting_armor: List[str]
    starting_belt_items: List[str]
    abilities: Dict[str, bool]
    description: str


class HeroPathModifiers:
    """Configuration for all HeroPath modifiers and bonuses."""
    
    @staticmethod
    def get_path_modifiers(path: HeroPath) -> PathModifiers:
        """Get the modifiers for a specific HeroPath."""
        return HERO_PATH_CONFIG[path]
    
    @staticmethod
    def get_all_path_modifiers() -> Dict[HeroPath, PathModifiers]:
        """Get modifiers for all HeroPaths."""
        return HERO_PATH_CONFIG


router = APIRouter()


@router.get("", response_model=dict)
def get_hero_paths():
    """Get all available HeroPaths with their modifiers."""
    return HeroPathModifiers.get_all_path_modifiers()


@router.get("/{path_name}", response_model=dict)
def get_hero_path_details(path_name: str):
    """Get details for a specific HeroPath."""
    try:
        path = HeroPath(path_name)
        return HeroPathModifiers.get_path_modifiers(path)
    except ValueError:
        raise HTTPException(status_code=404, detail="HeroPath not found")


# Configuration for all HeroPaths
HERO_PATH_CONFIG: Dict[HeroPath, PathModifiers] = {
    HeroPath.warrior: {
        "characteristics": {"strength": 10, "dexterity": -5, "intelligence": -5},
        "skills": {Skill.escape: 5, Skill.bravery: 5},
        "starting_gold": 50,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Short Sword",
        "starting_armor": ["Mail Hauberk", "Kite Shield", "Leather Gauntlets"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A master of melee combat, excelling in strength and bravery."
    },
    
    HeroPath.sorcerer: {
        "characteristics": {"intelligence": 10, "strength": -5, "dexterity": -5},
        "skills": {Skill.magic: 5, Skill.lucky: 5},
        "starting_gold": 30,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Quarterstaff",
        "starting_armor": ["Leather Cloak", "Leather Boots", "Leather Gauntlets"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A wielder of arcane magic, focused on intelligence and spellcasting."
    },
    
    HeroPath.rogue: {
        "characteristics": {"dexterity": 10, "strength": -5, "intelligence": -5},
        "skills": {Skill.locks: 5, Skill.traps: 5},
        "starting_gold": 40,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Short Bow",
        "starting_armor": ["Studded Leather Brigandine", "Studded Leather Bracers", "Studded Leather Helm"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A stealthy and agile fighter, skilled in agility and awareness."
    },
    
    HeroPath.knight: {
        "characteristics": {"strength": 5, "dexterity": 5, "intelligence": -10},
        "skills": {
            Skill.strong: 5,
            Skill.dodge: 5
        },
        "starting_gold": 60,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Broadsword",
        "starting_armor": ["Mail Hauberk", "Heather Shield", "Studded Leather Gloves"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A noble warrior with balanced combat skills and high defense."
    },
    
    HeroPath.paladin: {
        "characteristics": {"strength": 5, "intelligence": 5, "dexterity": -10},
        "skills": {
            Skill.bravery: 5,
            Skill.magic: 5
        },
        "starting_gold": 50,
        "starting_health": 20,
        "starting_fate": 3,
        "starting_reputation": 10,
        "starting_life": 3,
        "starting_weapon": "Long Sword",
        "starting_armor": ["Plate Mail Breastplate", "Pavise Shield", "Plate Mail Greaves"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A holy warrior combining combat prowess with divine magic."
    },
    
    HeroPath.assassin: {
        "characteristics": {"dexterity": 5, "strength": 5, "intelligence": -10},
        "skills": {
            Skill.escape: 5,
            Skill.aware: 5
        },
        "starting_gold": 35,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Morning Star",
        "starting_armor": ["Studded Leather Gloves", "Studded Leather Bracers", "Studded Leather Cape"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A deadly shadow operative specializing in precision strikes and stealth."
    },
    
    HeroPath.scoundrel: {
        "characteristics": {"dexterity": 5, "intelligence": 5, "strength": -10},
        "skills": {
            Skill.agility: 5,
            Skill.lucky: 5
        },
        "starting_gold": 45,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Knife",
        "starting_armor": ["Leather Boots", "Leather Gauntlets", "Leather Cloak"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A cunning trickster who relies on luck and agility to survive."
    },
    
    HeroPath.warlock: {
        "characteristics": {"intelligence": 5, "strength": 5, "dexterity": -10},
        "skills": {
            Skill.magic: 5,
            Skill.bravery: 5
        },
        "starting_gold": 25,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Throwing Knife",
        "starting_armor": ["Mail Hauberk", "Mail Coif", "Mail Handwraps"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A dark magic practitioner who trades morality for power."
    },
    
    HeroPath.druid: {
        "characteristics": {"intelligence": 5, "dexterity": 5, "strength": -10},
        "skills": {
            Skill.magic: 5,
            Skill.aware: 5
        },
        "starting_gold": 30,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Quarterstaff",
        "starting_armor": ["Leather Tasset", "Leather Girdle", "Leather Cuirass"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A nature magic user who harmonizes with the wild."
    },
    
    HeroPath.barbarian: {
        "characteristics": {"strength": 10, "intelligence": -10},
        "skills": {
            Skill.strong: 10,
            Skill.bravery: 0
        },
        "starting_gold": 40,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 1,
        "starting_weapon": "Half Maul",
        "starting_armor": ["Mail Sabatons", "Mail Cuisse", "Mail Sleeves"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A fierce warrior from the wilds with unmatched strength."
    },
    
    HeroPath.hunter: {
        "characteristics": {"dexterity": 10, "strength": -10},
        "skills": {
            Skill.agility: 0,
            Skill.aware: 10
        },
        "starting_gold": 35,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Bow",
        "starting_armor": ["Leather Cap", "Leather Cloak", "Leather Arm Guards"],
        "description": "A skilled tracker and survivalist who masters the wilderness."
    },
    
    HeroPath.arcane_wizard: {
        "characteristics": {"intelligence": 10,"dexterity": -10},
        "skills": {
            Skill.magic: 10,
            Skill.lucky: 0
        },
        "starting_gold": 20,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 3,
        "starting_weapon": "Quarterstaff",
        "starting_armor": ["Studded Leather Bracers", "Studded Leather Gloves", "Studded Leather Brigandine"],
        "starting_belt_items": ["Potion of Lesser Healing", "Potion of Lesser Healing", "Potion of Lesser Healing"],
        "description": "A master of arcane arts with unparalleled magical potential."
    }
}