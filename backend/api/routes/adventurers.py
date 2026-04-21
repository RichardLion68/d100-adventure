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
    strength: Optional[int] = Field(None, ge=1, le=80, description="Physical power and melee combat effectiveness")
    dexterity: Optional[int] = Field(None, ge=1, le=80, description="Agility and ranged combat effectiveness")
    intelligence: Optional[int] = Field(None, ge=1, le=80, description="Mental acuity and spellcasting ability")
    primary_characteristic: Optional[PrimaryCharacteristic] = Field(None, description="The adventurer's primary characteristic which grants additional bonuses")
    health_points: Optional[int] = Field(None, ge=1, le=100, description="Primary health points")
    health_points_adjusted: Optional[int] = Field(None, ge=1, le=100, description="Adjusted health points after modifiers")
    strength_experience_tracks: int = Field(0, ge=0, le=10, description="Experience tracks for strength")
    dexterity_experience_tracks: int = Field(0, ge=0, le=10, description="Experience tracks for dexterity")
    intelligence_experience_tracks: int = Field(0, ge=0, le=10, description="Experience tracks for intelligence")
    mighty_blow_enabled: bool = Field(False, description="Whether the mighty blow ability is enabled")
    perfect_aim_enabled: bool = Field(False, description="Whether the perfect aim ability is enabled")    
    spell_caster_enabled: bool = Field(False, description="Whether the spell caster ability is enabled")  

    model_config = {
        "extra": "ignore"
    }

    @model_validator(mode="after")
    def set_primary_characteristic(self) -> "CharacteristicScores":
        # Only calculate primary characteristic if ALL three core stats are provided
        # This allows partial updates without triggering this logic
        if self.strength is not None and self.dexterity is not None and self.intelligence is not None:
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
    oil_count: int = Field(0, ge=0, le=20, description="Number of oils the adventurer has")
    food_count: int = Field(0, ge=0, le=10, description="Number of food items the adventurer has")    
    picks_count: int = Field(0, ge=0, le=20, description="Number of picks the adventurer has")  
    keys_count: int = Field(0, ge=0, le=10, description="Number of keys the adventurer has found in current dungeon")  
    levers_count: int = Field(0, ge=0, le=10, description="Number of levers the adventurer has pulled in current dungeon")
    poison_count: int = Field(0, ge=0, le=10, description="Number of times the adventurer has been poisoned in current dungeon")
    disease_count: int = Field(0, ge=0, le=10, description="Number of times the adventurer has been diseased in current dungeon")

class ArmorResponse(BaseModel):
    id: int = Field(..., description="Unique identifier for the armor item")
    name: str = Field(..., description="Name of the armor item")
    description: str = Field(..., description="Description of the armor item")
    slot: str = Field(..., description="Equipment slot this armor uses")
    as_type: str = Field(..., description="Type of armor (armor/shield)")
    as_value: int = Field(..., description="Armor/Shield protection value")
    gold_cost: int = Field(..., description="Gold cost of this armor")

    class Config:
        from_attributes = True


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
    armor_head: Optional[ArmorResponse] = Field(None, description="Equipped item in head slot")
    armor_back: Optional[ArmorResponse] = Field(None, description="Equipped item in back slot")
    armor_torso: Optional[ArmorResponse] = Field(None, description="Equipped item in torso slot")
    armor_arms: Optional[ArmorResponse] = Field(None, description="Equipped item in arms slot")
    armor_hands: Optional[ArmorResponse] = Field(None, description="Equipped item in hands slot")
    armor_main_hand: Optional[ArmorResponse] = Field(None, description="Equipped item in main hand slot")
    armor_off_hand: Optional[ArmorResponse] = Field(None, description="Equipped item in off hand slot")
    armor_waist: Optional[ArmorResponse] = Field(None, description="Equipped item in waist slot")
    armor_legs: Optional[ArmorResponse] = Field(None, description="Equipped item in legs slot")
    armor_feet: Optional[ArmorResponse] = Field(None, description="Equipped item in feet slot")
    
    # Damage Tracks for Armor/Shields/Weapons (Max 6)
    armor_head_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for head armor")
    armor_back_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for back armor")
    armor_torso_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for torso armor")
    armor_arms_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for arms armor")
    armor_hands_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for hands armor")
    armor_main_hand_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for main hand equipment")
    armor_off_hand_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for off hand equipment")
    armor_waist_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for waist armor")
    armor_legs_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for legs armor")
    armor_feet_damage_tracks: int = Field(0, ge=0, le=6, description="Damage tracks for feet armor")
    
    created_at: str = Field(..., description="The timestamp when the adventurer was created")


