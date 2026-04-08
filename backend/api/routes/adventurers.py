from __future__ import annotations
from enum import Enum
from enums import PrimaryCharacteristic, HeroPath, Skill
from hero_path_config import HeroPathModifiers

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
    mana_points: int = Field(..., ge=0, le=100, description="Primary mana points")
    mana_points_adjusted: int = Field(..., ge=0, le=100, description="Adjusted mana points after modifiers")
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
    background: Optional[str] = Field(None, description="The adventurer's background story")
    oil_count: int = Field(..., ge=0, le=20, description="Number of oils the adventurer has")
    food_count: int = Field(..., ge=0, le=10, description="Number of food items the adventurer has")    
    picks_count: int = Field(..., ge=0, le=20, description="Number of picks the adventurer has")  
    keys_count: int = Field(..., ge=0, le=10, description="Number of keys the adventurer has found in current dungeon")  
    levers_count: int = Field(..., ge=0, le=10, description="Number of levers the adventurer has pulled in current dungeon")
    poison_count: int = Field(..., ge=0, le=10, description="Number of times the adventurer has been poisoned in current dungeon")
    disease_count: int = Field(..., ge=0, le=10, description="Number of times the adventurer has been diseased in current dungeon") 

class AdventurerResponse(BaseModel):
    id: str = Field(..., description="The unique identifier of the adventurer")
    first_name: str = Field(..., description="The adventurer's first name")
    last_name: Optional[str] = Field(None, description="The adventurer's last name")
    descriptor: Optional[str] = Field(None, description="The adventurer's descriptor (e.g., 'The Wise', 'The Gray')")
    race: str = Field(..., description="The adventurer's race (e.g., 'Human', 'Elf', 'Dwarf')")
    hero_path: HeroPath = Field(..., description="The adventurer's hero path (e.g., 'Warrior', 'Sorcerer', 'Rogue')")
    characteristics: CharacteristicScores = Field(..., description="The adventurer's characteristic scores")
    skills: Optional[list[Skill]] = Field(default_factory=list, description="List of the adventurer's skills")
    background: Optional[str] = Field(None, description="The adventurer's background story")
    reputation: int = Field(..., description="The adventurer's reputation score")
    fate: int = Field(..., description="The adventurer's fate points")
    life: int = Field(..., description="The adventurer's life points")
    lawless_points: int = Field(..., description="The adventurer's lawless points")
    guild: bool = Field(..., description="Whether the adventurer is a member of the guild")
    dual_wield: bool = Field(..., description="Whether the adventurer can dual wield weapons")
    gold: int = Field(..., description="The amount of gold the adventurer has")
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
    
    # Apply health and mana bonuses
    characteristics.health_points += path_modifiers["starting_health_bonus"]
    characteristics.health_points_adjusted += path_modifiers["starting_health_bonus"]
    characteristics.mana_points += path_modifiers["starting_mana_bonus"]
    characteristics.mana_points_adjusted += path_modifiers["starting_mana_bonus"]
    
    # Apply ability modifiers
    for ability, enabled in path_modifiers["abilities"].items():
        if hasattr(characteristics, ability):
            setattr(characteristics, ability, enabled)
    
    return characteristics


@router.post("/adventurers", response_model=AdventurerResponse)
def create_adventurer(adventurer_data: AdventurerCreate, db: Session = Depends(get_db)):
    """Create a new adventurer with HeroPath modifiers applied."""
    
    # Apply HeroPath modifiers to characteristics
    modified_characteristics = apply_hero_path_modifiers(adventurer_data.characteristics, adventurer_data.hero_path)
    
    # Get path modifiers for starting resources
    path_modifiers = HeroPathModifiers.get_path_modifiers(adventurer_data.hero_path)
    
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
        mana_points=modified_characteristics.mana_points,
        mana_points_adjusted=modified_characteristics.mana_points_adjusted,
        strength_experience_tracks=modified_characteristics.strength_experience_tracks,
        dexterity_experience_tracks=modified_characteristics.dexterity_experience_tracks,
        intelligence_experience_tracks=modified_characteristics.intelligence_experience_tracks,
        mighty_blow_enabled=modified_characteristics.mighty_blow_enabled,
        perfect_aim_enabled=modified_characteristics.perfect_aim_enabled,
        spell_caster_enabled=modified_characteristics.spell_caster_enabled,
        reputation=path_modifiers["starting_reputation"],
        fate=path_modifiers["starting_fate"],
        gold=path_modifiers["starting_gold"],
        oil_count=adventurer_data.oil_count,
        food_count=adventurer_data.food_count,
        picks_count=adventurer_data.picks_count,
        keys_count=adventurer_data.keys_count,
        levers_count=adventurer_data.levers_count,
        poison_count=adventurer_data.poison_count,
        disease_count=adventurer_data.disease_count,
    )
    
    # Add path-specific skills
    path_modifiers = HeroPathModifiers.get_path_modifiers(adventurer_data.hero_path)
    for skill in path_modifiers["skills"]:
        if skill not in adventurer_data.skills:
            adventurer_data.skills.append(skill)
    
    # Add any additional skills from the request
    for skill in adventurer_data.skills:
        adventurer_skill = AdventurerSkill(
            adventurer_id=adventurer.id,
            skill=skill,
            value=0  # Starting skill level
        )
        db.add(adventurer_skill)
    
    db.add(adventurer)
    db.commit()
    db.refresh(adventurer)
    
    # Convert to response format
    return AdventurerResponse(
        id=adventurer.id,
        first_name=adventurer.first_name,
        last_name=adventurer.last_name,
        descriptor=adventurer.descriptor,
        race=adventurer.race,
        hero_path=adventurer.hero_path,
        characteristics=modified_characteristics,
        skills=adventurer_data.skills,
        background=adventurer_data.background,
        reputation=adventurer.reputation,
        fate=adventurer.fate,
        life=adventurer.life,
        lawless_points=adventurer.lawless_points,
        guild=adventurer.guild,
        dual_wield=adventurer.dual_wield,
        gold=adventurer.gold,
        created_at=adventurer.created_at.isoformat()
    )


@router.get("/hero-paths", response_model=dict)
def get_hero_paths():
    """Get all available HeroPaths with their modifiers."""
    return HeroPathModifiers.get_all_path_modifiers()


@router.get("/hero-paths/{path_name}", response_model=dict)
def get_hero_path_details(path_name: str):
    """Get details for a specific HeroPath."""
    try:
        path = HeroPath(path_name)
        return HeroPathModifiers.get_path_modifiers(path)
    except ValueError:
        raise HTTPException(status_code=404, detail="HeroPath not found")
