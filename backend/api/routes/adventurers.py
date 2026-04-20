from __future__ import annotations
from enum import Enum
from api.routes.enums import PrimaryCharacteristic, HeroPath, Skill, ArmorSlot
from api.routes.hero_path_config import HeroPathModifiers

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.orm import Session

from database import get_db
from models.adventurer import Adventurer
from models.adventurer_skill import AdventurerSkill

router = APIRouter()    

# --- Request / Response Schemas ---
class CharacteristicScores(BaseModel):
    strength: int = Field(..., ge=1, le=80, description="Physical power and melee combat effectiveness")
    dexterity: int = Field(..., ge=1, le=80, description="Agility and ranged combat effectiveness")
    intelligence: int = Field(..., ge=1, le=80, description="Mental acuity and spellcasting ability")
    primary_characteristic: Optional[PrimaryCharacteristic] = Field(None, description="The adventurer's primary characteristic which grants additional bonuses")
    health_points: int = Field(..., ge=1, le=100, description="Primary health points")
    health_points_adjusted: int = Field(..., ge=1, le=100, description="Adjusted health points after modifiers")
    strength_experience_tracks: int = Field(..., ge=0, le=10, description="Experience tracks for strength")
    dexterity_experience_tracks: int = Field(..., ge=0, le=10, description="Experience tracks for dexterity")
    intelligence_experience_tracks: int = Field(..., ge=0, le=10, description="Experience tracks for intelligence")
    mighty_blow_enabled: bool = Field(..., description="Whether the mighty blow ability is enabled")
    perfect_aim_enabled: bool = Field(..., description="Whether the perfect aim ability is enabled")    
    spell_caster_enabled: bool = Field(..., description="Whether the spell caster ability is enabled")  

    @model_validator(mode="after")
    def set_primary_characteristic(self) -> "CharacteristicScores":
        scores = {
            PrimaryCharacteristic.strength: self.strength,
            PrimaryCharacteristic.dexterity: self.dexterity,
            PrimaryCharacteristic.intelligence: self.intelligence,
        }
        self.primary_characteristic = max(scores, key=scores.get)   
        return self


class AdventurerCreate(BaseModel):
    first_name: str = Field(..., description="The adventurer's first name")
    last_name: Optional[str] = Field(None, description="The adventurer's last name")
    descriptor: Optional[str] = Field(None, description="The adventurer's descriptor (e.g., 'The Wise', 'The Gray')")
    race: str = Field(..., description="The adventurer's race (e.g., 'Human', 'Elf', 'Dwarf')")
    hero_path: HeroPath = Field(..., description="The adventurer's hero path (e.g., 'Warrior', 'Sorcerer', 'Rogue')")
    characteristics: CharacteristicScores = Field(..., description="The adventurer's characteristic scores")
    skills: Optional[list[Skill]] = Field(default_factory=list, description="List of the adventurer's skills")
    oil_count: int = Field(..., ge=0, le=20, description="Number of oils the adventurer has")
    food_count: int = Field(..., ge=0, le=10, description="Number of food items the adventurer has")    
    picks_count: int = Field(..., ge=0, le=20, description="Number of picks the adventurer has")  
    keys_count: int = Field(..., ge=0, le=10, description="Number of keys the adventurer has found in current dungeon")  
    levers_count: int = Field(..., ge=0, le=10, description="Number of levers the adventurer has pulled in current dungeon")
    poison_count: int = Field(..., ge=0, le=10, description="Number of times the adventurer has been poisoned in current dungeon")
    disease_count: int = Field(..., ge=0, le=10, description="Number of times the adventurer has been diseased in current dungeon") 

class SkillResponse(BaseModel):
    skill: Skill = Field(..., description="The skill name")
    rank: int = Field(..., description="The rank/proficiency level for this skill")

