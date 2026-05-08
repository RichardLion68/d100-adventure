from sqlalchemy import Column, Integer, String, DateTime, func, Float
from sqlalchemy.types import JSON
from database import Base

class TreasureC(Base):
    __tablename__ = "treasure_"

    id = Column(Integer, primary_key=True, autoincrement=True)
    treasure_name = Column(String, nullable=False)
    treasure_description = Column(String, nullable=False)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    gp_value = Column(Integer, nullable=True)
    modifier = Column(Float, nullable=True)
    apply_to = Column(String, nullable=True)
    duration = Column(String, nullable=True)
    item_type = Column(String, nullable=True)
    roll_number = Column(Integer, nullable=True)
    table = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
