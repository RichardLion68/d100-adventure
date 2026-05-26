from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.types import JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class QuestLog(Base):
    __tablename__ = "quest_log"

    id = Column(Integer, primary_key=True, autoincrement=True)
    adventurer_id = Column(String, ForeignKey("adventurers.id"), nullable=False)
    quest_id = Column(Integer, ForeignKey("quests.id"), nullable=False)
    quest_name = Column(String, nullable=False)
    quest_description = Column(String, nullable=False)
    encounter_modifier = Column(Integer, nullable=False, default=0)
    quest_details = Column(JSON, nullable=False, default=list)
    quest_progress = Column(JSON, nullable=False, default=list)  # per-objective progress counts
    status = Column(String, nullable=False, default="active")  # active, completed, failed
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    adventurer = relationship("Adventurer", foreign_keys=[adventurer_id])
    quest = relationship("Quests", foreign_keys=[quest_id])
