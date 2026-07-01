from __future__ import annotations
from enum import Enum
from api.routes.enums import PrimaryCharacteristic, HeroPath, Skill, ArmorSlot
from api.routes.hero_path_config import HeroPathModifiers
from engine.belt_check import execute_belt_check, BeltCheckResult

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
    free_skills: list[Skill] = Field(default_factory=list, description="Two skills with rank 0 that will each get +5 bonus")
    oil_count: int = Field(0, ge=0, le=20, description="Number of oils the adventurer has")
    food_count: int = Field(0, ge=0, le=10, description="Number of food items the adventurer has")    
    picks_count: int = Field(0, ge=0, le=20, description="Number of picks the adventurer has")  
    keys_count: int = Field(0, ge=0, le=10, description="Number of keys the adventurer has found in current dungeon")  
    levers_count: int = Field(0, ge=0, le=10, description="Number of levers the adventurer has pulled in current dungeon")
    poison_count: int = Field(0, ge=0, le=10, description="Number of times the adventurer has been poisoned in current dungeon")
    disease_count: int = Field(0, ge=0, le=10, description="Number of times the adventurer has been diseased in current dungeon")
    use_intro_quest: bool = Field(False, description="Whether the user opted into the introductory quest chain")

class ArmorResponse(BaseModel):
    id: int = Field(..., description="Unique identifier for the armor item")
    name: str = Field(..., description="Name of the armor item")
    description: str = Field(..., description="Description of the armor item")
    slot: str = Field(..., description="Equipment slot this armor uses")
    as_type: str = Field(..., description="Type of armor (armor/shield)")
    as_value: int = Field(..., description="Armor/Shield protection value")
    gold_cost: int = Field(..., description="Gold cost of this armor")
    fix_cost: int = Field(0, description="Cost to fix one damage track")
    damage_tracks: Optional[int] = Field(None, ge=0, le=6, description="Current damage tracks on this equipped item")

    class Config:
        from_attributes = True


class SkillResponse(BaseModel):
    skill: Skill = Field(..., description="The skill name")
    rank: int = Field(..., description="The rank/proficiency level for this skill")
    experience_tracks: int = Field(0, ge=0, le=10, description="Experience tracks for this skill")


class BeltItemResponse(BaseModel):
    id: str = Field(..., description="Unique identifier for the belt item")
    slot: int = Field(..., ge=1, le=5, description="Belt slot number (1-5)")
    item_name: str = Field(..., description="Name of the item in this belt slot")
    d10_range: str = Field(..., description="D10 roll range to retrieve this item")

    class Config:
        from_attributes = True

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

    # Belt items
    belt_items: list[BeltItemResponse] = Field(default_factory=list, description="Items stored in belt slots")

    # Backpacks
    equipment_backpack: list = Field(default_factory=list, description="Equipment backpack items (weapons/armor/shields with damage tracks)")
    item_backpack: list = Field(default_factory=list, description="Item backpack slots (consumables/misc items)")

    created_at: str = Field(..., description="The timestamp when the adventurer was created")


def get_belt_items_response(adventurer_id: str, db: Session) -> list[BeltItemResponse]:
    """Helper function to format belt items with d10 ranges."""
    from models.belt_item import BeltItem

    belt_items = db.query(BeltItem).filter(BeltItem.adventurer_id == adventurer_id).order_by(BeltItem.slot).all()

    response = []
    d10_ranges = {
        1: "1-2",
        2: "3-4",
        3: "5-6",
        4: "7-8",
        5: "9-10"
    }

    for item in belt_items:
        response.append(BeltItemResponse(
            id=item.id,
            slot=item.slot,
            item_name=item.item_name,
            d10_range=d10_ranges.get(item.slot, "")
        ))

    return response


def get_equipment_backpack_response(adventurer_id: str, db: Session) -> list:
    from models.equipment_backpack import EquipmentBackpackItem
    from models.armor import Armor
    from models.weapons import Weapon
    from api.routes.equipment_backpack import EquipmentBackpackItemResponse

    items = db.query(EquipmentBackpackItem).filter(
        EquipmentBackpackItem.adventurer_id == adventurer_id
    ).order_by(EquipmentBackpackItem.slot).all()

    result = []
    for item in items:
        if item.armor_template_id:
            t = db.query(Armor).filter(Armor.id == item.armor_template_id).first()
            if t:
                result.append(EquipmentBackpackItemResponse(
                    id=item.id, slot=item.slot, name=t.name,
                    item_category=t.as_type, armor_template_id=t.id,
                    weapon_template_id=None, as_value=t.as_value,
                    gold_cost=t.gold_cost, fix_cost=t.fix_cost,
                    damage_tracks=item.damage_tracks or 0,
                    armor_slot=t.slot.value if hasattr(t, 'slot') else None
                ))
        elif item.weapon_template_id:
            t = db.query(Weapon).filter(Weapon.id == item.weapon_template_id).first()
            if t:
                result.append(EquipmentBackpackItemResponse(
                    id=item.id, slot=item.slot, name=t.name,
                    item_category="weapon", armor_template_id=None,
                    weapon_template_id=t.id, damage_modifier=t.damage_modifier,
                    gold_cost=t.gold_cost, fix_cost=t.fix_cost,
                    damage_tracks=item.damage_tracks or 0,
                    armor_slot="Weapon",
                ))
    return result


