from sqlalchemy import Column, Integer, String, DateTime, func
from database import Base


class MapTile(Base):
    __tablename__ = "map_tiles"

    tile_number = Column(Integer, primary_key=True)
    color_type = Column(String, nullable=False)  # 'yellow' | 'red' | 'green' | 'blue'
    created_at = Column(DateTime(timezone=True), server_default=func.now())