def get_armor_by_name(name: Optional[str], db: Session) -> Optional[ArmorResponse]:
    """Helper function to get armor or weapon object by name."""
    if not name:
        return None
    
    from models.armor import Armor
    from models.weapons import Weapon
    
    # First check if it's armor
    armor_item = db.query(Armor).filter(Armor.name == name).first()
    
    if armor_item:
        return ArmorResponse.model_validate(armor_item)
    
    # Then check if it's a weapon
    weapon_item = db.query(Weapon).filter(Weapon.name == name).first()
    
    if weapon_item:
        # Convert weapon to ArmorResponse format for frontend compatibility
        return ArmorResponse(
            id=weapon_item.id,
            name=weapon_item.name,
            description=weapon_item.description,
            slot="Main Hand",
            as_type="weapon",
            as_value=weapon_item.damage_modifier,
            gold_cost=weapon_item.gold_cost
        )
    
    return None


def apply_hero_path_modifiers(characteristics: CharacteristicScores, hero_path: HeroPath) -> CharacteristicScores:
    """Apply HeroPath modifiers to characteristic scores."""
    path_modifiers = HeroPathModifiers.get_path_modifiers(hero_path)
    
    # Apply characteristic bonuses with safe access
    characteristics.strength += path_modifiers["characteristics"].get("strength", 0)
    characteristics.dexterity += path_modifiers["characteristics"].get("dexterity", 0)
    characteristics.intelligence += path_modifiers["characteristics"].get("intelligence", 0)
    
    # Apply health points (set base health instead of adding)
    characteristics.health_points = path_modifiers.get("starting_health", 20)
    characteristics.health_points_adjusted = path_modifiers.get("starting_health", 20)
    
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
        reputation=path_modifiers.get("starting_reputation", 1),
        fate=path_modifiers.get("starting_fate", 3),
        life=path_modifiers.get("starting_life", 3),
        gold=path_modifiers.get("starting_gold", 30),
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
    
    # Ensure skills is always a list (never None)
    skills = adventurer_data.skills or []
    
    # First add all path skills with their configured values
    for skill, value in path_modifiers["skills"].items():
        skill_values[skill] = value
        if skill not in skills:
            skills.append(skill)
    
    # Add any additional skills from the request with default value 0
    for skill in skills:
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
        armor_head=get_armor_by_name(adventurer.armor_head, db),
        armor_back=get_armor_by_name(adventurer.armor_back, db),
        armor_torso=get_armor_by_name(adventurer.armor_torso, db),
        armor_arms=get_armor_by_name(adventurer.armor_arms, db),
        armor_hands=get_armor_by_name(adventurer.armor_hands, db),
        armor_main_hand=get_armor_by_name(adventurer.armor_main_hand, db),
        armor_off_hand=get_armor_by_name(adventurer.armor_off_hand, db),
        armor_waist=get_armor_by_name(adventurer.armor_waist, db),
        armor_legs=get_armor_by_name(adventurer.armor_legs, db),
        armor_feet=get_armor_by_name(adventurer.armor_feet, db),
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
            armor_head=get_armor_by_name(adventurer.armor_head, db),
            armor_back=get_armor_by_name(adventurer.armor_back, db),
            armor_torso=get_armor_by_name(adventurer.armor_torso, db),
            armor_arms=get_armor_by_name(adventurer.armor_arms, db),
            armor_hands=get_armor_by_name(adventurer.armor_hands, db),
            armor_main_hand=get_armor_by_name(adventurer.armor_main_hand, db),
            armor_off_hand=get_armor_by_name(adventurer.armor_off_hand, db),
            armor_waist=get_armor_by_name(adventurer.armor_waist, db),
            armor_legs=get_armor_by_name(adventurer.armor_legs, db),
            armor_feet=get_armor_by_name(adventurer.armor_feet, db),
            created_at=adventurer.created_at.isoformat()
        ))
    
    return response


