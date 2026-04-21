from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import relationship
from database import Base
from api.routes.enums import Skill

class AdventurerSkill(Base):
    __tablename__ = "adventurer_skills"

    id = Column(Integer, primary_key=True, autoincrement=True)
    adventurer_id = Column(String, ForeignKey("adventurers.id"), nullable=False)
    skill = Column(SAEnum(Skill), nullable=False)
    value = Column(Integer, default=0)  # Represents the level or proficiency in the skill
    experience_tracks = Column(Integer, default=0)  # Experience tracks for skill progression

    adventurer = relationship("Adventurer", back_populates="skills")