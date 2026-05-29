from sqlalchemy import Column, Integer, String, Boolean, Text, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from database import Base


class MapArea(Base):
    __tablename__ = "map_areas"

    id = Column(Integer, primary_key=True, autoincrement=True)
    map_id = Column(Integer, ForeignKey("dungeon_maps.id"), nullable=False)
    grid_x = Column(Integer, nullable=False)
    grid_y = Column(Integer, nullable=False)

    tile_number = Column(Integer, ForeignKey("map_tiles.tile_number"), nullable=False)
    color_type = Column(String, nullable=False)  # denormalized for quick access
    rotation = Column(Integer, nullable=False, default=0)  # 0 | 90 | 180 | 270

    # Player-driven exits — default all open, player marks walls/doors as discovered
    exit_north = Column(String, nullable=False, default="open")  # 'open' | 'wall' | 'door'
    exit_south = Column(String, nullable=False, default="open")
    exit_east = Column(String, nullable=False, default="open")
    exit_west = Column(String, nullable=False, default="open")

    is_current_location = Column(Boolean, nullable=False, default=False)
    is_searched = Column(Boolean, nullable=False, default=False)

    encounter_ref = Column(String, nullable=True)       # e.g. "E58 Imps"
    encounter_escaped = Column(Boolean, nullable=True)
    feature_ref = Column(String, nullable=True)         # e.g. "G78 Shrine"
    feature_used = Column(Boolean, nullable=True, default=False)
    find_ref = Column(String, nullable=True)            # e.g. "F49 Scroll"
    notes = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    dungeon_map = relationship("DungeonMap", back_populates="areas")
    doors = relationship("MapAreaDoor", back_populates="area", cascade="all, delete-orphan")