def get_item_backpack_response(adventurer_id: str, db: Session) -> list:
    from models.item_backpack import ItemBackpackSlot
    from models.custom_item_slot import CustomItemSlot
    from models.items import Items
    from api.routes.item_backpack import ItemBackpackSlotResponse

    slots = db.query(ItemBackpackSlot).filter(
        ItemBackpackSlot.adventurer_id == adventurer_id
    ).order_by(ItemBackpackSlot.slot).all()

    result = []
    for s in slots:
        t = db.query(Items).filter(Items.id == s.item_template_id).first()
        if t:
            result.append(ItemBackpackSlotResponse(
                id=s.id, slot=s.slot, item_template_id=t.id,
                item_name=t.name, quantity=s.quantity, gold_value=t.gold_value
            ))

    custom_slots = db.query(CustomItemSlot).filter(
        CustomItemSlot.adventurer_id == adventurer_id
    ).order_by(CustomItemSlot.slot).all()
    for s in custom_slots:
        result.append(ItemBackpackSlotResponse(
            id=s.id, slot=s.slot, item_template_id=0,
            item_name=s.item_name, quantity=s.quantity, gold_value=s.gp_value,
        ))

    result.sort(key=lambda r: r.slot)
    return result


def get_equipped_item_response(equipped_item_id: Optional[str], db: Session) -> Optional[ArmorResponse]:
    """Helper function to get armor or weapon object from an EquippedItem ID."""
    if not equipped_item_id:
        return None

    from models.equipped_item import EquippedItem
    from models.armor import Armor
    from models.weapons import Weapon

    equipped_item = db.query(EquippedItem).filter(EquippedItem.id == equipped_item_id).first()
    if not equipped_item:
        return None

    # Check if it's armor
    if equipped_item.armor_template_id:
        armor_item = db.query(Armor).filter(Armor.id == equipped_item.armor_template_id).first()
        if armor_item:
            return ArmorResponse(
                id=armor_item.id,
                name=armor_item.name,
                description=armor_item.description,
                slot=armor_item.slot,
                as_type=armor_item.as_type,
                as_value=armor_item.as_value,
                gold_cost=armor_item.gold_cost,
                fix_cost=armor_item.fix_cost,
                damage_tracks=equipped_item.damage_tracks
            )

    # Check if it's a weapon
    if equipped_item.weapon_template_id:
        weapon_item = db.query(Weapon).filter(Weapon.id == equipped_item.weapon_template_id).first()
        if weapon_item:
            return ArmorResponse(
                id=weapon_item.id,
                name=weapon_item.name,
                description=weapon_item.description,
                slot="Main Hand",
                as_type="weapon",
                as_value=weapon_item.damage_modifier,
                gold_cost=weapon_item.gold_cost,
                fix_cost=weapon_item.fix_cost,
                damage_tracks=equipped_item.damage_tracks
            )

    return None


def apply_hero_path_modifiers(characteristics: CharacteristicScores, hero_path: HeroPath) -> CharacteristicScores:
    """Apply HeroPath modifiers to characteristic scores."""
    path_modifiers = HeroPathModifiers.get_path_modifiers(hero_path)
    
    # Apply characteristic bonuses with safe access
    characteristics.strength = (characteristics.strength or 0) + path_modifiers["characteristics"].get("strength", 0)
    characteristics.dexterity = (characteristics.dexterity or 0) + path_modifiers["characteristics"].get("dexterity", 0)
    characteristics.intelligence = (characteristics.intelligence or 0) + path_modifiers["characteristics"].get("intelligence", 0)
    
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
    from models.weapons import Weapon
    from models.equipped_item import EquippedItem

    # Map ArmorSlot enum values to armor slot field names
    slot_field_mapping = {
        ArmorSlot.head: "armor_head_id",
        ArmorSlot.back: "armor_back_id",
        ArmorSlot.torso: "armor_torso_id",
        ArmorSlot.arms: "armor_arms_id",
        ArmorSlot.hands: "armor_hands_id",
        ArmorSlot.main_hand: "armor_main_hand_id",
        ArmorSlot.off_hand: "armor_off_hand_id",
        ArmorSlot.waist: "armor_waist_id",
        ArmorSlot.legs: "armor_legs_id",
        ArmorSlot.feet: "armor_feet_id",
    }

    # Create adventurer instance first (without armor slots)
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
        use_intro_quest=adventurer_data.use_intro_quest,
    )

    db.add(adventurer)
    db.commit()
    db.refresh(adventurer)

    # Create EquippedItem records for starting equipment and link them to armor slots
    # Assign starting weapon to main hand
    if "starting_weapon" in path_modifiers:
        weapon_name = path_modifiers["starting_weapon"]
        weapon_item = db.query(Weapon).filter(Weapon.name == weapon_name).first()
        if weapon_item:
            equipped = EquippedItem(
                adventurer_id=adventurer.id,
                weapon_template_id=weapon_item.id,
                slot=ArmorSlot.main_hand,
                damage_tracks=0
            )
            db.add(equipped)
            db.commit()
            db.refresh(equipped)
            adventurer.armor_main_hand_id = equipped.id

    # Map starting armor items
    if "starting_armor" in path_modifiers:
        for armor_name in path_modifiers["starting_armor"]:
            armor_item = db.query(Armor).filter(Armor.name == armor_name).first()
            if armor_item:
                try:
                    armor_slot = ArmorSlot(armor_item.slot)
                    if armor_slot in slot_field_mapping:
                        equipped = EquippedItem(
                            adventurer_id=adventurer.id,
                            armor_template_id=armor_item.id,
                            slot=armor_slot,
                            damage_tracks=0
                        )
                        db.add(equipped)
                        db.commit()
                        db.refresh(equipped)
                        slot_field = slot_field_mapping[armor_slot]
                        setattr(adventurer, slot_field, equipped.id)
                except ValueError:
                    pass

    # Add starting belt items
    if "starting_belt_items" in path_modifiers:
        from models.belt_item import BeltItem
        belt_slot = 1
        for item_name in path_modifiers["starting_belt_items"]:
            if belt_slot <= 5:
                belt_item = BeltItem(
                    adventurer_id=adventurer.id,
                    slot=belt_slot,
                    item_name=item_name
                )
                db.add(belt_item)
                belt_slot += 1
        db.commit()

    db.commit()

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
    
    # Apply free skill bonuses: for each skill in free_skills that currently has rank 0, add +5
    for free_skill in adventurer_data.free_skills:
        if free_skill in skill_values and skill_values[free_skill] == 0:
            skill_values[free_skill] += 5
        elif free_skill not in skill_values:
            skill_values[free_skill] = 5
    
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
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]

    # Get equipped items with damage tracks
    from models.equipped_item import EquippedItem
    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )


@router.get("", response_model=list[AdventurerResponse])
def get_all_adventurers(db: Session = Depends(get_db)):
    """Get a list of all created adventurers."""
    from models.equipped_item import EquippedItem

    adventurers = db.query(Adventurer).all()

    response = []
    for adventurer in adventurers:
        # Get skills for this adventurer
        skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
        skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]

        # Get equipped items with damage tracks
        equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
            armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
            armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
            armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
            armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
            armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
            armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
            armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
            armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
            armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
            armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
            armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
            armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
            armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
            armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
            armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
            armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
            armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
            armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
            armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
            armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
            belt_items=get_belt_items_response(adventurer.id, db),
            equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
            item_backpack=get_item_backpack_response(adventurer.id, db),
            created_at=adventurer.created_at.isoformat()
        ))

    return response


@router.get("/{adventurer_id}", response_model=AdventurerResponse)
def get_adventurer(adventurer_id: str, db: Session = Depends(get_db)):
    """Get a single adventurer by ID."""
    from models.equipped_item import EquippedItem

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()

    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    # Get skills for this adventurer
    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]

    # Get equipped items with damage tracks
    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )

@router.delete("/{adventurer_id}")
def delete_adventurer(adventurer_id: str, db: Session = Depends(get_db)):
    """Delete an adventurer and all associated records by ID."""
    from models.belt_item import BeltItem
    from models.equipped_item import EquippedItem
    from models.equipment_backpack import EquipmentBackpackItem
    from models.item_backpack import ItemBackpackSlot
    from models.custom_item_slot import CustomItemSlot

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()

    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    # Delete all associated records
    db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer_id).delete()
    db.query(BeltItem).filter(BeltItem.adventurer_id == adventurer_id).delete()
    db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer_id).delete()
    db.query(EquipmentBackpackItem).filter(EquipmentBackpackItem.adventurer_id == adventurer_id).delete()
    db.query(ItemBackpackSlot).filter(ItemBackpackSlot.adventurer_id == adventurer_id).delete()
    db.query(CustomItemSlot).filter(CustomItemSlot.adventurer_id == adventurer_id).delete()

    # Delete the adventurer itself
    db.delete(adventurer)
    db.commit()

    return {"message": "Adventurer deleted successfully"}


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

    # Skills with experience tracks
    skills: Optional[list[dict]] = Field(None, description="List of skills with experience_tracks to update")

    model_config = {
        "extra": "ignore"
    }


class EquipRequest(BaseModel):
    armor_id: Optional[int] = Field(None, description="ID of armor to equip")
    weapon_id: Optional[int] = Field(None, description="ID of weapon to equip")
    slot: str = Field(..., description="Target equipment slot (e.g. 'Legs', 'Off Hand', 'Main Hand')")
    damage_tracks: Optional[int] = Field(None, ge=0, le=6, description="Initial damage tracks for the item")
    backpack_slot: Optional[int] = Field(None, description="Backpack slot to remove item from after equipping")

    model_config = {
        "extra": "ignore"
    }


class HPAdjustmentRequest(BaseModel):
    adjustment: int = Field(..., description="Amount to adjust HP by (positive for heal, negative for damage)")

    model_config = {
        "extra": "ignore"
    }


class RepairRequest(BaseModel):
    pips_to_remove: int = Field(..., ge=1, description="Number of damage pips to repair")

    model_config = {
        "extra": "ignore"
    }


class NeededPurchaseItem(BaseModel):
    needed_id: int
    quantity: int = Field(..., ge=1)


class BuyNeededRequest(BaseModel):
    purchases: list[NeededPurchaseItem]


class MarketPurchaseItem(BaseModel):
    table: str  # "A", "W", "TA", "TB", or "TC"
    item_id: int
    gold_cost: int = Field(..., ge=0)


class BuyMarketRequest(BaseModel):
    purchases: list[MarketPurchaseItem]


class TrainingSkillEntry(BaseModel):
    skill: str  # matches Skill enum value e.g. "Agility"
    pips: int = Field(..., ge=1)

class TrainingCharEntry(BaseModel):
    characteristic: str  # "strength", "dexterity", or "intelligence"
    pips: int = Field(..., ge=1)

class TrainingRequest(BaseModel):
    skill_entries: list[TrainingSkillEntry] = []
    char_entries: list[TrainingCharEntry] = []
    hp_pips: int = Field(0, ge=0)


