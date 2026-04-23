from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from sqlalchemy import Enum as SAEnum
from database import Base

class CombatTrack(Base):
    __tablename__ = "combat_tracks"

    id = Column(Integer, primary_key=True, autoincrement=True)
    adventurer_id = Column(Integer, ForeignKey("adventurers.id"), nullable=False)
    encounter = Column(String, nullable=False)
    encounter_id = Column(Integer, nullable=False)  
    attack_value = Column(Integer, nullable=False)
    defense_value = Column(Integer, nullable=False)
    damage = Column(Integer, nullable=False)
    health_points = Column(String, nullable=False)
    kill_table = Column(String, nullable=False)
    abilities = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())