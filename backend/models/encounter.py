from sqlalchemy import Column, Integer, String, DateTime, func
from sqlalchemy.types import JSON
from database import Base

class Encounter(Base):
    __tablename__ = "encounters"

    id = Column(Integer, primary_key=True, autoincrement=True)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    monster_name = Column(String, nullable=False)
    attack_value = Column(String, nullable=False)
    defense_value = Column(Integer, nullable=False)
    damage_value = Column(Integer, nullable=False)
    health_points = Column(String, nullable=False)
    kill_options = Column(JSON, nullable=False, default=list)
    abilities = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