@router.put("/{adventurer_id}", response_model=AdventurerResponse)
def update_adventurer(adventurer_id: str, adventurer_data: AdventurerUpdate, db: Session = Depends(get_db)):
    """Update an existing adventurer."""
    from models.equipped_item import EquippedItem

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

    # Update equipment damage tracks via EquippedItem records
    slot_damage_mapping = {
        ArmorSlot.head: adventurer_data.armor_head_damage_tracks,
        ArmorSlot.back: adventurer_data.armor_back_damage_tracks,
        ArmorSlot.torso: adventurer_data.armor_torso_damage_tracks,
        ArmorSlot.arms: adventurer_data.armor_arms_damage_tracks,
        ArmorSlot.hands: adventurer_data.armor_hands_damage_tracks,
        ArmorSlot.main_hand: adventurer_data.armor_main_hand_damage_tracks,
        ArmorSlot.off_hand: adventurer_data.armor_off_hand_damage_tracks,
        ArmorSlot.waist: adventurer_data.armor_waist_damage_tracks,
        ArmorSlot.legs: adventurer_data.armor_legs_damage_tracks,
        ArmorSlot.feet: adventurer_data.armor_feet_damage_tracks,
    }

    for slot, damage_tracks in slot_damage_mapping.items():
        if damage_tracks is not None:
            equipped_item = db.query(EquippedItem).filter(
                EquippedItem.adventurer_id == adventurer.id,
                EquippedItem.slot == slot
            ).first()
            if equipped_item:
                equipped_item.damage_tracks = damage_tracks

    # Update skill experience tracks and ranks if provided
    if adventurer_data.skills is not None:
        for skill_update in adventurer_data.skills:
            skill_name = skill_update.get('skill')
            experience_tracks = skill_update.get('experience_tracks', 0)
            new_rank = skill_update.get('rank')

            if skill_name:
                adventurer_skill = db.query(AdventurerSkill).filter(
                    AdventurerSkill.adventurer_id == adventurer.id,
                    AdventurerSkill.skill == skill_name
                ).first()
                if adventurer_skill:
                    if new_rank is not None:
                        adventurer_skill.value = new_rank
                    adventurer_skill.experience_tracks = experience_tracks
                else:
                    # Create new skill record if it doesn't exist yet
                    try:
                        skill_enum = Skill(skill_name)
                        new_skill = AdventurerSkill(
                            adventurer_id=adventurer.id,
                            skill=skill_enum,
                            value=new_rank if new_rank is not None else 0,
                            experience_tracks=experience_tracks
                        )
                        db.add(new_skill)
                    except ValueError:
                        # Invalid skill name, skip
                        pass

    db.commit()
    db.refresh(adventurer)

    # Get updated skills
    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]

    # Get equipped items with damage tracks
    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )


@router.post("/{adventurer_id}/equip", response_model=AdventurerResponse)
def equip_item(adventurer_id: str, equip_data: EquipRequest, db: Session = Depends(get_db)):
    """Equip an armor piece or weapon to a specific slot."""
    from models.equipped_item import EquippedItem
    from models.armor import Armor
    from models.weapons import Weapon

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    # Validate target slot
    try:
        target_slot = ArmorSlot(equip_data.slot)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid slot: {equip_data.slot}")

    slot_field_mapping = {
        ArmorSlot.head: "armor_head_id",
        ArmorSlot.back: "armor_back_id",
        ArmorSlot.torso: "armor_torso_id",
        ArmorSlot.arms: "armor_arms_id",
        ArmorSlot.hands: "armor_hands_id",
        ArmorSlot.main_hand: "armor_main_hand_id",
        ArmorSlot.off_hand: "armor_off_hand_id",
        ArmorSlot.waist: "armor_waist_id",
        ArmorSlot.legs: "armor_legs_id",
        ArmorSlot.feet: "armor_feet_id",
    }

    slot_field = slot_field_mapping[target_slot]

    # Remove existing item from the slot if present
    old_equipped_id = getattr(adventurer, slot_field)
    if old_equipped_id:
        old_item = db.query(EquippedItem).filter(EquippedItem.id == old_equipped_id).first()
        if old_item:
            db.delete(old_item)

    if equip_data.armor_id is not None:
        armor = db.query(Armor).filter(Armor.id == equip_data.armor_id).first()
        if not armor:
            raise HTTPException(status_code=404, detail="Armor not found")

        # Slot must match armor's designated slot
        if armor.slot.value != equip_data.slot:
            raise HTTPException(
                status_code=400,
                detail=f"This armor belongs to the {armor.slot.value} slot, not {equip_data.slot}"
            )

        # Shield restriction: shields can only go to Off Hand
        if armor.as_type == "shield" and equip_data.slot != "Off Hand":
            raise HTTPException(status_code=400, detail="Shields can only be equipped in the Off Hand slot")

        equipped = EquippedItem(
            adventurer_id=adventurer_id,
            armor_template_id=armor.id,
            slot=target_slot,
            damage_tracks=equip_data.damage_tracks or 0
        )

    elif equip_data.weapon_id is not None:
        weapon = db.query(Weapon).filter(Weapon.id == equip_data.weapon_id).first()
        if not weapon:
            raise HTTPException(status_code=404, detail="Weapon not found")

        # Weapons can only go to main hand or off hand
        if target_slot not in (ArmorSlot.main_hand, ArmorSlot.off_hand):
            raise HTTPException(status_code=400, detail="Weapons can only be equipped in Main Hand or Off Hand")

        # Two-handed weapon restriction
        if not weapon.one_handed:
            if target_slot != ArmorSlot.main_hand:
                raise HTTPException(status_code=400, detail="Two-handed weapons can only be equipped in the Main Hand slot")
            if adventurer.armor_off_hand_id:
                raise HTTPException(status_code=400, detail="Two-handed weapons require the Off Hand slot to be empty")

        equipped = EquippedItem(
            adventurer_id=adventurer_id,
            weapon_template_id=weapon.id,
            slot=target_slot,
            damage_tracks=equip_data.damage_tracks or 0
        )
    else:
        raise HTTPException(status_code=400, detail="Must provide armor_id or weapon_id")

    db.add(equipped)
    db.commit()
    db.refresh(equipped)

    # Update adventurer slot reference
    setattr(adventurer, slot_field, equipped.id)

    # Remove from equipment backpack if item was dragged from there
    if equip_data.backpack_slot is not None:
        from models.equipment_backpack import EquipmentBackpackItem as EBItem
        bp_item = db.query(EBItem).filter(
            EBItem.adventurer_id == adventurer_id,
            EBItem.slot == equip_data.backpack_slot,
        ).first()
        if bp_item:
            db.delete(bp_item)

    db.commit()
    db.refresh(adventurer)

    # Build response
    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]

    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )


