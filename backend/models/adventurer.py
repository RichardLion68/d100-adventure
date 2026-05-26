from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy import Enum as SAEnum
from sqlalchemy.types import JSON, Boolean
from sqlalchemy.sql import func
from database import Base
import uuid
from api.routes.enums import Skill, PrimaryCharacteristic, HeroPath
from .equipped_item import EquippedItem
from .belt_item import BeltItem

class Adventurer(Base):
    __tablename__ = "adventurers"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    first_name = Column(String, nullable=False)
    last_name = Column(String, nullable=True)
    descriptor = Column(String, nullable=True)
    race = Column(String, nullable=False)
    hero_path = Column(SAEnum(HeroPath), nullable=False)
    reputation = Column(Integer, default=0)
    fate = Column(Integer, default=0)
    life = Column(Integer, default=0)
    lawless_points = Column(Integer, default=0)
    guild = Column(Boolean, default=False)
    dual_wield = Column(Boolean, default=False)
    gold = Column(Integer, default=0)
    rolls = Column(JSON, default=[])
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Time Track
    use_intro_quest = Column(Boolean, default=False)   # Whether the user opted into introductory quests
    time_track_position = Column(Integer, default=0)   # 0–12; 0 = empty/reset
    time_track_modifier = Column(Integer, default=0)   # added to each advance
    oil_penalty_active = Column(Boolean, default=False) # STR/DEX/INT -20 when True

    # Inventory counters
    oil_count = Column(Integer, default=20)
    food_count = Column(Integer, default=0)
    picks_count = Column(Integer, default=0)
    keys_count = Column(Integer, default=0)
    levers_count = Column(Integer, default=0)
    poison_count = Column(Integer, default=0)
    disease_count = Column(Integer, default=0)

    # Core Characteristics
    strength: int = Column(Integer, nullable=False)
    dexterity: int = Column(Integer, nullable=False)
    intelligence: int = Column(Integer, nullable=False)
    primary_characteristic: PrimaryCharacteristic = Column(SAEnum(PrimaryCharacteristic), nullable=False)

    # Derived/Adjusted stats
    health_points: int = Column(Integer, nullable=False)
    health_points_adjusted: int = Column(Integer, nullable=False)

    # Experience tracks
    strength_experience_tracks: int = Column(Integer, nullable=False)
    dexterity_experience_tracks: int = Column(Integer, nullable=False)
    intelligence_experience_tracks: int = Column(Integer, nullable=False)

    # Abilities
    mighty_blow_enabled: bool = Column(Boolean, nullable=False)
    perfect_aim_enabled: bool = Column(Boolean, nullable=False)
    spell_caster_enabled: bool = Column(Boolean, nullable=False)

    # Armor Slots (foreign keys to EquippedItem)
    armor_head_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)
    armor_back_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)
    armor_torso_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)
    armor_arms_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)
    armor_hands_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)
    armor_main_hand_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)
    armor_off_hand_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)
    armor_waist_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)
    armor_legs_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)
    armor_feet_id: str = Column(String, ForeignKey("equipped_items.id"), nullable=True)

    equipped_items = relationship("EquippedItem", back_populates="adventurer", lazy="joined", cascade="all, delete-orphan", foreign_keys="EquippedItem.adventurer_id")
    skills = relationship("AdventurerSkill", back_populates="adventurer", lazy="joined")
    belt_items = relationship("BeltItem", back_populates="adventurer", lazy="joined", cascade="all, delete-orphan")
    equipment_backpack_items = relationship("EquipmentBackpackItem", back_populates="adventurer", lazy="joined", cascade="all, delete-orphan", foreign_keys="EquipmentBackpackItem.adventurer_id")
    item_backpack_slots = relationship("ItemBackpackSlot", back_populates="adventurer", lazy="joined", cascade="all, delete-orphan", foreign_keys="ItemBackpackSlot.adventurer_id")
    custom_item_slots = relationship("CustomItemSlot", back_populates="adventurer", lazy="joined", cascade="all, delete-orphan", foreign_keys="CustomItemSlot.adventurer_id")