class AdventurerResponse(BaseModel):
    id: str = Field(..., description="The unique identifier of the adventurer")
    first_name: str = Field(..., description="The adventurer's first name")
    last_name: Optional[str] = Field(None, description="The adventurer's last name")
    descriptor: Optional[str] = Field(None, description="The adventurer's descriptor (e.g., 'The Wise', 'The Gray')")
    race: str = Field(..., description="The adventurer's race (e.g., 'Human', 'Elf', 'Dwarf')")
    hero_path: HeroPath = Field(..., description="The adventurer's hero path (e.g., 'Warrior', 'Sorcerer', 'Rogue')")
    characteristics: CharacteristicScores = Field(..., description="The adventurer's characteristic scores")
    skills: list[SkillResponse] = Field(default_factory=list, description="List of the adventurer's skills with their ranks")
    reputation: int = Field(..., description="The adventurer's reputation score")
    fate: int = Field(..., description="The adventurer's fate points")
    life: int = Field(..., description="The adventurer's life points")
    lawless_points: int = Field(..., description="The adventurer's lawless points")
    guild: bool = Field(..., description="Whether the adventurer is a member of the guild")
    dual_wield: bool = Field(..., description="Whether the adventurer can dual wield weapons")
    gold: int = Field(..., description="The amount of gold the adventurer has")
    oil_count: int = Field(..., ge=0, le=20, description="Number of oils the adventurer has")
    food_count: int = Field(..., ge=0, le=10, description="Number of food items the adventurer has")
    picks_count: int = Field(..., ge=0, le=20, description="Number of picks the adventurer has")
    keys_count: int = Field(..., ge=0, le=10, description="Number of keys the adventurer has found in current dungeon")
    levers_count: int = Field(..., ge=0, le=10, description="Number of levers the adventurer has pulled in current dungeon")
    poison_count: int = Field(..., ge=0, le=10, description="Number of times the adventurer has been poisoned in current dungeon")
    disease_count: int = Field(..., ge=0, le=10, description="Number of times the adventurer has been diseased in current dungeon")
    
    # Armor Slots
    armor_head: Optional[str] = Field(None, description="Equipped item in head slot")
    armor_back: Optional[str] = Field(None, description="Equipped item in back slot")
    armor_torso: Optional[str] = Field(None, description="Equipped item in torso slot")
    armor_arms: Optional[str] = Field(None, description="Equipped item in arms slot")
    armor_hands: Optional[str] = Field(None, description="Equipped item in hands slot")
    armor_main_hand: Optional[str] = Field(None, description="Equipped item in main hand slot")
    armor_off_hand: Optional[str] = Field(None, description="Equipped item in off hand slot")
    armor_waist: Optional[str] = Field(None, description="Equipped item in waist slot")
    armor_legs: Optional[str] = Field(None, description="Equipped item in legs slot")
    armor_feet: Optional[str] = Field(None, description="Equipped item in feet slot")
    
    created_at: str = Field(..., description="The timestamp when the adventurer was created")


def apply_hero_path_modifiers(characteristics: CharacteristicScores, hero_path: HeroPath) -> CharacteristicScores:
    """Apply HeroPath modifiers to characteristic scores."""
    path_modifiers = HeroPathModifiers.get_path_modifiers(hero_path)
    
    # Apply characteristic bonuses
    if "strength" in path_modifiers["characteristics"]:
        characteristics.strength += path_modifiers["characteristics"]["strength"]
    if "dexterity" in path_modifiers["characteristics"]:
        characteristics.dexterity += path_modifiers["characteristics"]["dexterity"]
    if "intelligence" in path_modifiers["characteristics"]:
        characteristics.intelligence += path_modifiers["characteristics"]["intelligence"]
    
    # Apply health points (set base health instead of adding)
    characteristics.health_points = path_modifiers["starting_health"]
    characteristics.health_points_adjusted = path_modifiers["starting_health"]
    
     # Apply ability modifiers
    #for ability, enabled in path_modifiers["abilities"].items():
       # if hasattr(characteristics, ability):
           # setattr(characteristics, ability, enabled) 
    
    return characteristics