@router.delete("/{adventurer_id}/equipment/{slot}", response_model=AdventurerResponse)
def sell_equipment(adventurer_id: str, slot: str, db: Session = Depends(get_db)):
    """Remove an equipped item from a slot and add its gold cost to the adventurer's gold."""
    from models.equipped_item import EquippedItem
    from models.armor import Armor
    from models.weapons import Weapon

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    try:
        target_slot = ArmorSlot(slot)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid slot: {slot}")

    slot_field_mapping = {
        ArmorSlot.head: "armor_head_id",
        ArmorSlot.back: "armor_back_id",
        ArmorSlot.torso: "armor_torso_id",
        ArmorSlot.arms: "armor_arms_id",
        ArmorSlot.hands: "armor_hands_id",
        ArmorSlot.main_hand: "armor_main_hand_id",
        ArmorSlot.off_hand: "armor_off_hand_id",
        ArmorSlot.waist: "armor_waist_id",
        ArmorSlot.legs: "armor_legs_id",
        ArmorSlot.feet: "armor_feet_id",
    }

    slot_field = slot_field_mapping[target_slot]
    equipped_id = getattr(adventurer, slot_field)

    if not equipped_id:
        raise HTTPException(status_code=404, detail="No item equipped in that slot")

    equipped_item = db.query(EquippedItem).filter(EquippedItem.id == equipped_id).first()
    if not equipped_item:
        raise HTTPException(status_code=404, detail="Equipped item not found")

    damage_tracks = equipped_item.damage_tracks or 0
    gold_value = 0
    if equipped_item.armor_template_id:
        armor_item = db.query(Armor).filter(Armor.id == equipped_item.armor_template_id).first()
        if armor_item:
            gold_value = max(0, armor_item.gold_cost - damage_tracks * armor_item.fix_cost)
    elif equipped_item.weapon_template_id:
        weapon_item = db.query(Weapon).filter(Weapon.id == equipped_item.weapon_template_id).first()
        if weapon_item:
            gold_value = max(0, weapon_item.gold_cost - damage_tracks * weapon_item.fix_cost)

    setattr(adventurer, slot_field, None)
    db.delete(equipped_item)
    adventurer.gold += gold_value
    db.commit()
    db.refresh(adventurer)

    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]
    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )


@router.post("/{adventurer_id}/equipment/{slot}/repair", response_model=AdventurerResponse)
def repair_equipment(adventurer_id: str, slot: str, request: RepairRequest, db: Session = Depends(get_db)):
    """Repair an equipped item by removing damage pips and deducting the fix cost from the adventurer's gold."""
    from models.equipped_item import EquippedItem
    from models.armor import Armor
    from models.weapons import Weapon

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    try:
        target_slot = ArmorSlot(slot)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid slot: {slot}")

    slot_field_mapping = {
        ArmorSlot.head: "armor_head_id",
        ArmorSlot.back: "armor_back_id",
        ArmorSlot.torso: "armor_torso_id",
        ArmorSlot.arms: "armor_arms_id",
        ArmorSlot.hands: "armor_hands_id",
        ArmorSlot.main_hand: "armor_main_hand_id",
        ArmorSlot.off_hand: "armor_off_hand_id",
        ArmorSlot.waist: "armor_waist_id",
        ArmorSlot.legs: "armor_legs_id",
        ArmorSlot.feet: "armor_feet_id",
    }

    slot_field = slot_field_mapping[target_slot]
    equipped_id = getattr(adventurer, slot_field)

    if not equipped_id:
        raise HTTPException(status_code=404, detail="No item equipped in that slot")

    equipped_item = db.query(EquippedItem).filter(EquippedItem.id == equipped_id).first()
    if not equipped_item:
        raise HTTPException(status_code=404, detail="Equipped item not found")

    fix_cost = 0
    if equipped_item.armor_template_id:
        armor_item = db.query(Armor).filter(Armor.id == equipped_item.armor_template_id).first()
        if armor_item:
            fix_cost = armor_item.fix_cost
    elif equipped_item.weapon_template_id:
        weapon_item = db.query(Weapon).filter(Weapon.id == equipped_item.weapon_template_id).first()
        if weapon_item:
            fix_cost = weapon_item.fix_cost

    total_cost = fix_cost * request.pips_to_remove
    adventurer.gold -= total_cost

    current_damage = equipped_item.damage_tracks or 0
    equipped_item.damage_tracks = max(0, current_damage - request.pips_to_remove)

    db.commit()
    db.refresh(adventurer)

    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]
    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )


