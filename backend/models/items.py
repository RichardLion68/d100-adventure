from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from database import Base

class Items(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    description = Column(String, nullable=False)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    gold_value = Column(Integer, nullable=False)
    modifier_number = Column(Integer, nullable=False)
    modified_area = Column(String, nullable=False)
    damage_tracks = Column(Integer, nullable=False)