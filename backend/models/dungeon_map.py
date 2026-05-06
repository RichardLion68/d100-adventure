from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from database import Base


class DungeonMap(Base):
    __tablename__ = "dungeon_maps"

    id = Column(Integer, primary_key=True, autoincrement=True)
    adventurer_id = Column(String, ForeignKey("adventurers.id"), nullable=False)
    name = Column(String, nullable=False, default="Dungeon Map")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    areas = relationship("MapArea", back_populates="dungeon_map", cascade="all, delete-orphan")