@router.post("/{adventurer_id}/train", response_model=AdventurerResponse)
def train_adventurer(adventurer_id: str, request: TrainingRequest, db: Session = Depends(get_db)):
    """Shade experience track pips via paid training. Total pips <= adventurer REP."""
    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    total_pips = (
        sum(e.pips for e in request.skill_entries)
        + sum(e.pips for e in request.char_entries)
        + request.hp_pips
    )
    if total_pips == 0:
        raise HTTPException(status_code=400, detail="No training selected")
    if total_pips > adventurer.reputation:
        raise HTTPException(
            status_code=400,
            detail=f"Total pips ({total_pips}) exceeds REP ({adventurer.reputation})"
        )

    skill_cost = sum(e.pips for e in request.skill_entries) * 200
    char_cost = sum(e.pips for e in request.char_entries) * 2000
    hp_cost = request.hp_pips * 20000
    total_cost = skill_cost + char_cost + hp_cost

    if adventurer.gold < total_cost:
        raise HTTPException(status_code=400, detail="Not enough gold")

    # Apply skill pips
    for entry in request.skill_entries:
        try:
            skill_enum = Skill(entry.skill)
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Unknown skill: {entry.skill}")
        adv_skill = db.query(AdventurerSkill).filter(
            AdventurerSkill.adventurer_id == adventurer_id,
            AdventurerSkill.skill == skill_enum,
        ).first()
        if not adv_skill:
            raise HTTPException(status_code=404, detail=f"Skill {entry.skill} not found on this adventurer")
        adv_skill.experience_tracks = min(10, adv_skill.experience_tracks + entry.pips)
        db.add(adv_skill)

    # Apply characteristic experience track pips
    for entry in request.char_entries:
        if entry.characteristic == "strength":
            adventurer.strength_experience_tracks = min(10, adventurer.strength_experience_tracks + entry.pips)
        elif entry.characteristic == "dexterity":
            adventurer.dexterity_experience_tracks = min(10, adventurer.dexterity_experience_tracks + entry.pips)
        elif entry.characteristic == "intelligence":
            adventurer.intelligence_experience_tracks = min(10, adventurer.intelligence_experience_tracks + entry.pips)
        else:
            raise HTTPException(status_code=400, detail=f"Unknown characteristic: {entry.characteristic}")

    # Apply HP pips (increases both max and current HP)
    if request.hp_pips > 0:
        adventurer.health_points += request.hp_pips
        adventurer.health_points_adjusted += request.hp_pips

    adventurer.gold -= total_cost
    db.add(adventurer)
    db.commit()
    db.refresh(adventurer)

    from models.adventurer_skill import AdventurerSkill as _AdventurerSkill
    from models.equipped_item import EquippedItem
    skills = db.query(_AdventurerSkill).filter(_AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]
    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )


@router.post("/{adventurer_id}/buy-market-items", response_model=AdventurerResponse)
def buy_market_items(adventurer_id: str, request: BuyMarketRequest, db: Session = Depends(get_db)):
    """Purchase items found via Search the Market (Tables A, W, TA, TB, TC)."""
    from models.equipment_backpack import EquipmentBackpackItem
    from models.belt_item import BeltItem
    from models.armor import Armor
    from models.weapons import Weapon
    from models.treasure_a import TreasureA
    from models.treasure_b import TreasureB
    from models.treasure_c import TreasureC

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    total_cost = sum(p.gold_cost for p in request.purchases)
    if adventurer.gold < total_cost:
        raise HTTPException(status_code=400, detail="Not enough gold")

    # Track slots used within this request to avoid double-assignment
    occupied_bp_slots = {
        item.slot for item in db.query(EquipmentBackpackItem).filter(
            EquipmentBackpackItem.adventurer_id == adventurer_id
        ).all()
    }
    occupied_belt_slots = {
        item.slot for item in db.query(BeltItem).filter(
            BeltItem.adventurer_id == adventurer_id
        ).all()
    }

    for purchase in request.purchases:
        if purchase.table == "A":
            armor = db.query(Armor).filter(Armor.id == purchase.item_id).first()
            if not armor:
                raise HTTPException(status_code=404, detail=f"Armor {purchase.item_id} not found")
            bp_slot = next((s for s in range(1, 11) if s not in occupied_bp_slots), None)
            if bp_slot is None:
                raise HTTPException(status_code=400, detail=f"No free equipment backpack slot for {armor.name}")
            db.add(EquipmentBackpackItem(
                adventurer_id=adventurer_id,
                slot=bp_slot,
                armor_template_id=armor.id,
                damage_tracks=0,
            ))
            occupied_bp_slots.add(bp_slot)

        elif purchase.table == "W":
            weapon = db.query(Weapon).filter(Weapon.id == purchase.item_id).first()
            if not weapon:
                raise HTTPException(status_code=404, detail=f"Weapon {purchase.item_id} not found")
            bp_slot = next((s for s in range(1, 11) if s not in occupied_bp_slots), None)
            if bp_slot is None:
                raise HTTPException(status_code=400, detail=f"No free equipment backpack slot for {weapon.name}")
            db.add(EquipmentBackpackItem(
                adventurer_id=adventurer_id,
                slot=bp_slot,
                weapon_template_id=weapon.id,
                damage_tracks=0,
            ))
            occupied_bp_slots.add(bp_slot)

        elif purchase.table in ("TA", "TB", "TC"):
            model_map = {"TA": TreasureA, "TB": TreasureB, "TC": TreasureC}
            treasure_model = model_map[purchase.table]
            treasure = db.query(treasure_model).filter(treasure_model.id == purchase.item_id).first()
            if not treasure:
                raise HTTPException(status_code=404, detail=f"Treasure item {purchase.item_id} not found")
            # Consumable (has apply_to or non-zero modifier) → belt slot
            is_consumable = bool(treasure.apply_to) or bool(treasure.modifier and treasure.modifier != 0)
            if is_consumable:
                belt_slot = next((s for s in range(1, 6) if s not in occupied_belt_slots), None)
                if belt_slot is None:
                    raise HTTPException(status_code=400, detail=f"No free belt slot for {treasure.treasure_name}")
                db.add(BeltItem(
                    adventurer_id=adventurer_id,
                    slot=belt_slot,
                    item_name=treasure.treasure_name,
                ))
                occupied_belt_slots.add(belt_slot)
            # Monetary items (Silver Pieces, Objective): gold_cost is 0 (frontend sends 0),
            # adventurer gains gold_cost=0 so no change needed beyond deducting 0gp
        else:
            raise HTTPException(status_code=400, detail=f"Unknown table: {purchase.table}")

    adventurer.gold -= total_cost
    db.add(adventurer)
    db.commit()
    db.refresh(adventurer)

    from models.adventurer_skill import AdventurerSkill
    from models.equipped_item import EquippedItem
    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]
    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )


@router.post("/{adventurer_id}/buy-needed", response_model=AdventurerResponse)
def buy_needed_items(adventurer_id: str, request: BuyNeededRequest, db: Session = Depends(get_db)):
    """Purchase needed items for an adventurer."""
    from models.needed import Needed
    from models.belt_item import BeltItem
    from models.equipped_item import EquippedItem
    from models.adventurer_skill import AdventurerSkill

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    total_quantity = sum(p.quantity for p in request.purchases)
    max_allowed = 20 + (adventurer.reputation or 0)
    if total_quantity > max_allowed:
        raise HTTPException(status_code=400, detail=f"Total quantity {total_quantity} exceeds allowed limit of {max_allowed}")

    needed_items = {}
    for purchase in request.purchases:
        needed = db.query(Needed).filter(Needed.id == purchase.needed_id).first()
        if not needed:
            raise HTTPException(status_code=404, detail=f"Needed item {purchase.needed_id} not found")
        needed_items[purchase.needed_id] = needed

    total_cost = sum(needed_items[p.needed_id].gold_value * p.quantity for p in request.purchases)

    if adventurer.gold < total_cost:
        raise HTTPException(status_code=400, detail="Not enough gold")

    occupied_slots = {bi.slot for bi in db.query(BeltItem).filter(BeltItem.adventurer_id == adventurer_id).all()}

    for purchase in request.purchases:
        needed = needed_items[purchase.needed_id]
        effects = needed.details_effects or []

        has_resource = False
        for effect in effects:
            if "picks" in effect:
                adventurer.picks_count = (adventurer.picks_count or 0) + purchase.quantity * effect["picks"]
                has_resource = True
            if "food" in effect:
                adventurer.food_count = (adventurer.food_count or 0) + purchase.quantity * effect["food"]
                has_resource = True
            if "oil" in effect:
                adventurer.oil_count = (adventurer.oil_count or 0) + purchase.quantity * effect["oil"]
                has_resource = True

        if not has_resource:
            for _ in range(purchase.quantity):
                next_slot = None
                for slot_num in range(1, 6):
                    if slot_num not in occupied_slots:
                        next_slot = slot_num
                        break
                if next_slot is None:
                    raise HTTPException(status_code=400, detail=f"No belt slots available for {needed.item_name}")
                db.add(BeltItem(adventurer_id=adventurer_id, slot=next_slot, item_name=needed.item_name))
                occupied_slots.add(next_slot)

    adventurer.gold -= total_cost
    db.commit()
    db.refresh(adventurer)

    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]
    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )


class BeltItemCreate(BaseModel):
    slot: int = Field(..., ge=1, le=5, description="Belt slot number (1-5)")
    item_name: str = Field(..., description="Name of the item to add to the belt")


@router.post("/{adventurer_id}/belt-items", response_model=BeltItemResponse)
def add_belt_item(adventurer_id: str, item_data: BeltItemCreate, db: Session = Depends(get_db)):
    """Add an item to an adventurer's belt slot."""
    from models.belt_item import BeltItem

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    belt_item = BeltItem(
        adventurer_id=adventurer_id,
        slot=item_data.slot,
        item_name=item_data.item_name
    )
    db.add(belt_item)
    db.commit()
    db.refresh(belt_item)

    d10_ranges = {1: "1-2", 2: "3-4", 3: "5-6", 4: "7-8", 5: "9-10"}

    return BeltItemResponse(
        id=belt_item.id,
        slot=belt_item.slot,
        item_name=belt_item.item_name,
        d10_range=d10_ranges.get(belt_item.slot, "")
    )


class BeltItemUpdateSlot(BaseModel):
    slot: int = Field(..., ge=1, le=5, description="New belt slot number (1-5)")


@router.put("/{adventurer_id}/belt-items/{item_id}", response_model=BeltItemResponse)
def update_belt_item_slot(adventurer_id: str, item_id: str, update_data: BeltItemUpdateSlot, db: Session = Depends(get_db)):
    """Update the slot of a belt item (move to a different slot)."""
    from models.belt_item import BeltItem

    belt_item = db.query(BeltItem).filter(
        BeltItem.id == item_id,
        BeltItem.adventurer_id == adventurer_id
    ).first()

    if not belt_item:
        raise HTTPException(status_code=404, detail="Belt item not found")

    belt_item.slot = update_data.slot
    db.commit()
    db.refresh(belt_item)

    d10_ranges = {1: "1-2", 2: "3-4", 3: "5-6", 4: "7-8", 5: "9-10"}

    return BeltItemResponse(
        id=belt_item.id,
        slot=belt_item.slot,
        item_name=belt_item.item_name,
        d10_range=d10_ranges.get(belt_item.slot, "")
    )