@router.get("/{adventurer_id}", response_model=AdventurerResponse)
def get_adventurer(adventurer_id: str, db: Session = Depends(get_db)):
    """Get a single adventurer by ID."""
    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")
    
    # Get skills for this adventurer
    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value) for skill in skills]
    
    return AdventurerResponse(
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
        armor_head=get_armor_by_name(adventurer.armor_head, db),
        armor_back=get_armor_by_name(adventurer.armor_back, db),
        armor_torso=get_armor_by_name(adventurer.armor_torso, db),
        armor_arms=get_armor_by_name(adventurer.armor_arms, db),
        armor_hands=get_armor_by_name(adventurer.armor_hands, db),
        armor_main_hand=get_armor_by_name(adventurer.armor_main_hand, db),
        armor_off_hand=get_armor_by_name(adventurer.armor_off_hand, db),
        armor_waist=get_armor_by_name(adventurer.armor_waist, db),
        armor_legs=get_armor_by_name(adventurer.armor_legs, db),
        armor_feet=get_armor_by_name(adventurer.armor_feet, db),
        created_at=adventurer.created_at.isoformat()
    )


class AdventurerUpdate(BaseModel):
    characteristics: Optional[CharacteristicScores] = None
    reputation: Optional[int] = None
    fate: Optional[int] = None
    life: Optional[int] = None
    lawless_points: Optional[int] = None
    guild: Optional[bool] = None
    dual_wield: Optional[bool] = None
    gold: Optional[int] = None
    oil_count: Optional[int] = None
    food_count: Optional[int] = None
    picks_count: Optional[int] = None
    keys_count: Optional[int] = None
    levers_count: Optional[int] = None
    poison_count: Optional[int] = None
    disease_count: Optional[int] = None
    
    # Damage Tracks (0-6 max for armor/shields/weapons)
    armor_head_damage_tracks: Optional[int] = Field(None, ge=0, le=6)
    armor_back_damage_tracks: Optional[int] = Field(None, ge=0, le=6)
    armor_torso_damage_tracks: Optional[int] = Field(None, ge=0, le=6)
    armor_arms_damage_tracks: Optional[int] = Field(None, ge=0, le=6)
    armor_hands_damage_tracks: Optional[int] = Field(None, ge=0, le=6)
    armor_main_hand_damage_tracks: Optional[int] = Field(None, ge=0, le=6)
    armor_off_hand_damage_tracks: Optional[int] = Field(None, ge=0, le=6)
    armor_waist_damage_tracks: Optional[int] = Field(None, ge=0, le=6)
    armor_legs_damage_tracks: Optional[int] = Field(None, ge=0, le=6)
    armor_feet_damage_tracks: Optional[int] = Field(None, ge=0, le=6)

    model_config = {
        "extra": "ignore"
    }


