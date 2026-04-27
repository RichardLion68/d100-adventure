from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base
import uuid

class ItemBackpackSlot(Base):
    __tablename__ = "item_backpack_slots"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    adventurer_id = Column(String, ForeignKey("adventurers.id"), nullable=False)
    slot = Column(Integer, nullable=False)  # 1–15
    item_template_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    quantity = Column(Integer, default=1, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    adventurer = relationship("Adventurer", back_populates="item_backpack_slots", foreign_keys=[adventurer_id])
    item_template = relationship("Items")
