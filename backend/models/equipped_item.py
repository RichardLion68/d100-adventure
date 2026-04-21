from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy import Enum as SAEnum
from database import Base
from api.routes.enums import ArmorSlot
import uuid


class EquippedItem(Base):
    __tablename__ = "equipped_items"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    adventurer_id = Column(String, ForeignKey("adventurers.id"), nullable=False)
    
    # Reference to base template
    armor_template_id = Column(Integer, ForeignKey("armors.id"), nullable=True)
    weapon_template_id = Column(Integer, ForeignKey("weapons.id"), nullable=True)
    
    slot = Column(SAEnum(ArmorSlot), nullable=False)
    
    # Item instance specific properties
    damage_tracks = Column(Integer, default=0)
    is_enchanted = Column(Integer, default=False)
    custom_name = Column(String, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    adventurer = relationship("Adventurer", back_populates="equipped_items", foreign_keys="EquippedItem.adventurer_id")
    armor_template = relationship("Armor")
    weapon_template = relationship("Weapon")