@router.put("/{adventurer_id}", response_model=AdventurerResponse)
def update_adventurer(adventurer_id: str, adventurer_data: AdventurerUpdate, db: Session = Depends(get_db)):
    """Update an existing adventurer."""
    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")
    
    # Update characteristics only if they are provided
    if adventurer_data.characteristics is not None:
        if adventurer_data.characteristics.strength is not None:
            adventurer.strength = adventurer_data.characteristics.strength
        if adventurer_data.characteristics.dexterity is not None:
            adventurer.dexterity = adventurer_data.characteristics.dexterity
        if adventurer_data.characteristics.intelligence is not None:
            adventurer.intelligence = adventurer_data.characteristics.intelligence
        if adventurer_data.characteristics.primary_characteristic is not None:
            adventurer.primary_characteristic = adventurer_data.characteristics.primary_characteristic
        if adventurer_data.characteristics.health_points is not None:
            adventurer.health_points = adventurer_data.characteristics.health_points
        if adventurer_data.characteristics.health_points_adjusted is not None:
            adventurer.health_points_adjusted = adventurer_data.characteristics.health_points_adjusted
        
        # Sync star ratings to experience tracks (only if provided)
        if adventurer_data.characteristics.strength_experience_tracks is not None:
            adventurer.strength_experience_tracks = adventurer_data.characteristics.strength_experience_tracks
        if adventurer_data.characteristics.dexterity_experience_tracks is not None:
            adventurer.dexterity_experience_tracks = adventurer_data.characteristics.dexterity_experience_tracks
        if adventurer_data.characteristics.intelligence_experience_tracks is not None:
            adventurer.intelligence_experience_tracks = adventurer_data.characteristics.intelligence_experience_tracks
        if adventurer_data.characteristics.mighty_blow_enabled is not None:
            adventurer.mighty_blow_enabled = adventurer_data.characteristics.mighty_blow_enabled
        if adventurer_data.characteristics.perfect_aim_enabled is not None:
            adventurer.perfect_aim_enabled = adventurer_data.characteristics.perfect_aim_enabled
        if adventurer_data.characteristics.spell_caster_enabled is not None:
            adventurer.spell_caster_enabled = adventurer_data.characteristics.spell_caster_enabled
    
    # Update other fields if provided
    if adventurer_data.reputation is not None:
        adventurer.reputation = adventurer_data.reputation
    if adventurer_data.fate is not None:
        adventurer.fate = adventurer_data.fate
    if adventurer_data.life is not None:
        adventurer.life = adventurer_data.life
    if adventurer_data.lawless_points is not None:
        adventurer.lawless_points = adventurer_data.lawless_points
    if adventurer_data.guild is not None:
        adventurer.guild = adventurer_data.guild
    if adventurer_data.dual_wield is not None:
        adventurer.dual_wield = adventurer_data.dual_wield
    if adventurer_data.gold is not None:
        adventurer.gold = adventurer_data.gold
    if adventurer_data.oil_count is not None:
        adventurer.oil_count = adventurer_data.oil_count
    if adventurer_data.food_count is not None:
        adventurer.food_count = adventurer_data.food_count
    if adventurer_data.picks_count is not None:
        adventurer.picks_count = adventurer_data.picks_count
    if adventurer_data.keys_count is not None:
        adventurer.keys_count = adventurer_data.keys_count
    if adventurer_data.levers_count is not None:
        adventurer.levers_count = adventurer_data.levers_count
    if adventurer_data.poison_count is not None:
        adventurer.poison_count = adventurer_data.poison_count
    if adventurer_data.disease_count is not None:
        adventurer.disease_count = adventurer_data.disease_count
    
    # Update equipment damage tracks if provided
    if adventurer_data.armor_head_damage_tracks is not None:
        adventurer.armor_head_damage_tracks = adventurer_data.armor_head_damage_tracks
    if adventurer_data.armor_back_damage_tracks is not None:
        adventurer.armor_back_damage_tracks = adventurer_data.armor_back_damage_tracks
    if adventurer_data.armor_torso_damage_tracks is not None:
        adventurer.armor_torso_damage_tracks = adventurer_data.armor_torso_damage_tracks
    if adventurer_data.armor_arms_damage_tracks is not None:
        adventurer.armor_arms_damage_tracks = adventurer_data.armor_arms_damage_tracks
    if adventurer_data.armor_hands_damage_tracks is not None:
        adventurer.armor_hands_damage_tracks = adventurer_data.armor_hands_damage_tracks
    if adventurer_data.armor_main_hand_damage_tracks is not None:
        adventurer.armor_main_hand_damage_tracks = adventurer_data.armor_main_hand_damage_tracks
    if adventurer_data.armor_off_hand_damage_tracks is not None:
        adventurer.armor_off_hand_damage_tracks = adventurer_data.armor_off_hand_damage_tracks
    if adventurer_data.armor_waist_damage_tracks is not None:
        adventurer.armor_waist_damage_tracks = adventurer_data.armor_waist_damage_tracks
    if adventurer_data.armor_legs_damage_tracks is not None:
        adventurer.armor_legs_damage_tracks = adventurer_data.armor_legs_damage_tracks
    if adventurer_data.armor_feet_damage_tracks is not None:
        adventurer.armor_feet_damage_tracks = adventurer_data.armor_feet_damage_tracks
    
    db.commit()
    db.refresh(adventurer)
    
    # Get updated skills
    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value) for skill in skills]
    
    return AdventurerResponse(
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
        armor_head=get_armor_by_name(adventurer.armor_head, db),
        armor_back=get_armor_by_name(adventurer.armor_back, db),
        armor_torso=get_armor_by_name(adventurer.armor_torso, db),
        armor_arms=get_armor_by_name(adventurer.armor_arms, db),
        armor_hands=get_armor_by_name(adventurer.armor_hands, db),
        armor_main_hand=get_armor_by_name(adventurer.armor_main_hand, db),
        armor_off_hand=get_armor_by_name(adventurer.armor_off_hand, db),
        armor_waist=get_armor_by_name(adventurer.armor_waist, db),
        armor_legs=get_armor_by_name(adventurer.armor_legs, db),
        armor_feet=get_armor_by_name(adventurer.armor_feet, db),
        created_at=adventurer.created_at.isoformat()
    )


