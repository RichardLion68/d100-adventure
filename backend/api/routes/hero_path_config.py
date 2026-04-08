from enum import Enum
from typing import Dict, List, Optional, TypedDict

from api.routes.enums import HeroPath, Skill


class CharacteristicBonuses(TypedDict, total=False):
    strength: int
    dexterity: int
    intelligence: int


class PathModifiers(TypedDict):
    characteristics: CharacteristicBonuses
    skills: Dict[Skill, int]
    starting_gold: int
    starting_fate: int
    starting_health: int
    starting_reputation: int
    starting_life: int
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


# Configuration for all HeroPaths
HERO_PATH_CONFIG: Dict[HeroPath, PathModifiers] = {
    HeroPath.warrior: {
        "characteristics": {"strength": 10, "dexterity": -5, "intelligence": -5},
        "skills": [Skill.strong, Skill.bravery],
        "starting_gold": 50,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 1,
        "description": "A master of melee combat, excelling in strength and bravery."
    },
    
    HeroPath.sorcerer: {
        "characteristics": {"intelligence": 10, "strength": -5, "dexterity": -5},
        "skills": [Skill.magic],
        "starting_gold": 30,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 1,
        "abilities": {"spell_caster_enabled": True},
        "description": "A wielder of arcane magic, focused on intelligence and spellcasting."
    },
    
    HeroPath.rogue: {
        "characteristics": {"dexterity": 10, "strength": -5, "intelligence": -5},
        "skills": [Skill.agility, Skill.aware],
        "starting_gold": 40,
        "starting_fate": 3,
        "starting_health": 20,
        "starting_reputation": 1,
        "starting_life": 1,
        "abilities": {"perfect_aim_enabled": True},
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
        "starting_life": 1,
        "abilities": {"mighty_blow_enabled": True},
        "description": "A noble warrior with balanced combat skills and high defense."
    },
    
    HeroPath.paladin: {
        "characteristics": {"strength": 5, "intelligence": 5, "dexterity": -10},
        "skills": {
            Skill.bravery: 5,
            Skill.magic: 5
        },
        "starting_gold": 50,
        "starting_health_bonus": 12,
        "starting_mana_bonus": 8,
        "starting_fate": 3,
        "starting_reputation": 10,
        "abilities": {"mighty_blow_enabled": True, "spell_caster_enabled": True},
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
        "starting_life": 1,
        "abilities": {"perfect_aim_enabled": True},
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
        "starting_life": 1,
        "abilities": {"perfect_aim_enabled": True},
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
        "starting_life": 1,
        "abilities": {"spell_caster_enabled": True},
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
        "starting_life": 1,
        "abilities": {"spell_caster_enabled": True},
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
        "abilities": {"mighty_blow_enabled": True},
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
        "starting_life": 1,
        "abilities": {"perfect_aim_enabled": True},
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
        "starting_life": 1,
        "abilities": {"spell_caster_enabled": True},
        "description": "A master of arcane arts with unparalleled magical potential."
    }
}