@router.delete("/{adventurer_id}/belt-items/{item_id}")
def remove_belt_item(adventurer_id: str, item_id: str, db: Session = Depends(get_db)):
    """Remove an item from an adventurer's belt."""
    from models.belt_item import BeltItem

    belt_item = db.query(BeltItem).filter(
        BeltItem.id == item_id,
        BeltItem.adventurer_id == adventurer_id
    ).first()

    if not belt_item:
        raise HTTPException(status_code=404, detail="Belt item not found")

    db.delete(belt_item)
    db.commit()

    return {"message": "Belt item removed successfully"}


class BeltCheckRequest(BaseModel):
    roll_override: Optional[int] = Field(
        None, ge=1, le=10,
        description="Optional d10 value override (for testing/deterministic behavior)"
    )


@router.post("/{adventurer_id}/belt-check", response_model=BeltCheckResult)
def perform_belt_check(
    adventurer_id: str,
    check_data: BeltCheckRequest = BeltCheckRequest(),
    db: Session = Depends(get_db),
):
    """
    Perform a Belt Check for the specified adventurer.

    Rules:
      1. Roll 1d10
      2. Any item in the belt slot matching the result is destroyed and removed.

    Belt slot → d10 mappings:
      Slot 1 → 1-2, Slot 2 → 3-4, Slot 3 → 5-6, Slot 4 → 7-8, Slot 5 → 9-10

    Returns a BeltCheckResult with details about what happened.
    """
    from models.adventurer import Adventurer

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    result = execute_belt_check(adventurer_id, db, roll_override=check_data.roll_override)
    return result


@router.patch("/{adventurer_id}/hp", response_model=AdventurerResponse)
def adjust_adventurer_hp(adventurer_id: str, hp_data: HPAdjustmentRequest, db: Session = Depends(get_db)):
    """Adjust an adventurer's HP by a positive or negative amount. HP will be clamped between 0 and base health_points."""
    from models.equipped_item import EquippedItem

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    # Calculate new HP value with bounds
    new_hp = adventurer.health_points_adjusted + hp_data.adjustment
    
    # Clamp to valid range (0 up to base health_points)
    new_hp = max(0, min(new_hp, adventurer.health_points))
    
    adventurer.health_points_adjusted = new_hp
    
    db.commit()
    db.refresh(adventurer)

    # Get updated skills
    skills = db.query(AdventurerSkill).filter(AdventurerSkill.adventurer_id == adventurer.id).all()
    skill_list = [SkillResponse(skill=skill.skill, rank=skill.value, experience_tracks=skill.experience_tracks) for skill in skills]

    # Get equipped items with damage tracks
    equipped_items = {ei.slot: ei for ei in db.query(EquippedItem).filter(EquippedItem.adventurer_id == adventurer.id).all()}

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
        armor_head=get_equipped_item_response(adventurer.armor_head_id, db),
        armor_back=get_equipped_item_response(adventurer.armor_back_id, db),
        armor_torso=get_equipped_item_response(adventurer.armor_torso_id, db),
        armor_arms=get_equipped_item_response(adventurer.armor_arms_id, db),
        armor_hands=get_equipped_item_response(adventurer.armor_hands_id, db),
        armor_main_hand=get_equipped_item_response(adventurer.armor_main_hand_id, db),
        armor_off_hand=get_equipped_item_response(adventurer.armor_off_hand_id, db),
        armor_waist=get_equipped_item_response(adventurer.armor_waist_id, db),
        armor_legs=get_equipped_item_response(adventurer.armor_legs_id, db),
        armor_feet=get_equipped_item_response(adventurer.armor_feet_id, db),
        armor_head_damage_tracks=equipped_items.get(ArmorSlot.head, EquippedItem()).damage_tracks or 0,
        armor_back_damage_tracks=equipped_items.get(ArmorSlot.back, EquippedItem()).damage_tracks or 0,
        armor_torso_damage_tracks=equipped_items.get(ArmorSlot.torso, EquippedItem()).damage_tracks or 0,
        armor_arms_damage_tracks=equipped_items.get(ArmorSlot.arms, EquippedItem()).damage_tracks or 0,
        armor_hands_damage_tracks=equipped_items.get(ArmorSlot.hands, EquippedItem()).damage_tracks or 0,
        armor_main_hand_damage_tracks=equipped_items.get(ArmorSlot.main_hand, EquippedItem()).damage_tracks or 0,
        armor_off_hand_damage_tracks=equipped_items.get(ArmorSlot.off_hand, EquippedItem()).damage_tracks or 0,
        armor_waist_damage_tracks=equipped_items.get(ArmorSlot.waist, EquippedItem()).damage_tracks or 0,
        armor_legs_damage_tracks=equipped_items.get(ArmorSlot.legs, EquippedItem()).damage_tracks or 0,
        armor_feet_damage_tracks=equipped_items.get(ArmorSlot.feet, EquippedItem()).damage_tracks or 0,
        belt_items=get_belt_items_response(adventurer.id, db),
        equipment_backpack=get_equipment_backpack_response(adventurer.id, db),
        item_backpack=get_item_backpack_response(adventurer.id, db),
        created_at=adventurer.created_at.isoformat()
    )
