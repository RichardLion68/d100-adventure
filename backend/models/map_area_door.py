from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from database import Base


class MapAreaDoor(Base):
    __tablename__ = "map_area_doors"

    id = Column(Integer, primary_key=True, autoincrement=True)
    area_id = Column(Integer, ForeignKey("map_areas.id"), nullable=False)
    direction = Column(String, nullable=False)   # 'north' | 'south' | 'east' | 'west'
    door_ref = Column(String, nullable=True)     # e.g. "L1", "TL1" from doors seed table
    is_opened = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    area = relationship("MapArea", back_populates="doors")
