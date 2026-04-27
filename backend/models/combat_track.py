from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base

class CombatTrack(Base):
    __tablename__ = "combat_tracks"

    id = Column(Integer, primary_key=True, autoincrement=True)
    adventurer_id = Column(String, ForeignKey("adventurers.id"), nullable=False)
    encounter_id = Column(Integer, ForeignKey("encounters.id"), nullable=False)
    encounter_name = Column(String, nullable=False)
    attack_value = Column(String, nullable=False)
    defense_value = Column(Integer, nullable=False)
    damage_value = Column(Integer, nullable=False)
    health_points = Column(String, nullable=False)
    kill_table = Column(String, nullable=False)
    abilities = Column(String, nullable=True, default="")
    reward = Column(String, nullable=True, default="")
    reward_applied = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    adventurer = relationship("Adventurer", foreign_keys=[adventurer_id])
    encounter = relationship("Encounter", foreign_keys=[encounter_id])