@router.post("", response_model=AdventurerResponse)
def create_adventurer(adventurer_data: AdventurerCreate, db: Session = Depends(get_db)):
    """Create a new adventurer with HeroPath modifiers applied."""
    
    # Apply HeroPath modifiers to characteristics
    modified_characteristics = apply_hero_path_modifiers(adventurer_data.characteristics, adventurer_data.hero_path)
    
    # Get path modifiers for starting resources
    path_modifiers = HeroPathModifiers.get_path_modifiers(adventurer_data.hero_path)
    
    from models.armor import Armor
    
    # Map ArmorSlot enum values to database field names
    slot_field_mapping = {
        ArmorSlot.head: "armor_head",
        ArmorSlot.back: "armor_back",
        ArmorSlot.torso: "armor_torso",
        ArmorSlot.arms: "armor_arms",
        ArmorSlot.hands: "armor_hands",
        ArmorSlot.main_hand: "armor_main_hand",
        ArmorSlot.off_hand: "armor_off_hand",
        ArmorSlot.waist: "armor_waist",
        ArmorSlot.legs: "armor_legs",
        ArmorSlot.feet: "armor_feet",
    }
    
    # Initialize armor slots
    armor_slots = {
        "armor_head": None,
        "armor_back": None,
        "armor_torso": None,
        "armor_arms": None,
        "armor_hands": None,
        "armor_main_hand": None,
        "armor_off_hand": None,
        "armor_waist": None,
        "armor_legs": None,
        "armor_feet": None,
    }
    
    # Assign starting weapon to main hand
    if "starting_weapon" in path_modifiers:
        armor_slots["armor_main_hand"] = path_modifiers["starting_weapon"]
    
    # Map starting armor items using actual Armor database slot values
    if "starting_armor" in path_modifiers:
        for armor_name in path_modifiers["starting_armor"]:
            # Look up armor in database by exact name
            armor_item = db.query(Armor).filter(Armor.name == armor_name).first()
            if armor_item and armor_item.slot in slot_field_mapping:
                slot_field = slot_field_mapping[armor_item.slot]
                armor_slots[slot_field] = armor_name
    
    # Create adventurer instance
    adventurer = Adventurer(
        first_name=adventurer_data.first_name,
        last_name=adventurer_data.last_name,
        descriptor=adventurer_data.descriptor,
        race=adventurer_data.race,
        hero_path=adventurer_data.hero_path,
        strength=modified_characteristics.strength,
        dexterity=modified_characteristics.dexterity,
        intelligence=modified_characteristics.intelligence,
        primary_characteristic=modified_characteristics.primary_characteristic,
        health_points=modified_characteristics.health_points,
        health_points_adjusted=modified_characteristics.health_points_adjusted,
        strength_experience_tracks=modified_characteristics.strength_experience_tracks,
        dexterity_experience_tracks=modified_characteristics.dexterity_experience_tracks,
        intelligence_experience_tracks=modified_characteristics.intelligence_experience_tracks,
        mighty_blow_enabled=modified_characteristics.mighty_blow_enabled,
        perfect_aim_enabled=modified_characteristics.perfect_aim_enabled,
        spell_caster_enabled=modified_characteristics.spell_caster_enabled,
        reputation=path_modifiers["starting_reputation"],
        fate=path_modifiers["starting_fate"],
        life=path_modifiers["starting_life"],
        gold=path_modifiers["starting_gold"],
        oil_count=adventurer_data.oil_count,
        food_count=adventurer_data.food_count,
        picks_count=adventurer_data.picks_count,
        keys_count=adventurer_data.keys_count,
        levers_count=adventurer_data.levers_count,
        poison_count=adventurer_data.poison_count,
        disease_count=adventurer_data.disease_count,
        **armor_slots
    )
    
    db.add(adventurer)
    db.commit()
    db.refresh(adventurer)
    
    # Add path-specific skills with their starting values
    path_modifiers = HeroPathModifiers.get_path_modifiers(adventurer_data.hero_path)
    skill_values = {}
    
    # First add all path skills with their configured values
    for skill, value in path_modifiers["skills"].items():
        skill_values[skill] = value
        if skill not in adventurer_data.skills:
            adventurer_data.skills.append(skill)
    
    # Add any additional skills from the request with default value 0
    for skill in adventurer_data.skills:
        if skill not in skill_values:
            skill_values[skill] = 0
    
    # Create all adventurer skills with their correct values
    for skill, value in skill_values.items():
        adventurer_skill = AdventurerSkill(
            adventurer_id=adventurer.id,
            skill=skill,
            value=value
        )
        db.add(adventurer_skill)
    
    db.commit()
    
    # Get created skills with their values
    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value) for skill in skills]

    # Convert to response format
    return AdventurerResponse(
        id=adventurer.id,
        first_name=adventurer.first_name,
        last_name=adventurer.last_name,
        descriptor=adventurer.descriptor,
        race=adventurer.race,
        hero_path=adventurer.hero_path,
        characteristics=modified_characteristics,
        skills=skill_list,
        reputation=adventurer.reputation,
        fate=adventurer.fate,
        life=adventurer.life,
        lawless_points=adventurer.lawless_points,
        guild=adventurer.guild,
        dual_wield=adventurer.dual_wield,
        gold=adventurer.gold,
        oil_count=adventurer.oil_count,
        food_count=adventurer.food_count,
        picks_count=adventurer.picks_count,
        keys_count=adventurer.keys_count,
        levers_count=adventurer.levers_count,
        poison_count=adventurer.poison_count,
        disease_count=adventurer.disease_count,
        armor_head=adventurer.armor_head,
        armor_back=adventurer.armor_back,
        armor_torso=adventurer.armor_torso,
        armor_arms=adventurer.armor_arms,
        armor_hands=adventurer.armor_hands,
        armor_main_hand=adventurer.armor_main_hand,
        armor_off_hand=adventurer.armor_off_hand,
        armor_waist=adventurer.armor_waist,
        armor_legs=adventurer.armor_legs,
        armor_feet=adventurer.armor_feet,
        created_at=adventurer.created_at.isoformat()
    )


