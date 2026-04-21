from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from sqlalchemy.orm import relationship
from database import Base
import uuid


class BeltItem(Base):
    __tablename__ = "belt_items"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    adventurer_id = Column(String, ForeignKey("adventurers.id"), nullable=False)

    # Belt slot number (1-5)
    slot = Column(Integer, nullable=False)

    # Item name stored in this slot
    item_name = Column(String, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    adventurer = relationship("Adventurer", back_populates="belt_items")
