from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base
import uuid

class EquipmentBackpackItem(Base):
    __tablename__ = "equipment_backpack_items"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    adventurer_id = Column(String, ForeignKey("adventurers.id"), nullable=False)
    slot = Column(Integer, nullable=False)  # 1–10
    armor_template_id = Column(Integer, ForeignKey("armors.id"), nullable=True)
    weapon_template_id = Column(Integer, ForeignKey("weapons.id"), nullable=True)
    damage_tracks = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    adventurer = relationship("Adventurer", back_populates="equipment_backpack_items", foreign_keys=[adventurer_id])
    armor_template = relationship("Armor")
    weapon_template = relationship("Weapon")