@router.get("", response_model=list[AdventurerResponse])
def get_all_adventurers(db: Session = Depends(get_db)):
    """Get a list of all created adventurers."""
    adventurers = db.query(Adventurer).all()
    
    response = []
    for adventurer in adventurers:
        # Get skills for this adventurer
        skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
        skill_list = [SkillResponse(skill=skill.skill, rank=skill.value) for skill in skills]
        
        response.append(AdventurerResponse(
            id=adventurer.id,
            first_name=adventurer.first_name,
            last_name=adventurer.last_name,
            descriptor=adventurer.descriptor,
            race=adventurer.race,
            hero_path=adventurer.hero_path,
            characteristics=CharacteristicScores(
                strength=adventurer.strength,
                dexterity=adventurer.dexterity,
                intelligence=adventurer.intelligence,
                primary_characteristic=adventurer.primary_characteristic,
                health_points=adventurer.health_points,
                health_points_adjusted=adventurer.health_points_adjusted,
                strength_experience_tracks=adventurer.strength_experience_tracks,
                dexterity_experience_tracks=adventurer.dexterity_experience_tracks,
                intelligence_experience_tracks=adventurer.intelligence_experience_tracks,
                mighty_blow_enabled=adventurer.mighty_blow_enabled,
                perfect_aim_enabled=adventurer.perfect_aim_enabled,
                spell_caster_enabled=adventurer.spell_caster_enabled
            ),
            skills=skill_list,
            reputation=adventurer.reputation,
            fate=adventurer.fate,
            life=adventurer.life,
            lawless_points=adventurer.lawless_points,
            guild=adventurer.guild,
            dual_wield=adventurer.dual_wield,
            gold=adventurer.gold,
            oil_count=adventurer.oil_count,
            food_count=adventurer.food_count,
            picks_count=adventurer.picks_count,
            keys_count=adventurer.keys_count,
            levers_count=adventurer.levers_count,
            poison_count=adventurer.poison_count,
            disease_count=adventurer.disease_count,
            armor_head=adventurer.armor_head,
            armor_back=adventurer.armor_back,
            armor_torso=adventurer.armor_torso,
            armor_arms=adventurer.armor_arms,
            armor_hands=adventurer.armor_hands,
            armor_main_hand=adventurer.armor_main_hand,
            armor_off_hand=adventurer.armor_off_hand,
            armor_waist=adventurer.armor_waist,
            armor_legs=adventurer.armor_legs,
            armor_feet=adventurer.armor_feet,
            created_at=adventurer.created_at.isoformat()
        ))
    
    return response


