from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base
import uuid


class CustomItemSlot(Base):
    __tablename__ = "custom_item_slots"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    adventurer_id = Column(String, ForeignKey("adventurers.id"), nullable=False)
    slot = Column(Integer, nullable=False)  # 1–15, coordinated with item_backpack_slots
    item_name = Column(String, nullable=False)
    source_table = Column(String)  # "P1", "P2", "P3", "P4", "N", etc.
    gp_value = Column(Integer, default=0)
    quantity = Column(Integer, default=1)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    adventurer = relationship("Adventurer", back_populates="custom_item_slots", foreign_keys=[adventurer_id])
